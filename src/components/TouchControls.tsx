import React, { useCallback, useEffect, useRef } from 'react';
import { Camera, Sparkles, Wand2 } from 'lucide-react';
import { ContextualPromptInfo } from '../types';
import { inputController } from '../services/inputController';

interface TouchControlsProps {
  enabled: boolean;
  touchSize: number; // 0.8 - 1.3
  touchOpacity: number; // 0.3 - 0.9
  leftHanded: boolean;
  isPortrait?: boolean;
  isShortLandscape?: boolean;
  hasActiveExperience?: boolean;
  prompt?: ContextualPromptInfo | null;
  onPromptAction?: (actionId: ContextualPromptInfo['actionId']) => void;
  onTapCanvas?: (clientX: number, clientY: number) => void;
}

const DEAD_ZONE = 0.12;
const TAP_MAX_MOVE_PX = 9;
const TAP_MAX_DURATION_MS = 340;

/**
 * Multi-touch portrait & landscape controls for Level 1.
 * - Floating joystick in the movement zone (left by default, right when leftHanded).
 * - Camera look + 2-finger pinch zoom in the remaining look zone.
 * - Short single-finger taps in the look zone forward directly to 3D raycast selection.
 * - Lifts anchors & action buttons cleanly clear of the ExperienceHUD bottom playback dock.
 * - Resets pointer state on window blur / visibilitychange so controls never stick.
 */
export const TouchControls: React.FC<TouchControlsProps> = ({
  enabled,
  touchSize,
  touchOpacity,
  leftHanded,
  isPortrait = false,
  isShortLandscape = false,
  hasActiveExperience = false,
  prompt = null,
  onPromptAction,
  onTapCanvas,
}) => {
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyState = useRef<{
    pointerId: number | null;
    originX: number;
    originY: number;
    maxRadius: number;
  }>({ pointerId: null, originX: 0, originY: 0, maxRadius: 48 * touchSize });

  const lookPointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevPinchDist = useRef<number | null>(null);
  const tapCandidateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
  } | null>(null);

  const resetAllTouches = useCallback(() => {
    joyState.current.pointerId = null;
    lookPointers.current.clear();
    prevPinchDist.current = null;
    tapCandidateRef.current = null;
    inputController.setTouchMove(0, 0, false);
    inputController.state.isDraggingLook = false;
    if (joyBaseRef.current) joyBaseRef.current.style.opacity = '0';
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
  }, []);

  useEffect(() => {
    joyState.current.maxRadius = 48 * touchSize;
  }, [touchSize]);

  useEffect(() => {
    if (!enabled) {
      resetAllTouches();
      return;
    }
    const onVisibilityOrBlur = () => {
      if (document.visibilityState === 'hidden' || !document.hasFocus()) {
        resetAllTouches();
      }
    };
    window.addEventListener('blur', resetAllTouches);
    document.addEventListener('visibilitychange', onVisibilityOrBlur);
    return () => {
      window.removeEventListener('blur', resetAllTouches);
      document.removeEventListener('visibilitychange', onVisibilityOrBlur);
      resetAllTouches();
    };
  }, [enabled, resetAllTouches]);

  if (!enabled) return null;

  const sizeScale = isPortrait ? Math.min(touchSize, 1.1) : touchSize;
  const baseDiameter = Math.round(108 * sizeScale);
  const knobDiameter = Math.round(42 * sizeScale);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyState.current.pointerId !== null) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    joyState.current.pointerId = e.pointerId;
    joyState.current.originX = e.clientX;
    joyState.current.originY = e.clientY;
    inputController.setTouchMove(0, 0, true);

    if (joyBaseRef.current) {
      joyBaseRef.current.style.transform = `translate3d(${e.clientX - baseDiameter / 2}px, ${e.clientY - baseDiameter / 2}px, 0)`;
      joyBaseRef.current.style.opacity = String(touchOpacity);
    }
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyState.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - joyState.current.originX;
    const dy = e.clientY - joyState.current.originY;
    const maxR = joyState.current.maxRadius;
    const rawDist = Math.hypot(dx, dy);
    const clampedDist = Math.min(maxR, rawDist);
    const angle = rawDist > 0.001 ? Math.atan2(dy, dx) : 0;
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;

    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
    }

    const norm = rawDist / maxR;
    if (norm < DEAD_ZONE) {
      inputController.setTouchMove(0, 0, true);
    } else {
      const scaled = Math.min(1, (norm - DEAD_ZONE) / (1 - DEAD_ZONE));
      // forward is negative screen dy -> positive moveY
      inputController.setTouchMove(
        Math.cos(angle) * scaled,
        -Math.sin(angle) * scaled,
        true
      );
    }
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyState.current.pointerId !== e.pointerId) return;
    joyState.current.pointerId = null;
    inputController.setTouchMove(0, 0, false);
    if (joyBaseRef.current) {
      joyBaseRef.current.style.opacity = '0';
    }
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const computePinchDist = (): number | null => {
    if (lookPointers.current.size < 2) return null;
    const pts = Array.from(lookPointers.current.values()) as Array<{ x: number; y: number }>;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    lookPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    prevPinchDist.current = computePinchDist();
    inputController.state.isDraggingLook = true;

    if (lookPointers.current.size === 1) {
      tapCandidateRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTime: performance.now(),
      };
    } else {
      tapCandidateRef.current = null;
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lookPointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    lookPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const tap = tapCandidateRef.current;
    if (tap && tap.pointerId === e.pointerId) {
      if (Math.hypot(e.clientX - tap.startX, e.clientY - tap.startY) > TAP_MAX_MOVE_PX) {
        tapCandidateRef.current = null;
      }
    }

    if (lookPointers.current.size >= 2) {
      const dist = computePinchDist();
      if (dist !== null && prevPinchDist.current !== null) {
        const diff = prevPinchDist.current - dist; // pinch in = zoom out (+)
        inputController.addZoomDelta(diff * 0.045);
      }
      prevPinchDist.current = dist;
    } else {
      inputController.addLookDelta(dx, dy, 'touch');
    }
  };

  const finishLookPointer = (e: React.PointerEvent<HTMLDivElement>, allowTap: boolean) => {
    const tap = tapCandidateRef.current;
    if (allowTap && tap && tap.pointerId === e.pointerId) {
      const elapsed = performance.now() - tap.startTime;
      const moved = Math.hypot(e.clientX - tap.startX, e.clientY - tap.startY);
      if (elapsed <= TAP_MAX_DURATION_MS && moved <= TAP_MAX_MOVE_PX) {
        onTapCanvas?.(e.clientX, e.clientY);
      }
    }
    if (tap && tap.pointerId === e.pointerId) {
      tapCandidateRef.current = null;
    }

    lookPointers.current.delete(e.pointerId);
    prevPinchDist.current = computePinchDist();
    if (lookPointers.current.size === 0) {
      inputController.state.isDraggingLook = false;
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const showActionBtn = Boolean(prompt && prompt.actionId !== 'none');
  const joyWidthCls = isPortrait ? 'w-[42%]' : 'w-[40%]';
  const lookWidthCls = isPortrait ? 'w-[58%]' : 'w-[60%]';
  const anchorBottomCls = hasActiveExperience
    ? isShortLandscape
      ? 'bottom-20'
      : 'bottom-28 sm:bottom-32'
    : isShortLandscape
      ? 'bottom-4'
      : 'bottom-7 sm:bottom-8';

  return (
    <div className="fixed inset-0 z-15 pointer-events-none select-none">
      {/* Movement floating joystick zone */}
      <div
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        aria-label="Movement joystick zone"
        className={`fixed top-16 bottom-0 ${joyWidthCls} pointer-events-auto touch-none ${
          leftHanded ? 'right-0' : 'left-0'
        }`}
      >
        {/* Subtle idle anchor hint ring */}
        <div
          aria-hidden="true"
          style={{
            opacity: touchOpacity * 0.34,
            width: Math.round(72 * sizeScale),
            height: Math.round(72 * sizeScale),
          }}
          className={`absolute ${anchorBottomCls} rounded-full border border-[#f1dfb4]/35 flex items-center justify-center pointer-events-none transition-[bottom] duration-200 ${
            leftHanded ? 'right-4 sm:right-7' : 'left-4 sm:left-7'
          }`}
        >
          <span className="w-3 h-3 rounded-full bg-[#f1dfb4]/40" />
        </div>
      </div>

      {/* Camera look, tap selection & 2-finger pinch zoom zone */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={(e) => finishLookPointer(e, true)}
        onPointerCancel={(e) => finishLookPointer(e, false)}
        aria-label="Camera look zone"
        className={`fixed top-16 bottom-0 ${lookWidthCls} pointer-events-auto touch-none ${
          leftHanded ? 'left-0' : 'right-0'
        }`}
      />

      {/* Dynamic floating joystick visual (moved via transform3d refs) */}
      <div
        ref={joyBaseRef}
        aria-hidden="true"
        style={{
          width: baseDiameter,
          height: baseDiameter,
          opacity: 0,
          transition: 'opacity 140ms ease',
        }}
        className="fixed top-0 left-0 rounded-full border border-[#f1dfb4]/55 bg-[#1b1033]/45 flex items-center justify-center pointer-events-none will-change-transform"
      >
        <div
          ref={joyKnobRef}
          style={{ width: knobDiameter, height: knobDiameter }}
          className="rounded-full bg-[#f1dfb4]/85 border border-[#ffffff]/60 shadow-[0_0_16px_rgba(241,223,180,0.45)] will-change-transform"
        />
      </div>

      {/* Contextual action button cluster — lifts automatically above ExperienceHUD dock */}
      {showActionBtn && prompt && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{ opacity: Math.min(0.96, touchOpacity + 0.25) }}
          className={`fixed ${anchorBottomCls} z-25 pointer-events-auto flex items-end gap-2 sm:gap-2.5 transition-[bottom] duration-200 ${
            leftHanded ? 'left-4 sm:left-7 l1-safe-left flex-row-reverse' : 'right-4 sm:right-7 l1-safe-right'
          }`}
        >
          {prompt.cameraModeLabel && (
            <button
              type="button"
              onClick={() => onPromptAction?.('toggle_camera')}
              aria-label={`Switch camera angle (${prompt.cameraModeLabel})`}
              className="w-[46px] h-[46px] sm:w-[48px] sm:h-[48px] rounded-full l1-btn-secondary flex flex-col items-center justify-center text-[9px] shadow-lg touch-manipulation"
            >
              <Camera className="w-4 h-4 text-[#f1dfb4]" />
            </button>
          )}

          {prompt.secondaryLabel && (
            <button
              type="button"
              onClick={() =>
                onPromptAction?.(
                  prompt.actionId === 'memory_primary'
                    ? 'memory_secondary'
                    : 'experience_secondary'
                )
              }
              aria-label={prompt.secondaryLabel}
              className="w-[52px] h-[52px] sm:w-[54px] sm:h-[54px] rounded-full l1-btn-secondary flex flex-col items-center justify-center gap-0.5 text-[9px] leading-tight px-1 shadow-lg touch-manipulation"
            >
              <Wand2 className="w-4 h-4 text-[#e3b29c]" />
              <span className="truncate max-w-[44px]">{prompt.secondaryLabel.split(' ')[0]}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onPromptAction?.(prompt.actionId)}
            aria-label={prompt.label}
            className="w-[66px] h-[66px] sm:w-[72px] sm:h-[72px] rounded-full l1-btn-primary flex flex-col items-center justify-center gap-0.5 text-[10px] leading-tight px-1 shadow-xl touch-manipulation"
          >
            <Sparkles className="w-5 h-5" />
            <span className="truncate max-w-[58px]">{prompt.label.split(' ')[0]}</span>
          </button>
        </div>
      )}
    </div>
  );
};
