import React, { useRef, useEffect, useCallback, useState, useLayoutEffect } from 'react';
import { GameEngine } from '../../game/GameEngine';
import type { GameMode, GameState, EngineCallbacks, Difficulty } from '../../types';
import { playSound, isSoundEnabled } from '../../utils/sounds';
import { getControlSettings } from '../../utils/controlSettings';

interface Props {
  mode: GameMode;
  p1Name: string;
  p2Name: string;
  betAmount: number;
  tableId: string;
  cueId: string;
  vsAI: boolean;
  difficulty: Difficulty;
  onStateChange: (s: GameState) => void;
  onTurnEnd?: (s: GameState) => void;
  onGameOver: (winner: 1 | 2) => void;
  onFoul: (reason: string) => void;
  engineRef: React.MutableRefObject<GameEngine | null>;
  isMultiplayer?: boolean;
  myPlayerNumber?: 1 | 2;
}

const rotBtnStyle: React.CSSProperties = {
  width: 54, height: 54, borderRadius: '50%',
  background: 'rgba(20,20,30,0.82)', border: '2px solid rgba(255,255,255,0.25)',
  color: '#fff', fontSize: 22, cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  touchAction: 'none', WebkitTapHighlightColor: 'transparent',
  backdropFilter: 'blur(4px)', flexShrink: 0,
};

export const GameCanvas: React.FC<Props> = ({
  mode, p1Name, p2Name, betAmount, tableId, cueId, vsAI, difficulty,
  onStateChange, onTurnEnd, onGameOver, onFoul, engineRef,
  isMultiplayer = false, myPlayerNumber = 1,
}) => {
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const sensitivity = useRef(getControlSettings().sensitivity).current;

  // Touch aim state
  const touchStartRef  = useRef<{ x: number; y: number } | null>(null);

  // Shoot button charge state
  const holdTimerRef   = useRef<ReturnType<typeof setInterval> | null>(null);
  const mobilePowerRef = useRef(0);
  const isChargingRef  = useRef(false);

  const [mobilePower, setMobilePower]           = useState(0);
  const [showMobilePowerBar, setShowMobilePowerBar] = useState(false);
  const [isPortrait, setIsPortrait]             = useState(false);
  const [gameState, setGameState]               = useState<GameState | null>(null);

  // Aim rotation button interval
  const aimRotateRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Portrait detection
  useEffect(() => {
    const check = () => setIsPortrait(window.innerHeight > window.innerWidth);
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  // Engine setup
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const callbacks: EngineCallbacks = {
      onStateChange: (s) => { setGameState(s); onStateChange(s); },
      onBallPocketed: () => {},
      onTurnEnd: (s) => {
        setGameState(s);
        onStateChange(s);
        onTurnEnd?.(s);
      },
      onGameOver,
      onFoul,
      onSound: (type) => { if (isSoundEnabled()) playSound(type); },
    };

    const engine = new GameEngine(canvas, callbacks);
    engine.startGame(mode, p1Name, p2Name, betAmount, tableId, cueId, vsAI, difficulty);
    engineRef.current = engine;

    const observer = new ResizeObserver(() => engine.resize());
    const container = containerRef.current;
    if (container) observer.observe(container);

    return () => {
      engine.destroy();
      engineRef.current = null;
      observer.disconnect();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Desktop mouse controls ───────────────────────────────────────────────
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    const v = engine.toVirtual(e.clientX, e.clientY);
    engine.setMousePosition(v.x, v.y);
  }, [engineRef]);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    const state = engine.getState();
    const v = engine.toVirtual(e.clientX, e.clientY);
    if (state.cegadaRemovalPending) {
      if (!isMultiplayer || state.cegadaRemovingPlayer === myPlayerNumber)
        engine.selectBallForRemoval(v.x, v.y);
      return;
    }
    if (state.ballInHand)           { engine.placeCueBall(v.x, v.y); return; }
    if (isMultiplayer && state.currentPlayer !== myPlayerNumber) return;
    engine.startCharging();
  }, [engineRef, isMultiplayer, myPlayerNumber]);

  const handleMouseUp = useCallback(() => {
    engineRef.current?.stopCharging();
  }, [engineRef]);

  // ── Mobile canvas touch = AIM ONLY (nunca atira) ───────────────────────
  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const engine = engineRef.current;
    if (!engine) return;
    const touch = e.touches[0];
    const v = engine.toVirtual(touch.clientX, touch.clientY);
    const state = engine.getState();

    // Ações especiais: remoção de bola, bola na mão
    if (state.cegadaRemovalPending) {
      if (!isMultiplayer || state.cegadaRemovingPlayer === myPlayerNumber)
        engine.selectBallForRemoval(v.x, v.y);
      return;
    }
    if (state.ballInHand) { engine.placeCueBall(v.x, v.y); return; }
    if (state.isAnimating || state.winner) return;
    if (isMultiplayer && state.currentPlayer !== myPlayerNumber) return;

    // Aponta mira para o toque inicial
    engine.setMousePosition(v.x, v.y);
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }, [engineRef]);

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const engine = engineRef.current;
    if (!engine) return;
    const touch = e.touches[0];
    const start = touchStartRef.current;
    if (!start) return;

    // Arrastar horizontalmente gira a mira
    const dx = touch.clientX - start.x;
    const rotDelta = (dx / 200) * Math.PI * sensitivity;
    engine.rotateAim(rotDelta);
    touchStartRef.current = { x: touch.clientX, y: start.y };
  }, [engineRef, sensitivity]);

  const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    touchStartRef.current = null;
    // Intencionalmente não atira — tacada é exclusiva do botão TACADA
  }, []);

  // ── Botão TACADA: segurar = carrega, soltar = atira ─────────────────────
  const handleShootStart = useCallback(() => {
    const engine = engineRef.current;
    const state  = engine?.getState();
    if (!engine || !state) return;
    if (state.isAnimating || state.winner || state.ballInHand ||
        state.cegadaRemovalPending || state.isAITurn) return;

    if (isMultiplayer && state.currentPlayer !== myPlayerNumber) return;
    isChargingRef.current  = true;
    mobilePowerRef.current = 0;
    setMobilePower(0);
    setShowMobilePowerBar(true);
    engine.setMobilePower(0);

    holdTimerRef.current = setInterval(() => {
      const next = Math.min(1, mobilePowerRef.current + 0.012);
      mobilePowerRef.current = next;
      setMobilePower(next);
      engine.setMobilePower(next);
    }, 16);
  }, [engineRef]);

  const handleShootEnd = useCallback(() => {
    if (!isChargingRef.current) return;
    isChargingRef.current = false;

    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    const engine = engineRef.current;
    const state  = engine?.getState();
    if (engine && state && !state.isAnimating && !state.winner) {
      engine.shoot();
    }

    setShowMobilePowerBar(false);
    setMobilePower(0);
    mobilePowerRef.current = 0;
    engineRef.current?.setMobilePower(0);
  }, [engineRef]);

  // ── Botões de rotação de mira ◀ ▶ ────────────────────────────────────
  const startRotate = useCallback((dir: 1 | -1) => {
    if (aimRotateRef.current) clearInterval(aimRotateRef.current);
    engineRef.current?.rotateAim(dir * 0.030);
    aimRotateRef.current = setInterval(() => {
      engineRef.current?.rotateAim(dir * 0.030);
    }, 16);
  }, [engineRef]);

  const stopRotate = useCallback(() => {
    if (aimRotateRef.current) { clearInterval(aimRotateRef.current); aimRotateRef.current = null; }
  }, []);

  useLayoutEffect(() => () => {
    if (aimRotateRef.current) clearInterval(aimRotateRef.current);
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
  }, []);

  const isMyTurn = !isMultiplayer || (!!gameState && gameState.currentPlayer === myPlayerNumber);
  const canAim = gameState && !gameState.isAnimating && !gameState.winner
    && !gameState.ballInHand && !gameState.cegadaRemovalPending && !gameState.isAITurn
    && isMyTurn;

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1, minHeight: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: '#050302', overflow: 'hidden', position: 'relative',
      }}
    >
      {/* Overlay: vire o celular */}
      {isPortrait && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 200,
          background: 'rgba(0,0,0,0.96)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 18,
        }}>
          <div style={{
            fontSize: 70, lineHeight: 1,
            transform: 'rotate(90deg)', display: 'inline-block',
            transition: 'transform 0.4s',
          }}>📱</div>
          <div style={{
            color: '#fff', fontSize: 20, fontWeight: 800, textAlign: 'center',
            marginTop: 8,
          }}>Vire o celular na horizontal</div>
          <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: 13, textAlign: 'center' }}>
            O jogo funciona apenas em modo paisagem
          </div>
        </div>
      )}

      {/* Canvas principal */}
      <canvas
        ref={canvasRef}
        style={{ display: 'block', maxWidth: '100%', maxHeight: '100%', touchAction: 'none' }}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      />

      {/* Controles mobile: ◀  TACADA  ▶ */}
      <div style={{
        position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)',
        display: 'flex', gap: 10, zIndex: 20, userSelect: 'none', alignItems: 'center',
      }}>
        <button
          onPointerDown={() => startRotate(-1)}
          onPointerUp={stopRotate}
          onPointerLeave={stopRotate}
          onPointerCancel={stopRotate}
          style={rotBtnStyle}
        >◀</button>

        {/* Botão TACADA — segurar para carregar, soltar para atirar */}
        <button
          onPointerDown={handleShootStart}
          onPointerUp={handleShootEnd}
          onPointerLeave={handleShootEnd}
          onPointerCancel={handleShootEnd}
          style={{
            width: 96, height: 54, borderRadius: 28,
            background: canAim
              ? 'linear-gradient(135deg, rgba(20,160,70,0.92), rgba(10,100,50,0.92))'
              : 'rgba(40,40,40,0.7)',
            border: `2px solid ${canAim ? 'rgba(46,204,113,0.7)' : 'rgba(255,255,255,0.1)'}`,
            color: canAim ? '#fff' : 'rgba(255,255,255,0.3)',
            fontSize: 14, fontWeight: 800, cursor: canAim ? 'pointer' : 'default',
            touchAction: 'none', WebkitTapHighlightColor: 'transparent',
            backdropFilter: 'blur(4px)', letterSpacing: 1,
            boxShadow: canAim ? '0 0 12px rgba(46,204,113,0.3)' : 'none',
            transition: 'background 0.2s, border 0.2s, box-shadow 0.2s',
            flexShrink: 0,
          }}
        >TACADA</button>

        <button
          onPointerDown={() => startRotate(1)}
          onPointerUp={stopRotate}
          onPointerLeave={stopRotate}
          onPointerCancel={stopRotate}
          style={rotBtnStyle}
        >▶</button>
      </div>

      {/* Barra de força */}
      {showMobilePowerBar && (
        <div style={{
          position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
          width: 38, height: 210, background: 'rgba(0,0,0,0.70)',
          borderRadius: 20, border: '2px solid rgba(255,255,255,0.18)',
          display: 'flex', flexDirection: 'column-reverse',
          alignItems: 'center', padding: '5px 6px', zIndex: 15,
          backdropFilter: 'blur(6px)',
        }}>
          <div style={{
            width: 20, height: `${mobilePower * 180}px`, minHeight: 0,
            background: mobilePower > 0.8 ? '#f44336' : mobilePower > 0.5 ? '#ffeb3b' : '#00e676',
            borderRadius: 10, transition: 'height 40ms linear, background 200ms',
            boxShadow: `0 0 10px ${mobilePower > 0.8 ? '#f44' : mobilePower > 0.5 ? '#ffb' : '#0e6'}`,
          }} />
          <div style={{
            position: 'absolute', top: 6, fontSize: 11, color: '#fff',
            fontWeight: 800, textAlign: 'center',
          }}>{Math.round(mobilePower * 100)}%</div>
          <div style={{
            position: 'absolute', bottom: 6, fontSize: 9,
            color: 'rgba(255,255,255,0.45)', textAlign: 'center',
            letterSpacing: 1, textTransform: 'uppercase',
          }}>Força</div>
        </div>
      )}
    </div>
  );
};
