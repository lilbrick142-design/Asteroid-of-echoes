import * as THREE from 'three';
import { SongItem } from '../types';
import {
  ExperienceFrameState,
  ExperiencePromptInfo,
  ExperienceSceneHandles,
  ISongExperience,
} from './types';
import { assetManager } from '../services/assetManager';
import { qualitySettings } from '../services/qualitySettings';
import { audioEngine } from '../services/audioEngine';
import { evaluateIslandSurfaceY } from '../level1/IslandTerrain';
import {
  AnimatedRoseRig,
  createAnimatedRoseRig,
  createRoseSharedResources,
  createSculptedPetalGeometry,
  createSimplifiedRoseGeometry,
  createSoftGlowTexture,
  disposeObject3DTree,
  disposeRoseSharedResources,
  RoseSharedResources,
} from './utils/proceduralShapes';
import {
  CelestialWindField,
  deterministicUnitHash,
  WindSample,
} from './CelestialWindField';

// Pre-allocated math helpers for zero-GC update loop
const _tmpMatrix = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _wind: WindSample = { x: 0, y: 0, z: 0, gust: 0 };

// Refined celestial midnight-indigo + soft rose-gold twilight palette
// (preserves Asteroid of Echoes cosmic identity instead of washing everything pink)
const _warmFog = new THREE.Color(0x110c24);
const _warmSun = new THREE.Color(0xffe0be);
const _warmAmbient = new THREE.Color(0x281e3b);
const _warmHemiSky = new THREE.Color(0xdcc2e0);
const _warmHemiGround = new THREE.Color(0x181326);
const _warmCyan = new THREE.Color(0x9bd0ea);
const _warmPink = new THREE.Color(0xe6b58f);
const _gardenIsland = new THREE.Color(0x2e2540);
const _gardenEmissive = new THREE.Color(0x130e21);
const _gardenPath = new THREE.Color(0xa65874);
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();

const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _clickHit = new THREE.Vector3();
const CAMERA_ANGLE_LABELS = ['Free Walk', 'Garden Drift', 'Low Blossom', 'Canopy Overview'] as const;

const PETAL_BOUNDS_R = 26.5;
const PETAL_MAX_Y = 17.5;
const PETAL_MIN_Y = 0.22;

interface GroundRoseEntry {
  rig: AnimatedRoseRig | null;
  rigPoolIdx: number;
  variety: number;
  stemHeight: number;
  x: number;
  z: number;
  baseY: number;
  targetScale: number;
  delay: number;
  bloomDuration: number;
  swayPhase: number;
  stiffness: number;
  tiltX: number;
  tiltZ: number;
  headLagX: number;
  headLagZ: number;
  chimePlayed: boolean;
  bloomBonus: number;
  currentBloom: number;
  rippleEnergy: number;
  rippleVel: number;
  isRare: boolean;
  haloSprite: THREE.Sprite | null;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  isSpiral: boolean;
  originX: number;
  originZ: number;
  angle: number;
  radius: number;
}

interface FloatingIslandEntry {
  group: THREE.Group;
  orbitAngle: number;
  orbitRadius: number;
  orbitSpeed: number;
  baseY: number;
  bobPhase: number;
  roses: AnimatedRoseRig[];
}

interface SkyRoseEntry {
  basePos: THREE.Vector3;
  orbitSpeed: number;
  bobSpeed: number;
  bobAmp: number;
  rotSpeedY: number;
  rotY: number;
  phase: number;
  baseScale: number;
}

interface PetalParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  angVelX: number;
  angVelY: number;
  angVelZ: number;
  baseSpinX: number;
  baseSpinY: number;
  baseSpinZ: number;
  fallSpeed: number;
  driftBiasX: number;
  driftBiasZ: number;
  flutterFreq: number;
  flutterAmp: number;
  drag: number;
  phase: number;
  scaleX: number;
  scaleY: number;
  age: number;
  maxAge: number;
  cycle: number;
}

interface PollenMote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  riseSpeed: number;
  phase: number;
  maxY: number;
  baseR: number;
  baseG: number;
  baseB: number;
  cycle: number;
}

interface WishingComet {
  headGroup: THREE.Group;
  haloMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  trailMesh: THREE.Points;
  trailMat: THREE.PointsMaterial;
  trailPositions: Float32Array;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  cycleOffset: number;
  cycleDuration: number;
  arcHeight: number;
  phase: number;
}

interface WindRibbon {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  positions: Float32Array;
  colors: Float32Array;
  phase: number;
  speed: number;
  lateral: number;
  baseHeight: number;
  length: number;
  width: number;
  tintR: number;
  tintG: number;
  tintB: number;
}

const RIBBON_SEGMENTS = 18;

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) * 0.5;
}

/**
 * Song 1 — "My Love Mine All Mine" (Mitski): Celestial Rose Garden.
 *
 * Driven by a single coherent, deterministic, velocity-integrated CelestialWindField.
 * Zero Math.random() in the per-frame update loop, zero abrupt recycling pops,
 * zero high-frequency trail jitter, frame-rate independent (30/60/120 FPS),
 * and seamless pause/resume continuity.
 */
export class CelestialGardenExperience implements ISongExperience {
  public readonly song: SongItem;
  public readonly rootGroup = new THREE.Group();

  private readonly wind = new CelestialWindField();
  private roseResources: RoseSharedResources | null = null;
  private sharedDriftPetalGeo: THREE.BufferGeometry | null = null;
  private glowSpriteTex: THREE.Texture | null = null;
  private isDisposed = false;

  private groundRoses: GroundRoseEntry[] = [];
  private fullRosePool: AnimatedRoseRig[] = [];
  private farGroundRoseHeads: THREE.InstancedMesh | null = null;
  private farGroundRoseStems: THREE.InstancedMesh | null = null;
  private skyRoseInstanced: THREE.InstancedMesh | null = null;
  private simplifiedRoseGeo: THREE.BufferGeometry | null = null;
  private simplifiedStemGeo: THREE.BufferGeometry | null = null;
  private lodEvalTimer = 0;
  private bloomGlowLight: THREE.PointLight | null = null;
  private bloomLightTargetPos = new THREE.Vector3(0, 2, 0);
  private bloomLightIntensityGoal = 0;

  private floatingIslands: FloatingIslandEntry[] = [];
  private skyRoses: SkyRoseEntry[] = [];
  private smallGlowBlossoms: THREE.InstancedMesh | null = null;
  private glowBlossomData: { x: number; y: number; z: number; phase: number; scale: number; delay: number }[] = [];

  private petalInstanced: THREE.InstancedMesh | null = null;
  private petalsData: PetalParticle[] = [];

  private pollenPoints: THREE.Points | null = null;
  private pollenPosArr: Float32Array | null = null;
  private pollenColArr: Float32Array | null = null;
  private pollenData: PollenMote[] = [];

  private comets: WishingComet[] = [];
  private windRibbons: WindRibbon[] = [];

  // Pooled burst & rare constellation spiral particles (zero per-frame GC)
  private burstPoints: THREE.Points | null = null;
  private burstPosArr: Float32Array | null = null;
  private burstColArr: Float32Array | null = null;
  private burstPool: BurstParticle[] = [];
  private burstCursor = 0;

  private cameraAngleIndex = 0;
  private nearestRoseIdx = -1;
  private nearestRoseDist = Infinity;

  // Reusable LOD scoring buffer (zero per-eval garbage)
  private lodScoreBuf: { idx: number; score: number }[] = [];

  constructor(song: SongItem) {
    this.song = song;
    this.rootGroup.name = 'experience_celestial_garden';
  }

  public enter(handles: ExperienceSceneHandles): void {
    this.isDisposed = false;
    this.wind.reset();
    this.cameraAngleIndex = 0;
    this.nearestRoseIdx = -1;
    this.nearestRoseDist = Infinity;
    this.lodEvalTimer = 0;

    this.roseResources = createRoseSharedResources();
    // Delicate spooned curved rose petal with soft throat-to-edge vertex shading
    this.sharedDriftPetalGeo = createSculptedPetalGeometry(0.24, 0.31, 0.095, 0.065);
    this.sharedDriftPetalGeo.translate(0, -0.155, 0); // center pivot so 3-axis tumble feels balanced
    this.glowSpriteTex = createSoftGlowTexture(96);

    const preset = qualitySettings.getPreset();
    const density = preset.particleDensity;
    const fullRigBudget = Math.max(4, Math.min(16, preset.fullRoseCount));

    // Shared simplified rose geometry for instanced far/sky LOD
    this.simplifiedRoseGeo = createSimplifiedRoseGeometry();
    this.simplifiedStemGeo = new THREE.CylinderGeometry(0.024, 0.031, 1.0, 5);
    this.simplifiedStemGeo.translate(0, 0.5, 0);

    const varietyPalette = [
      new THREE.Color(0xc95273),
      new THREE.Color(0xeec0cd),
      new THREE.Color(0xf0d2b6),
    ];

    // 1. Staggered Organic Rose Garden with Dynamic Distance LOD
    const groundCount = Math.round(
      (Number(this.song.experienceParams.groundFlowersCount) || 44) * Math.max(0.7, density)
    );

    for (let p = 0; p < fullRigBudget; p++) {
      const rig = createAnimatedRoseRig(this.roseResources, p % 3, 0.92, p * 1.37);
      rig.root.visible = false;
      this.rootGroup.add(rig.root);
      this.fullRosePool.push(rig);
    }

    const farRoseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x3b1829,
      emissiveIntensity: 0.2,
      roughness: 0.48,
      metalness: 0.04,
    });
    const farStemMat = new THREE.MeshStandardMaterial({
      color: 0x38664d,
      roughness: 0.78,
    });
    this.farGroundRoseHeads = new THREE.InstancedMesh(this.simplifiedRoseGeo, farRoseMat, groundCount);
    this.farGroundRoseHeads.frustumCulled = false;
    this.farGroundRoseStems = new THREE.InstancedMesh(this.simplifiedStemGeo, farStemMat, groundCount);
    this.farGroundRoseStems.frustumCulled = false;
    this.rootGroup.add(this.farGroundRoseHeads, this.farGroundRoseStems);

    const rareIndices = new Set<number>([
      Math.min(2, groundCount - 1),
      Math.min(7, groundCount - 1),
      Math.min(13, groundCount - 1),
    ]);
    const rareColor = new THREE.Color(0xf8dfa8);

    this.lodScoreBuf = [];
    for (let i = 0; i < groundCount; i++) {
      const h1 = deterministicUnitHash(i, 1.13);
      const h2 = deterministicUnitHash(i, 2.71);
      const h3 = deterministicUnitHash(i, 4.19);
      const h4 = deterministicUnitHash(i, 6.07);

      const spiralAngle = i * 2.39996 + (h1 - 0.5) * 0.34;
      const radius = 2.8 + Math.sqrt((i + 0.5) / groundCount) * 14.2;
      const x = Math.cos(spiralAngle) * radius;
      const z = Math.sin(spiralAngle) * radius;
      const baseY = evaluateIslandSurfaceY(x, z);

      const isRare = rareIndices.has(i);
      const variety = isRare ? 2 : i % 3;
      const stemHeight = (isRare ? 1.08 : 0.72 + (i % 5) * 0.12) + h2 * 0.18;
      this.farGroundRoseHeads.setColorAt(i, isRare ? rareColor : varietyPalette[variety]);

      let haloSprite: THREE.Sprite | null = null;
      if (isRare) {
        haloSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowSpriteTex,
            color: i % 2 === 0 ? 0xfbe5b2 : 0xdfd0f8,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        haloSprite.position.set(x, baseY + stemHeight + 0.25, z);
        haloSprite.scale.setScalar(1.3);
        this.rootGroup.add(haloSprite);
      }

      const delay = isRare
        ? 0.4 + (i % 3) * 0.8
        : 0.25 + (radius / 17) * 9.0 + h3 * 4.2;

      this.groundRoses.push({
        rig: null,
        rigPoolIdx: -1,
        variety,
        stemHeight,
        x,
        z,
        baseY,
        targetScale: isRare ? 1.22 : 0.78 + h4 * 0.5,
        delay,
        bloomDuration: isRare ? 3.2 : 3.6 + h2 * 2.1,
        swayPhase: h1 * Math.PI * 2,
        stiffness: 2.2 + h3 * 1.4,
        tiltX: 0,
        tiltZ: 0,
        headLagX: 0,
        headLagZ: 0,
        chimePlayed: false,
        bloomBonus: 0,
        currentBloom: 0,
        rippleEnergy: 0,
        rippleVel: 0,
        isRare,
        haloSprite,
      });
      this.lodScoreBuf.push({ idx: i, score: 0 });
    }
    if (this.farGroundRoseHeads.instanceColor) {
      this.farGroundRoseHeads.instanceColor.needsUpdate = true;
    }

    // Pooled radial petal burst & rare constellation spiral points (120 vertices, 1 draw call)
    const burstCount = 120;
    this.burstPosArr = new Float32Array(burstCount * 3);
    this.burstColArr = new Float32Array(burstCount * 3);
    this.burstPool = [];
    for (let i = 0; i < burstCount; i++) {
      this.burstPosArr[i * 3 + 1] = -999;
      this.burstPool.push({
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        isSpiral: false,
        originX: 0,
        originZ: 0,
        angle: 0,
        radius: 0,
      });
    }
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(this.burstPosArr, 3));
    burstGeo.setAttribute('color', new THREE.BufferAttribute(this.burstColArr, 3));
    this.burstPoints = new THREE.Points(
      burstGeo,
      new THREE.PointsMaterial({
        size: 0.36,
        map: this.glowSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.burstPoints.frustumCulled = false;
    this.rootGroup.add(this.burstPoints);

    // Single shared warm PointLight illuminating the newest blooming rose
    this.bloomGlowLight = new THREE.PointLight(0xffe0c4, 0, 9.5, 1.8);
    this.bloomGlowLight.position.set(0, 1.8, 0);
    this.rootGroup.add(this.bloomGlowLight);

    this.reassignRoseLod(handles.playerPosRef.current.x, handles.playerPosRef.current.z, true);

    // 2. Small Glowing Celestial Ground Blossoms (InstancedMesh)
    const glowBlossomCount = Math.round(70 * density);
    const starFlowerGeo = new THREE.OctahedronGeometry(0.13, 1);
    starFlowerGeo.scale(1.2, 0.56, 1.2);
    const starFlowerMat = new THREE.MeshStandardMaterial({
      color: 0xf7eef2,
      emissive: 0xc299b0,
      emissiveIntensity: 0.36,
      roughness: 0.42,
    });
    const glowInstanced = new THREE.InstancedMesh(starFlowerGeo, starFlowerMat, glowBlossomCount);
    glowInstanced.frustumCulled = false;

    const blossomColors = [
      new THREE.Color(0xf6dbe3),
      new THREE.Color(0xf5e0b7),
      new THREE.Color(0xd7c8f2),
      new THREE.Color(0xbcdbf5),
    ];
    for (let i = 0; i < glowBlossomCount; i++) {
      const a = deterministicUnitHash(i, 11.3) * Math.PI * 2;
      const r = 2.6 + deterministicUnitHash(i, 12.7) * 14.8;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = evaluateIslandSurfaceY(x, z) + 0.17;
      this.glowBlossomData.push({
        x,
        y,
        z,
        phase: deterministicUnitHash(i, 13.9) * Math.PI * 2,
        scale: 0.58 + deterministicUnitHash(i, 15.1) * 0.8,
        delay: 0.8 + deterministicUnitHash(i, 16.4) * 7.8,
      });
      glowInstanced.setColorAt(i, blossomColors[i % blossomColors.length]);
    }
    if (glowInstanced.instanceColor) glowInstanced.instanceColor.needsUpdate = true;
    this.smallGlowBlossoms = glowInstanced;
    this.rootGroup.add(glowInstanced);

    // 3. Floating Celestial Flower Islands with Hanging Vines & Rose Clusters
    const vineMat = new THREE.MeshStandardMaterial({
      color: 0x3b7457,
      emissive: 0x183829,
      emissiveIntensity: 0.2,
      roughness: 0.72,
    });
    const vineBeadMat = new THREE.MeshBasicMaterial({ color: 0xf6e2e8 });
    const fallbackIslandMat = new THREE.MeshStandardMaterial({
      color: 0x3b3152,
      roughness: 0.84,
      flatShading: true,
    });

    const islandSpecs = [
      { angle: 0.65, radius: 24, y: 4.5, speed: 0.026 },
      { angle: 2.65, radius: 27, y: 6.2, speed: -0.022 },
      { angle: 4.55, radius: 23, y: 5.0, speed: 0.024 },
    ];

    islandSpecs.forEach((spec, idx) => {
      const islandGroup = new THREE.Group();
      islandGroup.position.set(
        Math.cos(spec.angle) * spec.radius,
        spec.y,
        Math.sin(spec.angle) * spec.radius
      );

      const rockFallback = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.1, 1),
        fallbackIslandMat
      );
      rockFallback.scale.set(1.25, 0.6, 1.15);
      islandGroup.add(rockFallback);

      for (let v = 0; v < 5; v++) {
        const va = (v / 5) * Math.PI * 2 + idx;
        const vx = Math.cos(va) * 1.15;
        const vz = Math.sin(va) * 1.05;
        const vLen = 2.0 + (v % 3) * 0.9;
        const vineCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(vx, -0.35, vz),
          new THREE.Vector3(vx * 1.08, -vLen * 0.5, vz * 0.92),
          new THREE.Vector3(vx * 0.95, -vLen, vz * 1.08),
        ]);
        const vineMesh = new THREE.Mesh(
          new THREE.TubeGeometry(vineCurve, 8, 0.024, 5, false),
          vineMat
        );
        islandGroup.add(vineMesh);

        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), vineBeadMat);
        bead.position.copy(vineCurve.getPoint(1));
        islandGroup.add(bead);
      }

      const islandRoses: AnimatedRoseRig[] = [];
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const ra = (rIdx / 3) * Math.PI * 2;
        const rig = createAnimatedRoseRig(this.roseResources!, (idx + rIdx) % 3, 0.85, idx + rIdx);
        rig.root.position.set(Math.cos(ra) * 0.75, 0.62, Math.sin(ra) * 0.75);
        rig.root.scale.setScalar(1.05);
        islandGroup.add(rig.root);
        islandRoses.push(rig);
      }

      this.rootGroup.add(islandGroup);
      this.floatingIslands.push({
        group: islandGroup,
        orbitAngle: spec.angle,
        orbitRadius: spec.radius,
        orbitSpeed: spec.speed,
        baseY: spec.y,
        bobPhase: idx * 1.8,
        roses: islandRoses,
      });

      Promise.all([
        assetManager.loadModelClone('/assets/models/moon_rock_02/moon_rock_02_1k.gltf', 4.2),
        assetManager.loadModelClone('/assets/models/flower_empodium/flower_empodium_1k.gltf', 1.3),
        assetManager.loadModelClone('/assets/models/fern_02/fern_02_1k.gltf', 1.5),
      ]).then(([rockClone, flowerClone, fernClone]) => {
        if (this.isDisposed) return;
        if (rockClone) {
          rockClone.position.set(0, -1.1, 0);
          rockClone.userData.sharedAsset = true;
          rockClone.traverse((o) => { o.userData.sharedAsset = true; });
          islandGroup.remove(rockFallback);
          islandGroup.add(rockClone);
        }
        if (flowerClone) {
          flowerClone.position.set(-0.5, 0.65, 0.45);
          flowerClone.userData.sharedAsset = true;
          flowerClone.traverse((o) => { o.userData.sharedAsset = true; });
          islandGroup.add(flowerClone);
        }
        if (fernClone) {
          fernClone.position.set(0.55, 0.55, -0.35);
          fernClone.userData.sharedAsset = true;
          fernClone.traverse((o) => { o.userData.sharedAsset = true; });
          islandGroup.add(fernClone);
        }
      });
    });

    // 4. Async CC0 Botanical Wildflowers & Ferns around asteroid perimeter
    this.populatePerimeterBotanicals();

    // 5. Sky Full of Orbiting Sculpted 3D Roses (serene slow drift)
    const skyRoseCount = Math.round(
      (Number(this.song.experienceParams.skyRosesCount) || 26) * Math.max(0.75, density)
    );
    const skyRoseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x4f2038,
      emissiveIntensity: 0.28,
      roughness: 0.42,
    });
    this.skyRoseInstanced = new THREE.InstancedMesh(this.simplifiedRoseGeo, skyRoseMat, skyRoseCount);
    this.skyRoseInstanced.frustumCulled = false;
    for (let i = 0; i < skyRoseCount; i++) {
      const angle = (i / skyRoseCount) * Math.PI * 2 + deterministicUnitHash(i, 21.1) * 0.35;
      const radius = 11 + deterministicUnitHash(i, 22.3) * 23;
      const y = 4.6 + deterministicUnitHash(i, 23.7) * 14.0;
      this.skyRoseInstanced.setColorAt(i, varietyPalette[(i + 1) % varietyPalette.length]);
      this.skyRoses.push({
        basePos: new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius),
        orbitSpeed: 0.018 + deterministicUnitHash(i, 24.9) * 0.022,
        bobSpeed: 0.34 + deterministicUnitHash(i, 25.3) * 0.26,
        bobAmp: 0.35 + deterministicUnitHash(i, 26.7) * 0.35,
        rotSpeedY: (deterministicUnitHash(i, 27.1) - 0.5) * 0.16,
        rotY: deterministicUnitHash(i, 28.4) * Math.PI * 2,
        phase: deterministicUnitHash(i, 29.9) * Math.PI * 2,
        baseScale: 0.95 + deterministicUnitHash(i, 31.2) * 0.85,
      });
    }
    if (this.skyRoseInstanced.instanceColor) {
      this.skyRoseInstanced.instanceColor.needsUpdate = true;
    }
    this.rootGroup.add(this.skyRoseInstanced);

    // 6. Delicate Translucent Drifting Rose Petals (velocity-integrated on shared wind field)
    const petalCount = Math.round(220 * density);
    const petalInstMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0x3b1a2a,
      emissiveIntensity: 0.15,
      roughness: 0.48,
      metalness: 0.0,
      sheen: 0.82,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(0xfff1f4),
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const instanced = new THREE.InstancedMesh(this.sharedDriftPetalGeo, petalInstMat, petalCount);
    instanced.frustumCulled = false;

    // Soft natural rose, cream, champagne-peach & muted twilight-lavender tones (no neon pink)
    const petalColors = [
      new THREE.Color(0xf4d8e0), // blush pearl
      new THREE.Color(0xe698ad), // muted rose
      new THREE.Color(0xf7ebe2), // warm ivory
      new THREE.Color(0xf2d1b3), // soft champagne peach
      new THREE.Color(0xdcccf0), // moonlit lavender
      new THREE.Color(0xd4728e), // velvet dusty rose
    ];

    this.petalsData = [];
    for (let i = 0; i < petalCount; i++) {
      const a = deterministicUnitHash(i, 41.3) * Math.PI * 2;
      const r = 1.2 + Math.sqrt(deterministicUnitHash(i, 42.7)) * (PETAL_BOUNDS_R - 1.5);
      const y = 0.8 + deterministicUnitHash(i, 43.9) * (PETAL_MAX_Y - 1.0);
      const maxAge = 18 + deterministicUnitHash(i, 44.5) * 14;
      const initialAge = deterministicUnitHash(i, 45.2) * maxAge;

      const baseSpinX = (deterministicUnitHash(i, 46.1) - 0.5) * 0.42;
      const baseSpinY = (deterministicUnitHash(i, 47.3) - 0.5) * 0.48;
      const baseSpinZ = (deterministicUnitHash(i, 48.7) - 0.5) * 0.34;
      const fallSpeed = 0.14 + deterministicUnitHash(i, 49.1) * 0.18;

      this.petalsData.push({
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        vx: this.wind.dirX * 0.34,
        vy: -fallSpeed,
        vz: this.wind.dirZ * 0.34,
        rotX: deterministicUnitHash(i, 50.3) * Math.PI * 2,
        rotY: deterministicUnitHash(i, 51.7) * Math.PI * 2,
        rotZ: deterministicUnitHash(i, 52.9) * Math.PI * 2,
        angVelX: baseSpinX,
        angVelY: baseSpinY,
        angVelZ: baseSpinZ,
        baseSpinX,
        baseSpinY,
        baseSpinZ,
        fallSpeed,
        driftBiasX: (deterministicUnitHash(i, 53.3) - 0.5) * 0.16,
        driftBiasZ: (deterministicUnitHash(i, 54.7) - 0.5) * 0.16,
        flutterFreq: 0.38 + deterministicUnitHash(i, 55.9) * 0.36,
        flutterAmp: 0.12 + deterministicUnitHash(i, 56.1) * 0.14,
        drag: 1.05 + deterministicUnitHash(i, 57.3) * 0.75,
        phase: deterministicUnitHash(i, 58.7) * Math.PI * 2,
        scaleX: 0.52 + deterministicUnitHash(i, 59.1) * 0.56,
        scaleY: 0.54 + deterministicUnitHash(i, 60.4) * 0.62,
        age: initialAge,
        maxAge,
        cycle: 1,
      });
      instanced.setColorAt(i, petalColors[i % petalColors.length]);
    }
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    this.petalInstanced = instanced;
    this.rootGroup.add(instanced);

    // 7. Subtle Slow-Floating Pollen Motes (slower & softer than petals, smooth edge fades)
    const pollenCount = Math.round(135 * density);
    this.pollenPosArr = new Float32Array(pollenCount * 3);
    this.pollenColArr = new Float32Array(pollenCount * 3);
    this.pollenData = [];
    for (let i = 0; i < pollenCount; i++) {
      const a = deterministicUnitHash(i, 71.3) * Math.PI * 2;
      const r = 1.8 + Math.sqrt(deterministicUnitHash(i, 72.7)) * 17.5;
      const maxY = 6.2 + deterministicUnitHash(i, 73.1) * 3.4;
      const y = 0.45 + deterministicUnitHash(i, 74.9) * (maxY - 0.6);
      const warmMix = deterministicUnitHash(i, 75.5);
      const baseR = THREE.MathUtils.lerp(0.95, 1.0, warmMix);
      const baseG = THREE.MathUtils.lerp(0.9, 0.87, warmMix);
      const baseB = THREE.MathUtils.lerp(0.86, 0.68, warmMix);

      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      this.pollenPosArr[i * 3] = x;
      this.pollenPosArr[i * 3 + 1] = y;
      this.pollenPosArr[i * 3 + 2] = z;

      this.pollenData.push({
        x,
        y,
        z,
        vx: this.wind.dirX * 0.08,
        vy: 0.06,
        vz: this.wind.dirZ * 0.08,
        riseSpeed: 0.065 + deterministicUnitHash(i, 76.3) * 0.075,
        phase: deterministicUnitHash(i, 77.7) * Math.PI * 2,
        maxY,
        baseR,
        baseG,
        baseB,
        cycle: 1,
      });
    }
    const pollenGeo = new THREE.BufferGeometry();
    pollenGeo.setAttribute('position', new THREE.BufferAttribute(this.pollenPosArr, 3));
    pollenGeo.setAttribute('color', new THREE.BufferAttribute(this.pollenColArr, 3));
    this.pollenPoints = new THREE.Points(
      pollenGeo,
      new THREE.PointsMaterial({
        size: 0.24,
        map: this.glowSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.pollenPoints.frustumCulled = false;
    this.rootGroup.add(this.pollenPoints);

    // 8. Wishing Comets (silky eased trajectories, zero trail jitter, soft fade-in/out)
    const cometCount = Number(this.song.experienceParams.cometCount) || 4;
    const cometCoreGeo = new THREE.SphereGeometry(0.24, 12, 12);
    const cometHaloGeo = new THREE.SphereGeometry(0.76, 12, 12);

    for (let i = 0; i < cometCount; i++) {
      const headGroup = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfff8ec,
        transparent: true,
        opacity: 0.92,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf6deab : 0xcce3f8,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      headGroup.add(new THREE.Mesh(cometCoreGeo, coreMat));
      headGroup.add(new THREE.Mesh(cometHaloGeo, haloMat));
      this.rootGroup.add(headGroup);

      const trailCount = 48;
      const trailPositions = new Float32Array(trailCount * 3);
      const trailColors = new Float32Array(trailCount * 3);
      for (let t = 0; t < trailCount; t++) {
        const fade = Math.pow(1 - t / trailCount, 1.75);
        trailColors[t * 3] = 0.98 * fade;
        trailColors[t * 3 + 1] = (0.84 + 0.14 * fade) * fade;
        trailColors[t * 3 + 2] = (0.76 + 0.22 * fade) * fade;
      }

      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));

      const trailMat = new THREE.PointsMaterial({
        size: 0.34,
        map: this.glowSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const trailMesh = new THREE.Points(trailGeo, trailMat);
      trailMesh.frustumCulled = false;
      this.rootGroup.add(trailMesh);

      const side = i % 2 === 0 ? 1 : -1;
      this.comets.push({
        headGroup,
        haloMat,
        coreMat,
        trailMesh,
        trailMat,
        trailPositions,
        startPos: new THREE.Vector3(-48 * side, 12.5 + i * 2.8, -30 - i * 4.5),
        endPos: new THREE.Vector3(48 * side, 17.5 + i * 2.2, 16 - i * 6),
        cycleOffset: i * 3.8,
        cycleDuration: 15.0 + i * 2.1,
        arcHeight: 8.2 + i * 1.5,
        phase: i * 1.57,
      });
    }

    // 9. Translucent Additive Flowing Wind Ribbons (visible during Breeze mode)
    const ribbonTints: [number, number, number][] = [
      [0.88, 0.82, 0.99],
      [0.98, 0.86, 0.80],
      [0.78, 0.92, 0.98],
      [0.95, 0.84, 0.92],
      [0.99, 0.90, 0.78],
    ];
    const vertsPerRibbon = (RIBBON_SEGMENTS + 1) * 2;
    const ribbonIndices: number[] = [];
    for (let s = 0; s < RIBBON_SEGMENTS; s++) {
      const a = s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ribbonIndices.push(a, c, b, b, c, d);
    }

    this.windRibbons = [];
    for (let i = 0; i < 5; i++) {
      const positions = new Float32Array(vertsPerRibbon * 3);
      const colors = new Float32Array(vertsPerRibbon * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setIndex(ribbonIndices);

      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.rootGroup.add(mesh);

      const tint = ribbonTints[i % ribbonTints.length];
      this.windRibbons.push({
        mesh,
        mat,
        positions,
        colors,
        phase: i * 0.21 + 0.08,
        speed: 0.085 + (i % 3) * 0.018,
        lateral: (i - 2) * 5.2,
        baseHeight: 1.5 + (i % 3) * 1.15,
        length: 9.5 + (i % 2) * 2.5,
        width: 0.14 + (i % 3) * 0.035,
        tintR: tint[0],
        tintG: tint[1],
        tintB: tint[2],
      });
    }

    handles.scene.add(this.rootGroup);
  }

  private async populatePerimeterBotanicals() {
    const [empodium, fern, sorrel] = await Promise.all([
      assetManager.loadModelClone('/assets/models/flower_empodium/flower_empodium_1k.gltf', 1.25),
      assetManager.loadModelClone('/assets/models/fern_02/fern_02_1k.gltf', 1.45),
      assetManager.loadModelClone('/assets/models/shrub_sorrel_01/shrub_sorrel_01_1k.gltf', 1.2),
    ]);
    if (this.isDisposed) return;

    const ringCount = 12;
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2 + 0.18;
      const r = 13.5 + (i % 3) * 1.8;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = evaluateIslandSurfaceY(x, z);

      const template = i % 3 === 0 ? empodium : i % 3 === 1 ? fern : sorrel;
      if (!template) continue;

      const clone = template.clone(true);
      clone.position.set(x, y, z);
      clone.rotation.y = a + Math.PI;
      clone.scale.setScalar(0.85 + (i % 3) * 0.2);
      clone.userData.sharedAsset = true;
      clone.traverse((o) => { o.userData.sharedAsset = true; });
      this.rootGroup.add(clone);
    }
  }

  private recyclePetal(p: PetalParticle, index: number): void {
    p.cycle += 1;
    const seed = index * 13.37 + p.cycle * 7.91;
    const hAcross = deterministicUnitHash(seed, 1.3) * 2 - 1;
    const hAlong = deterministicUnitHash(seed, 2.9);
    const hY = deterministicUnitHash(seed, 4.7);

    const breezeLevel = this.wind.getBreezeLevel();
    // During active Breeze, lift ~45% of recycled petals gently off swaying rose heads
    if (breezeLevel > 0.3 && this.groundRoses.length > 0 && hAlong < 0.45) {
      const rIdx = Math.abs(Math.floor(index + p.cycle * 7)) % this.groundRoses.length;
      const rose = this.groundRoses[rIdx];
      p.x = rose.x + hAcross * 0.35;
      p.z = rose.z + (hY - 0.5) * 0.35;
      p.y = rose.baseY + rose.stemHeight * 0.88 + 0.18;
      this.wind.sample(p.x, p.y, p.z, _wind);
      p.vx = _wind.x * 0.95 + p.driftBiasX;
      p.vy = 0.28 + hY * 0.42 * breezeLevel;
      p.vz = _wind.z * 0.95 + p.driftBiasZ;
    } else if (hAlong < 0.58) {
      const distBack = 14 + hAlong * 18;
      const spread = hAcross * 22;
      p.x = -this.wind.dirX * distBack + this.wind.perpX * spread;
      p.z = -this.wind.dirZ * distBack + this.wind.perpZ * spread;
      p.y = 4.5 + hY * (PETAL_MAX_Y - 5.0);
      this.wind.sample(p.x, p.y, p.z, _wind);
      p.vx = _wind.x * 0.85 + p.driftBiasX;
      p.vy = -p.fallSpeed + _wind.y * 0.4;
      p.vz = _wind.z * 0.85 + p.driftBiasZ;
    } else {
      const ang = deterministicUnitHash(seed, 6.1) * Math.PI * 2;
      const rad = 2.0 + Math.sqrt(deterministicUnitHash(seed, 7.3)) * 21.0;
      p.x = Math.cos(ang) * rad;
      p.z = Math.sin(ang) * rad;
      p.y = PETAL_MAX_Y - 2.4 + hY * 2.4;
      this.wind.sample(p.x, p.y, p.z, _wind);
      p.vx = _wind.x * 0.85 + p.driftBiasX;
      p.vy = -p.fallSpeed + _wind.y * 0.4;
      p.vz = _wind.z * 0.85 + p.driftBiasZ;
    }

    p.angVelX = p.baseSpinX;
    p.angVelY = p.baseSpinY;
    p.angVelZ = p.baseSpinZ;
    p.age = 0;
  }

  private recyclePollen(m: PollenMote, index: number): void {
    m.cycle += 1;
    const seed = index * 19.7 + m.cycle * 5.3;
    const a = deterministicUnitHash(seed, 3.1) * Math.PI * 2;
    const r = 1.6 + Math.sqrt(deterministicUnitHash(seed, 5.7)) * 17.2;
    m.x = Math.cos(a) * r;
    m.z = Math.sin(a) * r;
    m.y = 0.28 + deterministicUnitHash(seed, 8.9) * 0.65;
    m.vx = this.wind.dirX * 0.08;
    m.vy = m.riseSpeed;
    m.vz = this.wind.dirZ * 0.08;
  }

  public update(frame: ExperienceFrameState, handles: ExperienceSceneHandles): void {
    const { experienceElapsed, transitionAlpha, isPaused } = frame;
    const dt = this.wind.step(frame.delta, isPaused);
    const gardenTime = this.wind.getTime();
    const lightDelta = Math.min(Math.max(frame.delta, 0), 0.05);

    const {
      baseline,
      fog,
      ambientLight,
      hemiLight,
      sunLight,
      cyanLight,
      pinkLight,
      islandMesh,
      pathMesh,
      playerPosRef,
    } = handles;

    // Balanced twilight-celestial illumination (intimate, serene, never washed-out pink)
    const gentleGlow = 1 + Math.sin(gardenTime * 0.18) * 0.035;
    fog.color.copy(baseline.fogColor).lerp(_warmFog, transitionAlpha);
    ambientLight.color.copy(baseline.ambientColor).lerp(_warmAmbient, transitionAlpha);
    ambientLight.intensity = THREE.MathUtils.lerp(baseline.ambientIntensity, 0.54 * gentleGlow, transitionAlpha);
    hemiLight.color.copy(baseline.hemiSkyColor).lerp(_warmHemiSky, transitionAlpha);
    hemiLight.groundColor.copy(baseline.hemiGroundColor).lerp(_warmHemiGround, transitionAlpha);
    hemiLight.intensity = THREE.MathUtils.lerp(baseline.hemiIntensity, 0.66, transitionAlpha);

    sunLight.color.copy(baseline.sunColor).lerp(_warmSun, transitionAlpha);
    sunLight.intensity = THREE.MathUtils.lerp(baseline.sunIntensity, 1.32 * gentleGlow, transitionAlpha);
    cyanLight.color.copy(baseline.cyanLightColor).lerp(_warmCyan, transitionAlpha);
    pinkLight.color.copy(baseline.pinkLightColor).lerp(_warmPink, transitionAlpha);

    const islandMat = islandMesh.material as THREE.MeshStandardMaterial;
    islandMat.color.copy(baseline.islandColor).lerp(_gardenIsland, transitionAlpha);
    islandMat.emissive.copy(baseline.islandEmissive).lerp(_gardenEmissive, transitionAlpha);
    islandMat.emissiveIntensity = THREE.MathUtils.lerp(baseline.islandEmissiveIntensity, 0.18, transitionAlpha);

    const pathMat = pathMesh.material as THREE.MeshStandardMaterial;
    pathMat.color.copy(baseline.pathColor).lerp(_gardenPath, transitionAlpha);
    pathMat.emissive.copy(baseline.pathEmissive).lerp(_warmPink, transitionAlpha);

    const px = playerPosRef.current.x;
    const pz = playerPosRef.current.z;

    if (dt > 0) {
      this.lodEvalTimer += dt;
      if (this.lodEvalTimer >= 0.5) {
        this.lodEvalTimer = 0;
        this.reassignRoseLod(px, pz, false);
      }
    }

    const beat = isPaused ? 0 : (frame.beatPulse || 0) * 0.5;
    const pVelX = isPaused || !frame.playerVelocity ? 0 : THREE.MathUtils.clamp(frame.playerVelocity.x, -10, 10);
    const pVelZ = isPaused || !frame.playerVelocity ? 0 : THREE.MathUtils.clamp(frame.playerVelocity.z, -10, 10);
    const pSpeed = isPaused ? 0 : Math.min(10, frame.playerSpeed || 0);

    let closestIdx = -1;
    let closestDist = Infinity;

    const breezeLevel = this.wind.getBreezeLevel();

    // 1. Ground Roses: curved multi-segment wind bending, delayed head lag, and drift-free flutter
    for (let i = 0; i < this.groundRoses.length; i++) {
      const f = this.groundRoses[i];
      const dx = f.x - px;
      const dz = f.z - pz;
      const dist = Math.hypot(dx, dz);

      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }

      if (dt > 0) {
        if (dist < 4.5 && f.bloomBonus < 1) {
          f.bloomBonus = Math.min(1, f.bloomBonus + dt * 0.15 * (1 - dist / 4.5));
        }
        f.rippleEnergy *= Math.exp(-1.15 * dt);
        if (f.rippleEnergy < 0.001) f.rippleEnergy = 0;
      }

      const rawGrow = THREE.MathUtils.clamp(
        (experienceElapsed - f.delay) / f.bloomDuration + f.bloomBonus,
        0,
        1
      );
      const easeGrow = rawGrow * rawGrow * (3 - 2 * rawGrow);

      const proximityFactor = dist < 4.5 ? 1 - dist / 4.5 : 0;
      const bloomWithProximity = Math.min(
        1,
        easeGrow * 0.86 + proximityFactor * 0.32 + (easeGrow > 0.2 ? 0.14 * easeGrow : 0)
      );
      f.currentBloom = bloomWithProximity;

      if (!isPaused && !f.chimePlayed && rawGrow > 0.38 && dist < 13) {
        f.chimePlayed = true;
        this.bloomLightTargetPos.set(f.x, f.baseY + f.stemHeight + 0.55, f.z);
        this.bloomLightIntensityGoal = 8.5;
        audioEngine.playBloomChime();
      }

      const scaleVal =
        f.targetScale *
        (1 + proximityFactor * 0.13 + f.rippleEnergy * 0.09 + beat * (f.isRare ? 0.025 : 0.01)) *
        THREE.MathUtils.smoothstep(rawGrow, 0, 0.25) *
        transitionAlpha;

      this.wind.sample(f.x, f.baseY + f.stemHeight, f.z, _wind);

      const idleBreathX = Math.sin(gardenTime * 0.68 + f.swayPhase) * 0.026;
      const idleBreathZ = Math.cos(gardenTime * 0.56 + f.swayPhase * 1.15) * 0.026;

      // Stronger coherent stem bending during Breeze mode
      const windBendScale = (0.14 + breezeLevel * 0.14) * (0.78 + 0.38 * (f.stemHeight / 1.1));
      const rippleWaveX = Math.sin(gardenTime * 2.9 + f.swayPhase) * f.rippleEnergy * 0.11;
      const rippleWaveZ = Math.cos(gardenTime * 2.6 + f.swayPhase) * f.rippleEnergy * 0.11;

      let targetTiltX = idleBreathX + _wind.z * windBendScale + rippleWaveX;
      let targetTiltZ = idleBreathZ - _wind.x * windBendScale + rippleWaveZ;

      if (dist < 1.55 && dist > 0.05) {
        const push = Math.pow(1 - dist / 1.55, 1.4) * 0.38;
        targetTiltZ -= (dx / dist) * push;
        targetTiltX += (dz / dist) * push;
      } else if (dist < 4.6 && dist >= 1.55) {
        const lean = Math.sin(((dist - 1.55) / 3.05) * Math.PI) * 0.14;
        targetTiltZ += (dx / dist) * lean;
        targetTiltX -= (dz / dist) * lean;
      }

      if (dt > 0) {
        f.tiltX = THREE.MathUtils.damp(f.tiltX, targetTiltX, f.stiffness, dt);
        f.tiltZ = THREE.MathUtils.damp(f.tiltZ, targetTiltZ, f.stiffness, dt);
        f.headLagX = THREE.MathUtils.damp(
          f.headLagX,
          (targetTiltX - f.tiltX) * 0.65 + _wind.z * (0.04 + breezeLevel * 0.05),
          3.2,
          dt
        );
        f.headLagZ = THREE.MathUtils.damp(
          f.headLagZ,
          (targetTiltZ - f.tiltZ) * 0.65 - _wind.x * (0.04 + breezeLevel * 0.05),
          3.2,
          dt
        );
      }

      if (f.haloSprite) {
        const hMat = f.haloSprite.material as THREE.SpriteMaterial;
        const glowPulse =
          0.78 + 0.18 * Math.sin(gardenTime * 1.1 + f.swayPhase) + beat * 0.12 + f.rippleEnergy * 0.35;
        hMat.opacity = Math.min(0.72, scaleVal * 0.34 * glowPulse);
        f.haloSprite.position.set(
          f.x - f.tiltZ * f.stemHeight * 0.55,
          f.baseY + f.stemHeight * Math.max(0.4, scaleVal) + 0.22,
          f.z + f.tiltX * f.stemHeight * 0.55
        );
        f.haloSprite.scale.setScalar(1.2 + proximityFactor * 0.45 + f.rippleEnergy * 0.6);
      }

      if (f.rig) {
        f.rig.root.visible = scaleVal > 0.004;
        f.rig.root.position.set(f.x, f.baseY, f.z);
        f.rig.setBloomProgress(bloomWithProximity);
        f.rig.root.scale.setScalar(Math.max(0.001, scaleVal));
        // Keep root anchored upright in the soil while upper stem bends cleanly
        f.rig.root.rotation.set(0, f.swayPhase, 0);

        const maxBend = f.stemHeight * 0.48;
        const worldBendX = THREE.MathUtils.clamp(-f.tiltZ * f.stemHeight, -maxBend, maxBend);
        const worldBendZ = THREE.MathUtils.clamp(f.tiltX * f.stemHeight, -maxBend, maxBend);
        const cosY = Math.cos(f.swayPhase);
        const sinY = Math.sin(f.swayPhase);
        const localBendX = worldBendX * cosY - worldBendZ * sinY;
        const localBendZ = worldBendX * sinY + worldBendZ * cosY;

        f.rig.setStemBend(localBendX, localBendZ);

        // Tip tangent follow-through + delayed flower head inertia
        const localLagX = f.headLagX * cosY + f.headLagZ * sinY;
        const localLagZ = -f.headLagX * sinY + f.headLagZ * cosY;
        const safeStem = Math.max(0.15, f.stemHeight);
        f.rig.bloomGroup.rotation.set(
          (localBendZ / safeStem) * 0.95 + localLagX,
          gardenTime * (f.isRare ? 0.085 : 0.045) + f.swayPhase,
          -(localBendX / safeStem) * 0.95 + localLagZ
        );

        // Restrained drift-free leaf and outer petal flutter under Breeze
        const leafFlutter =
          (0.02 + _wind.gust * (0.045 + breezeLevel * 0.035)) *
          Math.sin(gardenTime * (1.15 + breezeLevel * 0.45) + f.swayPhase * 1.7);
        const petalBreath =
          (_wind.gust * (0.028 + breezeLevel * 0.022) + f.rippleEnergy * 0.04) *
          Math.sin(gardenTime * (1.05 + breezeLevel * 0.35) + f.swayPhase);
        f.rig.setWindFlutter(leafFlutter, petalBreath);

        // Hide corresponding instanced LOD slot
        _tmpScale.setScalar(0.0001);
        _tmpPos.set(f.x, -50, f.z);
        _tmpQuat.identity();
        _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.farGroundRoseHeads?.setMatrixAt(i, _tmpMatrix);
        this.farGroundRoseStems?.setMatrixAt(i, _tmpMatrix);
      } else {
        const stemH = f.stemHeight * THREE.MathUtils.smoothstep(bloomWithProximity, 0, 0.55) * scaleVal;
        _tmpEuler.set(f.tiltX, f.swayPhase, f.tiltZ);
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpPos.set(f.x, f.baseY, f.z);
        _tmpScale.set(Math.max(0.0001, scaleVal), Math.max(0.0001, stemH), Math.max(0.0001, scaleVal));
        _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.farGroundRoseStems?.setMatrixAt(i, _tmpMatrix);

        const headScale = Math.max(
          0.0001,
          scaleVal * (0.35 + 0.92 * THREE.MathUtils.smoothstep(bloomWithProximity, 0.25, 1.0))
        );
        _tmpPos.set(f.x - f.tiltZ * stemH * 0.42, f.baseY + stemH, f.z + f.tiltX * stemH * 0.42);
        _tmpEuler.set(f.tiltX + f.headLagX, gardenTime * 0.045 + f.swayPhase, f.tiltZ + f.headLagZ);
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.set(headScale, headScale * (0.72 + 0.35 * bloomWithProximity), headScale);
        _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.farGroundRoseHeads?.setMatrixAt(i, _tmpMatrix);
      }
    }
    this.nearestRoseIdx = closestIdx;
    this.nearestRoseDist = closestDist;

    if (this.farGroundRoseHeads) this.farGroundRoseHeads.instanceMatrix.needsUpdate = true;
    if (this.farGroundRoseStems) this.farGroundRoseStems.instanceMatrix.needsUpdate = true;

    // Pooled burst & rare constellation spiral particles (wind-coupled, damped)
    if (this.burstPoints && this.burstPosArr && this.burstColArr) {
      let dirty = false;
      for (let i = 0; i < this.burstPool.length; i++) {
        const bp = this.burstPool[i];
        if (bp.life <= 0) continue;
        dirty = true;
        if (dt > 0) {
          bp.life = Math.max(0, bp.life - dt);
          if (bp.life <= 0) {
            this.burstPosArr[i * 3 + 1] = -999;
            continue;
          }
          if (bp.isSpiral) {
            bp.angle += dt * 1.45;
            bp.radius += dt * 0.42;
            bp.y += bp.vy * dt;
            bp.x = bp.originX + Math.cos(bp.angle) * bp.radius + this.wind.dirX * (bp.maxLife - bp.life) * 0.2;
            bp.z = bp.originZ + Math.sin(bp.angle) * bp.radius + this.wind.dirZ * (bp.maxLife - bp.life) * 0.2;
          } else {
            const dragA = 1 - Math.exp(-1.1 * dt);
            bp.vx = THREE.MathUtils.lerp(bp.vx, this.wind.dirX * this.wind.globalSpeed, dragA);
            bp.vz = THREE.MathUtils.lerp(bp.vz, this.wind.dirZ * this.wind.globalSpeed, dragA);
            bp.vy = THREE.MathUtils.lerp(bp.vy, -0.22, 1 - Math.exp(-0.9 * dt));
            bp.x += bp.vx * dt;
            bp.y += bp.vy * dt;
            bp.z += bp.vz * dt;
          }
        }
        const t = 1 - bp.life / bp.maxLife;
        this.burstPosArr[i * 3] = bp.x;
        this.burstPosArr[i * 3 + 1] = bp.y;
        this.burstPosArr[i * 3 + 2] = bp.z;
        const fade = Math.sin(t * Math.PI);
        if (bp.isSpiral) {
          this.burstColArr[i * 3] = 0.99 * fade;
          this.burstColArr[i * 3 + 1] = 0.9 * fade;
          this.burstColArr[i * 3 + 2] = 0.72 * fade;
        } else {
          this.burstColArr[i * 3] = 0.98 * fade;
          this.burstColArr[i * 3 + 1] = 0.78 * fade;
          this.burstColArr[i * 3 + 2] = 0.84 * fade;
        }
      }
      if (dirty) {
        this.burstPoints.geometry.attributes.position.needsUpdate = true;
        this.burstPoints.geometry.attributes.color.needsUpdate = true;
      }
      (this.burstPoints.material as THREE.PointsMaterial).opacity = 0.82 * transitionAlpha;
    }

    if (this.bloomGlowLight) {
      this.bloomGlowLight.position.lerp(this.bloomLightTargetPos, 1 - Math.exp(-2.8 * lightDelta));
      this.bloomLightIntensityGoal = THREE.MathUtils.damp(
        this.bloomLightIntensityGoal,
        2.6,
        1.2,
        lightDelta
      );
      this.bloomGlowLight.intensity = this.bloomLightIntensityGoal * transitionAlpha;
    }

    // 2. Small glowing ground blossoms (gentle calm breathing)
    if (this.smallGlowBlossoms) {
      for (let i = 0; i < this.glowBlossomData.length; i++) {
        const b = this.glowBlossomData[i];
        const grow = THREE.MathUtils.smoothstep(experienceElapsed, b.delay, b.delay + 2.2);
        const pulse = 0.9 + 0.1 * Math.sin(gardenTime * 0.95 + b.phase);
        _tmpPos.set(b.x, b.y, b.z);
        _tmpEuler.set(0, gardenTime * 0.16 + b.phase, 0);
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.setScalar(Math.max(0.001, b.scale * grow * pulse * transitionAlpha));
        _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.smallGlowBlossoms.setMatrixAt(i, _tmpMatrix);
      }
      this.smallGlowBlossoms.instanceMatrix.needsUpdate = true;
    }

    // 3. Orbiting Floating Flower Islands (with gentle Breeze sway on island roses)
    for (let i = 0; i < this.floatingIslands.length; i++) {
      const isl = this.floatingIslands[i];
      const ang = isl.orbitAngle + gardenTime * isl.orbitSpeed;
      const ix = Math.cos(ang) * isl.orbitRadius;
      const iy = isl.baseY + Math.sin(gardenTime * 0.38 + isl.bobPhase) * 0.45;
      const iz = Math.sin(ang) * isl.orbitRadius;
      isl.group.position.set(ix, iy, iz);
      const islRotY = -ang + Math.PI * 0.5;
      isl.group.rotation.y = islRotY;
      isl.group.scale.setScalar(Math.max(0.001, transitionAlpha));

      this.wind.sample(ix, iy, iz, _wind);
      const islCos = Math.cos(islRotY);
      const islSin = Math.sin(islRotY);
      const islWorldX = _wind.x * (0.12 + breezeLevel * 0.14);
      const islWorldZ = _wind.z * (0.12 + breezeLevel * 0.14);
      const islLocalX = islWorldX * islCos - islWorldZ * islSin;
      const islLocalZ = islWorldX * islSin + islWorldZ * islCos;

      const islandBloom = THREE.MathUtils.smoothstep(experienceElapsed, 1.0 + i * 1.2, 5.5 + i * 1.2);
      for (let r = 0; r < isl.roses.length; r++) {
        const roseRig = isl.roses[r];
        roseRig.setBloomProgress(islandBloom);
        roseRig.setStemBend(islLocalX, islLocalZ);
        roseRig.setWindFlutter(
          (0.02 + _wind.gust * 0.04) * Math.sin(gardenTime * 1.2 + i + r),
          _wind.gust * 0.025 * Math.cos(gardenTime + r)
        );
      }
    }

    // 4. Sky Roses unfolding & drifting serenely
    if (this.skyRoseInstanced) {
      for (let i = 0; i < this.skyRoses.length; i++) {
        const sr = this.skyRoses[i];
        const appear = THREE.MathUtils.clamp((experienceElapsed - i * 0.24) / 3.0, 0, 1);
        const angle = gardenTime * sr.orbitSpeed;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        sr.rotY += sr.rotSpeedY * dt;

        _tmpPos.set(
          sr.basePos.x * cosA - sr.basePos.z * sinA,
          sr.basePos.y + Math.sin(gardenTime * sr.bobSpeed + sr.phase) * sr.bobAmp,
          sr.basePos.x * sinA + sr.basePos.z * cosA
        );
        _tmpEuler.set(Math.sin(gardenTime * 0.32 + sr.phase) * 0.18, sr.rotY, 0);
        _tmpQuat.setFromEuler(_tmpEuler);
        const s = Math.max(0.0001, sr.baseScale * appear * transitionAlpha);
        _tmpScale.set(s, s * (0.75 + 0.3 * appear), s);
        _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.skyRoseInstanced.setMatrixAt(i, _tmpMatrix);
      }
      this.skyRoseInstanced.instanceMatrix.needsUpdate = true;
    }

    // 5. Velocity-Integrated Floating Rose Petals (ZERO jitter, ZERO teleportation!)
    if (this.petalInstanced) {
      for (let i = 0; i < this.petalsData.length; i++) {
        const p = this.petalsData[i];

        if (dt > 0) {
          p.age += dt;
          this.wind.sample(p.x, p.y, p.z, _wind);

          // Gentle unique lateral glide & vertical floating leaf oscillation
          const flutterAngle = gardenTime * p.flutterFreq + p.phase;
          const glideSide = Math.sin(flutterAngle) * p.flutterAmp;
          const glideDepth = Math.cos(flutterAngle * 0.73 + 0.9) * (p.flutterAmp * 0.65);
          const glideVert = Math.sin(flutterAngle * 1.15 + 1.4) * 0.055;

          // During active Breeze, swirl low petals with extra curving buoyancy
          const lowLift =
            breezeLevel > 0.1 && p.y < 3.8 && i % 3 === 0
              ? breezeLevel * 0.24 * (1 - p.y / 3.8)
              : 0;
          const targetVx = _wind.x + p.driftBiasX + this.wind.perpX * glideSide + this.wind.dirX * glideDepth;
          const targetVz = _wind.z + p.driftBiasZ + this.wind.perpZ * glideSide + this.wind.dirZ * glideDepth;
          const targetVy = -p.fallSpeed * (1 - breezeLevel * 0.28) + _wind.y + glideVert + lowLift;

          // Exponential momentum damping (frame-rate independent at 30/60/120 FPS)
          const velAlpha = 1 - Math.exp(-p.drag * dt);
          p.vx = THREE.MathUtils.lerp(p.vx, targetVx, velAlpha);
          p.vy = THREE.MathUtils.lerp(p.vy, targetVy, velAlpha);
          p.vz = THREE.MathUtils.lerp(p.vz, targetVz, velAlpha);

          // Soft velocity impulse when astronaut walks close by (no abrupt position snap!)
          const dx = p.x - px;
          const dz = p.z - pz;
          const dSq = dx * dx + dz * dz;
          if (dSq < 12.25 && dSq > 0.04 && p.y < 3.6) {
            const d = Math.sqrt(dSq);
            const falloff = (1 - d / 3.5) * (1 - d / 3.5);
            const swirlStrength = (0.35 + pSpeed * 0.16) * falloff * dt;
            p.vx += ((dx / d - dz / d * 0.6) * swirlStrength) + pVelX * 0.22 * falloff * dt;
            p.vz += ((dz / d + dx / d * 0.6) * swirlStrength) + pVelZ * 0.22 * falloff * dt;
            p.vy += 0.18 * falloff * dt;
          }

          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;

          // Smooth damped 3-axis tumbling influenced gently by gusts
          const gustSpinBoost = 1 + _wind.gust * 0.45;
          const angAlpha = 1 - Math.exp(-1.6 * dt);
          p.angVelX = THREE.MathUtils.lerp(
            p.angVelX,
            p.baseSpinX * gustSpinBoost + Math.cos(flutterAngle) * 0.14,
            angAlpha
          );
          p.angVelY = THREE.MathUtils.lerp(p.angVelY, p.baseSpinY * gustSpinBoost, angAlpha);
          p.angVelZ = THREE.MathUtils.lerp(
            p.angVelZ,
            p.baseSpinZ * gustSpinBoost + Math.sin(flutterAngle * 0.8) * 0.16,
            angAlpha
          );

          p.rotX += p.angVelX * dt;
          p.rotY += p.angVelY * dt;
          p.rotZ += p.angVelZ * dt;

          const outR = p.x * p.x + p.z * p.z > (PETAL_BOUNDS_R + 3.5) * (PETAL_BOUNDS_R + 3.5);
          if (p.y < PETAL_MIN_Y || p.age >= p.maxAge || outR) {
            this.recyclePetal(p, i);
          }
        }

        // Seamless scale envelope: soft fade-in on entry, soft fade-out near ground/rim/maxAge
        const fadeIn = THREE.MathUtils.smoothstep(p.age, 0, 1.8);
        const fadeOutAge = 1 - THREE.MathUtils.smoothstep(p.age, p.maxAge - 2.2, p.maxAge);
        const fadeGround = THREE.MathUtils.smoothstep(p.y, PETAL_MIN_Y, PETAL_MIN_Y + 1.15);
        const distHoriz = Math.hypot(p.x, p.z);
        const fadeRim = 1 - THREE.MathUtils.smoothstep(distHoriz, PETAL_BOUNDS_R - 2.0, PETAL_BOUNDS_R + 3.2);
        const env = Math.max(0.0001, fadeIn * fadeOutAge * fadeGround * fadeRim * transitionAlpha);

        _tmpPos.set(p.x, p.y, p.z);
        _tmpEuler.set(p.rotX, p.rotY, p.rotZ);
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.set(p.scaleX * env, p.scaleY * env, p.scaleX * env);
        _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.petalInstanced.setMatrixAt(i, _tmpMatrix);
      }
      this.petalInstanced.instanceMatrix.needsUpdate = true;
    }

    // 6. Subtle Atmospheric Pollen Motes (velocity-integrated, soft light catch, zero flicker)
    if (this.pollenPoints && this.pollenPosArr && this.pollenColArr) {
      const bloomX = this.bloomGlowLight ? this.bloomGlowLight.position.x : 0;
      const bloomY = this.bloomGlowLight ? this.bloomGlowLight.position.y : 2;
      const bloomZ = this.bloomGlowLight ? this.bloomGlowLight.position.z : 0;

      for (let i = 0; i < this.pollenData.length; i++) {
        const m = this.pollenData[i];
        if (dt > 0) {
          this.wind.sample(m.x, m.y, m.z, _wind);
          // Pollen drifts at ~32% of petal speed with delicate buoyancy
          const tVx = _wind.x * 0.32 + Math.sin(gardenTime * 0.24 + m.phase) * 0.055;
          const tVz = _wind.z * 0.32 + Math.cos(gardenTime * 0.21 + m.phase) * 0.055;
          const tVy = m.riseSpeed + _wind.y * 0.22 + Math.sin(gardenTime * 0.31 + m.phase * 1.3) * 0.025;

          const dampA = 1 - Math.exp(-0.95 * dt);
          m.vx = THREE.MathUtils.lerp(m.vx, tVx, dampA);
          m.vy = THREE.MathUtils.lerp(m.vy, tVy, dampA);
          m.vz = THREE.MathUtils.lerp(m.vz, tVz, dampA);

          const dx = m.x - px;
          const dz = m.z - pz;
          const dSq = dx * dx + dz * dz;
          if (dSq < 9.0 && pSpeed > 0.15) {
            const w = (1 - Math.sqrt(dSq) / 3.0) * dt;
            m.vx += pVelX * 0.14 * w;
            m.vz += pVelZ * 0.14 * w;
          }

          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.z += m.vz * dt;

          if (m.y > m.maxY || m.x * m.x + m.z * m.z > 20.5 * 20.5) {
            this.recyclePollen(m, i);
          }
        }

        // Smooth vertical & radial fade + subtle illumination boost near warm bloom light
        const fadeLow = THREE.MathUtils.smoothstep(m.y, 0.25, 1.25);
        const fadeHigh = 1 - THREE.MathUtils.smoothstep(m.y, m.maxY - 1.5, m.maxY);
        const fadeR = 1 - THREE.MathUtils.smoothstep(Math.hypot(m.x, m.z), 15.5, 20.2);
        const lDistSq =
          (m.x - bloomX) * (m.x - bloomX) +
          (m.y - bloomY) * (m.y - bloomY) +
          (m.z - bloomZ) * (m.z - bloomZ);
        const lightCatch = 0.72 + (lDistSq < 36 ? (1 - Math.sqrt(lDistSq) / 6) * 0.38 : 0);
        // Ultra-slow gentle breathing instead of flickering sparkle
        const softBreath = 0.88 + 0.12 * Math.sin(gardenTime * 0.45 + m.phase);
        const lum = fadeLow * fadeHigh * fadeR * lightCatch * softBreath;

        this.pollenPosArr[i * 3] = m.x;
        this.pollenPosArr[i * 3 + 1] = m.y;
        this.pollenPosArr[i * 3 + 2] = m.z;
        this.pollenColArr[i * 3] = m.baseR * lum;
        this.pollenColArr[i * 3 + 1] = m.baseG * lum;
        this.pollenColArr[i * 3 + 2] = m.baseB * lum;
      }
      this.pollenPoints.geometry.attributes.position.needsUpdate = true;
      this.pollenPoints.geometry.attributes.color.needsUpdate = true;
      (this.pollenPoints.material as THREE.PointsMaterial).opacity = 0.56 * transitionAlpha;
    }

    // 7. Wishing Comets: silky eased arc, subtle ribbon drift, zero jitter
    for (let i = 0; i < this.comets.length; i++) {
      const c = this.comets[i];
      const rawT = ((gardenTime + c.cycleOffset) % c.cycleDuration) / c.cycleDuration;
      const activeWindow = 0.56;
      const visible = rawT < activeWindow && transitionAlpha > 0.08;

      c.headGroup.visible = visible;
      c.trailMesh.visible = visible;

      if (visible) {
        const linearU = rawT / activeWindow;
        const u = easeInOutSine(linearU);
        const passFade =
          THREE.MathUtils.smoothstep(linearU, 0, 0.12) *
          (1 - THREE.MathUtils.smoothstep(linearU, 0.84, 1.0)) *
          transitionAlpha;

        c.coreMat.opacity = 0.92 * passFade;
        c.haloMat.opacity = 0.28 * passFade;
        c.trailMat.opacity = 0.68 * passFade;

        const len = c.trailPositions.length / 3;
        for (let t = 0; t < len; t++) {
          const lagLinear = Math.max(0, linearU - t * 0.0072);
          const lag = easeInOutSine(lagLinear);
          const x = THREE.MathUtils.lerp(c.startPos.x, c.endPos.x, lag);
          const z = THREE.MathUtils.lerp(c.startPos.z, c.endPos.z, lag);
          const y =
            THREE.MathUtils.lerp(c.startPos.y, c.endPos.y, lag) +
            Math.sin(lag * Math.PI) * c.arcHeight;

          if (t === 0) {
            c.headGroup.position.set(x, y, z);
            c.headGroup.scale.setScalar(Math.max(0.01, 0.65 + 0.35 * passFade));
          }
          // Subtle silky tail drift (no high-frequency jitter!)
          const tailFactor = (t / len) * (t / len);
          const silkySway = Math.sin(t * 0.22 - gardenTime * 1.1 + c.phase) * 0.08 * tailFactor;
          c.trailPositions[t * 3] = x + this.wind.dirX * tailFactor * 0.45;
          c.trailPositions[t * 3 + 1] = y + silkySway;
          c.trailPositions[t * 3 + 2] = z + this.wind.dirZ * tailFactor * 0.45;
        }
        c.trailMesh.geometry.attributes.position.needsUpdate = true;
      }
    }

    // 8. Translucent Additive Flowing Wind Ribbons (active during Breeze mode)
    const showRibbons = breezeLevel > 0.015 && transitionAlpha > 0.05;
    for (let i = 0; i < this.windRibbons.length; i++) {
      const r = this.windRibbons[i];
      r.mesh.visible = showRibbons;
      if (!showRibbons) continue;

      const headProgress = ((gardenTime * r.speed + r.phase) % 1 + 1) % 1;
      const alongHead = THREE.MathUtils.lerp(-24, 24, headProgress);
      const passEnv = Math.sin(headProgress * Math.PI);
      r.mat.opacity = Math.min(0.28, breezeLevel * 0.26 * passEnv * transitionAlpha);

      for (let s = 0; s <= RIBBON_SEGMENTS; s++) {
        const u = s / RIBBON_SEGMENTS;
        const sAlong = alongHead - u * r.length;
        const waveSide =
          Math.sin(sAlong * 0.22 - gardenTime * 1.35 + r.phase * 5.0) * (0.65 + u * 0.75);
        const sAcross = r.lateral + waveSide;

        const wx = this.wind.dirX * sAlong + this.wind.perpX * sAcross;
        const wz = this.wind.dirZ * sAlong + this.wind.perpZ * sAcross;
        const groundY = evaluateIslandSurfaceY(
          THREE.MathUtils.clamp(wx, -16, 16),
          THREE.MathUtils.clamp(wz, -16, 16)
        );
        const wy = Math.max(
          groundY + 0.55,
          r.baseHeight + Math.cos(sAlong * 0.18 - gardenTime * 0.95 + r.phase * 3.0) * 0.52 + u * 0.35
        );

        const hw = r.width * Math.sin(u * Math.PI) * (0.65 + 0.35 * breezeLevel);
        const shade = Math.sin(u * Math.PI) * passEnv;

        const vIdxL = (s * 2) * 3;
        const vIdxR = (s * 2 + 1) * 3;
        r.positions[vIdxL] = wx - this.wind.perpX * hw;
        r.positions[vIdxL + 1] = wy + hw * 0.18;
        r.positions[vIdxL + 2] = wz - this.wind.perpZ * hw;

        r.positions[vIdxR] = wx + this.wind.perpX * hw;
        r.positions[vIdxR + 1] = wy - hw * 0.18;
        r.positions[vIdxR + 2] = wz + this.wind.perpZ * hw;

        r.colors[vIdxL] = r.tintR * shade;
        r.colors[vIdxL + 1] = r.tintG * shade;
        r.colors[vIdxL + 2] = r.tintB * shade;
        r.colors[vIdxR] = r.tintR * shade;
        r.colors[vIdxR + 1] = r.tintG * shade;
        r.colors[vIdxR + 2] = r.tintB * shade;
      }
      r.mesh.geometry.attributes.position.needsUpdate = true;
      r.mesh.geometry.attributes.color.needsUpdate = true;
    }
  }

  private spawnRoseBurst(rose: GroundRoseEntry, isSpiral: boolean): void {
    if (this.burstPool.length === 0) return;
    const count = isSpiral ? 32 : 18;
    const baseY = rose.baseY + rose.stemHeight * rose.targetScale + 0.2;
    const seedBase = this.wind.getTime() * 11.3 + rose.x * 3.1;
    for (let k = 0; k < count; k++) {
      const bp = this.burstPool[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % this.burstPool.length;
      const h1 = deterministicUnitHash(seedBase + k, 1.9);
      const h2 = deterministicUnitHash(seedBase + k, 3.7);
      const a = (k / count) * Math.PI * 2 + (h1 - 0.5) * 0.2;
      bp.isSpiral = isSpiral;
      bp.originX = rose.x;
      bp.originZ = rose.z;
      bp.angle = a;
      bp.radius = isSpiral ? 0.24 + (k / count) * 0.4 : 0.1;
      bp.x = rose.x + Math.cos(a) * bp.radius;
      bp.y = baseY + (isSpiral ? (k / count) * 0.48 : 0);
      bp.z = rose.z + Math.sin(a) * bp.radius;
      if (isSpiral) {
        bp.vx = 0;
        bp.vy = 0.82 + (k % 5) * 0.12;
        bp.vz = 0;
        bp.maxLife = 3.2 + (k % 4) * 0.35;
      } else {
        const spd = 0.7 + h2 * 0.85;
        bp.vx = Math.cos(a) * spd + this.wind.dirX * 0.25;
        bp.vy = 0.9 + h1 * 0.75;
        bp.vz = Math.sin(a) * spd + this.wind.dirZ * 0.25;
        bp.maxLife = 2.0 + h2 * 0.85;
      }
      bp.life = bp.maxLife;
    }
  }

  private interactWithRose(idx: number): boolean {
    const rose = this.groundRoses[idx];
    if (!rose) return false;

    const wasBudding = rose.currentBloom < 0.78;
    if (wasBudding) {
      rose.bloomBonus = Math.min(1, rose.bloomBonus + 0.68);
      rose.chimePlayed = true;
      audioEngine.playBloomChime();
    } else if (rose.isRare) {
      audioEngine.playInteractionChime(1.32);
    } else {
      audioEngine.playInteractionChime(1.08);
    }

    rose.rippleEnergy = 1.0;
    this.bloomLightTargetPos.set(rose.x, rose.baseY + rose.stemHeight + 0.65, rose.z);
    this.bloomLightIntensityGoal = rose.isRare ? 12.0 : 9.5;

    this.spawnRoseBurst(rose, rose.isRare);

    // Gentle chain-reaction sway ripple across neighbor roses within 6.2 m
    for (let i = 0; i < this.groundRoses.length; i++) {
      if (i === idx) continue;
      const other = this.groundRoses[i];
      const d = Math.hypot(other.x - rose.x, other.z - rose.z);
      if (d < 6.2) {
        const w = 1 - d / 6.2;
        other.rippleEnergy = Math.max(other.rippleEnergy, w * (rose.isRare ? 0.82 : 0.55));
        if (rose.isRare) {
          other.bloomBonus = Math.min(1, other.bloomBonus + w * 0.25);
        }
      }
    }
    return true;
  }

  public onInteract(): boolean {
    if (this.nearestRoseIdx >= 0 && this.nearestRoseDist < 6.5) {
      return this.interactWithRose(this.nearestRoseIdx);
    }
    return this.onSecondaryInteract();
  }

  public onSecondaryInteract(): boolean {
    const nextBreeze = this.wind.toggleBreeze();
    audioEngine.playInteractionChime(nextBreeze ? 1.06 : 0.84);
    return true;
  }

  public onPointerClick(raycaster: THREE.Raycaster): boolean {
    if (!raycaster.ray.intersectPlane(_groundPlane, _clickHit)) return false;
    let bestIdx = -1;
    let bestDist = 2.6;
    for (let i = 0; i < this.groundRoses.length; i++) {
      const r = this.groundRoses[i];
      const d = Math.hypot(r.x - _clickHit.x, r.z - _clickHit.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      return this.interactWithRose(bestIdx);
    }
    return false;
  }

  public cycleCameraAngle(): boolean {
    this.cameraAngleIndex = (this.cameraAngleIndex + 1) % CAMERA_ANGLE_LABELS.length;
    return true;
  }

  public getCameraModeLabel(): string {
    return CAMERA_ANGLE_LABELS[this.cameraAngleIndex];
  }

  public getContextualPrompt(): ExperiencePromptInfo {
    const breezeLabel = this.wind.isBreezeActive() ? 'Calm Breeze' : 'Activate Breeze';
    const nearRose =
      this.nearestRoseIdx >= 0 && this.nearestRoseDist < 6.5
        ? this.groundRoses[this.nearestRoseIdx]
        : null;
    if (nearRose) {
      const isBud = nearRose.currentBloom < 0.78;
      return {
        objectName: nearRose.isRare ? 'Celestial Golden Rose' : 'Moonlit Rose',
        label: isBud
          ? 'Coax Bloom'
          : nearRose.isRare
            ? 'Release Petal Constellation'
            : 'Scatter Petals',
        keyHint: 'E',
        interactionType: 'tap',
        secondaryLabel: breezeLabel,
        secondaryKeyHint: 'F',
        cameraModeLabel: CAMERA_ANGLE_LABELS[this.cameraAngleIndex],
      };
    }
    return {
      objectName: 'Celestial Rose Garden',
      label: breezeLabel,
      keyHint: 'E',
      interactionType: 'tap',
      secondaryLabel: breezeLabel,
      secondaryKeyHint: 'F',
      cameraModeLabel: CAMERA_ANGLE_LABELS[this.cameraAngleIndex],
    };
  }

  public getCameraOverride(
    handles: ExperienceSceneHandles
  ): { position: THREE.Vector3; lookAt: THREE.Vector3; weight: number } | null {
    const expTime = Number(handles.camera.userData.expTime) || 0;
    const p = handles.playerPosRef.current;

    if (this.cameraAngleIndex === 1) {
      const a = expTime * 0.085;
      _camGoalPos.set(Math.sin(a) * 16.5, 6.2, Math.cos(a) * 16.5);
      _camGoalLook.set(0, 2.2, 0);
      return { position: _camGoalPos, lookAt: _camGoalLook, weight: 1.0 };
    }
    if (this.cameraAngleIndex === 2) {
      const a = expTime * 0.06 + 0.4;
      _camGoalPos.set(p.x + Math.sin(a) * 5.2, 1.85, p.z + Math.cos(a) * 5.2);
      _camGoalLook.set(p.x * 0.4, 1.4, p.z * 0.4);
      return { position: _camGoalPos, lookAt: _camGoalLook, weight: 1.0 };
    }
    if (this.cameraAngleIndex === 3) {
      const a = expTime * 0.055;
      _camGoalPos.set(Math.sin(a) * 11.0, 20.5, Math.cos(a) * 11.0);
      _camGoalLook.set(0, 1.0, 0);
      return { position: _camGoalPos, lookAt: _camGoalLook, weight: 1.0 };
    }

    const hasMoved = handles.camera.userData.playerHasMovedInExp === true;
    if (expTime > 2.8 || hasMoved) return null;

    _camGoalPos.set(p.x + 13.5, 9.5, p.z + 15.5);
    _camGoalLook.set(0, 4.2, -4.0);
    return {
      position: _camGoalPos,
      lookAt: _camGoalLook,
      weight: 1.0,
    };
  }

  private reassignRoseLod(px: number, pz: number, force: boolean): void {
    const budget = this.fullRosePool.length;
    if (budget === 0 || this.groundRoses.length === 0) return;

    for (let i = 0; i < this.groundRoses.length; i++) {
      const r = this.groundRoses[i];
      const d = Math.hypot(r.x - px, r.z - pz);
      const bias = !force && r.rig ? -1.2 : 0;
      this.lodScoreBuf[i].idx = i;
      this.lodScoreBuf[i].score = d + bias;
    }
    this.lodScoreBuf.sort((a, b) => a.score - b.score);

    const winners = new Set<number>();
    for (let i = 0; i < Math.min(budget, this.lodScoreBuf.length); i++) {
      winners.add(this.lodScoreBuf[i].idx);
    }

    const freePoolIndices: number[] = [];
    const usedPool = new Set<number>();

    for (let i = 0; i < this.groundRoses.length; i++) {
      const entry = this.groundRoses[i];
      if (entry.rig && !winners.has(i)) {
        entry.rig.root.visible = false;
        freePoolIndices.push(entry.rigPoolIdx);
        entry.rig = null;
        entry.rigPoolIdx = -1;
      } else if (entry.rig) {
        usedPool.add(entry.rigPoolIdx);
      }
    }

    for (let p = 0; p < budget; p++) {
      if (!usedPool.has(p) && !freePoolIndices.includes(p)) {
        freePoolIndices.push(p);
      }
    }

    for (const idx of winners) {
      const entry = this.groundRoses[idx];
      if (!entry.rig && freePoolIndices.length > 0) {
        const poolIdx = freePoolIndices.pop()!;
        entry.rigPoolIdx = poolIdx;
        entry.rig = this.fullRosePool[poolIdx];
        entry.rig.root.visible = true;
      }
    }
  }

  public dispose(handles: ExperienceSceneHandles): void {
    this.isDisposed = true;
    this.wind.reset();
    handles.scene.remove(this.rootGroup);
    disposeObject3DTree(this.rootGroup);
    if (this.roseResources) {
      disposeRoseSharedResources(this.roseResources);
      this.roseResources = null;
    }
    if (this.sharedDriftPetalGeo) {
      this.sharedDriftPetalGeo.dispose();
      this.sharedDriftPetalGeo = null;
    }
    if (this.simplifiedRoseGeo) {
      this.simplifiedRoseGeo.dispose();
      this.simplifiedRoseGeo = null;
    }
    if (this.simplifiedStemGeo) {
      this.simplifiedStemGeo.dispose();
      this.simplifiedStemGeo = null;
    }
    if (this.glowSpriteTex) {
      this.glowSpriteTex.dispose();
      this.glowSpriteTex = null;
    }
    this.groundRoses = [];
    this.fullRosePool = [];
    this.lodScoreBuf = [];
    this.farGroundRoseHeads = null;
    this.farGroundRoseStems = null;
    this.skyRoseInstanced = null;
    this.bloomGlowLight = null;
    this.floatingIslands = [];
    this.skyRoses = [];
    this.glowBlossomData = [];
    this.smallGlowBlossoms = null;
    this.petalsData = [];
    this.pollenPoints = null;
    this.pollenPosArr = null;
    this.pollenColArr = null;
    this.pollenData = [];
    this.comets = [];
    this.windRibbons = [];
    this.petalInstanced = null;
    this.burstPoints = null;
    this.burstPosArr = null;
    this.burstColArr = null;
    this.burstPool = [];
  }
}
