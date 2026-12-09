import * as THREE from 'three';

export interface WindSample {
  x: number;
  y: number;
  z: number;
  /** Normalized gust intensity in [0, 1.5] at this point in space & time */
  gust: number;
}

/**
 * Deterministic low-discrepancy hash in [0, 1) used for seamless particle recycling
 * without calling Math.random() inside per-frame animation loops.
 */
export function deterministicUnitHash(seedA: number, seedB: number): number {
  const n = Math.sin(seedA * 127.1 + seedB * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Raised-cosine smooth gust bell in [0, 1].
 * Builds slowly, holds a soft peak, then fades back to calm baseline.
 */
function smoothGustEnvelope(time: number, period: number, phase: number, duty: number): number {
  const cyc = (((time + phase) / period) % 1 + 1) % 1;
  if (cyc >= duty) return 0;
  const u = cyc / duty;
  const bell = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
  return bell * bell;
}

/**
 * Coherent, deterministic, frame-rate-independent 3D wind simulation for
 * the Celestial Garden ("My Love Mine All Mine").
 *
 * Supports a persistent toggleable Breeze Mode (`toggleBreeze()` / `setBreezeActive()`)
 * with smooth ramp-up and calm-down envelopes so stems, leaves, petals, pollen, and
 * wind ribbons respond harmoniously without snapping or drifting.
 */
export class CelestialWindField {
  private simTime = 0;
  private baseHeading = 0.52; // ~30 deg primary calm breeze direction
  private targetHeadingOffset = 0;
  private currentHeadingOffset = 0;

  // Persistent toggleable Breeze environmental state
  private breezeActive = false;
  private breezeTarget = 0;
  private breezeRise = 0;
  private breezeLevel = 0;
  private breezeToggleCount = 0;

  // Optional soft transient pulse (e.g., if a subtle gust ripple is triggered)
  private manualGustTarget = 0;
  private manualGustLevel = 0;
  private manualGustRise = 0;
  private manualGustCounter = 0;

  // Cached per-frame values (zero allocation)
  public dirX = Math.cos(0.52);
  public dirZ = Math.sin(0.52);
  public perpX = -Math.sin(0.52);
  public perpZ = Math.cos(0.52);
  public globalSpeed = 0.34;
  public globalGust = 0;

  public reset(): void {
    this.simTime = 0;
    this.baseHeading = 0.52;
    this.targetHeadingOffset = 0;
    this.currentHeadingOffset = 0;
    this.breezeActive = false;
    this.breezeTarget = 0;
    this.breezeRise = 0;
    this.breezeLevel = 0;
    this.breezeToggleCount = 0;
    this.manualGustTarget = 0;
    this.manualGustLevel = 0;
    this.manualGustRise = 0;
    this.manualGustCounter = 0;
    this.updateCachedVectors();
  }

  public getTime(): number {
    return this.simTime;
  }

  public isBreezeActive(): boolean {
    return this.breezeActive;
  }

  public getBreezeLevel(): number {
    return this.breezeLevel;
  }

  public setBreezeActive(active: boolean): boolean {
    if (this.breezeActive === active) return this.breezeActive;
    this.breezeActive = active;
    this.breezeTarget = active ? 1 : 0;
    if (active) {
      this.breezeToggleCount += 1;
      const shift = (deterministicUnitHash(this.breezeToggleCount, 23.7) - 0.5) * 0.65;
      this.targetHeadingOffset += shift;
    }
    return this.breezeActive;
  }

  public toggleBreeze(): boolean {
    return this.setBreezeActive(!this.breezeActive);
  }

  /**
   * Advances simulation clock smoothly. Clamps large frame deltas to prevent
   * jumps after tab switches, and freezes cleanly while paused.
   */
  public step(rawDelta: number, isPaused = false): number {
    if (isPaused || rawDelta <= 0) return 0;
    const dt = Math.min(rawDelta, 0.05);
    this.simTime += dt;

    // Gradually steer heading toward any manual breeze deflection
    const steerAlpha = 1 - Math.exp(-0.55 * dt);
    this.currentHeadingOffset = THREE.MathUtils.lerp(
      this.currentHeadingOffset,
      this.targetHeadingOffset,
      steerAlpha
    );

    // Double-damped Breeze mode transition (~1.1s ramp up, ~2.1s calm release)
    const breezeLambda = this.breezeTarget > this.breezeRise ? 2.6 : 1.45;
    this.breezeRise = THREE.MathUtils.lerp(
      this.breezeRise,
      this.breezeTarget,
      1 - Math.exp(-breezeLambda * dt)
    );
    this.breezeLevel = THREE.MathUtils.lerp(
      this.breezeLevel,
      this.breezeRise,
      1 - Math.exp(-2.2 * dt)
    );
    if (!this.breezeActive && this.breezeLevel < 0.0004 && this.breezeRise < 0.0004) {
      this.breezeLevel = 0;
      this.breezeRise = 0;
    }

    // Soft transient gust envelope
    this.manualGustTarget *= Math.exp(-0.52 * dt);
    if (this.manualGustTarget < 0.0005) this.manualGustTarget = 0;

    const attackAlpha = 1 - Math.exp(-1.95 * dt);
    this.manualGustRise = THREE.MathUtils.lerp(this.manualGustRise, this.manualGustTarget, attackAlpha);

    const smoothAlpha = 1 - Math.exp(-1.45 * dt);
    this.manualGustLevel = THREE.MathUtils.lerp(this.manualGustLevel, this.manualGustRise, smoothAlpha);

    this.updateCachedVectors();
    return dt;
  }

  /**
   * Requests a soft transient gust ripple without changing persistent Breeze mode.
   */
  public triggerGentleGust(strength = 1.0): void {
    this.manualGustCounter += 1;
    const shift = (deterministicUnitHash(this.manualGustCounter, 17.3) - 0.5) * 1.12;
    this.targetHeadingOffset += shift;
    this.manualGustTarget = Math.min(1.15, Math.max(this.manualGustTarget, strength));
  }

  private updateCachedVectors(): void {
    const t = this.simTime;
    const wander =
      Math.sin(t * 0.043 + 0.6) * 0.24 +
      Math.sin(t * 0.019 + 2.1) * 0.14 +
      Math.cos(t * 0.011) * 0.08;

    const heading = this.baseHeading + this.currentHeadingOffset + wander;
    this.dirX = Math.cos(heading);
    this.dirZ = Math.sin(heading);
    this.perpX = -this.dirZ;
    this.perpZ = this.dirX;

    // Gentle ambient swells when calm, sustained rolling breeze waves when Breeze is active
    const g1 = smoothGustEnvelope(t, 15.5, 2.2, 0.46) * 0.42;
    const g2 = smoothGustEnvelope(t, 24.0, 11.4, 0.42) * 0.34;
    const g3 = smoothGustEnvelope(t, 37.5, 5.1, 0.36) * 0.24;
    const ambientGust = Math.min(0.82, g1 + g2 + g3);

    const calmComponent = ambientGust * 0.48 + this.manualGustLevel * 0.72;
    const breezeWave = 0.72 + 0.28 * Math.sin(t * 0.78) * Math.cos(t * 0.34 + 0.8);
    const activeBreezeComponent = this.breezeLevel * (0.76 + breezeWave * 0.36);

    this.globalGust = THREE.MathUtils.clamp(calmComponent + activeBreezeComponent, 0, 1.48);
    // Calm baseline ~0.34 m/s; Active Breeze ~1.12..1.42 m/s
    this.globalSpeed = 0.34 + this.globalGust * 0.72;
  }

  /**
   * Evaluates coherent wind velocity at world position (x, y, z) into `out`.
   * Zero allocations.
   */
  public sample(x: number, y: number, z: number, out: WindSample): WindSample {
    const t = this.simTime;
    const along = x * this.dirX + z * this.dirZ;
    const across = x * this.perpX + z * this.perpZ;

    // Traveling gust waves rolling coherently across the rose field
    const waveSpeedBoost = 1 + this.breezeLevel * 0.55;
    const waveA = 0.5 + 0.5 * Math.sin(along * 0.165 - t * 0.56 * waveSpeedBoost + across * 0.045);
    const waveB = 0.5 + 0.5 * Math.sin(along * 0.095 - t * 0.34 * waveSpeedBoost - across * 0.065 + 1.8);
    const spatialWave = 0.62 + (waveA * 0.24 + waveB * 0.14) * (1 + this.breezeLevel * 0.35);

    const heightFactor = 0.82 + THREE.MathUtils.clamp(y / 18, 0, 1) * 0.36;
    const localSpeed = this.globalSpeed * spatialWave * heightFactor;

    const crossDrift =
      (Math.sin(along * 0.11 - t * 0.28 * waveSpeedBoost + y * 0.12) * 0.14 +
        Math.cos(across * 0.13 + t * 0.21) * 0.09) *
      (0.5 + this.globalGust * 0.5);

    const verticalLift =
      Math.sin(along * 0.14 - t * 0.36 + across * 0.08) * (0.07 + this.breezeLevel * 0.08) +
      this.globalGust * (0.1 + this.breezeLevel * 0.12) * waveA;

    out.x = this.dirX * localSpeed + this.perpX * crossDrift;
    out.y = verticalLift;
    out.z = this.dirZ * localSpeed + this.perpZ * crossDrift;
    out.gust = THREE.MathUtils.clamp(this.globalGust * (0.72 + waveA * 0.28), 0, 1.5);
    return out;
  }
}
