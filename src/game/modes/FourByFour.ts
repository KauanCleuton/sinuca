import type { Ball, GameState } from '../../types';
import { BALL_R, PLAY_LEFT, PLAY_RIGHT, PLAY_TOP, PLAY_BOTTOM } from '../../constants';
import { createBall } from '../physics';

// P1 = Red  (IDs 1-4) — right side of table
// P2 = Yellow (IDs 5-8) — left side of table
export const P1_BALLS = [1, 2, 3, 4];
export const P2_BALLS = [5, 6, 7, 8];
export const TEAM1_COLOR = '#CC2020'; // red
export const TEAM2_COLOR = '#D4A800'; // yellow

const PLAY_W = PLAY_RIGHT - PLAY_LEFT;
const PLAY_H = PLAY_BOTTOM - PLAY_TOP;
const CENTER_X = PLAY_LEFT + PLAY_W / 2;
const CENTER_Y = PLAY_TOP  + PLAY_H / 2;

/**
 * Exact layout (% of play area, origin = top-left of play area):
 *
 *       V1(25,15)                A1(75,15)
 *
 *  V2(15,50)                          A2(85,50)
 *  V3(15,58)                          A3(85,58)
 *
 *       V4(25,85)                A4(75,85)
 *
 * Red (P1) on the left, Yellow (P2) on the right.
 * V2/V3 and A2/A3 are close pairs (~5-6 px gap) on the side rails.
 * V1/V4 and A1/A4 are single balls near the top/bottom rails.
 * All positions are clear of corner and centre pockets (> 2.5 diameters).
 */
export function createFourByFourRack(): Ball[] {
  const balls: Ball[] = [];
  balls.push(createBall(0, CENTER_X, CENTER_Y));

  // Convert play-area percentage to virtual coords
  const px = (pct: number) => PLAY_LEFT + (pct / 100) * PLAY_W;
  const py = (pct: number) => PLAY_TOP  + (pct / 100) * PLAY_H;

  // P1 Red:  V1, V2, V3, V4
  const p1: [number, number][] = [
    [25, 3],   // V1 – near top rail, indented from corner
    [1.5, 46],   // V2 – left rail, upper of pair
    [1.5, 54],   // V3 – left rail, lower of pair  (~5 px gap from V2)
    [25, 97],   // V4 – near bottom rail, indented from corner
  ];

  // P2 Yellow: A1, A2, A3, A4
  const p2: [number, number][] = [
    [75, 3],   // A1 – near top rail, indented from corner
    [98.5, 46],   // A2 – right rail, upper of pair
    [98.5, 54],   // A3 – right rail, lower of pair (~5 px gap from A2)
    [75, 97],   // A4 – near bottom rail, indented from corner
  ];

  P1_BALLS.forEach((id, i) => balls.push(createBall(id, px(p1[i][0]), py(p1[i][1]))));
  P2_BALLS.forEach((id, i) => balls.push(createBall(id, px(p2[i][0]), py(p2[i][1]))));

  return balls;
}

export function getFourByFourTeam(ballId: number): 1 | 2 | null {
  if (P1_BALLS.includes(ballId)) return 1;
  if (P2_BALLS.includes(ballId)) return 2;
  return null;
}

export interface FourByFourResult {
  cegou: boolean;
  foul: boolean;
  foulReason: string;
  continuesTurn: boolean;
  switchTurn: boolean;
  gameOver: boolean;
  winner: 1 | 2 | null;
  newBallInHand: boolean;
}

/**
 * Rules:
 * - Objective: pocket OPPONENT's balls (not your own)
 * - Cegada (touching nothing): opponent removes one of your balls
 * - Pocket own ball: that ball is pocketed (bad for you), turn ends
 * - Pocket opponent ball: continue, they are eliminated
 * - Win: all 4 opponent balls eliminated
 */
export function evaluateFourByFourTurn(state: GameState): FourByFourResult {
  const { currentPlayer, cueBallPocketed, pocketedThisTurn, firstHitThisTurn, balls } = state;

  const result: FourByFourResult = {
    cegou: false,
    foul: false, foulReason: '',
    continuesTurn: false, switchTurn: true,
    gameOver: false, winner: null, newBallInHand: false,
  };

  // Scratch
  if (cueBallPocketed) {
    result.foul = true;
    result.foulReason = 'Bola branca encaçapada. Falta!';
    result.newBallInHand = true;
    return result;
  }

  // Cegada — touching no ball, OR hitting own ball first (wrong team)
  if (!firstHitThisTurn) {
    result.cegou = true;
    return result;
  }
  const myBalls = currentPlayer === 1 ? P1_BALLS : P2_BALLS;
  if (myBalls.includes(firstHitThisTurn)) {
    result.cegou = true;
    return result;
  }

  const opponentBalls = currentPlayer === 1 ? P2_BALLS : P1_BALLS;

  // balls.pocketed is already true for balls pocketed this turn when evaluator runs,
  // so opponentLeft gives the ACTUAL remaining count — no subtraction needed.
  const opponentLeft     = balls.filter(b => !b.pocketed && opponentBalls.includes(b.id)).length;
  const opponentPocketed = pocketedThisTurn.filter(id => opponentBalls.includes(id)).length;

  if (opponentLeft === 0) {
    result.gameOver = true;
    result.winner = currentPlayer;
    return result;
  }

  if (opponentPocketed > 0) {
    result.continuesTurn = true;
    result.switchTurn = false;
  }

  return result;
}
