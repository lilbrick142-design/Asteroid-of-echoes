import React from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Droplets,
  Hand,
  Info,
  RotateCw,
  Sprout,
  Wind,
} from 'lucide-react';
import { VerdantHavenUiSnapshot } from '../level2/types';

interface VerdantHavenHUDProps {
  snapshot: VerdantHavenUiSnapshot;
  isTouchFirst?: boolean;
  isShortLandscape?: boolean;
  onTriggerInteract: () => void;
  onSecondaryInteract: () => void;
  onPourStart: () => void;
  onPourEnd: () => void;
  onCloseLetter: () => void;
  onTurnLetterPage: (dir: -1 | 1) => void;
  onToggleJournal: () => void;
  onTurnJournalPage: (dir: -1 | 1) => void;
}

function getMemoryVignetteRgba(key?: string): string {
  switch (key) {
    case 'starlight_cool':
    case 'melancholic':
      return 'rgba(56, 98, 168, 0.28)';
    case 'pink_bloom':
    case 'nostalgic':
      return 'rgba(196, 108, 146, 0.26)';
    case 'water_light':
    case 'gentle':
      return 'rgba(72, 148, 176, 0.24)';
    case 'golden_canopy':
    case 'warm':
    default:
      return 'rgba(208, 152, 76, 0.28)';
  }
}

export const VerdantHavenHUD: React.FC<VerdantHavenHUDProps> = React.memo(
  ({
    snapshot,
    isTouchFirst = false,
    isShortLandscape = false,
    onTriggerInteract,
    onSecondaryInteract,
    onPourStart,
    onPourEnd,
    onCloseLetter,
    onTurnLetterPage,
    onToggleJournal,
    onTurnJournalPage,
  }) => {
    if (!snapshot.isUnlocked) return null;

    const isLetterActive =
      snapshot.state === 'letter_revealing' ||
      snapshot.state === 'letter_opening' ||
      snapshot.state === 'letter_reading' ||
      snapshot.state === 'letter_closing';

    const journalEligible =
      snapshot.isFirstPerson &&
      !isLetterActive &&
      snapshot.state !== 'flower_being_carried';

    const memoryTint = snapshot.activeMemory
      ? getMemoryVignetteRgba(
          snapshot.activeMemory.visualPreset ||
            snapshot.activeMemory.visualHint ||
            snapshot.activeMemory.mood
        )
      : null;

    const hydrationPct = Math.max(0, Math.min(100, Math.round(snapshot.wateringProgress * 100)));
    const showHydration =
      snapshot.state === 'watering_in_progress' || snapshot.state === 'flower_replanted';

    return (
      <div className="theme-verdant absolute inset-0 z-10 pointer-events-none select-none">
        {/* Subtle mood-tinted radial memory vignette (no blur, no pulse) */}
        {snapshot.activeMemory && snapshot.activeMemory.alpha > 0.01 && memoryTint && (
          <div
            className="fixed inset-0 z-[5] pointer-events-none"
            style={{
              opacity: snapshot.activeMemory.alpha,
              background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 46%, ${memoryTint} 100%)`,
            }}
          />
        )}

        {/* Restrained Discovery Banner when Pathway Unlocks */}
        {snapshot.discoveryBannerVisible && !snapshot.isInsideGreenhouse && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 vh-panel-in px-4 max-w-md w-[92vw]">
            <div className="vh-panel-strong rounded-2xl px-6 py-4 text-center">
              <div className="flex items-center justify-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#9cb5a3] mb-1.5">
                <Compass className="w-3.5 h-3.5 text-[#e6d3a7]" />
                <span>Destination Discovered</span>
              </div>
              <h3 className="font-display text-2xl sm:text-[26px] font-medium tracking-[0.08em] text-[#f6f1e7] leading-tight">
                THE VERDANT HAVEN
              </h3>
              <div className="vh-hairline my-2.5 mx-auto w-28" />
              <p className="text-xs text-[#eae2d2]/85 leading-relaxed">
                Ascend the celestial staircase at the northern rim of the asteroid.
              </p>
            </div>
          </div>
        )}

        {/* Calm Status Toast (locked exterior doors, robot check, pot rotation, alerts) */}
        {snapshot.statusBannerText && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 vh-panel-in max-w-md px-4">
            <div className="vh-panel-strong flex items-center gap-2.5 rounded-xl px-4 py-2.5 border-[#e6d3a7]/38">
              <Info className="w-3.5 h-3.5 text-[#e6d3a7] shrink-0" />
              <span className="text-xs text-[#f6f1e7] font-medium leading-snug">
                {snapshot.statusBannerText}
              </span>
            </div>
          </div>
        )}

        {/* Static Botanical Diamond-Dot Center Reticle inside Greenhouse */}
        {snapshot.isFirstPerson && !isLetterActive && !snapshot.isJournalOpen && (
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
            <div
              className={`w-2 h-2 rotate-45 transition-transform duration-150 ${
                snapshot.promptText
                  ? 'bg-[#e6d3a7] scale-125 shadow-[0_0_8px_rgba(230,211,167,0.75)]'
                  : 'bg-[#f6f1e7]/50 border border-[#9cb5a3]/50 scale-90'
              }`}
            />
          </div>
        )}

        {/* Conservatory Instrument Readout inside Greenhouse */}
        {snapshot.isInsideGreenhouse &&
          snapshot.machineLines.length > 0 &&
          !isLetterActive && (
            <div className="fixed top-20 left-3 sm:left-4 md:left-6 z-10 max-w-[calc(100vw-8.5rem)] sm:max-w-xs vh-panel-in l1-safe-top l1-safe-left">
              <div className="vh-panel rounded-2xl px-3.5 sm:px-4 py-3 sm:py-3.5">
                <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2">
                  <div className="flex items-center gap-2 text-[10.5px] sm:text-[11px] font-mono uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#9cb5a3] min-w-0">
                    <Sprout className="w-3.5 h-3.5 text-[#e6d3a7] shrink-0" />
                    <span className="truncate">{snapshot.machineHeader}</span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[#e6d3a7] shrink-0">
                    {snapshot.stepIndex} / 5
                  </span>
                </div>

                <div className="vh-hairline mb-2" />

                <div className="space-y-1">
                  {snapshot.machineLines.map((line, idx) => (
                    <p
                      key={idx}
                      className={
                        idx === 0
                          ? 'text-xs text-[#f6f1e7] font-medium leading-snug'
                          : 'text-[11px] text-[#eae2d2]/80 leading-snug'
                      }
                    >
                      {line}
                    </p>
                  ))}
                </div>

                <div className="mt-2.5 pt-2 border-t border-[#e6d3a7]/15 flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-[#b9b09f]">
                  <span className="flex items-center gap-1.5">
                    <Wind className="w-3 h-3 text-[#9cb5a3]" />
                    {snapshot.environment.temperatureC.toFixed(1)}°C ·{' '}
                    {Math.round(snapshot.environment.humidityPct)}% RH
                  </span>
                  <span className="text-[#9cb5a3] hidden sm:inline">
                    {snapshot.environment.ventilationOn ? 'Vent Active' : 'Vent Paused'}
                  </span>
                </div>

                {showHydration && (
                  <div className="mt-2.5 pt-2 border-t border-[#84c7d1]/20">
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#84c7d1] mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <Droplets className="w-3 h-3" />
                        {snapshot.state === 'flower_replanted'
                          ? "Heaven's Garden Hydration"
                          : 'Hydration'}
                      </span>
                      <span>{hydrationPct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#f6f1e7]/12 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#5ea4b0] to-[#84c7d1] transition-[width] duration-100 rounded-full"
                        style={{ width: `${hydrationPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

        {/* Botanical Journal Quick Button inside Greenhouse */}
        {journalEligible && (
          <div className="fixed top-20 right-3 sm:right-4 md:right-6 z-20 pointer-events-auto l1-safe-top l1-safe-right">
            <button
              type="button"
              onClick={onToggleJournal}
              aria-label={snapshot.isJournalOpen ? 'Close Journal' : 'Open Botanical Journal'}
              className="vh-btn-secondary min-h-[44px] flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#e6d3a7] shrink-0" />
              <span className="hidden sm:inline">
                {snapshot.isJournalOpen ? 'Close Journal' : 'Botanical Journal'}
              </span>
              <span className="sm:hidden">
                {snapshot.isJournalOpen ? 'Close' : 'Journal'}
              </span>
              {!isTouchFirst && <span className="vh-kbd">J</span>}
            </button>
          </div>
        )}

        {/* Emotional Memory Flashback Caption (gracefully fades without obscuring the 3D letter) */}
        {snapshot.activeMemory && snapshot.activeMemory.alpha > 0.02 && (
          <div
            className={`fixed left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-xl w-[90vw] ${
              snapshot.isReadingLetter ? 'top-20' : 'bottom-32'
            }`}
            style={{ opacity: snapshot.activeMemory.alpha }}
          >
            <div className="vh-panel-strong rounded-2xl px-6 py-3.5 text-center border-[#e6d3a7]/32">
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#e6d3a7]/85 mb-1">
                Memory Echo · {snapshot.activeMemory.speaker}
              </div>
              <p className="font-display italic text-lg md:text-xl text-[#f6f1e7] leading-snug">
                {snapshot.activeMemory.text}
              </p>
            </div>
          </div>
        )}

        {/* Tactile Letter Reading Pagination + Fold & Close Controls */}
        {snapshot.isReadingLetter && (
          <div className="fixed bottom-8 sm:bottom-12 left-1/2 -translate-x-1/2 z-20 pointer-events-auto vh-panel-in max-w-[94vw] l1-safe-bottom">
            <div className="vh-panel-strong flex flex-wrap items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5">
              {snapshot.letterTotalPages > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => onTurnLetterPage(-1)}
                    disabled={snapshot.letterPage <= 0}
                    className="vh-btn-secondary min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg disabled:opacity-35 text-xs cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 text-[#e6d3a7]" />
                    <span>Prev</span>
                  </button>
                  <span className="px-2.5 font-mono tabular-nums text-[11px] text-[#e6d3a7]">
                    Page {snapshot.letterPage + 1} / {snapshot.letterTotalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => onTurnLetterPage(1)}
                    disabled={snapshot.letterPage >= snapshot.letterTotalPages - 1}
                    className="vh-btn-secondary min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg disabled:opacity-35 text-xs cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#e6d3a7]" />
                  </button>
                  <div className="w-px h-6 bg-[#e6d3a7]/22 mx-1 hidden sm:block" />
                </>
              )}

              <button
                type="button"
                onClick={onCloseLetter}
                className="vh-btn-primary min-h-[44px] flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs cursor-pointer"
              >
                <span>Fold &amp; Put Away</span>
                {!isTouchFirst && (
                  <kbd className="px-1.5 py-0.5 rounded bg-[#101d16]/15 border border-[#101d16]/25 font-mono text-[10px] text-[#101d16]">
                    Esc
                  </kbd>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Botanical Journal Page Navigation Controls */}
        {snapshot.isJournalOpen && (
          <div className="fixed bottom-8 sm:bottom-12 left-1/2 -translate-x-1/2 z-20 pointer-events-auto vh-panel-in max-w-[94vw] l1-safe-bottom">
            <div className="vh-panel-strong flex flex-wrap items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => onTurnJournalPage(-1)}
                className="vh-btn-secondary min-h-[44px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5 text-[#9cb5a3]" />
                <span>Prev</span>
                {!isTouchFirst && <span className="vh-kbd">A</span>}
              </button>
              <span className="px-2.5 font-mono tabular-nums text-[11px] text-[#e6d3a7]">
                Specimen {snapshot.journalPage + 1} / {Math.max(1, snapshot.journalEntries.length)}
              </span>
              <button
                type="button"
                onClick={() => onTurnJournalPage(1)}
                className="vh-btn-secondary min-h-[44px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer"
              >
                <span>Next</span>
                {!isTouchFirst && <span className="vh-kbd">D</span>}
                <ChevronRight className="w-3.5 h-3.5 text-[#9cb5a3]" />
              </button>
              <div className="w-px h-6 bg-[#e6d3a7]/22 mx-1 hidden sm:block" />
              <button
                type="button"
                onClick={onToggleJournal}
                className="vh-btn-secondary min-h-[44px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs cursor-pointer"
              >
                <span>Close</span>
                {!isTouchFirst && <span className="vh-kbd">J</span>}
              </button>
            </div>
          </div>
        )}

        {/* Contextual Action Prompts (Exterior Airlocks, Stations, Pour, Plants, Bench) */}
        {(snapshot.promptText || snapshot.secondaryPromptText) &&
          !snapshot.isReadingLetter &&
          !snapshot.isJournalOpen && (
            <div
              className={`fixed left-1/2 -translate-x-1/2 z-20 pointer-events-auto vh-panel-in flex flex-wrap items-center justify-center gap-2.5 max-w-[94vw] l1-safe-bottom ${
                !snapshot.isFirstPerson && isTouchFirst ? 'bottom-40 sm:bottom-16' : 'bottom-12 sm:bottom-16'
              }`}
            >
              {snapshot.promptText &&
                (snapshot.canHoldPour ? (
                  <button
                    type="button"
                    onPointerDown={onPourStart}
                    onPointerUp={onPourEnd}
                    onPointerLeave={onPourEnd}
                    onPointerCancel={onPourEnd}
                    className="vh-btn-water relative overflow-hidden min-h-[48px] flex items-center gap-3 px-5 py-2.5 rounded-xl cursor-pointer touch-none"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 bg-[#84c7d1]/22 transition-[width] duration-100 pointer-events-none"
                      style={{ width: `${hydrationPct}%` }}
                    />
                    <Droplets className="relative z-10 w-4 h-4 text-[#84c7d1] shrink-0" />
                    <div className="relative z-10 text-left">
                      <div className="text-xs font-semibold text-[#f6f1e7] leading-tight">
                        {snapshot.promptText}
                      </div>
                      <div className="text-[11px] text-[#eae2d2]/78 leading-tight mt-0.5 font-mono tabular-nums">
                        {snapshot.promptSubtext
                          ? `${snapshot.promptSubtext} · ${hydrationPct}%`
                          : `Hydration ${hydrationPct}%`}
                      </div>
                    </div>
                    {!isTouchFirst && snapshot.promptKey && (
                      <kbd className="relative z-10 inline-flex items-center justify-center min-w-[1.5rem] h-[1.45rem] px-1.5 rounded bg-[#081316]/85 border border-[#84c7d1]/50 font-mono text-[11px] text-[#84c7d1]">
                        {snapshot.promptKey}
                      </kbd>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onTriggerInteract}
                    className="vh-panel-strong hover:border-[#e6d3a7]/65 min-h-[48px] flex items-center gap-3 px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Hand className="w-4 h-4 text-[#9cb5a3] shrink-0" />
                    <div className="text-left">
                      <div className="text-xs font-semibold text-[#f6f1e7] leading-tight">
                        {snapshot.promptText}
                      </div>
                      {snapshot.promptSubtext && (
                        <div className="text-[11px] text-[#b9b09f] leading-tight mt-0.5">
                          {snapshot.promptSubtext}
                        </div>
                      )}
                    </div>
                    {!isTouchFirst && snapshot.promptKey && (
                      <span className="vh-kbd">{snapshot.promptKey}</span>
                    )}
                  </button>
                ))}

              {snapshot.secondaryPromptText && (
                <button
                  type="button"
                  onClick={onSecondaryInteract}
                  className="vh-btn-secondary min-h-[48px] flex items-center gap-2.5 px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#e6d3a7] shrink-0" />
                  <span className="text-xs font-medium text-[#f6f1e7]">
                    {snapshot.secondaryPromptText}
                  </span>
                  {!isTouchFirst && snapshot.secondaryPromptKey && (
                    <span className="vh-kbd">{snapshot.secondaryPromptKey}</span>
                  )}
                </button>
              )}
            </div>
          )}

        {/* Quiet First-Person Look & Control Hint */}
        {snapshot.isFirstPerson && !isLetterActive && !snapshot.isJournalOpen && !isShortLandscape && (
          <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none max-w-[94vw] l1-safe-bottom">
            <div className="vh-panel px-4 py-1.5 rounded-lg text-[11px] text-[#eae2d2]/80 text-center truncate">
              {snapshot.isRestingAtWindow
                ? isTouchFirst
                  ? 'Resting by observation window · Drag to gaze · Tap Stand up'
                  : 'Resting by observation window · Move mouse to gaze at stars · WASD or E to stand'
                : isTouchFirst
                  ? 'Drag screen to look · Tap prompts to interact · Use Journal above'
                  : snapshot.isPointerLocked
                    ? 'Mouse Look · WASD Walk · E Interact · F Switch / Rotate · J Journal · Esc Cursor'
                    : 'Click / Drag Look · WASD Walk · E Interact · F Switch / Rotate · J Journal'}
            </div>
          </div>
        )}
      </div>
    );
  }
);

VerdantHavenHUD.displayName = 'VerdantHavenHUD';
