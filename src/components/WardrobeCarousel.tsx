import React, { useEffect, useRef } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';

export interface OrnamentGlyphProps {
  glyph: string;
  size?: number;
  className?: string;
}

/**
 * Crisp vector glyphs for the 21 hair clips, ornaments, and special accessories,
 * inspired by the minimalist champagne-gold & moon-pearl iconography of the console.
 */
export const OrnamentGlyph: React.FC<OrnamentGlyphProps> = ({
  glyph,
  size = 24,
  className = '',
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    className,
    'aria-hidden': true as const,
  };

  switch (glyph) {
    case 'none':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.5 2.5" opacity="0.65" />
          <line x1="7.5" y1="16.5" x2="16.5" y2="7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case 'crescent':
      return (
        <svg {...common}>
          <path
            d="M15.8 4.8A7.6 7.6 0 1 0 19.2 15.6 6.1 6.1 0 0 1 15.8 4.8Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'star':
      return (
        <svg {...common}>
          <path
            d="M12 3.8 14.3 9l5.7.5-4.3 3.7 1.3 5.5L12 15.8 7 18.7l1.3-5.5L4 9.5 9.7 9 12 3.8Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'spark4':
      return (
        <svg {...common}>
          <path
            d="M12 3.2c.65 4.8 3.95 8.15 8.8 8.8-4.85.65-8.15 3.95-8.8 8.8-.65-4.85-3.95-8.15-8.8-8.8 4.85-.65 8.15-4 8.8-8.8Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'pearls':
      return (
        <svg {...common}>
          <line x1="4.5" y1="12" x2="19.5" y2="12" stroke="currentColor" strokeWidth="1.3" opacity="0.6" />
          <circle cx="7" cy="12" r="2.3" fill="currentColor" />
          <circle cx="12" cy="12" r="2.8" fill="currentColor" />
          <circle cx="17" cy="12" r="2.3" fill="currentColor" />
        </svg>
      );
    case 'bar':
      return (
        <svg {...common}>
          <rect x="3.5" y="9.5" width="17" height="5" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
          <line x1="7" y1="12" x2="17" y2="12" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
        </svg>
      );
    case 'crystal':
      return (
        <svg {...common}>
          <path
            d="M12 3.5 19 12l-7 8.5L5 12 12 3.5Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path d="M12 7.5 15.2 12 12 16.5 8.8 12 12 7.5Z" stroke="currentColor" strokeWidth="1" opacity="0.55" />
        </svg>
      );
    case 'rose':
      return (
        <svg {...common}>
          <circle cx="12" cy="11.5" r="5.5" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M12 8.2c2 0 3.3 1.4 3.1 3.2-.2 1.6-1.6 2.8-3.3 2.6-1.4-.2-2.4-1.3-2.2-2.6.2-1 1-1.7 2-1.5.7.1 1.2.7 1.1 1.4"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <path d="M8.5 17.5c1.5-.8 2.5-.5 3.5.4 1-.9 2-1.2 3.5-.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'flower':
      return (
        <svg {...common}>
          <circle cx="12" cy="7.2" r="2.7" fill="currentColor" />
          <circle cx="16.5" cy="10.5" r="2.7" fill="currentColor" />
          <circle cx="14.8" cy="15.8" r="2.7" fill="currentColor" />
          <circle cx="9.2" cy="15.8" r="2.7" fill="currentColor" />
          <circle cx="7.5" cy="10.5" r="2.7" fill="currentColor" />
          <circle cx="12" cy="12" r="2.3" fill="#1b182c" />
        </svg>
      );
    case 'comet':
      return (
        <svg {...common}>
          <path d="M4.2 17.6c3.2-1.1 6.2-3.4 9-6.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M6.5 19c2.4-.8 4.4-2.1 6.2-3.9" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" opacity="0.6" />
          <path d="M15.8 4.8 17 7.6l3 .3-2.3 1.9.7 2.9-2.6-1.5-2.6 1.5.7-2.9-2.3-1.9 3-.3 1.2-2.8Z" fill="currentColor" />
        </svg>
      );
    case 'twinstar':
      return (
        <svg {...common}>
          <path d="M9 5.5c.45 2.9 2.3 4.75 5.2 5.2-2.9.45-4.75 2.3-5.2 5.2-.45-2.9-2.3-4.75-5.2-5.2 2.9-.45 4.75-2.3 5.2-5.2Z" fill="currentColor" />
          <path d="M16.8 11.2c.3 1.9 1.45 3.1 3.35 3.4-1.9.3-3.05 1.45-3.35 3.35-.3-1.9-1.45-3.05-3.35-3.35 1.9-.3 3.05-1.5 3.35-3.4Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );
    case 'bow':
      return (
        <svg {...common}>
          <path d="M12 11.5 5.4 7.4c-.9-.5-1.6.1-1.6 1.2v5.8c0 1.1.7 1.7 1.6 1.2L12 11.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M12 11.5 18.6 7.4c.9-.5 1.6.1 1.6 1.2v5.8c0 1.1-.7 1.7-1.6 1.2L12 11.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M11 12.8 8.8 18.8M13 12.8l2.2 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="12" cy="11.5" r="1.7" fill="currentColor" />
        </svg>
      );
    case 'satinbow':
      return (
        <svg {...common}>
          <path d="M12 12C8.4 7.2 4.2 7.5 4.2 12s4.2 4.8 7.8 0Z" fill="currentColor" opacity="0.88" />
          <path d="M12 12c3.6-4.8 7.8-4.5 7.8 0s-4.2 4.8-7.8 0Z" fill="currentColor" opacity="0.88" />
          <circle cx="12" cy="12" r="2.2" fill="#1b182c" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
    case 'florapin':
      return (
        <svg {...common}>
          <line x1="4.5" y1="16.5" x2="18.5" y2="8.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="14.2" cy="10.8" r="2.8" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="9.2" cy="13.8" r="2.2" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="14.2" cy="10.8" r="0.9" fill="currentColor" />
          <circle cx="9.2" cy="13.8" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'pearlpin':
      return (
        <svg {...common}>
          <line x1="5" y1="17" x2="17" y2="7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="16.5" cy="7.5" r="2.6" fill="currentColor" />
          <circle cx="12.8" cy="10.2" r="1.8" fill="currentColor" opacity="0.85" />
          <circle cx="16.8" cy="11.8" r="1.5" fill="currentColor" opacity="0.7" />
        </svg>
      );
    case 'constell':
      return (
        <svg {...common}>
          <path d="M5.5 14.8 11.4 8.8l7.1 3.6" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="5.5" cy="14.8" r="1.8" fill="currentColor" />
          <circle cx="11.4" cy="8.8" r="2.2" fill="currentColor" />
          <circle cx="18.5" cy="12.4" r="1.7" fill="currentColor" />
        </svg>
      );
    case 'comb':
      return (
        <svg {...common}>
          <path d="M5 10c2.2-3 11.8-3 14 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M6.8 10v6.5M10.2 9.4v7.4M13.8 9.4v7.4M17.2 10v6.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
          <circle cx="12" cy="7" r="1.3" fill="currentColor" />
        </svg>
      );
    case 'orbit':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.4" fill="currentColor" />
          <ellipse cx="12" cy="12" rx="8.6" ry="3.2" transform="rotate(-24 12 12)" stroke="currentColor" strokeWidth="1.45" />
        </svg>
      );
    case 'crown':
      return (
        <svg {...common}>
          <path d="M4.8 14.5c2.1-4.8 12.3-4.8 14.4 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="7.2" cy="12" r="1.9" fill="currentColor" />
          <circle cx="12" cy="10.2" r="2.2" fill="currentColor" />
          <circle cx="16.8" cy="12" r="1.9" fill="currentColor" />
          <circle cx="12" cy="10.2" r="0.8" fill="#1b182c" />
        </svg>
      );
    case 'butterfly':
      return (
        <svg {...common}>
          <path d="M12 11.5C9.2 6.2 4.2 6.8 5 11.2c.5 2.4 3.2 3 5.2 2.2-1.8 1-3 3.2-1.4 4.8 1.5 1.4 3.1-.5 3.2-3.2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M12 11.5c2.8-5.3 7.8-4.7 7-.3-.5 2.4-3.2 3-5.2 2.2 1.8 1 3 3.2 1.4 4.8-1.5 1.4-3.1-.5-3.2-3.2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          <line x1="12" y1="7.5" x2="12" y2="17" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'cometcrest':
      return (
        <svg {...common}>
          <path d="M4.5 15.5c3.8-5.2 9.4-7.4 15-6.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M6.2 18.2c3.2-3.8 7.5-5.6 12-5.1" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" opacity="0.65" />
          <path d="M12 4.8c.4 2.4 1.8 3.8 4.2 4.2-2.4.4-3.8 1.8-4.2 4.2-.4-2.4-1.8-3.8-4.2-4.2 2.4-.4 3.8-1.8 4.2-4.2Z" fill="currentColor" />
        </svg>
      );
    case 'moonstar':
      return (
        <svg {...common}>
          <path d="M11.8 5.2a6.4 6.4 0 1 0 3.2 10.6 5.1 5.1 0 0 1-3.2-10.6Z" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
          <path d="M16.8 6.5c.3 1.7 1.3 2.7 3 3-1.7.3-2.7 1.3-3 3-.3-1.7-1.3-2.7-3-3 1.7-.3 2.7-1.3 3-3Z" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path
            d="M12 4.2 14 10l5.8 2-5.8 2-2 5.8L10 14l-5.8-2L10 10l2-5.8Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};

export interface CarouselCardItem<T extends string = string> {
  id: T;
  label: string;
  description?: string;
  badge?: string;
  glyph?: string;
  swatches?: readonly string[];
  disabled?: boolean;
}

interface WardrobeCarouselProps<T extends string> {
  items: readonly CarouselCardItem<T>[];
  selectedId: T;
  onSelect: (id: T) => void;
  ariaLabel: string;
  compact?: boolean;
  equippedIds?: readonly T[];
  cardWidthClass?: string;
}

/**
 * Accessible horizontal browsable item carousel with mouse drag, touch swipe,
 * snap scrolling showing partial neighbouring items, arrow navigation, and ←/→ keyboard cycling.
 */
export function WardrobeCarousel<T extends string>({
  items,
  selectedId,
  onSelect,
  ariaLabel,
  compact = false,
  equippedIds,
  cardWidthClass,
}: WardrobeCarouselProps<T>) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScroll: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScroll: 0, moved: false });

  const selectedIndex = Math.max(
    0,
    items.findIndex((it) => it.id === selectedId)
  );

  useEffect(() => {
    const el = cardRefs.current.get(selectedId);
    const scroller = scrollerRef.current;
    if (!el || !scroller) return;
    const targetLeft = el.offsetLeft - (scroller.clientWidth - el.clientWidth) * 0.5;
    scroller.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    });
  }, [selectedId, items.length]);

  const stepSelection = (dir: -1 | 1) => {
    if (items.length === 0) return;
    const nextIdx = (selectedIndex + dir + items.length) % items.length;
    const candidate = items[nextIdx];
    if (candidate && !candidate.disabled) {
      onSelect(candidate.id);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScroll: scroller.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const dx = e.clientX - st.startX;
    if (Math.abs(dx) > 5) st.moved = true;
    if (st.moved) {
      scroller.scrollLeft = st.startScroll - dx;
    }
  };

  const endDrag = () => {
    dragStateRef.current.active = false;
    window.setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 20);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepSelection(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepSelection(1);
    }
  };

  const widthCls = cardWidthClass ?? (compact ? 'w-[126px]' : 'w-[162px]');

  return (
    <div
      className="relative group"
      role="region"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => stepSelection(-1)}
          aria-label={`Previous ${ariaLabel}`}
          className="shrink-0 w-9 h-9 md:w-7 md:h-7 rounded-full flex items-center justify-center bg-[#1c1f33] hover:bg-[#2a2e47] border border-[#eef0f6]/12 text-[#eef0f6]/75 hover:text-[#f0d698] transition-colors cursor-pointer touch-manipulation"
        >
          <ChevronLeft className="w-4 h-4 md:w-3.5 md:h-3.5" />
        </button>

        <div
          ref={scrollerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
          onPointerCancel={endDrag}
          className="ward-scroll-hide touch-pan-x flex-1 flex items-stretch gap-2 overflow-x-auto snap-x snap-mandatory scroll-px-6 py-1 px-1 cursor-grab active:cursor-grabbing select-none"
        >
          {items.map((item) => {
            const isSelected = item.id === selectedId;
            const isEquippedElsewhere = Boolean(equippedIds?.includes(item.id) && !isSelected);
            return (
              <button
                key={item.id}
                ref={(node) => {
                  if (node) cardRefs.current.set(item.id, node);
                  else cardRefs.current.delete(item.id);
                }}
                type="button"
                disabled={item.disabled}
                aria-pressed={isSelected}
                onClick={() => {
                  if (dragStateRef.current.moved || item.disabled) return;
                  onSelect(item.id);
                }}
                className={`snap-center shrink-0 ${widthCls} rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  compact ? 'px-2.5 py-2 min-h-[68px]' : 'px-3 py-2.5 min-h-[82px]'
                } ${
                  isSelected
                    ? 'bg-[#5a4d7c]/85 border-[#f0d698]/60 text-[#eef0f6] shadow-[0_6px_18px_rgba(12,10,28,0.45)]'
                    : isEquippedElsewhere
                      ? 'bg-[#2c2944] border-[#c3b2eb]/35 text-[#eef0f6]/90 hover:border-[#f0d698]/40'
                      : 'bg-[#222539] border-[#eef0f6]/10 text-[#eef0f6]/80 hover:bg-[#2a2e46] hover:border-[#eef0f6]/24'
                } ${item.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  {item.glyph ? (
                    <span
                      className={`inline-flex items-center justify-center rounded-lg ${
                        compact ? 'w-7 h-7' : 'w-8 h-8'
                      } ${
                        isSelected
                          ? 'bg-[#171528]/45 text-[#f0d698]'
                          : 'bg-[#171a2b]/65 text-[#f0d698]/85'
                      }`}
                    >
                      <OrnamentGlyph glyph={item.glyph} size={compact ? 18 : 20} />
                    </span>
                  ) : item.swatches && item.swatches.length > 0 ? (
                    <div className="flex items-center -space-x-1 pt-0.5">
                      {item.swatches.slice(0, 3).map((hex, i) => (
                        <span
                          key={`${item.id}_sw_${i}`}
                          className="w-4 h-4 rounded-full border border-[#0c0f1b]/80"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f0d698]/60 mt-1.5" />
                  )}

                  {isSelected ? (
                    <span className="inline-flex items-center gap-0.5 text-[9px] uppercase tracking-[0.12em] font-semibold text-[#f0d698]">
                      <Check className="w-2.5 h-2.5" />
                      {compact ? '' : 'On'}
                    </span>
                  ) : item.badge ? (
                    <span className="text-[9px] uppercase tracking-[0.1em] text-[#eef0f6]/50">
                      {item.badge}
                    </span>
                  ) : isEquippedElsewhere ? (
                    <span className="text-[9px] uppercase tracking-[0.1em] text-[#c3b2eb]">
                      Worn
                    </span>
                  ) : null}
                </div>

                <div className="mt-1.5">
                  <div
                    className={`font-medium leading-tight truncate ${
                      compact ? 'text-[11px]' : 'text-[12px]'
                    } ${isSelected ? 'text-[#f8f3e4]' : 'text-[#eef0f6]/92'}`}
                  >
                    {item.label}
                  </div>
                  {!compact && item.description && (
                    <div className="text-[10px] leading-snug text-[#eef0f6]/58 line-clamp-2 mt-0.5">
                      {item.description}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => stepSelection(1)}
          aria-label={`Next ${ariaLabel}`}
          className="shrink-0 w-9 h-9 md:w-7 md:h-7 rounded-full flex items-center justify-center bg-[#1c1f33] hover:bg-[#2a2e47] border border-[#eef0f6]/12 text-[#eef0f6]/75 hover:text-[#f0d698] transition-colors cursor-pointer touch-manipulation"
        >
          <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5" />
        </button>
      </div>
    </div>
  );
}
