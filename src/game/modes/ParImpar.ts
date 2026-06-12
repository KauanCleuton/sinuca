import type { Ball, GameState } from '../../types';
import { RACK_APEX_X, RACK_APEX_Y, BALL_R, CUE_START_X, CENTER_Y } from '../../constants';
import { createBall } from '../physics';

export const EVEN_BALLS = [2, 4, 6, 8, 10, 12, 14];
export const ODD_BALLS  = [1, 3, 5, 7, 9, 11, 13, 15];

const ROW_DX = BALL_R * 2 * Math.cos(Math.PI / 6);
const ROW_DY = BALL_R * 2;

function shuffle<T>(a: T[]): T[] {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Full 15-ball triangle for Par/Ímpar */
export function createParImparRack(): Ball[] {
  const balls: Ball[] = [];
  balls.push(createBall(0, CUE_START_X, CENTER_Y));

  // Build triangle: 5 rows
  const ids = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  let idx = 0;
  for (let row = 0; row <= 4; row++) {
    for (let col = 0; col <= row; col++) {
      const x = RACK_APEX_X + row * ROW_DX;
      const y = RACK_APEX_Y + (col - row / 2) * ROW_DY;
      balls.push(createBall(ids[idx++], x, y));
    }
  }
  return balls;
}

export interface ParImparResult {
  cegou: boolean;
  continuesTurn: boolean;
  switchTurn: boolean;
  foul: boolean;
  foulReason: string;
  gameOver: boolean;
  winner: 1 | 2 | null;
  newBallInHand: boolean;
}

export function isParImparBall(id: number, choice: 'even' | 'odd'): boolean {
  if (choice === 'even') return EVEN_BALLS.includes(id);
  return ODD_BALLS.includes(id);
}

export function getMyChoice(state: GameState): 'even' | 'odd' {
  const p = state.currentPlayer;
  return p === 1 ? (state.parImparChoice?.[0] ?? 'odd') : (state.parImparChoice?.[1] ?? 'even');
}

export function evaluateParImparTurn(state: GameState): ParImparResult {
  const {
    currentPlayer, cueBallPocketed, pocketedThisTurn,
    firstHitThisTurn, balls,
  } = state;

  const myChoice = getMyChoice(state);

  const result: ParImparResult = {
    cegou: false,
    continuesTurn: false, switchTurn: true,
    foul: false, foulReason: '', gameOver: false, winner: null, newBallInHand: false,
  };

  if (cueBallPocketed) {
    result.foul = true; result.foulReason = 'Bola branca encaçapada. Falta!';
    result.newBallInHand = true; return result;
  }

  // Cegada: touched no ball at all — opponent removes one of your group's balls
  if (!firstHitThisTurn) {
    result.cegou = true;
    return result;
  }

  // Touched wrong group first — classic foul (ball in hand)
  const firstIsOwn = isParImparBall(firstHitThisTurn, myChoice);
  if (!firstIsOwn) {
    result.foul = true;
    result.foulReason = `Deve tocar em ${myChoice === 'even' ? 'PARES' : 'ÍMPARES'} primeiro. Falta!`;
    result.newBallInHand = true; return result;
  }

  // Check win
  // balls.pocketed is already true for balls pocketed this turn when evaluator runs,
  // so myBallsLeft gives the ACTUAL remaining count — no subtraction needed.
  const myBallsLeft = balls.filter(b => !b.pocketed && isParImparBall(b.id, myChoice)).length;
  const myPocketed  = pocketedThisTurn.filter(id => isParImparBall(id, myChoice));

  if (myBallsLeft === 0) {
    result.gameOver = true; result.winner = currentPlayer; return result;
  }

  if (myPocketed.length > 0) {
    result.continuesTurn = true; result.switchTurn = false;
  }

  return result;
}
