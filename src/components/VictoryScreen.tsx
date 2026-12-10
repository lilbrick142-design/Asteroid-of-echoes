import React, { useEffect, useMemo, useState } from 'react';
import { SongItem } from '../types';
import { SONGS_DATA, TOTAL_SONGS_COUNT } from '../data/songs';
import {
  Sparkles,
  Play,
  Square,
  RotateCcw,
  Compass,
  ArrowRight,
} from 'lucide-react';
import { audioEngine } from '../services/audioEngine';
import { TextureGenerator } from './TextureGenerator';
import { ConstellationProgress } from './ConstellationProgress';
import { L1Button } from '../ui/primitives';

interface VictoryScreenProps {
  onReplayLevel1: () => void;
  onLaunchExperienceFromSummary: (song: SongItem) => void;
  onTravelToVerdantHaven: () => void;
  reducedMotion?: boolean;
}

const ALL_IDS = SONGS_DATA.map((s) => s.id);

export const VictoryScreen: React.FC<VictoryScreenProps> = ({
  onReplayLevel1,
  onLaunchExperienceFromSummary,
  onTravelToVerdantHaven,
  reducedMotion = false,
}) => {
  const [selectedSong, setSelectedSong] = useState<SongItem>(SONGS_DATA[0]);
  const [playingSongId, setPlayingSongId] = useState<number | null>(null);

  const coverUrls = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of SONGS_DATA) {
      map.set(s.id, TextureGenerator.getAlbumCoverDataUrl(s));
    }
    return map;
  }, []);

  useEffect(() => {
    return () => {
      audioEngine.stopExperienceAudio(0.15);
    };
  }, []);

  const handlePlaySong = (song: SongItem) => {
    setSelectedSong(song);
    setPlayingSongId(song.id);
    audioEngine.playSongPreview(song, () => setPlayingSongId(null));
  };

  const handleStopSong = () => {
    audioEngine.stopExperienceAudio(0.25);
    setPlayingSongId(null);
  };

  const isSelectedPlaying = playingSongId === selectedSong.id;
  const selectedCover = coverUrls.get(selectedSong.id) || '';

  return (
    <div className="fixed inset-0 z-40 bg-[#0b0a1f]/92 backdrop-blur-[6px] overflow-y-auto l1-scroll-y p-4 sm:p-10 flex flex-col items-center justify-start text-[#f3eef8] l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right">
      <div className="max-w-4xl w-full my-auto space-y-5 sm:space-y-7 l1-panel-in">
        {/* Header */}
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <ConstellationProgress collectedIds={ALL_IDS} size="lg" />
          </div>
          <div className="text-[11px] uppercase tracking-[0.24em] text-[#e3b29c]">
            Mission Complete · Level 1
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-[-0.01em] text-[#f3eef8]">
            Asteroid of <span className="italic text-[#f1dfb4]">Echoes</span> Recovered
          </h1>
          <p className="text-[#f3eef8]/74 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
            All {TOTAL_SONGS_COUNT} drifting musical memories have been cataloged inside Astronomer
            Vanshikha&apos;s collection container. The celestial staircase toward The Verdant Haven
            is open.
          </p>
        </div>

        {/* Selected Song & 7-Card Deck */}
        <div className="l1-glass-strong rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#f1dfb4]/14 pb-3.5">
            <h3 className="font-display text-2xl text-[#f3eef8]">
              Recovered Musical Worlds
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#f1dfb4]/78">
              {TOTAL_SONGS_COUNT} / {TOTAL_SONGS_COUNT} · Select any fragment
            </span>
          </div>

          {selectedSong && (
            <div className="bg-[#120b24]/78 border border-[#e3b29c]/32 rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0 w-full md:w-auto">
                <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 border border-[#e3b29c]/45">
                  {selectedCover ? (
                    <img
                      src={selectedCover}
                      alt={selectedSong.title}
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <div
                      className="w-full h-full"
                      style={{ backgroundColor: selectedSong.color }}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-[#e3b29c]">
                    {selectedSong.experienceTitle}
                  </div>
                  <h4 className="font-display text-2xl text-[#f3eef8] truncate leading-tight">
                    {selectedSong.title}
                  </h4>
                  <p className="text-xs text-[#f3eef8]/66 truncate">
                    {selectedSong.artist} · {selectedSong.experienceSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full md:w-auto justify-end">
                {isSelectedPlaying ? (
                  <L1Button variant="secondary" size="sm" onClick={handleStopSong}>
                    <Square className="w-3.5 h-3.5 fill-current text-[#e3b29c]" />
                    Stop
                  </L1Button>
                ) : (
                  <L1Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handlePlaySong(selectedSong)}
                  >
                    <Play className="w-3.5 h-3.5 fill-current text-[#f1dfb4]" />
                    Listen
                  </L1Button>
                )}

                <L1Button
                  variant="primary"
                  size="sm"
                  sparkOnClick
                  reducedMotion={reducedMotion}
                  onClick={() => {
                    handleStopSong();
                    onLaunchExperienceFromSummary(selectedSong);
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Enter 3D World
                </L1Button>
              </div>
            </div>
          )}

          {/* 7-Song Thumbnail Strip */}
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
            {SONGS_DATA.map((song) => {
              const isSelected = selectedSong?.id === song.id;
              const thumb = coverUrls.get(song.id) || '';
              return (
                <button
                  key={song.id}
                  type="button"
                  onClick={() => setSelectedSong(song)}
                  className={`min-h-[52px] p-2.5 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-[#2a1745]/90 border-[#f1dfb4]/75'
                      : 'bg-[#120b24]/60 border-[#f1dfb4]/14 hover:border-[#e3b29c]/45'
                  }`}
                >
                  <div className="w-10 h-10 rounded-md overflow-hidden shrink-0 border border-[#f1dfb4]/22">
                    {thumb ? (
                      <img src={thumb} alt="" className="w-full h-full object-cover block" />
                    ) : (
                      <div className="w-full h-full" style={{ backgroundColor: song.color }} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] text-[#f1dfb4]/60 tabular-nums">
                      0{song.id}
                    </div>
                    <div className="text-xs font-medium text-[#f3eef8] truncate">{song.title}</div>
                    <div className="text-[11px] text-[#f3eef8]/55 truncate">{song.artist}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Next Destination & Replay */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="l1-glass rounded-2xl p-6 flex flex-col justify-between items-start border-[#e3b29c]/35">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[#f1dfb4] text-[11px] uppercase tracking-[0.18em]">
                <Compass className="w-3.5 h-3.5" />
                <span>Next Destination Unlocked</span>
              </div>
              <h3 className="font-display text-2xl text-[#f3eef8]">
                Level 2: The Verdant Haven
              </h3>
              <p className="text-xs text-[#f3eef8]/68 leading-relaxed">
                Cross the glowing celestial staircase into deep space toward an inflatable botanical
                research outpost.
              </p>
            </div>

            <L1Button
              variant="primary"
              size="md"
              sparkOnClick
              reducedMotion={reducedMotion}
              onClick={() => {
                handleStopSong();
                onTravelToVerdantHaven();
              }}
              className="mt-5"
            >
              <span>Travel to The Verdant Haven</span>
              <ArrowRight className="w-4 h-4" />
            </L1Button>
          </div>

          <div className="l1-glass rounded-2xl p-6 flex flex-col justify-between items-start">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[#b9a7e6] text-[11px] uppercase tracking-[0.18em]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Revisit Asteroid 1</span>
              </div>
              <h3 className="font-display text-2xl text-[#f3eef8]">Explore Level 1 Again</h3>
              <p className="text-xs text-[#f3eef8]/68 leading-relaxed">
                Reset all seven album fragments on the asteroid surface and experience each musical
                world anew.
              </p>
            </div>

            <L1Button
              variant="secondary"
              size="md"
              onClick={() => {
                handleStopSong();
                onReplayLevel1();
              }}
              className="mt-5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#e3b29c]" />
              <span>Replay Level 1</span>
            </L1Button>
          </div>
        </div>
      </div>
    </div>
  );
};
