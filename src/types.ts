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

export type UITheme = 'l1' | 'verdant' | 'legacy';
export type HelmetFinish = 'satin' | 'pearl' | 'rose_gold';
export type SuitFinish = 'matte' | 'satin' | 'pearl' | 'metallic';
export type AntennaStyle = 'single' | 'dual' | 'dish' | 'none';
export type BackpackStyle =
  | 'classic'
  | 'observatory'
  | 'botanical'
  | 'minimal'
  | 'celestial'
  | 'rounded_utility';
export type SuitStyle =
  | 'classic_pearl'
  | 'moonlight_lavender'
  | 'frosted_silver'
  | 'midnight_expedition'
  | 'soft_champagne'
  | 'muted_rose'
  | 'icy_blue'
  | 'botanical_explorer';
export type HairStyle =
  | 'wavy_long'
  | 'soft_bob'
  | 'twin_puffs'
  | 'side_braid'
  | 'pixie_crop'
  | 'high_bun'
  | 'shoulder_curl'
  | 'none';
export type HairClipId =
  | 'none'
  // Hair clips (10)
  | 'crescent_moon'
  | 'mini_star'
  | 'four_point_star'
  | 'pearl_barrette'
  | 'gold_barrette'
  | 'lavender_crystal'
  | 'tiny_rose'
  | 'daisy_flower'
  | 'shooting_star'
  | 'twin_stars'
  // Hair ornaments (8)
  | 'ribbon_bow'
  | 'satin_bow'
  | 'floral_hairpin'
  | 'pearl_hairpin'
  | 'constellation_pin'
  | 'mini_comb'
  | 'celestial_ornament'
  | 'flower_crown'
  // Special accessories (3)
  | 'butterfly_clip'
  | 'shooting_star_ornament'
  | 'moon_star_pair';
export type HairClipSlot = 'hairLeft' | 'hairRight' | 'hairTop';
export type HelmetMode =
  | 'open_ring'
  | 'clear_dome'
  | 'rounded_explorer'
  | 'reinforced_eva'
  | 'tinted_visor'
  | 'halo_ring'
  | 'none';
export type HelmetRingStyle = 'classic_ring' | 'engraved_halo' | 'celestial_arc' | 'twin_pod';
export type BootStyle = 'standard_cuff' | 'lunar_padded' | 'celestial_trim' | 'botanical_lace';
export type KneePadStyle = 'original' | 'reinforced' | 'celestial' | 'botanical';
export type ShoulderArmorStyle = 'original' | 'explorer_pads' | 'celestial_fins' | 'botanical_leaf';
export type GloveStyle = 'original' | 'cuffed_eva' | 'starlight_gauntlet';
export type WardrobePreviewAnim = 'idle' | 'walk' | 'run';
export type FunctionalSuitId = 'eva_mk1' | 'lunar_thermal' | 'botanical_env';
export type FunctionalHelmetId = 'ring_atmos' | 'bubble_seal' | 'deep_visor';
export type FunctionalPackId = 'life_support_o2' | 'echo_relay' | 'bio_canister';
export type AvatarGesture = 'none' | 'reach' | 'inspect' | 'celebrate' | 'wave' | 'observe';

export type ComponentMaterialKey =
  | 'suit'
  | 'trim'
  | 'helmet'
  | 'backpack'
  | 'gloves'
  | 'boots'
  | 'kneepads'
  | 'hair'
  | 'face';

export interface ComponentMaterialConfig {
  /** 0 = untouched original Tripo PBR albedo, 1 = full luminance-preserving colour tint */
  tintStrength: number;
  roughness: number;
  metalness: number;
  emissiveIntensity: number;
}

export interface ComponentDimensions {
  helmetWidth: number;
  helmetHeight: number;
  helmetDepth: number;
  backpackWidth: number;
  backpackHeight: number;
  backpackDepth: number;
  bootSize: number;
  kneePadSize: number;
  gloveSize: number;
  shoulderSize: number;
  torsoWidth: number;
  headScale: number;
  hairVolume: number;
}

export type AttachmentPointId =
  | 'hair_left'
  | 'hair_right'
  | 'hair_top'
  | 'helmet_left'
  | 'helmet_right'
  | 'helmet_front'
  | 'chest'
  | 'shoulder_left'
  | 'shoulder_right'
  | 'wrist_left'
  | 'wrist_right'
  | 'waist'
  | 'backpack'
  | 'boot_left'
  | 'boot_right';

export interface HairSlotsConfig {
  hairLeft: HairClipId;
  hairRight: HairClipId;
  hairTop: HairClipId;
}

export interface EquipmentLoadout {
  functionalSuit: FunctionalSuitId;
  functionalHelmet: FunctionalHelmetId;
  functionalPack: FunctionalPackId;
}

export interface AppearanceSliders {
  /** Accent colour hue shift in degrees (-180..180) */
  accentHueShift: number;
  /** Accent colour saturation/intensity multiplier (0.2..1.6) */
  accentIntensity: number;
  /** Continuous suit roughness/clearcoat sheen (0..1) */
  materialSheen: number;
  /** Helmet ring thickness multiplier (0.75..1.35) */
  helmetTrimWidth: number;
  /** Echo core & ear-pod emission intensity (0.3..1.8) */
  coreGlowIntensity: number;
  /** Clear dome glass opacity when helmetMode === 'clear_dome' (0.08..0.42) */
  domeOpacity: number;
}

export interface AppearanceAccessories {
  moonPin: boolean;
  flowerSprig: boolean;
  scarf: boolean;
  helmetLights: boolean;
  constellationCap: boolean;
  visorFrame: boolean;
  missionPatch: boolean;
  nameplate: boolean;
  wristDisplay: boolean;
  wristband: boolean;
  shoulderEmblem: boolean;
  utilityPouches: boolean;
  decorativeCollar: boolean;
  satelliteArm: boolean;
  packCharm: boolean;
  packFlower: boolean;
  // Additional chibi personal accessories (backfilled safely for legacy saves)
  wristCharm: boolean;
  beltCharm: boolean;
  embroideredFlower: boolean;
  bootCharm: boolean;
  shoulderCompanion: boolean;
}

export interface AppearanceConfig {
  presetId: string;
  // Spacesuit
  suitStyle: SuitStyle;
  suitColor: string;
  secondaryColor: string;
  cuffColor: string;
  suitFinish: SuitFinish;
  seamDetails: boolean;
  // Character / Hair
  skinTone: string;
  eyeColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  showHair: boolean;
  showOrigHairClip: boolean;
  clipAccentColor: string;
  hairSlots: HairSlotsConfig;
  // Helmet
  helmetMode: HelmetMode;
  helmetRingStyle: HelmetRingStyle;
  helmetColor: string;
  visorTint: string;
  helmetFinish: HelmetFinish;
  antennaStyle: AntennaStyle;
  // Trim, Armour, Gloves, Footwear, Pack & Core
  trimAccent: string;
  shoulderArmorStyle: ShoulderArmorStyle;
  gloveStyle: GloveStyle;
  gloveColor: string;
  kneePadStyle: KneePadStyle;
  kneePadColor: string;
  bootStyle: BootStyle;
  bootColor: string;
  soleColor: string;
  showBackpack: boolean;
  backpackStyle: BackpackStyle;
  packColor: string;
  coreGlow: string;
  // Independent per-component scale factors (1.0 = original imported GLB dimension)
  dimensions: ComponentDimensions;
  // Independent per-component PBR material controls
  materials: Record<ComponentMaterialKey, ComponentMaterialConfig>;
  // Functional equipment (independent from cosmetic appearance)
  equipment: EquipmentLoadout;
  // Fine-adjustment sliders
  sliders: AppearanceSliders;
  // Modular toggleable accessories
  accessories: AppearanceAccessories;
}

export interface SavedOutfit {
  id: string;
  name: string;
  createdAt: number;
  appearance: AppearanceConfig;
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
  objectName?: string;
  description?: string;
  interactionType?: 'tap' | 'hold' | 'toggle' | 'inspect';
  keyHint?: string;
  secondaryLabel?: string;
  secondaryKeyHint?: string;
  cameraModeLabel?: string;
  holdProgress?: number;
  actionId:
    | 'inspect_memory'
    | 'close_memory'
    | 'open_collection'
    | 'collect_album'
    | 'experience_primary'
    | 'experience_secondary'
    | 'toggle_camera'
    | 'memory_primary'
    | 'memory_secondary'
    | 'none';
}

