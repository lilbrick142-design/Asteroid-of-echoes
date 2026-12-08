import React, { useEffect, useRef } from 'react';
import { Camera, Sparkles, Wand2 } from 'lucide-react';
import { ContextualPromptInfo } from '../types';
import { inputController } from '../services/inputController';

interface TouchControlsProps {
  enabled: boolean;
  touchSize: number; // 0.8 - 1.3
  touchOpacity: number; // 0.3 - 0.9
  leftHanded: boolean;
  prompt?: ContextualPromptInfo | null;
  onPromptAction?: (actionId: ContextualPromptInfo['actionId']) => void;
}

const DEAD_ZONE = 0.12;

/**
 * Multi-touch landscape controls for Level 1.
 * - Floating joystick in the movement 40% zone (left by default, right when leftHanded).
 * - Camera look + 2-finger pinch zoom in the remaining 60% zone.
 * - Writes directly to `inputController` and updates ring/knob DOM transforms via refs
 *   so there are ZERO React state re-renders during drag.
 * - Renders a contextual 72px action button only when a valid prompt exists.
 */
export const TouchControls: React.FC<TouchControlsProps> = ({
  enabled,
  touchSize,
  touchOpacity,
  leftHanded,
  prompt = null,
  onPromptAction,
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

  useEffect(() => {
    joyState.current.maxRadius = 48 * touchSize;
  }, [touchSize]);

  useEffect(() => {
    if (!enabled) {
      joyState.current.pointerId = null;
      lookPointers.current.clear();
      prevPinchDist.current = null;
      inputController.setTouchMove(0, 0, false);
      if (joyBaseRef.current) joyBaseRef.current.style.opacity = '0';
    }
    return () => {
      inputController.setTouchMove(0, 0, false);
    };
  }, [enabled]);

  if (!enabled) return null;

  const baseDiameter = Math.round(112 * touchSize);
  const knobDiameter = Math.round(44 * touchSize);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyState.current.pointerId !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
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
  };

  const computePinchDist = (): number | null => {
    if (lookPointers.current.size < 2) return null;
    const pts = Array.from(lookPointers.current.values()) as Array<{ x: number; y: number }>;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    prevPinchDist.current = computePinchDist();
    inputController.state.isDraggingLook = true;
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lookPointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    lookPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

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

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointers.current.delete(e.pointerId);
    prevPinchDist.current = computePinchDist();
    if (lookPointers.current.size === 0) {
      inputController.state.isDraggingLook = false;
    }
  };

  const showActionBtn = Boolean(prompt && prompt.actionId !== 'none');

  return (
    <div className="fixed inset-0 z-15 pointer-events-none select-none">
      {/* Movement floating joystick zone (40% width) */}
      <div
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        aria-label="Movement joystick zone"
        className={`fixed top-16 bottom-0 w-[40%] pointer-events-auto touch-none ${
          leftHanded ? 'right-0' : 'left-0'
        }`}
      >
        {/* Subtle idle anchor hint ring */}
        <div
          aria-hidden="true"
          style={{
            opacity: touchOpacity * 0.34,
            width: Math.round(76 * touchSize),
            height: Math.round(76 * touchSize),
          }}
          className={`absolute bottom-7 rounded-full border border-[#f1dfb4]/35 flex items-center justify-center pointer-events-none ${
            leftHanded ? 'right-7' : 'left-7'
          }`}
        >
          <span className="w-3 h-3 rounded-full bg-[#f1dfb4]/40" />
        </div>
      </div>

      {/* Camera look & pinch zoom zone (60% width) */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        aria-label="Camera look zone"
        className={`fixed top-16 bottom-0 w-[60%] pointer-events-auto touch-none ${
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

      {/* Contextual action button cluster — shown ONLY when an interactive prompt exists */}
      {showActionBtn && prompt && (
        <div
          style={{ opacity: Math.min(0.96, touchOpacity + 0.25) }}
          className={`fixed bottom-8 z-25 pointer-events-auto flex items-end gap-2.5 ${
            leftHanded ? 'left-7 l1-safe-left flex-row-reverse' : 'right-7 l1-safe-right'
          }`}
        >
          {prompt.cameraModeLabel && (
            <button
              type="button"
              onClick={() => onPromptAction?.('toggle_camera')}
              aria-label={`Switch camera angle (${prompt.cameraModeLabel})`}
              className="w-[48px] h-[48px] rounded-full l1-btn-secondary flex flex-col items-center justify-center text-[9px] shadow-lg"
            >
              <Camera className="w-4 h-4 text-[#f1dfb4]" />
            </button>
          )}

          {prompt.secondaryLabel && (
            <button
              type="button"
              onClick={() => onPromptAction?.('experience_secondary')}
              aria-label={prompt.secondaryLabel}
              className="w-[54px] h-[54px] rounded-full l1-btn-secondary flex flex-col items-center justify-center gap-0.5 text-[9px] leading-tight px-1 shadow-lg"
            >
              <Wand2 className="w-4 h-4 text-[#e3b29c]" />
              <span className="truncate max-w-[44px]">{prompt.secondaryLabel.split(' ')[0]}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onPromptAction?.(prompt.actionId)}
            aria-label={prompt.label}
            className="w-[72px] h-[72px] rounded-full l1-btn-primary flex flex-col items-center justify-center gap-0.5 text-[10px] leading-tight px-1 shadow-xl"
          >
            <Sparkles className="w-5 h-5" />
            <span className="truncate max-w-[62px]">{prompt.label.split(' ')[0]}</span>
          </button>
        </div>
      )}
    </div>
  );
};
