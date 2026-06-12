import type { Ball, GameState, Difficulty, SpinState } from '../types';
import type { BallGroup } from '../types';
import { BALL_R, POCKETS, PLAY_LEFT, PLAY_RIGHT, PLAY_TOP, PLAY_BOTTOM } from '../constants';
import { isBallGroup, getBallGroup } from './modes/EightBall';
import { P1_BALLS, P2_BALLS } from './modes/FourByFour';

export interface AIShot {
  angle: number;
  power: number;
  spin: SpinState;
  confidence: number;
}

function labelFromSpin(x: number, y: number): SpinState['label'] {
  if (Math.abs(x) < 0.2 && Math.abs(y) < 0.2) return 'Center (Stun)';
  if (y > 0.3 && Math.abs(x) < 0.3)  return 'Follow';
  if (y < -0.3 && Math.abs(x) < 0.3) return 'Draw';
  if (x > 0.3 && Math.abs(y) < 0.3)  return 'Right English';
  if (x < -0.3 && Math.abs(y) < 0.3) return 'Left English';
  if (y > 0.2 && x > 0.2)  return 'Follow Right';
  if (y > 0.2 && x < -0.2) return 'Follow Left';
  if (y < -0.2 && x > 0.2) return 'Draw Right';
  return 'Draw Left';
}

function makeSpin(x: number, y: number): SpinState {
  return { x, y, label: labelFromSpin(x, y) };
}

// Distance from point to line segment
function ptSegDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Check if shot path from cueBall in direction (dx,dy) hits any obstacle ball before the target
function isPathClear(cueBall: Ball, targetBall: Ball, balls: Ball[]): boolean {
  const ghostX = cueBall.x + (targetBall.x - cueBall.x) - (targetBall.x - cueBall.x) / Math.hypot(targetBall.x - cueBall.x, targetBall.y - cueBall.y) * BALL_R * 2;
  const ghostY = cueBall.y + (targetBall.y - cueBall.y) - (targetBall.y - cueBall.y) / Math.hypot(targetBall.x - cueBall.x, targetBall.y - cueBall.y) * BALL_R * 2;

  for (const b of balls) {
    if (b.pocketed || b.id === 0 || b.id === targetBall.id) continue;
    const d = ptSegDist(b.x, b.y, cueBall.x, cueBall.y, ghostX, ghostY);
    if (d < BALL_R * 2.1) return false;
  }
  return true;
}

// Check if target ball path to pocket is clear
function isPocketPathClear(targetBall: Ball, pocket: { x: number; y: number }, balls: Ball[]): boolean {
  for (const b of balls) {
    if (b.pocketed || b.id === targetBall.id || b.id === 0) continue;
    const d = ptSegDist(b.x, b.y, targetBall.x, targetBall.y, pocket.x, pocket.y);
    if (d < BALL_R * 2.1) return false;
  }
  return true;
}

interface ShotCandidate {
  angle: number;
  power: number;
  spin: SpinState;
  score: number;
  targetId: number;
}

export function computeAIShot(state: GameState, difficulty: Difficulty): AIShot {
  const cueBall = state.balls.find(b => b.id === 0 && !b.pocketed);
  if (!cueBall) return fallbackShot();

  const myGroup: BallGroup | null = state.currentPlayer === 1
    ? state.player1Group
    : state.player2Group;

  const candidates: ShotCandidate[] = [];

  // Determine which balls are legal targets
  const group = myGroup; // local const for TS narrowing inside callbacks
  const legalBalls = state.balls.filter(b => {
    if (b.pocketed || b.id === 0) return false;
    // 4x4: AI (player 2, Yellow) targets P1's balls (Red)
    if (state.mode === '4x4') {
      const opponentBalls = state.currentPlayer === 1 ? P2_BALLS : P1_BALLS;
      return opponentBalls.includes(b.id);
    }
    if (!state.groupsAssigned) return b.id !== 8;
    if (group) {
      const remaining = state.balls.filter(b2 => !b2.pocketed && isBallGroup(b2.id, group));
      if (remaining.length === 0) return b.id === 8;
      return isBallGroup(b.id, group);
    }
    return true;
  });

  for (const target of legalBalls) {
    for (const pocket of POCKETS) {
      // Direction from target ball to pocket
      const tpDx = pocket.x - target.x;
      const tpDy = pocket.y - target.y;
      const tpLen = Math.hypot(tpDx, tpDy);
      if (tpLen < 1) continue;
      const tpNx = tpDx / tpLen, tpNy = tpDy / tpLen;

      // Ghost ball position: cue ball center must be at target - 2R * direction
      const ghostX = target.x - tpNx * BALL_R * 2;
      const ghostY = target.y - tpNy * BALL_R * 2;

      // Check ghost ball is on table
      if (ghostX < PLAY_LEFT + BALL_R || ghostX > PLAY_RIGHT - BALL_R ||
          ghostY < PLAY_TOP + BALL_R  || ghostY > PLAY_BOTTOM - BALL_R) continue;

      // Aim angle from cue ball to ghost ball position
      const agDx = ghostX - cueBall.x;
      const agDy = ghostY - cueBall.y;
      const agLen = Math.hypot(agDx, agDy);
      if (agLen < 1) continue;
      const angle = Math.atan2(agDy, agDx);

      // Check paths are clear
      if (!isPathClear(cueBall, target, state.balls)) continue;
      if (!isPocketPathClear(target, pocket, state.balls)) continue;

      // Score this shot
      const dist = agLen + tpLen;
      const angleDifficulty = Math.abs(Math.cos(Math.atan2(tpNy, tpNx) - Math.atan2(agDy, agDx)));
      let score = angleDifficulty * 100 - dist * 0.1;

      // Prefer ball 8 when that's the target
      if (target.id === 8) score += 50;

      // Choose spin based on shot needs
      // Use draw when we need cue ball to come back (defensive), follow for offense
      const spinY = score > 50 ? 0.3 : -0.2; // slight follow on good shots, draw on defensive
      const spinX = 0;
      const spin = makeSpin(spinX, spinY);

      const power = Math.min(0.95, 0.4 + dist / 400);

      candidates.push({ angle, power, score, spin, targetId: target.id });
    }
  }

  if (candidates.length === 0) {
    return safetyShot(cueBall, state.balls, difficulty);
  }

  // Sort by score
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];

  // Apply accuracy error based on difficulty
  const errorMap: Record<Difficulty, number> = {
    easy: 0.18,
    medium: 0.08,
    hard: 0.03,
    professional: 0.005,
  };
  const error = errorMap[difficulty];
  const angleError = (Math.random() - 0.5) * 2 * error;
  const powerError = (Math.random() - 0.5) * 0.2 * (error / 0.1);

  // Advanced AI uses more spin
  let spin = best.spin;
  if (difficulty === 'hard' || difficulty === 'professional') {
    // Use draw to avoid scratches, follow for run-outs
    const spinY = Math.random() > 0.5 ? 0.4 : -0.3;
    const spinX = (Math.random() - 0.5) * 0.4;
    spin = makeSpin(spinX, spinY);
  }

  return {
    angle: best.angle + angleError,
    power: Math.max(0.15, Math.min(1, best.power + powerError)),
    spin,
    confidence: best.score,
  };
}

function safetyShot(cueBall: Ball, balls: Ball[], difficulty: Difficulty): AIShot {
  // Just hit something, aim for a wall
  const nearestBall = balls.filter(b => !b.pocketed && b.id !== 0)
    .sort((a, b) => Math.hypot(a.x - cueBall.x, a.y - cueBall.y) - Math.hypot(b.x - cueBall.x, b.y - cueBall.y))[0];

  if (!nearestBall) {
    return { angle: Math.random() * Math.PI * 2, power: 0.3, spin: makeSpin(0, 0), confidence: 0 };
  }

  const angle = Math.atan2(nearestBall.y - cueBall.y, nearestBall.x - cueBall.x);
  const errorMap: Record<Difficulty, number> = { easy: 0.3, medium: 0.15, hard: 0.05, professional: 0.01 };
  return {
    angle: angle + (Math.random() - 0.5) * errorMap[difficulty],
    power: 0.25 + Math.random() * 0.25,
    spin: makeSpin(0, -0.3),
    confidence: 0,
  };
}

function fallbackShot(): AIShot {
  return { angle: 0, power: 0.3, spin: makeSpin(0, 0), confidence: 0 };
}
