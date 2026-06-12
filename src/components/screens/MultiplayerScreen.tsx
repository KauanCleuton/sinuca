import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useGameStore } from '../../store/gameStore';
import { Button } from '../ui/Button';
import { MultiplayerManager, setActiveMPManager } from '../../utils/multiplayer';
import type { GameMode } from '../../types';

type Status =
  | 'idle'           // nenhuma ação ainda
  | 'creating'       // criando sala...
  | 'waiting'        // sala criada, aguardando convidado
  | 'joining'        // entrando em sala...
  | 'connected'      // ambos conectados
  | 'error';

const MODE_OPTS: { value: GameMode; label: string; desc: string }[] = [
  { value: 'eight_ball', label: '8-Ball',    desc: 'Sólidas vs listradas' },
  { value: '4x4',        label: '4×4',       desc: 'Encace as bolas do rival' },
  { value: 'odd_even',   label: 'Par/Ímpar', desc: 'Seus números, sua missão' },
  { value: 'bolinho',    label: 'Bolinho',   desc: 'Clássico brasileiro' },
];

const BET_OPTS = [50, 100, 250, 500, 1000];

const card: React.CSSProperties = {
  background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 16, padding: '18px 20px',
};

export const MultiplayerScreen: React.FC = () => {
  const {
    setScreen, player,
    setSelectedMode, setBetAmount, setVsAI,
    setOpponent, setIsMultiplayer, setMyPlayerNumber,
    showNotification,
  } = useGameStore();

  const [status, setStatus]       = useState<Status>('idle');
  const [isHost, setIsHost]       = useState(true);      // true = criou sala
  const [myCode, setMyCode]       = useState('');        // código da minha sala
  const [joinCode, setJoinCode]   = useState('');        // código para entrar
  const [peerName, setPeerName]   = useState('');
  const [errMsg, setErrMsg]       = useState('');
  const [copied, setCopied]       = useState(false);
  const [selMode, setSelMode]     = useState<GameMode>('eight_ball');
  const [bet, setBet]             = useState(100);

  const mgrRef     = useRef<MultiplayerManager | null>(null);

  // Callbacks sempre atualizados (sem stale closure)
  const cbRef = useRef({
    onGuestConnected: (_name: string) => {},
    onGameStart: (_mode: GameMode, _bet: number, _hostName: string) => {},
    onDisconnected: () => {},
    onError: (_msg: string) => {},
  });

  // Atualiza callbacks em cada render para capturar estado atual
  cbRef.current.onGuestConnected = (name) => {
    setPeerName(name);
    setStatus('connected');
  };
  cbRef.current.onGameStart = (mode, betAmt, hostName) => {
    setSelectedMode(mode);
    setBetAmount(betAmt);
    setVsAI(false);
    setOpponent(hostName);
    setIsMultiplayer(true);
    setMyPlayerNumber(2);
    setActiveMPManager(mgrRef.current!);
    setScreen('game');
  };
  cbRef.current.onDisconnected = () => {
    showNotification('Adversário desconectou.', 'error');
    setStatus('idle');
    setMyCode('');
    setPeerName('');
    mgrRef.current = null;
  };
  cbRef.current.onError = (msg) => {
    setErrMsg(msg);
    setStatus('error');
  };

  // Registra callbacks no manager usando o ref (nunca fica stale)
  const bindCallbacks = useCallback((mgr: MultiplayerManager) => {
    mgr.onGuestConnected = (n)          => cbRef.current.onGuestConnected(n);
    mgr.onGameStart      = (m, b, h)    => cbRef.current.onGameStart(m, b, h);
    mgr.onDisconnected   = ()           => cbRef.current.onDisconnected();
    mgr.onError          = (e)          => cbRef.current.onError(e);
  }, []);

  const cleanup = useCallback(() => {
    mgrRef.current?.destroy();
    mgrRef.current = null;
    setActiveMPManager(null);
  }, []);

  useEffect(() => () => { cleanup(); }, [cleanup]);

  // ── Criar sala ─────────────────────────────────────────────────────────────
  const handleCreate = useCallback(async () => {
    cleanup();
    setStatus('creating');
    setErrMsg('');
    setMyCode('');
    setPeerName('');
    setIsHost(true);

    const mgr = new MultiplayerManager();
    mgrRef.current = mgr;
    bindCallbacks(mgr);

    try {
      const id = await mgr.createRoom(player.name);
      setActiveMPManager(mgr);
      setMyCode(id);
      setStatus('waiting');
    } catch (e) {
      setErrMsg(String(e));
      setStatus('error');
    }
  }, [player.name, cleanup, bindCallbacks]);

  // ── Entrar na sala ─────────────────────────────────────────────────────────
  const handleJoin = useCallback(async () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length < 6) { setErrMsg('Digite o código completo (ex: SPAB1234).'); return; }
    cleanup();
    setStatus('joining');
    setErrMsg('');
    setIsHost(false);

    const mgr = new MultiplayerManager();
    mgrRef.current = mgr;
    bindCallbacks(mgr);

    try {
      await mgr.joinRoom(code, player.name);
      setActiveMPManager(mgr);
      setStatus('connected');
    } catch (e) {
      setErrMsg(String(e));
      setStatus('error');
    }
  }, [joinCode, player.name, cleanup, bindCallbacks]);

  // ── Host inicia partida ────────────────────────────────────────────────────
  const handleStart = useCallback(() => {
    const mgr = mgrRef.current;
    if (!mgr) return;
    mgr.sendGameStart(selMode, bet, player.name);
    setSelectedMode(selMode);
    setBetAmount(bet);
    setVsAI(false);
    setOpponent(peerName);
    setIsMultiplayer(true);
    setMyPlayerNumber(1);
    setScreen('game');
  }, [selMode, bet, player.name, peerName, setSelectedMode, setBetAmount,
      setVsAI, setOpponent, setIsMultiplayer, setMyPlayerNumber, setScreen]);

  const handleCopy = () => {
    navigator.clipboard.writeText(myCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const canStart  = status === 'connected' && isHost;
  const isGuest   = status === 'connected' && !isHost;
  const isLoading = status === 'creating' || status === 'joining';

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at 50% 0%, #0d2018 0%, #050a08 60%, #000 100%)',
      padding: '24px 20px', fontFamily: 'Inter, sans-serif', color: '#fff',
    }}>
      <div style={{ maxWidth: 440, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
          <button onClick={() => { cleanup(); setScreen('home'); }} style={{
            background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 10, padding: '8px 14px', color: '#fff', cursor: 'pointer', fontSize: 14,
          }}>← Voltar</button>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Multiplayer Online</h2>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 2 }}>
              Conexão local · gratuito · sem conta
            </div>
          </div>
        </div>

        {/* ── Status badge ─────────────────────────────────────────────── */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20,
          background: status === 'connected' ? 'rgba(46,204,113,0.1)'
            : status === 'error' ? 'rgba(255,82,82,0.1)'
            : 'rgba(255,255,255,0.04)',
          border: `1px solid ${status === 'connected' ? 'rgba(46,204,113,0.35)'
            : status === 'error' ? 'rgba(255,82,82,0.3)'
            : 'rgba(255,255,255,0.08)'}`,
          borderRadius: 12, padding: '10px 16px',
        }}>
          <div style={{
            width: 10, height: 10, borderRadius: '50%', flexShrink: 0,
            background: status === 'connected' ? '#2ecc71'
              : status === 'error' ? '#ff5252'
              : isLoading ? '#FFD700' : 'rgba(255,255,255,0.25)',
            boxShadow: status === 'connected' ? '0 0 8px #2ecc71' : 'none',
            animation: isLoading ? 'pulse 1s infinite' : 'none',
          }} />
          <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }`}</style>
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            {status === 'idle'      && 'Crie uma sala ou entre em uma'}
            {status === 'creating'  && 'Criando sala...'}
            {status === 'waiting'   && `Aguardando ${player.name === 'Jogador' ? 'seu amigo' : 'adversário'} entrar...`}
            {status === 'joining'   && 'Conectando à sala...'}
            {status === 'connected' && isHost  && `${peerName} entrou! Escolha o modo e inicie.`}
            {status === 'connected' && !isHost && `Conectado com ${peerName}! Aguardando iniciar...`}
            {status === 'error'     && (errMsg || 'Erro de conexão')}
          </span>
          {status === 'error' && (
            <button onClick={() => { setStatus('idle'); setErrMsg(''); }} style={{
              marginLeft: 'auto', background: 'none', border: 'none',
              color: 'rgba(255,255,255,0.4)', cursor: 'pointer', fontSize: 11,
            }}>Tentar novamente</button>
          )}
        </div>

        {/* ── Criar sala ────────────────────────────────────────────────── */}
        <div style={{ ...card, marginBottom: 12 }}>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>
            Criar Sala
          </div>

          {/* Código da sala */}
          {myCode && isHost && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginBottom: 6 }}>
                Envie esse código para seu amigo:
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{
                  flex: 1, background: 'rgba(46,204,113,0.08)',
                  border: '1px solid rgba(46,204,113,0.35)',
                  borderRadius: 10, padding: '12px 16px',
                  fontSize: 22, fontWeight: 900, letterSpacing: 4,
                  color: '#2ecc71', textAlign: 'center',
                }}>
                  {myCode}
                </div>
                <button onClick={handleCopy} style={{
                  background: copied ? 'rgba(46,204,113,0.2)' : 'rgba(255,255,255,0.08)',
                  border: `1px solid ${copied ? 'rgba(46,204,113,0.5)' : 'rgba(255,255,255,0.12)'}`,
                  borderRadius: 10, padding: '0 14px',
                  color: copied ? '#2ecc71' : '#fff',
                  cursor: 'pointer', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap',
                }}>
                  {copied ? '✓ Copiado' : 'Copiar'}
                </button>
              </div>
            </div>
          )}

          <Button
            variant={status === 'waiting' ? 'secondary' : 'primary'}
            fullWidth
            onClick={handleCreate}
            disabled={isLoading}
          >
            {status === 'waiting' && isHost ? '↺ Criar nova sala' : 'Criar Sala'}
          </Button>
        </div>

        {/* ── Entrar em sala ────────────────────────────────────────────── */}
        <div style={{ ...card, marginBottom: 20 }}>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>
            Entrar em Sala
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && handleJoin()}
              placeholder="Código da sala  ex: SPAB1234"
              maxLength={10}
              disabled={isLoading || status === 'connected'}
              style={{
                flex: 1, background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: 10, padding: '12px 14px',
                color: '#fff', fontSize: 15, fontWeight: 700,
                letterSpacing: 2, outline: 'none',
                textTransform: 'uppercase',
              }}
            />
            <button
              onClick={handleJoin}
              disabled={isLoading || joinCode.trim().length < 4}
              style={{
                background: 'linear-gradient(135deg,#1a6aff,#0044cc)',
                border: 'none', borderRadius: 10, padding: '0 18px',
                color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 14,
                opacity: isLoading || joinCode.trim().length < 4 ? 0.5 : 1,
              }}
            >
              Entrar
            </button>
          </div>
        </div>

        {/* ── Modo e aposta (sempre visíveis para o host) ───────────────── */}
        {(status === 'waiting' || status === 'connected') && isHost && (
          <>
            <div style={{ ...card, marginBottom: 12 }}>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>
                Modo de Jogo
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {MODE_OPTS.map(opt => (
                  <button key={opt.value} onClick={() => setSelMode(opt.value)} style={{
                    background: selMode === opt.value ? 'rgba(46,204,113,0.14)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${selMode === opt.value ? 'rgba(46,204,113,0.5)' : 'rgba(255,255,255,0.09)'}`,
                    borderRadius: 10, padding: '10px 12px', cursor: 'pointer', textAlign: 'left',
                  }}>
                    <div style={{ fontSize: 13, color: '#fff', fontWeight: selMode === opt.value ? 700 : 400 }}>
                      {opt.label}
                    </div>
                    <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', marginTop: 2 }}>{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div style={{ ...card, marginBottom: 16 }}>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
                Aposta (moedas virtuais)
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {BET_OPTS.map(v => (
                  <button key={v} onClick={() => setBet(v)} style={{
                    padding: '8px 14px', borderRadius: 8,
                    background: bet === v ? 'rgba(46,204,113,0.18)' : 'rgba(255,255,255,0.05)',
                    border: `1px solid ${bet === v ? 'rgba(46,204,113,0.5)' : 'rgba(255,255,255,0.1)'}`,
                    color: bet === v ? '#2ecc71' : '#fff',
                    cursor: 'pointer', fontSize: 13, fontWeight: bet === v ? 700 : 400,
                  }}>
                    {v.toLocaleString('pt-BR')}
                  </button>
                ))}
              </div>
            </div>

            {/* Botão iniciar — só ativo quando conectado */}
            <button
              onClick={handleStart}
              disabled={!canStart}
              style={{
                width: '100%', padding: '16px', borderRadius: 14, cursor: canStart ? 'pointer' : 'not-allowed',
                background: canStart
                  ? 'linear-gradient(135deg, #2ecc71, #27ae60)'
                  : 'rgba(255,255,255,0.08)',
                border: `2px solid ${canStart ? 'rgba(46,204,113,0.6)' : 'rgba(255,255,255,0.08)'}`,
                color: canStart ? '#fff' : 'rgba(255,255,255,0.3)',
                fontSize: 16, fontWeight: 800, letterSpacing: 0.5,
                boxShadow: canStart ? '0 4px 20px rgba(46,204,113,0.3)' : 'none',
                transition: 'all 0.2s',
              }}
            >
              {canStart ? 'Iniciar Partida →' : 'Aguardando adversário...'}
            </button>
          </>
        )}

        {/* Guest: aguardando host */}
        {isGuest && (
          <div style={{ ...card, textAlign: 'center', padding: '28px 20px' }}>
            <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)' }}>
              Aguardando <strong style={{ color: '#fff' }}>{peerName}</strong> escolher o modo e iniciar a partida...
            </div>
            <div style={{
              margin: '16px auto 0', width: 36, height: 36,
              border: '3px solid rgba(255,255,255,0.1)',
              borderTopColor: '#2ecc71', borderRadius: '50%',
              animation: 'spin 0.9s linear infinite',
            }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          </div>
        )}

        {/* Como funciona */}
        {status === 'idle' && (
          <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              ['🌐', 'Rede local', 'Funciona na mesma rede Wi-Fi — sem internet necessária'],
              ['🆓', 'Gratuito', 'Sem cadastro, sem limite, sem custo'],
              ['⚡', 'Rápido', 'Conexão direta, sem delay'],
            ].map(([icon, title, desc]) => (
              <div key={title as string} style={{
                display: 'flex', gap: 12, alignItems: 'flex-start',
                background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: '10px 14px',
              }}>
                <span style={{ fontSize: 18 }}>{icon}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{title}</div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>{desc}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
