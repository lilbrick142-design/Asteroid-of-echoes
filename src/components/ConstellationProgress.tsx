import React from 'react';
import { SONGS_DATA } from '../data/songs';

// 7 stars arranged along a graceful crescent arc (viewBox 0 0 128 38)
const STAR_POINTS: ReadonlyArray<{ x: number; y: number; songId: number }> = [
  { x: 12, y: 26, songId: 2 },
  { x: 30, y: 15, songId: 4 },
  { x: 48, y: 9, songId: 6 },
  { x: 64, y: 7, songId: 1 },
  { x: 80, y: 9, songId: 7 },
  { x: 98, y: 15, songId: 5 },
  { x: 116, y: 26, songId: 3 },
];

interface ConstellationProgressProps {
  collectedIds: number[];
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Seven-star crescent constellation progress emblem.
 * Each star takes its song's accent hue once collected; champagne hairlines connect adjacent
 * recovered stars, and collecting all 7 closes the luminous rose-gold crescent arc.
 */
export const ConstellationProgress: React.FC<ConstellationProgressProps> = ({
  collectedIds,
  size = 'md',
  className = '',
}) => {
  const idSet = new Set(collectedIds);
  const allComplete = collectedIds.length >= 7;

  const dims =
    size === 'sm'
      ? { w: 94, h: 28 }
      : size === 'lg'
        ? { w: 184, h: 54 }
        : { w: 124, h: 36 };

  return (
    <svg
      width={dims.w}
      height={dims.h}
      viewBox="0 0 128 38"
      fill="none"
      role="img"
      aria-label={`${collectedIds.length} of 7 constellation fragments recovered`}
      className={className}
    >
      {/* Subtle unlit guide crescent */}
      <path
        d="M 12 26 Q 64 -2 116 26"
        stroke="rgba(241, 223, 180, 0.16)"
        strokeWidth="0.8"
        strokeDasharray="2 3"
      />

      {/* Closing lower rose-gold arc when all 7 fragments are recovered */}
      {allComplete && (
        <path
          d="M 12 26 Q 64 41 116 26"
          stroke="#e3b29c"
          strokeWidth="1.2"
          strokeOpacity="0.82"
          className="l1-constellation-line"
        />
      )}

      {/* Champagne hairlines between adjacent recovered stars */}
      {STAR_POINTS.slice(0, -1).map((a, idx) => {
        const b = STAR_POINTS[idx + 1];
        const lit = idSet.has(a.songId) && idSet.has(b.songId);
        if (!lit) return null;
        return (
          <line
            key={`${a.songId}-${b.songId}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="#f1dfb4"
            strokeWidth="1.05"
            strokeOpacity="0.72"
            className="l1-constellation-line"
          />
        );
      })}

      {/* 7 individual stars */}
      {STAR_POINTS.map((pt) => {
        const song = SONGS_DATA.find((s) => s.id === pt.songId);
        const lit = idSet.has(pt.songId);
        const color = song?.accentColor || song?.color || '#f1dfb4';
        const r = lit ? 3.9 : 2.1;
        return (
          <g key={pt.songId}>
            {lit && (
              <circle cx={pt.x} cy={pt.y} r="6.8" fill={color} fillOpacity="0.22" />
            )}
            {lit ? (
              <path
                d={`M ${pt.x} ${pt.y - r * 1.35} L ${pt.x + r * 0.42} ${pt.y - r * 0.42} L ${pt.x + r * 1.35} ${pt.y} L ${pt.x + r * 0.42} ${pt.y + r * 0.42} L ${pt.x} ${pt.y + r * 1.35} L ${pt.x - r * 0.42} ${pt.y + r * 0.42} L ${pt.x - r * 1.35} ${pt.y} L ${pt.x - r * 0.42} ${pt.y - r * 0.42} Z`}
                fill={color}
              />
            ) : (
              <circle
                cx={pt.x}
                cy={pt.y}
                r={r}
                fill="rgba(185, 167, 230, 0.25)"
                stroke="rgba(241, 223, 180, 0.42)"
                strokeWidth="0.7"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
};

interface MoonPhaseGlyphProps {
  collectedCount: number;
  totalCount?: number;
  size?: number;
}

/**
 * Compact 7-step waxing moon phase indicator used as a subtle accent on headers & compact views.
 */
export const MoonPhaseGlyph: React.FC<MoonPhaseGlyphProps> = ({
  collectedCount,
  totalCount = 7,
  size = 20,
}) => {
  const ratio = Math.max(0, Math.min(1, collectedCount / Math.max(1, totalCount)));
  const maskOffset = -size * (1 - ratio);
  const clipId = `moon-clip-${collectedCount}-${size}`;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <circle cx={size / 2} cy={size / 2} r={size * 0.42} />
        </clipPath>
      </defs>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={size * 0.42}
        fill="rgba(27, 16, 51, 0.7)"
        stroke="rgba(241, 223, 180, 0.55)"
        strokeWidth="1"
      />
      <g clipPath={`url(#${clipId})`}>
        <circle
          cx={size / 2 + maskOffset * 0.85}
          cy={size / 2}
          r={size * 0.44}
          fill={ratio >= 1 ? '#f1dfb4' : '#e3b29c'}
          fillOpacity={ratio === 0 ? 0 : 0.92}
        />
      </g>
    </svg>
  );
};
