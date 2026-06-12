import React, { useRef, useState, useCallback, useEffect } from 'react';
import { useGameStore } from '../../store/gameStore';
import { GameCanvas } from '../game/GameCanvas';
import { GameHUD } from '../game/GameHUD';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { GameState } from '../../types';
import type { GameEngine } from '../../game/GameEngine';
import { getActiveMPManager, setActiveMPManager } from '../../utils/multiplayer';

export const GameScreen: React.FC = () => {
  const {
    selectedMode, player, betAmount, vsAI, difficulty,
    opponent, setScreen, setLiveState, onMatchEnd,
    player: { inventory },
    isMultiplayer, myPlayerNumber,
    showNotification,
  } = useGameStore();

  const engineRef = useRef<GameEngine | null>(null);
  const [gameState, setGameState]       = useState<GameState | null>(null);
  const [foulMessage, setFoulMessage]   = useState('');
  const [gameOverOpen, setGameOverOpen] = useState(false);
  const [gameOverWinner, setGameOverWinner] = useState<1 | 2 | null>(null);
  const [turnCount, setTurnCount]       = useState(0);
  const [peerDisconnected, setPeerDisconnected] = useState(false);

  // ── Multiplayer sync refs ────────────────────────────────────────────────
  const mpMgr              = useRef(getActiveMPManager());
  const prevAnimatingRef   = useRef(false);
  const iAmShooterRef      = useRef(false);
  const gameOverHandled    = useRef(false);
  const prevCegadaRef      = useRef(false);
  const prevCegadaRemover  = useRef<1 | 2 | undefined>(undefined);
  const animBroadcastRef   = useRef<ReturnType<typeof setInterval> | null>(null);
  const aimBroadcastRef    = useRef<ReturnType<typeof setInterval> | null>(null);

  // Helpers locais para parar os intervalos de sync
  const stopAnimBroadcast = () => {
    if (animBroadcastRef.current) { clearInterval(animBroadcastRef.current); animBroadcastRef.current = null; }
  };
  const stopAimBroadcast = () => {
    if (aimBroadcastRef.current) { clearInterval(aimBroadcastRef.current); aimBroadcastRef.current = null; }
  };

  // Em multiplayer, P1 = anfitrião, P2 = convidado, independente de qual PC está rodando.
  // Quando sou o convidado (myPlayerNumber===2), inverto os nomes para que a HUD
  // sempre mostre P1=anfitrião e P2=convidado nos dois PCs.
  const aiLabel = `IA (${difficulty === 'easy' ? 'Fácil' : difficulty === 'medium' ? 'Médio' : difficulty === 'hard' ? 'Difícil' : 'Pro'})`;
  const localName   = player.name;
  const remoteName  = vsAI ? aiLabel : opponent;
  const p1Name = (isMultiplayer && myPlayerNumber === 2) ? remoteName : localName;
  const p2Name = (isMultiplayer && myPlayerNumber === 2) ? localName  : remoteName;

  // ── Game over ────────────────────────────────────────────────────────────
  const handleGameOver = useCallback((winner: 1 | 2) => {
    if (gameOverHandled.current) return;
    gameOverHandled.current = true;
    setGameOverWinner(winner);
    setGameOverOpen(true);
    onMatchEnd(
      isMultiplayer ? winner === myPlayerNumber : winner === 1,
      turnCount,
    );
  }, [onMatchEnd, turnCount, isMultiplayer, myPlayerNumber]);

  // ── State change (fires on every significant engine event) ──────────────
  const handleStateChange = useCallback((s: GameState) => {
    setGameState(s);
    setLiveState(s);
    setTurnCount(s.turnCount);

    if (!isMultiplayer || !mpMgr.current) return;

    const animStarted = !prevAnimatingRef.current && s.isAnimating;
    const animEnded   = prevAnimatingRef.current  && !s.isAnimating;
    prevAnimatingRef.current = s.isAnimating;

    if (animStarted) {
      iAmShooterRef.current = s.currentPlayer === myPlayerNumber;
      if (iAmShooterRef.current) {
        stopAimBroadcast();
        // Envia estado inicial imediatamente
        mpMgr.current.sendState({ ...s });
        // Broadcast a 50ms durante animação (bolas em movimento)
        animBroadcastRef.current = setInterval(() => {
          const live = engineRef.current?.getState();
          if (live?.isAnimating) mpMgr.current?.sendState(live);
        }, 50);
      }
    }

    if (animEnded) stopAnimBroadcast();

    // Cegada resolvida por mim → envia estado
    const wasCegada    = prevCegadaRef.current;
    const wasMyRemoval = prevCegadaRemover.current === myPlayerNumber;
    prevCegadaRef.current     = !!s.cegadaRemovalPending;
    prevCegadaRemover.current = s.cegadaRemovingPlayer;
    if (wasCegada && !s.cegadaRemovalPending && wasMyRemoval) {
      mpMgr.current.sendState(s);
    }
  }, [setLiveState, isMultiplayer, myPlayerNumber]);

  // ── Turn end (fires when all balls stop and evaluation is done) ──────────
  const handleTurnEnd = useCallback((s: GameState) => {
    setGameState(s);
    setLiveState(s);

    if (isMultiplayer && mpMgr.current && iAmShooterRef.current) {
      stopAnimBroadcast();
      iAmShooterRef.current = false;
      mpMgr.current.sendState(s); // estado final com resultado do turno
    }
  }, [setLiveState, isMultiplayer]);

  // ── Foul ─────────────────────────────────────────────────────────────────
  const handleFoul = useCallback((reason: string) => {
    setFoulMessage(reason);
    setTimeout(() => setFoulMessage(''), 3800);
  }, []);

  const handleSpinChange = useCallback((x: number, y: number) => {
    engineRef.current?.setSpin(x, y);
  }, []);

  // ── Wire up multiplayer peer callbacks ────────────────────────────────────
  useEffect(() => {
    if (!isMultiplayer || !mpMgr.current) return;
    const mgr = mpMgr.current;

    // Recebe estado completo do adversário (mira + bolas + resultado de turno)
    mgr.onStateReceived = (state) => {
      // Injeta no engine — o engine sempre chama onStateChange, atualizando o React
      engineRef.current?.injectState(state);
      // Informa ao engine se agora é minha vez (para renderizar mira certa)
      engineRef.current?.setLocalTurn(!state.isAnimating && state.currentPlayer === myPlayerNumber);

      if (state.winner && !gameOverHandled.current) {
        gameOverHandled.current = true;
        setGameOverWinner(state.winner);
        setGameOverOpen(true);
        onMatchEnd(state.winner === myPlayerNumber, state.turnCount ?? 0);
      }
    };

    mgr.onDisconnected = () => {
      setPeerDisconnected(true);
      showNotification('Adversário desconectou.', 'error');
    };

    return () => {
      mgr.onStateReceived = undefined;
      mgr.onDisconnected  = undefined;
    };
  }, [isMultiplayer, myPlayerNumber, setLiveState, onMatchEnd, showNotification]);

  // ── Mira ao vivo: transmite estado a cada 100ms quando é meu turno e NÃO animando ──
  useEffect(() => {
    if (!isMultiplayer || !gameState) return;

    const isMyTurn = !gameState.isAnimating && !gameState.winner
      && gameState.currentPlayer === myPlayerNumber;

    engineRef.current?.setLocalTurn(isMyTurn);

    if (isMyTurn) {
      stopAimBroadcast();
      aimBroadcastRef.current = setInterval(() => {
        const s = engineRef.current?.getState();
        if (s && !s.isAnimating) mpMgr.current?.sendState(s);
      }, 100);
    } else {
      stopAimBroadcast();
    }

    return () => { stopAimBroadcast(); };
  }, [gameState?.currentPlayer, gameState?.isAnimating, gameState?.winner, isMultiplayer, myPlayerNumber]);

  // ── Cleanup multiplayer on unmount ────────────────────────────────────────
  useEffect(() => () => {
    stopAnimBroadcast();
    stopAimBroadcast();
    if (isMultiplayer) {
      setActiveMPManager(null);
      useGameStore.getState().setIsMultiplayer(false);
    }
  }, [isMultiplayer]);

  const modeLabel: Record<string, string> = {
    eight_ball: '8-Ball', nine_ball: '9-Ball', practice: 'Treino',
    odd_even: 'Par/Ímpar', bolinho: 'Bolinho', '4x4': '4×4', vs_ai: 'vs IA',
  };

  const isOpponentTurn = isMultiplayer
    && !!gameState && !gameState.isAnimating && !gameState.winner
    && gameState.currentPlayer !== myPlayerNumber;

  return (
    <div style={{
      height: '100dvh', display: 'flex', flexDirection: 'column',
      background: '#050302', fontFamily: 'Inter, sans-serif', overflow: 'hidden',
    }}>
      {/* HUD */}
      {gameState && (
        <GameHUD
          state={gameState}
          p1Name={p1Name}
          p2Name={p2Name}
          onSpinChange={handleSpinChange}
          foulMessage={foulMessage}
        />
      )}

      {/* Canvas */}
      <GameCanvas
        mode={selectedMode}
        p1Name={p1Name}
        p2Name={p2Name}
        betAmount={betAmount}
        tableId={inventory.equippedTable}
        cueId={inventory.equippedCue}
        vsAI={vsAI}
        difficulty={difficulty}
        onStateChange={handleStateChange}
        onTurnEnd={handleTurnEnd}
        onGameOver={handleGameOver}
        onFoul={handleFoul}
        engineRef={engineRef}
        isMultiplayer={isMultiplayer}
        myPlayerNumber={myPlayerNumber}
      />

      {/* Bottom bar */}
      <div style={{
        padding: '5px 14px',
        background: 'rgba(0,0,0,0.70)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        fontSize: 11, flexShrink: 0,
      }}>
        <div style={{ color: isOpponentTurn ? '#FFD700' : 'rgba(255,255,255,0.32)' }}>
          {gameState?.isAnimating     ? 'Bolas em movimento…'
          : isOpponentTurn            ? `Aguardando ${gameState.currentPlayer === 1 ? p1Name : p2Name} jogar…`
          : gameState?.ballInHand     ? 'Posicione a bola branca'
          : gameState?.isAITurn       ? 'IA calculando…'
          : 'Arraste para mirar · TACADA = atirar'}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {isMultiplayer && (
            <span style={{
              background: 'rgba(26,106,255,0.2)', border: '1px solid rgba(26,106,255,0.4)',
              borderRadius: 6, padding: '2px 7px', fontSize: 10, color: '#6ea8fe', fontWeight: 700,
            }}>ONLINE</span>
          )}
          <span style={{ color: 'rgba(255,255,255,0.22)', fontSize: 10 }}>
            {modeLabel[selectedMode] ?? selectedMode} · T{gameState?.turnCount ?? 1}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setScreen('home')}>Sair</Button>
        </div>
      </div>

      {/* Game Over Modal */}
      <Modal open={gameOverOpen} title="Fim de Partida">
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 60, marginBottom: 10 }}>
            {isMultiplayer
              ? gameOverWinner === myPlayerNumber ? '🏆' : '😞'
              : gameOverWinner === 1 ? '🏆' : '😞'}
          </div>
          <div style={{
            fontSize: 22, fontWeight: 800, marginBottom: 6,
            color: (isMultiplayer ? gameOverWinner === myPlayerNumber : gameOverWinner === 1) ? '#FFD700' : '#ff5252',
          }}>
            {isMultiplayer
              ? gameOverWinner === myPlayerNumber ? 'Você Venceu!' : `${gameOverWinner === 1 ? p1Name : p2Name} Venceu!`
              : gameOverWinner === 1 ? `${p1Name} Venceu!` : `${p2Name} Venceu!`}
          </div>
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', marginBottom: 16 }}>
            Partida encerrada após {turnCount} turnos
          </div>
          {selectedMode !== 'practice' && (
            <div style={{
              fontSize: 16, fontWeight: 700,
              color: (isMultiplayer ? gameOverWinner === myPlayerNumber : gameOverWinner === 1) ? '#2ecc71' : '#e74c3c',
              padding: '10px 20px', borderRadius: 10, marginBottom: 20,
              background: (isMultiplayer ? gameOverWinner === myPlayerNumber : gameOverWinner === 1)
                ? 'rgba(46,204,113,0.1)' : 'rgba(231,76,60,0.1)',
              border: `1px solid ${(isMultiplayer ? gameOverWinner === myPlayerNumber : gameOverWinner === 1)
                ? 'rgba(46,204,113,0.3)' : 'rgba(231,76,60,0.3)'}`,
            }}>
              {(isMultiplayer ? gameOverWinner === myPlayerNumber : gameOverWinner === 1)
                ? `+${betAmount.toLocaleString('pt-BR')}`
                : `-${betAmount.toLocaleString('pt-BR')}`} moedas
            </div>
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            <Button variant="secondary" fullWidth onClick={() => { setGameOverOpen(false); setScreen('home'); }}>
              Menu
            </Button>
            <Button variant="primary" fullWidth onClick={() => {
              setGameOverOpen(false);
              setScreen(isMultiplayer ? 'home' : 'mode_select');
            }}>
              {isMultiplayer ? 'Voltar ao Menu' : 'Revanche'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Peer disconnected modal */}
      <Modal open={peerDisconnected} title="Conexão Encerrada">
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📡</div>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>
            {opponent} desconectou
          </div>
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', marginBottom: 20 }}>
            A partida foi encerrada.
          </div>
          <Button variant="primary" fullWidth onClick={() => setScreen('home')}>
            Voltar ao Menu
          </Button>
        </div>
      </Modal>
    </div>
  );
};
