import type { Ball, GameState } from '../../types';
import { RACK_APEX_X, BALL_R, CUE_START_X, CENTER_Y } from '../../constants';
import { createBall } from '../physics';

const SPACING = BALL_R * 2 + 1;
const ROW_H   = SPACING * Math.sqrt(3) / 2;

export function createBolinhoRack(): Ball[] {
  const cx = RACK_APEX_X;
  const cy = CENTER_Y;
  return [
    createBall(0, CUE_START_X, CENTER_Y),                       // cue
    createBall(1, cx,             cy - ROW_H * 0.667),          // red  – apex
    createBall(2, cx - BALL_R,    cy + ROW_H * 0.333),          // yellow – BL
    createBall(3, cx + BALL_R,    cy + ROW_H * 0.333),          // blue  – BR
  ];
}

export interface BolinhoResult {
  cegou: boolean;
  scratch: boolean;
  scored: number;
  gameOver: boolean;
  winner: 1 | 2 | null;
  continuesTurn: boolean;
}

export function evaluateBolinhoTurn(state: GameState): BolinhoResult {
  const { firstHitThisTurn, pocketedThisTurn, cueBallPocketed, currentPlayer } = state;

  const scores = state.bolinhoScores ?? [0, 0];
  const lives  = state.bolinhoLives  ?? [3, 3];

  const cegou   = !firstHitThisTurn && !cueBallPocketed;
  const scratch = cueBallPocketed;
  const scored  = pocketedThisTurn.filter(id => id > 0).length;

  const result: BolinhoResult = {
    cegou, scratch, scored,
    gameOver: false, winner: null, continuesTurn: false,
  };

  // CEGOU = immediate loss for the player who shot and missed everything
  if (cegou) {
    result.gameOver = true;
    result.winner   = currentPlayer === 1 ? 2 : 1;
    return result;
  }

  const p = currentPlayer - 1;
  const newScores: [number, number] = [...scores] as [number, number];
  const newLives:  [number, number] = [...lives]  as [number, number];

  if (scratch) {
    newScores[p] = Math.max(0, newScores[p] - 1);
    result.continuesTurn = false;
  } else {
    newScores[p] += scored;
    result.continuesTurn = scored > 0;
  }

  // Win condition: 7 points
  if (newScores[p] >= 7) {
    result.gameOver = true;
    result.winner = currentPlayer;
  }

  state.bolinhoScores = newScores;
  state.bolinhoLives  = newLives;

  return result;
}
