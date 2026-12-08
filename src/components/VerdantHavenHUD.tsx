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

export const VerdantHavenHUD: React.FC<VerdantHavenHUDProps> = React.memo(({
  snapshot,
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

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none">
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
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 animate-fade-in">
          <div className="bg-slate-950/92 border border-emerald-400/35 rounded-2xl px-6 py-3.5 shadow-2xl text-center">
            <div className="flex items-center justify-center gap-2 text-[11px] font-mono uppercase tracking-[0.22em] text-emerald-300 mb-1">
              <Compass className="w-3.5 h-3.5" />
              <span>Destination Discovered</span>
            </div>
            <h3 className="font-display text-2xl font-semibold tracking-wide text-slate-100">
              THE VERDANT HAVEN
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Ascend the celestial staircase at the northern rim of the asteroid.
            </p>
          </div>
        </div>
      )}

      {/* Calm Status Toast (locked exterior doors, robot check, pot rotation, alerts) */}
      {snapshot.statusBannerText && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 animate-fade-in">
          <div className="flex items-center gap-2 bg-slate-950/92 border border-amber-300/35 rounded-xl px-4 py-2 shadow-xl">
            <Info className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="text-xs text-slate-100 font-medium">{snapshot.statusBannerText}</span>
          </div>
        </div>
      )}

      {/* Subtle First-Person Center Reticle inside Greenhouse */}
      {snapshot.isFirstPerson && !isLetterActive && !snapshot.isJournalOpen && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div
            className={`w-2 h-2 rounded-full transition-all duration-200 ${
              snapshot.promptText
                ? 'bg-emerald-300 scale-125 shadow-[0_0_10px_rgba(110,231,183,0.9)]'
                : 'bg-white/45'
            }`}
          />
        </div>
      )}

      {/* Compact Scientific Machine Readout inside Greenhouse */}
      {snapshot.isInsideGreenhouse &&
        snapshot.machineLines.length > 0 &&
        !isLetterActive && (
          <div className="fixed top-20 left-4 md:left-6 z-10 max-w-xs animate-fade-in">
            <div className="bg-slate-950/88 border border-emerald-500/30 rounded-xl px-4 py-3 shadow-xl">
              <div className="flex items-center justify-between gap-3 mb-1">
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-300">
                  <Sprout className="w-3.5 h-3.5" />
                  <span>{snapshot.machineHeader}</span>
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  {snapshot.stepIndex}/5
                </span>
              </div>
              <div className="space-y-0.5">
                {snapshot.machineLines.map((line, idx) => (
                  <p key={idx} className="text-xs text-slate-200 leading-snug">
                    {line}
                  </p>
                ))}
              </div>

              <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span className="flex items-center gap-1">
                  <Wind className="w-3 h-3 text-emerald-300/80" />
                  {snapshot.environment.temperatureC.toFixed(1)}°C ·{' '}
                  {Math.round(snapshot.environment.humidityPct)}% RH
                </span>
                <span>
                  {snapshot.environment.ventilationOn ? 'Vent ON' : 'Vent PAUSED'}
                </span>
              </div>

              {(snapshot.state === 'watering_in_progress' ||
                snapshot.state === 'flower_replanted') && (
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-sky-300 mb-1">
                    <span className="flex items-center gap-1">
                      <Droplets className="w-3 h-3" />
                      {snapshot.state === 'flower_replanted'
                        ? "Heaven's Garden Hydration"
                        : 'Hydration'}
                    </span>
                    <span>{Math.round(snapshot.wateringProgress * 100)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all duration-100 rounded-full"
                      style={{ width: `${Math.round(snapshot.wateringProgress * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

      {/* Botanical Journal Quick Button inside Greenhouse */}
      {journalEligible && (
        <div className="fixed top-20 right-4 md:right-6 z-20 pointer-events-auto">
          <button
            onClick={onToggleJournal}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-emerald-400/35 text-xs text-slate-100 shadow-lg transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-300" />
            <span>{snapshot.isJournalOpen ? 'Close Journal' : 'Botanical Journal'}</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px] text-emerald-300">
              J
            </span>
          </button>
        </div>
      )}

      {/* Emotional Memory Flashback Caption (gracefully fades without obscuring the 3D letter) */}
      {snapshot.activeMemory && snapshot.activeMemory.alpha > 0.02 && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-lg w-[90vw] ${
            snapshot.isReadingLetter ? 'top-20' : 'bottom-32'
          }`}
          style={{ opacity: snapshot.activeMemory.alpha }}
        >
          <div className="bg-slate-950/90 border border-amber-200/30 rounded-2xl px-5 py-3 shadow-2xl text-center">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber-200/80 mb-1">
              Memory Echo · {snapshot.activeMemory.speaker}
            </div>
            <p className="font-display italic text-base md:text-lg text-amber-50/95 leading-snug">
              {snapshot.activeMemory.text}
            </p>
          </div>
        </div>
      )}

      {/* Letter Reading Pagination + Fold & Close Controls */}
      {snapshot.isReadingLetter && (
        <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-20 pointer-events-auto animate-fade-in">
          <div className="flex items-center gap-2 bg-slate-950/92 border border-amber-200/35 rounded-2xl px-3 py-2 shadow-2xl">
            {snapshot.letterTotalPages > 1 && (
              <>
                <button
                  onClick={() => onTurnLetterPage(-1)}
                  disabled={snapshot.letterPage <= 0}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 text-xs text-slate-200 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <span className="px-2 font-mono text-[11px] text-amber-200/90">
                  Page {snapshot.letterPage + 1} / {snapshot.letterTotalPages}
                </span>
                <button
                  onClick={() => onTurnLetterPage(1)}
                  disabled={snapshot.letterPage >= snapshot.letterTotalPages - 1}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 text-xs text-slate-200 transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <div className="w-px h-5 bg-slate-700 mx-1" />
              </>
            )}

            <button
              onClick={onCloseLetter}
              className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-400/40 text-xs font-medium text-emerald-100 transition-colors"
            >
              <span>Fold &amp; Put Away</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[10px] text-emerald-300">
                Esc
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Botanical Journal Page Navigation Controls */}
      {snapshot.isJournalOpen && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-20 pointer-events-auto animate-fade-in">
          <div className="flex items-center gap-2 bg-slate-950/92 border border-emerald-400/35 rounded-2xl px-3.5 py-2 shadow-2xl">
            <button
              onClick={() => onTurnJournalPage(-1)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev (A)</span>
            </button>
            <span className="px-2 font-mono text-[11px] text-emerald-300">
              Specimen {snapshot.journalPage + 1} / {Math.max(1, snapshot.journalEntries.length)}
            </span>
            <button
              onClick={() => onTurnJournalPage(1)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 transition-colors"
            >
              <span>Next (D)</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-5 bg-slate-700 mx-1" />
            <button
              onClick={onToggleJournal}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 transition-colors"
            >
              Close (J / Esc)
            </button>
          </div>
        </div>
      )}

      {/* Contextual Action Prompts (Exterior Airlocks, Stations, Pour, Plants, Bench) */}
      {(snapshot.promptText || snapshot.secondaryPromptText) &&
        !snapshot.isReadingLetter &&
        !snapshot.isJournalOpen && (
          <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-20 pointer-events-auto animate-fade-in flex flex-wrap items-center justify-center gap-2.5">
            {snapshot.promptText &&
              (snapshot.canHoldPour ? (
                <button
                  onPointerDown={onPourStart}
                  onPointerUp={onPourEnd}
                  onPointerLeave={onPourEnd}
                  onPointerCancel={onPourEnd}
                  className="flex items-center gap-3 px-5 py-2.5 rounded-xl bg-slate-950/92 hover:bg-slate-900 border border-sky-400/50 text-slate-100 shadow-2xl transition-colors"
                >
                  <Droplets className="w-4 h-4 text-sky-300" />
                  <div className="text-left">
                    <div className="text-xs font-semibold text-slate-100">
                      {snapshot.promptText}
                    </div>
                    {snapshot.promptSubtext && (
                      <div className="text-[11px] text-slate-400">{snapshot.promptSubtext}</div>
                    )}
                  </div>
                  {snapshot.promptKey && (
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-xs text-sky-300">
                      {snapshot.promptKey}
                    </span>
                  )}
                </button>
              ) : (
                <button
                  onClick={onTriggerInteract}
                  className="flex items-center gap-3 px-5 py-2.5 rounded-xl bg-slate-950/92 hover:bg-slate-900 border border-emerald-400/45 text-slate-100 shadow-2xl transition-colors"
                >
                  <Hand className="w-4 h-4 text-emerald-300" />
                  <div className="text-left">
                    <div className="text-xs font-semibold text-slate-100">
                      {snapshot.promptText}
                    </div>
                    {snapshot.promptSubtext && (
                      <div className="text-[11px] text-slate-400">{snapshot.promptSubtext}</div>
                    )}
                  </div>
                  {snapshot.promptKey && (
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-xs text-emerald-300">
                      {snapshot.promptKey}
                    </span>
                  )}
                </button>
              ))}

            {snapshot.secondaryPromptText && (
              <button
                onClick={onSecondaryInteract}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-950/92 hover:bg-slate-900 border border-amber-300/40 text-slate-100 shadow-2xl transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-300" />
                <span className="text-xs font-medium text-slate-100">
                  {snapshot.secondaryPromptText}
                </span>
                {snapshot.secondaryPromptKey && (
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-xs text-amber-300">
                    {snapshot.secondaryPromptKey}
                  </span>
                )}
              </button>
            )}
          </div>
        )}

      {/* Subtle First-Person Look & Control Hint */}
      {snapshot.isFirstPerson && !isLetterActive && !snapshot.isJournalOpen && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
          <div className="px-3.5 py-1.5 rounded-lg bg-slate-950/82 border border-slate-800 text-[11px] text-slate-300 whitespace-nowrap">
            {snapshot.isRestingAtWindow
              ? 'Resting by observation window · Move mouse to gaze at stars · WASD or E to stand'
              : snapshot.isPointerLocked
                ? 'Mouse Look · WASD Walk · E Interact · F Switch/Rotate · J Journal · Esc Cursor'
                : 'Click/Drag Look · WASD Walk · E Interact · F Switch/Rotate · J Journal'}
          </div>
        </div>
      )}
    </div>
  );
});

VerdantHavenHUD.displayName = 'VerdantHavenHUD';
