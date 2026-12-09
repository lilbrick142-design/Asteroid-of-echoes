import {
  AntennaStyle,
  AppearanceAccessories,
  AppearanceConfig,
  AppearanceSliders,
  BackpackStyle,
  BootStyle,
  ComponentDimensions,
  ComponentMaterialConfig,
  ComponentMaterialKey,
  EquipmentLoadout,
  FunctionalHelmetId,
  FunctionalPackId,
  FunctionalSuitId,
  GloveStyle,
  HairClipId,
  HairClipSlot,
  HairSlotsConfig,
  HairStyle,
  HelmetFinish,
  HelmetMode,
  HelmetRingStyle,
  KneePadStyle,
  SavedOutfit,
  ShoulderArmorStyle,
  SuitFinish,
  SuitStyle,
} from '../types';
import {
  BACKPACK_STYLE_CATALOG,
  BOOT_STYLE_CATALOG,
  GLOVE_STYLE_CATALOG,
  HAIR_CLIP_CATALOG,
  HAIR_STYLE_CATALOG,
  HELMET_MODE_CATALOG,
  HELMET_RING_CATALOG,
  KNEE_PAD_STYLE_CATALOG,
  SHOULDER_ARMOR_STYLE_CATALOG,
  SUIT_STYLE_CATALOG,
} from '../level1/AvatarAttachments';

const STORAGE_KEY = 'aoe.avatar.v1';
const OUTFITS_STORAGE_KEY = 'aoe.avatar.outfits.v1';

export type ResettableComponentId =
  | 'character'
  | 'helmet'
  | 'hair'
  | 'clips'
  | 'suit'
  | 'torso'
  | 'arms'
  | 'gloves'
  | 'backpack'
  | 'waist'
  | 'legs'
  | 'boots'
  | 'accessories';

export interface AvatarPreset {
  id: string;
  label: string;
  tagline: string;
  config: Omit<
    AppearanceConfig,
    'accessories' | 'hairSlots' | 'equipment' | 'sliders' | 'dimensions' | 'materials'
  >;
  hairSlots?: Partial<HairSlotsConfig>;
  equipment?: Partial<EquipmentLoadout>;
  sliders?: Partial<AppearanceSliders>;
  dimensions?: Partial<ComponentDimensions>;
  materials?: Partial<Record<ComponentMaterialKey, Partial<ComponentMaterialConfig>>>;
  accessories?: Partial<AppearanceAccessories>;
}

export type AccessoryCategory = 'helmet' | 'chest' | 'arms_belt' | 'backpack' | 'footwear';

export interface WardrobeAccessoryMeta {
  id: keyof AppearanceAccessories;
  label: string;
  description: string;
  category: AccessoryCategory;
  attachmentPoint: string;
}

export const WARDROBE_ACCESSORY_CATALOG: readonly WardrobeAccessoryMeta[] = [
  { id: 'visorFrame', label: 'Visor Frame', description: 'Beveled metallic perimeter rim', category: 'helmet', attachmentPoint: 'helmet_front' },
  { id: 'helmetLights', label: 'Cheek Lamps', description: 'Dual warm observatory lamps', category: 'helmet', attachmentPoint: 'helmet_left' },
  { id: 'constellationCap', label: 'Crown Stars', description: 'Etched constellation halo nodes', category: 'helmet', attachmentPoint: 'helmet_front' },
  { id: 'flowerSprig', label: 'Ring Blossom', description: 'Pressed lunar wildflower on ring', category: 'helmet', attachmentPoint: 'helmet_right' },
  { id: 'moonPin', label: 'Crescent Pin', description: 'Lapel moon & star brooch', category: 'chest', attachmentPoint: 'chest' },
  { id: 'embroideredFlower', label: 'Embroidered Flower', description: 'Stitched blossom crest on chest', category: 'chest', attachmentPoint: 'chest' },
  { id: 'nameplate', label: 'Explorer Tag', description: 'Engraved chest emblem bar', category: 'chest', attachmentPoint: 'chest' },
  { id: 'decorativeCollar', label: 'Filigree Collar', description: 'Sculpted beaded neck ring', category: 'chest', attachmentPoint: 'chest' },
  { id: 'scarf', label: 'Solar Scarf', description: 'Flowing wind-reactive ribbon', category: 'chest', attachmentPoint: 'chest' },
  { id: 'shoulderCompanion', label: 'Echo Companion', description: 'Hovering miniature ringed probe bot', category: 'chest', attachmentPoint: 'shoulder_right' },
  { id: 'missionPatch', label: 'Mission Patch', description: 'Right shoulder insignia', category: 'arms_belt', attachmentPoint: 'shoulder_right' },
  { id: 'shoulderEmblem', label: 'Star Emblem', description: 'Left shoulder compass crest', category: 'arms_belt', attachmentPoint: 'shoulder_left' },
  { id: 'wristDisplay', label: 'Wrist Display', description: 'Left forearm telemetry glass', category: 'arms_belt', attachmentPoint: 'wrist_left' },
  { id: 'wristband', label: 'Celestial Band', description: 'Right wrist luminous bangle', category: 'arms_belt', attachmentPoint: 'wrist_right' },
  { id: 'wristCharm', label: 'Tiny Wrist Charm', description: 'Dangling micro star on cuff', category: 'arms_belt', attachmentPoint: 'wrist_right' },
  { id: 'utilityPouches', label: 'Field Satchel & Vial', description: 'Leather belt pouch & blue lantern', category: 'arms_belt', attachmentPoint: 'waist' },
  { id: 'beltCharm', label: 'Belt Star Charm', description: 'Small crescent pendant on waist', category: 'arms_belt', attachmentPoint: 'waist' },
  { id: 'satelliteArm', label: 'Solar Fin', description: 'Fold-out telemetry wing', category: 'backpack', attachmentPoint: 'backpack' },
  { id: 'packCharm', label: 'Pack Charm', description: 'Swinging pendant cord', category: 'backpack', attachmentPoint: 'backpack' },
  { id: 'packFlower', label: 'Tucked Rosebud', description: 'Blush rose sprig in pack', category: 'backpack', attachmentPoint: 'backpack' },
  { id: 'bootCharm', label: 'Boot Star Clips', description: 'Mini metallic ankle charms', category: 'footwear', attachmentPoint: 'boot_left' },
];

export const SKIN_TONE_SWATCHES = [
  '#f8dfd0',
  '#f0c8ae',
  '#dda882',
  '#b97a54',
  '#9c613e',
  '#78462c',
  '#56301f',
];

export const EYE_COLOR_SWATCHES = [
  '#2f1c14',
  '#273b6e',
  '#4f3b70',
  '#2d5446',
  '#634427',
  '#284d5e',
];

export const HAIR_COLOR_SWATCHES = [
  '#2b1912',
  '#191a26',
  '#5a3525',
  '#8c5b3c',
  '#d8b88a',
  '#c7b8e6',
  '#e8dfe6',
  '#8c4558',
];

export const CLIP_ACCENT_SWATCHES = [
  '#f0d698',
  '#e3b29c',
  '#c3b2eb',
  '#7fd6f5',
  '#f5e9ef',
  '#f29eb6',
  '#9ed6b5',
  '#f2a65a',
];

export const SUIT_SWATCHES = [
  '#eef0f6',
  '#f2eadc',
  '#ebd9d4',
  '#d5cceb',
  '#dbe9f2',
  '#d4dfd5',
  '#d6dde8',
  '#352b4f',
  '#252947',
];

export const SECONDARY_PANEL_SWATCHES = [
  '#d7e2ec',
  '#e0d3bd',
  '#d7bbb4',
  '#b7a9d9',
  '#bad2e3',
  '#b3c4b6',
  '#aeb9cc',
  '#413661',
  '#1b1f38',
];

export const TRIM_SWATCHES = [
  '#6cc5ea',
  '#f0d698',
  '#e3b29c',
  '#d9b574',
  '#b8a9e3',
  '#f2a65a',
  '#9cc9ab',
  '#d97b93',
  '#d5dce8',
];

export const BOOT_GLOVE_SWATCHES = [
  '#eef0f6',
  '#cbd5e3',
  '#dad2e6',
  '#e5d5cc',
  '#c7b8a1',
  '#8ea393',
  '#8d9cb5',
  '#526378',
  '#21253d',
];

export const SOLE_SWATCHES = [
  '#6cc5ea',
  '#3a4d66',
  '#26293d',
  '#4c4359',
  '#5e4f3f',
  '#364a3e',
];

export const VISOR_SWATCHES = [
  '#1b2342',
  '#2b182e',
  '#0e152e',
  '#142922',
  '#231c16',
  '#1a2f3a',
];

export const CORE_SWATCHES = [
  '#9ae4ff',
  '#f1dfb4',
  '#e3b29c',
  '#c9b8f5',
  '#7fd6dc',
  '#a6e4be',
  '#f2a2b8',
  '#ffb86c',
];

export const MATERIAL_KEYS: readonly ComponentMaterialKey[] = [
  'suit',
  'trim',
  'helmet',
  'backpack',
  'gloves',
  'boots',
  'kneepads',
  'hair',
  'face',
];

export function getDefaultDimensions(): ComponentDimensions {
  return {
    helmetWidth: 1.0,
    helmetHeight: 1.0,
    helmetDepth: 1.0,
    backpackWidth: 1.0,
    backpackHeight: 1.0,
    backpackDepth: 1.0,
    bootSize: 1.0,
    kneePadSize: 1.0,
    gloveSize: 1.0,
    shoulderSize: 1.0,
    torsoWidth: 1.0,
    headScale: 1.0,
    hairVolume: 1.0,
  };
}

export function getDefaultComponentMaterials(): Record<
  ComponentMaterialKey,
  ComponentMaterialConfig
> {
  // tintStrength = 0 preserves 100% untouched original Tripo 2K PBR albedo on default preset.
  // Roughness & metalness match the calibrated baked ORM factors inside /models/astronaut.glb.
  return {
    suit: { tintStrength: 0.0, roughness: 0.52, metalness: 0.08, emissiveIntensity: 0.0 },
    trim: { tintStrength: 0.0, roughness: 0.52, metalness: 0.24, emissiveIntensity: 0.0 },
    helmet: { tintStrength: 0.0, roughness: 0.28, metalness: 0.22, emissiveIntensity: 0.0 },
    backpack: { tintStrength: 0.0, roughness: 0.44, metalness: 0.16, emissiveIntensity: 0.0 },
    gloves: { tintStrength: 0.0, roughness: 0.52, metalness: 0.08, emissiveIntensity: 0.0 },
    boots: { tintStrength: 0.0, roughness: 0.52, metalness: 0.08, emissiveIntensity: 0.0 },
    kneepads: { tintStrength: 0.0, roughness: 0.50, metalness: 0.12, emissiveIntensity: 0.0 },
    hair: { tintStrength: 0.0, roughness: 0.44, metalness: 0.06, emissiveIntensity: 0.0 },
    face: { tintStrength: 0.0, roughness: 0.62, metalness: 0.02, emissiveIntensity: 0.0 },
  };
}

export function getDefaultSliders(): AppearanceSliders {
  return {
    accentHueShift: 0,
    accentIntensity: 1.0,
    materialSheen: 0.35,
    helmetTrimWidth: 1.0,
    coreGlowIntensity: 1.0,
    domeOpacity: 0.18,
  };
}

export function getDefaultEquipment(): EquipmentLoadout {
  return {
    functionalSuit: 'eva_mk1',
    functionalHelmet: 'ring_atmos',
    functionalPack: 'life_support_o2',
  };
}

export function getDefaultHairSlots(): HairSlotsConfig {
  return {
    hairLeft: 'none',
    hairRight: 'none',
    hairTop: 'none',
  };
}

export function getDefaultAccessories(): AppearanceAccessories {
  return {
    moonPin: false,
    flowerSprig: false,
    scarf: false,
    helmetLights: false,
    constellationCap: false,
    visorFrame: false,
    missionPatch: false,
    nameplate: false,
    wristDisplay: false,
    wristband: false,
    shoulderEmblem: false,
    utilityPouches: false,
    decorativeCollar: false,
    satelliteArm: false,
    packCharm: false,
    packFlower: false,
    wristCharm: false,
    beltCharm: false,
    embroideredFlower: false,
    bootCharm: false,
    shoulderCompanion: false,
  };
}

/**
 * 7 curated looks built around the real Tripo PBR astronaut GLB.
 * Preset 0 (`luna_18`) renders the untouched original GLB textures (`tintStrength: 0`).
 */
export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'luna_18',
    label: 'Original Explorer',
    tagline: 'Untouched original PBR suit, icy halo & daisy clip',
    config: {
      presetId: 'luna_18',
      suitStyle: 'classic_pearl',
      suitColor: '#eef0f6',
      secondaryColor: '#d7e2ec',
      cuffColor: '#6cc5ea',
      suitFinish: 'satin',
      seamDetails: true,
      skinTone: '#b97a54',
      eyeColor: '#2f1c14',
      hairStyle: 'wavy_long',
      hairColor: '#2b1912',
      showHair: true,
      showOrigHairClip: true,
      clipAccentColor: '#f0d698',
      helmetMode: 'open_ring',
      helmetRingStyle: 'classic_ring',
      helmetColor: '#eef2fa',
      visorTint: '#1b2342',
      helmetFinish: 'pearl',
      antennaStyle: 'none',
      trimAccent: '#6cc5ea',
      shoulderArmorStyle: 'original',
      gloveStyle: 'original',
      gloveColor: '#e9edf5',
      kneePadStyle: 'original',
      kneePadColor: '#d4dce8',
      bootStyle: 'standard_cuff',
      bootColor: '#e9edf5',
      soleColor: '#6cc5ea',
      showBackpack: false,
      backpackStyle: 'classic',
      packColor: '#e9edf5',
      coreGlow: '#9ae4ff',
    },
    hairSlots: { hairLeft: 'none', hairRight: 'none', hairTop: 'none' },
    equipment: {
      functionalSuit: 'eva_mk1',
      functionalHelmet: 'ring_atmos',
      functionalPack: 'life_support_o2',
    },
    accessories: {},
  },
  {
    id: 'celestial_botanist',
    label: 'Celestial Botanist',
    tagline: 'Sage field tint, flower crown & living dome pack',
    config: {
      presetId: 'celestial_botanist',
      suitStyle: 'botanical_explorer',
      suitColor: '#d4dfd5',
      secondaryColor: '#b3c4b6',
      cuffColor: '#7e9985',
      suitFinish: 'matte',
      seamDetails: true,
      skinTone: '#dda882',
      eyeColor: '#2d5446',
      hairStyle: 'wavy_long',
      hairColor: '#5a3525',
      showHair: true,
      showOrigHairClip: false,
      clipAccentColor: '#f0d698',
      helmetMode: 'open_ring',
      helmetRingStyle: 'engraved_halo',
      helmetColor: '#e2ebe3',
      visorTint: '#142922',
      helmetFinish: 'satin',
      antennaStyle: 'single',
      trimAccent: '#9cc9ab',
      shoulderArmorStyle: 'botanical_leaf',
      gloveStyle: 'cuffed_eva',
      gloveColor: '#9db3a2',
      kneePadStyle: 'botanical',
      kneePadColor: '#8ea393',
      bootStyle: 'botanical_lace',
      bootColor: '#829687',
      soleColor: '#364a3e',
      showBackpack: true,
      backpackStyle: 'botanical',
      packColor: '#c9d6cb',
      coreGlow: '#aae6c1',
    },
    materials: {
      suit: { tintStrength: 0.96, roughness: 0.82 },
      trim: { tintStrength: 0.96, roughness: 0.58 },
      helmet: { tintStrength: 0.94, roughness: 0.45 },
      gloves: { tintStrength: 0.95 },
      boots: { tintStrength: 0.96 },
      kneepads: { tintStrength: 0.96 },
      hair: { tintStrength: 0.82 },
    },
    hairSlots: { hairLeft: 'floral_hairpin', hairRight: 'daisy_flower', hairTop: 'flower_crown' },
    equipment: {
      functionalSuit: 'botanical_env',
      functionalHelmet: 'ring_atmos',
      functionalPack: 'bio_canister',
    },
    accessories: {
      flowerSprig: true,
      packFlower: true,
      embroideredFlower: true,
      utilityPouches: true,
      missionPatch: true,
    },
  },
  {
    id: 'amber_bob',
    label: 'Starlight Dreamer',
    tagline: 'Clear glass dome, warm amber trim & companion bot',
    config: {
      presetId: 'amber_bob',
      suitStyle: 'soft_champagne',
      suitColor: '#f2eadc',
      secondaryColor: '#e0d3bd',
      cuffColor: '#f2a65a',
      suitFinish: 'pearl',
      seamDetails: true,
      skinTone: '#f0c8ae',
      eyeColor: '#273b6e',
      hairStyle: 'wavy_long',
      hairColor: '#191a26',
      showHair: true,
      showOrigHairClip: true,
      clipAccentColor: '#f2a65a',
      helmetMode: 'clear_dome',
      helmetRingStyle: 'twin_pod',
      helmetColor: '#f7f1e6',
      visorTint: '#231c16',
      helmetFinish: 'pearl',
      antennaStyle: 'none',
      trimAccent: '#f2a65a',
      shoulderArmorStyle: 'explorer_pads',
      gloveStyle: 'starlight_gauntlet',
      gloveColor: '#ece3d5',
      kneePadStyle: 'celestial',
      kneePadColor: '#e8d5bd',
      bootStyle: 'lunar_padded',
      bootColor: '#f0e7da',
      soleColor: '#5e4f3f',
      showBackpack: true,
      backpackStyle: 'rounded_utility',
      packColor: '#f0e8dc',
      coreGlow: '#ffb86c',
    },
    materials: {
      suit: { tintStrength: 0.95, roughness: 0.54 },
      trim: { tintStrength: 0.96, roughness: 0.42, metalness: 0.28 },
      helmet: { tintStrength: 0.92, roughness: 0.34, metalness: 0.2 },
      gloves: { tintStrength: 0.94 },
      kneepads: { tintStrength: 0.95 },
      boots: { tintStrength: 0.95 },
    },
    hairSlots: { hairLeft: 'mini_star', hairRight: 'none', hairTop: 'none' },
    sliders: { domeOpacity: 0.16, materialSheen: 0.56 },
    equipment: {
      functionalSuit: 'eva_mk1',
      functionalHelmet: 'bubble_seal',
      functionalPack: 'life_support_o2',
    },
    accessories: {
      nameplate: true,
      wristband: true,
      utilityPouches: true,
      beltCharm: true,
      bootCharm: true,
      shoulderCompanion: true,
    },
  },
  {
    id: 'midnight_wanderer',
    label: 'Midnight Wanderer',
    tagline: 'Deep navy suit, celestial halo & observatory pack',
    config: {
      presetId: 'midnight_wanderer',
      suitStyle: 'midnight_expedition',
      suitColor: '#2a3054',
      secondaryColor: '#1b1f38',
      cuffColor: '#373e66',
      suitFinish: 'satin',
      seamDetails: true,
      skinTone: '#b97a54',
      eyeColor: '#4f3b70',
      hairStyle: 'wavy_long',
      hairColor: '#191a26',
      showHair: true,
      showOrigHairClip: false,
      clipAccentColor: '#c3b2eb',
      helmetMode: 'halo_ring',
      helmetRingStyle: 'celestial_arc',
      helmetColor: '#2d3257',
      visorTint: '#0e152e',
      helmetFinish: 'satin',
      antennaStyle: 'dish',
      trimAccent: '#e2b39c',
      shoulderArmorStyle: 'celestial_fins',
      gloveStyle: 'starlight_gauntlet',
      gloveColor: '#252b4a',
      kneePadStyle: 'celestial',
      kneePadColor: '#373e66',
      bootStyle: 'celestial_trim',
      bootColor: '#242947',
      soleColor: '#1b1f38',
      showBackpack: true,
      backpackStyle: 'observatory',
      packColor: '#2a2f52',
      coreGlow: '#7fd6dc',
    },
    materials: {
      suit: { tintStrength: 0.97, roughness: 0.62, metalness: 0.12 },
      trim: { tintStrength: 0.96, roughness: 0.36, metalness: 0.42 },
      helmet: { tintStrength: 0.95, roughness: 0.34, metalness: 0.35 },
      gloves: { tintStrength: 0.96 },
      boots: { tintStrength: 0.96 },
      kneepads: { tintStrength: 0.96 },
      hair: { tintStrength: 0.85 },
    },
    hairSlots: {
      hairLeft: 'crescent_moon',
      hairRight: 'shooting_star',
      hairTop: 'constellation_pin',
    },
    equipment: {
      functionalSuit: 'lunar_thermal',
      functionalHelmet: 'ring_atmos',
      functionalPack: 'echo_relay',
    },
    accessories: {
      helmetLights: true,
      constellationCap: true,
      wristDisplay: true,
      satelliteArm: true,
      packCharm: true,
      moonPin: true,
      scarf: true,
    },
  },
  {
    id: 'rose_garden',
    label: 'Rose Garden Suit',
    tagline: 'Blush rose ceramic, satin bow & solar scarf',
    config: {
      presetId: 'rose_garden',
      suitStyle: 'muted_rose',
      suitColor: '#ebd9d4',
      secondaryColor: '#d7bbb4',
      cuffColor: '#c79e95',
      suitFinish: 'pearl',
      seamDetails: true,
      skinTone: '#f8dfd0',
      eyeColor: '#634427',
      hairStyle: 'wavy_long',
      hairColor: '#8c5b3c',
      showHair: true,
      showOrigHairClip: false,
      clipAccentColor: '#f29eb6',
      helmetMode: 'open_ring',
      helmetRingStyle: 'engraved_halo',
      helmetColor: '#f2e2dc',
      visorTint: '#2b182e',
      helmetFinish: 'rose_gold',
      antennaStyle: 'single',
      trimAccent: '#d99880',
      shoulderArmorStyle: 'original',
      gloveStyle: 'cuffed_eva',
      gloveColor: '#dfcabf',
      kneePadStyle: 'original',
      kneePadColor: '#d7bbb4',
      bootStyle: 'celestial_trim',
      bootColor: '#d9bdb4',
      soleColor: '#5e4f3f',
      showBackpack: true,
      backpackStyle: 'celestial',
      packColor: '#e5cfc8',
      coreGlow: '#ffd4be',
    },
    materials: {
      suit: { tintStrength: 0.96, roughness: 0.56, metalness: 0.08 },
      trim: { tintStrength: 0.96, roughness: 0.36, metalness: 0.36 },
      helmet: { tintStrength: 0.94, roughness: 0.32, metalness: 0.32 },
      gloves: { tintStrength: 0.95 },
      boots: { tintStrength: 0.95 },
      kneepads: { tintStrength: 0.95 },
      hair: { tintStrength: 0.88 },
    },
    hairSlots: {
      hairLeft: 'tiny_rose',
      hairRight: 'pearl_barrette',
      hairTop: 'satin_bow',
    },
    equipment: {
      functionalSuit: 'eva_mk1',
      functionalHelmet: 'ring_atmos',
      functionalPack: 'echo_relay',
    },
    accessories: {
      decorativeCollar: true,
      scarf: true,
      wristband: true,
      wristCharm: true,
      packFlower: true,
      embroideredFlower: true,
      bootCharm: true,
    },
  },
  {
    id: 'star_collector',
    label: 'Star Collector',
    tagline: 'Moonlight lavender, reinforced EVA & twin stars',
    config: {
      presetId: 'star_collector',
      suitStyle: 'moonlight_lavender',
      suitColor: '#d5cceb',
      secondaryColor: '#b7a9d9',
      cuffColor: '#9c8bc7',
      suitFinish: 'matte',
      seamDetails: true,
      skinTone: '#9c613e',
      eyeColor: '#4f3b70',
      hairStyle: 'wavy_long',
      hairColor: '#c7b8e6',
      showHair: true,
      showOrigHairClip: false,
      clipAccentColor: '#f0d698',
      helmetMode: 'reinforced_eva',
      helmetRingStyle: 'celestial_arc',
      helmetColor: '#e2dbf2',
      visorTint: '#1b2342',
      helmetFinish: 'pearl',
      antennaStyle: 'dual',
      trimAccent: '#ebd7ad',
      shoulderArmorStyle: 'celestial_fins',
      gloveStyle: 'starlight_gauntlet',
      gloveColor: '#c3b6e3',
      kneePadStyle: 'reinforced',
      kneePadColor: '#b7a9d9',
      bootStyle: 'lunar_padded',
      bootColor: '#b4a5d9',
      soleColor: '#4c4359',
      showBackpack: true,
      backpackStyle: 'celestial',
      packColor: '#cbc0e6',
      coreGlow: '#c9b8f5',
    },
    materials: {
      suit: { tintStrength: 0.96, roughness: 0.72 },
      trim: { tintStrength: 0.96, roughness: 0.38, metalness: 0.34 },
      helmet: { tintStrength: 0.94, roughness: 0.36, metalness: 0.22 },
      gloves: { tintStrength: 0.95 },
      boots: { tintStrength: 0.96 },
      kneepads: { tintStrength: 0.96 },
      hair: { tintStrength: 0.9 },
    },
    hairSlots: {
      hairLeft: 'twin_stars',
      hairRight: 'butterfly_clip',
      hairTop: 'celestial_ornament',
    },
    equipment: {
      functionalSuit: 'eva_mk1',
      functionalHelmet: 'ring_atmos',
      functionalPack: 'echo_relay',
    },
    accessories: {
      constellationCap: true,
      shoulderEmblem: true,
      packCharm: true,
      beltCharm: true,
      moonPin: true,
      shoulderCompanion: true,
    },
  },
  {
    id: 'deep_space',
    label: 'Deep Space EVA',
    tagline: 'Sealed reflective visor, frosted alloy & oxygen pod',
    config: {
      presetId: 'deep_space',
      suitStyle: 'frosted_silver',
      suitColor: '#d6dde8',
      secondaryColor: '#aeb9cc',
      cuffColor: '#8d9cb5',
      suitFinish: 'metallic',
      seamDetails: true,
      skinTone: '#b97a54',
      eyeColor: '#284d5e',
      hairStyle: 'wavy_long',
      hairColor: '#2b1912',
      showHair: false,
      showOrigHairClip: false,
      clipAccentColor: '#7fd6f5',
      helmetMode: 'tinted_visor',
      helmetRingStyle: 'classic_ring',
      helmetColor: '#dce2ee',
      visorTint: '#172338',
      helmetFinish: 'pearl',
      antennaStyle: 'dual',
      trimAccent: '#8fa9cc',
      shoulderArmorStyle: 'explorer_pads',
      gloveStyle: 'cuffed_eva',
      gloveColor: '#98a6bd',
      kneePadStyle: 'reinforced',
      kneePadColor: '#8d9cb5',
      bootStyle: 'lunar_padded',
      bootColor: '#96a4ba',
      soleColor: '#26293d',
      showBackpack: true,
      backpackStyle: 'rounded_utility',
      packColor: '#c7d0e0',
      coreGlow: '#9ae4ff',
    },
    materials: {
      suit: { tintStrength: 0.95, roughness: 0.36, metalness: 0.42 },
      trim: { tintStrength: 0.95, roughness: 0.3, metalness: 0.52 },
      helmet: { tintStrength: 0.94, roughness: 0.28, metalness: 0.46 },
      gloves: { tintStrength: 0.95, roughness: 0.42, metalness: 0.28 },
      boots: { tintStrength: 0.95, roughness: 0.38, metalness: 0.32 },
      kneepads: { tintStrength: 0.95, roughness: 0.32, metalness: 0.42 },
    },
    hairSlots: { hairLeft: 'none', hairRight: 'none', hairTop: 'none' },
    equipment: {
      functionalSuit: 'lunar_thermal',
      functionalHelmet: 'deep_visor',
      functionalPack: 'life_support_o2',
    },
    accessories: {
      visorFrame: true,
      helmetLights: true,
      missionPatch: true,
      shoulderEmblem: true,
      wristDisplay: true,
      utilityPouches: true,
      satelliteArm: true,
    },
  },
];

function mergeMaterials(
  base: Record<ComponentMaterialKey, ComponentMaterialConfig>,
  overrides?: Partial<Record<ComponentMaterialKey, Partial<ComponentMaterialConfig>>>
): Record<ComponentMaterialKey, ComponentMaterialConfig> {
  const out = {} as Record<ComponentMaterialKey, ComponentMaterialConfig>;
  for (const key of MATERIAL_KEYS) {
    out[key] = { ...base[key], ...(overrides?.[key] ?? {}) };
  }
  return out;
}

export function getDefaultAppearance(): AppearanceConfig {
  const first = AVATAR_PRESETS[0];
  return {
    ...first.config,
    hairSlots: { ...getDefaultHairSlots(), ...first.hairSlots },
    equipment: { ...getDefaultEquipment(), ...first.equipment },
    sliders: { ...getDefaultSliders(), ...first.sliders },
    dimensions: { ...getDefaultDimensions(), ...first.dimensions },
    materials: mergeMaterials(getDefaultComponentMaterials(), first.materials),
    accessories: { ...getDefaultAccessories(), ...first.accessories },
  };
}

function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

function deriveHarmoniousSecondary(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.round(((n >> 16) & 0xff) * 0.78));
  const g = Math.max(0, Math.round(((n >> 8) & 0xff) * 0.78));
  const b = Math.max(0, Math.round((n & 0xff) * 0.82));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

const VALID_SUIT_STYLES = new Set<string>(SUIT_STYLE_CATALOG.map((s) => s.id));
const VALID_HAIR_STYLES = new Set<string>(HAIR_STYLE_CATALOG.map((s) => s.id));
const VALID_HAIR_CLIPS = new Set<string>(['none', ...HAIR_CLIP_CATALOG.map((c) => c.id)]);
const VALID_HELMET_MODES = new Set<string>(HELMET_MODE_CATALOG.map((m) => m.id));
const VALID_HELMET_RINGS = new Set<string>(HELMET_RING_CATALOG.map((r) => r.id));
const VALID_BACKPACKS = new Set<string>(BACKPACK_STYLE_CATALOG.map((b) => b.id));
const VALID_BOOTS = new Set<string>(BOOT_STYLE_CATALOG.map((b) => b.id));
const VALID_KNEEPADS = new Set<string>(KNEE_PAD_STYLE_CATALOG.map((k) => k.id));
const VALID_SHOULDERS = new Set<string>(SHOULDER_ARMOR_STYLE_CATALOG.map((s) => s.id));
const VALID_GLOVES = new Set<string>(GLOVE_STYLE_CATALOG.map((g) => g.id));

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export function sanitizeAppearance(
  raw: Partial<AppearanceConfig> | null | undefined
): AppearanceConfig {
  const def = getDefaultAppearance();
  if (!raw || typeof raw !== 'object') return def;

  const acc = raw.accessories as Partial<AppearanceAccessories> | undefined;
  const pickBool = (k: keyof AppearanceAccessories) =>
    typeof acc?.[k] === 'boolean' ? (acc[k] as boolean) : def.accessories[k];

  const rawSlots = raw.hairSlots as Partial<HairSlotsConfig> | undefined;
  const pickClip = (k: HairClipSlot): HairClipId =>
    typeof rawSlots?.[k] === 'string' && VALID_HAIR_CLIPS.has(rawSlots[k] as string)
      ? (rawSlots[k] as HairClipId)
      : def.hairSlots[k];

  const rawEq = raw.equipment as Partial<EquipmentLoadout> | undefined;
  const pickSuitEq = (v: unknown): FunctionalSuitId =>
    v === 'eva_mk1' || v === 'lunar_thermal' || v === 'botanical_env'
      ? v
      : def.equipment.functionalSuit;
  const pickHelmetEq = (v: unknown): FunctionalHelmetId =>
    v === 'ring_atmos' || v === 'bubble_seal' || v === 'deep_visor'
      ? v
      : def.equipment.functionalHelmet;
  const pickPackEq = (v: unknown): FunctionalPackId =>
    v === 'life_support_o2' || v === 'echo_relay' || v === 'bio_canister'
      ? v
      : def.equipment.functionalPack;

  const rawSl = raw.sliders as Partial<AppearanceSliders> | undefined;
  const rawDim = raw.dimensions as Partial<ComponentDimensions> | undefined;
  const rawMats = raw.materials as
    | Partial<Record<ComponentMaterialKey, Partial<ComponentMaterialConfig>>>
    | undefined;

  const defMats = getDefaultComponentMaterials();
  const safeMats = {} as Record<ComponentMaterialKey, ComponentMaterialConfig>;
  for (const key of MATERIAL_KEYS) {
    const m = rawMats?.[key];
    const base = defMats[key];
    safeMats[key] = {
      tintStrength: clampNum(m?.tintStrength, 0, 1, base.tintStrength),
      roughness: clampNum(m?.roughness, 0.08, 1, base.roughness),
      metalness: clampNum(m?.metalness, 0, 1, base.metalness),
      emissiveIntensity: clampNum(m?.emissiveIntensity, 0, 1.5, base.emissiveIntensity),
    };
  }

  const isSuitFinish = (v: unknown): v is SuitFinish =>
    v === 'matte' || v === 'satin' || v === 'pearl' || v === 'metallic';
  const isHelmetFinish = (v: unknown): v is HelmetFinish =>
    v === 'satin' || v === 'pearl' || v === 'rose_gold';
  const isAntenna = (v: unknown): v is AntennaStyle =>
    v === 'single' || v === 'dual' || v === 'dish' || v === 'none';

  return {
    presetId: typeof raw.presetId === 'string' ? raw.presetId : def.presetId,
    suitStyle:
      typeof raw.suitStyle === 'string' && VALID_SUIT_STYLES.has(raw.suitStyle)
        ? (raw.suitStyle as SuitStyle)
        : def.suitStyle,
    suitColor: isHexColor(raw.suitColor) ? raw.suitColor : def.suitColor,
    secondaryColor: isHexColor(raw.secondaryColor) ? raw.secondaryColor : def.secondaryColor,
    cuffColor: isHexColor(raw.cuffColor) ? raw.cuffColor : def.cuffColor,
    suitFinish: isSuitFinish(raw.suitFinish) ? raw.suitFinish : def.suitFinish,
    seamDetails: typeof raw.seamDetails === 'boolean' ? raw.seamDetails : def.seamDetails,
    skinTone: isHexColor(raw.skinTone) ? raw.skinTone : def.skinTone,
    eyeColor: isHexColor(raw.eyeColor) ? raw.eyeColor : def.eyeColor,
    hairStyle:
      typeof raw.hairStyle === 'string' && VALID_HAIR_STYLES.has(raw.hairStyle)
        ? (raw.hairStyle as HairStyle)
        : def.hairStyle,
    hairColor: isHexColor(raw.hairColor) ? raw.hairColor : def.hairColor,
    showHair: typeof raw.showHair === 'boolean' ? raw.showHair : def.showHair,
    showOrigHairClip:
      typeof raw.showOrigHairClip === 'boolean' ? raw.showOrigHairClip : def.showOrigHairClip,
    clipAccentColor: isHexColor(raw.clipAccentColor) ? raw.clipAccentColor : def.clipAccentColor,
    hairSlots: {
      hairLeft: pickClip('hairLeft'),
      hairRight: pickClip('hairRight'),
      hairTop: pickClip('hairTop'),
    },
    helmetMode:
      typeof raw.helmetMode === 'string' && VALID_HELMET_MODES.has(raw.helmetMode)
        ? (raw.helmetMode as HelmetMode)
        : def.helmetMode,
    helmetRingStyle:
      typeof raw.helmetRingStyle === 'string' && VALID_HELMET_RINGS.has(raw.helmetRingStyle)
        ? (raw.helmetRingStyle as HelmetRingStyle)
        : def.helmetRingStyle,
    helmetColor: isHexColor(raw.helmetColor) ? raw.helmetColor : def.helmetColor,
    visorTint: isHexColor(raw.visorTint) ? raw.visorTint : def.visorTint,
    helmetFinish: isHelmetFinish(raw.helmetFinish) ? raw.helmetFinish : def.helmetFinish,
    antennaStyle: isAntenna(raw.antennaStyle) ? raw.antennaStyle : def.antennaStyle,
    trimAccent: isHexColor(raw.trimAccent) ? raw.trimAccent : def.trimAccent,
    shoulderArmorStyle:
      typeof raw.shoulderArmorStyle === 'string' && VALID_SHOULDERS.has(raw.shoulderArmorStyle)
        ? (raw.shoulderArmorStyle as ShoulderArmorStyle)
        : def.shoulderArmorStyle,
    gloveStyle:
      typeof raw.gloveStyle === 'string' && VALID_GLOVES.has(raw.gloveStyle)
        ? (raw.gloveStyle as GloveStyle)
        : def.gloveStyle,
    gloveColor: isHexColor(raw.gloveColor) ? raw.gloveColor : def.gloveColor,
    kneePadStyle:
      typeof raw.kneePadStyle === 'string' && VALID_KNEEPADS.has(raw.kneePadStyle)
        ? (raw.kneePadStyle as KneePadStyle)
        : def.kneePadStyle,
    kneePadColor: isHexColor(raw.kneePadColor) ? raw.kneePadColor : def.kneePadColor,
    bootStyle:
      typeof raw.bootStyle === 'string' && VALID_BOOTS.has(raw.bootStyle)
        ? (raw.bootStyle as BootStyle)
        : def.bootStyle,
    bootColor: isHexColor(raw.bootColor) ? raw.bootColor : def.bootColor,
    soleColor: isHexColor(raw.soleColor) ? raw.soleColor : def.soleColor,
    showBackpack: typeof raw.showBackpack === 'boolean' ? raw.showBackpack : def.showBackpack,
    backpackStyle:
      typeof raw.backpackStyle === 'string' && VALID_BACKPACKS.has(raw.backpackStyle)
        ? (raw.backpackStyle as BackpackStyle)
        : def.backpackStyle,
    packColor: isHexColor(raw.packColor) ? raw.packColor : def.packColor,
    coreGlow: isHexColor(raw.coreGlow) ? raw.coreGlow : def.coreGlow,
    dimensions: {
      helmetWidth: clampNum(rawDim?.helmetWidth, 0.78, 1.32, 1.0),
      helmetHeight: clampNum(rawDim?.helmetHeight, 0.78, 1.32, 1.0),
      helmetDepth: clampNum(rawDim?.helmetDepth, 0.78, 1.32, 1.0),
      backpackWidth: clampNum(rawDim?.backpackWidth, 0.65, 1.45, 1.0),
      backpackHeight: clampNum(rawDim?.backpackHeight, 0.65, 1.45, 1.0),
      backpackDepth: clampNum(rawDim?.backpackDepth, 0.65, 1.45, 1.0),
      bootSize: clampNum(rawDim?.bootSize, 0.82, 1.32, 1.0),
      kneePadSize: clampNum(rawDim?.kneePadSize, 0.75, 1.4, 1.0),
      gloveSize: clampNum(rawDim?.gloveSize, 0.8, 1.35, 1.0),
      shoulderSize: clampNum(rawDim?.shoulderSize, 0.78, 1.38, 1.0),
      torsoWidth: clampNum(rawDim?.torsoWidth, 0.84, 1.24, 1.0),
      headScale: clampNum(rawDim?.headScale, 0.84, 1.18, 1.0),
      hairVolume: clampNum(rawDim?.hairVolume, 0.86, 1.2, 1.0),
    },
    materials: safeMats,
    equipment: {
      functionalSuit: pickSuitEq(rawEq?.functionalSuit),
      functionalHelmet: pickHelmetEq(rawEq?.functionalHelmet),
      functionalPack: pickPackEq(rawEq?.functionalPack),
    },
    sliders: {
      accentHueShift: clampNum(rawSl?.accentHueShift, -180, 180, def.sliders.accentHueShift),
      accentIntensity: clampNum(rawSl?.accentIntensity, 0.2, 1.6, def.sliders.accentIntensity),
      materialSheen: clampNum(rawSl?.materialSheen, 0, 1, def.sliders.materialSheen),
      helmetTrimWidth: clampNum(rawSl?.helmetTrimWidth, 0.75, 1.35, def.sliders.helmetTrimWidth),
      coreGlowIntensity: clampNum(rawSl?.coreGlowIntensity, 0.3, 1.8, def.sliders.coreGlowIntensity),
      domeOpacity: clampNum(rawSl?.domeOpacity, 0.08, 0.42, def.sliders.domeOpacity),
    },
    accessories: {
      moonPin: pickBool('moonPin'),
      flowerSprig: pickBool('flowerSprig'),
      scarf: pickBool('scarf'),
      helmetLights: pickBool('helmetLights'),
      constellationCap: pickBool('constellationCap'),
      visorFrame: pickBool('visorFrame'),
      missionPatch: pickBool('missionPatch'),
      nameplate: pickBool('nameplate'),
      wristDisplay: pickBool('wristDisplay'),
      wristband: pickBool('wristband'),
      shoulderEmblem: pickBool('shoulderEmblem'),
      utilityPouches: pickBool('utilityPouches'),
      decorativeCollar: pickBool('decorativeCollar'),
      satelliteArm: pickBool('satelliteArm'),
      packCharm: pickBool('packCharm'),
      packFlower: pickBool('packFlower'),
      wristCharm: pickBool('wristCharm'),
      beltCharm: pickBool('beltCharm'),
      embroideredFlower: pickBool('embroideredFlower'),
      bootCharm: pickBool('bootCharm'),
      shoulderCompanion: pickBool('shoulderCompanion'),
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

function loadSavedOutfits(): SavedOutfit[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(OUTFITS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
      .slice(0, 12)
      .map((item) => ({
        id: item.id as string,
        name: String(item.name).slice(0, 32),
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        appearance: sanitizeAppearance(item.appearance as Partial<AppearanceConfig>),
      }));
  } catch {
    return [];
  }
}

function persistSavedOutfits(list: SavedOutfit[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(OUTFITS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function pickOne<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

type Listener = () => void;

class AvatarSettingsStore {
  private config: AppearanceConfig = loadAppearance();
  private savedOutfits: SavedOutfit[] = loadSavedOutfits();
  private listeners = new Set<Listener>();

  public getSnapshot = (): AppearanceConfig => this.config;
  public getSavedOutfits = (): SavedOutfit[] => this.savedOutfits;

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    this.listeners.forEach((cb) => cb());
  }

  public update(patch: Partial<AppearanceConfig>): void {
    const next = sanitizeAppearance({
      ...this.config,
      ...patch,
      hairSlots: patch.hairSlots
        ? { ...this.config.hairSlots, ...patch.hairSlots }
        : this.config.hairSlots,
      equipment: patch.equipment
        ? { ...this.config.equipment, ...patch.equipment }
        : this.config.equipment,
      sliders: patch.sliders
        ? { ...this.config.sliders, ...patch.sliders }
        : this.config.sliders,
      dimensions: patch.dimensions
        ? { ...this.config.dimensions, ...patch.dimensions }
        : this.config.dimensions,
      materials: patch.materials
        ? mergeMaterials(this.config.materials, patch.materials)
        : this.config.materials,
      accessories: patch.accessories
        ? { ...this.config.accessories, ...patch.accessories }
        : this.config.accessories,
    });
    this.config = next;
    saveAppearance(next);
    this.emit();
  }

  public updateAccessories(patch: Partial<AppearanceAccessories>): void {
    this.update({
      presetId: 'custom',
      accessories: { ...this.config.accessories, ...patch },
    });
  }

  public updateHairSlot(slot: HairClipSlot, clipId: HairClipId): void {
    this.update({
      presetId: 'custom',
      hairSlots: { ...this.config.hairSlots, [slot]: clipId },
    });
  }

  public updateSliders(patch: Partial<AppearanceSliders>): void {
    this.update({
      presetId: 'custom',
      sliders: { ...this.config.sliders, ...patch },
    });
  }

  public updateDimensions(patch: Partial<ComponentDimensions>): void {
    this.update({
      presetId: 'custom',
      dimensions: { ...this.config.dimensions, ...patch },
    });
  }

  public updateComponentMaterial(
    key: ComponentMaterialKey,
    patch: Partial<ComponentMaterialConfig>
  ): void {
    this.update({
      presetId: 'custom',
      materials: {
        ...this.config.materials,
        [key]: { ...this.config.materials[key], ...patch },
      },
    });
  }

  /**
   * Updates an individual component's colour AND automatically raises its luminance-tint
   * strength if currently at 0, so picking any swatch or hex colour immediately shows on the GLB.
   */
  public setComponentColor(key: ComponentMaterialKey, hex: string): void {
    if (!isHexColor(hex)) return;
    const currentMat = this.config.materials[key];
    const autoTint =
      currentMat.tintStrength < 0.05
        ? key === 'face'
          ? 0.78
          : key === 'hair'
            ? 0.92
            : 0.97
        : currentMat.tintStrength;
    const colorPatch: Partial<AppearanceConfig> = {};
    switch (key) {
      case 'suit':
        colorPatch.suitColor = hex;
        colorPatch.secondaryColor = deriveHarmoniousSecondary(hex);
        break;
      case 'trim':
        colorPatch.trimAccent = hex;
        colorPatch.cuffColor = hex;
        break;
      case 'helmet':
        colorPatch.helmetColor = hex;
        break;
      case 'backpack':
        colorPatch.packColor = hex;
        break;
      case 'gloves':
        colorPatch.gloveColor = hex;
        break;
      case 'boots':
        colorPatch.bootColor = hex;
        break;
      case 'kneepads':
        colorPatch.kneePadColor = hex;
        break;
      case 'hair':
        colorPatch.hairColor = hex;
        break;
      case 'face':
        colorPatch.skinTone = hex;
        break;
    }
    this.update({
      presetId: 'custom',
      ...colorPatch,
      materials: {
        ...this.config.materials,
        [key]: { ...currentMat, tintStrength: autoTint },
      },
    });
  }

  /**
   * Resets only the requested modular component's style, dimensions, colour & PBR material
   * back to the untouched original Tripo GLB defaults (`1.0` scale, `0` tintStrength).
   */
  public resetComponent(component: ResettableComponentId): void {
    const def = getDefaultAppearance();
    const defDim = getDefaultDimensions();
    const defMat = getDefaultComponentMaterials();
    switch (component) {
      case 'character':
        this.update({
          presetId: 'custom',
          skinTone: def.skinTone,
          eyeColor: def.eyeColor,
          dimensions: { ...this.config.dimensions, headScale: defDim.headScale },
          materials: { ...this.config.materials, face: defMat.face },
        });
        break;
      case 'helmet':
        this.update({
          presetId: 'custom',
          helmetMode: def.helmetMode,
          helmetRingStyle: def.helmetRingStyle,
          helmetColor: def.helmetColor,
          visorTint: def.visorTint,
          helmetFinish: def.helmetFinish,
          antennaStyle: def.antennaStyle,
          sliders: {
            ...this.config.sliders,
            helmetTrimWidth: def.sliders.helmetTrimWidth,
            domeOpacity: def.sliders.domeOpacity,
          },
          dimensions: {
            ...this.config.dimensions,
            helmetWidth: defDim.helmetWidth,
            helmetHeight: defDim.helmetHeight,
            helmetDepth: defDim.helmetDepth,
          },
          materials: { ...this.config.materials, helmet: defMat.helmet },
          accessories: {
            ...this.config.accessories,
            visorFrame: false,
            helmetLights: false,
            constellationCap: false,
            flowerSprig: false,
          },
        });
        break;
      case 'hair':
        this.update({
          presetId: 'custom',
          showHair: def.showHair,
          showOrigHairClip: def.showOrigHairClip,
          hairColor: def.hairColor,
          dimensions: { ...this.config.dimensions, hairVolume: defDim.hairVolume },
          materials: { ...this.config.materials, hair: defMat.hair },
        });
        break;
      case 'clips':
        this.update({
          presetId: 'custom',
          showOrigHairClip: def.showOrigHairClip,
          clipAccentColor: def.clipAccentColor,
          hairSlots: getDefaultHairSlots(),
        });
        break;
      case 'suit':
        this.update({
          presetId: 'custom',
          suitStyle: def.suitStyle,
          suitColor: def.suitColor,
          secondaryColor: def.secondaryColor,
          cuffColor: def.cuffColor,
          trimAccent: def.trimAccent,
          coreGlow: def.coreGlow,
          suitFinish: def.suitFinish,
          sliders: {
            ...this.config.sliders,
            accentHueShift: 0,
            accentIntensity: 1.0,
            materialSheen: def.sliders.materialSheen,
            coreGlowIntensity: def.sliders.coreGlowIntensity,
          },
          materials: {
            ...this.config.materials,
            suit: defMat.suit,
            trim: defMat.trim,
          },
        });
        break;
      case 'torso':
        this.update({
          presetId: 'custom',
          dimensions: { ...this.config.dimensions, torsoWidth: defDim.torsoWidth },
          accessories: {
            ...this.config.accessories,
            moonPin: false,
            embroideredFlower: false,
            nameplate: false,
            decorativeCollar: false,
            scarf: false,
          },
        });
        break;
      case 'arms':
        this.update({
          presetId: 'custom',
          shoulderArmorStyle: def.shoulderArmorStyle,
          dimensions: { ...this.config.dimensions, shoulderSize: defDim.shoulderSize },
          accessories: {
            ...this.config.accessories,
            missionPatch: false,
            shoulderEmblem: false,
            wristDisplay: false,
            wristband: false,
            wristCharm: false,
          },
        });
        break;
      case 'gloves':
        this.update({
          presetId: 'custom',
          gloveStyle: def.gloveStyle,
          gloveColor: def.gloveColor,
          dimensions: { ...this.config.dimensions, gloveSize: defDim.gloveSize },
          materials: { ...this.config.materials, gloves: defMat.gloves },
        });
        break;
      case 'backpack':
        this.update({
          presetId: 'custom',
          showBackpack: def.showBackpack,
          backpackStyle: def.backpackStyle,
          packColor: def.packColor,
          dimensions: {
            ...this.config.dimensions,
            backpackWidth: defDim.backpackWidth,
            backpackHeight: defDim.backpackHeight,
            backpackDepth: defDim.backpackDepth,
          },
          materials: { ...this.config.materials, backpack: defMat.backpack },
          accessories: {
            ...this.config.accessories,
            satelliteArm: false,
            packCharm: false,
            packFlower: false,
          },
        });
        break;
      case 'waist':
        this.update({
          presetId: 'custom',
          accessories: {
            ...this.config.accessories,
            utilityPouches: false,
            beltCharm: false,
          },
        });
        break;
      case 'legs':
        this.update({
          presetId: 'custom',
          kneePadStyle: def.kneePadStyle,
          kneePadColor: def.kneePadColor,
          dimensions: { ...this.config.dimensions, kneePadSize: defDim.kneePadSize },
          materials: { ...this.config.materials, kneepads: defMat.kneepads },
        });
        break;
      case 'boots':
        this.update({
          presetId: 'custom',
          bootStyle: def.bootStyle,
          bootColor: def.bootColor,
          soleColor: def.soleColor,
          dimensions: { ...this.config.dimensions, bootSize: defDim.bootSize },
          materials: { ...this.config.materials, boots: defMat.boots },
          accessories: { ...this.config.accessories, bootCharm: false },
        });
        break;
      case 'accessories':
        this.update({
          presetId: 'custom',
          accessories: getDefaultAccessories(),
        });
        break;
    }
  }

  public updateEquipment(patch: Partial<EquipmentLoadout>): void {
    this.update({
      equipment: { ...this.config.equipment, ...patch },
    });
  }

  public applySuitStyle(styleId: SuitStyle): void {
    const found = SUIT_STYLE_CATALOG.find((s) => s.id === styleId);
    if (!found) return;
    const isOriginal = found.id === 'classic_pearl';
    const defMats = getDefaultComponentMaterials();
    const finishRough =
      found.suitFinish === 'matte'
        ? 0.84
        : found.suitFinish === 'metallic'
          ? 0.34
          : found.suitFinish === 'pearl'
            ? 0.52
            : 0.72;
    const finishMetal =
      found.suitFinish === 'metallic' ? 0.44 : found.suitFinish === 'pearl' ? 0.14 : 0.05;
    this.update({
      presetId: 'custom',
      suitStyle: found.id,
      suitColor: found.suitColor,
      secondaryColor: found.secondaryColor,
      cuffColor: found.cuffColor,
      trimAccent: found.trimAccent,
      coreGlow: found.coreGlow,
      suitFinish: found.suitFinish,
      sliders: { ...this.config.sliders, accentHueShift: 0, accentIntensity: 1.0 },
      materials: {
        ...this.config.materials,
        suit: isOriginal
          ? defMats.suit
          : {
              ...this.config.materials.suit,
              tintStrength: 0.97,
              roughness: finishRough,
              metalness: finishMetal,
            },
        trim: isOriginal
          ? defMats.trim
          : {
              ...this.config.materials.trim,
              tintStrength: 0.97,
              roughness: Math.max(0.24, finishRough - 0.18),
              metalness: Math.min(0.6, finishMetal + 0.14),
            },
      },
    });
  }

  public applyPreset(presetId: string): void {
    const found = AVATAR_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const next = sanitizeAppearance({
      ...found.config,
      hairSlots: { ...getDefaultHairSlots(), ...found.hairSlots },
      equipment: { ...getDefaultEquipment(), ...found.equipment },
      sliders: { ...getDefaultSliders(), ...found.sliders },
      dimensions: { ...getDefaultDimensions(), ...found.dimensions },
      materials: mergeMaterials(getDefaultComponentMaterials(), found.materials),
      accessories: { ...getDefaultAccessories(), ...found.accessories },
    });
    this.config = next;
    saveAppearance(next);
    this.emit();
  }

  /** Curated compatible randomization tailored for the real Tripo GLB astronaut. */
  public randomize(): void {
    const suit = pickOne(SUIT_STYLE_CATALOG);
    const leftPool = HAIR_CLIP_CATALOG.filter((c) => c.allowedSlots.includes('hairLeft'));
    const rightPool = HAIR_CLIP_CATALOG.filter((c) => c.allowedSlots.includes('hairRight'));
    const topPool = HAIR_CLIP_CATALOG.filter((c) => c.allowedSlots.includes('hairTop'));
    const helmetModes: HelmetMode[] = [
      'open_ring',
      'open_ring',
      'clear_dome',
      'rounded_explorer',
      'reinforced_eva',
      'halo_ring',
      'none',
    ];
    const helmetMode = pickOne(helmetModes);
    const showBackpack = Math.random() < 0.72;
    const isClassic = suit.id === 'classic_pearl';
    const tintHair = Math.random() < 0.45;
    const rightClip = Math.random() < 0.48 ? pickOne(rightPool).id : 'none';
    const defMats = getDefaultComponentMaterials();

    const next = sanitizeAppearance({
      presetId: 'custom',
      suitStyle: suit.id,
      suitColor: suit.suitColor,
      secondaryColor: suit.secondaryColor,
      cuffColor: suit.cuffColor,
      suitFinish: suit.suitFinish,
      seamDetails: true,
      skinTone: this.config.skinTone,
      eyeColor: this.config.eyeColor,
      hairStyle: 'wavy_long',
      hairColor: tintHair ? pickOne(HAIR_COLOR_SWATCHES) : this.config.hairColor,
      showHair: true,
      showOrigHairClip: rightClip === 'none' && Math.random() < 0.6,
      clipAccentColor: pickOne(CLIP_ACCENT_SWATCHES),
      hairSlots: {
        hairLeft: Math.random() < 0.72 ? pickOne(leftPool).id : 'none',
        hairRight: rightClip,
        hairTop: Math.random() < 0.4 ? pickOne(topPool).id : 'none',
      },
      helmetMode,
      helmetRingStyle: pickOne(HELMET_RING_CATALOG).id,
      helmetColor: suit.suitColor,
      visorTint: pickOne(VISOR_SWATCHES),
      helmetFinish: pickOne<HelmetFinish>(['satin', 'pearl', 'rose_gold']),
      antennaStyle:
        helmetMode === 'none' ? 'none' : pickOne<AntennaStyle>(['none', 'single', 'dual', 'dish']),
      trimAccent: Math.random() < 0.65 ? suit.trimAccent : pickOne(TRIM_SWATCHES),
      shoulderArmorStyle: pickOne(SHOULDER_ARMOR_STYLE_CATALOG).id,
      gloveStyle: pickOne(GLOVE_STYLE_CATALOG).id,
      gloveColor: pickOne(BOOT_GLOVE_SWATCHES),
      kneePadStyle: pickOne(KNEE_PAD_STYLE_CATALOG).id,
      kneePadColor: suit.secondaryColor,
      bootStyle: pickOne(BOOT_STYLE_CATALOG).id,
      bootColor: Math.random() < 0.55 ? suit.suitColor : pickOne(BOOT_GLOVE_SWATCHES),
      soleColor: pickOne(SOLE_SWATCHES),
      showBackpack,
      backpackStyle: pickOne(BACKPACK_STYLE_CATALOG).id,
      packColor: suit.suitColor,
      coreGlow: Math.random() < 0.6 ? suit.coreGlow : pickOne(CORE_SWATCHES),
      dimensions: getDefaultDimensions(),
      materials: mergeMaterials(defMats, {
        suit: { tintStrength: isClassic ? 0.0 : 0.97 },
        trim: { tintStrength: isClassic ? 0.0 : 0.97 },
        helmet: { tintStrength: isClassic ? 0.0 : 0.94 },
        gloves: { tintStrength: isClassic ? 0.0 : 0.96 },
        boots: { tintStrength: isClassic ? 0.0 : 0.96 },
        kneepads: { tintStrength: isClassic ? 0.0 : 0.96 },
        hair: { tintStrength: tintHair ? 0.88 : 0.0 },
        face: this.config.materials.face,
      }),
      equipment: this.config.equipment,
      sliders: {
        accentHueShift: 0,
        accentIntensity: 1.0,
        materialSheen: Number((0.25 + Math.random() * 0.5).toFixed(2)),
        helmetTrimWidth: Number((0.9 + Math.random() * 0.25).toFixed(2)),
        coreGlowIntensity: Number((0.8 + Math.random() * 0.5).toFixed(2)),
        domeOpacity: 0.18,
      },
      accessories: {
        moonPin: Math.random() < 0.4,
        flowerSprig: helmetMode !== 'none' && Math.random() < 0.28,
        scarf: Math.random() < 0.3,
        helmetLights: helmetMode !== 'none' && Math.random() < 0.28,
        constellationCap: helmetMode !== 'none' && Math.random() < 0.35,
        visorFrame: helmetMode === 'tinted_visor',
        missionPatch: Math.random() < 0.55,
        nameplate: Math.random() < 0.32,
        wristDisplay: Math.random() < 0.5,
        wristband: Math.random() < 0.38,
        shoulderEmblem: Math.random() < 0.36,
        utilityPouches: Math.random() < 0.55,
        decorativeCollar: Math.random() < 0.28,
        satelliteArm: showBackpack && Math.random() < 0.3,
        packCharm: showBackpack && Math.random() < 0.48,
        packFlower: showBackpack && Math.random() < 0.34,
        wristCharm: Math.random() < 0.32,
        beltCharm: Math.random() < 0.34,
        embroideredFlower: Math.random() < 0.32,
        bootCharm: Math.random() < 0.34,
        shoulderCompanion: Math.random() < 0.38,
      },
    });
    this.config = next;
    saveAppearance(next);
    this.emit();
  }

  public saveOutfit(name: string): SavedOutfit {
    const cleanName = name.trim().slice(0, 32) || `Outfit ${this.savedOutfits.length + 1}`;
    const entry: SavedOutfit = {
      id: `outfit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      createdAt: Date.now(),
      appearance: sanitizeAppearance(this.config),
    };
    this.savedOutfits = [entry, ...this.savedOutfits].slice(0, 12);
    persistSavedOutfits(this.savedOutfits);
    this.emit();
    return entry;
  }

  public renameOutfit(id: string, nextName: string): void {
    const clean = nextName.trim().slice(0, 32);
    if (!clean) return;
    this.savedOutfits = this.savedOutfits.map((o) => (o.id === id ? { ...o, name: clean } : o));
    persistSavedOutfits(this.savedOutfits);
    this.emit();
  }

  public duplicateOutfit(id: string): SavedOutfit | null {
    const src = this.savedOutfits.find((o) => o.id === id);
    if (!src) return null;
    const copy: SavedOutfit = {
      id: `outfit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${src.name.slice(0, 26)} Copy`,
      createdAt: Date.now(),
      appearance: sanitizeAppearance(src.appearance),
    };
    this.savedOutfits = [copy, ...this.savedOutfits].slice(0, 12);
    persistSavedOutfits(this.savedOutfits);
    this.emit();
    return copy;
  }

  public equipOutfit(id: string): boolean {
    const found = this.savedOutfits.find((o) => o.id === id);
    if (!found) return false;
    this.config = sanitizeAppearance(found.appearance);
    saveAppearance(this.config);
    this.emit();
    return true;
  }

  public deleteOutfit(id: string): void {
    this.savedOutfits = this.savedOutfits.filter((o) => o.id !== id);
    persistSavedOutfits(this.savedOutfits);
    this.emit();
  }

  public reset(): void {
    this.config = getDefaultAppearance();
    saveAppearance(this.config);
    this.emit();
  }
}

export const avatarSettings = new AvatarSettingsStore();
