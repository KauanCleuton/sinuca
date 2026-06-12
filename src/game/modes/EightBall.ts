import type { Ball, GameState, BallGroup } from '../../types';
import { RACK_APEX_X, RACK_APEX_Y, BALL_R, CUE_START_X, CUE_START_Y } from '../../constants';
import { createBall } from '../physics';

// Standard 8-ball rack configuration
// Row 0: ball 1 (apex)
// Row 2: ball 8 (center)
// Corners of row 4: one solid, one stripe
const ROW_DX = BALL_R * 2 * Math.cos(Math.PI / 6); // horizontal spacing between rows
const ROW_DY = BALL_R * 2;                           // vertical spacing within row

function rackPositions(): Array<{ row: number; col: number }> {
  // Triangle: row 0=1 ball, row 1=2 balls, ..., row 4=5 balls
  const pos: Array<{ row: number; col: number }> = [];
  for (let row = 0; row <= 4; row++) {
    for (let col = 0; col <= row; col++) {
      pos.push({ row, col });
    }
  }
  return pos;
}

export function createEightBallRack(): Ball[] {
  const balls: Ball[] = [];

  // Cue ball
  balls.push(createBall(0, CUE_START_X, CUE_START_Y));

  // Build ball assignment for triangle
  // Position indices: row 0 = [0], row 1 = [1,2], row 2 = [3,4,5], row 3 = [6,7,8,9], row 4 = [10,11,12,13,14]
  // Ball 8 goes to index 4 (center of row 2)
  // Corners of row 4 (indices 10, 14): one solid (1-7), one stripe (9-15)
  const solids = shuffle([1, 2, 3, 4, 5, 6, 7]);
  const stripes = shuffle([9, 10, 11, 12, 13, 14, 15]);

  // Slot 0: apex = ball 1 (or any solid)
  // Slot 4 (center row2): ball 8
  // Slot 10 (corner row4 TL): solid
  // Slot 14 (corner row4 BL): stripe
  const assignment: number[] = new Array(15).fill(0);
  assignment[4] = 8; // center → ball 8

  // Corner slots
  assignment[10] = solids.pop()!;
  assignment[14] = stripes.pop()!;

  // Fill remaining with remaining solids and stripes mixed
  const remaining = shuffle([...solids, ...stripes]);
  let ri = 0;
  for (let i = 0; i < 15; i++) {
    if (assignment[i] === 0) {
      assignment[i] = remaining[ri++];
    }
  }

  const positions = rackPositions();
  positions.forEach((pos, i) => {
    const x = RACK_APEX_X + pos.row * ROW_DX;
    const y = RACK_APEX_Y + (pos.col - pos.row / 2) * ROW_DY;
    balls.push(createBall(assignment[i], x, y));
  });

  return balls;
}

export function createNineBallRack(): Ball[] {
  const balls: Ball[] = [];
  balls.push(createBall(0, CUE_START_X, CUE_START_Y));

  // Diamond formation: 1,2,3,4,5,6,7,8,9
  // Position: 1 at apex, 9 in center
  const diamondLayout = [
    [1],
    [2, 3],
    [4, 9, 5],
    [6, 7],
    [8],
  ];

  diamondLayout.forEach((row, ri) => {
    const numBalls = row.length;
    const rowX = RACK_APEX_X + ri * ROW_DX;
    const startY = RACK_APEX_Y - ((numBalls - 1) / 2) * ROW_DY;
    row.forEach((id, ci) => {
      balls.push(createBall(id, rowX, startY + ci * ROW_DY));
    });
  });

  return balls;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function getBallGroup(id: number): BallGroup | null {
  if (id >= 1 && id <= 7) return 'solids';
  if (id >= 9 && id <= 15) return 'stripes';
  return null;
}

export function isBallGroup(id: number, group: BallGroup): boolean {
  if (group === 'solids')  return id >= 1  && id <= 7;
  if (group === 'stripes') return id >= 9  && id <= 15;
  return false;
}

export interface TurnResult {
  continuesTurn: boolean;
  switchTurn: boolean;
  foul: boolean;
  foulReason: string;
  gameOver: boolean;
  winner: 1 | 2 | null;
  newBallInHand: boolean;
}

export function evaluateEightBallTurn(state: GameState): TurnResult {
  const {
    currentPlayer, pocketedThisTurn, firstHitThisTurn,
    cueBallPocketed, balls, player1Group, player2Group,
    groupsAssigned, isBreakShot,
  } = state;

  const myGroup = currentPlayer === 1 ? player1Group : player2Group;
  const result: TurnResult = {
    continuesTurn: false,
    switchTurn: true,
    foul: false,
    foulReason: '',
    gameOver: false,
    winner: null,
    newBallInHand: false,
  };

  // ─── Foul: cue ball pocketed ───────────────────────────────────────────────
  if (cueBallPocketed) {
    result.foul = true;
    result.foulReason = 'Bola branca encaçapada! Falta.';
    result.newBallInHand = true;
    result.switchTurn = true;
    return result;
  }

  // ─── Break shot special rules ──────────────────────────────────────────────
  if (isBreakShot) {
    // If ball 8 pocketed on break → re-rack
    if (pocketedThisTurn.includes(8)) {
      result.gameOver = true;
      result.winner = null; // re-rack, no winner
      return result;
    }
    // Must pocket at least one ball on break, else switch turn
    if (pocketedThisTurn.length > 0) {
      result.continuesTurn = true;
      result.switchTurn = false;
    }
    return result;
  }

  // ─── Foul: no ball touched ─────────────────────────────────────────────────
  if (!firstHitThisTurn && pocketedThisTurn.length === 0) {
    result.foul = true;
    result.foulReason = 'Nenhuma bola tocada. Falta.';
    result.newBallInHand = true;
    return result;
  }

  // ─── Foul: wrong ball touched first (after groups assigned) ───────────────
  if (groupsAssigned && firstHitThisTurn !== null && myGroup) {
    const firstGroup = getBallGroup(firstHitThisTurn);
    const shouldBeEight = ballsLeftInGroup(balls, myGroup) === 0;
    if (shouldBeEight) {
      if (firstHitThisTurn !== 8) {
        result.foul = true;
        result.foulReason = 'Deve tocar a bola 8 primeiro. Falta.';
        result.newBallInHand = true;
        return result;
      }
    } else if (firstGroup !== myGroup) {
      result.foul = true;
      result.foulReason = `Tocou na bola errada. Deve tocar em ${myGroup === 'solids' ? 'sólidas (1-7)' : 'listradas (9-15)'} primeiro. Falta.`;
      result.newBallInHand = true;
      return result;
    }
  }

  // ─── Check if ball 8 was pocketed ─────────────────────────────────────────
  if (pocketedThisTurn.includes(8)) {
    if (!groupsAssigned || !myGroup) {
      // Pocketed 8-ball before groups assigned → lose
      result.gameOver = true;
      result.winner = currentPlayer === 1 ? 2 : 1;
      return result;
    }
    if (ballsLeftInGroup(balls, myGroup) > 0) {
      // Pocketed 8-ball too early → lose
      result.gameOver = true;
      result.winner = currentPlayer === 1 ? 2 : 1;
      return result;
    }
    // All group cleared and pocketed 8 → win!
    result.gameOver = true;
    result.winner = currentPlayer;
    return result;
  }

  // ─── Assign groups on first pocket after break ────────────────────────────
  if (!groupsAssigned && pocketedThisTurn.length > 0) {
    const firstPocketed = pocketedThisTurn.find(id => id !== 8 && id !== 0);
    if (firstPocketed) {
      const pg = getBallGroup(firstPocketed);
      // groups will be assigned by GameEngine after this return
      result.continuesTurn = true;
      result.switchTurn = false;
      return result;
    }
  }

  // ─── Did current player pocket their own balls? ───────────────────────────
  if (groupsAssigned && myGroup) {
    const myBallsPocketed = pocketedThisTurn.filter(id => isBallGroup(id, myGroup));
    if (myBallsPocketed.length > 0) {
      result.continuesTurn = true;
      result.switchTurn = false;
      return result;
    }
  } else if (!groupsAssigned && pocketedThisTurn.length > 0) {
    result.continuesTurn = true;
    result.switchTurn = false;
    return result;
  }

  return result; // switch turn
}

function ballsLeftInGroup(balls: Ball[], group: BallGroup): number {
  return balls.filter(b => !b.pocketed && isBallGroup(b.id, group)).length;
}

export function evaluateNineBallTurn(state: GameState): TurnResult {
  const { pocketedThisTurn, firstHitThisTurn, cueBallPocketed, balls, currentPlayer } = state;

  const result: TurnResult = {
    continuesTurn: false, switchTurn: true, foul: false,
    foulReason: '', gameOver: false, winner: null, newBallInHand: false,
  };

  if (cueBallPocketed) {
    result.foul = true; result.foulReason = 'Bola branca encaçapada! Falta.';
    result.newBallInHand = true; return result;
  }

  const activeBalls = balls.filter(b => !b.pocketed && b.id > 0).sort((a, b) => a.id - b.id);
  const lowestId = activeBalls[0]?.id;

  if (!firstHitThisTurn || firstHitThisTurn !== lowestId) {
    result.foul = true;
    result.foulReason = `Deve tocar a bola ${lowestId} primeiro. Falta.`;
    result.newBallInHand = true; return result;
  }

  if (pocketedThisTurn.includes(9)) {
    result.gameOver = true; result.winner = currentPlayer; return result;
  }

  if (pocketedThisTurn.length > 0) {
    result.continuesTurn = true; result.switchTurn = false;
  }

  return result;
}
