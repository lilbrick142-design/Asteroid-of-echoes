import * as THREE from 'three';
import { assetManager } from '../services/assetManager';
import {
  AnimatedRoseRig,
  createAnimatedRoseRig,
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
  createSpeciesPlantRig,
  createTrailingVineCluster,
  createVerticalGardenResources,
  createWallFlowerCluster,
  disposeVerticalGardenResources,
  getSpeciesMeta,
  LivingPlantRig,
  SPECIES_ORDER,
  VerticalGardenResources,
  VerticalPlantCluster,
} from './BotanicalSpecies';
import { GreenhouseRobot } from './GreenhouseRobot';
import {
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

interface InteriorCollider {
  x: number;
  z: number;
  radius: number;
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

export const STATION_CONSOLE_POS = new THREE.Vector3(-2.6, HAVEN_BASE_Y, -85.6);
export const STATION_SEEDLING_POS = new THREE.Vector3(-4.6, HAVEN_BASE_Y, -89.6);
export const STATION_PLANT_BED_POS = new THREE.Vector3(0.0, HAVEN_BASE_Y, -90.2);
export const STATION_WATERING_POS = new THREE.Vector3(4.6, HAVEN_BASE_Y, -89.6);
export const STATION_ENV_PANEL_POS = new THREE.Vector3(5.3, HAVEN_BASE_Y, -93.8);
export const INTERIOR_AIRLOCK_POS = new THREE.Vector3(0.0, HAVEN_BASE_Y, -82.3);
export const HEAVENS_GARDEN_MOUND_POS = new THREE.Vector3(-1.45, HAVEN_BASE_Y, -102.55);
export const OBSERVATION_BENCH_POS = new THREE.Vector3(2.45, HAVEN_BASE_Y, -103.55);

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
  bgGrad.addColorStop(0, '#f7f1e3');
  bgGrad.addColorStop(0.5, '#f4ebd7');
  bgGrad.addColorStop(1, '#ede0c6');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 1360);

  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180, 158, 124, 0.06)' : 'rgba(255, 255, 255, 0.09)';
    ctx.fillRect(Math.random() * 1024, Math.random() * 1360, 2 + Math.random() * 6, 1.5);
  }

  const hCrease = ctx.createLinearGradient(0, 650, 0, 710);
  hCrease.addColorStop(0, 'rgba(130, 108, 82, 0.0)');
  hCrease.addColorStop(0.5, 'rgba(130, 108, 82, 0.14)');
  hCrease.addColorStop(1, 'rgba(130, 108, 82, 0.0)');
  ctx.fillStyle = hCrease;
  ctx.fillRect(0, 650, 1024, 60);

  const vCrease = ctx.createLinearGradient(485, 0, 539, 0);
  vCrease.addColorStop(0, 'rgba(130, 108, 82, 0.0)');
  vCrease.addColorStop(0.5, 'rgba(130, 108, 82, 0.12)');
  vCrease.addColorStop(1, 'rgba(130, 108, 82, 0.0)');
  ctx.fillStyle = vCrease;
  ctx.fillRect(485, 0, 54, 1360);

  ctx.strokeStyle = 'rgba(148, 122, 92, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, 912, 1248);

  const totalH = lines.reduce((acc, l) => acc + (l.isSpacer ? lineH * 0.62 : lineH), 0);
  ctx.fillStyle = isError ? '#7a2e2e' : '#31261e';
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
    ctx.fillStyle = 'rgba(95, 76, 58, 0.68)';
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

  // Lighting & Atmosphere (controlled smoothly for spotlight letter & memories)
  private readonly sanctuaryWarmLight: THREE.PointLight;
  private readonly centralGrowSpot: THREE.SpotLight;
  private readonly gardenWarmLights: THREE.PointLight[] = [];
  private gardenHeroSpot: THREE.SpotLight | null = null;
  private readonly growEmitterMat: THREE.MeshBasicMaterial;
  private readonly condensationMat: THREE.MeshPhysicalMaterial;
  private readonly letterSpotlight: THREE.SpotLight;
  private readonly memoryGlowMat: THREE.MeshBasicMaterial;
  private readonly memoryGlowSphere: THREE.Mesh;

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

  // Real-time pouring stream & droplets
  private readonly waterStreamGroup = new THREE.Group();
  private readonly streamArcMesh: THREE.Mesh;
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
  private readonly heroRose: AnimatedRoseRig;
  private readonly heroRoseContainer = new THREE.Group();
  private readonly heroPollenPoints: THREE.Points;
  private readonly heroPollenBase: Float32Array;
  private readonly detachedPetals: DetachedPetal[] = [];
  private petalsDetached = false;
  private heroTouchVel = 0;
  private heroTouchAngle = 0;
  private heroReplantedInGarden = false;

  // Physical 3D Hinged Folded Letter
  private readonly letterRoot = new THREE.Group();
  private readonly letterLeftFlapPivot = new THREE.Group();
  private readonly letterRightFlapPivot = new THREE.Group();
  private readonly letterTopFlapPivot = new THREE.Group();
  private readonly letterBottomFlapPivot = new THREE.Group();
  private readonly letterPaperMat: THREE.MeshStandardMaterial;
  private letterPageTextures: THREE.CanvasTexture[] = [];
  private letterPageTexts: string[] = [''];
  private currentLetterPage = 0;

  private readonly pollenPoints: THREE.Points;
  private readonly pollenBasePos: Float32Array;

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

    const northDeckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(6.4, 6.4, 0.2, 32),
      floorMat
    );
    northDeckMesh.position.set(0, floorY - 0.085, -100.6);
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
      new THREE.RingGeometry(2.3, 5.2, 42),
      new THREE.MeshStandardMaterial({
        color: 0xbfc8d2,
        roughness: 0.65,
        metalness: 0.15,
      })
    );
    ringPath.rotation.x = -Math.PI / 2;
    ringPath.position.set(GREENHOUSE_CENTER_X, floorY + 0.025, GREENHOUSE_CENTER_Z);
    this.rootGroup.add(ringPath);

    // 2. Interior Lighting & Controlled Spotlight for Letter Reading
    this.sanctuaryWarmLight = new THREE.PointLight(0xfff1d6, 2.0, 26);
    this.sanctuaryWarmLight.position.set(GREENHOUSE_CENTER_X, floorY + 5.6, GREENHOUSE_CENTER_Z);
    this.rootGroup.add(this.sanctuaryWarmLight);

    this.centralGrowSpot = new THREE.SpotLight(0xfff0d8, 3.2, 16, Math.PI * 0.28, 0.55);
    this.centralGrowSpot.position.set(0, floorY + 5.2, -90.2);
    this.centralGrowSpot.target.position.copy(STATION_PLANT_BED_POS);
    this.rootGroup.add(this.centralGrowSpot, this.centralGrowSpot.target);

    // Focused spotlight that tracks the physical 3D letter + EVA hands
    this.letterSpotlight = new THREE.SpotLight(0xfff5e4, 0, 8, Math.PI * 0.2, 0.68, 1.8);
    this.letterSpotlight.castShadow = !isSoftwareGl;
    this.rootGroup.add(this.letterSpotlight, this.letterSpotlight.target);

    // Subtle soft translucent atmosphere sphere for memory transitions (never jarring or black)
    this.memoryGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffd7ba,
      transparent: true,
      opacity: 0,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.memoryGlowSphere = new THREE.Mesh(new THREE.SphereGeometry(8.2, 18, 12), this.memoryGlowMat);
    this.memoryGlowSphere.position.set(0, floorY + 2.5, GREENHOUSE_CENTER_Z - 3.5);
    this.rootGroup.add(this.memoryGlowSphere);

    // Physical overhead grow-light ring
    const growRingGroup = new THREE.Group();
    growRingGroup.position.set(GREENHOUSE_CENTER_X, floorY + 4.85, GREENHOUSE_CENTER_Z - 0.2);
    const growHousing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.1, 10, 36), trimMetalMat);
    growHousing.rotation.x = Math.PI / 2;
    growRingGroup.add(growHousing);

    this.growEmitterMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });
    const growEmitter = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.055, 8, 36), this.growEmitterMat);
    growEmitter.rotation.x = Math.PI / 2;
    growEmitter.position.y = -0.06;
    growRingGroup.add(growEmitter);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.6, 6), trimMetalMat);
      rod.position.set(Math.cos(a) * 2.15, 1.8, Math.sin(a) * 2.15);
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
    const condensationDome = new THREE.Mesh(
      new THREE.SphereGeometry(GREENHOUSE_DOME_RADIUS - 0.3, 24, 14, 0, Math.PI * 2, 0.12, Math.PI * 0.35),
      this.condensationMat
    );
    condensationDome.position.set(GREENHOUSE_CENTER_X, floorY + 1.0, GREENHOUSE_CENTER_Z);
    this.rootGroup.add(condensationDome);

    // 3. Ventilation Ducts + Rotating Fans
    [-7.1, 7.1].forEach((vx, idx) => {
      const ductGroup = new THREE.Group();
      ductGroup.position.set(vx, floorY + 2.3, GREENHOUSE_CENTER_Z - 3.2);
      ductGroup.rotation.y = idx === 0 ? 0.55 : -0.55;

      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 16), trimMetalMat);
      housing.rotation.x = Math.PI / 2;
      ductGroup.add(housing);

      const fanPivot = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.02), whitePanelMat);
        blade.position.y = 0.18;
        const wrap = new THREE.Group();
        wrap.rotation.z = (b / 4) * Math.PI * 2;
        wrap.add(blade);
        fanPivot.add(wrap);
      }
      fanPivot.position.z = 0.22;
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
    this.colliders.push({ x: STATION_ENV_PANEL_POS.x, z: STATION_ENV_PANEL_POS.z, radius: 1.45 });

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
    this.colliders.push({ x: STATION_CONSOLE_POS.x, z: STATION_CONSOLE_POS.z, radius: 1.05 });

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
    this.colliders.push({ x: STATION_SEEDLING_POS.x, z: STATION_SEEDLING_POS.z, radius: 1.4 });

    // 7. STATION 3 — Central Raised Planting Bed & Hero Pink Rose
    this.bedGroup.position.copy(STATION_PLANT_BED_POS);
    this.rootGroup.add(this.bedGroup);

    const bedWall = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.62, 0.78, 32), whitePanelMat);
    bedWall.position.y = 0.39;
    this.bedGroup.add(bedWall);

    const bedRim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.075, 10, 36), trimMetalMat);
    bedRim.rotation.x = Math.PI / 2;
    bedRim.position.y = 0.78;
    this.bedGroup.add(bedRim);

    const bedAccent = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.028, 8, 36), innerRingMat);
    bedAccent.rotation.x = Math.PI / 2;
    bedAccent.position.y = 0.45;
    this.bedGroup.add(bedAccent);

    const moundGeo = new THREE.SphereGeometry(1.44, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.28);
    const mPos = moundGeo.attributes.position;
    this.soilBasePositions = new Float32Array(mPos.count * 3);
    for (let i = 0; i < mPos.count; i++) {
      const vx = mPos.getX(i);
      const vy = mPos.getY(i);
      const vz = mPos.getZ(i);
      const r = Math.hypot(vx, vz);
      const bump = Math.sin(vx * 5.2) * Math.cos(vz * 4.8) * 0.025 + Math.sin(r * 9.0) * 0.012;
      const flatY = (vy - 0.92) * 0.42 + bump;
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
    this.wetPatchMesh = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), this.wetPatchMat);
    this.wetPatchMesh.rotation.x = -Math.PI / 2;
    this.wetPatchMesh.position.y = 0.875;
    this.bedGroup.add(this.wetPatchMesh);

    this.plantedSeedlingGroup = buildSpeciesSeedlingMesh('pink_rose', false);
    this.plantedSeedlingGroup.position.set(0, 0.84, 0);
    this.plantedSeedlingGroup.visible = false;
    this.bedGroup.add(this.plantedSeedlingGroup);

    this.heroRose = createAnimatedRoseRig(this.roseShared, 1, 1.05, 0.45);
    this.heroRoseContainer.position.set(0, 0.84, 0);
    this.heroRoseContainer.scale.setScalar(1.22);
    this.heroRoseContainer.visible = false;
    this.heroRoseContainer.add(this.heroRose.root);
    this.bedGroup.add(this.heroRoseContainer);

    const hpCount = 48;
    const hpPos = new Float32Array(hpCount * 3);
    this.heroPollenBase = new Float32Array(hpCount * 3);
    for (let i = 0; i < hpCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.18 + Math.random() * 0.65;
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

    // Physical 3D Hinged Folded Letter
    const initTex = createPaperPageTexture([{ text: '', isSpacer: false }], 36, 52, 0, 1, false);
    this.letterPageTextures = [initTex];
    this.letterPaperMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: initTex,
      roughness: 0.82,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    this.buildPhysical3DLetter();
    this.letterRoot.visible = false;
    this.rootGroup.add(this.letterRoot);

    this.colliders.push({ x: STATION_PLANT_BED_POS.x, z: STATION_PLANT_BED_POS.z, radius: 2.05 });

    // 8. Secondary Botanical Beds for the other 4 species (Ivory, Lavender, Peach-Gold, Leafy Ornamental)
    const secondarySpecs: { sp: PlantSpeciesId; x: number; z: number }[] = [
      { sp: 'ivory_blossom', x: -6.1, z: -93.4 },
      { sp: 'lavender_bell', x: -6.1, z: -86.0 },
      { sp: 'peach_golden', x: 6.1, z: -86.0 },
      { sp: 'leafy_ornamental', x: 3.1, z: -94.6 },
    ];
    secondarySpecs.forEach(({ sp, x, z }) => {
      const containerGroup = new THREE.Group();
      containerGroup.position.set(x, floorY, z);
      this.rootGroup.add(containerGroup);

      const rotatableGroup = new THREE.Group();
      containerGroup.add(rotatableGroup);

      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.56, 0.64, 22), whitePanelMat);
      pot.position.y = 0.32;
      rotatableGroup.add(pot);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 8, 24), trimMetalMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.64;
      rotatableGroup.add(rim);

      const sSoilMat = new THREE.MeshStandardMaterial({
        color: 0x453123,
        map: this.soilTex,
        roughness: 0.94,
      });
      const soilDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 20), sSoilMat);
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
      this.colliders.push({ x, z, radius: 1.1 });
    });

    // 9. Real-time Water Stream + Droplets Pool
    this.rootGroup.add(this.waterStreamGroup);
    const arcGeo = new THREE.CylinderGeometry(0.012, 0.018, 1, 8);
    this.streamArcMesh = new THREE.Mesh(arcGeo, this.dropletMat);
    this.streamArcMesh.visible = false;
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
    this.colliders.push({ x: STATION_WATERING_POS.x, z: STATION_WATERING_POS.z, radius: 1.35 });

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
    const pCount = 120;
    const pPos = new Float32Array(pCount * 3);
    this.pollenBasePos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.0 + Math.random() * 8.0;
      const x = GREENHOUSE_CENTER_X + Math.cos(a) * r;
      const y = floorY + 0.5 + Math.random() * 4.5;
      const z = GREENHOUSE_CENTER_Z - 3.5 + Math.sin(a) * r;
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

    this.loadRuntimeContent();
  }

  private buildHeavensGardenAndObservationArea(
    floorY: number,
    trimMetalMat: THREE.MeshStandardMaterial
  ) {
    const gardenGroup = new THREE.Group();
    gardenGroup.name = 'heavens_garden_conservatory';
    this.rootGroup.add(gardenGroup);

    const apseCenterX = 0;
    const apseCenterZ = -100.6;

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
      emissiveIntensity: 0.58,
      roughness: 0.35,
    });
    const pathCurbGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffdca4,
      emissive: 0xf4b266,
      emissiveIntensity: 0.48,
      roughness: 0.4,
    });

    // =========================================================================
    // 1. ARCHITECTURAL 3-BAY VERTICAL GARDEN WALL (NW-North Focal Sanctuary)
    // =========================================================================
    const wallRadius = 4.55;
    const bayAngles = [0.588, 1.065, 1.542]; // NW -> NNW -> N
    const bayWidth = 1.96;
    const bayHeight = 3.14;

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

      // 3 Horizontal Architectural Dark Wood Panel Tiers (with shadow gaps + relief slats)
      const tierSpecs = [
        { y: 1.04, h: 0.72 }, // Lower wall tier (above base flower bed transition)
        { y: 1.82, h: 0.76 }, // Middle wall tier
        { y: 2.63, h: 0.78 }, // Upper wall tier
      ];
      tierSpecs.forEach((ts, tIdx) => {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(bayWidth - 0.08, ts.h, 0.055),
          darkWoodMat
        );
        panel.position.set(0, ts.y, 0.025);
        bay.add(panel);

        // Individual sculpted relief battens to add real depth across dark wood
        for (let b = -3; b <= 3; b++) {
          const batten = new THREE.Mesh(
            new THREE.BoxGeometry(0.042, ts.h - 0.03, 0.022),
            darkWoodMat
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

      // Real warm Three.js illumination pool aligned with each bay's recessed lights
      const bayLight = new THREE.PointLight(
        bayIdx === 1 ? 0xffdfb4 : 0xffcfa0,
        bayIdx === 1 ? 1.75 : 1.45,
        7.4,
        1.75
      );
      bayLight.position.set(0, 2.35, 0.78);
      bay.add(bayLight);
      this.gardenWarmLights.push(bayLight);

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
        }
      });
    });

    // =========================================================================
    // 2. DENSE MULTI-TIER BASE FLOWER BED & RETAINING STONE CURB
    // =========================================================================
    // Curved segmented raised flower bed wrapping along the base of the 3-bay wall
    const curbSegments = 16;
    const curbOuterR = 3.16;
    const curbInnerR = 4.42;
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
    for (let m = 0; m < 14; m++) {
      const ma = THREE.MathUtils.lerp(curbStartA + 0.04, curbEndA - 0.04, m / 13);
      const mr = 3.38 + (m % 3) * 0.35;
      const mp = wallPosAt(ma, mr);
      const mossMound = new THREE.Mesh(
        new THREE.SphereGeometry(0.26 + (m % 2) * 0.08, 10, 7),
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
        // Intentional natural gaps so soil & moss peek through organically
        if (tier !== 'low' && i % 7 === 4) continue;
        const r = THREE.MathUtils.lerp(rMin, rMax, ((i * 19) % 11) / 10);
        const pos = wallPosAt(alpha, r);
        const distToHeroMound = Math.hypot(
          pos.x - HEAVENS_GARDEN_MOUND_POS.x,
          pos.z - HEAVENS_GARDEN_MOUND_POS.z
        );
        if (distToHeroMound < 0.92) continue;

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
      }
    };

    addBedTierCluster('tall', 18, 4.02, 4.24, 11);
    addBedTierCluster('medium', 22, 3.55, 3.92, 53);
    addBedTierCluster('low', 24, 3.22, 3.48, 97);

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

    // Dedicated warm sanctuary spotlight illuminating the focal Hero Rose planter from above
    this.gardenHeroSpot = new THREE.SpotLight(0xffe1be, 1.8, 7.5, Math.PI * 0.24, 0.65, 1.5);
    this.gardenHeroSpot.position.set(
      HEAVENS_GARDEN_MOUND_POS.x - 0.55,
      floorY + 3.05,
      HEAVENS_GARDEN_MOUND_POS.z - 1.15
    );
    this.gardenHeroSpot.target.position.copy(HEAVENS_GARDEN_MOUND_POS).add(new THREE.Vector3(0, 0.45, 0));
    gardenGroup.add(this.gardenHeroSpot, this.gardenHeroSpot.target);

    // Smooth curved colliders along the flower bed & vertical wall so the player stays gracefully on the plaza
    for (let c = 0; c < 7; c++) {
      const ca = THREE.MathUtils.lerp(0.32, 1.82, c / 6);
      const cp = wallPosAt(ca, 3.82);
      this.colliders.push({ x: cp.x, z: cp.z, radius: 1.05 });
    }
    this.colliders.push({
      x: HEAVENS_GARDEN_MOUND_POS.x,
      z: HEAVENS_GARDEN_MOUND_POS.z,
      radius: 1.12,
    });

    // =========================================================================
    // 4. TEXTURED NATURAL STONE STEPPING-STONE PATHWAY + LOW WARM PATH LIGHTS
    // =========================================================================
    const pathwayStones: { x: number; z: number; sx: number; sz: number; rot: number }[] = [
      { x: -0.1, z: -94.8, sx: 0.62, sz: 0.44, rot: 0.14 },
      { x: 0.25, z: -95.95, sx: 0.56, sz: 0.42, rot: -0.22 },
      { x: -0.15, z: -97.1, sx: 0.64, sz: 0.45, rot: 0.18 },
      { x: 0.2, z: -98.25, sx: 0.58, sz: 0.43, rot: -0.15 },
      { x: -0.2, z: -99.4, sx: 0.65, sz: 0.48, rot: 0.28 },
      // Branch left toward Vertical Garden Wall & Hero Rose Planter
      { x: -0.68, z: -100.55, sx: 0.58, sz: 0.46, rot: 0.48 },
      { x: -0.82, z: -101.6, sx: 0.54, sz: 0.44, rot: 0.62 },
      // Branch right toward Panoramic Space Observation Window & Bench
      { x: 0.85, z: -100.45, sx: 0.56, sz: 0.44, rot: -0.45 },
      { x: 1.48, z: -101.45, sx: 0.6, sz: 0.45, rot: -0.35 },
      { x: 1.98, z: -102.45, sx: 0.58, sz: 0.46, rot: -0.42 },
    ];

    pathwayStones.forEach((st, idx) => {
      const stoneGroup = new THREE.Group();
      stoneGroup.position.set(st.x, floorY + 0.035, st.z);
      stoneGroup.rotation.y = st.rot;

      // Subtle recessed dark mineral gravel border collar
      const bed = new THREE.Mesh(
        new THREE.CylinderGeometry(1.06, 1.12, 0.03, 9),
        darkSlateMat
      );
      bed.scale.set(st.sx, 1, st.sz);
      bed.position.y = -0.01;
      stoneGroup.add(bed);

      // Textured stepped natural flagstone slab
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
      [-0.78, -96.5],
      [0.82, -97.6],
      [-1.12, -99.8],
      [1.35, -100.1],
      [-0.12, -101.9],
      [2.55, -102.0],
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
    const basinPos = { x: -3.45, z: -100.15 };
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
    this.colliders.push({ x: basinPos.x, z: basinPos.z, radius: 1.0 });

    // Flanking species clusters along the sunny NE perimeter near the panoramic glass
    const windowFlankDefs: { sp: PlantSpeciesId; x: number; z: number; scale: number }[] = [
      { sp: 'ivory_blossom', x: 3.65, z: -99.8, scale: 0.96 },
      { sp: 'lavender_bell', x: 4.15, z: -101.2, scale: 1.05 },
      { sp: 'peach_golden', x: 3.85, z: -102.7, scale: 0.98 },
      { sp: 'leafy_ornamental', x: 1.65, z: -105.05, scale: 0.92 },
    ];
    windowFlankDefs.forEach(({ sp, x, z, scale }) => {
      const potBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.22, 14), darkSlateMat);
      potBase.position.set(x, floorY + 0.11, z);
      gardenGroup.add(potBase);

      const rig = createSpeciesPlantRig(sp, this.roseShared);
      rig.setGrowthProgress(1.0);
      rig.root.position.set(x, floorY + 0.2, z);
      rig.root.scale.setScalar(scale);
      gardenGroup.add(rig.root);
      this.gardenPlants.push(rig);
    });

    // Panoramic Observation Bench overlooking Deep Space & Peripheral Vertical Wall
    const benchGroup = new THREE.Group();
    benchGroup.position.copy(OBSERVATION_BENCH_POS);
    benchGroup.rotation.y = -0.45;
    gardenGroup.add(benchGroup);

    const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.09, 0.56), cedarMat);
    benchSeat.position.y = 0.46;
    benchGroup.add(benchSeat);
    [-0.82, 0.82].forEach((bx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.46), trimMetalMat);
      leg.position.set(bx, 0.22, 0);
      benchGroup.add(leg);
    });
    this.colliders.push({ x: OBSERVATION_BENCH_POS.x, z: OBSERVATION_BENCH_POS.z, radius: 1.1 });

    // Panoramic Window Sill Rail framing the entire North glass conservatory edge (z <= -100.6)
    const railCurve = new THREE.TorusGeometry(6.15, 0.055, 8, 28, Math.PI * 0.9);
    const windowRail = new THREE.Mesh(railCurve, trimMetalMat);
    windowRail.rotation.z = Math.PI * 0.05;
    windowRail.rotation.x = -Math.PI / 2;
    windowRail.position.set(0, floorY + 0.92, apseCenterZ);
    gardenGroup.add(windowRail);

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
      this.rebuildLetterTextures();
    }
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

    // Place 4 curved raised beds along E/W flanks, keeping North conservatory path (angle PI) wide open!
    const bedAngles = [0.76, 1.54, 4.74, 5.52];
    bedAngles.forEach((a, idx) => {
      const r = 7.6;
      const bx = GREENHOUSE_CENTER_X + Math.sin(a) * r;
      const bz = GREENHOUSE_CENTER_Z + Math.cos(a) * r;

      const pGroup = new THREE.Group();
      pGroup.position.set(bx, floorY, bz);
      pGroup.rotation.y = a;

      const box = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.58, 1.15), whitePanelMat);
      box.position.y = 0.29;
      pGroup.add(box);

      const soil = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 0.92), planterSoilMat);
      soil.position.y = 0.58;
      pGroup.add(soil);

      for (let s = 0; s < 5; s++) {
        const shrub = new THREE.Group();
        shrub.position.set(-0.8 + s * 0.4, 0.61, s % 2 === 0 ? 0.14 : -0.14);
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
      this.colliders.push({ x: bx, z: bz, radius: 1.3 });
    });

    const vineAngles = [0.95, 2.05, 4.23, 5.3];
    vineAngles.forEach((a, idx) => {
      const r = 8.4;
      const vx = GREENHOUSE_CENTER_X + Math.sin(a) * r;
      const vz = GREENHOUSE_CENTER_Z + Math.cos(a) * r;
      const vine = new THREE.Group();
      vine.position.set(vx, floorY + 3.4, vz);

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
        const r = 7.6;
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
          [-4.45, -99.8],
          [4.55, -100.5],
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

  private buildPhysical3DLetter() {
    const centerGeo = new THREE.BoxGeometry(0.22, 0.28, 0.004);
    const centerMesh = new THREE.Mesh(centerGeo, this.letterPaperMat);
    this.letterRoot.add(centerMesh);

    const leftGeo = new THREE.BoxGeometry(0.11, 0.28, 0.0038);
    leftGeo.translate(-0.055, 0, 0);
    const leftPanel = new THREE.Mesh(leftGeo, this.letterPaperMat);
    this.letterLeftFlapPivot.position.set(-0.11, 0, 0);
    this.letterLeftFlapPivot.add(leftPanel);
    this.letterRoot.add(this.letterLeftFlapPivot);

    const rightGeo = new THREE.BoxGeometry(0.11, 0.28, 0.0038);
    rightGeo.translate(0.055, 0, 0);
    const rightPanel = new THREE.Mesh(rightGeo, this.letterPaperMat);
    this.letterRightFlapPivot.position.set(0.11, 0, 0);
    this.letterRightFlapPivot.add(rightPanel);
    this.letterRoot.add(this.letterRightFlapPivot);

    const topGeo = new THREE.BoxGeometry(0.22, 0.14, 0.0036);
    topGeo.translate(0, 0.07, 0);
    const topPanel = new THREE.Mesh(topGeo, this.letterPaperMat);
    this.letterTopFlapPivot.position.set(0, 0.14, 0);
    this.letterTopFlapPivot.add(topPanel);
    this.letterRoot.add(this.letterTopFlapPivot);

    const bottomGeo = new THREE.BoxGeometry(0.22, 0.14, 0.0036);
    bottomGeo.translate(0, -0.07, 0);
    const bottomPanel = new THREE.Mesh(bottomGeo, this.letterPaperMat);
    this.letterBottomFlapPivot.position.set(0, -0.14, 0);
    this.letterBottomFlapPivot.add(bottomPanel);
    this.letterRoot.add(this.letterBottomFlapPivot);

    const sheetGeo = new THREE.BoxGeometry(0.42, 0.54, 0.0035);
    const sheetMesh = new THREE.Mesh(sheetGeo, this.letterPaperMat);
    sheetMesh.name = 'full_letter_sheet';
    sheetMesh.position.z = 0.003;
    this.letterRoot.add(sheetMesh);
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
    if (this.bloomProgress > 0.02) {
      this.heroRoseContainer.visible = true;
      this.plantedSeedlingGroup.visible = this.bloomProgress < 0.25;
      this.plantedSeedlingGroup.scale.setScalar(Math.max(0.01, 1 - this.bloomProgress * 4));
      this.heroRose.setBloomProgress(this.bloomProgress);
    }
  }

  public triggerHeroFlowerTouch(dir = 1) {
    this.heroTouchVel = dir * 0.36;
  }

  public triggerPetalFallAndLetterReveal() {
    if (!this.petalsDetached) {
      this.petalsDetached = true;
      const slots = this.heroRose.petalSlots;
      for (let i = Math.floor(slots.length * 0.45); i < slots.length; i++) {
        slots[i].mesh.visible = false;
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
      this.heroRoseContainer.scale.setScalar(1.24);
      this.heroRose.setBloomProgress(1.0);
      // Restore full petals softly as it settles permanently into Heaven's Garden
      this.heroRose.petalSlots.forEach((s) => {
        s.mesh.visible = true;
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
      _pMid.copy(spoutWorldPos).lerp(_pTargetSoil, 0.5);
      const len = spoutWorldPos.distanceTo(_pTargetSoil);
      this.streamArcMesh.visible = true;
      this.streamArcMesh.position.copy(_pMid);
      this.streamArcMesh.scale.set(1, len, 1);
      _pDir.copy(_pTargetSoil).sub(spoutWorldPos).normalize();
      this.streamArcMesh.quaternion.setFromUnitVectors(_pUp, _pDir);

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

    // Rose core world coordinates
    _letterCore.set(STATION_PLANT_BED_POS.x, STATION_PLANT_BED_POS.y + 2.08, STATION_PLANT_BED_POS.z);
    _letterCamFront.set(0, -0.02, -0.66).applyMatrix4(camera.matrixWorld);
    _letterCore.lerp(_letterCamFront, this.letterRevealProgress);

    this.letterRoot.position.copy(_letterCore);
    this.letterRoot.lookAt(camera.position);
    this.letterRoot.scale.setScalar(THREE.MathUtils.lerp(0.28, 1.0, this.letterRevealProgress));

    // Sequential deliberate fold phases (Top -> Bottom -> Left -> Right)
    const topP = THREE.MathUtils.smoothstep(this.letterUnfoldProgress, 0.0, 0.45);
    const botP = THREE.MathUtils.smoothstep(this.letterUnfoldProgress, 0.18, 0.62);
    const leftP = THREE.MathUtils.smoothstep(this.letterUnfoldProgress, 0.42, 0.85);
    const rightP = THREE.MathUtils.smoothstep(this.letterUnfoldProgress, 0.56, 1.0);

    this.letterTopFlapPivot.rotation.x = (1 - topP) * Math.PI * 0.92;
    this.letterBottomFlapPivot.rotation.x = -(1 - botP) * Math.PI * 0.92;
    this.letterLeftFlapPivot.rotation.y = (1 - leftP) * Math.PI * 0.92;
    this.letterRightFlapPivot.rotation.y = -(1 - rightP) * Math.PI * 0.92;

    const fullSheet = this.letterRoot.getObjectByName('full_letter_sheet');
    if (fullSheet) {
      fullSheet.visible = this.letterUnfoldProgress > 0.82;
    }

    // Track focused SpotLight from just above/behind camera shoulder directly onto the paper
    _spotTargetPos.set(0.18, 0.42, -0.18).applyMatrix4(camera.matrixWorld);
    this.letterSpotlight.position.copy(_spotTargetPos);
    this.letterSpotlight.target.position.copy(this.letterRoot.position);
    this.letterSpotlight.target.updateMatrixWorld();
    const memorySoften = 1 - this.memoryBlendAlpha * 0.25;
    this.letterSpotlight.intensity = 4.6 * this.spotlightIntensityFactor * memorySoften;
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

    // Grow light & atmospheric dome balance (dims softly during Spotlight Letter, warms during Memories & Heaven's Garden)
    const dimMult = 1 - this.spotlightIntensityFactor * 0.72;
    const growStrength = env.growLightLevel * dimMult;
    this.sanctuaryWarmLight.intensity = (1.95 + this.gardenWarmBoost * 0.35) * dimMult * env.growLightLevel;
    this.centralGrowSpot.intensity = 3.1 * growStrength;
    this.growEmitterMat.color.setRGB(
      growStrength > 0.3 ? 1.0 : 0.42,
      growStrength > 0.3 ? 0.95 : 0.4,
      growStrength > 0.3 ? 0.83 : 0.36
    );
    this.gardenWarmLights.forEach((gl, i) => {
      const base = i === 1 ? 1.75 : 1.45;
      gl.intensity = (base + this.gardenWarmBoost * 0.72) * dimMult * Math.max(0.55, env.growLightLevel * 0.9);
    });
    if (this.gardenHeroSpot) {
      this.gardenHeroSpot.intensity = (1.6 + this.gardenWarmBoost * 1.15) * dimMult;
    }

    // Subtle warm dreamlike recollection haze sphere during memory flashbacks
    this.memoryGlowMat.opacity = this.memoryBlendAlpha * 0.12;

    // Desk selector gentle pulse
    this.deskSelectorRing.rotation.z = elapsed * 0.6;

    // Foliage gentle airflow sway
    const windStrength = env.ventilationOn ? 1.0 : 0.25;
    this.swayFoliage.forEach((item) => {
      item.obj.rotation.z = Math.sin(elapsed * 1.4 + item.phase) * item.amp * windStrength;
    });

    // Secondary beds staged growth & touch sway
    for (let i = 0; i < this.secondaryBeds.length; i++) {
      const sb = this.secondaryBeds[i];
      if (sb.planted && sb.watered && sb.growth < 1) {
        sb.growth = Math.min(1, sb.growth + delta * 0.24);
        sb.seedlingMesh.visible = sb.growth < 0.22;
        sb.plantRig.root.visible = sb.growth >= 0.18;
        sb.plantRig.setGrowthProgress(sb.growth);
      }
      if (sb.plantRig.root.visible) {
        sb.plantRig.update(delta, elapsed, windStrength);
      }
      sb.soilMat.color.setRGB(
        THREE.MathUtils.lerp(0.28, 0.15, sb.moisture),
        THREE.MathUtils.lerp(0.2, 0.1, sb.moisture),
        THREE.MathUtils.lerp(0.14, 0.07, sb.moisture)
      );
      sb.soilMat.roughness = THREE.MathUtils.lerp(0.95, 0.52, sb.moisture);
    }

    // Heaven's Garden permanent plants + vertical garden wall foliage gentle breeze & water ripple
    for (let i = 0; i < this.gardenPlants.length; i++) {
      this.gardenPlants[i].update(delta, elapsed + i * 0.5, windStrength);
    }
    for (let i = 0; i < this.verticalGardenClusters.length; i++) {
      this.verticalGardenClusters[i].update(elapsed, windStrength);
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

  public resolveInteriorCollision(pos: THREE.Vector3) {
    // Player can walk throughout main circular dome (r <= 8.3) AND seamlessly through north archway into Heaven's Garden / Panoramic Window (-106.0)
    const dx = pos.x - GREENHOUSE_CENTER_X;
    const dz = pos.z - GREENHOUSE_CENTER_Z;
    const distMain = Math.hypot(dx, dz);

    const inExitCorridor = Math.abs(pos.x) < 1.05 && pos.z > -83.8 && pos.z <= -81.8;
    const inNorthConservatory = pos.z < -95.2;

    if (inNorthConservatory) {
      // Constrain cleanly inside northern observation apse semicircle centered at (0, -100.6) radius 5.5
      const apseDx = pos.x;
      const apseDz = pos.z - -100.6;
      const apseDist = Math.hypot(apseDx, apseDz);
      if (apseDist > 5.35) {
        const a = Math.atan2(apseDz, apseDx);
        pos.x = Math.cos(a) * 5.35;
        pos.z = -100.6 + Math.sin(a) * 5.35;
      }
    } else if (!inExitCorridor && distMain > 8.1) {
      // Allow crossing into north conservatory through wide 5.2m north portal
      const inNorthPortal = pos.z < GREENHOUSE_CENTER_Z && Math.abs(pos.x) < 3.6;
      if (!inNorthPortal) {
        const a = Math.atan2(dz, dx);
        pos.x = GREENHOUSE_CENTER_X + Math.cos(a) * 8.1;
        pos.z = GREENHOUSE_CENTER_Z + Math.sin(a) * 8.1;
      }
    }

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const cx = pos.x - c.x;
      const cz = pos.z - c.z;
      const d = Math.hypot(cx, cz);
      if (d < c.radius && d > 0.0001) {
        const push = (c.radius - d) / d;
        pos.x += cx * push;
        pos.z += cz * push;
      }
    }

    // Gentle push-out from autonomous robot body so player never clips through it
    const rdx = pos.x - this.robot.position.x;
    const rdz = pos.z - this.robot.position.z;
    const rd = Math.hypot(rdx, rdz);
    if (rd < 0.65 && rd > 0.001) {
      const push = (0.65 - rd) / rd;
      pos.x += rdx * push;
      pos.z += rdz * push;
    }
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
    this.letterPageTextures.forEach((t) => t.dispose());
    this.dropletGeo.dispose();
    this.dropletMat.dispose();
    this.robot.dispose();
    disposeVerticalGardenResources(this.verticalGardenRes);
    disposeRoseSharedResources(this.roseShared);
    disposeObject3DTree(this.rootGroup);
  }
}
