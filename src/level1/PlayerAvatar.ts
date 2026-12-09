import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  AppearanceConfig,
  AvatarGesture,
  ComponentMaterialKey,
  HairClipId,
  HairClipSlot,
  WardrobePreviewAnim,
} from '../types';
import { PlayerAnimationController } from './PlayerAnimationController';
import {
  applyHueAndIntensity,
  buildHairClipMesh,
} from './AvatarAttachments';
import { attachLuminanceTintShader, RegionTintUniforms } from './GlbMaterialTint';
import {
  buildModularGearRig,
  ModularGearMaterials,
  ModularGearRig,
} from './AvatarModularGear';

const ASTRONAUT_GLB_URL = '/models/astronaut.glb';
/** Exact foot bone height in public/models/astronaut.glb (sole lies at Y = 0.000). */
const FOOT_BONE_REST_Y = 0.120;

export interface ModelInventory {
  triangles: number;
  bones: number;
  regions: string[];
  loaded: boolean;
}

export type AvatarLoadState = 'loading' | 'ready' | 'error';

export interface PlayerAvatarHandle {
  group: THREE.Group;
  applyAppearance: (cfg: AppearanceConfig) => void;
  triggerGesture: (gesture: AvatarGesture, durationSec?: number) => void;
  setLookOffset: (yawRad: number, pitchRad: number) => void;
  /** Shows/hides the sleek circular wardrobe studio pedestal underneath the boots. */
  setWardrobeMode: (active: boolean) => void;
  /** Overrides locomotion preview speed while inside the customisation studio. */
  setPreviewAnimation: (mode: WardrobePreviewAnim | null) => void;
  /** Returns true once the skinned GLB astronaut model is attached. */
  isModelLoaded: () => boolean;
  /** Returns current GLB asset load state ('loading' | 'ready' | 'error'). */
  getLoadState: () => AvatarLoadState;
  /** Subscribes to GLB load state changes; immediately receives future transitions and returns unsubscribe. */
  onLoadStateChange: (cb: (state: AvatarLoadState, errorMessage?: string) => void) => () => void;
  /** Retries fetching /models/astronaut.glb after a transient load failure. */
  retryLoad: () => void;
  /** Returns triangle count, bone count, and semantic region names of the live GLB. */
  getModelInventory: () => ModelInventory;
  /** Returns total triangle count of the active skinned GLB + visible modular attachments. */
  getTriangleCount: () => number;
  /** Allows attaching an already-parsed GLTF (used by offline/headless verification). */
  attachParsedGltf: (gltf: GLTF) => void;
  /** Returns -1 (left foot), +1 (right foot), or 0 when a lunar step plants this frame. */
  update: (
    delta: number,
    elapsed: number,
    moveSpeedNorm: number,
    angularVelY: number,
    collectedRatio: number
  ) => -1 | 0 | 1;
  dispose: () => void;
}

type TripoRegionName =
  | 'mat_face'
  | 'mat_hair'
  | 'mat_suit_main'
  | 'mat_suit_secondary'
  | 'mat_suit_trim'
  | 'mat_gloves'
  | 'mat_kneepads'
  | 'mat_boots'
  | 'mat_boot_soles';

interface RegionBinding {
  mesh: THREE.SkinnedMesh;
  material: THREE.MeshStandardMaterial;
  uniforms: RegionTintUniforms;
  baseRoughness: number;
  baseMetalness: number;
}

const REGION_BASE_LUM: Record<TripoRegionName, { lum: number; skinMaskOnly: boolean }> = {
  mat_face: { lum: 0.40, skinMaskOnly: true },
  mat_hair: { lum: 0.12, skinMaskOnly: false },
  mat_suit_main: { lum: 0.72, skinMaskOnly: false },
  mat_suit_secondary: { lum: 0.68, skinMaskOnly: false },
  mat_suit_trim: { lum: 0.42, skinMaskOnly: false },
  mat_gloves: { lum: 0.70, skinMaskOnly: false },
  mat_kneepads: { lum: 0.62, skinMaskOnly: false },
  mat_boots: { lum: 0.68, skinMaskOnly: false },
  mat_boot_soles: { lum: 0.42, skinMaskOnly: false },
};

// Hair clip anchor positions in HairCrown bone local space (HairCrown rest = [0, 1.52, -0.01]).
// Facing +Z, +X = character LEFT (viewer right), -X = character RIGHT (viewer left).
const HAIR_CLIP_ANCHORS: Record<
  HairClipSlot,
  { pos: [number, number, number]; rot: [number, number, number]; scale: number }
> = {
  hairLeft: { pos: [0.285, 0.105, 0.375], rot: [-0.22, 0.52, -0.18], scale: 1.05 },
  hairRight: { pos: [-0.255, 0.115, 0.375], rot: [-0.22, -0.52, 0.18], scale: 1.05 },
  hairTop: { pos: [-0.01, 0.432, 0.058], rot: [-0.10, 0.0, 0.0], scale: 1.12 },
};

// Singleton GLTF template cache so repeated mounts never re-fetch or duplicate 2K GPU textures
let cachedGltfPromise: Promise<GLTF> | null = null;
let cachedGltfTemplate: GLTF | null = null;

function getSharedAstronautGltf(): Promise<GLTF> {
  if (cachedGltfTemplate) return Promise.resolve(cachedGltfTemplate);
  if (cachedGltfPromise) return cachedGltfPromise;
  const loader = new GLTFLoader();
  cachedGltfPromise = new Promise<GLTF>((resolve, reject) => {
    loader.load(
      ASTRONAUT_GLB_URL,
      (gltf) => {
        // Mark embedded shared textures & base geometries so instance disposal preserves cache
        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (mesh.geometry) {
            mesh.geometry.userData.sharedAsset = true;
          }
          const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of matList) {
            const std = m as THREE.MeshStandardMaterial;
            if (!std) continue;
            for (const tex of [
              std.map,
              std.normalMap,
              std.roughnessMap,
              std.metalnessMap,
              std.aoMap,
              std.emissiveMap,
            ]) {
              if (tex) {
                tex.userData.sharedAsset = true;
                tex.anisotropy = 4;
              }
            }
            if (std.map) {
              std.map.colorSpace = THREE.SRGBColorSpace;
            }
          }
        });
        cachedGltfTemplate = gltf;
        resolve(gltf);
      },
      undefined,
      (err) => {
        cachedGltfPromise = null;
        reject(err);
      }
    );
  });
  return cachedGltfPromise;
}

function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.08,
      size * 0.5,
      size * 0.5,
      size * 0.49
    );
    g.addColorStop(0, 'rgba(6, 9, 20, 0.58)');
    g.addColorStop(0.58, 'rgba(6, 9, 20, 0.24)');
    g.addColorStop(1, 'rgba(6, 9, 20, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function dampAngle(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * Math.max(0.0001, dt)));
}

/**
 * Builds the playable Level 1 astronaut character from the supplied, optimized,
 * semantically segmented 31-bone skinned Tripo PBR GLB (`/models/astronaut.glb`).
 *
 * ZERO primitive-geometry fallback astronaut is created. While the local GLB streams in,
 * only the soft ground contact shadow and a minimalist loading ring appear on the ground.
 */
export function createPlayerAvatar(
  initialConfig: AppearanceConfig,
  isSoftwareGl = false
): PlayerAvatarHandle {
  const group = new THREE.Group();
  group.name = 'PlayerAvatarRoot';

  const visualRoot = new THREE.Group();
  visualRoot.name = 'AstronautVisualRoot';
  group.add(visualRoot);

  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };

  // Ground contact shadow (always visible under boots)
  const shadowTex = createContactShadowTexture();
  if (shadowTex) ownedTextures.push(shadowTex);
  const contactShadowParams: THREE.MeshBasicMaterialParameters = {
    color: shadowTex ? 0xffffff : 0x090c18,
    transparent: true,
    opacity: shadowTex ? 0.85 : 0.34,
    depthWrite: false,
  };
  if (shadowTex) {
    contactShadowParams.map = shadowTex;
  }
  const contactShadowMat = trackMat(new THREE.MeshBasicMaterial(contactShadowParams));
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.62, 28)),
    contactShadowMat
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.014;
  contactShadow.renderOrder = 1;
  group.add(contactShadow);

  // Subtle ground ring shown ONLY while /models/astronaut.glb finishes loading
  const loadingRing = new THREE.Group();
  loadingRing.name = 'AstronautLoadingRing';
  const loadArcMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x9ae4ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const loadArc = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.36, 0.41, 32, 1, 0, Math.PI * 1.4)),
    loadArcMat
  );
  loadArc.rotation.x = -Math.PI / 2;
  loadArc.position.y = 0.03;
  loadingRing.add(loadArc);
  group.add(loadingRing);

  // Sleek circular studio pedestal (visible strictly in Wardrobe mode)
  const pedestalGroup = new THREE.Group();
  pedestalGroup.name = 'WardrobeStudioPedestal';
  pedestalGroup.visible = false;
  const pedTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe7ebf2,
      roughness: 0.34,
      metalness: 0.08,
    })
  );
  const pedBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9d1e0,
      roughness: 0.46,
      metalness: 0.16,
    })
  );
  const pedRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0d698,
      emissive: 0x9ae4ff,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.55,
    })
  );
  const pedDisc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.84, 0.88, 0.085, 48)),
    pedBodyMat
  );
  pedDisc.position.y = -0.043;
  pedDisc.receiveShadow = !isSoftwareGl;
  pedestalGroup.add(pedDisc);
  const pedCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.81, 0.81, 0.012, 48)),
    pedTopMat
  );
  pedCap.position.y = -0.005;
  pedCap.receiveShadow = !isSoftwareGl;
  pedestalGroup.add(pedCap);
  const pedRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.835, 0.011, 10, 56)),
    pedRimMat
  );
  pedRim.rotation.x = Math.PI / 2;
  pedRim.position.y = -0.004;
  pedestalGroup.add(pedRim);
  const pedPlinth = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.96, 1.0, 0.036, 48)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1e33,
        roughness: 0.58,
        metalness: 0.22,
      })
    )
  );
  pedPlinth.position.y = -0.102;
  pedestalGroup.add(pedPlinth);
  group.add(pedestalGroup);

  // Shared materials for bone-mounted 3D modular gear
  const gearMats: ModularGearMaterials = {
    helmetShell: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xeef2fa, roughness: 0.36, metalness: 0.16 })
    ),
    helmetGlass: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdff4ff,
        roughness: 0.08,
        metalness: 0.0,
        transparent: true,
        opacity: 0.18,
        reflectivity: 0.85,
        clearcoat: isSoftwareGl ? 0 : 0.85,
        clearcoatRoughness: 0.08,
        depthWrite: false,
      })
    ),
    visorDark: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1b2342,
        emissive: 0x0f1a36,
        emissiveIntensity: 0.14,
        roughness: 0.09,
        metalness: 0.34,
        transparent: true,
        opacity: 0.44,
        reflectivity: 0.85,
        clearcoat: isSoftwareGl ? 0 : 1.0,
        clearcoatRoughness: 0.06,
        depthWrite: false,
      })
    ),
    trim: trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6cc5ea, roughness: 0.42, metalness: 0.24 })
    ),
    pack: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe9edf5, roughness: 0.52, metalness: 0.14 })
    ),
    secondary: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd7e2ec, roughness: 0.56, metalness: 0.12 })
    ),
    core: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ae4ff,
        emissive: 0x9ae4ff,
        emissiveIntensity: 1.15,
        roughness: 0.2,
        metalness: 0.1,
      })
    ),
    coreHalo: trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x9ae4ff,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    ),
    gold: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf0d698, roughness: 0.28, metalness: 0.72 })
    ),
    leather: trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7b543a, roughness: 0.76, metalness: 0.05 })
    ),
    glove: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe9edf5, roughness: 0.62, metalness: 0.08 })
    ),
    knee: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd4dce8, roughness: 0.5, metalness: 0.16 })
    ),
    boot: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe9edf5, roughness: 0.58, metalness: 0.1 })
    ),
    sole: trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6cc5ea, roughness: 0.68, metalness: 0.08 })
    ),
    blossom: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf5d6e0,
        emissive: 0xf29eb6,
        emissiveIntensity: 0.12,
        roughness: 0.55,
      })
    ),
    scarf: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6cc5ea,
        roughness: 0.78,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    ),
    leaf: trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7fa889, roughness: 0.62, metalness: 0.04 })
    ),
  };

  // Shared materials for the 21 lazy-cached sculpted 3D hair clips (satisfies ClipSharedMaterials)
  const clipMats = {
    metalMat: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf0d698, roughness: 0.26, metalness: 0.76 })
    ),
    accentMat: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf0d698, roughness: 0.34, metalness: 0.58 })
    ),
    pearlMat: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8f3ee, roughness: 0.22, metalness: 0.18 })
    ),
    petalMat: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfaf2f5, roughness: 0.5, metalness: 0.04 })
    ),
    leafMat: trackMat(
      new THREE.MeshStandardMaterial({ color: 0x82b08d, roughness: 0.58, metalness: 0.04 })
    ),
    crystalMat: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xc9b8f5,
        emissive: 0x9b86d6,
        emissiveIntensity: 0.28,
        roughness: 0.14,
        metalness: 0.12,
        transparent: true,
        opacity: 0.88,
      })
    ),
    ribbonMat: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf2a8bc, roughness: 0.64, metalness: 0.06 })
    ),
    glowMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8e7b8,
        emissive: 0xf0d698,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      })
    ),
    wingMat: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd8ecff,
        emissive: 0x9ec8ff,
        emissiveIntensity: 0.22,
        roughness: 0.16,
        metalness: 0.15,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    ),
  };

  // Build modular 3D gear rig (mounted onto real bones once GLB attaches)
  const gearRig: ModularGearRig = buildModularGearRig(gearMats, trackGeo);

  // Optional classic right-brow white daisy hairpin (replaces baked lump cleanly)
  const origClipGroup = new THREE.Group();
  origClipGroup.name = 'OriginalDaisyClip';
  origClipGroup.position.set(-0.242, 0.125, 0.378);
  origClipGroup.rotation.set(-0.22, -0.50, 0.18);
  for (let p = 0; p < 6; p++) {
    const pa = (p / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.028, 10, 8)),
      clipMats.petalMat
    );
    petal.scale.set(1.25, 0.72, 0.42);
    petal.rotation.z = pa;
    petal.position.set(Math.cos(pa) * 0.036, Math.sin(pa) * 0.036, 0);
    origClipGroup.add(petal);
  }
  const origClipCore = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.021, 10, 8)),
    clipMats.glowMat
  );
  origClipCore.scale.set(1.0, 1.0, 0.65);
  origClipCore.position.z = 0.008;
  origClipGroup.add(origClipCore);

  // Lazy-cached hair clip slot groups mounted directly to HairCrown bone
  const hairClipSlotGroups: Record<HairClipSlot, THREE.Group> = {
    hairLeft: new THREE.Group(),
    hairRight: new THREE.Group(),
    hairTop: new THREE.Group(),
  };
  hairClipSlotGroups.hairLeft.name = 'HairLeftAttachment';
  hairClipSlotGroups.hairRight.name = 'HairRightAttachment';
  hairClipSlotGroups.hairTop.name = 'HairTopAttachment';
  (Object.keys(HAIR_CLIP_ANCHORS) as HairClipSlot[]).forEach((slot) => {
    const t = HAIR_CLIP_ANCHORS[slot];
    const g = hairClipSlotGroups[slot];
    g.position.set(t.pos[0], t.pos[1], t.pos[2]);
    g.rotation.set(t.rot[0], t.rot[1], t.rot[2]);
    g.scale.setScalar(t.scale);
  });

  const clipMeshCache: Record<HairClipSlot, Map<HairClipId, THREE.Group>> = {
    hairLeft: new Map(),
    hairRight: new Map(),
    hairTop: new Map(),
  };
  const activeClipIds: Record<HairClipSlot, HairClipId> = {
    hairLeft: 'none',
    hairRight: 'none',
    hairTop: 'none',
  };

  // Runtime state for bound GLB skeleton & 9 segmented SkinnedMesh regions
  let glbInstance: THREE.Object3D | null = null;
  let glbTriangles = 0;
  let isDisposed = false;
  let isWardrobe = false;
  let previewAnim: WardrobePreviewAnim | null = null;
  let currentConfig: AppearanceConfig = initialConfig;
  let loadState: AvatarLoadState = 'loading';
  const loadStateListeners = new Set<(state: AvatarLoadState, errorMessage?: string) => void>();

  const setLoadState = (next: AvatarLoadState, errorMessage?: string): void => {
    loadState = next;
    loadStateListeners.forEach((cb) => cb(next, errorMessage));
  };

  const bones = new Map<string, THREE.Bone>();
  const boneRestPos = new Map<string, THREE.Vector3>();
  const regions = new Map<TripoRegionName, RegionBinding>();

  const animController = new PlayerAnimationController();
  const tmpAccent = new THREE.Color();
  const tmpCore = new THREE.Color();
  const tmpTint = new THREE.Color();
  const tmpClipAccent = new THREE.Color();

  // Gentle dynamic head-follow & footstep polish
  let smoothedPelvisY = 0;

  const syncHairClipSlot = (slot: HairClipSlot, clipId: HairClipId, visible: boolean): void => {
    const slotGroup = hairClipSlotGroups[slot];
    slotGroup.visible = visible && clipId !== 'none';
    if (activeClipIds[slot] === clipId) return;
    const prev = clipMeshCache[slot].get(activeClipIds[slot]);
    if (prev) prev.visible = false;
    activeClipIds[slot] = clipId;
    if (clipId === 'none') return;
    let meshGroup = clipMeshCache[slot].get(clipId);
    if (!meshGroup) {
      meshGroup = buildHairClipMesh(clipId, clipMats, trackGeo);
      clipMeshCache[slot].set(clipId, meshGroup);
      slotGroup.add(meshGroup);
    }
    meshGroup.visible = true;
  };

  const applyRegionMaterial = (
    regionName: TripoRegionName,
    matKey: ComponentMaterialKey,
    hexColor: string,
    cfg: AppearanceConfig,
    sheenBias = 0
  ): void => {
    const binding = regions.get(regionName);
    if (!binding) return;
    const mc = cfg.materials[matKey];
    tmpTint.set(hexColor);
    binding.uniforms.uTintColor.value.copy(tmpTint);
    binding.uniforms.uTintStrength.value = THREE.MathUtils.clamp(mc.tintStrength, 0, 1);

    const roughness = THREE.MathUtils.clamp(mc.roughness - sheenBias * 0.14, 0.08, 1.0);
    const metalness = THREE.MathUtils.clamp(mc.metalness, 0.0, 1.0);
    // When untouched (tintStrength === 0) and roughness near default, keep close to baked ORM response
    binding.material.roughness = roughness;
    binding.material.metalness = metalness;

    if (mc.emissiveIntensity > 0.004) {
      binding.material.emissive.copy(tmpTint);
      binding.material.emissiveIntensity = mc.emissiveIntensity * 0.55;
    } else {
      binding.material.emissive.setHex(0x000000);
      binding.material.emissiveIntensity = 0;
    }
  };

  const applyAppearanceInternal = (cfg: AppearanceConfig): void => {
    currentConfig = cfg;

    const shiftedTrimHex = applyHueAndIntensity(
      cfg.trimAccent,
      cfg.sliders.accentHueShift,
      cfg.sliders.accentIntensity
    );
    const shiftedClipHex = applyHueAndIntensity(
      cfg.clipAccentColor,
      cfg.sliders.accentHueShift * 0.35,
      1.0
    );
    tmpAccent.set(shiftedTrimHex);
    tmpCore.set(cfg.coreGlow);
    tmpClipAccent.set(shiftedClipHex);

    // Update hair clip shared materials
    clipMats.accentMat.color.copy(tmpClipAccent);
    clipMats.metalMat.color.copy(tmpClipAccent).lerp(new THREE.Color('#f7e8be'), 0.32);
    clipMats.ribbonMat.color.copy(tmpClipAccent);
    clipMats.crystalMat.color.copy(tmpClipAccent).lerp(new THREE.Color('#ffffff'), 0.18);
    clipMats.crystalMat.emissive.copy(tmpClipAccent);
    clipMats.glowMat.color.copy(tmpCore);
    clipMats.glowMat.emissive.copy(tmpCore);
    clipMats.wingMat.color.copy(tmpClipAccent).lerp(new THREE.Color('#eaf4ff'), 0.5);
    clipMats.wingMat.emissive.copy(tmpClipAccent);

    // Update modular 3D gear materials from independent per-component PBR settings
    const sheenDelta = (cfg.sliders.materialSheen - 0.35) * 0.4;
    gearMats.helmetShell.color.set(cfg.helmetColor);
    gearMats.helmetShell.roughness = THREE.MathUtils.clamp(
      cfg.helmetFinish === 'rose_gold'
        ? cfg.materials.helmet.roughness * 0.72
        : cfg.helmetFinish === 'pearl'
          ? cfg.materials.helmet.roughness * 0.85
          : cfg.materials.helmet.roughness,
      0.1,
      0.95
    );
    gearMats.helmetShell.metalness = THREE.MathUtils.clamp(
      cfg.helmetFinish === 'rose_gold'
        ? Math.max(cfg.materials.helmet.metalness, 0.52)
        : cfg.materials.helmet.metalness,
      0,
      1
    );
    if (cfg.helmetFinish === 'rose_gold' && cfg.materials.helmet.tintStrength < 0.05) {
      gearMats.helmetShell.color.lerp(new THREE.Color('#e3b29c'), 0.45);
    }
    gearMats.helmetShell.emissive.set(cfg.helmetColor);
    gearMats.helmetShell.emissiveIntensity = cfg.materials.helmet.emissiveIntensity * 0.45;

    gearMats.visorDark.color.set(cfg.visorTint);
    gearMats.visorDark.emissive.set(cfg.visorTint);
    gearMats.visorDark.emissiveIntensity = 0.22 + cfg.materials.helmet.emissiveIntensity * 0.35;

    gearMats.trim.roughness = cfg.materials.trim.roughness;
    gearMats.trim.metalness = cfg.materials.trim.metalness;
    gearMats.trim.emissive.copy(tmpAccent);
    gearMats.trim.emissiveIntensity = cfg.materials.trim.emissiveIntensity * 0.5;

    gearMats.pack.color.set(cfg.packColor);
    gearMats.pack.roughness = cfg.materials.backpack.roughness;
    gearMats.pack.metalness = cfg.materials.backpack.metalness;
    gearMats.pack.emissive.set(cfg.packColor);
    gearMats.pack.emissiveIntensity = cfg.materials.backpack.emissiveIntensity * 0.45;

    gearMats.secondary.color.set(cfg.secondaryColor);
    gearMats.secondary.roughness = cfg.materials.suit.roughness;
    gearMats.secondary.metalness = cfg.materials.suit.metalness;

    gearMats.glove.color.set(cfg.gloveColor);
    gearMats.glove.roughness = cfg.materials.gloves.roughness;
    gearMats.glove.metalness = cfg.materials.gloves.metalness;
    gearMats.glove.emissive.set(cfg.gloveColor);
    gearMats.glove.emissiveIntensity = cfg.materials.gloves.emissiveIntensity * 0.45;

    gearMats.knee.color.set(cfg.kneePadColor);
    gearMats.knee.roughness = cfg.materials.kneepads.roughness;
    gearMats.knee.metalness = cfg.materials.kneepads.metalness;
    gearMats.knee.emissive.set(cfg.kneePadColor);
    gearMats.knee.emissiveIntensity = cfg.materials.kneepads.emissiveIntensity * 0.45;

    gearMats.boot.color.set(cfg.bootColor);
    gearMats.boot.roughness = cfg.materials.boots.roughness;
    gearMats.boot.metalness = cfg.materials.boots.metalness;
    gearMats.boot.emissive.set(cfg.bootColor);
    gearMats.boot.emissiveIntensity = cfg.materials.boots.emissiveIntensity * 0.45;

    gearMats.sole.color.set(cfg.soleColor);
    gearMats.scarf.color.copy(tmpAccent);
    gearMats.blossom.color.copy(tmpClipAccent).lerp(new THREE.Color('#fff0f5'), 0.48);

    // Apply all modular 3D attachment toggles & backpack X/Y/Z dimensions
    gearRig.applyConfig(cfg, tmpAccent, tmpCore);

    // Apply independent material tints & visibility across all 9 Tripo SkinnedMesh regions
    const hm = cfg.helmetMode;
    const isEnclosedHelmet =
      hm === 'rounded_explorer' || hm === 'reinforced_eva' || hm === 'tinted_visor';
    const faceVisible = true;
    const hairVisible = cfg.showHair;
    const origClipVisible = cfg.showOrigHairClip && hairVisible && !isEnclosedHelmet;

    const rFace = regions.get('mat_face');
    if (rFace) rFace.mesh.visible = faceVisible;
    const rHair = regions.get('mat_hair');
    if (rHair) rHair.mesh.visible = hairVisible;
    origClipGroup.visible = origClipVisible;

    applyRegionMaterial('mat_suit_main', 'suit', cfg.suitColor, cfg, sheenDelta);
    applyRegionMaterial('mat_suit_secondary', 'suit', cfg.secondaryColor, cfg, sheenDelta * 0.5);
    applyRegionMaterial('mat_suit_trim', 'trim', shiftedTrimHex, cfg, sheenDelta * 0.6);
    applyRegionMaterial('mat_gloves', 'gloves', cfg.gloveColor, cfg, 0);
    applyRegionMaterial('mat_kneepads', 'kneepads', cfg.kneePadColor, cfg, 0);
    applyRegionMaterial('mat_boots', 'boots', cfg.bootColor, cfg, 0);
    applyRegionMaterial('mat_boot_soles', 'boots', cfg.soleColor, cfg, 0);
    applyRegionMaterial('mat_hair', 'hair', cfg.hairColor, cfg, 0);
    applyRegionMaterial('mat_face', 'face', cfg.skinTone, cfg, 0);

    // Apply hair clips mounted on HairCrown bone (hidden when enclosed helmet hides exterior clips)
    const exteriorClipsVisible = hairVisible && !isEnclosedHelmet;
    syncHairClipSlot('hairLeft', cfg.hairSlots.hairLeft, exteriorClipsVisible);
    syncHairClipSlot('hairRight', cfg.hairSlots.hairRight, exteriorClipsVisible);
    syncHairClipSlot('hairTop', cfg.hairSlots.hairTop, exteriorClipsVisible);

    // Apply TRUE independent dimensional scaling on dedicated GLB skeleton bones
    const dim = cfg.dimensions;
    const helmetBone = bones.get('HelmetRing');
    if (helmetBone) {
      helmetBone.scale.set(dim.helmetWidth, dim.helmetHeight, dim.helmetDepth);
    }
    const leftFoot = bones.get('LeftFoot');
    const rightFoot = bones.get('RightFoot');
    if (leftFoot) leftFoot.scale.setScalar(dim.bootSize);
    if (rightFoot) rightFoot.scale.setScalar(dim.bootSize);
    // Automatic boot-sole grounding compensation so enlarged/shrunk boots never sink or hover!
    visualRoot.position.y = (dim.bootSize - 1.0) * FOOT_BONE_REST_Y;

    const leftKneePad = bones.get('LeftKneePad');
    const rightKneePad = bones.get('RightKneePad');
    if (leftKneePad) leftKneePad.scale.setScalar(dim.kneePadSize);
    if (rightKneePad) rightKneePad.scale.setScalar(dim.kneePadSize);

    const leftHand = bones.get('LeftHand');
    const rightHand = bones.get('RightHand');
    if (leftHand) leftHand.scale.setScalar(dim.gloveSize);
    if (rightHand) rightHand.scale.setScalar(dim.gloveSize);

    const torsoScale = bones.get('TorsoScale');
    if (torsoScale) {
      torsoScale.scale.set(dim.torsoWidth, 1.0, 1.0 + (dim.torsoWidth - 1.0) * 0.7);
    }

    const headBone = bones.get('Head');
    if (headBone) {
      headBone.scale.setScalar(dim.headScale);
    }

    // Softly tuck back & side hair flares inside clear_dome and enclosed helmets so hair never clips shell
    const hairCrown = bones.get('HairCrown');
    if (hairCrown) {
      const crownScale = isEnclosedHelmet
        ? Math.min(dim.hairVolume, 0.91)
        : hm === 'clear_dome'
          ? Math.min(dim.hairVolume, 0.96)
          : dim.hairVolume;
      hairCrown.scale.setScalar(crownScale);
    }
    const backHairL = bones.get('HairBackL');
    const backHairR = bones.get('HairBackR');
    const backHairC = bones.get('HairBackC');
    const lockHairL = bones.get('HairLockL');
    const lockHairR = bones.get('HairLockR');
    if (isEnclosedHelmet) {
      if (backHairL) backHairL.scale.set(0.46, 0.62, 0.46);
      if (backHairR) backHairR.scale.set(0.46, 0.62, 0.46);
      if (backHairC) backHairC.scale.set(0.50, 0.65, 0.48);
      if (lockHairL) lockHairL.scale.set(0.66, 0.76, 0.66);
      if (lockHairR) lockHairR.scale.set(0.66, 0.76, 0.66);
    } else if (hm === 'clear_dome') {
      if (backHairL) backHairL.scale.set(0.74, 0.88, 0.74);
      if (backHairR) backHairR.scale.set(0.74, 0.88, 0.74);
      if (backHairC) backHairC.scale.set(0.82, 0.90, 0.82);
      if (lockHairL) lockHairL.scale.set(0.86, 0.92, 0.86);
      if (lockHairR) lockHairR.scale.set(0.86, 0.92, 0.86);
    } else {
      if (backHairL) backHairL.scale.set(1, 1, 1);
      if (backHairR) backHairR.scale.set(1, 1, 1);
      if (backHairC) backHairC.scale.set(1, 1, 1);
      if (lockHairL) lockHairL.scale.set(1, 1, 1);
      if (lockHairR) lockHairR.scale.set(1, 1, 1);
    }
  };

  const attachParsedGltf = (gltf: GLTF): void => {
    if (isDisposed) return;

    // Clean any previously attached GLB clone
    if (glbInstance) {
      visualRoot.remove(glbInstance);
      glbInstance = null;
    }
    bones.clear();
    boneRestPos.clear();
    regions.clear();
    glbTriangles = 0;

    const cloned = SkeletonUtils.clone(gltf.scene);
    cloned.name = 'AstronautSkinnedScene';

    cloned.traverse((obj) => {
      const asBone = obj as THREE.Bone;
      if (asBone.isBone && asBone.name) {
        bones.set(asBone.name, asBone);
        boneRestPos.set(asBone.name, asBone.position.clone());
      }

      const sk = obj as THREE.SkinnedMesh;
      if (!sk.isSkinnedMesh) return;

      sk.castShadow = !isSoftwareGl;
      sk.receiveShadow = !isSoftwareGl;
      sk.frustumCulled = false;

      if (sk.geometry) {
        // Protect shared GLTF vertex/index buffers even when attachParsedGltf is called directly
        sk.geometry.userData.sharedAsset = true;
        const idx = sk.geometry.index;
        const pos = sk.geometry.attributes.position;
        glbTriangles += idx ? Math.floor(idx.count / 3) : pos ? Math.floor(pos.count / 3) : 0;
      }

      const origMat = Array.isArray(sk.material) ? sk.material[0] : sk.material;
      const stdOrig = origMat as THREE.MeshStandardMaterial | undefined;
      if (!stdOrig) return;

      const regionName = stdOrig.name as TripoRegionName;
      const clonedMat = stdOrig.clone();
      clonedMat.name = stdOrig.name;
      // Ensure shared textures are tagged so disposal never frees singleton GPU maps
      for (const tex of [
        clonedMat.map,
        clonedMat.normalMap,
        clonedMat.roughnessMap,
        clonedMat.metalnessMap,
        clonedMat.aoMap,
        clonedMat.emissiveMap,
      ]) {
        if (tex) {
          tex.userData.sharedAsset = true;
          tex.anisotropy = 4;
        }
      }
      if (clonedMat.map) {
        clonedMat.map.colorSpace = THREE.SRGBColorSpace;
      }

      const meta = REGION_BASE_LUM[regionName] ?? { lum: 0.55, skinMaskOnly: false };
      const uniforms = attachLuminanceTintShader(clonedMat, meta.lum, meta.skinMaskOnly);
      sk.material = clonedMat;
      ownedMaterials.push(clonedMat);

      if (regionName in REGION_BASE_LUM) {
        regions.set(regionName, {
          mesh: sk,
          material: clonedMat,
          uniforms,
          baseRoughness: clonedMat.roughness,
          baseMetalness: clonedMat.metalness,
        });
      }
    });

    // Mount all bone-parented modular 3D gear anchors directly onto real skeleton bones
    const mountOnBone = (boneName: string, child: THREE.Object3D) => {
      const target = bones.get(boneName);
      if (target) target.add(child);
      else cloned.add(child);
    };

    mountOnBone('HelmetRing', gearRig.helmetMount);
    mountOnBone('Chest', gearRig.backpackMount);
    mountOnBone('Chest', gearRig.chestMount);
    mountOnBone('Chest', gearRig.companionAnchor);
    mountOnBone('Neck', gearRig.neckMount);
    mountOnBone('Hips', gearRig.waistMount);
    mountOnBone('LeftShoulder', gearRig.leftShoulderMount);
    mountOnBone('RightShoulder', gearRig.rightShoulderMount);
    mountOnBone('LeftUpperArm', gearRig.leftArmMount);
    mountOnBone('RightUpperArm', gearRig.rightArmMount);
    mountOnBone('LeftForearm', gearRig.leftWristMount);
    mountOnBone('RightForearm', gearRig.rightWristMount);
    mountOnBone('LeftHand', gearRig.leftHandMount);
    mountOnBone('RightHand', gearRig.rightHandMount);
    mountOnBone('LeftKneePad', gearRig.leftKneeMount);
    mountOnBone('RightKneePad', gearRig.rightKneeMount);
    mountOnBone('LeftFoot', gearRig.leftBootMount);
    mountOnBone('RightFoot', gearRig.rightBootMount);

    // Mount the 3 hair clip slots + optional classic daisy onto HairCrown bone
    mountOnBone('HairCrown', origClipGroup);
    mountOnBone('HairCrown', hairClipSlotGroups.hairLeft);
    mountOnBone('HairCrown', hairClipSlotGroups.hairRight);
    mountOnBone('HairCrown', hairClipSlotGroups.hairTop);

    visualRoot.add(cloned);
    glbInstance = cloned;
    loadingRing.visible = false;

    const missingRegions = (Object.keys(REGION_BASE_LUM) as TripoRegionName[]).filter(
      (r) => !regions.has(r)
    );
    if (missingRegions.length > 0) {
      console.warn('[PlayerAvatar] Loaded GLB is missing semantic regions:', missingRegions.join(', '));
    }

    // Immediately sync appearance, dimensions, tints & clips onto newly attached skeleton
    applyAppearanceInternal(currentConfig);
    setLoadState('ready');
  };

  const startLoad = (forceRetry = false): void => {
    if (isDisposed || glbInstance) return;
    if (forceRetry && !cachedGltfTemplate) {
      cachedGltfPromise = null;
    }
    loadingRing.visible = true;
    loadArcMat.color.setHex(0x9ae4ff);
    loadArcMat.opacity = 0.55;
    setLoadState('loading');
    getSharedAstronautGltf()
      .then((gltf) => attachParsedGltf(gltf))
      .catch((err) => {
        if (isDisposed) return;
        const msg = err instanceof Error ? err.message : 'Unable to load explorer model.';
        console.error('[PlayerAvatar] Failed to load /models/astronaut.glb:', err);
        loadArcMat.color.setHex(0xf2a65a);
        loadArcMat.opacity = 0.42;
        setLoadState('error', msg);
      });
  };

  // Start async load in browser environments (headless Node tests call attachParsedGltf directly)
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    startLoad(false);
  }

  // Apply initial gear material state immediately
  applyAppearanceInternal(initialConfig);

  const setBoneRot = (name: string, x: number, y: number, z: number): void => {
    const b = bones.get(name);
    if (b) b.rotation.set(x, y, z);
  };

  const update = (
    delta: number,
    elapsed: number,
    moveSpeedNorm: number,
    angularVelY: number,
    collectedRatio: number
  ): -1 | 0 | 1 => {
    const dt = Math.min(Math.max(delta, 0.0001), 0.1);

    // Subtle spinner only while GLB is streaming
    if (loadingRing.visible) {
      loadArc.rotation.z = elapsed * 2.2;
    }

    // Resolve effective speed (studio preview anim overrides when active)
    const effectiveSpeed =
      previewAnim === 'run'
        ? 1.08
        : previewAnim === 'walk'
          ? 0.58
          : previewAnim === 'idle'
            ? 0
            : moveSpeedNorm;
    const effectiveAngVel = previewAnim !== null ? 0 : angularVelY;

    const pose = animController.update(dt, elapsed, effectiveSpeed, effectiveAngVel);

    // Subtle album-progress warmth on luminous core elements
    const corePulse =
      1 +
      Math.sin(elapsed * (1.8 + collectedRatio * 1.4)) * (0.08 + collectedRatio * 0.12);
    gearMats.core.emissiveIntensity =
      THREE.MathUtils.clamp(currentConfig.sliders.coreGlowIntensity * 1.12, 0.25, 2.4) *
      corePulse;

    if (glbInstance) {
      // Hips position (keep strictly grounded; gentle chibi bounce)
      const hips = bones.get('Hips');
      const hipsRest = boneRestPos.get('Hips');
      if (hips && hipsRest) {
        const targetOffset = THREE.MathUtils.clamp(pose.pelvisYOffset * 0.72, -0.026, 0.09);
        smoothedPelvisY = dampAngle(smoothedPelvisY, targetOffset, 18, dt);
        hips.position.set(hipsRest.x, hipsRest.y + smoothedPelvisY, hipsRest.z);
        hips.rotation.set(
          pose.pelvisPitch * 0.65,
          pose.pelvisYaw * 0.78,
          pose.pelvisRoll * 0.72
        );
      }

      // Spine & Chest articulation
      setBoneRot('Spine', pose.spinePitch * 0.68, pose.spineYaw * 0.78, pose.spineRoll * 0.72);
      setBoneRot('Chest', pose.chestPitch * 0.78, pose.chestYaw * 0.82, 0);

      // Gentle neck stabilization + expressive oversized chibi head
      setBoneRot('Neck', pose.headPitch * 0.28, pose.headYaw * 0.3, pose.headRoll * 0.25);
      setBoneRot('Head', pose.headPitch * 0.72, pose.headYaw * 0.7, pose.headRoll * 0.75);

      // Legs (Right-hand rule: -X swings thigh forward +Z; +X >= 0 bends knee backward -Z!)
      const lKnee = Math.max(0, pose.leftKneeX * 0.72);
      const rKnee = Math.max(0, pose.rightKneeX * 0.72);
      setBoneRot('LeftUpperLeg', pose.leftHipX * 0.78, 0, pose.leftHipZ * 0.5);
      setBoneRot('RightUpperLeg', pose.rightHipX * 0.78, 0, pose.rightHipZ * 0.5);
      setBoneRot('LeftLowerLeg', lKnee, 0, 0);
      setBoneRot('RightLowerLeg', rKnee, 0, 0);
      setBoneRot('LeftFoot', THREE.MathUtils.clamp(pose.leftAnkleX * 0.68, -0.32, 0.32), 0, 0);
      setBoneRot('RightFoot', THREE.MathUtils.clamp(pose.rightAnkleX * 0.68, -0.32, 0.32), 0, 0);

      // Counter-tilt knee pads slightly so circular plates hug the kneecap cleanly on bend
      setBoneRot('LeftKneePad', -lKnee * 0.35, 0, 0);
      setBoneRot('RightKneePad', -rKnee * 0.35, 0, 0);

      // Arms (subtract controller's 0.2 resting flare because Tripo bind pose already has relaxed arms)
      const lArmZ = THREE.MathUtils.clamp((pose.leftShoulderZ - 0.2) * 0.8, -0.18, 0.74);
      const rArmZ = THREE.MathUtils.clamp((pose.rightShoulderZ + 0.2) * 0.8, -0.78, 0.18);
      setBoneRot('LeftShoulder', 0, 0, lArmZ * 0.18);
      setBoneRot('RightShoulder', 0, 0, rArmZ * 0.18);
      setBoneRot('LeftUpperArm', pose.leftShoulderX * 0.86, 0, lArmZ);
      setBoneRot('RightUpperArm', pose.rightShoulderX * 0.86, 0, rArmZ);

      // Elbows bend strictly forward/up (<= 0 around +X), with lateral wave freedom on Z
      const lElbow = Math.min(0, pose.leftElbowX * 0.84);
      const rElbow = Math.min(0, pose.rightElbowX * 0.84);
      setBoneRot('LeftForearm', lElbow, 0, pose.leftForearmZ * 0.85);
      setBoneRot('RightForearm', rElbow, 0, pose.rightForearmZ * 0.85);
      setBoneRot(
        'LeftHand',
        THREE.MathUtils.clamp(pose.leftWristX * 0.72, -0.34, 0.34),
        0,
        THREE.MathUtils.clamp(pose.leftWristZ * 0.75, -0.34, 0.34)
      );
      setBoneRot(
        'RightHand',
        THREE.MathUtils.clamp(pose.rightWristX * 0.72, -0.34, 0.34),
        0,
        THREE.MathUtils.clamp(pose.rightWristZ * 0.75, -0.34, 0.34)
      );

      // Spring-damped secondary wavy hair motion (tucked softly forward inside enclosed helmets)
      const hmNow = currentConfig.helmetMode;
      const enclosedNow =
        hmNow === 'rounded_explorer' || hmNow === 'reinforced_eva' || hmNow === 'tinted_visor';
      const hairX = enclosedNow
        ? 0.14
        : THREE.MathUtils.clamp(pose.hairSwayX * 0.82, -0.14, 0.24);
      const hairZ = enclosedNow ? 0 : THREE.MathUtils.clamp(pose.hairSwayZ * 0.76, -0.2, 0.2);
      const waveRipple = enclosedNow ? 0 : Math.sin(elapsed * 2.1) * (0.015 + effectiveSpeed * 0.025);
      setBoneRot('HairBackC', Math.max(-0.04, hairX), 0, hairZ * 0.85);
      setBoneRot('HairBackL', Math.max(-0.04, hairX * 0.92 + waveRipple), 0, hairZ + (enclosedNow ? -0.10 : 0.015));
      setBoneRot('HairBackR', Math.max(-0.04, hairX * 0.92 - waveRipple), 0, hairZ + (enclosedNow ? 0.10 : -0.015));
      setBoneRot('HairLockL', enclosedNow ? 0.08 : hairX * 0.42, 0, hairZ * 0.55 + waveRipple * 0.6);
      setBoneRot('HairLockR', enclosedNow ? 0.08 : hairX * 0.42, 0, hairZ * 0.55 - waveRipple * 0.6);

      // Soft backpack lag spring
      if (gearRig.backpackMount.visible) {
        gearRig.backpackMount.rotation.set(pose.packLagX * 0.55, 0, pose.packLagZ * 0.55);
      }

      // Subtle contact shadow breathing with jump/celebrate hop
      const shadowScale = 1 - Math.max(0, smoothedPelvisY) * 1.4;
      contactShadow.scale.setScalar(
        THREE.MathUtils.clamp(shadowScale * (0.92 + currentConfig.dimensions.bootSize * 0.08), 0.72, 1.25)
      );
      contactShadow.visible = !isWardrobe;

      // Update dynamic scarf, pack charm & floating Echo companion mini-bot
      gearRig.updateDynamic(elapsed, effectiveSpeed, effectiveAngVel, pose.hairSwayX, pose.hairSwayZ);
    }

    return previewAnim !== null ? 0 : pose.footstepEvent;
  };

  const getTriangleCount = (): number => {
    let extra = 0;
    const countObj = (root: THREE.Object3D) => {
      root.traverse((o) => {
        if (!o.visible) return;
        const m = o as THREE.Mesh;
        if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && m.geometry) {
          const idx = m.geometry.index;
          const pos = m.geometry.attributes.position;
          extra += idx ? Math.floor(idx.count / 3) : pos ? Math.floor(pos.count / 3) : 0;
        }
      });
    };
    countObj(gearRig.helmetMount);
    if (gearRig.backpackMount.visible) countObj(gearRig.backpackMount);
    countObj(gearRig.chestMount);
    countObj(gearRig.waistMount);
    countObj(gearRig.leftShoulderMount);
    countObj(gearRig.rightShoulderMount);
    if (gearRig.companionAnchor.visible) countObj(gearRig.companionAnchor);
    return glbTriangles + extra;
  };

  const dispose = (): void => {
    isDisposed = true;
    for (const g of ownedGeometries) {
      if (!g.userData.sharedAsset) g.dispose();
    }
    ownedGeometries.length = 0;
    for (const m of ownedMaterials) {
      m.dispose();
    }
    ownedMaterials.length = 0;
    for (const t of ownedTextures) {
      if (!t.userData.sharedAsset) t.dispose();
    }
    ownedTextures.length = 0;
    loadStateListeners.clear();
    bones.clear();
    boneRestPos.clear();
    regions.clear();
  };

  return {
    group,
    applyAppearance: applyAppearanceInternal,
    triggerGesture: (gesture, durationSec = 1.0) => {
      animController.triggerGesture(gesture, durationSec);
    },
    setLookOffset: (yawRad, pitchRad) => {
      animController.setLookOffset(yawRad, pitchRad);
    },
    setWardrobeMode: (active) => {
      isWardrobe = active;
      pedestalGroup.visible = active;
      contactShadow.visible = !active;
    },
    setPreviewAnimation: (mode) => {
      previewAnim = mode;
    },
    isModelLoaded: () => glbInstance !== null,
    getLoadState: () => loadState,
    onLoadStateChange: (cb) => {
      loadStateListeners.add(cb);
      return () => {
        loadStateListeners.delete(cb);
      };
    },
    retryLoad: () => {
      if (typeof window !== 'undefined' && typeof fetch === 'function') {
        startLoad(true);
      }
    },
    getModelInventory: () => ({
      triangles: glbTriangles,
      bones: bones.size,
      regions: Array.from(regions.keys()),
      loaded: glbInstance !== null,
    }),
    getTriangleCount,
    attachParsedGltf,
    update,
    dispose,
  };
}
