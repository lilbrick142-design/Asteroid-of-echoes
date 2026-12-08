import * as THREE from 'three';
import { SongItem } from '../types';
import {
  CameraOverrideTarget,
  ExperienceFrameState,
  ExperiencePromptInfo,
  ExperienceSceneHandles,
  ISongExperience,
} from './types';
import { audioEngine } from '../services/audioEngine';
import { createSoftGlowTexture, disposeObject3DTree } from './utils/proceduralShapes';

// Deep atmospheric navy-indigo palette with warm beige, champagne gold & twilight lavender accents
const _beigeFog = new THREE.Color(0x0b081b);
const _beigeAmbient = new THREE.Color(0x2a2142);
const _beigeHemiSky = new THREE.Color(0xd8c3b8);
const _beigeHemiGround = new THREE.Color(0x161028);
const _beigeSun = new THREE.Color(0xffe6c7);
const _beigeCyan = new THREE.Color(0x8ecae6);
const _beigePink = new THREE.Color(0xd99ac5);
const _beigeIsland = new THREE.Color(0x221c38);
const _beigePath = new THREE.Color(0xc9ad93);

const _nebulaA = new THREE.Color(0x1d1747);
const _nebulaB = new THREE.Color(0x52489c);
const _nebulaC = new THREE.Color(0xe6ccb2);

const _stageCenter = new THREE.Vector3(0, 4.1, -10.5);
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
const _wristWorldA = new THREE.Vector3();
const _wristWorldB = new THREE.Vector3();
const _handMid = new THREE.Vector3();
const _handDelta = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _bridgeQuat = new THREE.Quaternion();

const CAMERA_ANGLE_LABELS = ['Intimate Waltz', 'Wide Stage', 'Overhead Spin', 'Silhouettes'] as const;

interface HumanoidDancerRig {
  root: THREE.Group;
  pelvisPivot: THREE.Group;
  spinePivot: THREE.Group;
  chestPivot: THREE.Group;
  neckPivot: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  drapeMesh: THREE.Mesh;
  drapeMat: THREE.MeshPhysicalMaterial;
  leftWristTip: THREE.Object3D;
  rightWristTip: THREE.Object3D;
}

interface DancerPalette {
  bodyColor: number;
  bodyEmissive: number;
  accentColor: number;
  accentEmissive: number;
  drapeColor: number;
  hasFlowingSkirt: boolean;
}

function createSculptedHumanoid(palette: DancerPalette): HumanoidDancerRig {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: palette.bodyColor,
    emissive: palette.bodyEmissive,
    emissiveIntensity: 0.24,
    roughness: 0.30,
    metalness: 0.08,
    sheen: 0.85,
    sheenColor: new THREE.Color(0xfff1e6),
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.accentColor,
    emissive: palette.accentEmissive,
    emissiveIntensity: 0.36,
    roughness: 0.22,
    metalness: 0.42,
  });

  const drapeMat = new THREE.MeshPhysicalMaterial({
    color: palette.drapeColor,
    emissive: palette.accentEmissive,
    emissiveIntensity: 0.22,
    roughness: 0.36,
    metalness: 0.06,
    sheen: 0.95,
    sheenColor: new THREE.Color(0xffe5ec),
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  // Pelvis anchor (~1.06m above floor)
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.y = 1.06;
  root.add(pelvisPivot);

  // Sculpted torso/waist profile using LatheGeometry
  const waistPoints = palette.hasFlowingSkirt
    ? [
        new THREE.Vector2(0.01, -0.14),
        new THREE.Vector2(0.15, -0.06),
        new THREE.Vector2(0.11, 0.14),
        new THREE.Vector2(0.145, 0.34),
        new THREE.Vector2(0.17, 0.48),
        new THREE.Vector2(0.08, 0.56),
      ]
    : [
        new THREE.Vector2(0.01, -0.14),
        new THREE.Vector2(0.145, -0.05),
        new THREE.Vector2(0.125, 0.15),
        new THREE.Vector2(0.185, 0.38),
        new THREE.Vector2(0.20, 0.50),
        new THREE.Vector2(0.09, 0.57),
      ];
  const torsoGeo = new THREE.LatheGeometry(waistPoints, 18);

  const spinePivot = new THREE.Group();
  pelvisPivot.add(spinePivot);

  const torsoMesh = new THREE.Mesh(torsoGeo, bodyMat);
  torsoMesh.scale.set(1.06, 1.0, 0.78);
  spinePivot.add(torsoMesh);

  // Glowing golden/pearl waist ribbon sash
  const sashGeo = new THREE.TorusGeometry(palette.hasFlowingSkirt ? 0.125 : 0.138, 0.018, 8, 24);
  sashGeo.rotateX(Math.PI / 2);
  const sashMesh = new THREE.Mesh(sashGeo, accentMat);
  sashMesh.position.y = 0.14;
  sashMesh.scale.set(1.06, 1, 0.8);
  spinePivot.add(sashMesh);

  const chestPivot = new THREE.Group();
  chestPivot.position.y = 0.46;
  spinePivot.add(chestPivot);

  // Flowing skirt or draped coat-shawl
  let drapeGeo: THREE.BufferGeometry;
  if (palette.hasFlowingSkirt) {
    const skirtPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const r = 0.125 + Math.pow(t, 1.2) * 0.44;
      const y = 0.08 - t * 0.82;
      skirtPts.push(new THREE.Vector2(r, y));
    }
    drapeGeo = new THREE.LatheGeometry(skirtPts, 28);
    // Subtle vertical fabric pleats
    const pos = drapeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const pleat = 1.0 + Math.sin(ang * 9.0) * 0.065 * Math.min(1, (-vy + 0.08) / 0.75);
      pos.setX(i, vx * pleat);
      pos.setZ(i, vz * pleat);
    }
    drapeGeo.computeVertexNormals();
  } else {
    // Graceful tailored sash/cape tail curving down the back
    const capePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      capePts.push(new THREE.Vector2(0.15 + t * 0.22, 0.02 - t * 0.76));
    }
    drapeGeo = new THREE.LatheGeometry(capePts, 16, Math.PI * 0.6, Math.PI * 0.8);
  }
  const drapeMesh = new THREE.Mesh(drapeGeo, drapeMat);
  drapeMesh.position.y = palette.hasFlowingSkirt ? 0.04 : 0.0;
  pelvisPivot.add(drapeMesh);

  // Neck & Head + luminous subtle silhouette halo/hair ornament
  const neckPivot = new THREE.Group();
  neckPivot.position.y = 0.12;
  chestPivot.add(neckPivot);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.056, 0.13, 12), bodyMat);
  neckMesh.position.y = 0.05;
  neckPivot.add(neckMesh);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 20), bodyMat);
  headMesh.scale.set(0.92, 1.12, 0.98);
  headMesh.position.y = 0.21;
  neckPivot.add(headMesh);

  // Sculpted subtle chin/facial bridge and hair chignon so head silhouette & facing read clearly
  const faceProfile = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), bodyMat);
  faceProfile.position.set(0, 0.2, 0.092);
  faceProfile.scale.set(0.7, 0.95, 0.55);
  neckPivot.add(faceProfile);

  const hairAccent = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 14), accentMat);
  hairAccent.position.set(0, 0.24, -0.095);
  hairAccent.scale.set(0.95, 0.88, 1.15);
  neckPivot.add(hairAccent);

  const haloArcGeo = new THREE.TorusGeometry(0.16, 0.012, 8, 28, Math.PI * 1.25);
  const haloArc = new THREE.Mesh(haloArcGeo, accentMat);
  haloArc.position.set(0, 0.25, -0.02);
  haloArc.rotation.set(0.35, 0, Math.PI * 0.12);
  neckPivot.add(haloArc);

  // Arms Builder (Shoulder Joint + Upper Arm + Elbow Joint + Forearm + Delicate Hand + Wrist Trail Anchor)
  const shoulderX = palette.hasFlowingSkirt ? 0.175 : 0.205;
  const upperArmGeo = new THREE.CapsuleGeometry(0.042, 0.26, 6, 12);
  const forearmGeo = new THREE.CapsuleGeometry(0.034, 0.25, 6, 12);
  const shoulderJointGeo = new THREE.SphereGeometry(0.05, 10, 10);
  const elbowJointGeo = new THREE.SphereGeometry(0.04, 10, 10);
  const handGeo = new THREE.SphereGeometry(0.038, 10, 10);
  handGeo.scale(0.85, 1.3, 0.65);

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderX, 0.04, 0);
    chestPivot.add(shoulder);

    shoulder.add(new THREE.Mesh(shoulderJointGeo, bodyMat));

    const upper = new THREE.Mesh(upperArmGeo, bodyMat);
    upper.position.y = -0.15;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.30;
    shoulder.add(elbow);

    elbow.add(new THREE.Mesh(elbowJointGeo, bodyMat));

    const lower = new THREE.Mesh(forearmGeo, bodyMat);
    lower.position.y = -0.14;
    elbow.add(lower);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.009, 6, 16), accentMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.25;
    elbow.add(cuff);

    const hand = new THREE.Mesh(handGeo, bodyMat);
    hand.position.y = -0.30;
    elbow.add(hand);

    const wristTip = new THREE.Object3D();
    wristTip.position.y = -0.30;
    elbow.add(wristTip);

    return { shoulder, elbow, wristTip };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs Builder (Hip Joint + Thigh + Knee Joint + Calf + Graceful Pointed Foot)
  const thighGeo = new THREE.CapsuleGeometry(0.062, 0.40, 6, 12);
  const calfGeo = new THREE.CapsuleGeometry(0.045, 0.40, 6, 12);
  const hipJointGeo = new THREE.SphereGeometry(0.068, 10, 10);
  const kneeJointGeo = new THREE.SphereGeometry(0.052, 10, 10);
  const footGeo = new THREE.CapsuleGeometry(0.036, 0.12, 6, 10);
  footGeo.rotateX(Math.PI / 2);

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.06, 0);
    pelvisPivot.add(hip);

    hip.add(new THREE.Mesh(hipJointGeo, bodyMat));

    const thigh = new THREE.Mesh(thighGeo, bodyMat);
    thigh.position.y = -0.24;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.49;
    hip.add(knee);

    knee.add(new THREE.Mesh(kneeJointGeo, bodyMat));

    const calf = new THREE.Mesh(calfGeo, bodyMat);
    calf.position.y = -0.24;
    knee.add(calf);

    const foot = new THREE.Mesh(footGeo, accentMat);
    foot.position.set(0, -0.49, 0.055);
    knee.add(foot);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    pelvisPivot,
    spinePivot,
    chestPivot,
    neckPivot,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    drapeMesh,
    drapeMat,
    leftWristTip: leftArm.wristTip,
    rightWristTip: rightArm.wristTip,
  };
}

export class BeigeDanceExperience implements ISongExperience {
  public readonly song: SongItem;
  public readonly rootGroup = new THREE.Group();

  private stageGroup = new THREE.Group();
  private glowTexture: THREE.CanvasTexture | null = null;

  private dancerA: HumanoidDancerRig | null = null;
  private dancerB: HumanoidDancerRig | null = null;
  private stageRingInner: THREE.Mesh | null = null;
  private stageRingOuter: THREE.Mesh | null = null;
  private astrolabeRingA: THREE.Mesh | null = null;
  private astrolabeRingB: THREE.Mesh | null = null;

  private keyLight: THREE.PointLight | null = null;
  private rimLight: THREE.PointLight | null = null;

  // Flowing golden & lavender-rose ribbon trails emitted by the dancers' wrists
  private trailPointsA: THREE.Points | null = null;
  private trailPosA: Float32Array | null = null;
  private trailPointsB: THREE.Points | null = null;
  private trailPosB: Float32Array | null = null;
  private trailCount = 72;

  private ambientDust: THREE.Points | null = null;
  private handBridgeMesh: THREE.Mesh | null = null;
  private handBridgeMat: THREE.MeshBasicMaterial | null = null;
  private handClaspSprite: THREE.Sprite | null = null;
  private surgeHaloRing: THREE.Mesh | null = null;
  private surgeHaloMat: THREE.MeshBasicMaterial | null = null;
  private spotlightCone: THREE.Mesh | null = null;
  private spotlightConeMat: THREE.MeshBasicMaterial | null = null;

  private stageOrbitAngle = 0;
  private surgePulse = 0;
  private bowPulse = 0;
  private spotlightBoost = false;
  private spotlightBlend = 0;
  private cameraAngleIndex = 0;
  private latestEmbraceWeight = 0;

  constructor(song: SongItem) {
    this.song = song;
    this.rootGroup.name = 'experience_beige_dance';
  }

  public enter(handles: ExperienceSceneHandles): void {
    this.stageOrbitAngle = 0;
    this.surgePulse = 0;
    this.bowPulse = 0;
    this.spotlightBoost = false;
    this.spotlightBlend = 0;
    this.cameraAngleIndex = 0;
    this.latestEmbraceWeight = 0;
    this.glowTexture = createSoftGlowTexture(96);
    this.glowTexture.userData.sharedAsset = false;

    this.stageGroup.position.copy(_stageCenter);
    this.rootGroup.add(this.stageGroup);

    // 1. Floating Dreamy Cosmic Dance Stage with Subtle Rim Rings
    const stageRadius = Number(this.song.experienceParams.stageRadius) || 5.2;
    const stageDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(stageRadius, stageRadius * 0.9, 0.24, 56),
      new THREE.MeshStandardMaterial({
        color: 0x16122b,
        emissive: 0x241944,
        emissiveIntensity: 0.3,
        roughness: 0.26,
        metalness: 0.55,
        transparent: true,
        opacity: 0.9,
      })
    );
    stageDisc.position.y = -0.14;
    stageDisc.receiveShadow = true;
    this.stageGroup.add(stageDisc);

    // Soft glowing concentric golden & violet stage rings
    this.stageRingInner = new THREE.Mesh(
      new THREE.RingGeometry(stageRadius * 0.62, stageRadius * 0.65, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xe6ccb2,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.stageRingInner.position.y = 0.01;
    this.stageGroup.add(this.stageRingInner);

    this.stageRingOuter = new THREE.Mesh(
      new THREE.RingGeometry(stageRadius * 0.94, stageRadius * 0.985, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xc8b6ff,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.stageRingOuter.position.y = 0.01;
    this.stageGroup.add(this.stageRingOuter);

    // Precessing celestial astrolabe horizon rings framing the dancers
    const astroMat = new THREE.MeshStandardMaterial({
      color: 0xd8c3a5,
      emissive: 0x5c462e,
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.72,
    });
    this.astrolabeRingA = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.032, 8, 64), astroMat);
    this.astrolabeRingA.position.y = 1.6;
    this.astrolabeRingA.rotation.set(Math.PI * 0.42, 0.2, 0.15);
    this.stageGroup.add(this.astrolabeRingA);

    this.astrolabeRingB = new THREE.Mesh(new THREE.TorusGeometry(8.1, 0.025, 8, 64), astroMat);
    this.astrolabeRingB.position.y = 1.6;
    this.astrolabeRingB.rotation.set(-Math.PI * 0.36, -0.3, 0.22);
    this.stageGroup.add(this.astrolabeRingB);

    // 2. Two Sculpted Articulated 3D Humanoid Dancers
    // Partner A: Warm Ivory-Beige Silhouette with Champagne Gold Trim
    this.dancerA = createSculptedHumanoid({
      bodyColor: 0xf4e4d4,
      bodyEmissive: 0x7c5c43,
      accentColor: 0xffd6a5,
      accentEmissive: 0xb87d3b,
      drapeColor: 0xe6ccb2,
      hasFlowingSkirt: false,
    });
    this.dancerA.root.scale.setScalar(1.22);
    this.stageGroup.add(this.dancerA.root);

    // Partner B: Soft Lavender-Pearl Silhouette with Dusty Rose Flowing Dress
    this.dancerB = createSculptedHumanoid({
      bodyColor: 0xe9dff7,
      bodyEmissive: 0x5c437a,
      accentColor: 0xffcad4,
      accentEmissive: 0xa25b78,
      drapeColor: 0xd8b4e2,
      hasFlowingSkirt: true,
    });
    this.dancerB.root.scale.setScalar(1.16);
    this.stageGroup.add(this.dancerB.root);

    // Three-point stage lighting separating silhouettes cleanly against midnight indigo space
    this.keyLight = new THREE.PointLight(0xffe6c7, 2.6, 26);
    this.keyLight.position.set(3.5, 6.2, 4.5);
    this.stageGroup.add(this.keyLight);

    this.rimLight = new THREE.PointLight(0xb8c0ff, 2.4, 24);
    this.rimLight.position.set(-4.0, 5.0, -5.0);
    this.stageGroup.add(this.rimLight);

    // 3. Flowing Wrist Ribbon Trails (Gold & Twilight Rose)
    const createTrail = (colorHex: number): { pts: THREE.Points; arr: Float32Array } => {
      const arr = new Float32Array(this.trailCount * 3);
      const cols = new Float32Array(this.trailCount * 3);
      const c = new THREE.Color(colorHex);
      for (let i = 0; i < this.trailCount; i++) {
        const fade = Math.pow(1 - i / this.trailCount, 1.3);
        cols[i * 3] = c.r * fade;
        cols[i * 3 + 1] = c.g * fade;
        cols[i * 3 + 2] = c.b * fade;
        arr[i * 3 + 1] = _stageCenter.y + 1.5;
        arr[i * 3 + 2] = _stageCenter.z;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const pts = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          map: this.glowTexture,
          size: 0.52,
          vertexColors: true,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      pts.frustumCulled = false;
      this.rootGroup.add(pts);
      return { pts, arr };
    };

    const tA = createTrail(0xffd6a5);
    this.trailPointsA = tA.pts;
    this.trailPosA = tA.arr;

    const tB = createTrail(0xe0aaff);
    this.trailPointsB = tB.pts;
    this.trailPosB = tB.arr;

    // 4. Gently Drifting Ambient Stage Dust
    const dustCount = Number(this.song.experienceParams.trailParticles) || 160;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.2 + Math.random() * 7.8;
      dustPos[i * 3] = Math.cos(a) * r;
      dustPos[i * 3 + 1] = 0.4 + Math.random() * 5.2;
      dustPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.ambientDust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        map: this.glowTexture,
        color: 0xf4d5bd,
        size: 0.28,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.stageGroup.add(this.ambientDust);

    // 5. Joined-hand starlight clasp bridge connecting partners cleanly during waltz & embrace
    const bridgeGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.0, 8, 1, true);
    this.handBridgeMat = new THREE.MeshBasicMaterial({
      color: 0xffe6c7,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.handBridgeMesh = new THREE.Mesh(bridgeGeo, this.handBridgeMat);
    this.handBridgeMesh.visible = false;
    this.rootGroup.add(this.handBridgeMesh);

    this.handClaspSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0xffe2ba,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.handClaspSprite.scale.setScalar(0.56);
    this.handClaspSprite.visible = false;
    this.rootGroup.add(this.handClaspSprite);

    // 6. Interactive Golden Duet Starlight Surge Halo Ring
    const surgeGeo = new THREE.RingGeometry(0.84, 1.0, 64).rotateX(-Math.PI / 2);
    this.surgeHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffe0b5,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.surgeHaloRing = new THREE.Mesh(surgeGeo, this.surgeHaloMat);
    this.surgeHaloRing.position.y = 0.03;
    this.surgeHaloRing.visible = false;
    this.stageGroup.add(this.surgeHaloRing);

    // 7. Subtle Overhead Volumetric Spotlight Cone (toggled via F)
    const coneGeo = new THREE.CylinderGeometry(1.1, stageRadius * 0.84, 9.8, 32, 1, true);
    coneGeo.translate(0, 4.9, 0);
    this.spotlightConeMat = new THREE.MeshBasicMaterial({
      color: 0xffe8cc,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.spotlightCone = new THREE.Mesh(coneGeo, this.spotlightConeMat);
    this.spotlightCone.visible = false;
    this.stageGroup.add(this.spotlightCone);

    handles.scene.add(this.rootGroup);
  }

  private animateDancerPose(
    rig: HumanoidDancerRig,
    phase: number,
    isLead: boolean,
    waltzWeight: number,
    mirrorWeight: number,
    embraceWeight: number,
    spinAngle: number,
    beatPulse: number,
    bowAmount: number,
    ackYaw: number
  ) {
    const dir = isLead ? 1 : -1;

    // Graceful waltz rise-and-fall & breathing modulated by song beat
    const stride = Math.sin(phase);
    const bounce =
      (Math.abs(Math.sin(phase)) * 0.08 + beatPulse * 0.025) * (1 - embraceWeight * 0.7);
    rig.pelvisPivot.position.y = 1.06 + bounce - bowAmount * 0.06;

    // Subtle body sway, chest arch & optional final bow inclination
    rig.spinePivot.rotation.z = Math.sin(phase * 0.5) * 0.09 * dir * (1 - embraceWeight * 0.5);
    rig.spinePivot.rotation.x =
      THREE.MathUtils.lerp(0.06, -0.05, mirrorWeight) + embraceWeight * 0.08 + bowAmount * 0.24;
    rig.chestPivot.rotation.y = Math.cos(phase * 0.5) * 0.14 * dir + spinAngle * 0.08;
    rig.neckPivot.rotation.x = embraceWeight * 0.12 - mirrorWeight * 0.08 + bowAmount * 0.16;
    rig.neckPivot.rotation.y = ackYaw;
    rig.neckPivot.rotation.z = embraceWeight * 0.14 * dir;

    // Synchronized legs: stepping smoothly through waltz & poised turns
    const legSwing = stride * 0.34 * (waltzWeight + mirrorWeight * 0.4) * (1 - embraceWeight);
    rig.leftHip.rotation.x = legSwing;
    rig.rightHip.rotation.x = -legSwing;
    rig.leftHip.rotation.z = 0.04 + mirrorWeight * 0.06;
    rig.rightHip.rotation.z = -0.04 - mirrorWeight * 0.06;
    rig.leftKnee.rotation.x = Math.max(0, -legSwing * 0.65) + 0.08;
    rig.rightKnee.rotation.x = Math.max(0, legSwing * 0.65) + 0.08;

    // Coordinated expressive arm choreography with cleaner hand-contact alignment
    if (embraceWeight > 0.5) {
      // Gentle partner embrace
      const t = (embraceWeight - 0.5) * 2;
      rig.leftShoulder.rotation.set(
        THREE.MathUtils.lerp(-0.96, -1.14, t),
        0,
        THREE.MathUtils.lerp(0.28, -0.18, t)
      );
      rig.leftElbow.rotation.set(-0.92, 0, 0);
      rig.rightShoulder.rotation.set(
        THREE.MathUtils.lerp(-0.92, -1.08, t),
        0,
        THREE.MathUtils.lerp(-0.28, 0.18, t)
      );
      rig.rightElbow.rotation.set(-0.96, 0, 0);
    } else if (mirrorWeight > 0.25) {
      // Sweeping mirror reach arms weaving trails across the sky
      const waveA = Math.sin(phase * 0.5);
      const waveB = Math.cos(phase * 0.5);
      rig.leftShoulder.rotation.set(-0.75 + waveA * 0.55, 0, 0.85 + waveB * 0.55);
      rig.leftElbow.rotation.set(-0.42 - Math.abs(waveA) * 0.35, 0, 0);
      rig.rightShoulder.rotation.set(-0.75 - waveA * 0.55, 0, -0.85 - waveB * 0.55);
      rig.rightElbow.rotation.set(-0.42 - Math.abs(waveB) * 0.35, 0, 0);
    } else {
      // Classic cosmic waltz frame: joined lead/follow hands + graceful outer sweep
      rig.leftShoulder.rotation.set(
        isLead ? -1.12 : -0.82,
        0,
        isLead ? 0.18 : 0.68 + Math.sin(phase * 0.5) * 0.16
      );
      rig.leftElbow.rotation.set(isLead ? -0.68 : -0.62, 0, 0);

      rig.rightShoulder.rotation.set(
        isLead ? -0.84 : -1.12,
        0,
        isLead ? -0.66 - Math.sin(phase * 0.5) * 0.16 : -0.18
      );
      rig.rightElbow.rotation.set(isLead ? -0.64 : -0.68, 0, 0);
    }

    // Flowing chiffon skirt / cape sway reacting to turns, waltz rhythm & beat
    rig.drapeMesh.rotation.z = Math.sin(phase) * (0.08 + beatPulse * 0.03);
    rig.drapeMesh.rotation.x = -0.06 - waltzWeight * 0.06;
    const flare = 1.0 + waltzWeight * 0.12 + Math.abs(Math.sin(spinAngle)) * 0.16 + beatPulse * 0.04;
    rig.drapeMesh.scale.set(flare, 1.0, flare);
  }

  public update(frame: ExperienceFrameState, handles: ExperienceSceneHandles): void {
    const { delta, elapsed, songProgress, transitionAlpha } = frame;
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
      celestialSystem,
    } = handles;

    fog.color.copy(baseline.fogColor).lerp(_beigeFog, transitionAlpha);
    ambientLight.color.copy(baseline.ambientColor).lerp(_beigeAmbient, transitionAlpha);
    ambientLight.intensity = THREE.MathUtils.lerp(baseline.ambientIntensity, 0.62, transitionAlpha);
    hemiLight.color.copy(baseline.hemiSkyColor).lerp(_beigeHemiSky, transitionAlpha);
    hemiLight.groundColor.copy(baseline.hemiGroundColor).lerp(_beigeHemiGround, transitionAlpha);
    hemiLight.intensity = THREE.MathUtils.lerp(baseline.hemiIntensity, 0.72, transitionAlpha);

    sunLight.color.copy(baseline.sunColor).lerp(_beigeSun, transitionAlpha);
    sunLight.intensity = THREE.MathUtils.lerp(baseline.sunIntensity, 1.3, transitionAlpha);
    cyanLight.color.copy(baseline.cyanLightColor).lerp(_beigeCyan, transitionAlpha);
    pinkLight.color.copy(baseline.pinkLightColor).lerp(_beigePink, transitionAlpha);

    const islandMat = islandMesh.material as THREE.MeshStandardMaterial;
    islandMat.color.copy(baseline.islandColor).lerp(_beigeIsland, transitionAlpha);
    const pathMat = pathMesh.material as THREE.MeshStandardMaterial;
    pathMat.color.copy(baseline.pathColor).lerp(_beigePath, transitionAlpha);

    const beat = frame.beatPulse || 0;
    this.surgePulse = Math.max(0, this.surgePulse - delta * 0.65);
    this.bowPulse = Math.max(0, this.bowPulse - delta * 0.45);
    this.spotlightBlend = THREE.MathUtils.damp(
      this.spotlightBlend,
      this.spotlightBoost ? 1 : 0,
      3.8,
      delta
    );

    celestialSystem?.blendModulation(transitionAlpha, {
      starBrightness: 1.04 + this.surgePulse * 0.28 + beat * 0.05,
      nebulaOpacity: 0.46 + this.spotlightBlend * 0.06,
      nebulaA: _nebulaA,
      nebulaB: _nebulaB,
      nebulaC: _nebulaC,
    });

    this.stageGroup.scale.setScalar(Math.max(0.001, transitionAlpha));

    if (this.stageRingInner && this.stageRingOuter) {
      this.stageRingInner.rotation.z = elapsed * 0.12;
      this.stageRingOuter.rotation.z = -elapsed * 0.08;
      (this.stageRingInner.material as THREE.MeshBasicMaterial).opacity =
        Math.min(1, (0.58 + beat * 0.14 + this.spotlightBlend * 0.22 + this.surgePulse * 0.28) * transitionAlpha);
      (this.stageRingOuter.material as THREE.MeshBasicMaterial).opacity =
        Math.min(1, (0.64 + beat * 0.12 + this.spotlightBlend * 0.22 + this.surgePulse * 0.24) * transitionAlpha);
    }
    if (this.astrolabeRingA && this.astrolabeRingB) {
      this.astrolabeRingA.rotation.z = elapsed * (0.09 + this.surgePulse * 0.12);
      this.astrolabeRingB.rotation.y = -elapsed * (0.07 + this.surgePulse * 0.1);
    }
    if (this.surgeHaloRing && this.surgeHaloMat) {
      if (this.surgePulse > 0.01) {
        const u = 1 - this.surgePulse;
        this.surgeHaloRing.visible = true;
        this.surgeHaloRing.scale.setScalar(1.0 + u * 6.8);
        this.surgeHaloMat.opacity = Math.sin(u * Math.PI) * 0.68 * transitionAlpha;
      } else {
        this.surgeHaloRing.visible = false;
      }
    }
    if (this.spotlightCone && this.spotlightConeMat) {
      const coneOpacity = (0.02 + this.spotlightBlend * 0.11 + this.surgePulse * 0.06) * transitionAlpha;
      this.spotlightCone.visible = coneOpacity > 0.005;
      this.spotlightConeMat.opacity = coneOpacity;
    }

    // Choreography weights across songProgress (0 -> 1)
    const approachT = THREE.MathUtils.smoothstep(songProgress, 0.0, 0.16);
    const waltzWeight =
      THREE.MathUtils.smoothstep(songProgress, 0.12, 0.24) *
      (1.0 - THREE.MathUtils.smoothstep(songProgress, 0.5, 0.6));
    const mirrorWeight =
      THREE.MathUtils.smoothstep(songProgress, 0.5, 0.62) *
      (1.0 - THREE.MathUtils.smoothstep(songProgress, 0.8, 0.9));
    const embraceWeight = THREE.MathUtils.smoothstep(songProgress, 0.82, 0.94);
    this.latestEmbraceWeight = embraceWeight;

    // Pair separation smoothly transitions through each choreography movement
    const baseSep = THREE.MathUtils.lerp(2.2, 1.06, approachT);
    const mirrorSep = THREE.MathUtils.lerp(baseSep, 1.75, mirrorWeight);
    const pairSep = THREE.MathUtils.lerp(mirrorSep, 0.64, embraceWeight);

    const orbitSpeed = 0.52 * (1 - embraceWeight * 0.82);
    this.stageOrbitAngle += delta * orbitSpeed;

    // Periodic graceful under-arm solo turn for Partner B during waltz/mirror phases
    const turnCycle = (elapsed * 0.42) % 4.0;
    const spinB = turnCycle < 1.2 ? THREE.MathUtils.smoothstep(turnCycle, 0, 1.2) * Math.PI * 2 : 0;

    const dancePhase = elapsed * 2.4;

    // Subtle viewer acknowledgment when astronaut lingers near stage
    const pDist = Math.hypot(
      handles.playerPosRef.current.x - _stageCenter.x,
      handles.playerPosRef.current.z - _stageCenter.z
    );
    const viewerNear = pDist < 10.5 ? 1 - pDist / 10.5 : 0;
    const bowAmt = Math.sin(this.bowPulse * Math.PI) * 0.85;
    const ackWeight = viewerNear * (1 - embraceWeight) * 0.22;

    if (this.dancerA && this.dancerB) {
      const cosO = Math.cos(this.stageOrbitAngle);
      const sinO = Math.sin(this.stageOrbitAngle);
      const half = pairSep * 0.5;

      // Subtle waltz stage wander
      const driftX = Math.sin(elapsed * 0.34) * 1.15 * (1 - embraceWeight);
      const driftZ = Math.cos(elapsed * 0.28) * 0.95 * (1 - embraceWeight);

      this.dancerA.root.position.set(driftX + cosO * half, 0, driftZ + sinO * half);
      this.dancerB.root.position.set(driftX - cosO * half, 0, driftZ - sinO * half);

      // Partners face toward each other across their moving axis
      this.dancerA.root.lookAt(
        _stageCenter.x + driftX - cosO * half,
        _stageCenter.y,
        _stageCenter.z + driftZ - sinO * half
      );
      this.dancerB.root.lookAt(
        _stageCenter.x + driftX + cosO * half,
        _stageCenter.y,
        _stageCenter.z + driftZ + sinO * half
      );
      this.dancerB.root.rotateY(spinB);

      const shimmer = 0.22 + beat * 0.08 + this.surgePulse * 0.32 + this.spotlightBlend * 0.14;
      this.dancerA.drapeMat.emissiveIntensity = shimmer;
      this.dancerB.drapeMat.emissiveIntensity = shimmer * 1.12;

      this.animateDancerPose(
        this.dancerA,
        dancePhase,
        true,
        waltzWeight,
        mirrorWeight,
        embraceWeight,
        0,
        beat,
        bowAmt,
        ackWeight * Math.sin(this.stageOrbitAngle)
      );
      this.animateDancerPose(
        this.dancerB,
        dancePhase + 0.15,
        false,
        waltzWeight,
        mirrorWeight,
        embraceWeight,
        spinB,
        beat,
        bowAmt,
        -ackWeight * Math.sin(this.stageOrbitAngle)
      );

      // Record flowing wrist ribbon trails & update joined-hand starlight clasp bridge
      this.dancerA.root.updateMatrixWorld(true);
      this.dancerB.root.updateMatrixWorld(true);
      this.dancerA.leftWristTip.getWorldPosition(_wristWorldA);
      this.dancerB.rightWristTip.getWorldPosition(_wristWorldB);

      const isJoined =
        (waltzWeight > 0.22 && spinB < 0.15) || embraceWeight > 0.35;
      if (this.handBridgeMesh && this.handBridgeMat && this.handClaspSprite) {
        _handDelta.subVectors(_wristWorldB, _wristWorldA);
        const gap = _handDelta.length();
        const joinAlpha = isJoined && gap < 1.35 ? Math.max(waltzWeight, embraceWeight) : 0;
        if (joinAlpha > 0.05 && gap > 0.005) {
          _handMid.addVectors(_wristWorldA, _wristWorldB).multiplyScalar(0.5);
          this.handBridgeMesh.visible = true;
          this.handBridgeMesh.position.copy(_handMid);
          this.handBridgeMesh.scale.set(1, gap, 1);
          _handDelta.divideScalar(gap);
          _bridgeQuat.setFromUnitVectors(_upAxis, _handDelta);
          this.handBridgeMesh.quaternion.copy(_bridgeQuat);
          this.handBridgeMat.opacity =
            Math.min(0.82, joinAlpha * (0.48 + this.surgePulse * 0.38 + beat * 0.12) * transitionAlpha);

          this.handClaspSprite.visible = true;
          this.handClaspSprite.position.copy(_handMid);
          this.handClaspSprite.scale.setScalar(0.46 + beat * 0.12 + this.surgePulse * 0.34);
          (this.handClaspSprite.material as THREE.SpriteMaterial).opacity =
            Math.min(0.85, joinAlpha * (0.52 + this.surgePulse * 0.4) * transitionAlpha);
        } else {
          this.handBridgeMesh.visible = false;
          this.handClaspSprite.visible = false;
        }
      }

      const trailOpacity = Math.min(1, (0.76 + this.surgePulse * 0.28 + beat * 0.1) * transitionAlpha);
      const trailSize = 0.52 + this.surgePulse * 0.28;

      if (this.trailPointsA && this.trailPosA) {
        for (let i = this.trailCount - 1; i > 0; i--) {
          this.trailPosA[i * 3] = this.trailPosA[(i - 1) * 3];
          this.trailPosA[i * 3 + 1] = this.trailPosA[(i - 1) * 3 + 1] + delta * 0.12;
          this.trailPosA[i * 3 + 2] = this.trailPosA[(i - 1) * 3 + 2];
        }
        this.trailPosA[0] = _wristWorldA.x;
        this.trailPosA[1] = _wristWorldA.y;
        this.trailPosA[2] = _wristWorldA.z;
        this.trailPointsA.geometry.attributes.position.needsUpdate = true;
        const matA = this.trailPointsA.material as THREE.PointsMaterial;
        matA.opacity = trailOpacity;
        matA.size = trailSize;
      }

      if (this.trailPointsB && this.trailPosB) {
        for (let i = this.trailCount - 1; i > 0; i--) {
          this.trailPosB[i * 3] = this.trailPosB[(i - 1) * 3];
          this.trailPosB[i * 3 + 1] = this.trailPosB[(i - 1) * 3 + 1] + delta * 0.12;
          this.trailPosB[i * 3 + 2] = this.trailPosB[(i - 1) * 3 + 2];
        }
        this.trailPosB[0] = _wristWorldB.x;
        this.trailPosB[1] = _wristWorldB.y;
        this.trailPosB[2] = _wristWorldB.z;
        this.trailPointsB.geometry.attributes.position.needsUpdate = true;
        const matB = this.trailPointsB.material as THREE.PointsMaterial;
        matB.opacity = trailOpacity;
        matB.size = trailSize;
      }
    }

    if (this.keyLight && this.rimLight) {
      this.keyLight.intensity =
        (3.4 + viewerNear * 0.45 + this.spotlightBlend * 1.15 + this.surgePulse * 1.1) * transitionAlpha;
      this.rimLight.intensity =
        (3.2 + this.spotlightBlend * 0.65 + beat * 0.28) * transitionAlpha;
    }

    if (this.ambientDust) {
      this.ambientDust.rotation.y = elapsed * (0.04 + this.surgePulse * 0.06);
      const dMat = this.ambientDust.material as THREE.PointsMaterial;
      dMat.opacity = Math.min(1, (0.76 + this.spotlightBlend * 0.22 + this.surgePulse * 0.15) * transitionAlpha);
      dMat.size = 0.28 + this.spotlightBlend * 0.14 + this.surgePulse * 0.1;
    }
    handles.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      handles.baseline.exposure,
      0.96,
      transitionAlpha
    );
  }

  public getCameraOverride(handles: ExperienceSceneHandles): CameraOverrideTarget | null {
    const t = handles.camera.userData.expTime || 0;
    const camOrbit = t * 0.14;
    if (this.cameraAngleIndex === 1) {
      const radius = 13.8;
      _camGoalPos.set(
        _stageCenter.x + Math.sin(camOrbit) * radius,
        _stageCenter.y + 4.4,
        _stageCenter.z + Math.cos(camOrbit) * radius
      );
      _camGoalLook.set(_stageCenter.x, _stageCenter.y + 1.5, _stageCenter.z);
    } else if (this.cameraAngleIndex === 2) {
      _camGoalPos.set(
        _stageCenter.x + Math.sin(camOrbit * 0.5) * 4.2,
        _stageCenter.y + 13.5,
        _stageCenter.z + Math.cos(camOrbit * 0.5) * 4.2
      );
      _camGoalLook.set(_stageCenter.x, _stageCenter.y + 0.6, _stageCenter.z);
    } else if (this.cameraAngleIndex === 3) {
      const radius = 9.4;
      _camGoalPos.set(
        _stageCenter.x + Math.sin(camOrbit + 0.8) * radius,
        _stageCenter.y + 0.85,
        _stageCenter.z + Math.cos(camOrbit + 0.8) * radius
      );
      _camGoalLook.set(_stageCenter.x, _stageCenter.y + 1.95, _stageCenter.z);
    } else {
      const radius = 8.8;
      _camGoalPos.set(
        _stageCenter.x + Math.sin(camOrbit) * radius,
        _stageCenter.y + 2.55,
        _stageCenter.z + Math.cos(camOrbit) * radius
      );
      _camGoalLook.set(_stageCenter.x, _stageCenter.y + 1.45, _stageCenter.z);
    }
    return {
      position: _camGoalPos,
      lookAt: _camGoalLook,
      weight: 1.0,
    };
  }

  public onInteract(): boolean {
    this.surgePulse = 1.0;
    if (this.latestEmbraceWeight > 0.6) {
      this.bowPulse = 1.0;
      audioEngine.playInteractionChime(0.95);
    } else {
      audioEngine.playInteractionChime(1.14);
    }
    return true;
  }

  public onSecondaryInteract(): boolean {
    this.spotlightBoost = !this.spotlightBoost;
    audioEngine.playInteractionChime(this.spotlightBoost ? 1.26 : 0.88);
    return true;
  }

  public onPointerClick(raycaster: THREE.Raycaster): boolean {
    if (raycaster.ray.distanceToPoint(_stageCenter) < 6.0) {
      return this.onInteract();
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
    const isFinale = this.latestEmbraceWeight > 0.6;
    return {
      objectName: 'Cosmic Duet Stage',
      label: isFinale ? 'Curtain Light & Bow' : 'Starlight Surge',
      keyHint: 'E',
      interactionType: 'tap',
      secondaryLabel: this.spotlightBoost ? 'Dim Spotlight' : 'Stage Spotlight',
      secondaryKeyHint: 'F',
      cameraModeLabel: CAMERA_ANGLE_LABELS[this.cameraAngleIndex],
    };
  }

  public dispose(handles: ExperienceSceneHandles): void {
    handles.scene.remove(this.rootGroup);
    disposeObject3DTree(this.rootGroup);
    if (this.glowTexture) {
      this.glowTexture.dispose();
      this.glowTexture = null;
    }
    this.dancerA = null;
    this.dancerB = null;
    this.stageRingInner = null;
    this.stageRingOuter = null;
    this.astrolabeRingA = null;
    this.astrolabeRingB = null;
    this.keyLight = null;
    this.rimLight = null;
    this.trailPointsA = null;
    this.trailPosA = null;
    this.trailPointsB = null;
    this.trailPosB = null;
    this.ambientDust = null;
    this.handBridgeMesh = null;
    this.handBridgeMat = null;
    this.handClaspSprite = null;
    this.surgeHaloRing = null;
    this.surgeHaloMat = null;
    this.spotlightCone = null;
    this.spotlightConeMat = null;
  }
}
