import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from 'react';
import {
  ActiveExperienceState,
  AvatarGesture,
  ContextualPromptInfo,
  GameStage,
  PerfMetrics,
  PlayerControls,
  SongItem,
  ToastMessage,
  WardrobePreviewAnim,
} from './types';
import { SONGS_DATA, TOTAL_SONGS_COUNT } from './data/songs';
import {
  ExperienceCameraStatus,
  GameCanvas,
  MemoryCanvasActions,
} from './components/GameCanvas';
import { TitleScreen } from './components/TitleScreen';
import { IntroOverlay } from './components/IntroOverlay';
import { LevelBriefOverlay } from './components/LevelBriefOverlay';
import { HUD } from './components/HUD';
import { Level1HUD } from './components/Level1HUD';
import { TouchControls } from './components/TouchControls';
import { PauseMenu } from './components/PauseMenu';
import { SettingsPanel } from './components/SettingsPanel';
import { AvatarCustomizer, WardrobeFocus } from './components/AvatarCustomizer';
import { PerfOverlay } from './components/PerfOverlay';
import { ExperienceHUD } from './components/ExperienceHUD';
import { MemoryDeckHUD } from './components/MemoryDeckHUD';
import { AlbumJukeboxModal } from './components/AlbumJukeboxModal';
import { CompletionOverlay } from './components/CompletionOverlay';
import { VictoryScreen } from './components/VictoryScreen';
import { L1ToastStack } from './ui/primitives';
import { audioEngine } from './services/audioEngine';
import { songExperienceManager } from './services/SongExperienceManager';
import { qualitySettings } from './services/qualitySettings';
import {
  deviceProfileStore,
  enterImmersiveLandscape,
  releaseWakeLock,
} from './services/deviceProfile';
import { settingsStore } from './services/settingsStore';
import { avatarSettings } from './services/avatarSettings';
import {
  INITIAL_MEMORY_DECK_UI_SNAPSHOT,
  MemoryDeckUiSnapshot,
} from './level2/types';

export default function App() {
  const device = useSyncExternalStore(
    deviceProfileStore.subscribe,
    deviceProfileStore.getSnapshot
  );
  const settings = useSyncExternalStore(
    settingsStore.subscribe,
    settingsStore.getSnapshot
  );
  const appearance = useSyncExternalStore(
    avatarSettings.subscribe,
    avatarSettings.getSnapshot
  );

  const [gameStage, setGameStage] = useState<GameStage>('TITLE');
  const [collectedIds, setCollectedIds] = useState<number[]>([]);
  const [activeExperience, setActiveExperience] = useState<ActiveExperienceState>(() =>
    songExperienceManager.getState()
  );
  const [isJukeboxOpen, setIsJukeboxOpen] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isAvatarOpen, setIsAvatarOpen] = useState<boolean>(false);
  const [isHudHidden, setIsHudHidden] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => audioEngine.getMutedState());
  const [collectingSong, setCollectingSong] = useState<SongItem | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [inkWashKey, setInkWashKey] = useState<number>(0);
  const [perfMetrics, setPerfMetrics] = useState<PerfMetrics | null>(null);
  const [wardrobeYawDeg, setWardrobeYawDeg] = useState<number>(0);
  const [wardrobeZoom, setWardrobeZoom] = useState<number>(1.0);
  const [wardrobeFocus, setWardrobeFocus] = useState<WardrobeFocus>('full');
  const [wardrobePreviewAnim, setWardrobePreviewAnim] = useState<WardrobePreviewAnim>('idle');
  const [dynamicPrompt, setDynamicPrompt] = useState<ContextualPromptInfo | null>(null);

  useEffect(() => {
    if (!isAvatarOpen) {
      setWardrobePreviewAnim('idle');
    }
  }, [isAvatarOpen]);
  const [expCameraStatus, setExpCameraStatus] = useState<ExperienceCameraStatus>({
    isFreeCamera: false,
    angleLabel: null,
    hasScriptedCamera: false,
    hasMultipleCameraAngles: false,
    memoryIndex: null,
    memoryTotal: 0,
  });

  const [memorySnapshot, setMemorySnapshot] = useState<MemoryDeckUiSnapshot>(
    INITIAL_MEMORY_DECK_UI_SNAPSHOT
  );
  const memoryActionsRef = useRef<MemoryCanvasActions | null>(null);
  const wasFullscreenRef = useRef<boolean>(false);
  const transitionTimerRef = useRef<number | null>(null);

  // Legacy Level 2 virtual controls state (preserved for HUD D-pad)
  const [playerControls, setPlayerControls] = useState<PlayerControls>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    joystickVector: { x: 0, y: 0 },
  });

  const isInLevel1Zone =
    !memorySnapshot.isOnPathway &&
    !memorySnapshot.isOnHavenExterior &&
    !memorySnapshot.isInsideDome &&
    !memorySnapshot.isFirstPerson;

  const isAnyModalOpen = isJukeboxOpen || isSettingsOpen || isAvatarOpen;

  const triggerInkWash = useCallback(() => {
    if (settings.reducedMotion) return;
    setInkWashKey((k) => k + 1);
  }, [settings.reducedMotion]);

  const addToast = useCallback((title: string, subtitle?: string, accentColor?: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-1), { id, title, subtitle, accentColor }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  // Subscribe to SongExperienceManager state changes
  useEffect(() => {
    return songExperienceManager.subscribe((nextState) => {
      setActiveExperience(nextState);
    });
  }, []);

  // Sync audio mixer volumes & pause ducking
  useEffect(() => {
    audioEngine.setVolumes(
      settings.masterVolume,
      settings.musicVolume,
      settings.sfxVolume
    );
  }, [settings.masterVolume, settings.musicVolume, settings.sfxVolume]);

  useEffect(() => {
    audioEngine.setPausedDuck(isPaused || isSettingsOpen || isAvatarOpen);
  }, [isPaused, isSettingsOpen, isAvatarOpen]);

  // Sync graphics quality preference to renderer budget
  useEffect(() => {
    qualitySettings.applyPreference(
      settings.quality,
      settings.bloomEnabled,
      settings.particleScale
    );
  }, [settings.quality, settings.bloomEnabled, settings.particleScale]);

  // Sync Level 1 touch/blur body hygiene & release wake lock on unmount
  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      releaseWakeLock();
    };
  }, []);

  // Auto-pause if a mobile user exits fullscreen during active Level 1 gameplay
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = Boolean(document.fullscreenElement);
      if (
        wasFullscreenRef.current &&
        !isFs &&
        device.isTouchFirst &&
        isInLevel1Zone &&
        gameStage === 'LEVEL1_GAMEPLAY'
      ) {
        setIsPaused(true);
      }
      wasFullscreenRef.current = isFs;
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [device.isTouchFirst, isInLevel1Zone, gameStage]);

  // Reset legacy Level 2 virtual controls if gameplay pauses or a modal opens
  useEffect(() => {
    if (gameStage !== 'LEVEL1_GAMEPLAY' || isAnyModalOpen || isPaused) {
      setPlayerControls({
        forward: false,
        backward: false,
        left: false,
        right: false,
        joystickVector: { x: 0, y: 0 },
      });
    }
  }, [gameStage, isAnyModalOpen, isPaused]);

  // Clear ink wash overlay after CSS animation finishes
  useEffect(() => {
    if (inkWashKey === 0) return;
    const t = window.setTimeout(() => setInkWashKey(0), 700);
    return () => window.clearTimeout(t);
  }, [inkWashKey]);

  // Unlock audio & start ambient space pad on first valid user gesture
  useEffect(() => {
    const handleUserGesture = () => {
      audioEngine.unlockAudio();
      audioEngine.startAmbientSpacePad();
      if (audioEngine.isAudioUnlocked()) {
        window.removeEventListener('pointerdown', handleUserGesture);
        window.removeEventListener('keydown', handleUserGesture);
      }
    };
    window.addEventListener('pointerdown', handleUserGesture);
    window.addEventListener('keydown', handleUserGesture);

    return () => {
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
    };
  }, []);

  // Coordinated global keyboard shortcuts (Esc priority stack, J collection in L1, H clean HUD in L1)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        if (e.key !== 'Escape') return;
      }

      if (e.key === 'Escape') {
        if (activeExperience.selectedMemory) {
          songExperienceManager.setSelectedMemory(null);
        } else if (isSettingsOpen) {
          setIsSettingsOpen(false);
        } else if (isAvatarOpen) {
          setIsAvatarOpen(false);
        } else if (isJukeboxOpen) {
          setIsJukeboxOpen(false);
        } else if (!isInLevel1Zone) {
          memoryActionsRef.current?.handleEscape();
        } else if (gameStage === 'LEVEL1_GAMEPLAY') {
          setIsPaused((prev) => !prev);
        }
        return;
      }

      if (!isInLevel1Zone || gameStage !== 'LEVEL1_GAMEPLAY') return;

      const lower = e.key.toLowerCase();
      if (lower === 'j' && !isSettingsOpen && !isAvatarOpen) {
        setIsPaused(false);
        setIsJukeboxOpen((prev) => !prev);
      } else if (lower === 'h' && !isAnyModalOpen && !isPaused) {
        setIsHudHidden((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeExperience.selectedMemory,
    isSettingsOpen,
    isAvatarOpen,
    isJukeboxOpen,
    isAnyModalOpen,
    isPaused,
    isInLevel1Zone,
    gameStage,
  ]);

  const handlePlayFromTitle = useCallback(() => {
    audioEngine.unlockAudio();
    audioEngine.startAmbientSpacePad();
    setIsAvatarOpen(false);
    setIsSettingsOpen(false);
    if (device.isTouchFirst) {
      enterImmersiveLandscape(false).then((res) => {
        if (res.fullscreenEntered) {
          wasFullscreenRef.current = true;
        }
      });
    }
    triggerInkWash();
    setGameStage('INTRO_NARRATION');
  }, [device.isTouchFirst, triggerInkWash]);

  const handleBeginMission = useCallback(() => {
    audioEngine.unlockAudio();
    audioEngine.startAmbientSpacePad();
    settingsStore.update({ hasSeenIntro: true });
    triggerInkWash();
    setGameStage('TRANSITION_TO_LEVEL1');
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      setGameStage('LEVEL1_BRIEF');
      transitionTimerRef.current = null;
    }, settings.reducedMotion ? 700 : 2100);
  }, [settings.reducedMotion, triggerInkWash]);

  // Triggered when a floating album finishes its 1.38s flight into the backpack core
  const handleCollectSong = useCallback(
    (song: SongItem) => {
      if (!songExperienceManager.canCollectAlbum()) return;

      setCollectedIds((prev) => {
        if (prev.includes(song.id)) return prev;
        return [...prev, song.id];
      });
      addToast(song.title, `Fragment recovered · ${song.artist}`, song.color);
      songExperienceManager.startExperience(song);
    },
    [addToast]
  );

  // Triggered when user launches a collected song world from the Album Collection modal
  const handleRevisitExperience = useCallback((song: SongItem) => {
    if (!songExperienceManager.canCollectAlbum()) return;
    setIsJukeboxOpen(false);
    setIsPaused(false);
    songExperienceManager.startExperience(song);
  }, []);

  const handleAllCollectedSequenceDone = useCallback(() => {
    setGameStage('LEVEL1_COMPLETION');
  }, []);

  const handleContinueToFinished = useCallback(() => {
    setGameStage('LEVEL1_FINISHED');
  }, []);

  const handleWalkToMemoryDeck = useCallback(() => {
    setIsPaused(false);
    setIsJukeboxOpen(false);
    setGameStage('LEVEL1_GAMEPLAY');
    window.setTimeout(() => {
      memoryActionsRef.current?.guideToPathway();
    }, 60);
  }, []);

  const handleSkipToLevel2 = useCallback(() => {
    songExperienceManager.forceReset();
    setIsJukeboxOpen(false);
    setIsPaused(false);
    setIsSettingsOpen(false);
    setIsAvatarOpen(false);
    setCollectingSong(null);
    setCollectedIds(SONGS_DATA.map((s) => s.id));
    setGameStage('LEVEL1_GAMEPLAY');
    window.setTimeout(() => {
      memoryActionsRef.current?.skipToLevel2();
    }, 50);
  }, []);

  const handleReplayLevel1 = useCallback(() => {
    songExperienceManager.forceReset();
    setCollectedIds([]);
    setIsJukeboxOpen(false);
    setIsPaused(false);
    setIsSettingsOpen(false);
    setIsAvatarOpen(false);
    setCollectingSong(null);
    setMemorySnapshot(INITIAL_MEMORY_DECK_UI_SNAPSHOT);
    setGameStage('LEVEL1_GAMEPLAY');
  }, []);

  const handleLaunchExperienceFromSummary = useCallback((song: SongItem) => {
    songExperienceManager.forceReset();
    setIsPaused(false);
    setGameStage('LEVEL1_GAMEPLAY');
    window.setTimeout(() => {
      songExperienceManager.startExperience(song);
    }, 80);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = audioEngine.toggleMute();
    setIsMuted(nextMuted);
    memoryActionsRef.current?.syncMuteState();
  }, []);

  const handleMuteChange = useCallback(() => {
    setIsMuted(audioEngine.getMutedState());
    memoryActionsRef.current?.syncMuteState();
  }, []);

  // Level 2 callbacks
  const handleMemoryInteract = useCallback(() => memoryActionsRef.current?.interact(), []);
  const handleMemorySecondaryInteract = useCallback(
    () => memoryActionsRef.current?.secondaryInteract(),
    []
  );
  const handleMemoryCloseInspection = useCallback(
    () => memoryActionsRef.current?.closeInspection(),
    []
  );
  const handleMemoryTurnPage = useCallback(
    (dir: -1 | 1) => memoryActionsRef.current?.turnPage(dir),
    []
  );
  const handleMemoryFlipPhoto = useCallback(() => memoryActionsRef.current?.flipPhoto(), []);

  const handleWardrobeYawDrag = useCallback((deltaDeg: number) => {
    setWardrobeYawDeg((prev) => {
      const next = (prev + deltaDeg) % 360;
      return next < 0 ? next + 360 : next;
    });
  }, []);

  const handleWardrobeZoomDelta = useCallback((delta: number) => {
    setWardrobeZoom((prev) =>
      Math.max(0.65, Math.min(1.75, Number((prev + delta).toFixed(3))))
    );
  }, []);

  const handleOpenAvatar = useCallback(() => {
    if (!isInLevel1Zone) return;
    setWardrobeYawDeg(0);
    setWardrobeZoom(1.0);
    setWardrobeFocus('full');
    setIsAvatarOpen(true);
  }, [isInLevel1Zone]);

  const handleTriggerPreviewGesture = useCallback(
    (gesture: AvatarGesture, durationSec?: number) => {
      memoryActionsRef.current?.triggerAvatarGesture(gesture, durationSec);
    },
    []
  );

  const handleWardrobeSavedToast = useCallback(() => {
    addToast('Suit saved', 'Astronaut wardrobe updated', '#f1dfb4');
  }, [addToast]);

  const handleToggleFreeCamera = useCallback(() => {
    memoryActionsRef.current?.toggleExperienceFreeCamera();
  }, []);

  const handleCycleCameraAngle = useCallback(() => {
    memoryActionsRef.current?.cycleExperienceCamera();
  }, []);

  const handleStepMemory = useCallback((dir: -1 | 1) => {
    memoryActionsRef.current?.stepMemory(dir);
  }, []);

  // Single contextual prompt for Level 1 (both desktop prompt line & mobile touch action cluster)
  const level1Prompt = useMemo<ContextualPromptInfo | null>(() => {
    if (!isInLevel1Zone || gameStage !== 'LEVEL1_GAMEPLAY' || isPaused || isAnyModalOpen) {
      return null;
    }
    if (activeExperience.selectedMemory) {
      return dynamicPrompt && dynamicPrompt.actionId === 'experience_primary'
        ? dynamicPrompt
        : {
            objectName: activeExperience.selectedMemory.caption,
            label: 'Close memory',
            keyHint: 'Esc',
            secondaryLabel: 'Tilt Frame',
            secondaryKeyHint: 'F',
            actionId: 'close_memory',
          };
    }
    if (dynamicPrompt) {
      return dynamicPrompt;
    }
    if (activeExperience.nearbyMemory) {
      return {
        objectName: activeExperience.nearbyMemory.caption,
        label: 'Inspect memory',
        keyHint: 'E',
        actionId: 'inspect_memory',
      };
    }
    return null;
  }, [
    isInLevel1Zone,
    gameStage,
    isPaused,
    isAnyModalOpen,
    activeExperience.selectedMemory,
    activeExperience.nearbyMemory,
    dynamicPrompt,
  ]);

  const level2TouchPrompt = useMemo<ContextualPromptInfo | null>(() => {
    if (
      isInLevel1Zone ||
      gameStage !== 'LEVEL1_GAMEPLAY' ||
      isPaused ||
      isAnyModalOpen ||
      memorySnapshot.airlockBusy ||
      memorySnapshot.inspectMode !== 'none'
    ) {
      return null;
    }
    if (!memorySnapshot.promptPrimary && !memorySnapshot.promptSecondary) {
      return null;
    }
    if (memorySnapshot.promptPrimary) {
      return {
        label: memorySnapshot.promptPrimary,
        secondaryLabel: memorySnapshot.promptSecondary ?? undefined,
        actionId: 'memory_primary',
      };
    }
    return {
      label: memorySnapshot.promptSecondary ?? 'Wave',
      actionId: 'memory_secondary',
    };
  }, [isInLevel1Zone, gameStage, isPaused, isAnyModalOpen, memorySnapshot]);

  const handlePromptAction = useCallback((actionId: ContextualPromptInfo['actionId']) => {
    if (actionId === 'close_memory') {
      songExperienceManager.setSelectedMemory(null);
    } else if (actionId === 'inspect_memory' || actionId === 'experience_primary') {
      memoryActionsRef.current?.triggerExperienceInteract();
    } else if (actionId === 'experience_secondary') {
      memoryActionsRef.current?.triggerExperienceSecondaryInteract();
    } else if (actionId === 'toggle_camera') {
      memoryActionsRef.current?.cycleExperienceCamera();
    } else if (actionId === 'collect_album') {
      memoryActionsRef.current?.collectNearestAlbum();
    } else if (actionId === 'open_collection') {
      setIsJukeboxOpen(true);
    } else if (actionId === 'memory_primary') {
      memoryActionsRef.current?.interact();
    } else if (actionId === 'memory_secondary') {
      memoryActionsRef.current?.secondaryInteract();
    }
  }, []);

  const locationTitle = memorySnapshot.isInsideDome
    ? 'The Memory Deck'
    : memorySnapshot.isOnHavenExterior
      ? 'Observation Dome Exterior'
      : 'Asteroid of Echoes';

  const currentPreset = qualitySettings.getPreset();
  const rootThemeClasses = isInLevel1Zone
    ? [
        'theme-l1',
        settings.highContrast ? 'l1-hc' : '',
        !currentPreset.enableUiBlur ? 'l1-no-blur' : '',
        settings.textSize === 'large' ? 'l1-text-large' : '',
        settings.reducedMotion ? 'l1-reduced-motion' : '',
      ]
        .filter(Boolean)
        .join(' ')
    : [
        'theme-verdant',
        settings.highContrast ? 'vh-hc' : '',
        settings.textSize === 'large' ? 'vh-text-large' : '',
        settings.reducedMotion ? 'vh-reduced-motion' : '',
      ]
        .filter(Boolean)
        .join(' ');

  const showTouchControls =
    device.isTouchFirst &&
    gameStage === 'LEVEL1_GAMEPLAY' &&
    !isPaused &&
    !isAnyModalOpen &&
    !memorySnapshot.airlockBusy &&
    memorySnapshot.inspectMode === 'none';

  return (
    <div
      className={`relative w-screen h-[100dvh] overflow-hidden bg-[#0b0a1f] font-sans select-none text-slate-100 ${rootThemeClasses}`}
    >
      {/* 3D WebGL Canvas Layer */}
      <GameCanvas
        gameStage={gameStage}
        collectedIds={collectedIds}
        activeExperience={activeExperience}
        isModalOpen={isAnyModalOpen}
        isPaused={isPaused}
        isWardrobeOpen={isAvatarOpen && isInLevel1Zone}
        wardrobeYawRad={(wardrobeYawDeg * Math.PI) / 180}
        wardrobeZoom={wardrobeZoom}
        wardrobeFocus={wardrobeFocus}
        wardrobePreviewAnim={wardrobePreviewAnim}
        onWardrobeYawDrag={handleWardrobeYawDrag}
        onWardrobeZoomDelta={handleWardrobeZoomDelta}
        enablePerfMetrics={device.isPerfFlag}
        onCollectSong={handleCollectSong}
        onCollectingSongChange={setCollectingSong}
        onAllCollectedSequenceDone={handleAllCollectedSequenceDone}
        onPerfMetrics={setPerfMetrics}
        onExperiencePromptChange={setDynamicPrompt}
        onExperienceCameraChange={setExpCameraStatus}
        playerControls={playerControls}
        onMemorySnapshot={setMemorySnapshot}
        memoryActionsRef={memoryActionsRef}
      />

      {/* Cinematic Title Screen */}
      {gameStage === 'TITLE' && !isSettingsOpen && !isAvatarOpen && (
        <TitleScreen
          onPlay={handlePlayFromTitle}
          onOpenAvatar={handleOpenAvatar}
          onOpenSettings={() => setIsSettingsOpen(true)}
          isIosSafari={device.isIosSafari}
          isStandalone={device.isStandalone}
          isSmallPhone={device.isSmallPhone}
          isShortLandscape={device.isShortLandscape}
          reducedMotion={settings.reducedMotion}
        />
      )}

      {/* Intro Narration Signal Log */}
      {gameStage === 'INTRO_NARRATION' && (
        <IntroOverlay
          onComplete={handleBeginMission}
          autoAdvance={settings.autoAdvanceSignal}
          reducedMotion={settings.reducedMotion}
          isSmallPhone={device.isSmallPhone}
          isShortLandscape={device.isShortLandscape}
        />
      )}

      {/* Level 1 Briefing Overlay */}
      {gameStage === 'LEVEL1_BRIEF' && (
        <LevelBriefOverlay
          onDismiss={() => setGameStage('LEVEL1_GAMEPLAY')}
          reducedMotion={settings.reducedMotion}
          isSmallPhone={device.isSmallPhone}
          isShortLandscape={device.isShortLandscape}
        />
      )}

      {/* Main Gameplay & Completion HUDs */}
      {(gameStage === 'LEVEL1_GAMEPLAY' || gameStage === 'LEVEL1_COMPLETION') && (
        <>
          {isInLevel1Zone ? (
            <Level1HUD
              collectedIds={collectedIds}
              totalCount={TOTAL_SONGS_COUNT}
              activeExperience={activeExperience}
              locationTitle={locationTitle}
              isMuted={isMuted}
              isHidden={isHudHidden || isAvatarOpen}
              isSmallPhone={device.isSmallPhone}
              isDevFlag={device.isDevFlag}
              prompt={device.isTouchFirst ? null : level1Prompt}
              onOpenJukebox={() => {
                setIsPaused(false);
                setIsJukeboxOpen(true);
              }}
              onOpenPause={() => setIsPaused(true)}
              onToggleMute={handleToggleMute}
              onPromptAction={handlePromptAction}
              onSkipToLevel2={handleSkipToLevel2}
            />
          ) : (
            <HUD
              collectedCount={collectedIds.length}
              totalCount={TOTAL_SONGS_COUNT}
              activeExperience={activeExperience}
              onOpenJukebox={() => setIsJukeboxOpen(true)}
              onOpenSettings={() => setIsSettingsOpen(true)}
              locationTitle={locationTitle}
              hideControlsGuide={memorySnapshot.isFirstPerson}
              isTouchFirst={device.isTouchFirst}
              isShortLandscape={device.isShortLandscape}
              onSkipToLevel2={handleSkipToLevel2}
              showSkipToLevel2={
                !memorySnapshot.isOnHavenExterior && !memorySnapshot.isInsideDome
              }
              onMuteChange={handleMuteChange}
            />
          )}

          {showTouchControls && (
            <TouchControls
              enabled={showTouchControls}
              touchSize={settings.touchSize}
              touchOpacity={settings.touchOpacity}
              leftHanded={settings.leftHanded}
              isPortrait={device.isPortrait}
              isShortLandscape={device.isShortLandscape}
              hasActiveExperience={
                activeExperience.status !== 'idle' && activeExperience.song !== null
              }
              prompt={isInLevel1Zone ? level1Prompt : level2TouchPrompt}
              onPromptAction={handlePromptAction}
              onTapCanvas={(x, y) => memoryActionsRef.current?.tapCanvasAt(x, y)}
            />
          )}

          <ExperienceHUD
            experience={activeExperience}
            theme={isInLevel1Zone ? 'l1' : 'verdant'}
            isSmallPhone={device.isSmallPhone}
            isTouchFirst={device.isTouchFirst}
            isShortLandscape={device.isShortLandscape}
            isHidden={isInLevel1Zone && (isHudHidden || isAvatarOpen)}
            isFreeCamera={expCameraStatus.isFreeCamera}
            cameraAngleLabel={expCameraStatus.angleLabel}
            hasScriptedCamera={expCameraStatus.hasScriptedCamera}
            hasMultipleCameraAngles={expCameraStatus.hasMultipleCameraAngles}
            memoryIndex={expCameraStatus.memoryIndex}
            memoryTotal={expCameraStatus.memoryTotal}
            onToggleFreeCamera={handleToggleFreeCamera}
            onCycleCameraAngle={handleCycleCameraAngle}
            onStepMemory={
              activeExperience.song?.experienceType === 'MEMORY_GALLERY'
                ? handleStepMemory
                : undefined
            }
          />

          {!isAnyModalOpen && !isPaused && gameStage === 'LEVEL1_GAMEPLAY' && (
            <MemoryDeckHUD
              snapshot={memorySnapshot}
              isTouchFirst={device.isTouchFirst}
              isShortLandscape={device.isShortLandscape}
              onInteract={handleMemoryInteract}
              onSecondaryInteract={handleMemorySecondaryInteract}
              onCloseInspection={handleMemoryCloseInspection}
              onTurnPage={handleMemoryTurnPage}
              onFlipPhoto={handleMemoryFlipPhoto}
            />
          )}
        </>
      )}

      {/* Subtle Serif Title Card During 1.38s Album Collection Flight */}
      {collectingSong && isInLevel1Zone && gameStage === 'LEVEL1_GAMEPLAY' && (
        <div
          aria-live="polite"
          className="fixed inset-x-0 bottom-14 sm:bottom-20 z-25 pointer-events-none flex justify-center px-4"
        >
          <div className="l1-glass l1-panel-in rounded-xl px-6 py-3 text-center max-w-md">
            <div className="text-[11px] uppercase tracking-[0.26em] text-[#f1dfb4]/85">
              Recovering fragment
            </div>
            <div className="font-serif italic text-2xl sm:text-3xl text-[#f3eef8] leading-tight mt-0.5">
              {collectingSong.title}
            </div>
            <div className="text-xs text-[#f3eef8]/70 mt-0.5">{collectingSong.artist}</div>
          </div>
        </div>
      )}

      {/* Clean HUD restore hint when hidden via H */}
      {isInLevel1Zone &&
        isHudHidden &&
        !isPaused &&
        !isAnyModalOpen &&
        gameStage === 'LEVEL1_GAMEPLAY' && (
          <button
            type="button"
            onClick={() => setIsHudHidden(false)}
            className="fixed bottom-3 right-3 z-20 px-3 py-1.5 rounded-lg text-[11px] tracking-[0.14em] uppercase text-[#f3eef8]/55 hover:text-[#f3eef8] bg-[#0b0a1f]/40 border border-[#f3eef8]/15 transition-colors cursor-pointer l1-safe-right l1-safe-bottom"
          >
            Show HUD (H)
          </button>
        )}

      {/* Level 1 Completion Banner */}
      {gameStage === 'LEVEL1_COMPLETION' && (
        <CompletionOverlay
          onContinue={handleContinueToFinished}
          onWalkToVerdantHaven={handleWalkToMemoryDeck}
          reducedMotion={settings.reducedMotion}
        />
      )}

      {/* Pause Menu (Level 1) */}
      {isPaused && !isAnyModalOpen && isInLevel1Zone && gameStage === 'LEVEL1_GAMEPLAY' && (
        <PauseMenu
          collectedIds={collectedIds}
          onResume={() => setIsPaused(false)}
          onOpenCollection={() => {
            setIsPaused(false);
            setIsJukeboxOpen(true);
          }}
          onOpenAvatar={handleOpenAvatar}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onReplayLevel1={handleReplayLevel1}
        />
      )}

      {/* Album Collection Modal */}
      {isJukeboxOpen && (
        <AlbumJukeboxModal
          collectedIds={collectedIds}
          activeSongId={activeExperience.song?.id ?? null}
          onClose={() => setIsJukeboxOpen(false)}
          onExperienceSong={handleRevisitExperience}
          theme={isInLevel1Zone ? 'l1' : 'verdant'}
          isSmallPhone={device.isSmallPhone}
          isShortLandscape={device.isShortLandscape}
          isPortrait={device.isPortrait}
          reducedMotion={settings.reducedMotion}
        />
      )}

      {/* Settings Panel (Controls, Graphics, Audio, Accessibility) */}
      {isSettingsOpen && (
        <SettingsPanel
          settings={settings}
          isTouchFirst={device.isTouchFirst}
          onClose={() => setIsSettingsOpen(false)}
          onSkipToLevel2={handleSkipToLevel2}
        />
      )}

      {/* 3-Column Character Customisation Outfitting Console (Level 1 only) */}
      {isAvatarOpen && isInLevel1Zone && (
        <AvatarCustomizer
          appearance={appearance}
          onClose={() => setIsAvatarOpen(false)}
          previewYawDeg={wardrobeYawDeg}
          onChangePreviewYaw={setWardrobeYawDeg}
          previewZoom={wardrobeZoom}
          onChangePreviewZoom={setWardrobeZoom}
          previewFocus={wardrobeFocus}
          onChangePreviewFocus={setWardrobeFocus}
          previewAnim={wardrobePreviewAnim}
          onChangePreviewAnim={setWardrobePreviewAnim}
          onTriggerPreviewGesture={handleTriggerPreviewGesture}
          onSavedToast={handleWardrobeSavedToast}
          isShortLandscape={device.isShortLandscape}
          theme="l1"
        />
      )}

      {/* Level 1 Summary / Victory Screen */}
      {gameStage === 'LEVEL1_FINISHED' && (
        <VictoryScreen
          onReplayLevel1={handleReplayLevel1}
          onLaunchExperienceFromSummary={handleLaunchExperienceFromSummary}
          onTravelToVerdantHaven={handleWalkToMemoryDeck}
          reducedMotion={settings.reducedMotion}
        />
      )}

      {/* Level 1 Toast Stack (max 2) */}
      {isInLevel1Zone && toasts.length > 0 && (
        <L1ToastStack toasts={toasts} isSmallPhone={device.isSmallPhone} />
      )}

      {/* Soft Moonlit Ink-Wash Stage Transition */}
      {inkWashKey > 0 && (
        <div
          key={inkWashKey}
          aria-hidden="true"
          className="l1-ink-wash fixed inset-0 z-[70] pointer-events-none"
        />
      )}

      {/* Dev-Only ?perf Metrics Overlay */}
      {device.isPerfFlag && <PerfOverlay metrics={perfMetrics} />}
    </div>
  );
}
