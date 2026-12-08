export type GameStage =
  | 'TITLE'
  | 'INTRO_NARRATION'
  | 'TRANSITION_TO_LEVEL1'
  | 'LEVEL1_BRIEF'
  | 'LEVEL1_GAMEPLAY'
  | 'LEVEL1_COMPLETION'
  | 'LEVEL1_FINISHED';

export type VisualQualityLevel = 'low' | 'balanced' | 'high' | 'ultra' | 'performance';

export type QualityPreference = 'auto' | 'low' | 'balanced' | 'high' | 'ultra';

export type SongMotif =
  | 'petals'
  | 'binary_lights'
  | 'lavender_pulse'
  | 'star_glints'
  | 'ray_fan'
  | 'photo_motes'
  | 'duet_lights';

export type ExperienceType =
  | 'CELESTIAL_GARDEN'
  | 'COSMIC_DANCE'
  | 'LAVENDER_DREAM'
  | 'STAR_TRIBUTE'
  | 'SOLAR_CYCLE'
  | 'MEMORY_GALLERY'
  | 'BEIGE_DANCE';

export interface MemoryPhotoItem {
  id: string;
  src: string | null;
  caption: string;
  date?: string;
  aspectRatio?: number;
  isPlaceholder: boolean;
}

export interface SongExperienceConfig {
  id: number;
  title: string;
  artist: string;
  year?: string;
  genre?: string;
  audioPath: string;
  experienceType: ExperienceType;
  experienceTitle: string;
  experienceSubtitle: string;
  motif?: SongMotif;
  color: string;
  secondaryColor: string;
  accentColor: string;
  description: string;
  fallbackDurationSec: number;
  transitionDurationSec: number;
  bpm: number;
  synthNotes: number[];
  bgStyle: 'gradient-retro' | 'indie-folk' | 'space-lofi' | 'ambient-wave' | 'cosmic-synth';
  assetRefs?: {
    memoryManifestPath?: string;
  };
  experienceParams: Record<string, number | string | boolean>;
}

export type SongItem = SongExperienceConfig;

export type ExperienceStatus = 'idle' | 'entering' | 'playing' | 'paused' | 'exiting';

export interface ActiveExperienceState {
  song: SongItem | null;
  status: ExperienceStatus;
  elapsedSec: number;
  durationSec: number;
  progress: number;
  usingFallbackAudio: boolean;
  audioError: string | null;
  nearbyMemory: MemoryPhotoItem | null;
  selectedMemory: MemoryPhotoItem | null;
}

export interface CollectibleItem {
  id: number;
  song: SongItem;
  position: [number, number, number];
  isCollected: boolean;
  collectingAnimationProgress: number;
}

export interface PlayerControls {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  joystickVector: { x: number; y: number };
}

export type HelmetFinish = 'satin' | 'pearl' | 'rose_gold';

export interface AppearanceConfig {
  presetId: string;
  suitColor: string;
  helmetColor: string;
  visorTint: string;
  trimAccent: string;
  coreGlow: string;
  helmetFinish: HelmetFinish;
  accessories: {
    moonPin: boolean;
    flowerSprig: boolean;
    scarf: boolean;
  };
}

export interface SettingsState {
  sensitivity: number;
  touchSensitivity: number;
  invertY: boolean;
  touchSize: number;
  touchOpacity: number;
  leftHanded: boolean;
  autoAdvanceSignal: boolean;
  hasSeenIntro: boolean;
  quality: QualityPreference;
  bloomEnabled: boolean;
  particleScale: number;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  textSize: 'normal' | 'large';
  highContrast: boolean;
  reducedMotion: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  accentColor?: string;
}

export interface PerfMetrics {
  fps: number;
  p95Ms: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  activeLights: number;
  pixelRatio: number;
  heapMb: number | null;
}

export interface ContextualPromptInfo {
  label: string;
  keyHint?: string;
  actionId: 'inspect_memory' | 'close_memory' | 'open_collection' | 'none';
}
