import React, { useEffect, useMemo, useRef } from 'react';
import { SongItem } from '../types';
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
  theme?: 'legacy' | 'l1';
  isSmallPhone?: boolean;
  reducedMotion?: boolean;
}

export const AlbumJukeboxModal: React.FC<AlbumJukeboxModalProps> = ({
  collectedIds,
  activeSongId,
  onClose,
  onExperienceSong,
  theme = 'legacy',
  isSmallPhone = false,
  reducedMotion = false,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const coverUrls = useMemo(() => {
    if (theme !== 'l1') return new Map<number, string>();
    const map = new Map<number, string>();
    for (const s of SONGS_DATA) {
      map.set(s.id, TextureGenerator.getAlbumCoverDataUrl(s));
    }
    return map;
  }, [theme]);

  // Esc close + simple focus trap in L1 mode
  useEffect(() => {
    if (theme !== 'l1') return;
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
  }, [theme, onClose]);

  if (theme === 'l1') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Recovered Musical Worlds"
        onClick={onClose}
        className="fixed inset-0 z-55 bg-[#0b0a1f]/78 backdrop-blur-[5px] flex items-center justify-center p-3 sm:p-6 l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right"
      >
        <div
          ref={dialogRef}
          onClick={(e) => e.stopPropagation()}
          className="l1-glass-strong l1-panel-in rounded-2xl max-w-5xl w-full max-h-[88dvh] flex flex-col overflow-hidden"
        >
          {/* Header with Constellation progress */}
          <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 sm:py-5 border-b border-[#f1dfb4]/16">
            <div className="flex items-center gap-4 min-w-0">
              {!isSmallPhone && (
                <ConstellationProgress collectedIds={collectedIds} size="md" className="shrink-0" />
              )}
              <div className="min-w-0">
                <h3 className="font-display text-2xl sm:text-3xl font-medium text-[#f3eef8] leading-tight truncate">
                  Recovered Echoes
                </h3>
                <p className="text-xs text-[#f1dfb4]/78 font-mono tabular-nums mt-0.5">
                  {collectedIds.length} / {SONGS_DATA.length} musical worlds
                </p>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close collection"
              className="w-[44px] h-[44px] rounded-xl inline-flex items-center justify-center text-[#f3eef8]/75 hover:text-[#f1dfb4] border border-[#f1dfb4]/16 hover:border-[#f1dfb4]/45 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mobile landscape snap-scroll carousel vs desktop responsive grid */}
          <div
            className={
              isSmallPhone
                ? 'flex-1 overflow-x-auto overflow-y-hidden flex gap-3.5 px-4 py-4 snap-x snap-mandatory l1-no-scrollbar'
                : 'flex-1 overflow-y-auto p-5 sm:p-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5'
            }
          >
            {SONGS_DATA.map((song) => {
              const isCollected = collectedIds.includes(song.id);
              const isPlayingThis = activeSongId === song.id;
              const coverUrl = coverUrls.get(song.id) || '';

              return (
                <article
                  key={song.id}
                  className={`rounded-xl p-3.5 border flex flex-col justify-between transition-transform duration-200 ${
                    isSmallPhone ? 'w-[225px] shrink-0 snap-center' : ''
                  } ${
                    isCollected
                      ? 'bg-[#1d1236]/82 border-[#e3b29c]/40 hover:-translate-y-[2px]'
                      : 'bg-[#120b24]/60 border-[#f1dfb4]/12 opacity-65'
                  }`}
                  style={
                    isCollected
                      ? { boxShadow: '0 10px 28px rgba(10, 6, 22, 0.45), 0 0 0 1px rgba(241,223,180,0.08)' }
                      : undefined
                  }
                >
                  {/* Cached real album cover art or quiet constellation silhouette */}
                  <div
                    className={`w-full rounded-lg relative overflow-hidden mb-3 border ${
                      isSmallPhone ? 'aspect-[16/10]' : 'aspect-square'
                    } ${isCollected ? 'border-[#e3b29c]/45' : 'border-[#f1dfb4]/12 bg-[#0d091f]'}`}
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
                        <Music className="w-8 h-8 text-[#f3eef8]/90" />
                      </div>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[#b9a7e6]/45 gap-1.5">
                        <Lock className="w-5 h-5" />
                        <span className="text-[11px] uppercase tracking-[0.16em]">Unrecovered</span>
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="font-display text-lg font-medium text-[#f3eef8] truncate leading-tight">
                        {song.title}
                      </h4>
                      <span className="font-mono text-[11px] tabular-nums text-[#f1dfb4]/55 shrink-0">
                        0{song.id}
                      </span>
                    </div>
                    <p className="text-xs text-[#e3b29c]/85 truncate mt-0.5">
                      {song.artist} · {song.experienceTitle}
                    </p>
                    {!isSmallPhone && (
                      <p className="text-xs text-[#f3eef8]/65 line-clamp-2 leading-relaxed mt-1.5">
                        {isCollected ? song.description : song.experienceSubtitle}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#f1dfb4]/12 flex items-center justify-end">
                    {isCollected ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          triggerSparkBurst(
                            rect.left + rect.width / 2,
                            rect.top + rect.height / 2,
                            reducedMotion,
                            song.accentColor || '#f1dfb4'
                          );
                          onExperienceSong(song);
                          onClose();
                        }}
                        disabled={activeSongId !== null && !isPlayingThis}
                        className="l1-btn-primary rounded-lg min-h-[40px] px-4 text-xs uppercase tracking-[0.12em] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer w-full justify-center"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{isPlayingThis ? 'Active World' : 'Enter World'}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] uppercase tracking-[0.14em] text-[#f3eef8]/40 py-2">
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
  }

  // Legacy theme preserved untouched for Level 2
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4 md:p-6 animate-fade-in">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between p-5 md:p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-cyan-300">
              <Music className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-semibold text-slate-100">
                Recovered Musical Worlds
              </h3>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                {collectedIds.length} of {SONGS_DATA.length} memories recovered
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            aria-label="Close collection"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 md:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SONGS_DATA.map((song) => {
            const isCollected = collectedIds.includes(song.id);
            const isPlayingThis = activeSongId === song.id;

            return (
              <div
                key={song.id}
                className={`rounded-xl p-4 border transition-colors flex flex-col justify-between ${
                  isCollected
                    ? 'bg-slate-800/85 border-slate-700 hover:border-slate-500'
                    : 'bg-slate-900/50 border-slate-800/80 opacity-65'
                }`}
              >
                <div
                  className="w-full aspect-[4/3] rounded-lg flex flex-col items-center justify-center relative overflow-hidden mb-3 border border-slate-700/50"
                  style={{
                    background: isCollected
                      ? `linear-gradient(135deg, ${song.color}, ${song.secondaryColor})`
                      : '#141927',
                  }}
                >
                  {isCollected ? (
                    <div className="text-center px-3">
                      <Music className="w-8 h-8 text-white/90 mx-auto mb-1.5" />
                      <p className="text-xs font-medium text-white/95">{song.experienceTitle}</p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center text-slate-500">
                      <Lock className="w-6 h-6 mb-1" />
                      <span className="text-[11px] font-medium">Unrecovered</span>
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-slate-100 truncate">
                    {song.id}. {song.title}
                  </h4>
                  <p className="text-xs text-slate-400 truncate mb-1.5">{song.artist}</p>
                  <p className="text-xs text-slate-400/90 line-clamp-2 leading-relaxed">
                    {isCollected ? song.description : song.experienceSubtitle}
                  </p>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-700/60 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400 truncate">
                    {song.experienceTitle}
                  </span>

                  {isCollected ? (
                    <button
                      onClick={() => {
                        onExperienceSong(song);
                        onClose();
                      }}
                      disabled={activeSongId !== null && !isPlayingThis}
                      className="px-3 py-1.5 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-45 text-slate-950 font-semibold text-xs rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{isPlayingThis ? 'Active' : 'Enter World'}</span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">Locked</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
