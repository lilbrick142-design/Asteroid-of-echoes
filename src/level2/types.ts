export type VerdantHavenState =
  | 'locked'
  | 'pathway_activating'
  | 'pathway_available'
  | 'traveling_to_haven'
  | 'haven_arrived'
  | 'greenhouse_entered'
  | 'system_initialized'
  | 'seedling_collection_available'
  | 'seedling_collected'
  | 'planting_available'
  | 'seedling_planted'
  | 'watering_available'
  | 'watering_in_progress'
  | 'watering_completed'
  | 'flower_blooming'
  | 'flower_bloomed'
  | 'flower_interaction_available'
  | 'letter_revealing'
  | 'letter_opening'
  | 'letter_reading'
  | 'letter_closing'
  | 'replanting_available'
  | 'flower_being_carried'
  | 'flower_replanted'
  | 'level_completed';

export type FirstPersonHandAction =
  | 'idle'
  | 'reach_seedling'
  | 'carry_seedling'
  | 'plant_seedling'
  | 'reach_watering_can'
  | 'carry_watering_can'
  | 'pour_water'
  | 'touch_flower'
  | 'receive_letter'
  | 'fold_letter'
  | 'carry_hero_flower'
  | 'replant_flower'
  | 'hold_journal'
  | 'operate_panel';

export type PlantSpeciesId =
  | 'pink_rose'
  | 'ivory_blossom'
  | 'lavender_bell'
  | 'peach_golden'
  | 'leafy_ornamental';

export type MemoryTriggerContext =
  | 'collect_seedling'
  | 'plant_flower'
  | 'water_plant'
  | 'touch_petal'
  | 'inspect_plant'
  | 'equipment'
  | 'observation_window'
  | 'idle_garden'
  | 'garden_entered'
  | 'letter_passage';

export interface MemoryFragment {
  id: string;
  triggers: MemoryTriggerContext[];
  weight: number;
  duration: number;
  mood: 'warm' | 'gentle' | 'nostalgic' | 'melancholic';
  speaker: string;
  text: string;
  visualHint: string;
  visualPreset?: string;
  letterKeywords?: string[];
}

export interface GreenhouseStepInstruction {
  header: string;
  lines: string[];
}

export interface GreenhouseInstructionsConfig {
  systemTitle: string;
  steps: Record<string, GreenhouseStepInstruction>;
}

export interface BotanicalJournalEntry {
  id: PlantSpeciesId;
  commonName: string;
  latinName: string;
  colorHex: string;
  discovered: boolean;
  planted: boolean;
  watered: boolean;
  matured: boolean;
  replanted?: boolean;
  growthStage: number; // 0..1
  description: string;
  careNote: string;
}

export interface EnvironmentStatus {
  temperatureC: number;
  humidityPct: number;
  ventilationOn: boolean;
  growLightLevel: number; // 0.4..1.3
  reservoirPct: number; // 0..100
  condensationLevel: number; // 0..1
}

export interface ActiveMemoryDisplay {
  id: string;
  speaker: string;
  text: string;
  mood: 'warm' | 'gentle' | 'nostalgic' | 'melancholic';
  visualPreset?: string;
  visualHint?: string;
  alpha: number;
}

export interface VerdantHavenUiSnapshot {
  state: VerdantHavenState;
  isUnlocked: boolean;
  isOnPathway: boolean;
  isOnHavenExterior: boolean;
  isInsideGreenhouse: boolean;
  isFirstPerson: boolean;
  isPointerLocked: boolean;
  promptText: string | null;
  promptSubtext: string | null;
  promptKey: string | null;
  secondaryPromptText: string | null;
  secondaryPromptKey: string | null;
  canHoldPour: boolean;
  wateringProgress: number; // 0..1
  bloomProgress: number; // 0..1
  discoveryBannerVisible: boolean;
  machineHeader: string;
  machineLines: string[];
  stepIndex: number; // 0..5
  letterLoadError: string | null;
  letterPage: number;
  letterTotalPages: number;
  isReadingLetter: boolean;
  isRestingAtWindow: boolean;
  isJournalOpen: boolean;
  journalPage: number;
  journalEntries: BotanicalJournalEntry[];
  selectedSpeciesId: PlantSpeciesId;
  environment: EnvironmentStatus;
  robotStatusText: string;
  activeMemory: ActiveMemoryDisplay | null;
  heroReplanted: boolean;
  statusBannerText: string | null;
}

export const INITIAL_VERDANT_UI_SNAPSHOT: VerdantHavenUiSnapshot = {
  state: 'locked',
  isUnlocked: false,
  isOnPathway: false,
  isOnHavenExterior: false,
  isInsideGreenhouse: false,
  isFirstPerson: false,
  isPointerLocked: false,
  promptText: null,
  promptSubtext: null,
  promptKey: null,
  secondaryPromptText: null,
  secondaryPromptKey: null,
  canHoldPour: false,
  wateringProgress: 0,
  bloomProgress: 0,
  discoveryBannerVisible: false,
  machineHeader: 'VH-02 BOTANICAL SANCTUARY',
  machineLines: [],
  stepIndex: 0,
  letterLoadError: null,
  letterPage: 0,
  letterTotalPages: 1,
  isReadingLetter: false,
  isRestingAtWindow: false,
  isJournalOpen: false,
  journalPage: 0,
  journalEntries: [],
  selectedSpeciesId: 'pink_rose',
  environment: {
    temperatureC: 22.4,
    humidityPct: 68,
    ventilationOn: true,
    growLightLevel: 1.0,
    reservoirPct: 92,
    condensationLevel: 0.22,
  },
  robotStatusText: 'Humidity levels stable.',
  activeMemory: null,
  heroReplanted: false,
  statusBannerText: null,
};
