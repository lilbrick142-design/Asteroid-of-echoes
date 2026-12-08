import React, { useEffect, useRef, useState } from 'react';
import { ToastMessage } from '../types';

/**
 * Lightweight pooled canvas spark burst for ceremonial Level 1 primary actions
 * ("Begin Mission", "Enter World"). Automatically no-ops when reducedMotion is active.
 */
export function triggerSparkBurst(x: number, y: number, reducedMotion = false, color = '#f1dfb4') {
  if (reducedMotion || typeof document === 'undefined') return;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '90';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }

    const count = 18;
    const sparks = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 55 + Math.random() * 115;
      return {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        r: 1.4 + Math.random() * 2.2,
        c: i % 3 === 0 ? '#e3b29c' : i % 3 === 1 ? color : '#f3eef8',
      };
    });

    const start = performance.now();
    const dur = 520;

    const step = (now: number) => {
      const t = (now - start) / dur;
      if (t >= 1) {
        canvas.remove();
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const dt = 0.016;
      const alpha = Math.pow(1 - t, 1.5);
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.94;
        s.vy *= 0.94;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.c;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (1 - t * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  } catch {
    // ignore burst failure
  }
}

interface L1ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
  sparkOnClick?: boolean;
  reducedMotion?: boolean;
}

export const L1Button: React.FC<L1ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  sparkOnClick = false,
  reducedMotion = false,
  className = '',
  onClick,
  children,
  ...rest
}) => {
  const sizeCls =
    size === 'sm'
      ? 'min-h-[44px] px-4 py-2 text-xs tracking-[0.12em]'
      : size === 'lg'
        ? 'min-h-[50px] px-7 py-3 text-sm tracking-[0.14em]'
        : 'min-h-[44px] px-5 py-2.5 text-xs sm:text-sm tracking-[0.11em]';

  const variantCls =
    variant === 'primary'
      ? 'l1-btn-primary rounded-lg uppercase'
      : variant === 'destructive'
        ? 'rounded-lg border border-[#a8485b]/65 bg-[#331322]/65 text-[#f7cfd7] hover:border-[#d66d81] hover:bg-[#47182d]/80 transition-transform active:scale-[0.985] uppercase'
        : variant === 'ghost'
          ? 'rounded-lg text-[#f3eef8]/80 hover:text-[#f1dfb4] transition-opacity uppercase'
          : 'l1-btn-secondary rounded-lg uppercase';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (sparkOnClick) {
      const rect = e.currentTarget.getBoundingClientRect();
      triggerSparkBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, reducedMotion);
    }
    onClick?.(e);
  };

  return (
    <button
      type={rest.type ?? 'button'}
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2 font-medium cursor-pointer select-none disabled:opacity-45 disabled:cursor-not-allowed ${sizeCls} ${variantCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

interface L1HoldDestructiveButtonProps {
  label: string;
  holdingLabel?: string;
  holdMs?: number;
  onConfirm: () => void;
  className?: string;
}

/**
 * Wine-outlined destructive control requiring a 600ms hold (pointer or Space/Enter)
 * to avoid accidental resets or replays.
 */
export const L1HoldDestructiveButton: React.FC<L1HoldDestructiveButtonProps> = ({
  label,
  holdingLabel = 'Hold to confirm',
  holdMs = 600,
  onConfirm,
  className = '',
}) => {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const stopHold = () => {
    setHolding(false);
    setProgress(0);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const beginHold = () => {
    if (holding) return;
    setHolding(true);
    startRef.current = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startRef.current) / holdMs);
      setProgress(p);
      if (p >= 1) {
        stopHold();
        onConfirm();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => stopHold(), []);

  return (
    <button
      type="button"
      onPointerDown={beginHold}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          beginHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stopHold();
      }}
      className={`relative overflow-hidden min-h-[44px] px-5 py-2.5 rounded-lg border border-[#a8485b]/65 bg-[#2e1120]/60 text-[#f7cfd7] text-xs uppercase tracking-[0.12em] font-medium cursor-pointer select-none ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 origin-left bg-[#a8485b]/45 pointer-events-none"
        style={{ transform: `scaleX(${progress})` }}
      />
      <span className="relative z-10">{holding ? holdingLabel : label}</span>
    </button>
  );
};

interface L1ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

export const L1Toggle: React.FC<L1ToggleProps> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-2">
    <div className="min-w-0">
      <div className="text-sm text-[#f3eef8] font-medium">{label}</div>
      {description && <div className="text-xs text-[#f3eef8]/60 mt-0.5">{description}</div>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative shrink-0 w-12 h-7 rounded-full border transition-colors cursor-pointer ${
        checked
          ? 'bg-[#e3b29c]/35 border-[#f1dfb4]/70'
          : 'bg-[#120b24]/80 border-[#f1dfb4]/22'
      }`}
    >
      <span
        aria-hidden="true"
        className={`block w-5 h-5 rounded-full shadow transition-transform duration-200 ${
          checked ? 'bg-[#f1dfb4] translate-x-[23px]' : 'bg-[#b9a7e6]/75 translate-x-[3px]'
        }`}
      />
    </button>
  </div>
);

interface L1SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
}

export const L1Slider: React.FC<L1SliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}) => {
  const id = `l1-slider-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div className="py-2">
      <div className="flex items-baseline justify-between gap-3 mb-2">
        <label htmlFor={id} className="text-sm text-[#f3eef8] font-medium">
          {label}
        </label>
        <span className="text-xs font-mono tabular-nums text-[#f1dfb4]/90">{displayValue}</span>
      </div>
      <div className="relative flex items-center h-6">
        <div
          aria-hidden="true"
          className="absolute left-0 h-[2px] rounded-full bg-gradient-to-r from-[#b9a7e6] to-[#f1dfb4] pointer-events-none"
          style={{ width: `${pct}%` }}
        />
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="l1-range relative z-10 w-full h-6"
        />
      </div>
    </div>
  );
};

interface L1ToastStackProps {
  toasts: ToastMessage[];
  isSmallPhone?: boolean;
}

export const L1ToastStack: React.FC<L1ToastStackProps> = ({ toasts, isSmallPhone = false }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className={`fixed z-[75] pointer-events-none flex flex-col gap-2 l1-safe-top ${
        isSmallPhone
          ? 'top-3 left-3 l1-safe-left max-w-[70vw]'
          : 'top-4 left-1/2 -translate-x-1/2 items-center max-w-md'
      }`}
    >
      {toasts.slice(0, 2).map((t) => (
        <div
          key={t.id}
          className="l1-glass l1-panel-in rounded-xl px-4 py-2.5 flex items-center gap-3"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
            <path
              d="M7 0.5 L8.6 5.4 L13.5 7 L8.6 8.6 L7 13.5 L5.4 8.6 L0.5 7 L5.4 5.4 Z"
              fill={t.accentColor || '#f1dfb4'}
            />
          </svg>
          <div className="min-w-0">
            <div className="font-display text-base leading-tight text-[#f3eef8] truncate">
              {t.title}
            </div>
            {t.subtitle && (
              <div className="text-[11px] text-[#f1dfb4]/75 truncate mt-0.5">{t.subtitle}</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

/* ==========================================================================
   Shared Theme-Aware Primitives ('l1' observatory | 'verdant' conservatory)
   ========================================================================== */

interface ThemedPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  theme?: 'l1' | 'verdant';
  strong?: boolean;
}

export const ThemedPanel: React.FC<ThemedPanelProps> = ({
  theme = 'l1',
  strong = false,
  className = '',
  children,
  ...rest
}) => {
  const surface =
    theme === 'verdant'
      ? strong
        ? 'vh-panel-strong'
        : 'vh-panel'
      : strong
        ? 'l1-glass-strong'
        : 'l1-glass';
  return (
    <div className={`${surface} ${className}`} {...rest}>
      {children}
    </div>
  );
};

interface ThemedButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  theme?: 'l1' | 'verdant';
  variant?: 'primary' | 'secondary' | 'water' | 'ghost';
  size?: 'sm' | 'md';
}

export const ThemedButton: React.FC<ThemedButtonProps> = ({
  theme = 'l1',
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...rest
}) => {
  const sizeCls =
    size === 'sm'
      ? 'min-h-[40px] px-3 py-1.5 text-xs'
      : 'min-h-[44px] px-4 py-2 text-xs sm:text-sm';

  const variantCls =
    theme === 'verdant'
      ? variant === 'primary'
        ? 'vh-btn-primary rounded-xl'
        : variant === 'water'
          ? 'vh-btn-water rounded-xl'
          : variant === 'ghost'
            ? 'rounded-xl text-[#eae2d2]/80 hover:text-[#e6d3a7] transition-colors'
            : 'vh-btn-secondary rounded-xl'
      : variant === 'primary'
        ? 'l1-btn-primary rounded-xl'
        : variant === 'ghost'
          ? 'rounded-xl text-[#f3eef8]/80 hover:text-[#f1dfb4] transition-colors'
          : 'l1-btn-secondary rounded-xl';

  return (
    <button
      type={rest.type ?? 'button'}
      className={`inline-flex items-center justify-center gap-2 font-medium cursor-pointer select-none disabled:opacity-40 disabled:cursor-not-allowed ${sizeCls} ${variantCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

interface ThemedKeyHintProps {
  keys: string;
  theme?: 'l1' | 'verdant';
  tone?: 'default' | 'water';
  className?: string;
}

export const ThemedKeyHint: React.FC<ThemedKeyHintProps> = ({
  keys,
  theme = 'l1',
  tone = 'default',
  className = '',
}) => {
  if (theme === 'verdant') {
    const toneCls =
      tone === 'water'
        ? 'border-[#84c7d1]/45 text-[#84c7d1]'
        : 'border-[#e6d3a7]/32 text-[#e6d3a7]';
    return (
      <kbd
        className={`inline-flex items-center justify-center min-w-[1.45rem] h-[1.4rem] px-1.5 rounded bg-[#080f0b]/85 border font-mono text-[10px] leading-none ${toneCls} ${className}`}
      >
        {keys}
      </kbd>
    );
  }
  return (
    <kbd
      className={`inline-flex items-center justify-center min-w-[1.45rem] h-[1.4rem] px-1.5 rounded bg-[#120b24]/85 border border-[#f1dfb4]/32 text-[#f1dfb4] font-mono text-[10px] leading-none ${className}`}
    >
      {keys}
    </kbd>
  );
};

interface ThemedProgressBarProps {
  value: number; // 0..1
  theme?: 'l1' | 'verdant';
  tone?: 'accent' | 'water' | 'sage';
  className?: string;
}

export const ThemedProgressBar: React.FC<ThemedProgressBarProps> = ({
  value,
  theme = 'l1',
  tone = 'accent',
  className = '',
}) => {
  const pct = Math.max(0, Math.min(100, value * 100));
  const trackCls =
    theme === 'verdant' ? 'bg-[#f6f1e7]/12' : 'bg-[#f3eef8]/12';
  const fillCls =
    theme === 'verdant'
      ? tone === 'water'
        ? 'bg-gradient-to-r from-[#5ea4b0] to-[#84c7d1]'
        : tone === 'sage'
          ? 'bg-gradient-to-r from-[#4b7d60] to-[#9cb5a3]'
          : 'bg-gradient-to-r from-[#9cb5a3] to-[#e6d3a7]'
      : 'bg-gradient-to-r from-[#b9a7e6] via-[#e3b29c] to-[#f1dfb4]';

  return (
    <div className={`w-full h-1.5 rounded-full overflow-hidden ${trackCls} ${className}`}>
      <div
        className={`h-full rounded-full transition-[width] duration-150 ${fillCls}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

