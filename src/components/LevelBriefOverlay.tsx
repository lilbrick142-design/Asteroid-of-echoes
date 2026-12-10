import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { TOTAL_SONGS_COUNT } from '../data/songs';
import { ConstellationProgress } from './ConstellationProgress';
import { L1Button } from '../ui/primitives';

interface LevelBriefOverlayProps {
  onDismiss: () => void;
  reducedMotion?: boolean;
  isSmallPhone?: boolean;
  isShortLandscape?: boolean;
}

export const LevelBriefOverlay: React.FC<LevelBriefOverlayProps> = ({
  onDismiss,
  reducedMotion = false,
  isSmallPhone = false,
  isShortLandscape = false,
}) => {
  const [step, setStep] = useState(reducedMotion ? 2 : 0);

  useEffect(() => {
    if (reducedMotion) {
      setStep(2);
      return;
    }
    const timer1 = window.setTimeout(() => setStep(1), 850);
    const timer2 = window.setTimeout(() => setStep(2), 1850);
    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
    };
  }, [reducedMotion]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  const compact = isSmallPhone || isShortLandscape;

  return (
    <div className="fixed inset-0 z-30 pointer-events-auto bg-[#0b0a1f]/58 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-6 l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Level 1 Mission Brief"
        className={`max-w-lg w-full max-h-[90dvh] overflow-y-auto l1-scroll-y l1-glass-strong l1-panel-in rounded-2xl text-center relative ${
          isShortLandscape ? 'px-5 py-4' : isSmallPhone ? 'px-5 py-5' : 'px-8 py-8 sm:px-10 sm:py-9'
        }`}
      >
        <div
          aria-hidden="true"
          className="l1-signal-sweep absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#f1dfb4] to-transparent"
        />

        <div className={`flex justify-center ${isShortLandscape ? 'mb-2' : 'mb-3'}`}>
          <ConstellationProgress collectedIds={[]} size={compact ? 'sm' : 'md'} />
        </div>

        <div className={`text-[11px] uppercase tracking-[0.22em] text-[#e3b29c] ${isShortLandscape ? 'mb-2.5' : 'mb-4'}`}>
          Level 1 · Asteroid of Echoes
        </div>

        <div className={`l1-hairline ${isShortLandscape ? 'mb-3' : 'mb-5'}`} />

        <div className={`space-y-2.5 sm:space-y-3 flex flex-col justify-center ${compact ? 'min-h-[3.5rem]' : 'min-h-[6.5rem]'}`}>
          <p
            className={`font-display italic font-medium text-[#f1dfb4] transition-all duration-500 ${
              compact ? 'text-xl sm:text-2xl' : 'text-3xl'
            } ${step >= 0 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
          >
            &ldquo;Oh hello, Astronomer Vanshikha.&rdquo;
          </p>

          <p
            className={`text-xs sm:text-sm text-[#f3eef8]/84 transition-all duration-500 leading-relaxed ${
              step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
            }`}
          >
            &ldquo;Before the Moon Operation can continue, we need to recover {TOTAL_SONGS_COUNT} drifting musical memories hidden across this asteroid.&rdquo;
          </p>

          <p
            className={`font-display text-base sm:text-xl text-[#e3b29c] transition-all duration-500 ${
              step >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
            }`}
          >
            &ldquo;Find all seven.&rdquo;
          </p>
        </div>

        <div className={compact ? 'mt-4' : 'mt-7'}>
          <L1Button
            variant="primary"
            size={compact ? 'md' : 'lg'}
            sparkOnClick
            reducedMotion={reducedMotion}
            onClick={onDismiss}
          >
            <span>Begin Mission</span>
            <Sparkles className="w-4 h-4" />
          </L1Button>
        </div>
      </div>
    </div>
  );
};
