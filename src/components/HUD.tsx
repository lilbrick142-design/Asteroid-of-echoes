import React, { useEffect, useState } from 'react';
import { ActiveExperienceState, PlayerControls, VisualQualityLevel } from '../types';
import { Volume2, VolumeX, Disc, Move, Sparkles, Compass, ArrowRight } from 'lucide-react';
import { audioEngine } from '../services/audioEngine';
import { qualitySettings } from '../services/qualitySettings';

interface HUDProps {
  collectedCount: number;
  totalCount: number;
  activeExperience: ActiveExperienceState;
  onOpenJukebox: () => void;
  playerControls: PlayerControls;
  setPlayerControls: React.Dispatch<React.SetStateAction<PlayerControls>>;
  locationTitle?: string;
  hideControlsGuide?: boolean;
  isTouchFirst?: boolean;
  isShortLandscape?: boolean;
  onSkipToLevel2?: () => void;
  showSkipToLevel2?: boolean;
  onMuteChange?: (muted: boolean) => void;
}

const QUALITY_ORDER: VisualQualityLevel[] = ['high', 'balanced', 'performance'];
const QUALITY_LABELS: Record<VisualQualityLevel, string> = {
  ultra: 'Ultra',
  high: 'High',
  balanced: 'Balanced',
  low: 'Low',
  performance: 'Perf',
};

export const HUD: React.FC<HUDProps> = ({
  collectedCount,
  totalCount,
  activeExperience,
  onOpenJukebox,
  setPlayerControls,
  locationTitle = 'Asteroid of Echoes',
  hideControlsGuide = false,
  isTouchFirst = false,
  isShortLandscape = false,
  onSkipToLevel2,
  showSkipToLevel2 = false,
  onMuteChange,
}) => {
  const [isMuted, setIsMuted] = useState(false);
  const [showControlsGuide, setShowControlsGuide] = useState(true);
  const [qualityLevel, setQualityLevel] = useState<VisualQualityLevel>(qualitySettings.getLevel());

  useEffect(() => {
    return qualitySettings.subscribe((preset) => {
      setQualityLevel(preset.level);
    });
  }, []);

  const handleToggleSound = () => {
    const muted = audioEngine.toggleMute();
    setIsMuted(muted);
    onMuteChange?.(muted);
  };

  const handleCycleQuality = () => {
    const idx = QUALITY_ORDER.indexOf(qualityLevel);
    const next = QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length];
    qualitySettings.setQuality(next);
  };

  const isInExperience = activeExperience.status !== 'idle' && activeExperience.song !== null;
  const pct = totalCount > 0 ? Math.min(100, Math.max(0, (collectedCount / totalCount) * 100)) : 0;

  return (
    <div className="theme-verdant absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4 md:p-6 l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right select-none">
      {/* Top Bar */}
      <div className="flex items-start justify-between w-full gap-2 sm:gap-3">
        <div className="flex flex-col items-start gap-2 min-w-0">
          <div className="vh-panel rounded-xl px-3.5 sm:px-4 py-2 sm:py-2.5 pointer-events-auto max-w-[13.5rem] sm:max-w-xs">
            <div className="flex items-baseline justify-between gap-2 sm:gap-4 mb-1.5">
              <span className="font-display text-base sm:text-lg font-medium tracking-wide text-[#f6f1e7] leading-none truncate">
                {locationTitle}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[#e6d3a7] shrink-0">
                {collectedCount} / {totalCount}
              </span>
            </div>

            <div className="w-36 sm:w-56 bg-[#f6f1e7]/12 rounded-full h-1 overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#9cb5a3] to-[#e6d3a7] h-full transition-[width] duration-500 rounded-full"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {showSkipToLevel2 && onSkipToLevel2 && (
            <button
              type="button"
              onClick={onSkipToLevel2}
              id="skip-to-level2-button"
              className="vh-btn-secondary pointer-events-auto min-h-[44px] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#e6d3a7] cursor-pointer"
              title="Skip directly to Level 2: The Verdant Haven"
            >
              <Compass className="w-3.5 h-3.5 text-[#9cb5a3]" />
              <span>Skip to Level 2</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Top Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={handleCycleQuality}
            className="vh-btn-secondary min-h-[44px] flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer"
            title="Switch visual quality preset"
            aria-label={`Visual quality: ${QUALITY_LABELS[qualityLevel]}`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#e6d3a7]" />
            <span className="text-[#b9b09f] hidden sm:inline">Quality</span>
            <span className="text-[#f6f1e7]">{QUALITY_LABELS[qualityLevel]}</span>
          </button>

          <button
            type="button"
            onClick={onOpenJukebox}
            className="vh-btn-secondary min-h-[44px] min-w-[44px] flex items-center justify-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer"
            aria-label="Open Album Collection"
          >
            <Disc className="w-4 h-4 text-[#9cb5a3]" />
            <span className="hidden sm:inline">Albums</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            className="vh-btn-secondary min-h-[44px] min-w-[44px] p-2.5 rounded-xl flex items-center justify-center cursor-pointer"
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-[#c9868c]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#e6d3a7]" />
            )}
          </button>
        </div>
      </div>

      {/* Subtle Controls Hint (hidden while inside a song experience or first-person greenhouse) */}
      {showControlsGuide && !isInExperience && !hideControlsGuide && !isShortLandscape && (
        <div className="self-center vh-panel rounded-xl px-3.5 py-2 text-xs text-[#eae2d2]/85 flex items-center gap-2 pointer-events-auto max-w-[92vw]">
          <Move className="w-3.5 h-3.5 text-[#9cb5a3] shrink-0" />
          <span className="truncate">
            {isTouchFirst
              ? 'Use pad to walk · Drag to look · Tap pathway to guide'
              : 'WASD / Arrows to walk · Drag to look · Click pathway to guide'}
          </span>
          <button
            type="button"
            onClick={() => setShowControlsGuide(false)}
            className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-[#b9b09f] hover:text-[#f6f1e7] text-base leading-none cursor-pointer shrink-0"
            aria-label="Dismiss movement hint"
          >
            ×
          </button>
        </div>
      )}

      {/* Botanical Touch Virtual D-Pad for Mobile / Touch screens */}
      <div className="flex items-end justify-start w-full">
        <div
          className={`vh-panel pointer-events-auto grid-cols-3 gap-1.5 p-2 rounded-2xl touch-none transition-[margin] duration-200 ${
            isTouchFirst ? 'grid' : 'grid md:hidden'
          } ${isShortLandscape ? 'w-32 h-32' : 'w-36 h-36'} ${
            isInExperience ? 'mb-24 sm:mb-28' : ''
          }`}
        >
          <div />
          <button
            type="button"
            aria-label="Move forward"
            onPointerDown={() => setPlayerControls((prev) => ({ ...prev, forward: true }))}
            onPointerUp={() => setPlayerControls((prev) => ({ ...prev, forward: false }))}
            onPointerLeave={() => setPlayerControls((prev) => ({ ...prev, forward: false }))}
            onPointerCancel={() => setPlayerControls((prev) => ({ ...prev, forward: false }))}
            className="bg-[#1b2e24] active:bg-[#2f5a43] border border-[#e6d3a7]/25 text-[#f6f1e7] rounded-lg flex items-center justify-center text-base font-medium"
          >
            ↑
          </button>
          <div />
          <button
            type="button"
            aria-label="Move left"
            onPointerDown={() => setPlayerControls((prev) => ({ ...prev, left: true }))}
            onPointerUp={() => setPlayerControls((prev) => ({ ...prev, left: false }))}
            onPointerLeave={() => setPlayerControls((prev) => ({ ...prev, left: false }))}
            onPointerCancel={() => setPlayerControls((prev) => ({ ...prev, left: false }))}
            className="bg-[#1b2e24] active:bg-[#2f5a43] border border-[#e6d3a7]/25 text-[#f6f1e7] rounded-lg flex items-center justify-center text-base font-medium"
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Move backward"
            onPointerDown={() => setPlayerControls((prev) => ({ ...prev, backward: true }))}
            onPointerUp={() => setPlayerControls((prev) => ({ ...prev, backward: false }))}
            onPointerLeave={() => setPlayerControls((prev) => ({ ...prev, backward: false }))}
            onPointerCancel={() => setPlayerControls((prev) => ({ ...prev, backward: false }))}
            className="bg-[#1b2e24] active:bg-[#2f5a43] border border-[#e6d3a7]/25 text-[#f6f1e7] rounded-lg flex items-center justify-center text-base font-medium"
          >
            ↓
          </button>
          <button
            type="button"
            aria-label="Move right"
            onPointerDown={() => setPlayerControls((prev) => ({ ...prev, right: true }))}
            onPointerUp={() => setPlayerControls((prev) => ({ ...prev, right: false }))}
            onPointerLeave={() => setPlayerControls((prev) => ({ ...prev, right: false }))}
            onPointerCancel={() => setPlayerControls((prev) => ({ ...prev, right: false }))}
            className="bg-[#1b2e24] active:bg-[#2f5a43] border border-[#e6d3a7]/25 text-[#f6f1e7] rounded-lg flex items-center justify-center text-base font-medium"
          >
            →
          </button>
        </div>
      </div>
    </div>
  );
};
