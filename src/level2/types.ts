import * as THREE from 'three';

export type MemoryDeckChapterId =
  | 'arrival'
  | 'things_left_behind'
  | 'familiar_places'
  | 'things_we_keep'
  | 'the_last_page';

export type InteractableArtifactId =
  | 'diary'
  | 'photo_city_rain'
  | 'photo_observatory_hill'
  | 'photo_window_two_mugs'
  | 'letter'
  | 'drawer_upper'
  | 'drawer_lower'
  | 'desk_lamp'
  | 'cassette_desk'
  | 'magnetic_board'
  | 'archive_cassette'
  | 'archive_calendar'
  | 'archive_keepsake'
  | 'control_console'
  | 'resting_window'
  | 'rocky'
  | 'airlock_exit';

export type InspectMode =
  | 'none'
  | 'diary'
  | 'photo'
  | 'letter'
  | 'keepsake'
  | 'note_board'
  | 'resting_view';

export type RockyBehaviorState =
  | 'resting_window'
  | 'curious_desk'
  | 'inspecting_console'
  | 'watching_archive'
  | 'escorting_player'
  | 'waving_greeting';

export interface DiaryEntryData {
  page: number;
  date: string;
  heading: string;
  body: string;
  sketch: string;
  marginNote: string;
}

export interface PhotographData {
  id: string;
  title: string;
  location: string;
  motif: string;
  frontCaption: string;
  backDate: string;
  backNote: string;
}

export interface AudioLogData {
  id: string;
  title: string;
  durationLabel: string;
  transcript: string;
}

export interface MagneticNoteData {
  id: string;
  title: string;
  text: string;
}

export interface ChapterDefinition {
  id: MemoryDeckChapterId;
  index: number;
  title: string;
  subtitle: string;
}

export interface MemorySequencePayload {
  id: string;
  mood: 'warm' | 'nostalgic' | 'gentle' | 'starlight';
  speaker: string;
  text: string;
  duration: number;
}

export interface MemoryDeckContentData {
  title: string;
  subtitle: string;
  chapters: ChapterDefinition[];
  diary: {
    title: string;
    entries: DiaryEntryData[];
  };
  photographs: PhotographData[];
  magneticNotes: MagneticNoteData[];
  audioLogs: AudioLogData[];
  archive: {
    calendarMonth: string;
    markedDay: number;
    calendarNote: string;
    keepsakeTitle: string;
    keepsakeInscription: string;
    keepsakeContents: string;
  };
  memorySequences: Record<string, MemorySequencePayload>;
  rockyPhrases: {
    greeting: string[];
    desk: string[];
    window: string[];
    archive: string[];
  };
  letterBody: string;
}

export interface MemoryDeckUiSnapshot {
  unlocked: boolean;
  isOnPathway: boolean;
  isOnHavenExterior: boolean;
  isInsideDome: boolean;
  isFirstPerson: boolean;
  airlockBusy: boolean;
  airlockProgress: number;
  doorOpen: boolean;

  currentChapter: ChapterDefinition;
  chapterBannerVisible: boolean;
  discoveredArtifacts: InteractableArtifactId[];
  totalDiscoverableCount: number;
  endingReached: boolean;

  inspectMode: InspectMode;
  inspectTitle: string;
  inspectSubtitle: string;
  inspectBody: string;
  diaryPageIndex: number;
  diaryTotalPages: number;
  photoFlipped: boolean;
  letterPageIndex: number;
  letterTotalPages: number;

  activeAudioLog: {
    title: string;
    transcript: string;
    remainingSec: number;
  } | null;

  activeMemory: {
    speaker: string;
    text: string;
    mood: 'warm' | 'nostalgic' | 'gentle' | 'starlight';
    alpha: number;
  } | null;

  rockyCaption: string | null;
  rockyState: RockyBehaviorState;

  promptPrimary: string | null;
  promptObjectLabel: string | null;
  promptSecondary: string | null;
  promptKey: 'E' | 'R' | null;
  promptHoldPour: boolean;
  pointerLocked: boolean;
  ambientAudioEnabled: boolean;
  reducedMotion: boolean;
}

export interface MemoryDeckCanvasActions {
  interact: () => void;
  secondaryInteract: () => void;
  closeInspection: () => void;
  turnPage: (dir: -1 | 1) => void;
  flipPhoto: () => void;
  handleEscape: () => boolean;
  guideToPathway: () => void;
  skipToLevel2: () => void;
  syncMuteState: () => void;
  tapCanvasAt: (clientX: number, clientY: number) => void;
  triggerAvatarGesture: (
    gesture: 'wave' | 'celebrate' | 'nod' | 'inspect',
    durationSec?: number
  ) => void;
  collectNearestAlbum: () => void;
  triggerExperienceInteract: () => void;
  triggerExperienceSecondaryInteract: () => void;
  toggleExperienceFreeCamera: () => void;
  cycleExperienceCamera: () => void;
  stepMemory: (dir: -1 | 1) => void;
}

export interface Level2RenderingMoodState {
  isOnHavenExterior: boolean;
  isInsideDome: boolean;
  spotlightAlpha: number;
  memoryAlpha: number;
  windowGlowAlpha: number;
  memoryMood: 'warm' | 'nostalgic' | 'gentle' | 'starlight' | null;
}

export interface InteriorCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  label?: string;
}

export interface OrientedBoxCollider2D {
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  yaw: number;
  label?: string;
}

export interface CurvedArcCollider2D {
  id: string;
  cx: number;
  cz: number;
  innerR: number;
  outerR: number;
  /** Angle in radians following CylinderGeometry/Dome convention: 0 = +Z (South), +PI/2 = +X (East), +-PI = -Z (North), -PI/2 = -X (West) */
  thetaStart: number;
  thetaEnd: number;
  label?: string;
}

export type Level2AudioCategory =
  | 'airlock_door'
  | 'airlock_pressurize'
  | 'footstep'
  | 'paper_turn'
  | 'drawer_slide'
  | 'switch_click'
  | 'tape_play'
  | 'rocky_chime'
  | 'rocky_tap'
  | 'memory_swell';

export interface WalkableSurfaceBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  heightAt: (x: number, z: number) => number;
}

export interface RockyWaypoint {
  id: string;
  state: RockyBehaviorState;
  pos: THREE.Vector3;
  lookAt: THREE.Vector3;
  minStaySec: number;
  maxStaySec: number;
}

export const INITIAL_MEMORY_DECK_UI_SNAPSHOT: MemoryDeckUiSnapshot = {
  unlocked: false,
  isOnPathway: false,
  isOnHavenExterior: false,
  isInsideDome: false,
  isFirstPerson: false,
  airlockBusy: false,
  airlockProgress: 0,
  doorOpen: false,

  currentChapter: {
    id: 'arrival',
    index: 1,
    title: 'Arrival',
    subtitle: 'An old control room. A quiet place. A collection of things you almost forgot.',
  },
  chapterBannerVisible: false,
  discoveredArtifacts: [],
  totalDiscoverableCount: 12,
  endingReached: false,

  inspectMode: 'none',
  inspectTitle: '',
  inspectSubtitle: '',
  inspectBody: '',
  diaryPageIndex: 0,
  diaryTotalPages: 4,
  photoFlipped: false,
  letterPageIndex: 0,
  letterTotalPages: 1,

  activeAudioLog: null,
  activeMemory: null,
  rockyCaption: null,
  rockyState: 'resting_window',

  promptPrimary: null,
  promptObjectLabel: null,
  promptSecondary: null,
  promptKey: null,
  promptHoldPour: false,
  pointerLocked: false,
  ambientAudioEnabled: true,
  reducedMotion: false,
};

