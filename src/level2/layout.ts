import * as THREE from 'three';
import {
  CurvedArcCollider2D,
  InteriorCollider,
  OrientedBoxCollider2D,
} from './types';

// Preserved Asteroid 2 & Celestial Pathway Coordinates
export const PATHWAY_START_Z = -17.4;
export const PATHWAY_END_Z = -60.6;
export const PATHWAY_END_Y = 4.2;

export const HAVEN_CENTER_X = 0;
export const HAVEN_CENTER_Z = -91.0;
export const HAVEN_BASE_Y = 4.2;
export const HAVEN_WALK_RADIUS = 31.5;

// Airlock Vestibule & Permanent Dome Footprint
export const AIRLOCK_CENTER_Z = -79.2;
export const AIRLOCK_DOOR_Z = -77.52;
export const INNER_BLAST_DOOR_Z = -80.95;
export const DOME_CENTER_X = 0;
export const DOME_CENTER_Z = -92.6;
export const DOME_MAIN_RADIUS = 11.4;
export const DOME_EXTERIOR_RADIUS = 12.2;
export const PARTITION_RING_RADIUS = 5.45;
export const PARTITION_WALL_HEIGHT = 3.65;

// North Panoramic Observation Lounge Bay (contiguous with main dome)
export const OBS_BAY_CENTER_X = 0;
export const OBS_BAY_CENTER_Z = -102.2;
export const OBS_BAY_RADIUS = 5.6;

export const INTERIOR_FLOOR_Y = HAVEN_BASE_Y + 0.04;
export const FIRST_PERSON_EYE_HEIGHT = 1.62;

// Entry & Airlock Triggers
export const AIRLOCK_TRIGGER_POS = new THREE.Vector3(0, HAVEN_BASE_Y, -75.8);
export const INTERIOR_AIRLOCK_EXIT_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y, -81.35);
export const INTERIOR_ENTRY_STAND_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y, -83.4);

// ============================================================================
// COORDINATE HELPERS
// ============================================================================
/** Converts dome polar coordinates (theta=0 South/+Z, +PI/2 East/+X, PI North/-Z, -PI/2 West/-X) to world Vector3 */
export function domePolarToWorld(radius: number, theta: number, yOffset = 0): THREE.Vector3 {
  return new THREE.Vector3(
    DOME_CENTER_X + Math.sin(theta) * radius,
    INTERIOR_FLOOR_Y + yOffset,
    DOME_CENTER_Z + Math.cos(theta) * radius
  );
}

/** Transforms a local offset on an object placed at `origin` with Y-rotation `yaw` into world space */
export function localToWorld(
  origin: THREE.Vector3,
  yaw: number,
  lx: number,
  ly: number,
  lz: number
): THREE.Vector3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return new THREE.Vector3(
    origin.x + lx * c + lz * s,
    origin.y + ly,
    origin.z - lx * s + lz * c
  );
}

function segmentToObb(
  id: string,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  thickness: number,
  label?: string
): OrientedBoxCollider2D {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  return {
    id,
    cx: (x1 + x2) * 0.5,
    cz: (z1 + z2) * 0.5,
    halfW: len * 0.5,
    halfD: thickness * 0.5,
    yaw: Math.atan2(-dz, dx),
    label,
  };
}

// ============================================================================
// UNIFIED 6-TONE RETRO-FUTURISTIC HABITAT PALETTE
// ============================================================================
export const HABITAT_PALETTE = {
  walnutHex: 0x604634,
  brassHex: 0xb49a68,
  ivoryHex: 0xd8d0c0,
  deepTealHex: 0x263d45,
  mutedTealHex: 0x5f96a0,
  mutedAmberHex: 0xb77c43,
  slateCharcoalHex: 0x242a34,
  ribSlateHex: 0x343c48,
} as const;

// ============================================================================
// ZONE 1 — CENTRAL COMMAND & CIRCULATION ROTUNDA (R <= 5.45m, Open N-S Vista)
// ============================================================================
export const CONTROL_CENTER_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y, -92.6);
export const CONTROL_CONSOLE_W_POS = new THREE.Vector3(-3.15, INTERIOR_FLOOR_Y, -94.2);
export const CONTROL_CONSOLE_W_YAW = 1.18;
export const CONTROL_CONSOLE_E_POS = new THREE.Vector3(3.15, INTERIOR_FLOOR_Y, -94.2);
export const CONTROL_CONSOLE_E_YAW = -1.18;
export const CMD_CHAIR_W_POS = localToWorld(CONTROL_CONSOLE_W_POS, CONTROL_CONSOLE_W_YAW, 0, 0, 0.92);
export const CMD_CHAIR_E_POS = localToWorld(CONTROL_CONSOLE_E_POS, CONTROL_CONSOLE_E_YAW, 0, 0, 0.92);
export const CMD_WALL_CONSOLE_THETA = -0.88;

// ============================================================================
// ZONE 2 — PANORAMIC OBSERVATION LOUNGE (North Bay, Low-Profile Seating)
// ============================================================================
export const LOUNGE_SOFA_POS = new THREE.Vector3(1.65, INTERIOR_FLOOR_Y, -103.05);
export const LOUNGE_SOFA_YAW = 2.84; // +Z opening faces NNW directly out the panoramic window
export const LOUNGE_COFFEE_TABLE_POS = new THREE.Vector3(1.25, INTERIOR_FLOOR_Y, -104.35);
export const LOUNGE_CHAIR_W_POS = new THREE.Vector3(-2.55, INTERIOR_FLOOR_Y, -103.45);
export const LOUNGE_CHAIR_W_YAW = 2.65;
export const LOUNGE_SIDE_TABLE_POS = new THREE.Vector3(-3.45, INTERIOR_FLOOR_Y, -103.95);
export const WINDOW_CENTER_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y + 1.65, -107.6);
export const WINDOW_STAND_POS = new THREE.Vector3(0.0, INTERIOR_FLOOR_Y, -105.05);

// ============================================================================
// ZONE 3 — PRIVATE QUARTERS & STUDY SANCTUARY (West Wing)
// ============================================================================
export const RESTING_BUNK_POS = new THREE.Vector3(-9.05, INTERIOR_FLOOR_Y, -96.85);
export const RESTING_BUNK_YAW = 0.48;

export const STUDY_DESK_POS = new THREE.Vector3(-9.35, INTERIOR_FLOOR_Y, -90.85);
export const STUDY_DESK_YAW = 1.38; // faces ENE into the Study cabin & West portal
export const STUDY_CHAIR_POS = localToWorld(STUDY_DESK_POS, STUDY_DESK_YAW, -0.22, 0, 0.94);

// Study Desk interactive props derived cleanly in desk local space (no mismatch/floating!)
export const STUDY_DIARY_WORLD_POS = localToWorld(STUDY_DESK_POS, STUDY_DESK_YAW, 0.05, 0.805, 0.12);
export const STUDY_LETTER_WORLD_POS = localToWorld(STUDY_DESK_POS, STUDY_DESK_YAW, 0.52, 0.802, 0.14);
export const STUDY_PHOTO_WORLD_POS = localToWorld(STUDY_DESK_POS, STUDY_DESK_YAW, -0.42, 0.802, -0.16);
export const STUDY_CASSETTE_WORLD_POS = localToWorld(STUDY_DESK_POS, STUDY_DESK_YAW, 0.76, 0.81, -0.1);
export const STUDY_LAMP_WORLD_POS = localToWorld(STUDY_DESK_POS, STUDY_DESK_YAW, -0.74, 1.15, -0.2);
export const MAGNETIC_BOARD_WORLD_POS = localToWorld(STUDY_DESK_POS, STUDY_DESK_YAW, 0.0, 1.42, -0.435);
export const STUDY_DRAWER_UPPER_POS = localToWorld(STUDY_DESK_POS, STUDY_DESK_YAW, 0.82, 0.56, 0.56);
export const STUDY_DRAWER_LOWER_POS = localToWorld(STUDY_DESK_POS, STUDY_DESK_YAW, 0.82, 0.28, 0.56);
export const STUDY_HONEYCOMB_POS = new THREE.Vector3(-9.55, INTERIOR_FLOOR_Y + 1.32, -86.95);
export const STUDY_HONEYCOMB_YAW = 1.02;

// ============================================================================
// ZONE 4 — MEMORY ARCHIVE GALLERY (East Wing)
// ============================================================================
export const ARCHIVE_SHELF_POS = new THREE.Vector3(9.95, INTERIOR_FLOOR_Y, -95.25);
export const ARCHIVE_SHELF_YAW = -1.52;
export const ARCHIVE_KEEPSAKE_WORLD_POS = localToWorld(ARCHIVE_SHELF_POS, ARCHIVE_SHELF_YAW, 0.0, 0.94, 0.18);
export const ARCHIVE_PHOTO_WORLD_POS = localToWorld(ARCHIVE_SHELF_POS, ARCHIVE_SHELF_YAW, -0.78, 0.94, 0.16);
export const ARCHIVE_CASSETTE_WORLD_POS = localToWorld(ARCHIVE_SHELF_POS, ARCHIVE_SHELF_YAW, 0.78, 0.94, 0.16);
export const ARCHIVE_CALENDAR_WORLD_POS = localToWorld(ARCHIVE_SHELF_POS, ARCHIVE_SHELF_YAW, -0.86, 1.62, -0.315);

export const ARCHIVE_PEDESTAL_N_POS = new THREE.Vector3(8.55, INTERIOR_FLOOR_Y, -98.25);
export const ARCHIVE_PEDESTAL_S_POS = new THREE.Vector3(8.45, INTERIOR_FLOOR_Y, -92.15);
export const ARCHIVE_CHAIR_POS = new THREE.Vector3(6.95, INTERIOR_FLOOR_Y, -97.65);
export const ARCHIVE_CHAIR_YAW = 0.72;

// ============================================================================
// ZONE 5 — ENGINEERING & MAINTENANCE CORNER (South-East Alcove)
// ============================================================================
export const ENGINEERING_BENCH_POS = new THREE.Vector3(6.92, INTERIOR_FLOOR_Y, -85.38);
export const ENGINEERING_BENCH_YAW = -2.38; // +Z workbench/stool face NW into bay; -Z backs toward SE wall pipes
export const ENGINEERING_STOOL_POS = localToWorld(ENGINEERING_BENCH_POS, ENGINEERING_BENCH_YAW, -0.35, 0, 0.8);
export const ENERGY_CORE_POS = new THREE.Vector3(9.05, INTERIOR_FLOOR_Y, -87.55);
export const ENG_LAB_TERMINAL_POS = new THREE.Vector3(5.25, INTERIOR_FLOOR_Y, -83.45);
export const ENG_LAB_TERMINAL_YAW = -2.62;
export const ENG_LAB_STOOL_POS = localToWorld(ENG_LAB_TERMINAL_POS, ENG_LAB_TERMINAL_YAW, 0, 0, 0.74);

// ============================================================================
// ARCHITECTURAL PARTITION ARCS & STRUCTURAL WALL COLLIDERS
// ============================================================================
export const PARTITION_ARC_COLLIDERS: CurvedArcCollider2D[] = [
  {
    id: 'arc_sw_partition',
    cx: DOME_CENTER_X,
    cz: DOME_CENTER_Z,
    innerR: PARTITION_RING_RADIUS - 0.17,
    outerR: PARTITION_RING_RADIUS + 0.17,
    thetaStart: -1.35,
    thetaEnd: -0.38,
    label: 'SW Command/Quarters Partition',
  },
  {
    id: 'arc_nw_partition',
    cx: DOME_CENTER_X,
    cz: DOME_CENTER_Z,
    innerR: PARTITION_RING_RADIUS - 0.17,
    outerR: PARTITION_RING_RADIUS + 0.17,
    thetaStart: -2.36,
    thetaEnd: -1.79,
    label: 'NW Privacy Partition',
  },
  {
    id: 'arc_se_entry_pier',
    cx: DOME_CENTER_X,
    cz: DOME_CENTER_Z,
    innerR: PARTITION_RING_RADIUS - 0.17,
    outerR: PARTITION_RING_RADIUS + 0.17,
    thetaStart: 0.38,
    thetaEnd: 0.56,
    label: 'SE Entrance Pier',
  },
  {
    id: 'arc_east_divider_pier',
    cx: DOME_CENTER_X,
    cz: DOME_CENTER_Z,
    innerR: PARTITION_RING_RADIUS - 0.17,
    outerR: PARTITION_RING_RADIUS + 0.17,
    thetaStart: 0.98,
    thetaEnd: 1.48,
    label: 'East Engineering/Archive Pier',
  },
  {
    id: 'arc_ne_partition',
    cx: DOME_CENTER_X,
    cz: DOME_CENTER_Z,
    innerR: PARTITION_RING_RADIUS - 0.17,
    outerR: PARTITION_RING_RADIUS + 0.17,
    thetaStart: 1.98,
    thetaEnd: 2.36,
    label: 'NE Archive/Lounge Partition',
  },
];

// Radial bulkhead walls & entrance cheeks (exact match to visible geometry)
export const ARCHITECTURAL_WALL_COLLIDERS: OrientedBoxCollider2D[] = [
  segmentToObb('foyer_wall_w', -1.48, -81.4, -1.48, -77.6, 0.36, 'Airlock West Wall'),
  segmentToObb('foyer_wall_e', 1.48, -81.4, 1.48, -77.6, 0.36, 'Airlock East Wall'),
  segmentToObb('entry_gallery_w', -1.48, -81.35, -2.15, -87.5, 0.34, 'South-West Entrance Bulkhead'),
  segmentToObb('entry_gallery_e', 1.48, -81.35, 2.15, -87.5, 0.34, 'South-East Entrance Bulkhead'),
  segmentToObb('eng_archive_divider', 5.04, -90.52, 10.36, -88.33, 0.34, 'Engineering Divider Wall'),
  segmentToObb('nw_cheek_pier', -4.95, -100.4, -4.55, -99.0, 0.44, 'NW Observation Cheek Pier'),
  segmentToObb('ne_cheek_pier', 4.95, -100.4, 4.55, -99.0, 0.44, 'NE Observation Cheek Pier'),
  // Observation bay exterior side cheeks framing the north glass bay
  segmentToObb('obs_cheek_w', -5.42, -102.9, -5.05, -100.3, 0.52, 'Obs Bay West Cheek'),
  segmentToObb('obs_cheek_e', 5.42, -102.9, 5.05, -100.3, 0.52, 'Obs Bay East Cheek'),
];

export const BLAST_DOOR_COLLIDER: OrientedBoxCollider2D = {
  id: 'inner_blast_door',
  cx: 0,
  cz: INNER_BLAST_DOOR_Z,
  halfW: 1.45,
  halfD: 0.24,
  yaw: 0,
  label: 'Closed Inner Airlock Door',
};

// ============================================================================
// FURNITURE COLLIDERS (Matched tightly to true scaled GLB bounding footprints)
// ============================================================================
export const CMD_CONSOLE_W_COLLIDER: OrientedBoxCollider2D = {
  id: 'cmd_console_w',
  cx: CONTROL_CONSOLE_W_POS.x,
  cz: CONTROL_CONSOLE_W_POS.z,
  halfW: 1.08,
  halfD: 0.38,
  yaw: CONTROL_CONSOLE_W_YAW,
  label: 'West Command Console',
};

export const CMD_CONSOLE_E_COLLIDER: OrientedBoxCollider2D = {
  id: 'cmd_console_e',
  cx: CONTROL_CONSOLE_E_POS.x,
  cz: CONTROL_CONSOLE_E_POS.z,
  halfW: 0.86,
  halfD: 0.36,
  yaw: CONTROL_CONSOLE_E_YAW,
  label: 'East Command Workstation',
};

export const STUDY_DESK_COLLIDER: OrientedBoxCollider2D = {
  id: 'study_desk',
  cx: STUDY_DESK_POS.x,
  cz: STUDY_DESK_POS.z,
  halfW: 1.2,
  halfD: 0.56,
  yaw: STUDY_DESK_YAW,
  label: 'Study Desk',
};

export const ARCHIVE_SHELF_COLLIDER: OrientedBoxCollider2D = {
  id: 'archive_credenza',
  cx: ARCHIVE_SHELF_POS.x,
  cz: ARCHIVE_SHELF_POS.z,
  halfW: 1.34,
  halfD: 0.45,
  yaw: ARCHIVE_SHELF_YAW,
  label: 'Personal Archive Credenza',
};

// Corrected 90-deg aspect for sci-fi-sleep-pod-bed.glb (1.138m W x 2.20m L)
export const RESTING_BUNK_COLLIDER: OrientedBoxCollider2D = {
  id: 'resting_bunk',
  cx: RESTING_BUNK_POS.x,
  cz: RESTING_BUNK_POS.z,
  halfW: 0.57,
  halfD: 1.1,
  yaw: RESTING_BUNK_YAW,
  label: 'Resting Sleep Pod',
};

export const LOUNGE_SOFA_COLLIDER: OrientedBoxCollider2D = {
  id: 'lounge_sofa',
  cx: LOUNGE_SOFA_POS.x,
  cz: LOUNGE_SOFA_POS.z,
  halfW: 1.44,
  halfD: 0.58,
  yaw: LOUNGE_SOFA_YAW,
  label: 'Curved Observation Sofa',
};

export const LOUNGE_TABLE_COLLIDER: OrientedBoxCollider2D = {
  id: 'lounge_coffee_table',
  cx: LOUNGE_COFFEE_TABLE_POS.x,
  cz: LOUNGE_COFFEE_TABLE_POS.z,
  halfW: 0.48,
  halfD: 0.42,
  yaw: LOUNGE_SOFA_YAW,
  label: 'Observation Coffee Table',
};

export const ENGINEERING_BENCH_COLLIDER: OrientedBoxCollider2D = {
  id: 'engineering_bench',
  cx: ENGINEERING_BENCH_POS.x,
  cz: ENGINEERING_BENCH_POS.z,
  halfW: 1.16,
  halfD: 0.48,
  yaw: ENGINEERING_BENCH_YAW,
  label: 'Engineering Workbench',
};

export const ENG_LAB_TERMINAL_COLLIDER: OrientedBoxCollider2D = {
  id: 'eng_lab_terminal',
  cx: ENG_LAB_TERMINAL_POS.x,
  cz: ENG_LAB_TERMINAL_POS.z,
  halfW: 0.84,
  halfD: 0.38,
  yaw: ENG_LAB_TERMINAL_YAW,
  label: 'Diagnostic Telemetry Terminal',
};

export const FURNITURE_CIRCLE_COLLIDERS: InteriorCollider[] = [
  { id: 'cmd_chair_w', x: CMD_CHAIR_W_POS.x, z: CMD_CHAIR_W_POS.z, radius: 0.38 },
  { id: 'cmd_chair_e', x: CMD_CHAIR_E_POS.x, z: CMD_CHAIR_E_POS.z, radius: 0.38 },
  { id: 'study_chair', x: STUDY_CHAIR_POS.x, z: STUDY_CHAIR_POS.z, radius: 0.37 },
  { id: 'lounge_chair_w', x: LOUNGE_CHAIR_W_POS.x, z: LOUNGE_CHAIR_W_POS.z, radius: 0.38 },
  { id: 'lounge_side_table', x: LOUNGE_SIDE_TABLE_POS.x, z: LOUNGE_SIDE_TABLE_POS.z, radius: 0.32 },
  { id: 'archive_chair', x: ARCHIVE_CHAIR_POS.x, z: ARCHIVE_CHAIR_POS.z, radius: 0.38 },
  { id: 'archive_pedestal_n', x: ARCHIVE_PEDESTAL_N_POS.x, z: ARCHIVE_PEDESTAL_N_POS.z, radius: 0.42 },
  { id: 'archive_pedestal_s', x: ARCHIVE_PEDESTAL_S_POS.x, z: ARCHIVE_PEDESTAL_S_POS.z, radius: 0.42 },
  { id: 'energy_core', x: ENERGY_CORE_POS.x, z: ENERGY_CORE_POS.z, radius: 0.48, label: 'Auxiliary Energy Core' },
  { id: 'eng_stool', x: ENGINEERING_STOOL_POS.x, z: ENGINEERING_STOOL_POS.z, radius: 0.28 },
  { id: 'eng_lab_stool', x: ENG_LAB_STOOL_POS.x, z: ENG_LAB_STOOL_POS.z, radius: 0.28 },
];

export function pushOutOrientedBox(
  pos: THREE.Vector3,
  box: OrientedBoxCollider2D,
  entityRadius: number
) {
  const cos = Math.cos(-box.yaw);
  const sin = Math.sin(-box.yaw);
  const dx = pos.x - box.cx;
  const dz = pos.z - box.cz;
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;

  const ex = box.halfW + entityRadius;
  const ez = box.halfD + entityRadius;

  if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return;

  const penX = ex - Math.abs(lx);
  const penZ = ez - Math.abs(lz);
  let outX = lx;
  let outZ = lz;

  if (penX < penZ) {
    outX = lx >= 0 ? ex : -ex;
  } else {
    outZ = lz >= 0 ? ez : -ez;
  }

  const invCos = Math.cos(box.yaw);
  const invSin = Math.sin(box.yaw);
  pos.x = box.cx + outX * invCos - outZ * invSin;
  pos.z = box.cz + outX * invSin + outZ * invCos;
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export function pushOutCurvedArc(
  pos: THREE.Vector3,
  arc: CurvedArcCollider2D,
  entityRadius: number
) {
  const dx = pos.x - arc.cx;
  const dz = pos.z - arc.cz;
  const dist = Math.hypot(dx, dz);
  const minR = arc.innerR - entityRadius;
  const maxR = arc.outerR + entityRadius;
  if (dist <= minR || dist >= maxR) return;

  // Dome theta convention: 0 = +Z, +PI/2 = +X
  const theta = Math.atan2(dx, dz);
  const midTheta = 0.5 * (arc.thetaStart + arc.thetaEnd);
  const halfSpan = 0.5 * (arc.thetaEnd - arc.thetaStart);
  const relTheta = normalizeAngle(theta - midTheta);
  const angPad = entityRadius / Math.max(1.0, (arc.innerR + arc.outerR) * 0.5);

  if (Math.abs(relTheta) > halfSpan + angPad) return;

  const penInner = dist - minR;
  const penOuter = maxR - dist;
  const penAng = (halfSpan + angPad - Math.abs(relTheta)) * dist;

  if (penAng < penInner && penAng < penOuter) {
    const outTheta = midTheta + (relTheta >= 0 ? halfSpan + angPad : -(halfSpan + angPad));
    pos.x = arc.cx + Math.sin(outTheta) * dist;
    pos.z = arc.cz + Math.cos(outTheta) * dist;
  } else {
    const targetR = penInner < penOuter ? minR : maxR;
    const inv = targetR / Math.max(0.0001, dist);
    pos.x = arc.cx + dx * inv;
    pos.z = arc.cz + dz * inv;
  }
}
