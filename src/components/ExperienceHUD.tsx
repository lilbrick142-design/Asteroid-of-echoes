import React, { useRef, useState } from 'react';
import { ActiveExperienceState } from '../types';
import {
  Pause,
  Play,
  LogOut,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  ArrowLeft,
} from 'lucide-react';
import { songExperienceManager } from '../services/SongExperienceManager';

interface ExperienceHUDProps {
  experience: ActiveExperienceState;
  theme?: 'legacy' | 'l1';
  isSmallPhone?: boolean;
  isHidden?: boolean;
}

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const ExperienceHUD: React.FC<ExperienceHUDProps> = ({
  experience,
  theme = 'legacy',
  isSmallPhone = false,
  isHidden = false,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const draggingSeekRef = useRef(false);

  const song = experience.song;
  if (!song || experience.status === 'idle' || isHidden) return null;

  const isPaused = experience.status === 'paused';
  const isExiting = experience.status === 'exiting';
  const ratioClamped = Math.max(0, Math.min(1, experience.progress || 0));
  const pct = Math.round(ratioClamped * 100);
  const selectedMemory = experience.selectedMemory;
  const nearbyMemory = experience.nearbyMemory;

  const seekFromPointer = (el: HTMLDivElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const r = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    songExperienceManager.seekExperience(r * experience.durationSec);
  };

  if (theme === 'l1') {
    return (
      <>
        {/* Nearby Memory Frame Interaction Prompt */}
        {nearbyMemory && !selectedMemory && !isExiting && !isSmallPhone && (
          <div className="fixed bottom-36 left-1/2 -translate-x-1/2 z-25 pointer-events-auto l1-panel-in">
            <button
              type="button"
              onClick={() => songExperienceManager.setSelectedMemory(nearbyMemory)}
              className="l1-glass flex items-center gap-2.5 px-4 min-h-[42px] rounded-xl text-[#f3eef8] text-xs font-medium hover:border-[#f1dfb4]/60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#f1dfb4]" />
              <span>{nearbyMemory.caption}</span>
              <span className="text-[#f3eef8]/40">·</span>
              <span className="text-[#e3b29c]">Focus Frame (E)</span>
            </button>
          </div>
        )}

        {/* Top Caption Bar during 3D Frame Inspection */}
        {selectedMemory && !isExiting && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-25 pointer-events-auto max-w-[min(560px,92vw)] l1-panel-in">
            <div className="l1-glass-strong flex items-center justify-between gap-4 px-5 py-3 rounded-xl">
              <div className="min-w-0">
                <p className="font-display text-lg font-medium text-[#f3eef8] truncate">
                  {selectedMemory.caption}
                </p>
                {selectedMemory.date && (
                  <p className="text-[11px] text-[#f1dfb4]/72 truncate">{selectedMemory.date}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => songExperienceManager.setSelectedMemory(null)}
                className="l1-btn-secondary min-h-[40px] px-3.5 rounded-lg flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#f1dfb4]" />
                <span>Return (Esc)</span>
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Plum-Glass Playback Dock */}
        <div
          className={`fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-25 pointer-events-auto flex flex-col items-center l1-safe-bottom ${
            isSmallPhone ? 'w-[min(460px,74vw)]' : 'w-[min(740px,92vw)]'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="mb-1 px-3 py-1 rounded-t-lg bg-[#160e2a]/82 border border-b-0 border-[#f1dfb4]/22 text-[11px] text-[#f3eef8]/75 hover:text-[#f1dfb4] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show Player</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide</span>
              </>
            )}
          </button>

          {!isCollapsed && (
            <div className="w-full l1-glass-strong rounded-2xl px-4 sm:px-5 py-3">
              <div className="flex items-center justify-between gap-3">
                {/* Song & Experience Title (no thick left bar) */}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#e3b29c]/85 truncate">
                    <span className="truncate">{song.experienceTitle}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#f3eef8]/68 truncate">{song.artist}</span>
                  </div>
                  <h4
                    className={`font-display font-medium text-[#f3eef8] leading-tight truncate ${
                      isSmallPhone ? 'text-base' : 'text-xl'
                    }`}
                  >
                    {song.title}
                  </h4>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => songExperienceManager.togglePause()}
                    disabled={isExiting}
                    aria-label={isPaused ? 'Resume song' : 'Pause song'}
                    className="l1-btn-secondary min-w-[44px] min-h-[44px] px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs uppercase tracking-[0.1em] disabled:opacity-45 cursor-pointer"
                  >
                    {isPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current text-[#f1dfb4]" />
                        {!isSmallPhone && <span>Resume</span>}
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5 text-[#f1dfb4]" />
                        {!isSmallPhone && <span>Pause</span>}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => songExperienceManager.exitExperience()}
                    disabled={isExiting}
                    className="l1-btn-primary min-h-[44px] px-3.5 sm:px-4 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs uppercase tracking-[0.11em] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isSmallPhone ? 'Return' : 'Return to Asteroid'}</span>
                  </button>
                </div>
              </div>

              {/* Stardust hairline seek bar (44px hit target, scaleX fill, star thumb) */}
              <div className="mt-1 flex items-center gap-3">
                <span className="font-mono text-[11px] text-[#f1dfb4]/78 tabular-nums shrink-0 w-9">
                  {formatTime(experience.elapsedSec)}
                </span>

                <div
                  role="slider"
                  aria-label="Song progress"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(experience.durationSec)}
                  aria-valuenow={Math.round(experience.elapsedSec)}
                  tabIndex={0}
                  onPointerDown={(e) => {
                    draggingSeekRef.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    seekFromPointer(e.currentTarget, e.clientX);
                  }}
                  onPointerMove={(e) => {
                    if (!draggingSeekRef.current) return;
                    seekFromPointer(e.currentTarget, e.clientX);
                  }}
                  onPointerUp={() => {
                    draggingSeekRef.current = false;
                  }}
                  onPointerCancel={() => {
                    draggingSeekRef.current = false;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      songExperienceManager.seekExperience(experience.elapsedSec + 5);
                    } else if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      songExperienceManager.seekExperience(Math.max(0, experience.elapsedSec - 5));
                    }
                  }}
                  className="relative flex-1 h-[36px] flex items-center cursor-pointer touch-none select-none"
                >
                  <div className="w-full h-[2px] rounded-full bg-[#f3eef8]/18 relative overflow-hidden">
                    <div
                      className="absolute inset-0 origin-left rounded-full will-change-transform"
                      style={{
                        transform: `scaleX(${ratioClamped})`,
                        background: `linear-gradient(90deg, ${song.color}, ${song.accentColor || '#f1dfb4'})`,
                      }}
                    />
                  </div>
                  {/* Tiny star thumb */}
                  <div
                    aria-hidden="true"
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none"
                    style={{ left: `${ratioClamped * 100}%` }}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14">
                      <path
                        d="M7 0.5 L8.5 5.5 L13.5 7 L8.5 8.5 L7 13.5 L5.5 8.5 L0.5 7 L5.5 5.5 Z"
                        fill="#f1dfb4"
                      />
                    </svg>
                  </div>
                </div>

                <span className="font-mono text-[11px] text-[#f3eef8]/58 tabular-nums shrink-0 w-9 text-right">
                  {formatTime(experience.durationSec)}
                </span>
              </div>

              {experience.audioError && (
                <p className="text-[11px] text-[#e3b29c] mt-0.5 truncate">
                  {experience.audioError}
                </p>
              )}
            </div>
          )}
        </div>
      </>
    );
  }

  // Legacy theme preserved untouched for Level 2
  return (
    <>
      {nearbyMemory && !selectedMemory && !isExiting && (
        <div className="absolute bottom-36 left-1/2 -translate-x-1/2 z-20 pointer-events-auto animate-fade-in">
          <button
            onClick={() => songExperienceManager.setSelectedMemory(nearbyMemory)}
            className="flex items-center gap-2.5 px-4 py-2 rounded-lg bg-slate-950/90 border border-amber-200/35 text-slate-100 text-xs font-medium shadow-xl hover:border-amber-200/70 transition-colors whitespace-nowrap"
          >
            <ImageIcon className="w-3.5 h-3.5 text-amber-200" />
            <span>{nearbyMemory.caption}</span>
            <span className="text-slate-400">·</span>
            <span className="text-amber-200">Focus Frame (E)</span>
          </button>
        </div>
      )}

      {selectedMemory && !isExiting && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-[min(560px,92vw)] animate-fade-in">
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 rounded-xl bg-slate-950/88 border border-amber-200/35 shadow-xl">
            <div className="min-w-0">
              <p className="font-display text-base md:text-lg font-semibold text-slate-100 truncate">
                {selectedMemory.caption}
              </p>
              {selectedMemory.date && (
                <p className="text-[11px] text-slate-400 truncate">{selectedMemory.date}</p>
              )}
            </div>
            <button
              onClick={() => songExperienceManager.setSelectedMemory(null)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Gallery (Esc)</span>
            </button>
          </div>
        </div>
      )}

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(780px,94vw)] flex flex-col items-center">
        <button
          onClick={() => setIsCollapsed((prev) => !prev)}
          className="mb-1.5 px-3 py-1 rounded-t-lg bg-slate-950/90 border border-b-0 border-slate-700/80 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          {isCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Player</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!isCollapsed && (
          <div className="w-full bg-slate-950/92 border border-slate-700/80 rounded-2xl px-4 py-3.5 shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-3 h-10 rounded-full shrink-0"
                  style={{ backgroundColor: song.color }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-medium text-slate-200 truncate">{song.experienceTitle}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{song.artist}</span>
                  </div>
                  <h4 className="font-display text-lg font-semibold text-slate-100 leading-tight truncate">
                    {song.title}
                  </h4>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => songExperienceManager.togglePause()}
                  disabled={isExiting}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => songExperienceManager.exitExperience()}
                  disabled={isExiting}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-white disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Return to Asteroid</span>
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                {formatTime(experience.elapsedSec)}
              </span>
              <div
                role="slider"
                aria-label="Song progress"
                aria-valuemin={0}
                aria-valuemax={Math.round(experience.durationSec)}
                aria-valuenow={Math.round(experience.elapsedSec)}
                tabIndex={0}
                onClick={(e) => seekFromPointer(e.currentTarget, e.clientX)}
                className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden cursor-pointer"
              >
                <div
                  className="h-full transition-all duration-150 rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: song.color,
                  }}
                />
              </div>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                {formatTime(experience.durationSec)}
              </span>
            </div>

            {experience.audioError && (
              <p className="mt-1.5 text-[11px] text-amber-300">{experience.audioError}</p>
            )}

            {experience.usingFallbackAudio && !experience.audioError && (
              <p className="mt-1.5 text-[11px] text-slate-400">
                Playing ambient musical score · Add{' '}
                <span className="font-mono text-slate-300">{song.audioPath}</span> for original audio
              </p>
            )}
          </div>
        )}
      </div>
    </>
  );
};
