import React, { useEffect, useMemo, useRef } from 'react';
import { SongItem, UITheme } from '../types';
import { SONGS_DATA } from '../data/songs';
import { Play, Music, Lock, X } from 'lucide-react';
import { TextureGenerator } from './TextureGenerator';
import { ConstellationProgress } from './ConstellationProgress';
import { triggerSparkBurst } from '../ui/primitives';

interface AlbumJukeboxModalProps {
  collectedIds: number[];
  activeSongId: number | null;
  onClose: () => void;
  onExperienceSong: (song: SongItem) => void;
  theme?: UITheme;
  isSmallPhone?: boolean;
  isShortLandscape?: boolean;
  isPortrait?: boolean;
  reducedMotion?: boolean;
}

export const AlbumJukeboxModal: React.FC<AlbumJukeboxModalProps> = ({
  collectedIds,
  activeSongId,
  onClose,
  onExperienceSong,
  theme = 'l1',
  isSmallPhone = false,
  isShortLandscape = false,
  isPortrait = false,
  reducedMotion = false,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const isVerdant = theme === 'verdant';

  const coverUrls = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of SONGS_DATA) {
      map.set(s.id, TextureGenerator.getAlbumCoverDataUrl(s));
    }
    return map;
  }, []);

  // Esc close + simple focus trap
  useEffect(() => {
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const backdropCls = isVerdant
    ? 'bg-[#07100c]/82'
    : 'bg-[#0b0a1f]/78 backdrop-blur-[5px]';
  const shellCls = isVerdant
    ? 'vh-panel-strong vh-panel-in'
    : 'l1-glass-strong l1-panel-in';
  const headerBorderCls = isVerdant
    ? 'border-[#e6d3a7]/18'
    : 'border-[#f1dfb4]/16';
  const titleCls = isVerdant ? 'text-[#f6f1e7]' : 'text-[#f3eef8]';
  const accentCls = isVerdant ? 'text-[#e6d3a7]/82' : 'text-[#f1dfb4]/78';
  const subAccentCls = isVerdant ? 'text-[#9cb5a3]' : 'text-[#e3b29c]/85';
  const mutedCls = isVerdant ? 'text-[#eae2d2]/68' : 'text-[#f3eef8]/65';
  const closeBtnCls = isVerdant
    ? 'text-[#eae2d2]/78 hover:text-[#e6d3a7] border-[#e6d3a7]/22 hover:border-[#e6d3a7]/55'
    : 'text-[#f3eef8]/75 hover:text-[#f1dfb4] border-[#f1dfb4]/16 hover:border-[#f1dfb4]/45';
  const btnPrimaryCls = isVerdant ? 'vh-btn-primary' : 'l1-btn-primary';

  const useHorizontalShelf = isShortLandscape;
  const compactCards = isSmallPhone || isShortLandscape;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recovered Musical Worlds"
      onClick={onClose}
      className={`${isVerdant ? 'theme-verdant' : ''} fixed inset-0 z-55 ${backdropCls} flex items-center justify-center p-3 sm:p-6 l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right`}
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className={`${shellCls} rounded-2xl max-w-5xl w-full max-h-[90dvh] flex flex-col overflow-hidden`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-4 border-b ${headerBorderCls} ${
            isShortLandscape ? 'px-4 py-2.5' : 'px-4 sm:px-7 py-3.5 sm:py-5'
          }`}
        >
          <div className="flex items-center gap-4 min-w-0">
            {!compactCards && !isVerdant && (
              <ConstellationProgress collectedIds={collectedIds} size="md" className="shrink-0" />
            )}
            <div className="min-w-0">
              <h3
                className={`font-display font-medium ${titleCls} leading-tight truncate ${
                  isShortLandscape ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
                }`}
              >
                Recovered Echoes
              </h3>
              <p className={`text-xs ${accentCls} font-mono tabular-nums mt-0.5`}>
                {collectedIds.length} / {SONGS_DATA.length} musical worlds
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close collection"
            className={`w-[44px] h-[44px] rounded-xl inline-flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${closeBtnCls}`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Short landscape snap-scroll shelf vs portrait vertical list vs desktop responsive grid */}
        <div
          className={
            useHorizontalShelf
              ? 'flex-1 overflow-x-auto overflow-y-hidden touch-pan-x flex gap-3 px-4 py-3 snap-x snap-mandatory l1-no-scrollbar'
              : 'flex-1 overflow-y-auto l1-scroll-y p-4 sm:p-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5'
          }
        >
          {SONGS_DATA.map((song) => {
            const isCollected = collectedIds.includes(song.id);
            const isPlayingThis = activeSongId === song.id;
            const coverUrl = coverUrls.get(song.id) || '';

            const cardCls = isVerdant
              ? isCollected
                ? 'bg-[#14231b]/92 border-[#e6d3a7]/32 hover:-translate-y-[2px]'
                : 'bg-[#0e1913]/72 border-[#e6d3a7]/14 opacity-65'
              : isCollected
                ? 'bg-[#1d1236]/82 border-[#e3b29c]/40 hover:-translate-y-[2px]'
                : 'bg-[#120b24]/60 border-[#f1dfb4]/12 opacity-65';

            const coverBorderCls = isVerdant
              ? isCollected
                ? 'border-[#e6d3a7]/38'
                : 'border-[#e6d3a7]/14 bg-[#0b1510]'
              : isCollected
                ? 'border-[#e3b29c]/45'
                : 'border-[#f1dfb4]/12 bg-[#0d091f]';

            return (
              <article
                key={song.id}
                className={`rounded-xl p-3 sm:p-3.5 border flex flex-col justify-between transition-transform duration-200 ${
                  useHorizontalShelf ? 'w-[215px] shrink-0 snap-center' : ''
                } ${cardCls}`}
                style={
                  isCollected && !isVerdant
                    ? {
                        boxShadow:
                          '0 10px 28px rgba(10, 6, 22, 0.45), 0 0 0 1px rgba(241,223,180,0.08)',
                      }
                    : undefined
                }
              >
                {/* Cached real album cover art or quiet locked silhouette */}
                <div
                  className={`w-full rounded-lg relative overflow-hidden mb-2.5 sm:mb-3 border ${
                    useHorizontalShelf || (isPortrait && isSmallPhone)
                      ? 'aspect-[16/9]'
                      : 'aspect-square'
                  } ${coverBorderCls}`}
                >
                  {isCollected && coverUrl ? (
                    <img
                      src={coverUrl}
                      alt={`${song.title} by ${song.artist}`}
                      className="w-full h-full object-cover block"
                    />
                  ) : isCollected ? (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${song.color}, ${song.secondaryColor})`,
                      }}
                    >
                      <Music className="w-8 h-8 text-[#f6f1e7]/90" />
                    </div>
                  ) : (
                    <div
                      className={`w-full h-full flex flex-col items-center justify-center gap-1.5 ${
                        isVerdant ? 'text-[#9cb5a3]/45' : 'text-[#b9a7e6]/45'
                      }`}
                    >
                      <Lock className="w-5 h-5" />
                      <span className="text-[11px] uppercase tracking-[0.16em]">Unrecovered</span>
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className={`font-display text-lg font-medium ${titleCls} truncate leading-tight`}>
                      {song.title}
                    </h4>
                    <span
                      className={`font-mono text-[11px] tabular-nums shrink-0 ${
                        isVerdant ? 'text-[#e6d3a7]/60' : 'text-[#f1dfb4]/55'
                      }`}
                    >
                      0{song.id}
                    </span>
                  </div>
                  <p className={`text-xs ${subAccentCls} truncate mt-0.5`}>
                    {song.artist} · {song.experienceTitle}
                  </p>
                  {!isSmallPhone && (
                    <p className={`text-xs ${mutedCls} line-clamp-2 leading-relaxed mt-1.5`}>
                      {isCollected ? song.description : song.experienceSubtitle}
                    </p>
                  )}
                </div>

                <div
                  className={`mt-3 pt-2.5 border-t flex items-center justify-end ${
                    isVerdant ? 'border-[#e6d3a7]/14' : 'border-[#f1dfb4]/12'
                  }`}
                >
                  {isCollected ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        if (!isVerdant) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          triggerSparkBurst(
                            rect.left + rect.width / 2,
                            rect.top + rect.height / 2,
                            reducedMotion,
                            song.accentColor || '#f1dfb4'
                          );
                        }
                        onExperienceSong(song);
                        onClose();
                      }}
                      disabled={activeSongId !== null && !isPlayingThis}
                      className={`${btnPrimaryCls} rounded-lg min-h-[40px] px-4 text-xs uppercase tracking-[0.12em] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer w-full justify-center`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isPlayingThis ? 'Active World' : 'Enter World'}</span>
                    </button>
                  ) : (
                    <span
                      className={`text-[11px] uppercase tracking-[0.14em] py-2 ${
                        isVerdant ? 'text-[#b9b09f]/55' : 'text-[#f3eef8]/40'
                      }`}
                    >
                      Drifting on asteroid
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};
