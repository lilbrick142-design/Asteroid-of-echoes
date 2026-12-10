import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';

interface SignalLogProps {
  lines: ReadonlyArray<string>;
  senderLabel?: string;
  autoAdvance?: boolean;
  reducedMotion?: boolean;
  isSmallPhone?: boolean;
  isShortLandscape?: boolean;
  skipLabel?: string;
  finalCtaLabel?: string;
  onComplete: () => void;
  onLineAdvance?: (index: number) => void;
}

const WORD_STAGGER_MS = 40;

/**
 * Moonlit Correspondence transmission log.
 * Uses CSS word-by-word stagger (1 React update per line — zero per-character intervals).
 * Tap/Click/Space/Enter completes the active line instantly or advances to the next.
 * Esc or the Skip button skips the entire transmission cleanly.
 */
export const SignalLog: React.FC<SignalLogProps> = ({
  lines,
  senderLabel = 'Lunar Transmission',
  autoAdvance = false,
  reducedMotion = false,
  isSmallPhone = false,
  isShortLandscape = false,
  skipLabel = 'Skip transmission',
  finalCtaLabel = 'Continue',
  onComplete,
  onLineAdvance,
}) => {
  const [lineIndex, setLineIndex] = useState(0);
  const [instantLine, setInstantLine] = useState(reducedMotion);
  const [lineReady, setLineReady] = useState(reducedMotion);

  const currentText = lines[lineIndex] ?? '';
  const words = useMemo(() => currentText.split(' '), [currentText]);
  const isLast = lineIndex >= lines.length - 1;

  // Mark line fully revealed once the final word's stagger finishes
  useEffect(() => {
    onLineAdvance?.(lineIndex);
    if (reducedMotion || instantLine) {
      setLineReady(true);
      return;
    }
    setLineReady(false);
    const totalMs = Math.max(180, words.length * WORD_STAGGER_MS + 240);
    const t = window.setTimeout(() => setLineReady(true), totalMs);
    return () => window.clearTimeout(t);
  }, [lineIndex, words.length, reducedMotion, instantLine, onLineAdvance]);

  // Optional gentle auto-advance once a line has finished revealing
  useEffect(() => {
    if (!autoAdvance || !lineReady) return;
    const waitMs = Math.min(3400, 1500 + words.length * 140);
    const t = window.setTimeout(() => {
      if (isLast) {
        onComplete();
      } else {
        setInstantLine(reducedMotion);
        setLineIndex((i) => i + 1);
      }
    }, waitMs);
    return () => window.clearTimeout(t);
  }, [autoAdvance, lineReady, isLast, words.length, onComplete, reducedMotion]);

  const handleAdvance = useCallback(() => {
    if (!lineReady && !reducedMotion) {
      setInstantLine(true);
      setLineReady(true);
      return;
    }
    if (isLast) {
      onComplete();
      return;
    }
    setInstantLine(reducedMotion);
    setLineIndex((prev) => Math.min(lines.length - 1, prev + 1));
  }, [lineReady, reducedMotion, isLast, onComplete, lines.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onComplete();
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleAdvance, onComplete]);

  const isGreetingHighlight =
    currentText.includes('Vanshikha') || currentText === 'Welcome, dear.';

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col justify-end items-center pointer-events-auto l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right ${
        isShortLandscape ? 'p-3' : isSmallPhone ? 'p-3.5' : 'p-6 sm:p-10'
      }`}
      style={{
        background:
          'linear-gradient(180deg, rgba(11,10,31,0.18) 0%, rgba(11,10,31,0.34) 55%, rgba(11,10,31,0.78) 100%)',
      }}
      onClick={handleAdvance}
    >
      {/* Top-right unobtrusive Skip button */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-4 l1-safe-top l1-safe-right z-50">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onComplete();
          }}
          className="min-h-[44px] px-4 py-2 rounded-lg text-xs uppercase tracking-[0.14em] text-[#f3eef8]/75 hover:text-[#f1dfb4] bg-[#160e2a]/65 border border-[#f1dfb4]/22 transition-colors cursor-pointer touch-manipulation"
        >
          {skipLabel}
        </button>
      </div>

      {/* Main Moonlit Correspondence card */}
      <div
        role="region"
        aria-label={senderLabel}
        onClick={(e) => {
          e.stopPropagation();
          handleAdvance();
        }}
        className={`relative overflow-y-auto l1-scroll-y l1-glass-strong rounded-2xl w-full cursor-pointer select-none ${
          isShortLandscape
            ? 'max-w-xl max-h-[68dvh] px-5 py-4'
            : isSmallPhone
              ? 'max-w-lg max-h-[68dvh] px-5 py-4 mb-2'
              : 'max-w-2xl max-h-[75dvh] px-7 sm:px-9 py-6 sm:py-8 mb-4'
        }`}
      >
        {/* Top-edge signal sweep line on each new transmission line */}
        <div
          key={`sweep-${lineIndex}`}
          aria-hidden="true"
          className="l1-signal-sweep absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#7fd6dc] to-transparent pointer-events-none"
        />

        {/* Header with subtle incoming-signal star + 3 concentric arcs SVG glyph */}
        <div className="flex items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-2.5 text-[#7fd6dc]">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M10 6.2 L11 9 L13.8 10 L11 11 L10 13.8 L9 11 L6.2 10 L9 9 Z"
                fill="#7fd6dc"
              />
              <path
                d="M6.2 5.4 A 5.6 5.6 0 0 1 13.8 5.4"
                stroke="#7fd6dc"
                strokeWidth="1.1"
                strokeLinecap="round"
                className="l1-signal-arc"
              />
              <path
                d="M3.8 3.6 A 8.8 8.8 0 0 1 16.2 3.6"
                stroke="#7fd6dc"
                strokeWidth="0.9"
                strokeOpacity="0.65"
                strokeLinecap="round"
                className="l1-signal-arc"
                style={{ animationDelay: '0.45s' }}
              />
            </svg>
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#f1dfb4]/80 font-medium">
              {senderLabel}
            </span>
          </div>

          {/* Minimal dot progress indicators (never "Line 3 of 13") */}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {lines.map((_, idx) => (
              <span
                key={idx}
                className={`block rounded-full transition-all duration-300 ${
                  idx === lineIndex
                    ? 'w-4 h-1.5 bg-[#f1dfb4]'
                    : idx < lineIndex
                      ? 'w-1.5 h-1.5 bg-[#e3b29c]/75'
                      : 'w-1.5 h-1.5 bg-[#f3eef8]/20'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="l1-hairline mb-4" />

        {/* Live region with CSS word stagger */}
        <p
          key={`line-${lineIndex}`}
          aria-live="polite"
          className={`font-display leading-[1.34] tracking-[0.01em] ${
            isSmallPhone ? 'text-xl min-h-[2.8rem]' : 'text-2xl sm:text-[2rem] min-h-[4.2rem]'
          } ${isGreetingHighlight ? 'italic text-[#f1dfb4]' : 'text-[#f3eef8]'}`}
        >
          {words.map((word, wIdx) => (
            <React.Fragment key={`${lineIndex}-${wIdx}`}>
              <span
                className={instantLine || reducedMotion ? 'l1-word-instant' : 'l1-word'}
                style={
                  instantLine || reducedMotion
                    ? undefined
                    : ({ '--w-delay': `${wIdx * WORD_STAGGER_MS}ms` } as React.CSSProperties)
                }
              >
                {word}
              </span>
              {wIdx < words.length - 1 ? ' ' : ''}
            </React.Fragment>
          ))}
        </p>

        {/* Footer prompt */}
        <div className="mt-4 flex items-center justify-between text-xs text-[#f3eef8]/55">
          <span>
            {lineReady
              ? isLast
                ? 'End of message'
                : 'Tap or press Space'
              : 'Receiving…'}
          </span>
          <span className="inline-flex items-center gap-1 uppercase tracking-[0.14em] text-[#e3b29c] font-medium">
            {isLast ? finalCtaLabel : 'Next'}
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
};
