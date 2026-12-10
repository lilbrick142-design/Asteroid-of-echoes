import * as THREE from 'three';
import { OrientedBoxCollider2D } from './types';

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
export const DOME_CENTER_X = 0;
export const DOME_CENTER_Z = -92.6;
export const DOME_MAIN_RADIUS = 11.4;
export const DOME_EXTERIOR_RADIUS = 12.2;

// North Panoramic Observation & Resting Bay (contiguous with main dome!)
export const OBS_BAY_CENTER_X = 0;
export const OBS_BAY_CENTER_Z = -102.2;
export const OBS_BAY_RADIUS = 5.6;

export const INTERIOR_FLOOR_Y = HAVEN_BASE_Y + 0.04;
export const FIRST_PERSON_EYE_HEIGHT = 1.62;

// Entry triggers
export const AIRLOCK_TRIGGER_POS = new THREE.Vector3(0, HAVEN_BASE_Y, -75.8);
export const INTERIOR_AIRLOCK_EXIT_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y, -82.0);
export const INTERIOR_ENTRY_STAND_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y, -84.0);

// Area A — Central Control Room
export const CONTROL_CENTER_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y, -92.6);
export const CONTROL_CONSOLE_SE_POS = new THREE.Vector3(4.3, INTERIOR_FLOOR_Y, -98.2);
export const CONTROL_CONSOLE_SW_POS = new THREE.Vector3(-4.3, INTERIOR_FLOOR_Y, -98.2);

// Area B — Memory Workspace / Study Desk (West)
export const STUDY_DESK_POS = new THREE.Vector3(-7.35, INTERIOR_FLOOR_Y, -93.6);
export const STUDY_DESK_YAW = 1.38; // angled cleanly toward center-north
export const STUDY_DIARY_WORLD_POS = new THREE.Vector3(-7.22, INTERIOR_FLOOR_Y + 0.81, -93.35);
export const STUDY_LAMP_WORLD_POS = new THREE.Vector3(-7.48, INTERIOR_FLOOR_Y + 0.86, -94.35);
export const STUDY_LETTER_WORLD_POS = new THREE.Vector3(-7.15, INTERIOR_FLOOR_Y + 0.8, -94.05);
export const STUDY_PHOTO_WORLD_POS = new THREE.Vector3(-7.08, INTERIOR_FLOOR_Y + 0.8, -92.85);
export const STUDY_CASSETTE_WORLD_POS = new THREE.Vector3(-7.52, INTERIOR_FLOOR_Y + 0.82, -92.75);
export const MAGNETIC_BOARD_WORLD_POS = new THREE.Vector3(-9.75, INTERIOR_FLOOR_Y + 1.55, -94.0);

// Area C — Personal Archive (East)
export const ARCHIVE_SHELF_POS = new THREE.Vector3(7.45, INTERIOR_FLOOR_Y, -93.5);
export const ARCHIVE_SHELF_YAW = -1.42;
export const ARCHIVE_KEEPSAKE_WORLD_POS = new THREE.Vector3(7.15, INTERIOR_FLOOR_Y + 0.94, -93.5);
export const ARCHIVE_PHOTO_WORLD_POS = new THREE.Vector3(7.15, INTERIOR_FLOOR_Y + 0.94, -92.65);
export const ARCHIVE_CASSETTE_WORLD_POS = new THREE.Vector3(7.18, INTERIOR_FLOOR_Y + 0.94, -94.35);
export const ARCHIVE_CALENDAR_WORLD_POS = new THREE.Vector3(9.45, INTERIOR_FLOOR_Y + 1.62, -93.6);

// Area D — Resting Quarters & Panoramic Observation Window (North Bay)
export const RESTING_BUNK_POS = new THREE.Vector3(-3.05, INTERIOR_FLOOR_Y, -104.55);
export const RESTING_BUNK_YAW = 0.28;
export const WINDOW_CENTER_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y + 1.65, -107.6);
export const WINDOW_STAND_POS = new THREE.Vector3(0.4, INTERIOR_FLOOR_Y, -105.0);

// Area E — Engineering Corner (South-East)
export const ENGINEERING_BENCH_POS = new THREE.Vector3(6.2, INTERIOR_FLOOR_Y, -86.6);
export const ENGINEERING_BENCH_YAW = -0.78;

// Solid Furniture Oriented Box Colliders (shared by Player WalkArea + Rocky Navigation)
export const CENTRAL_TABLE_COLLIDER: OrientedBoxCollider2D = {
  id: 'control_oval_table',
  cx: CONTROL_CENTER_POS.x,
  cz: CONTROL_CENTER_POS.z,
  halfW: 1.98,
  halfD: 1.18,
  yaw: 0,
  label: 'Control Table',
};

export const STUDY_DESK_COLLIDER: OrientedBoxCollider2D = {
  id: 'study_desk',
  cx: STUDY_DESK_POS.x,
  cz: STUDY_DESK_POS.z,
  halfW: 1.25,
  halfD: 0.62,
  yaw: STUDY_DESK_YAW,
  label: 'Study Desk',
};

export const ARCHIVE_SHELF_COLLIDER: OrientedBoxCollider2D = {
  id: 'archive_credence',
  cx: ARCHIVE_SHELF_POS.x,
  cz: ARCHIVE_SHELF_POS.z,
  halfW: 1.38,
  halfD: 0.56,
  yaw: ARCHIVE_SHELF_YAW,
  label: 'Personal Archive',
};

export const RESTING_BUNK_COLLIDER: OrientedBoxCollider2D = {
  id: 'resting_bunk',
  cx: RESTING_BUNK_POS.x,
  cz: RESTING_BUNK_POS.z,
  halfW: 1.32,
  halfD: 0.68,
  yaw: RESTING_BUNK_YAW,
  label: 'Resting Bunk',
};

export const ENGINEERING_BENCH_COLLIDER: OrientedBoxCollider2D = {
  id: 'engineering_bench',
  cx: ENGINEERING_BENCH_POS.x,
  cz: ENGINEERING_BENCH_POS.z,
  halfW: 1.22,
  halfD: 0.52,
  yaw: ENGINEERING_BENCH_YAW,
  label: 'Engineering Workbench',
};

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
