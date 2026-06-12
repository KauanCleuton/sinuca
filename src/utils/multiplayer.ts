import type { GameMode, GameState } from '../types';

// Mensagens que o servidor envia ao cliente
type ServerMsg =
  | { type: 'created' }
  | { type: 'joined';      hostName: string }
  | { type: 'guest_joined'; guestName: string }
  | { type: 'peer_disconnected' }
  | { type: 'error';       msg: string }
  | { type: 'game_start';  mode: GameMode; betAmount: number; hostName: string }
  | { type: 'state';       state: GameState };

function generateRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return 'SP' + Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function signalingUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/mp`;
}

export class MultiplayerManager {
  private ws: WebSocket | null = null;
  roomId = '';

  onGuestConnected?: (guestName: string) => void;
  onGameStart?: (mode: GameMode, betAmount: number, hostName: string) => void;
  onStateReceived?: (state: GameState) => void;
  onDisconnected?: () => void;
  onError?: (msg: string) => void;

  // ── Conexão base ──────────────────────────────────────────────────────────
  private openSocket(): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(signalingUrl());
      const t = setTimeout(() => {
        ws.close();
        reject('Servidor de sinalização inacessível. Verifique se o servidor está rodando.');
      }, 8_000);
      ws.onopen  = () => { clearTimeout(t); resolve(ws); };
      ws.onerror = () => { clearTimeout(t); reject('Erro ao conectar com o servidor de sinalização.'); };
    });
  }

  // ── Configura handler permanente de mensagens ─────────────────────────────
  private attachHandlers(ws: WebSocket): void {
    this.ws = ws;
    ws.onmessage = (ev) => {
      let msg: ServerMsg;
      try { msg = JSON.parse(ev.data); } catch { return; }

      if (msg.type === 'guest_joined')      this.onGuestConnected?.(msg.guestName);
      if (msg.type === 'game_start')        this.onGameStart?.(msg.mode, msg.betAmount, msg.hostName);
      if (msg.type === 'state')             this.onStateReceived?.(msg.state);
      if (msg.type === 'peer_disconnected') this.onDisconnected?.();
      if (msg.type === 'error')             this.onError?.(msg.msg);
    };
    ws.onclose = () => this.onDisconnected?.();
    ws.onerror = () => {};
  }

  // ── Host: criar sala ──────────────────────────────────────────────────────
  async createRoom(myName: string): Promise<string> {
    const id = generateRoomId();
    this.roomId = id;
    const ws = await this.openSocket();
    await new Promise<void>((resolve, reject) => {
      ws.onmessage = (ev) => {
        const msg: ServerMsg = JSON.parse(ev.data);
        if (msg.type === 'created') resolve();
        else if (msg.type === 'error') reject(msg.msg);
      };
      ws.send(JSON.stringify({ type: 'create', roomId: id, name: myName }));
    });
    this.attachHandlers(ws);
    return id;
  }

  // ── Guest: entrar em sala ─────────────────────────────────────────────────
  async joinRoom(roomId: string, myName: string): Promise<void> {
    this.roomId = roomId;
    const ws = await this.openSocket();
    await new Promise<void>((resolve, reject) => {
      ws.onmessage = (ev) => {
        const msg: ServerMsg = JSON.parse(ev.data);
        if (msg.type === 'joined') resolve();
        else if (msg.type === 'error') reject(msg.msg);
      };
      ws.send(JSON.stringify({ type: 'join', roomId, name: myName }));
    });
    this.attachHandlers(ws);
  }

  // ── Envio de mensagens via relay ──────────────────────────────────────────
  sendGameStart(mode: GameMode, betAmount: number, hostName: string): void {
    this.relay({ type: 'game_start', mode, betAmount, hostName });
  }

  sendState(state: GameState): void {
    this.relay({ type: 'state', state });
  }

  private relay(payload: object): void {
    if (this.ws?.readyState === WebSocket.OPEN)
      this.ws.send(JSON.stringify({ type: 'relay', payload }));
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  destroy(): void {
    this.ws?.close();
    this.ws = null;
    this.onGuestConnected  = undefined;
    this.onGameStart       = undefined;
    this.onStateReceived   = undefined;
    this.onDisconnected    = undefined;
    this.onError           = undefined;
  }
}

// Singleton global — vivo durante toda a partida
let _active: MultiplayerManager | null = null;
export function getActiveMPManager(): MultiplayerManager | null { return _active; }
export function setActiveMPManager(m: MultiplayerManager | null): void {
  if (_active && _active !== m) _active.destroy();
  _active = m;
}
