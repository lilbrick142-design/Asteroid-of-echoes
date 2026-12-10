import * as THREE from 'three';

export type MemoryHandAction =
  | 'idle'
  | 'reach_interact'
  | 'hold_diary'
  | 'hold_photo'
  | 'hold_letter'
  | 'hold_keepsake'
  | 'wave_rocky';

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
}

function createEvaFabricTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e8ebf0';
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Articulated first-person EVA gloved arms & hands for The Memory Deck.
 * Participates physically in reaching for drawers/switches, holding and turning
 * diary pages, examining & flipping photographs, unfolding letters, opening keepsakes,
 * and waving to Rocky.
 */
export class FirstPersonHandsRig {
  public readonly rootGroup = new THREE.Group();

  private readonly leftArm: ArmHandRig;
  private readonly rightArm: ArmHandRig;
  private readonly evaTexture: THREE.CanvasTexture;
  private readonly whiteFabricMat: THREE.MeshStandardMaterial;
  private readonly flexBellowsMat: THREE.MeshStandardMaterial;
  private readonly jointMetalMat: THREE.MeshStandardMaterial;
  private readonly gripPadMat: THREE.MeshStandardMaterial;
  private readonly accentStripeMat: THREE.MeshStandardMaterial;
  private readonly cuffLedMat: THREE.MeshStandardMaterial;

  private currentAction: MemoryHandAction = 'idle';
  private actionTime = 0;
  private moveSwayPhase = 0;
  private lookSwayX = 0;
  private lookSwayY = 0;
  private flipPulse = 0;

  constructor() {
    this.rootGroup.name = 'memory_deck_eva_hands';
    this.rootGroup.visible = false;

    this.evaTexture = createEvaFabricTexture();
    this.whiteFabricMat = new THREE.MeshStandardMaterial({
      color: 0xeef0f5,
      map: this.evaTexture,
      roughness: 0.62,
      metalness: 0.06,
    });
    this.flexBellowsMat = new THREE.MeshStandardMaterial({
      color: 0xbec5d1,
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
      color: 0xb78f54,
      roughness: 0.42,
      metalness: 0.48,
    });
    this.cuffLedMat = new THREE.MeshStandardMaterial({
      color: 0xf0ad66,
      emissive: 0xe69848,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });

    this.leftArm = this.buildArmHand('left');
    this.rightArm = this.buildArmHand('right');
    this.rootGroup.add(this.leftArm.root, this.rightArm.root);
  }

  private buildArmHand(side: 'left' | 'right'): ArmHandRig {
    const sign = side === 'left' ? -1 : 1;
    const root = new THREE.Group();
    root.name = `eva_arm_${side}`;

    const forearm = new THREE.Group();
    root.add(forearm);

    const sleeveGeo = new THREE.CylinderGeometry(0.056, 0.072, 0.42, 16);
    sleeveGeo.rotateX(Math.PI / 2);
    const sleeveMesh = new THREE.Mesh(sleeveGeo, this.whiteFabricMat);
    sleeveMesh.position.set(0, 0, 0.22);
    forearm.add(sleeveMesh);

    const stripeGeo = new THREE.CylinderGeometry(0.058, 0.06, 0.022, 16);
    stripeGeo.rotateX(Math.PI / 2);
    const stripeMesh = new THREE.Mesh(stripeGeo, this.accentStripeMat);
    stripeMesh.position.set(0, 0, 0.095);
    forearm.add(stripeMesh);

    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.052 + r * 0.0014, 0.007, 8, 16),
        this.flexBellowsMat
      );
      rib.position.set(0, 0, 0.032 + r * 0.018);
      forearm.add(rib);
    }

    const wristRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.052, 0.028, 16),
      this.jointMetalMat
    );
    wristRing.rotation.x = Math.PI / 2;
    wristRing.position.set(0, 0, 0.012);
    forearm.add(wristRing);

    const cuffLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.004, 0.01),
      this.cuffLedMat
    );
    cuffLed.position.set(sign * 0.01, 0.058, 0.058);
    forearm.add(cuffLed);

    const wristJoint = new THREE.Group();
    wristJoint.position.set(0, 0, -0.004);
    forearm.add(wristJoint);

    const wristSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.041, 12, 10),
      this.flexBellowsMat
    );
    wristSphere.scale.set(1.06, 0.68, 0.9);
    wristJoint.add(wristSphere);

    const palm = new THREE.Group();
    palm.position.set(0, 0, -0.02);
    wristJoint.add(palm);

    const palmCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 14, 10),
      this.whiteFabricMat
    );
    palmCore.scale.set(0.92, 0.34, 1.02);
    palmCore.position.set(0, 0, -0.044);
    palm.add(palmCore);

    const palmPad = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 12, 8),
      this.gripPadMat
    );
    palmPad.scale.set(0.95, 0.24, 0.96);
    palmPad.position.set(0, -0.011, -0.048);
    palm.add(palmPad);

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

      const seg1Len = 0.036 * lengthScale;
      const seg1 = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius, seg1Len * 0.62, 5, 8),
        this.whiteFabricMat
      );
      seg1.rotation.x = Math.PI / 2;
      seg1.position.set(0, 0, -seg1Len * 0.5);
      proximal.add(seg1);

      const middle = new THREE.Group();
      middle.position.set(0, 0, -seg1Len);
      proximal.add(middle);

      const seg2Len = 0.026 * lengthScale;
      const seg2 = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius * 0.9, seg2Len * 0.6, 5, 8),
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
        new THREE.CapsuleGeometry(radius * 0.82, seg3Len * 0.55, 5, 8),
        this.gripPadMat
      );
      tipCap.rotation.x = Math.PI / 2;
      tipCap.position.set(0, 0, -seg3Len * 0.45);
      distal.add(tipCap);

      return { proximal, middle, distal };
    };

    const fingers = [
      { x: -sign * 0.03, len: 0.96, rad: 0.0092, splay: sign * 0.04 },
      { x: -sign * 0.01, len: 1.06, rad: 0.0095, splay: 0 },
      { x: sign * 0.011, len: 0.98, rad: 0.009, splay: -sign * 0.03 },
      { x: sign * 0.031, len: 0.78, rad: 0.008, splay: -sign * 0.07 },
    ].map((f) => makeFinger(f.x, -0.088, f.len, f.rad, f.splay));

    const thumbProx = new THREE.Group();
    thumbProx.position.set(-sign * 0.043, -0.006, -0.036);
    thumbProx.rotation.set(0.25, sign * 0.62, -sign * 0.48);
    palm.add(thumbProx);

    const thumbSeg1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0105, 0.024, 5, 8),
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
      new THREE.CapsuleGeometry(0.0095, 0.016, 5, 8),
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
    };
  }

  public setAction(action: MemoryHandAction) {
    if (this.currentAction !== action) {
      this.currentAction = action;
      this.actionTime = 0;
    }
  }

  public triggerFlipPulse() {
    this.flipPulse = 0.45;
  }

  public addLookSway(dx: number, dy: number) {
    this.lookSwayX = THREE.MathUtils.clamp(this.lookSwayX - dx * 0.00025, -0.024, 0.024);
    this.lookSwayY = THREE.MathUtils.clamp(this.lookSwayY + dy * 0.00025, -0.024, 0.024);
  }

  public update(delta: number, elapsed: number, moveSpeedNormalized: number) {
    this.actionTime += delta;
    this.flipPulse = Math.max(0, this.flipPulse - delta);
    this.lookSwayX = THREE.MathUtils.damp(this.lookSwayX, 0, 8, delta);
    this.lookSwayY = THREE.MathUtils.damp(this.lookSwayY, 0, 8, delta);

    if (moveSpeedNormalized > 0.05) {
      this.moveSwayPhase += delta * (6.0 + moveSpeedNormalized * 2.8);
    }
    const bobX = Math.cos(this.moveSwayPhase * 0.5) * 0.01 * moveSpeedNormalized;
    const bobY = Math.abs(Math.sin(this.moveSwayPhase)) * 0.012 * moveSpeedNormalized;
    const breath = Math.sin(elapsed * 1.6) * 0.0035;

    let lPosX = -0.28, lPosY = -0.26, lPosZ = -0.34, lRotX = 0.22, lRotY = 0.24, lRotZ = -0.18, lCurl = 0.3;
    let rPosX = 0.28, rPosY = -0.26, rPosZ = -0.34, rRotX = 0.22, rRotY = -0.24, rRotZ = 0.18, rCurl = 0.3;

    const t = this.actionTime;
    const flipSwing = this.flipPulse > 0 ? Math.sin((this.flipPulse / 0.45) * Math.PI) : 0;

    switch (this.currentAction) {
      case 'reach_interact': {
        const reach = Math.sin(Math.min(1, t / 0.65) * Math.PI);
        rPosX = THREE.MathUtils.lerp(0.28, 0.1, reach);
        rPosY = THREE.MathUtils.lerp(-0.26, -0.14, reach);
        rPosZ = THREE.MathUtils.lerp(-0.34, -0.52, reach);
        rRotX = THREE.MathUtils.lerp(0.22, -0.26, reach);
        rCurl = 0.22;
        break;
      }
      case 'hold_diary':
      case 'hold_letter': {
        lPosX = -0.16; lPosY = -0.21; lPosZ = -0.43;
        lRotX = -0.12; lRotY = 0.26; lRotZ = -0.24; lCurl = 0.48;
        rPosX = 0.16 - flipSwing * 0.06; rPosY = -0.21 + flipSwing * 0.04; rPosZ = -0.43;
        rRotX = -0.12 - flipSwing * 0.18; rRotY = -0.26; rRotZ = 0.24; rCurl = 0.48;
        break;
      }
      case 'hold_photo': {
        lPosX = -0.13; lPosY = -0.19; lPosZ = -0.42;
        lRotX = -0.14; lRotY = 0.22; lRotZ = -0.22; lCurl = 0.56;
        rPosX = 0.13; rPosY = -0.19 + flipSwing * 0.05; rPosZ = -0.42;
        rRotX = -0.14 - flipSwing * 0.4; rRotY = -0.22; rRotZ = 0.22 + flipSwing * 0.3; rCurl = 0.56;
        break;
      }
      case 'hold_keepsake': {
        lPosX = -0.15; lPosY = -0.22; lPosZ = -0.42;
        lRotX = -0.1; lRotY = 0.22; lRotZ = -0.2; lCurl = 0.5;
        rPosX = 0.14; rPosY = -0.16; rPosZ = -0.44;
        rRotX = -0.24; rRotY = -0.18; rRotZ = 0.18; rCurl = 0.35;
        break;
      }
      case 'wave_rocky': {
        const lift = Math.sin(Math.min(1, t / 1.35) * Math.PI);
        const wave = Math.sin(t * 7.5) * 0.22 * lift;
        rPosX = THREE.MathUtils.lerp(0.28, 0.16, lift);
        rPosY = THREE.MathUtils.lerp(-0.26, -0.08, lift);
        rPosZ = THREE.MathUtils.lerp(-0.34, -0.46, lift);
        rRotX = THREE.MathUtils.lerp(0.22, -0.35, lift);
        rRotZ = 0.18 + wave;
        rCurl = 0.1;
        break;
      }
      default:
        break;
    }

    const k = 10;
    this.leftArm.root.position.x = THREE.MathUtils.damp(this.leftArm.root.position.x, lPosX + bobX + this.lookSwayX, k, delta);
    this.leftArm.root.position.y = THREE.MathUtils.damp(this.leftArm.root.position.y, lPosY - bobY + breath + this.lookSwayY, k, delta);
    this.leftArm.root.position.z = THREE.MathUtils.damp(this.leftArm.root.position.z, lPosZ, k, delta);
    this.leftArm.forearm.rotation.x = THREE.MathUtils.damp(this.leftArm.forearm.rotation.x, lRotX, k, delta);
    this.leftArm.forearm.rotation.y = THREE.MathUtils.damp(this.leftArm.forearm.rotation.y, lRotY, k, delta);
    this.leftArm.forearm.rotation.z = THREE.MathUtils.damp(this.leftArm.forearm.rotation.z, lRotZ, k, delta);

    this.rightArm.root.position.x = THREE.MathUtils.damp(this.rightArm.root.position.x, rPosX - bobX + this.lookSwayX, k, delta);
    this.rightArm.root.position.y = THREE.MathUtils.damp(this.rightArm.root.position.y, rPosY - bobY - breath + this.lookSwayY, k, delta);
    this.rightArm.root.position.z = THREE.MathUtils.damp(this.rightArm.root.position.z, rPosZ, k, delta);
    this.rightArm.forearm.rotation.x = THREE.MathUtils.damp(this.rightArm.forearm.rotation.x, rRotX, k, delta);
    this.rightArm.forearm.rotation.y = THREE.MathUtils.damp(this.rightArm.forearm.rotation.y, rRotY, k, delta);
    this.rightArm.forearm.rotation.z = THREE.MathUtils.damp(this.rightArm.forearm.rotation.z, rRotZ, k, delta);

    this.applyFingerCurl(this.leftArm, lCurl, delta);
    this.applyFingerCurl(this.rightArm, rCurl, delta);
  }

  private applyFingerCurl(arm: ArmHandRig, curl: number, delta: number) {
    const k = 12;
    for (let i = 0; i < arm.fingers.length; i++) {
      const f = arm.fingers[i];
      const s = curl * (0.85 + i * 0.06);
      f.proximal.rotation.x = THREE.MathUtils.damp(f.proximal.rotation.x, -s * 0.95, k, delta);
      f.middle.rotation.x = THREE.MathUtils.damp(f.middle.rotation.x, -s * 1.1, k, delta);
      f.distal.rotation.x = THREE.MathUtils.damp(f.distal.rotation.x, -s * 0.8, k, delta);
    }
    arm.thumb.proximal.rotation.x = THREE.MathUtils.damp(arm.thumb.proximal.rotation.x, 0.22 - curl * 0.45, k, delta);
    arm.thumb.middle.rotation.x = THREE.MathUtils.damp(arm.thumb.middle.rotation.x, -curl * 0.55, k, delta);
  }

  public dispose() {
    this.evaTexture.dispose();
    this.whiteFabricMat.dispose();
    this.flexBellowsMat.dispose();
    this.jointMetalMat.dispose();
    this.gripPadMat.dispose();
    this.accentStripeMat.dispose();
    this.cuffLedMat.dispose();
  }
}
