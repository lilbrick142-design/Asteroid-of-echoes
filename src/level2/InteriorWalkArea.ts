import * as THREE from 'three';
import {
  DOME_CENTER_X,
  DOME_CENTER_Z,
  DOME_MAIN_RADIUS,
  OBS_BAY_CENTER_X,
  OBS_BAY_CENTER_Z,
  OBS_BAY_RADIUS,
  pushOutCurvedArc,
  pushOutOrientedBox,
} from './layout';
import {
  CurvedArcCollider2D,
  InteriorCollider,
  OrientedBoxCollider2D,
} from './types';

export interface InteriorWalkAreaConfig {
  entityRadius?: number;
  wallMargin?: number;
}

const DEFAULT_RADIUS = 0.44;
const DEFAULT_WALL_MARGIN = 0.54;

// South Airlock Foyer (terminates flush at dome entrance portal Z = -81.4)
const FOYER_MIN_X = -1.28;
const FOYER_MAX_X = 1.28;
const FOYER_MIN_Z = -83.2;
const FOYER_MAX_Z = -78.15;

// North Corridor throat connecting Main Dome to Observation Lounge Bay
const OBS_CORRIDOR_HALF_W = 4.95;
const OBS_CORRIDOR_MIN_Z = -103.6;
const OBS_CORRIDOR_MAX_Z = -99.8;

/**
 * Multi-pass continuous interior walk containment for The Memory Deck:
 * Smooth union of Main Dome + North Observation Lounge + South Airlock Foyer,
 * combined with curved partition bulkhead arcs, structural walls, and furniture colliders.
 */
export function resolveInteriorWalkPoint(
  pos: THREE.Vector3,
  circleColliders: readonly InteriorCollider[],
  boxColliders: readonly OrientedBoxCollider2D[],
  config?: InteriorWalkAreaConfig,
  arcColliders: readonly CurvedArcCollider2D[] = []
): THREE.Vector3 {
  const r = config?.entityRadius ?? DEFAULT_RADIUS;
  const wallMargin = config?.wallMargin ?? DEFAULT_WALL_MARGIN;
  const maxMainR = DOME_MAIN_RADIUS - wallMargin - r;
  const maxObsR = OBS_BAY_RADIUS - wallMargin - r;

  for (let pass = 0; pass < 4; pass++) {
    // 1. Furniture & equipment push-out (circles + oriented boxes)
    for (let i = 0; i < circleColliders.length; i++) {
      const c = circleColliders[i];
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const dist = Math.hypot(dx, dz);
      const minDist = c.radius + r;
      if (dist < minDist) {
        if (dist > 0.0001) {
          const push = (minDist - dist) / dist;
          pos.x += dx * push;
          pos.z += dz * push;
        } else {
          pos.x += minDist;
        }
      }
    }

    for (let i = 0; i < boxColliders.length; i++) {
      pushOutOrientedBox(pos, boxColliders[i], r);
    }

    // 2. Curved interior partition arcs
    for (let i = 0; i < arcColliders.length; i++) {
      pushOutCurvedArc(pos, arcColliders[i], r);
    }

    // 3. Outer hull boundary containment (Main Dome + Observation Bay + Airlock Foyer)
    const inFoyer =
      pos.z >= FOYER_MIN_Z &&
      pos.z <= FOYER_MAX_Z - r &&
      Math.abs(pos.x) <= FOYER_MAX_X - r;

    if (inFoyer) {
      pos.x = THREE.MathUtils.clamp(pos.x, FOYER_MIN_X + r, FOYER_MAX_X - r);
      pos.z = THREE.MathUtils.clamp(pos.z, FOYER_MIN_Z, FOYER_MAX_Z - r);
    } else {
      const dMain = Math.hypot(pos.x - DOME_CENTER_X, pos.z - DOME_CENTER_Z);
      const dObs = Math.hypot(pos.x - OBS_BAY_CENTER_X, pos.z - OBS_BAY_CENTER_Z);
      const inCorridor =
        Math.abs(pos.x) <= OBS_CORRIDOR_HALF_W - r &&
        pos.z >= OBS_CORRIDOR_MIN_Z &&
        pos.z <= OBS_CORRIDOR_MAX_Z;

      const insideMain = dMain <= maxMainR;
      const insideObs = dObs <= maxObsR && pos.z <= OBS_BAY_CENTER_Z + 1.4;

      if (!insideMain && !insideObs && !inCorridor) {
        if (pos.z < -100.8) {
          const clampedZ = Math.min(pos.z, OBS_BAY_CENTER_Z + 1.2);
          const dx = pos.x - OBS_BAY_CENTER_X;
          const dz = clampedZ - OBS_BAY_CENTER_Z;
          const len = Math.hypot(dx, dz) || 1;
          pos.x = OBS_BAY_CENTER_X + (dx / len) * maxObsR;
          pos.z = OBS_BAY_CENTER_Z + (dz / len) * maxObsR;
        } else if (pos.z > -81.4 && Math.abs(pos.x) < 1.35) {
          pos.x = THREE.MathUtils.clamp(pos.x, FOYER_MIN_X + r, FOYER_MAX_X - r);
          pos.z = Math.min(pos.z, FOYER_MAX_Z - r);
        } else {
          const dx = pos.x - DOME_CENTER_X;
          const dz = pos.z - DOME_CENTER_Z;
          const len = Math.hypot(dx, dz) || 1;
          pos.x = DOME_CENTER_X + (dx / len) * maxMainR;
          pos.z = DOME_CENTER_Z + (dz / len) * maxMainR;
        }
      }
    }
  }

  return pos;
}
