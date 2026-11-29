import { useState, useEffect, useRef } from 'react';
import {
  ActiveExperienceState,
  GameStage,
  PlayerControls,
  SongItem,
} from './types';
import { SONGS_DATA, TOTAL_SONGS_COUNT } from './data/songs';
import { GameCanvas, VerdantCanvasActions } from './components/GameCanvas';
import { IntroOverlay } from './components/IntroOverlay';
import { LevelBriefOverlay } from './components/LevelBriefOverlay';
import { HUD } from './components/HUD';
import { ExperienceHUD } from './components/ExperienceHUD';
import { VerdantHavenHUD } from './components/VerdantHavenHUD';
import { AlbumJukeboxModal } from './components/AlbumJukeboxModal';
import { CompletionOverlay } from './components/CompletionOverlay';
import { VictoryScreen } from './components/VictoryScreen';
import { audioEngine } from './services/audioEngine';
import { songExperienceManager } from './services/SongExperienceManager';
import {
  INITIAL_VERDANT_UI_SNAPSHOT,
  VerdantHavenUiSnapshot,
} from './level2/types';

export default function App() {
  const [gameStage, setGameStage] = useState<GameStage>('INTRO_NARRATION');
  const [collectedIds, setCollectedIds] = useState<number[]>([]);
  const [activeExperience, setActiveExperience] = useState<ActiveExperienceState>(() =>
    songExperienceManager.getState()
  );
  const [isJukeboxOpen, setIsJukeboxOpen] = useState<boolean>(false);
  const [verdantSnapshot, setVerdantSnapshot] = useState<VerdantHavenUiSnapshot>(
    INITIAL_VERDANT_UI_SNAPSHOT
  );
  const verdantActionsRef = useRef<VerdantCanvasActions | null>(null);

  const [playerControls, setPlayerControls] = useState<PlayerControls>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    joystickVector: { x: 0, y: 0 },
  });

  // Subscribe to SongExperienceManager state changes
  useEffect(() => {
    return songExperienceManager.subscribe((nextState) => {
      setActiveExperience(nextState);
    });
  }, []);

  // Reset virtual touch controls if gameplay pauses or a modal opens
  useEffect(() => {
    if (gameStage !== 'LEVEL1_GAMEPLAY' || isJukeboxOpen) {
      setPlayerControls({
        forward: false,
        backward: false,
        left: false,
        right: false,
        joystickVector: { x: 0, y: 0 },
      });
    }
  }, [gameStage, isJukeboxOpen]);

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

  const handleBeginMission = () => {
    audioEngine.unlockAudio();
    audioEngine.startAmbientSpacePad();
    setGameStage('TRANSITION_TO_LEVEL1');
    setTimeout(() => {
      setGameStage('LEVEL1_BRIEF');
    }, 2500);
  };

  // Triggered when player collects a floating album cover
  const handleCollectSong = (song: SongItem) => {
    if (!songExperienceManager.canCollectAlbum()) return;

    setCollectedIds((prev) => {
      if (prev.includes(song.id)) return prev;
      return [...prev, song.id];
    });
    songExperienceManager.startExperience(song);
  };

  // Triggered when user launches a collected song world from the Album Collection modal
  const handleRevisitExperience = (song: SongItem) => {
    if (!songExperienceManager.canCollectAlbum()) return;
    songExperienceManager.startExperience(song);
  };

  const handleAllCollectedSequenceDone = () => {
    setGameStage('LEVEL1_COMPLETION');
  };

  const handleContinueToFinished = () => {
    setGameStage('LEVEL1_FINISHED');
  };

  const handleWalkToVerdantHaven = () => {
    setGameStage('LEVEL1_GAMEPLAY');
    setTimeout(() => {
      verdantActionsRef.current?.guideToPathway();
    }, 60);
  };

  const handleSkipToLevel2 = () => {
    songExperienceManager.forceReset();
    setIsJukeboxOpen(false);
    setCollectedIds(SONGS_DATA.map((s) => s.id));
    setGameStage('LEVEL1_GAMEPLAY');
    setTimeout(() => {
      verdantActionsRef.current?.skipToLevel2();
    }, 50);
  };

  const handleReplayLevel1 = () => {
    songExperienceManager.forceReset();
    setCollectedIds([]);
    setIsJukeboxOpen(false);
    setVerdantSnapshot(INITIAL_VERDANT_UI_SNAPSHOT);
    setGameStage('LEVEL1_GAMEPLAY');
  };

  const handleLaunchExperienceFromSummary = (song: SongItem) => {
    songExperienceManager.forceReset();
    setGameStage('LEVEL1_GAMEPLAY');
    setTimeout(() => {
      songExperienceManager.startExperience(song);
    }, 80);
  };

  const locationTitle = verdantSnapshot.isInsideGreenhouse
    ? 'The Verdant Haven · Biodome'
    : verdantSnapshot.isOnHavenExterior
      ? 'The Verdant Haven'
      : 'Asteroid of Echoes';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans select-none text-slate-100">
      {/* 3D WebGL Canvas Layer */}
      <GameCanvas
        gameStage={gameStage}
        collectedIds={collectedIds}
        activeExperience={activeExperience}
        isModalOpen={isJukeboxOpen}
        onCollectSong={handleCollectSong}
        onAllCollectedSequenceDone={handleAllCollectedSequenceDone}
        playerControls={playerControls}
        onVerdantSnapshot={setVerdantSnapshot}
        verdantActionsRef={verdantActionsRef}
      />

      {/* Intro Narration UI Overlay */}
      {gameStage === 'INTRO_NARRATION' && (
        <IntroOverlay onBeginMission={handleBeginMission} />
      )}

      {/* Level 1 Briefing Overlay */}
      {gameStage === 'LEVEL1_BRIEF' && (
        <LevelBriefOverlay onDismiss={() => setGameStage('LEVEL1_GAMEPLAY')} />
      )}

      {/* Main HUD during Level 1 Gameplay & Completion + Level 2 Exploration */}
      {(gameStage === 'LEVEL1_GAMEPLAY' || gameStage === 'LEVEL1_COMPLETION') && (
        <>
          <HUD
            collectedCount={collectedIds.length}
            totalCount={TOTAL_SONGS_COUNT}
            activeExperience={activeExperience}
            onOpenJukebox={() => setIsJukeboxOpen(true)}
            playerControls={playerControls}
            setPlayerControls={setPlayerControls}
            locationTitle={locationTitle}
            hideControlsGuide={verdantSnapshot.isFirstPerson}
            onSkipToLevel2={handleSkipToLevel2}
            showSkipToLevel2={!verdantSnapshot.isOnHavenExterior && !verdantSnapshot.isInsideGreenhouse}
          />
          <ExperienceHUD experience={activeExperience} />
          {!isJukeboxOpen && gameStage === 'LEVEL1_GAMEPLAY' && (
            <VerdantHavenHUD
              snapshot={verdantSnapshot}
              onTriggerInteract={() => verdantActionsRef.current?.interact()}
              onSecondaryInteract={() => verdantActionsRef.current?.secondaryInteract()}
              onPourStart={() => verdantActionsRef.current?.setPourHeld(true)}
              onPourEnd={() => verdantActionsRef.current?.setPourHeld(false)}
              onCloseLetter={() => verdantActionsRef.current?.closeLetter()}
              onTurnLetterPage={(dir) => verdantActionsRef.current?.turnLetterPage(dir)}
              onToggleJournal={() => verdantActionsRef.current?.toggleJournal()}
              onTurnJournalPage={(dir) => verdantActionsRef.current?.turnJournalPage(dir)}
            />
          )}
        </>
      )}

      {/* Level 1 Completion Banner */}
      {gameStage === 'LEVEL1_COMPLETION' && (
        <CompletionOverlay
          onContinue={handleContinueToFinished}
          onWalkToVerdantHaven={handleWalkToVerdantHaven}
        />
      )}

      {/* Album Collection Modal */}
      {isJukeboxOpen && (
        <AlbumJukeboxModal
          collectedIds={collectedIds}
          activeSongId={activeExperience.song?.id ?? null}
          onClose={() => setIsJukeboxOpen(false)}
          onExperienceSong={handleRevisitExperience}
        />
      )}

      {/* Level 1 Summary / Victory Screen */}
      {gameStage === 'LEVEL1_FINISHED' && (
        <VictoryScreen
          onReplayLevel1={handleReplayLevel1}
          onLaunchExperienceFromSummary={handleLaunchExperienceFromSummary}
          onTravelToVerdantHaven={handleWalkToVerdantHaven}
        />
      )}
    </div>
  );
}
