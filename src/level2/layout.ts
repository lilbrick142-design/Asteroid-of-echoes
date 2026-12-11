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
export const INTERIOR_AIRLOCK_EXIT_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y, -81.75);
export const INTERIOR_ENTRY_STAND_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y, -83.8);

// Area A — Central Control Room
export const CONTROL_CENTER_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y, -92.6);
export const CONTROL_CONSOLE_SE_POS = new THREE.Vector3(4.5, INTERIOR_FLOOR_Y, -98.2);
export const CONTROL_CONSOLE_SW_POS = new THREE.Vector3(-4.5, INTERIOR_FLOOR_Y, -98.2);

// Area B — Memory Workspace / Study Desk (West)
export const STUDY_DESK_POS = new THREE.Vector3(-7.45, INTERIOR_FLOOR_Y, -93.6);
export const STUDY_DESK_YAW = 1.42; // faces east-northeast toward central command deck
export const STUDY_DIARY_WORLD_POS = new THREE.Vector3(-7.26, INTERIOR_FLOOR_Y + 0.805, -93.36);
export const STUDY_LAMP_WORLD_POS = new THREE.Vector3(-7.56, INTERIOR_FLOOR_Y + 0.86, -94.34);
export const STUDY_LETTER_WORLD_POS = new THREE.Vector3(-7.2, INTERIOR_FLOOR_Y + 0.802, -94.02);
export const STUDY_PHOTO_WORLD_POS = new THREE.Vector3(-7.14, INTERIOR_FLOOR_Y + 0.802, -92.84);
export const STUDY_CASSETTE_WORLD_POS = new THREE.Vector3(-7.58, INTERIOR_FLOOR_Y + 0.81, -92.76);
export const MAGNETIC_BOARD_WORLD_POS = new THREE.Vector3(-7.98, INTERIOR_FLOOR_Y + 1.42, -93.66);

// Area C — Personal Archive (East)
export const ARCHIVE_SHELF_POS = new THREE.Vector3(7.65, INTERIOR_FLOOR_Y, -93.5);
export const ARCHIVE_SHELF_YAW = -1.42;
export const ARCHIVE_KEEPSAKE_WORLD_POS = new THREE.Vector3(7.32, INTERIOR_FLOOR_Y + 0.94, -93.5);
export const ARCHIVE_PHOTO_WORLD_POS = new THREE.Vector3(7.34, INTERIOR_FLOOR_Y + 0.94, -92.65);
export const ARCHIVE_CASSETTE_WORLD_POS = new THREE.Vector3(7.36, INTERIOR_FLOOR_Y + 0.94, -94.35);
export const ARCHIVE_CALENDAR_WORLD_POS = new THREE.Vector3(7.85, INTERIOR_FLOOR_Y + 1.62, -94.72);

// Area D — Resting Quarters & Panoramic Observation Window (North Bay)
export const RESTING_BUNK_POS = new THREE.Vector3(-3.15, INTERIOR_FLOOR_Y, -103.65);
export const RESTING_BUNK_YAW = 0.42;
export const LOUNGE_SOFA_POS = new THREE.Vector3(2.85, INTERIOR_FLOOR_Y, -103.45);
export const LOUNGE_SOFA_YAW = -0.58;
export const LOUNGE_COFFEE_TABLE_POS = new THREE.Vector3(1.85, INTERIOR_FLOOR_Y, -104.35);
export const WINDOW_CENTER_POS = new THREE.Vector3(0, INTERIOR_FLOOR_Y + 1.65, -107.6);
export const WINDOW_STAND_POS = new THREE.Vector3(0.0, INTERIOR_FLOOR_Y, -105.05);

// Area E — Engineering Corner (South-East) & SW Telemetry Station (South-West)
export const ENGINEERING_BENCH_POS = new THREE.Vector3(6.45, INTERIOR_FLOOR_Y, -86.5);
export const ENGINEERING_BENCH_YAW = -0.78;
export const ENERGY_CORE_POS = new THREE.Vector3(8.65, INTERIOR_FLOOR_Y, -89.4);
export const SW_TELEMETRY_POS = new THREE.Vector3(-6.15, INTERIOR_FLOOR_Y, -86.25);
export const SW_TELEMETRY_YAW = 2.373; // faces NE toward central control table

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
  halfW: 1.16,
  halfD: 0.64,
  yaw: RESTING_BUNK_YAW,
  label: 'Resting Sleep Pod',
};

export const LOUNGE_SOFA_COLLIDER: OrientedBoxCollider2D = {
  id: 'lounge_sofa',
  cx: LOUNGE_SOFA_POS.x,
  cz: LOUNGE_SOFA_POS.z,
  halfW: 1.35,
  halfD: 0.58,
  yaw: LOUNGE_SOFA_YAW,
  label: 'Curved Observation Sofa',
};

export const LOUNGE_TABLE_COLLIDER: OrientedBoxCollider2D = {
  id: 'lounge_coffee_table',
  cx: LOUNGE_COFFEE_TABLE_POS.x,
  cz: LOUNGE_COFFEE_TABLE_POS.z,
  halfW: 0.5,
  halfD: 0.44,
  yaw: LOUNGE_SOFA_YAW,
  label: 'Observation Coffee Table',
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

export const SW_TELEMETRY_COLLIDER: OrientedBoxCollider2D = {
  id: 'sw_telemetry_terminal',
  cx: SW_TELEMETRY_POS.x,
  cz: SW_TELEMETRY_POS.z,
  halfW: 0.88,
  halfD: 0.44,
  yaw: SW_TELEMETRY_YAW,
  label: 'Telemetry Terminal',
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
