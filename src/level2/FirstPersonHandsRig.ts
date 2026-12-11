import * as THREE from 'three';
import { AppearanceConfig } from '../types';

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
  ctx.fillStyle = '#f2f3f6';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(120, 132, 150, 0.16)';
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
  ctx.strokeStyle = 'rgba(90, 102, 120, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 220, 220);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const _tmpColor = new THREE.Color();
const _darkColor = new THREE.Color(0x1b212b);

/**
 * Articulated first-person EVA gloved arms & hands for The Memory Deck.
 * Synced live to the player's Level 1 Avatar wardrobe colours & finishes, and
 * participates physically in holding & turning diary pages, unfolding letters,
 * examining & flipping photographs, opening the keepsake box, and waving to Rocky.
 */
export class FirstPersonHandsRig {
  public readonly rootGroup = new THREE.Group();

  private readonly leftArm: ArmHandRig;
  private readonly rightArm: ArmHandRig;
  private readonly evaTexture: THREE.CanvasTexture;
  private readonly sleeveFabricMat: THREE.MeshStandardMaterial;
  private readonly gloveFabricMat: THREE.MeshStandardMaterial;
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
    this.sleeveFabricMat = new THREE.MeshStandardMaterial({
      color: 0xeef0f6,
      map: this.evaTexture,
      roughness: 0.56,
      metalness: 0.08,
    });
    this.gloveFabricMat = new THREE.MeshStandardMaterial({
      color: 0xe9edf5,
      map: this.evaTexture,
      roughness: 0.54,
      metalness: 0.08,
    });
    this.flexBellowsMat = new THREE.MeshStandardMaterial({
      color: 0xd7e2ec,
      roughness: 0.7,
      metalness: 0.14,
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
      color: 0x6cc5ea,
      roughness: 0.4,
      metalness: 0.45,
    });
    this.cuffLedMat = new THREE.MeshStandardMaterial({
      color: 0x9ae4ff,
      emissive: 0x9ae4ff,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    this.leftArm = this.buildArmHand('left');
    this.rightArm = this.buildArmHand('right');
    this.rootGroup.add(this.leftArm.root, this.rightArm.root);
  }

  /**
   * Synchronize first-person suit sleeves, cuffs, bellows, gloves, grip pads,
   * and wrist core LED directly with the player's customized Level 1 Avatar.
   */
  public applyAppearance(cfg: AppearanceConfig): void {
    const suitTint = cfg.materials?.suit;
    const gloveTint = cfg.materials?.gloves;
    const trimTint = cfg.materials?.trim;

    this.sleeveFabricMat.color.set(cfg.suitColor);
    this.sleeveFabricMat.roughness = THREE.MathUtils.clamp(suitTint?.roughness ?? 0.54, 0.18, 0.92);
    this.sleeveFabricMat.metalness = THREE.MathUtils.clamp(suitTint?.metalness ?? 0.08, 0.0, 0.68);

    this.flexBellowsMat.color.set(cfg.secondaryColor || cfg.suitColor);

    this.gloveFabricMat.color.set(cfg.gloveColor || cfg.suitColor);
    this.gloveFabricMat.roughness = THREE.MathUtils.clamp(gloveTint?.roughness ?? 0.52, 0.18, 0.92);
    this.gloveFabricMat.metalness = THREE.MathUtils.clamp(gloveTint?.metalness ?? 0.08, 0.0, 0.65);

    // Derive tactile dark grip pad harmonized with glove tone
    _tmpColor.set(cfg.gloveColor || cfg.suitColor).lerp(_darkColor, 0.78);
    this.gripPadMat.color.copy(_tmpColor);

    // Wrist collar metal blends trim accent with anodized gunmetal
    _tmpColor.set(cfg.trimAccent || cfg.cuffColor).lerp(_darkColor, 0.58);
    this.jointMetalMat.color.copy(_tmpColor);
    this.jointMetalMat.metalness = THREE.MathUtils.clamp(
      Math.max(0.45, trimTint?.metalness ?? 0.58),
      0.3,
      0.88
    );

    this.accentStripeMat.color.set(cfg.cuffColor || cfg.trimAccent);
    this.cuffLedMat.color.set(cfg.coreGlow);
    this.cuffLedMat.emissive.set(cfg.coreGlow);
    this.cuffLedMat.emissiveIntensity =
      0.65 * THREE.MathUtils.clamp(cfg.sliders?.coreGlowIntensity ?? 1.0, 0.3, 1.8);
  }

  private buildArmHand(side: 'left' | 'right'): ArmHandRig {
    const sign = side === 'left' ? -1 : 1;
    const root = new THREE.Group();
    root.name = `eva_arm_${side}`;

    const forearm = new THREE.Group();
    root.add(forearm);

    const sleeveGeo = new THREE.CylinderGeometry(0.054, 0.07, 0.42, 16);
    sleeveGeo.rotateX(Math.PI / 2);
    const sleeveMesh = new THREE.Mesh(sleeveGeo, this.sleeveFabricMat);
    sleeveMesh.position.set(0, 0, 0.22);
    forearm.add(sleeveMesh);

    const stripeGeo = new THREE.CylinderGeometry(0.0565, 0.0585, 0.022, 16);
    stripeGeo.rotateX(Math.PI / 2);
    const stripeMesh = new THREE.Mesh(stripeGeo, this.accentStripeMat);
    stripeMesh.position.set(0, 0, 0.095);
    forearm.add(stripeMesh);

    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.05 + r * 0.0014, 0.0068, 8, 16),
        this.flexBellowsMat
      );
      rib.position.set(0, 0, 0.032 + r * 0.017);
      forearm.add(rib);
    }

    const wristRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.047, 0.051, 0.028, 16),
      this.jointMetalMat
    );
    wristRing.rotation.x = Math.PI / 2;
    wristRing.position.set(0, 0, 0.012);
    forearm.add(wristRing);

    const cuffLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.004, 0.012),
      this.cuffLedMat
    );
    cuffLed.position.set(sign * 0.01, 0.056, 0.058);
    forearm.add(cuffLed);

    const wristJoint = new THREE.Group();
    wristJoint.position.set(0, 0, -0.004);
    forearm.add(wristJoint);

    const wristSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.039, 12, 10),
      this.flexBellowsMat
    );
    wristSphere.scale.set(1.06, 0.66, 0.88);
    wristJoint.add(wristSphere);

    const palm = new THREE.Group();
    palm.position.set(0, 0, -0.018);
    wristJoint.add(palm);

    const palmCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 14, 10),
      this.gloveFabricMat
    );
    palmCore.scale.set(0.92, 0.34, 1.02);
    palmCore.position.set(0, 0, -0.042);
    palm.add(palmCore);

    // Armored dorsal knuckle plate matching EVA suit glove
    const dorsalPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.012, 0.042),
      this.accentStripeMat
    );
    dorsalPlate.position.set(0, 0.013, -0.044);
    palm.add(dorsalPlate);

    const palmPad = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 12, 8),
      this.gripPadMat
    );
    palmPad.scale.set(0.95, 0.24, 0.96);
    palmPad.position.set(0, -0.011, -0.046);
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

      const seg1Len = 0.034 * lengthScale;
      const seg1 = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius, seg1Len * 0.62, 5, 8),
        this.gloveFabricMat
      );
      seg1.rotation.x = Math.PI / 2;
      seg1.position.set(0, 0, -seg1Len * 0.5);
      proximal.add(seg1);

      const middle = new THREE.Group();
      middle.position.set(0, 0, -seg1Len);
      proximal.add(middle);

      const seg2Len = 0.025 * lengthScale;
      const seg2 = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius * 0.9, seg2Len * 0.6, 5, 8),
        this.gloveFabricMat
      );
      seg2.rotation.x = Math.PI / 2;
      seg2.position.set(0, 0, -seg2Len * 0.5);
      middle.add(seg2);

      const distal = new THREE.Group();
      distal.position.set(0, 0, -seg2Len);
      middle.add(distal);

      const seg3Len = 0.021 * lengthScale;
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
      { x: -sign * 0.029, len: 0.96, rad: 0.0088, splay: sign * 0.04 },
      { x: -sign * 0.009, len: 1.06, rad: 0.0092, splay: 0 },
      { x: sign * 0.011, len: 0.98, rad: 0.0088, splay: -sign * 0.03 },
      { x: sign * 0.03, len: 0.78, rad: 0.0078, splay: -sign * 0.07 },
    ].map((f) => makeFinger(f.x, -0.086, f.len, f.rad, f.splay));

    const thumbProx = new THREE.Group();
    thumbProx.position.set(-sign * 0.042, -0.004, -0.034);
    thumbProx.rotation.set(0.25, sign * 0.62, -sign * 0.48);
    palm.add(thumbProx);

    const thumbSeg1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.01, 0.023, 5, 8),
      this.gloveFabricMat
    );
    thumbSeg1.rotation.x = Math.PI / 2;
    thumbSeg1.position.set(0, 0, -0.017);
    thumbProx.add(thumbSeg1);

    const thumbMid = new THREE.Group();
    thumbMid.position.set(0, 0, -0.032);
    thumbProx.add(thumbMid);

    const thumbDist = new THREE.Group();
    thumbDist.position.set(0, 0, -0.018);
    thumbMid.add(thumbDist);

    const thumbTip = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.009, 0.015, 5, 8),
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
      case 'hold_diary': {
        // Two-handed cradle gripping left and right outer spine/covers while page stays completely visible
        lPosX = -0.19; lPosY = -0.21; lPosZ = -0.36;
        lRotX = -0.18; lRotY = 0.3; lRotZ = -0.34; lCurl = 0.45;
        rPosX = 0.19 - flipSwing * 0.075; rPosY = -0.21 + flipSwing * 0.045; rPosZ = -0.36;
        rRotX = -0.18 - flipSwing * 0.22; rRotY = -0.3; rRotZ = 0.34; rCurl = 0.45;
        break;
      }
      case 'hold_letter': {
        // Thumbs gently pinch lower-left and lower-right corners of unfolded sheet
        lPosX = -0.175; lPosY = -0.21; lPosZ = -0.37;
        lRotX = -0.16; lRotY = 0.28; lRotZ = -0.32; lCurl = 0.46;
        rPosX = 0.175 - flipSwing * 0.06; rPosY = -0.21 + flipSwing * 0.04; rPosZ = -0.37;
        rRotX = -0.16 - flipSwing * 0.2; rRotY = -0.28; rRotZ = 0.32; rCurl = 0.46;
        break;
      }
      case 'hold_photo': {
        lPosX = -0.14; lPosY = -0.19; lPosZ = -0.35;
        lRotX = -0.14; lRotY = 0.24; lRotZ = -0.26; lCurl = 0.56;
        rPosX = 0.14; rPosY = -0.19 + flipSwing * 0.05; rPosZ = -0.35;
        rRotX = -0.14 - flipSwing * 0.42; rRotY = -0.24; rRotZ = 0.26 + flipSwing * 0.32; rCurl = 0.56;
        break;
      }
      case 'hold_keepsake': {
        lPosX = -0.15; lPosY = -0.22; lPosZ = -0.37;
        lRotX = -0.12; lRotY = 0.24; lRotZ = -0.24; lCurl = 0.5;
        rPosX = 0.16; rPosY = -0.15; rPosZ = -0.39;
        rRotX = -0.26; rRotY = -0.22; rRotZ = 0.22; rCurl = 0.36;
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
    this.sleeveFabricMat.dispose();
    this.gloveFabricMat.dispose();
    this.flexBellowsMat.dispose();
    this.jointMetalMat.dispose();
    this.gripPadMat.dispose();
    this.accentStripeMat.dispose();
    this.cuffLedMat.dispose();
  }
}
