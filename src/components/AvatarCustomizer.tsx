import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { AppearanceConfig, HelmetFinish } from '../types';
import {
  AVATAR_PRESETS,
  avatarSettings,
  CORE_SWATCHES,
  SUIT_SWATCHES,
  TRIM_SWATCHES,
  VISOR_SWATCHES,
} from '../services/avatarSettings';
import { L1Toggle } from '../ui/primitives';

interface AvatarCustomizerProps {
  appearance: AppearanceConfig;
  onClose: () => void;
}

const FINISH_OPTIONS: ReadonlyArray<{ id: HelmetFinish; label: string }> = [
  { id: 'satin', label: 'Satin' },
  { id: 'pearl', label: 'Pearl' },
  { id: 'rose_gold', label: 'Rose-gold' },
];

const SwatchRow: React.FC<{
  label: string;
  colors: string[];
  value: string;
  onSelect: (hex: string) => void;
}> = ({ label, colors, value, onSelect }) => (
  <div className="py-1.5">
    <div className="text-xs uppercase tracking-[0.16em] text-[#f3eef8]/68 mb-2">{label}</div>
    <div className="flex flex-wrap items-center gap-2">
      {colors.map((hex) => {
        const active = value.toLowerCase() === hex.toLowerCase();
        return (
          <button
            key={hex}
            type="button"
            onClick={() => onSelect(hex)}
            aria-label={`${label} ${hex}`}
            aria-pressed={active}
            style={{ backgroundColor: hex }}
            className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
              active
                ? 'border-[#f1dfb4] scale-110 shadow-[0_0_12px_rgba(241,223,180,0.6)]'
                : 'border-[#f3eef8]/25 hover:scale-105'
            }`}
          />
        );
      })}
    </div>
  </div>
);

/**
 * Side-docked Avatar Wardrobe drawer. Keeps the left/center viewport clear
 * so the player sees the live 3/4 close-up camera framing their astronaut on the asteroid.
 */
export const AvatarCustomizer: React.FC<AvatarCustomizerProps> = ({ appearance, onClose }) => {
  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Avatar Wardrobe"
      className="fixed inset-y-0 right-0 z-50 w-full max-w-[360px] p-3 sm:p-5 flex pointer-events-none l1-safe-top l1-safe-bottom l1-safe-right"
    >
      <div className="l1-glass-strong l1-panel-in rounded-2xl w-full flex flex-col overflow-hidden pointer-events-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#f1dfb4]/14">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#e3b29c]">Wardrobe</div>
            <h2 className="font-display text-2xl text-[#f3eef8] leading-tight">
              Suit &amp; Accessories
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wardrobe"
            className="w-[44px] h-[44px] rounded-xl inline-flex items-center justify-center text-[#f3eef8]/75 hover:text-[#f1dfb4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable options */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* 5 Named Presets */}
          <div>
            <div className="text-xs uppercase tracking-[0.16em] text-[#f3eef8]/68 mb-2">
              Suit Presets
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {AVATAR_PRESETS.map((preset) => {
                const active = appearance.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => avatarSettings.applyPreset(preset.id)}
                    className={`min-h-[42px] px-2.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#e3b29c]/24 border-[#f1dfb4] text-[#f1dfb4] font-semibold'
                        : 'bg-[#120b24]/60 border-[#f1dfb4]/18 text-[#f3eef8]/80 hover:border-[#f1dfb4]/45'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30"
                      style={{ backgroundColor: preset.config.suitColor }}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="l1-hairline" />

          {/* Helmet Finish */}
          <div>
            <div className="text-xs uppercase tracking-[0.16em] text-[#f3eef8]/68 mb-2">
              Helmet Finish
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FINISH_OPTIONS.map((opt) => {
                const active = appearance.helmetFinish === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      avatarSettings.update({ presetId: 'custom', helmetFinish: opt.id })
                    }
                    className={`min-h-[40px] rounded-lg border text-xs cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#e3b29c]/24 border-[#f1dfb4] text-[#f1dfb4] font-semibold'
                        : 'bg-[#120b24]/60 border-[#f1dfb4]/18 text-[#f3eef8]/80 hover:border-[#f1dfb4]/45'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Swatches */}
          <SwatchRow
            label="Suit &amp; Helmet"
            colors={SUIT_SWATCHES}
            value={appearance.suitColor}
            onSelect={(hex) =>
              avatarSettings.update({ presetId: 'custom', suitColor: hex, helmetColor: hex })
            }
          />

          <SwatchRow
            label="Trim &amp; Collar"
            colors={TRIM_SWATCHES}
            value={appearance.trimAccent}
            onSelect={(hex) => avatarSettings.update({ presetId: 'custom', trimAccent: hex })}
          />

          <SwatchRow
            label="Visor Tint"
            colors={VISOR_SWATCHES}
            value={appearance.visorTint}
            onSelect={(hex) => avatarSettings.update({ presetId: 'custom', visorTint: hex })}
          />

          <SwatchRow
            label="Echo Core Glow"
            colors={CORE_SWATCHES}
            value={appearance.coreGlow}
            onSelect={(hex) => avatarSettings.update({ presetId: 'custom', coreGlow: hex })}
          />

          <div className="l1-hairline" />

          {/* 3 Optional Toggleable Accessories */}
          <div>
            <div className="text-xs uppercase tracking-[0.16em] text-[#f3eef8]/68 mb-1">
              Accessories
            </div>
            <L1Toggle
              label="Crescent Moon Pin"
              description="Warm brass lapel pin over the chest plate."
              checked={appearance.accessories.moonPin}
              onChange={(v) =>
                avatarSettings.update({
                  accessories: { ...appearance.accessories, moonPin: v },
                })
              }
            />
            <L1Toggle
              label="Helmet Flower Sprig"
              description="Tiny blush blossom tucked beside the visor."
              checked={appearance.accessories.flowerSprig}
              onChange={(v) =>
                avatarSettings.update({
                  accessories: { ...appearance.accessories, flowerSprig: v },
                })
              }
            />
            <L1Toggle
              label="Solar Scarf Ribbon"
              description="Trailing cloth ribbon drifting as you walk."
              checked={appearance.accessories.scarf}
              onChange={(v) =>
                avatarSettings.update({
                  accessories: { ...appearance.accessories, scarf: v },
                })
              }
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-[#f1dfb4]/14">
          <button
            type="button"
            onClick={() => avatarSettings.reset()}
            className="min-h-[44px] px-3 rounded-lg text-xs text-[#f3eef8]/70 hover:text-[#f1dfb4] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Default
          </button>
          <button
            type="button"
            onClick={onClose}
            className="l1-btn-primary rounded-lg min-h-[44px] px-6 text-xs uppercase tracking-[0.14em] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
