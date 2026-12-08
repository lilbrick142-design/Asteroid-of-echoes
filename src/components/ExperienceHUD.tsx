import React, { useRef, useState } from 'react';
import { ActiveExperienceState, UITheme } from '../types';
import {
  Pause,
  Play,
  LogOut,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  ArrowLeft,
  Camera,
  Video,
} from 'lucide-react';
import { songExperienceManager } from '../services/SongExperienceManager';

interface ExperienceHUDProps {
  experience: ActiveExperienceState;
  theme?: UITheme;
  isSmallPhone?: boolean;
  isHidden?: boolean;
  isFreeCamera?: boolean;
  cameraAngleLabel?: string | null;
  hasScriptedCamera?: boolean;
  hasMultipleCameraAngles?: boolean;
  onToggleFreeCamera?: () => void;
  onCycleCameraAngle?: () => void;
  onStepMemory?: (dir: -1 | 1) => void;
}

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const ExperienceHUD: React.FC<ExperienceHUDProps> = ({
  experience,
  theme = 'l1',
  isSmallPhone = false,
  isHidden = false,
  isFreeCamera = false,
  cameraAngleLabel = null,
  hasScriptedCamera = false,
  hasMultipleCameraAngles = false,
  onToggleFreeCamera,
  onCycleCameraAngle,
  onStepMemory,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const draggingSeekRef = useRef(false);

  const song = experience.song;
  if (!song || experience.status === 'idle' || isHidden) return null;

  const isPaused = experience.status === 'paused';
  const isExiting = experience.status === 'exiting';
  const ratioClamped = Math.max(0, Math.min(1, experience.progress || 0));
  const selectedMemory = experience.selectedMemory;
  const nearbyMemory = experience.nearbyMemory;

  const seekFromPointer = (el: HTMLDivElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const r = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    songExperienceManager.seekExperience(r * experience.durationSec);
  };

  const isVerdant = theme === 'verdant';

  const panelStrongCls = isVerdant ? 'vh-panel-strong' : 'l1-glass-strong';
  const panelCls = isVerdant ? 'vh-panel' : 'l1-glass';
  const panelAnimCls = isVerdant ? 'vh-panel-in' : 'l1-panel-in';
  const btnPrimaryCls = isVerdant ? 'vh-btn-primary' : 'l1-btn-primary';
  const btnSecondaryCls = isVerdant ? 'vh-btn-secondary' : 'l1-btn-secondary';
  const titleTextCls = isVerdant ? 'text-[#f6f1e7]' : 'text-[#f3eef8]';
  const accentTextCls = isVerdant ? 'text-[#e6d3a7]' : 'text-[#f1dfb4]';
  const subAccentCls = isVerdant ? 'text-[#9cb5a3]' : 'text-[#e3b29c]/88';
  const mutedTextCls = isVerdant ? 'text-[#b9b09f]' : 'text-[#f3eef8]/65';
  const tabSurfaceCls = isVerdant
    ? 'bg-[#0a130f]/92 border-[#e6d3a7]/26 text-[#eae2d2]/80 hover:text-[#e6d3a7]'
    : 'bg-[#160e2a]/82 border-[#f1dfb4]/22 text-[#f3eef8]/75 hover:text-[#f1dfb4]';
  const thumbFill = isVerdant ? '#e6d3a7' : '#f1dfb4';

  const showCameraControls =
    !isExiting &&
    ((hasScriptedCamera && Boolean(onToggleFreeCamera)) ||
      (hasMultipleCameraAngles && !isFreeCamera && Boolean(onCycleCameraAngle)));

  return (
    <div className={isVerdant ? 'theme-verdant' : undefined}>
      {/* Nearby Memory Frame Interaction Prompt (shown only outside L1 HUD overlap when appropriate) */}
      {nearbyMemory && !selectedMemory && !isExiting && !isSmallPhone && isVerdant && (
        <div className={`fixed bottom-36 left-1/2 -translate-x-1/2 z-25 pointer-events-auto ${panelAnimCls}`}>
          <button
            type="button"
            onClick={() => songExperienceManager.setSelectedMemory(nearbyMemory)}
            className={`${panelCls} flex items-center gap-2.5 px-4 min-h-[42px] rounded-xl ${titleTextCls} text-xs font-medium hover:border-[#e6d3a7]/60 transition-colors whitespace-nowrap cursor-pointer`}
          >
            <ImageIcon className={`w-3.5 h-3.5 ${accentTextCls}`} />
            <span>{nearbyMemory.caption}</span>
            <span className="opacity-40">·</span>
            <span className={subAccentCls}>Focus Frame (E)</span>
          </button>
        </div>
      )}

      {/* Top Caption Bar during 3D Frame Inspection with Prev / Next Memory stepping */}
      {selectedMemory && !isExiting && (
        <div
          className={`fixed top-20 left-1/2 -translate-x-1/2 z-25 pointer-events-auto max-w-[min(640px,94vw)] ${panelAnimCls}`}
        >
          <div className={`${panelStrongCls} flex items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-xl`}>
            {onStepMemory && (
              <button
                type="button"
                onClick={() => onStepMemory(-1)}
                aria-label="Previous memory frame"
                title="Previous memory (←)"
                className={`${btnSecondaryCls} min-w-[40px] min-h-[40px] px-2 rounded-lg inline-flex items-center justify-center shrink-0 cursor-pointer`}
              >
                <ChevronLeft className={`w-4 h-4 ${accentTextCls}`} />
              </button>
            )}

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className={`font-display text-lg font-medium ${titleTextCls} truncate leading-tight`}>
                {selectedMemory.caption}
              </p>
              {selectedMemory.date && (
                <p className={`text-[11px] ${accentTextCls} opacity-80 truncate mt-0.5`}>
                  {selectedMemory.date}
                </p>
              )}
            </div>

            {onStepMemory && (
              <button
                type="button"
                onClick={() => onStepMemory(1)}
                aria-label="Next memory frame"
                title="Next memory (→)"
                className={`${btnSecondaryCls} min-w-[40px] min-h-[40px] px-2 rounded-lg inline-flex items-center justify-center shrink-0 cursor-pointer`}
              >
                <ChevronRight className={`w-4 h-4 ${accentTextCls}`} />
              </button>
            )}

            <button
              type="button"
              onClick={() => songExperienceManager.setSelectedMemory(null)}
              className={`${btnSecondaryCls} min-h-[40px] px-3 sm:px-3.5 rounded-lg inline-flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <ArrowLeft className={`w-3.5 h-3.5 ${accentTextCls}`} />
              <span className="hidden sm:inline">Return (Esc)</span>
              <span className="sm:hidden">Back</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Playback Dock */}
      <div
        className={`fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-25 pointer-events-auto flex flex-col items-center l1-safe-bottom ${
          isSmallPhone ? 'w-[min(460px,76vw)]' : 'w-[min(780px,93vw)]'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsCollapsed((prev) => !prev)}
          className={`mb-1 px-3 py-1 rounded-t-lg border border-b-0 text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer ${tabSurfaceCls}`}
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
          <div className={`w-full ${panelStrongCls} rounded-2xl px-4 sm:px-5 py-3`}>
            <div className="flex items-center justify-between gap-2.5 sm:gap-3">
              {/* Song & Experience Title */}
              <div className="min-w-0">
                <div className={`flex items-center gap-1.5 text-[11px] ${subAccentCls} truncate`}>
                  <span className="truncate">{song.experienceTitle}</span>
                  <span aria-hidden="true" className="opacity-50">
                    ·
                  </span>
                  <span className={`${mutedTextCls} truncate`}>{song.artist}</span>
                </div>
                <h4
                  className={`font-display font-medium ${titleTextCls} leading-tight truncate ${
                    isSmallPhone ? 'text-base' : 'text-xl'
                  }`}
                >
                  {song.title}
                </h4>
              </div>

              {/* Camera & Playback Controls */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {showCameraControls && !isSmallPhone && (
                  <>
                    {hasScriptedCamera && onToggleFreeCamera && (
                      <button
                        type="button"
                        onClick={onToggleFreeCamera}
                        title="Toggle Guided or Free camera (V)"
                        aria-label={`Camera mode: ${isFreeCamera ? 'Free' : 'Guided'}`}
                        className={`${btnSecondaryCls} min-h-[44px] px-2.5 sm:px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-[0.08em] cursor-pointer whitespace-nowrap`}
                      >
                        <Video className={`w-3.5 h-3.5 ${accentTextCls}`} />
                        <span className="hidden md:inline">
                          {isFreeCamera ? 'Free' : 'Guided'}
                        </span>
                        <kbd className="hidden lg:inline font-mono text-[10px] opacity-70">V</kbd>
                      </button>
                    )}

                    {hasMultipleCameraAngles && !isFreeCamera && onCycleCameraAngle && (
                      <button
                        type="button"
                        onClick={onCycleCameraAngle}
                        title="Cycle camera angle (C)"
                        aria-label={`Camera angle: ${cameraAngleLabel || 'Next'}`}
                        className={`${btnSecondaryCls} min-h-[44px] px-2.5 sm:px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] cursor-pointer whitespace-nowrap`}
                      >
                        <Camera className={`w-3.5 h-3.5 ${subAccentCls}`} />
                        <span className="hidden md:inline max-w-[104px] truncate">
                          {cameraAngleLabel || 'Angle'}
                        </span>
                        <kbd className="hidden lg:inline font-mono text-[10px] opacity-70">C</kbd>
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => songExperienceManager.togglePause()}
                  disabled={isExiting}
                  aria-label={isPaused ? 'Resume song' : 'Pause song'}
                  className={`${btnSecondaryCls} min-w-[44px] min-h-[44px] px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs uppercase tracking-[0.1em] disabled:opacity-45 cursor-pointer`}
                >
                  {isPaused ? (
                    <>
                      <Play className={`w-3.5 h-3.5 fill-current ${accentTextCls}`} />
                      {!isSmallPhone && <span>Resume</span>}
                    </>
                  ) : (
                    <>
                      <Pause className={`w-3.5 h-3.5 ${accentTextCls}`} />
                      {!isSmallPhone && <span>Pause</span>}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => songExperienceManager.exitExperience()}
                  disabled={isExiting}
                  className={`${btnPrimaryCls} min-h-[44px] px-3.5 sm:px-4 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs uppercase tracking-[0.11em] disabled:opacity-45 cursor-pointer whitespace-nowrap`}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isSmallPhone ? 'Return' : 'Return'}</span>
                </button>
              </div>
            </div>

            {/* Hairline seek bar with star thumb */}
            <div className="mt-1 flex items-center gap-3">
              <span className={`font-mono text-[11px] ${accentTextCls} opacity-85 tabular-nums shrink-0 w-9`}>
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
                <div
                  className={`w-full h-[2px] rounded-full relative overflow-hidden ${
                    isVerdant ? 'bg-[#f6f1e7]/16' : 'bg-[#f3eef8]/18'
                  }`}
                >
                  <div
                    className="absolute inset-0 origin-left rounded-full will-change-transform"
                    style={{
                      transform: `scaleX(${ratioClamped})`,
                      background: isVerdant
                        ? `linear-gradient(90deg, #9cb5a3, #e6d3a7)`
                        : `linear-gradient(90deg, ${song.color}, ${song.accentColor || '#f1dfb4'})`,
                    }}
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none"
                  style={{ left: `${ratioClamped * 100}%` }}
                >
                  <svg width="14" height="14" viewBox="0 0 14 14">
                    <path
                      d="M7 0.5 L8.5 5.5 L13.5 7 L8.5 8.5 L7 13.5 L5.5 8.5 L0.5 7 L5.5 5.5 Z"
                      fill={thumbFill}
                    />
                  </svg>
                </div>
              </div>

              <span className={`font-mono text-[11px] ${mutedTextCls} tabular-nums shrink-0 w-9 text-right`}>
                {formatTime(experience.durationSec)}
              </span>
            </div>

            {experience.audioError && (
              <p className={`text-[11px] ${subAccentCls} mt-0.5 truncate`}>
                {experience.audioError}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
