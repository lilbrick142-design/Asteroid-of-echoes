import * as THREE from 'three';
import { audioEngine } from '../services/audioEngine';
import { PlayerControls } from '../types';
import {
  createInitialJournalEntries,
  getSpeciesMeta,
  SPECIES_ORDER,
} from './BotanicalSpecies';
import {
  CelestialPathway,
  PATHWAY_END_Z,
  PATHWAY_HALF_WIDTH,
  PATHWAY_START_Z,
} from './CelestialPathway';
import { FirstPersonHandsRig } from './FirstPersonHandsRig';
import {
  GreenhouseInterior,
  HEAVENS_GARDEN_MOUND_POS,
  INTERIOR_AIRLOCK_POS,
  OBSERVATION_BENCH_POS,
  SecondaryBedSlot,
  STATION_ENV_PANEL_POS,
  STATION_PLANT_BED_POS,
  STATION_SEEDLING_POS,
  STATION_WATERING_POS,
} from './GreenhouseInterior';
import { MemoryFlashbackManager } from './MemoryFlashbackManager';
import { VerdantHavenAudio } from './VerdantHavenAudio';
import {
  AIRLOCK_ENTRY_POS,
  AIRLOCK_TRIGGER_POS,
  GREENHOUSE_CENTER_Z,
  HAVEN_BASE_Y,
  HAVEN_CENTER_Z,
  VerdantHavenExterior,
} from './VerdantHavenExterior';
import {
  ActiveMemoryDisplay,
  BotanicalJournalEntry,
  EnvironmentStatus,
  FirstPersonHandAction,
  INITIAL_VERDANT_UI_SNAPSHOT,
  PlantSpeciesId,
  VerdantHavenState,
  VerdantHavenUiSnapshot,
} from './types';

const _fpFwd = new THREE.Vector3();
const _fpRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _spoutWorldPos = new THREE.Vector3();
const _pourTargetPos = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _groundRaycaster = new THREE.Raycaster();
const _groundRayOrigin = new THREE.Vector3();
const _groundRayDown = new THREE.Vector3(0, -1, 0);

const EYE_HEIGHT = 1.65;
const SEATED_EYE_HEIGHT = 1.18;
const GROUND_FOOT_EMBED = 0.01;

const FIRST_PERSON_STATES = new Set<VerdantHavenState>([
  'greenhouse_entered',
  'system_initialized',
  'seedling_collection_available',
  'seedling_collected',
  'planting_available',
  'seedling_planted',
  'watering_available',
  'watering_in_progress',
  'watering_completed',
  'flower_blooming',
  'flower_bloomed',
  'flower_interaction_available',
  'letter_revealing',
  'letter_opening',
  'letter_reading',
  'letter_memory_flash',
  'letter_closing',
  'letter_open',
  'replanting_available',
  'flower_being_carried',
  'heavens_garden_entered',
  'flower_replanted',
  'level_completed',
]);

export class VerdantHavenManager {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isSoftwareGl: boolean;
  private readonly maxAniso: number;
  private readonly onUiChange: (snapshot: VerdantHavenUiSnapshot) => void;

  private readonly audio = new VerdantHavenAudio();
  private readonly memoryManager = new MemoryFlashbackManager();
  private pathway: CelestialPathway | null = null;
  private exterior: VerdantHavenExterior | null = null;
  private interior: GreenhouseInterior | null = null;
  private handsRig: FirstPersonHandsRig | null = null;

  private state: VerdantHavenState = 'locked';
  private milestoneState: VerdantHavenState = 'locked';
  private isInitialized = false;
  private disposed = false;

  // Discovery / cinematic timing
  private pathwayTimer = 0;
  private discoveryBannerTimer = 0;
  private cameraRevealTimer = 0;
  private hasPlayedArrival = false;

  // Airlock transition & First-Person state
  private isEnteringAirlock = false;
  private isExitingAirlock = false;
  private airlockAnimTimer = 0;
  private fpBlend = 0;
  private fpPos = new THREE.Vector3(0, HAVEN_BASE_Y, -84.2);
  private fpYaw = 0;
  private fpPitch = -0.06;
  private fpVel = new THREE.Vector3();
  private isPointerLocked = false;

  // Action lock & hand states
  private actionLockTimer = 0;
  private pendingStateAfterAction: VerdantHavenState | null = null;
  private panelOperateTimer = 0;
  private restoreHandActionAfterTouch: FirstPersonHandAction | null = null;

  // Watering & growth
  private pouringActive = false;
  private wateringProgress = 0;
  private gardenWaterProgress = 0;
  private bloomProgress = 0;
  private holdingWateringCanForFreeCare = false;

  // 5-Species collection & Botanical Journal
  private selectedSpeciesId: PlantSpeciesId = 'pink_rose';
  private carriedSecondarySpecies: PlantSpeciesId | null = null;
  private journalEntries: BotanicalJournalEntry[] = createInitialJournalEntries();
  private isJournalOpen = false;
  private journalPage = 0;
  private preJournalHandAction: FirstPersonHandAction = 'idle';

  // Environmental telemetry state
  private env: EnvironmentStatus = {
    temperatureC: 22.4,
    humidityPct: 68,
    ventilationOn: true,
    growLightLevel: 1.0,
    reservoirPct: 92,
    condensationLevel: 0.22,
  };
  private envSyncTimer = 0;

  // Letter spotlight, fold/unfold & pagination
  private letterRevealProgress = 0;
  private letterUnfoldProgress = 0;
  private letterSpotlightAlpha = 0;
  private closeupFocusWeight = 0;
  private closeupMode: 'none' | 'plant' | 'flower' | 'letter' | 'garden_plant' = 'none';

  // Resting at Panoramic Window & Heaven's Garden resolution
  private isRestingAtWindow = false;
  private restingBlend = 0;
  private heroReplanted = false;
  private gardenWarmBoost = 0;
  private gardenResolutionCamTimer = 0;
  private activeMemory: ActiveMemoryDisplay | null = null;
  private wasMemoryActive = false;
  private idleGardenTimer = 0;

  // Transient HUD feedback toast (locked sectors, robot inspection, species rotation, etc.)
  private statusBannerText: string | null = null;
  private statusBannerTimer = 0;

  private lastUiEmitTime = 0;
  private lastSnapshotJson = '';

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    isSoftwareGl: boolean,
    maxAniso: number,
    onUiChange: (snapshot: VerdantHavenUiSnapshot) => void
  ) {
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl;
    this.maxAniso = maxAniso;
    this.onUiChange = onUiChange;
  }

  public getState(): VerdantHavenState {
    return this.state;
  }

  public isUnlocked(): boolean {
    return this.state !== 'locked';
  }

  public isInsideGreenhouse(): boolean {
    return this.fpBlend > 0.05 || this.isFirstPersonMode();
  }

  public isFirstPersonMode(): boolean {
    return FIRST_PERSON_STATES.has(this.state);
  }

  public isLetterSequenceActive(): boolean {
    return (
      this.state === 'letter_revealing' ||
      this.state === 'letter_opening' ||
      this.state === 'letter_reading' ||
      this.state === 'letter_memory_flash' ||
      this.state === 'letter_closing' ||
      this.state === 'letter_open'
    );
  }

  public isReadingInputCaptured(): boolean {
    return this.isLetterSequenceActive() || this.isJournalOpen;
  }

  public canPourWaterNow(): boolean {
    if (!this.isFirstPersonMode() || this.isJournalOpen || this.isLetterSequenceActive()) {
      return false;
    }
    return this.state === 'watering_in_progress' || this.holdingWateringCanForFreeCare;
  }

  public isCameraRevealingPathway(): boolean {
    return this.cameraRevealTimer > 0;
  }

  public isAirlockTransitioning(): boolean {
    return this.isEnteringAirlock || this.isExitingAirlock;
  }

  public getRenderingMoodState(thirdPersonPos: THREE.Vector3) {
    const inside = this.isFirstPersonMode() || this.isAirlockTransitioning();
    const onHavenExt =
      !inside && this.state !== 'locked' && thirdPersonPos.z < PATHWAY_END_Z;
    return {
      isOnHavenExterior: onHavenExt,
      isInsideGreenhouse: inside,
      isReadingLetter:
        this.state === 'letter_opening' ||
        this.state === 'letter_reading' ||
        this.state === 'letter_closing' ||
        this.state === 'letter_open',
      spotlightAlpha: this.letterSpotlightAlpha,
      memoryAlpha: this.activeMemory ? this.activeMemory.alpha : 0,
      growLightLevel: this.env.growLightLevel,
    };
  }

  public setPointerLocked(locked: boolean) {
    this.isPointerLocked = locked;
    this.emitUiSnapshot(true);
  }

  public addFirstPersonLook(dx: number, dy: number) {
    if (!this.isFirstPersonMode() || this.isAirlockTransitioning()) return;
    if (this.closeupMode === 'letter' || this.isJournalOpen) {
      this.handsRig?.addLookSway(dx * 0.4, dy * 0.4);
      return;
    }
    if (this.gardenResolutionCamTimer > 0 && (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5)) {
      this.gardenResolutionCamTimer = 0;
    }
    const sens = this.isRestingAtWindow ? 0.0022 : 0.0028;
    this.fpYaw -= dx * sens;
    if (this.isRestingAtWindow) {
      // Gentle panoramic window look arc facing North-Northeast (-Z/+X)
      this.fpYaw = THREE.MathUtils.clamp(this.fpYaw, -1.55, 0.95);
      this.fpPitch = THREE.MathUtils.clamp(this.fpPitch - dy * sens, -0.35, 0.88);
    } else {
      this.fpPitch = THREE.MathUtils.clamp(this.fpPitch - dy * sens, -1.18, 1.05);
    }
    this.handsRig?.addLookSway(dx, dy);
  }

  private getPourTargetForCurrentPosition(): {
    kind: 'central' | 'garden' | 'secondary';
    secondaryBed?: SecondaryBedSlot;
  } | null {
    const distCentral = Math.hypot(
      this.fpPos.x - STATION_PLANT_BED_POS.x,
      this.fpPos.z - STATION_PLANT_BED_POS.z
    );
    if (this.state === 'watering_in_progress' && distCentral < 3.6) {
      return { kind: 'central' };
    }

    const distGarden = Math.hypot(
      this.fpPos.x - HEAVENS_GARDEN_MOUND_POS.x,
      this.fpPos.z - HEAVENS_GARDEN_MOUND_POS.z
    );
    if (this.holdingWateringCanForFreeCare && this.heroReplanted && distGarden < 2.8) {
      return { kind: 'garden' };
    }

    if (this.holdingWateringCanForFreeCare && this.interior) {
      for (const sb of this.interior.secondaryBeds) {
        if (!sb.planted) continue;
        const d = Math.hypot(this.fpPos.x - sb.pos.x, this.fpPos.z - sb.pos.z);
        if (d < 2.3) {
          return { kind: 'secondary', secondaryBed: sb };
        }
      }
    }

    return null;
  }

  public setPourHeld(held: boolean) {
    if (!this.canPourWaterNow() || !this.interior) {
      this.stopPouring();
      return;
    }
    if (held) {
      const target = this.getPourTargetForCurrentPosition();
      if (target && this.env.reservoirPct > 0.5) {
        if (target.kind === 'central') {
          _pourTargetPos.set(
            STATION_PLANT_BED_POS.x,
            STATION_PLANT_BED_POS.y + 0.88,
            STATION_PLANT_BED_POS.z
          );
        } else if (target.kind === 'garden') {
          _pourTargetPos.set(
            HEAVENS_GARDEN_MOUND_POS.x,
            HEAVENS_GARDEN_MOUND_POS.y + 0.34,
            HEAVENS_GARDEN_MOUND_POS.z
          );
        } else if (target.secondaryBed) {
          _pourTargetPos.set(
            target.secondaryBed.pos.x,
            target.secondaryBed.pos.y + 0.68,
            target.secondaryBed.pos.z
          );
        }
        this.interior.setActivePourTarget(_pourTargetPos);
        if (!this.pouringActive) {
          this.pouringActive = true;
          this.handsRig?.setAction('pour_water');
          this.audio.startPouringWater();
        }
      } else {
        if (target && this.env.reservoirPct <= 0.5) {
          this.showStatusBanner('Irrigation reservoir depleted — refill at Environmental Console.');
        }
        this.stopPouring();
      }
    } else {
      this.stopPouring();
    }
  }

  private stopPouring() {
    if (this.pouringActive) {
      this.pouringActive = false;
      this.audio.stopPouringWater();
      if (
        (this.state === 'watering_in_progress' || this.holdingWateringCanForFreeCare) &&
        !this.isJournalOpen
      ) {
        this.handsRig?.setAction('carry_watering_can');
      }
    }
  }

  private showStatusBanner(msg: string, duration = 2.8) {
    this.statusBannerText = msg;
    this.statusBannerTimer = duration;
    this.emitUiSnapshot(true);
  }

  private ensureAssetsInitialized() {
    if (this.isInitialized) return;
    this.pathway = new CelestialPathway();
    this.exterior = new VerdantHavenExterior(this.isSoftwareGl, this.maxAniso);
    this.interior = new GreenhouseInterior(this.isSoftwareGl, this.maxAniso);
    this.handsRig = new FirstPersonHandsRig();

    this.scene.add(this.pathway.rootGroup);
    this.scene.add(this.exterior.rootGroup);
    this.scene.add(this.interior.rootGroup);
    this.camera.add(this.handsRig.rootGroup);
    if (!this.camera.parent) {
      this.scene.add(this.camera);
    }
    this.memoryManager.loadFromContent();
    this.interior.renderEnvMonitor(this.env);
    this.isInitialized = true;
  }

  public unlockFromAlbumCompletion() {
    if (this.state !== 'locked') return;
    this.ensureAssetsInitialized();

    this.state = 'pathway_activating';
    this.milestoneState = 'pathway_activating';
    this.pathwayTimer = 0;
    this.cameraRevealTimer = 2.6;
    this.discoveryBannerTimer = 6.2;

    this.pathway!.activate(false);
    this.exterior!.rootGroup.visible = true;
    this.interior!.rootGroup.visible = true;
    this.audio.playPathwayForming();
    this.emitUiSnapshot(true);
  }

  public skipToVerdantHaven(playerPos: THREE.Vector3) {
    if (this.isFirstPersonMode() || this.isAirlockTransitioning()) return;

    this.ensureAssetsInitialized();
    this.pathway!.activate(true);
    this.exterior!.rootGroup.visible = true;
    this.interior!.rootGroup.visible = true;
    this.pathway!.rootGroup.updateMatrixWorld(true);
    this.exterior!.rootGroup.updateMatrixWorld(true);

    const targetX = 0;
    const targetZ = -67.5;
    const groundY =
      this.sampleMeshesGroundY(this.exterior!.walkableGroundMeshes, targetX, targetZ) ??
      this.exterior!.getWalkableHeight(targetX, targetZ) ??
      HAVEN_BASE_Y + 0.1;
    playerPos.set(targetX, groundY - GROUND_FOOT_EMBED, targetZ);

    this.state = 'haven_arrived';
    if (
      this.milestoneState === 'locked' ||
      this.milestoneState === 'pathway_activating' ||
      this.milestoneState === 'pathway_available' ||
      this.milestoneState === 'traveling_to_haven'
    ) {
      this.milestoneState = 'haven_arrived';
    }
    this.hasPlayedArrival = true;
    this.cameraRevealTimer = 0;
    this.discoveryBannerTimer = 4.2;
    this.audio.playAsteroidArrival();
    this.emitUiSnapshot(true);
    this.updateExteriorProximityPrompt(playerPos);
  }

  public guideToPathwayStart(playerPos: THREE.Vector3, asteroid1Meshes?: THREE.Object3D[]) {
    if (this.state === 'locked' || this.isFirstPersonMode()) return;
    const groundedY = asteroid1Meshes
      ? (this.sampleMeshesGroundY(asteroid1Meshes, 0, -14.2) ?? 0.05)
      : 0.05;
    playerPos.set(0, groundedY - GROUND_FOOT_EMBED, -14.2);
    this.cameraRevealTimer = 1.6;
    this.discoveryBannerTimer = 4.5;
    this.emitUiSnapshot(true);
  }

  private sampleMeshesGroundY(meshes: THREE.Object3D[], x: number, z: number): number | null {
    if (meshes.length === 0) return null;
    _groundRayOrigin.set(x, 30, z);
    _groundRaycaster.set(_groundRayOrigin, _groundRayDown);
    const hits = _groundRaycaster.intersectObjects(meshes, false);
    return hits.length > 0 ? hits[0].point.y : null;
  }

  public getWalkableMeshes(): THREE.Mesh[] {
    if (this.state === 'locked' || this.isFirstPersonMode()) return [];
    const list: THREE.Mesh[] = [];
    if (this.pathway?.isPathwayAccessible()) {
      list.push(...this.pathway.getWalkableMeshes());
    }
    if (this.exterior) {
      list.push(...this.exterior.walkableGroundMeshes);
    }
    return list;
  }

  public resolveThirdPersonPosition(
    pos: THREE.Vector3,
    speed: number,
    asteroid1Meshes: THREE.Object3D[] = []
  ): void {
    if (this.state === 'locked' || !this.pathway || !this.exterior) {
      const dist = Math.hypot(pos.x, pos.z);
      if (dist > 17.8) {
        const a = Math.atan2(pos.z, pos.x);
        pos.x = Math.cos(a) * 17.8;
        pos.z = Math.sin(a) * 17.8;
      }
      const a1GroundY = this.sampleMeshesGroundY(asteroid1Meshes, pos.x, pos.z);
      pos.y = (a1GroundY ?? 0.05) - GROUND_FOOT_EMBED;
      return;
    }

    const pathwayOpen = this.pathway.isPathwayAccessible();
    const inPathwayCorridor =
      pathwayOpen &&
      Math.abs(pos.x) <= PATHWAY_HALF_WIDTH &&
      pos.z <= PATHWAY_START_Z + 1.0 &&
      pos.z >= PATHWAY_END_Z - 1.2;

    if (pos.z < PATHWAY_END_Z + 1.5 && !inPathwayCorridor) {
      this.exterior.resolveExteriorCollision(pos, this.isAirlockTransitioning());
      const meshGroundY = this.sampleMeshesGroundY(this.exterior.walkableGroundMeshes, pos.x, pos.z);
      const groundY = meshGroundY ?? this.exterior.getWalkableHeight(pos.x, pos.z) ?? HAVEN_BASE_Y;
      pos.y = groundY - GROUND_FOOT_EMBED;

      if (!this.hasPlayedArrival) {
        this.hasPlayedArrival = true;
        this.audio.playAsteroidArrival();
        this.state = 'haven_arrived';
        this.milestoneState =
          this.milestoneState === 'pathway_activating' ||
          this.milestoneState === 'pathway_available' ||
          this.milestoneState === 'traveling_to_haven'
            ? 'haven_arrived'
            : this.milestoneState;
        this.emitUiSnapshot(true);
      }
      return;
    }

    if (inPathwayCorridor) {
      const stepHitY = this.sampleMeshesGroundY(this.pathway.getWalkableMeshes(), pos.x, pos.z);
      const stepY = stepHitY ?? this.pathway.getWalkableHeight(pos.x, pos.z);
      if (stepY !== null) {
        pos.y = stepY - GROUND_FOOT_EMBED;
        if (speed > 0.6) {
          this.audio.playPathwayFootstep();
        }
        if (this.state === 'pathway_available' && pos.z < -21) {
          this.state = 'traveling_to_haven';
          this.emitUiSnapshot(true);
        }
      }
      pos.x = THREE.MathUtils.clamp(pos.x, -PATHWAY_HALF_WIDTH + 0.25, PATHWAY_HALF_WIDTH - 0.25);
      return;
    }

    const distFromA1 = Math.hypot(pos.x, pos.z);
    const atNorthBridgeOpening =
      pathwayOpen && Math.abs(pos.x) <= PATHWAY_HALF_WIDTH - 0.2 && pos.z < -15.0;
    if (distFromA1 > 17.8 && !atNorthBridgeOpening) {
      const a = Math.atan2(pos.z, pos.x);
      pos.x = Math.cos(a) * 17.8;
      pos.z = Math.sin(a) * 17.8;
    }
    const a1GroundY = this.sampleMeshesGroundY(asteroid1Meshes, pos.x, pos.z);
    pos.y = (a1GroundY ?? 0.05) - GROUND_FOOT_EMBED;
  }

  private getNearbySecondaryBed(maxDist = 2.1): SecondaryBedSlot | null {
    if (!this.interior) return null;
    let best: SecondaryBedSlot | null = null;
    let bestD = maxDist;
    for (const sb of this.interior.secondaryBeds) {
      const d = Math.hypot(this.fpPos.x - sb.pos.x, this.fpPos.z - sb.pos.z);
      if (d < bestD) {
        bestD = d;
        best = sb;
      }
    }
    return best;
  }

  private isDeskSpeciesAvailable(sp: PlantSpeciesId): boolean {
    if (!this.interior) return false;
    if (sp === 'pink_rose') {
      return this.state === 'seedling_collection_available';
    }
    const bed = this.interior.secondaryBeds.find((b) => b.speciesId === sp);
    return Boolean(bed && !bed.planted && this.carriedSecondarySpecies !== sp);
  }

  private getAvailableDeskSpeciesList(): PlantSpeciesId[] {
    return SPECIES_ORDER.filter((sp) => this.isDeskSpeciesAvailable(sp));
  }

  private ensureSelectedDeskSpeciesValid() {
    if (this.isDeskSpeciesAvailable(this.selectedSpeciesId)) return;
    const avail = this.getAvailableDeskSpeciesList();
    if (avail.length > 0) {
      this.selectedSpeciesId = avail[0];
      this.interior?.selectDeskSpecies(this.selectedSpeciesId);
    }
  }

  private markJournalSpecies(
    speciesId: PlantSpeciesId,
    patch: Partial<BotanicalJournalEntry>
  ) {
    const entry = this.journalEntries.find((e) => e.id === speciesId);
    if (entry) {
      Object.assign(entry, patch);
    }
    if (this.isJournalOpen && this.handsRig) {
      this.handsRig.updateJournalPages(
        this.journalEntries,
        this.journalPage,
        this.heroReplanted
      );
    }
  }

  private canTriggerSoftMemory(): boolean {
    return (
      !this.isAirlockTransitioning() &&
      this.actionLockTimer <= 0 &&
      !this.isLetterSequenceActive() &&
      this.state !== 'flower_being_carried'
    );
  }

  private triggerMemory(
    context: Parameters<MemoryFlashbackManager['triggerRandom']>[0],
    probability = 0.55
  ) {
    const frag = this.memoryManager.triggerRandom(
      context,
      this.canTriggerSoftMemory(),
      probability
    );
    if (frag) {
      this.audio.playMemoryCue(frag.mood);
    }
  }

  public toggleJournal() {
    if (
      !this.isFirstPersonMode() ||
      !this.handsRig ||
      this.isAirlockTransitioning() ||
      this.actionLockTimer > 0 ||
      this.isLetterSequenceActive() ||
      this.state === 'flower_being_carried' ||
      this.carriedSecondarySpecies !== null
    ) {
      return;
    }

    if (!this.isJournalOpen) {
      this.stopPouring();
      this.isJournalOpen = true;
      this.preJournalHandAction = this.handsRig.getAction();
      this.handsRig.updateJournalPages(
        this.journalEntries,
        this.journalPage,
        this.heroReplanted
      );
      this.handsRig.setAction('hold_journal');
      this.audio.playJournalOpen();
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } else {
      this.isJournalOpen = false;
      this.handsRig.setAction(
        this.holdingWateringCanForFreeCare || this.state === 'watering_in_progress'
          ? 'carry_watering_can'
          : this.state === 'planting_available'
            ? 'carry_seedling'
            : this.preJournalHandAction === 'hold_journal'
              ? 'idle'
              : this.preJournalHandAction
      );
      this.audio.playPageTurn();
    }
    this.emitUiSnapshot(true);
  }

  public turnJournalPage(dir: -1 | 1) {
    if (!this.isJournalOpen || !this.handsRig) return;
    const len = this.journalEntries.length;
    this.journalPage = (this.journalPage + dir + len) % len;
    this.handsRig.updateJournalPages(
      this.journalEntries,
      this.journalPage,
      this.heroReplanted
    );
    this.handsRig.triggerPageTurn();
    this.audio.playPageTurn();
    this.emitUiSnapshot(true);
  }

  public turnLetterPage(dir: -1 | 1) {
    if (this.state !== 'letter_reading' || !this.interior) return;
    const count = this.interior.getLetterPageCount();
    const cur = this.interior.getLetterPageIndex();
    const next = THREE.MathUtils.clamp(cur + dir, 0, count - 1);
    if (next === cur) return;

    this.interior.setLetterPage(next);
    this.audio.playPageTurn();

    const pageText = this.interior.getCurrentLetterPageText();
    const mem = this.memoryManager.triggerForLetterPage(next, pageText);
    if (mem) {
      this.audio.playMemoryCue(mem.mood);
    }
    this.emitUiSnapshot(true);
  }

  public handleSecondaryInteract(): boolean {
    if (
      !this.isFirstPersonMode() ||
      !this.interior ||
      !this.handsRig ||
      this.isAirlockTransitioning() ||
      this.actionLockTimer > 0 ||
      this.isLetterSequenceActive() ||
      this.isJournalOpen
    ) {
      return false;
    }

    // 1. Cycle selected seedling species at the Supply Desk
    const distSeedling = Math.hypot(
      this.fpPos.x - STATION_SEEDLING_POS.x,
      this.fpPos.z - STATION_SEEDLING_POS.z
    );
    if (distSeedling < 2.8) {
      const avail = this.getAvailableDeskSpeciesList();
      if (avail.length > 0) {
        const curIdx = avail.indexOf(this.selectedSpeciesId);
        const nextSp = avail[(curIdx + 1) % avail.length];
        this.selectedSpeciesId = nextSp;
        this.interior.selectDeskSpecies(nextSp);
        this.markJournalSpecies(nextSp, { discovered: true });
        this.audio.playEquipmentToggle();
        const meta = getSpeciesMeta(nextSp);
        this.showStatusBanner(`Selected: ${meta.commonName} (${meta.latinName})`, 2.4);
        return true;
      }
    }

    // 2. Adjust Grow-Light intensity at the Environmental Control Console
    const distEnv = Math.hypot(
      this.fpPos.x - STATION_ENV_PANEL_POS.x,
      this.fpPos.z - STATION_ENV_PANEL_POS.z
    );
    if (distEnv < 2.6) {
      const levels = [0.6, 0.85, 1.0, 1.25];
      const curIdx = levels.findIndex((l) => Math.abs(l - this.env.growLightLevel) < 0.08);
      this.env.growLightLevel = levels[(curIdx + 1) % levels.length];
      this.interior.renderEnvMonitor(this.env);
      this.audio.playEquipmentToggle();
      if (this.handsRig.getAction() === 'idle') {
        this.handsRig.setAction('operate_panel');
        this.panelOperateTimer = 0.58;
      }
      this.showStatusBanner(`Grow Lights set to ${Math.round(this.env.growLightLevel * 100)}%`, 2.1);
      return true;
    }

    // 3. Rotate secondary botanical pot for visual inspection
    const nearbySb = this.getNearbySecondaryBed(2.2);
    if (nearbySb) {
      nearbySb.rotationOffset += Math.PI * 0.25;
      nearbySb.rotatableGroup.rotation.y = nearbySb.rotationOffset;
      this.audio.playEquipmentToggle();
      const meta = getSpeciesMeta(nearbySb.speciesId);
      const moisturePct = Math.round(nearbySb.moisture * 100);
      this.showStatusBanner(
        `${meta.commonName} · Soil Moisture ${moisturePct}%`,
        2.2
      );
      return true;
    }

    return false;
  }

  public handleInteract(thirdPersonPos: THREE.Vector3): boolean {
    if (this.state === 'locked' || this.isAirlockTransitioning() || this.actionLockTimer > 0) {
      return false;
    }

    // Outside greenhouse: Main Airlock OR Locked Future Expedition Sector Doors
    if (!this.isFirstPersonMode()) {
      if (this.exterior?.isNearExteriorAirlock(thirdPersonPos)) {
        this.beginEnterGreenhouse();
        return true;
      }
      const lockedDoor = this.exterior?.getNearbyLockedDoor(thirdPersonPos);
      if (lockedDoor) {
        this.exterior!.triggerLockedDoorFeedback(lockedDoor);
        this.audio.playLockedDoor();
        this.showStatusBanner(
          `${lockedDoor.title} — Sealed for a future expedition.`,
          2.8
        );
        return true;
      }
      return false;
    }

    if (!this.interior || !this.handsRig) return false;

    // Close Botanical Journal if currently open
    if (this.isJournalOpen) {
      this.toggleJournal();
      return true;
    }

    // Stand up smoothly if resting by the panoramic observation window
    if (this.isRestingAtWindow) {
      this.exitRestingMode();
      return true;
    }

    // Close Letter cleanly during letter reading
    if (this.state === 'letter_reading' || this.state === 'letter_open') {
      this.closeLetter();
      return true;
    }
    if (this.isLetterSequenceActive()) {
      return false;
    }

    if (this.pouringActive) {
      return true;
    }

    // 1. Touch Bloomed Hero Flower to Reveal Physical 3D Letter
    const distBed = Math.hypot(
      this.fpPos.x - STATION_PLANT_BED_POS.x,
      this.fpPos.z - STATION_PLANT_BED_POS.z
    );
    if (this.state === 'flower_interaction_available' && distBed < 3.6) {
      this.closeupMode = 'flower';
      this.handsRig.setAction('touch_flower');
      this.interior.triggerHeroFlowerTouch(1);
      this.audio.playPlantTouch();
      this.state = 'letter_revealing';
      this.actionLockTimer = 1.15;
      this.pendingStateAfterAction = 'letter_opening';
      this.emitUiSnapshot(true);
      return true;
    }

    // 2. Lift the exact Hero Pink Rose from Central Bed to move to Heaven's Garden
    if (
      this.state === 'replanting_available' &&
      distBed < 3.6 &&
      !this.carriedSecondarySpecies &&
      !this.holdingWateringCanForFreeCare
    ) {
      this.interior.liftHeroFlowerFromCentralBed();
      this.handsRig.setAction('carry_hero_flower');
      this.audio.playCollectSeedling();
      this.interior.setGardenMoundHighlight(true);
      this.state = 'flower_being_carried';
      this.milestoneState = 'flower_being_carried';
      this.interior.updateMachineScreen('flower_being_carried', 4);
      this.emitUiSnapshot(true);
      return true;
    }

    // 3. Plant the carried Hero Pink Rose permanently in Heaven's Garden
    const distGardenMound = Math.hypot(
      this.fpPos.x - HEAVENS_GARDEN_MOUND_POS.x,
      this.fpPos.z - HEAVENS_GARDEN_MOUND_POS.z
    );
    if (this.state === 'flower_being_carried' && distGardenMound < 2.6) {
      this.closeupMode = 'garden_plant';
      this.handsRig.setAction('replant_flower');
      this.interior.triggerGardenSoilPlantAnim();
      this.audio.playPlantSoil();
      this.actionLockTimer = 1.5;
      this.pendingStateAfterAction = 'flower_replanted';
      this.emitUiSnapshot(true);
      return true;
    }

    // 4. Plant Seedlings (either Central Hero Pink Rose OR Matching Secondary Species Bed)
    if (this.state === 'planting_available' && distBed < 3.6 && !this.carriedSecondarySpecies) {
      this.audio.playPlantSoil();
      this.handsRig.setAction('plant_seedling');
      this.interior.triggerSoilPlantingAnim();
      this.closeupMode = 'plant';
      this.state = 'seedling_planted';
      this.milestoneState = 'watering_available';
      this.markJournalSpecies('pink_rose', { discovered: true, planted: true, growthStage: 0.2 });
      this.actionLockTimer = 1.45;
      this.pendingStateAfterAction = 'watering_available';
      this.triggerMemory('plant_flower', 0.6);
      this.emitUiSnapshot(true);
      return true;
    }

    if (this.carriedSecondarySpecies) {
      const targetBed = this.interior.secondaryBeds.find(
        (b) => b.speciesId === this.carriedSecondarySpecies
      );
      if (
        targetBed &&
        !targetBed.planted &&
        Math.hypot(this.fpPos.x - targetBed.pos.x, this.fpPos.z - targetBed.pos.z) < 2.4
      ) {
        const plantedSp = this.carriedSecondarySpecies;
        this.carriedSecondarySpecies = null;
        targetBed.planted = true;
        targetBed.seedlingMesh.visible = true;
        this.audio.playPlantSoil();
        this.handsRig.setAction('plant_seedling');
        this.restoreHandActionAfterTouch = 'idle';
        this.panelOperateTimer = 1.35;
        this.markJournalSpecies(plantedSp, {
          discovered: true,
          planted: true,
          growthStage: 0.22,
        });
        this.ensureSelectedDeskSpeciesValid();
        this.triggerMemory('plant_flower', 0.55);
        this.showStatusBanner(
          `Planted ${getSpeciesMeta(plantedSp).commonName}. Water to help it grow.`,
          2.6
        );
        this.emitUiSnapshot(true);
        return true;
      }
    }

    // 5. Collect Seedling from Supply Desk (5-Species Tray)
    const distSeedling = Math.hypot(
      this.fpPos.x - STATION_SEEDLING_POS.x,
      this.fpPos.z - STATION_SEEDLING_POS.z
    );
    if (
      distSeedling < 2.8 &&
      this.state !== 'flower_being_carried' &&
      !this.carriedSecondarySpecies &&
      !this.holdingWateringCanForFreeCare &&
      this.state !== 'planting_available' &&
      this.state !== 'watering_in_progress'
    ) {
      this.ensureSelectedDeskSpeciesValid();
      const sp = this.selectedSpeciesId;
      if (sp === 'pink_rose' && this.state === 'seedling_collection_available') {
        this.audio.playCollectSeedling();
        this.handsRig.setCarriedSpecies('pink_rose');
        this.handsRig.setAction('reach_seedling');
        this.interior.setDeskSeedlingVisible(false);
        this.markJournalSpecies('pink_rose', { discovered: true });
        this.state = 'seedling_collected';
        this.milestoneState = 'planting_available';
        this.actionLockTimer = 0.85;
        this.pendingStateAfterAction = 'planting_available';
        this.triggerMemory('collect_seedling', 0.65);
        this.emitUiSnapshot(true);
        return true;
      } else if (sp !== 'pink_rose' && this.isDeskSpeciesAvailable(sp)) {
        this.audio.playCollectSeedling();
        this.carriedSecondarySpecies = sp;
        this.interior.setDeskSpeciesAvailable(sp, false);
        this.handsRig.setCarriedSpecies(sp);
        this.handsRig.setAction('reach_seedling');
        this.restoreHandActionAfterTouch = 'carry_seedling';
        this.panelOperateTimer = 0.85;
        this.markJournalSpecies(sp, { discovered: true });
        this.triggerMemory('collect_seedling', 0.45);
        this.showStatusBanner(
          `Carrying ${getSpeciesMeta(sp).commonName}. Plant it in its matching sanctuary pot.`,
          2.6
        );
        this.emitUiSnapshot(true);
        return true;
      }
    }

    // 6. Watering Station (Story Collection OR Free-Care Pick Up / Return)
    const distWater = Math.hypot(
      this.fpPos.x - STATION_WATERING_POS.x,
      this.fpPos.z - STATION_WATERING_POS.z
    );
    if (distWater < 2.8 && this.state !== 'flower_being_carried' && !this.carriedSecondarySpecies) {
      if (this.state === 'watering_available') {
        this.audio.playCollectWateringTool();
        this.handsRig.setAction('reach_watering_can');
        this.interior.setWateringStationVisible(false, false);
        this.state = 'watering_in_progress';
        this.milestoneState = 'watering_in_progress';
        this.actionLockTimer = 0.85;
        this.pendingStateAfterAction = 'watering_in_progress';
        this.emitUiSnapshot(true);
        return true;
      }

      const freeCareEligible =
        this.state === 'flower_interaction_available' ||
        this.state === 'replanting_available' ||
        this.state === 'flower_replanted' ||
        this.state === 'level_completed';
      if (freeCareEligible) {
        if (!this.holdingWateringCanForFreeCare) {
          this.holdingWateringCanForFreeCare = true;
          this.audio.playCollectWateringTool();
          this.handsRig.setAction('carry_watering_can');
          this.interior.setWateringStationVisible(false, false);
          this.showStatusBanner('Watering vessel equipped.', 2.0);
        } else {
          this.stopPouring();
          this.holdingWateringCanForFreeCare = false;
          this.audio.playEquipmentToggle();
          this.handsRig.setAction('idle');
          this.interior.setWateringStationVisible(true, this.state === 'flower_replanted');
          this.showStatusBanner('Watering vessel docked.', 2.0);
        }
        this.emitUiSnapshot(true);
        return true;
      }
    }

    // 7. Environmental Control Console (Ventilation Toggle / Reservoir Refill)
    const distEnv = Math.hypot(
      this.fpPos.x - STATION_ENV_PANEL_POS.x,
      this.fpPos.z - STATION_ENV_PANEL_POS.z
    );
    if (
      distEnv < 2.6 &&
      this.state !== 'flower_being_carried' &&
      !this.carriedSecondarySpecies
    ) {
      if (this.env.reservoirPct < 60) {
        this.env.reservoirPct = 100;
        this.showStatusBanner('Irrigation reservoir refilled to 100%.', 2.4);
      } else {
        this.env.ventilationOn = !this.env.ventilationOn;
        this.audio.setVentilationLevel(this.env.ventilationOn);
        this.showStatusBanner(
          `Greenhouse ventilation ${this.env.ventilationOn ? 'activated' : 'paused'}.`,
          2.2
        );
      }
      this.audio.playEquipmentToggle();
      this.interior.renderEnvMonitor(this.env);
      if (this.handsRig.getAction() === 'idle') {
        this.handsRig.setAction('operate_panel');
        this.panelOperateTimer = 0.62;
      }
      this.triggerMemory('equipment', 0.4);
      this.emitUiSnapshot(true);
      return true;
    }

    // 8. Panoramic Observation Bench ("Rest & Observe")
    const distBench = Math.hypot(
      this.fpPos.x - OBSERVATION_BENCH_POS.x,
      this.fpPos.z - OBSERVATION_BENCH_POS.z
    );
    if (
      distBench < 2.35 &&
      this.state !== 'flower_being_carried' &&
      !this.carriedSecondarySpecies &&
      !this.holdingWateringCanForFreeCare &&
      this.state !== 'planting_available' &&
      this.state !== 'watering_in_progress'
    ) {
      this.enterRestingMode();
      return true;
    }

    // 9. Autonomous Maintenance Robot Inspection
    const distRobot = Math.hypot(
      this.fpPos.x - this.interior.robot.position.x,
      this.fpPos.z - this.interior.robot.position.z
    );
    if (distRobot < 2.2) {
      const msg = this.interior.robot.cycleManualInspection();
      this.audio.playInstructionTone();
      this.showStatusBanner(`Unit VH-R2: "${msg}"`, 2.6);
      this.emitUiSnapshot(true);
      return true;
    }

    // 10. Touch / Inspect Living Plants gently (Secondary beds or Replanted Hero Rose)
    if (
      !this.holdingWateringCanForFreeCare &&
      !this.carriedSecondarySpecies &&
      this.state !== 'flower_being_carried' &&
      this.state !== 'planting_available'
    ) {
      const nearbySb = this.getNearbySecondaryBed(2.1);
      if (nearbySb && nearbySb.planted) {
        if (nearbySb.plantRig.root.visible) {
          nearbySb.plantRig.triggerTouch(Math.random() > 0.5 ? 1 : -1);
        }
        this.audio.playPlantTouch();
        if (this.handsRig.getAction() === 'idle') {
          this.restoreHandActionAfterTouch = 'idle';
          this.handsRig.setAction('touch_flower');
          this.panelOperateTimer = 1.05;
        }
        this.triggerMemory('touch_petal', 0.55);
        this.showStatusBanner(
          `${getSpeciesMeta(nearbySb.speciesId).commonName} · Growth ${Math.round(
            nearbySb.growth * 100
          )}%`,
          2.2
        );
        return true;
      }

      if (this.heroReplanted && distGardenMound < 2.4 && this.state === 'level_completed') {
        this.interior.triggerHeroFlowerTouch(Math.random() > 0.5 ? 1 : -1);
        this.audio.playPlantTouch();
        if (this.handsRig.getAction() === 'idle') {
          this.restoreHandActionAfterTouch = 'idle';
          this.handsRig.setAction('touch_flower');
          this.panelOperateTimer = 1.05;
        }
        this.triggerMemory('touch_petal', 0.6);
        return true;
      }
    }

    // 11. Interior Airlock Exit back outside (preserves all greenhouse progress!)
    const distExit = Math.hypot(
      this.fpPos.x - INTERIOR_AIRLOCK_POS.x,
      this.fpPos.z - INTERIOR_AIRLOCK_POS.z
    );
    if (
      distExit < 2.2 &&
      !this.isLetterSequenceActive() &&
      this.state !== 'flower_being_carried' &&
      !this.carriedSecondarySpecies
    ) {
      this.beginExitGreenhouse(thirdPersonPos);
      return true;
    }

    return false;
  }

  private enterRestingMode() {
    this.isRestingAtWindow = true;
    this.fpYaw = -0.38; // look out through NE panoramic glass with Heaven's Garden beside
    this.fpPitch = 0.08;
    this.audio.setAudioMode('resting');
    this.triggerMemory('observation_window', 0.85);
    this.emitUiSnapshot(true);
  }

  private exitRestingMode() {
    if (!this.isRestingAtWindow) return;
    this.isRestingAtWindow = false;
    this.audio.setAudioMode(this.heroReplanted ? 'garden' : 'greenhouse');
    this.emitUiSnapshot(true);
  }

  public handleEscape(): boolean {
    if (this.isJournalOpen) {
      this.toggleJournal();
      return true;
    }
    if (this.isRestingAtWindow) {
      this.exitRestingMode();
      return true;
    }
    if (this.state === 'letter_reading' || this.state === 'letter_open') {
      this.closeLetter();
      return true;
    }
    return false;
  }

  public closeLetter() {
    if (this.state !== 'letter_reading' && this.state !== 'letter_open') return;
    this.memoryManager.clearActive();
    this.state = 'letter_closing';
    this.handsRig?.setAction('fold_letter');
    this.audio.playLetterFoldClose();
    this.audio.setAudioMode('greenhouse');
    this.emitUiSnapshot(true);
  }

  private beginEnterGreenhouse() {
    if (!this.exterior || !this.interior || !this.handsRig) return;
    this.isEnteringAirlock = true;
    this.airlockAnimTimer = 0;
    this.exterior.setDoorOpen(true);
    this.audio.playAirlockOpen();
    audioEngine.setExternalAmbientDuck(true);
    this.audio.startGreenhouseSanctuaryAudio();
    this.audio.setAudioMode(this.heroReplanted ? 'garden' : 'greenhouse');
    this.emitUiSnapshot(true);
  }

  private beginExitGreenhouse(thirdPersonPos: THREE.Vector3) {
    if (!this.exterior || !this.handsRig) return;
    this.stopPouring();
    this.exitRestingMode();
    this.holdingWateringCanForFreeCare = false;
    this.isExitingAirlock = true;
    this.airlockAnimTimer = 0;
    this.closeupMode = 'none';
    this.exterior.setDoorOpen(true);
    this.audio.playAirlockOpen();
    this.audio.stopGreenhouseSanctuaryAudio(1.0);
    audioEngine.setExternalAmbientDuck(false);
    thirdPersonPos.copy(AIRLOCK_TRIGGER_POS);
    const exitGroundY =
      this.sampleMeshesGroundY(
        this.exterior.walkableGroundMeshes,
        AIRLOCK_TRIGGER_POS.x,
        AIRLOCK_TRIGGER_POS.z
      ) ?? HAVEN_BASE_Y;
    thirdPersonPos.y = exitGroundY - GROUND_FOOT_EMBED;
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.emitUiSnapshot(true);
  }

  public update(
    delta: number,
    elapsed: number,
    thirdPersonPos: THREE.Vector3,
    playerGroup: THREE.Group,
    keysDown: Set<string>,
    controls: PlayerControls
  ) {
    if (this.disposed || this.state === 'locked') return;

    this.pathway?.update(delta, elapsed);
    this.exterior?.update(delta, elapsed);

    const maturedCount =
      (this.bloomProgress >= 0.98 ? 1 : 0) +
      (this.interior?.secondaryBeds.filter((b) => b.growth >= 0.98).length ?? 0);

    if (this.interior) {
      this.interior.update(delta, elapsed, this.fpPos, this.env, maturedCount);
    }

    if (this.discoveryBannerTimer > 0) {
      this.discoveryBannerTimer = Math.max(0, this.discoveryBannerTimer - delta);
    }
    if (this.cameraRevealTimer > 0) {
      this.cameraRevealTimer = Math.max(0, this.cameraRevealTimer - delta);
    }
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer = Math.max(0, this.statusBannerTimer - delta);
      if (this.statusBannerTimer === 0) {
        this.statusBannerText = null;
        this.emitUiSnapshot(true);
      }
    }

    // Pathway activation completion check
    if (this.state === 'pathway_activating') {
      this.pathwayTimer += delta;
      if (this.pathway?.isPathwayAccessible() || this.pathwayTimer > 3.8) {
        this.state = 'pathway_available';
        this.milestoneState = 'pathway_available';
        this.emitUiSnapshot(true);
      }
    }

    // Airlock Enter Animation: third-person -> smooth glide into first-person inside greenhouse
    if (this.isEnteringAirlock && this.exterior && this.interior && this.handsRig) {
      this.airlockAnimTimer += delta;
      const t = Math.min(1, this.airlockAnimTimer / 1.6);
      const ease = t * t * (3 - 2 * t);

      thirdPersonPos.lerpVectors(AIRLOCK_TRIGGER_POS, AIRLOCK_ENTRY_POS, ease);
      const enterGroundY =
        this.sampleMeshesGroundY(
          this.exterior.walkableGroundMeshes,
          thirdPersonPos.x,
          thirdPersonPos.z
        ) ?? HAVEN_BASE_Y;
      thirdPersonPos.y = enterGroundY - GROUND_FOOT_EMBED;
      playerGroup.position.copy(thirdPersonPos);
      playerGroup.rotation.y = Math.PI;

      this.fpBlend = ease;
      this.fpPos.set(0, HAVEN_BASE_Y, THREE.MathUtils.lerp(-81.2, -84.2, ease));
      this.fpYaw = 0;
      this.fpPitch = -0.05;

      playerGroup.visible = ease < 0.72;
      this.handsRig.rootGroup.visible = ease >= 0.72;

      const eyePos = new THREE.Vector3(
        this.fpPos.x,
        this.fpPos.y + EYE_HEIGHT,
        this.fpPos.z
      );
      this.camera.position.lerp(eyePos, 1 - Math.exp(-8 * delta));
      _lookTarget.set(0, HAVEN_BASE_Y + 1.35, GREENHOUSE_CENTER_Z);
      this.camera.lookAt(_lookTarget);
      this.camera.fov = THREE.MathUtils.lerp(50, 64, ease);
      this.camera.updateProjectionMatrix();

      if (t >= 1) {
        this.isEnteringAirlock = false;
        this.fpBlend = 1;
        playerGroup.visible = false;
        this.handsRig.rootGroup.visible = true;
        this.exterior.setDoorOpen(false);

        if (
          this.milestoneState === 'haven_arrived' ||
          this.milestoneState === 'pathway_available' ||
          this.milestoneState === 'pathway_activating'
        ) {
          this.state = 'greenhouse_entered';
          this.audio.playSystemStartup();
          this.interior.updateMachineScreen('system_initialized', 0);
          this.actionLockTimer = 1.1;
          this.pendingStateAfterAction = 'seedling_collection_available';
        } else {
          this.state = this.milestoneState;
          this.syncHandsAndPropsForState();
        }
        this.emitUiSnapshot(true);
      }
      this.handsRig.update(delta, elapsed, 0, false);
      return;
    }

    // Airlock Exit Animation
    if (this.isExitingAirlock && this.exterior && this.handsRig) {
      this.airlockAnimTimer += delta;
      const t = Math.min(1, this.airlockAnimTimer / 1.1);
      const ease = t * t * (3 - 2 * t);
      this.fpBlend = 1 - ease;
      if (ease > 0.35) {
        this.handsRig.rootGroup.visible = false;
        playerGroup.visible = true;
      }
      this.camera.fov = THREE.MathUtils.lerp(64, 50, ease);
      this.camera.updateProjectionMatrix();
      if (t >= 1) {
        this.isExitingAirlock = false;
        this.fpBlend = 0;
        this.state = 'haven_arrived';
        this.exterior.setDoorOpen(false);
        this.emitUiSnapshot(true);
      }
      return;
    }

    // Active First-Person Greenhouse Experience
    if (this.isFirstPersonMode() && this.interior && this.handsRig) {
      playerGroup.visible = false;
      this.handsRig.rootGroup.visible = true;

      if (Math.abs(this.camera.fov - 64) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 64, 6, delta);
        this.camera.updateProjectionMatrix();
      }

      // Environmental Systems subtle live drift
      this.updateEnvironmentSimulation(delta);

      // Update Memory Flashbacks + Audio/Lighting atmosphere
      this.activeMemory = this.memoryManager.update(delta);
      const memActive = this.activeMemory !== null;
      if (memActive && !this.wasMemoryActive && this.isLetterSequenceActive()) {
        this.audio.setAudioMode('memory');
      } else if (!memActive && this.wasMemoryActive && this.isLetterSequenceActive()) {
        this.audio.setAudioMode('letter');
      }
      this.wasMemoryActive = memActive;

      // Brief return-to-idle timer for non-story panel/touch/secondary pickup animations
      if (this.panelOperateTimer > 0) {
        this.panelOperateTimer -= delta;
        if (this.panelOperateTimer <= 0) {
          this.panelOperateTimer = 0;
          const nextHand =
            this.restoreHandActionAfterTouch ??
            (this.holdingWateringCanForFreeCare ? 'carry_watering_can' : 'idle');
          this.restoreHandActionAfterTouch = null;
          if (!this.isJournalOpen && this.actionLockTimer <= 0) {
            this.handsRig.setAction(nextHand);
          }
        }
      }

      // Timed main story state advancement
      if (this.actionLockTimer > 0) {
        this.actionLockTimer -= delta;
        if (this.actionLockTimer <= 0 && this.pendingStateAfterAction) {
          const next = this.pendingStateAfterAction;
          this.pendingStateAfterAction = null;
          this.onTimedStateTransition(next);
        }
      }

      // Pouring Water Simulation (Central Bed, Secondary Beds, or Heaven's Garden Rose)
      if (this.pouringActive) {
        const target = this.getPourTargetForCurrentPosition();
        if (!target || this.env.reservoirPct <= 0.5) {
          this.stopPouring();
        } else {
          this.env.reservoirPct = Math.max(0, this.env.reservoirPct - delta * 2.2);
          this.env.humidityPct = Math.min(88, this.env.humidityPct + delta * 1.4);

          if (target.kind === 'central' && this.state === 'watering_in_progress') {
            this.wateringProgress = Math.min(1, this.wateringProgress + delta * 0.34);
            this.interior.addMoisture(delta * 0.34);
            this.markJournalSpecies('pink_rose', {
              watered: true,
              growthStage: 0.2 + this.wateringProgress * 0.35,
            });
            if (this.wateringProgress >= 1) {
              this.stopPouring();
              this.state = 'flower_blooming';
              this.milestoneState = 'flower_blooming';
              this.handsRig.setAction('idle');
              this.interior.setWateringStationVisible(true, false);
              this.audio.playFlowerBloom();
              this.interior.updateMachineScreen('flower_blooming', 3);
              this.triggerMemory('water_plant', 0.45);
              this.emitUiSnapshot(true);
            }
          } else if (target.kind === 'garden' && this.heroReplanted) {
            this.gardenWaterProgress = Math.min(1, this.gardenWaterProgress + delta * 0.42);
            this.interior.addGardenMoisture(delta * 0.42);
            if (this.state === 'flower_replanted' && this.gardenWaterProgress >= 1) {
              this.stopPouring();
              this.holdingWateringCanForFreeCare = false;
              this.handsRig.setAction('idle');
              this.interior.setWateringStationVisible(true, false);
              this.state = 'level_completed';
              this.milestoneState = 'level_completed';
              this.gardenResolutionCamTimer = 2.6;
              this.audio.startHeavensGardenResolution();
              this.interior.updateMachineScreen('level_completed', 5);
              this.emitUiSnapshot(true);
            }
          } else if (target.secondaryBed) {
            const sb = target.secondaryBed;
            sb.moisture = Math.min(1, sb.moisture + delta * 0.38);
            sb.watered = true;
            this.markJournalSpecies(sb.speciesId, {
              discovered: true,
              planted: true,
              watered: true,
              growthStage: Math.max(0.25, sb.growth),
              matured: sb.growth >= 0.99,
            });
          }
        }
      }

      // Sync Secondary Bed Journal Growth Progress smoothly
      for (const sb of this.interior.secondaryBeds) {
        if (sb.planted && sb.watered) {
          this.markJournalSpecies(sb.speciesId, {
            watered: true,
            growthStage: sb.growth,
            matured: sb.growth >= 0.99,
          });
        }
      }

      // Continuous water stream & droplets
      this.handsRig.getWaterSpoutWorldPos(_spoutWorldPos);
      this.interior.updatePourStream(this.pouringActive, _spoutWorldPos, delta);

      // Multi-stage Hero Flower Bloom Animation
      if (this.state === 'flower_blooming') {
        this.bloomProgress = Math.min(1, this.bloomProgress + delta * 0.16);
        this.interior.setBloomProgress(this.bloomProgress);
        this.markJournalSpecies('pink_rose', {
          growthStage: 0.55 + this.bloomProgress * 0.45,
          matured: this.bloomProgress >= 0.99,
        });
        if (this.bloomProgress >= 1) {
          this.state = 'flower_interaction_available';
          this.milestoneState = 'flower_interaction_available';
          this.interior.updateMachineScreen('flower_interaction_available', 4);
          this.audio.playInstructionTone();
          this.emitUiSnapshot(true);
        }
      }

      // 5-Phase Spotlight Letter Animation
      if (this.state === 'letter_opening' || this.state === 'letter_reading') {
        this.letterRevealProgress = Math.min(1, this.letterRevealProgress + delta * 0.72);
        this.letterSpotlightAlpha = Math.min(1, this.letterSpotlightAlpha + delta * 0.85);
        if (this.letterRevealProgress > 0.35) {
          this.letterUnfoldProgress = Math.min(1, this.letterUnfoldProgress + delta * 0.48);
        }
        if (
          this.state === 'letter_opening' &&
          this.letterRevealProgress >= 1 &&
          this.letterUnfoldProgress >= 1
        ) {
          this.state = 'letter_reading';
          const mem = this.memoryManager.triggerForLetterPage(
            this.interior.getLetterPageIndex(),
            this.interior.getCurrentLetterPageText()
          );
          if (mem) {
            this.audio.playMemoryCue(mem.mood);
          }
          this.emitUiSnapshot(true);
        }
      } else if (this.state === 'letter_closing') {
        this.letterUnfoldProgress = Math.max(0, this.letterUnfoldProgress - delta * 0.78);
        if (this.letterUnfoldProgress < 0.45) {
          this.letterRevealProgress = Math.max(0, this.letterRevealProgress - delta * 0.65);
        }
        this.letterSpotlightAlpha = Math.max(0, this.letterSpotlightAlpha - delta * 0.58);
        if (
          this.letterUnfoldProgress <= 0 &&
          this.letterRevealProgress <= 0 &&
          this.letterSpotlightAlpha <= 0.02
        ) {
          this.letterSpotlightAlpha = 0;
          this.closeupMode = 'none';
          this.handsRig.setAction('idle');
          this.state = 'replanting_available';
          this.milestoneState = 'replanting_available';
          this.interior.updateMachineScreen('replanting_available', 4);
          this.audio.playInstructionTone();
          this.emitUiSnapshot(true);
        }
      } else {
        this.letterRevealProgress = 0;
        this.letterUnfoldProgress = 0;
        this.letterSpotlightAlpha = Math.max(0, this.letterSpotlightAlpha - delta * 2.0);
      }

      this.gardenWarmBoost = THREE.MathUtils.damp(
        this.gardenWarmBoost,
        this.state === 'level_completed' ? 1 : 0,
        2.0,
        delta
      );

      this.interior.setSpotlightAndMemoryVisuals(
        this.letterSpotlightAlpha,
        this.activeMemory ? this.activeMemory.alpha : 0,
        this.gardenWarmBoost
      );
      this.interior.updateLetterTransform(
        this.letterRevealProgress,
        this.letterUnfoldProgress,
        this.camera
      );

      // Gentle idle memory while exploring Heaven's Garden peacefully
      if (this.state === 'level_completed' && !this.isRestingAtWindow && !this.isJournalOpen) {
        this.idleGardenTimer += delta;
        if (this.idleGardenTimer > 18) {
          this.idleGardenTimer = 0;
          this.triggerMemory('idle_garden', 0.45);
        }
      }

      // First-Person Movement
      const hasMoveInput =
        keysDown.has('up') ||
        keysDown.has('down') ||
        keysDown.has('left') ||
        keysDown.has('right') ||
        controls.forward ||
        controls.backward ||
        controls.left ||
        controls.right ||
        Math.hypot(controls.joystickVector.x, controls.joystickVector.y) > 0.15;

      if (this.isRestingAtWindow && hasMoveInput) {
        this.exitRestingMode();
      }
      if (this.gardenResolutionCamTimer > 0 && hasMoveInput) {
        this.gardenResolutionCamTimer = 0;
      }

      const freezeWalk =
        this.actionLockTimer > 0 ||
        this.closeupMode === 'plant' ||
        this.closeupMode === 'flower' ||
        this.closeupMode === 'letter' ||
        this.closeupMode === 'garden_plant' ||
        this.isLetterSequenceActive() ||
        this.isJournalOpen ||
        this.isRestingAtWindow;

      let moveSpeedNorm = 0;
      if (!freezeWalk) {
        let axisF = 0;
        let axisR = 0;
        if (keysDown.has('up') || controls.forward) axisF += 1;
        if (keysDown.has('down') || controls.backward) axisF -= 1;
        if (keysDown.has('right') || controls.right) axisR += 1;
        if (keysDown.has('left') || controls.left) axisR -= 1;
        if (controls.joystickVector.x !== 0 || controls.joystickVector.y !== 0) {
          axisR = controls.joystickVector.x;
          axisF = -controls.joystickVector.y;
        }

        _fpFwd.set(-Math.sin(this.fpYaw), 0, -Math.cos(this.fpYaw));
        _fpRight.crossVectors(_fpFwd, _worldUp).normalize();

        const maxWalk = 4.2;
        if (axisF !== 0 || axisR !== 0) {
          const len = Math.hypot(axisF, axisR);
          const nf = axisF / len;
          const nr = axisR / len;
          const vx = (_fpFwd.x * nf + _fpRight.x * nr) * maxWalk;
          const vz = (_fpFwd.z * nf + _fpRight.z * nr) * maxWalk;
          const acc = 1 - Math.exp(-14 * delta);
          this.fpVel.x = THREE.MathUtils.lerp(this.fpVel.x, vx, acc);
          this.fpVel.z = THREE.MathUtils.lerp(this.fpVel.z, vz, acc);
        } else {
          const dec = 1 - Math.exp(-16 * delta);
          this.fpVel.x = THREE.MathUtils.lerp(this.fpVel.x, 0, dec);
          this.fpVel.z = THREE.MathUtils.lerp(this.fpVel.z, 0, dec);
        }

        this.fpPos.x += this.fpVel.x * delta;
        this.fpPos.z += this.fpVel.z * delta;
        this.interior.resolveInteriorCollision(this.fpPos);
        moveSpeedNorm = Math.min(1, Math.hypot(this.fpVel.x, this.fpVel.z) / maxWalk);
      } else {
        this.fpVel.set(0, 0, 0);
      }

      // Smooth Rest & Observe height blend + Close-up framing
      this.restingBlend = THREE.MathUtils.damp(
        this.restingBlend,
        this.isRestingAtWindow ? 1 : 0,
        4.5,
        delta
      );
      this.closeupFocusWeight = THREE.MathUtils.damp(
        this.closeupFocusWeight,
        this.closeupMode !== 'none' ? 1 : 0,
        5.5,
        delta
      );

      if (this.isRestingAtWindow) {
        this.fpPos.x = THREE.MathUtils.damp(this.fpPos.x, OBSERVATION_BENCH_POS.x, 4.5, delta);
        this.fpPos.z = THREE.MathUtils.damp(this.fpPos.z, OBSERVATION_BENCH_POS.z + 0.12, 4.5, delta);
      }

      const targetEyeY =
        HAVEN_BASE_Y + THREE.MathUtils.lerp(EYE_HEIGHT, SEATED_EYE_HEIGHT, this.restingBlend);
      _camGoalPos.set(this.fpPos.x, targetEyeY, this.fpPos.z);

      if (this.gardenResolutionCamTimer > 0) {
        this.gardenResolutionCamTimer = Math.max(0, this.gardenResolutionCamTimer - delta);
        const resCamPos = new THREE.Vector3(0.45, HAVEN_BASE_Y + 1.58, -103.5);
        this.camera.position.lerp(resCamPos, 1 - Math.exp(-2.8 * delta));
        _lookTarget.set(
          HEAVENS_GARDEN_MOUND_POS.x - 0.35,
          HAVEN_BASE_Y + 1.22,
          HEAVENS_GARDEN_MOUND_POS.z - 0.95
        );
        this.camera.lookAt(_lookTarget);
        this.fpYaw = Math.atan2(
          this.camera.position.x - _lookTarget.x,
          this.camera.position.z - _lookTarget.z
        );
      } else if (this.closeupMode === 'flower' || this.closeupMode === 'letter') {
        const dirToPlayer = new THREE.Vector3(
          this.fpPos.x - STATION_PLANT_BED_POS.x,
          0,
          this.fpPos.z - STATION_PLANT_BED_POS.z
        );
        if (dirToPlayer.lengthSq() < 0.01) dirToPlayer.set(0, 0, 1);
        dirToPlayer.normalize();
        const closePos = new THREE.Vector3(
          STATION_PLANT_BED_POS.x + dirToPlayer.x * 2.45,
          HAVEN_BASE_Y + EYE_HEIGHT + 0.14,
          STATION_PLANT_BED_POS.z + dirToPlayer.z * 2.45
        );
        _camGoalPos.lerp(closePos, this.closeupFocusWeight);
        this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-8 * delta));
        _lookTarget.set(
          STATION_PLANT_BED_POS.x,
          HAVEN_BASE_Y + (this.closeupMode === 'letter' ? 1.82 : 1.72),
          STATION_PLANT_BED_POS.z
        );
        this.camera.lookAt(_lookTarget);
      } else if (this.closeupMode === 'garden_plant') {
        const closePos = new THREE.Vector3(
          HEAVENS_GARDEN_MOUND_POS.x + 0.85,
          HAVEN_BASE_Y + 1.38,
          HEAVENS_GARDEN_MOUND_POS.z + 1.45
        );
        _camGoalPos.lerp(closePos, this.closeupFocusWeight);
        this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-7 * delta));
        _lookTarget.set(
          HEAVENS_GARDEN_MOUND_POS.x - 0.15,
          HAVEN_BASE_Y + 0.62,
          HEAVENS_GARDEN_MOUND_POS.z - 0.25
        );
        this.camera.lookAt(_lookTarget);
      } else {
        this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-16 * delta));
        const euler = new THREE.Euler(this.fpPitch, this.fpYaw, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(euler);
      }

      this.handsRig.update(delta, elapsed, moveSpeedNorm, this.pouringActive);
    }

    if (elapsed - this.lastUiEmitTime > 0.08) {
      this.lastUiEmitTime = elapsed;
      this.emitUiSnapshot(false);
    }
  }

  private updateEnvironmentSimulation(delta: number) {
    const targetTemp = 21.8 + (this.env.growLightLevel - 1.0) * 2.1 + (this.env.ventilationOn ? -0.4 : 1.1);
    this.env.temperatureC = THREE.MathUtils.damp(this.env.temperatureC, targetTemp, 0.35, delta);

    const targetHumid = this.env.ventilationOn ? 64 : 78;
    this.env.humidityPct = THREE.MathUtils.damp(this.env.humidityPct, targetHumid, 0.25, delta);

    const targetCondensation = this.env.ventilationOn
      ? Math.max(0.08, (this.env.humidityPct - 62) * 0.008)
      : Math.min(0.85, (this.env.humidityPct - 52) * 0.024);
    this.env.condensationLevel = THREE.MathUtils.damp(
      this.env.condensationLevel,
      targetCondensation,
      0.3,
      delta
    );

    this.envSyncTimer += delta;
    if (this.envSyncTimer > 2.2 && this.interior) {
      this.envSyncTimer = 0;
      this.interior.renderEnvMonitor(this.env);
    }
  }

  private onTimedStateTransition(next: VerdantHavenState) {
    if (!this.interior || !this.handsRig) return;

    if (next === 'seedling_collection_available') {
      this.state = 'seedling_collection_available';
      this.milestoneState = 'seedling_collection_available';
      this.interior.updateMachineScreen('seedling_collection_available', 1);
      this.audio.playInstructionTone();
    } else if (next === 'planting_available') {
      this.state = 'planting_available';
      this.milestoneState = 'planting_available';
      this.handsRig.setAction('carry_seedling');
      this.interior.updateMachineScreen('planting_available', 1);
      this.audio.playInstructionTone();
    } else if (next === 'watering_available') {
      this.closeupMode = 'none';
      this.state = 'watering_available';
      this.milestoneState = 'watering_available';
      this.handsRig.setAction('idle');
      this.interior.setPlantedSeedlingVisible(true);
      this.interior.setWateringStationVisible(true, true);
      this.interior.updateMachineScreen('watering_available', 2);
      this.audio.playInstructionTone();
    } else if (next === 'watering_in_progress') {
      this.state = 'watering_in_progress';
      this.milestoneState = 'watering_in_progress';
      this.handsRig.setAction('carry_watering_can');
      this.interior.updateMachineScreen('watering_in_progress', 3);
      this.audio.playInstructionTone();
    } else if (next === 'letter_opening') {
      this.closeupMode = 'letter';
      this.state = 'letter_opening';
      this.letterRevealProgress = 0;
      this.letterUnfoldProgress = 0;
      this.letterSpotlightAlpha = 0;
      this.interior.setLetterPage(0);
      this.interior.triggerPetalFallAndLetterReveal();
      this.audio.playPetalFall();
      this.audio.playLetterRiseAndUnfold();
      this.audio.setAudioMode('letter');
      this.handsRig.setAction('receive_letter');
      this.interior.updateMachineScreen('letter_reading', 4);
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } else if (next === 'flower_replanted') {
      this.closeupMode = 'none';
      this.heroReplanted = true;
      this.interior.placeHeroFlowerInHeavensGarden();
      this.handsRig.setAction('idle');
      this.interior.setWateringStationVisible(
        !this.holdingWateringCanForFreeCare,
        !this.holdingWateringCanForFreeCare
      );
      this.state = 'flower_replanted';
      this.milestoneState = 'flower_replanted';
      this.markJournalSpecies('pink_rose', { replanted: true, matured: true, growthStage: 1 });
      this.interior.updateMachineScreen('flower_replanted', 4);
      this.audio.playInstructionTone();
    }
    this.emitUiSnapshot(true);
  }

  private syncHandsAndPropsForState() {
    if (!this.interior || !this.handsRig) return;
    const s = this.state;
    if (s === 'planting_available') {
      this.handsRig.setCarriedSpecies('pink_rose');
      this.handsRig.setAction('carry_seedling');
      this.interior.setDeskSeedlingVisible(false);
    } else if (s === 'watering_available') {
      this.handsRig.setAction('idle');
      this.interior.setPlantedSeedlingVisible(true);
      this.interior.setWateringStationVisible(true, true);
    } else if (s === 'watering_in_progress') {
      this.handsRig.setAction('carry_watering_can');
      this.interior.setPlantedSeedlingVisible(true);
      this.interior.setWateringStationVisible(false, false);
    } else if (s === 'flower_interaction_available' || s === 'replanting_available') {
      this.handsRig.setAction('idle');
      this.interior.setBloomProgress(1);
    } else if (s === 'flower_being_carried') {
      this.interior.liftHeroFlowerFromCentralBed();
      this.handsRig.setAction('carry_hero_flower');
      this.interior.setGardenMoundHighlight(true);
    } else if (s === 'flower_replanted' || s === 'level_completed') {
      this.heroReplanted = true;
      this.interior.placeHeroFlowerInHeavensGarden();
      this.handsRig.setAction('idle');
      if (s === 'level_completed') {
        this.audio.setAudioMode('garden');
      }
    }
  }

  public getPathwayRevealCamera(): { position: THREE.Vector3; lookAt: THREE.Vector3 } | null {
    if (this.cameraRevealTimer <= 0) return null;
    return {
      position: new THREE.Vector3(12, 11.5, -14),
      lookAt: new THREE.Vector3(0, HAVEN_BASE_Y + 2.5, HAVEN_CENTER_Z + 8),
    };
  }

  private computePrompt(): {
    promptText: string | null;
    promptSubtext: string | null;
    promptKey: string | null;
    secondaryPromptText: string | null;
    secondaryPromptKey: string | null;
    canHoldPour: boolean;
  } {
    const empty = {
      promptText: null,
      promptSubtext: null,
      promptKey: null,
      secondaryPromptText: null,
      secondaryPromptKey: null,
      canHoldPour: false,
    };

    if (
      this.isAirlockTransitioning() ||
      this.actionLockTimer > 0 ||
      !this.isFirstPersonMode() ||
      !this.interior
    ) {
      return empty;
    }

    if (this.isJournalOpen) {
      return empty;
    }

    if (this.isRestingAtWindow) {
      return {
        ...empty,
        promptText: 'Stand Up from Bench',
        promptSubtext: 'Or move with WASD to resume walking',
        promptKey: 'E',
      };
    }

    if (this.state === 'letter_reading' || this.state === 'letter_open') {
      return {
        ...empty,
        promptText: 'Fold & Put Away Letter',
        promptSubtext: 'Press Esc or E when ready to move to Heaven’s Garden',
        promptKey: 'Esc',
      };
    }

    if (this.isLetterSequenceActive()) {
      return empty;
    }

    const distBed = Math.hypot(
      this.fpPos.x - STATION_PLANT_BED_POS.x,
      this.fpPos.z - STATION_PLANT_BED_POS.z
    );
    const distGardenMound = Math.hypot(
      this.fpPos.x - HEAVENS_GARDEN_MOUND_POS.x,
      this.fpPos.z - HEAVENS_GARDEN_MOUND_POS.z
    );

    // 1. Central Bed story actions
    if (this.state === 'planting_available' && distBed < 3.6) {
      return {
        ...empty,
        promptText: 'Plant Seedling in Soil',
        promptSubtext: 'Place Blush Rose into central planting bed',
        promptKey: 'E',
      };
    }
    if (this.state === 'watering_in_progress' && distBed < 3.6) {
      return {
        ...empty,
        promptText: this.pouringActive ? 'Pouring Water...' : 'Pour Water onto Seedling',
        promptSubtext: 'Hold E or Left Mouse Button to pour',
        promptKey: 'E',
        canHoldPour: true,
      };
    }
    if (this.state === 'flower_interaction_available' && distBed < 3.6) {
      return {
        ...empty,
        promptText: 'Inspect Bloomed Flower',
        promptSubtext: 'Reach out gently toward the blossom',
        promptKey: 'E',
      };
    }
    if (
      this.state === 'replanting_available' &&
      distBed < 3.6 &&
      !this.carriedSecondarySpecies &&
      !this.holdingWateringCanForFreeCare
    ) {
      return {
        ...empty,
        promptText: 'Lift Bloomed Rose',
        promptSubtext: "Carry north into Heaven's Garden sanctuary",
        promptKey: 'E',
      };
    }

    // 2. Heaven's Garden Mound actions
    if (this.state === 'flower_being_carried' && distGardenMound < 2.6) {
      return {
        ...empty,
        promptText: "Plant Rose in Heaven's Garden",
        promptSubtext: 'Set the bloomed specimen permanently into the sanctuary bed',
        promptKey: 'E',
      };
    }
    if (this.heroReplanted && distGardenMound < 2.8) {
      if (this.holdingWateringCanForFreeCare) {
        return {
          ...empty,
          promptText: this.pouringActive ? 'Pouring Water...' : "Water Heaven's Garden Rose",
          promptSubtext: 'Hold E or Left Mouse Button to hydrate',
          promptKey: 'E',
          canHoldPour: true,
        };
      }
      if (this.state === 'flower_replanted') {
        return {
          ...empty,
          promptText: 'Hydration Vessel Needed',
          promptSubtext: 'Collect the watering vessel at the right-wing irrigation station',
          promptKey: null,
        };
      }
      if (this.state === 'level_completed' && !this.carriedSecondarySpecies) {
        return {
          ...empty,
          promptText: 'Gently Touch Bloomed Rose',
          promptSubtext: 'Rosa caelestis · Rooted in Heaven’s Garden',
          promptKey: 'E',
        };
      }
    }

    // 3. Secondary Botanical Beds (plant carried species, water, touch, rotate)
    const nearbySb = this.getNearbySecondaryBed(2.2);
    if (nearbySb) {
      const meta = getSpeciesMeta(nearbySb.speciesId);
      if (this.carriedSecondarySpecies === nearbySb.speciesId && !nearbySb.planted) {
        return {
          ...empty,
          promptText: `Plant ${meta.commonName}`,
          promptSubtext: meta.latinName,
          promptKey: 'E',
        };
      }
      if (nearbySb.planted && this.holdingWateringCanForFreeCare) {
        return {
          ...empty,
          promptText: this.pouringActive ? 'Pouring Water...' : `Water ${meta.commonName}`,
          promptSubtext: 'Hold E or Left Mouse Button to water · F to rotate pot',
          promptKey: 'E',
          secondaryPromptText: 'Rotate Container',
          secondaryPromptKey: 'F',
          canHoldPour: true,
        };
      }
      if (nearbySb.planted && !this.carriedSecondarySpecies) {
        return {
          ...empty,
          promptText: `Touch ${meta.commonName}`,
          promptSubtext: `${meta.latinName} · Growth ${Math.round(nearbySb.growth * 100)}%`,
          promptKey: 'E',
          secondaryPromptText: 'Rotate Container',
          secondaryPromptKey: 'F',
        };
      }
    }

    // 4. Supply Desk (5 species tray)
    const distSeedling = Math.hypot(
      this.fpPos.x - STATION_SEEDLING_POS.x,
      this.fpPos.z - STATION_SEEDLING_POS.z
    );
    if (
      distSeedling < 2.8 &&
      !this.carriedSecondarySpecies &&
      !this.holdingWateringCanForFreeCare &&
      this.state !== 'flower_being_carried' &&
      this.state !== 'planting_available'
    ) {
      this.ensureSelectedDeskSpeciesValid();
      const avail = this.getAvailableDeskSpeciesList();
      if (avail.length > 0 && this.isDeskSpeciesAvailable(this.selectedSpeciesId)) {
        const meta = getSpeciesMeta(this.selectedSpeciesId);
        return {
          ...empty,
          promptText: `Collect ${meta.commonName}`,
          promptSubtext:
            this.selectedSpeciesId === 'pink_rose'
              ? `${meta.latinName} · Anchor Specimen`
              : `${meta.latinName} · Optional Sanctuary Variety`,
          promptKey: 'E',
          secondaryPromptText: avail.length > 1 ? 'Switch Species' : null,
          secondaryPromptKey: avail.length > 1 ? 'F' : null,
        };
      }
    }

    // 5. Watering Station
    const distWater = Math.hypot(
      this.fpPos.x - STATION_WATERING_POS.x,
      this.fpPos.z - STATION_WATERING_POS.z
    );
    if (distWater < 2.8 && this.state !== 'flower_being_carried' && !this.carriedSecondarySpecies) {
      if (this.state === 'watering_available') {
        return {
          ...empty,
          promptText: 'Pick Up Watering Vessel',
          promptSubtext: 'Botanical hydration reservoir',
          promptKey: 'E',
        };
      }
      if (
        this.state === 'flower_interaction_available' ||
        this.state === 'replanting_available' ||
        this.state === 'flower_replanted' ||
        this.state === 'level_completed'
      ) {
        return {
          ...empty,
          promptText: this.holdingWateringCanForFreeCare
            ? 'Return Watering Vessel'
            : 'Pick Up Watering Vessel',
          promptSubtext: 'Irrigate Heaven’s Garden or sanctuary pots',
          promptKey: 'E',
        };
      }
    }

    // 6. Environmental Control Panel
    const distEnv = Math.hypot(
      this.fpPos.x - STATION_ENV_PANEL_POS.x,
      this.fpPos.z - STATION_ENV_PANEL_POS.z
    );
    if (distEnv < 2.6 && this.state !== 'flower_being_carried' && !this.carriedSecondarySpecies) {
      return {
        ...empty,
        promptText:
          this.env.reservoirPct < 60
            ? 'Refill Irrigation Reservoir'
            : `Toggle Ventilation (${this.env.ventilationOn ? 'ON' : 'PAUSED'})`,
        promptSubtext: `${this.env.temperatureC.toFixed(1)}°C · ${Math.round(
          this.env.humidityPct
        )}% RH · Grow Lights ${Math.round(this.env.growLightLevel * 100)}%`,
        promptKey: 'E',
        secondaryPromptText: 'Adjust Grow Lights',
        secondaryPromptKey: 'F',
      };
    }

    // 7. Panoramic Observation Bench
    const distBench = Math.hypot(
      this.fpPos.x - OBSERVATION_BENCH_POS.x,
      this.fpPos.z - OBSERVATION_BENCH_POS.z
    );
    if (
      distBench < 2.35 &&
      this.state !== 'flower_being_carried' &&
      !this.carriedSecondarySpecies &&
      !this.holdingWateringCanForFreeCare
    ) {
      return {
        ...empty,
        promptText: 'Rest at Panoramic Window',
        promptSubtext: 'Look out across the nebulas and celestial field',
        promptKey: 'E',
      };
    }

    // 8. Maintenance Robot
    const distRobot = Math.hypot(
      this.fpPos.x - this.interior.robot.position.x,
      this.fpPos.z - this.interior.robot.position.z
    );
    if (distRobot < 2.2) {
      return {
        ...empty,
        promptText: 'Inspect Maintenance Robot',
        promptSubtext: this.interior.robot.getStatusText(),
        promptKey: 'E',
      };
    }

    // 9. Interior Airlock Exit
    const distExit = Math.hypot(
      this.fpPos.x - INTERIOR_AIRLOCK_POS.x,
      this.fpPos.z - INTERIOR_AIRLOCK_POS.z
    );
    if (
      distExit < 2.2 &&
      this.state !== 'flower_being_carried' &&
      !this.carriedSecondarySpecies
    ) {
      return {
        ...empty,
        promptText: 'Exit Greenhouse Airlock',
        promptSubtext: 'Return to exterior asteroid surface',
        promptKey: 'E',
      };
    }

    return empty;
  }

  public updateExteriorProximityPrompt(thirdPersonPos: THREE.Vector3) {
    if (this.state === 'locked' || this.isFirstPersonMode() || !this.exterior) return;
    const nearMain = this.exterior.isNearExteriorAirlock(thirdPersonPos);
    const nearLocked = nearMain ? null : this.exterior.getNearbyLockedDoor(thirdPersonPos);

    const prompt = nearMain
      ? {
          promptText: 'Enter Greenhouse Airlock',
          promptSubtext: 'VH-02 Botanical Sanctuary',
          promptKey: 'E',
          secondaryPromptText: null,
          secondaryPromptKey: null,
          canHoldPour: false,
        }
      : nearLocked
        ? {
            promptText: `${nearLocked.title}`,
            promptSubtext: 'Locked · Future Expedition Sector',
            promptKey: 'E',
            secondaryPromptText: null,
            secondaryPromptKey: null,
            canHoldPour: false,
          }
        : {
            promptText: null,
            promptSubtext: null,
            promptKey: null,
            secondaryPromptText: null,
            secondaryPromptKey: null,
            canHoldPour: false,
          };

    const snap = this.buildSnapshot(prompt, thirdPersonPos);
    const serialized = JSON.stringify(snap);
    if (serialized !== this.lastSnapshotJson) {
      this.lastSnapshotJson = serialized;
      this.onUiChange(snap);
    }
  }

  private buildSnapshot(
    prompt: {
      promptText: string | null;
      promptSubtext: string | null;
      promptKey: string | null;
      secondaryPromptText: string | null;
      secondaryPromptKey: string | null;
      canHoldPour: boolean;
    },
    thirdPersonPos?: THREE.Vector3
  ): VerdantHavenUiSnapshot {
    const instKey =
      this.state === 'greenhouse_entered'
        ? 'system_initialized'
        : this.state === 'letter_opening' ||
            this.state === 'letter_closing' ||
            this.state === 'letter_open'
          ? 'letter_reading'
          : this.state;

    const inst = this.interior?.getInstructionForState(instKey) ?? {
      header: 'VH-02 BOTANICAL SANCTUARY',
      lines: [],
    };

    const stepIndex =
      this.state === 'seedling_collection_available' || this.state === 'planting_available'
        ? 1
        : this.state === 'watering_available'
          ? 2
          : this.state === 'watering_in_progress' || this.state === 'flower_blooming'
            ? 3
            : this.state === 'flower_interaction_available' ||
                this.state === 'letter_revealing' ||
                this.state === 'letter_opening' ||
                this.state === 'letter_reading' ||
                this.state === 'letter_closing' ||
                this.state === 'letter_open'
              ? 4
              : this.state === 'replanting_available' ||
                  this.state === 'flower_being_carried' ||
                  this.state === 'flower_replanted' ||
                  this.state === 'level_completed'
                ? 5
                : 0;

    const tpZ = thirdPersonPos?.z ?? 0;
    const isOnPathway =
      !this.isFirstPersonMode() &&
      this.state !== 'locked' &&
      tpZ <= PATHWAY_START_Z &&
      tpZ >= PATHWAY_END_Z;
    const isOnHavenExterior =
      !this.isFirstPersonMode() && this.state !== 'locked' && tpZ < PATHWAY_END_Z;

    return {
      state: this.state,
      isUnlocked: this.isUnlocked(),
      isOnPathway,
      isOnHavenExterior,
      isInsideGreenhouse: this.isFirstPersonMode(),
      isFirstPerson: this.isFirstPersonMode(),
      isPointerLocked: this.isPointerLocked,
      promptText: prompt.promptText,
      promptSubtext: prompt.promptSubtext,
      promptKey: prompt.promptKey,
      secondaryPromptText: prompt.secondaryPromptText,
      secondaryPromptKey: prompt.secondaryPromptKey,
      canHoldPour: prompt.canHoldPour,
      wateringProgress:
        this.state === 'flower_replanted' ? this.gardenWaterProgress : this.wateringProgress,
      bloomProgress: this.bloomProgress,
      discoveryBannerVisible: this.discoveryBannerTimer > 0,
      machineHeader: inst.header,
      machineLines: inst.lines,
      stepIndex,
      letterLoadError: this.interior?.getPoemLoadError() ?? null,
      letterPage: this.interior?.getLetterPageIndex() ?? 0,
      letterTotalPages: this.interior?.getLetterPageCount() ?? 1,
      isReadingLetter: this.state === 'letter_reading' || this.state === 'letter_open',
      isRestingAtWindow: this.isRestingAtWindow,
      isJournalOpen: this.isJournalOpen,
      journalPage: this.journalPage,
      journalEntries: this.journalEntries.map((e) => ({ ...e })),
      selectedSpeciesId: this.selectedSpeciesId,
      environment: { ...this.env },
      robotStatusText: this.interior?.robot.getStatusText() ?? 'Humidity levels stable.',
      activeMemory: this.activeMemory ? { ...this.activeMemory } : null,
      heroReplanted: this.heroReplanted,
      statusBannerText: this.statusBannerText,
    };
  }

  private emitUiSnapshot(force: boolean) {
    const prompt = this.computePrompt();
    const snap = this.buildSnapshot(prompt);
    const serialized = JSON.stringify(snap);
    if (force || serialized !== this.lastSnapshotJson) {
      this.lastSnapshotJson = serialized;
      this.onUiChange(snap);
    }
  }

  public resetToLocked() {
    this.stopPouring();
    this.audio.stopGreenhouseSanctuaryAudio(0.1);
    audioEngine.setExternalAmbientDuck(false);
    this.memoryManager.resetSession();

    if (this.handsRig) {
      this.camera.remove(this.handsRig.rootGroup);
      this.handsRig.dispose();
      this.handsRig = null;
    }
    if (this.pathway) {
      this.scene.remove(this.pathway.rootGroup);
      this.pathway.dispose();
      this.pathway = null;
    }
    if (this.exterior) {
      this.scene.remove(this.exterior.rootGroup);
      this.exterior.dispose();
      this.exterior = null;
    }
    if (this.interior) {
      this.scene.remove(this.interior.rootGroup);
      this.interior.dispose();
      this.interior = null;
    }

    this.isInitialized = false;
    this.state = 'locked';
    this.milestoneState = 'locked';
    this.fpBlend = 0;
    this.isEnteringAirlock = false;
    this.isExitingAirlock = false;
    this.wateringProgress = 0;
    this.gardenWaterProgress = 0;
    this.bloomProgress = 0;
    this.holdingWateringCanForFreeCare = false;
    this.carriedSecondarySpecies = null;
    this.selectedSpeciesId = 'pink_rose';
    this.journalEntries = createInitialJournalEntries();
    this.isJournalOpen = false;
    this.journalPage = 0;
    this.isRestingAtWindow = false;
    this.restingBlend = 0;
    this.heroReplanted = false;
    this.gardenWarmBoost = 0;
    this.gardenResolutionCamTimer = 0;
    this.activeMemory = null;
    this.statusBannerText = null;
    this.statusBannerTimer = 0;
    this.letterRevealProgress = 0;
    this.letterUnfoldProgress = 0;
    this.letterSpotlightAlpha = 0;
    this.closeupMode = 'none';
    this.hasPlayedArrival = false;
    this.env = { ...INITIAL_VERDANT_UI_SNAPSHOT.environment };
    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();
    this.onUiChange({ ...INITIAL_VERDANT_UI_SNAPSHOT });
  }

  public dispose() {
    this.disposed = true;
    this.resetToLocked();
    this.audio.dispose();
  }
}
