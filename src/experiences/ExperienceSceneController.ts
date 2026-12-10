import * as THREE from 'three';
import { ActiveExperienceState, ExperienceType, SongItem } from '../types';
import {
  CameraOverrideTarget,
  ExperiencePromptInfo,
  ExperienceSceneHandles,
  ISongExperience,
} from './types';
import { CelestialGardenExperience } from './CelestialGardenExperience';
import { CosmicDanceExperience } from './CosmicDanceExperience';
import { LavenderDreamExperience } from './LavenderDreamExperience';
import { StarTributeExperience } from './StarTributeExperience';
import { SolarCycleExperience } from './SolarCycleExperience';
import { MemoryGalleryExperience } from './MemoryGalleryExperience';
import { BeigeDanceExperience } from './BeigeDanceExperience';

function createExperienceInstance(song: SongItem): ISongExperience {
  const type: ExperienceType = song.experienceType;
  switch (type) {
    case 'CELESTIAL_GARDEN':
      return new CelestialGardenExperience(song);
    case 'COSMIC_DANCE':
      return new CosmicDanceExperience(song);
    case 'LAVENDER_DREAM':
      return new LavenderDreamExperience(song);
    case 'STAR_TRIBUTE':
      return new StarTributeExperience(song);
    case 'SOLAR_CYCLE':
      return new SolarCycleExperience(song);
    case 'MEMORY_GALLERY':
      return new MemoryGalleryExperience(song);
    case 'BEIGE_DANCE':
      return new BeigeDanceExperience(song);
  }
}

export class ExperienceSceneController {
  private activeExperience: ISongExperience | null = null;
  private activeSongId: number | null = null;
  private transitionAlpha = 0;
  private experienceElapsed = 0;
  private freeCameraMode = false;
  private lastPlayerPos = new THREE.Vector3();
  private hasLastPlayerPos = false;
  private playerVelocity = new THREE.Vector3();
  private lastSelectedMemoryId: string | null = null;

  public update(
    delta: number,
    elapsed: number,
    experienceState: ActiveExperienceState,
    handles: ExperienceSceneHandles
  ): void {
    const requestedSong = experienceState.song;
    const status = experienceState.status;
    this.lastSelectedMemoryId = experienceState.selectedMemory?.id ?? null;

    // 1. Mount new experience if requested
    if (requestedSong && status !== 'idle') {
      if (this.activeSongId !== requestedSong.id) {
        this.unmountCurrent(handles);
        const instance = createExperienceInstance(requestedSong);
        this.activeExperience = instance;
        this.activeSongId = requestedSong.id;
        this.transitionAlpha = 0;
        this.experienceElapsed = 0;
        this.freeCameraMode = false;
        this.hasLastPlayerPos = false;
        handles.camera.userData.expTime = 0;
        handles.camera.userData.playerHasMovedInExp = false;
        handles.camera.userData.freeCamera = false;
        instance.enter(handles);
      }
    }

    // 2. Compute horizontal player velocity & musical beat pulse
    const pPos = handles.playerPosRef.current;
    if (this.hasLastPlayerPos && delta > 0.0005) {
      this.playerVelocity.set(
        (pPos.x - this.lastPlayerPos.x) / delta,
        0,
        (pPos.z - this.lastPlayerPos.z) / delta
      );
    } else {
      this.playerVelocity.set(0, 0, 0);
      this.hasLastPlayerPos = true;
    }
    this.lastPlayerPos.copy(pPos);
    const playerSpeed = this.playerVelocity.length();

    // 3. Smoothly advance transition alpha (enter -> 1, exit -> 0)
    if (this.activeExperience) {
      const targetAlpha = status === 'exiting' || status === 'idle' ? 0 : 1;
      const dampRate = status === 'exiting' ? 3.5 : 2.2;
      this.transitionAlpha = THREE.MathUtils.damp(this.transitionAlpha, targetAlpha, dampRate, delta);

      if (status !== 'paused') {
        this.experienceElapsed += delta;
      }
      handles.camera.userData.expTime = this.experienceElapsed;
      handles.camera.userData.freeCamera = this.freeCameraMode;

      const songProgress =
        experienceState.durationSec > 0
          ? THREE.MathUtils.clamp(experienceState.elapsedSec / experienceState.durationSec, 0, 1)
          : 0;

      // Smooth cosine-shaped musical pulse synced to song BPM (soft phrasing, never strobing)
      const bpm = Math.max(40, this.activeExperience.song.bpm || 80);
      const beatsPerSec = bpm / 60;
      const beatPhase = (experienceState.elapsedSec * beatsPerSec) % 1;
      const beatPulse =
        status === 'paused' ? 0.2 : Math.pow(0.5 + 0.5 * Math.cos(beatPhase * Math.PI * 2), 2.2);

      this.activeExperience.update(
        {
          delta,
          elapsed,
          experienceElapsed: this.experienceElapsed,
          songProgress,
          transitionAlpha: this.transitionAlpha,
          isPaused: status === 'paused',
          experienceState,
          playerSpeed,
          playerVelocity: this.playerVelocity,
          beatPulse,
        },
        handles
      );

      // Once exit transition completes or status returns to idle, restore baseline & dispose
      if (status === 'idle' || (status === 'exiting' && this.transitionAlpha < 0.02)) {
        this.unmountCurrent(handles);
      }
    }
  }

  public isFreeCameraMode(): boolean {
    return this.freeCameraMode;
  }

  public setFreeCameraMode(enabled: boolean, handles?: ExperienceSceneHandles): boolean {
    this.freeCameraMode = enabled;
    if (handles) {
      handles.camera.userData.freeCamera = enabled;
    }
    return this.freeCameraMode;
  }

  public toggleFreeCamera(handles?: ExperienceSceneHandles): boolean {
    return this.setFreeCameraMode(!this.freeCameraMode, handles);
  }

  public hasScriptedCamera(): boolean {
    return Boolean(this.activeExperience?.getCameraOverride);
  }

  public hasMultipleCameraAngles(): boolean {
    return Boolean(this.activeExperience?.cycleCameraAngle);
  }

  public getCameraModeLabel(): string | null {
    if (!this.activeExperience) return null;
    if (this.freeCameraMode) return 'Free Orbit';
    return this.activeExperience.getCameraModeLabel?.() ?? (this.hasScriptedCamera() ? 'Guided' : 'Free Orbit');
  }

  public cycleCameraAngle(handles: ExperienceSceneHandles): boolean {
    if (!this.activeExperience?.cycleCameraAngle) return false;
    // Cycling a guided angle automatically exits Free Orbit so the player sees the chosen angle
    this.freeCameraMode = false;
    handles.camera.userData.freeCamera = false;
    return this.activeExperience.cycleCameraAngle(handles);
  }

  public getCameraOverride(handles: ExperienceSceneHandles): CameraOverrideTarget | null {
    if (!this.activeExperience?.getCameraOverride) return null;
    // Keep photo inspection focus even if Free Camera was toggled on
    const allowOverrideInFree =
      this.activeExperience.song.experienceType === 'MEMORY_GALLERY' &&
      this.lastSelectedMemoryId !== null;
    if (this.freeCameraMode && !allowOverrideInFree) {
      return null;
    }
    return this.activeExperience.getCameraOverride(handles);
  }

  public handlePointerClick(raycaster: THREE.Raycaster, handles: ExperienceSceneHandles): boolean {
    if (!this.activeExperience?.onPointerClick) return false;
    return this.activeExperience.onPointerClick(raycaster, handles);
  }

  public handleInteract(handles: ExperienceSceneHandles): boolean {
    if (!this.activeExperience?.onInteract) return false;
    return this.activeExperience.onInteract(handles);
  }

  public handleSecondaryInteract(handles: ExperienceSceneHandles): boolean {
    if (!this.activeExperience?.onSecondaryInteract) return false;
    return this.activeExperience.onSecondaryInteract(handles);
  }

  public stepMemory(direction: -1 | 1, handles: ExperienceSceneHandles): boolean {
    if (!this.activeExperience?.stepMemory) return false;
    return this.activeExperience.stepMemory(direction, handles);
  }

  public getMemoryCounter(): { current: number; total: number } | null {
    return this.activeExperience?.getMemoryCounter?.() ?? null;
  }

  public getContextualPrompt(handles: ExperienceSceneHandles): ExperiencePromptInfo | null {
    if (!this.activeExperience) return null;
    const base = this.activeExperience.getContextualPrompt?.(handles) ?? null;
    if (!base) return null;
    return {
      ...base,
      cameraModeLabel: base.cameraModeLabel ?? this.getCameraModeLabel() ?? undefined,
    };
  }

  private unmountCurrent(handles: ExperienceSceneHandles) {
    if (this.activeExperience) {
      this.activeExperience.dispose(handles);
      this.activeExperience = null;
      this.activeSongId = null;
      this.transitionAlpha = 0;
      this.experienceElapsed = 0;
      this.freeCameraMode = false;
      this.hasLastPlayerPos = false;
      this.lastSelectedMemoryId = null;
      handles.camera.userData.freeCamera = false;
      this.restoreBaseline(handles);
    }
  }

  private restoreBaseline(handles: ExperienceSceneHandles) {
    const {
      baseline,
      fog,
      ambientLight,
      hemiLight,
      sunLight,
      cyanLight,
      pinkLight,
      islandMesh,
      pathMesh,
      renderer,
    } = handles;

    fog.color.copy(baseline.fogColor);
    fog.density = baseline.fogDensity;

    ambientLight.color.copy(baseline.ambientColor);
    ambientLight.intensity = baseline.ambientIntensity;

    hemiLight.color.copy(baseline.hemiSkyColor);
    hemiLight.groundColor.copy(baseline.hemiGroundColor);
    hemiLight.intensity = baseline.hemiIntensity;

    sunLight.color.copy(baseline.sunColor);
    sunLight.intensity = baseline.sunIntensity;
    sunLight.position.copy(baseline.sunPosition);

    cyanLight.color.copy(baseline.cyanLightColor);
    cyanLight.intensity = baseline.cyanLightIntensity;

    pinkLight.color.copy(baseline.pinkLightColor);
    pinkLight.intensity = baseline.pinkLightIntensity;

    const islandMat = islandMesh.material as THREE.MeshStandardMaterial;
    islandMat.color.copy(baseline.islandColor);
    islandMat.emissive.copy(baseline.islandEmissive);
    islandMat.emissiveIntensity = baseline.islandEmissiveIntensity;
    islandMat.roughness = baseline.islandRoughness;

    const pathMat = pathMesh.material as THREE.MeshStandardMaterial;
    pathMat.color.copy(baseline.pathColor);
    pathMat.emissive.copy(baseline.pathEmissive);
    pathMat.opacity = baseline.pathOpacity;

    renderer.toneMappingExposure = baseline.exposure;
    handles.scene.environmentIntensity = baseline.environmentIntensity;
    handles.setPostProcessPass(null);
    handles.celestialSystem?.resetModulation();
  }

  public dispose(handles: ExperienceSceneHandles) {
    this.unmountCurrent(handles);
  }
}
