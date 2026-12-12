import * as THREE from 'three';
import { audioEngine } from '../services/audioEngine';
import { avatarSettings } from '../services/avatarSettings';
import { inputController } from '../services/inputController';
import { settingsStore } from '../services/settingsStore';
import { PlayerControls } from '../types';
import { AsteroidDomeExterior } from './AsteroidDomeExterior';
import {
  CelestialPathway,
  PATHWAY_END_Z,
  PATHWAY_HALF_WIDTH,
  PATHWAY_START_Z,
} from './CelestialPathway';
import { FirstPersonHandsRig } from './FirstPersonHandsRig';
import { resolveInteriorWalkPoint } from './InteriorWalkArea';
import {
  AIRLOCK_DOOR_Z,
  ARCHIVE_CALENDAR_WORLD_POS,
  ARCHIVE_SHELF_YAW,
  CONTROL_CENTER_POS,
  CONTROL_CONSOLE_W_POS,
  FIRST_PERSON_EYE_HEIGHT,
  HAVEN_BASE_Y,
  HAVEN_CENTER_Z,
  INTERIOR_AIRLOCK_EXIT_POS,
  INTERIOR_ENTRY_STAND_POS,
  INTERIOR_FLOOR_Y,
  MAGNETIC_BOARD_WORLD_POS,
  STUDY_DESK_POS,
  STUDY_DESK_YAW,
  WINDOW_CENTER_POS,
  WINDOW_STAND_POS,
} from './layout';
import { DEFAULT_MEMORY_DECK_CONTENT, loadMemoryDeckContent } from './level2Content';
import { Level2AudioManager } from './Level2AudioManager';
import { MemoryDeckInterior } from './MemoryDeckInterior';
import { MemorySequenceManager } from './MemorySequenceManager';
import { RockyBehaviourController } from './RockyBehaviourController';
import {
  ChapterDefinition,
  InteractableArtifactId,
  InspectMode,
  Level2RenderingMoodState,
  MemoryDeckContentData,
  MemoryDeckUiSnapshot,
  WalkableSurfaceBox,
} from './types';

const _fpForward = new THREE.Vector3();
const _fpRight = new THREE.Vector3();
const _fpMove = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _groundRaycaster = new THREE.Raycaster();
const _groundRayOrigin = new THREE.Vector3();
const _groundRayDown = new THREE.Vector3(0, -1, 0);
const _worldUp = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const _camFwd = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _inspectTargetPos = new THREE.Vector3();
const _inspectTargetQuat = new THREE.Quaternion();
const _inspectTiltQuat = new THREE.Quaternion();
const _inspectFlipQuat = new THREE.Quaternion();
const _revealCamPos = new THREE.Vector3(12, 11.5, -14);
const _revealCamLook = new THREE.Vector3(0, HAVEN_BASE_Y + 2.5, HAVEN_CENTER_Z + 8);

const GROUND_FOOT_EMBED = 0.01;

/**
 * Central orchestrator for Level 2 — The Memory Deck.
 * Manages:
 *  - Preserved CelestialPathway + Asteroid 2 permanent observation dome exterior + Airlock transition
 *  - First-person movement & look inside the 5-zone Memory Deck
 *  - Physical object inspection (Diary, 3D flippable Photographs, Folded Letter,
 *    Drawers, Desk Lamp, Cassette Audio Logs, Magnetic Board, Keepsake Box, Calendar, Window)
 *  - Rocky AI companion (actual /models/rocky.glb) & harmonic chimes
 *  - 5 organic Narrative Chapters (Arrival -> The Last Page) & Memory Sequences
 */
export class MemoryDeckManager {
  public pathway: CelestialPathway;
  public readonly exterior: AsteroidDomeExterior;
  public readonly interior: MemoryDeckInterior;
  public readonly handsRig: FirstPersonHandsRig;
  public readonly rocky: RockyBehaviourController;
  public readonly audio = new Level2AudioManager();
  public readonly memoryManager: MemorySequenceManager;

  private content: MemoryDeckContentData = DEFAULT_MEMORY_DECK_CONTENT;

  private unlocked = false;
  private isInsideDome = false;
  private pointerLocked = false;
  private airlockPhase: 'idle' | 'entering' | 'exiting' = 'idle';
  private airlockTimer = 0;
  private cameraRevealTimer = 0;

  private readonly fpPos = INTERIOR_ENTRY_STAND_POS.clone();
  private fpYaw = 0;
  private fpPitch = -0.04;
  private fpSpeedNorm = 0;
  private fpStepTimer = 0;

  private readonly discovered = new Set<InteractableArtifactId>();
  private currentChapterIdx = 0;
  private chapterBannerTimer = 0;
  private endingReached = false;

  // Inspection / Close-Up state
  private inspectMode: InspectMode = 'none';
  private inspectArtifactId: InteractableArtifactId | null = null;
  private diaryPageIdx = 0;
  private inspectedPhotoId: string | null = null;
  private photoFlipped = false;
  private letterPageIdx = 0;
  private letterPages: string[] = [];
  private letterUnfoldAnim = 0;

  // Audio Log & Rocky subtitle timers
  private activeAudioLog: { title: string; transcript: string; remainingSec: number } | null = null;
  private rockyCaption: string | null = null;
  private rockyCaptionTimer = 0;

  private activeTargetId: InteractableArtifactId | null = null;
  private activeTargetLabel: string | null = null;
  private reachHandTimer = 0;
  private waveHandTimer = 0;

  private snapshotTimer = 0;
  private lastPublishedSig = '';
  private outerPlayerPos = new THREE.Vector3(0, 0, 0);
  private preEntryWorldPos = new THREE.Vector3(0, HAVEN_BASE_Y, -75.8);

  private readonly savedCamPos = new THREE.Vector3();
  private readonly inspectFillLight = new THREE.PointLight(0xfff1dc, 0, 1.5, 1.4);
  private unsubAvatar: (() => void) | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    _isSoftwareGl: boolean,
    _maxAniso: number,
    private readonly onSnapshotChange: (snap: MemoryDeckUiSnapshot) => void,
    rockTex?: THREE.Texture
  ) {
    this.pathway = new CelestialPathway();
    this.exterior = new AsteroidDomeExterior(rockTex);
    this.interior = new MemoryDeckInterior(this.content);
    this.handsRig = new FirstPersonHandsRig();
    this.memoryManager = new MemorySequenceManager(this.content);
    this.rocky = new RockyBehaviourController(
      () => this.audio.play('rocky_tap'),
      () => this.audio.play('rocky_chime')
    );

    this.exterior.rootGroup.visible = false;
    this.interior.rootGroup.add(this.rocky.character.rootGroup);
    this.interior.rootGroup.visible = false;
    this.handsRig.rootGroup.visible = false;

    this.handsRig.applyAppearance(avatarSettings.getSnapshot());
    this.unsubAvatar = avatarSettings.subscribe(() => {
      this.handsRig.applyAppearance(avatarSettings.getSnapshot());
    });

    this.inspectFillLight.position.set(0, 0.14, 0.05);
    this.camera.add(this.inspectFillLight);

    this.scene.add(this.pathway.rootGroup);
    this.scene.add(this.exterior.rootGroup);
    this.scene.add(this.interior.rootGroup);
    this.camera.add(this.handsRig.rootGroup);
    if (!this.camera.parent) {
      this.scene.add(this.camera);
    }

    this.letterPages = this.paginateLetter(this.content.letterBody);
    this.interior.props.setLetterPages(this.letterPages);

    loadMemoryDeckContent().then((loaded) => {
      this.content = loaded;
      this.memoryManager.setContent(loaded);
      this.letterPages = this.paginateLetter(loaded.letterBody);
      this.interior.props.refreshContent(loaded, this.letterPages);
      this.publishSnapshot(true);
    });
  }

  private paginateLetter(text: string): string[] {
    const paras = text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (paras.length <= 2) return [paras.join('\n\n')];
    const pages: string[] = [];
    for (let i = 0; i < paras.length; i += 2) {
      pages.push(paras.slice(i, i + 2).join('\n\n'));
    }
    return pages;
  }

  public syncMuteState() {
    this.audio.syncMuteState();
  }

  public unlockFromAlbumCompletion() {
    if (this.unlocked) return;
    this.unlocked = true;
    this.pathway.activate(false);
    this.exterior.rootGroup.visible = true;
    this.cameraRevealTimer = 2.6;
    this.publishSnapshot(true);
  }

  public resetToLocked() {
    this.unlocked = false;
    this.isInsideDome = false;
    this.airlockPhase = 'idle';
    this.cameraRevealTimer = 0;
    this.interior.rootGroup.visible = false;
    this.handsRig.rootGroup.visible = false;
    this.exterior.rootGroup.visible = false;
    this.exterior.setDoorOpen(false);
    this.discovered.clear();
    this.currentChapterIdx = 0;
    this.chapterBannerTimer = 0;
    this.endingReached = false;
    this.inspectMode = 'none';
    this.inspectArtifactId = null;
    this.inspectedPhotoId = null;
    this.photoFlipped = false;
    this.letterUnfoldAnim = 0;
    this.inspectFillLight.intensity = 0;
    this.restoreHeldPropsToHome();
    this.activeAudioLog = null;
    this.rockyCaption = null;
    this.activeTargetId = null;
    this.activeTargetLabel = null;
    this.outerPlayerPos.set(0, 0, 0);
    this.memoryManager.reset();
    this.audio.setInsideDome(false);
    audioEngine.setExternalAmbientDuck(false);

    if (Math.abs(this.camera.fov - 50) > 0.1) {
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
    }

    this.scene.remove(this.pathway.rootGroup);
    this.pathway.dispose();
    this.pathway = new CelestialPathway();
    this.scene.add(this.pathway.rootGroup);

    this.publishSnapshot(true);
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public isFirstPersonMode(): boolean {
    return this.isInsideDome;
  }

  public isAirlockTransitioning(): boolean {
    return this.airlockPhase !== 'idle';
  }

  public isInsideDomeActive(): boolean {
    return this.isInsideDome;
  }

  public isReadingInputCaptured(): boolean {
    return this.inspectMode !== 'none';
  }

  public getWalkableSurfaces(): WalkableSurfaceBox[] {
    return [];
  }

  public getWalkableMeshes(): THREE.Object3D[] {
    if (!this.unlocked || this.isInsideDome) return [];
    const list: THREE.Object3D[] = [];
    if (this.pathway.isPathwayAccessible()) {
      list.push(...this.pathway.getWalkableMeshes());
    }
    list.push(...this.exterior.getWalkableMeshes());
    return list;
  }

  public getPathwayRevealCamera(): { position: THREE.Vector3; lookAt: THREE.Vector3 } | null {
    if (this.cameraRevealTimer <= 0 || this.isInsideDome) return null;
    return {
      position: _revealCamPos,
      lookAt: _revealCamLook,
    };
  }

  private sampleMeshesGroundY(meshes: THREE.Object3D[], x: number, z: number): number | null {
    if (meshes.length === 0) return null;
    _groundRayOrigin.set(x, 30, z);
    _groundRaycaster.set(_groundRayOrigin, _groundRayDown);
    const hits = _groundRaycaster.intersectObjects(meshes, false);
    return hits.length > 0 ? hits[0].point.y : null;
  }

  public guideToPathwayStart(playerPos: THREE.Vector3, asteroid1Meshes?: THREE.Object3D[]) {
    if (!this.unlocked) {
      this.unlockFromAlbumCompletion();
    }
    if (this.isInsideDome) return;
    const groundedY = asteroid1Meshes
      ? (this.sampleMeshesGroundY(asteroid1Meshes, 0, -14.2) ?? 0.05)
      : 0.05;
    playerPos.set(0, groundedY - GROUND_FOOT_EMBED, -14.2);
    this.outerPlayerPos.copy(playerPos);
    this.cameraRevealTimer = 1.6;
    this.publishSnapshot(true);
  }

  public skipToLevel2(playerPos: THREE.Vector3) {
    if (this.isInsideDome || this.airlockPhase !== 'idle') return;
    this.unlocked = true;
    this.pathway.activate(true);
    this.exterior.rootGroup.visible = true;
    this.pathway.rootGroup.updateMatrixWorld(true);
    this.exterior.rootGroup.updateMatrixWorld(true);

    const targetZ = -73.8;
    const groundY =
      this.sampleMeshesGroundY(this.exterior.getWalkableMeshes(), 0, targetZ) ??
      this.exterior.getTerrainHeightAt(0, targetZ) ??
      HAVEN_BASE_Y + 0.04;
    playerPos.set(0, groundY - GROUND_FOOT_EMBED, targetZ);
    this.outerPlayerPos.copy(playerPos);
    this.cameraRevealTimer = 0;
    this.exterior.setDoorOpen(true);
    this.publishSnapshot(true);
  }

  private enterDomeImmediate() {
    this.isInsideDome = true;
    this.airlockPhase = 'idle';
    this.exterior.rootGroup.visible = false;
    this.interior.rootGroup.visible = true;
    this.handsRig.rootGroup.visible = true;
    this.fpPos.copy(INTERIOR_ENTRY_STAND_POS);
    this.fpYaw = 0; // Look straight North into Control Room & Observation Window
    this.fpPitch = -0.04;
    this.chapterBannerTimer = 5.2;
    this.cameraRevealTimer = 0;
    if (Math.abs(this.camera.fov - 58) > 0.1) {
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
    }
    this.rocky.resetToWelcome(this.fpPos);
    audioEngine.setExternalAmbientDuck(true);
    this.audio.setInsideDome(true);
    this.audio.play('rocky_chime');
    this.showRockyPhrase('greeting');
    this.syncCameraFromFp();
    this.publishSnapshot(true);
  }

  private syncCameraFromFp() {
    this.camera.position.set(
      this.fpPos.x,
      this.fpPos.y + FIRST_PERSON_EYE_HEIGHT,
      this.fpPos.z
    );
    const lookDist = 4.0;
    const cosP = Math.cos(this.fpPitch);
    _tmpTarget.set(
      this.camera.position.x + Math.sin(this.fpYaw) * cosP * lookDist,
      this.camera.position.y + Math.sin(this.fpPitch) * lookDist,
      this.camera.position.z - Math.cos(this.fpYaw) * cosP * lookDist
    );
    this.camera.lookAt(_tmpTarget);
  }

  public setPointerLocked(locked: boolean) {
    this.pointerLocked = locked;
    this.publishSnapshot(true);
  }

  public addFirstPersonLook(dx: number, dy: number, source: 'mouse' | 'touch' = 'mouse') {
    if (!this.isInsideDome || this.inspectMode !== 'none' || this.airlockPhase !== 'idle') return;
    const s = settingsStore.getSnapshot();
    const sens = source === 'touch' ? s.touchSensitivity : s.sensitivity;
    const inv = s.invertY ? -1 : 1;
    this.fpYaw += dx * 0.0024 * sens;
    this.fpPitch = THREE.MathUtils.clamp(this.fpPitch - dy * 0.0022 * sens * inv, -0.78, 0.72);
    this.handsRig.addLookSway(dx * sens, dy * sens * inv);
  }

  public resolveThirdPersonPosition(
    pos: THREE.Vector3,
    _speed: number,
    asteroid1Meshes: THREE.Object3D[] = []
  ) {
    if (this.isInsideDome) return;

    if (!this.unlocked) {
      const dist = Math.hypot(pos.x, pos.z);
      if (dist > 17.8) {
        const a = Math.atan2(pos.z, pos.x);
        pos.x = Math.cos(a) * 17.8;
        pos.z = Math.sin(a) * 17.8;
      }
      const a1GroundY = this.sampleMeshesGroundY(asteroid1Meshes, pos.x, pos.z);
      pos.y = (a1GroundY ?? 0.05) - GROUND_FOOT_EMBED;
      this.outerPlayerPos.copy(pos);
      return;
    }

    const pathwayOpen = this.pathway.isPathwayAccessible();
    const inPathwayCorridor =
      pathwayOpen &&
      Math.abs(pos.x) <= PATHWAY_HALF_WIDTH &&
      pos.z <= PATHWAY_START_Z + 1.0 &&
      pos.z >= PATHWAY_END_Z - 1.2;

    if (pos.z < PATHWAY_END_Z + 1.5 && !inPathwayCorridor) {
      this.exterior.resolveExteriorCollision(pos, this.airlockPhase !== 'idle');
      const meshGroundY = this.sampleMeshesGroundY(
        this.exterior.getWalkableMeshes(),
        pos.x,
        pos.z
      );
      const groundY = meshGroundY ?? this.exterior.getTerrainHeightAt(pos.x, pos.z) ?? HAVEN_BASE_Y;
      pos.y = groundY - GROUND_FOOT_EMBED;
      this.outerPlayerPos.copy(pos);
      return;
    }

    if (inPathwayCorridor) {
      const stepHitY = this.sampleMeshesGroundY(this.pathway.getWalkableMeshes(), pos.x, pos.z);
      const stepY = stepHitY ?? this.pathway.getWalkableHeight(pos.x, pos.z);
      if (stepY !== null) {
        pos.y = stepY - GROUND_FOOT_EMBED;
      }
      pos.x = THREE.MathUtils.clamp(pos.x, -PATHWAY_HALF_WIDTH + 0.25, PATHWAY_HALF_WIDTH - 0.25);
      this.outerPlayerPos.copy(pos);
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
    this.outerPlayerPos.copy(pos);
  }

  public updateExteriorProximityPrompt(pos: THREE.Vector3) {
    this.outerPlayerPos.copy(pos);
    if (this.isInsideDome) return;
    const near = this.exterior.isNearExteriorAirlock(pos);
    this.exterior.setDoorOpen(near);
  }

  public handleInteract(playerPos: THREE.Vector3): boolean {
    if (!this.unlocked || this.airlockPhase !== 'idle') return false;

    if (!this.isInsideDome) {
      if (this.exterior.isNearExteriorAirlock(playerPos)) {
        this.preEntryWorldPos.copy(playerPos);
        this.airlockPhase = 'entering';
        this.airlockTimer = 0;
        this.exterior.setDoorOpen(true);
        this.audio.play('airlock_door');
        this.audio.play('airlock_pressurize');
        this.publishSnapshot(true);
        return true;
      }
      return false;
    }

    if (this.inspectMode === 'photo') {
      this.flipPhoto();
      return true;
    }
    if (this.inspectMode === 'diary' || this.inspectMode === 'letter') {
      this.turnPage(1);
      return true;
    }
    if (this.inspectMode !== 'none') {
      this.closeInspection();
      return true;
    }

    if (!this.activeTargetId) return false;
    this.activateTarget(this.activeTargetId, playerPos);
    return true;
  }

  public handleSecondaryInteract(): boolean {
    if (!this.isInsideDome) return false;
    if (this.inspectMode === 'photo') {
      this.flipPhoto();
      return true;
    } else if (this.inspectMode === 'diary' || this.inspectMode === 'letter') {
      this.turnPage(-1);
      return true;
    } else if (this.inspectMode === 'none') {
      this.waveHandTimer = 1.4;
      this.rocky.interactWithPlayer(this.fpPos);
      this.showRockyPhrase('greeting');
      this.publishSnapshot(true);
      return true;
    }
    return false;
  }

  private restoreHeldPropsToHome() {
    this.interior.props.diaryGroup.position.copy(this.interior.props.diaryHomePos);
    this.interior.props.diaryGroup.quaternion.copy(this.interior.props.diaryHomeQuat);
    this.interior.props.letterGroup.position.copy(this.interior.props.letterHomePos);
    this.interior.props.letterGroup.quaternion.copy(this.interior.props.letterHomeQuat);
    this.interior.props.setLetterUnfold(0);
    this.interior.props.keepsakeBoxGroup.position.copy(this.interior.props.keepsakeHomePos);
    this.interior.props.keepsakeBoxGroup.quaternion.copy(this.interior.props.keepsakeHomeQuat);
    this.interior.props.setKeepsakeOpen(false);
    this.interior.props.photos.forEach((entry) => {
      entry.group.position.copy(entry.homePos);
      entry.group.quaternion.copy(entry.homeQuat);
    });
  }

  public closeInspection() {
    if (this.inspectMode === 'none') return;
    this.restoreHeldPropsToHome();

    this.inspectMode = 'none';
    this.inspectArtifactId = null;
    this.inspectedPhotoId = null;
    this.photoFlipped = false;
    this.letterUnfoldAnim = 0;
    this.handsRig.setAction('idle');
    this.publishSnapshot(true);
  }

  public turnPage(dir: -1 | 1) {
    if (this.inspectMode === 'diary') {
      const max = this.content.diary.entries.length;
      const next = THREE.MathUtils.clamp(this.diaryPageIdx + dir, 0, max - 1);
      if (next !== this.diaryPageIdx) {
        this.diaryPageIdx = next;
        this.interior.props.setDiaryPage(next, true);
        this.handsRig.triggerFlipPulse();
        this.audio.play('paper_turn');
        this.checkChapterProgression();
        this.publishSnapshot(true);
      }
    } else if (this.inspectMode === 'letter') {
      const max = this.letterPages.length;
      const next = THREE.MathUtils.clamp(this.letterPageIdx + dir, 0, max - 1);
      if (next !== this.letterPageIdx) {
        this.letterPageIdx = next;
        this.interior.props.setLetterPage(next, true);
        this.handsRig.triggerFlipPulse();
        this.audio.play('paper_turn');
        this.publishSnapshot(true);
      }
    }
  }

  public flipPhoto() {
    if (this.inspectMode !== 'photo') return;
    this.photoFlipped = !this.photoFlipped;
    this.handsRig.triggerFlipPulse();
    this.audio.play('paper_turn');
    if (this.photoFlipped) {
      this.memoryManager.triggerById('mem_photo_back');
    }
    this.publishSnapshot(true);
  }

  public handleEscape(): boolean {
    if (this.inspectMode !== 'none') {
      this.closeInspection();
      return true;
    }
    return false;
  }

  public tapCanvasAt(clientX: number, clientY: number) {
    if (!this.isInsideDome || this.inspectMode !== 'none') return;
    const ndcX = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ndcY = -(clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);

    let bestId: InteractableArtifactId | null = null;
    let bestDist = 4.2;

    for (const target of this.interior.interactiveTargets) {
      const dPlayer = target.worldPos.distanceTo(this.camera.position);
      if (dPlayer > target.radius + 1.4) continue;
      const hitDist = raycaster.ray.distanceToPoint(target.worldPos);
      if (hitDist < 0.55 && dPlayer < bestDist) {
        bestDist = dPlayer;
        bestId = target.id;
      }
    }
    const rockyHit = raycaster.ray.distanceToPoint(
      this.rocky.currentPos.clone().add(new THREE.Vector3(0, 0.5, 0))
    );
    if (rockyHit < 0.65 && this.rocky.currentPos.distanceTo(this.fpPos) < 3.5) {
      bestId = 'rocky';
    }

    if (bestId) {
      this.activateTarget(bestId, this.preEntryWorldPos);
    }
  }

  private activateTarget(id: InteractableArtifactId, outerPlayerPos: THREE.Vector3) {
    this.discovered.add(id);

    switch (id) {
      case 'airlock_exit': {
        this.airlockPhase = 'exiting';
        this.airlockTimer = 0;
        outerPlayerPos.set(0, HAVEN_BASE_Y, -74.6);
        this.outerPlayerPos.copy(outerPlayerPos);
        this.exterior.setDoorOpen(true);
        this.audio.play('airlock_door');
        this.audio.play('airlock_pressurize');
        this.publishSnapshot(true);
        return;
      }
      case 'diary': {
        this.inspectMode = 'diary';
        this.inspectArtifactId = 'diary';
        this.handsRig.setAction('hold_diary');
        this.interior.props.setDiaryPage(this.diaryPageIdx, false);
        this.audio.play('paper_turn');
        this.rocky.reactToMemoryDiscovery(this.fpPos);
        if (this.memoryManager.triggerById('mem_diary_first')) {
          this.audio.play('memory_swell');
        }
        break;
      }
      case 'photo_city_rain':
      case 'photo_observatory_hill':
      case 'photo_window_two_mugs': {
        this.inspectMode = 'photo';
        this.inspectArtifactId = id;
        this.inspectedPhotoId = id;
        this.photoFlipped = false;
        this.handsRig.setAction('hold_photo');
        this.audio.play('paper_turn');
        this.rocky.reactToMemoryDiscovery(this.fpPos);
        break;
      }
      case 'letter': {
        this.inspectMode = 'letter';
        this.inspectArtifactId = 'letter';
        this.letterPageIdx = 0;
        this.letterUnfoldAnim = 0;
        this.interior.props.setLetterPage(0, false);
        this.handsRig.setAction('hold_letter');
        this.audio.play('paper_turn');
        break;
      }
      case 'archive_keepsake': {
        this.inspectMode = 'keepsake';
        this.inspectArtifactId = 'archive_keepsake';
        this.interior.props.setKeepsakeOpen(true);
        this.handsRig.setAction('hold_keepsake');
        this.audio.play('switch_click');
        this.rocky.reactToMemoryDiscovery(this.fpPos);
        if (this.memoryManager.triggerById('mem_archive_keepsake')) {
          this.audio.play('memory_swell');
        }
        break;
      }
      case 'magnetic_board':
      case 'archive_calendar': {
        this.inspectMode = 'note_board';
        this.inspectArtifactId = id;
        this.handsRig.setAction('reach_interact');
        this.audio.play('paper_turn');
        break;
      }
      case 'resting_window': {
        this.inspectMode = 'resting_view';
        this.inspectArtifactId = 'resting_window';
        this.savedCamPos.copy(this.camera.position);
        this.rocky.setWaitingAtWindow();
        if (this.currentChapterIdx >= 3 || this.diaryPageIdx >= this.content.diary.entries.length - 1) {
          this.triggerEndingMoment();
        } else {
          this.showRockyPhrase('window');
        }
        break;
      }
      case 'drawer_upper': {
        this.interior.props.toggleDrawer('upper');
        this.reachHandTimer = 0.7;
        this.audio.play('drawer_slide');
        break;
      }
      case 'drawer_lower': {
        this.interior.props.toggleDrawer('lower');
        this.reachHandTimer = 0.7;
        this.audio.play('drawer_slide');
        break;
      }
      case 'desk_lamp': {
        this.interior.props.toggleLamp();
        this.reachHandTimer = 0.55;
        this.audio.play('switch_click');
        break;
      }
      case 'cassette_desk':
      case 'archive_cassette': {
        const log =
          id === 'cassette_desk' ? this.content.audioLogs[0] : this.content.audioLogs[1];
        if (log) {
          this.activeAudioLog = {
            title: log.title,
            transcript: log.transcript,
            remainingSec: 9.5,
          };
          this.reachHandTimer = 0.65;
          this.audio.play('tape_play');
          this.rocky.reactToMemoryDiscovery(this.fpPos);
        }
        break;
      }
      case 'control_console': {
        this.reachHandTimer = 0.65;
        this.audio.play('switch_click');
        this.rocky.guideTowardSpot(
          'inspecting_console',
          new THREE.Vector3(-1.45, INTERIOR_FLOOR_Y, -94.15),
          CONTROL_CONSOLE_W_POS.clone().lerp(CONTROL_CENTER_POS, 0.2),
          'chime_nod'
        );
        break;
      }
      case 'rocky': {
        this.waveHandTimer = 1.4;
        this.rocky.interactWithPlayer(this.fpPos);
        const zone =
          this.fpPos.z < -100
            ? 'window'
            : this.fpPos.x < -3.5
              ? 'desk'
              : this.fpPos.x > 3.5
                ? 'archive'
                : 'greeting';
        this.showRockyPhrase(zone);
        break;
      }
    }

    if (this.inspectMode !== 'none' && document.pointerLockElement) {
      document.exitPointerLock();
    }

    this.checkChapterProgression();
    this.publishSnapshot(true);
  }

  private showRockyPhrase(zone: keyof MemoryDeckContentData['rockyPhrases']) {
    const list = this.content.rockyPhrases[zone] || this.content.rockyPhrases.greeting;
    this.rockyCaption = list[Math.floor(Math.random() * list.length)];
    this.rockyCaptionTimer = 4.6;
  }

  private checkChapterProgression() {
    let nextIdx = this.currentChapterIdx;
    const studyItems = ['diary', 'drawer_upper', 'drawer_lower', 'magnetic_board', 'letter'].filter(
      (id) => this.discovered.has(id as InteractableArtifactId)
    ).length;
    const photoAudioItems = [
      'photo_city_rain',
      'photo_observatory_hill',
      'photo_window_two_mugs',
      'cassette_desk',
      'archive_cassette',
    ].filter((id) => this.discovered.has(id as InteractableArtifactId)).length;
    const archiveItems = ['archive_keepsake', 'archive_calendar', 'letter'].filter((id) =>
      this.discovered.has(id as InteractableArtifactId)
    ).length;

    if (nextIdx < 1 && studyItems >= 2) nextIdx = 1;
    if (nextIdx < 2 && photoAudioItems >= 2) nextIdx = 2;
    if (nextIdx < 3 && archiveItems >= 2) nextIdx = 3;

    if (
      nextIdx >= 2 &&
      this.diaryPageIdx >= this.content.diary.entries.length - 1 &&
      this.discovered.has('resting_window')
    ) {
      nextIdx = 4;
    }

    if (nextIdx > this.currentChapterIdx) {
      this.currentChapterIdx = nextIdx;
      this.chapterBannerTimer = 5.5;
      if (nextIdx === 1) {
        this.rocky.guideTowardSpot(
          'curious_desk',
          new THREE.Vector3(-6.85, INTERIOR_FLOOR_Y, -91.25),
          STUDY_DESK_POS,
          'curious_tilt'
        );
      } else if (nextIdx === 4) {
        this.triggerEndingMoment();
      }
    }
  }

  private triggerEndingMoment() {
    if (this.endingReached) return;
    this.endingReached = true;
    this.currentChapterIdx = 4;
    this.chapterBannerTimer = 6.5;
    this.rocky.setWaitingAtWindow();
    this.showRockyPhrase('window');
    if (this.memoryManager.triggerById('mem_last_page')) {
      this.audio.play('memory_swell');
    }
  }

  public getRenderingMoodState(outerPlayerPos: THREE.Vector3): Level2RenderingMoodState {
    const isOnHavenExterior =
      this.unlocked &&
      !this.isInsideDome &&
      Math.hypot(outerPlayerPos.x, outerPlayerPos.z - HAVEN_CENTER_Z) < 34.0;
    return {
      isOnHavenExterior,
      isInsideDome: this.isInsideDome,
      spotlightAlpha: this.inspectMode !== 'none' ? 1 : 0,
      memoryAlpha: this.memoryManager.getAlpha(),
      windowGlowAlpha: this.fpPos.z < -100 ? 1 : 0.35,
      memoryMood: this.memoryManager.getMood(),
    };
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerGroup: THREE.Group,
    keysDown: Set<string>,
    controls: PlayerControls
  ) {
    if (!this.unlocked) return;

    this.outerPlayerPos.copy(playerPos);
    this.pathway.update(delta, elapsed);
    this.exterior.update(delta, elapsed);

    if (this.cameraRevealTimer > 0) {
      this.cameraRevealTimer = Math.max(0, this.cameraRevealTimer - delta);
    }
    if (this.chapterBannerTimer > 0) {
      this.chapterBannerTimer = Math.max(0, this.chapterBannerTimer - delta);
    }
    if (this.rockyCaptionTimer > 0) {
      this.rockyCaptionTimer = Math.max(0, this.rockyCaptionTimer - delta);
      if (this.rockyCaptionTimer <= 0) this.rockyCaption = null;
    }
    if (this.activeAudioLog) {
      this.activeAudioLog.remainingSec -= delta;
      if (this.activeAudioLog.remainingSec <= 0) {
        this.activeAudioLog = null;
      }
    }
    if (this.reachHandTimer > 0) {
      this.reachHandTimer = Math.max(0, this.reachHandTimer - delta);
      this.handsRig.setAction('reach_interact');
      if (this.reachHandTimer <= 0 && this.inspectMode === 'none') {
        this.handsRig.setAction('idle');
      }
    }
    if (this.waveHandTimer > 0) {
      this.waveHandTimer = Math.max(0, this.waveHandTimer - delta);
      this.handsRig.setAction('wave_rocky');
      if (this.waveHandTimer <= 0 && this.inspectMode === 'none') {
        this.handsRig.setAction('idle');
      }
    }

    // Airlock Transition Choreography
    if (this.airlockPhase === 'entering') {
      this.airlockTimer += delta;
      const p = Math.min(1, this.airlockTimer / 1.45);
      playerGroup.visible = p < 0.6;
      this.camera.fov = THREE.MathUtils.lerp(50, 58, p);
      this.camera.updateProjectionMatrix();
      this.camera.position.lerp(
        new THREE.Vector3(0, HAVEN_BASE_Y + 1.65, AIRLOCK_DOOR_Z - 3.2),
        1 - Math.exp(-5 * delta)
      );
      this.camera.lookAt(0, HAVEN_BASE_Y + 1.4, HAVEN_CENTER_Z);
      if (p >= 1) {
        playerGroup.visible = false;
        this.enterDomeImmediate();
      }
      this.publishSnapshot(false);
      return;
    }

    if (this.airlockPhase === 'exiting') {
      this.airlockTimer += delta;
      const p = Math.min(1, this.airlockTimer / 0.85);
      this.camera.fov = THREE.MathUtils.lerp(58, 50, p);
      this.camera.updateProjectionMatrix();
      if (p >= 1) {
        this.isInsideDome = false;
        this.airlockPhase = 'idle';
        this.interior.rootGroup.visible = false;
        this.handsRig.rootGroup.visible = false;
        this.exterior.rootGroup.visible = true;
        playerGroup.visible = true;
        audioEngine.setExternalAmbientDuck(false);
        this.audio.setInsideDome(false);
        playerPos.set(0, HAVEN_BASE_Y, -74.6);
        this.outerPlayerPos.copy(playerPos);
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        this.publishSnapshot(true);
      }
      return;
    }

    if (!this.isInsideDome) {
      playerGroup.visible = true;
      this.snapshotTimer += delta;
      if (this.snapshotTimer > 0.14) {
        this.snapshotTimer = 0;
        this.publishSnapshot(false);
      }
      return;
    }

    playerGroup.visible = false;
    this.handsRig.rootGroup.visible = true;

    // Update interior simulation, Rocky AI, and Memory Sequence
    this.memoryManager.update(delta);
    const memAlpha = this.memoryManager.getAlpha();
    this.audio.setMemoryDuck(memAlpha);
    this.interior.setLightingMood(memAlpha, this.memoryManager.getMood());
    const nearInnerAirlock = this.fpPos.distanceTo(INTERIOR_AIRLOCK_EXIT_POS) < 2.85;
    this.interior.update(delta, elapsed, this.activeAudioLog !== null, memAlpha, nearInnerAirlock);

    this.rocky.update(
      delta,
      elapsed,
      this.fpPos,
      this.interior.getCircleColliders(),
      this.interior.getBoxColliders(),
      this.interior.getArcColliders()
    );

    // Gather unified keyboard + touch virtual joystick/pad input
    let ax = 0;
    let az = 0;
    if (keysDown.has('up') || controls.forward) az += 1;
    if (keysDown.has('down') || controls.backward) az -= 1;
    if (keysDown.has('right') || controls.right) ax += 1;
    if (keysDown.has('left') || controls.left) ax -= 1;
    if (inputController.state.isJoystickActive) {
      ax = inputController.state.moveX;
      az = inputController.state.moveY;
    } else if (controls.joystickVector.x !== 0 || controls.joystickVector.y !== 0) {
      ax = controls.joystickVector.x;
      az = -controls.joystickVector.y;
    }

    const len = Math.hypot(ax, az);

    // If seated at resting window and user starts walking, stand up smoothly
    if (this.inspectMode === 'resting_view' && len > 0.15) {
      this.closeInspection();
    }

    // Soft inspection fill light so physical ink & paper textures are crystal clear
    const targetFillLight =
      this.inspectMode !== 'none' && this.inspectMode !== 'resting_view' ? 1.18 : 0;
    this.inspectFillLight.intensity = THREE.MathUtils.damp(
      this.inspectFillLight.intensity,
      targetFillLight,
      9,
      delta
    );

    // First-Person Movement & Inspection Framing
    if (this.inspectMode === 'none') {
      // Smoothly return any held props if still settling toward desk/credenza
      const posBlend = 1 - Math.exp(-10 * delta);
      if (this.interior.props.diaryGroup.position.distanceToSquared(this.interior.props.diaryHomePos) > 1e-5) {
        this.interior.props.diaryGroup.position.lerp(this.interior.props.diaryHomePos, posBlend);
        this.interior.props.diaryGroup.quaternion.slerp(this.interior.props.diaryHomeQuat, posBlend);
      }
      if (this.interior.props.letterGroup.position.distanceToSquared(this.interior.props.letterHomePos) > 1e-5) {
        this.interior.props.letterGroup.position.lerp(this.interior.props.letterHomePos, posBlend);
        this.interior.props.letterGroup.quaternion.slerp(this.interior.props.letterHomeQuat, posBlend);
      }
      if (
        this.interior.props.keepsakeBoxGroup.position.distanceToSquared(
          this.interior.props.keepsakeHomePos
        ) > 1e-5
      ) {
        this.interior.props.keepsakeBoxGroup.position.lerp(
          this.interior.props.keepsakeHomePos,
          posBlend
        );
        this.interior.props.keepsakeBoxGroup.quaternion.slerp(
          this.interior.props.keepsakeHomeQuat,
          posBlend
        );
      }

      if (len > 0.04) {
        const speed = 2.95;
        const mag = Math.min(1, len);
        _fpForward.set(Math.sin(this.fpYaw), 0, -Math.cos(this.fpYaw));
        _fpRight.crossVectors(_fpForward, _worldUp).normalize();
        _fpMove
          .set(0, 0, 0)
          .addScaledVector(_fpForward, (az / len) * mag * speed)
          .addScaledVector(_fpRight, (ax / len) * mag * speed);
        this.fpPos.x += _fpMove.x * delta;
        this.fpPos.z += _fpMove.z * delta;
        this.fpSpeedNorm = THREE.MathUtils.damp(this.fpSpeedNorm, mag, 9, delta);

        this.fpStepTimer += delta * 1.8;
        if (this.fpStepTimer >= 1) {
          this.fpStepTimer = 0;
          this.audio.play('footstep');
        }
      } else {
        this.fpSpeedNorm = THREE.MathUtils.damp(this.fpSpeedNorm, 0, 10, delta);
      }

      resolveInteriorWalkPoint(
        this.fpPos,
        this.interior.getCircleColliders(),
        this.interior.getBoxColliders(),
        undefined,
        this.interior.getArcColliders()
      );
      this.fpPos.y = INTERIOR_FLOOR_Y;
      this.syncCameraFromFp();
      this.updateActiveTargetPrompt();
    } else if (this.inspectMode === 'resting_view') {
      this.fpSpeedNorm = 0;
      const targetCam = _inspectTargetPos
        .copy(WINDOW_STAND_POS)
        .add(_camUp.set(0.3, 1.38, -0.4));
      this.camera.position.lerp(targetCam, 1 - Math.exp(-4.5 * delta));
      _tmpTarget.copy(WINDOW_CENTER_POS);
      this.camera.lookAt(_tmpTarget);
    } else if (this.inspectMode === 'note_board') {
      this.fpSpeedNorm = 0;
      const isCalendar = this.inspectArtifactId === 'archive_calendar';
      const anchor = isCalendar ? ARCHIVE_CALENDAR_WORLD_POS : MAGNETIC_BOARD_WORLD_POS;
      const wallYaw = isCalendar ? ARCHIVE_SHELF_YAW : STUDY_DESK_YAW;
      const camDist = this.camera.aspect < 0.85 ? 1.18 : 0.82;
      _inspectTargetPos.set(
        anchor.x + Math.sin(wallYaw) * camDist,
        anchor.y + 0.02,
        anchor.z + Math.cos(wallYaw) * camDist
      );
      this.camera.position.lerp(_inspectTargetPos, 1 - Math.exp(-7 * delta));
      _tmpTarget.copy(anchor);
      this.camera.lookAt(_tmpTarget);
    } else {
      this.fpSpeedNorm = 0;
      this.syncCameraFromFp();

      _camFwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      _camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      const isPortrait = this.camera.aspect < 0.85;
      const blend = 1 - Math.exp(-10 * delta);

      if (this.inspectMode === 'diary') {
        const dist = isPortrait ? 0.56 : 0.36;
        _inspectTargetPos
          .copy(this.camera.position)
          .addScaledVector(_camFwd, dist)
          .addScaledVector(_camUp, -0.02);
        _inspectTiltQuat.setFromAxisAngle(_xAxis, Math.PI * 0.44);
        _inspectTargetQuat.copy(this.camera.quaternion).multiply(_inspectTiltQuat);
        this.interior.props.diaryGroup.position.lerp(_inspectTargetPos, blend);
        this.interior.props.diaryGroup.quaternion.slerp(_inspectTargetQuat, blend);
      } else if (this.inspectMode === 'letter') {
        this.letterUnfoldAnim = Math.min(1, this.letterUnfoldAnim + delta * 1.45);
        this.interior.props.setLetterUnfold(this.letterUnfoldAnim);
        const dist = isPortrait ? 0.44 : 0.33;
        _inspectTargetPos
          .copy(this.camera.position)
          .addScaledVector(_camFwd, dist)
          .addScaledVector(_camUp, -0.012);
        _inspectTiltQuat.setFromAxisAngle(_xAxis, Math.PI * 0.46);
        _inspectTargetQuat.copy(this.camera.quaternion).multiply(_inspectTiltQuat);
        this.interior.props.letterGroup.position.lerp(_inspectTargetPos, blend);
        this.interior.props.letterGroup.quaternion.slerp(_inspectTargetQuat, blend);
      } else if (this.inspectMode === 'photo' && this.inspectedPhotoId) {
        const photoEntry = this.interior.props.photos.get(this.inspectedPhotoId);
        if (photoEntry) {
          const dist = isPortrait ? 0.36 : 0.28;
          _inspectTargetPos
            .copy(this.camera.position)
            .addScaledVector(_camFwd, dist)
            .addScaledVector(_camUp, -0.015);
          _inspectTiltQuat.setFromAxisAngle(_xAxis, Math.PI * 0.48);
          _inspectTargetQuat.copy(this.camera.quaternion).multiply(_inspectTiltQuat);
          if (this.photoFlipped) {
            _inspectFlipQuat.setFromAxisAngle(_zAxis, Math.PI);
            _inspectTargetQuat.multiply(_inspectFlipQuat);
          }
          photoEntry.group.position.lerp(_inspectTargetPos, blend);
          photoEntry.group.quaternion.slerp(_inspectTargetQuat, blend);
        }
      } else if (this.inspectMode === 'keepsake') {
        const dist = isPortrait ? 0.44 : 0.36;
        _inspectTargetPos
          .copy(this.camera.position)
          .addScaledVector(_camFwd, dist)
          .addScaledVector(_camUp, -0.055);
        _inspectTiltQuat.setFromAxisAngle(_xAxis, Math.PI * 0.28);
        _inspectTargetQuat.copy(this.camera.quaternion).multiply(_inspectTiltQuat);
        this.interior.props.keepsakeBoxGroup.position.lerp(_inspectTargetPos, blend);
        this.interior.props.keepsakeBoxGroup.quaternion.slerp(_inspectTargetQuat, blend);
      }
    }

    this.handsRig.update(delta, elapsed, this.fpSpeedNorm);

    this.snapshotTimer += delta;
    if (this.snapshotTimer >= 0.09) {
      this.snapshotTimer = 0;
      this.publishSnapshot(false);
    }
  }

  private updateActiveTargetPrompt() {
    this.camera.getWorldPosition(_rayOrigin);
    this.camera.getWorldDirection(_rayDir);

    let bestId: InteractableArtifactId | null = null;
    let bestLabel: string | null = null;
    let bestScore = -1;

    for (const t of this.interior.interactiveTargets) {
      const toObj = _tmpTarget.copy(t.worldPos).sub(_rayOrigin);
      const dist = toObj.length();
      if (dist > t.radius) continue;
      const dot = toObj.divideScalar(Math.max(0.001, dist)).dot(_rayDir);
      if (dot < 0.35) continue;
      const score = dot * 2.0 - dist * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestId = t.id;
        bestLabel = t.label;
      }
    }

    // Check Rocky proximity
    const rockyPos = this.rocky.currentPos.clone().add(new THREE.Vector3(0, 0.48, 0));
    const dRocky = rockyPos.distanceTo(_rayOrigin);
    if (dRocky < 2.65) {
      const dotR = rockyPos.sub(_rayOrigin).divideScalar(Math.max(0.001, dRocky)).dot(_rayDir);
      if (dotR > 0.4 && dotR * 2.0 - dRocky * 0.35 > bestScore) {
        bestId = 'rocky';
        bestLabel = 'Greet Rocky';
      }
    }

    this.activeTargetId = bestId;
    this.activeTargetLabel = bestLabel;
  }

  private getInspectPayload(): { title: string; subtitle: string; body: string } {
    if (this.inspectMode === 'diary') {
      const entry = this.content.diary.entries[this.diaryPageIdx];
      return {
        title: `${entry.date} · ${entry.heading}`,
        subtitle: this.content.diary.title,
        body: `${entry.body}\n\nNote: ${entry.marginNote}`,
      };
    }
    if (this.inspectMode === 'photo' && this.inspectedPhotoId) {
      const p = this.content.photographs.find((x) => x.id === this.inspectedPhotoId);
      if (p) {
        return this.photoFlipped
          ? {
              title: `${p.backDate} · Handwritten Back`,
              subtitle: p.title,
              body: p.backNote,
            }
          : {
              title: p.title,
              subtitle: p.frontCaption,
              body: 'Press Flip Photo to read the handwritten note on the back.',
            };
      }
    }
    if (this.inspectMode === 'letter') {
      return {
        title: 'Folded Personal Letter',
        subtitle: `Page ${this.letterPageIdx + 1} of ${this.letterPages.length}`,
        body: this.letterPages[this.letterPageIdx] ?? this.content.letterBody,
      };
    }
    if (this.inspectMode === 'keepsake') {
      return {
        title: this.content.archive.keepsakeTitle,
        subtitle: `Inscribed: "${this.content.archive.keepsakeInscription}"`,
        body: this.content.archive.keepsakeContents,
      };
    }
    if (this.inspectMode === 'note_board') {
      if (this.inspectArtifactId === 'archive_calendar') {
        return {
          title: `${this.content.archive.calendarMonth} ${this.content.archive.markedDay}`,
          subtitle: 'Personal Archive Calendar',
          body: this.content.archive.calendarNote,
        };
      }
      return {
        title: 'Magnetic Note Board',
        subtitle: 'Pinned Reminders',
        body: this.content.magneticNotes.map((n) => `${n.title}: ${n.text}`).join('\n\n'),
      };
    }
    if (this.inspectMode === 'resting_view') {
      return {
        title: 'North Observation Window',
        subtitle: this.endingReached ? 'The Last Page' : 'Resting Quarters',
        body: this.endingReached
          ? 'You sit beside the wide observation glass while Rocky settles softly at your feet. Out beyond the dome, the ringed world turns slowly in the quiet dark.'
          : 'A built-in resting nook beside the armored glass. Cool blue starlight washes across the dark hex floor.',
      };
    }
    return { title: '', subtitle: '', body: '' };
  }

  public publishSnapshot(force: boolean) {
    const ch: ChapterDefinition =
      this.content.chapters[this.currentChapterIdx] || this.content.chapters[0];
    const inspect = this.getInspectPayload();
    const nearOuterDoor = !this.isInsideDome && this.exterior.isNearExteriorAirlock(this.outerPlayerPos);

    const isOnPathway =
      this.unlocked &&
      !this.isInsideDome &&
      this.outerPlayerPos.z < PATHWAY_START_Z &&
      this.outerPlayerPos.z >= PATHWAY_END_Z - 1.2;

    const isOnHavenExterior =
      this.unlocked &&
      !this.isInsideDome &&
      !isOnPathway &&
      (this.outerPlayerPos.z < PATHWAY_END_Z - 1.2 ||
        Math.hypot(this.outerPlayerPos.x, this.outerPlayerPos.z - HAVEN_CENTER_Z) < 34);

    let promptPrimary: string | null = null;
    if (!this.isInsideDome && nearOuterDoor) {
      promptPrimary = 'Enter Memory Deck Airlock';
    } else if (this.isInsideDome && this.inspectMode === 'none' && this.activeTargetLabel) {
      promptPrimary = this.activeTargetLabel;
    }

    const snap: MemoryDeckUiSnapshot = {
      unlocked: this.unlocked,
      isOnPathway,
      isOnHavenExterior,
      isInsideDome: this.isInsideDome,
      isFirstPerson: this.isInsideDome,
      airlockBusy: this.airlockPhase !== 'idle',
      airlockProgress: this.airlockPhase === 'entering' ? Math.min(1, this.airlockTimer / 1.45) : 0,
      doorOpen: nearOuterDoor,

      currentChapter: ch,
      chapterBannerVisible: this.chapterBannerTimer > 0,
      discoveredArtifacts: Array.from(this.discovered),
      totalDiscoverableCount: 12,
      endingReached: this.endingReached,

      inspectMode: this.inspectMode,
      inspectTitle: inspect.title,
      inspectSubtitle: inspect.subtitle,
      inspectBody: inspect.body,
      diaryPageIndex: this.diaryPageIdx,
      diaryTotalPages: this.content.diary.entries.length,
      photoFlipped: this.photoFlipped,
      letterPageIndex: this.letterPageIdx,
      letterTotalPages: this.letterPages.length,

      activeAudioLog: this.activeAudioLog ? { ...this.activeAudioLog } : null,
      activeMemory: this.memoryManager.getDisplay(),
      rockyCaption: this.rockyCaption,
      rockyState: this.rocky.state,

      promptPrimary,
      promptObjectLabel: this.activeTargetLabel,
      promptSecondary:
        this.inspectMode === 'photo'
          ? 'Flip Photo'
          : this.inspectMode === 'diary' || this.inspectMode === 'letter'
            ? 'Turn Page'
            : this.isInsideDome && this.inspectMode === 'none'
              ? 'Wave to Rocky'
              : null,
      promptKey: promptPrimary ? 'E' : null,
      promptHoldPour: false,
      pointerLocked: this.pointerLocked,
      ambientAudioEnabled: true,
      reducedMotion: false,
    };

    const sig = `${snap.unlocked}|${snap.isOnPathway}|${snap.isOnHavenExterior}|${snap.isInsideDome}|${snap.airlockBusy}|${snap.currentChapter.id}|${snap.chapterBannerVisible}|${snap.discoveredArtifacts.length}|${snap.inspectMode}|${snap.diaryPageIndex}|${snap.photoFlipped}|${snap.letterPageIndex}|${snap.promptPrimary}|${snap.rockyCaption}|${snap.activeAudioLog?.title}|${snap.activeMemory?.text}|${snap.pointerLocked}`;
    if (force || sig !== this.lastPublishedSig) {
      this.lastPublishedSig = sig;
      this.onSnapshotChange(snap);
    }
  }

  public dispose() {
    this.unsubAvatar?.();
    this.unsubAvatar = null;
    this.camera.remove(this.inspectFillLight);
    this.camera.remove(this.handsRig.rootGroup);
    this.inspectFillLight.dispose();
    this.audio.dispose();
    this.rocky.dispose();
    this.handsRig.dispose();
    this.interior.dispose();
    this.exterior.dispose();
    this.pathway.dispose();
  }
}
