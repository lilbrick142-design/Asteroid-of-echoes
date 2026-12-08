import { SettingsState } from '../types';

const STORAGE_KEY = 'aoe.settings.v1';

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function getDefaultSettings(): SettingsState {
  return {
    sensitivity: 1.0,
    touchSensitivity: 1.0,
    invertY: false,
    touchSize: 1.0,
    touchOpacity: 0.65,
    leftHanded: false,
    autoAdvanceSignal: false,
    hasSeenIntro: false,
    quality: 'auto',
    bloomEnabled: true,
    particleScale: 1.0,
    masterVolume: 1.0,
    musicVolume: 0.88,
    sfxVolume: 0.85,
    textSize: 'normal',
    highContrast: false,
    reducedMotion: detectReducedMotion(),
  };
}

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(raw: Partial<SettingsState> | null | undefined): SettingsState {
  const def = getDefaultSettings();
  if (!raw || typeof raw !== 'object') return def;

  const validQuality =
    raw.quality === 'auto' ||
    raw.quality === 'low' ||
    raw.quality === 'balanced' ||
    raw.quality === 'high' ||
    raw.quality === 'ultra'
      ? raw.quality
      : def.quality;

  return {
    sensitivity: clamp(raw.sensitivity ?? def.sensitivity, 0.3, 2.5, def.sensitivity),
    touchSensitivity: clamp(
      raw.touchSensitivity ?? def.touchSensitivity,
      0.3,
      2.5,
      def.touchSensitivity
    ),
    invertY: typeof raw.invertY === 'boolean' ? raw.invertY : def.invertY,
    touchSize: clamp(raw.touchSize ?? def.touchSize, 0.8, 1.3, def.touchSize),
    touchOpacity: clamp(raw.touchOpacity ?? def.touchOpacity, 0.3, 0.9, def.touchOpacity),
    leftHanded: typeof raw.leftHanded === 'boolean' ? raw.leftHanded : def.leftHanded,
    autoAdvanceSignal:
      typeof raw.autoAdvanceSignal === 'boolean' ? raw.autoAdvanceSignal : def.autoAdvanceSignal,
    hasSeenIntro: typeof raw.hasSeenIntro === 'boolean' ? raw.hasSeenIntro : def.hasSeenIntro,
    quality: validQuality,
    bloomEnabled: typeof raw.bloomEnabled === 'boolean' ? raw.bloomEnabled : def.bloomEnabled,
    particleScale: clamp(raw.particleScale ?? def.particleScale, 0.35, 1.25, def.particleScale),
    masterVolume: clamp(raw.masterVolume ?? def.masterVolume, 0, 1, def.masterVolume),
    musicVolume: clamp(raw.musicVolume ?? def.musicVolume, 0, 1, def.musicVolume),
    sfxVolume: clamp(raw.sfxVolume ?? def.sfxVolume, 0, 1, def.sfxVolume),
    textSize: raw.textSize === 'large' ? 'large' : 'normal',
    highContrast: typeof raw.highContrast === 'boolean' ? raw.highContrast : def.highContrast,
    reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : def.reducedMotion,
  };
}

function loadFromStorage(): SettingsState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return getDefaultSettings();
    const text = window.localStorage.getItem(STORAGE_KEY);
    if (!text) return getDefaultSettings();
    const parsed = JSON.parse(text) as Partial<SettingsState>;
    return sanitizeSettings(parsed);
  } catch {
    return getDefaultSettings();
  }
}

function saveToStorage(state: SettingsState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode / quota exceeded — keep in-memory fallback silently
  }
}

type Listener = () => void;

class SettingsStore {
  private state: SettingsState = loadFromStorage();
  private listeners = new Set<Listener>();

  public getSnapshot = (): SettingsState => this.state;

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public update(patch: Partial<SettingsState>): void {
    const next = sanitizeSettings({ ...this.state, ...patch });
    this.state = next;
    saveToStorage(next);
    this.listeners.forEach((cb) => cb());
  }

  public resetSettings(): void {
    const next = getDefaultSettings();
    this.state = next;
    saveToStorage(next);
    this.listeners.forEach((cb) => cb());
  }
}

export const settingsStore = new SettingsStore();
