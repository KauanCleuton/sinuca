import type { Ball, GameState, SpinState, EngineCallbacks, GameMode, Difficulty } from '../types';
import {
  VW, VH, RAIL_W, CUSHION_T, PLAY_LEFT, PLAY_RIGHT, PLAY_TOP, PLAY_BOTTOM,
  PLAY_W, PLAY_H, BALL_R, POCKETS, POCKET_R, POCKET_JAWS, JAW_TIP_R, BALL_COLORS,
  CENTER_X, CENTER_Y, MAX_SHOT_SPEED, RACK_APEX_X, HEAD_STRING_X, MOUTH_HALF,
} from '../constants';
import { stepPhysics, allBallsStopped, applySpinToShot, computeAimGuide, createBall } from './physics';
import {
  createEightBallRack, createNineBallRack,
  evaluateEightBallTurn, evaluateNineBallTurn,
  getBallGroup,
} from './modes/EightBall';
import { createBolinhoRack, evaluateBolinhoTurn } from './modes/Bolinho';
import { createParImparRack, evaluateParImparTurn, isParImparBall, getMyChoice } from './modes/ParImpar';
import {
  createFourByFourRack, evaluateFourByFourTurn,
  getFourByFourTeam, P1_BALLS, P2_BALLS, TEAM1_COLOR, TEAM2_COLOR,
} from './modes/FourByFour';
import { computeAIShot } from './AIPlayer';

// ─── Sinking animation ────────────────────────────────────────────────────────
interface SinkingBall {
  id: number;
  x: number; y: number;
  px: number; py: number;
  progress: number;
}
const SINK_FRAMES = 22;

// ─── Particle ─────────────────────────────────────────────────────────────────
interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  life: number; maxLife: number;
  color: string; r: number;
}

const TABLE_COLOR_MAP: Record<string, string> = {
  'table_green': '#1d8a38',
  'table_blue':  '#1a4aa0',
  'table_red':   '#a01a20',
  'table_black': '#0d1020',
};
const CUE_COLOR_MAP: Record<string, string> = {
  'cue_classic': '#C68B3C',
  'cue_black':   '#2a2a2a',
  'cue_gold':    '#C8A415',
  'cue_carbon':  '#444444',
  'cue_diamond': '#88CCFF',
};

const BOLINHO_COLORS: Record<number, string> = { 1: '#CC2020', 2: '#F0C015', 3: '#1A4FBB' };

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private state!: GameState;
  private animFrameId = 0;
  private callbacks: EngineCallbacks;
  private scaleX = 1; private scaleY = 1;
  private mouseX = VW / 2; private mouseY = VH / 2;
  private isCharging = false; private chargeStart = 0;
  private lastFrameTime = 0;
  private aiThinkTimer = 0;
  private aiRemovalTimer = 0;
  private aiDifficulty: Difficulty = 'medium';
  private vsAI = false;
  private cueTableColor = '#1d8a38';
  private cueCueColor   = '#C68B3C';
  private firstTouchChecked = false;
  private sinkingBalls: Map<number, SinkingBall> = new Map();
  private particles: Particle[] = [];
  private cegouAnim: { alpha: number; scale: number; timer: number } | null = null;
  private pulseFrame = 0;
  private remoteAnimating = false;
  private isLocalTurn = true; // false = turno do adversário (multiplayer)

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.callbacks = callbacks;
    this.resize();
  }

  resize(): void {
    const p = this.canvas.parentElement;
    if (!p) return;
    const scale = Math.min(p.clientWidth / VW, p.clientHeight / VH);
    this.canvas.width  = VW * scale;
    this.canvas.height = VH * scale;
    this.scaleX = scale; this.scaleY = scale;
  }

  toVirtual(cx: number, cy: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: (cx - r.left) / this.scaleX, y: (cy - r.top) / this.scaleY };
  }

  startGame(
    mode: GameMode,
    _p1Name = 'Jogador 1', _p2Name = 'Jogador 2',
    betAmount = 0,
    tableId = 'table_green', cueId = 'cue_classic',
    vsAI = false, difficulty: Difficulty = 'medium',
    parImparChoice?: ['even' | 'odd', 'even' | 'odd'],
  ): void {
    this.cueTableColor = TABLE_COLOR_MAP[tableId] ?? '#1d8a38';
    this.cueCueColor   = CUE_COLOR_MAP[cueId]    ?? '#C68B3C';
    this.aiDifficulty  = difficulty;
    this.vsAI          = vsAI;
    this.sinkingBalls.clear();
    this.particles = [];
    this.cegouAnim = null;
    this.pulseFrame = 0;

    let balls: Ball[];
    switch (mode) {
      case 'nine_ball':  balls = createNineBallRack();   break;
      case 'practice':   balls = createPracticeBalls();  break;
      case 'bolinho':    balls = createBolinhoRack();    break;
      case 'odd_even':   balls = createParImparRack();   break;
      case '4x4':        balls = createFourByFourRack(); break;
      default:           balls = createEightBallRack();  break;
    }

    this.state = {
      mode, balls,
      currentPlayer: 1,
      player1Group: null, player2Group: null, groupsAssigned: false,
      turnCount: 1,
      foulThisTurn: false, lastFoulReason: '',
      pocketedThisTurn: [], firstHitThisTurn: null,
      aimAngle: 0, power: 0,
      spin: { x: 0, y: 0, label: 'Center (Stun)' },
      isAnimating: false, isBreakShot: true,
      ballInHand: false, cueBallPocketed: false,
      winner: null, isAITurn: false, betAmount,
      bolinhoScores: [0, 0], bolinhoLives: [3, 3], bolinhoCegou: false,
      parImparChoice: parImparChoice ?? ['odd', 'even'],
      cegadaRemovalPending: false, cegadaRemovingPlayer: undefined, cegadaRemovalTargets: [],
    };
    this.isCharging = false;
    this.firstTouchChecked = false;
    this.aiThinkTimer = 0;
    this.aiRemovalTimer = 0;
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    this.startLoop();
    this.callbacks.onStateChange({ ...this.state });
  }

  private startLoop(): void {
    const loop = (ts: number) => {
      const dt = Math.min(ts - this.lastFrameTime, 50);
      this.lastFrameTime = ts;
      this.update(dt, ts);
      this.render();
      this.animFrameId = requestAnimationFrame(loop);
    };
    this.animFrameId = requestAnimationFrame(loop);
  }

  private update(dt: number, ts: number): void {
    const s = this.state;
    if (!s) return;

    this.pulseFrame++;

    // Update sinking animations
    for (const [id, sb] of this.sinkingBalls) {
      sb.progress += 1 / SINK_FRAMES;
      if (sb.progress >= 1) this.sinkingBalls.delete(id);
    }

    // Update particles
    this.particles = this.particles.filter(p => p.life > 0);
    for (const p of this.particles) {
      p.x += p.vx; p.y += p.vy;
      p.vx *= 0.92; p.vy *= 0.92;
      p.life--;
    }

    // Update CEGOU animation
    if (this.cegouAnim) {
      this.cegouAnim.timer++;
      if (this.cegouAnim.timer < 20) {
        this.cegouAnim.alpha = Math.min(1, this.cegouAnim.timer / 10);
        this.cegouAnim.scale = 1 + (1 - this.cegouAnim.timer / 20) * 0.5;
      } else {
        this.cegouAnim.alpha = Math.max(0, 1 - (this.cegouAnim.timer - 20) / 25);
      }
      if (this.cegouAnim.timer > 45) this.cegouAnim = null;
    }

    // Cegada removal: wait for human to click or AI to auto-pick
    if (s.cegadaRemovalPending) {
      if (this.vsAI && s.cegadaRemovingPlayer === 2) {
        // AI picks which ball to remove
        this.aiRemovalTimer += dt;
        if (this.aiRemovalTimer > 1000) {
          this.aiRemovalTimer = 0;
          this.doAIRemoval();
        }
      }
      return; // game is frozen during selection
    }

    if (s.isAnimating) {
      stepPhysics(s.balls, (id) => this.handleBallPocketed(id), (targetId) => {
        if (s.firstHitThisTurn === null) {
          s.firstHitThisTurn = targetId;
          this.firstTouchChecked = true;
          this.callbacks.onSound('ball_hit');
        }
      });
      if (allBallsStopped(s.balls)) {
        s.isAnimating = false;
        if (this.remoteAnimating) {
          // Tiro remoto: física local terminou — aguarda estado final do adversário
          this.remoteAnimating = false;
          this.callbacks.onStateChange({ ...s });
        } else {
          this.onTurnEnd();
        }
      }
    } else {
      // Só atualiza aimAngle pelo mouse quando é minha vez (local)
      if (!s.winner && !s.ballInHand && this.isLocalTurn) {
        const cb = s.balls.find(b => b.id === 0 && !b.pocketed);
        if (cb) s.aimAngle = Math.atan2(this.mouseY - cb.y, this.mouseX - cb.x);
      }
      if (this.isCharging && !s.winner) {
        s.power = Math.min(1, (ts - this.chargeStart) / 2000);
      }
      if (s.isAITurn && !s.winner && !s.ballInHand) {
        this.aiThinkTimer += dt;
        if (this.aiThinkTimer > 1200) {
          this.aiThinkTimer = 0;
          this.doAIShot();
        }
      }
    }
  }

  // ─── Cegada removal ──────────────────────────────────────────────────────────

  /**
   * Called when the player (human or AI) selects a ball to remove after a cegada.
   * Pass virtual (x,y) of click — engine finds nearest target ball.
   */
  selectBallForRemoval(vx: number, vy: number): void {
    const s = this.state;
    if (!s.cegadaRemovalPending || !s.cegadaRemovalTargets) return;
    // Only the non-AI player can click; AI uses doAIRemoval
    if (this.vsAI && s.cegadaRemovingPlayer === 2) return;

    let best: number | null = null;
    let bestD = Infinity;
    for (const id of s.cegadaRemovalTargets) {
      const b = s.balls.find(ball => ball.id === id && !ball.pocketed);
      if (!b) continue;
      const d = Math.hypot(b.x - vx, b.y - vy);
      if (d < BALL_R * 2.5 && d < bestD) { bestD = d; best = id; }
    }
    if (best !== null) this.removeBallFromTable(best);
  }

  private doAIRemoval(): void {
    const s = this.state;
    if (!s.cegadaRemovalTargets || s.cegadaRemovalTargets.length === 0) return;

    // AI strategy: pick the opponent ball that is closest to any pocket (most dangerous)
    let bestId = s.cegadaRemovalTargets[0];
    let bestScore = -Infinity;

    for (const id of s.cegadaRemovalTargets) {
      const b = s.balls.find(ball => ball.id === id && !ball.pocketed);
      if (!b) continue;
      let minDist = Infinity;
      for (const p of POCKETS) minDist = Math.min(minDist, Math.hypot(b.x - p.x, b.y - p.y));
      // Higher score = closer to pocket = more dangerous to leave
      const score = -minDist;
      if (score > bestScore) { bestScore = score; bestId = id; }
    }

    this.removeBallFromTable(bestId);
  }

  private removeBallFromTable(ballId: number): void {
    const s = this.state;
    const ball = s.balls.find(b => b.id === ballId);
    if (ball) {
      // Find nearest pocket for sink animation
      let nearestPocket = POCKETS[0];
      let nearestD = Infinity;
      for (const p of POCKETS) {
        const d = Math.hypot(ball.x - p.x, ball.y - p.y);
        if (d < nearestD) { nearestD = d; nearestPocket = p; }
      }
      this.sinkingBalls.set(ballId, {
        id: ballId, x: ball.x, y: ball.y,
        px: nearestPocket.x, py: nearestPocket.y, progress: 0,
      });
      this.spawnPocketParticles(ball.x, ball.y, this.getBallColor4x4(ball.id, s.mode));
      ball.pocketed = true;
      ball.vx = 0; ball.vy = 0;
    }

    // Capture remover BEFORE clearing state
    const remover = s.cegadaRemovingPlayer ?? (s.currentPlayer === 1 ? 2 : 1);

    // Clear cegada state
    s.cegadaRemovalPending = false;
    s.cegadaRemovingPlayer = undefined;
    s.cegadaRemovalTargets = [];
    this.aiRemovalTimer = 0;

    // After removal it's the cegou player's turn (not the remover's)
    s.currentPlayer = remover === 1 ? 2 : 1;
    s.isAITurn = this.vsAI && s.currentPlayer === 2;

    // Check win condition
    const mode = s.mode;
    if (mode === '4x4') {
      const opponentOf = (p: 1 | 2) => (p === 1 ? P2_BALLS : P1_BALLS);
      // Check if either player just won
      for (const p of [1, 2] as const) {
        const opponentLeft = s.balls.filter(b => !b.pocketed && opponentOf(p).includes(b.id)).length;
        if (opponentLeft === 0) {
          s.winner = p;
          this.callbacks.onGameOver(p);
          break;
        }
      }
    } else if (mode === 'odd_even') {
      // Check win for Par/Ímpar (someone's group is exhausted)
      const [c1, c2] = s.parImparChoice ?? ['odd', 'even'];
      const p1Left = s.balls.filter(b => !b.pocketed && isParImparBall(b.id, c1)).length;
      const p2Left = s.balls.filter(b => !b.pocketed && isParImparBall(b.id, c2)).length;
      if (p1Left === 0) { s.winner = 1; this.callbacks.onGameOver(1); }
      else if (p2Left === 0) { s.winner = 2; this.callbacks.onGameOver(2); }
    }

    this.resetTurnState();
    this.callbacks.onStateChange({ ...s });
  }


  private handleBallPocketed(id: number): void {
    const s = this.state;
    const ball = s.balls.find(b => b.id === id);
    let nearestPocket = POCKETS[0];
    let nearestD = Infinity;
    if (ball) {
      for (const p of POCKETS) {
        const d = Math.hypot(ball.x - p.x, ball.y - p.y);
        if (d < nearestD) { nearestD = d; nearestPocket = p; }
      }
      this.sinkingBalls.set(id, {
        id, x: ball.x, y: ball.y,
        px: nearestPocket.x, py: nearestPocket.y, progress: 0,
      });
      this.spawnPocketParticles(ball.x, ball.y, this.getBallColor4x4(id, s.mode));
    }
    if (id === 0) {
      s.cueBallPocketed = true;
    } else {
      if (!s.pocketedThisTurn.includes(id)) s.pocketedThisTurn.push(id);
    }
    this.callbacks.onBallPocketed(id);
    this.callbacks.onSound('ball_pocketed');
  }

  private spawnPocketParticles(x: number, y: number, color: string): void {
    for (let i = 0; i < 10; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 18 + Math.floor(Math.random() * 10), maxLife: 28,
        color, r: 2 + Math.random() * 2,
      });
    }
  }

  // ─── Turn end routing ─────────────────────────────────────────────────────────

  private onTurnEnd(): void {
    const s = this.state;

    if (s.mode === 'practice') {
      if (s.cueBallPocketed) {
        const cb = s.balls.find(b => b.id === 0)!;
        cb.pocketed = false; cb.x = HEAD_STRING_X; cb.y = CENTER_Y; cb.vx = 0; cb.vy = 0;
      }
      this.resetTurnState(); this.callbacks.onStateChange({ ...s }); return;
    }
    if (s.mode === 'bolinho')   { this.handleBolinhoTurnEnd(); return; }
    if (s.mode === 'odd_even')  { this.handleParImparTurnEnd(); return; }
    if (s.mode === '4x4')       { this.handleFourByFourTurnEnd(); return; }

    // Eight/nine ball
    const result = s.mode === 'nine_ball'
      ? evaluateNineBallTurn(s)
      : evaluateEightBallTurn(s);

    if (result.gameOver && result.winner === null && s.mode === 'eight_ball') {
      s.balls = createEightBallRack();
      s.groupsAssigned = false; s.player1Group = null; s.player2Group = null;
      s.isBreakShot = true;
      this.resetTurnState(); this.callbacks.onStateChange({ ...s }); return;
    }
    if (result.gameOver && result.winner) {
      s.winner = result.winner; this.callbacks.onGameOver(result.winner);
    }
    if (result.foul) {
      s.foulThisTurn = true; s.lastFoulReason = result.foulReason;
      this.callbacks.onFoul(result.foulReason); this.callbacks.onSound('foul');
    }
    if (result.newBallInHand) {
      const cb = s.balls.find(b => b.id === 0)!;
      cb.pocketed = false; cb.x = HEAD_STRING_X; cb.y = CENTER_Y;
      cb.vx = 0; cb.vy = 0; cb.rollX = 0; cb.rollY = 0;
      s.ballInHand = true; s.cueBallPocketed = false;
    }
    if (!s.groupsAssigned && !result.foul && s.pocketedThisTurn.length > 0) {
      const fp = s.pocketedThisTurn.find(id => id !== 8 && id !== 0);
      if (fp) {
        const pg = getBallGroup(fp);
        if (pg) {
          s.player1Group = s.currentPlayer === 1 ? pg : (pg === 'solids' ? 'stripes' : 'solids');
          s.player2Group = s.currentPlayer === 2 ? pg : (pg === 'solids' ? 'stripes' : 'solids');
          s.groupsAssigned = true;
        }
      }
    }
    if (result.switchTurn && !s.winner) {
      s.currentPlayer = s.currentPlayer === 1 ? 2 : 1;
      s.isAITurn = this.vsAI && s.currentPlayer === 2;
    }
    s.isBreakShot = false;
    this.resetTurnState();
    this.callbacks.onTurnEnd({ ...s });
    this.callbacks.onStateChange({ ...s });
  }

  private handleBolinhoTurnEnd(): void {
    const s = this.state;
    const result = evaluateBolinhoTurn(s);
    if (result.cegou) {
      this.cegouAnim = { alpha: 0, scale: 1.5, timer: 0 };
      this.callbacks.onFoul('CEGOU! Perdeu a partida!');
      this.callbacks.onSound('foul');
    }
    if (result.scratch) {
      this.callbacks.onFoul('Bola branca encaçapada!');
      const cb = s.balls.find(b => b.id === 0)!;
      cb.pocketed = false; cb.x = HEAD_STRING_X; cb.y = CENTER_Y; cb.vx = 0; cb.vy = 0;
      s.ballInHand = true;
    }
    const active = s.balls.filter(b => !b.pocketed && b.id > 0);
    if (active.length === 0) {
      const rack = createBolinhoRack();
      // Keep cue ball position
      const cuePos = s.balls.find(b => b.id === 0);
      s.balls = rack;
      if (cuePos) {
        const cb = s.balls.find(b => b.id === 0)!;
        cb.x = cuePos.x; cb.y = cuePos.y;
      }
    }
    if (result.gameOver && result.winner) {
      s.winner = result.winner; this.callbacks.onGameOver(result.winner);
    }
    if (!result.continuesTurn && !result.gameOver) {
      s.currentPlayer = s.currentPlayer === 1 ? 2 : 1;
      s.isAITurn = this.vsAI && s.currentPlayer === 2;
    }
    s.bolinhoCegou = result.cegou;
    this.resetTurnState();
    this.callbacks.onTurnEnd({ ...s });
    this.callbacks.onStateChange({ ...s });
  }

  private handleParImparTurnEnd(): void {
    const s = this.state;
    const result = evaluateParImparTurn(s);

    if (result.cegou) {
      this.triggerCegada(s);
      return;
    }
    if (result.foul) {
      s.foulThisTurn = true; s.lastFoulReason = result.foulReason;
      this.callbacks.onFoul(result.foulReason); this.callbacks.onSound('foul');
    }
    if (result.newBallInHand) {
      const cb = s.balls.find(b => b.id === 0)!;
      cb.pocketed = false; cb.x = HEAD_STRING_X; cb.y = CENTER_Y; cb.vx = 0; cb.vy = 0;
      s.ballInHand = true; s.cueBallPocketed = false;
    }
    if (result.gameOver && result.winner) {
      s.winner = result.winner; this.callbacks.onGameOver(result.winner);
    }
    if (result.switchTurn && !s.winner) {
      s.currentPlayer = s.currentPlayer === 1 ? 2 : 1;
      s.isAITurn = this.vsAI && s.currentPlayer === 2;
    }
    this.resetTurnState();
    this.callbacks.onTurnEnd({ ...s });
    this.callbacks.onStateChange({ ...s });
  }

  private handleFourByFourTurnEnd(): void {
    const s = this.state;
    const result = evaluateFourByFourTurn(s);

    if (result.cegou) {
      this.triggerCegada(s);
      return;
    }
    if (result.foul) {
      s.foulThisTurn = true; s.lastFoulReason = result.foulReason;
      this.callbacks.onFoul(result.foulReason); this.callbacks.onSound('foul');
    }
    if (result.newBallInHand) {
      const cb = s.balls.find(b => b.id === 0)!;
      cb.pocketed = false; cb.x = HEAD_STRING_X; cb.y = CENTER_Y; cb.vx = 0; cb.vy = 0;
      s.ballInHand = true; s.cueBallPocketed = false;
    }
    if (result.gameOver && result.winner) {
      s.winner = result.winner; this.callbacks.onGameOver(result.winner);
    }
    if (result.switchTurn && !s.winner) {
      s.currentPlayer = s.currentPlayer === 1 ? 2 : 1;
      s.isAITurn = this.vsAI && s.currentPlayer === 2;
    }
    this.resetTurnState();
    this.callbacks.onTurnEnd({ ...s });
    this.callbacks.onStateChange({ ...s });
  }

  /**
   * Activate the cegada removal state.
   * The opponent of whoever just cegou gets to remove one of the cegou player's balls.
   */
  private triggerCegada(s: GameState): void {
    const cegouPlayer = s.currentPlayer;
    const remover = cegouPlayer === 1 ? 2 : 1;

    // Which balls can be removed? The cegou player's own balls
    let targets: number[];
    if (s.mode === '4x4') {
      const ownBalls = cegouPlayer === 1 ? P1_BALLS : P2_BALLS;
      targets = s.balls.filter(b => !b.pocketed && ownBalls.includes(b.id)).map(b => b.id);
    } else {
      // Par/Ímpar
      const myChoice = getMyChoice(s);
      targets = s.balls.filter(b => !b.pocketed && isParImparBall(b.id, myChoice)).map(b => b.id);
    }

    if (targets.length === 0) {
      // Nothing to remove — just switch turns normally
      s.currentPlayer = remover;
      s.isAITurn = this.vsAI && s.currentPlayer === 2;
      this.resetTurnState();
      this.callbacks.onStateChange({ ...s });
      return;
    }

    this.cegouAnim = { alpha: 0, scale: 1.5, timer: 0 };
    this.callbacks.onFoul('CEGOU! Adversário retira uma bola.');
    this.callbacks.onSound('foul');

    s.cegadaRemovalPending = true;
    s.cegadaRemovingPlayer = remover;
    s.cegadaRemovalTargets = targets;
    this.aiRemovalTimer = 0;

    // Keep the cegou player as current for display, but remover does the action
    this.resetTurnState();
    this.callbacks.onStateChange({ ...s });
  }

  private resetTurnState(): void {
    const s = this.state;
    s.pocketedThisTurn = []; s.firstHitThisTurn = null;
    s.cueBallPocketed = false; s.foulThisTurn = false;
    s.isBreakShot = false; s.turnCount++;
    this.firstTouchChecked = false;
  }

  // ─── Public actions ───────────────────────────────────────────────────────────

  shoot(): void {
    const s = this.state;
    if (!s || s.isAnimating || s.winner || s.ballInHand || s.cegadaRemovalPending) return;
    const cb = s.balls.find(b => b.id === 0 && !b.pocketed);
    if (!cb) return;
    const speed = Math.max(0.05, s.power) * MAX_SHOT_SPEED;
    applySpinToShot(cb, s.aimAngle, speed, s.spin.x, s.spin.y);
    s.isAnimating = true;
    s.pocketedThisTurn = []; s.firstHitThisTurn = null;
    s.cueBallPocketed = false; s.power = 0;
    this.isCharging = false; this.firstTouchChecked = false;
    this.callbacks.onSound('cue_hit');
    this.callbacks.onStateChange({ ...s });
  }

  startCharging(): void {
    const s = this.state;
    if (!s || s.isAnimating || s.winner || s.ballInHand || s.isAITurn || s.cegadaRemovalPending) return;
    this.isCharging = true;
    this.chargeStart = performance.now();
    s.power = 0;
  }

  stopCharging(): void {
    if (!this.isCharging) return;
    this.isCharging = false;
    this.shoot();
  }

  setSpin(x: number, y: number): void {
    if (!this.state) return;
    x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y));
    this.state.spin = { x, y, label: this.spinLabel(x, y) };
    this.callbacks.onStateChange({ ...this.state });
  }

  private spinLabel(x: number, y: number): SpinState['label'] {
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

  placeCueBall(x: number, y: number): void {
    if (!this.state?.ballInHand) return;
    const cb = this.state.balls.find(b => b.id === 0)!;
    cb.x = clamp(x, PLAY_LEFT + BALL_R, PLAY_RIGHT - BALL_R);
    cb.y = clamp(y, PLAY_TOP + BALL_R, PLAY_BOTTOM - BALL_R);
    for (const b of this.state.balls) {
      if (b.id === 0 || b.pocketed) continue;
      if (Math.hypot(cb.x - b.x, cb.y - b.y) < BALL_R * 2.1) cb.x += BALL_R * 2.5;
    }
    cb.vx = 0; cb.vy = 0; cb.pocketed = false;
    this.state.ballInHand = false;
    this.callbacks.onStateChange({ ...this.state });
  }

  setMousePosition(x: number, y: number): void { this.mouseX = x; this.mouseY = y; }

  setLocalTurn(isLocal: boolean): void { this.isLocalTurn = isLocal; }

  // Mobile: set power directly (0-1) without time-based charging
  setMobilePower(power: number): void {
    if (this.state) this.state.power = Math.max(0, Math.min(1, power));
  }

  // Rotate aim by delta radians (updates mouseX/mouseY so engine recomputes angle)
  rotateAim(delta: number): void {
    const s = this.state;
    if (!s || s.isAnimating || s.winner || s.ballInHand || s.cegadaRemovalPending) return;
    const cb = s.balls.find(b => b.id === 0 && !b.pocketed);
    if (!cb) return;
    const newAngle = s.aimAngle + delta;
    this.mouseX = cb.x + Math.cos(newAngle) * 200;
    this.mouseY = cb.y + Math.sin(newAngle) * 200;
  }

  private doAIShot(): void {
    const shot = computeAIShot(this.state, this.aiDifficulty);
    this.state.aimAngle = shot.angle;
    this.state.spin = shot.spin;
    this.state.power = shot.power;
    this.shoot();
  }

  getState(): GameState { return { ...this.state }; }

  // Multiplayer: recebe estado do adversário e aplica localmente
  injectState(incoming: GameState): void {
    if (!this.state) return;
    const wasAnimating = this.state.isAnimating;

    if (incoming.isAnimating) {
      // Tiro em andamento — atualiza bolas + inicia física local se necessário
      this.state.balls = incoming.balls.map(b => ({ ...b }));
      this.state.aimAngle = incoming.aimAngle;
      this.state.power    = incoming.power;
      this.state.pocketedThisTurn = incoming.pocketedThisTurn ?? [];
      this.state.firstHitThisTurn = incoming.firstHitThisTurn;
      if (!wasAnimating) {
        this.state.isAnimating = true;
        this.remoteAnimating   = true;
      }
    } else {
      // Estado final: aplica tudo e para animação
      Object.assign(this.state, incoming);
      this.state.isAnimating = false;
      this.remoteAnimating   = false;
    }
    // Sempre notifica o React para que a UI atualize (turno, mira, etc.)
    this.callbacks.onStateChange({ ...this.state });
  }

  destroy(): void { if (this.animFrameId) cancelAnimationFrame(this.animFrameId); }

  // ─── Valid target check (for aim guide coloring) ─────────────────────────────
  private isValidTarget(ballId: number): boolean {
    const s = this.state;
    if (ballId <= 0) return false;
    if (s.mode === '4x4') {
      const opp = s.currentPlayer === 1 ? P2_BALLS : P1_BALLS;
      return opp.includes(ballId);
    }
    if (s.mode === 'odd_even') {
      const myChoice = getMyChoice(s);
      return isParImparBall(ballId, myChoice);
    }
    if (s.mode === 'eight_ball' || s.mode === 'vs_ai') {
      if (!s.groupsAssigned) return ballId !== 8;
      const myGroup = s.currentPlayer === 1 ? s.player1Group : s.player2Group;
      if (!myGroup) return true;
      const remaining = s.balls.filter(b => !b.pocketed && (
        myGroup === 'solids' ? (b.id >= 1 && b.id <= 7) : (b.id >= 9 && b.id <= 15)
      )).length;
      if (remaining === 0) return ballId === 8;
      return myGroup === 'solids' ? (ballId >= 1 && ballId <= 7) : (ballId >= 9 && ballId <= 15);
    }
    return true; // bolinho, practice, nine_ball — any ball is fine
  }

  // ─── Helper: get ball color for 4x4 mode override ────────────────────────────
  private getBallColor4x4(id: number, mode: GameMode): string {
    if (mode === '4x4') {
      if (P1_BALLS.includes(id)) return TEAM1_COLOR;
      if (P2_BALLS.includes(id)) return TEAM2_COLOR;
    }
    if (mode === 'bolinho' && BOLINHO_COLORS[id]) return BOLINHO_COLORS[id];
    return BALL_COLORS[id] ?? '#888';
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDERING
  // ═══════════════════════════════════════════════════════════════════════════

  private render(): void {
    const ctx = this.ctx; const s = this.state;
    if (!s) return;
    ctx.save();
    ctx.scale(this.scaleX, this.scaleY);

    this.drawTable();
    this.drawSinkingBalls();
    this.drawBalls();
    this.drawParticles();

    const cb = s.balls.find(b => b.id === 0 && !b.pocketed);
    if (!s.isAnimating && !s.winner && !s.ballInHand && !s.cegadaRemovalPending && cb) {
      // s.aimAngle: meu ângulo (calculado do mouse) OU ângulo do adversário (injetado via injectState)
      const spinX = this.isLocalTurn ? s.spin.x : 0;
      const spinY = this.isLocalTurn ? s.spin.y : 0;
      const guide = computeAimGuide(s.balls, s.aimAngle, spinX, spinY);
      const targetValid = !this.isLocalTurn || guide.targetBallId === null || this.isValidTarget(guide.targetBallId);
      this.drawAimGuide(guide, targetValid);
      if (!s.isAITurn) this.drawCue(cb, s.aimAngle, s.power);
    }

    if (s.ballInHand) this.drawBallInHandHint();
    if (this.isCharging || s.power > 0.01) this.drawPowerBar(s.power);
    if (this.cegouAnim) this.drawCegouOverlay();
    if (s.cegadaRemovalPending) this.drawCegadaRemovalOverlay();

    ctx.restore();
  }

  // ─── Table ────────────────────────────────────────────────────────────────

  private drawTable(): void {
    const ctx = this.ctx;
    const tc  = this.cueTableColor;
    const MH  = MOUTH_HALF;

    // ── 1. Drop shadow + outer frame ─────────────────────────────────────────
    ctx.shadowBlur = 40; ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#080402';
    rrFill(ctx, 1, 1, VW - 2, VH - 2, 16);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

    // ── 2. Wood frame ─────────────────────────────────────────────────────────
    const woodG = ctx.createLinearGradient(0, 0, VW * 0.06, VH * 0.06);
    woodG.addColorStop(0,   '#6b3a18');
    woodG.addColorStop(0.3, '#3e2008');
    woodG.addColorStop(0.6, '#4f2c10');
    woodG.addColorStop(1,   '#2a1204');
    ctx.fillStyle = woodG;
    rrFill(ctx, 0, 0, VW, VH, 14);

    // Wood grain texture
    ctx.strokeStyle = 'rgba(255,180,70,0.045)'; ctx.lineWidth = 1;
    for (let i = -VH; i < VW + VH; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + VH, VH); ctx.stroke();
    }

    // Outer brass inlay line
    ctx.strokeStyle = 'rgba(180,130,40,0.4)'; ctx.lineWidth = 2;
    rrStroke(ctx, 6, 6, VW - 12, VH - 12, 10);

    // ── 3. Pocket leather beds — drawn BEFORE felt so felt clips over them ───
    for (const p of POCKETS) {
      ctx.shadowBlur = 20; ctx.shadowColor = 'rgba(0,0,0,1)';
      const lg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, POCKET_R + 14);
      lg.addColorStop(0,   '#000000');
      lg.addColorStop(0.4, '#0a0603');
      lg.addColorStop(0.75,'#1c0e04');
      lg.addColorStop(1,   '#3a2008');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(p.x, p.y, POCKET_R + 14, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }

    // ── 4. Rubber cushion strips (segments between pocket mouths) ─────────────
    // Cushion face is at PLAY_LEFT/RIGHT/TOP/BOTTOM; back is CUSHION_T further into rail.
    const cTop    = PLAY_TOP    - CUSHION_T;  // 48
    const cBottom = PLAY_BOTTOM + CUSHION_T;  // 622
    const cLeft   = PLAY_LEFT   - CUSHION_T;  // 48
    const cRight  = PLAY_RIGHT  + CUSHION_T;  // 1152

    // Jaw x / y positions on the rail inner face (used for cushion segment ends)
    // Corner jaws on top rail: TL→(62+MH,70)=102, TR→(1138-MH,70)=1098
    // Side jaw x on top rail: TC_left=560, TC_right=640
    const tlJawX = POCKETS[0].x + MH;   // 102
    const tcLJawX = CENTER_X   - MH;    // 560
    const tcRJawX = CENTER_X   + MH;    // 640
    const trJawX = POCKETS[2].x - MH;   // 1098

    const blJawX = POCKETS[3].x + MH;   // 102
    const bcLJawX = CENTER_X   - MH;    // 560
    const bcRJawX = CENTER_X   + MH;    // 640
    const brJawX = POCKETS[5].x - MH;   // 1098

    const tlJawY = POCKETS[0].y + MH;   // 102
    const blJawY = POCKETS[3].y - MH;   // 568
    const trJawY = POCKETS[2].y + MH;   // 102
    const brJawY = POCKETS[5].y - MH;   // 568

    const drawCushionSeg = (x: number, y: number, w: number, h: number, dir: 'h' | 'v') => {
      const cg = dir === 'h'
        ? ctx.createLinearGradient(x, y, x, y + h)
        : ctx.createLinearGradient(x, y, x + w, y);
      cg.addColorStop(0,   darken(tc, 30));
      cg.addColorStop(0.4, darken(tc, 12));
      cg.addColorStop(0.8, tc);
      cg.addColorStop(1,   lighten(tc, 8));
      ctx.fillStyle = cg;
      ctx.fillRect(x, y, w, h);
      // sheen
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      if (dir === 'h') ctx.fillRect(x, y + h * 0.75, w, h * 0.25);
      else             ctx.fillRect(x + w * 0.75, y, w * 0.25, h);
    };

    // Top cushion — two segments
    drawCushionSeg(tlJawX,  cTop, tcLJawX - tlJawX,  CUSHION_T, 'h');
    drawCushionSeg(tcRJawX, cTop, trJawX  - tcRJawX,  CUSHION_T, 'h');
    // Bottom cushion — two segments
    drawCushionSeg(blJawX,  PLAY_BOTTOM, bcLJawX - blJawX,  CUSHION_T, 'h');
    drawCushionSeg(bcRJawX, PLAY_BOTTOM, brJawX  - bcRJawX,  CUSHION_T, 'h');
    // Left cushion — one segment (corner to corner)
    drawCushionSeg(cLeft, tlJawY, CUSHION_T, blJawY - tlJawY, 'v');
    // Right cushion — one segment
    drawCushionSeg(PLAY_RIGHT, trJawY, CUSHION_T, brJawY - trJawY, 'v');

    // Thin inner shadow line along each cushion face
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
    // Top
    ctx.beginPath(); ctx.moveTo(tlJawX, PLAY_TOP); ctx.lineTo(tcLJawX, PLAY_TOP); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tcRJawX, PLAY_TOP); ctx.lineTo(trJawX, PLAY_TOP); ctx.stroke();
    // Bottom
    ctx.beginPath(); ctx.moveTo(blJawX, PLAY_BOTTOM); ctx.lineTo(bcLJawX, PLAY_BOTTOM); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bcRJawX, PLAY_BOTTOM); ctx.lineTo(brJawX, PLAY_BOTTOM); ctx.stroke();
    // Left / Right
    ctx.beginPath(); ctx.moveTo(PLAY_LEFT, tlJawY); ctx.lineTo(PLAY_LEFT, blJawY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(PLAY_RIGHT, trJawY); ctx.lineTo(PLAY_RIGHT, brJawY); ctx.stroke();

    // ── 5. Felt (playing surface) ─────────────────────────────────────────────
    ctx.fillStyle = tc;
    ctx.fillRect(PLAY_LEFT, PLAY_TOP, PLAY_W, PLAY_H);

    // Felt cloth micro-texture
    ctx.strokeStyle = 'rgba(0,0,0,0.04)'; ctx.lineWidth = 0.5;
    for (let x = PLAY_LEFT; x <= PLAY_RIGHT; x += 10) {
      ctx.beginPath(); ctx.moveTo(x, PLAY_TOP); ctx.lineTo(x, PLAY_BOTTOM); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.018)';
    for (let y = PLAY_TOP; y <= PLAY_BOTTOM; y += 10) {
      ctx.beginPath(); ctx.moveTo(PLAY_LEFT, y); ctx.lineTo(PLAY_RIGHT, y); ctx.stroke();
    }

    // Overhead light gradient
    const lightG = ctx.createRadialGradient(CENTER_X, CENTER_Y, 40, CENTER_X, CENTER_Y, PLAY_W * 0.65);
    lightG.addColorStop(0,   'rgba(255,255,255,0.05)');
    lightG.addColorStop(0.6, 'rgba(0,0,0,0)');
    lightG.addColorStop(1,   'rgba(0,0,0,0.08)');
    ctx.fillStyle = lightG;
    ctx.fillRect(PLAY_LEFT, PLAY_TOP, PLAY_W, PLAY_H);

    // ── 6. Table markings ─────────────────────────────────────────────────────
    // Head string
    ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 9]);
    ctx.beginPath(); ctx.moveTo(HEAD_STRING_X, PLAY_TOP); ctx.lineTo(HEAD_STRING_X, PLAY_BOTTOM); ctx.stroke();
    ctx.setLineDash([]);

    // Centre spot + circle
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(CENTER_X, CENTER_Y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(CENTER_X, CENTER_Y, PLAY_H * 0.11, 0, Math.PI * 2); ctx.stroke();

    // Rail diamonds
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    const dw = PLAY_W / 4;
    const dh = PLAY_H / 2;
    const dy = RAIL_W * 0.42;
    for (let i = 1; i <= 3; i++) {
      this.drawDiamond(PLAY_LEFT + dw * i, dy, 4);
      this.drawDiamond(PLAY_LEFT + dw * i, VH - dy, 4);
    }
    for (let i = 1; i <= 1; i++) {
      this.drawDiamond(dy, PLAY_TOP + dh * i, 4);
      this.drawDiamond(VW - dy, PLAY_TOP + dh * i, 4);
    }

    // ── 7. Pocket holes + jaw bumpers ─────────────────────────────────────────
    for (let pi = 0; pi < POCKETS.length; pi++) {
      const p    = POCKETS[pi];
      const [jaw1, jaw2] = POCKET_JAWS[pi];

      // Inner brass ring (shows from felt side)
      ctx.strokeStyle = '#7a5518'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, POCKET_R + 4, 0, Math.PI * 2); ctx.stroke();

      // Deep hole with radial gradient — looks carved into the rail
      const holeG = ctx.createRadialGradient(p.x - 3, p.y - 3, 1, p.x, p.y, POCKET_R + 2);
      holeG.addColorStop(0,   '#161410');
      holeG.addColorStop(0.5, '#060402');
      holeG.addColorStop(1,   '#000000');
      ctx.fillStyle = holeG;
      ctx.shadowBlur = 18; ctx.shadowColor = 'rgba(0,0,0,1)';
      ctx.beginPath(); ctx.arc(p.x, p.y, POCKET_R + 2, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;

      // Subtle depth ring
      ctx.strokeStyle = 'rgba(80,50,10,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, POCKET_R - 2, 0, Math.PI * 2); ctx.stroke();

      // Jaw tip rubber bumpers (the bicos)
      for (const [jx, jy] of [jaw1, jaw2] as [number, number][]) {
        ctx.shadowBlur = 8; ctx.shadowColor = 'rgba(0,0,0,0.85)';
        const jg = ctx.createRadialGradient(jx - 2, jy - 2, 1, jx, jy, JAW_TIP_R + 5);
        jg.addColorStop(0,   '#b87a28');
        jg.addColorStop(0.4, '#7a4e18');
        jg.addColorStop(1,   '#2a1606');
        ctx.fillStyle = jg;
        ctx.beginPath(); ctx.arc(jx, jy, JAW_TIP_R + 5, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;

        // Rubber face (slightly lighter)
        const rg = ctx.createRadialGradient(jx - 1.5, jy - 1.5, 0.5, jx, jy, JAW_TIP_R + 1);
        rg.addColorStop(0, '#c08030');
        rg.addColorStop(1, '#5a3010');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(jx, jy, JAW_TIP_R + 1, 0, Math.PI * 2); ctx.fill();

        // Highlight dot
        ctx.fillStyle = 'rgba(255,200,100,0.25)';
        ctx.beginPath(); ctx.arc(jx - 1.5, jy - 1.5, JAW_TIP_R * 0.55, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  private drawDiamond(x: number, y: number, r: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
    ctx.closePath(); ctx.fill();
  }

  // ─── Balls ────────────────────────────────────────────────────────────────

  private drawBalls(): void {
    const s = this.state;
    const visible = s.balls.filter(b => !b.pocketed && !this.sinkingBalls.has(b.id));
    for (const b of visible) {
      const isTarget = s.cegadaRemovalPending && (s.cegadaRemovalTargets ?? []).includes(b.id);
      this.drawBall(b, isTarget);
    }
  }

  private drawBall(b: Ball, highlighted = false): void {
    const ctx = this.ctx;
    const { x, y, id, rotation } = b;
    const R = BALL_R;
    const color = this.getBallColor4x4(id, this.state.mode);

    ctx.save();

    // Pulsing highlight ring for cegada selection
    if (highlighted) {
      const pulse = 0.5 + 0.5 * Math.sin(this.pulseFrame * 0.18);
      ctx.shadowBlur = 18 + pulse * 12;
      ctx.shadowColor = '#FFD700';
      ctx.strokeStyle = `rgba(255,215,0,${0.6 + pulse * 0.4})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, R + 4, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.shadowBlur = 10; ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowOffsetX = 2.5; ctx.shadowOffsetY = 4;

    if (id === 0) {
      const g = ctx.createRadialGradient(x - R * 0.32, y - R * 0.38, R * 0.04, x + R * 0.1, y + R * 0.1, R * 1.05);
      g.addColorStop(0,   '#FFFFFF');
      g.addColorStop(0.45,'#F0F0F0');
      g.addColorStop(0.75,'#D8D8D8');
      g.addColorStop(1,   '#B0B0B0');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();

      ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      ctx.save();
      ctx.translate(x - R * 0.3, y - R * 0.35); ctx.rotate(-0.5); ctx.scale(1, 0.6);
      const spec = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.35);
      spec.addColorStop(0, 'rgba(255,255,255,0.9)');
      spec.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = spec;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(155,155,155,0.5)';
      ctx.beginPath();
      ctx.arc(x + Math.cos(rotation) * R * 0.58, y + Math.sin(rotation) * R * 0.58, 2.5, 0, Math.PI * 2);
      ctx.fill();

    } else {
      const is4x4 = this.state.mode === 'bolinho'
        ? false : this.state.mode === '4x4';

      // Stripe rendering (only for non-bolinho, non-4x4, ids 9-15)
      if (id >= 9 && !is4x4 && this.state.mode !== 'bolinho') {
        const baseGrad = ctx.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.04, x, y, R * 1.05);
        baseGrad.addColorStop(0, '#FAFAFA');
        baseGrad.addColorStop(1, '#D5D5D5');
        ctx.fillStyle = baseGrad;
        ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.translate(x, y); ctx.rotate(rotation);
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
        const sGrad = ctx.createLinearGradient(-R, -R * 0.42, -R, R * 0.42);
        sGrad.addColorStop(0, darken(color, 20));
        sGrad.addColorStop(0.5, color);
        sGrad.addColorStop(1, darken(color, 20));
        ctx.fillStyle = sGrad;
        ctx.fillRect(-R, -R * 0.42, R * 2, R * 0.84);
        ctx.restore();

        ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = darken(color, 30); ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#FAFAFA';
        ctx.beginPath(); ctx.arc(x, y, R * 0.38, 0, Math.PI * 2); ctx.fill();

      } else {
        // Solid ball (all bolinho, all 4x4, solids 1-7/8)
        const g = ctx.createRadialGradient(x - R * 0.3, y - R * 0.38, R * 0.04, x + R * 0.1, y + R * 0.1, R * 1.1);
        g.addColorStop(0,    lighten(color, 55));
        g.addColorStop(0.3,  lighten(color, 20));
        g.addColorStop(0.65, color);
        g.addColorStop(0.9,  darken(color, 35));
        g.addColorStop(1,    darken(color, 55));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();

        ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
        const isBolinho = this.state.mode === 'bolinho';
        if (!isBolinho && !is4x4) {
          ctx.fillStyle = 'rgba(255,255,255,0.88)';
          ctx.beginPath(); ctx.arc(x, y, R * 0.37, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Specular
      ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      ctx.save();
      ctx.translate(x - R * 0.28, y - R * 0.32); ctx.rotate(-0.4); ctx.scale(1, 0.55);
      const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.32);
      sh.addColorStop(0, 'rgba(255,255,255,0.75)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Number label (skip bolinho and 4x4)
      const hideNumber = this.state.mode === 'bolinho' || this.state.mode === '4x4';
      if (!hideNumber) {
        ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = id === 8 ? '#FAFAFA' : '#111111';
        ctx.font = `bold ${Math.round(R * 0.72)}px Inter, Arial`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(id.toString(), x, y + 0.5);
      }

      // Rolling dot — offset from center, rotates with ball to show spin
      {
        const dotAlpha = hideNumber ? 0.70 : 0.30;
        ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = `rgba(255,255,255,${dotAlpha})`;
        ctx.beginPath();
        ctx.arc(
          x + Math.cos(rotation) * R * 0.55,
          y + Math.sin(rotation) * R * 0.55,
          hideNumber ? 3.5 : 2,
          0, Math.PI * 2,
        );
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // ─── Sinking animation ────────────────────────────────────────────────────

  private drawSinkingBalls(): void {
    const s = this.state;
    for (const [id, sb] of this.sinkingBalls) {
      const t = sb.progress;
      const bx = lerp(sb.x, sb.px, easeIn(t));
      const by = lerp(sb.y, sb.py, easeIn(t));
      const scale = 1 - t;
      const alpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      const R = BALL_R * scale;
      if (R < 0.5) continue;

      const color = this.getBallColor4x4(id, s.mode);
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowBlur = 8; ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.fillStyle = id === 0 ? '#E0E0E0' : color;
      ctx.beginPath(); ctx.arc(bx, by, R, 0, Math.PI * 2); ctx.fill();

      const showNum = id > 0 && R > 4 && s.mode !== 'bolinho' && s.mode !== '4x4';
      if (showNum) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(bx, by, R * 0.38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = id === 8 ? '#F8F8F8' : '#111';
        ctx.font = `bold ${Math.round(R * 0.72)}px Inter, Arial`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(id.toString(), bx, by + 0.3);
      }
      ctx.restore();
    }
  }

  // ─── Particles ────────────────────────────────────────────────────────────

  private drawParticles(): void {
    const ctx = this.ctx;
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = (p.life / p.maxLife) * 0.7;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.life / p.maxLife), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // ─── Aim guide ────────────────────────────────────────────────────────────

  private drawAimGuide(guide: ReturnType<typeof computeAimGuide>, targetValid = true): void {
    const ctx = this.ctx;
    // Color scheme: green = valid target, red = invalid target
    const lineCol   = targetValid ? 'rgba(255,255,255,0.52)' : 'rgba(255,80,80,0.65)';
    const lineCol2  = targetValid ? 'rgba(255,255,255,0.18)' : 'rgba(255,80,80,0.22)';
    const targetCol = targetValid ? 'rgba(60,220,100,0.90)'  : 'rgba(255,60,60,0.90)';

    if (guide.cueLine.length >= 2) {
      ctx.save();
      ctx.strokeStyle = lineCol; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(guide.cueLine[0].x, guide.cueLine[0].y);
      for (let i = 1; i < guide.cueLine.length; i++) {
        ctx.lineTo(guide.cueLine[i].x, guide.cueLine[i].y);
        if (i === 1) { ctx.strokeStyle = lineCol2; ctx.setLineDash([4, 5]); }
      }
      ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
    if (guide.ghostBall) {
      ctx.save(); ctx.globalAlpha = 0.32;
      const g = ctx.createRadialGradient(
        guide.ghostBall.x - BALL_R * 0.3, guide.ghostBall.y - BALL_R * 0.3, 1,
        guide.ghostBall.x, guide.ghostBall.y, BALL_R
      );
      g.addColorStop(0, '#F8F8F8'); g.addColorStop(1, '#A0A0A0');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(guide.ghostBall.x, guide.ghostBall.y, BALL_R, 0, Math.PI * 2); ctx.fill();
      const ringCol = targetValid ? 'rgba(60,220,100,0.85)' : 'rgba(255,60,60,0.85)';
      ctx.strokeStyle = ringCol; ctx.lineWidth = 1.8; ctx.globalAlpha = 0.85; ctx.stroke();
      ctx.restore();

      // Invalid target label
      if (!targetValid) {
        ctx.save();
        ctx.font = 'bold 11px Inter, Arial';
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = 'rgba(255,80,80,0.95)';
        ctx.fillText('🚫 Alvo inválido', guide.ghostBall.x, guide.ghostBall.y - BALL_R - 4);
        ctx.restore();
      }
    }
    if (guide.targetLine) {
      ctx.save();
      ctx.strokeStyle = targetCol; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(guide.targetLine[0].x, guide.targetLine[0].y);
      ctx.lineTo(guide.targetLine[1].x, guide.targetLine[1].y);
      ctx.stroke(); ctx.setLineDash([]);
      const [tx, ty] = [guide.targetLine[1].x, guide.targetLine[1].y];
      const dlen = Math.hypot(tx - guide.targetLine[0].x, ty - guide.targetLine[0].y);
      if (dlen > 8) {
        const ux = (tx - guide.targetLine[0].x) / dlen, uy = (ty - guide.targetLine[0].y) / dlen;
        ctx.fillStyle = targetCol;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - ux * 10 - uy * 5, ty - uy * 10 + ux * 5);
        ctx.lineTo(tx - ux * 10 + uy * 5, ty - uy * 10 - ux * 5);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    if (guide.cueBallLine) {
      ctx.save();
      ctx.strokeStyle = 'rgba(80,200,255,0.75)'; ctx.lineWidth = 1.8; ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(guide.cueBallLine[0].x, guide.cueBallLine[0].y);
      ctx.lineTo(guide.cueBallLine[1].x, guide.cueBallLine[1].y);
      ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
  }

  // ─── Cue ──────────────────────────────────────────────────────────────────

  private drawCue(cb: Ball, angle: number, power: number): void {
    const ctx = this.ctx;
    const R = BALL_R;
    const cueLen = 260;
    const tipGap = R + 6 + power * 48;
    const tipW = 5.5; const buttW = 10;

    ctx.save();
    ctx.translate(cb.x, cb.y);
    ctx.rotate(angle + Math.PI);

    ctx.shadowBlur = 8; ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 3;

    const g = ctx.createLinearGradient(0, -buttW, 0, buttW);
    g.addColorStop(0,    darken(this.cueCueColor, 25));
    g.addColorStop(0.25, lighten(this.cueCueColor, 30));
    g.addColorStop(0.5,  this.cueCueColor);
    g.addColorStop(0.75, lighten(this.cueCueColor, 15));
    g.addColorStop(1,    darken(this.cueCueColor, 30));
    ctx.fillStyle = g;

    ctx.beginPath();
    ctx.moveTo(tipGap,           -tipW / 2);
    ctx.lineTo(tipGap + cueLen,  -buttW / 2);
    ctx.lineTo(tipGap + cueLen,   buttW / 2);
    ctx.lineTo(tipGap,            tipW / 2);
    ctx.closePath(); ctx.fill();

    ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;

    ctx.fillStyle = '#F0E8D0';
    ctx.fillRect(tipGap, -tipW * 0.55, 8, tipW * 1.1);

    const chalkGrad = ctx.createRadialGradient(tipGap + 2, 0, 0, tipGap + 2, 0, tipW);
    chalkGrad.addColorStop(0, '#5a90c8'); chalkGrad.addColorStop(1, '#3a70a8');
    ctx.fillStyle = chalkGrad;
    ctx.fillRect(tipGap, -tipW / 2, 8, tipW);

    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    [55, 80, 200].forEach(o => {
      ctx.beginPath(); ctx.moveTo(tipGap + o, -buttW * 0.5); ctx.lineTo(tipGap + o, buttW * 0.5); ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tipGap + cueLen - 12, -buttW / 2); ctx.lineTo(tipGap + cueLen - 12, buttW / 2); ctx.stroke();
    ctx.restore();
  }

  // ─── Overlays ─────────────────────────────────────────────────────────────

  private drawBallInHandHint(): void {
    const ctx = this.ctx;
    ctx.save(); ctx.globalAlpha = 0.45;
    const g = ctx.createRadialGradient(this.mouseX - BALL_R * 0.3, this.mouseY - BALL_R * 0.3, 2, this.mouseX, this.mouseY, BALL_R);
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#AAAAAA');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(this.mouseX, this.mouseY, BALL_R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFD700'; ctx.lineWidth = 2; ctx.globalAlpha = 0.8; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,215,0,0.95)';
    ctx.font = 'bold 13px Inter, Arial'; ctx.textAlign = 'center';
    ctx.fillText('Clique para posicionar a bola branca', CENTER_X, PLAY_TOP - 12);
  }

  private drawPowerBar(power: number): void {
    const ctx = this.ctx;
    const bx = PLAY_LEFT, by = PLAY_BOTTOM + 10, bw = 160, bh = 10;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath(); ctx.roundRect(bx - 5, by - 5, bw + 10, bh + 10, 7); ctx.fill();
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#00e676'); g.addColorStop(0.55, '#ffeb3b'); g.addColorStop(1, '#f44336');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(bx, by, bw * power, bh, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 4); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '10px Inter, Arial'; ctx.textAlign = 'left';
    ctx.fillText(`FORÇA ${Math.round(power * 100)}%`, bx, by - 7);
  }

  private drawCegouOverlay(): void {
    const anim = this.cegouAnim!;
    const ctx = this.ctx;
    ctx.save(); ctx.globalAlpha = anim.alpha;
    ctx.save(); ctx.translate(CENTER_X, CENTER_Y); ctx.scale(anim.scale, anim.scale);
    ctx.shadowBlur = 20; ctx.shadowColor = '#ff0000';
    ctx.font = 'bold 72px Inter, Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FF2020';
    ctx.fillText('CEGOU!', 0, 0);
    ctx.restore(); ctx.restore();
  }

  private drawCegadaRemovalOverlay(): void {
    const s = this.state;
    const ctx = this.ctx;
    const remover = s.cegadaRemovingPlayer;
    const isAIRemoving = this.vsAI && remover === 2;

    // Semi-transparent overlay
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(PLAY_LEFT, PLAY_TOP, PLAY_RIGHT - PLAY_LEFT, PLAY_BOTTOM - PLAY_TOP);

    // Title banner
    const bannerY = PLAY_TOP + 22;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.beginPath(); ctx.roundRect(CENTER_X - 220, bannerY - 18, 440, 36, 10); ctx.fill();

    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 18px Inter, Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

    if (isAIRemoving) {
      ctx.fillText('🤖 IA escolhendo qual bola retirar…', CENTER_X, bannerY);
    } else {
      const color = remover === 1 ? TEAM1_COLOR : TEAM2_COLOR;
      const label = s.mode === '4x4'
        ? (remover === 1 ? 'Vermelho' : 'Amarelo')
        : (remover === 1 ? 'Jogador 1' : 'Jogador 2');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`${label}: Clique em uma bola adversária para retirar`, CENTER_X, bannerY);
    }

    // Arrow indicators for each target ball
    for (const id of (s.cegadaRemovalTargets ?? [])) {
      const b = s.balls.find(ball => ball.id === id && !ball.pocketed);
      if (!b) continue;
      const pulse = 0.5 + 0.5 * Math.sin(this.pulseFrame * 0.15 + id * 0.5);
      ctx.save();
      ctx.globalAlpha = 0.7 + pulse * 0.3;
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 14px Inter, Arial';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('▼', b.x, b.y - BALL_R - 4 - pulse * 6);
      ctx.restore();
    }
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function rrFill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
function rrStroke(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}
function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
function parseHex(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}
function shadeHex(hex: string, amt: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgb(${clamp(r + amt)},${clamp(g + amt)},${clamp(b + amt)})`;
}
function lighten(hex: string, amt: number): string { return shadeHex(hex, amt); }
function darken(hex: string, amt: number): string  { return shadeHex(hex, -amt); }
function clamp(v: number, lo = 0, hi = 255): number { return Math.max(lo, Math.min(hi, v)); }
function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
function easeIn(t: number): number { return t * t; }

function createPracticeBalls(): Ball[] {
  const balls: Ball[] = [];
  balls.push(createBall(0, HEAD_STRING_X, CENTER_Y));
  [
    { id: 1, x: RACK_APEX_X,       y: CENTER_Y },
    { id: 2, x: RACK_APEX_X + 35,  y: CENTER_Y - 20 },
    { id: 3, x: RACK_APEX_X + 35,  y: CENTER_Y + 20 },
    { id: 4, x: RACK_APEX_X + 70,  y: CENTER_Y },
    { id: 8, x: RACK_APEX_X - 70,  y: CENTER_Y + 45 },
    { id: 9, x: RACK_APEX_X - 35,  y: CENTER_Y - 55 },
  ].forEach(p => balls.push(createBall(p.id, p.x, p.y)));
  return balls;
}
