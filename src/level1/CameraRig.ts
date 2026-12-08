import * as THREE from 'three';

export interface ObstacleSphere {
  center: THREE.Vector3;
  radius: number;
}

export interface CameraRigConfig {
  minPitchRad: number;
  maxPitchRad: number;
  minDistance: number;
  maxDistance: number;
  defaultDistance: number;
  defaultYaw: number;
  defaultPitch: number;
  followTargetHeight: number;
  minGroundClearance: number;
  positionSmoothSpeed: number;
}

export const DEFAULT_CAMERA_RIG_CONFIG: CameraRigConfig = {
  minPitchRad: THREE.MathUtils.degToRad(-30),
  maxPitchRad: THREE.MathUtils.degToRad(75),
  minDistance: 12,
  maxDistance: 26,
  defaultDistance: 18,
  defaultYaw: 0, // sits at +Z looking toward -Z (Moon & Celestial Pathway ahead)
  defaultPitch: THREE.MathUtils.degToRad(26),
  followTargetHeight: 1.85,
  minGroundClearance: 1.2,
  positionSmoothSpeed: 9.5,
};

/**
 * Pure clamp helper exported for unit/math verification.
 */
export function clampSphericalOrbit(
  pitchRad: number,
  distance: number,
  cfg: Pick<CameraRigConfig, 'minPitchRad' | 'maxPitchRad' | 'minDistance' | 'maxDistance'> = DEFAULT_CAMERA_RIG_CONFIG
): { pitchRad: number; distance: number } {
  return {
    pitchRad: Math.max(cfg.minPitchRad, Math.min(cfg.maxPitchRad, pitchRad)),
    distance: Math.max(cfg.minDistance, Math.min(cfg.maxDistance, distance)),
  };
}

/**
 * Level 1 free-orbit spherical third-person camera rig.
 * - Raw look deltas directly adjust yaw/pitch (no rotational inertia or spin drift).
 * - Smoothed follow target & spring-arm distance collision against walkables + obstacle spheres.
 * - Also provides smooth 3/4 wardrobe close-up and title hero vista framing.
 */
export class Level1CameraRig {
  public yaw: number;
  public pitch: number;
  public distance: number;

  private readonly cfg: CameraRigConfig;
  private readonly smoothedTarget = new THREE.Vector3();
  private readonly desiredPos = new THREE.Vector3();
  private readonly smoothedPos = new THREE.Vector3();
  private readonly lookAtPoint = new THREE.Vector3();
  private readonly rayDir = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly tmpVec = new THREE.Vector3();
  private initialized = false;
  private currentArmDist: number;

  constructor(partial?: Partial<CameraRigConfig>) {
    this.cfg = { ...DEFAULT_CAMERA_RIG_CONFIG, ...partial };
    this.yaw = this.cfg.defaultYaw;
    this.pitch = this.cfg.defaultPitch;
    this.distance = this.cfg.defaultDistance;
    this.currentArmDist = this.cfg.defaultDistance;
  }

  public reset(playerPos?: THREE.Vector3): void {
    this.yaw = this.cfg.defaultYaw;
    this.pitch = this.cfg.defaultPitch;
    this.distance = this.cfg.defaultDistance;
    this.currentArmDist = this.cfg.defaultDistance;
    if (playerPos) {
      this.smoothedTarget.set(
        playerPos.x,
        playerPos.y + this.cfg.followTargetHeight,
        playerPos.z
      );
      this.computeOrbitPosition(this.smoothedTarget, this.distance, this.smoothedPos);
      this.initialized = true;
    } else {
      this.initialized = false;
    }
  }

  /**
   * Apply raw pointer / touch delta with zero rotational inertia.
   */
  public applyLookDelta(
    dx: number,
    dy: number,
    sensitivity: number,
    invertY: boolean,
    isTouch: boolean
  ): void {
    if (dx === 0 && dy === 0) return;
    const baseRadPerPx = isTouch ? 0.0054 : 0.0036;
    const scale = baseRadPerPx * Math.max(0.3, Math.min(2.5, sensitivity));
    this.yaw -= dx * scale;
    const pitchSign = invertY ? -1 : 1;
    const next = clampSphericalOrbit(this.pitch + dy * scale * pitchSign, this.distance, this.cfg);
    this.pitch = next.pitchRad;
  }

  public applyZoomDelta(delta: number): void {
    if (delta === 0) return;
    const next = clampSphericalOrbit(this.pitch, this.distance + delta, this.cfg);
    this.distance = next.distance;
  }

  /**
   * Horizontal forward & right unit vectors matching the camera's current yaw
   * so WASD / touch joystick always move relative to the view.
   */
  public getMovementBasis(outForward: THREE.Vector3, outRight: THREE.Vector3): void {
    // Camera offset from player is (+sin(yaw), ., +cos(yaw)), so camera looks toward (-sin(yaw), ., -cos(yaw))
    outForward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    outRight.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
  }

  private computeOrbitPosition(target: THREE.Vector3, dist: number, out: THREE.Vector3): void {
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    out.set(
      target.x + Math.sin(this.yaw) * cosP * dist,
      target.y + sinP * dist,
      target.z + Math.cos(this.yaw) * cosP * dist
    );
  }

  public updateOrbit(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    delta: number,
    groundSampler: (x: number, z: number) => number,
    walkables: THREE.Object3D[],
    obstacles: ObstacleSphere[],
    overrideAlpha = 0,
    overridePos?: THREE.Vector3,
    overrideLookAt?: THREE.Vector3
  ): void {
    const targetX = playerPos.x;
    const targetY = playerPos.y + this.cfg.followTargetHeight;
    const targetZ = playerPos.z;

    if (!this.initialized) {
      this.smoothedTarget.set(targetX, targetY, targetZ);
      this.computeOrbitPosition(this.smoothedTarget, this.distance, this.smoothedPos);
      this.currentArmDist = this.distance;
      this.initialized = true;
    } else {
      const followAlpha = 1 - Math.exp(-this.cfg.positionSmoothSpeed * Math.max(0.001, delta));
      this.smoothedTarget.x = THREE.MathUtils.lerp(this.smoothedTarget.x, targetX, followAlpha);
      this.smoothedTarget.y = THREE.MathUtils.lerp(this.smoothedTarget.y, targetY, followAlpha);
      this.smoothedTarget.z = THREE.MathUtils.lerp(this.smoothedTarget.z, targetZ, followAlpha);
    }

    this.computeOrbitPosition(this.smoothedTarget, this.distance, this.desiredPos);

    // Spring-arm collision: raycast from target toward desired camera position
    this.rayDir.subVectors(this.desiredPos, this.smoothedTarget);
    const fullDist = this.rayDir.length();
    let allowedDist = fullDist;

    if (fullDist > 0.01) {
      this.rayDir.divideScalar(fullDist);

      if (walkables.length > 0) {
        this.raycaster.set(this.smoothedTarget, this.rayDir);
        this.raycaster.near = 0.6;
        this.raycaster.far = fullDist;
        const hits = this.raycaster.intersectObjects(walkables, false);
        if (hits.length > 0) {
          allowedDist = Math.min(allowedDist, Math.max(4.5, hits[0].distance - 0.65));
        }
      }

      // Check obstacle bounding spheres (crystals & boulders)
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        this.tmpVec.subVectors(obs.center, this.smoothedTarget);
        const proj = this.tmpVec.dot(this.rayDir);
        if (proj <= 0.5 || proj >= allowedDist) continue;
        const perpSq = this.tmpVec.lengthSq() - proj * proj;
        const padR = obs.radius + 0.45;
        if (perpSq < padR * padR) {
          const hitD = proj - Math.sqrt(Math.max(0, padR * padR - perpSq));
          if (hitD > 3.5) {
            allowedDist = Math.min(allowedDist, hitD - 0.25);
          }
        }
      }
    }

    // Pull in briskly on obstruction, relax gently when clear
    const armSpeed = allowedDist < this.currentArmDist ? 18 : 6.5;
    const armAlpha = 1 - Math.exp(-armSpeed * Math.max(0.001, delta));
    this.currentArmDist = THREE.MathUtils.lerp(this.currentArmDist, allowedDist, armAlpha);

    this.desiredPos
      .copy(this.smoothedTarget)
      .addScaledVector(this.rayDir, this.currentArmDist);

    // Keep camera above local ground surface
    const rHoriz = Math.hypot(this.desiredPos.x, this.desiredPos.z);
    if (rHoriz < 23.5) {
      const groundY = groundSampler(this.desiredPos.x, this.desiredPos.z);
      const minY = groundY + this.cfg.minGroundClearance;
      if (this.desiredPos.y < minY) {
        this.desiredPos.y = minY;
      }
    } else if (this.desiredPos.y < -3.0) {
      this.desiredPos.y = -3.0;
    }

    // Immediate rotational accuracy around the smoothed target
    this.smoothedPos.copy(this.desiredPos);
    this.lookAtPoint.set(this.smoothedTarget.x, this.smoothedTarget.y + 0.15, this.smoothedTarget.z);

    if (overrideAlpha > 0.001 && overridePos && overrideLookAt) {
      camera.position.lerpVectors(this.smoothedPos, overridePos, overrideAlpha);
      this.tmpVec.lerpVectors(this.lookAtPoint, overrideLookAt, overrideAlpha);
      camera.lookAt(this.tmpVec);
    } else {
      camera.position.copy(this.smoothedPos);
      camera.lookAt(this.lookAtPoint);
    }
  }

  /**
   * Close-up 3/4 portrait camera for the Avatar Wardrobe panel (docked on the right side).
   */
  public updateWardrobeView(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    playerRotY: number,
    delta: number,
    elapsed: number
  ): void {
    const angle = playerRotY + 0.42 + Math.sin(elapsed * 0.32) * 0.08;
    const dist = 4.65;
    // Slight right offset of lookAt shifts astronaut slightly left of center so right-side panel stays clear
    const camX = playerPos.x + Math.sin(angle) * dist;
    const camZ = playerPos.z + Math.cos(angle) * dist;
    const camY = playerPos.y + 2.05;

    const rightX = Math.cos(angle);
    const rightZ = -Math.sin(angle);
    const lookX = playerPos.x + rightX * 0.85;
    const lookY = playerPos.y + 1.48;
    const lookZ = playerPos.z + rightZ * 0.85;

    const a = 1 - Math.exp(-5.5 * Math.max(0.001, delta));
    camera.position.lerp(this.tmpVec.set(camX, camY, camZ), a);
    this.lookAtPoint.lerp(this.desiredPos.set(lookX, lookY, lookZ), a);
    camera.lookAt(this.lookAtPoint);
  }

  /**
   * Slow cinematic hero vista for the Title Screen framing asteroid, astronaut, Moon, Earth & aurora.
   */
  public updateTitleVista(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    elapsed: number,
    reducedMotion: boolean
  ): void {
    const sway = reducedMotion ? 0 : Math.sin(elapsed * 0.12) * 2.4;
    const lift = reducedMotion ? 0 : Math.cos(elapsed * 0.1) * 0.55;
    camera.position.set(playerPos.x + 8.5 + sway, playerPos.y + 6.8 + lift, playerPos.z + 18.5);
    camera.lookAt(playerPos.x - 1.5, playerPos.y + 4.2, playerPos.z - 28);
  }

  /**
   * Sync internal smoothed position when handing back from a cutscene/override.
   */
  public syncFromCamera(playerPos: THREE.Vector3): void {
    this.smoothedTarget.set(
      playerPos.x,
      playerPos.y + this.cfg.followTargetHeight,
      playerPos.z
    );
    this.initialized = true;
  }
}
