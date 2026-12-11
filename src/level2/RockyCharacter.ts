import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';

interface LimbBones {
  coxa: THREE.Bone | null;
  femur: THREE.Bone | null;
  tibia: THREE.Bone | null;
  coxaRest: THREE.Euler;
  femurRest: THREE.Euler;
  tibiaRest: THREE.Euler;
}

export type RockyGesture =
  | 'none'
  | 'wave'
  | 'curious_tilt'
  | 'chime_nod'
  | 'inspect_object'
  | 'attentive_still';

const _baseEmissive = new THREE.Color(0x10151f);
const _chimeEmissive = new THREE.Color(0x5a7394);

/**
 * Neutralizes any warm/brown hue in baked GLB vertex colors into crisp monochrome
 * mineral luminance modulation so faceted stone depth stays intact under obsidian PBR shading.
 */
function normalizeStoneVertexColors(geo: THREE.BufferGeometry) {
  const colorAttr = geo.getAttribute('color');
  if (!colorAttr) return;
  const itemSize = colorAttr.itemSize;
  for (let i = 0; i < colorAttr.count; i++) {
    const r = colorAttr.getX(i);
    const g = itemSize >= 2 ? colorAttr.getY(i) : r;
    const b = itemSize >= 3 ? colorAttr.getZ(i) : r;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const shaded = THREE.MathUtils.clamp(0.68 + lum * 0.36, 0.55, 1.05);
    colorAttr.setXYZ(i, shaded, shaded, shaded);
  }
  colorAttr.needsUpdate = true;
}

/**
 * Loads the actual supplied Rocky Eridian model (/models/rocky.glb) built from
 * statue_unsupported.stl with a 17-bone radial 5-limb SkinnedMesh rig,
 * and drives natural skeletal animations:
 *  - Obsidian / slate mineral stone PBR finish (neutralized vertex AO, subtle starlight chime pulse)
 *  - Breathing carapace pulse & idle weight-shift micro-articulations
 *  - 5-limb organic walking gait synchronized to velocity
 *  - Wave greeting with his raised two-claw Eridian arm (Limb_4_RightFront)
 *  - Curious tilts, object inspection leans, chime nods, and attentive stillness
 */
export class RockyCharacter {
  public readonly rootGroup = new THREE.Group();
  private modelGroup: THREE.Group | null = null;
  private carapaceBone: THREE.Bone | null = null;
  private carapaceRestPos = new THREE.Vector3();
  private carapaceRestRot = new THREE.Euler();
  private limbs: LimbBones[] = [];
  private rockyMat: THREE.MeshStandardMaterial | null = null;

  private loaded = false;
  private disposed = false;
  private walkPhase = 0;
  private walkBlend = 0;
  private restSitBlend = 0;
  private chimeGlow = 0;
  private activeGesture: RockyGesture = 'none';
  private gestureTimer = 0;

  constructor() {
    this.rootGroup.name = 'Rocky_EridianCompanion';
    this.loadModel();
  }

  private loadModel() {
    const loader = new GLTFLoader();
    loader.load(
      '/models/rocky.glb',
      (gltf) => {
        if (this.disposed) {
          disposeObject3DTree(gltf.scene);
          return;
        }
        const model = gltf.scene;
        this.modelGroup = model;

        const boneByName = new Map<string, THREE.Bone>();
        model.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            boneByName.set(obj.name, obj as THREE.Bone);
          }
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.castShadow = true;
            m.receiveShadow = true;
            m.frustumCulled = false;

            if (m.geometry) {
              normalizeStoneVertexColors(m.geometry);
            }

            // Authentic Eridian charcoal-slate mineral carapace (eliminates brown tint)
            const hasVertexColors = Boolean(m.geometry?.getAttribute('color'));
            const mat = new THREE.MeshStandardMaterial({
              vertexColors: hasVertexColors,
              color: 0x525a69,
              emissive: _baseEmissive.clone(),
              emissiveIntensity: 0.09,
              roughness: 0.68,
              metalness: 0.28,
            });
            if (Array.isArray(m.material)) {
              m.material.forEach((mm) => mm.dispose());
            } else if (m.material) {
              m.material.dispose();
            }
            m.material = mat;
            this.rockyMat = mat;
          }
        });

        this.carapaceBone = boneByName.get('Carapace') ?? null;
        if (this.carapaceBone) {
          this.carapaceRestPos.copy(this.carapaceBone.position);
          this.carapaceRestRot.copy(this.carapaceBone.rotation);
        }

        const limbNames = [
          'Limb_0_RightRear',
          'Limb_1_LeftRear',
          'Limb_2_LeftMid',
          'Limb_3_LeftFront',
          'Limb_4_RightFront',
        ];
        this.limbs = limbNames.map((name) => {
          const coxa = boneByName.get(`${name}_Coxa`) ?? null;
          const femur = boneByName.get(`${name}_Femur`) ?? null;
          const tibia = boneByName.get(`${name}_Tibia`) ?? null;
          return {
            coxa,
            femur,
            tibia,
            coxaRest: coxa ? coxa.rotation.clone() : new THREE.Euler(),
            femurRest: femur ? femur.rotation.clone() : new THREE.Euler(),
            tibiaRest: tibia ? tibia.rotation.clone() : new THREE.Euler(),
          };
        });

        this.rootGroup.add(model);
        this.loaded = true;
      },
      undefined,
      (err) => {
        console.warn('[RockyCharacter] Failed to load /models/rocky.glb:', err);
      }
    );
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public triggerGesture(gesture: RockyGesture, durationSec = 2.0) {
    this.activeGesture = gesture;
    this.gestureTimer = durationSec;
    if (gesture === 'wave' || gesture === 'chime_nod' || gesture === 'inspect_object') {
      this.chimeGlow = 1.0;
    }
  }

  public pulseChimeGlow() {
    this.chimeGlow = 1.0;
  }

  public update(
    delta: number,
    elapsed: number,
    speedMps: number,
    isResting: boolean
  ) {
    if (!this.loaded || !this.modelGroup) return;

    const targetWalk = THREE.MathUtils.clamp(speedMps / 1.15, 0, 1);
    this.walkBlend = THREE.MathUtils.damp(this.walkBlend, targetWalk, 7, delta);
    this.restSitBlend = THREE.MathUtils.damp(this.restSitBlend, isResting ? 1 : 0, 4, delta);
    this.chimeGlow = Math.max(0, this.chimeGlow - delta * 0.85);

    if (this.gestureTimer > 0) {
      this.gestureTimer = Math.max(0, this.gestureTimer - delta);
      if (this.gestureTimer <= 0) {
        this.activeGesture = 'none';
      }
    }

    if (this.walkBlend > 0.03) {
      this.walkPhase += delta * (4.6 + speedMps * 3.8);
    }

    const idleCalm = this.activeGesture === 'attentive_still' ? 0.35 : 1.0;
    const breath = Math.sin(elapsed * 2.1) * 0.012 * idleCalm;
    const idleShift = Math.sin(elapsed * 0.85) * 0.025 * (1 - this.walkBlend) * idleCalm;
    const walkBob = Math.abs(Math.sin(this.walkPhase * 2)) * 0.024 * this.walkBlend;

    // Carapace breathing, walking bounce, resting settle, and expressive gestures
    if (this.carapaceBone) {
      let tiltX = 0;
      let tiltZ = idleShift;
      let yawTwist = Math.sin(elapsed * 0.6) * 0.03 * (1 - this.walkBlend) * idleCalm;

      if (this.activeGesture === 'curious_tilt') {
        const s = Math.sin(Math.min(1, this.gestureTimer * 0.65) * Math.PI);
        tiltZ += 0.18 * s;
        tiltX += 0.09 * s;
      } else if (this.activeGesture === 'inspect_object') {
        const s = Math.sin(Math.min(1, this.gestureTimer * 0.55) * Math.PI);
        tiltX += 0.14 * s;
        tiltZ += Math.sin(elapsed * 2.4) * 0.08 * s;
      } else if (this.activeGesture === 'chime_nod') {
        tiltX += Math.sin(elapsed * 9.0) * 0.09 * Math.min(1, this.gestureTimer);
      } else if (this.activeGesture === 'wave') {
        tiltZ -= 0.1 * Math.sin(Math.min(1, this.gestureTimer * 0.7) * Math.PI);
      }

      if (this.walkBlend > 0.05) {
        yawTwist = Math.sin(this.walkPhase) * 0.06 * this.walkBlend;
        tiltZ += Math.cos(this.walkPhase) * 0.045 * this.walkBlend;
      }

      this.carapaceBone.position.y =
        this.carapaceRestPos.y + breath + walkBob - this.restSitBlend * 0.075;
      this.carapaceBone.rotation.set(
        this.carapaceRestRot.x + tiltX + this.restSitBlend * 0.05,
        this.carapaceRestRot.y + yawTwist,
        this.carapaceRestRot.z + tiltZ
      );
    }

    // 5-Limb Skeletal Articulation
    //  0: RightRear, 1: LeftRear, 2: LeftMid, 3: LeftFront, 4: RightFront (iconic raised wave arm)
    const phaseOffsets = [0.0, Math.PI, Math.PI * 0.4, Math.PI * 1.4, Math.PI * 0.8];

    this.limbs.forEach((limb, idx) => {
      if (!limb.coxa || !limb.femur || !limb.tibia) return;
      const ph = this.walkPhase + phaseOffsets[idx];
      const swing = Math.sin(ph) * this.walkBlend;
      const lift = Math.max(0, Math.cos(ph)) * this.walkBlend;

      if (idx === 4) {
        const waveBoost =
          this.activeGesture === 'wave'
            ? Math.sin(elapsed * 8.5) * 0.3 * Math.min(1, this.gestureTimer * 1.5)
            : 0;
        const inspectReach =
          this.activeGesture === 'inspect_object'
            ? Math.sin(Math.min(1, this.gestureTimer * 0.6) * Math.PI) * 0.22
            : 0;
        const idleSway = Math.sin(elapsed * 1.4 + 0.5) * 0.05 * idleCalm;
        const restLower = this.restSitBlend * 0.28 + this.walkBlend * 0.14;

        limb.coxa.rotation.set(
          limb.coxaRest.x + restLower - waveBoost * 0.35 + inspectReach,
          limb.coxaRest.y + swing * 0.14 + idleSway,
          limb.coxaRest.z + waveBoost * 0.65 - restLower * 0.4
        );
        limb.femur.rotation.set(
          limb.femurRest.x + waveBoost * 0.5 + lift * 0.12 - inspectReach * 0.6,
          limb.femurRest.y,
          limb.femurRest.z + idleSway * 1.4
        );
        limb.tibia.rotation.set(
          limb.tibiaRest.x + waveBoost * 0.35 + Math.sin(elapsed * 2.2) * 0.04,
          limb.tibiaRest.y,
          limb.tibiaRest.z + Math.sin(elapsed * 2.5) * 0.035
        );
      } else if (idx === 3) {
        const gestureReach =
          this.activeGesture === 'curious_tilt' || this.activeGesture === 'inspect_object'
            ? Math.sin(elapsed * 4.0) * 0.14
            : 0;
        limb.coxa.rotation.set(
          limb.coxaRest.x + swing * 0.22 - this.restSitBlend * 0.16,
          limb.coxaRest.y + swing * 0.16 + gestureReach,
          limb.coxaRest.z + lift * 0.16
        );
        limb.femur.rotation.set(
          limb.femurRest.x - lift * 0.22,
          limb.femurRest.y,
          limb.femurRest.z + Math.sin(elapsed * 1.7 + 1.2) * 0.04 * idleCalm
        );
        limb.tibia.rotation.set(
          limb.tibiaRest.x + Math.sin(elapsed * 1.9 + 0.8) * 0.03 * (1 - this.walkBlend),
          limb.tibiaRest.y,
          limb.tibiaRest.z
        );
      } else {
        const sideSign = idx === 0 ? 1 : -1;
        const microFlex = Math.sin(elapsed * 1.1 + idx * 1.7) * 0.025 * (1 - this.walkBlend);
        limb.coxa.rotation.set(
          limb.coxaRest.x + lift * 0.24 * sideSign - this.restSitBlend * 0.18 * sideSign + microFlex,
          limb.coxaRest.y + swing * 0.24,
          limb.coxaRest.z + lift * 0.18
        );
        limb.femur.rotation.set(
          limb.femurRest.x - lift * 0.28 + this.restSitBlend * 0.15 - microFlex * 0.8,
          limb.femurRest.y,
          limb.femurRest.z
        );
        limb.tibia.rotation.set(
          limb.tibiaRest.x + lift * 0.18,
          limb.tibiaRest.y,
          limb.tibiaRest.z
        );
      }
    });

    if (this.rockyMat) {
      this.rockyMat.emissive.copy(_baseEmissive).lerp(_chimeEmissive, this.chimeGlow * 0.72);
      this.rockyMat.emissiveIntensity = 0.09 + this.chimeGlow * 0.34;
    }
  }

  public dispose() {
    this.disposed = true;
    disposeObject3DTree(this.rootGroup);
  }
}
