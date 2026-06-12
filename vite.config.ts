import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import type { IncomingMessage } from 'http';

interface Room {
  host: WebSocket;
  guest: WebSocket | null;
  hostName: string;
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'sinuca-signaling',
      configureServer(server) {
        const wss = new WebSocketServer({ noServer: true });
        const rooms = new Map<string, Room>();

        // Intercepta upgrades HTTP → WebSocket apenas na rota /mp
        server.httpServer?.on('upgrade', (req: IncomingMessage, socket, head) => {
          if (req.url === '/mp') {
            wss.handleUpgrade(req, socket as any, head, (ws) => {
              wss.emit('connection', ws, req);
            });
          }
        });

        wss.on('connection', (ws: WebSocket) => {
          let roomId: string | null = null;
          let role: 'host' | 'guest' | null = null;

          const emit = (target: WebSocket, msg: object) => {
            if (target.readyState === 1 /* OPEN */)
              target.send(JSON.stringify(msg));
          };

          ws.on('message', (raw: Buffer) => {
            try {
              const msg = JSON.parse(raw.toString());

              if (msg.type === 'create') {
                roomId = msg.roomId;
                role = 'host';
                rooms.set(roomId!, { host: ws, guest: null, hostName: msg.name });
                emit(ws, { type: 'created' });
              }

              else if (msg.type === 'join') {
                const room = rooms.get(msg.roomId);
                if (!room) {
                  emit(ws, { type: 'error', msg: 'Sala não encontrada. Verifique o código.' });
                  return;
                }
                if (room.guest) {
                  emit(ws, { type: 'error', msg: 'Sala já está cheia.' });
                  return;
                }
                roomId = msg.roomId;
                role = 'guest';
                room.guest = ws;
                emit(ws,       { type: 'joined',      hostName: room.hostName });
                emit(room.host, { type: 'guest_joined', guestName: msg.name });
              }

              // relay: repassa o payload para o outro jogador
              else if (msg.type === 'relay') {
                const room = rooms.get(roomId!);
                if (!room) return;
                const target = role === 'host' ? room.guest : room.host;
                if (target) emit(target, msg.payload);
              }
            } catch { /* ignora JSON inválido */ }
          });

          ws.on('close', () => {
            if (!roomId) return;
            const room = rooms.get(roomId);
            if (!room) return;
            const other = role === 'host' ? room.guest : room.host;
            if (other && other.readyState === 1)
              other.send(JSON.stringify({ type: 'peer_disconnected' }));
            rooms.delete(roomId);
          });

          ws.on('error', () => {});
        });

        console.log('\n🎱 Servidor de sinalização Sinuca Pro ativo em /mp\n');
      },
    },
  ],
  server: { port: 3000, open: false, host: '0.0.0.0' },
});
