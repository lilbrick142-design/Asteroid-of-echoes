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

export type RockyGesture = 'none' | 'wave' | 'curious_tilt' | 'chime_nod';

/**
 * Loads the actual supplied Rocky Eridian model (/models/rocky.glb) built from
 * statue_unsupported.stl with a 17-bone radial 5-limb SkinnedMesh rig,
 * and drives natural skeletal animations:
 *  - Breathing carapace pulse
 *  - 5-limb organic walking gait synchronized to velocity
 *  - Wave greeting with his raised two-claw Eridian arm (Limb_4_RightFront)
 *  - Settled resting posture in the observation window nook
 *  - Curious carapace tilts & warm mineral glow when chiming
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

            // Enhance Eridian stone PBR material with vertex AO colors + subtle warm mineral shimmer
            const mat = new THREE.MeshStandardMaterial({
              vertexColors: true,
              color: 0xe6dac9,
              emissive: 0x3b2a1a,
              emissiveIntensity: 0.08,
              roughness: 0.74,
              metalness: 0.16,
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
    if (gesture === 'wave' || gesture === 'chime_nod') {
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
    this.chimeGlow = Math.max(0, this.chimeGlow - delta * 0.9);

    if (this.gestureTimer > 0) {
      this.gestureTimer = Math.max(0, this.gestureTimer - delta);
      if (this.gestureTimer <= 0) {
        this.activeGesture = 'none';
      }
    }

    if (this.walkBlend > 0.03) {
      this.walkPhase += delta * (4.6 + speedMps * 3.8);
    }

    const breath = Math.sin(elapsed * 2.1) * 0.012;
    const walkBob = Math.abs(Math.sin(this.walkPhase * 2)) * 0.024 * this.walkBlend;

    // Carapace breathing, walking bounce, resting settle, and curious tilts
    if (this.carapaceBone) {
      let tiltX = 0;
      let tiltZ = 0;
      let yawTwist = 0;

      if (this.activeGesture === 'curious_tilt') {
        const s = Math.sin(Math.min(1, this.gestureTimer) * Math.PI);
        tiltZ = 0.16 * s;
        tiltX = 0.08 * s;
      } else if (this.activeGesture === 'chime_nod') {
        tiltX = Math.sin(elapsed * 9.0) * 0.08 * Math.min(1, this.gestureTimer);
      } else if (this.activeGesture === 'wave') {
        tiltZ = -0.1 * Math.sin(Math.min(1, this.gestureTimer * 0.7) * Math.PI);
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
    // Limb indices:
    //  0: RightRear, 1: LeftRear, 2: LeftMid, 3: LeftFront, 4: RightFront (iconic raised wave arm)
    const phaseOffsets = [0.0, Math.PI, Math.PI * 0.4, Math.PI * 1.4, Math.PI * 0.8];

    this.limbs.forEach((limb, idx) => {
      if (!limb.coxa || !limb.femur || !limb.tibia) return;
      const ph = this.walkPhase + phaseOffsets[idx];
      const swing = Math.sin(ph) * this.walkBlend;
      const lift = Math.max(0, Math.cos(ph)) * this.walkBlend;

      if (idx === 4) {
        // Raised Eridian waving/greeting arm (Limb_4_RightFront)
        const waveBoost =
          this.activeGesture === 'wave'
            ? Math.sin(elapsed * 8.5) * 0.28 * Math.min(1, this.gestureTimer * 1.5)
            : 0;
        const idleSway = Math.sin(elapsed * 1.4 + 0.5) * 0.045;
        // Gently lower arm slightly when walking or resting so silhouette stays organic
        const restLower = this.restSitBlend * 0.28 + this.walkBlend * 0.14;

        limb.coxa.rotation.set(
          limb.coxaRest.x + restLower - waveBoost * 0.35,
          limb.coxaRest.y + swing * 0.14 + idleSway,
          limb.coxaRest.z + waveBoost * 0.65 - restLower * 0.4
        );
        limb.femur.rotation.set(
          limb.femurRest.x + waveBoost * 0.5 + lift * 0.12,
          limb.femurRest.y,
          limb.femurRest.z + idleSway * 1.4
        );
        limb.tibia.rotation.set(
          limb.tibiaRest.x + waveBoost * 0.35,
          limb.tibiaRest.y,
          limb.tibiaRest.z + Math.sin(elapsed * 2.5) * 0.03
        );
      } else if (idx === 3) {
        // Forward-left arm (Limb_3_LeftFront): reaches/balances & assists when gesturing
        const gestureReach =
          this.activeGesture === 'curious_tilt'
            ? Math.sin(elapsed * 4.0) * 0.12
            : 0;
        limb.coxa.rotation.set(
          limb.coxaRest.x + swing * 0.22 - this.restSitBlend * 0.16,
          limb.coxaRest.y + swing * 0.16 + gestureReach,
          limb.coxaRest.z + lift * 0.16
        );
        limb.femur.rotation.set(
          limb.femurRest.x - lift * 0.22,
          limb.femurRest.y,
          limb.femurRest.z + Math.sin(elapsed * 1.7 + 1.2) * 0.035
        );
        limb.tibia.rotation.copy(limb.tibiaRest);
      } else {
        // Primary standing/walking legs (Limbs 0, 1, 2)
        const sideSign = idx === 0 ? 1 : -1;
        limb.coxa.rotation.set(
          limb.coxaRest.x + lift * 0.24 * sideSign - this.restSitBlend * 0.18 * sideSign,
          limb.coxaRest.y + swing * 0.24,
          limb.coxaRest.z + lift * 0.18
        );
        limb.femur.rotation.set(
          limb.femurRest.x - lift * 0.28 + this.restSitBlend * 0.15,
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
      this.rockyMat.emissiveIntensity = 0.07 + this.chimeGlow * 0.28;
    }
  }

  public dispose() {
    this.disposed = true;
    disposeObject3DTree(this.rootGroup);
  }
}
