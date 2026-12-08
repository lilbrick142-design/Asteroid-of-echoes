import * as THREE from 'three';
import { assetManager } from '../services/assetManager';
import {
  createRoseSharedResources,
  createSoftGlowTexture,
  disposeObject3DTree,
  disposeRoseSharedResources,
  RoseSharedResources,
} from '../experiences/utils/proceduralShapes';
import {
  buildSpeciesSeedlingMesh,
  createBroadLeafWallCluster,
  createFernWallCluster,
  createFlowerBedCluster,
  createLevel2HeroRoseRig,
  createSpeciesPlantRig,
  createTrailingVineCluster,
  createVerticalGardenResources,
  createWallFlowerCluster,
  disposeVerticalGardenResources,
  getSpeciesMeta,
  Level2HeroRoseRig,
  LivingPlantRig,
  SPECIES_ORDER,
  VerticalGardenResources,
  VerticalPlantCluster,
} from './BotanicalSpecies';
import { GreenhouseRobot } from './GreenhouseRobot';
import {
  APSE_CENTER_X,
  APSE_CENTER_Z,
  APSE_RADIUS,
  GREENHOUSE_CENTER_X,
  GREENHOUSE_CENTER_Z,
  GREENHOUSE_DOME_RADIUS,
  HAVEN_BASE_Y,
} from './VerdantHavenExterior';
import {
  EnvironmentStatus,
  GreenhouseInstructionsConfig,
  PlantSpeciesId,
} from './types';
import type { QualityPreset } from '../services/qualitySettings';
import {
  APSE_WALK,
  BENCH_OBB_COLLIDER,
  FLANK_POT_COLLIDERS,
  LENS_INTERSECTION_X,
  LENS_INTERSECTION_Z,
  MAIN_WALK,
  ROBOT_KEEP_CLEAR,
  WALL_ARC_COLLIDER,
  type CircleCollider2D,
  type OrientedBoxCollider2D,
} from './layout';
import { resolveInteriorWalkPoint } from './InteriorWalkArea';

type InteriorCollider = CircleCollider2D;

export interface WallTendStation {
  index: number;
  label: string;
  worldPos: THREE.Vector3;
  bayAlpha: number;
  hydration: number;
  perk: number;
  wheelMesh: THREE.Object3D;
  ledMat: THREE.MeshBasicMaterial;
  woodMat: THREE.MeshStandardMaterial;
  beads: { mesh: THREE.Mesh; startY: number; endY: number; progress: number; active: boolean }[];
  splashes: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number }[];
}

const _baseGrowColor = new THREE.Color(0xfff0d8);
const _moodGrowColor = new THREE.Color(0xfff0d8);
const _basePollenColor = new THREE.Color(0xe9f7ca);
const _moodPollenColor = new THREE.Color(0xe9f7ca);
const _dryWoodColor = new THREE.Color(0x3b2c22);
const _wetWoodColor = new THREE.Color(0x1f1610);

/**
 * Explicitly loads the typography families used by the 3D letter and journal canvases
 * before pagination/rendering so measurements never fall back to system fonts.
 */
export async function ensureLevel2FontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.allSettled([
      document.fonts.load('italic 400 28px "Cormorant Garamond"'),
      document.fonts.load('italic 500 28px "Cormorant Garamond"'),
      document.fonts.load('italic 600 28px "Cormorant Garamond"'),
      document.fonts.load('600 18px "JetBrains Mono"'),
      document.fonts.ready,
    ]);
  } catch {
    // Graceful fallback if browser restricts font loading API
  }
}

/**
 * Creates a subtly curled paper panel geometry whose UVs slice [uMin, uMax] of the full page texture.
 */
function createCurledTriFoldFace(
  width: number,
  height: number,
  uMin: number,
  uMax: number,
  offsetX: number,
  isBack = false,
  curlSign = 1
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 6, 10);
  if (isBack) {
    geo.rotateY(Math.PI);
  }
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const nx = (lx / width) + 0.5; // 0..1 across this panel
    const ny = (ly / height) + 0.5; // 0..1 bottom..top
    // Gentle organic archival paper curl (zero at vertical hinge creases)
    const archX = Math.sin(nx * Math.PI);
    const archY = Math.sin(ny * Math.PI);
    const zCurl = archX * (0.0022 + archY * 0.0014) * curlSign + (isBack ? -0.0011 : 0.0011);
    pos.setXYZ(i, lx + offsetX, ly, zCurl);

    if (!isBack) {
      const mappedU = THREE.MathUtils.lerp(uMin, uMax, nx);
      uv.setXY(i, mappedU, ny);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createParchmentBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e7d7bc';
  ctx.fillRect(0, 0, 256, 512);

  // Edge shadow vignette so folded paper seams read crisply
  const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
  hGrad.addColorStop(0.0, 'rgba(92, 64, 38, 0.24)');
  hGrad.addColorStop(0.12, 'rgba(92, 64, 38, 0.03)');
  hGrad.addColorStop(0.88, 'rgba(92, 64, 38, 0.03)');
  hGrad.addColorStop(1.0, 'rgba(92, 64, 38, 0.24)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 512);

  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0.0, 'rgba(92, 64, 38, 0.2)');
  vGrad.addColorStop(0.08, 'rgba(92, 64, 38, 0.0)');
  vGrad.addColorStop(0.92, 'rgba(92, 64, 38, 0.0)');
  vGrad.addColorStop(1.0, 'rgba(92, 64, 38, 0.2)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle botanical deckle fiber lines
  ctx.fillStyle = 'rgba(128, 98, 66, 0.06)';
  for (let i = 0; i < 180; i++) {
    const fx = ((i * 73) % 256);
    const fy = ((i * 137) % 512);
    ctx.fillRect(fx, fy, 4 + (i % 9), 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface WaterDroplet {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  isSplash: boolean;
}

interface DetachedPetal {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  phase: number;
  active: boolean;
}

export interface SecondaryBedSlot {
  id: string;
  speciesId: PlantSpeciesId;
  pos: THREE.Vector3;
  containerGroup: THREE.Group;
  rotatableGroup: THREE.Group;
  seedlingMesh: THREE.Group;
  plantRig: LivingPlantRig;
  soilMat: THREE.MeshStandardMaterial;
  planted: boolean;
  watered: boolean;
  growth: number; // 0..1
  moisture: number; // 0..1
  rotationOffset: number;
}

const _pTargetSoil = new THREE.Vector3();
const _pMid = new THREE.Vector3();
const _pDir = new THREE.Vector3();
const _pUp = new THREE.Vector3(0, 1, 0);
const _pJitter = new THREE.Vector3();
const _letterCore = new THREE.Vector3();
const _letterCamFront = new THREE.Vector3();
const _spotTargetPos = new THREE.Vector3();

const DEFAULT_INSTRUCTIONS: GreenhouseInstructionsConfig = {
  systemTitle: 'VH-02 BOTANICAL SANCTUARY',
  steps: {
    system_initialized: {
      header: 'GREENHOUSE SYSTEM INITIALIZED',
      lines: ['Environmental conditions are stable.', 'Planting sequence is ready.'],
    },
    seedling_collection_available: {
      header: 'STEP 01 · SPECIMEN COLLECTION',
      lines: [
        'Select and collect a seedling from the supply desk.',
        'The Pink Rose specimen anchors the central bed.',
      ],
    },
    planting_available: {
      header: 'STEP 02 · SOIL PREPARATION',
      lines: ['Proceed to the designated planting bed.', 'Place the seedling gently in the soil.'],
    },
    watering_available: {
      header: 'STEP 03 · HYDRATION PROTOCOL',
      lines: ['Collect the watering vessel from the irrigation station.'],
    },
    watering_in_progress: {
      header: 'STEP 04 · IRRIGATION ACTIVE',
      lines: ['Pour water onto the seedling to initiate growth.'],
    },
    flower_blooming: {
      header: 'GROWTH SEQUENCE ACTIVE',
      lines: ['Cellular hydration optimal.', 'Observe the botanical bloom.'],
    },
    flower_interaction_available: {
      header: 'SPECIMEN AT FULL BLOOM',
      lines: ['Approach the blossom to inspect its core.'],
    },
    letter_reading: {
      header: 'ARCHIVE RECOVERED',
      lines: ['Take your time reading the preserved letter.'],
    },
    replanting_available: {
      header: "STEP 05 · HEAVEN'S GARDEN",
      lines: [
        'Return to the pink flower in the central bed.',
        "Carry it north into Heaven's Garden to plant it permanently.",
      ],
    },
    flower_being_carried: {
      header: 'CARRYING BLOOMED SPECIMEN',
      lines: [
        "Walk north into Heaven's Garden toward the panoramic window.",
        'Place the flower into the prepared sanctuary mound.',
      ],
    },
    flower_replanted: {
      header: 'SANCTUARY ROOTED',
      lines: ["Water the replanted flower gently in Heaven's Garden."],
    },
    level_completed: {
      header: "THE VERDANT HAVEN · HEAVEN'S GARDEN",
      lines: ['The sanctuary thrives beneath the stars.', 'Explore, tend species, or rest by the window.'],
    },
  },
};

export const STATION_CONSOLE_POS = new THREE.Vector3(-3.2, HAVEN_BASE_Y, -85.8);
export const STATION_SEEDLING_POS = new THREE.Vector3(-6.8, HAVEN_BASE_Y, -89.8);
export const STATION_PLANT_BED_POS = new THREE.Vector3(0.0, HAVEN_BASE_Y, -91.2);
export const STATION_WATERING_POS = new THREE.Vector3(6.8, HAVEN_BASE_Y, -89.8);
export const STATION_ENV_PANEL_POS = new THREE.Vector3(7.4, HAVEN_BASE_Y, -95.2);
export const INTERIOR_AIRLOCK_POS = new THREE.Vector3(0.0, HAVEN_BASE_Y, -81.6);
export const HEAVENS_GARDEN_MOUND_POS = new THREE.Vector3(-1.65, HAVEN_BASE_Y, -106.8);
export const OBSERVATION_BENCH_POS = new THREE.Vector3(2.85, HAVEN_BASE_Y, -108.4);

function createDeckFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d3d9df';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(84, 96, 112, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(110, 122, 138, 0.16)';
  for (let y = 16; y < 512; y += 32) {
    for (let x = 16; x < 512; x += 32) {
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createSoilTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b281c';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.5;
    const shade = Math.random();
    ctx.fillStyle = shade < 0.33 ? '#24170f' : shade < 0.72 ? '#4d3424' : '#5e4330';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVerticalWoodTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#241a14';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // 8 vertical dark walnut/smoked-cedar architectural slats with recessed shadow seams
  const slatCount = 8;
  const slatW = w / slatCount;
  for (let s = 0; s < slatCount; s++) {
    const sx = s * slatW;
    const toneShift = ((s * 37) % 15) - 7;
    const r = 44 + toneShift;
    const g = 31 + Math.round(toneShift * 0.7);
    const b = 23 + Math.round(toneShift * 0.5);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(sx + 3, 0, slatW - 6, h);

    // Recessed shadow gap between slats
    ctx.fillStyle = '#120c09';
    ctx.fillRect(sx, 0, 3, h);
    ctx.fillRect(sx + slatW - 3, 0, 3, h);

    bCtx.fillStyle = '#202020';
    bCtx.fillRect(sx, 0, 3, h);
    bCtx.fillRect(sx + slatW - 3, 0, 3, h);

    // Fine vertical wood grain & subtle natural imperfections
    for (let k = 0; k < 42; k++) {
      const gx = sx + 5 + Math.random() * (slatW - 10);
      const gy = Math.random() * h;
      const gh = 30 + Math.random() * 140;
      const dark = Math.random() > 0.35;
      ctx.fillStyle = dark ? 'rgba(18, 11, 7, 0.28)' : 'rgba(92, 66, 48, 0.14)';
      ctx.fillRect(gx, gy, 1 + Math.random() * 1.4, gh);
      bCtx.fillStyle = dark ? 'rgba(96, 96, 96, 0.35)' : 'rgba(155, 155, 155, 0.22)';
      bCtx.fillRect(gx, gy, 1.2, gh);
    }
  }

  // Subtle horizontal panel division shadow line halfway
  ctx.fillStyle = 'rgba(12, 8, 6, 0.65)';
  ctx.fillRect(0, h * 0.5 - 2, w, 4);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, h * 0.5 - 2, w, 4);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function createNaturalStoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c6166';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 0.8 + Math.random() * 3.2;
    const v = Math.random();
    ctx.fillStyle =
      v < 0.3 ? 'rgba(42, 46, 50, 0.34)' : v < 0.72 ? 'rgba(118, 122, 128, 0.22)' : 'rgba(156, 152, 140, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle mineral veins
  ctx.strokeStyle = 'rgba(182, 178, 166, 0.16)';
  ctx.lineWidth = 1.2;
  for (let v = 0; v < 8; v++) {
    ctx.beginPath();
    let vx = Math.random() * 256;
    let vy = Math.random() * 256;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (Math.random() - 0.3) * 45;
      vy += (Math.random() - 0.5) * 35;
      ctx.lineTo(vx, vy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createMaintenanceHatchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252c34';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 176);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('VH-HG // IRRIG-04', 22, 40);

  ctx.fillStyle = '#64748b';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText('DRIP MANIFOLD ACCESS', 22, 66);
  ctx.fillText('DRAINAGE SUMP: NOMINAL', 22, 88);

  // Louver vents
  ctx.fillStyle = '#14191f';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(22, 112 + i * 14, 165, 6);
  }
  // Flush latch recess
  ctx.fillStyle = '#3b4654';
  ctx.fillRect(202, 74, 24, 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paginatePoemText(
  poemText: string | null,
  errorText: string | null
): { pages: { text: string; isSpacer: boolean }[][]; pageTexts: string[]; fontSize: number; lineH: number } {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  const content = errorText ? errorText : (poemText ?? '').replace(/\r\n/g, '\n').trim();
  const paragraphs = content.split('\n');
  const fontSize = content.length > 900 ? 32 : 36;
  const lineH = fontSize * 1.48;
  const maxWidth = 780;
  const maxPageHeight = 1020;

  ctx.font = `italic 500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  const allLines: { text: string; isSpacer: boolean }[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trimEnd();
    if (trimmed.length === 0) {
      allLines.push({ text: '', isSpacer: true });
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        allLines.push({ text: current, isSpacer: false });
        current = w;
      } else {
        current = test;
      }
    }
    if (current) allLines.push({ text: current, isSpacer: false });
  }

  const pages: { text: string; isSpacer: boolean }[][] = [];
  let curPage: { text: string; isSpacer: boolean }[] = [];
  let curH = 0;

  for (const line of allLines) {
    const h = line.isSpacer ? lineH * 0.62 : lineH;
    if (curPage.length === 0 && line.isSpacer) continue;
    if (curH + h > maxPageHeight && curPage.length > 0) {
      pages.push(curPage);
      curPage = [];
      curH = 0;
      if (line.isSpacer) continue;
    }
    curPage.push(line);
    curH += h;
  }
  if (curPage.length > 0 || pages.length === 0) {
    pages.push(curPage);
  }

  const pageTexts = pages.map((p) => p.map((l) => l.text).join(' '));
  return { pages, pageTexts, fontSize, lineH };
}

function createPaperPageTexture(
  lines: { text: string; isSpacer: boolean }[],
  fontSize: number,
  lineH: number,
  pageIndex: number,
  totalPages: number,
  isError: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1360;
  const ctx = canvas.getContext('2d')!;

  const bgGrad = ctx.createLinearGradient(0, 0, 1024, 1360);
  bgGrad.addColorStop(0, '#f2e6cf');
  bgGrad.addColorStop(0.5, '#efe1c4');
  bgGrad.addColorStop(1, '#e5d2af');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 1360);

  // Warm deckle-edge parchment vignette
  const edgeGrad = ctx.createRadialGradient(512, 680, 320, 512, 680, 860);
  edgeGrad.addColorStop(0, 'rgba(255, 249, 238, 0)');
  edgeGrad.addColorStop(1, 'rgba(138, 104, 68, 0.22)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 1024, 1360);

  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 120, 86, 0.065)' : 'rgba(255, 250, 240, 0.08)';
    ctx.fillRect(Math.random() * 1024, Math.random() * 1360, 2 + Math.random() * 6, 1.4);
  }

  const hCrease = ctx.createLinearGradient(0, 650, 0, 710);
  hCrease.addColorStop(0, 'rgba(116, 86, 56, 0.0)');
  hCrease.addColorStop(0.5, 'rgba(116, 86, 56, 0.16)');
  hCrease.addColorStop(1, 'rgba(116, 86, 56, 0.0)');
  ctx.fillStyle = hCrease;
  ctx.fillRect(0, 650, 1024, 60);

  const vCrease = ctx.createLinearGradient(485, 0, 539, 0);
  vCrease.addColorStop(0, 'rgba(116, 86, 56, 0.0)');
  vCrease.addColorStop(0.5, 'rgba(116, 86, 56, 0.14)');
  vCrease.addColorStop(1, 'rgba(116, 86, 56, 0.0)');
  ctx.fillStyle = vCrease;
  ctx.fillRect(485, 0, 54, 1360);

  ctx.strokeStyle = 'rgba(110, 71, 48, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, 912, 1248);

  const totalH = lines.reduce((acc, l) => acc + (l.isSpacer ? lineH * 0.62 : lineH), 0);
  ctx.fillStyle = isError ? '#7a2e2e' : '#4A2C1A';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = `italic 500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;

  let cursorY = Math.max(130, 130 + (1020 - totalH) * 0.36);
  for (const line of lines) {
    if (line.isSpacer) {
      cursorY += lineH * 0.62;
    } else {
      ctx.fillText(line.text, 122, cursorY);
      cursorY += lineH;
    }
  }

  if (totalPages > 1) {
    ctx.fillStyle = '#6E4730';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${pageIndex + 1} / ${totalPages}`, 512, 1246);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Complete botanical greenhouse sanctuary inside Level 2:
 * - Main biodome + expansive northern Panoramic Observation Conservatory overlooking deep space
 * - 5 botanical species (collectible, plantable, interactive touch & droplet physics)
 * - Interactive Environmental Systems (Temp, Humidity, Ventilation, Grow Lights, Reservoir, Condensation)
 * - Compact Maintenance Robot companion
 * - Physical 3D Spotlight + multi-stage folding/unfolding letter supporting pagination & memory flashes
 * - Heaven's Garden lush asymmetrical sanctuary for permanently replanting the exact Hero Pink Rose
 */
export class GreenhouseInterior {
  public readonly rootGroup = new THREE.Group();
  public readonly robot: GreenhouseRobot;
  public readonly secondaryBeds: SecondaryBedSlot[] = [];

  private readonly colliders: InteriorCollider[] = [];
  private readonly swayFoliage: { obj: THREE.Object3D; phase: number; amp: number }[] = [];
  private readonly fanBlades: THREE.Object3D[] = [];

  private readonly deckTex: THREE.CanvasTexture;
  private readonly soilTex: THREE.CanvasTexture;
  private readonly softGlowTex: THREE.CanvasTexture;
  private readonly woodColorTex: THREE.CanvasTexture;
  private readonly woodBumpTex: THREE.CanvasTexture;
  private readonly stoneTex: THREE.CanvasTexture;
  private readonly hatchTex: THREE.CanvasTexture;
  private readonly roseShared: RoseSharedResources;
  private readonly verticalGardenRes: VerticalGardenResources;

  // Lighting & Atmosphere (<= 8 dynamic lights total inside biodome)
  private readonly sanctuaryWarmLight: THREE.PointLight;
  private readonly centralGrowSpot: THREE.SpotLight;
  private readonly gardenWarmLights: THREE.PointLight[] = [];
  private gardenHeroSpot: THREE.SpotLight | null = null;
  private warmCoveStripMat: THREE.MeshStandardMaterial | null = null;
  private readonly growEmitterMat: THREE.MeshBasicMaterial;
  private readonly condensationMat: THREE.MeshPhysicalMaterial;
  private readonly condensationDome: THREE.Mesh;
  private readonly letterSpotlight: THREE.SpotLight;
  private readonly memoryGlowMat: THREE.MeshBasicMaterial;
  private readonly memoryGlowSphere: THREE.Mesh;
  private readonly memoryLightShaftMat: THREE.MeshBasicMaterial;
  private readonly memoryLightShaft: THREE.Mesh;
  private activeMemoryMoodKey: string | null = null;
  private gardenEntryAlpha = 0;
  private readonly boxColliders: OrientedBoxCollider2D[] = [];
  private debugCollisionGroup: THREE.Group | null = null;

  // Dynamic workstation & environmental telemetry monitors
  private readonly consoleCanvas: HTMLCanvasElement;
  private readonly consoleCtx: CanvasRenderingContext2D;
  private readonly consoleTex: THREE.CanvasTexture;
  private readonly envScreenCanvas: HTMLCanvasElement;
  private readonly envScreenCtx: CanvasRenderingContext2D;
  private readonly envScreenTex: THREE.CanvasTexture;

  // Supply desk 5 species tray
  private readonly deskSeedlingMeshes = new Map<PlantSpeciesId, THREE.Group>();
  private readonly deskSelectorRing: THREE.Mesh;
  private readonly deskHighlightMat: THREE.MeshBasicMaterial;
  private selectedDeskSpecies: PlantSpeciesId = 'pink_rose';

  // Watering station vessel
  private readonly standWateringCanGroup: THREE.Group;
  private readonly standWaterHighlightMat: THREE.MeshBasicMaterial;

  // Central planting bed & Hero Rose
  private readonly bedGroup = new THREE.Group();
  private readonly soilMat: THREE.MeshStandardMaterial;
  private readonly soilMound: THREE.Mesh;
  private readonly wetPatchMat: THREE.MeshStandardMaterial;
  private readonly wetPatchMesh: THREE.Mesh;
  private readonly plantedSeedlingGroup: THREE.Group;
  private readonly soilBasePositions: Float32Array;

  // Heaven's Garden replanting bed, vertical wall flora & water feature
  private readonly heavensGardenMoundGroup = new THREE.Group();
  private readonly gardenWetPatchMat: THREE.MeshStandardMaterial;
  private readonly gardenMoundHighlightMat: THREE.MeshBasicMaterial;
  private readonly gardenWaterRipple: THREE.Mesh;
  private gardenSoilMound: THREE.Mesh | null = null;
  private gardenSoilBasePositions: Float32Array | null = null;
  private gardenSoilPlantAnim = 0;
  private readonly gardenPlants: LivingPlantRig[] = [];
  private readonly verticalGardenClusters: VerticalPlantCluster[] = [];
  private readonly bedClusterEntries: { cluster: VerticalPlantCluster; rank: number }[] = [];
  private readonly wallBayClusters: [
    VerticalPlantCluster[],
    VerticalPlantCluster[],
    VerticalPlantCluster[],
  ] = [[], [], []];
  private readonly wallTendStations: WallTendStation[] = [];
  private waterChannelShimmerMat: THREE.MeshBasicMaterial | null = null;
  private panoramicGlassMat: THREE.ShaderMaterial | null = null;

  // Diegetic floor wayfinding beacon (additive concentric rings, zero dynamic lights)
  private readonly wayfindingBeaconGroup = new THREE.Group();
  private readonly wayfindingOuterRing: THREE.Mesh;
  private readonly wayfindingInnerRing: THREE.Mesh;
  private readonly wayfindingOuterMat: THREE.MeshBasicMaterial;
  private readonly wayfindingInnerMat: THREE.MeshBasicMaterial;
  private wayfindingActive = false;
  private wayfindingTargetRadius = 1.35;

  // Real-time curved parabolic pouring stream & droplets
  private readonly waterStreamGroup = new THREE.Group();
  private readonly streamArcMesh: THREE.Mesh;
  private readonly streamRadialSegs = 8;
  private readonly streamHeightSegs = 12;
  private readonly waterDroplets: WaterDroplet[] = [];
  private readonly dropletGeo = new THREE.SphereGeometry(0.016, 6, 6);
  private readonly dropletMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfeaff,
    roughness: 0.08,
    metalness: 0.02,
    transparent: true,
    opacity: 0.82,
  });
  private activePourTarget = new THREE.Vector3(
    STATION_PLANT_BED_POS.x,
    STATION_PLANT_BED_POS.y + 0.88,
    STATION_PLANT_BED_POS.z
  );

  // Hero flower (moved seamlessly from central bed -> hands -> Heaven's Garden without duplication!)
  private readonly heroRose: Level2HeroRoseRig;
  private readonly heroRoseContainer = new THREE.Group();
  private readonly heroPollenPoints: THREE.Points;
  private readonly heroPollenBase: Float32Array;
  private readonly detachedPetals: DetachedPetal[] = [];
  private petalsDetached = false;
  private heroTouchVel = 0;
  private heroTouchAngle = 0;
  private heroReplantedInGarden = false;

  // Physical 3D Tri-Fold Hinged Letter (3 panels sharing ONE UV space)
  private readonly letterRoot = new THREE.Group();
  private readonly letterLeftFlapPivot = new THREE.Group();
  private readonly letterRightFlapPivot = new THREE.Group();
  private readonly letterPaperMat: THREE.MeshStandardMaterial;
  private readonly letterBackTex: THREE.CanvasTexture;
  private readonly letterBackMat: THREE.MeshStandardMaterial;
  private letterPageTextures: THREE.CanvasTexture[] = [];
  private letterPageTexts: string[] = [''];
  private currentLetterPage = 0;

  private readonly pollenPoints: THREE.Points;
  private readonly pollenBasePos: Float32Array;
  private readonly totalPollenCount: number;
  private readonly totalHeroPollenCount: number;

  private instructionsConfig: GreenhouseInstructionsConfig = DEFAULT_INSTRUCTIONS;
  private loadedPoemText: string | null = null;
  private poemLoadError: string | null = null;

  private moistureLevel = 0;
  private gardenMoistureLevel = 0.25;
  private soilPlantAnim = 0;
  private bloomProgress = 0;
  private letterRevealProgress = 0;
  private letterUnfoldProgress = 0;
  private spotlightIntensityFactor = 0;
  private memoryBlendAlpha = 0;
  private gardenWarmBoost = 0;
  private disposed = false;

  constructor(isSoftwareGl: boolean, maxAniso: number) {
    this.rootGroup.name = 'greenhouse_interior';
    this.rootGroup.visible = false;

    this.deckTex = createDeckFloorTexture();
    this.deckTex.anisotropy = Math.min(4, maxAniso);
    this.soilTex = createSoilTexture();
    this.softGlowTex = createSoftGlowTexture(64);
    const woodTexs = createVerticalWoodTextures();
    this.woodColorTex = woodTexs.map;
    this.woodBumpTex = woodTexs.bumpMap;
    this.woodColorTex.anisotropy = Math.min(4, maxAniso);
    this.woodBumpTex.anisotropy = Math.min(4, maxAniso);
    this.stoneTex = createNaturalStoneTexture();
    this.stoneTex.anisotropy = Math.min(4, maxAniso);
    this.hatchTex = createMaintenanceHatchTexture();
    this.roseShared = createRoseSharedResources();
    this.verticalGardenRes = createVerticalGardenResources();

    const floorY = HAVEN_BASE_Y;

    // 1. Interior Deck Floor & Northern Conservatory Extension Deck
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xd9e0e6,
      map: this.deckTex,
      roughness: 0.56,
      metalness: 0.18,
    });
    const floorMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(GREENHOUSE_DOME_RADIUS - 0.15, GREENHOUSE_DOME_RADIUS - 0.15, 0.2, 42),
      floorMat
    );
    floorMesh.position.set(GREENHOUSE_CENTER_X, floorY - 0.08, GREENHOUSE_CENTER_Z);
    floorMesh.receiveShadow = !isSoftwareGl;
    this.rootGroup.add(floorMesh);

    const northFloorMat = floorMat.clone();
    northFloorMat.polygonOffset = true;
    northFloorMat.polygonOffsetFactor = 1;
    northFloorMat.polygonOffsetUnits = 1;

    const northDeckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(APSE_RADIUS - 0.15, APSE_RADIUS - 0.15, 0.2, 36),
      northFloorMat
    );
    // Visually flush with main dome floor (2 mm drop + polygonOffset eliminates lens z-fighting on all GPUs)
    northDeckMesh.position.set(APSE_CENTER_X, floorY - 0.082, APSE_CENTER_Z);
    northDeckMesh.receiveShadow = !isSoftwareGl;
    this.rootGroup.add(northDeckMesh);

    const trimMetalMat = new THREE.MeshStandardMaterial({
      color: 0x525d6d,
      roughness: 0.34,
      metalness: 0.72,
    });
    const whitePanelMat = new THREE.MeshStandardMaterial({
      color: 0xebeef2,
      roughness: 0.54,
      metalness: 0.12,
    });
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0x3b8c7d,
      roughness: 0.45,
      metalness: 0.25,
    });

    const ringPath = new THREE.Mesh(
      new THREE.RingGeometry(2.7, 6.2, 48),
      new THREE.MeshStandardMaterial({
        color: 0xbfc8d2,
        roughness: 0.65,
        metalness: 0.15,
      })
    );
    ringPath.rotation.x = -Math.PI / 2;
    ringPath.position.set(GREENHOUSE_CENTER_X, floorY + 0.025, GREENHOUSE_CENTER_Z);
    this.rootGroup.add(ringPath);

    // Subtle flush slate-and-bronze floor guide inlays connecting the central ring path
    // toward Supply Desk (west), Watering Station (east), Heaven's Garden portal (north),
    // and the Exit Airlock (south). Kept 3 mm above ringPath with zero trip height.
    const guideSlateMat = new THREE.MeshStandardMaterial({
      color: 0x454d56,
      roughness: 0.78,
      metalness: 0.16,
    });
    const guideBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x6f5a44,
      roughness: 0.42,
      metalness: 0.64,
    });
    const addFloorGuideStrip = (x0: number, z0: number, x1: number, z1: number, width = 0.24) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) return;
      const yaw = Math.atan2(dx, dz);
      const strip = new THREE.Group();
      strip.position.set((x0 + x1) * 0.5, floorY + 0.028, (z0 + z1) * 0.5);
      strip.rotation.y = yaw;

      const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.006, len), guideSlateMat);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, len - 0.06), guideBronzeMat);
      line.position.y = 0.001;
      strip.add(base, line);
      this.rootGroup.add(strip);
    };
    const addRadialGuideTo = (tx: number, tz: number, rStart: number, stopShort: number) => {
      const dx = tx - GREENHOUSE_CENTER_X;
      const dz = tz - GREENHOUSE_CENTER_Z;
      const dist = Math.hypot(dx, dz);
      if (dist <= rStart + stopShort + 0.25) return;
      const ux = dx / dist;
      const uz = dz / dist;
      addFloorGuideStrip(
        GREENHOUSE_CENTER_X + ux * rStart,
        GREENHOUSE_CENTER_Z + uz * rStart,
        tx - ux * stopShort,
        tz - uz * stopShort
      );
    };
    addRadialGuideTo(STATION_SEEDLING_POS.x, STATION_SEEDLING_POS.z, 3.05, 1.45);
    addRadialGuideTo(STATION_WATERING_POS.x, STATION_WATERING_POS.z, 3.05, 1.25);
    addRadialGuideTo(INTERIOR_AIRLOCK_POS.x, INTERIOR_AIRLOCK_POS.z, 3.05, 1.35);
    addFloorGuideStrip(0, GREENHOUSE_CENTER_Z - 6.05, 0, LENS_INTERSECTION_Z + 0.34, 0.28);

    // Reusable low-profile pulsing floor beacon for the currently active objective station
    this.wayfindingBeaconGroup.name = 'active_wayfinding_beacon';
    this.wayfindingBeaconGroup.position.set(GREENHOUSE_CENTER_X, floorY + 0.036, GREENHOUSE_CENTER_Z);
    this.wayfindingBeaconGroup.visible = false;
    this.wayfindingOuterMat = new THREE.MeshBasicMaterial({
      color: 0x86efac,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.wayfindingInnerMat = new THREE.MeshBasicMaterial({
      color: 0x86efac,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.wayfindingOuterRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 48),
      this.wayfindingOuterMat
    );
    this.wayfindingOuterRing.rotation.x = -Math.PI / 2;
    this.wayfindingInnerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.81, 48),
      this.wayfindingInnerMat
    );
    this.wayfindingInnerRing.rotation.x = -Math.PI / 2;
    this.wayfindingBeaconGroup.add(this.wayfindingOuterRing, this.wayfindingInnerRing);
    this.rootGroup.add(this.wayfindingBeaconGroup);

    // Architectural interior structural dome ribs & overhead brass/copper irrigation manifold
    const domeRibCount = 16;
    const innerRibMat = new THREE.MeshStandardMaterial({
      color: 0x3a4654,
      roughness: 0.38,
      metalness: 0.75,
    });
    for (let i = 0; i < domeRibCount; i++) {
      const a = (i / domeRibCount) * Math.PI * 2;
      const worldX = GREENHOUSE_CENTER_X + Math.sin(a) * (GREENHOUSE_DOME_RADIUS - 0.35);
      const worldZ = GREENHOUSE_CENTER_Z + Math.cos(a) * (GREENHOUSE_DOME_RADIUS - 0.35);
      // Leave north conservatory portal wide clear (a around PI) and south airlock clear (a around 0)
      const isSouthPortal = Math.cos(a) > 0.94;
      const isNorthPortal = worldZ < -98.5 && Math.abs(worldX) < 7.8;
      if (isSouthPortal || isNorthPortal) continue;

      const archHolder = new THREE.Group();
      archHolder.position.set(GREENHOUSE_CENTER_X, floorY + 1.0, GREENHOUSE_CENTER_Z);
      // Three.js Ry(theta) maps local +X to (cos(theta), 0, -sin(theta)), so theta = a - PI/2 -> (sin(a), 0, cos(a))
      archHolder.rotation.y = a - Math.PI * 0.5;
      const archGeo = new THREE.TorusGeometry(
        GREENHOUSE_DOME_RADIUS - 0.28,
        0.09,
        6,
        18,
        Math.PI * 0.48
      );
      const archMesh = new THREE.Mesh(archGeo, innerRibMat);
      archHolder.add(archMesh);
      this.rootGroup.add(archHolder);
    }

    // 2. Interior Lighting & Controlled Spotlight for Letter Reading
    this.sanctuaryWarmLight = new THREE.PointLight(0xfff1d6, 1.9, 32);
    this.sanctuaryWarmLight.position.set(GREENHOUSE_CENTER_X, floorY + 6.4, GREENHOUSE_CENTER_Z);
    this.rootGroup.add(this.sanctuaryWarmLight);

    this.centralGrowSpot = new THREE.SpotLight(0xfff0d8, 2.8, 18, Math.PI * 0.28, 0.55);
    this.centralGrowSpot.position.set(0, floorY + 5.8, -91.2);
    this.centralGrowSpot.target.position.copy(STATION_PLANT_BED_POS);
    this.rootGroup.add(this.centralGrowSpot, this.centralGrowSpot.target);

    // Focused spotlight that tracks the physical 3D letter + EVA hands (no shadow map per light budget)
    this.letterSpotlight = new THREE.SpotLight(0xfff4df, 0, 8, Math.PI * 0.22, 0.72, 1.8);
    this.letterSpotlight.castShadow = false;
    this.rootGroup.add(this.letterSpotlight, this.letterSpotlight.target);

    // Subtle soft translucent atmosphere sphere for memory transitions (never jarring or black)
    this.memoryGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffd7ba,
      transparent: true,
      opacity: 0,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.memoryGlowSphere = new THREE.Mesh(new THREE.SphereGeometry(12.5, 18, 12), this.memoryGlowMat);
    this.memoryGlowSphere.position.set(0, floorY + 3.0, GREENHOUSE_CENTER_Z - 4.5);
    this.rootGroup.add(this.memoryGlowSphere);

    // Faint volumetric light shaft cone that drifts in gently during emotional memory flashes
    this.memoryLightShaftMat = new THREE.MeshBasicMaterial({
      color: 0xffe4bd,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.memoryLightShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 3.8, 6.6, 20, 1, true),
      this.memoryLightShaftMat
    );
    this.memoryLightShaft.position.set(0, floorY + 3.3, GREENHOUSE_CENTER_Z - 2.2);
    this.memoryLightShaft.visible = false;
    this.rootGroup.add(this.memoryLightShaft);

    // Physical overhead grow-light ring + copper misting header
    const growRingGroup = new THREE.Group();
    growRingGroup.position.set(GREENHOUSE_CENTER_X, floorY + 5.6, GREENHOUSE_CENTER_Z + 1.0);
    const growHousing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.11, 10, 40), trimMetalMat);
    growHousing.rotation.x = Math.PI / 2;
    growRingGroup.add(growHousing);

    this.growEmitterMat = new THREE.MeshBasicMaterial({ color: 0xf7e8c6 });
    const growEmitter = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.055, 8, 40), this.growEmitterMat);
    growEmitter.rotation.x = Math.PI / 2;
    growEmitter.position.y = -0.06;
    growRingGroup.add(growEmitter);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.4, 6), trimMetalMat);
      rod.position.set(Math.cos(a) * 2.65, 2.2, Math.sin(a) * 2.65);
      growRingGroup.add(rod);
    }
    this.rootGroup.add(growRingGroup);

    // Subtle dome interior condensation mist layer (clears when ventilation runs)
    this.condensationMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff5ff,
      roughness: 0.45,
      transparent: true,
      opacity: 0.06,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.condensationDome = new THREE.Mesh(
      new THREE.SphereGeometry(GREENHOUSE_DOME_RADIUS - 0.35, 24, 12, 0, Math.PI * 2, 0.12, Math.PI * 0.24),
      this.condensationMat
    );
    this.condensationDome.position.set(GREENHOUSE_CENTER_X, floorY + 1.2, GREENHOUSE_CENTER_Z);
    this.rootGroup.add(this.condensationDome);

    // 3. Ventilation Ducts + Rotating Fans (mounted along E/W inner walls)
    [-9.6, 9.6].forEach((vx, idx) => {
      const ductGroup = new THREE.Group();
      ductGroup.position.set(vx, floorY + 2.45, GREENHOUSE_CENTER_Z - 2.3);
      ductGroup.rotation.y = idx === 0 ? 0.55 : -0.55;

      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.55, 16), trimMetalMat);
      housing.rotation.x = Math.PI / 2;
      ductGroup.add(housing);

      const fanPivot = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.02), whitePanelMat);
        blade.position.y = 0.2;
        const wrap = new THREE.Group();
        wrap.rotation.z = (b / 4) * Math.PI * 2;
        wrap.add(blade);
        fanPivot.add(wrap);
      }
      fanPivot.position.z = 0.24;
      ductGroup.add(fanPivot);
      this.fanBlades.push(fanPivot);
      this.rootGroup.add(ductGroup);
    });

    // 4. Relocated Environmental Control Station & Reserve Tanks on NE Flank (keeping North Panoramic Vista wide open!)
    this.envScreenCanvas = document.createElement('canvas');
    this.envScreenCanvas.width = 512;
    this.envScreenCanvas.height = 300;
    this.envScreenCtx = this.envScreenCanvas.getContext('2d')!;
    this.envScreenTex = new THREE.CanvasTexture(this.envScreenCanvas);
    this.envScreenTex.colorSpace = THREE.SRGBColorSpace;
    this.renderEnvMonitor({
      temperatureC: 22.4,
      humidityPct: 68,
      ventilationOn: true,
      growLightLevel: 1.0,
      reservoirPct: 92,
      condensationLevel: 0.22,
    });

    const envStationGroup = new THREE.Group();
    envStationGroup.position.copy(STATION_ENV_PANEL_POS);
    envStationGroup.rotation.y = -0.65;
    this.rootGroup.add(envStationGroup);

    const envPedestal = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.05, 0.65), whitePanelMat);
    envPedestal.position.y = 0.525;
    envStationGroup.add(envPedestal);

    const envBoard = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.88, 0.12), trimMetalMat);
    envBoard.position.set(0, 1.5, -0.06);
    envBoard.rotation.x = -0.18;
    envStationGroup.add(envBoard);

    const envFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.78),
      new THREE.MeshBasicMaterial({ map: this.envScreenTex })
    );
    envFace.position.set(0, 1.5, 0.005);
    envFace.rotation.x = -0.18;
    envStationGroup.add(envFace);

    // Physical Water Tank beside environmental console
    const tankGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x8ad8f0,
      roughness: 0.15,
      transparent: true,
      opacity: 0.55,
    });
    const resTank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.9, 16), tankGlassMat);
    resTank.position.set(1.1, 0.95, -0.1);
    envStationGroup.add(resTank);
    const resCap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 16), trimMetalMat);
    resCap.position.set(1.1, 1.95, -0.1);
    envStationGroup.add(resCap);
    this.colliders.push({ x: STATION_ENV_PANEL_POS.x, z: STATION_ENV_PANEL_POS.z, radius: 1.55 });

    // 5. STATION 1 — Automated Instruction Console
    this.consoleCanvas = document.createElement('canvas');
    this.consoleCanvas.width = 640;
    this.consoleCanvas.height = 400;
    this.consoleCtx = this.consoleCanvas.getContext('2d')!;
    this.consoleTex = new THREE.CanvasTexture(this.consoleCanvas);
    this.consoleTex.colorSpace = THREE.SRGBColorSpace;
    this.renderConsoleScreen(
      'GREENHOUSE SYSTEM INITIALIZED',
      ['Environmental conditions are stable.', 'Planting sequence is ready.'],
      0
    );

    const consoleGroup = new THREE.Group();
    consoleGroup.position.copy(STATION_CONSOLE_POS);
    consoleGroup.rotation.y = 0.65;
    this.rootGroup.add(consoleGroup);

    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 0.65), whitePanelMat);
    pedestal.position.y = 0.475;
    consoleGroup.add(pedestal);

    const monitorHead = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.72, 0.14), trimMetalMat);
    monitorHead.position.set(0, 1.32, -0.08);
    monitorHead.rotation.x = -0.26;
    consoleGroup.add(monitorHead);

    const monitorScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 0.6),
      new THREE.MeshBasicMaterial({ map: this.consoleTex })
    );
    monitorScreen.position.set(0, 1.32, -0.005);
    monitorScreen.rotation.x = -0.26;
    consoleGroup.add(monitorScreen);
    this.colliders.push({ x: STATION_CONSOLE_POS.x, z: STATION_CONSOLE_POS.z, radius: 1.15 });

    // 6. STATION 2 — 5-Species Seedling Supply Desk (Left Wing)
    const supplyGroup = new THREE.Group();
    supplyGroup.position.copy(STATION_SEEDLING_POS);
    supplyGroup.rotation.y = Math.PI * 0.45;
    this.rootGroup.add(supplyGroup);

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.05), whitePanelMat);
    deskTop.position.y = 0.92;
    supplyGroup.add(deskTop);
    const deskBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 0.85), trimMetalMat);
    deskBase.position.y = 0.45;
    supplyGroup.add(deskBase);

    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.62), trimMetalMat);
    tray.position.set(0, 0.99, 0);
    supplyGroup.add(tray);

    this.deskHighlightMat = new THREE.MeshBasicMaterial({
      color: 0x72efdd,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    });
    this.deskSelectorRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.145, 24), this.deskHighlightMat);
    this.deskSelectorRing.rotation.x = -Math.PI / 2;
    this.deskSelectorRing.position.set(-0.72, 1.03, 0);
    supplyGroup.add(this.deskSelectorRing);

    SPECIES_ORDER.forEach((spId, idx) => {
      const sMesh = buildSpeciesSeedlingMesh(spId, true);
      const sx = -0.72 + idx * 0.36;
      sMesh.position.set(sx, 1.02, 0);
      sMesh.scale.setScalar(0.84);
      supplyGroup.add(sMesh);
      this.deskSeedlingMeshes.set(spId, sMesh);
    });
    this.colliders.push({ x: STATION_SEEDLING_POS.x, z: STATION_SEEDLING_POS.z, radius: 1.55 });

    // 7. STATION 3 — Central Raised Planting Bed & Bespoke Hero Pink Rose
    this.bedGroup.position.copy(STATION_PLANT_BED_POS);
    this.rootGroup.add(this.bedGroup);

    const bedWall = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.9, 0.78, 36), whitePanelMat);
    bedWall.position.y = 0.39;
    this.bedGroup.add(bedWall);

    const bedRim = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.085, 10, 40), trimMetalMat);
    bedRim.rotation.x = Math.PI / 2;
    bedRim.position.y = 0.78;
    this.bedGroup.add(bedRim);

    const bedAccent = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.03, 8, 40), innerRingMat);
    bedAccent.rotation.x = Math.PI / 2;
    bedAccent.position.y = 0.45;
    this.bedGroup.add(bedAccent);

    const moundGeo = new THREE.SphereGeometry(1.7, 36, 12, 0, Math.PI * 2, 0, Math.PI * 0.28);
    const mPos = moundGeo.attributes.position;
    this.soilBasePositions = new Float32Array(mPos.count * 3);
    for (let i = 0; i < mPos.count; i++) {
      const vx = mPos.getX(i);
      const vy = mPos.getY(i);
      const vz = mPos.getZ(i);
      const r = Math.hypot(vx, vz);
      const bump = Math.sin(vx * 5.2) * Math.cos(vz * 4.8) * 0.025 + Math.sin(r * 9.0) * 0.012;
      const flatY = (vy - 1.09) * 0.42 + bump;
      mPos.setY(i, flatY);
      this.soilBasePositions[i * 3] = vx;
      this.soilBasePositions[i * 3 + 1] = flatY;
      this.soilBasePositions[i * 3 + 2] = vz;
    }
    moundGeo.computeVertexNormals();

    this.soilMat = new THREE.MeshStandardMaterial({
      color: 0x4b3526,
      map: this.soilTex,
      roughness: 0.96,
      metalness: 0.02,
    });
    this.soilMound = new THREE.Mesh(moundGeo, this.soilMat);
    this.soilMound.position.y = 0.72;
    this.soilMound.receiveShadow = !isSoftwareGl;
    this.bedGroup.add(this.soilMound);

    this.wetPatchMat = new THREE.MeshStandardMaterial({
      color: 0x1d120b,
      roughness: 0.16,
      metalness: 0.1,
      transparent: true,
      opacity: 0.0,
    });
    this.wetPatchMesh = new THREE.Mesh(new THREE.CircleGeometry(0.68, 24), this.wetPatchMat);
    this.wetPatchMesh.rotation.x = -Math.PI / 2;
    this.wetPatchMesh.position.y = 0.875;
    this.bedGroup.add(this.wetPatchMesh);

    this.plantedSeedlingGroup = buildSpeciesSeedlingMesh('pink_rose', false);
    this.plantedSeedlingGroup.position.set(0, 0.84, 0);
    this.plantedSeedlingGroup.visible = false;
    this.bedGroup.add(this.plantedSeedlingGroup);

    this.heroRose = createLevel2HeroRoseRig(this.roseShared);
    this.heroRoseContainer.position.set(0, 0.84, 0);
    this.heroRoseContainer.scale.setScalar(1.26);
    this.heroRoseContainer.visible = false;
    this.heroRoseContainer.add(this.heroRose.root);
    this.bedGroup.add(this.heroRoseContainer);

    const hpCount = 48;
    const hpPos = new Float32Array(hpCount * 3);
    this.heroPollenBase = new Float32Array(hpCount * 3);
    for (let i = 0; i < hpCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.18 + Math.random() * 0.68;
      const y = 1.65 + Math.random() * 0.95;
      hpPos[i * 3] = Math.cos(a) * r;
      hpPos[i * 3 + 1] = y;
      hpPos[i * 3 + 2] = Math.sin(a) * r;
      this.heroPollenBase[i * 3] = hpPos[i * 3];
      this.heroPollenBase[i * 3 + 1] = y;
      this.heroPollenBase[i * 3 + 2] = hpPos[i * 3 + 2];
    }
    const hpGeo = new THREE.BufferGeometry();
    hpGeo.setAttribute('position', new THREE.BufferAttribute(hpPos, 3));
    this.heroPollenPoints = new THREE.Points(
      hpGeo,
      new THREE.PointsMaterial({
        map: this.softGlowTex,
        color: 0xffe8a3,
        size: 0.045,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.bedGroup.add(this.heroPollenPoints);

    for (let i = 0; i < 16; i++) {
      const petalMesh = new THREE.Mesh(
        this.roseShared.petalGeoOuter,
        this.roseShared.varietyMats[1]
      );
      petalMesh.visible = false;
      petalMesh.scale.setScalar(0.55);
      this.bedGroup.add(petalMesh);
      this.detachedPetals.push({
        mesh: petalMesh,
        vel: new THREE.Vector3(),
        rotSpeed: new THREE.Vector3(),
        phase: i * 0.85,
        active: false,
      });
    }

    // Physical 3D Hinged Tri-Fold Letter (front printed page + warm shadowed parchment back)
    const initTex = createPaperPageTexture([{ text: '', isSpacer: false }], 36, 52, 0, 1, false);
    this.letterPageTextures = [initTex];
    this.letterPaperMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: initTex,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.FrontSide,
    });
    this.letterBackTex = createParchmentBackTexture();
    this.letterBackMat = new THREE.MeshStandardMaterial({
      color: 0xf4ead8,
      map: this.letterBackTex,
      roughness: 0.92,
      metalness: 0.01,
      side: THREE.FrontSide,
    });
    this.buildPhysical3DLetter();
    this.letterRoot.visible = false;
    this.rootGroup.add(this.letterRoot);

    this.colliders.push({ x: STATION_PLANT_BED_POS.x, z: STATION_PLANT_BED_POS.z, radius: 2.35 });

    // 8. Secondary Botanical Beds (spaciously arranged inside enlarged dome)
    const secondarySpecs: { sp: PlantSpeciesId; x: number; z: number }[] = [
      { sp: 'ivory_blossom', x: -6.8, z: -94.8 },
      { sp: 'lavender_bell', x: -5.6, z: -84.6 },
      { sp: 'peach_golden', x: 5.6, z: -84.6 },
      { sp: 'leafy_ornamental', x: 6.2, z: -96.2 },
    ];
    secondarySpecs.forEach(({ sp, x, z }) => {
      const containerGroup = new THREE.Group();
      containerGroup.position.set(x, floorY, z);
      this.rootGroup.add(containerGroup);

      const rotatableGroup = new THREE.Group();
      containerGroup.add(rotatableGroup);

      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.58, 0.64, 22), whitePanelMat);
      pot.position.y = 0.32;
      rotatableGroup.add(pot);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.04, 8, 24), trimMetalMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.64;
      rotatableGroup.add(rim);

      const sSoilMat = new THREE.MeshStandardMaterial({
        color: 0x453123,
        map: this.soilTex,
        roughness: 0.94,
      });
      const soilDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.06, 20), sSoilMat);
      soilDisc.position.y = 0.63;
      rotatableGroup.add(soilDisc);

      const sMesh = buildSpeciesSeedlingMesh(sp, false);
      sMesh.position.y = 0.65;
      sMesh.visible = false;
      rotatableGroup.add(sMesh);

      const rig = createSpeciesPlantRig(sp, this.roseShared);
      rig.root.position.y = 0.65;
      rig.root.visible = false;
      rotatableGroup.add(rig.root);

      this.secondaryBeds.push({
        id: `bed_${sp}`,
        speciesId: sp,
        pos: new THREE.Vector3(x, floorY, z),
        containerGroup,
        rotatableGroup,
        seedlingMesh: sMesh,
        plantRig: rig,
        soilMat: sSoilMat,
        planted: false,
        watered: false,
        growth: 0,
        moisture: 0.15,
        rotationOffset: 0,
      });
      this.colliders.push({ x, z, radius: 1.15 });
    });

    // 9. Real-time Parabolic Water Stream + Droplets Pool
    this.rootGroup.add(this.waterStreamGroup);
    const arcGeo = new THREE.CylinderGeometry(
      0.011,
      0.017,
      1,
      this.streamRadialSegs,
      this.streamHeightSegs,
      true
    );
    this.streamArcMesh = new THREE.Mesh(arcGeo, this.dropletMat);
    this.streamArcMesh.visible = false;
    this.streamArcMesh.frustumCulled = false;
    this.waterStreamGroup.add(this.streamArcMesh);

    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(this.dropletGeo, this.dropletMat);
      m.visible = false;
      this.waterStreamGroup.add(m);
      this.waterDroplets.push({
        mesh: m,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        isSplash: false,
      });
    }

    // 10. STATION 4 — Watering Station (Right Wing)
    const waterStation = new THREE.Group();
    waterStation.position.copy(STATION_WATERING_POS);
    waterStation.rotation.y = -Math.PI * 0.45;
    this.rootGroup.add(waterStation);

    const wBench = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.9, 0.9), trimMetalMat);
    wBench.position.y = 0.45;
    waterStation.add(wBench);
    const wTop = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 1.02), whitePanelMat);
    wTop.position.y = 0.92;
    waterStation.add(wTop);

    const dockPad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.04, 18), innerRingMat);
    dockPad.position.set(0, 0.98, 0);
    waterStation.add(dockPad);

    this.standWateringCanGroup = this.buildStandWateringVessel();
    this.standWateringCanGroup.position.set(0, 1.01, 0);
    waterStation.add(this.standWateringCanGroup);

    this.standWaterHighlightMat = new THREE.MeshBasicMaterial({
      color: 0x72efdd,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    });
    const wRing = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.26, 24), this.standWaterHighlightMat);
    wRing.rotation.x = -Math.PI / 2;
    wRing.position.set(0, 1.005, 0);
    waterStation.add(wRing);
    this.colliders.push({ x: STATION_WATERING_POS.x, z: STATION_WATERING_POS.z, radius: 1.5 });

    // 11. HEAVEN'S GARDEN & PANORAMIC OBSERVATION CONSERVATORY (North Wing)
    const { gardenWaterRipple, gardenMoundHighlightMat, gardenWetPatchMat } =
      this.buildHeavensGardenAndObservationArea(floorY, trimMetalMat);
    this.gardenWaterRipple = gardenWaterRipple;
    this.gardenMoundHighlightMat = gardenMoundHighlightMat;
    this.gardenWetPatchMat = gardenWetPatchMat;

    // 12. Perimeter Flora & Hanging Vines (keeping north panoramic entrance corridor wide open!)
    this.buildPerimeterFlora(floorY, trimMetalMat, whitePanelMat);

    // 13. Autonomous Compact Maintenance Robot
    this.robot = new GreenhouseRobot(floorY);
    this.rootGroup.add(this.robot.rootGroup);

    // 14. Ambient Greenhouse Pollen & Humidity Motes
    const pCount = 135;
    const pPos = new Float32Array(pCount * 3);
    this.pollenBasePos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.2 + Math.random() * 10.5;
      const x = GREENHOUSE_CENTER_X + Math.cos(a) * r;
      const y = floorY + 0.5 + Math.random() * 5.2;
      const z = GREENHOUSE_CENTER_Z - 4.0 + Math.sin(a) * r;
      pPos[i * 3] = x;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = z;
      this.pollenBasePos[i * 3] = x;
      this.pollenBasePos[i * 3 + 1] = y;
      this.pollenBasePos[i * 3 + 2] = z;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    this.pollenPoints = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        map: this.softGlowTex,
        color: 0xe9f7ca,
        size: 0.065,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.pollenPoints);
    this.totalPollenCount = pGeo.attributes.position.count;
    this.totalHeroPollenCount = this.heroPollenPoints.geometry.attributes.position.count;

    // Optional ?debugCollision wireframe overlay visualizing exact walkable union, OBB, arc & robot keep-clear
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).has('debugCollision')
    ) {
      this.buildDebugCollisionOverlay(floorY);
    }

    this.loadRuntimeContent();
  }

  private buildHeavensGardenAndObservationArea(
    floorY: number,
    trimMetalMat: THREE.MeshStandardMaterial
  ) {
    const gardenGroup = new THREE.Group();
    gardenGroup.name = 'heavens_garden_conservatory';
    this.rootGroup.add(gardenGroup);

    const apseCenterX = APSE_CENTER_X;
    const apseCenterZ = APSE_CENTER_Z;

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x7c8085,
      map: this.stoneTex,
      roughness: 0.88,
      metalness: 0.06,
    });
    const darkSlateMat = new THREE.MeshStandardMaterial({
      color: 0x3b4047,
      map: this.stoneTex,
      roughness: 0.86,
      metalness: 0.14,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c22,
      map: this.woodColorTex,
      bumpMap: this.woodBumpTex,
      bumpScale: 0.014,
      roughness: 0.72,
      metalness: 0.04,
    });
    const bronzeFrameMat = new THREE.MeshStandardMaterial({
      color: 0x4b4238,
      roughness: 0.44,
      metalness: 0.66,
    });
    const copperPipeMat = new THREE.MeshStandardMaterial({
      color: 0x7c553b,
      roughness: 0.36,
      metalness: 0.78,
    });
    const pocketFeltMat = new THREE.MeshStandardMaterial({
      color: 0x1e2226,
      roughness: 0.94,
      metalness: 0.04,
    });
    const cedarMat = new THREE.MeshStandardMaterial({
      color: 0x6f5039,
      roughness: 0.72,
    });
    const bedSoilMat = new THREE.MeshStandardMaterial({
      color: 0x352418,
      map: this.soilTex,
      roughness: 0.96,
      metalness: 0.02,
    });
    const warmCoveStripMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b8,
      emissive: 0xffc67d,
      emissiveIntensity: 0.42,
      roughness: 0.35,
    });
    this.warmCoveStripMat = warmCoveStripMat;
    const pathCurbGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffdca4,
      emissive: 0xf4b266,
      emissiveIntensity: 0.48,
      roughness: 0.4,
    });

    // =========================================================================
    // 0. STRUCTURAL PORTAL ARCH FRAME & THRESHOLD STRIP AT LENS CHORD (z ≈ -101.58)
    // (Full ~12.8 m clear span, NO door leaf, pilasters sit outside walkable corners)
    // =========================================================================
    const portalGroup = new THREE.Group();
    portalGroup.name = 'heavens_garden_portal_arch';
    portalGroup.position.set(0, floorY, LENS_INTERSECTION_Z);
    gardenGroup.add(portalGroup);

    const portalHalfSpan = LENS_INTERSECTION_X + 0.34; // ~6.72 m so full 12.77 m walk width is unobstructed
    const portalSideH = 2.6;
    const portalApexH = 4.35;

    [-1, 1].forEach((side) => {
      const pilaster = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, portalSideH + 0.25, 0.56),
        trimMetalMat
      );
      pilaster.position.set(side * portalHalfSpan, (portalSideH + 0.25) * 0.5, 0);
      portalGroup.add(pilaster);

      const bronzeTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, portalSideH + 0.1, 0.62),
        bronzeFrameMat
      );
      bronzeTrim.position.set(side * (portalHalfSpan - 0.2), (portalSideH + 0.1) * 0.5, 0);
      portalGroup.add(bronzeTrim);

      const sconceS = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.72, 0.12),
        warmCoveStripMat
      );
      sconceS.position.set(side * (portalHalfSpan - 0.28), 1.95, 0.16);
      const sconceN = sconceS.clone();
      sconceN.position.z = -0.16;
      portalGroup.add(sconceS, sconceN);
    });

    // Overhead curved elliptical steel arch girder framing sightline to Hero Rose + Vertical Wall
    const archCurvePts: THREE.Vector3[] = [];
    const archSteps = 20;
    for (let s = 0; s <= archSteps; s++) {
      const t = s / archSteps;
      const a = Math.PI * (1 - t); // PI -> 0
      const ax = Math.cos(a) * portalHalfSpan;
      const ay = portalSideH + Math.sin(a) * (portalApexH - portalSideH);
      archCurvePts.push(new THREE.Vector3(ax, ay, 0));
    }
    const archCurve = new THREE.CatmullRomCurve3(archCurvePts);
    const archGirder = new THREE.Mesh(
      new THREE.TubeGeometry(archCurve, 28, 0.2, 8, false),
      trimMetalMat
    );
    portalGroup.add(archGirder);

    const archBronzeRibbon = new THREE.Mesh(
      new THREE.TubeGeometry(archCurve, 28, 0.055, 6, false),
      bronzeFrameMat
    );
    archBronzeRibbon.position.set(0, -0.18, 0.08);
    portalGroup.add(archBronzeRibbon);

    // Flush floor transition threshold strip spanning across the lens chord (zero trip height)
    const thresholdSlate = new THREE.Mesh(
      new THREE.BoxGeometry(portalHalfSpan * 2 - 0.4, 0.012, 0.48),
      darkSlateMat
    );
    thresholdSlate.position.set(0, 0.022, 0);
    portalGroup.add(thresholdSlate);

    const thresholdInlayS = new THREE.Mesh(
      new THREE.BoxGeometry(portalHalfSpan * 2 - 0.5, 0.015, 0.055),
      bronzeFrameMat
    );
    thresholdInlayS.position.set(0, 0.023, 0.2);
    const thresholdInlayN = thresholdInlayS.clone();
    thresholdInlayN.position.z = -0.2;
    portalGroup.add(thresholdInlayS, thresholdInlayN);

    // =========================================================================
    // 1. ARCHITECTURAL 3-BAY VERTICAL GARDEN WALL (NW-North Focal Sanctuary)
    // =========================================================================
    const wallRadius = 5.95;
    const bayAngles = [0.588, 1.065, 1.542]; // NW -> NNW -> N
    const bayWidth = 2.52;
    const bayHeight = 3.55;

    const verticalWallGroup = new THREE.Group();
    verticalWallGroup.name = 'vertical_garden_wall';
    gardenGroup.add(verticalWallGroup);

    // Helper: position on wall arc around (0, -100.6)
    const wallPosAt = (alpha: number, r = wallRadius) => ({
      x: apseCenterX - Math.cos(alpha) * r,
      z: apseCenterZ - Math.sin(alpha) * r,
      yaw: Math.atan2(Math.cos(alpha), Math.sin(alpha)), // local +Z faces inward toward plaza
    });

    // Vertical structural columns flanking and joining the 3 bays
    const columnAngles = [0.35, 0.826, 1.304, 1.78];
    columnAngles.forEach((alpha, idx) => {
      const p = wallPosAt(alpha, wallRadius - 0.02);
      const colGroup = new THREE.Group();
      colGroup.position.set(p.x, floorY, p.z);
      colGroup.rotation.y = p.yaw;

      const mainPost = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, bayHeight + 0.14, 0.24),
        trimMetalMat
      );
      mainPost.position.y = (bayHeight + 0.14) * 0.5;
      colGroup.add(mainPost);

      // Floor anchor gusset plate
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.34), darkSlateMat);
      foot.position.y = 0.04;
      colGroup.add(foot);

      // Vertical copper irrigation riser pipe tucked beside inner edge of columns 1 & 2
      if (idx === 1 || idx === 2) {
        const riser = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.015, bayHeight - 0.16, 8),
          copperPipeMat
        );
        riser.position.set(idx === 1 ? -0.075 : 0.075, bayHeight * 0.5, 0.08);
        colGroup.add(riser);

        // Micro shutoff valve
        const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 8), bronzeFrameMat);
        valve.rotation.z = Math.PI / 2;
        valve.position.set(idx === 1 ? -0.075 : 0.075, 0.82, 0.09);
        colGroup.add(valve);
      }

      verticalWallGroup.add(colGroup);
    });

    // Build each of the 3 detailed vertical garden bays
    bayAngles.forEach((alpha, bayIdx) => {
      const p = wallPosAt(alpha, wallRadius);
      const bay = new THREE.Group();
      bay.position.set(p.x, floorY, p.z);
      bay.rotation.y = p.yaw;
      verticalWallGroup.add(bay);

      // Backing structural composite frame (seals behind wood planks)
      const backFrame = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth, bayHeight, 0.12),
        trimMetalMat
      );
      backFrame.position.set(0, bayHeight * 0.5, -0.05);
      bay.add(backFrame);

      // Per-bay dark wood material so each bay subtly darkens & gains a damp sheen as hydrated
      const bayWoodMat = bayIdx === 0 ? darkWoodMat : darkWoodMat.clone();

      // 3 Horizontal Architectural Dark Wood Panel Tiers (with shadow gaps + relief slats)
      const tierSpecs = [
        { y: 1.04, h: 0.72 }, // Lower wall tier (above base flower bed transition)
        { y: 1.82, h: 0.76 }, // Middle wall tier
        { y: 2.63, h: 0.78 }, // Upper wall tier
      ];
      tierSpecs.forEach((ts, tIdx) => {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(bayWidth - 0.08, ts.h, 0.055),
          bayWoodMat
        );
        panel.position.set(0, ts.y, 0.025);
        bay.add(panel);

        // Individual sculpted relief battens to add real depth across dark wood
        for (let b = -3; b <= 3; b++) {
          const batten = new THREE.Mesh(
            new THREE.BoxGeometry(0.042, ts.h - 0.03, 0.022),
            bayWoodMat
          );
          batten.position.set(b * 0.25 + (tIdx % 2) * 0.04, ts.y, 0.056);
          bay.add(batten);
        }

        // Horizontal bronze divider rail + hidden horizontal drip manifold line
        const divider = new THREE.Mesh(
          new THREE.BoxGeometry(bayWidth - 0.04, 0.032, 0.08),
          bronzeFrameMat
        );
        divider.position.set(0, ts.y - ts.h * 0.5 - 0.018, 0.045);
        bay.add(divider);

        const dripTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.008, bayWidth - 0.14, 6),
          copperPipeMat
        );
        dripTube.rotation.z = Math.PI / 2;
        dripTube.position.set(0, ts.y - ts.h * 0.5 + 0.04, 0.068);
        bay.add(dripTube);
      });

      // Lower Base Plinth + Drainage Channel + Slotted Grate
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth - 0.04, 0.64, 0.18),
        darkSlateMat
      );
      plinth.position.set(0, 0.32, 0.04);
      bay.add(plinth);

      const drainTrough = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth - 0.08, 0.09, 0.22),
        trimMetalMat
      );
      drainTrough.position.set(0, 0.06, 0.22);
      bay.add(drainTrough);

      // Slotted drain grate ribs
      for (let g = -6; g <= 6; g++) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.028, 0.016, 0.18),
          bronzeFrameMat
        );
        bar.position.set(g * 0.135, 0.108, 0.22);
        bay.add(bar);
      }

      // Integrated Maintenance Access Panel on Bay 2 lower right flank
      if (bayIdx === 2) {
        const hatchFrame = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.44, 0.04),
          trimMetalMat
        );
        hatchFrame.position.set(0.54, 0.42, 0.145);
        bay.add(hatchFrame);

        const hatchFace = new THREE.Mesh(
          new THREE.PlaneGeometry(0.5, 0.38),
          new THREE.MeshStandardMaterial({ map: this.hatchTex, roughness: 0.55, metalness: 0.3 })
        );
        hatchFace.position.set(0.54, 0.42, 0.168);
        bay.add(hatchFace);

        const statusLed = new THREE.Mesh(
          new THREE.SphereGeometry(0.014, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0x6ee7b7 })
        );
        statusLed.position.set(0.73, 0.56, 0.17);
        bay.add(statusLed);
      }

      // Upper Projecting Architectural Light Pelmet / Cove + Recessed Linear Light + Gimbal Cans
      const pelmet = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth + 0.04, 0.12, 0.34),
        bronzeFrameMat
      );
      pelmet.position.set(0, bayHeight + 0.04, 0.14);
      bay.add(pelmet);

      const topCoveStrip = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth - 0.16, 0.02, 0.04),
        warmCoveStripMat
      );
      topCoveStrip.position.set(0, bayHeight - 0.02, 0.22);
      bay.add(topCoveStrip);

      // 2 physical articulated gimbal botanical spotlights per bay
      [-0.52, 0.52].forEach((lx) => {
        const housing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.042, 0.085, 10),
          copperPipeMat
        );
        housing.position.set(lx, bayHeight - 0.045, 0.24);
        housing.rotation.x = 0.42;
        bay.add(housing);

        const lens = new THREE.Mesh(
          new THREE.CircleGeometry(0.032, 10),
          warmCoveStripMat
        );
        lens.rotation.x = Math.PI / 2 + 0.42;
        lens.position.set(lx, bayHeight - 0.082, 0.222);
        bay.add(lens);
      });

      // Mid-tier warm architectural accent light bar illuminating middle-to-lower clusters
      const midLightHood = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.036, 0.09),
        bronzeFrameMat
      );
      midLightHood.position.set(bayIdx === 1 ? 0 : (bayIdx === 0 ? 0.12 : -0.12), 1.44, 0.11);
      bay.add(midLightHood);

      const midLightLens = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.014, 0.04),
        warmCoveStripMat
      );
      midLightLens.position.set(midLightHood.position.x, 1.418, 0.115);
      bay.add(midLightLens);

      // Single shared warm PointLight on center Bay 1 (replaces 3 separate bay lights to stay <= 8 lights total)
      if (bayIdx === 1) {
        const sharedWallLight = new THREE.PointLight(0xffdcb0, 2.35, 11.8, 1.55);
        sharedWallLight.position.set(0, 2.55, 1.25);
        bay.add(sharedWallLight);
        this.gardenWarmLights.push(sharedWallLight);
      }

      // Asymmetrical Staggered Modular Plant Mounting Pockets + Layered 3D Vegetation
      type PocketDef = {
        x: number;
        y: number;
        w: number;
        kind: 'vine_fern' | 'broad_fern' | 'vine_flower' | 'flower_fern' | 'broad_vine';
        flowerColor?: 'pink' | 'ivory' | 'lavender' | 'peach';
        vineDrop?: number;
      };

      const bayPockets: PocketDef[][] = [
        // Bay 0 (West-NW)
        [
          { x: -0.52, y: 2.68, w: 0.48, kind: 'vine_fern', vineDrop: 0.92 },
          { x: 0.22, y: 2.52, w: 0.56, kind: 'broad_vine', vineDrop: 0.78 },
          { x: -0.32, y: 1.94, w: 0.52, kind: 'vine_flower', flowerColor: 'ivory', vineDrop: 0.65 },
          { x: 0.48, y: 1.78, w: 0.46, kind: 'broad_fern' },
          { x: -0.46, y: 1.18, w: 0.54, kind: 'flower_fern', flowerColor: 'lavender' },
          { x: 0.30, y: 1.04, w: 0.52, kind: 'vine_fern', vineDrop: 0.56 },
        ],
        // Bay 1 (Center-North Sanctuary Anchor)
        [
          { x: -0.48, y: 2.66, w: 0.54, kind: 'broad_vine', vineDrop: 1.05 },
          { x: 0.34, y: 2.72, w: 0.52, kind: 'vine_flower', flowerColor: 'pink', vineDrop: 0.96 },
          { x: -0.05, y: 2.08, w: 0.62, kind: 'broad_fern' },
          { x: -0.58, y: 1.76, w: 0.44, kind: 'vine_fern', vineDrop: 0.72 },
          { x: 0.48, y: 1.84, w: 0.48, kind: 'flower_fern', flowerColor: 'ivory' },
          { x: -0.28, y: 1.12, w: 0.54, kind: 'vine_flower', flowerColor: 'peach', vineDrop: 0.54 },
          { x: 0.44, y: 1.06, w: 0.46, kind: 'broad_fern' },
        ],
        // Bay 2 (North-East Framing Toward Panoramic Window)
        [
          { x: -0.42, y: 2.62, w: 0.52, kind: 'vine_fern', vineDrop: 0.88 },
          { x: 0.38, y: 2.48, w: 0.50, kind: 'broad_vine', vineDrop: 0.84 },
          { x: -0.08, y: 1.92, w: 0.56, kind: 'flower_fern', flowerColor: 'lavender' },
          { x: 0.52, y: 1.76, w: 0.44, kind: 'vine_flower', flowerColor: 'ivory', vineDrop: 0.68 },
          { x: -0.42, y: 1.14, w: 0.54, kind: 'broad_fern' },
          { x: 0.34, y: 1.02, w: 0.46, kind: 'vine_flower', flowerColor: 'pink', vineDrop: 0.48 },
        ],
      ];

      bayPockets[bayIdx].forEach((pk, pIdx) => {
        const pocketGroup = new THREE.Group();
        pocketGroup.position.set(pk.x, pk.y, 0.075);
        bay.add(pocketGroup);

        // Angled physical composite mounting cradle & pocket sleeve
        const cradle = new THREE.Mesh(
          new THREE.BoxGeometry(pk.w, 0.19, 0.16),
          pocketFeltMat
        );
        cradle.position.set(0, -0.04, 0.06);
        cradle.rotation.x = 0.18;
        pocketGroup.add(cradle);

        const lip = new THREE.Mesh(
          new THREE.BoxGeometry(pk.w + 0.02, 0.028, 0.03),
          bronzeFrameMat
        );
        lip.position.set(0, 0.045, 0.135);
        pocketGroup.add(lip);

        // Dark soil/moss substrate tucked inside the mounting trough
        const substrate = new THREE.Mesh(
          new THREE.BoxGeometry(pk.w - 0.04, 0.06, 0.12),
          bedSoilMat
        );
        substrate.position.set(0, 0.035, 0.06);
        pocketGroup.add(substrate);

        const seed = bayIdx * 31 + pIdx * 13 + 7;
        const mountOrigin = new THREE.Vector3(0, 0.045, 0.1);

        if (pk.kind === 'vine_fern' || pk.kind === 'broad_vine' || pk.kind === 'vine_flower') {
          const vine = createTrailingVineCluster(
            this.verticalGardenRes,
            pk.vineDrop ?? 0.75,
            3 + (pIdx % 2),
            seed,
            pk.kind === 'vine_flower'
          );
          vine.root.position.copy(mountOrigin);
          pocketGroup.add(vine.root);
          this.verticalGardenClusters.push(vine);
          this.wallBayClusters[bayIdx].push(vine);
        }

        if (pk.kind === 'broad_fern' || pk.kind === 'broad_vine') {
          const broad = createBroadLeafWallCluster(
            this.verticalGardenRes,
            0.92 + (pIdx % 3) * 0.1,
            seed + 101
          );
          broad.root.position.copy(mountOrigin);
          pocketGroup.add(broad.root);
          this.verticalGardenClusters.push(broad);
          this.wallBayClusters[bayIdx].push(broad);
        }

        if (pk.kind === 'vine_fern' || pk.kind === 'broad_fern' || pk.kind === 'flower_fern') {
          const fern = createFernWallCluster(
            this.verticalGardenRes,
            0.88 + (pIdx % 2) * 0.14,
            seed + 203
          );
          fern.root.position.copy(mountOrigin);
          pocketGroup.add(fern.root);
          this.verticalGardenClusters.push(fern);
          this.wallBayClusters[bayIdx].push(fern);
        }

        if (pk.kind === 'vine_flower' || pk.kind === 'flower_fern') {
          const flCluster = createWallFlowerCluster(
            this.verticalGardenRes,
            pk.flowerColor ?? 'ivory',
            0.96,
            seed + 307
          );
          flCluster.root.position.copy(mountOrigin);
          pocketGroup.add(flCluster.root);
          this.verticalGardenClusters.push(flCluster);
          this.wallBayClusters[bayIdx].push(flCluster);
        }
      });

      // Wall Tending Station mounted at curb directly below each vertical wall bay (drip-line valve + beads)
      const stationPos = wallPosAt(alpha, 4.18);
      const stGroup = new THREE.Group();
      stGroup.position.set(stationPos.x, floorY, stationPos.z);
      stGroup.rotation.y = stationPos.yaw;
      gardenGroup.add(stGroup);

      const standPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.042, 0.62, 8),
        copperPipeMat
      );
      standPost.position.set(0, 0.31, 0);
      stGroup.add(standPost);

      const manifold = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.11, 0.1),
        bronzeFrameMat
      );
      manifold.position.set(0, 0.62, 0.02);
      stGroup.add(manifold);

      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(0, 0.64, 0.09);
      const wheelRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.068, 0.011, 6, 14),
        copperPipeMat
      );
      const spokeA = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.012), bronzeFrameMat);
      const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.12, 0.012), bronzeFrameMat);
      wheelGroup.add(wheelRim, spokeA, spokeB);
      stGroup.add(wheelGroup);

      const ledMat = new THREE.MeshBasicMaterial({ color: 0xf4b966 });
      const ledDot = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), ledMat);
      ledDot.position.set(0.055, 0.68, 0.06);
      stGroup.add(ledDot);

      // Animated water beads & pooled moss-bed splash rings when drip line opens
      const beadGeo = new THREE.SphereGeometry(0.018, 6, 6);
      const splashGeo = new THREE.RingGeometry(0.015, 0.048, 12);
      const beads: WallTendStation['beads'] = [];
      const splashes: WallTendStation['splashes'] = [];
      for (let b = 0; b < 6; b++) {
        const bm = new THREE.Mesh(beadGeo, this.dropletMat);
        bm.visible = false;
        const bx = ((b / 5) - 0.5) * 1.45;
        const startY = 2.68 - (b % 2) * 0.55;
        const endY = 0.65;
        bm.position.set(bx, startY, 0.24);
        bay.add(bm);
        beads.push({
          mesh: bm,
          startY,
          endY,
          progress: (b / 6),
          active: false,
        });

        const splashMat = new THREE.MeshBasicMaterial({
          color: 0xcbeeff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const sm = new THREE.Mesh(splashGeo, splashMat);
        sm.rotation.x = -Math.PI / 2;
        sm.position.set(bx, 0.63, 0.25);
        sm.visible = false;
        bay.add(sm);
        splashes.push({ mesh: sm, mat: splashMat, life: 0 });
      }

      const bayNames = ['West Wall Drip Line', 'Center Wall Drip Line', 'East Wall Drip Line'];
      this.wallTendStations.push({
        index: bayIdx,
        label: bayNames[bayIdx],
        worldPos: new THREE.Vector3(stationPos.x, floorY + 0.64, stationPos.z),
        bayAlpha: alpha,
        hydration: 0.35,
        perk: 0,
        wheelMesh: wheelGroup,
        ledMat,
        woodMat: bayWoodMat,
        beads,
        splashes,
      });
    });

    // =========================================================================
    // 2. DENSE MULTI-TIER BASE FLOWER BED & RETAINING STONE CURB
    // =========================================================================
    // Curved segmented raised flower bed wrapping along the base of the 3-bay wall
    const curbSegments = 18;
    const curbOuterR = 4.28;
    const curbInnerR = 5.75;
    const curbStartA = 0.28;
    const curbEndA = 1.85;

    for (let i = 0; i < curbSegments; i++) {
      const t0 = i / curbSegments;
      const t1 = (i + 1) / curbSegments;
      const aMid = THREE.MathUtils.lerp(curbStartA, curbEndA, (t0 + t1) * 0.5);
      const segW = ((curbEndA - curbStartA) / curbSegments) * curbOuterR * 1.1;

      const cp = wallPosAt(aMid, curbOuterR);
      const curbBlock = new THREE.Mesh(
        new THREE.BoxGeometry(segW, 0.28, 0.24),
        i % 2 === 0 ? stoneMat : darkSlateMat
      );
      curbBlock.position.set(cp.x, floorY + 0.14, cp.z);
      curbBlock.rotation.y = cp.yaw;
      gardenGroup.add(curbBlock);

      // Subtle warm low under-curb architectural glow bar on alternating segments
      if (i % 2 === 1) {
        const underLight = new THREE.Mesh(
          new THREE.BoxGeometry(segW * 0.72, 0.02, 0.03),
          pathCurbGlowMat
        );
        underLight.position.set(cp.x, floorY + 0.035, cp.z);
        underLight.rotation.y = cp.yaw;
        underLight.translateZ(0.128);
        gardenGroup.add(underLight);
      }

      // Sculpted dark soil mound segments filling between outer stone curb and wall drainage grate
      const sp = wallPosAt(aMid, (curbOuterR + curbInnerR) * 0.5);
      const soilSlab = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.76, 0.24, 10),
        bedSoilMat
      );
      soilSlab.scale.set(1.1, 1, 1.05);
      soilSlab.position.set(sp.x, floorY + 0.11, sp.z);
      gardenGroup.add(soilSlab);
    }

    // End stone cheek walls neatly capping the left and right ends of the raised flower bed
    [curbStartA, curbEndA].forEach((endA) => {
      const ep = wallPosAt(endA, (curbOuterR + curbInnerR) * 0.5);
      const endBlock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 1.28), stoneMat);
      endBlock.position.set(ep.x, floorY + 0.14, ep.z);
      endBlock.rotation.y = ep.yaw;
      gardenGroup.add(endBlock);
    });

    // Organic Moss Cushions tucked along stone edges and soil pockets
    for (let m = 0; m < 16; m++) {
      const ma = THREE.MathUtils.lerp(curbStartA + 0.04, curbEndA - 0.04, m / 15);
      const mr = 4.55 + (m % 3) * 0.4;
      const mp = wallPosAt(ma, mr);
      const mossMound = new THREE.Mesh(
        new THREE.SphereGeometry(0.28 + (m % 2) * 0.08, 10, 7),
        this.verticalGardenRes.mossMat
      );
      mossMound.scale.set(1.3, 0.24, 1.0);
      mossMound.position.set(mp.x, floorY + 0.22, mp.z);
      mossMound.rotation.y = mp.yaw;
      gardenGroup.add(mossMound);
    }

    // Populate Dense Layered Base Flower Bed: Tall Back -> Medium Mid -> Low Front Ground Cover
    // (Leaving a clear organic cradle around HEAVENS_GARDEN_MOUND_POS for the Hero Pink Rose!)
    const flowerPalette: ('pink' | 'ivory' | 'lavender' | 'peach' | 'gold' | 'foliage')[] = [
      'pink',
      'ivory',
      'lavender',
      'peach',
      'gold',
      'foliage',
    ];

    const addBedTierCluster = (
      tier: 'tall' | 'medium' | 'low',
      count: number,
      rMin: number,
      rMax: number,
      seedOffset: number
    ) => {
      for (let i = 0; i < count; i++) {
        const u = (i + 0.35 + ((i * 7) % 5) * 0.08) / count;
        const alpha = THREE.MathUtils.lerp(curbStartA + 0.05, curbEndA - 0.05, Math.min(0.99, u));
        if (tier !== 'low' && i % 7 === 4) continue;
        const r = THREE.MathUtils.lerp(rMin, rMax, ((i * 19) % 11) / 10);
        const pos = wallPosAt(alpha, r);
        const distToHeroMound = Math.hypot(
          pos.x - HEAVENS_GARDEN_MOUND_POS.x,
          pos.z - HEAVENS_GARDEN_MOUND_POS.z
        );
        if (distToHeroMound < 1.05) continue;

        const variety = flowerPalette[(i + seedOffset) % flowerPalette.length];
        const cluster = createFlowerBedCluster(
          this.verticalGardenRes,
          tier,
          variety,
          seedOffset + i * 17
        );
        cluster.root.position.set(pos.x, floorY + 0.22, pos.z);
        cluster.root.rotation.y = pos.yaw + (i % 5) * 0.4;
        gardenGroup.add(cluster.root);
        this.verticalGardenClusters.push(cluster);
        // Deterministic seeded density rank in [0, 1) so quality tier toggle never re-rolls layout
        const rank = (((seedOffset * 37 + i * 73 + 19) % 100) + 0.5) / 100;
        this.bedClusterEntries.push({ cluster, rank });
      }
    };

    addBedTierCluster('tall', 22, 5.25, 5.58, 11);
    addBedTierCluster('medium', 26, 4.72, 5.15, 53);
    addBedTierCluster('low', 28, 4.35, 4.65, 97);

    // =========================================================================
    // 3. DESIGNATED HERO PINK ROSE SANCTUARY MOUND (Integrated in Bed Front)
    // =========================================================================
    this.heavensGardenMoundGroup.position.copy(HEAVENS_GARDEN_MOUND_POS);
    gardenGroup.add(this.heavensGardenMoundGroup);

    const stoneRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.11, 10, 26),
      stoneMat
    );
    stoneRing.rotation.x = Math.PI / 2;
    stoneRing.position.y = 0.16;
    this.heavensGardenMoundGroup.add(stoneRing);

    const innerBronzeCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.025, 8, 26),
      bronzeFrameMat
    );
    innerBronzeCollar.rotation.x = Math.PI / 2;
    innerBronzeCollar.position.y = 0.25;
    this.heavensGardenMoundGroup.add(innerBronzeCollar);

    const gSoilGeo = new THREE.SphereGeometry(0.84, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.34);
    const gPos = gSoilGeo.attributes.position;
    this.gardenSoilBasePositions = new Float32Array(gPos.count * 3);
    for (let i = 0; i < gPos.count; i++) {
      const vx = gPos.getX(i);
      const vy = gPos.getY(i);
      const vz = gPos.getZ(i);
      const r = Math.hypot(vx, vz);
      const bump = Math.sin(vx * 6.5) * Math.cos(vz * 6.2) * 0.018 + Math.sin(r * 10.0) * 0.008;
      const flatY = (vy - 0.5) * 0.45 + 0.16 + bump;
      gPos.setY(i, flatY);
      this.gardenSoilBasePositions[i * 3] = vx;
      this.gardenSoilBasePositions[i * 3 + 1] = flatY;
      this.gardenSoilBasePositions[i * 3 + 2] = vz;
    }
    gSoilGeo.computeVertexNormals();

    this.gardenSoilMound = new THREE.Mesh(gSoilGeo, bedSoilMat);
    this.gardenSoilMound.position.y = 0.05;
    this.heavensGardenMoundGroup.add(this.gardenSoilMound);

    const gardenWetPatchMat = new THREE.MeshStandardMaterial({
      color: 0x1a1009,
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      opacity: 0.25,
    });
    const gWet = new THREE.Mesh(new THREE.CircleGeometry(0.5, 22), gardenWetPatchMat);
    gWet.rotation.x = -Math.PI / 2;
    gWet.position.y = 0.335;
    this.heavensGardenMoundGroup.add(gWet);

    const gardenMoundHighlightMat = new THREE.MeshBasicMaterial({
      color: 0xf9a8d4,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const gHighlight = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.04, 28), gardenMoundHighlightMat);
    gHighlight.rotation.x = -Math.PI / 2;
    gHighlight.position.y = 0.04;
    this.heavensGardenMoundGroup.add(gHighlight);

    // Dedicated warm sanctuary spotlight illuminating the focal Hero Rose planter from above (no shadow map)
    this.gardenHeroSpot = new THREE.SpotLight(0xffe1be, 1.8, 7.5, Math.PI * 0.24, 0.65, 1.5);
    this.gardenHeroSpot.castShadow = false;
    this.gardenHeroSpot.position.set(
      HEAVENS_GARDEN_MOUND_POS.x - 0.55,
      floorY + 3.05,
      HEAVENS_GARDEN_MOUND_POS.z - 1.15
    );
    this.gardenHeroSpot.target.position.copy(HEAVENS_GARDEN_MOUND_POS).add(new THREE.Vector3(0, 0.45, 0));
    gardenGroup.add(this.gardenHeroSpot, this.gardenHeroSpot.target);

    // Wall & raised flower bed collision is now handled smoothly by WALL_ARC_COLLIDER (inner r = 4.0)
    // in resolveInteriorWalkPoint, keeping the inner plaza open and turning radius generous.
    this.colliders.push({
      x: HEAVENS_GARDEN_MOUND_POS.x,
      z: HEAVENS_GARDEN_MOUND_POS.z,
      radius: 1.05,
    });

    // =========================================================================
    // 4. TEXTURED NATURAL STONE STEPPING-STONE PATHWAY + LOW WARM PATH LIGHTS
    // =========================================================================
    const pathwayStones: { x: number; z: number; sx: number; sz: number; rot: number }[] = [
      { x: -0.1, z: -95.2, sx: 0.66, sz: 0.46, rot: 0.14 },
      { x: 0.28, z: -96.55, sx: 0.6, sz: 0.44, rot: -0.22 },
      { x: -0.15, z: -97.9, sx: 0.68, sz: 0.48, rot: 0.18 },
      { x: 0.22, z: -99.25, sx: 0.62, sz: 0.45, rot: -0.15 },
      { x: -0.18, z: -100.6, sx: 0.68, sz: 0.48, rot: 0.24 },
      { x: 0.15, z: -102.0, sx: 0.65, sz: 0.48, rot: -0.18 },
      { x: -0.22, z: -103.4, sx: 0.66, sz: 0.48, rot: 0.28 },
      // Branch left toward Vertical Garden Wall & Hero Rose Planter
      { x: -0.78, z: -104.65, sx: 0.6, sz: 0.46, rot: 0.48 },
      { x: -1.05, z: -105.75, sx: 0.56, sz: 0.44, rot: 0.62 },
      // Branch right toward Panoramic Space Observation Window & Bench
      { x: 1.05, z: -104.5, sx: 0.58, sz: 0.45, rot: -0.45 },
      { x: 1.75, z: -105.75, sx: 0.62, sz: 0.46, rot: -0.35 },
      { x: 2.35, z: -107.1, sx: 0.6, sz: 0.46, rot: -0.42 },
    ];

    pathwayStones.forEach((st, idx) => {
      const stoneGroup = new THREE.Group();
      stoneGroup.position.set(st.x, floorY + 0.035, st.z);
      stoneGroup.rotation.y = st.rot;

      const bed = new THREE.Mesh(
        new THREE.CylinderGeometry(1.06, 1.12, 0.03, 9),
        darkSlateMat
      );
      bed.scale.set(st.sx, 1, st.sz);
      bed.position.y = -0.01;
      stoneGroup.add(bed);

      const slab = new THREE.Mesh(
        new THREE.CylinderGeometry(0.94, 1.0, 0.065, 8),
        idx % 3 === 0 ? stoneMat : new THREE.MeshStandardMaterial({
          color: 0x878984,
          map: this.stoneTex,
          roughness: 0.84,
          metalness: 0.04,
        })
      );
      slab.scale.set(st.sx, 1, st.sz);
      slab.position.y = 0.015;
      stoneGroup.add(slab);

      gardenGroup.add(stoneGroup);
    });

    // Low Hooded Brass Pathway Edge Lights
    [
      [-0.86, -97.2],
      [0.9, -98.6],
      [-1.08, -101.6],
      [1.15, -102.2],
      [-0.45, -104.9],
      [2.85, -106.4],
    ].forEach(([lx, lz]) => {
      const bollard = new THREE.Group();
      bollard.position.set(lx, floorY, lz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.24, 8), bronzeFrameMat);
      post.position.y = 0.12;
      bollard.add(post);

      const lanternGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.045, 8),
        pathCurbGlowMat
      );
      lanternGlow.position.y = 0.255;
      bollard.add(lanternGlow);

      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.04, 10), bronzeFrameMat);
      hood.position.y = 0.29;
      bollard.add(hood);

      gardenGroup.add(bollard);
    });

    // =========================================================================
    // 5. WATER BASIN + SECONDARY BOTANICAL VARIETIES + OBSERVATION BENCH
    // =========================================================================
    const basinPos = { x: -4.45, z: -105.2 };
    const basinGroup = new THREE.Group();
    basinGroup.position.set(basinPos.x, floorY, basinPos.z);
    gardenGroup.add(basinGroup);

    const basinWall = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.4, 20), stoneMat);
    basinWall.position.y = 0.2;
    basinGroup.add(basinWall);

    const basinRim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 22), bronzeFrameMat);
    basinRim.rotation.x = Math.PI / 2;
    basinRim.position.y = 0.4;
    basinGroup.add(basinRim);

    const waterSurface = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 20),
      new THREE.MeshPhysicalMaterial({
        color: 0x6ec6e6,
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.82,
      })
    );
    waterSurface.rotation.x = -Math.PI / 2;
    waterSurface.position.y = 0.405;
    basinGroup.add(waterSurface);

    const gardenWaterRipple = new THREE.Mesh(
      new THREE.RingGeometry(0.11, 0.145, 20),
      new THREE.MeshBasicMaterial({
        color: 0xdff6ff,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    gardenWaterRipple.rotation.x = -Math.PI / 2;
    gardenWaterRipple.position.y = 0.41;
    basinGroup.add(gardenWaterRipple);
    this.colliders.push({ x: basinPos.x, z: basinPos.z, radius: 0.9 });

    // Visible recessed stone water channel feeding directly from the basin into the flower bed curb
    const channelTarget = wallPosAt(0.46, 4.35);
    const chDx = channelTarget.x - basinPos.x;
    const chDz = channelTarget.z - basinPos.z;
    const chLen = Math.max(0.6, Math.hypot(chDx, chDz) - 0.38);
    const chYaw = Math.atan2(chDx, chDz);
    const channelGroup = new THREE.Group();
    channelGroup.position.set(
      basinPos.x + chDx * 0.52,
      floorY + 0.03,
      basinPos.z + chDz * 0.52
    );
    channelGroup.rotation.y = chYaw;

    const channelBed = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.08, chLen),
      darkSlateMat
    );
    channelBed.position.y = 0.04;
    const bankL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, chLen), stoneMat);
    bankL.position.set(-0.18, 0.075, 0);
    const bankR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, chLen), stoneMat);
    bankR.position.set(0.18, 0.075, 0);
    const spoutLip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.24), bronzeFrameMat);
    spoutLip.position.set(0, 0.24, -chLen * 0.44);
    spoutLip.rotation.x = 0.35;

    const rillWater = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, chLen - 0.04),
      waterSurface.material
    );
    rillWater.rotation.x = -Math.PI / 2;
    rillWater.position.y = 0.095;

    this.waterChannelShimmerMat = new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rillShimmer = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, chLen * 0.85),
      this.waterChannelShimmerMat
    );
    rillShimmer.rotation.x = -Math.PI / 2;
    rillShimmer.position.y = 0.102;
    channelGroup.add(channelBed, bankL, bankR, spoutLip, rillWater, rillShimmer);
    gardenGroup.add(channelGroup);

    // Flanking species clusters along the sunny NE perimeter near the panoramic glass
    const windowFlankDefs: { sp: PlantSpeciesId; x: number; z: number; scale: number }[] = [
      { sp: 'ivory_blossom', x: 4.8, z: -103.4, scale: 0.98 },
      { sp: 'lavender_bell', x: 5.45, z: -104.8, scale: 1.06 },
      { sp: 'peach_golden', x: 5.1, z: -106.6, scale: 1.0 },
      { sp: 'leafy_ornamental', x: 2.1, z: -109.6, scale: 0.94 },
    ];
    windowFlankDefs.forEach(({ sp, x, z, scale }) => {
      const potBase = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.22, 14), darkSlateMat);
      potBase.position.set(x, floorY + 0.11, z);
      gardenGroup.add(potBase);

      const rig = createSpeciesPlantRig(sp, this.roseShared);
      rig.setGrowthProgress(1.0);
      rig.root.position.set(x, floorY + 0.2, z);
      rig.root.scale.setScalar(scale);
      gardenGroup.add(rig.root);
      this.gardenPlants.push(rig);
    });
    // Add solid circular colliders (r = 0.6) for the 4 decorative flank planters
    FLANK_POT_COLLIDERS.forEach((c) => this.colliders.push(c));

    // Panoramic Observation Bench overlooking Deep Space & Peripheral Vertical Wall
    const benchGroup = new THREE.Group();
    benchGroup.position.copy(OBSERVATION_BENCH_POS);
    benchGroup.rotation.y = BENCH_OBB_COLLIDER.yaw;
    gardenGroup.add(benchGroup);

    const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.09, 0.58), cedarMat);
    benchSeat.position.y = 0.46;
    benchGroup.add(benchSeat);
    [-0.86, 0.86].forEach((bx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.48), trimMetalMat);
      leg.position.set(bx, 0.22, 0);
      benchGroup.add(leg);
    });
    // Rotated OBB collider matching actual 2.15 x 0.58 bench footprint
    this.boxColliders.push(BENCH_OBB_COLLIDER);

    // Multi-frame Panoramic Observation Window: deeper sill ledge, heavier mullions + gaskets,
    // high transom tie-bar, subtle Fresnel edge-tinted glass pass, & faint interior reflection sprites
    const windowRailR = APSE_RADIUS - 0.52;
    const railCurve = new THREE.TorusGeometry(windowRailR, 0.06, 8, 36, Math.PI * 0.94);
    const windowRail = new THREE.Mesh(railCurve, trimMetalMat);
    windowRail.rotation.z = Math.PI * 0.03;
    windowRail.rotation.x = -Math.PI / 2;
    windowRail.position.set(apseCenterX, floorY + 0.94, apseCenterZ);
    gardenGroup.add(windowRail);

    // Deeper stepped architectural window sill with bronze accent lip
    const sillLedgeGeo = new THREE.RingGeometry(
      APSE_RADIUS - 0.62,
      APSE_RADIUS - 0.16,
      36,
      1,
      Math.PI * 0.03,
      Math.PI * 0.94
    );
    const sillLedge = new THREE.Mesh(sillLedgeGeo, darkSlateMat);
    sillLedge.rotation.x = -Math.PI / 2;
    sillLedge.position.set(apseCenterX, floorY + 0.5, apseCenterZ);
    gardenGroup.add(sillLedge);

    const sillSkirtMat = darkSlateMat.clone();
    sillSkirtMat.side = THREE.BackSide;
    const sillSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(
        APSE_RADIUS - 0.62,
        APSE_RADIUS - 0.56,
        0.5,
        36,
        1,
        true,
        Math.PI * 0.53,
        Math.PI * 0.94
      ),
      sillSkirtMat
    );
    sillSkirt.position.set(apseCenterX, floorY + 0.25, apseCenterZ);
    gardenGroup.add(sillSkirt);

    const lowerSillRing = new THREE.Mesh(
      new THREE.TorusGeometry(APSE_RADIUS - 0.6, 0.045, 8, 36, Math.PI * 0.94),
      bronzeFrameMat
    );
    lowerSillRing.rotation.z = Math.PI * 0.03;
    lowerSillRing.rotation.x = -Math.PI / 2;
    lowerSillRing.position.set(apseCenterX, floorY + 0.505, apseCenterZ);
    gardenGroup.add(lowerSillRing);

    // High transom tie-bar well above seated eye height
    const upperTransom = new THREE.Mesh(
      new THREE.TorusGeometry(APSE_RADIUS - 0.25, 0.09, 8, 36, Math.PI * 0.94),
      trimMetalMat
    );
    upperTransom.rotation.z = Math.PI * 0.03;
    upperTransom.rotation.x = -Math.PI / 2;
    upperTransom.position.set(apseCenterX, floorY + 3.45, apseCenterZ);
    gardenGroup.add(upperTransom);

    const rubberGasketMat = new THREE.MeshStandardMaterial({
      color: 0x161a1f,
      roughness: 0.92,
      metalness: 0.05,
    });
    const mullionAngles = [0.22, 0.65, 1.08, 1.51, 1.94, 2.37, 2.8];
    mullionAngles.forEach((ma, idx) => {
      const isCorner = idx === 0 || idx === mullionAngles.length - 1;
      const mx = apseCenterX + Math.cos(ma) * (APSE_RADIUS - 0.26);
      const mz = apseCenterZ - Math.sin(ma) * (APSE_RADIUS - 0.26);
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(isCorner ? 0.28 : 0.16, 4.55, isCorner ? 0.26 : 0.22),
        trimMetalMat
      );
      col.position.set(mx, floorY + 2.28, mz);
      col.rotation.y = Math.PI * 0.5 - ma;
      gardenGroup.add(col);

      // Twin side elastomer pressure gaskets flanking each heavier steel mullion
      [-1, 1].forEach((gs) => {
        const gasket = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, 4.5, 0.24),
          rubberGasketMat
        );
        const offset = gs * (isCorner ? 0.15 : 0.09);
        gasket.position.set(
          mx + Math.sin(ma) * offset,
          floorY + 2.28,
          mz + Math.cos(ma) * offset
        );
        gasket.rotation.y = Math.PI * 0.5 - ma;
        gardenGroup.add(gasket);
      });

      // Rail stanchion post connecting observation hand-rail to deep sill ledge
      const stX = apseCenterX + Math.cos(ma) * windowRailR;
      const stZ = apseCenterZ - Math.sin(ma) * windowRailR;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.94, 8), trimMetalMat);
      post.position.set(stX, floorY + 0.47, stZ);
      gardenGroup.add(post);
    });

    // Thin Fresnel edge-tinted curved panoramic glass pass (clear straight ahead, soft teal sheen at grazing angles)
    this.panoramicGlassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: {
        uEdgeColor: { value: new THREE.Color(0x9ee3d4) },
        uWarmReflect: { value: new THREE.Color(0xffd7a3) },
      },
      vertexShader: `
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uEdgeColor;
        uniform vec3 uWarmReflect;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float ndotv = abs(dot(normalize(vWorldNormal), viewDir));
          float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.4);
          float sillBand = smoothstep(0.22, 0.0, vUv.y) * 0.06;
          vec3 col = mix(uEdgeColor, uWarmReflect, 0.25 + sillBand * 3.0);
          float alpha = clamp(fresnel * 0.16 + sillBand, 0.0, 0.22);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const fresnelPane = new THREE.Mesh(
      new THREE.CylinderGeometry(
        APSE_RADIUS - 0.19,
        APSE_RADIUS - 0.19,
        3.6,
        36,
        1,
        true,
        Math.PI * 0.53,
        Math.PI * 0.94
      ),
      this.panoramicGlassMat
    );
    fresnelPane.position.set(apseCenterX, floorY + 2.3, apseCenterZ);
    gardenGroup.add(fresnelPane);

    // Subtle cheap additive interior reflection sprites echoing the warm sanctuary cove lights
    [
      { ma: 0.72, y: 2.35, w: 1.9, h: 0.75, op: 0.055 },
      { ma: 1.18, y: 2.65, w: 2.4, h: 0.85, op: 0.048 },
      { ma: 1.72, y: 2.15, w: 1.7, h: 0.65, op: 0.042 },
    ].forEach((rf) => {
      const spriteMat = new THREE.SpriteMaterial({
        map: this.softGlowTex,
        color: 0xffd9a6,
        transparent: true,
        opacity: rf.op,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(spriteMat);
      sp.position.set(
        apseCenterX + Math.cos(rf.ma) * (APSE_RADIUS - 0.28),
        floorY + rf.y,
        apseCenterZ - Math.sin(rf.ma) * (APSE_RADIUS - 0.28)
      );
      sp.scale.set(rf.w, rf.h, 1);
      gardenGroup.add(sp);
    });

    return { gardenWaterRipple, gardenMoundHighlightMat, gardenWetPatchMat };
  }

  public async loadRuntimeContent(): Promise<void> {
    try {
      const instRes = await fetch(`/content/level2-instructions.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (instRes.ok) {
        const text = await instRes.text();
        if (!text.trimStart().startsWith('<')) {
          const parsed = JSON.parse(text) as GreenhouseInstructionsConfig;
          if (parsed && parsed.steps) {
            this.instructionsConfig = parsed;
          }
        }
      }
    } catch {
      // Fallback defaults retained cleanly
    }

    try {
      const poemRes = await fetch(`/content/level2-letter.txt?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!poemRes.ok) {
        this.poemLoadError = `Missing file: /content/level2-letter.txt (HTTP ${poemRes.status})`;
      } else {
        const raw = await poemRes.text();
        const trimmed = raw.trim();
        if (!trimmed || trimmed.startsWith('<!doctype') || trimmed.startsWith('<html')) {
          this.poemLoadError =
            'Unable to read /content/level2-letter.txt. Please ensure the plain-text file exists in public/content/level2-letter.txt.';
        } else {
          this.loadedPoemText = raw;
          this.poemLoadError = null;
        }
      }
    } catch {
      this.poemLoadError = 'Unable to load /content/level2-letter.txt.';
    }

    if (!this.disposed) {
      await ensureLevel2FontsLoaded();
      if (!this.disposed) {
        this.rebuildLetterTextures();
      }
    }
  }

  public getRoseSharedResources(): RoseSharedResources {
    return this.roseShared;
  }

  /**
   * Scales bed vegetation density deterministically (no layout re-roll), mote counts,
   * and condensation dome according to the active QualityPreset.
   */
  public applyQualityPreset(preset: QualityPreset) {
    const threshold =
      preset.level === 'high' ? 1.0 : preset.level === 'balanced' ? 0.7 : 0.45;
    for (let i = 0; i < this.bedClusterEntries.length; i++) {
      const entry = this.bedClusterEntries[i];
      entry.cluster.root.visible = entry.rank <= threshold;
    }

    const particleRatio =
      preset.level === 'high' ? 1.0 : preset.level === 'balanced' ? 0.68 : 0.4;
    this.pollenPoints.geometry.setDrawRange(
      0,
      Math.max(12, Math.round(this.totalPollenCount * particleRatio))
    );
    this.heroPollenPoints.geometry.setDrawRange(
      0,
      Math.max(8, Math.round(this.totalHeroPollenCount * particleRatio))
    );
    this.condensationDome.visible = preset.level !== 'performance';
  }

  /**
   * Finds the nearest wall drip-line tending station along the Heaven's Garden curb.
   */
  public getNearbyWallTendStation(
    pos: THREE.Vector3,
    maxDist = 2.15
  ): { index: number; label: string; hydration: number; worldPos: THREE.Vector3 } | null {
    let best: WallTendStation | null = null;
    let bestD = maxDist;
    for (let i = 0; i < this.wallTendStations.length; i++) {
      const st = this.wallTendStations[i];
      const d = Math.hypot(pos.x - st.worldPos.x, pos.z - st.worldPos.z);
      if (d < bestD) {
        bestD = d;
        best = st;
      }
    }
    if (!best) return null;
    return {
      index: best.index,
      label: best.label,
      hydration: best.hydration,
      worldPos: best.worldPos,
    };
  }

  /**
   * Opens the drip line for one vertical garden bay: spins valve handwheel, sends water beads
   * cascading down the pockets above, and gently perks the wall clusters.
   */
  public tendWallStation(index: number, delta: number): boolean {
    const st = this.wallTendStations[index];
    if (!st) return false;
    st.hydration = Math.min(1, st.hydration + delta * 0.34);
    st.perk = Math.min(1, st.perk + delta * 0.55);
    st.wheelMesh.rotation.z -= delta * 3.8;
    for (let b = 0; b < st.beads.length; b++) {
      const bead = st.beads[b];
      bead.active = true;
      bead.mesh.visible = true;
      const nextProg = bead.progress + delta * (0.62 + (b % 3) * 0.14);
      if (nextProg >= 1) {
        const sp = st.splashes[b];
        if (sp) {
          sp.life = 1.0;
          sp.mesh.visible = true;
          sp.mesh.scale.setScalar(0.55);
          sp.mat.opacity = 0.52;
        }
      }
      bead.progress = nextProg % 1;
      bead.mesh.position.y = THREE.MathUtils.lerp(bead.startY, bead.endY, bead.progress);
    }
    const clusters = this.wallBayClusters[index];
    for (let c = 0; c < clusters.length; c++) {
      clusters[c].setPerk?.(st.perk);
    }
    return true;
  }

  /**
   * Positions and tints the subtle pulsing floor beacon ring on the active objective station,
   * or hides it when passing null (e.g. during letter reading or post-completion calm exploration).
   */
  public setActiveWayfindingTarget(
    pos: { x: number; z: number } | null,
    radius = 1.35,
    colorHex = 0x86efac
  ) {
    if (!pos) {
      this.wayfindingActive = false;
      this.wayfindingBeaconGroup.visible = false;
      this.wayfindingOuterMat.opacity = 0;
      this.wayfindingInnerMat.opacity = 0;
      return;
    }
    this.wayfindingActive = true;
    this.wayfindingTargetRadius = radius;
    this.wayfindingBeaconGroup.position.x = pos.x;
    this.wayfindingBeaconGroup.position.z = pos.z;
    this.wayfindingOuterMat.color.setHex(colorHex);
    this.wayfindingInnerMat.color.setHex(colorHex);
    this.wayfindingBeaconGroup.visible = true;
  }

  public setGardenEntryAlpha(alpha: number) {
    this.gardenEntryAlpha = THREE.MathUtils.clamp(alpha, 0, 1);
  }

  public setMemoryVisualMood(presetOrMood: string | null, alpha: number) {
    this.activeMemoryMoodKey = presetOrMood;
    this.memoryBlendAlpha = THREE.MathUtils.clamp(alpha, 0, 1);
  }

  private buildDebugCollisionOverlay(floorY: number) {
    if (this.debugCollisionGroup) return;
    const g = new THREE.Group();
    g.name = 'debug_collision_overlay';
    const y = floorY + 0.08;

    const addCircleLoop = (cx: number, cz: number, r: number, color: number, segs = 48) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
      }
      g.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color })
        )
      );
    };

    // Walkable union discs (green)
    addCircleLoop(MAIN_WALK.x, MAIN_WALK.z, MAIN_WALK.r, 0x34d399, 64);
    addCircleLoop(APSE_WALK.x, APSE_WALK.z, APSE_WALK.r, 0x34d399, 56);

    // Lens chord (amber)
    g.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-LENS_INTERSECTION_X, y + 0.02, LENS_INTERSECTION_Z),
          new THREE.Vector3(LENS_INTERSECTION_X, y + 0.02, LENS_INTERSECTION_Z),
        ]),
        new THREE.LineBasicMaterial({ color: 0xfbbf24 })
      )
    );

    // Wall arc collider inner edge (magenta)
    const arcPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = THREE.MathUtils.lerp(WALL_ARC_COLLIDER.alphaMin, WALL_ARC_COLLIDER.alphaMax, i / 24);
      arcPts.push(
        new THREE.Vector3(
          WALL_ARC_COLLIDER.cx - Math.cos(a) * WALL_ARC_COLLIDER.innerRadius,
          y + 0.02,
          WALL_ARC_COLLIDER.cz - Math.sin(a) * WALL_ARC_COLLIDER.innerRadius
        )
      );
    }
    g.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(arcPts),
        new THREE.LineBasicMaterial({ color: 0xf472b6 })
      )
    );

    // Circle colliders (red)
    for (const c of this.colliders) {
      addCircleLoop(c.x, c.z, c.radius, 0xf87171, 24);
    }

    // OBB colliders (cyan)
    for (const b of this.boxColliders) {
      const corners: [number, number][] = [
        [-b.halfW, -b.halfD],
        [b.halfW, -b.halfD],
        [b.halfW, b.halfD],
        [-b.halfW, b.halfD],
        [-b.halfW, -b.halfD],
      ];
      const cos = Math.cos(b.yaw);
      const sin = Math.sin(b.yaw);
      const pts = corners.map(
        ([lx, lz]) =>
          new THREE.Vector3(b.cx + lx * cos - lz * sin, y + 0.02, b.cz + lx * sin + lz * cos)
      );
      g.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: 0x38bdf8 })
        )
      );
    }

    // Robot keep-clear zone (yellow)
    const rkc = ROBOT_KEEP_CLEAR;
    g.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(rkc.minX, y + 0.01, rkc.minZ),
          new THREE.Vector3(rkc.maxX, y + 0.01, rkc.minZ),
          new THREE.Vector3(rkc.maxX, y + 0.01, rkc.maxZ),
          new THREE.Vector3(rkc.minX, y + 0.01, rkc.maxZ),
          new THREE.Vector3(rkc.minX, y + 0.01, rkc.minZ),
        ]),
        new THREE.LineBasicMaterial({ color: 0xfde047 })
      )
    );

    this.debugCollisionGroup = g;
    this.rootGroup.add(g);
  }

  private rebuildLetterTextures() {
    this.letterPageTextures.forEach((t) => t.dispose());
    const { pages, pageTexts, fontSize, lineH } = paginatePoemText(
      this.loadedPoemText,
      this.poemLoadError
    );
    this.letterPageTexts = pageTexts;
    this.letterPageTextures = pages.map((pLines, idx) =>
      createPaperPageTexture(
        pLines,
        fontSize,
        lineH,
        idx,
        pages.length,
        Boolean(this.poemLoadError)
      )
    );
    this.currentLetterPage = 0;
    this.letterPaperMat.map = this.letterPageTextures[0];
    this.letterPaperMat.needsUpdate = true;
  }

  public getLetterPageCount(): number {
    return this.letterPageTextures.length;
  }

  public getLetterPageIndex(): number {
    return this.currentLetterPage;
  }

  public getCurrentLetterPageText(): string {
    return this.letterPageTexts[this.currentLetterPage] ?? '';
  }

  public setLetterPage(index: number) {
    if (this.letterPageTextures.length === 0) return;
    const clamped = THREE.MathUtils.clamp(index, 0, this.letterPageTextures.length - 1);
    if (clamped !== this.currentLetterPage) {
      this.currentLetterPage = clamped;
      this.letterPaperMat.map = this.letterPageTextures[clamped];
      this.letterPaperMat.needsUpdate = true;
    }
  }

  public getInstructionForState(stateKey: string) {
    return (
      this.instructionsConfig.steps[stateKey] ||
      DEFAULT_INSTRUCTIONS.steps[stateKey] || {
        header: this.instructionsConfig.systemTitle,
        lines: [],
      }
    );
  }

  public getPoemLoadError(): string | null {
    return this.poemLoadError;
  }

  public updateMachineScreen(stateKey: string, stepIndex: number) {
    const inst = this.getInstructionForState(stateKey);
    this.renderConsoleScreen(inst.header, inst.lines, stepIndex);
  }

  private renderConsoleScreen(header: string, lines: string[], stepIndex: number) {
    const ctx = this.consoleCtx;
    ctx.fillStyle = '#0d1b24';
    ctx.fillRect(0, 0, 640, 400);

    ctx.strokeStyle = '#4ea88a';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 612, 372);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(this.instructionsConfig.systemTitle || 'VH-02 BOTANICAL SANCTUARY', 36, 54);

    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i < stepIndex ? '#5eead4' : i === stepIndex ? '#fbbf24' : '#1e3545';
      ctx.fillRect(36 + i * 114, 74, 104, 8);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(header, 36, 130, 568);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 21px "Plus Jakarta Sans", sans-serif';
    let y = 186;
    for (const line of lines) {
      const words = line.split(/\s+/);
      let cur = '';
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(test).width > 560 && cur) {
          ctx.fillText(cur, 36, y);
          y += 34;
          cur = w;
        } else {
          cur = test;
        }
      }
      if (cur) {
        ctx.fillText(cur, 36, y);
        y += 38;
      }
    }

    this.consoleTex.needsUpdate = true;
  }

  public renderEnvMonitor(env: EnvironmentStatus) {
    const ctx = this.envScreenCtx;
    ctx.fillStyle = '#0c1820';
    ctx.fillRect(0, 0, 512, 300);
    ctx.strokeStyle = '#4ea88a';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 280);

    ctx.fillStyle = '#8ad4b0';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText('HABITAT SYSTEMS · VH-02', 28, 48);

    ctx.fillStyle = '#e2f1e8';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText(`TEMP: ${env.temperatureC.toFixed(1)} °C   HUMIDITY: ${Math.round(env.humidityPct)}%`, 28, 102);
    ctx.fillText(
      `VENT: ${env.ventilationOn ? 'ACTIVE ' : 'PAUSED '}  LIGHTS: ${Math.round(env.growLightLevel * 100)}%`,
      28,
      146
    );
    ctx.fillText(`RESERVOIR: ${Math.round(env.reservoirPct)}%   CONDENS: ${Math.round(env.condensationLevel * 100)}%`, 28, 190);

    ctx.fillStyle = env.reservoirPct < 35 ? '#f4a261' : '#6ee7b7';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(
      env.reservoirPct < 35
        ? 'STATUS: REFILL IRRIGATION RESERVE'
        : 'STATUS: BOTANICAL CLIMATE OPTIMAL',
      28,
      248
    );
    this.envScreenTex.needsUpdate = true;
  }

  private buildStandWateringVessel(): THREE.Group {
    const g = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xd9e2ec,
      roughness: 0.34,
      metalness: 0.72,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x3a86a8,
      roughness: 0.35,
      metalness: 0.25,
    });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 18), metalMat);
    body.position.y = 0.14;
    g.add(body);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 18), accentMat);
    cap.position.y = 0.295;
    g.add(cap);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.24, 0),
      new THREE.Vector3(-0.18, 0.24, 0),
      new THREE.Vector3(-0.18, 0.08, 0),
      new THREE.Vector3(-0.11, 0.05, 0),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.018, 8, false), metalMat));

    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.1, 0.06, 0),
      new THREE.Vector3(0.24, 0.19, 0),
      new THREE.Vector3(0.32, 0.31, 0),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 10, 0.016, 8, false), metalMat));

    return g;
  }

  private buildPerimeterFlora(
    floorY: number,
    trimMetalMat: THREE.MeshStandardMaterial,
    whitePanelMat: THREE.MeshStandardMaterial
  ) {
    const planterSoilMat = new THREE.MeshStandardMaterial({ color: 0x35251a, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x3b8c5e,
      roughness: 0.56,
      side: THREE.DoubleSide,
    });
    const herbMat = new THREE.MeshStandardMaterial({
      color: 0x6ab07c,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });

    // Place 4 curved raised beds along E/W flanks, keeping North conservatory path wide open!
    const bedAngles = [0.76, 1.54, 4.74, 5.52];
    bedAngles.forEach((a, idx) => {
      const r = 9.8;
      const bx = GREENHOUSE_CENTER_X + Math.sin(a) * r;
      const bz = GREENHOUSE_CENTER_Z + Math.cos(a) * r;

      const pGroup = new THREE.Group();
      pGroup.position.set(bx, floorY, bz);
      pGroup.rotation.y = a;

      const box = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.58, 1.25), whitePanelMat);
      box.position.y = 0.29;
      pGroup.add(box);

      const soil = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 1.02), planterSoilMat);
      soil.position.y = 0.58;
      pGroup.add(soil);

      for (let s = 0; s < 5; s++) {
        const shrub = new THREE.Group();
        shrub.position.set(-0.9 + s * 0.45, 0.61, s % 2 === 0 ? 0.14 : -0.14);
        const stems = 4 + (s % 3);
        for (let k = 0; k < stems; k++) {
          const leafPivot = new THREE.Group();
          leafPivot.rotation.y = (k / stems) * Math.PI * 2 + s;
          const lMesh = new THREE.Mesh(
            new THREE.ConeGeometry(0.11, 0.34 + (k % 2) * 0.1, 5),
            idx % 2 === 0 ? leafMat : herbMat
          );
          lMesh.rotation.x = 0.42 + (k % 3) * 0.12;
          lMesh.position.set(0, 0.14, 0.08);
          leafPivot.add(lMesh);
          shrub.add(leafPivot);
        }
        pGroup.add(shrub);
        this.swayFoliage.push({ obj: shrub, phase: idx + s * 0.7, amp: 0.045 });
      }

      this.rootGroup.add(pGroup);
      this.colliders.push({ x: bx, z: bz, radius: 1.45 });
    });

    const vineAngles = [0.95, 2.05, 4.23, 5.3];
    vineAngles.forEach((a, idx) => {
      const r = 10.6;
      const vx = GREENHOUSE_CENTER_X + Math.sin(a) * r;
      const vz = GREENHOUSE_CENTER_Z + Math.cos(a) * r;
      const vine = new THREE.Group();
      vine.position.set(vx, floorY + 4.1, vz);

      for (let seg = 0; seg < 7; seg++) {
        const node = new THREE.Mesh(new THREE.SphereGeometry(0.09 - seg * 0.008, 6, 6), leafMat);
        node.scale.set(1.4, 0.4, 0.9);
        node.position.set(Math.sin(seg * 0.9) * 0.12, -seg * 0.24, Math.cos(seg * 0.7) * 0.1);
        node.rotation.y = seg * 0.8;
        vine.add(node);
      }
      this.rootGroup.add(vine);
      this.swayFoliage.push({ obj: vine, phase: idx * 1.4, amp: 0.06 });
    });

    Promise.all([
      assetManager.loadModelClone('/assets/models/fern_02/fern_02_1k.gltf', 0.95),
      assetManager.loadModelClone('/assets/models/flower_empodium/flower_empodium_1k.gltf', 0.68),
      assetManager.loadModelClone('/assets/models/shrub_sorrel_01/shrub_sorrel_01_1k.gltf', 0.72),
    ]).then(([fern, flower, sorrel]) => {
      if (this.disposed) return;
      bedAngles.forEach((a, idx) => {
        const r = 9.8;
        const bx = GREENHOUSE_CENTER_X + Math.sin(a) * r;
        const bz = GREENHOUSE_CENTER_Z + Math.cos(a) * r;
        const model = idx % 3 === 0 ? fern : idx % 3 === 1 ? flower : sorrel;
        if (model) {
          const clone = model.clone(true);
          clone.userData.sharedAsset = true;
          clone.position.set(bx, floorY + 0.6, bz);
          clone.rotation.y = a + 0.4;
          this.rootGroup.add(clone);
          this.swayFoliage.push({ obj: clone, phase: idx * 0.9, amp: 0.03 });
        }
      });

      // Add lush Poly Haven ferns near Heaven's Garden flanking borders
      if (fern) {
        [
          [-5.8, -103.6],
          [5.9, -104.4],
        ].forEach(([fx, fz], i) => {
          const fc = fern.clone(true);
          fc.userData.sharedAsset = true;
          fc.position.set(fx, floorY + 0.14, fz);
          fc.rotation.y = i * 1.4;
          this.rootGroup.add(fc);
          this.swayFoliage.push({ obj: fc, phase: 4 + i, amp: 0.035 });
        });
      }
    });

    const collarRing = new THREE.Mesh(
      new THREE.TorusGeometry(GREENHOUSE_DOME_RADIUS - 0.15, 0.06, 8, 42, Math.PI * 1.3),
      trimMetalMat
    );
    collarRing.rotation.x = Math.PI / 2;
    collarRing.rotation.z = -Math.PI * 0.15;
    collarRing.position.set(GREENHOUSE_CENTER_X, floorY + 1.0, GREENHOUSE_CENTER_Z);
    this.rootGroup.add(collarRing);
  }

  /**
   * Rebuilt physical 3D tri-fold letter: 3 hinged vertical panels sharing ONE continuous UV space
   * ([0..1/3], [1/3..2/3], [2/3..1]) with gentle archival paper curl, shadowed parchment backs,
   * crease edge strips, and a burgundy wax seal on the outer right flap. No flat overlay sheet!
   */
  private buildPhysical3DLetter() {
    const totalW = 0.42;
    const sheetH = 0.54;
    const panelW = totalW / 3; // 0.14 m per panel
    const halfCenter = panelW * 0.5; // 0.07 m
    const creaseMat = new THREE.MeshStandardMaterial({
      color: 0xc2ab87,
      roughness: 0.9,
      metalness: 0.0,
    });

    // Center panel: u in [1/3, 2/3]
    const centerFront = new THREE.Mesh(
      createCurledTriFoldFace(panelW, sheetH, 1 / 3, 2 / 3, 0, false, -0.7),
      this.letterPaperMat
    );
    const centerBack = new THREE.Mesh(
      createCurledTriFoldFace(panelW, sheetH, 1 / 3, 2 / 3, 0, true, -0.7),
      this.letterBackMat
    );
    this.letterRoot.add(centerFront, centerBack);

    // Subtle paper edge highlight bars at left & right vertical hinge creases
    const creaseGeo = new THREE.BoxGeometry(0.0022, sheetH, 0.0026);
    const creaseL = new THREE.Mesh(creaseGeo, creaseMat);
    creaseL.position.set(-halfCenter, 0, 0);
    const creaseR = new THREE.Mesh(creaseGeo, creaseMat);
    creaseR.position.set(halfCenter, 0, 0);
    this.letterRoot.add(creaseL, creaseR);

    // Left hinged flap: pivots at x = -halfCenter, spans [-panelW, 0] locally, u in [0, 1/3]
    this.letterLeftFlapPivot.position.set(-halfCenter, 0, 0.0008);
    const leftFront = new THREE.Mesh(
      createCurledTriFoldFace(panelW, sheetH, 0, 1 / 3, -panelW * 0.5, false, 1.0),
      this.letterPaperMat
    );
    const leftBack = new THREE.Mesh(
      createCurledTriFoldFace(panelW, sheetH, 0, 1 / 3, -panelW * 0.5, true, 1.0),
      this.letterBackMat
    );
    this.letterLeftFlapPivot.add(leftFront, leftBack);
    this.letterRoot.add(this.letterLeftFlapPivot);

    // Right hinged flap: pivots at x = +halfCenter, spans [0, +panelW] locally, u in [2/3, 1]
    // Slightly forward Z offset (0.0026) so when tri-folded shut it cleanly laps over the left flap without z-fighting
    this.letterRightFlapPivot.position.set(halfCenter, 0, 0.0026);
    const rightFront = new THREE.Mesh(
      createCurledTriFoldFace(panelW, sheetH, 2 / 3, 1, panelW * 0.5, false, 1.0),
      this.letterPaperMat
    );
    const rightBack = new THREE.Mesh(
      createCurledTriFoldFace(panelW, sheetH, 2 / 3, 1, panelW * 0.5, true, 1.0),
      this.letterBackMat
    );
    this.letterRightFlapPivot.add(rightFront, rightBack);

    // Burgundy wax seal medallion on the outer (-Z) face of the right flap (front of folded packet)
    const waxSealMat = new THREE.MeshStandardMaterial({
      color: 0x7a2126,
      roughness: 0.4,
      metalness: 0.08,
    });
    const waxSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.0048, 16), waxSealMat);
    waxSeal.rotation.x = Math.PI / 2;
    waxSeal.position.set(panelW * 0.78, 0.0, -0.0038);
    this.letterRightFlapPivot.add(waxSeal);

    this.letterRoot.add(this.letterRightFlapPivot);
  }

  public selectDeskSpecies(speciesId: PlantSpeciesId) {
    this.selectedDeskSpecies = speciesId;
    const idx = SPECIES_ORDER.indexOf(speciesId);
    if (idx >= 0) {
      this.deskSelectorRing.position.x = -0.72 + idx * 0.36;
    }
  }

  public setDeskSpeciesAvailable(speciesId: PlantSpeciesId, available: boolean) {
    const mesh = this.deskSeedlingMeshes.get(speciesId);
    if (mesh) {
      mesh.visible = available;
    }
  }

  public setDeskSeedlingVisible(visible: boolean) {
    this.setDeskSpeciesAvailable('pink_rose', visible);
    this.deskHighlightMat.opacity = visible ? 0.55 : 0.25;
  }

  public setWateringStationVisible(visible: boolean, highlight: boolean) {
    this.standWateringCanGroup.visible = visible;
    this.standWaterHighlightMat.opacity = visible && highlight ? 0.55 : 0;
  }

  public setPlantedSeedlingVisible(visible: boolean) {
    this.plantedSeedlingGroup.visible = visible;
  }

  public triggerSoilPlantingAnim() {
    this.soilPlantAnim = 0.001;
  }

  public triggerGardenSoilPlantAnim() {
    this.gardenSoilPlantAnim = 0.001;
  }

  public addMoisture(amount: number): number {
    this.moistureLevel = THREE.MathUtils.clamp(this.moistureLevel + amount, 0, 1);
    return this.moistureLevel;
  }

  public addGardenMoisture(amount: number): number {
    this.gardenMoistureLevel = THREE.MathUtils.clamp(this.gardenMoistureLevel + amount, 0, 1);
    return this.gardenMoistureLevel;
  }

  public setActivePourTarget(targetWorldPos: THREE.Vector3) {
    this.activePourTarget.copy(targetWorldPos);
  }

  public setBloomProgress(p: number) {
    this.bloomProgress = THREE.MathUtils.clamp(p, 0, 1);
    if (this.bloomProgress > 0.01) {
      this.heroRoseContainer.visible = true;
      // Fade initial planted seedling cleanly during first 8% while heroRose emerges seamlessly from stage-1 cotyledons
      this.plantedSeedlingGroup.visible = this.bloomProgress < 0.08;
      this.plantedSeedlingGroup.scale.setScalar(Math.max(0.01, 1 - this.bloomProgress * 12));
      this.heroRose.setBloomProgress(this.bloomProgress);
    }
  }

  public triggerHeroFlowerTouch(dir = 1) {
    this.heroTouchVel = dir * 0.36;
  }

  public triggerPetalFallAndLetterReveal() {
    if (!this.petalsDetached) {
      this.petalsDetached = true;
      const petals = this.heroRose.petalMeshes;
      for (let i = Math.floor(petals.length * 0.45); i < petals.length; i++) {
        petals[i].visible = false;
      }
      this.detachedPetals.forEach((dp, idx) => {
        const a = (idx / this.detachedPetals.length) * Math.PI * 2;
        dp.mesh.position.set(
          Math.cos(a) * 0.28,
          2.15 + (idx % 3) * 0.08,
          Math.sin(a) * 0.28
        );
        dp.vel.set(Math.cos(a) * 0.42, 0.22 + (idx % 2) * 0.14, Math.sin(a) * 0.42);
        dp.rotSpeed.set(
          (Math.random() - 0.5) * 2.4,
          (Math.random() - 0.5) * 2.2,
          (Math.random() - 0.5) * 2.4
        );
        dp.mesh.visible = true;
        dp.active = true;
      });
    }
    this.letterRoot.visible = true;
  }

  /**
   * Lifts the exact same bloomed Hero Pink Rose out of the central bed (NO duplication!).
   */
  public liftHeroFlowerFromCentralBed() {
    this.heroRoseContainer.visible = false;
    this.heroPollenPoints.visible = false;
    this.detachedPetals.forEach((dp) => {
      dp.mesh.visible = false;
      dp.active = false;
    });
  }

  /**
   * Permanently transfers and roots the exact same Hero Pink Rose inside Heaven's Garden.
   */
  public placeHeroFlowerInHeavensGarden() {
    if (!this.heroReplantedInGarden) {
      this.heroReplantedInGarden = true;
      this.bedGroup.remove(this.heroRoseContainer);
      this.heavensGardenMoundGroup.add(this.heroRoseContainer);
      this.heroRoseContainer.position.set(0, 0.34, 0);
      this.heroRoseContainer.scale.setScalar(1.32);
      this.heroRose.setBloomProgress(1.0);
      // Restore full petals softly as it settles permanently into Heaven's Garden
      this.heroRose.petalMeshes.forEach((m) => {
        m.visible = true;
      });
      this.bedGroup.remove(this.heroPollenPoints);
      this.heavensGardenMoundGroup.add(this.heroPollenPoints);
      this.heroPollenPoints.position.set(0, -0.45, 0);
    }
    this.heroRoseContainer.visible = true;
    this.heroPollenPoints.visible = true;
    this.gardenMoundHighlightMat.opacity = 0;
    this.robot.setGardenUnlocked(true);
  }

  public setGardenMoundHighlight(active: boolean) {
    this.gardenMoundHighlightMat.opacity = active ? 0.65 : 0;
  }

  public setSpotlightAndMemoryVisuals(
    spotlightAlpha: number,
    memoryAlpha: number,
    gardenWarmBoost: number
  ) {
    this.spotlightIntensityFactor = THREE.MathUtils.clamp(spotlightAlpha, 0, 1);
    this.memoryBlendAlpha = THREE.MathUtils.clamp(memoryAlpha, 0, 1);
    this.gardenWarmBoost = THREE.MathUtils.clamp(gardenWarmBoost, 0, 1);
  }

  public updatePourStream(
    isPouring: boolean,
    spoutWorldPos: THREE.Vector3,
    delta: number
  ) {
    if (isPouring) {
      _pTargetSoil.copy(this.activePourTarget);
      this.streamArcMesh.visible = true;
      this.streamArcMesh.position.set(0, 0, 0);
      this.streamArcMesh.scale.set(1, 1, 1);
      this.streamArcMesh.quaternion.identity();

      // Morph tube rings along a natural quadratic ballistic pour curve (zero GC)
      const posAttr = this.streamArcMesh.geometry.attributes.position as THREE.BufferAttribute;
      const ringVerts = this.streamRadialSegs + 1;
      const hSegs = this.streamHeightSegs;
      _pMid.set(
        (spoutWorldPos.x + _pTargetSoil.x) * 0.5,
        Math.max(spoutWorldPos.y, _pTargetSoil.y) + 0.06,
        (spoutWorldPos.z + _pTargetSoil.z) * 0.5
      );
      for (let iy = 0; iy <= hSegs; iy++) {
        const t = iy / hSegs;
        const inv = 1 - t;
        const cx = inv * inv * spoutWorldPos.x + 2 * inv * t * _pMid.x + t * t * _pTargetSoil.x;
        const cy = inv * inv * spoutWorldPos.y + 2 * inv * t * _pMid.y + t * t * _pTargetSoil.y;
        const cz = inv * inv * spoutWorldPos.z + 2 * inv * t * _pMid.z + t * t * _pTargetSoil.z;

        const dt = 0.02;
        const tNext = Math.min(1, t + dt);
        const invN = 1 - tNext;
        _pDir.set(
          invN * invN * spoutWorldPos.x + 2 * invN * tNext * _pMid.x + tNext * tNext * _pTargetSoil.x - cx,
          invN * invN * spoutWorldPos.y + 2 * invN * tNext * _pMid.y + tNext * tNext * _pTargetSoil.y - cy,
          invN * invN * spoutWorldPos.z + 2 * invN * tNext * _pMid.z + tNext * tNext * _pTargetSoil.z - cz
        );
        if (_pDir.lengthSq() < 1e-8) _pDir.set(0, -1, 0);
        else _pDir.normalize();

        const sideX = Math.abs(_pDir.y) > 0.9 ? 1 : 0;
        const sideZ = 1 - sideX;
        const tx = _pDir.y * sideZ;
        const ty = _pDir.z * sideX - _pDir.x * sideZ;
        const tz = -_pDir.y * sideX;
        const bx = _pDir.y * tz - _pDir.z * ty;
        const by = _pDir.z * tx - _pDir.x * tz;
        const bz = _pDir.x * ty - _pDir.y * tx;
        const r = THREE.MathUtils.lerp(0.011, 0.019, t);

        const rowBase = (hSegs - iy) * ringVerts;
        for (let ix = 0; ix < ringVerts; ix++) {
          const theta = (ix / this.streamRadialSegs) * Math.PI * 2;
          const cosA = Math.cos(theta) * r;
          const sinA = Math.sin(theta) * r;
          posAttr.setXYZ(
            rowBase + ix,
            cx + tx * cosA + bx * sinA,
            cy + ty * cosA + by * sinA,
            cz + tz * cosA + bz * sinA
          );
        }
      }
      posAttr.needsUpdate = true;
      this.streamArcMesh.geometry.computeVertexNormals();

      for (let i = 0; i < this.waterDroplets.length; i++) {
        const d = this.waterDroplets[i];
        if (d.life <= 0) {
          d.isSplash = i % 3 === 0;
          if (d.isSplash) {
            const a = Math.random() * Math.PI * 2;
            d.pos.set(
              _pTargetSoil.x + Math.cos(a) * 0.06,
              _pTargetSoil.y + 0.02,
              _pTargetSoil.z + Math.sin(a) * 0.06
            );
            d.vel.set(
              Math.cos(a) * (0.4 + Math.random() * 0.5),
              0.75 + Math.random() * 0.6,
              Math.sin(a) * (0.4 + Math.random() * 0.5)
            );
            d.maxLife = 0.38;
          } else {
            _pJitter.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
            d.pos.copy(spoutWorldPos).addScaledVector(_pJitter, 0.03);
            d.vel.copy(_pTargetSoil).sub(spoutWorldPos).multiplyScalar(2.4);
            d.maxLife = 0.42;
          }
          d.life = d.maxLife;
          d.mesh.visible = true;
          break;
        }
      }
    } else {
      this.streamArcMesh.visible = false;
    }

    for (let i = 0; i < this.waterDroplets.length; i++) {
      const d = this.waterDroplets[i];
      if (d.life > 0) {
        d.life -= delta;
        d.vel.y -= 9.8 * delta;
        d.pos.addScaledVector(d.vel, delta);
        d.mesh.position.copy(d.pos);
        if (d.pos.y < _pTargetSoil.y - 0.04 || d.life <= 0) {
          d.life = 0;
          d.mesh.visible = false;
        }
      }
    }
  }

  /**
   * Positions the physical 3D letter in world space with sequential multi-stage crease unfolding
   * and updates the focused SpotLight on the paper and hands.
   */
  public updateLetterTransform(
    revealAlpha: number,
    unfoldAlpha: number,
    camera: THREE.PerspectiveCamera
  ) {
    this.letterRevealProgress = THREE.MathUtils.clamp(revealAlpha, 0, 1);
    this.letterUnfoldProgress = THREE.MathUtils.clamp(unfoldAlpha, 0, 1);

    if (this.letterRevealProgress <= 0.01) {
      this.letterRoot.visible = false;
      this.letterSpotlight.intensity = 0;
      return;
    }
    this.letterRoot.visible = true;

    // Rose core world coordinates -> slow push-in toward comfortable reading plane
    _letterCore.set(STATION_PLANT_BED_POS.x, STATION_PLANT_BED_POS.y + 2.08, STATION_PLANT_BED_POS.z);
    // Gentle settle push-in as paper finishes unfolding
    const readDist = THREE.MathUtils.lerp(-0.74, -0.63, THREE.MathUtils.smoothstep(this.letterUnfoldProgress, 0.2, 1.0));
    _letterCamFront.set(0, -0.02, readDist).applyMatrix4(camera.matrixWorld);
    const revealEase = 1 - Math.pow(1 - this.letterRevealProgress, 2.4);
    _letterCore.lerp(_letterCamFront, revealEase);

    this.letterRoot.position.copy(_letterCore);
    this.letterRoot.lookAt(camera.position);
    this.letterRoot.scale.setScalar(THREE.MathUtils.lerp(0.32, 1.0, revealEase));

    // Hinge-weighted tri-fold ease: right outer flap (wax seal) opens first, then left inner flap
    const rawRight = THREE.MathUtils.clamp(this.letterUnfoldProgress / 0.62, 0, 1);
    const rightEase = 1 - Math.pow(1 - rawRight, 3.0);
    const rawLeft = THREE.MathUtils.clamp((this.letterUnfoldProgress - 0.34) / 0.66, 0, 1);
    const leftEase = 1 - Math.pow(1 - rawLeft, 3.0);

    // Retain tiny natural 4-degree archival crease posture when fully open so the 3D fold catches light
    const restCrease = 0.068;
    this.letterRightFlapPivot.rotation.y = -THREE.MathUtils.lerp(Math.PI * 0.96, restCrease, rightEase);
    this.letterLeftFlapPivot.rotation.y = THREE.MathUtils.lerp(Math.PI * 0.94, restCrease, leftEase);

    // Track focused SpotLight from just above/behind camera shoulder directly onto the paper
    _spotTargetPos.set(0.18, 0.42, -0.18).applyMatrix4(camera.matrixWorld);
    this.letterSpotlight.position.copy(_spotTargetPos);
    this.letterSpotlight.target.position.copy(this.letterRoot.position);
    this.letterSpotlight.target.updateMatrixWorld();
    const memorySoften = 1 - this.memoryBlendAlpha * 0.22;
    this.letterSpotlight.intensity = 1.95 * this.spotlightIntensityFactor * memorySoften;
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    env: EnvironmentStatus,
    maturedCount: number
  ) {
    if (!this.rootGroup.visible) return;

    // Fan speed responds directly to environmental ventilation state
    const fanRate = env.ventilationOn ? 5.2 : 0.45;
    this.fanBlades.forEach((f) => {
      f.rotation.z += delta * fanRate;
    });

    // Condensation dome opacity responds smoothly to environmental humidity/condensation
    this.condensationMat.opacity = 0.02 + env.condensationLevel * 0.14;

    // Grow light & atmospheric dome balance (dims softly during Spotlight Letter without harsh washout)
    const dimMult = 1 - this.spotlightIntensityFactor * 0.58;
    const growStrength = env.growLightLevel * dimMult;
    this.sanctuaryWarmLight.intensity = (1.9 + this.gardenWarmBoost * 0.35) * dimMult * env.growLightLevel;
    this.centralGrowSpot.intensity = 2.8 * growStrength;
    this.growEmitterMat.color.setRGB(
      growStrength > 0.3 ? 0.96 : 0.42,
      growStrength > 0.3 ? 0.91 : 0.4,
      growStrength > 0.3 ? 0.78 : 0.36
    );
    const entryLift = this.gardenEntryAlpha;
    this.gardenWarmLights.forEach((gl) => {
      gl.intensity =
        (1.85 + entryLift * 0.65 + this.gardenWarmBoost * 0.85) *
        dimMult *
        Math.max(0.55, env.growLightLevel * 0.9);
    });
    if (this.warmCoveStripMat) {
      this.warmCoveStripMat.emissiveIntensity =
        (0.36 + entryLift * 0.44 + this.gardenWarmBoost * 0.18) * dimMult;
    }
    if (this.gardenHeroSpot) {
      this.gardenHeroSpot.intensity =
        (1.35 + entryLift * 0.45 + this.gardenWarmBoost * 1.15) * dimMult;
    }

    // Memory visual treatment: mood-tinted central grow-spot temp, soft sphere haze, & faint volumetric shaft
    const mAlpha = this.memoryBlendAlpha;
    if (mAlpha > 0.005) {
      const mk = this.activeMemoryMoodKey ?? 'warm';
      if (mk === 'starlight' || mk === 'starlight_cool' || mk === 'melancholic') {
        _moodGrowColor.setHex(0xc4dbff);
        _moodPollenColor.setHex(0xcbe2ff);
        this.memoryGlowMat.color.setHex(0x9fb8e8);
        this.memoryLightShaftMat.color.setHex(0xc2d8ff);
      } else if (mk === 'pink_bloom' || mk === 'nostalgic') {
        _moodGrowColor.setHex(0xffd0df);
        _moodPollenColor.setHex(0xffd6e5);
        this.memoryGlowMat.color.setHex(0xf6bfd2);
        this.memoryLightShaftMat.color.setHex(0xffd4e0);
      } else if (mk === 'water_light' || mk === 'gentle') {
        _moodGrowColor.setHex(0xd4f2ff);
        _moodPollenColor.setHex(0xd6f7ff);
        this.memoryGlowMat.color.setHex(0xb8e6f5);
        this.memoryLightShaftMat.color.setHex(0xcff0ff);
      } else {
        _moodGrowColor.setHex(0xffdea6);
        _moodPollenColor.setHex(0xfff0c2);
        this.memoryGlowMat.color.setHex(0xffd7ba);
        this.memoryLightShaftMat.color.setHex(0xffe4b5);
      }
      this.centralGrowSpot.color.copy(_baseGrowColor).lerp(_moodGrowColor, mAlpha * 0.72);
      (this.pollenPoints.material as THREE.PointsMaterial).color
        .copy(_basePollenColor)
        .lerp(_moodPollenColor, mAlpha * 0.65);
      this.memoryLightShaft.visible = true;
      this.memoryLightShaft.rotation.y = elapsed * 0.08;
      this.memoryLightShaftMat.opacity = mAlpha * 0.065;
    } else {
      this.centralGrowSpot.color.copy(_baseGrowColor);
      (this.pollenPoints.material as THREE.PointsMaterial).color.copy(_basePollenColor);
      this.memoryLightShaft.visible = false;
      this.memoryLightShaftMat.opacity = 0;
    }
    this.memoryGlowMat.opacity = mAlpha * 0.11;

    // Desk selector gentle pulse
    this.deskSelectorRing.rotation.z = elapsed * 0.6;

    // Foliage gentle airflow sway
    const windStrength = env.ventilationOn ? 1.0 : 0.25;
    this.swayFoliage.forEach((item) => {
      item.obj.rotation.z = Math.sin(elapsed * 1.4 + item.phase) * item.amp * windStrength;
    });

    // Secondary beds staged continuous growth, moisture droop/evaporation, & phototropism tilt
    const evapRate = env.ventilationOn ? 0.0022 : 0.0009;
    for (let i = 0; i < this.secondaryBeds.length; i++) {
      const sb = this.secondaryBeds[i];
      if (sb.planted && sb.moisture > 0.12) {
        sb.moisture = Math.max(0.12, sb.moisture - delta * evapRate);
      }
      if (sb.planted && sb.watered && sb.growth < 1) {
        sb.growth = Math.min(1, sb.growth + delta * 0.24);
        sb.seedlingMesh.visible = sb.growth < 0.08;
        sb.seedlingMesh.scale.setScalar(Math.max(0.01, 1 - sb.growth * 12));
        sb.plantRig.root.visible = sb.growth > 0.02;
        sb.plantRig.setGrowthProgress(sb.growth);
      }
      if (sb.plantRig.root.visible) {
        sb.plantRig.setMoisture?.(sb.moisture);
        const lx = GREENHOUSE_CENTER_X - sb.pos.x;
        const lz = GREENHOUSE_CENTER_Z + 1.0 - sb.pos.z;
        const lLen = Math.hypot(lx, lz) || 1;
        sb.plantRig.setLightResponse?.(lx / lLen, lz / lLen, env.growLightLevel);
        sb.plantRig.update(delta, elapsed, windStrength);
      }
      sb.soilMat.color.setRGB(
        THREE.MathUtils.lerp(0.28, 0.15, sb.moisture),
        THREE.MathUtils.lerp(0.2, 0.1, sb.moisture),
        THREE.MathUtils.lerp(0.14, 0.07, sb.moisture)
      );
      sb.soilMat.roughness = THREE.MathUtils.lerp(0.95, 0.52, sb.moisture);
    }

    // Heaven's Garden permanent plants, wall tending relaxation & vertical garden clusters
    for (let i = 0; i < this.gardenPlants.length; i++) {
      const gp = this.gardenPlants[i];
      gp.setMoisture?.(0.76);
      gp.setLightResponse?.(0.2, -0.95, env.growLightLevel);
      gp.update(delta, elapsed + i * 0.5, windStrength);
    }
    for (let s = 0; s < this.wallTendStations.length; s++) {
      const st = this.wallTendStations[s];
      st.hydration = Math.max(0.22, st.hydration - delta * 0.008);
      st.perk = THREE.MathUtils.damp(st.perk, Math.max(0, (st.hydration - 0.45) * 1.4), 0.7, delta);
      st.ledMat.color.setHex(st.hydration > 0.72 ? 0x5eead4 : st.hydration > 0.4 ? 0xf6c96e : 0xf48c66);
      const bayList = this.wallBayClusters[s];
      for (let c = 0; c < bayList.length; c++) {
        bayList[c].setPerk?.(st.perk);
      }
      // Damp wood darkening & satin sheen reflecting each bay's live hydration
      const damp = THREE.MathUtils.clamp((st.hydration - 0.22) / 0.78, 0, 1);
      st.woodMat.color.copy(_dryWoodColor).lerp(_wetWoodColor, damp * 0.85);
      st.woodMat.roughness = THREE.MathUtils.lerp(0.76, 0.36, damp);

      // Fade out falling water beads once valve stops turning & animate moss-bed splash rings
      for (let b = 0; b < st.beads.length; b++) {
        const bead = st.beads[b];
        if (bead.active) {
          bead.active = false;
        } else if (bead.mesh.visible) {
          bead.progress += delta * 0.9;
          if (bead.progress >= 1) {
            bead.mesh.visible = false;
            bead.progress = 0;
            const sp = st.splashes[b];
            if (sp) {
              sp.life = 1.0;
              sp.mesh.visible = true;
              sp.mesh.scale.setScalar(0.55);
              sp.mat.opacity = 0.48;
            }
          } else {
            bead.mesh.position.y = THREE.MathUtils.lerp(bead.startY, bead.endY, bead.progress);
          }
        }
        const sp = st.splashes[b];
        if (sp && sp.life > 0) {
          sp.life = Math.max(0, sp.life - delta * 2.15);
          if (sp.life <= 0) {
            sp.mesh.visible = false;
            sp.mat.opacity = 0;
          } else {
            const t = 1 - sp.life;
            sp.mesh.scale.setScalar(0.55 + t * 1.65);
            sp.mat.opacity = sp.life * sp.life * 0.52;
          }
        }
      }
    }

    // Subtle breathing pulse on active station wayfinding beacon
    if (this.wayfindingActive && this.wayfindingBeaconGroup.visible) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.85);
      const r = this.wayfindingTargetRadius;
      this.wayfindingOuterRing.scale.setScalar(r * (0.96 + pulse * 0.1));
      this.wayfindingInnerRing.scale.setScalar(r * (0.94 + (1 - pulse) * 0.04));
      this.wayfindingOuterMat.opacity = (0.1 + pulse * 0.14) * dimMult;
      this.wayfindingInnerMat.opacity = (0.17 + (1 - pulse) * 0.11) * dimMult;
    }
    for (let i = 0; i < this.verticalGardenClusters.length; i++) {
      const cl = this.verticalGardenClusters[i];
      if (cl.root.visible) {
        cl.update(elapsed, windStrength);
      }
    }
    if (this.gardenSoilPlantAnim > 0 && this.gardenSoilPlantAnim < 1 && this.gardenSoilMound && this.gardenSoilBasePositions) {
      this.gardenSoilPlantAnim = Math.min(1, this.gardenSoilPlantAnim + delta * 0.78);
      const gPosAttr = this.gardenSoilMound.geometry.attributes.position;
      const scoop = Math.sin(this.gardenSoilPlantAnim * Math.PI) * 0.065;
      for (let i = 0; i < gPosAttr.count; i++) {
        const bx = this.gardenSoilBasePositions[i * 3];
        const by = this.gardenSoilBasePositions[i * 3 + 1];
        const bz = this.gardenSoilBasePositions[i * 3 + 2];
        const r = Math.hypot(bx, bz);
        if (r < 0.36) {
          const k = 1 - r / 0.36;
          gPosAttr.setY(i, by - scoop * k + (r > 0.16 ? scoop * 0.42 : 0));
        }
      }
      gPosAttr.needsUpdate = true;
      this.gardenSoilMound.geometry.computeVertexNormals();
    }
    const rCycle = (elapsed * 0.55) % 1;
    this.gardenWaterRipple.scale.setScalar(1 + rCycle * 3.2);
    (this.gardenWaterRipple.material as THREE.MeshBasicMaterial).opacity = (1 - rCycle) * 0.42;
    if (this.waterChannelShimmerMat) {
      this.waterChannelShimmerMat.opacity = 0.24 + 0.16 * Math.sin(elapsed * 3.1);
    }

    // Maintenance Robot autonomous patrol & player greeting
    this.robot.update(delta, elapsed, playerPos, env, maturedCount);

    // Airborne pollen motes
    const pArr = this.pollenPoints.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < pArr.length / 3; i++) {
      pArr[i * 3] = this.pollenBasePos[i * 3] + Math.sin(elapsed * 0.6 + i) * 0.22;
      pArr[i * 3 + 1] = this.pollenBasePos[i * 3 + 1] + Math.cos(elapsed * 0.8 + i * 0.5) * 0.16;
    }
    this.pollenPoints.geometry.attributes.position.needsUpdate = true;

    // Soil displacement & wet patch response in central bed
    if (this.soilPlantAnim > 0 && this.soilPlantAnim < 1) {
      this.soilPlantAnim = Math.min(1, this.soilPlantAnim + delta * 0.72);
      const posAttr = this.soilMound.geometry.attributes.position;
      const scoop = Math.sin(this.soilPlantAnim * Math.PI) * 0.08;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = this.soilBasePositions[i * 3];
        const by = this.soilBasePositions[i * 3 + 1];
        const bz = this.soilBasePositions[i * 3 + 2];
        const r = Math.hypot(bx, bz);
        if (r < 0.38) {
          const k = 1 - r / 0.38;
          posAttr.setY(i, by - scoop * k + (r > 0.18 ? scoop * 0.45 : 0));
        }
      }
      posAttr.needsUpdate = true;
      this.soilMound.geometry.computeVertexNormals();
    }

    this.wetPatchMat.opacity = this.moistureLevel * 0.76;
    this.wetPatchMesh.scale.setScalar(0.35 + this.moistureLevel * 0.85);
    this.soilMat.color.setRGB(
      THREE.MathUtils.lerp(0.3, 0.16, this.moistureLevel),
      THREE.MathUtils.lerp(0.21, 0.11, this.moistureLevel),
      THREE.MathUtils.lerp(0.15, 0.08, this.moistureLevel)
    );
    this.soilMat.roughness = THREE.MathUtils.lerp(0.96, 0.52, this.moistureLevel);
    this.gardenWetPatchMat.opacity = this.gardenMoistureLevel * 0.75;

    // Hero Rose gentle sway + tactile touch spring
    if (this.heroRoseContainer.visible) {
      const f = -24 * this.heroTouchAngle - 6 * this.heroTouchVel;
      this.heroTouchVel += f * delta;
      this.heroTouchAngle += this.heroTouchVel * delta;
      this.heroRoseContainer.rotation.z =
        this.heroTouchAngle + Math.sin(elapsed * 1.1) * (0.02 + windStrength * 0.015);
      const hpMat = this.heroPollenPoints.material as THREE.PointsMaterial;
      hpMat.opacity = THREE.MathUtils.smoothstep(this.bloomProgress, 0.7, 1.0) * 0.75;
      const hpArr = this.heroPollenPoints.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < hpArr.length / 3; i++) {
        hpArr[i * 3 + 1] = this.heroPollenBase[i * 3 + 1] + Math.sin(elapsed * 1.3 + i) * 0.08;
      }
      this.heroPollenPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Detached falling petals physics
    for (let i = 0; i < this.detachedPetals.length; i++) {
      const dp = this.detachedPetals[i];
      if (!dp.active) continue;
      dp.vel.y -= 0.42 * delta;
      dp.vel.x += Math.sin(elapsed * 2.2 + dp.phase) * 0.25 * delta;
      dp.vel.z += Math.cos(elapsed * 1.9 + dp.phase) * 0.25 * delta;
      dp.vel.multiplyScalar(0.99);
      dp.mesh.position.addScaledVector(dp.vel, delta);
      dp.mesh.rotation.x += dp.rotSpeed.x * delta;
      dp.mesh.rotation.y += dp.rotSpeed.y * delta;
      dp.mesh.rotation.z += dp.rotSpeed.z * delta;
      if (dp.mesh.position.y <= 0.88) {
        dp.mesh.position.y = 0.88;
        dp.active = false;
      }
    }
  }

  /**
   * Exact union-of-discs walk clamping + 3-pass obstacle resolution (circles, bench OBB,
   * smooth curved wall arc band, robot body) followed by final union clamp.
   * Eliminates the former z = -97.65 one-way trap and northbound radial snap.
   */
  public resolveInteriorCollision(pos: THREE.Vector3) {
    resolveInteriorWalkPoint(pos, {
      circles: this.colliders,
      boxes: this.boxColliders,
      wallArc: WALL_ARC_COLLIDER,
      robotPos: this.robot.position,
      robotRadius: 0.68,
      playerRadius: 0.32,
      passes: 3,
    });
  }

  public dispose() {
    this.disposed = true;
    this.deckTex.dispose();
    this.soilTex.dispose();
    this.softGlowTex.dispose();
    this.woodColorTex.dispose();
    this.woodBumpTex.dispose();
    this.stoneTex.dispose();
    this.hatchTex.dispose();
    this.consoleTex.dispose();
    this.envScreenTex.dispose();
    this.letterBackTex.dispose();
    this.letterBackMat.dispose();
    this.panoramicGlassMat?.dispose();
    this.letterPageTextures.forEach((t) => t.dispose());
    this.dropletGeo.dispose();
    this.dropletMat.dispose();
    this.robot.dispose();
    disposeVerticalGardenResources(this.verticalGardenRes);
    disposeRoseSharedResources(this.roseShared);
    disposeObject3DTree(this.rootGroup);
  }
}
