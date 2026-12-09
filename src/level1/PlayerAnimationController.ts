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
  leftForearmZ: number;
  rightForearmZ: number;
  leftWristX: number;
  rightWristX: number;
  leftWristZ: number;
  rightWristZ: number;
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
 * Delta-time procedural animation controller tuned for the 31-bone Tripo astronaut rig.
 *
 * Features:
 * - Distinct Walking (relaxed reach, upright balance, heel-strike, gentle arm swing)
 *   and Running (forward inclination, higher knee lift, bent-elbow arm pump, suspension)
 * - Smooth blending across idle <-> walk <-> run <-> turn <-> stop settle
 * - Speed-coupled stride cadence to minimize foot sliding
 * - Natural right-arm Wave gesture with calm, strictly stabilized hips/pelvis
 * - Damped secondary spring physics for backpack, charms, scarf, and flowing hair locks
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
    leftForearmZ: 0,
    rightForearmZ: 0,
    leftWristX: 0,
    rightWristX: 0,
    leftWristZ: 0,
    rightWristZ: 0,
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
      targetSpeed > this.smoothedSpeed ? 7.8 : 6.4,
      dt
    );
    this.smoothedAngVel = damp(this.smoothedAngVel, clampedAng, 8.2, dt);

    // Subtle forward acceleration lean on takeoff
    const accel = (this.smoothedSpeed - this.prevSmoothedSpeed) / dt;
    if (accel > 1.0 && targetSpeed > 0.2 && this.prevSmoothedSpeed < 0.35) {
      this.startLean = Math.min(1, Math.max(this.startLean, 0.78));
    }
    this.startLean *= Math.exp(-5.0 * dt);

    // Smooth gaze damping
    this.smoothedLookYaw = damp(this.smoothedLookYaw, this.targetLookYaw, 5.0, dt);
    this.smoothedLookPitch = damp(this.smoothedLookPitch, this.targetLookPitch, 5.0, dt);

    // Braking deceleration weight settle (completes stride softly instead of snapping)
    const decel = (this.prevSmoothedSpeed - this.smoothedSpeed) / dt;
    if (decel > 1.25 && targetSpeed < 0.14 && this.prevSmoothedSpeed > 0.22) {
      this.stopSettleEnergy = Math.min(
        1,
        Math.max(this.stopSettleEnergy, this.prevSmoothedSpeed * 0.78)
      );
      this.stopSettleTimer = 0;
    }
    if (this.stopSettleEnergy > 0.002) {
      this.stopSettleTimer += dt;
      this.stopSettleEnergy *= Math.exp(-5.4 * dt);
    } else {
      this.stopSettleEnergy = 0;
    }

    // Distinct Walk vs Run weights for crisp biomechanical separation
    const walkWeight = THREE.MathUtils.smoothstep(this.smoothedSpeed, 0.03, 0.30);
    const runWeight = THREE.MathUtils.smoothstep(this.smoothedSpeed, 0.68, 0.98);
    const idleWeight = 1 - walkWeight;

    // Gentle breathing & idle glance
    this.breathPhase += dt * 1.38;
    this.idleLookPhase += dt * 0.32;
    const breath = Math.sin(this.breathPhase);

    // Deterministic soft eye blink
    let blinkAmount = 0;
    if (this.blinkElapsed >= 0) {
      this.blinkElapsed += dt;
      const blinkDur = 0.17;
      if (this.blinkElapsed >= blinkDur) {
        this.blinkElapsed = -1;
        this.blinkCount += 1;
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

    // Speed-coupled stride cadence: walk (~6.4 rad/s at 0.58) vs run (~10.6 rad/s at 1.08)
    let footstepEvent: -1 | 0 | 1 = 0;
    if (this.smoothedSpeed > 0.025) {
      const walkRate = 4.3 + this.smoothedSpeed * 3.6;
      const runRate = 7.4 + this.smoothedSpeed * 2.95;
      const cycleRate = THREE.MathUtils.lerp(walkRate, runRate, runWeight);
      this.stridePhase += dt * cycleRate;
      const stepSin = Math.sin(this.stridePhase);
      if (walkWeight > 0.22) {
        if (this.lastStepSign <= 0 && stepSin > 0.18) {
          footstepEvent = 1;
          this.lastStepSign = 1;
        } else if (this.lastStepSign >= 0 && stepSin < -0.18) {
          footstepEvent = -1;
          this.lastStepSign = -1;
        }
      }
    } else {
      // Smoothly return stride to neutral stance on stop
      const nearestNeutral = Math.round(this.stridePhase / Math.PI) * Math.PI;
      this.stridePhase = damp(this.stridePhase, nearestNeutral, 6.8, dt);
      this.lastStepSign = 0;
    }

    // Leg articulation curves blended between relaxed Walk and athletic Run
    const walkScale = THREE.MathUtils.clamp(this.smoothedSpeed / 0.58, 0.35, 1.08);
    const hipAmp = THREE.MathUtils.lerp(0.36 * walkScale, 0.58, runWeight) * walkWeight;
    const kneeAmp = THREE.MathUtils.lerp(0.68 * walkScale, 1.18, runWeight) * walkWeight;
    const cushionAmp = THREE.MathUtils.lerp(0.11, 0.22, runWeight) * walkWeight;
    const heelAmp = THREE.MathUtils.lerp(0.24, 0.15, runWeight) * walkWeight;
    const toeOffAmp = THREE.MathUtils.lerp(0.28, 0.44, runWeight) * walkWeight;
    const swingAnkleLift = THREE.MathUtils.lerp(0.18, 0.28, runWeight) * walkWeight;

    const legCalc = (phase: number) => {
      const c = Math.cos(phase);
      const s = Math.sin(phase);
      const shapedSwing = s + 0.11 * Math.sin(phase * 2);
      const swingLift = Math.pow(Math.max(0, c), runWeight > 0.4 ? 1.15 : 1.3);
      const heelStrike = Math.pow(Math.max(0, Math.sin(phase - 0.58)), 1.4);
      const toeOff = Math.pow(Math.max(0, -Math.sin(phase + 0.52)), 1.35);
      const stanceCushion = Math.max(0, -c);

      const hipX = -shapedSwing * hipAmp;
      const kneeX = swingLift * kneeAmp + stanceCushion * cushionAmp;
      const ankleX = -heelStrike * heelAmp + toeOff * toeOffAmp - swingLift * swingAnkleLift;
      return { hipX, kneeX, ankleX };
    };

    const leftLeg = legCalc(this.stridePhase);
    const rightLeg = legCalc(this.stridePhase + Math.PI);

    // Grounded vertical suspension bounce (restrained walk vs athletic run)
    const bobAmp = THREE.MathUtils.lerp(0.036 * walkScale, 0.088, runWeight);
    const bobSink = THREE.MathUtils.lerp(0.015 * walkScale, 0.028, runWeight);
    const strideBob = (Math.abs(Math.cos(this.stridePhase)) * bobAmp - bobSink) * walkWeight;
    const settleDip =
      -Math.sin(Math.min(this.stopSettleTimer * 9.0, Math.PI)) * 0.025 * this.stopSettleEnergy;
    const settlePitch =
      Math.sin(Math.min(this.stopSettleTimer * 8.2, Math.PI * 1.4)) *
      Math.exp(-this.stopSettleTimer * 3.5) *
      0.064 *
      this.stopSettleEnergy;

    const idleShift = Math.sin(elapsed * 0.56) * 0.016 * idleWeight;
    const strideSin = Math.sin(this.stridePhase);
    const turnBank = THREE.MathUtils.clamp(this.smoothedAngVel * 0.034, -0.11, 0.11);
    const turnAnticipation = THREE.MathUtils.clamp(this.smoothedAngVel * 0.078, -0.22, 0.22);

    let pelvisYOffset = Math.max(-0.042, strideBob + settleDip + breath * 0.007 * idleWeight);
    let pelvisRoll =
      strideSin * THREE.MathUtils.lerp(0.036, 0.052, runWeight) * walkWeight +
      idleShift +
      turnBank * 0.45;
    let pelvisYaw = -strideSin * THREE.MathUtils.lerp(0.072, 0.115, runWeight) * walkWeight;
    let pelvisPitch =
      THREE.MathUtils.lerp(0.018, 0.082, runWeight) * walkWeight +
      this.startLean * 0.032 +
      settlePitch * 0.35;

    let spinePitch =
      THREE.MathUtils.lerp(0.046, 0.165, runWeight) * walkWeight +
      this.startLean * 0.062 +
      breath * 0.012 * idleWeight +
      settlePitch * 0.55;
    let spineYaw =
      strideSin * THREE.MathUtils.lerp(0.058, 0.11, runWeight) * walkWeight +
      turnAnticipation * 0.28 +
      this.smoothedLookYaw * 0.12;
    let spineRoll = -strideSin * 0.024 * walkWeight + turnBank * 0.35;

    let chestPitch =
      breath * 0.018 +
      THREE.MathUtils.lerp(0.016, 0.058, runWeight) * walkWeight +
      this.startLean * 0.022;
    let chestYaw =
      strideSin * THREE.MathUtils.lerp(0.055, 0.10, runWeight) * walkWeight +
      turnAnticipation * 0.32 +
      this.smoothedLookYaw * 0.2;

    // Head stabilization (keeps gaze level even during forward running inclination)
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
      -strideSin * 0.048 * walkWeight +
        turnAnticipation * 0.62 +
        idleScanYaw +
        this.smoothedLookYaw * 0.72,
      -0.58,
      0.58
    );
    let headPitch = THREE.MathUtils.clamp(
      -THREE.MathUtils.lerp(0.038, 0.155, runWeight) * walkWeight +
        idleScanPitch -
        breath * 0.014 +
        this.smoothedLookPitch,
      -0.34,
      0.34
    );
    let headRoll =
      -strideSin * 0.016 * walkWeight -
      turnBank * 0.38 -
      idleShift * 0.45 +
      this.smoothedLookYaw * 0.06;

    // Arm swing: controlled walk swing vs bent-elbow running pump
    const armSwingAmp = THREE.MathUtils.lerp(0.32 * walkScale, 0.72, runWeight) * walkWeight;
    const elbowBaseBend = THREE.MathUtils.lerp(0.16, 0.86, runWeight) * walkWeight + 0.04 * idleWeight;
    const elbowPumpAmp = THREE.MathUtils.lerp(0.22, 0.38, runWeight) * walkWeight;
    const armOutSpread = 0.2 + THREE.MathUtils.lerp(0.03, 0.08, runWeight) * walkWeight;

    let leftShoulderX = strideSin * armSwingAmp + breath * 0.014 * idleWeight;
    let rightShoulderX = -strideSin * armSwingAmp + breath * 0.014 * idleWeight;
    let leftShoulderZ = armOutSpread + breath * 0.014 * idleWeight;
    let rightShoulderZ = -(armOutSpread + breath * 0.014 * idleWeight);

    let leftElbowX = -(elbowBaseBend + Math.max(0, -strideSin) * elbowPumpAmp);
    let rightElbowX = -(elbowBaseBend + Math.max(0, strideSin) * elbowPumpAmp);
    let leftForearmZ = 0;
    let rightForearmZ = 0;
    let leftWristX = Math.cos(this.stridePhase) * 0.09 * walkWeight - breath * 0.022 * idleWeight;
    let rightWristX = -Math.cos(this.stridePhase) * 0.09 * walkWeight - breath * 0.022 * idleWeight;
    let leftWristZ = 0;
    let rightWristZ = 0;

    // Gentle knee cushion on stopping weight settle
    let leftKneeX = leftLeg.kneeX + Math.max(0, -settleDip * 2.6);
    let rightKneeX = rightLeg.kneeX + Math.max(0, -settleDip * 2.6);
    let leftHipX = leftLeg.hipX - Math.max(0, -settleDip * 1.3);
    let rightHipX = rightLeg.hipX - Math.max(0, -settleDip * 1.3);
    let leftHipZ = 0.016 * idleWeight;
    let rightHipZ = -0.016 * idleWeight;

    // Additive expressive gestures (carefully cleared for helmet + stabilized lower body)
    if (this.activeGesture !== 'none') {
      this.gestureElapsed += dt;
      const t = this.gestureElapsed / this.gestureDuration;
      if (t >= 1) {
        this.activeGesture = 'none';
        this.gestureBlend = damp(this.gestureBlend, 0, 10, dt);
      } else {
        const env =
          THREE.MathUtils.smoothstep(t, 0, 0.18) * (1 - THREE.MathUtils.smoothstep(t, 0.74, 1));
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
          // Friendly right-arm raise & lateral forearm/wrist wave; strictly calm pelvis & legs
          const wave = Math.sin(t * Math.PI * 6);
          rightShoulderX = THREE.MathUtils.lerp(rightShoulderX, -1.42, g);
          rightShoulderZ = THREE.MathUtils.lerp(rightShoulderZ, -0.66 - wave * 0.08, g);
          rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.96, g);
          rightForearmZ = THREE.MathUtils.lerp(rightForearmZ, -wave * 0.34, g);
          rightWristX = THREE.MathUtils.lerp(rightWristX, wave * 0.14, g);
          rightWristZ = THREE.MathUtils.lerp(rightWristZ, -wave * 0.26, g);

          chestPitch = THREE.MathUtils.lerp(chestPitch, -0.035, g);
          chestYaw = THREE.MathUtils.lerp(chestYaw, 0.045, g);
          headRoll = THREE.MathUtils.lerp(headRoll, -0.09, g);
          headYaw = THREE.MathUtils.lerp(headYaw, 0.08, g);

          pelvisRoll = THREE.MathUtils.lerp(pelvisRoll, 0, g);
          pelvisYaw = THREE.MathUtils.lerp(pelvisYaw, 0, g);
          pelvisPitch = THREE.MathUtils.lerp(pelvisPitch, 0, g);
          spineYaw = THREE.MathUtils.lerp(spineYaw, 0, g);
          spineRoll = THREE.MathUtils.lerp(spineRoll, 0, g);
          leftHipZ = THREE.MathUtils.lerp(leftHipZ, 0.015, g);
          rightHipZ = THREE.MathUtils.lerp(rightHipZ, -0.015, g);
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
    const targetPackX = -this.smoothedSpeed * 0.036 - strideBob * 0.6 + settlePitch * 0.38;
    const targetPackZ = -turnBank * 0.5 - strideSin * 0.02 * walkWeight;
    this.packVelX += ((targetPackX - this.packAngleX) * 48 - this.packVelX * 8.2) * dt;
    this.packVelZ += ((targetPackZ - this.packAngleZ) * 48 - this.packVelZ * 8.2) * dt;
    this.packAngleX = THREE.MathUtils.clamp(this.packAngleX + this.packVelX * dt, -0.11, 0.11);
    this.packAngleZ = THREE.MathUtils.clamp(this.packAngleZ + this.packVelZ * dt, -0.11, 0.11);

    // Restrained damped secondary spring for flowing hair locks
    const ambientHairX = Math.sin(elapsed * 0.92) * 0.022;
    const ambientHairZ = Math.cos(elapsed * 0.74) * 0.024;
    const targetHairX =
      ambientHairX + this.smoothedSpeed * 0.14 - strideBob * 1.0 - settlePitch * 0.4;
    const targetHairZ =
      ambientHairZ - turnBank * 0.85 - strideSin * 0.04 * walkWeight;
    this.hairVelX += ((targetHairX - this.hairAngleX) * 34 - this.hairVelX * 6.8) * dt;
    this.hairVelZ += ((targetHairZ - this.hairAngleZ) * 34 - this.hairVelZ * 6.8) * dt;
    this.hairAngleX = THREE.MathUtils.clamp(this.hairAngleX + this.hairVelX * dt, -0.20, 0.26);
    this.hairAngleZ = THREE.MathUtils.clamp(this.hairAngleZ + this.hairVelZ * dt, -0.20, 0.20);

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
    o.leftForearmZ = leftForearmZ;
    o.rightForearmZ = rightForearmZ;
    o.leftWristX = leftWristX;
    o.rightWristX = rightWristX;
    o.leftWristZ = leftWristZ;
    o.rightWristZ = rightWristZ;
    o.packLagX = this.packAngleX;
    o.packLagZ = this.packAngleZ;
    o.charmSwingX = this.packAngleX * 2.1 + Math.sin(elapsed * 2.0) * 0.05;
    o.charmSwingZ = this.packAngleZ * 2.4 + Math.cos(elapsed * 1.65) * 0.06;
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
