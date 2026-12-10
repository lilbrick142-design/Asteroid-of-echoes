import React from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Disc,
  Hand,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-react';
import { MemoryDeckUiSnapshot } from '../level2/types';

interface MemoryDeckHUDProps {
  snapshot: MemoryDeckUiSnapshot;
  isTouchFirst?: boolean;
  isShortLandscape?: boolean;
  onInteract: () => void;
  onSecondaryInteract: () => void;
  onCloseInspection: () => void;
  onTurnPage: (dir: -1 | 1) => void;
  onFlipPhoto: () => void;
}

function getMemoryVignetteRgba(
  mood: 'warm' | 'nostalgic' | 'gentle' | 'starlight'
): string {
  switch (mood) {
    case 'starlight':
      return 'rgba(72, 114, 178, 0.28)';
    case 'nostalgic':
      return 'rgba(182, 116, 102, 0.25)';
    case 'gentle':
      return 'rgba(92, 148, 168, 0.22)';
    case 'warm':
    default:
      return 'rgba(202, 150, 84, 0.28)';
  }
}

export const MemoryDeckHUD: React.FC<MemoryDeckHUDProps> = React.memo(
  ({
    snapshot,
    isTouchFirst = false,
    isShortLandscape = false,
    onInteract,
    onSecondaryInteract,
    onCloseInspection,
    onTurnPage,
    onFlipPhoto,
  }) => {
    if (!snapshot.unlocked) return null;

    const isInspecting = snapshot.inspectMode !== 'none';
    const isReadingCard =
      snapshot.inspectMode === 'diary' ||
      snapshot.inspectMode === 'letter' ||
      snapshot.inspectMode === 'keepsake' ||
      snapshot.inspectMode === 'note_board' ||
      snapshot.inspectMode === 'photo';

    const memoryTint = snapshot.activeMemory
      ? getMemoryVignetteRgba(snapshot.activeMemory.mood)
      : null;

    return (
      <div className="theme-memory absolute inset-0 z-10 pointer-events-none select-none">
        {/* Smooth Airlock Equalization Curtain */}
        {snapshot.airlockBusy && (
          <div
            className="fixed inset-0 z-30 bg-[#0d1119]/85 flex flex-col items-center justify-center transition-opacity duration-300"
            style={{ opacity: Math.min(1, 0.35 + snapshot.airlockProgress * 0.65) }}
          >
            <div className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#c49b66] mb-2">
              Airlock A · Dome 02
            </div>
            <div className="font-display italic text-2xl sm:text-3xl text-[#efe7d8]">
              Equalizing pressure…
            </div>
          </div>
        )}

        {/* Sparse Anchor Memory Vignette */}
        {snapshot.activeMemory && snapshot.activeMemory.alpha > 0.01 && memoryTint && (
          <div
            className="fixed inset-0 z-[5] pointer-events-none"
            style={{
              opacity: snapshot.activeMemory.alpha,
              background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 44%, ${memoryTint} 100%)`,
            }}
          />
        )}

        {/* Quiet Top-Center Chapter Whisper */}
        {snapshot.isInsideDome &&
          snapshot.chapterBannerVisible &&
          !isInspecting &&
          !snapshot.airlockBusy && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 md-panel-in px-4 max-w-md w-[90vw] pointer-events-none">
              <div className="md-panel rounded-2xl px-6 py-3.5 text-center">
                <div className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#c49b66] mb-1">
                  Chapter 0{snapshot.currentChapter.index}
                </div>
                <h2 className="font-display text-2xl text-[#efe7d8] leading-tight">
                  {snapshot.currentChapter.title}
                </h2>
                <p className="font-display italic text-sm text-[#d4cab8]/85 mt-1 leading-snug">
                  {snapshot.currentChapter.subtitle}
                </p>
              </div>
            </div>
          )}

        {/* Static Architectural Reticle inside Dome */}
        {snapshot.isFirstPerson && !isInspecting && !snapshot.airlockBusy && (
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
            <div
              className={`w-2 h-2 rotate-45 transition-transform duration-150 ${
                snapshot.promptPrimary
                  ? 'bg-[#c49b66] scale-125 shadow-[0_0_8px_rgba(196,155,102,0.75)]'
                  : 'bg-[#efe7d8]/45 border border-[#9aa6ba]/50 scale-90'
              }`}
            />
          </div>
        )}

        {/* Active Cassette Audio Log Caption */}
        {snapshot.isInsideDome && snapshot.activeAudioLog && !isInspecting && (
          <div className="fixed top-24 right-3 sm:right-6 z-20 max-w-xs w-[86vw] sm:w-80 md-panel-in l1-safe-top l1-safe-right">
            <div className="md-panel-strong rounded-2xl px-4 py-3">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#c49b66] mb-1">
                <span className="flex items-center gap-1.5 truncate">
                  <Disc className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
                  <span className="truncate">{snapshot.activeAudioLog.title}</span>
                </span>
                <span className="tabular-nums text-[#9aa6ba] shrink-0">
                  {Math.max(0, Math.ceil(snapshot.activeAudioLog.remainingSec))}s
                </span>
              </div>
              <p className="text-xs text-[#efe7d8]/90 leading-relaxed italic">
                &ldquo;{snapshot.activeAudioLog.transcript}&rdquo;
              </p>
            </div>
          </div>
        )}

        {/* Sparse Anchor Memory Prose Caption */}
        {snapshot.activeMemory && snapshot.activeMemory.alpha > 0.02 && (
          <div
            className={`fixed left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-xl w-[90vw] ${
              isInspecting ? 'top-20' : 'bottom-32'
            }`}
            style={{ opacity: snapshot.activeMemory.alpha }}
          >
            <div className="md-panel-strong rounded-2xl px-6 py-3.5 text-center">
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#c49b66] mb-1">
                Memory · {snapshot.activeMemory.speaker}
              </div>
              <p className="font-display italic text-lg md:text-xl text-[#efe7d8] leading-snug">
                {snapshot.activeMemory.text}
              </p>
            </div>
          </div>
        )}

        {/* Rocky Harmonic Chord Caption */}
        {snapshot.isInsideDome && snapshot.rockyCaption && !isInspecting && (
          <div className="fixed bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-md w-[90vw] md-panel-in">
            <div className="md-panel rounded-xl px-4 py-2.5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#c49b66] mb-0.5">
                <Sparkles className="w-3 h-3" />
                <span>Rocky</span>
              </div>
              <p className="text-xs sm:text-sm text-[#efe7d8] leading-snug">
                {snapshot.rockyCaption}
              </p>
            </div>
          </div>
        )}

        {/* Clean Tactile Artifact Inspection Reader */}
        {isInspecting && isReadingCard && (
          <div className="fixed inset-x-0 bottom-20 sm:bottom-24 z-20 flex justify-center px-3 sm:px-6 pointer-events-none md-panel-in">
            <div className="md-panel-strong pointer-events-auto rounded-2xl px-5 sm:px-7 py-4 sm:py-5 max-w-lg w-full max-h-[48dvh] overflow-y-auto l1-scroll-y">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#c49b66] truncate">
                    {snapshot.inspectSubtitle}
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl text-[#efe7d8] leading-tight mt-0.5">
                    {snapshot.inspectTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onCloseInspection}
                  aria-label="Close inspection"
                  className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-[#9aa6ba] hover:text-[#efe7d8] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="md-hairline my-2.5" />
              <p className="text-xs sm:text-sm text-[#e4dccb]/92 leading-relaxed whitespace-pre-line">
                {snapshot.inspectBody}
              </p>
            </div>
          </div>
        )}

        {/* Resting Window Quiet Gaze Card */}
        {snapshot.inspectMode === 'resting_view' && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-md w-[90vw] md-panel-in">
            <div className="md-panel rounded-2xl px-5 py-3.5 text-center">
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#c49b66] mb-1">
                {snapshot.inspectSubtitle}
              </div>
              <p className="font-display italic text-base sm:text-lg text-[#efe7d8] leading-snug">
                {snapshot.inspectBody}
              </p>
            </div>
          </div>
        )}

        {/* Inspection Action Controls Bar */}
        {isInspecting && (
          <div className="fixed bottom-6 sm:bottom-10 left-1/2 -translate-x-1/2 z-20 pointer-events-auto md-panel-in max-w-[94vw] l1-safe-bottom">
            <div className="md-panel-strong flex flex-wrap items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5">
              {snapshot.inspectMode === 'diary' && (
                <>
                  <button
                    type="button"
                    onClick={() => onTurnPage(-1)}
                    disabled={snapshot.diaryPageIndex <= 0}
                    className="md-btn-secondary min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg disabled:opacity-35 text-xs cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 text-[#c49b66]" />
                    <span>Prev</span>
                    {!isTouchFirst && <span className="md-kbd">A</span>}
                  </button>
                  <span className="px-2 font-mono tabular-nums text-[11px] text-[#c49b66] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    {snapshot.diaryPageIndex + 1} / {snapshot.diaryTotalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => onTurnPage(1)}
                    disabled={snapshot.diaryPageIndex >= snapshot.diaryTotalPages - 1}
                    className="md-btn-secondary min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg disabled:opacity-35 text-xs cursor-pointer"
                  >
                    <span>Next</span>
                    {!isTouchFirst && <span className="md-kbd">D</span>}
                    <ChevronRight className="w-3.5 h-3.5 text-[#c49b66]" />
                  </button>
                  <div className="w-px h-6 bg-[#c49b66]/20 mx-0.5 hidden sm:block" />
                </>
              )}

              {snapshot.inspectMode === 'letter' && snapshot.letterTotalPages > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => onTurnPage(-1)}
                    disabled={snapshot.letterPageIndex <= 0}
                    className="md-btn-secondary min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg disabled:opacity-35 text-xs cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 text-[#c49b66]" />
                    <span>Prev</span>
                  </button>
                  <span className="px-2 font-mono tabular-nums text-[11px] text-[#c49b66]">
                    Page {snapshot.letterPageIndex + 1} / {snapshot.letterTotalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => onTurnPage(1)}
                    disabled={snapshot.letterPageIndex >= snapshot.letterTotalPages - 1}
                    className="md-btn-secondary min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg disabled:opacity-35 text-xs cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#c49b66]" />
                  </button>
                  <div className="w-px h-6 bg-[#c49b66]/20 mx-0.5 hidden sm:block" />
                </>
              )}

              {snapshot.inspectMode === 'photo' && (
                <>
                  <button
                    type="button"
                    onClick={onFlipPhoto}
                    className="md-btn-secondary min-h-[44px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#c49b66]" />
                    <span>{snapshot.photoFlipped ? 'Show Front' : 'Flip Photo'}</span>
                    {!isTouchFirst && <span className="md-kbd">F</span>}
                  </button>
                  <div className="w-px h-6 bg-[#c49b66]/20 mx-0.5 hidden sm:block" />
                </>
              )}

              <button
                type="button"
                onClick={onCloseInspection}
                className="md-btn-primary min-h-[44px] flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs cursor-pointer"
              >
                <span>
                  {snapshot.inspectMode === 'resting_view'
                    ? 'Stand Up'
                    : snapshot.inspectMode === 'letter'
                      ? 'Fold & Put Away'
                      : 'Put Back'}
                </span>
                {!isTouchFirst && (
                  <kbd className="px-1.5 py-0.5 rounded bg-[#151923]/15 border border-[#151923]/25 font-mono text-[10px] text-[#151923]">
                    Esc
                  </kbd>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Contextual Action Prompts (Airlock, Desk Items, Archive, Rocky, Window) */}
        {(snapshot.promptPrimary || snapshot.promptSecondary) &&
          !isInspecting &&
          !snapshot.airlockBusy && (
            <div
              className={`fixed left-1/2 -translate-x-1/2 z-20 pointer-events-auto md-panel-in flex flex-wrap items-center justify-center gap-2.5 max-w-[94vw] l1-safe-bottom ${
                isTouchFirst ? 'bottom-40 sm:bottom-16' : 'bottom-12 sm:bottom-16'
              }`}
            >
              {snapshot.promptPrimary && (
                <button
                  type="button"
                  onClick={onInteract}
                  className="md-panel-strong hover:border-[#c49b66]/70 min-h-[48px] flex items-center gap-3 px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  <Hand className="w-4 h-4 text-[#c49b66] shrink-0" />
                  <span className="text-xs font-semibold text-[#efe7d8] leading-tight">
                    {snapshot.promptPrimary}
                  </span>
                  {!isTouchFirst && snapshot.promptKey && (
                    <span className="md-kbd">{snapshot.promptKey}</span>
                  )}
                </button>
              )}

              {snapshot.promptSecondary && (
                <button
                  type="button"
                  onClick={onSecondaryInteract}
                  className="md-btn-secondary min-h-[48px] flex items-center gap-2 px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#c49b66] shrink-0" />
                  <span className="text-xs font-medium text-[#efe7d8]">
                    {snapshot.promptSecondary}
                  </span>
                  {!isTouchFirst && <span className="md-kbd">F</span>}
                </button>
              )}
            </div>
          )}

        {/* Quiet First-Person Look & Control Hint */}
        {snapshot.isFirstPerson &&
          !isInspecting &&
          !snapshot.airlockBusy &&
          !isShortLandscape && (
            <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none max-w-[94vw] l1-safe-bottom">
              <div className="md-panel px-4 py-1.5 rounded-lg text-[11px] text-[#e4dccb]/78 text-center truncate">
                {isTouchFirst
                  ? 'Pad to walk · Drag to look · Tap any object or Rocky'
                  : snapshot.pointerLocked
                    ? 'Mouse Look · WASD Walk · E Interact · F Wave to Rocky · Esc Cursor'
                    : 'Click / Drag Look · WASD Walk · E Interact · F Wave to Rocky'}
              </div>
            </div>
          )}
      </div>
    );
  }
);

MemoryDeckHUD.displayName = 'MemoryDeckHUD';
