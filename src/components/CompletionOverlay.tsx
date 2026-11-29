import React from 'react';
import { Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';

interface CompletionOverlayProps {
  onContinue: () => void;
  onWalkToVerdantHaven: () => void;
}

export const CompletionOverlay: React.FC<CompletionOverlayProps> = ({
  onContinue,
  onWalkToVerdantHaven,
}) => {
  return (
    <div className="absolute inset-0 z-20 pointer-events-none flex flex-col items-center justify-end p-6 md:p-12 animate-fade-in">
      <div className="w-full max-w-xl bg-slate-900/95 border border-emerald-400/40 rounded-2xl p-8 shadow-2xl text-center relative overflow-hidden pointer-events-auto">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-400 via-emerald-400 to-teal-300" />

        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-800 border border-emerald-400/50 mb-4 text-emerald-300">
          <CheckCircle2 className="w-6 h-6" />
        </div>

        <div className="text-xs font-medium tracking-wider text-emerald-300 mb-1">
          Level 1 Complete
        </div>

        <h2 className="font-display text-3xl font-semibold text-slate-100 mb-3">
          The Verdant Haven Awaits
        </h2>

        <div className="space-y-1.5 text-slate-200 text-sm md:text-base mb-6">
          <p className="text-cyan-300 font-medium">"All seven musical memories recovered."</p>
          <p className="text-slate-300 text-sm">
            "A celestial staircase has formed across space toward a second asteroid."
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onWalkToVerdantHaven}
            id="walk-to-verdant-haven-button"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-full shadow-lg transition-colors"
          >
            <span>Cross Celestial Staircase</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            onClick={onContinue}
            id="continue-mission-button"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-full shadow-lg transition-colors"
          >
            <span>Mission Summary</span>
            <Sparkles className="w-4 h-4 text-cyan-300" />
          </button>
        </div>
      </div>
    </div>
  );
};
