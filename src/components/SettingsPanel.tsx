import React, { useState } from 'react';
import { ArrowRight, Compass, X } from 'lucide-react';
import { QualityPreference, SettingsState } from '../types';
import { settingsStore } from '../services/settingsStore';
import { L1HoldDestructiveButton, L1Slider, L1Toggle } from '../ui/primitives';

interface SettingsPanelProps {
  settings: SettingsState;
  isTouchFirst: boolean;
  onClose: () => void;
  onSkipToLevel2?: () => void;
}

type SettingsTab = 'controls' | 'graphics' | 'audio' | 'accessibility';

const QUALITY_OPTIONS: ReadonlyArray<{ id: QualityPreference; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: 'Low' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'high', label: 'High' },
  { id: 'ultra', label: 'Ultra' },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  isTouchFirst,
  onClose,
  onSkipToLevel2,
}) => {
  const [tab, setTab] = useState<SettingsTab>('controls');

  const tabs: ReadonlyArray<{ id: SettingsTab; label: string }> = [
    { id: 'controls', label: 'Controls' },
    { id: 'graphics', label: 'Graphics' },
    { id: 'audio', label: 'Audio' },
    { id: 'accessibility', label: 'Accessibility' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
      className="fixed inset-0 z-55 bg-[#0b0a1f]/75 backdrop-blur-[4px] flex items-center justify-center p-3 sm:p-6 l1-safe-top l1-safe-bottom l1-safe-left l1-safe-right"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="l1-glass-strong l1-panel-in rounded-2xl w-full max-w-xl max-h-[90dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#f1dfb4]/14">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl text-[#f3eef8] leading-none">
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-[44px] h-[44px] rounded-xl inline-flex items-center justify-center text-[#f3eef8]/75 hover:text-[#f1dfb4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Underline tab bar (clean horizontal tabs, zero pill borders) */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex items-center gap-1 px-4 sm:px-6 border-b border-[#f1dfb4]/12 overflow-x-auto l1-no-scrollbar"
        >
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`relative min-h-[44px] px-3 text-xs uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'text-[#f1dfb4] font-semibold' : 'text-[#f3eef8]/60 hover:text-[#f3eef8]'
                }`}
              >
                {t.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2 right-2 bottom-0 h-[2px] bg-gradient-to-r from-[#e3b29c] to-[#f1dfb4]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto l1-scroll-y px-4 sm:px-6 py-4 sm:py-5 space-y-3">
          {tab === 'controls' && (
            <>
              <L1Slider
                label="Camera Sensitivity (Mouse)"
                value={settings.sensitivity}
                min={0.3}
                max={2.5}
                step={0.05}
                displayValue={`${settings.sensitivity.toFixed(2)}×`}
                onChange={(v) => settingsStore.update({ sensitivity: v })}
              />

              <L1Slider
                label="Touch Look Sensitivity"
                value={settings.touchSensitivity}
                min={0.3}
                max={2.5}
                step={0.05}
                displayValue={`${settings.touchSensitivity.toFixed(2)}×`}
                onChange={(v) => settingsStore.update({ touchSensitivity: v })}
              />

              <L1Toggle
                label="Invert Vertical Look"
                description="Reverses upward and downward camera pitch."
                checked={settings.invertY}
                onChange={(v) => settingsStore.update({ invertY: v })}
              />

              <L1Toggle
                label="Auto-advance Transmissions"
                description="Gently steps through lunar messages after each line appears."
                checked={settings.autoAdvanceSignal}
                onChange={(v) => settingsStore.update({ autoAdvanceSignal: v })}
              />

              <div className="l1-hairline my-3" />
              <div className="text-[11px] uppercase tracking-[0.2em] text-[#e3b29c]/85">
                Touch Controls {isTouchFirst ? '' : '· Shown on touch devices'}
              </div>

              <L1Slider
                label="Joystick Size"
                value={settings.touchSize}
                min={0.8}
                max={1.3}
                step={0.05}
                displayValue={`${Math.round(settings.touchSize * 100)}%`}
                onChange={(v) => settingsStore.update({ touchSize: v })}
              />

              <L1Slider
                label="Touch Opacity"
                value={settings.touchOpacity}
                min={0.3}
                max={0.9}
                step={0.05}
                displayValue={`${Math.round(settings.touchOpacity * 100)}%`}
                onChange={(v) => settingsStore.update({ touchOpacity: v })}
              />

              <L1Toggle
                label="Left-Handed Layout"
                description="Moves the floating joystick to the right side and camera look to the left."
                checked={settings.leftHanded}
                onChange={(v) => settingsStore.update({ leftHanded: v })}
              />

              {onSkipToLevel2 && (
                <>
                  <div className="l1-hairline my-3" />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                    <div className="min-w-0">
                      <div className="text-[11px] uppercase tracking-[0.2em] text-[#e3b29c]/85">
                        Level Navigation
                      </div>
                      <div className="text-sm text-[#f3eef8] font-medium mt-0.5">
                        The Memory Deck (Level 2)
                      </div>
                      <p className="text-xs text-[#f3eef8]/60 mt-0.5 leading-snug">
                        Travel directly to the observation dome exterior airlock.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onSkipToLevel2}
                      className="l1-btn-secondary min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-[#f1dfb4] whitespace-nowrap cursor-pointer shrink-0"
                    >
                      <Compass className="w-4 h-4 text-[#e3b29c]" />
                      <span>Skip to Level 2</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          {tab === 'graphics' && (
            <>
              <div className="py-1">
                <div className="text-sm text-[#f3eef8] font-medium mb-2.5">Visual Quality</div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {QUALITY_OPTIONS.map((opt) => {
                    const active = settings.quality === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => settingsStore.update({ quality: opt.id })}
                        className={`min-h-[44px] rounded-lg border text-xs uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#e3b29c]/25 border-[#f1dfb4] text-[#f1dfb4] font-semibold'
                            : 'bg-[#120b24]/60 border-[#f1dfb4]/18 text-[#f3eef8]/75 hover:border-[#f1dfb4]/45'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[#f3eef8]/55 mt-2">
                  Auto adjusts pixel density dynamically when frame time climbs.
                </p>
              </div>

              <div className="l1-hairline my-2" />

              <L1Toggle
                label="Bloom Glow"
                description="Soft moonlight bloom around stars, album frames, and rose blooms."
                checked={settings.bloomEnabled}
                onChange={(v) => settingsStore.update({ bloomEnabled: v })}
              />

              <L1Slider
                label="Particle Density"
                value={settings.particleScale}
                min={0.35}
                max={1.25}
                step={0.05}
                displayValue={`${Math.round(settings.particleScale * 100)}%`}
                onChange={(v) => settingsStore.update({ particleScale: v })}
              />
            </>
          )}

          {tab === 'audio' && (
            <>
              <L1Slider
                label="Master Volume"
                value={settings.masterVolume}
                min={0}
                max={1}
                step={0.02}
                displayValue={`${Math.round(settings.masterVolume * 100)}%`}
                onChange={(v) => settingsStore.update({ masterVolume: v })}
              />

              <L1Slider
                label="Music & Ambient Pad"
                value={settings.musicVolume}
                min={0}
                max={1}
                step={0.02}
                displayValue={`${Math.round(settings.musicVolume * 100)}%`}
                onChange={(v) => settingsStore.update({ musicVolume: v })}
              />

              <L1Slider
                label="Chimes & Effects"
                value={settings.sfxVolume}
                min={0}
                max={1}
                step={0.02}
                displayValue={`${Math.round(settings.sfxVolume * 100)}%`}
                onChange={(v) => settingsStore.update({ sfxVolume: v })}
              />
            </>
          )}

          {tab === 'accessibility' && (
            <>
              <div className="py-1">
                <div className="text-sm text-[#f3eef8] font-medium mb-2.5">Text Size</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['normal', 'large'] as const).map((sz) => {
                    const active = settings.textSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => settingsStore.update({ textSize: sz })}
                        className={`min-h-[44px] rounded-lg border text-xs uppercase tracking-[0.12em] cursor-pointer ${
                          active
                            ? 'bg-[#e3b29c]/25 border-[#f1dfb4] text-[#f1dfb4] font-semibold'
                            : 'bg-[#120b24]/60 border-[#f1dfb4]/18 text-[#f3eef8]/75 hover:border-[#f1dfb4]/45'
                        }`}
                      >
                        {sz === 'normal' ? 'Standard' : 'Large'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <L1Toggle
                label="High-Contrast Panels"
                description="Darker backgrounds and brighter borders for easier reading."
                checked={settings.highContrast}
                onChange={(v) => settingsStore.update({ highContrast: v })}
              />

              <L1Toggle
                label="Reduced Motion"
                description="Reveals transmission lines immediately and calms menu transitions."
                checked={settings.reducedMotion}
                onChange={(v) => settingsStore.update({ reducedMotion: v })}
              />

              {!isTouchFirst && (
                <div className="text-xs text-[#f3eef8]/55 pt-2">
                  Tip: Press <kbd className="font-mono text-[#f1dfb4]">H</kbd> during gameplay to toggle a clean photo view.
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-t border-[#f1dfb4]/14">
          <L1HoldDestructiveButton
            label="Reset Settings"
            holdingLabel="Hold to reset…"
            onConfirm={() => settingsStore.resetSettings()}
          />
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
