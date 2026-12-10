import React from 'react';
import { Disc, Menu, Volume2, VolumeX, ArrowRight } from 'lucide-react';
import { ActiveExperienceState, ContextualPromptInfo } from '../types';
import { ConstellationProgress } from './ConstellationProgress';

interface Level1HUDProps {
  collectedIds: number[];
  totalCount: number;
  activeExperience: ActiveExperienceState;
  locationTitle?: string;
  isMuted: boolean;
  isHidden?: boolean;
  isSmallPhone?: boolean;
  isDevFlag?: boolean;
  prompt?: ContextualPromptInfo | null;
  onOpenJukebox: () => void;
  onOpenPause: () => void;
  onToggleMute: () => void;
  onPromptAction?: (actionId: ContextualPromptInfo['actionId']) => void;
  onSkipToLevel2?: () => void;
}

/**
 * Always-on Level 1 Observatory Glass HUD (memoized).
 * - Top-left: 7-star ConstellationProgress chip + Cormorant small-caps title + tabular count.
 *   Collapses cleanly to the constellation glyph alone while a song experience is active.
 * - Top-right: 44px icon cluster (Album Collection, Mute, Menu).
 * - Bottom-center: single contextual prompt line (desktop).
 * - Optional dev-only Skip to Level 2 button gated strictly behind ?dev.
 */
export const Level1HUD: React.FC<Level1HUDProps> = React.memo(
  ({
    collectedIds,
    totalCount,
    activeExperience,
    locationTitle = 'Asteroid of Echoes',
    isMuted,
    isHidden = false,
    isSmallPhone = false,
    isDevFlag = false,
    prompt = null,
    onOpenJukebox,
    onOpenPause,
    onToggleMute,
    onPromptAction,
    onSkipToLevel2,
  }) => {
    if (isHidden) return null;

    const inSongWorld = activeExperience.status !== 'idle' && Boolean(activeExperience.song);
    const inMemoryInspect = inSongWorld && Boolean(activeExperience.selectedMemory);
    const collectedCount = collectedIds.length;

    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right p-2.5 sm:p-5">
        {/* Top bar (yields cleanly to full-frame photo inspection header so bars never collide) */}
        {!inMemoryInspect ? (
          <div className="flex items-start justify-between gap-2 sm:gap-3">
            <div className="flex flex-col items-start gap-2 pointer-events-auto min-w-0">
              <button
                type="button"
                onClick={onOpenJukebox}
                aria-label={`Album collection: ${collectedCount} of ${totalCount} fragments recovered`}
                className={`l1-glass rounded-xl text-left cursor-pointer transition-transform duration-200 hover:-translate-y-[1px] min-h-[44px] flex items-center ${
                  inSongWorld ? 'px-3 py-2' : isSmallPhone ? 'px-2.5 py-2' : 'px-4 py-2.5'
                }`}
              >
                {inSongWorld ? (
                  <div className="flex items-center gap-2">
                    <ConstellationProgress collectedIds={collectedIds} size="sm" />
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 sm:gap-3.5">
                    <ConstellationProgress
                      collectedIds={collectedIds}
                      size={isSmallPhone ? 'sm' : 'md'}
                    />
                    <div className="border-l border-[#f1dfb4]/18 pl-2.5 sm:pl-3">
                      {!isSmallPhone && (
                        <div className="font-display text-[13px] tracking-[0.14em] uppercase text-[#f3eef8]/82 leading-none">
                          {locationTitle}
                        </div>
                      )}
                      <div
                        className={`font-mono tabular-nums text-[#f1dfb4] leading-none ${
                          isSmallPhone ? 'text-xs' : 'text-xs mt-1.5'
                        }`}
                      >
                        {collectedCount} <span className="text-[#f3eef8]/42">/ {totalCount}</span>
                      </div>
                    </div>
                  </div>
                )}
              </button>

              {isDevFlag && onSkipToLevel2 && !inSongWorld && (
                <button
                  type="button"
                  onClick={onSkipToLevel2}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#160e2a]/72 border border-[#7fd6dc]/35 text-[11px] uppercase tracking-[0.12em] text-[#7fd6dc] hover:border-[#7fd6dc]/80 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Skip to Level 2
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
              <button
                type="button"
                onClick={onOpenJukebox}
                aria-label="Open album collection"
                title="Album Collection (J)"
                className="l1-glass min-w-[44px] min-h-[44px] px-2.5 sm:px-3 rounded-xl inline-flex items-center justify-center gap-2 text-[#f3eef8] hover:border-[#e3b29c]/55 transition-colors cursor-pointer"
              >
                <Disc className="w-4 h-4 text-[#e3b29c]" />
                {!isSmallPhone && (
                  <span className="text-xs tracking-[0.08em] uppercase text-[#f3eef8]/88">
                    Echoes
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                title={isMuted ? 'Unmute' : 'Mute'}
                className="l1-glass w-[44px] h-[44px] rounded-xl inline-flex items-center justify-center text-[#f3eef8] hover:border-[#e3b29c]/55 transition-colors cursor-pointer"
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-[#e3b29c]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#f1dfb4]" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenPause}
                aria-label="Open menu"
                title="Menu (Esc)"
                className="l1-glass w-[44px] h-[44px] rounded-xl inline-flex items-center justify-center text-[#f3eef8] hover:border-[#e3b29c]/55 transition-colors cursor-pointer"
              >
                <Menu className="w-4 h-4 text-[#f3eef8]/90" />
              </button>
            </div>
          </div>
        ) : (
          <div />
        )}

        {prompt && prompt.actionId !== 'none' && !isSmallPhone && (
          <div
            className={`flex flex-col items-center gap-1.5 transition-all duration-200 ${
              inSongWorld ? 'mb-36 sm:mb-40' : 'mb-2'
            }`}
          >
            {prompt.objectName && (
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#f1dfb4]/78 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                {prompt.objectName}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={() => onPromptAction?.(prompt.actionId)}
                className="l1-glass rounded-xl px-4 min-h-[40px] py-2 text-xs text-[#f3eef8]/95 tracking-[0.04em] inline-flex items-center gap-2.5 cursor-pointer hover:border-[#f1dfb4]/60 transition-colors"
              >
                {prompt.keyHint && (
                  <kbd className="font-mono text-[10px] text-[#f1dfb4] bg-[#120b24]/80 border border-[#f1dfb4]/38 rounded px-1.5 py-0.5 leading-none">
                    {prompt.keyHint}
                  </kbd>
                )}
                <span className="font-medium">{prompt.label}</span>
              </button>

              {prompt.secondaryLabel && (
                <button
                  type="button"
                  onClick={() => onPromptAction?.('experience_secondary')}
                  className="l1-glass rounded-xl px-3.5 min-h-[40px] py-2 text-xs text-[#f3eef8]/88 tracking-[0.04em] inline-flex items-center gap-2 cursor-pointer hover:border-[#e3b29c]/60 transition-colors"
                >
                  {prompt.secondaryKeyHint && (
                    <kbd className="font-mono text-[10px] text-[#e3b29c] bg-[#120b24]/80 border border-[#e3b29c]/38 rounded px-1.5 py-0.5 leading-none">
                      {prompt.secondaryKeyHint}
                    </kbd>
                  )}
                  <span>{prompt.secondaryLabel}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);

Level1HUD.displayName = 'Level1HUD';
