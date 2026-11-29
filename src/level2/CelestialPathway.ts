import * as THREE from 'three';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';

interface PathwayStep {
  group: THREE.Group;
  surfaceMesh: THREE.Mesh;
  inlayMat: THREE.MeshBasicMaterial;
  targetY: number;
  zCenter: number;
  pylonLeft: THREE.Mesh;
  pylonRight: THREE.Mesh;
}

export const PATHWAY_START_Z = -17.4;
export const PATHWAY_END_Z = -60.6;
export const PATHWAY_START_Y = 0.0;
export const PATHWAY_END_Y = 4.2;
export const PATHWAY_HALF_WIDTH = 2.25;

/**
 * Physical 3D celestial staircase connecting Asteroid 1 (Asteroid of Echoes)
 * to Asteroid 2 (The Verdant Haven).
 */
export class CelestialPathway {
  public readonly rootGroup = new THREE.Group();

  private readonly steps: PathwayStep[] = [];
  private readonly walkableMeshes: THREE.Mesh[] = [];
  private readonly sparklePoints: THREE.Points;
  private readonly sparkleBasePos: Float32Array;

  private formationProgress = 0;
  private isActivating = false;
  private isReady = false;

  constructor() {
    this.rootGroup.name = 'celestial_pathway';
    this.rootGroup.visible = false;

    const stepCount = 18;
    const totalLen = PATHWAY_START_Z - PATHWAY_END_Z; // positive distance
    const stepDepth = totalLen / stepCount;

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x3b4261,
      roughness: 0.62,
      metalness: 0.24,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x7084a8,
      roughness: 0.38,
      metalness: 0.62,
    });

    const stepGeo = new THREE.BoxGeometry(4.6, 0.42, stepDepth + 0.16);
    const bevelTrimGeo = new THREE.BoxGeometry(4.78, 0.12, stepDepth + 0.08);
    const inlayGeo = new THREE.BoxGeometry(3.8, 0.05, 0.14);
    const pylonGeo = new THREE.CylinderGeometry(0.05, 0.08, 1.35, 6);

    for (let i = 0; i < stepCount; i++) {
      const t = (i + 0.5) / stepCount;
      const z = THREE.MathUtils.lerp(PATHWAY_START_Z, PATHWAY_END_Z, t);
      // Smooth S-curve elevation gain so stepping up feels seamless and regal
      const smoothT = t * t * (3 - 2 * t);
      const targetY = THREE.MathUtils.lerp(PATHWAY_START_Y, PATHWAY_END_Y, smoothT);

      const stepGroup = new THREE.Group();
      stepGroup.position.set(0, targetY - 16, z);

      const surfaceMesh = new THREE.Mesh(stepGeo, stoneMat);
      surfaceMesh.position.y = -0.21;
      surfaceMesh.receiveShadow = true;
      surfaceMesh.name = `celestial_step_${i}`;
      stepGroup.add(surfaceMesh);
      this.walkableMeshes.push(surfaceMesh);

      const trim = new THREE.Mesh(bevelTrimGeo, trimMat);
      trim.position.y = -0.36;
      stepGroup.add(trim);

      const inlayMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x7bdff2 : 0xb8f2e6,
        transparent: true,
        opacity: 0.0,
      });
      const inlay = new THREE.Mesh(inlayGeo, inlayMat);
      inlay.position.set(0, 0.01, stepDepth * 0.32);
      stepGroup.add(inlay);

      const pylonLeft = new THREE.Mesh(pylonGeo, trimMat);
      pylonLeft.position.set(-2.32, 0.55, 0);
      pylonLeft.visible = i % 3 === 0;
      stepGroup.add(pylonLeft);

      const pylonRight = new THREE.Mesh(pylonGeo, trimMat);
      pylonRight.position.set(2.32, 0.55, 0);
      pylonRight.visible = i % 3 === 0;
      stepGroup.add(pylonRight);

      if (i % 3 === 0) {
        const orbMat = new THREE.MeshBasicMaterial({
          color: 0x9bf6ff,
          transparent: true,
          opacity: 0.85,
        });
        const orbGeo = new THREE.OctahedronGeometry(0.11, 0);
        const orbL = new THREE.Mesh(orbGeo, orbMat);
        orbL.position.set(0, 0.84, 0);
        pylonLeft.add(orbL);

        const orbR = new THREE.Mesh(orbGeo, orbMat);
        orbR.position.set(0, 0.84, 0);
        pylonRight.add(orbR);
      }

      this.rootGroup.add(stepGroup);
      this.steps.push({
        group: stepGroup,
        surfaceMesh,
        inlayMat,
        targetY,
        zCenter: z,
        pylonLeft,
        pylonRight,
      });
    }

    // Controlled luminous dust particles drifting softly along the pathway
    const count = 160;
    const pos = new Float32Array(count * 3);
    this.sparkleBasePos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      const x = (Math.random() - 0.5) * 6.4;
      const y = THREE.MathUtils.lerp(PATHWAY_START_Y, PATHWAY_END_Y, t) + 0.3 + Math.random() * 2.4;
      const z = THREE.MathUtils.lerp(PATHWAY_START_Z, PATHWAY_END_Z, t);
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      this.sparkleBasePos[i * 3] = x;
      this.sparkleBasePos[i * 3 + 1] = y;
      this.sparkleBasePos[i * 3 + 2] = z;
    }
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparklePoints = new THREE.Points(
      spGeo,
      new THREE.PointsMaterial({
        color: 0x9bf6ff,
        size: 0.16,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rootGroup.add(this.sparklePoints);
  }

  public activate(instant = false) {
    this.rootGroup.visible = true;
    if (instant) {
      this.formationProgress = 1;
      this.isActivating = false;
      this.isReady = true;
    } else if (!this.isReady && !this.isActivating) {
      this.formationProgress = 0;
      this.isActivating = true;
    }
  }

  public isPathwayAccessible(): boolean {
    return this.formationProgress >= 0.85;
  }

  public isFullyFormed(): boolean {
    return this.isReady;
  }

  public getWalkableMeshes(): THREE.Mesh[] {
    return this.walkableMeshes;
  }

  /**
   * Returns exact ground Y along the celestial staircase if (x, z) is on the walkable bridge corridor.
   */
  public getWalkableHeight(x: number, z: number): number | null {
    if (!this.isPathwayAccessible()) return null;
    if (Math.abs(x) > PATHWAY_HALF_WIDTH) return null;
    if (z > PATHWAY_START_Z + 0.6 || z < PATHWAY_END_Z - 0.6) return null;

    const t = THREE.MathUtils.clamp(
      (PATHWAY_START_Z - z) / (PATHWAY_START_Z - PATHWAY_END_Z),
      0,
      1
    );
    const smoothT = t * t * (3 - 2 * t);
    return THREE.MathUtils.lerp(PATHWAY_START_Y, PATHWAY_END_Y, smoothT);
  }

  public update(delta: number, elapsed: number) {
    if (!this.rootGroup.visible) return;

    if (this.isActivating) {
      this.formationProgress = Math.min(1, this.formationProgress + delta * 0.24);
      if (this.formationProgress >= 1) {
        this.isActivating = false;
        this.isReady = true;
      }
    }

    const n = this.steps.length;
    for (let i = 0; i < n; i++) {
      const s = this.steps[i];
      const delay = (i / n) * 0.68;
      const localP = THREE.MathUtils.clamp((this.formationProgress - delay) / 0.32, 0, 1);
      const ease = 1 - Math.pow(1 - localP, 3);

      s.group.position.y = THREE.MathUtils.lerp(s.targetY - 14, s.targetY, ease);
      s.group.scale.setScalar(0.65 + 0.35 * ease);
      s.group.updateMatrixWorld(true);
      s.inlayMat.opacity = ease * (0.42 + 0.14 * Math.sin(elapsed * 2.2 - i * 0.45));

      if (s.pylonLeft.visible) {
        s.pylonLeft.children.forEach((c) => {
          c.rotation.y = elapsed * 1.5 + i;
        });
        s.pylonRight.children.forEach((c) => {
          c.rotation.y = -elapsed * 1.5 + i;
        });
      }
    }

    // Gentle floating energy motes along formed steps
    const spMat = this.sparklePoints.material as THREE.PointsMaterial;
    spMat.opacity = this.formationProgress * 0.55;
    const arr = this.sparklePoints.geometry.attributes.position.array as Float32Array;
    const count = arr.length / 3;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] = this.sparkleBasePos[i * 3 + 1] + Math.sin(elapsed * 1.3 + i * 0.7) * 0.28;
    }
    this.sparklePoints.geometry.attributes.position.needsUpdate = true;
  }

  public dispose() {
    disposeObject3DTree(this.rootGroup);
  }
}
