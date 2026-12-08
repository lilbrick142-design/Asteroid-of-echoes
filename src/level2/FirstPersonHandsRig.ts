import * as THREE from 'three';
import {
  createRoseSharedResources,
  disposeObject3DTree,
  disposeRoseSharedResources,
  RoseSharedResources,
} from '../experiences/utils/proceduralShapes';
import {
  buildSpeciesSeedlingMesh,
  createLevel2HeroRoseRig,
} from './BotanicalSpecies';
import {
  BotanicalJournalEntry,
  FirstPersonHandAction,
  PlantSpeciesId,
} from './types';

interface FingerRig {
  proximal: THREE.Group;
  middle: THREE.Group;
  distal: THREE.Group;
}

interface ArmHandRig {
  root: THREE.Group;
  forearm: THREE.Group;
  wristJoint: THREE.Group;
  palm: THREE.Group;
  thumb: FingerRig;
  fingers: FingerRig[];
  gripMount: THREE.Group;
}

function createEvaFabricTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#eaedf2';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(130, 142, 160, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 256; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(90, 102, 120, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 220, 220);

  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(70, 82, 98, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(24, 24, 208, 208);
  ctx.beginPath();
  ctx.moveTo(128, 18);
  ctx.lineTo(128, 238);
  ctx.stroke();
  ctx.setLineDash([]);

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(140,150,168,0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * First-person articulated EVA gloved hands & forearm sleeves mounted in camera space.
 * Participates physically in seedling collection, planting, watering, flower inspection,
 * botanical journal reading, equipment controls, letter unfolding/folding, and Heaven's Garden replanting.
 */
export class FirstPersonHandsRig {
  public readonly rootGroup = new THREE.Group();

  private readonly leftArm: ArmHandRig;
  private readonly rightArm: ArmHandRig;

  private readonly heldSeedlingHolder = new THREE.Group();
  private heldSeedlingSpecies: PlantSpeciesId = 'pink_rose';
  private readonly heldHeroFlowerGroup: THREE.Group;
  private readonly heldWateringVessel: THREE.Group;
  private readonly waterSpoutTip: THREE.Object3D;

  // Physical 3D Botanical Research Journal held in gloved hands
  private readonly journalGroup = new THREE.Group();
  private readonly journalPageFlipPivot = new THREE.Group();
  private readonly journalLeftCanvas: HTMLCanvasElement;
  private readonly journalLeftCtx: CanvasRenderingContext2D;
  private readonly journalLeftTex: THREE.CanvasTexture;
  private readonly journalRightCanvas: HTMLCanvasElement;
  private readonly journalRightCtx: CanvasRenderingContext2D;
  private readonly journalRightTex: THREE.CanvasTexture;
  private pageFlipTimer = 0;

  private readonly evaTexture: THREE.CanvasTexture;
  private readonly whiteFabricMat: THREE.MeshStandardMaterial;
  private readonly flexBellowsMat: THREE.MeshStandardMaterial;
  private readonly jointMetalMat: THREE.MeshStandardMaterial;
  private readonly gripPadMat: THREE.MeshStandardMaterial;
  private readonly accentStripeMat: THREE.MeshStandardMaterial;
  private readonly cuffLedMat: THREE.MeshStandardMaterial;
  private readonly roseShared: RoseSharedResources;
  private readonly ownsRoseShared: boolean;

  private currentAction: FirstPersonHandAction = 'idle';
  private actionTime = 0;
  private pourTiltSmoothed = 0;
  private moveSwayPhase = 0;
  private lookSwayX = 0;
  private lookSwayY = 0;

  constructor(sharedRose?: RoseSharedResources) {
    this.rootGroup.name = 'first_person_eva_hands';
    this.rootGroup.visible = false;

    this.evaTexture = createEvaFabricTexture();
    if (sharedRose) {
      this.roseShared = sharedRose;
      this.ownsRoseShared = false;
    } else {
      this.roseShared = createRoseSharedResources();
      this.ownsRoseShared = true;
    }

    this.whiteFabricMat = new THREE.MeshStandardMaterial({
      color: 0xf1f3f7,
      map: this.evaTexture,
      roughness: 0.62,
      metalness: 0.06,
    });
    this.flexBellowsMat = new THREE.MeshStandardMaterial({
      color: 0xc2c8d4,
      roughness: 0.74,
      metalness: 0.12,
    });
    this.jointMetalMat = new THREE.MeshStandardMaterial({
      color: 0x5c6675,
      roughness: 0.36,
      metalness: 0.72,
    });
    this.gripPadMat = new THREE.MeshStandardMaterial({
      color: 0x2c333d,
      roughness: 0.84,
      metalness: 0.08,
    });
    this.accentStripeMat = new THREE.MeshStandardMaterial({
      color: 0x3b8c7d,
      roughness: 0.45,
      metalness: 0.18,
    });
    this.cuffLedMat = new THREE.MeshStandardMaterial({
      color: 0x62d9a8,
      emissive: 0x3ac48d,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    this.leftArm = this.buildArmHand('left');
    this.rightArm = this.buildArmHand('right');

    this.rootGroup.add(this.leftArm.root);
    this.rootGroup.add(this.rightArm.root);

    // Held Seedling Prop (dynamically reflects selected species)
    this.heldSeedlingHolder.position.set(-0.015, 0.025, -0.02);
    this.heldSeedlingHolder.rotation.set(0.25, 0.2, 0.28);
    this.heldSeedlingHolder.visible = false;
    this.rebuildHeldSeedlingMesh('pink_rose');
    this.rightArm.gripMount.add(this.heldSeedlingHolder);

    // Held Mature Hero Flower (exact rose + soil root container when transplanting to Heaven's Garden)
    this.heldHeroFlowerGroup = this.buildHeldHeroFlower();
    this.heldHeroFlowerGroup.visible = false;
    this.rightArm.gripMount.add(this.heldHeroFlowerGroup);

    // Held Watering Vessel
    const { vessel, spoutTip } = this.buildHeldWateringVessel();
    this.heldWateringVessel = vessel;
    this.waterSpoutTip = spoutTip;
    this.heldWateringVessel.visible = false;
    this.rightArm.gripMount.add(this.heldWateringVessel);

    // Physical 3D Botanical Research Notebook (open in hands during journal mode)
    this.journalLeftCanvas = document.createElement('canvas');
    this.journalLeftCanvas.width = 512;
    this.journalLeftCanvas.height = 680;
    this.journalLeftCtx = this.journalLeftCanvas.getContext('2d')!;
    this.journalLeftTex = new THREE.CanvasTexture(this.journalLeftCanvas);
    this.journalLeftTex.colorSpace = THREE.SRGBColorSpace;

    this.journalRightCanvas = document.createElement('canvas');
    this.journalRightCanvas.width = 512;
    this.journalRightCanvas.height = 680;
    this.journalRightCtx = this.journalRightCanvas.getContext('2d')!;
    this.journalRightTex = new THREE.CanvasTexture(this.journalRightCanvas);
    this.journalRightTex.colorSpace = THREE.SRGBColorSpace;

    this.buildPhysicalJournal();
    this.journalGroup.visible = false;
    this.rootGroup.add(this.journalGroup);
  }

  private buildArmHand(side: 'left' | 'right'): ArmHandRig {
    const sign = side === 'left' ? -1 : 1;
    const root = new THREE.Group();
    root.name = `eva_arm_${side}`;

    const forearm = new THREE.Group();
    root.add(forearm);

    const sleeveGeo = new THREE.CylinderGeometry(0.056, 0.072, 0.42, 18);
    sleeveGeo.rotateX(Math.PI / 2);
    const sleeveMesh = new THREE.Mesh(sleeveGeo, this.whiteFabricMat);
    sleeveMesh.position.set(0, 0, 0.22);
    forearm.add(sleeveMesh);

    const stripeGeo = new THREE.CylinderGeometry(0.058, 0.06, 0.022, 18);
    stripeGeo.rotateX(Math.PI / 2);
    const stripeMesh = new THREE.Mesh(stripeGeo, this.accentStripeMat);
    stripeMesh.position.set(0, 0, 0.095);
    forearm.add(stripeMesh);

    // 4-pleat articulated bellows wrist transition
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.052 + r * 0.0014, 0.007, 8, 18),
        this.flexBellowsMat
      );
      rib.position.set(0, 0, 0.032 + r * 0.018);
      forearm.add(rib);
    }

    const wristRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.052, 0.028, 18),
      this.jointMetalMat
    );
    wristRing.rotation.x = Math.PI / 2;
    wristRing.position.set(0, 0, 0.012);
    forearm.add(wristRing);

    const cuffBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.012, 0.042),
      this.jointMetalMat
    );
    cuffBadge.position.set(sign * 0.01, 0.052, 0.058);
    forearm.add(cuffBadge);

    const cuffLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.004, 0.01),
      this.cuffLedMat
    );
    cuffLed.position.set(sign * 0.01, 0.059, 0.058);
    forearm.add(cuffLed);

    const wristJoint = new THREE.Group();
    wristJoint.position.set(0, 0, -0.004);
    forearm.add(wristJoint);

    const wristSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.041, 14, 10),
      this.flexBellowsMat
    );
    wristSphere.scale.set(1.06, 0.68, 0.9);
    wristJoint.add(wristSphere);

    const palm = new THREE.Group();
    palm.position.set(0, 0, -0.02);
    wristJoint.add(palm);

    // Sculpted anatomical metacarpal palm shell (rounded organic EVA silhouette)
    const palmCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 16, 12),
      this.whiteFabricMat
    );
    palmCore.scale.set(0.92, 0.34, 1.02);
    palmCore.position.set(0, 0, -0.044);
    palm.add(palmCore);

    const knucklePlate = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.012, 0.058, 6, 10),
      this.flexBellowsMat
    );
    knucklePlate.rotation.z = Math.PI / 2;
    knucklePlate.position.set(0, 0.011, -0.076);
    palm.add(knucklePlate);

    const dorsalSeam = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.016, 0.03, 6, 10),
      this.jointMetalMat
    );
    dorsalSeam.rotation.x = Math.PI / 2;
    dorsalSeam.scale.set(1.3, 0.35, 1.0);
    dorsalSeam.position.set(0, 0.014, -0.036);
    palm.add(dorsalSeam);

    const palmPad = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 14, 10),
      this.gripPadMat
    );
    palmPad.scale.set(0.95, 0.24, 0.96);
    palmPad.position.set(0, -0.011, -0.048);
    palm.add(palmPad);

    const gripMount = new THREE.Group();
    gripMount.position.set(-sign * 0.012, -0.022, -0.058);
    palm.add(gripMount);

    const makeFinger = (
      xOffset: number,
      zOffset: number,
      lengthScale: number,
      radius: number,
      splayAngle: number
    ): FingerRig => {
      const proximal = new THREE.Group();
      proximal.position.set(xOffset, 0.002, zOffset);
      proximal.rotation.y = splayAngle;
      palm.add(proximal);

      const knuckle = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.15, 8, 8),
        this.jointMetalMat
      );
      proximal.add(knuckle);

      const seg1Len = 0.036 * lengthScale;
      const seg1 = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius, seg1Len * 0.62, 6, 10),
        this.whiteFabricMat
      );
      seg1.rotation.x = Math.PI / 2;
      seg1.position.set(0, 0, -seg1Len * 0.5);
      proximal.add(seg1);

      const middle = new THREE.Group();
      middle.position.set(0, 0, -seg1Len);
      proximal.add(middle);

      const joint2 = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.96, 8, 8),
        this.flexBellowsMat
      );
      middle.add(joint2);

      const seg2Len = 0.026 * lengthScale;
      const seg2 = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius * 0.9, seg2Len * 0.6, 6, 10),
        this.whiteFabricMat
      );
      seg2.rotation.x = Math.PI / 2;
      seg2.position.set(0, 0, -seg2Len * 0.5);
      middle.add(seg2);

      const distal = new THREE.Group();
      distal.position.set(0, 0, -seg2Len);
      middle.add(distal);

      const seg3Len = 0.022 * lengthScale;
      const tipCap = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius * 0.82, seg3Len * 0.55, 6, 10),
        this.gripPadMat
      );
      tipCap.rotation.x = Math.PI / 2;
      tipCap.position.set(0, 0, -seg3Len * 0.45);
      distal.add(tipCap);

      return { proximal, middle, distal };
    };

    const fingerOrder = [
      { idx: 0, x: -sign * 0.03, len: 0.96, rad: 0.0092, splay: sign * 0.04 },
      { idx: 1, x: -sign * 0.01, len: 1.06, rad: 0.0095, splay: 0 },
      { idx: 2, x: sign * 0.011, len: 0.98, rad: 0.009, splay: -sign * 0.03 },
      { idx: 3, x: sign * 0.031, len: 0.78, rad: 0.008, splay: -sign * 0.07 },
    ];

    const fingers = fingerOrder.map((f) =>
      makeFinger(f.x, -0.088, f.len, f.rad, f.splay)
    );

    const thumbProx = new THREE.Group();
    thumbProx.position.set(-sign * 0.043, -0.006, -0.036);
    thumbProx.rotation.set(0.25, sign * 0.62, -sign * 0.48);
    palm.add(thumbProx);

    thumbProx.add(
      new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), this.flexBellowsMat)
    );

    const thumbSeg1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0105, 0.024, 6, 10),
      this.whiteFabricMat
    );
    thumbSeg1.rotation.x = Math.PI / 2;
    thumbSeg1.position.set(0, 0, -0.018);
    thumbProx.add(thumbSeg1);

    const thumbMid = new THREE.Group();
    thumbMid.position.set(0, 0, -0.034);
    thumbProx.add(thumbMid);

    const thumbDist = new THREE.Group();
    thumbDist.position.set(0, 0, -0.018);
    thumbMid.add(thumbDist);

    const thumbTip = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0095, 0.016, 6, 10),
      this.gripPadMat
    );
    thumbTip.rotation.x = Math.PI / 2;
    thumbTip.position.set(0, 0, -0.01);
    thumbMid.add(thumbTip);

    return {
      root,
      forearm,
      wristJoint,
      palm,
      thumb: { proximal: thumbProx, middle: thumbMid, distal: thumbDist },
      fingers,
      gripMount,
    };
  }

  private rebuildHeldSeedlingMesh(speciesId: PlantSpeciesId) {
    while (this.heldSeedlingHolder.children.length > 0) {
      const c = this.heldSeedlingHolder.children[0];
      this.heldSeedlingHolder.remove(c);
      disposeObject3DTree(c);
    }
    const mesh = buildSpeciesSeedlingMesh(speciesId, true);
    mesh.scale.setScalar(0.66);
    this.heldSeedlingHolder.add(mesh);
  }

  public setCarriedSpecies(speciesId: PlantSpeciesId) {
    if (this.heldSeedlingSpecies !== speciesId) {
      this.heldSeedlingSpecies = speciesId;
      this.rebuildHeldSeedlingMesh(speciesId);
    }
  }

  private buildHeldHeroFlower(): THREE.Group {
    const g = new THREE.Group();

    // Root-ball soil & protective botanical transplant wrap
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.044, 0.095, 16),
      new THREE.MeshStandardMaterial({ color: 0x5c4433, roughness: 0.9 })
    );
    pot.position.set(0, 0.01, 0);
    g.add(pot);

    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.059, 0.055, 0.025, 16),
      new THREE.MeshStandardMaterial({ color: 0xdbe3dc, roughness: 0.55 })
    );
    wrap.position.set(0, 0.052, 0);
    g.add(wrap);

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.01, 14),
      new THREE.MeshStandardMaterial({ color: 0x261a11, roughness: 0.96 })
    );
    soil.position.set(0, 0.058, 0);
    g.add(soil);

    const rose = createLevel2HeroRoseRig(this.roseShared);
    rose.setBloomProgress(1.0);
    rose.root.position.set(0, 0.055, 0);
    rose.root.scale.setScalar(0.24);
    g.add(rose.root);

    g.position.set(-0.02, 0.015, -0.03);
    g.rotation.set(0.22, 0.15, 0.24);
    return g;
  }

  private buildHeldWateringVessel(): { vessel: THREE.Group; spoutTip: THREE.Object3D } {
    const vessel = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xdbe3ea,
      roughness: 0.34,
      metalness: 0.72,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x3a86a8,
      roughness: 0.35,
      metalness: 0.25,
    });
    const waterWindowMat = new THREE.MeshPhysicalMaterial({
      color: 0x89d6f5,
      roughness: 0.15,
      metalness: 0.05,
      transparent: true,
      opacity: 0.72,
    });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.145, 18), bodyMat);
    body.position.set(0, -0.02, -0.09);
    vessel.add(body);

    const waterBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.058, 0.055, 18),
      waterWindowMat
    );
    waterBand.position.set(0, -0.025, -0.09);
    vessel.add(waterBand);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.022, 18), accentMat);
    topCap.position.set(0, 0.06, -0.09);
    vessel.add(topCap);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.042, -0.032),
      new THREE.Vector3(0, 0.045, 0.006),
      new THREE.Vector3(0, -0.032, 0.004),
      new THREE.Vector3(0, -0.058, -0.035),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.011, 8, false), bodyMat);
    vessel.add(handle);

    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.055, -0.14),
      new THREE.Vector3(0, 0.015, -0.22),
      new THREE.Vector3(0, 0.065, -0.285),
    ]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 10, 0.0085, 8, false), bodyMat);
    vessel.add(spout);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.009, 0.018, 12), accentMat);
    nozzle.position.set(0, 0.068, -0.292);
    nozzle.rotation.x = -0.85;
    vessel.add(nozzle);

    const spoutTip = new THREE.Object3D();
    spoutTip.position.set(0, 0.072, -0.305);
    vessel.add(spoutTip);

    vessel.position.set(-0.02, -0.01, -0.01);
    return { vessel, spoutTip };
  }

  private buildPhysicalJournal() {
    this.journalGroup.position.set(0, -0.06, -0.45);
    this.journalGroup.rotation.set(-0.24, 0, 0);

    const coverMat = new THREE.MeshStandardMaterial({
      color: 0x3b4d44,
      roughness: 0.74,
      metalness: 0.08,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x2a3831,
      roughness: 0.8,
    });
    const leftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.journalLeftTex,
      roughness: 0.85,
    });
    const rightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.journalRightTex,
      roughness: 0.85,
    });

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.27, 0.016), spineMat);
    this.journalGroup.add(spine);

    const coverL = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.27, 0.008), coverMat);
    coverL.position.set(-0.098, 0, -0.006);
    coverL.rotation.y = 0.14;
    this.journalGroup.add(coverL);

    const coverR = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.27, 0.008), coverMat);
    coverR.position.set(0.098, 0, -0.006);
    coverR.rotation.y = -0.14;
    this.journalGroup.add(coverR);

    const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.252, 0.006), leftMat);
    pageL.position.set(-0.092, 0, 0.004);
    pageL.rotation.y = 0.14;
    this.journalGroup.add(pageL);

    const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.252, 0.006), rightMat);
    pageR.position.set(0.092, 0, 0.004);
    pageR.rotation.y = -0.14;
    this.journalGroup.add(pageR);

    // Turning leaf pivot at central binding
    const turnLeafGeo = new THREE.BoxGeometry(0.168, 0.248, 0.002);
    turnLeafGeo.translate(0.084, 0, 0);
    const turnLeaf = new THREE.Mesh(
      turnLeafGeo,
      new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.85 })
    );
    this.journalPageFlipPivot.position.set(0, 0, 0.01);
    this.journalPageFlipPivot.visible = false;
    this.journalPageFlipPivot.add(turnLeaf);
    this.journalGroup.add(this.journalPageFlipPivot);
  }

  public updateJournalPages(
    entries: BotanicalJournalEntry[],
    pageIndex: number,
    gardenCompleted: boolean
  ) {
    const entry = entries[pageIndex % Math.max(1, entries.length)];
    if (!entry) return;

    // Left page: Botanical Sketch + Latin classification
    const lCtx = this.journalLeftCtx;
    lCtx.fillStyle = '#f5eedc';
    lCtx.fillRect(0, 0, 512, 680);
    lCtx.strokeStyle = 'rgba(130, 108, 84, 0.35)';
    lCtx.lineWidth = 3;
    lCtx.strokeRect(24, 24, 464, 632);

    lCtx.fillStyle = '#5f5243';
    lCtx.font = '600 18px "JetBrains Mono", monospace';
    lCtx.fillText(`SPECIMEN 0${pageIndex + 1} / 0${entries.length}`, 46, 62);

    // Hand-drawn botanical illustration motif
    lCtx.save();
    lCtx.translate(256, 260);
    lCtx.strokeStyle = '#3b5e49';
    lCtx.lineWidth = 4;
    lCtx.beginPath();
    lCtx.moveTo(0, 130);
    lCtx.quadraticCurveTo(-14, 40, 0, -70);
    lCtx.stroke();

    // Sketch leaves
    lCtx.fillStyle = 'rgba(72, 138, 98, 0.32)';
    [-1, 1].forEach((dir, idx) => {
      lCtx.beginPath();
      lCtx.ellipse(dir * 42, 40 - idx * 35, 36, 15, dir * 0.45, 0, Math.PI * 2);
      lCtx.fill();
      lCtx.stroke();
    });

    // Species bloom sketch
    lCtx.fillStyle = entry.discovered ? entry.colorHex : '#b8b0a2';
    lCtx.globalAlpha = entry.discovered ? 0.75 : 0.35;
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      lCtx.beginPath();
      lCtx.ellipse(Math.cos(a) * 26, -78 + Math.sin(a) * 26, 24, 15, a, 0, Math.PI * 2);
      lCtx.fill();
    }
    lCtx.globalAlpha = 1;
    lCtx.beginPath();
    lCtx.arc(0, -78, 13, 0, Math.PI * 2);
    lCtx.fillStyle = '#e0a94f';
    lCtx.fill();
    lCtx.restore();

    lCtx.fillStyle = '#2d251e';
    lCtx.font = 'italic 600 32px "Cormorant Garamond", Georgia, serif';
    lCtx.textAlign = 'center';
    lCtx.fillText(entry.discovered ? entry.commonName : 'Unrecorded Seedling', 256, 470);
    lCtx.fillStyle = '#5c4f42';
    lCtx.font = 'italic 400 22px "Cormorant Garamond", Georgia, serif';
    lCtx.fillText(entry.discovered ? entry.latinName : 'Collect from supply desk to record', 256, 506);

    lCtx.textAlign = 'left';
    lCtx.fillStyle = '#3c4c40';
    lCtx.font = '600 17px "JetBrains Mono", monospace';
    lCtx.fillText(`GROWTH STAGE: ${Math.round(entry.growthStage * 100)}%`, 52, 575);
    lCtx.fillStyle = '#d9cfb8';
    lCtx.fillRect(52, 592, 408, 12);
    lCtx.fillStyle = '#4e9b74';
    lCtx.fillRect(52, 592, Math.round(408 * entry.growthStage), 12);

    this.journalLeftTex.needsUpdate = true;

    // Right page: Handwritten field observations & garden ledger
    const rCtx = this.journalRightCtx;
    rCtx.fillStyle = '#f3ebd8';
    rCtx.fillRect(0, 0, 512, 680);
    rCtx.strokeStyle = 'rgba(130, 108, 84, 0.35)';
    rCtx.lineWidth = 3;
    rCtx.strokeRect(24, 24, 464, 632);

    rCtx.fillStyle = '#5f5243';
    rCtx.font = '600 18px "JetBrains Mono", monospace';
    rCtx.fillText('FIELD OBSERVATIONS · VH-02', 46, 62);

    const drawWrapped = (text: string, x: number, startY: number, maxW: number, lh: number) => {
      const words = text.split(/\s+/);
      let line = '';
      let y = startY;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (rCtx.measureText(test).width > maxW && line) {
          rCtx.fillText(line, x, y);
          y += lh;
          line = w;
        } else {
          line = test;
        }
      }
      if (line) {
        rCtx.fillText(line, x, y);
        y += lh;
      }
      return y;
    };

    rCtx.fillStyle = '#2d241c';
    rCtx.font = 'italic 500 25px "Cormorant Garamond", Georgia, serif';
    let cy = drawWrapped(
      entry.discovered
        ? entry.description
        : 'Specimen awaits collection and cultivation inside the central greenhouse.',
      46,
      115,
      420,
      34
    );

    cy += 18;
    rCtx.fillStyle = '#4a3d31';
    rCtx.font = '600 17px "JetBrains Mono", monospace';
    rCtx.fillText('CARE ANNOTATION', 46, cy);
    cy += 34;

    rCtx.fillStyle = '#362d25';
    rCtx.font = 'italic 400 23px "Cormorant Garamond", Georgia, serif';
    cy = drawWrapped(entry.careNote, 46, cy, 420, 31);

    cy += 24;
    rCtx.fillStyle = '#4a3d31';
    rCtx.font = '600 16px "JetBrains Mono", monospace';
    rCtx.fillText(`PLANTED: ${entry.planted ? 'YES' : 'NO'}   WATERED: ${entry.watered ? 'YES' : 'NO'}`, 46, cy);
    cy += 28;
    rCtx.fillText(
      `MATURED: ${entry.matured ? 'YES' : 'NO'}${entry.id === 'pink_rose' ? `   SANCTUARY: ${gardenCompleted ? "HEAVEN'S GARDEN" : 'CENTRAL BED'}` : ''}`,
      46,
      cy
    );

    rCtx.fillStyle = '#75685a';
    rCtx.font = '500 16px "JetBrains Mono", monospace';
    rCtx.fillText('[A / D] Turn Page   ·   [J / Esc] Close', 46, 628);

    this.journalRightTex.needsUpdate = true;
  }

  public triggerPageTurn() {
    this.pageFlipTimer = 0.42;
  }

  public setAction(action: FirstPersonHandAction) {
    if (this.currentAction !== action) {
      this.currentAction = action;
      this.actionTime = 0;
    }
  }

  public getAction(): FirstPersonHandAction {
    return this.currentAction;
  }

  public addLookSway(dx: number, dy: number) {
    this.lookSwayX = THREE.MathUtils.clamp(this.lookSwayX - dx * 0.00025, -0.025, 0.025);
    this.lookSwayY = THREE.MathUtils.clamp(this.lookSwayY + dy * 0.00025, -0.025, 0.025);
  }

  public getWaterSpoutWorldPos(target: THREE.Vector3): THREE.Vector3 {
    this.waterSpoutTip.getWorldPosition(target);
    return target;
  }

  public update(delta: number, elapsed: number, moveSpeedNormalized: number, isPouring: boolean) {
    this.actionTime += delta;
    this.lookSwayX = THREE.MathUtils.damp(this.lookSwayX, 0, 8, delta);
    this.lookSwayY = THREE.MathUtils.damp(this.lookSwayY, 0, 8, delta);
    this.pourTiltSmoothed = THREE.MathUtils.damp(this.pourTiltSmoothed, isPouring ? 1 : 0, 8.5, delta);

    if (moveSpeedNormalized > 0.05) {
      this.moveSwayPhase += delta * (6.2 + moveSpeedNormalized * 3.0);
    }

    const bobX = Math.cos(this.moveSwayPhase * 0.5) * 0.011 * moveSpeedNormalized;
    const bobY = Math.abs(Math.sin(this.moveSwayPhase)) * 0.014 * moveSpeedNormalized;
    const breath = Math.sin(elapsed * 1.8) * 0.004;

    this.heldSeedlingHolder.visible =
      this.currentAction === 'carry_seedling' ||
      (this.currentAction === 'reach_seedling' && this.actionTime > 0.35) ||
      (this.currentAction === 'plant_seedling' && this.actionTime < 0.72);

    this.heldHeroFlowerGroup.visible =
      this.currentAction === 'carry_hero_flower' ||
      (this.currentAction === 'replant_flower' && this.actionTime < 0.75);

    this.heldWateringVessel.visible =
      this.currentAction === 'carry_watering_can' ||
      this.currentAction === 'pour_water' ||
      (this.currentAction === 'reach_watering_can' && this.actionTime > 0.32);

    this.journalGroup.visible = this.currentAction === 'hold_journal';
    if (this.pageFlipTimer > 0) {
      this.pageFlipTimer = Math.max(0, this.pageFlipTimer - delta);
      const fp = 1 - this.pageFlipTimer / 0.42;
      this.journalPageFlipPivot.visible = true;
      this.journalPageFlipPivot.rotation.y = -fp * Math.PI;
    } else {
      this.journalPageFlipPivot.visible = false;
    }

    let lPosX = -0.27;
    let lPosY = -0.25;
    let lPosZ = -0.34;
    let lRotX = 0.22;
    let lRotY = 0.24;
    let lRotZ = -0.18;
    let lCurl = 0.32;

    let rPosX = 0.27;
    let rPosY = -0.25;
    let rPosZ = -0.34;
    let rRotX = 0.22;
    let rRotY = -0.24;
    let rRotZ = 0.18;
    let rCurl = 0.32;

    const t = this.actionTime;

    switch (this.currentAction) {
      case 'reach_seedling': {
        const reach = Math.sin(Math.min(1, t / 0.9) * Math.PI);
        rPosX = THREE.MathUtils.lerp(0.27, 0.12, reach);
        rPosY = THREE.MathUtils.lerp(-0.25, -0.16, reach);
        rPosZ = THREE.MathUtils.lerp(-0.34, -0.52, reach);
        rRotX = THREE.MathUtils.lerp(0.22, -0.28, reach);
        rRotY = THREE.MathUtils.lerp(-0.24, 0.1, reach);
        rCurl = t < 0.35 ? 0.12 : 0.78;
        break;
      }
      case 'carry_seedling': {
        rPosX = 0.21;
        rPosY = -0.19;
        rPosZ = -0.39;
        rRotX = 0.14;
        rRotY = -0.18;
        rRotZ = -0.22;
        rCurl = 0.82;
        lPosX = -0.29;
        lPosY = -0.27;
        lPosZ = -0.35;
        lCurl = 0.28;
        break;
      }
      case 'carry_hero_flower': {
        // Both hands carefully support the mature bloomed flower & root pod
        rPosX = 0.16;
        rPosY = -0.17;
        rPosZ = -0.41;
        rRotX = 0.08;
        rRotY = -0.2;
        rRotZ = -0.18;
        rCurl = 0.84;

        lPosX = -0.14;
        lPosY = -0.19;
        lPosZ = -0.42;
        lRotX = 0.08;
        lRotY = 0.24;
        lRotZ = 0.22;
        lCurl = 0.52;
        break;
      }
      case 'plant_seedling':
      case 'replant_flower': {
        const phase = Math.min(1, t / 1.5);
        const dip = Math.sin(phase * Math.PI);
        const soilPat = phase > 0.45 ? Math.sin((phase - 0.45) * Math.PI * 3.8) * 0.042 : 0;

        rPosX = THREE.MathUtils.lerp(0.21, 0.07, dip);
        rPosY = THREE.MathUtils.lerp(-0.19, -0.17, dip);
        rPosZ = THREE.MathUtils.lerp(-0.39, -0.53, dip);
        rRotX = THREE.MathUtils.lerp(0.14, -0.32, dip);
        rRotY = 0.12 * dip;
        rRotZ = THREE.MathUtils.lerp(-0.22, -0.08, dip);
        rCurl = phase < 0.7 ? 0.78 : 0.18;

        lPosX = THREE.MathUtils.lerp(-0.26, -0.09, dip);
        lPosY = THREE.MathUtils.lerp(-0.24, -0.18 + soilPat, dip);
        lPosZ = THREE.MathUtils.lerp(-0.34, -0.51, dip);
        lRotX = THREE.MathUtils.lerp(0.2, -0.34, dip);
        lRotY = -0.18 * dip;
        lRotZ = 0.26 * dip;
        lCurl = 0.48 + Math.abs(soilPat) * 3.5;
        break;
      }
      case 'reach_watering_can': {
        const reach = Math.sin(Math.min(1, t / 0.85) * Math.PI);
        rPosX = THREE.MathUtils.lerp(0.27, 0.16, reach);
        rPosY = THREE.MathUtils.lerp(-0.25, -0.17, reach);
        rPosZ = THREE.MathUtils.lerp(-0.34, -0.5, reach);
        rRotX = THREE.MathUtils.lerp(0.22, -0.18, reach);
        rCurl = t < 0.32 ? 0.15 : 0.88;
        break;
      }
      case 'carry_watering_can':
      case 'pour_water': {
        const pour = this.pourTiltSmoothed;
        rPosX = THREE.MathUtils.lerp(0.23, 0.15, pour);
        rPosY = THREE.MathUtils.lerp(-0.21, -0.12, pour);
        rPosZ = THREE.MathUtils.lerp(-0.38, -0.45, pour);
        rRotX = THREE.MathUtils.lerp(0.16, -0.46, pour);
        rRotY = THREE.MathUtils.lerp(-0.18, 0.16, pour);
        rRotZ = THREE.MathUtils.lerp(0.14, 0.32, pour);
        rCurl = 0.9;

        lPosX = THREE.MathUtils.lerp(-0.28, -0.22, pour);
        lPosY = THREE.MathUtils.lerp(-0.26, -0.22, pour);
        lPosZ = THREE.MathUtils.lerp(-0.34, -0.39, pour);
        lCurl = 0.34;
        break;
      }
      case 'touch_flower': {
        const reach = Math.sin(Math.min(1, t / 1.25) * Math.PI);
        rPosX = THREE.MathUtils.lerp(0.26, 0.08, reach);
        rPosY = THREE.MathUtils.lerp(-0.24, -0.11, reach);
        rPosZ = THREE.MathUtils.lerp(-0.34, -0.53, reach);
        rRotX = THREE.MathUtils.lerp(0.22, -0.24, reach);
        rRotY = THREE.MathUtils.lerp(-0.22, 0.14, reach);
        rRotZ = THREE.MathUtils.lerp(0.18, -0.12, reach);
        rCurl = 0.16;
        break;
      }
      case 'operate_panel': {
        const reach = Math.sin(Math.min(1, t / 0.65) * Math.PI);
        rPosX = THREE.MathUtils.lerp(0.26, 0.1, reach);
        rPosY = THREE.MathUtils.lerp(-0.24, -0.12, reach);
        rPosZ = THREE.MathUtils.lerp(-0.34, -0.52, reach);
        rRotX = THREE.MathUtils.lerp(0.22, -0.3, reach);
        rCurl = 0.25;
        break;
      }
      case 'receive_letter': {
        const lift = THREE.MathUtils.smoothstep(Math.min(1, t / 1.2), 0, 1);
        lPosX = THREE.MathUtils.lerp(-0.27, -0.16, lift);
        lPosY = THREE.MathUtils.lerp(-0.25, -0.16, lift);
        lPosZ = THREE.MathUtils.lerp(-0.34, -0.44, lift);
        lRotX = THREE.MathUtils.lerp(0.22, -0.08, lift);
        lRotY = THREE.MathUtils.lerp(0.24, 0.22, lift);
        lRotZ = THREE.MathUtils.lerp(-0.18, -0.34, lift);
        lCurl = 0.42;

        rPosX = THREE.MathUtils.lerp(0.27, 0.16, lift);
        rPosY = THREE.MathUtils.lerp(-0.25, -0.16, lift);
        rPosZ = THREE.MathUtils.lerp(-0.34, -0.44, lift);
        rRotX = THREE.MathUtils.lerp(0.22, -0.08, lift);
        rRotY = THREE.MathUtils.lerp(-0.24, -0.22, lift);
        rRotZ = THREE.MathUtils.lerp(0.18, 0.34, lift);
        rCurl = 0.42;
        break;
      }
      case 'fold_letter': {
        // Deliberate folding inward toward center, brief pause, then lower gently
        const foldP = Math.min(1, t / 2.4);
        const inward = Math.sin(Math.min(1, foldP / 0.65) * Math.PI) * 0.08;
        const lower = THREE.MathUtils.smoothstep(foldP, 0.68, 1.0);
        lPosX = -0.16 + inward - lower * 0.1;
        lPosY = -0.16 - lower * 0.14;
        lPosZ = -0.44 + lower * 0.08;
        lRotX = -0.08 + lower * 0.25;
        lRotY = 0.22 + inward * 1.4;
        lRotZ = -0.34;
        lCurl = 0.56;

        rPosX = 0.16 - inward + lower * 0.1;
        rPosY = -0.16 - lower * 0.14;
        rPosZ = -0.44 + lower * 0.08;
        rRotX = -0.08 + lower * 0.25;
        rRotY = -0.22 - inward * 1.4;
        rRotZ = 0.34;
        rCurl = 0.56;
        break;
      }
      case 'hold_journal': {
        lPosX = -0.15;
        lPosY = -0.19;
        lPosZ = -0.4;
        lRotX = -0.18;
        lRotY = 0.28;
        lRotZ = -0.24;
        lCurl = 0.44;

        rPosX = 0.16;
        rPosY = -0.2;
        rPosZ = -0.41;
        rRotX = -0.18;
        rRotY = -0.28;
        rRotZ = 0.24;
        rCurl = this.pageFlipTimer > 0 ? 0.18 : 0.42;
        break;
      }
      default:
        break;
    }

    const dampK = 10;
    this.leftArm.root.position.x = THREE.MathUtils.damp(
      this.leftArm.root.position.x,
      lPosX + bobX + this.lookSwayX,
      dampK,
      delta
    );
    this.leftArm.root.position.y = THREE.MathUtils.damp(
      this.leftArm.root.position.y,
      lPosY - bobY + breath + this.lookSwayY,
      dampK,
      delta
    );
    this.leftArm.root.position.z = THREE.MathUtils.damp(this.leftArm.root.position.z, lPosZ, dampK, delta);
    this.leftArm.forearm.rotation.x = THREE.MathUtils.damp(this.leftArm.forearm.rotation.x, lRotX, dampK, delta);
    this.leftArm.forearm.rotation.y = THREE.MathUtils.damp(this.leftArm.forearm.rotation.y, lRotY, dampK, delta);
    this.leftArm.forearm.rotation.z = THREE.MathUtils.damp(this.leftArm.forearm.rotation.z, lRotZ, dampK, delta);

    this.rightArm.root.position.x = THREE.MathUtils.damp(
      this.rightArm.root.position.x,
      rPosX - bobX + this.lookSwayX,
      dampK,
      delta
    );
    this.rightArm.root.position.y = THREE.MathUtils.damp(
      this.rightArm.root.position.y,
      rPosY - bobY - breath + this.lookSwayY,
      dampK,
      delta
    );
    this.rightArm.root.position.z = THREE.MathUtils.damp(this.rightArm.root.position.z, rPosZ, dampK, delta);
    this.rightArm.forearm.rotation.x = THREE.MathUtils.damp(this.rightArm.forearm.rotation.x, rRotX, dampK, delta);
    this.rightArm.forearm.rotation.y = THREE.MathUtils.damp(this.rightArm.forearm.rotation.y, rRotY, dampK, delta);
    this.rightArm.forearm.rotation.z = THREE.MathUtils.damp(this.rightArm.forearm.rotation.z, rRotZ, dampK, delta);

    this.applyFingerCurl(this.leftArm, lCurl, delta);
    this.applyFingerCurl(this.rightArm, rCurl, delta);
  }

  private applyFingerCurl(arm: ArmHandRig, curl: number, delta: number) {
    const k = 12;
    for (let i = 0; i < arm.fingers.length; i++) {
      const f = arm.fingers[i];
      const stagger = curl * (0.85 + i * 0.06);
      f.proximal.rotation.x = THREE.MathUtils.damp(f.proximal.rotation.x, -stagger * 0.95, k, delta);
      f.middle.rotation.x = THREE.MathUtils.damp(f.middle.rotation.x, -stagger * 1.1, k, delta);
      f.distal.rotation.x = THREE.MathUtils.damp(f.distal.rotation.x, -stagger * 0.8, k, delta);
    }
    arm.thumb.proximal.rotation.x = THREE.MathUtils.damp(
      arm.thumb.proximal.rotation.x,
      0.22 - curl * 0.45,
      k,
      delta
    );
    arm.thumb.middle.rotation.x = THREE.MathUtils.damp(
      arm.thumb.middle.rotation.x,
      -curl * 0.55,
      k,
      delta
    );
  }

  public dispose() {
    this.evaTexture.dispose();
    this.journalLeftTex.dispose();
    this.journalRightTex.dispose();
    this.whiteFabricMat.dispose();
    this.flexBellowsMat.dispose();
    this.jointMetalMat.dispose();
    this.gripPadMat.dispose();
    this.accentStripeMat.dispose();
    this.cuffLedMat.dispose();
    if (this.ownsRoseShared) {
      disposeRoseSharedResources(this.roseShared);
    }
  }
}
