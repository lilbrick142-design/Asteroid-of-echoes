import * as THREE from 'three';
import {
  AppearanceConfig,
  AttachmentPointId,
  BackpackStyle,
  BootStyle,
  FunctionalHelmetId,
  FunctionalPackId,
  FunctionalSuitId,
  GloveStyle,
  HairClipId,
  HairClipSlot,
  HairStyle,
  HelmetMode,
  HelmetRingStyle,
  KneePadStyle,
  ShoulderArmorStyle,
  SuitStyle,
} from '../types';

export interface HairClipCatalogItem {
  id: HairClipId;
  label: string;
  group: 'clip' | 'ornament' | 'special';
  description: string;
  allowedSlots: readonly HairClipSlot[];
  defaultSlot: HairClipSlot;
  glyph: string;
}

export const HAIR_CLIP_CATALOG: readonly HairClipCatalogItem[] = [
  // Hair clips (10)
  {
    id: 'crescent_moon',
    label: 'Crescent Moon',
    group: 'clip',
    description: 'Sculpted metallic moon clasp pinned near the temple.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairLeft',
    glyph: 'crescent',
  },
  {
    id: 'mini_star',
    label: 'Mini Star',
    group: 'clip',
    description: 'Delicate faceted five-point star hair clip.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairRight',
    glyph: 'star',
  },
  {
    id: 'four_point_star',
    label: 'Celestial Spark',
    group: 'clip',
    description: 'Elongated four-point compass star in satin gold.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairLeft',
    glyph: 'spark4',
  },
  {
    id: 'pearl_barrette',
    label: 'Pearl Barrette',
    group: 'clip',
    description: 'Row of three luminous moon pearls on a slim clasp.',
    allowedSlots: ['hairLeft', 'hairRight'],
    defaultSlot: 'hairLeft',
    glyph: 'pearls',
  },
  {
    id: 'gold_barrette',
    label: 'Gold Barrette',
    group: 'clip',
    description: 'Minimalist brushed bar clip with chamfered edges.',
    allowedSlots: ['hairLeft', 'hairRight'],
    defaultSlot: 'hairRight',
    glyph: 'bar',
  },
  {
    id: 'lavender_crystal',
    label: 'Lavender Crystal',
    group: 'clip',
    description: 'Faceted pale-violet quartz prism clip.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairLeft',
    glyph: 'crystal',
  },
  {
    id: 'tiny_rose',
    label: 'Tiny Rose',
    group: 'clip',
    description: 'Miniature sculpted rosebud tucked above the brow.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairRight',
    glyph: 'rose',
  },
  {
    id: 'daisy_flower',
    label: 'Daisy Clip',
    group: 'clip',
    description: 'Ivory five-petal blossom with a warm golden centre.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairLeft',
    glyph: 'flower',
  },
  {
    id: 'shooting_star',
    label: 'Shooting Star',
    group: 'clip',
    description: 'Trailing comet tail arcing behind a bright star.',
    allowedSlots: ['hairLeft', 'hairRight'],
    defaultSlot: 'hairRight',
    glyph: 'comet',
  },
  {
    id: 'twin_stars',
    label: 'Twin Stars',
    group: 'clip',
    description: 'Paired mini stars angled in soft tandem.',
    allowedSlots: ['hairLeft', 'hairRight'],
    defaultSlot: 'hairLeft',
    glyph: 'twinstar',
  },
  // Hair ornaments (8)
  {
    id: 'ribbon_bow',
    label: 'Ribbon Bow',
    group: 'ornament',
    description: 'Delicate knotted bow with short fluttering tails.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairTop',
    glyph: 'bow',
  },
  {
    id: 'satin_bow',
    label: 'Satin Bow',
    group: 'ornament',
    description: 'Full sculpted satin bow with a pearl centre bead.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairTop',
    glyph: 'satinbow',
  },
  {
    id: 'floral_hairpin',
    label: 'Floral Hairpin',
    group: 'ornament',
    description: 'Twin pressed blossoms on a fine brass hairpin.',
    allowedSlots: ['hairLeft', 'hairRight'],
    defaultSlot: 'hairLeft',
    glyph: 'florapin',
  },
  {
    id: 'pearl_hairpin',
    label: 'Pearl Hairpin',
    group: 'ornament',
    description: 'Clustered pearl droplet pinned diagonally into bangs.',
    allowedSlots: ['hairLeft', 'hairRight'],
    defaultSlot: 'hairRight',
    glyph: 'pearlpin',
  },
  {
    id: 'constellation_pin',
    label: 'Constellation Pin',
    group: 'ornament',
    description: 'Three linked star nodes tracing a tiny arc.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairLeft',
    glyph: 'constell',
  },
  {
    id: 'mini_comb',
    label: 'Decorative Comb',
    group: 'ornament',
    description: 'Curved observatory filigree comb with jewel beads.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairTop',
    glyph: 'comb',
  },
  {
    id: 'celestial_ornament',
    label: 'Orbital Halo Pin',
    group: 'ornament',
    description: 'Tiny ringed planet emblem set in metallic wire.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairTop',
    glyph: 'orbit',
  },
  {
    id: 'flower_crown',
    label: 'Mini Flower Crown',
    group: 'ornament',
    description: 'Woven botanical wreath resting gently on the crown.',
    allowedSlots: ['hairTop'],
    defaultSlot: 'hairTop',
    glyph: 'crown',
  },
  // Special accessories (3)
  {
    id: 'butterfly_clip',
    label: 'Glass Butterfly',
    group: 'special',
    description: 'Translucent iridescent butterfly wings poised in flight.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairRight',
    glyph: 'butterfly',
  },
  {
    id: 'shooting_star_ornament',
    label: 'Comet Crest',
    group: 'special',
    description: 'Layered twin-arc comet ornament with luminous core.',
    allowedSlots: ['hairLeft', 'hairRight', 'hairTop'],
    defaultSlot: 'hairTop',
    glyph: 'cometcrest',
  },
  {
    id: 'moon_star_pair',
    label: 'Moon & Star Pair',
    group: 'special',
    description: 'Crescent moon cradled beside a dangling micro-star.',
    allowedSlots: ['hairLeft', 'hairRight'],
    defaultSlot: 'hairLeft',
    glyph: 'moonstar',
  },
];

export interface SuitStyleMeta {
  id: SuitStyle;
  label: string;
  description: string;
  suitColor: string;
  secondaryColor: string;
  cuffColor: string;
  trimAccent: string;
  coreGlow: string;
  suitFinish: 'matte' | 'satin' | 'pearl' | 'metallic';
}

export const SUIT_STYLE_CATALOG: readonly SuitStyleMeta[] = [
  {
    id: 'classic_pearl',
    label: 'Classic Pearl',
    description: 'Clean porcelain-white EVA weave with icy-blue expedition trim.',
    suitColor: '#eef0f6',
    secondaryColor: '#d7e2ec',
    cuffColor: '#6cc5ea',
    trimAccent: '#6cc5ea',
    coreGlow: '#9ae4ff',
    suitFinish: 'satin',
  },
  {
    id: 'moonlight_lavender',
    label: 'Moonlight Lavender',
    description: 'Soft dusk-lilac padded fabric paired with champagne piping.',
    suitColor: '#d5cceb',
    secondaryColor: '#b7a9d9',
    cuffColor: '#9c8bc7',
    trimAccent: '#ebd7ad',
    coreGlow: '#dfd0ff',
    suitFinish: 'matte',
  },
  {
    id: 'frosted_silver',
    label: 'Frosted Silver',
    description: 'Brushed alloy micro-shell with pale starlight accent bands.',
    suitColor: '#d6dde8',
    secondaryColor: '#aeb9cc',
    cuffColor: '#8d9cb5',
    trimAccent: '#b8a9e3',
    coreGlow: '#e6f2ff',
    suitFinish: 'metallic',
  },
  {
    id: 'midnight_expedition',
    label: 'Midnight Expedition',
    description: 'Deep navy observatory weave with rose-gold ring seams.',
    suitColor: '#252947',
    secondaryColor: '#1b1f38',
    cuffColor: '#373e66',
    trimAccent: '#e2b39c',
    coreGlow: '#7fd6dc',
    suitFinish: 'satin',
  },
  {
    id: 'soft_champagne',
    label: 'Soft Champagne',
    description: 'Warm ivory-gold suit with antique brass trim and buckles.',
    suitColor: '#f2eadc',
    secondaryColor: '#e0d3bd',
    cuffColor: '#c9b493',
    trimAccent: '#d9b574',
    coreGlow: '#fbe5ab',
    suitFinish: 'pearl',
  },
  {
    id: 'muted_rose',
    label: 'Muted Rose',
    description: 'Blush ceramic panels paired with warm copper-gold joints.',
    suitColor: '#ebd9d4',
    secondaryColor: '#d7bbb4',
    cuffColor: '#c79e95',
    trimAccent: '#d99880',
    coreGlow: '#ffd4be',
    suitFinish: 'pearl',
  },
  {
    id: 'icy_blue',
    label: 'Icy Blue',
    description: 'Pale glacier fabric with crisp orbital teal instrumentation.',
    suitColor: '#dbe9f2',
    secondaryColor: '#bad2e3',
    cuffColor: '#7eb7d4',
    trimAccent: '#f0dfbd',
    coreGlow: '#9ceef5',
    suitFinish: 'satin',
  },
  {
    id: 'botanical_explorer',
    label: 'Botanical Explorer',
    description: 'Dusty conservatory sage weave tailored for greenhouse work.',
    suitColor: '#d4dfd5',
    secondaryColor: '#b3c4b6',
    cuffColor: '#7e9985',
    trimAccent: '#e0c999',
    coreGlow: '#aae6c1',
    suitFinish: 'matte',
  },
];

export interface HairStyleMeta {
  id: HairStyle;
  label: string;
  description: string;
}

export const HAIR_STYLE_CATALOG: readonly HairStyleMeta[] = [
  { id: 'wavy_long', label: 'Wavy Long', description: 'Soft face-framing bangs with flowing wavy locks (LUNA-18).' },
  { id: 'soft_bob', label: 'Soft Bob', description: 'Rounded chibi bob with neat parted fringe.' },
  { id: 'shoulder_curl', label: 'Shoulder Curls', description: 'Bouncy curled ends resting gently above the collar ring.' },
  { id: 'side_braid', label: 'Side Braid', description: 'Swept fringe with a sculpted braid draped over one shoulder.' },
  { id: 'twin_puffs', label: 'Twin Puffs', description: 'Playful double rounded buns framing the helmet ring.' },
  { id: 'high_bun', label: 'Orbital Bun', description: 'Tidy elevated topknot leaving the collar and ring clear.' },
  { id: 'pixie_crop', label: 'Starlight Crop', description: 'Short layered clumps tucked neatly inside any helmet.' },
  { id: 'none', label: 'No Hair', description: 'Clean silhouette ideal for sealed full-visor spacewalks.' },
];

export interface HelmetModeMeta {
  id: HelmetMode;
  label: string;
  description: string;
}

export const HELMET_MODE_CATALOG: readonly HelmetModeMeta[] = [
  { id: 'open_ring', label: 'Original Ring', description: 'Original sculpted icy-blue circular helmet ring keeping face & hair fully visible.' },
  { id: 'clear_dome', label: 'Clear Dome', description: 'Original helmet ring wrapped in an optically clear glass halo bubble.' },
  { id: 'rounded_explorer', label: 'Explorer Helmet', description: 'Rounded panoramic explorer shell with glowing acoustic ear-pods.' },
  { id: 'reinforced_eva', label: 'Reinforced EVA', description: 'Heavy ribbed expedition collar, brow shield & reinforced side guards.' },
  { id: 'tinted_visor', label: 'Full Visor', description: 'Sealed reflective EVA visor shell for deep-space expeditions.' },
  { id: 'halo_ring', label: 'Celestial Halo', description: 'Slender twin-rail metallic halo arc crowned with a glowing star node.' },
  { id: 'none', label: 'No Helmet', description: 'Helmet ring stowed away; full sculpted hair & collar remain open.' },
];

export interface HelmetRingMeta {
  id: HelmetRingStyle;
  label: string;
  description: string;
}

export const HELMET_RING_CATALOG: readonly HelmetRingMeta[] = [
  { id: 'classic_ring', label: 'Classic Halo', description: 'Smooth contoured ring with twin glowing comms ear-pods.' },
  { id: 'engraved_halo', label: 'Engraved Band', description: 'Recessed metallic trim segments spaced around the arch.' },
  { id: 'celestial_arc', label: 'Celestial Crest', description: 'Slim twin-rail halo crowned with a micro star node.' },
  { id: 'twin_pod', label: 'Acoustic Pods', description: 'Reinforced dual-chamber headset ear mounts.' },
];

export interface BackpackStyleMeta {
  id: BackpackStyle;
  label: string;
  description: string;
}

export const BACKPACK_STYLE_CATALOG: readonly BackpackStyleMeta[] = [
  { id: 'classic', label: 'Classic Explorer', description: 'Compact rounded pack with luminous icy status window.' },
  { id: 'minimal', label: 'Minimal Pack', description: 'Low-profile contoured shell for a clean chibi silhouette.' },
  { id: 'rounded_utility', label: 'Utility Pod', description: 'Twin curved oxygen cells with soft bumper framing.' },
  { id: 'celestial', label: 'Celestial Pack', description: 'Crescent-framed astrolabe module with starlight core.' },
  { id: 'observatory', label: 'Observatory Brass', description: 'Tapered ribbed instrument case with compass jewel.' },
  { id: 'botanical', label: 'Botanical Dome', description: 'Mini terrarium capsule carrying a living glowing sprout.' },
];

export interface BootStyleMeta {
  id: BootStyle;
  label: string;
  description: string;
}

export const BOOT_STYLE_CATALOG: readonly BootStyleMeta[] = [
  { id: 'standard_cuff', label: 'Original Boots', description: 'Sculpted Tripo padded EVA boots with icy-blue sole rims.' },
  { id: 'lunar_padded', label: 'Lunar Padded', description: 'Added quilted thermal ankle collars for high-altitude walks.' },
  { id: 'celestial_trim', label: 'Starlight Straps', description: 'Metallic instep buckles paired with luminous side pips.' },
  { id: 'botanical_lace', label: 'Field Explorer', description: 'Warm leather ankle cuffs tailored for conservatory trails.' },
];

export const KNEE_PAD_STYLE_CATALOG: readonly { id: KneePadStyle; label: string; description: string }[] = [
  { id: 'original', label: 'Original Pads', description: 'Sculpted Tripo rounded knee pads & rear slate straps.' },
  { id: 'reinforced', label: 'Reinforced Guard', description: 'Beveled EVA knee plates mounted over the sculpted pads.' },
  { id: 'celestial', label: 'Hex Crest', description: 'Champagne hexagonal knee emblems with glowing center gems.' },
  { id: 'botanical', label: 'Leaf Shield', description: 'Soft contoured botanical knee guards in conservatory sage.' },
];

export const SHOULDER_ARMOR_STYLE_CATALOG: readonly { id: ShoulderArmorStyle; label: string; description: string }[] = [
  { id: 'original', label: 'Original Suit', description: 'Clean sculpted Tripo shoulders with painted round emblems.' },
  { id: 'explorer_pads', label: 'Explorer Pauldrons', description: 'Curved protective EVA shoulder caps with satin finish.' },
  { id: 'celestial_fins', label: 'Starlight Fins', description: 'Swept metallic mini-wings with luminous core studs.' },
  { id: 'botanical_leaf', label: 'Botanical Leaves', description: 'Layered sculpted sage leaf epaulettes.' },
];

export const GLOVE_STYLE_CATALOG: readonly { id: GloveStyle; label: string; description: string }[] = [
  { id: 'original', label: 'Original Gloves', description: 'Sculpted five-finger astronaut gloves from the base GLB.' },
  { id: 'cuffed_eva', label: 'Thermal Cuffs', description: 'Plush reinforced wrist cuffs framing the original gloves.' },
  { id: 'starlight_gauntlet', label: 'Starlight Trim', description: 'Metallic wrist rings set with tiny glowing accent gems.' },
];

export const FUNCTIONAL_SUIT_MODULES: readonly { id: FunctionalSuitId; label: string; role: string }[] = [
  { id: 'eva_mk1', label: 'EVA Mk-I Frame', role: 'Standard lunar pressurisation' },
  { id: 'lunar_thermal', label: 'Thermal Weave', role: 'Deep-crater temperature balance' },
  { id: 'botanical_env', label: 'Bio-Shelter Suit', role: 'Spore-safe greenhouse rating' },
];

export const FUNCTIONAL_HELMET_MODULES: readonly { id: FunctionalHelmetId; label: string; role: string }[] = [
  { id: 'ring_atmos', label: 'Atmos Halo Field', role: 'Open-face micro-atmosphere projector' },
  { id: 'bubble_seal', label: 'Clear Seal Unit', role: 'Optically clear pressure dome' },
  { id: 'deep_visor', label: 'Solar Visor Rig', role: 'High-glare starlight attenuation' },
];

export const FUNCTIONAL_PACK_MODULES: readonly { id: FunctionalPackId; label: string; role: string }[] = [
  { id: 'life_support_o2', label: 'O₂ Reserve Core', role: 'Primary breathable air regulator' },
  { id: 'echo_relay', label: 'Echo Signal Relay', role: 'Amplifies recovered memory chords' },
  { id: 'bio_canister', label: 'Specimen Capsule', role: 'Preserves fragile lunar seedlings' },
];

export interface AnchorTransform {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
}

/**
 * Modular data-driven attachment point coordinates for hair accessories per hairstyle.
 * Keeps every clip seated snugly against actual hair clumps with zero floating/clipping.
 */
export const HAIR_ANCHOR_OFFSETS: Record<
  HairStyle,
  { hair_left: AnchorTransform; hair_right: AnchorTransform; hair_top: AnchorTransform }
> = {
  wavy_long: {
    hair_left: { pos: [-0.255, 0.445, 0.305], rot: [-0.24, -0.58, 0.34], scale: 1.0 },
    hair_right: { pos: [0.255, 0.445, 0.305], rot: [-0.24, 0.58, -0.34], scale: 1.0 },
    hair_top: { pos: [0, 0.675, 0.06], rot: [-0.12, 0, 0], scale: 1.02 },
  },
  soft_bob: {
    hair_left: { pos: [-0.25, 0.445, 0.312], rot: [-0.22, -0.56, 0.3], scale: 1.0 },
    hair_right: { pos: [0.25, 0.445, 0.312], rot: [-0.22, 0.56, -0.3], scale: 1.0 },
    hair_top: { pos: [0, 0.672, 0.065], rot: [-0.1, 0, 0], scale: 1.0 },
  },
  shoulder_curl: {
    hair_left: { pos: [-0.26, 0.44, 0.308], rot: [-0.22, -0.58, 0.34], scale: 1.0 },
    hair_right: { pos: [0.26, 0.44, 0.308], rot: [-0.22, 0.58, -0.34], scale: 1.0 },
    hair_top: { pos: [0, 0.675, 0.055], rot: [-0.1, 0, 0], scale: 1.02 },
  },
  side_braid: {
    hair_left: { pos: [-0.252, 0.442, 0.31], rot: [-0.22, -0.58, 0.32], scale: 1.0 },
    hair_right: { pos: [0.258, 0.445, 0.304], rot: [-0.22, 0.58, -0.34], scale: 1.0 },
    hair_top: { pos: [0, 0.672, 0.06], rot: [-0.12, 0, 0], scale: 1.0 },
  },
  twin_puffs: {
    hair_left: { pos: [-0.248, 0.448, 0.306], rot: [-0.24, -0.55, 0.32], scale: 0.96 },
    hair_right: { pos: [0.248, 0.448, 0.306], rot: [-0.24, 0.55, -0.32], scale: 0.96 },
    hair_top: { pos: [0, 0.668, 0.075], rot: [-0.14, 0, 0], scale: 0.92 },
  },
  high_bun: {
    hair_left: { pos: [-0.246, 0.44, 0.312], rot: [-0.2, -0.56, 0.3], scale: 0.98 },
    hair_right: { pos: [0.246, 0.44, 0.312], rot: [-0.2, 0.56, -0.3], scale: 0.98 },
    hair_top: { pos: [0, 0.66, 0.165], rot: [-0.36, 0, 0], scale: 0.94 },
  },
  pixie_crop: {
    hair_left: { pos: [-0.24, 0.445, 0.305], rot: [-0.22, -0.54, 0.28], scale: 0.95 },
    hair_right: { pos: [0.24, 0.445, 0.305], rot: [-0.22, 0.54, -0.28], scale: 0.95 },
    hair_top: { pos: [0, 0.662, 0.065], rot: [-0.12, 0, 0], scale: 0.96 },
  },
  none: {
    hair_left: { pos: [-0.22, 0.43, 0.29], rot: [-0.2, -0.5, 0.25], scale: 0.9 },
    hair_right: { pos: [0.22, 0.43, 0.29], rot: [-0.2, 0.5, -0.25], scale: 0.9 },
    hair_top: { pos: [0, 0.65, 0.04], rot: [0, 0, 0], scale: 0.9 },
  },
};

export const ATTACHMENT_POINT_LABELS: Record<AttachmentPointId, string> = {
  hair_left: 'Hair Left',
  hair_right: 'Hair Right',
  hair_top: 'Hair Crown',
  helmet_left: 'Helmet Left',
  helmet_right: 'Helmet Right',
  helmet_front: 'Helmet Front',
  chest: 'Chest',
  shoulder_left: 'Left Shoulder',
  shoulder_right: 'Right Shoulder',
  wrist_left: 'Left Wrist',
  wrist_right: 'Right Wrist',
  waist: 'Waist Belt',
  backpack: 'Backpack',
  boot_left: 'Left Boot',
  boot_right: 'Right Boot',
};

export interface CompatibilityNotice {
  id: string;
  severity: 'info' | 'warning';
  message: string;
  fixLabel?: string;
  fixPatch?: Partial<AppearanceConfig>;
}

/**
 * Evaluates current appearance configuration and explains any visibility/compatibility
 * interactions without silently unequipping the player's chosen items.
 */
export function evaluateAppearanceCompatibility(cfg: AppearanceConfig): CompatibilityNotice[] {
  const notices: CompatibilityNotice[] = [];
  const hasAnyClip =
    cfg.hairSlots.hairLeft !== 'none' ||
    cfg.hairSlots.hairRight !== 'none' ||
    cfg.hairSlots.hairTop !== 'none';

  if (cfg.helmetMode === 'tinted_visor' && (cfg.showHair || hasAnyClip)) {
    notices.push({
      id: 'visor_hides_hair',
      severity: 'info',
      message:
        'Full Visor keeps your hairstyle and hair clips saved safely inside while concealing them externally.',
      fixLabel: 'Switch to Clear Dome',
      fixPatch: { presetId: 'custom', helmetMode: 'clear_dome' },
    });
  }

  if (!cfg.showHair && hasAnyClip && cfg.helmetMode !== 'tinted_visor') {
    notices.push({
      id: 'clips_need_hair',
      severity: 'warning',
      message: 'Hair clips are hidden while hair is turned off so they never float away from the head.',
      fixLabel: 'Show Hair',
      fixPatch: {
        presetId: 'custom',
        showHair: true,
      },
    });
  }

  if (
    cfg.helmetMode === 'none' &&
    (cfg.accessories.helmetLights || cfg.accessories.visorFrame || cfg.accessories.constellationCap || cfg.antennaStyle !== 'none')
  ) {
    notices.push({
      id: 'collar_only_mounts',
      severity: 'info',
      message: 'Helmet antennas & ring mounts are stowed while No Helmet is selected.',
      fixLabel: 'Restore Original Ring',
      fixPatch: { presetId: 'custom', helmetMode: 'open_ring' },
    });
  }

  if (
    cfg.showOrigHairClip &&
    cfg.hairSlots.hairRight !== 'none' &&
    cfg.showHair &&
    cfg.helmetMode !== 'tinted_visor'
  ) {
    notices.push({
      id: 'orig_clip_overlap',
      severity: 'info',
      message: 'The original white clip sits on the right brow beside your custom Right hair clip.',
      fixLabel: 'Hide Original Clip',
      fixPatch: { presetId: 'custom', showOrigHairClip: false },
    });
  }

  if (
    !cfg.showBackpack &&
    (cfg.accessories.satelliteArm || cfg.accessories.packCharm || cfg.accessories.packFlower)
  ) {
    notices.push({
      id: 'pack_attachments_hidden',
      severity: 'info',
      message: 'Backpack attachments are stowed until a modular backpack is enabled.',
      fixLabel: 'Show Backpack',
      fixPatch: { presetId: 'custom', showBackpack: true },
    });
  }

  if (
    cfg.hairSlots.hairTop === 'flower_crown' &&
    cfg.hairStyle === 'high_bun' &&
    cfg.helmetMode !== 'tinted_visor' &&
    cfg.showHair
  ) {
    notices.push({
      id: 'crown_on_bun',
      severity: 'info',
      message: 'Mini Flower Crown sits forward around the brow so it clears the Orbital Bun cleanly.',
    });
  }

  if (
    cfg.hairStyle === 'twin_puffs' &&
    cfg.helmetMode === 'clear_dome' &&
    cfg.showHair
  ) {
    notices.push({
      id: 'puffs_clear_dome',
      severity: 'info',
      message: 'Clear Dome expands slightly to cradle Twin Puffs without clipping.',
    });
  }

  return notices;
}

const _hsl = { h: 0, s: 0, l: 0 };
const _colorScratch = new THREE.Color();

/**
 * Applies continuous fine-adjustment hue shift (degrees) and saturation/intensity multiplier
 * to a hex colour string, returning a CSS hex string.
 */
export function applyHueAndIntensity(
  baseHex: string,
  hueShiftDeg: number,
  intensity: number
): string {
  _colorScratch.set(baseHex);
  _colorScratch.getHSL(_hsl);
  const nextH = (((_hsl.h + hueShiftDeg / 360) % 1) + 1) % 1;
  const nextS = THREE.MathUtils.clamp(_hsl.s * THREE.MathUtils.clamp(intensity, 0.1, 1.8), 0, 1);
  const nextL = THREE.MathUtils.clamp(
    _hsl.l * (0.92 + 0.08 * THREE.MathUtils.clamp(intensity, 0.2, 1.6)),
    0.1,
    0.95
  );
  _colorScratch.setHSL(nextH, nextS, nextL);
  return `#${_colorScratch.getHexString()}`;
}

export interface ClipSharedMaterials {
  metalMat: THREE.Material;
  accentMat: THREE.Material;
  pearlMat: THREE.Material;
  petalMat: THREE.Material;
  leafMat: THREE.Material;
  crystalMat: THREE.Material;
  ribbonMat: THREE.Material;
  glowMat: THREE.Material;
  wingMat: THREE.Material;
}

/**
 * Builds clean, stylized, game-ready 3D geometry for any of the 21 hair clips & ornaments.
 * Local space faces +Z outward from the hair surface, with origin seated on the hair clump.
 */
export function buildHairClipMesh(
  id: HairClipId,
  mats: ClipSharedMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  g.name = `hair_clip_${id}`;
  if (id === 'none') return g;

  // Small subtle flat hairpin backing so side clips feel mounted, not floating
  const addClaspBase = (w = 0.072) => {
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.011, 0.01)), mats.metalMat);
    base.position.z = 0.004;
    g.add(base);
  };

  switch (id) {
    case 'crescent_moon': {
      const moon = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.036, 0.011, 8, 18, Math.PI * 1.38)),
        mats.accentMat
      );
      moon.rotation.z = 0.65;
      moon.position.z = 0.012;
      g.add(moon);
      const dot = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.01, 0)), mats.glowMat);
      dot.position.set(0.016, 0.008, 0.016);
      g.add(dot);
      break;
    }
    case 'mini_star': {
      addClaspBase(0.056);
      const cone = trackGeo(new THREE.ConeGeometry(0.012, 0.032, 4));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const ray = new THREE.Mesh(cone, mats.accentMat);
        ray.position.set(Math.sin(a) * 0.015, Math.cos(a) * 0.015, 0.014);
        ray.rotation.z = -a;
        g.add(ray);
      }
      const center = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.014, 8, 8)), mats.glowMat);
      center.position.z = 0.016;
      g.add(center);
      break;
    }
    case 'four_point_star': {
      const tall = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.042, 0)), mats.accentMat);
      tall.scale.set(0.32, 1.05, 0.25);
      tall.position.z = 0.014;
      g.add(tall);
      const wide = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.036, 0)), mats.accentMat);
      wide.scale.set(1.0, 0.3, 0.25);
      wide.position.z = 0.014;
      g.add(wide);
      const gem = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.011, 8, 8)), mats.glowMat);
      gem.position.z = 0.022;
      g.add(gem);
      break;
    }
    case 'pearl_barrette': {
      addClaspBase(0.095);
      const pGeo = trackGeo(new THREE.SphereGeometry(0.016, 10, 8));
      for (let i = -1; i <= 1; i++) {
        const pearl = new THREE.Mesh(pGeo, mats.pearlMat);
        pearl.position.set(i * 0.03, 0, 0.016);
        pearl.scale.setScalar(i === 0 ? 1.15 : 0.92);
        g.add(pearl);
      }
      break;
    }
    case 'gold_barrette': {
      const bar = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.012, 0.082, 5, 10)), mats.accentMat);
      bar.rotation.z = Math.PI / 2;
      bar.scale.set(1, 1, 0.55);
      bar.position.z = 0.012;
      g.add(bar);
      const inlay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.006, 0.005)), mats.pearlMat);
      inlay.position.z = 0.018;
      g.add(inlay);
      break;
    }
    case 'lavender_crystal': {
      addClaspBase(0.068);
      const mainC = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.028, 0)), mats.crystalMat);
      mainC.scale.set(0.68, 1.35, 0.62);
      mainC.rotation.z = 0.22;
      mainC.position.set(0, 0.005, 0.018);
      g.add(mainC);
      const sideC = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.018, 0)), mats.crystalMat);
      sideC.scale.set(0.65, 1.2, 0.6);
      sideC.rotation.z = -0.45;
      sideC.position.set(0.022, -0.006, 0.015);
      g.add(sideC);
      break;
    }
    case 'tiny_rose': {
      const leafGeo = trackGeo(new THREE.SphereGeometry(0.02, 7, 5));
      for (const s of [-1, 1]) {
        const lf = new THREE.Mesh(leafGeo, mats.leafMat);
        lf.scale.set(1.4, 0.55, 0.28);
        lf.position.set(s * 0.032, -0.012, 0.008);
        lf.rotation.z = s * -0.4;
        g.add(lf);
      }
      const pGeo = trackGeo(new THREE.SphereGeometry(0.017, 8, 6));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(pGeo, mats.petalMat);
        p.scale.set(1.05, 1.0, 0.55);
        p.position.set(Math.cos(a) * 0.019, Math.sin(a) * 0.019, 0.016);
        g.add(p);
      }
      const bud = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.016, 0)), mats.petalMat);
      bud.position.z = 0.024;
      g.add(bud);
      break;
    }
    case 'daisy_flower': {
      const pGeo = trackGeo(new THREE.SphereGeometry(0.019, 8, 6));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        const petal = new THREE.Mesh(pGeo, mats.pearlMat);
        petal.scale.set(0.95, 1.28, 0.38);
        petal.position.set(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0.014);
        petal.rotation.z = a - Math.PI / 2;
        g.add(petal);
      }
      const core = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.016, 10, 8)), mats.accentMat);
      core.scale.set(1, 1, 0.65);
      core.position.z = 0.02;
      g.add(core);
      break;
    }
    case 'shooting_star': {
      const star = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.026, 0)), mats.glowMat);
      star.scale.set(1, 1, 0.38);
      star.position.set(0.032, 0.006, 0.016);
      g.add(star);
      const tail = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.068, 0.007, 6, 14, 1.15)),
        mats.accentMat
      );
      tail.position.set(-0.012, -0.052, 0.012);
      tail.rotation.z = 0.95;
      g.add(tail);
      const tail2 = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.056, 0.0045, 6, 12, 0.95)),
        mats.pearlMat
      );
      tail2.position.set(-0.012, -0.048, 0.014);
      tail2.rotation.z = 1.05;
      g.add(tail2);
      break;
    }
    case 'twin_stars': {
      addClaspBase(0.088);
      const sGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
      const s1 = new THREE.Mesh(sGeo, mats.accentMat);
      s1.scale.set(0.9, 1.1, 0.35);
      s1.position.set(-0.024, 0.008, 0.016);
      s1.rotation.z = 0.25;
      g.add(s1);
      const s2 = new THREE.Mesh(sGeo, mats.glowMat);
      s2.scale.set(0.68, 0.85, 0.32);
      s2.position.set(0.026, -0.006, 0.016);
      s2.rotation.z = -0.35;
      g.add(s2);
      break;
    }
    case 'ribbon_bow': {
      const loopGeo = trackGeo(new THREE.ConeGeometry(0.026, 0.056, 6));
      for (const s of [-1, 1]) {
        const loop = new THREE.Mesh(loopGeo, mats.ribbonMat);
        loop.scale.set(1.0, 1.0, 0.42);
        loop.position.set(s * 0.032, 0.005, 0.016);
        loop.rotation.z = s * (Math.PI * 0.48);
        g.add(loop);
        const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.052, 0.006)), mats.ribbonMat);
        tail.position.set(s * 0.02, -0.03, 0.012);
        tail.rotation.z = s * 0.36;
        g.add(tail);
      }
      const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.015, 8, 8)), mats.accentMat);
      knot.position.z = 0.022;
      g.add(knot);
      break;
    }
    case 'satin_bow': {
      const wingGeo = trackGeo(new THREE.SphereGeometry(0.034, 12, 8));
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(wingGeo, mats.ribbonMat);
        w.scale.set(1.25, 0.82, 0.44);
        w.position.set(s * 0.04, 0.006, 0.02);
        w.rotation.z = s * -0.18;
        g.add(w);
        const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.058, 0.008)), mats.ribbonMat);
        tail.position.set(s * 0.024, -0.034, 0.013);
        tail.rotation.z = s * 0.28;
        g.add(tail);
      }
      const pearl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 10, 8)), mats.pearlMat);
      pearl.position.z = 0.028;
      g.add(pearl);
      break;
    }
    case 'floral_hairpin': {
      addClaspBase(0.105);
      const pGeo = trackGeo(new THREE.SphereGeometry(0.013, 7, 5));
      for (const ox of [-0.028, 0.026]) {
        const oy = ox < 0 ? 0.006 : -0.005;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const pt = new THREE.Mesh(pGeo, ox < 0 ? mats.petalMat : mats.pearlMat);
          pt.scale.set(1, 1.1, 0.38);
          pt.position.set(ox + Math.cos(a) * 0.017, oy + Math.sin(a) * 0.017, 0.015);
          g.add(pt);
        }
        const c = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.009, 6, 6)), mats.accentMat);
        c.position.set(ox, oy, 0.02);
        g.add(c);
      }
      break;
    }
    case 'pearl_hairpin': {
      const pin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.004, 0.003, 0.11, 6)), mats.accentMat);
      pin.rotation.z = Math.PI * 0.42;
      pin.position.z = 0.011;
      g.add(pin);
      const pts: Array<[number, number, number]> = [
        [0.034, 0.014, 0.017],
        [0.018, 0.024, 0.012],
        [0.044, -0.004, 0.012],
      ];
      for (const [px, py, r] of pts) {
        const bead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(r, 9, 8)), mats.pearlMat);
        bead.position.set(px, py, 0.018);
        g.add(bead);
      }
      break;
    }
    case 'constellation_pin': {
      const n1 = new THREE.Vector3(-0.042, -0.012, 0.015);
      const n2 = new THREE.Vector3(0.0, 0.018, 0.018);
      const n3 = new THREE.Vector3(0.042, -0.006, 0.015);
      const wire1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.003, 0.003, 0.052, 5)), mats.accentMat);
      wire1.position.copy(n1).lerp(n2, 0.5);
      wire1.rotation.z = -0.95;
      g.add(wire1);
      const wire2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.003, 0.003, 0.048, 5)), mats.accentMat);
      wire2.position.copy(n2).lerp(n3, 0.5);
      wire2.rotation.z = 1.08;
      g.add(wire2);
      for (const [idx, n] of [n1, n2, n3].entries()) {
        const star = new THREE.Mesh(
          trackGeo(new THREE.OctahedronGeometry(idx === 1 ? 0.018 : 0.013, 0)),
          mats.glowMat
        );
        star.position.copy(n);
        g.add(star);
      }
      break;
    }
    case 'mini_comb': {
      const arch = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.056, 0.009, 8, 18, Math.PI * 0.72)),
        mats.accentMat
      );
      arch.rotation.z = Math.PI * 0.14;
      arch.position.set(0, -0.028, 0.014);
      g.add(arch);
      for (let i = -2; i <= 2; i++) {
        const a = Math.PI * 0.5 + i * 0.28;
        const bead = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(i === 0 ? 0.014 : 0.01, 8, 6)),
          i === 0 ? mats.crystalMat : mats.pearlMat
        );
        bead.position.set(Math.cos(a) * 0.062, -0.028 + Math.sin(a) * 0.062, 0.018);
        g.add(bead);
      }
      break;
    }
    case 'celestial_ornament': {
      const planet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 12, 10)), mats.crystalMat);
      planet.position.z = 0.022;
      g.add(planet);
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.044, 0.0055, 6, 20)), mats.accentMat);
      ring.rotation.set(1.18, 0.35, -0.35);
      ring.position.z = 0.022;
      g.add(ring);
      break;
    }
    case 'flower_crown': {
      // Wreath wraps softly around upper crown (intended for hairTop slot)
      const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.245, 0.013, 8, 28)), mats.leafMat);
      band.rotation.x = Math.PI / 2 + 0.12;
      band.position.set(0, -0.095, -0.02);
      g.add(band);
      const blossomGeo = trackGeo(new THREE.DodecahedronGeometry(0.028, 0));
      const leafGeo = trackGeo(new THREE.SphereGeometry(0.022, 6, 5));
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.2;
        const bx = Math.sin(a) * 0.252;
        const bz = Math.cos(a) * 0.252 - 0.02;
        const by = -0.088 - Math.cos(a) * 0.028;
        const fl = new THREE.Mesh(
          blossomGeo,
          i % 3 === 0 ? mats.pearlMat : i % 3 === 1 ? mats.petalMat : mats.accentMat
        );
        fl.scale.set(1, 0.72, 1);
        fl.position.set(bx, by, bz);
        g.add(fl);
        const lf = new THREE.Mesh(leafGeo, mats.leafMat);
        lf.scale.set(1.4, 0.35, 0.7);
        lf.position.set(Math.sin(a + 0.32) * 0.258, by - 0.008, Math.cos(a + 0.32) * 0.258 - 0.02);
        lf.rotation.y = a;
        g.add(lf);
      }
      break;
    }
    case 'butterfly_clip': {
      const body = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.006, 0.036, 4, 6)), mats.accentMat);
      body.position.z = 0.018;
      g.add(body);
      const upperGeo = trackGeo(new THREE.SphereGeometry(0.028, 10, 8));
      const lowerGeo = trackGeo(new THREE.SphereGeometry(0.019, 8, 6));
      for (const s of [-1, 1]) {
        const uw = new THREE.Mesh(upperGeo, mats.wingMat);
        uw.scale.set(1.2, 0.88, 0.14);
        uw.position.set(s * 0.031, 0.014, 0.028);
        uw.rotation.set(-0.15, -s * 0.42, s * 0.28);
        g.add(uw);
        const lw = new THREE.Mesh(lowerGeo, mats.wingMat);
        lw.scale.set(1.05, 0.92, 0.14);
        lw.position.set(s * 0.024, -0.016, 0.024);
        lw.rotation.set(0.1, -s * 0.38, -s * 0.25);
        g.add(lw);
      }
      break;
    }
    case 'shooting_star_ornament': {
      const arcA = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.074, 0.008, 7, 16, Math.PI * 0.62)),
        mats.accentMat
      );
      arcA.position.set(-0.008, -0.045, 0.016);
      arcA.rotation.z = 0.42;
      g.add(arcA);
      const arcB = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.058, 0.005, 6, 14, Math.PI * 0.54)),
        mats.crystalMat
      );
      arcB.position.set(-0.008, -0.042, 0.02);
      arcB.rotation.z = 0.56;
      g.add(arcB);
      const crest = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.03, 0)), mats.glowMat);
      crest.scale.set(0.7, 1.15, 0.4);
      crest.position.set(0.044, 0.016, 0.022);
      crest.rotation.z = -0.35;
      g.add(crest);
      break;
    }
    case 'moon_star_pair': {
      const moon = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.032, 0.01, 8, 16, Math.PI * 1.38)),
        mats.accentMat
      );
      moon.position.set(-0.018, 0.006, 0.015);
      moon.rotation.z = 0.65;
      g.add(moon);
      const link = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0025, 0.0025, 0.028, 4)), mats.accentMat);
      link.position.set(0.024, -0.002, 0.014);
      g.add(link);
      const star = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.017, 0)), mats.glowMat);
      star.scale.set(0.9, 1.1, 0.36);
      star.position.set(0.024, -0.022, 0.018);
      g.add(star);
      break;
    }
  }

  return g;
}
