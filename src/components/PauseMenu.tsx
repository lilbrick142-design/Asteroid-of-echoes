import React, { useEffect, useRef } from 'react';
import { Disc, Play, Settings, User, X } from 'lucide-react';
import { L1Button, L1HoldDestructiveButton } from '../ui/primitives';
import { ConstellationProgress } from './ConstellationProgress';

interface PauseMenuProps {
  collectedIds: number[];
  onResume: () => void;
  onOpenCollection: () => void;
  onOpenAvatar: () => void;
  onOpenSettings: () => void;
  onReplayLevel1: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  collectedIds,
  onResume,
  onOpenCollection,
  onOpenAvatar,
  onOpenSettings,
  onReplayLevel1,
}) => {
  const resumeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    resumeRef.current?.focus();
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pause Menu"
      onClick={onResume}
      className="fixed inset-0 z-50 bg-[#0b0a1f]/70 backdrop-blur-[4px] flex items-center justify-center p-3 sm:p-4 l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="l1-glass-strong l1-panel-in rounded-2xl w-full max-w-sm max-h-[90dvh] overflow-y-auto l1-scroll-y p-5 sm:p-7 relative"
      >
        <button
          type="button"
          onClick={onResume}
          aria-label="Close menu"
          className="absolute top-4 right-4 w-[44px] h-[44px] rounded-xl inline-flex items-center justify-center text-[#f3eef8]/70 hover:text-[#f1dfb4] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mb-5">
          <span className="text-[11px] uppercase tracking-[0.22em] text-[#e3b29c]">Paused</span>
          <h2 className="font-display text-3xl text-[#f3eef8] mt-1">Asteroid of Echoes</h2>
          <div className="mt-3">
            <ConstellationProgress collectedIds={collectedIds} size="md" />
          </div>
          <span className="text-xs font-mono tabular-nums text-[#f1dfb4]/78 mt-1">
            {collectedIds.length} / 7 recovered
          </span>
        </div>

        <div className="l1-hairline mb-5" />

        <div className="flex flex-col gap-2.5">
          <button
            ref={resumeRef}
            type="button"
            onClick={onResume}
            className="l1-btn-primary rounded-lg min-h-[46px] px-5 py-2.5 text-sm uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume
          </button>

          <L1Button variant="secondary" onClick={onOpenCollection} className="w-full justify-start px-5">
            <Disc className="w-4 h-4 text-[#e3b29c]" />
            Album Collection
          </L1Button>

          <L1Button variant="secondary" onClick={onOpenAvatar} className="w-full justify-start px-5">
            <User className="w-4 h-4 text-[#f1dfb4]" />
            Avatar Wardrobe
          </L1Button>

          <L1Button variant="secondary" onClick={onOpenSettings} className="w-full justify-start px-5">
            <Settings className="w-4 h-4 text-[#b9a7e6]" />
            Settings
          </L1Button>
        </div>

        <div className="l1-hairline my-5" />

        <L1HoldDestructiveButton
          label="Replay Level 1"
          holdingLabel="Hold to reset fragments…"
          onConfirm={onReplayLevel1}
          className="w-full"
        />
      </div>
    </div>
  );
};
