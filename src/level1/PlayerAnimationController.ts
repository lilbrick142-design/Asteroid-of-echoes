import * as THREE from 'three';
import { AvatarGesture } from '../types';

export interface AvatarPoseOutput {
  pelvisYOffset: number;
  pelvisRoll: number;
  pelvisYaw: number;
  pelvisPitch: number;
  spinePitch: number;
  spineYaw: number;
  spineRoll: number;
  chestPitch: number;
  chestYaw: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  leftHipX: number;
  rightHipX: number;
  leftHipZ: number;
  rightHipZ: number;
  leftKneeX: number;
  rightKneeX: number;
  leftAnkleX: number;
  rightAnkleX: number;
  leftShoulderX: number;
  rightShoulderX: number;
  leftShoulderZ: number;
  rightShoulderZ: number;
  leftElbowX: number;
  rightElbowX: number;
  leftWristX: number;
  rightWristX: number;
  packLagX: number;
  packLagZ: number;
  charmSwingX: number;
  charmSwingZ: number;
  hairSwayX: number;
  hairSwayZ: number;
  hairBounceY: number;
  clipFlutter: number;
  /** 0 = eyes open, 1 = soft blink closed */
  blinkAmount: number;
  scarfIntensity: number;
  /** -1 = left foot planted, +1 = right foot planted, 0 = none this frame */
  footstepEvent: -1 | 0 | 1;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * Math.max(0.0001, dt)));
}

/**
 * Delta-time procedural animation controller tuned for the reconstructed chibi astronaut rig.
 *
 * Features:
 * - Coordinated contact / down / passing / toe-off walking cycle with ankle articulation
 * - Reduced foot sliding via speed-coupled stride cadence & grounded stance compensation
 * - Restrained hip roll/yaw, torso counter-rotation, and oversized chibi head stabilization
 * - Natural start anticipation, turning bank, and soft stopping weight settle
 * - Damped secondary spring physics for backpack, hanging charms, flowing hair locks, and bows
 * - Periodic gentle idle blinking matching the LUNA-18 reference sheet
 */
export class PlayerAnimationController {
  private stridePhase = 0;
  private lastStepSign = 0;
  private smoothedSpeed = 0;
  private prevSmoothedSpeed = 0;
  private smoothedAngVel = 0;
  private stopSettleEnergy = 0;
  private stopSettleTimer = 0;
  private breathPhase = 0;
  private idleLookPhase = 0;
  private blinkTimer = 2.6;
  private blinkElapsed = -1;
  private blinkCount = 0;

  private activeGesture: AvatarGesture = 'none';
  private gestureElapsed = 0;
  private gestureDuration = 0;
  private gestureBlend = 0;

  private packVelX = 0;
  private packVelZ = 0;
  private packAngleX = 0;
  private packAngleZ = 0;

  private hairVelX = 0;
  private hairVelZ = 0;
  private hairAngleX = 0;
  private hairAngleZ = 0;

  private targetLookYaw = 0;
  private targetLookPitch = 0;
  private smoothedLookYaw = 0;
  private smoothedLookPitch = 0;
  private startLean = 0;

  private readonly out: AvatarPoseOutput = {
    pelvisYOffset: 0,
    pelvisRoll: 0,
    pelvisYaw: 0,
    pelvisPitch: 0,
    spinePitch: 0,
    spineYaw: 0,
    spineRoll: 0,
    chestPitch: 0,
    chestYaw: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    leftHipX: 0,
    rightHipX: 0,
    leftHipZ: 0,
    rightHipZ: 0,
    leftKneeX: 0,
    rightKneeX: 0,
    leftAnkleX: 0,
    rightAnkleX: 0,
    leftShoulderX: 0,
    rightShoulderX: 0,
    leftShoulderZ: 0,
    rightShoulderZ: 0,
    leftElbowX: 0,
    rightElbowX: 0,
    leftWristX: 0,
    rightWristX: 0,
    packLagX: 0,
    packLagZ: 0,
    charmSwingX: 0,
    charmSwingZ: 0,
    hairSwayX: 0,
    hairSwayZ: 0,
    hairBounceY: 0,
    clipFlutter: 0,
    blinkAmount: 0,
    scarfIntensity: 0.2,
    footstepEvent: 0,
  };

  public triggerGesture(gesture: AvatarGesture, durationSec = 1.0): void {
    if (gesture === 'none') {
      this.activeGesture = 'none';
      this.gestureDuration = 0;
      return;
    }
    this.activeGesture = gesture;
    this.gestureElapsed = 0;
    this.gestureDuration = Math.max(0.25, durationSec);
  }

  public getActiveGesture(): AvatarGesture {
    return this.activeGesture;
  }

  /**
   * Subtle head-gaze offset toward nearby albums, blooming roses, dancers, or memory frames.
   */
  public setLookOffset(yawRad: number, pitchRad: number): void {
    this.targetLookYaw = THREE.MathUtils.clamp(yawRad, -0.4, 0.4);
    this.targetLookPitch = THREE.MathUtils.clamp(pitchRad, -0.24, 0.24);
  }

  public update(
    delta: number,
    elapsed: number,
    moveSpeedNorm: number,
    angularVelY: number
  ): AvatarPoseOutput {
    const dt = Math.min(Math.max(delta, 0.0001), 0.1);
    const targetSpeed = THREE.MathUtils.clamp(moveSpeedNorm, 0, 1.35);
    const clampedAng = THREE.MathUtils.clamp(angularVelY, -5.5, 5.5);

    this.prevSmoothedSpeed = this.smoothedSpeed;
    this.smoothedSpeed = damp(
      this.smoothedSpeed,
      targetSpeed,
      targetSpeed > this.smoothedSpeed ? 8.8 : 6.8,
      dt
    );
    this.smoothedAngVel = damp(this.smoothedAngVel, clampedAng, 8.2, dt);

    // Subtle forward acceleration lean
    const accel = (this.smoothedSpeed - this.prevSmoothedSpeed) / dt;
    if (accel > 1.1 && targetSpeed > 0.22 && this.prevSmoothedSpeed < 0.35) {
      this.startLean = Math.min(1, Math.max(this.startLean, 0.8));
    }
    this.startLean *= Math.exp(-5.0 * dt);

    // Smooth gaze damping
    this.smoothedLookYaw = damp(this.smoothedLookYaw, this.targetLookYaw, 5.0, dt);
    this.smoothedLookPitch = damp(this.smoothedLookPitch, this.targetLookPitch, 5.0, dt);

    // Braking deceleration weight settle (completes stride softly instead of snapping)
    const decel = (this.prevSmoothedSpeed - this.smoothedSpeed) / dt;
    if (decel > 1.35 && targetSpeed < 0.14 && this.prevSmoothedSpeed > 0.25) {
      this.stopSettleEnergy = Math.min(1, Math.max(this.stopSettleEnergy, this.prevSmoothedSpeed * 0.85));
      this.stopSettleTimer = 0;
    }
    if (this.stopSettleEnergy > 0.002) {
      this.stopSettleTimer += dt;
      this.stopSettleEnergy *= Math.exp(-5.2 * dt);
    } else {
      this.stopSettleEnergy = 0;
    }

    const walkWeight = THREE.MathUtils.smoothstep(this.smoothedSpeed, 0.02, 0.32);
    const strideScale = 0.52 + 0.48 * THREE.MathUtils.clamp(this.smoothedSpeed, 0, 1.15);
    const idleWeight = 1 - walkWeight;

    // Gentle breathing & idle glance
    this.breathPhase += dt * 1.38;
    this.idleLookPhase += dt * 0.32;
    const breath = Math.sin(this.breathPhase);

    // Natural deterministic soft eye blink every ~3.6–5.2s
    let blinkAmount = 0;
    if (this.blinkElapsed >= 0) {
      this.blinkElapsed += dt;
      const blinkDur = 0.17;
      if (this.blinkElapsed >= blinkDur) {
        this.blinkElapsed = -1;
        this.blinkCount += 1;
        // Occasional gentle double-blink on every 5th cycle
        const isDouble = this.blinkCount % 5 === 0;
        const jitter = ((Math.sin(this.blinkCount * 12.9898) * 43758.5453) % 1 + 1) % 1;
        this.blinkTimer = isDouble ? 0.26 : 3.4 + jitter * 1.9;
      } else {
        const u = this.blinkElapsed / blinkDur;
        blinkAmount = Math.sin(u * Math.PI);
        blinkAmount = blinkAmount * blinkAmount;
      }
    } else {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkElapsed = 0;
      }
    }

    // Chibi stride cadence coupled directly to smoothed ground speed to minimize foot sliding
    let footstepEvent: -1 | 0 | 1 = 0;
    if (this.smoothedSpeed > 0.025) {
      const cycleRate = 4.6 + this.smoothedSpeed * 4.4;
      this.stridePhase += dt * cycleRate;
      const stepSin = Math.sin(this.stridePhase);
      if (walkWeight > 0.22) {
        if (this.lastStepSign <= 0 && stepSin > 0.18) {
          footstepEvent = 1; // right foot contact
          this.lastStepSign = 1;
        } else if (this.lastStepSign >= 0 && stepSin < -0.18) {
          footstepEvent = -1; // left foot contact
          this.lastStepSign = -1;
        }
      }
    } else {
      // Smoothly finish stride toward neutral forward-facing stance
      const nearestNeutral = Math.round(this.stridePhase / Math.PI) * Math.PI;
      this.stridePhase = damp(this.stridePhase, nearestNeutral, 6.4, dt);
      this.lastStepSign = 0;
    }

    // Articulated chibi leg gait: clear heel-strike, flat grounded stance, toe-off, high soft lift
    const pL = this.stridePhase;
    const pR = this.stridePhase + Math.PI;

    const legCalc = (phase: number) => {
      const c = Math.cos(phase);
      const s = Math.sin(phase);
      // Shaped swing curve: slightly faster forward swing, steadier linear stance sweep back
      const shapedSwing = s + 0.12 * Math.sin(phase * 2);
      const swingLift = Math.pow(Math.max(0, c), 1.25); // peaks cleanly mid-swing
      const heelStrike = Math.pow(Math.max(0, Math.sin(phase - 0.6)), 1.4);
      const toeOff = Math.pow(Math.max(0, -Math.sin(phase + 0.5)), 1.4);
      const stanceCushion = Math.max(0, -c) * 0.16;

      const amp = walkWeight * strideScale;
      const hipX = -shapedSwing * 0.48 * amp;
      const kneeX = (swingLift * 0.84 + stanceCushion) * amp;
      // Foot clears ground during swing, rolls heel-to-toe during stance
      const ankleX = (-heelStrike * 0.24 + toeOff * 0.34 - swingLift * 0.22) * amp;
      return { hipX, kneeX, ankleX };
    };

    const leftLeg = legCalc(pL);
    const rightLeg = legCalc(pR);

    // Double-frequency light lunar bounce (strictly grounded >= -0.045)
    const strideBob = (Math.abs(Math.cos(this.stridePhase)) * 0.056 - 0.022) * walkWeight * strideScale;
    const settleDip =
      -Math.sin(Math.min(this.stopSettleTimer * 9.0, Math.PI)) * 0.036 * this.stopSettleEnergy;
    const settlePitch =
      Math.sin(Math.min(this.stopSettleTimer * 8.2, Math.PI * 1.4)) *
      Math.exp(-this.stopSettleTimer * 3.4) *
      0.085 *
      this.stopSettleEnergy;

    // Gentle idle weight shift keeping symmetrical poise
    const idleShift = Math.sin(elapsed * 0.56) * 0.018 * idleWeight;

    const strideSin = Math.sin(this.stridePhase);
    const turnBank = THREE.MathUtils.clamp(this.smoothedAngVel * 0.038, -0.12, 0.12);
    const turnAnticipation = THREE.MathUtils.clamp(this.smoothedAngVel * 0.082, -0.24, 0.24);

    let pelvisYOffset = Math.max(-0.045, strideBob + settleDip + breath * 0.007 * idleWeight);
    let pelvisRoll = strideSin * 0.048 * walkWeight + idleShift + turnBank * 0.5;
    let pelvisYaw = -strideSin * 0.095 * walkWeight;
    let pelvisPitch = 0.024 * walkWeight + this.startLean * 0.035 + settlePitch * 0.35;

    let spinePitch =
      0.06 * walkWeight + this.startLean * 0.068 + breath * 0.012 * idleWeight + settlePitch * 0.55;
    let spineYaw = strideSin * 0.072 * walkWeight + turnAnticipation * 0.28 + this.smoothedLookYaw * 0.12;
    let spineRoll = -strideSin * 0.028 * walkWeight + turnBank * 0.38;

    let chestPitch = breath * 0.018 + 0.016 * walkWeight + this.startLean * 0.024;
    let chestYaw = strideSin * 0.068 * walkWeight + turnAnticipation * 0.32 + this.smoothedLookYaw * 0.2;

    // Oversized chibi head stabilization: counter-rotates smoothly so face stays expressive & steady
    const gazeActiveWeight = Math.max(
      0,
      1 - Math.min(1, Math.hypot(this.smoothedLookYaw, this.smoothedLookPitch) * 2.4)
    );
    const idleScanYaw =
      (Math.sin(this.idleLookPhase) * 0.11 + Math.sin(this.idleLookPhase * 2.1) * 0.04) *
      idleWeight *
      gazeActiveWeight;
    const idleScanPitch =
      Math.sin(this.idleLookPhase * 0.68 + 1.0) * 0.036 * idleWeight * gazeActiveWeight;

    let headYaw = THREE.MathUtils.clamp(
      -strideSin * 0.055 * walkWeight +
        turnAnticipation * 0.62 +
        idleScanYaw +
        this.smoothedLookYaw * 0.72,
      -0.58,
      0.58
    );
    let headPitch = THREE.MathUtils.clamp(
      -0.045 * walkWeight + idleScanPitch - breath * 0.014 + this.smoothedLookPitch,
      -0.32,
      0.32
    );
    let headRoll =
      -strideSin * 0.018 * walkWeight - turnBank * 0.42 - idleShift * 0.45 + this.smoothedLookYaw * 0.06;

    // Slightly flared symmetrical resting arms (matching Meshy / LUNA-18 reference!) + opposing walk swing
    let leftShoulderX = strideSin * 0.44 * walkWeight * strideScale + breath * 0.014 * idleWeight;
    let rightShoulderX = -strideSin * 0.44 * walkWeight * strideScale + breath * 0.014 * idleWeight;
    let leftShoulderZ = 0.2 + 0.04 * walkWeight + breath * 0.016 * idleWeight;
    let rightShoulderZ = -(0.2 + 0.04 * walkWeight + breath * 0.016 * idleWeight);

    let leftElbowX = -(0.14 + Math.max(0, -strideSin) * 0.34 * walkWeight + 0.04 * idleWeight);
    let rightElbowX = -(0.14 + Math.max(0, strideSin) * 0.34 * walkWeight + 0.04 * idleWeight);
    let leftWristX = Math.cos(this.stridePhase) * 0.11 * walkWeight - breath * 0.025 * idleWeight;
    let rightWristX = -Math.cos(this.stridePhase) * 0.11 * walkWeight - breath * 0.025 * idleWeight;

    // Gentle knee cushion on stopping weight settle
    let leftKneeX = leftLeg.kneeX + Math.max(0, -settleDip * 2.8);
    let rightKneeX = rightLeg.kneeX + Math.max(0, -settleDip * 2.8);
    let leftHipX = leftLeg.hipX - Math.max(0, -settleDip * 1.4);
    let rightHipX = rightLeg.hipX - Math.max(0, -settleDip * 1.4);
    const leftHipZ = 0.018 * idleWeight;
    const rightHipZ = -0.018 * idleWeight;

    // Additive expressive gestures (carefully cleared for the oversized chibi head & helmet ring!)
    if (this.activeGesture !== 'none') {
      this.gestureElapsed += dt;
      const t = this.gestureElapsed / this.gestureDuration;
      if (t >= 1) {
        this.activeGesture = 'none';
        this.gestureBlend = damp(this.gestureBlend, 0, 10, dt);
      } else {
        const env =
          THREE.MathUtils.smoothstep(t, 0, 0.18) * (1 - THREE.MathUtils.smoothstep(t, 0.72, 1));
        this.gestureBlend = damp(this.gestureBlend, env, 15, dt);
        const g = this.gestureBlend;

        if (this.activeGesture === 'reach') {
          rightShoulderX = THREE.MathUtils.lerp(rightShoulderX, -0.98, g);
          rightShoulderZ = THREE.MathUtils.lerp(rightShoulderZ, -0.34, g);
          rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.38, g);
          chestYaw = THREE.MathUtils.lerp(chestYaw, 0.16, g);
          spinePitch = THREE.MathUtils.lerp(spinePitch, 0.1, g);
          headPitch = THREE.MathUtils.lerp(headPitch, -0.06, g);
        } else if (this.activeGesture === 'inspect') {
          leftShoulderX = THREE.MathUtils.lerp(leftShoulderX, -0.72, g);
          leftShoulderZ = THREE.MathUtils.lerp(leftShoulderZ, 0.34, g);
          leftElbowX = THREE.MathUtils.lerp(leftElbowX, -0.78, g);
          headYaw = THREE.MathUtils.lerp(headYaw, 0.18, g);
          headPitch = THREE.MathUtils.lerp(headPitch, 0.14, g);
        } else if (this.activeGesture === 'celebrate') {
          const hop = Math.sin(Math.min(t * 2.2, 1) * Math.PI) * 0.12 * g;
          const sway = Math.sin(t * Math.PI * 4) * 0.12 * g;
          pelvisYOffset += hop;
          leftShoulderX = THREE.MathUtils.lerp(leftShoulderX, -1.38, g);
          rightShoulderX = THREE.MathUtils.lerp(rightShoulderX, -1.48, g);
          leftShoulderZ = THREE.MathUtils.lerp(leftShoulderZ, 0.68 + sway, g);
          rightShoulderZ = THREE.MathUtils.lerp(rightShoulderZ, -0.68 + sway, g);
          leftElbowX = THREE.MathUtils.lerp(leftElbowX, -0.28, g);
          rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.24, g);
          chestPitch = THREE.MathUtils.lerp(chestPitch, -0.09, g);
          headPitch = THREE.MathUtils.lerp(headPitch, -0.14, g);
          headRoll += sway * 0.38;
          leftKneeX += hop * 0.85;
          rightKneeX += hop * 0.85;
        } else if (this.activeGesture === 'wave') {
          const wave = Math.sin(t * Math.PI * 6) * 0.28;
          rightShoulderX = THREE.MathUtils.lerp(rightShoulderX, -1.32, g);
          rightShoulderZ = THREE.MathUtils.lerp(rightShoulderZ, -0.72 + wave * 0.36, g);
          rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.45 - wave * 0.38, g);
          rightWristX = THREE.MathUtils.lerp(rightWristX, wave * 0.3, g);
          headRoll = THREE.MathUtils.lerp(headRoll, -0.1, g);
          headYaw = THREE.MathUtils.lerp(headYaw, 0.08, g);
        } else if (this.activeGesture === 'observe') {
          spinePitch = THREE.MathUtils.lerp(spinePitch, -0.05, g);
          chestPitch = THREE.MathUtils.lerp(chestPitch, -0.06, g);
          headPitch = THREE.MathUtils.lerp(headPitch, -0.18, g);
          headRoll = THREE.MathUtils.lerp(headRoll, 0.11, g);
          rightShoulderX = THREE.MathUtils.lerp(rightShoulderX, -0.48, g);
          rightShoulderZ = THREE.MathUtils.lerp(rightShoulderZ, -0.32, g);
          rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.75, g);
          leftShoulderZ = THREE.MathUtils.lerp(leftShoulderZ, 0.28, g);
        }
      }
    } else if (this.gestureBlend > 0.001) {
      this.gestureBlend = damp(this.gestureBlend, 0, 10, dt);
    }

    // Damped spring follow-through for backpack & hanging charm
    const targetPackX = -this.smoothedSpeed * 0.04 - strideBob * 0.7 + settlePitch * 0.4;
    const targetPackZ = -turnBank * 0.55 - strideSin * 0.022 * walkWeight;
    this.packVelX += ((targetPackX - this.packAngleX) * 46 - this.packVelX * 7.8) * dt;
    this.packVelZ += ((targetPackZ - this.packAngleZ) * 46 - this.packVelZ * 7.8) * dt;
    this.packAngleX = THREE.MathUtils.clamp(this.packAngleX + this.packVelX * dt, -0.12, 0.12);
    this.packAngleZ = THREE.MathUtils.clamp(this.packAngleZ + this.packVelZ * dt, -0.12, 0.12);

    // Restrained damped secondary spring for flowing chibi hair locks & hair ornaments
    const ambientHairX = Math.sin(elapsed * 0.92) * 0.022;
    const ambientHairZ = Math.cos(elapsed * 0.74) * 0.024;
    const targetHairX =
      ambientHairX + this.smoothedSpeed * 0.16 - strideBob * 1.15 - settlePitch * 0.45;
    const targetHairZ =
      ambientHairZ - turnBank * 0.95 - strideSin * 0.045 * walkWeight;
    this.hairVelX += ((targetHairX - this.hairAngleX) * 34 - this.hairVelX * 6.8) * dt;
    this.hairVelZ += ((targetHairZ - this.hairAngleZ) * 34 - this.hairVelZ * 6.8) * dt;
    this.hairAngleX = THREE.MathUtils.clamp(this.hairAngleX + this.hairVelX * dt, -0.22, 0.28);
    this.hairAngleZ = THREE.MathUtils.clamp(this.hairAngleZ + this.hairVelZ * dt, -0.22, 0.22);

    const o = this.out;
    o.pelvisYOffset = pelvisYOffset;
    o.pelvisRoll = pelvisRoll;
    o.pelvisYaw = pelvisYaw;
    o.pelvisPitch = pelvisPitch;
    o.spinePitch = spinePitch;
    o.spineYaw = spineYaw;
    o.spineRoll = spineRoll;
    o.chestPitch = chestPitch;
    o.chestYaw = chestYaw;
    o.headYaw = headYaw;
    o.headPitch = headPitch;
    o.headRoll = headRoll;
    o.leftHipX = leftHipX;
    o.rightHipX = rightHipX;
    o.leftHipZ = leftHipZ;
    o.rightHipZ = rightHipZ;
    o.leftKneeX = leftKneeX;
    o.rightKneeX = rightKneeX;
    o.leftAnkleX = leftLeg.ankleX;
    o.rightAnkleX = rightLeg.ankleX;
    o.leftShoulderX = leftShoulderX;
    o.rightShoulderX = rightShoulderX;
    o.leftShoulderZ = leftShoulderZ;
    o.rightShoulderZ = rightShoulderZ;
    o.leftElbowX = leftElbowX;
    o.rightElbowX = rightElbowX;
    o.leftWristX = leftWristX;
    o.rightWristX = rightWristX;
    o.packLagX = this.packAngleX;
    o.packLagZ = this.packAngleZ;
    o.charmSwingX = this.packAngleX * 2.2 + Math.sin(elapsed * 2.0) * 0.05;
    o.charmSwingZ = this.packAngleZ * 2.5 + Math.cos(elapsed * 1.65) * 0.065;
    o.hairSwayX = this.hairAngleX;
    o.hairSwayZ = this.hairAngleZ;
    o.hairBounceY = -strideBob * 0.22 + Math.sin(elapsed * 1.4) * 0.004;
    o.clipFlutter = Math.sin(elapsed * 2.2 + this.stridePhase * 0.5) * (0.025 + walkWeight * 0.055);
    o.blinkAmount = blinkAmount;
    o.scarfIntensity = 0.22 + this.smoothedSpeed * 0.9 + Math.abs(this.smoothedAngVel) * 0.1;
    o.footstepEvent = footstepEvent;
    return o;
  }
}
