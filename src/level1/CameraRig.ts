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
  minDistance: 5.2,
  maxDistance: 26,
  defaultDistance: 12.2,
  defaultYaw: 0, // sits at +Z looking toward -Z (Moon & Celestial Pathway ahead)
  defaultPitch: THREE.MathUtils.degToRad(24),
  followTargetHeight: 1.38,
  minGroundClearance: 1.05,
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
          allowedDist = Math.min(allowedDist, Math.max(3.6, hits[0].distance - 0.65));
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
          if (hitD > 2.8) {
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

    if (overrideAlpha > 0.001 && (overridePos || overrideLookAt)) {
      if (overridePos) {
        camera.position.lerpVectors(this.smoothedPos, overridePos, overrideAlpha);
      } else {
        camera.position.copy(this.smoothedPos);
      }
      if (overrideLookAt) {
        this.tmpVec.lerpVectors(this.lookAtPoint, overrideLookAt, overrideAlpha);
        camera.lookAt(this.tmpVec);
      } else {
        camera.lookAt(this.lookAtPoint);
      }
    } else {
      camera.position.copy(this.smoothedPos);
      camera.lookAt(this.lookAtPoint);
    }
  }

  /**
   * Capture current spherical gameplay orbit so opening/closing wardrobe restores it cleanly.
   */
  public getOrbitState(): { yaw: number; pitch: number; distance: number } {
    return { yaw: this.yaw, pitch: this.pitch, distance: this.distance };
  }

  public restoreOrbitState(
    state: { yaw: number; pitch: number; distance: number },
    playerPos: THREE.Vector3
  ): void {
    const clamped = clampSphericalOrbit(state.pitch, state.distance, this.cfg);
    this.yaw = state.yaw;
    this.pitch = clamped.pitchRad;
    this.distance = clamped.distance;
    this.currentArmDist = clamped.distance;
    this.smoothedTarget.set(
      playerPos.x,
      playerPos.y + this.cfg.followTargetHeight,
      playerPos.z
    );
    this.computeOrbitPosition(this.smoothedTarget, this.distance, this.smoothedPos);
    this.initialized = true;
  }

  /**
   * Centered live studio portrait camera for the 3-column Character Customisation console.
   * Compensates slightly for asymmetric left/right rails on wide desktop screens so the
   * astronaut sits cleanly inside the transparent middle frame.
   */
  public updateWardrobeView(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    playerRotY: number,
    delta: number,
    elapsed: number,
    wardrobeYawOffset = 0,
    wardrobeZoom = 1.0,
    wardrobeFocusY = 0.98
  ): void {
    const safeZoom = THREE.MathUtils.clamp(wardrobeZoom, 0.65, 1.75);
    const gentleSway = Math.abs(wardrobeYawOffset) < 0.001 ? Math.sin(elapsed * 0.34) * 0.045 : 0;
    const angle = playerRotY + wardrobeYawOffset + gentleSway;
    const portraitScale =
      camera.aspect < 0.95 ? 1 + (0.95 - Math.max(0.45, camera.aspect)) * 0.45 : 1.0;
    const dist = (3.85 * portraitScale) / safeZoom;

    const camX = playerPos.x + Math.sin(angle) * dist;
    const camZ = playerPos.z + Math.cos(angle) * dist;
    const camY = playerPos.y + wardrobeFocusY + 0.16 / safeZoom;

    // Slight right lookAt bias on wide screens centers character between 215px left rail and 352px right panel;
    // Slight downward lookAt bias on portrait lifts character into the upper preview pane above mobile sheet.
    const hBias = camera.aspect > 1.28 ? 0.2 / safeZoom : 0;
    const vPortraitOffset = camera.aspect < 0.92 ? -0.24 / safeZoom : 0;
    const rightX = Math.cos(angle);
    const rightZ = -Math.sin(angle);
    const lookX = playerPos.x + rightX * hBias;
    const lookY = playerPos.y + wardrobeFocusY + vPortraitOffset;
    const lookZ = playerPos.z + rightZ * hBias;

    const a = 1 - Math.exp(-8.5 * Math.max(0.001, delta));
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
   * Sync internal smoothed target and (when provided) recover clamped spherical yaw/pitch/distance
   * from the live camera position so handoffs from song-world overrides or wardrobe never snap.
   */
  public syncFromCamera(playerPos: THREE.Vector3, camera?: THREE.PerspectiveCamera): void {
    this.smoothedTarget.set(
      playerPos.x,
      playerPos.y + this.cfg.followTargetHeight,
      playerPos.z
    );
    if (camera) {
      this.tmpVec.subVectors(camera.position, this.smoothedTarget);
      const dist = this.tmpVec.length();
      if (dist > 0.25) {
        const rawPitch = Math.asin(THREE.MathUtils.clamp(this.tmpVec.y / dist, -0.98, 0.98));
        const clamped = clampSphericalOrbit(rawPitch, dist, this.cfg);
        this.yaw = Math.atan2(this.tmpVec.x, this.tmpVec.z);
        this.pitch = clamped.pitchRad;
        this.distance = clamped.distance;
        this.currentArmDist = THREE.MathUtils.clamp(dist, 3.6, this.cfg.maxDistance);
        this.smoothedPos.copy(camera.position);
      }
    }
    this.initialized = true;
  }
}
