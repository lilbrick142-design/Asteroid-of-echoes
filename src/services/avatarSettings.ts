import { AppearanceConfig, HelmetFinish } from '../types';

const STORAGE_KEY = 'aoe.avatar.v1';

export interface AvatarPreset {
  id: string;
  label: string;
  config: Omit<AppearanceConfig, 'accessories'>;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'pearl',
    label: 'Pearl',
    config: {
      presetId: 'pearl',
      suitColor: '#ede8f5',
      helmetColor: '#f5f1fb',
      visorTint: '#1f163b',
      trimAccent: '#e3b29c',
      coreGlow: '#f1dfb4',
      helmetFinish: 'pearl',
    },
  },
  {
    id: 'rose_gold',
    label: 'Rose-gold',
    config: {
      presetId: 'rose_gold',
      suitColor: '#e8d6cf',
      helmetColor: '#f0dfd8',
      visorTint: '#2b182e',
      trimAccent: '#d9957a',
      coreGlow: '#ffcfb8',
      helmetFinish: 'rose_gold',
    },
  },
  {
    id: 'lavender',
    label: 'Lavender',
    config: {
      presetId: 'lavender',
      suitColor: '#cbc0ea',
      helmetColor: '#ddd5f4',
      visorTint: '#1d1840',
      trimAccent: '#f1dfb4',
      coreGlow: '#d7c4ff',
      helmetFinish: 'satin',
    },
  },
  {
    id: 'midnight',
    label: 'Midnight',
    config: {
      presetId: 'midnight',
      suitColor: '#252142',
      helmetColor: '#2d2852',
      visorTint: '#0e152e',
      trimAccent: '#e3b29c',
      coreGlow: '#7fd6dc',
      helmetFinish: 'satin',
    },
  },
  {
    id: 'silver',
    label: 'Silver',
    config: {
      presetId: 'silver',
      suitColor: '#cfd6e6',
      helmetColor: '#dfe5f2',
      visorTint: '#172338',
      trimAccent: '#b9a7e6',
      coreGlow: '#e8f1ff',
      helmetFinish: 'pearl',
    },
  },
];

export const SUIT_SWATCHES = ['#ede8f5', '#e8d6cf', '#cbc0ea', '#252142', '#cfd6e6', '#3d2854'];
export const TRIM_SWATCHES = ['#e3b29c', '#f1dfb4', '#b9a7e6', '#7fd6dc', '#d97b93', '#d5dce8'];
export const VISOR_SWATCHES = ['#1f163b', '#2b182e', '#0e152e', '#1a2f3a', '#35221d'];
export const CORE_SWATCHES = ['#f1dfb4', '#e3b29c', '#b9a7e6', '#7fd6dc', '#f2a2b8', '#ffffff'];

export function getDefaultAppearance(): AppearanceConfig {
  return {
    ...AVATAR_PRESETS[0].config,
    accessories: {
      moonPin: true,
      flowerSprig: false,
      scarf: false,
    },
  };
}

function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

function isValidFinish(v: unknown): v is HelmetFinish {
  return v === 'satin' || v === 'pearl' || v === 'rose_gold';
}

function sanitizeAppearance(raw: Partial<AppearanceConfig> | null | undefined): AppearanceConfig {
  const def = getDefaultAppearance();
  if (!raw || typeof raw !== 'object') return def;
  const acc = raw.accessories;
  return {
    presetId: typeof raw.presetId === 'string' ? raw.presetId : def.presetId,
    suitColor: isHexColor(raw.suitColor) ? raw.suitColor : def.suitColor,
    helmetColor: isHexColor(raw.helmetColor) ? raw.helmetColor : def.helmetColor,
    visorTint: isHexColor(raw.visorTint) ? raw.visorTint : def.visorTint,
    trimAccent: isHexColor(raw.trimAccent) ? raw.trimAccent : def.trimAccent,
    coreGlow: isHexColor(raw.coreGlow) ? raw.coreGlow : def.coreGlow,
    helmetFinish: isValidFinish(raw.helmetFinish) ? raw.helmetFinish : def.helmetFinish,
    accessories: {
      moonPin: typeof acc?.moonPin === 'boolean' ? acc.moonPin : def.accessories.moonPin,
      flowerSprig:
        typeof acc?.flowerSprig === 'boolean' ? acc.flowerSprig : def.accessories.flowerSprig,
      scarf: typeof acc?.scarf === 'boolean' ? acc.scarf : def.accessories.scarf,
    },
  };
}

function loadAppearance(): AppearanceConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return getDefaultAppearance();
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultAppearance();
    return sanitizeAppearance(JSON.parse(raw) as Partial<AppearanceConfig>);
  } catch {
    return getDefaultAppearance();
  }
}

function saveAppearance(cfg: AppearanceConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // In-memory fallback on restricted storage
  }
}

type Listener = () => void;

class AvatarSettingsStore {
  private config: AppearanceConfig = loadAppearance();
  private listeners = new Set<Listener>();

  public getSnapshot = (): AppearanceConfig => this.config;

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public update(patch: Partial<AppearanceConfig>): void {
    const next = sanitizeAppearance({
      ...this.config,
      ...patch,
      accessories: patch.accessories
        ? { ...this.config.accessories, ...patch.accessories }
        : this.config.accessories,
    });
    this.config = next;
    saveAppearance(next);
    this.listeners.forEach((cb) => cb());
  }

  public applyPreset(presetId: string): void {
    const found = AVATAR_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    this.update({ ...found.config });
  }

  public reset(): void {
    this.config = getDefaultAppearance();
    saveAppearance(this.config);
    this.listeners.forEach((cb) => cb());
  }
}

export const avatarSettings = new AvatarSettingsStore();
