import React from 'react';
import { Settings, User } from 'lucide-react';
import { L1Button } from '../ui/primitives';

interface TitleScreenProps {
  onPlay: () => void;
  onOpenAvatar: () => void;
  onOpenSettings: () => void;
  isIosSafari?: boolean;
  isStandalone?: boolean;
  isSmallPhone?: boolean;
  isShortLandscape?: boolean;
  reducedMotion?: boolean;
}

/**
 * Floating cinematic title screen over the live animated Level 1 asteroid vista.
 * Keeps the upper/right sky clear for the Moon, Earth, gas giant, and astronaut silhouette.
 */
export const TitleScreen: React.FC<TitleScreenProps> = ({
  onPlay,
  onOpenAvatar,
  onOpenSettings,
  isIosSafari = false,
  isStandalone = false,
  isSmallPhone = false,
  isShortLandscape = false,
  reducedMotion = false,
}) => {
  const compact = isSmallPhone || isShortLandscape;

  return (
    <div
      className={`fixed inset-0 z-30 flex flex-col justify-between overflow-y-auto l1-scroll-y pointer-events-none l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right ${
        isShortLandscape ? 'p-4 sm:p-6' : isSmallPhone ? 'p-5' : 'p-6 sm:p-14'
      }`}
      style={{
        background:
          'radial-gradient(circle at 72% 38%, rgba(11,10,31,0) 0%, rgba(11,10,31,0.38) 65%, rgba(11,10,31,0.72) 100%)',
      }}
    >
      {/* Subtle top-left dedication/context line (plain inline text, no pill) */}
      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.26em] text-[#f1dfb4]/78 shrink-0">
        <span>Moon Operation · 2026</span>
      </div>

      {/* Main title & actions anchored bottom-left so hero Moon & asteroid breathe */}
      <div
        className={`max-w-xl pointer-events-auto l1-panel-in shrink-0 ${
          isShortLandscape ? 'mb-0 mt-3' : isSmallPhone ? 'mb-2 mt-6' : 'mb-6'
        }`}
      >
        <h1
          className={`font-display font-medium tracking-[-0.01em] text-[#f3eef8] leading-[0.98] ${
            isShortLandscape
              ? 'text-3xl sm:text-4xl'
              : isSmallPhone
                ? 'text-4xl sm:text-5xl'
                : 'text-5xl sm:text-7xl'
          }`}
          style={{ textShadow: '0 8px 36px rgba(11, 10, 31, 0.72)' }}
        >
          Asteroid of <span className="italic text-[#f1dfb4]">Echoes</span>
        </h1>

        <p
          className={`text-[#f3eef8]/78 font-light max-w-md leading-relaxed ${
            compact ? 'text-xs sm:text-sm mt-2' : 'text-sm sm:text-base mt-4'
          }`}
        >
          Seven scattered musical fragments drifting between Earth and the Moon.
        </p>

        <div className={`flex flex-wrap items-center gap-2.5 sm:gap-3 ${compact ? 'mt-4' : 'mt-7'}`}>
          <L1Button
            variant="primary"
            size={compact ? 'md' : 'lg'}
            sparkOnClick
            reducedMotion={reducedMotion}
            onClick={onPlay}
            className="min-w-[136px] sm:min-w-[148px]"
          >
            Play
          </L1Button>

          <L1Button
            variant="secondary"
            size={compact ? 'md' : 'lg'}
            onClick={onOpenAvatar}
          >
            <User className="w-4 h-4 text-[#e3b29c]" />
            Avatar
          </L1Button>

          <L1Button
            variant="secondary"
            size={compact ? 'md' : 'lg'}
            onClick={onOpenSettings}
          >
            <Settings className="w-4 h-4 text-[#b9a7e6]" />
            Settings
          </L1Button>
        </div>

        {/* Subtle graceful iOS Safari hint (cannot lock orientation or fullscreen in browser chrome) */}
        {isIosSafari && !isStandalone && (
          <p className="mt-2.5 text-[11px] text-[#f3eef8]/52">
            Tip: Add to Home Screen from Safari for a full-screen view.
          </p>
        )}
      </div>
    </div>
  );
};
