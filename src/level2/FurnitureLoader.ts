import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type FurnitureModelKey =
  | 'curved-sci-fi-sofa'
  | 'hexagon-coffee-table'
  | 'honeycomb-wall-shelf'
  | 'sci-fi-bar-stool'
  | 'sci-fi-command-chair'
  | 'sci-fi-sleep-pod-bed'
  | 'sci-fi-workstation-desk';

export interface FurnitureMountOptions {
  scale?: number;
  anchorBackZ?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

const loader = new GLTFLoader();
const gltfCache = new Map<FurnitureModelKey, Promise<GLTF>>();

const COLOR_WARM_IVORY = new THREE.Color(0xd8d0c0);
const COLOR_SHELL_GREY = new THREE.Color(0x525d6b);
const COLOR_GRAPHITE = new THREE.Color(0x242a34);
const COLOR_CHROME = new THREE.Color(0xb49a68); // Warm brass metal hardware
const COLOR_CUSHION_GREY = new THREE.Color(0x263d45); // Deep teal upholstery
const COLOR_CUSHION_BLUE = new THREE.Color(0x36525b); // Muted deep teal bedding
const COLOR_GLOW_CYAN = new THREE.Color(0x5f96a0); // Muted teal indicator
const COLOR_GLOW_ORANGE = new THREE.Color(0xb77c43); // Muted amber trim
const COLOR_GLOW_WHITE = new THREE.Color(0xefe3ce);
const COLOR_SCREEN_BG = new THREE.Color(0x162229);
const COLOR_SCREEN_EMISSIVE = new THREE.Color(0x4c7e89);

function loadSharedFurnitureGltf(key: FurnitureModelKey): Promise<GLTF> {
  let p = gltfCache.get(key);
  if (!p) {
    p = new Promise<GLTF>((resolve, reject) => {
      loader.load(
        `/models/furniture/${key}.glb`,
        (gltf) => {
          gltf.scene.traverse((obj) => {
            const m = obj as THREE.Mesh;
            if (m.isMesh && m.geometry) {
              m.geometry.userData.sharedAsset = true;
            }
          });
          resolve(gltf);
        },
        undefined,
        reject
      );
    });
    gltfCache.set(key, p);
  }
  return p;
}

function harmonizeFurnitureMaterial(mat: THREE.Material): THREE.Material {
  if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
  const cloned = mat.clone();
  const n = cloned.name || '';

  if (n.includes('Shell_White')) {
    cloned.color.copy(COLOR_WARM_IVORY);
    cloned.roughness = 0.52;
    cloned.metalness = 0.1;
  } else if (n.includes('Shell_Grey')) {
    cloned.color.copy(COLOR_SHELL_GREY);
    cloned.roughness = 0.48;
    cloned.metalness = 0.28;
  } else if (n.includes('Graphite')) {
    cloned.color.copy(COLOR_GRAPHITE);
    cloned.roughness = 0.56;
    cloned.metalness = 0.34;
  } else if (n.includes('Chrome')) {
    cloned.color.copy(COLOR_CHROME);
    cloned.roughness = 0.34;
    cloned.metalness = 0.76;
  } else if (n.includes('Cushion_Grey')) {
    cloned.color.copy(COLOR_CUSHION_GREY);
    cloned.roughness = 0.86;
    cloned.metalness = 0.04;
  } else if (n.includes('Cushion_Blue')) {
    cloned.color.copy(COLOR_CUSHION_BLUE);
    cloned.roughness = 0.84;
    cloned.metalness = 0.04;
  } else if (n.includes('Glow_Cyan')) {
    cloned.color.copy(COLOR_GLOW_CYAN);
    cloned.emissive.copy(COLOR_GLOW_CYAN);
    cloned.emissiveIntensity = 0.24;
    cloned.roughness = 0.32;
  } else if (n.includes('Glow_Orange')) {
    cloned.color.copy(COLOR_GLOW_ORANGE);
    cloned.emissive.copy(COLOR_GLOW_ORANGE);
    cloned.emissiveIntensity = 0.34;
    cloned.roughness = 0.3;
  } else if (n.includes('Glow_White')) {
    cloned.color.copy(COLOR_GLOW_WHITE);
    cloned.emissive.copy(COLOR_GLOW_ORANGE);
    cloned.emissiveIntensity = 0.26;
  } else if (n.includes('Screen')) {
    cloned.color.copy(COLOR_SCREEN_BG);
    cloned.emissive.copy(COLOR_SCREEN_EMISSIVE);
    cloned.emissiveIntensity = 0.32;
    cloned.roughness = 0.22;
    cloned.metalness = 0.22;
  } else if (n.includes('Glass')) {
    cloned.transparent = true;
    cloned.opacity = 0.38;
    cloned.roughness = 0.14;
    cloned.metalness = 0.12;
    cloned.depthWrite = false;
  }

  return cloned;
}

/**
 * Loads one of the supplied /models/furniture/*.glb assets into a normalized THREE.Group:
 *  - Grounded cleanly at y = 0 (min.y === 0)
 *  - Centered horizontally in X (and Z unless anchorBackZ === true, which places min.z === 0 for wall-mounted shelves)
 *  - Harmonizes stark lab materials into warm spacecraft ivory/slate/brass/cyan cohesion
 *  - Safely swaps out any temporary fallback meshes inside targetGroup once ready
 */
export function mountFurnitureModel(
  key: FurnitureModelKey,
  targetGroup: THREE.Group,
  options: FurnitureMountOptions = {},
  isDisposedFn?: () => boolean,
  fallbackGroup?: THREE.Object3D
): void {
  const scale = options.scale ?? 1.0;
  const anchorBackZ = options.anchorBackZ ?? false;
  const castShadow = options.castShadow ?? false;
  const receiveShadow = options.receiveShadow ?? true;

  if (fallbackGroup) {
    targetGroup.add(fallbackGroup);
  }

  loadSharedFurnitureGltf(key)
    .then((gltf) => {
      if (isDisposedFn?.()) return;

      const clone = gltf.scene.clone(true);
      clone.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = castShadow;
        m.receiveShadow = receiveShadow;
        if (m.geometry) {
          m.geometry.userData.sharedAsset = true;
        }
        if (Array.isArray(m.material)) {
          m.material = m.material.map((sub) => harmonizeFurnitureMaterial(sub));
        } else if (m.material) {
          m.material = harmonizeFurnitureMaterial(m.material);
        }
      });

      clone.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(clone);
      if (!box.isEmpty()) {
        const center = new THREE.Vector3();
        box.getCenter(center);
        clone.position.x -= center.x;
        clone.position.y -= box.min.y;
        clone.position.z -= anchorBackZ ? box.min.z : center.z;
      }

      const wrapper = new THREE.Group();
      wrapper.name = `glb_${key}`;
      wrapper.scale.setScalar(scale);
      wrapper.add(clone);

      if (fallbackGroup && fallbackGroup.parent === targetGroup) {
        targetGroup.remove(fallbackGroup);
      }
      targetGroup.add(wrapper);
    })
    .catch((err) => {
      console.warn(`[FurnitureLoader] Failed to mount /models/furniture/${key}.glb:`, err);
    });
}
