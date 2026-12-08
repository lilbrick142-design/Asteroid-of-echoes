/**
 * Shared spatial layout & collision constants for Level 2 — The Verdant Haven.
 * Pure TypeScript (no Three.js imports) so collision logic can be tested directly in Node.
 */

export interface WalkDisc {
  readonly x: number;
  readonly z: number;
  readonly r: number;
}

export interface CircleCollider2D {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface OrientedBoxCollider2D {
  readonly cx: number;
  readonly cz: number;
  readonly halfW: number;
  readonly halfD: number;
  readonly yaw: number;
}

export interface KeepClearRect2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface ArcBandCollider2D {
  /** Center of the apse arc in world XZ. */
  readonly cx: number;
  readonly cz: number;
  /** Players inside the angular sector with radial distance > innerRadius are kept at <= innerRadius. */
  readonly innerRadius: number;
  /** Minimum angle (radians) measured from -X toward -Z (i.e. atan2(-(z - cz), -(x - cx))). */
  readonly alphaMin: number;
  /** Maximum angle (radians). */
  readonly alphaMax: number;
  /** Smooth angular cap margin (radians) so edge push-out slides without snagging. */
  readonly capRadius: number;
}

// Exterior Asteroid 2 plateau
export const HAVEN_CENTER_Z = -91.0;
export const HAVEN_BASE_Y = 4.2;
export const HAVEN_WALK_RADIUS = 31.5;

// Main Biodome
export const GREENHOUSE_CENTER_X = 0.0;
export const GREENHOUSE_CENTER_Z = -92.5;
export const GREENHOUSE_DOME_RADIUS = 12.2;

// Northern Conservatory & Heaven's Garden Apse
export const APSE_CENTER_X = 0.0;
export const APSE_CENTER_Z = -104.8;
export const APSE_RADIUS = 8.2;

// Front Airlock
export const AIRLOCK_CENTER_Z = -79.4;

// Interior walkable union discs
export const MAIN_WALK: WalkDisc = {
  x: GREENHOUSE_CENTER_X,
  z: GREENHOUSE_CENTER_Z,
  r: GREENHOUSE_DOME_RADIUS - 1.1, // 11.1 m
};

export const APSE_WALK: WalkDisc = {
  x: APSE_CENTER_X,
  z: APSE_CENTER_Z,
  r: APSE_RADIUS - 1.05, // 7.15 m
};

// Exact intersection lens between MAIN_WALK and APSE_WALK
const _walkDist = Math.abs(APSE_WALK.z - MAIN_WALK.z); // 12.3
const _walkA =
  (MAIN_WALK.r * MAIN_WALK.r - APSE_WALK.r * APSE_WALK.r + _walkDist * _walkDist) /
  (2 * _walkDist);
export const LENS_INTERSECTION_Z = MAIN_WALK.z - _walkA; // ≈ -101.580
export const LENS_INTERSECTION_X = Math.sqrt(
  Math.max(0, MAIN_WALK.r * MAIN_WALK.r - _walkA * _walkA)
); // ≈ 6.384

// Exact shell intersection between outer main dome (12.2) and apse (8.2)
const _shellA =
  (GREENHOUSE_DOME_RADIUS * GREENHOUSE_DOME_RADIUS -
    APSE_RADIUS * APSE_RADIUS +
    _walkDist * _walkDist) /
  (2 * _walkDist);
export const SHELL_PORTAL_Z = GREENHOUSE_CENTER_Z - _shellA; // ≈ -101.967
export const SHELL_PORTAL_HALF_W = Math.sqrt(
  Math.max(0, GREENHOUSE_DOME_RADIUS * GREENHOUSE_DOME_RADIUS - _shellA * _shellA)
); // ≈ 7.695

// Interior exit airlock alcove
export const EXIT_CORRIDOR = {
  halfWidth: 1.15,
  minZ: -83.8,
  maxZ: -81.8,
} as const;

// Portal threshold keep-clear zone so the robot never parks in the doorway lens
export const ROBOT_KEEP_CLEAR: KeepClearRect2D = {
  minX: -2.0,
  maxX: 2.0,
  minZ: -103.0,
  maxZ: -95.0,
};

// Side tunnel hatch docking positions on main dome interior/exterior
export const SIDE_TUNNEL_X = 11.8;
export const SIDE_TUNNEL_Z = -93.0;

// Heaven's Garden vertical wall arc band (northwest crescent of the apse)
// Uses alpha = atan2(-(z - APSE_CENTER_Z), -(x - APSE_CENTER_X)) matching wall placement
export const WALL_ARC_COLLIDER: ArcBandCollider2D = {
  cx: APSE_CENTER_X,
  cz: APSE_CENTER_Z,
  innerRadius: 4.0,
  alphaMin: 0.28,
  alphaMax: 1.86,
  capRadius: 0.45,
};

// Observation bench oriented bounding box (2.15m x 0.58m centered at (2.85, -108.4), yaw = -0.45)
export const BENCH_OBB_COLLIDER: OrientedBoxCollider2D = {
  cx: 2.85,
  cz: -108.4,
  halfW: 2.15 * 0.5,
  halfD: 0.58 * 0.5,
  yaw: -0.45,
};

// Four decorative flank planters inside Heaven's Garden
export const FLANK_POT_COLLIDERS: readonly CircleCollider2D[] = [
  { x: 4.8, z: -103.4, radius: 0.6 },
  { x: 5.45, z: -104.8, radius: 0.6 },
  { x: 5.1, z: -106.6, radius: 0.6 },
  { x: 2.1, z: -109.6, radius: 0.6 },
];
