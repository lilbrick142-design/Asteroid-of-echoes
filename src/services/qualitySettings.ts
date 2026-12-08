import { QualityPreference, VisualQualityLevel } from '../types';
import { computeDeviceProfile } from './deviceProfile';

export interface QualityPreset {
  level: VisualQualityLevel;
  label: string;
  maxPixelRatio: number;
  enableBloom: boolean;
  enableShadows: boolean;
  particleDensity: number;
  shadowMapSize: number;
  bloomHalfRes: boolean;
  msaaSamples: number;
  starCount: number;
  floatingRockCount: number;
  fullRoseCount: number;
  nebulaSprites: number;
  cloudOctaves: number;
  enableAlbumBeams: boolean;
  anisotropy: number;
  skyTexWidth: number;
  enableUiBlur: boolean;
  adaptiveResolution: boolean;
}

const LOW_PRESET_BASE: Omit<QualityPreset, 'level' | 'label'> = {
  maxPixelRatio: 1.0,
  enableBloom: false,
  enableShadows: false,
  particleDensity: 0.45,
  shadowMapSize: 512,
  bloomHalfRes: true,
  msaaSamples: 0,
  starCount: 1400,
  floatingRockCount: 22,
  fullRoseCount: 4,
  nebulaSprites: 2,
  cloudOctaves: 2,
  enableAlbumBeams: false,
  anisotropy: 1,
  skyTexWidth: 1024,
  enableUiBlur: false,
  adaptiveResolution: true,
};

const PRESETS: Record<VisualQualityLevel, QualityPreset> = {
  low: {
    level: 'low',
    label: 'Low',
    ...LOW_PRESET_BASE,
  },
  performance: {
    level: 'performance',
    label: 'Low',
    ...LOW_PRESET_BASE,
  },
  balanced: {
    level: 'balanced',
    label: 'Balanced',
    maxPixelRatio: 1.5,
    enableBloom: true,
    enableShadows: true,
    particleDensity: 0.72,
    shadowMapSize: 1024,
    bloomHalfRes: true,
    msaaSamples: 2,
    starCount: 2400,
    floatingRockCount: 34,
    fullRoseCount: 8,
    nebulaSprites: 3,
    cloudOctaves: 3,
    enableAlbumBeams: true,
    anisotropy: 4,
    skyTexWidth: 2048,
    enableUiBlur: true,
    adaptiveResolution: true,
  },
  high: {
    level: 'high',
    label: 'High',
    maxPixelRatio: 2.0,
    enableBloom: true,
    enableShadows: true,
    particleDensity: 1.0,
    shadowMapSize: 2048,
    bloomHalfRes: true,
    msaaSamples: 4,
    starCount: 3400,
    floatingRockCount: 44,
    fullRoseCount: 12,
    nebulaSprites: 4,
    cloudOctaves: 4,
    enableAlbumBeams: true,
    anisotropy: 8,
    skyTexWidth: 4096,
    enableUiBlur: true,
    adaptiveResolution: true,
  },
  ultra: {
    level: 'ultra',
    label: 'Ultra',
    maxPixelRatio: 2.0,
    enableBloom: true,
    enableShadows: true,
    particleDensity: 1.2,
    shadowMapSize: 2048,
    bloomHalfRes: false,
    msaaSamples: 4,
    starCount: 4200,
    floatingRockCount: 50,
    fullRoseCount: 16,
    nebulaSprites: 4,
    cloudOctaves: 5,
    enableAlbumBeams: true,
    anisotropy: 16,
    skyTexWidth: 4096,
    enableUiBlur: true,
    adaptiveResolution: false,
  },
};

type QualityListener = (preset: QualityPreset) => void;

class QualitySettingsService {
  private currentLevel: VisualQualityLevel = 'high';
  private preference: QualityPreference = 'auto';
  private isSoftwareGl = false;
  private bloomOverride: boolean | null = null;
  private particleScaleOverride = 1.0;
  private listeners = new Set<QualityListener>();

  // Rolling frame-time window for adaptive pixel-ratio scaling
  private frameSamples: number[] = [];
  private readonly maxSamples = 90;
  private adaptiveDprPenalty = 0;
  private fastStreakSec = 0;
  private slowCooldownSec = 0;
  private lastP95Ms = 16.6;

  public initFromRenderer(isSoftwareGl: boolean) {
    this.isSoftwareGl = isSoftwareGl;
    if (this.preference === 'auto') {
      const target = this.pickAutoLevel();
      this.setQualityInternal(target);
    } else if (isSoftwareGl && this.currentLevel !== 'low' && this.currentLevel !== 'performance') {
      this.setQualityInternal('low');
    }
  }

  private pickAutoLevel(): VisualQualityLevel {
    if (this.isSoftwareGl) return 'low';
    const profile = computeDeviceProfile();
    if (profile.isSmallPhone) return 'balanced';
    if (profile.isTouchFirst) return 'balanced';
    return 'high';
  }

  public applyPreference(
    pref: QualityPreference,
    bloomEnabled: boolean,
    particleScale: number
  ) {
    this.preference = pref;
    this.bloomOverride = bloomEnabled;
    this.particleScaleOverride = Math.max(0.35, Math.min(1.25, particleScale));
    const resolved: VisualQualityLevel = pref === 'auto' ? this.pickAutoLevel() : pref;
    this.currentLevel = resolved;
    if (pref !== 'auto') {
      this.adaptiveDprPenalty = 0;
    }
    this.emit();
  }

  public getPreset(): QualityPreset {
    const base = PRESETS[this.currentLevel] ?? PRESETS.high;
    return {
      ...base,
      enableBloom: this.bloomOverride === null ? base.enableBloom : base.enableBloom && this.bloomOverride,
      particleDensity: Math.max(0.25, base.particleDensity * this.particleScaleOverride),
      adaptiveResolution: this.preference === 'auto' && base.adaptiveResolution,
    };
  }

  public getLevel(): VisualQualityLevel {
    return this.currentLevel;
  }

  public getLastP95Ms(): number {
    return this.lastP95Ms;
  }

  public recordFrameMs(frameMs: number, deltaSec: number): boolean {
    if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 250) return false;
    this.frameSamples.push(frameMs);
    if (this.frameSamples.length > this.maxSamples) {
      this.frameSamples.shift();
    }
    if (this.frameSamples.length < 30) return false;

    const sorted = [...this.frameSamples].sort((a, b) => a - b);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    this.lastP95Ms = p95;

    if (this.preference !== 'auto' || !PRESETS[this.currentLevel].adaptiveResolution) {
      return false;
    }

    this.slowCooldownSec = Math.max(0, this.slowCooldownSec - deltaSec);
    if (p95 > 20.5 && this.slowCooldownSec <= 0) {
      const baseDpr = PRESETS[this.currentLevel].maxPixelRatio;
      const nextPenalty = Math.min(baseDpr - 0.75, this.adaptiveDprPenalty + 0.25);
      if (nextPenalty > this.adaptiveDprPenalty + 0.01) {
        this.adaptiveDprPenalty = nextPenalty;
        this.fastStreakSec = 0;
        this.slowCooldownSec = 3.5;
        return true;
      }
    } else if (p95 < 12.2 && this.adaptiveDprPenalty > 0) {
      this.fastStreakSec += deltaSec;
      if (this.fastStreakSec >= 5.0) {
        this.adaptiveDprPenalty = Math.max(0, this.adaptiveDprPenalty - 0.25);
        this.fastStreakSec = 0;
        return true;
      }
    } else {
      this.fastStreakSec = 0;
    }

    return false;
  }

  public getEffectivePixelRatioCap(): number {
    const base = PRESETS[this.currentLevel].maxPixelRatio;
    return Math.max(0.75, base - this.adaptiveDprPenalty);
  }

  public setQuality(level: VisualQualityLevel) {
    this.preference = level === 'performance' ? 'low' : level;
    this.adaptiveDprPenalty = 0;
    this.setQualityInternal(level);
  }

  private setQualityInternal(level: VisualQualityLevel) {
    if (this.currentLevel === level) return;
    this.currentLevel = level;
    this.emit();
  }

  private emit() {
    const preset = this.getPreset();
    this.listeners.forEach((cb) => cb(preset));
  }

  public subscribe(listener: QualityListener): () => void {
    this.listeners.add(listener);
    listener(this.getPreset());
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const qualitySettings = new QualitySettingsService();
