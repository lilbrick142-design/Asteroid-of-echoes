import * as THREE from 'three';

export interface WindSample {
  x: number;
  y: number;
  z: number;
  /** Normalized gust intensity in [0, 1] at this point in space & time */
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
 * All petals, pollen motes, rose stems, flower heads, and leaves sample this
 * single shared field so the entire sanctuary breathes together as one gentle breeze.
 */
export class CelestialWindField {
  private simTime = 0;
  private baseHeading = 0.52; // ~30 deg primary calm breeze direction
  private targetHeadingOffset = 0;
  private currentHeadingOffset = 0;

  // Player-triggered breeze uses a double-damped attack/release envelope
  // so gusts gradually swell, peak softly, and fade without snapping.
  private manualGustTarget = 0;
  private manualGustLevel = 0;
  private manualGustRise = 0;
  private manualGustCounter = 0;

  // Cached per-frame frame values (zero allocation)
  public dirX = Math.cos(0.52);
  public dirZ = Math.sin(0.52);
  public perpX = -Math.sin(0.52);
  public perpZ = Math.cos(0.52);
  public globalSpeed = 0.42;
  public globalGust = 0;

  public reset(): void {
    this.simTime = 0;
    this.baseHeading = 0.52;
    this.targetHeadingOffset = 0;
    this.currentHeadingOffset = 0;
    this.manualGustTarget = 0;
    this.manualGustLevel = 0;
    this.manualGustRise = 0;
    this.manualGustCounter = 0;
    this.updateCachedVectors();
  }

  public getTime(): number {
    return this.simTime;
  }

  /**
   * Advances simulation clock smoothly. Clamps large frame deltas to prevent
   * jumps after tab switches, and freezes cleanly while paused.
   */
  public step(rawDelta: number, isPaused = false): number {
    if (isPaused || rawDelta <= 0) return 0;
    const dt = Math.min(rawDelta, 0.05);
    this.simTime += dt;

    // Gradually steer heading toward any manual breeze nudge
    const steerAlpha = 1 - Math.exp(-0.48 * dt);
    this.currentHeadingOffset = THREE.MathUtils.lerp(
      this.currentHeadingOffset,
      this.targetHeadingOffset,
      steerAlpha
    );

    // Double-damped soft gust envelope: builds over ~0.9s, fades over ~3.4s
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
   * Requests a soft, organic gust (e.g., when pressing F or E in open space).
   * Never snaps velocity or direction instantaneously.
   */
  public triggerGentleGust(strength = 1.0): void {
    this.manualGustCounter += 1;
    // Gentle deterministic deflection (~±32 deg) so the breeze keeps continuity
    const shift = (deterministicUnitHash(this.manualGustCounter, 17.3) - 0.5) * 1.12;
    this.targetHeadingOffset += shift;
    this.manualGustTarget = Math.min(1.15, Math.max(this.manualGustTarget, strength));
  }

  private updateCachedVectors(): void {
    const t = this.simTime;
    // Subtle ultra-low-frequency directional wander (periods ~145s, ~330s)
    const wander =
      Math.sin(t * 0.043 + 0.6) * 0.24 +
      Math.sin(t * 0.019 + 2.1) * 0.14 +
      Math.cos(t * 0.011) * 0.08;

    const heading = this.baseHeading + this.currentHeadingOffset + wander;
    this.dirX = Math.cos(heading);
    this.dirZ = Math.sin(heading);
    this.perpX = -this.dirZ;
    this.perpZ = this.dirX;

    // Three layered ambient gust bells that swell and subside organically
    const g1 = smoothGustEnvelope(t, 15.5, 2.2, 0.46) * 0.42;
    const g2 = smoothGustEnvelope(t, 24.0, 11.4, 0.42) * 0.34;
    const g3 = smoothGustEnvelope(t, 37.5, 5.1, 0.36) * 0.24;
    const ambientGust = Math.min(0.82, g1 + g2 + g3);

    this.globalGust = THREE.MathUtils.clamp(ambientGust + this.manualGustLevel * 0.95, 0, 1.35);
    // Calm baseline ~0.38 m/s, gentle gusts reach ~1.05 m/s (never frantic)
    this.globalSpeed = 0.38 + this.globalGust * 0.62;
  }

  /**
   * Evaluates coherent wind velocity at world position (x, y, z) into `out`.
   * Zero allocations.
   */
  public sample(x: number, y: number, z: number, out: WindSample): WindSample {
    const t = this.simTime;
    // Project onto wind axis so gusts travel smoothly across the asteroid
    const along = x * this.dirX + z * this.dirZ;
    const across = x * this.perpX + z * this.perpZ;

    // Traveling low-frequency gust wave (wavelength ~38 m, speed ~2.1 m/s)
    const waveA = 0.5 + 0.5 * Math.sin(along * 0.165 - t * 0.52 + across * 0.045);
    const waveB = 0.5 + 0.5 * Math.sin(along * 0.095 - t * 0.31 - across * 0.065 + 1.8);
    const spatialWave = 0.65 + (waveA * 0.22 + waveB * 0.13);

    // Slight smooth altitude gradient (air moves slightly freer higher above the roses)
    const heightFactor = 0.82 + THREE.MathUtils.clamp(y / 18, 0, 1) * 0.34;
    const localSpeed = this.globalSpeed * spatialWave * heightFactor;

    // Subtle gentle cross-breeze meander (low spatial & temporal frequency)
    const crossDrift =
      (Math.sin(along * 0.11 - t * 0.26 + y * 0.12) * 0.14 +
        Math.cos(across * 0.13 + t * 0.19) * 0.09) *
      (0.55 + this.globalGust * 0.45);

    // Soft buoyant updrafts during gusts so petals briefly glide before settling
    const verticalLift =
      Math.sin(along * 0.14 - t * 0.34 + across * 0.08) * 0.075 +
      this.globalGust * 0.11 * waveA;

    out.x = this.dirX * localSpeed + this.perpX * crossDrift;
    out.y = verticalLift;
    out.z = this.dirZ * localSpeed + this.perpZ * crossDrift;
    out.gust = THREE.MathUtils.clamp(this.globalGust * (0.72 + waveA * 0.28), 0, 1.35);
    return out;
  }
}
