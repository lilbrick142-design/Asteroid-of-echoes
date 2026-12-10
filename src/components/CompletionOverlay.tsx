import React from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { SONGS_DATA } from '../data/songs';
import { ConstellationProgress } from './ConstellationProgress';
import { L1Button } from '../ui/primitives';

interface CompletionOverlayProps {
  onContinue: () => void;
  onWalkToVerdantHaven: () => void;
  reducedMotion?: boolean;
}

const ALL_SONG_IDS = SONGS_DATA.map((s) => s.id);

export const CompletionOverlay: React.FC<CompletionOverlayProps> = ({
  onContinue,
  onWalkToVerdantHaven,
  reducedMotion = false,
}) => {
  return (
    <div className="fixed inset-0 z-25 pointer-events-none flex flex-col items-center justify-end p-3 sm:p-10 l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right">
      <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto l1-scroll-y l1-glass-strong l1-panel-in rounded-2xl p-5 sm:p-8 text-center relative pointer-events-auto">
        <div
          aria-hidden="true"
          className="l1-signal-sweep absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#f1dfb4] to-transparent"
        />

        <div className="flex justify-center mb-3">
          <ConstellationProgress collectedIds={ALL_SONG_IDS} size="lg" />
        </div>

        <div className="text-[11px] uppercase tracking-[0.22em] text-[#e3b29c] mb-1">
          Level 1 Complete · 7 / 7 Recovered
        </div>

        <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#f3eef8] mb-3">
          The Verdant Haven Awaits
        </h2>

        <div className="l1-hairline mb-4" />

        <div className="space-y-1.5 text-sm sm:text-base mb-6">
          <p className="font-display italic text-xl text-[#f1dfb4]">
            &ldquo;All seven musical memories recovered.&rdquo;
          </p>
          <p className="text-[#f3eef8]/78 text-sm">
            &ldquo;A celestial staircase has formed across space toward a second asteroid.&rdquo;
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <L1Button
            variant="primary"
            size="lg"
            sparkOnClick
            reducedMotion={reducedMotion}
            onClick={onWalkToVerdantHaven}
            id="walk-to-verdant-haven-button"
          >
            <span>Cross Celestial Staircase</span>
            <ArrowRight className="w-4 h-4" />
          </L1Button>

          <L1Button
            variant="secondary"
            size="lg"
            onClick={onContinue}
            id="continue-mission-button"
          >
            <span>Mission Summary</span>
            <Sparkles className="w-4 h-4 text-[#f1dfb4]" />
          </L1Button>
        </div>
      </div>
    </div>
  );
};
