import React from 'react';
import type { GameState } from '../../types';
import { BALL_COLORS } from '../../constants';
import { SpinSelector } from './SpinSelector';
import { EVEN_BALLS, ODD_BALLS } from '../../game/modes/ParImpar';
import { P1_BALLS, P2_BALLS, TEAM1_COLOR, TEAM2_COLOR } from '../../game/modes/FourByFour';

interface Props {
  state: GameState;
  p1Name: string;
  p2Name: string;
  onSpinChange: (x: number, y: number) => void;
  foulMessage: string;
}

export const GameHUD: React.FC<Props> = ({ state, p1Name, p2Name, onSpinChange, foulMessage }) => {
  const { currentPlayer, turnCount, power, spin, isAnimating, ballInHand, winner, mode } = state;

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '1fr auto 1fr',
      alignItems: 'center',
      gap: 10,
      padding: '7px 14px',
      background: 'rgba(0,0,0,0.65)',
      backdropFilter: 'blur(12px)',
      borderBottom: '1px solid rgba(255,255,255,0.07)',
      minHeight: 64,
    }}>
      {/* ── Left: Player 1 ─────────────────────────────────────────────── */}
      <div>
        {mode === 'bolinho'   && <BolinhoPanel state={state} player={1} name={p1Name} />}
        {mode === 'odd_even'  && <ParImparPanel state={state} player={1} name={p1Name} />}
        {mode === '4x4'       && <FourByFourPanel state={state} player={1} name={p1Name} />}
        {(mode === 'eight_ball' || mode === 'nine_ball' || mode === 'practice' || mode === 'vs_ai') && (
          <EightBallPanel state={state} player={1} name={p1Name} />
        )}
      </div>

      {/* ── Center ──────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', letterSpacing: 2, textTransform: 'uppercase' }}>
          Turno {turnCount}
        </div>

        {winner ? (
          <div style={{ fontSize: 15, fontWeight: 800, color: '#FFD700' }}>
            {winner === 1 ? p1Name : p2Name} venceu! 🏆
          </div>
        ) : (
          <>
            <div style={{
              padding: '3px 11px',
              background: currentPlayer === 1 ? 'rgba(30,100,50,0.8)' : 'rgba(20,55,100,0.8)',
              borderRadius: 20,
              fontSize: 11, fontWeight: 600, color: '#fff',
              border: `1px solid ${currentPlayer === 1 ? '#2e9e50' : '#2e6ea0'}`,
              whiteSpace: 'nowrap',
            }}>
              {state.isAITurn ? '🤖 IA…'
                : ballInHand   ? '✋ Bola na mão'
                : isAnimating  ? '🎱 Em jogo…'
                : `🎯 ${currentPlayer === 1 ? p1Name : p2Name}`}
            </div>

            <div style={{ width: 100, height: 5, background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${power * 100}%`,
                background: power > 0.8 ? '#f44336' : power > 0.5 ? '#ffeb3b' : '#00e676',
                borderRadius: 3,
                transition: 'width 50ms linear',
              }} />
            </div>
          </>
        )}

        {foulMessage && (
          <div style={{
            fontSize: 10, color: '#ff5252', fontWeight: 600,
            padding: '2px 7px', background: 'rgba(255,82,82,0.12)',
            borderRadius: 4, border: '1px solid rgba(255,82,82,0.28)',
            maxWidth: 180, textAlign: 'center',
          }}>
            {foulMessage}
          </div>
        )}
      </div>

      {/* ── Right: Player 2 + Spin ──────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
        <div>
          {mode === 'bolinho'   && <BolinhoPanel state={state} player={2} name={p2Name} align="right" />}
          {mode === 'odd_even'  && <ParImparPanel state={state} player={2} name={p2Name} align="right" />}
          {mode === '4x4'       && <FourByFourPanel state={state} player={2} name={p2Name} align="right" />}
          {(mode === 'eight_ball' || mode === 'nine_ball' || mode === 'practice' || mode === 'vs_ai') && (
            <EightBallPanel state={state} player={2} name={p2Name} align="right" />
          )}
        </div>
        <div style={{ borderLeft: '1px solid rgba(255,255,255,0.08)', paddingLeft: 8 }}>
          <SpinSelector
            spin={spin}
            onChange={onSpinChange}
            disabled={isAnimating || !!winner || ballInHand}
          />
        </div>
      </div>
    </div>
  );
};

// ─── Mode-specific panels ──────────────────────────────────────────────────

interface PanelProps {
  state: GameState;
  player: 1 | 2;
  name: string;
  align?: 'left' | 'right';
}

// ── Eight/Nine Ball ────────────────────────────────────────────────────────
const EightBallPanel: React.FC<PanelProps> = ({ state, player, name, align = 'left' }) => {
  const isActive = state.currentPlayer === player && !state.winner;
  const group = player === 1 ? state.player1Group : state.player2Group;
  const groupColor = group === 'solids' ? '#F0C015' : group === 'stripes' ? '#40c4ff' : 'rgba(255,255,255,0.3)';

  const ballsLeft = group
    ? state.balls.filter(b => !b.pocketed && (
        group === 'solids'  ? (b.id >= 1 && b.id <= 7)  :
        group === 'stripes' ? (b.id >= 9 && b.id <= 15) : false
      )).length
    : null;

  return (
    <PlayerCard name={name} isActive={isActive} align={align}>
      {state.groupsAssigned && group ? (
        <div style={{ fontSize: 10, color: groupColor, fontWeight: 500, marginTop: 2 }}>
          {group === 'solids' ? '● Sólidas' : '◎ Listradas'} · {ballsLeft} restantes
        </div>
      ) : (
        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', marginTop: 2 }}>
          aguardando break…
        </div>
      )}
    </PlayerCard>
  );
};

// ── Bolinho ────────────────────────────────────────────────────────────────
const BolinhoPanel: React.FC<PanelProps> = ({ state, player, name, align = 'left' }) => {
  const isActive = state.currentPlayer === player && !state.winner;
  const score  = state.bolinhoScores?.[player - 1] ?? 0;
  const maxScore = 7;
  const pct    = score / maxScore;
  const barColor = pct > 0.7 ? '#FFD700' : pct > 0.4 ? '#00e676' : '#40c4ff';

  return (
    <PlayerCard name={name} isActive={isActive} align={align}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
        <div style={{ width: 70, height: 5, background: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' }}>
          <div style={{ width: `${pct * 100}%`, height: '100%', background: barColor, borderRadius: 3 }} />
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, color: barColor }}>{score}/{maxScore}</span>
      </div>
      <div style={{ display: 'flex', gap: 3, marginTop: 3 }}>
        {Array.from({ length: maxScore }).map((_, i) => (
          <div key={i} style={{
            width: 7, height: 7, borderRadius: '50%',
            background: i < score ? '#FFD700' : 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.15)',
          }} />
        ))}
      </div>
    </PlayerCard>
  );
};

// ── Par/Ímpar ─────────────────────────────────────────────────────────────
const ParImparPanel: React.FC<PanelProps> = ({ state, player, name, align = 'left' }) => {
  const isActive = state.currentPlayer === player && !state.winner;
  const choice = state.parImparChoice?.[player - 1] ?? (player === 1 ? 'odd' : 'even');
  const myBalls = choice === 'even' ? EVEN_BALLS : ODD_BALLS;
  const label   = choice === 'even' ? 'PARES' : 'ÍMPARES';
  const labelColor = choice === 'even' ? '#40c4ff' : '#FFD700';

  return (
    <PlayerCard name={name} isActive={isActive} align={align}>
      <div style={{ fontSize: 10, color: labelColor, fontWeight: 700, marginTop: 2 }}>{label}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2, marginTop: 3, maxWidth: 130 }}>
        {myBalls.map(id => {
          const ball = state.balls.find(b => b.id === id);
          const pocketed = !ball || ball.pocketed;
          const color = BALL_COLORS[id] ?? '#888';
          return (
            <div key={id} style={{
              width: 14, height: 14, borderRadius: '50%',
              background: pocketed ? 'rgba(255,255,255,0.07)' : color,
              border: `1px solid ${pocketed ? 'rgba(255,255,255,0.12)' : color}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 7, fontWeight: 700,
              color: pocketed ? 'rgba(255,255,255,0.2)' : (id === 8 ? '#fff' : '#111'),
              opacity: pocketed ? 0.4 : 1,
              transition: 'all 0.3s',
            }}>
              {id}
            </div>
          );
        })}
      </div>
    </PlayerCard>
  );
};

// ── 4x4 ───────────────────────────────────────────────────────────────────
const FourByFourPanel: React.FC<PanelProps> = ({ state, player, name, align = 'left' }) => {
  const isActive = state.currentPlayer === player && !state.winner;
  // In 4x4: P1 = Red, P2 = Yellow. Each player's goal is to eliminate OPPONENT's balls.
  const myBalls  = player === 1 ? P1_BALLS  : P2_BALLS;
  const teamColor = player === 1 ? TEAM1_COLOR : TEAM2_COLOR;
  const teamLabel = player === 1 ? '🔴 Vermelho' : '🟡 Amarelo';

  const remaining = myBalls.filter(id => {
    const b = state.balls.find(ball => ball.id === id);
    return b && !b.pocketed;
  });

  return (
    <PlayerCard name={name} isActive={isActive} align={align}>
      <div style={{ fontSize: 10, color: teamColor, fontWeight: 700, marginTop: 2 }}>
        {teamLabel}
      </div>
      <div style={{ display: 'flex', gap: 5, marginTop: 4, alignItems: 'center' }}>
        {myBalls.map(id => {
          const ball = state.balls.find(b => b.id === id);
          const alive = ball && !ball.pocketed;
          return (
            <div key={id} style={{
              width: 18, height: 18, borderRadius: '50%',
              background: alive ? teamColor : 'rgba(255,255,255,0.06)',
              border: `2px solid ${alive ? teamColor : 'rgba(255,255,255,0.1)'}`,
              boxShadow: alive ? `0 0 6px ${teamColor}66` : 'none',
              opacity: alive ? 1 : 0.3,
              transition: 'all 0.35s',
            }} />
          );
        })}
        <span style={{ fontSize: 10, fontWeight: 700, color: remaining.length > 0 ? 'rgba(255,255,255,0.6)' : '#2ecc71', marginLeft: 2 }}>
          {remaining.length > 0 ? `${remaining.length}/4` : '✓'}
        </span>
      </div>
      {state.cegadaRemovalPending && state.cegadaRemovingPlayer === player && (
        <div style={{
          fontSize: 10, color: '#FFD700', fontWeight: 700, marginTop: 3,
          animation: 'pulse 0.8s infinite',
        }}>
          ← Clique para retirar uma bola
        </div>
      )}
    </PlayerCard>
  );
};

// ─── Shared card shell ────────────────────────────────────────────────────

interface CardProps {
  name: string;
  isActive: boolean;
  align?: 'left' | 'right';
  children: React.ReactNode;
}

const PlayerCard: React.FC<CardProps> = ({ name, isActive, align = 'left', children }) => (
  <div style={{
    padding: '5px 9px',
    borderRadius: 8,
    background: isActive ? 'rgba(255,255,255,0.06)' : 'transparent',
    border: isActive ? '1px solid rgba(255,255,255,0.13)' : '1px solid transparent',
    textAlign: align,
    transition: 'all 0.25s',
  }}>
    <div style={{ fontSize: 12, fontWeight: 700, color: isActive ? '#fff' : 'rgba(255,255,255,0.45)' }}>
      {name}
    </div>
    {children}
  </div>
);
