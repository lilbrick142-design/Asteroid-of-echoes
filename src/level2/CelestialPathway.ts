import * as THREE from 'three';
import { disposeObject3DTree } from '../experiences/utils/proceduralShapes';

interface PathwayStep {
  group: THREE.Group;
  surfaceMesh: THREE.Mesh;
  inlayMat: THREE.MeshBasicMaterial;
  targetY: number;
  zCenter: number;
  pylonLeft: THREE.Mesh | null;
  pylonRight: THREE.Mesh | null;
}

export const PATHWAY_START_Z = -17.4;
export const PATHWAY_END_Z = -60.6;
export const PATHWAY_START_Y = 0.0;
export const PATHWAY_END_Y = 4.2;
export const PATHWAY_HALF_WIDTH = 2.85;

/**
 * Eased-linear rise curve capping adjacent tread ΔY at <= 0.197 m across 24 steps
 * (4.2 m total climb) while retaining smooth approach transitions at both landings.
 */
export function computePathwayRiseT(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const smoothT = c * c * (3 - 2 * c);
  return c * 0.75 + smoothT * 0.25;
}

/**
 * Physical 3D architectural bridge-staircase connecting Asteroid 1 (Asteroid of Echoes)
 * to Asteroid 2 (The Verdant Haven). Features wide overlapping beveled stone treads,
 * cantilevered structural under-trusses, low curb balustrades, luminaire inlays,
 * and smooth non-snagging collision bounds.
 */
export class CelestialPathway {
  public readonly rootGroup = new THREE.Group();

  private readonly steps: PathwayStep[] = [];
  private readonly walkableMeshes: THREE.Mesh[] = [];
  private readonly sparklePoints: THREE.Points;
  private readonly sparkleBasePos: Float32Array;
  private readonly railMat: THREE.MeshStandardMaterial;

  private formationProgress = 0;
  private isActivating = false;
  private isReady = false;
  private transformsSettled = false;

  constructor() {
    this.rootGroup.name = 'celestial_pathway';
    this.rootGroup.visible = false;

    const stepCount = 24;
    const totalLen = PATHWAY_START_Z - PATHWAY_END_Z; // 43.2m
    const stepDepth = totalLen / stepCount; // 1.8m
    const deckWidth = PATHWAY_HALF_WIDTH * 2 + 0.16; // 5.86m wide grand walkway

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x38415a,
      roughness: 0.66,
      metalness: 0.22,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x5f7191,
      roughness: 0.42,
      metalness: 0.62,
    });
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x262e42,
      roughness: 0.52,
      metalness: 0.68,
    });
    this.railMat = new THREE.MeshStandardMaterial({
      color: 0x7386a8,
      roughness: 0.36,
      metalness: 0.72,
    });

    const stepGeo = new THREE.BoxGeometry(deckWidth, 0.36, stepDepth + 0.26);
    const nosingGeo = new THREE.BoxGeometry(deckWidth + 0.14, 0.12, stepDepth + 0.14);
    const trussSpineGeo = new THREE.BoxGeometry(2.6, 0.38, stepDepth + 0.32);
    const crossStrutGeo = new THREE.BoxGeometry(deckWidth - 0.55, 0.14, 0.16);
    const curbGeo = new THREE.BoxGeometry(0.22, 0.22, stepDepth + 0.22);
    const centerStripGeo = new THREE.BoxGeometry(deckWidth - 1.4, 0.035, 0.12);
    const edgeInlayGeo = new THREE.BoxGeometry(0.11, 0.04, stepDepth * 0.66);
    const pylonGeo = new THREE.CylinderGeometry(0.055, 0.085, 1.38, 8);
    const lanternCapGeo = new THREE.OctahedronGeometry(0.11, 0);

    for (let i = 0; i < stepCount; i++) {
      const t = (i + 0.5) / stepCount;
      const z = THREE.MathUtils.lerp(PATHWAY_START_Z, PATHWAY_END_Z, t);
      const targetY = THREE.MathUtils.lerp(PATHWAY_START_Y, PATHWAY_END_Y, computePathwayRiseT(t));

      const stepGroup = new THREE.Group();
      stepGroup.position.set(0, targetY - 16, z);

      // Overlapping walkable stone tread
      const surfaceMesh = new THREE.Mesh(stepGeo, stoneMat);
      surfaceMesh.position.y = -0.18;
      surfaceMesh.receiveShadow = true;
      surfaceMesh.name = `celestial_step_${i}`;
      stepGroup.add(surfaceMesh);
      this.walkableMeshes.push(surfaceMesh);

      // Metallic bevel nosing collar
      const nosing = new THREE.Mesh(nosingGeo, trimMat);
      nosing.position.y = -0.32;
      stepGroup.add(nosing);

      // Structural under-truss spine & cross rib
      const spine = new THREE.Mesh(trussSpineGeo, trussMat);
      spine.position.y = -0.56;
      stepGroup.add(spine);

      const strut = new THREE.Mesh(crossStrutGeo, trussMat);
      strut.position.y = -0.45;
      stepGroup.add(strut);

      // Raised low side safety curbs
      const curbL = new THREE.Mesh(curbGeo, trimMat);
      curbL.position.set(-PATHWAY_HALF_WIDTH - 0.02, 0.09, 0);
      const curbR = new THREE.Mesh(curbGeo, trimMat);
      curbR.position.set(PATHWAY_HALF_WIDTH + 0.02, 0.09, 0);
      stepGroup.add(curbL, curbR);

      // Restrained recessed step-edge and tread luminaire inlays (no excessive bloom)
      const inlayMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x67cde0 : 0x94dfd0,
        transparent: true,
        opacity: 0.0,
      });

      const treadInlay = new THREE.Mesh(centerStripGeo, inlayMat);
      treadInlay.position.set(0, 0.015, stepDepth * 0.34);
      stepGroup.add(treadInlay);

      const edgeL = new THREE.Mesh(edgeInlayGeo, inlayMat);
      edgeL.position.set(-PATHWAY_HALF_WIDTH + 0.24, 0.015, 0);
      const edgeR = new THREE.Mesh(edgeInlayGeo, inlayMat);
      edgeR.position.set(PATHWAY_HALF_WIDTH - 0.24, 0.015, 0);
      stepGroup.add(edgeL, edgeR);

      let pylonLeft: THREE.Mesh | null = null;
      let pylonRight: THREE.Mesh | null = null;

      if (i % 4 === 0 || i === stepCount - 1) {
        pylonLeft = new THREE.Mesh(pylonGeo, this.railMat);
        pylonLeft.position.set(-PATHWAY_HALF_WIDTH - 0.04, 0.68, 0);
        stepGroup.add(pylonLeft);

        pylonRight = new THREE.Mesh(pylonGeo, this.railMat);
        pylonRight.position.set(PATHWAY_HALF_WIDTH + 0.04, 0.68, 0);
        stepGroup.add(pylonRight);

        const isNorthLanding = i === stepCount - 1;
        const orbMat = new THREE.MeshBasicMaterial({
          color: isNorthLanding ? 0xa4f4c8 : 0x8be4f2,
          transparent: true,
          opacity: isNorthLanding ? 0.92 : 0.78,
        });
        const orbL = new THREE.Mesh(lanternCapGeo, orbMat);
        orbL.position.set(0, isNorthLanding ? 0.96 : 0.84, 0);
        if (isNorthLanding) orbL.scale.setScalar(1.45);
        pylonLeft.add(orbL);

        const orbR = new THREE.Mesh(lanternCapGeo, orbMat);
        orbR.position.set(0, isNorthLanding ? 0.96 : 0.84, 0);
        if (isNorthLanding) orbR.scale.setScalar(1.45);
        pylonRight.add(orbR);

        // Clearer north-end landing guidance bollards & threshold light bar
        if (isNorthLanding) {
          const haloMat = new THREE.MeshBasicMaterial({
            color: 0x7be8b5,
            transparent: true,
            opacity: 0.72,
          });
          const ringGeo = new THREE.TorusGeometry(0.18, 0.024, 6, 16);
          const ringL = new THREE.Mesh(ringGeo, haloMat);
          ringL.rotation.x = Math.PI / 2;
          ringL.position.set(0, 0.72, 0);
          pylonLeft.add(ringL);
          const ringR = new THREE.Mesh(ringGeo, haloMat);
          ringR.rotation.x = Math.PI / 2;
          ringR.position.set(0, 0.72, 0);
          pylonRight.add(ringR);

          const thresholdBar = new THREE.Mesh(
            new THREE.BoxGeometry(deckWidth - 0.9, 0.045, 0.22),
            haloMat
          );
          thresholdBar.position.set(0, 0.022, -stepDepth * 0.42);
          stepGroup.add(thresholdBar);
        }
      }

      // Connective side handrail bars spanning along the stair incline
      if (i < stepCount - 1) {
        const nextT = (i + 1.5) / stepCount;
        const nextY = THREE.MathUtils.lerp(
          PATHWAY_START_Y,
          PATHWAY_END_Y,
          computePathwayRiseT(nextT)
        );
        const dy = nextY - targetY;
        const segLen = Math.hypot(stepDepth, dy) + 0.08;
        const slopeAngle = Math.atan2(dy, stepDepth);

        [-PATHWAY_HALF_WIDTH - 0.04, PATHWAY_HALF_WIDTH + 0.04].forEach((rx) => {
          const rail = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, segLen, 8),
            this.railMat
          );
          rail.rotation.x = Math.PI / 2 + slopeAngle;
          rail.position.set(rx, 0.94 + dy * 0.5, -stepDepth * 0.5);
          stepGroup.add(rail);
        });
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

    // Subtle luminous stardust motes floating beside the bridge corridor
    const count = 160;
    const pos = new Float32Array(count * 3);
    this.sparkleBasePos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      const x = (Math.random() - 0.5) * 7.6;
      const y = THREE.MathUtils.lerp(PATHWAY_START_Y, PATHWAY_END_Y, t) + 0.35 + Math.random() * 2.4;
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
        color: 0x8de2f2,
        size: 0.14,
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
      this.transformsSettled = false;
    } else if (!this.isReady && !this.isActivating) {
      this.formationProgress = 0;
      this.isActivating = true;
      this.transformsSettled = false;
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
   * Returns exact ground Y along the celestial bridge-staircase if (x, z) is on the walkable deck.
   */
  public getWalkableHeight(x: number, z: number): number | null {
    if (!this.isPathwayAccessible()) return null;
    if (Math.abs(x) > PATHWAY_HALF_WIDTH) return null;
    if (z > PATHWAY_START_Z + 0.8 || z < PATHWAY_END_Z - 1.2) return null;

    const t = THREE.MathUtils.clamp(
      (PATHWAY_START_Z - z) / (PATHWAY_START_Z - PATHWAY_END_Z),
      0,
      1
    );
    return THREE.MathUtils.lerp(PATHWAY_START_Y, PATHWAY_END_Y, computePathwayRiseT(t));
  }

  public update(delta: number, elapsed: number) {
    if (!this.rootGroup.visible) return;

    if (this.isActivating) {
      this.formationProgress = Math.min(1, this.formationProgress + delta * 0.24);
      if (this.formationProgress >= 1) {
        this.isActivating = false;
        this.isReady = true;
        this.transformsSettled = false;
      }
    }

    const n = this.steps.length;
    const fullyFormed = this.isFullyFormed();
    const needsTransformUpdate = !fullyFormed || !this.transformsSettled;

    for (let i = 0; i < n; i++) {
      const s = this.steps[i];
      let ease = 1;

      if (needsTransformUpdate) {
        if (fullyFormed) {
          s.group.position.y = s.targetY;
          s.group.scale.setScalar(1);
          s.group.updateMatrixWorld(true);
        } else {
          const delay = (i / n) * 0.68;
          const localP = THREE.MathUtils.clamp((this.formationProgress - delay) / 0.32, 0, 1);
          ease = 1 - Math.pow(1 - localP, 3);
          s.group.position.y = THREE.MathUtils.lerp(s.targetY - 14, s.targetY, ease);
          s.group.scale.setScalar(0.68 + 0.32 * ease);
          s.group.updateMatrixWorld(true);
        }
      }

      s.inlayMat.opacity = ease * (0.34 + 0.11 * Math.sin(elapsed * 2.0 - i * 0.4));

      if (s.pylonLeft) {
        const orb = s.pylonLeft.children[0];
        if (orb) orb.rotation.y = elapsed * 1.4 + i;
      }
      if (s.pylonRight) {
        const orb = s.pylonRight.children[0];
        if (orb) orb.rotation.y = -elapsed * 1.4 + i;
      }
    }

    if (fullyFormed && !this.transformsSettled) {
      this.transformsSettled = true;
    }

    const spMat = this.sparklePoints.material as THREE.PointsMaterial;
    spMat.opacity = this.formationProgress * 0.42;
    const arr = this.sparklePoints.geometry.attributes.position.array as Float32Array;
    const count = arr.length / 3;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] = this.sparkleBasePos[i * 3 + 1] + Math.sin(elapsed * 1.2 + i * 0.7) * 0.24;
    }
    this.sparklePoints.geometry.attributes.position.needsUpdate = true;
  }

  public dispose() {
    disposeObject3DTree(this.rootGroup);
  }
}
