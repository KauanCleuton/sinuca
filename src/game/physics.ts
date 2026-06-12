import type { Ball, Vec2 } from '../types';
import {
  BALL_R, FRICTION, SPIN_FRICTION, ANGULAR_DECAY,
  WALL_REST, BALL_REST, MIN_SPEED,
  PLAY_LEFT, PLAY_RIGHT, PLAY_TOP, PLAY_BOTTOM,
  POCKETS, POCKET_CATCH, POCKET_JAWS, JAW_TIP_R,
  SPIN_CUSHION_EFFECT, SPIN_CUSHION_DAMPEN,
  SUBSTEPS,
} from '../constants';

export function createBall(id: number, x: number, y: number): Ball {
  return { id, x, y, vx: 0, vy: 0, rollX: 0, rollY: 0, angularVelocity: 0, rotation: 0, pocketed: false };
}

export function applySpinToShot(
  ball: Ball,
  angle: number,
  speed: number,
  spinX: number,
  spinY: number,
): void {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;

  // spinY: -1 = full draw (back), 0 = stun center, 1 = full follow (top)
  // spinFactor maps (-1 → -0.5, 0 → 1.0, 1 → 2.5) giving draw/stun/follow
  const spinFactor = spinY * 1.5 + 1.0;
  ball.rollX = ball.vx * spinFactor;
  ball.rollY = ball.vy * spinFactor;

  // Side spin — angular velocity rotates ball laterally, affects cushion bounces
  ball.angularVelocity = spinX * 9.0 * (speed / 28);
}

// Apply friction and spin physics once per frame (updates velocities)
function applySpinFriction(ball: Ball): void {
  const dvx = ball.vx - ball.rollX;
  const dvy = ball.vy - ball.rollY;
  const dv  = Math.hypot(dvx, dvy);

  if (dv > MIN_SPEED * 0.5) {
    // Still sliding — spin friction gradually equalizes translation and roll
    ball.vx    -= dvx * SPIN_FRICTION;
    ball.vy    -= dvy * SPIN_FRICTION;
    ball.rollX += dvx * SPIN_FRICTION;
    ball.rollY += dvy * SPIN_FRICTION;
  } else {
    // Pure rolling — uniform table friction
    ball.vx    *= FRICTION;
    ball.vy    *= FRICTION;
    ball.rollX  = ball.vx;
    ball.rollY  = ball.vy;
  }

  ball.angularVelocity *= ANGULAR_DECAY;

  // Stop threshold
  if (Math.hypot(ball.vx, ball.vy) < MIN_SPEED && Math.abs(ball.angularVelocity) < MIN_SPEED) {
    ball.vx = 0; ball.vy = 0;
    ball.rollX = 0; ball.rollY = 0;
    ball.angularVelocity = 0;
  }
}

function resolveWallStep(ball: Ball): void {
  if (ball.x - BALL_R < PLAY_LEFT) {
    ball.x    = PLAY_LEFT + BALL_R;
    ball.vx   = Math.abs(ball.vx) * WALL_REST;
    ball.rollX = -ball.rollX * WALL_REST;
    ball.vy  += ball.angularVelocity * SPIN_CUSHION_EFFECT;
    ball.angularVelocity *= SPIN_CUSHION_DAMPEN;
  }
  if (ball.x + BALL_R > PLAY_RIGHT) {
    ball.x    = PLAY_RIGHT - BALL_R;
    ball.vx   = -Math.abs(ball.vx) * WALL_REST;
    ball.rollX = -ball.rollX * WALL_REST;
    ball.vy  -= ball.angularVelocity * SPIN_CUSHION_EFFECT;
    ball.angularVelocity *= SPIN_CUSHION_DAMPEN;
  }
  if (ball.y - BALL_R < PLAY_TOP) {
    ball.y    = PLAY_TOP + BALL_R;
    ball.vy   = Math.abs(ball.vy) * WALL_REST;
    ball.rollY = -ball.rollY * WALL_REST;
    ball.vx  -= ball.angularVelocity * SPIN_CUSHION_EFFECT;
    ball.angularVelocity *= SPIN_CUSHION_DAMPEN;
  }
  if (ball.y + BALL_R > PLAY_BOTTOM) {
    ball.y    = PLAY_BOTTOM - BALL_R;
    ball.vy   = -Math.abs(ball.vy) * WALL_REST;
    ball.rollY = -ball.rollY * WALL_REST;
    ball.vx  += ball.angularVelocity * SPIN_CUSHION_EFFECT;
    ball.angularVelocity *= SPIN_CUSHION_DAMPEN;
  }
}

function resolveBallCollision(b1: Ball, b2: Ball, onCueHit?: (id: number) => void): boolean {
  const dx    = b2.x - b1.x;
  const dy    = b2.y - b1.y;
  const distSq = dx * dx + dy * dy;
  const minD   = BALL_R * 2;

  if (distSq >= minD * minD || distSq < 0.0001) return false;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;

  // Positional correction
  const overlap = (minD - dist) * 0.5;
  b1.x -= nx * overlap; b1.y -= ny * overlap;
  b2.x += nx * overlap; b2.y += ny * overlap;

  // Velocity along normal
  const dvx  = b1.vx - b2.vx;
  const dvy  = b1.vy - b2.vy;
  const vRel = dvx * nx + dvy * ny;
  if (vRel <= 0) return false;

  // Track cue ball direct hits for first-touch detection
  if (onCueHit) {
    if (b1.id === 0) onCueHit(b2.id);
    else if (b2.id === 0) onCueHit(b1.id);
  }

  // Impulse with restitution (equal masses)
  const j = -(1 + BALL_REST) * vRel / 2;
  b1.vx += j * nx; b1.vy += j * ny;
  b2.vx -= j * nx; b2.vy -= j * ny;

  // Key: rollX/rollY NOT changed → spin difference with new vx/vy creates
  // the natural draw/follow effect via applySpinFriction next frame.

  // Small spin transfer at contact via friction
  const r1 = b1.rollX * nx + b1.rollY * ny;
  const r2 = b2.rollX * nx + b2.rollY * ny;
  const rd = r1 - r2;
  const XFER = 0.08;
  b1.rollX -= rd * XFER * nx; b1.rollY -= rd * XFER * ny;
  b2.rollX += rd * XFER * nx; b2.rollY += rd * XFER * ny;

  return true;
}

// ─── Jaw (bico) collision ─────────────────────────────────────────────────────
// No artificial pocket attraction — balls must physically enter the opening.
// Each pocket has 2 jaw tips (rubber bumpers) that reject poorly-aimed balls.

const JAW_COL_D   = BALL_R + JAW_TIP_R;   // = 19 px
const JAW_REST    = 0.48;                  // jaw restitution (soft rubber)

function resolveJawCollisions(ball: Ball): void {
  for (const [jaw1, jaw2] of POCKET_JAWS) {
    for (const [jx, jy] of [jaw1, jaw2] as [number, number][]) {
      const dx = ball.x - jx;
      const dy = ball.y - jy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= JAW_COL_D * JAW_COL_D || d2 < 0.01) continue;
      const dist = Math.sqrt(d2);
      const nx = dx / dist, ny = dy / dist;
      // Separate ball from jaw tip
      const pen = JAW_COL_D - dist;
      ball.x += nx * pen;
      ball.y += ny * pen;
      // Reflect velocity component along normal (only if approaching)
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        const imp = -(1 + JAW_REST) * vn;
        ball.vx += imp * nx;
        ball.vy += imp * ny;
        // roll follows velocity change
        const rn = ball.rollX * nx + ball.rollY * ny;
        ball.rollX += -(1 + JAW_REST) * rn * nx;
        ball.rollY += -(1 + JAW_REST) * rn * ny;
      }
    }
  }
}

function checkPockets(balls: Ball[]): Set<number> {
  const pocketed = new Set<number>();
  for (const ball of balls) {
    if (ball.pocketed) continue;
    for (const pocket of POCKETS) {
      const dx = ball.x - pocket.x;
      const dy = ball.y - pocket.y;
      if (dx * dx + dy * dy < POCKET_CATCH * POCKET_CATCH) {
        ball.pocketed = true;
        ball.vx = 0; ball.vy = 0;
        ball.rollX = 0; ball.rollY = 0;
        ball.angularVelocity = 0;
        pocketed.add(ball.id);
        break;
      }
    }
  }
  return pocketed;
}

export function stepPhysics(
  balls: Ball[],
  onPocketed: (id: number) => void,
  onCueBallFirstHit?: (targetId: number) => void,
): void {
  const active = balls.filter(b => !b.pocketed);

  let cueHitReported = false;
  const reportCueHit = onCueBallFirstHit
    ? (id: number) => { if (!cueHitReported) { cueHitReported = true; onCueBallFirstHit(id); } }
    : undefined;

  // Apply friction/spin once per frame
  for (const b of active) applySpinFriction(b);

  for (let s = 0; s < SUBSTEPS; s++) {
    // Move balls
    for (const b of active) {
      if (b.pocketed) continue;
      b.x += b.vx / SUBSTEPS;
      b.y += b.vy / SUBSTEPS;
      b.rotation += Math.hypot(b.vx, b.vy) / BALL_R / SUBSTEPS;
    }

    // Jaw collision BEFORE pocket check (jaw pushes ball away from pocket)
    for (const b of active) {
      if (b.pocketed) continue;
      resolveJawCollisions(b);
    }

    // Pocket capture (no suction — ball must physically be over the hole)
    const pocketed = checkPockets(active);
    pocketed.forEach(id => onPocketed(id));

    // Wall bounce
    for (const b of active) {
      if (b.pocketed) continue;
      resolveWallStep(b);
    }

    // Ball-ball collisions
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < active.length; i++) {
        for (let j = i + 1; j < active.length; j++) {
          if (active[i].pocketed || active[j].pocketed) continue;
          resolveBallCollision(active[i], active[j], reportCueHit);
        }
      }
    }
  }
}

export function allBallsStopped(balls: Ball[]): boolean {
  return balls.every(b =>
    b.pocketed ||
    (Math.hypot(b.vx, b.vy) < MIN_SPEED * 2 &&
     Math.abs(b.angularVelocity) < MIN_SPEED),
  );
}

// ─── Aim guide computation ────────────────────────────────────────────────────

export interface AimGuide {
  cueLine: Vec2[];
  ghostBall: Vec2 | null;
  targetLine: Vec2[] | null;
  cueBallLine: Vec2[] | null;
  targetBallId: number | null;
}

export function computeAimGuide(
  balls: Ball[],
  angle: number,
  spinX: number,
  spinY: number,
): AimGuide {
  const cueBall = balls.find(b => b.id === 0 && !b.pocketed);
  if (!cueBall) {
    return { cueLine: [], ghostBall: null, targetLine: null, cueBallLine: null, targetBallId: null };
  }

  const dx = Math.cos(angle);
  const dy = Math.sin(angle);

  // Find nearest ball on the ray path
  let minT = 1600;
  let hitBall: Ball | null = null;

  for (const b of balls) {
    if (b.id === 0 || b.pocketed) continue;
    const ocx = b.x - cueBall.x;
    const ocy = b.y - cueBall.y;
    const tc  = ocx * dx + ocy * dy;
    if (tc < 0) continue;
    const perpSq  = (ocx * ocx + ocy * ocy) - tc * tc;
    const minDist = BALL_R * 2;
    if (perpSq >= minDist * minDist) continue;
    const t = tc - Math.sqrt(Math.max(0, minDist * minDist - perpSq));
    if (t > 0 && t < minT) { minT = t; hitBall = b; }
  }

  const cueLine: Vec2[] = [{ x: cueBall.x, y: cueBall.y }];

  if (!hitBall) {
    // Trace wall bounces (up to 3)
    let px = cueBall.x, py = cueBall.y, vx = dx * 1600, vy = dy * 1600;
    for (let bounce = 0; bounce < 5; bounce++) {
      const tLeft   = vx < 0 ? (PLAY_LEFT   + BALL_R - px) / vx : Infinity;
      const tRight  = vx > 0 ? (PLAY_RIGHT  - BALL_R - px) / vx : Infinity;
      const tTop    = vy < 0 ? (PLAY_TOP    + BALL_R - py) / vy : Infinity;
      const tBottom = vy > 0 ? (PLAY_BOTTOM - BALL_R - py) / vy : Infinity;
      const tMinX   = Math.min(tLeft, tRight);
      const tMinY   = Math.min(tTop, tBottom);
      let wall: 'x' | 'y' | null = null;
      let t = 1;
      if (tMinX < 1 && tMinX <= tMinY) { t = tMinX; wall = 'x'; }
      else if (tMinY < 1)               { t = tMinY; wall = 'y'; }
      px += vx * t; py += vy * t;
      cueLine.push({ x: px, y: py });
      if (!wall) break;
      if (wall === 'x') vx = -vx * WALL_REST;
      else               vy = -vy * WALL_REST;
      if (Math.hypot(vx, vy) < 10) break;
    }
    return { cueLine, ghostBall: null, targetLine: null, cueBallLine: null, targetBallId: null };
  }

  // Ghost ball position
  const ghostX = cueBall.x + dx * minT;
  const ghostY = cueBall.y + dy * minT;
  cueLine.push({ x: ghostX, y: ghostY });

  // Collision normal
  const cLen = Math.hypot(hitBall.x - ghostX, hitBall.y - ghostY);
  const cnx = cLen > 0 ? (hitBall.x - ghostX) / cLen : 0;
  const cny = cLen > 0 ? (hitBall.y - ghostY) / cLen : 0;

  // Target ball travels along collision normal
  const targetLine: Vec2[] = [
    { x: hitBall.x, y: hitBall.y },
    { x: hitBall.x + cnx * 250, y: hitBall.y + cny * 250 },
  ];

  // Cue ball deflection (spin-aware)
  const tx    = -cny; const ty = cnx;           // tangent
  const vTan  = dx * tx + dy * ty;
  const vNorm = dx * cnx + dy * cny;
  const normKeep = spinY * 0.6;                  // -1=draw reverses, +1=follow keeps
  const cbVx = tx * vTan + cnx * vNorm * normKeep + (-cny) * spinX * 0.22;
  const cbVy = ty * vTan + cny * vNorm * normKeep + (cnx)  * spinX * 0.22;
  const cbLen = Math.hypot(cbVx, cbVy);
  const cbDirX = cbLen > 0.01 ? cbVx / cbLen : 0;
  const cbDirY = cbLen > 0.01 ? cbVy / cbLen : 0;

  const cueBallLine: Vec2[] = [
    { x: ghostX, y: ghostY },
    { x: ghostX + cbDirX * 200, y: ghostY + cbDirY * 200 },
  ];

  return { cueLine, ghostBall: { x: ghostX, y: ghostY }, targetLine, cueBallLine, targetBallId: hitBall.id };
}
