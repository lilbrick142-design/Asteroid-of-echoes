/**
 * Pure 2D walk-area union clamping and multi-pass collision resolution for Level 2.
 * Zero Three.js dependencies so deterministic unit & scripted walk tests can run in Node.
 */

import {
  APSE_WALK,
  EXIT_CORRIDOR,
  MAIN_WALK,
  ROBOT_KEEP_CLEAR,
  type ArcBandCollider2D,
  type CircleCollider2D,
  type KeepClearRect2D,
  type OrientedBoxCollider2D,
  type WalkDisc,
} from './layout';

export interface Point2D {
  x: number;
  z: number;
}

export function isInExitCorridor(
  x: number,
  z: number,
  corridor = EXIT_CORRIDOR
): boolean {
  return Math.abs(x) < corridor.halfWidth && z > corridor.minZ && z <= corridor.maxZ;
}

export function isInsideWalkDisc(x: number, z: number, disc: WalkDisc): boolean {
  const dx = x - disc.x;
  const dz = z - disc.z;
  return dx * dx + dz * dz <= disc.r * disc.r;
}

export function isInsideWalkableUnion(
  x: number,
  z: number,
  main: WalkDisc = MAIN_WALK,
  apse: WalkDisc = APSE_WALK,
  corridor = EXIT_CORRIDOR
): boolean {
  return (
    isInExitCorridor(x, z, corridor) ||
    isInsideWalkDisc(x, z, main) ||
    isInsideWalkDisc(x, z, apse)
  );
}

/**
 * Exact Euclidean projection onto the union of two walkable discs (main dome + north apse).
 * - If inside either disc (or the south exit corridor alcove), leaves point untouched.
 * - Otherwise projects onto the nearer disc boundary (minimizing radial overshoot d - r).
 * Guarantees idempotency, zero dead-band trap, and zero snap across the lens junction.
 */
export function clampToWalkableUnion(
  pos: Point2D,
  main: WalkDisc = MAIN_WALK,
  apse: WalkDisc = APSE_WALK,
  corridor = EXIT_CORRIDOR
): Point2D {
  const dxM = pos.x - main.x;
  const dzM = pos.z - main.z;
  const dM2 = dxM * dxM + dzM * dzM;
  if (dM2 <= main.r * main.r) return pos;

  const dxA = pos.x - apse.x;
  const dzA = pos.z - apse.z;
  const dA2 = dxA * dxA + dzA * dzA;
  if (dA2 <= apse.r * apse.r) return pos;

  // Inside the south airlock exit alcove
  if (isInExitCorridor(pos.x, pos.z, corridor)) return pos;

  const dM = Math.sqrt(dM2);
  const dA = Math.sqrt(dA2);
  const overM = dM - main.r;
  const overA = dA - apse.r;

  // Also allow stopping cleanly at the south airlock threshold if alcove extends beyond main disc
  const corrX = Math.max(-corridor.halfWidth, Math.min(corridor.halfWidth, pos.x));
  const corrZ = Math.max(corridor.minZ, Math.min(corridor.maxZ, pos.z));
  const overC = Math.hypot(pos.x - corrX, pos.z - corrZ);

  if (overC < overM && overC < overA) {
    pos.x = corrX;
    pos.z = corrZ;
    return pos;
  }

  if (overM <= overA) {
    if (dM > 1e-6) {
      const s = main.r / dM;
      pos.x = main.x + dxM * s;
      pos.z = main.z + dzM * s;
    }
  } else if (dA > 1e-6) {
    const s = apse.r / dA;
    pos.x = apse.x + dxA * s;
    pos.z = apse.z + dzA * s;
  }

  return pos;
}

export function pushOutCircle(
  pos: Point2D,
  circle: CircleCollider2D,
  margin = 0
): void {
  const dx = pos.x - circle.x;
  const dz = pos.z - circle.z;
  const minR = circle.radius + margin;
  const d2 = dx * dx + dz * dz;
  if (d2 >= minR * minR) return;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    const s = minR / d;
    pos.x = circle.x + dx * s;
    pos.z = circle.z + dz * s;
  } else {
    pos.z = circle.z + minR;
  }
}

/**
 * Minimum-translation-vector push-out from a rotated 2D oriented bounding box.
 * Shared between exterior buildings/corridors and the interior observation bench.
 */
export function pushOutOrientedBox(
  pos: Point2D,
  box: OrientedBoxCollider2D,
  margin = 0
): void {
  const dx = pos.x - box.cx;
  const dz = pos.z - box.cz;
  const cos = Math.cos(-box.yaw);
  const sin = Math.sin(-box.yaw);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;

  const ex = box.halfW + margin;
  const ez = box.halfD + margin;
  if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
    const penX = ex - Math.abs(lx);
    const penZ = ez - Math.abs(lz);
    let pushLx = lx;
    let pushLz = lz;
    if (penX < penZ) {
      pushLx = lx >= 0 ? ex : -ex;
    } else {
      pushLz = lz >= 0 ? ez : -ez;
    }
    const invCos = Math.cos(box.yaw);
    const invSin = Math.sin(box.yaw);
    pos.x = box.cx + pushLx * invCos - pushLz * invSin;
    pos.z = box.cz + pushLx * invSin + pushLz * invCos;
  }
}

/**
 * Smooth concave inner-arc keep-inside collider for the curved Heaven's Garden vertical wall.
 * Convention: alpha = Math.atan2(-(z - cz), -(x - cx)) so:
 *   alpha = 0       -> west (-X)
 *   alpha = PI / 2  -> north (-Z)
 *   alpha = PI      -> east (+X)
 * Within [alphaMin, alphaMax], keeps radial distance <= innerRadius.
 * At the two sector ends, rounds the edge slightly so players glide smoothly along the curb.
 */
export function pushOutWallArc(
  pos: Point2D,
  arc: ArcBandCollider2D,
  playerMargin = 0
): void {
  const rx = pos.x - arc.cx;
  const rz = pos.z - arc.cz;
  const dist = Math.hypot(rx, rz);
  const limitR = Math.max(0.5, arc.innerRadius - playerMargin);
  if (dist <= limitR || dist < 1e-6) return;

  // Normalize alpha into [-PI, PI]; northwest wall spans positive angles ~0.28..1.86
  const alpha = Math.atan2(-rz, -rx);

  if (alpha >= arc.alphaMin && alpha <= arc.alphaMax) {
    // Check if player walked in from the side near the angular caps (prefer sliding around end if shallower)
    const radialPen = dist - limitR;
    const distToMin = (alpha - arc.alphaMin) * dist;
    const distToMax = (arc.alphaMax - alpha) * dist;
    const minAngDist = Math.min(distToMin, distToMax);

    if (minAngDist < radialPen && minAngDist < 0.75) {
      const targetAlpha = distToMin < distToMax ? arc.alphaMin - 0.002 : arc.alphaMax + 0.002;
      pos.x = arc.cx - Math.cos(targetAlpha) * dist;
      pos.z = arc.cz - Math.sin(targetAlpha) * dist;
    } else {
      const s = limitR / dist;
      pos.x = arc.cx + rx * s;
      pos.z = arc.cz + rz * s;
    }
    return;
  }

  // Soft circular end-posts at the two arc corners so players don't snag behind the curb return
  if (arc.capRadius > 0) {
    const capR = arc.innerRadius + arc.capRadius * 0.65;
    const minEndX = arc.cx - Math.cos(arc.alphaMin) * capR;
    const minEndZ = arc.cz - Math.sin(arc.alphaMin) * capR;
    pushOutCircle(pos, { x: minEndX, z: minEndZ, radius: arc.capRadius }, playerMargin);

    const maxEndX = arc.cx - Math.cos(arc.alphaMax) * capR;
    const maxEndZ = arc.cz - Math.sin(arc.alphaMax) * capR;
    pushOutCircle(pos, { x: maxEndX, z: maxEndZ, radius: arc.capRadius }, playerMargin);
  }
}

export function isInRobotKeepClear(
  x: number,
  z: number,
  rect: KeepClearRect2D = ROBOT_KEEP_CLEAR
): boolean {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

export interface InteriorCollisionOptions {
  circles: readonly CircleCollider2D[];
  boxes?: readonly OrientedBoxCollider2D[];
  wallArc?: ArcBandCollider2D | null;
  robotPos?: Point2D | null;
  robotRadius?: number;
  playerRadius?: number;
  mainDisc?: WalkDisc;
  apseDisc?: WalkDisc;
  passes?: number;
}

/**
 * Full multi-pass interior collision solver:
 * runs 3 passes of collider push-out (circles, OBBs, curved wall arc, robot)
 * interleaved with exact union-of-discs clamping, plus a final union clamp.
 */
export function resolveInteriorWalkPoint(
  pos: Point2D,
  opts: InteriorCollisionOptions
): Point2D {
  const main = opts.mainDisc ?? MAIN_WALK;
  const apse = opts.apseDisc ?? APSE_WALK;
  const passes = opts.passes ?? 3;
  const playerR = opts.playerRadius ?? 0.32;
  const boxes = opts.boxes;
  const wallArc = opts.wallArc;
  const robotPos = opts.robotPos;
  const robotR = opts.robotRadius ?? 1.05;

  clampToWalkableUnion(pos, main, apse);

  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < opts.circles.length; i++) {
      pushOutCircle(pos, opts.circles[i], 0);
    }
    if (boxes) {
      for (let i = 0; i < boxes.length; i++) {
        pushOutOrientedBox(pos, boxes[i], playerR);
      }
    }
    if (wallArc) {
      pushOutWallArc(pos, wallArc, playerR * 0.5);
    }
    if (robotPos) {
      pushOutCircle(pos, { x: robotPos.x, z: robotPos.z, radius: robotR }, 0);
    }
    clampToWalkableUnion(pos, main, apse);
  }

  return pos;
}
