import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type Level2AssetKey =
  | 'blast-door'
  | 'ceiling-panel'
  | 'energy-core'
  | 'floor-grate'
  | 'floor-panel'
  | 'flush-mount-ceiling-light'
  | 'lab-terminal'
  | 'light-panel'
  | 'low-poly-earth-planet'
  | 'low-poly-lunar-lander'
  | 'low-poly-ringed-planet'
  | 'low-poly-satellite'
  | 'sample-analyzer'
  | 'wall-console'
  | 'wall-pipes';

export interface Level2AssetMountOptions {
  scale?: number | [number, number, number];
  anchorBackZ?: boolean;
  anchorTopY?: boolean;
  centerXZ?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  emissiveScale?: number;
  onMounted?: (root: THREE.Group, namedNodes: Map<string, THREE.Object3D>) => void;
}

export interface CeilingLightPlacement {
  x: number;
  yCeil: number;
  z: number;
  scale?: number;
  rotX?: number;
  rotZ?: number;
}

const gltfLoader = new GLTFLoader();
const gltfCache = new Map<Level2AssetKey, Promise<GLTF>>();

// Unified 6-tone retro-futuristic habitat palette
const PALETTE = {
  ivory: new THREE.Color(0xd8d0c0),
  panelGrey: new THREE.Color(0x525d6b),
  darkSlate: new THREE.Color(0x242a34),
  ribMetal: new THREE.Color(0x363e4a),
  brightMetal: new THREE.Color(0x9ea3ab),
  nickelBrass: new THREE.Color(0xb49a68),
  copperPipe: new THREE.Color(0x8e5d3e),
  tealPipe: new THREE.Color(0x263d45),
  pipeGrey: new THREE.Color(0x4b5360),
  valveCrimson: new THREE.Color(0x8c4638),
  hazardAmber: new THREE.Color(0xb77c43),
  opalGlow: new THREE.Color(0xf6ead6),
  opalEmissive: new THREE.Color(0xdfab6e),
  glowAmber: new THREE.Color(0xb77c43),
  glowCyan: new THREE.Color(0x5f96a0),
  glowWhite: new THREE.Color(0xf0e4cf),
  glowRed: new THREE.Color(0xa64e42),
  glowGreen: new THREE.Color(0x5d947a),
  glowPurple: new THREE.Color(0x7a6894),
  screenBg: new THREE.Color(0x162229),
  screenEmissive: new THREE.Color(0x4a7b86),
};

function loadSharedLevel2Gltf(key: Level2AssetKey): Promise<GLTF> {
  let promise = gltfCache.get(key);
  if (!promise) {
    promise = new Promise<GLTF>((resolve, reject) => {
      gltfLoader.load(
        `/models/level2/processed/${key}.glb`,
        (gltf) => {
          gltf.scene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh && mesh.geometry) {
              mesh.geometry.userData.sharedAsset = true;
            }
          });
          resolve(gltf);
        },
        undefined,
        reject
      );
    });
    gltfCache.set(key, promise);
  }
  return promise;
}

function harmonizeLevel2Material(
  mat: THREE.Material,
  emissiveScale = 1.0,
  isMiniature = false
): THREE.Material {
  if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
  const cloned = mat.clone();
  const n = cloned.name || '';

  if (isMiniature) {
    if (n !== 'Gold_Foil' && n !== 'Glass_Dark' && n !== 'Solar') {
      cloned.roughness = Math.max(cloned.roughness, 0.58);
      cloned.metalness = Math.min(cloned.metalness, 0.2);
    }
    return cloned;
  }

  if (n === 'Panel_White' || n === 'White_Metal') {
    cloned.color.copy(PALETTE.ivory);
    cloned.roughness = 0.54;
    cloned.metalness = 0.12;
  } else if (n === 'Panel_Grey') {
    cloned.color.copy(PALETTE.panelGrey);
    cloned.roughness = 0.5;
    cloned.metalness = 0.3;
  } else if (n === 'Metal_Dark' || n === 'Dark' || n === 'Core' || n === 'Cable_Black') {
    cloned.color.copy(PALETTE.darkSlate);
    cloned.roughness = 0.56;
    cloned.metalness = 0.4;
  } else if (n === 'Metal_Grey' || n === 'Grate' || n === 'Floor_Panel' || n === 'Floor_Tread') {
    cloned.color.copy(PALETTE.ribMetal);
    cloned.roughness = 0.46;
    cloned.metalness = 0.56;
  } else if (n === 'Metal_Bright') {
    cloned.color.copy(PALETTE.nickelBrass);
    cloned.roughness = 0.36;
    cloned.metalness = 0.72;
  } else if (n === 'Nickel') {
    cloned.color.copy(PALETTE.nickelBrass);
    cloned.roughness = 0.34;
    cloned.metalness = 0.78;
  } else if (n === 'Opal') {
    cloned.color.copy(PALETTE.opalGlow);
    cloned.emissive.copy(PALETTE.opalEmissive);
    cloned.emissiveIntensity = 0.58 * emissiveScale;
    cloned.roughness = 0.28;
    cloned.metalness = 0.04;
  } else if (n === 'Pipe_Orange' || n === 'Paint_Orange') {
    cloned.color.copy(PALETTE.copperPipe);
    cloned.roughness = 0.48;
    cloned.metalness = 0.42;
  } else if (n === 'Pipe_Blue') {
    cloned.color.copy(PALETTE.tealPipe);
    cloned.roughness = 0.48;
    cloned.metalness = 0.42;
  } else if (n === 'Pipe_Grey') {
    cloned.color.copy(PALETTE.pipeGrey);
    cloned.roughness = 0.46;
    cloned.metalness = 0.58;
  } else if (n === 'Valve_Red' || n === 'Cable_Red') {
    cloned.color.copy(PALETTE.valveCrimson);
    cloned.roughness = 0.52;
    cloned.metalness = 0.2;
  } else if (n === 'Hazard' || n === 'Cable_Yellow') {
    cloned.color.copy(PALETTE.hazardAmber);
    cloned.roughness = 0.56;
    cloned.metalness = 0.22;
  } else if (n === 'Glow_Cyan') {
    cloned.color.copy(PALETTE.glowCyan);
    cloned.emissive.copy(PALETTE.glowCyan);
    cloned.emissiveIntensity = 0.28 * emissiveScale;
    cloned.roughness = 0.3;
  } else if (n === 'Glow_Amber') {
    cloned.color.copy(PALETTE.glowAmber);
    cloned.emissive.copy(PALETTE.glowAmber);
    cloned.emissiveIntensity = 0.42 * emissiveScale;
    cloned.roughness = 0.28;
  } else if (n === 'Glow_White') {
    cloned.color.copy(PALETTE.glowWhite);
    cloned.emissive.copy(PALETTE.opalEmissive);
    cloned.emissiveIntensity = 0.46 * emissiveScale;
    cloned.roughness = 0.28;
  } else if (n === 'Glow_Red') {
    cloned.color.copy(PALETTE.glowRed);
    cloned.emissive.copy(PALETTE.glowRed);
    cloned.emissiveIntensity = 0.32 * emissiveScale;
    cloned.roughness = 0.3;
  } else if (n === 'Glow_Green') {
    cloned.color.copy(PALETTE.glowGreen);
    cloned.emissive.copy(PALETTE.glowGreen);
    cloned.emissiveIntensity = 0.3 * emissiveScale;
    cloned.roughness = 0.3;
  } else if (n === 'Glow_Purple') {
    cloned.color.copy(PALETTE.glowPurple);
    cloned.emissive.copy(PALETTE.glowPurple);
    cloned.emissiveIntensity = 0.28 * emissiveScale;
    cloned.roughness = 0.3;
  } else if (n === 'Holo' || n === 'Holo_Beam') {
    cloned.color.copy(PALETTE.glowCyan);
    cloned.emissive.copy(PALETTE.glowCyan);
    cloned.emissiveIntensity = 0.38 * emissiveScale;
    cloned.transparent = true;
    cloned.opacity = n === 'Holo_Beam' ? 0.22 : 0.34;
    cloned.depthWrite = false;
  } else if (n === 'Screen' || n === 'Screens') {
    cloned.color.copy(PALETTE.screenBg);
    cloned.emissive.copy(PALETTE.screenEmissive);
    cloned.emissiveIntensity = 0.32 * emissiveScale;
    cloned.roughness = 0.22;
    cloned.metalness = 0.24;
  } else if (n === 'Glass') {
    cloned.transparent = true;
    cloned.opacity = 0.38;
    cloned.roughness = 0.14;
    cloned.metalness = 0.14;
    cloned.depthWrite = false;
  } else if (n === 'Decals') {
    cloned.color.copy(PALETTE.hazardAmber);
    cloned.roughness = 0.5;
  }

  return cloned;
}

const MINIATURE_KEYS = new Set<Level2AssetKey>([
  'low-poly-earth-planet',
  'low-poly-lunar-lander',
  'low-poly-ringed-planet',
  'low-poly-satellite',
]);

/**
 * Loads one of the CC BY 4.0 assets from /models/level2/processed/<key>.glb:
 *  - Grounds y cleanly (min.y === 0, or max.y === 0 when anchorTopY === true)
 *  - Centers horizontally in X (and Z unless anchorBackZ === true, placing min.z === 0)
 *  - Harmonizes stark clinical materials into the Memory Deck retro-futuristic palette
 *  - Passes named scene nodes cleanly to `onMounted` for procedural animation
 */
export function mountLevel2Asset(
  key: Level2AssetKey,
  targetGroup: THREE.Group,
  options: Level2AssetMountOptions = {},
  isDisposedFn?: () => boolean,
  fallbackGroup?: THREE.Object3D
): void {
  const rawScale = options.scale ?? 1.0;
  const scaleVec: [number, number, number] = Array.isArray(rawScale)
    ? rawScale
    : [rawScale, rawScale, rawScale];
  const anchorBackZ = options.anchorBackZ ?? false;
  const anchorTopY = options.anchorTopY ?? false;
  const centerXZ = options.centerXZ ?? true;
  const castShadow = options.castShadow ?? false;
  const receiveShadow = options.receiveShadow ?? true;
  const emissiveScale = options.emissiveScale ?? 1.0;
  const isMiniature = MINIATURE_KEYS.has(key);

  if (fallbackGroup) {
    targetGroup.add(fallbackGroup);
  }

  loadSharedLevel2Gltf(key)
    .then((gltf) => {
      if (isDisposedFn?.()) return;

      const clone = gltf.scene.clone(true);
      const namedNodes = new Map<string, THREE.Object3D>();

      clone.traverse((obj) => {
        if (obj.name) {
          namedNodes.set(obj.name, obj);
        }
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        if (mesh.geometry) {
          mesh.geometry.userData.sharedAsset = true;
        }
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((sub) =>
            harmonizeLevel2Material(sub, emissiveScale, isMiniature)
          );
        } else if (mesh.material) {
          mesh.material = harmonizeLevel2Material(mesh.material, emissiveScale, isMiniature);
        }
      });

      clone.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(clone);
      if (!box.isEmpty()) {
        const center = new THREE.Vector3();
        box.getCenter(center);
        if (centerXZ) {
          clone.position.x -= center.x;
          clone.position.z -= anchorBackZ ? box.min.z : center.z;
        } else if (anchorBackZ) {
          clone.position.z -= box.min.z;
        }
        clone.position.y -= anchorTopY ? box.max.y : box.min.y;
      }

      const wrapper = new THREE.Group();
      wrapper.name = `glb_l2_${key}`;
      wrapper.scale.set(scaleVec[0], scaleVec[1], scaleVec[2]);
      wrapper.add(clone);

      if (fallbackGroup && fallbackGroup.parent === targetGroup) {
        targetGroup.remove(fallbackGroup);
      }
      targetGroup.add(wrapper);
      options.onMounted?.(wrapper, namedNodes);
    })
    .catch((err) => {
      console.warn(`[Level2AssetLoader] Failed to mount /models/level2/processed/${key}.glb:`, err);
    });
}

/**
 * Instantiates flush-mount-ceiling-light.glb across all supplied ceiling coordinates
 * using THREE.InstancedMesh (one InstancedMesh per sub-material) for minimal draw calls.
 * Each placement aligns the fixture backing plate (max.y) flush with yCeil.
 */
export function mountInstancedCeilingLights(
  targetGroup: THREE.Group,
  placements: CeilingLightPlacement[],
  isDisposedFn?: () => boolean
): void {
  if (placements.length === 0) return;

  loadSharedLevel2Gltf('flush-mount-ceiling-light')
    .then((gltf) => {
      if (isDisposedFn?.()) return;

      gltf.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const center = new THREE.Vector3();
      box.getCenter(center);
      const height = Math.max(0.05, box.max.y - box.min.y);

      const dummy = new THREE.Object3D();
      const quat = new THREE.Quaternion();
      const euler = new THREE.Euler();

      const parts: { geometry: THREE.BufferGeometry; material: THREE.Material; localMat: THREE.Matrix4 }[] = [];
      gltf.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.geometry) return;
        mesh.geometry.userData.sharedAsset = true;
        const baseMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const harmMat = harmonizeLevel2Material(baseMat, 1.0, false);
        const localMat = mesh.matrixWorld.clone();
        // Shift local mesh coordinates so origin sits at (center.x, max.y, center.z) -> backing plate at y = 0
        const shift = new THREE.Matrix4().makeTranslation(-center.x, -box.max.y, -center.z);
        localMat.premultiply(shift);
        parts.push({ geometry: mesh.geometry, material: harmMat, localMat });
      });

      const finalMat = new THREE.Matrix4();
      parts.forEach((part, pIdx) => {
        const inst = new THREE.InstancedMesh(part.geometry, part.material, placements.length);
        inst.name = `instanced_ceiling_light_${pIdx}`;
        inst.receiveShadow = false;
        inst.castShadow = false;

        placements.forEach((p, i) => {
          const s = p.scale ?? 1.0;
          euler.set(p.rotX ?? 0, 0, p.rotZ ?? 0);
          quat.setFromEuler(euler);
          dummy.position.set(p.x, p.yCeil + height * 0.04 * s, p.z);
          dummy.quaternion.copy(quat);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          finalMat.multiplyMatrices(dummy.matrix, part.localMat);
          inst.setMatrixAt(i, finalMat);
        });

        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        targetGroup.add(inst);
      });
    })
    .catch((err) => {
      console.warn('[Level2AssetLoader] Failed to instance flush-mount-ceiling-light.glb:', err);
    });
}
