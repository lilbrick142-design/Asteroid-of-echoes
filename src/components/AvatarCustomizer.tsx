import React, { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Hand,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  Shuffle,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AntennaStyle,
  AppearanceAccessories,
  AppearanceConfig,
  AvatarGesture,
  ComponentMaterialKey,
  HairClipId,
  HairClipSlot,
  HelmetFinish,
  SuitFinish,
  WardrobePreviewAnim,
} from '../types';
import {
  AVATAR_PRESETS,
  AccessoryCategory,
  BOOT_GLOVE_SWATCHES,
  CLIP_ACCENT_SWATCHES,
  CORE_SWATCHES,
  HAIR_COLOR_SWATCHES,
  ResettableComponentId,
  SECONDARY_PANEL_SWATCHES,
  SKIN_TONE_SWATCHES,
  SOLE_SWATCHES,
  SUIT_SWATCHES,
  TRIM_SWATCHES,
  VISOR_SWATCHES,
  WARDROBE_ACCESSORY_CATALOG,
  avatarSettings,
} from '../services/avatarSettings';
import {
  BACKPACK_STYLE_CATALOG,
  BOOT_STYLE_CATALOG,
  FUNCTIONAL_HELMET_MODULES,
  FUNCTIONAL_PACK_MODULES,
  FUNCTIONAL_SUIT_MODULES,
  GLOVE_STYLE_CATALOG,
  HAIR_CLIP_CATALOG,
  HELMET_MODE_CATALOG,
  KNEE_PAD_STYLE_CATALOG,
  SHOULDER_ARMOR_STYLE_CATALOG,
  SUIT_STYLE_CATALOG,
  applyHueAndIntensity,
  evaluateAppearanceCompatibility,
} from '../level1/AvatarAttachments';
import {
  CarouselCardItem,
  OrnamentGlyph,
  WardrobeCarousel,
} from './WardrobeCarousel';

export type WardrobeFocus = 'full' | 'head' | 'boots';

type WardrobeCategoryId =
  | 'character'
  | 'helmet'
  | 'hair'
  | 'clips'
  | 'suit'
  | 'torso'
  | 'arms'
  | 'gloves'
  | 'backpack'
  | 'waist'
  | 'legs'
  | 'boots'
  | 'accessories'
  | 'outfits';

interface AvatarCustomizerProps {
  appearance: AppearanceConfig;
  onClose: () => void;
  previewYawDeg: number;
  onChangePreviewYaw: (deg: number) => void;
  previewZoom?: number;
  onChangePreviewZoom?: (zoom: number) => void;
  previewFocus?: WardrobeFocus;
  onChangePreviewFocus?: (focus: WardrobeFocus) => void;
  previewAnim?: WardrobePreviewAnim;
  onChangePreviewAnim?: (anim: WardrobePreviewAnim) => void;
  onTriggerPreviewGesture?: (gesture: AvatarGesture, durationSec?: number) => void;
  onSavedToast?: () => void;
  isShortLandscape?: boolean;
  theme?: 'l1' | 'verdant';
}

const CATEGORIES: readonly {
  id: WardrobeCategoryId;
  label: string;
  heading: string;
  subtitle: string;
  autoFocus?: WardrobeFocus;
  autoYaw?: number;
}[] = [
  { id: 'character', label: 'Character', heading: 'CHARACTER', subtitle: 'Skin tint & head proportion', autoFocus: 'head' },
  { id: 'helmet', label: 'Helmet', heading: 'HELMET', subtitle: 'Modes, X/Y/Z size & visor finish', autoFocus: 'head' },
  { id: 'hair', label: 'Hair', heading: 'HAIR', subtitle: 'Sculpted wavy hair, volume & colour', autoFocus: 'head' },
  { id: 'clips', label: 'Clips', heading: 'HAIR CLIPS', subtitle: 'Choose an ornament', autoFocus: 'head' },
  { id: 'suit', label: 'Suit', heading: 'SPACESUIT', subtitle: 'Suit tint, trim & core glow', autoFocus: 'full' },
  { id: 'torso', label: 'Torso', heading: 'TORSO', subtitle: 'Torso width, pins & solar scarf', autoFocus: 'full' },
  { id: 'arms', label: 'Arms', heading: 'ARMS & SHOULDERS', subtitle: 'Pauldrons, patches & wrist gear', autoFocus: 'full' },
  { id: 'gloves', label: 'Gloves', heading: 'GLOVES', subtitle: 'Cuff style, size & finish', autoFocus: 'full' },
  { id: 'backpack', label: 'Backpack', heading: 'BACKPACK', subtitle: 'Modular packs & X/Y/Z sizing', autoFocus: 'full', autoYaw: 180 },
  { id: 'waist', label: 'Waist', heading: 'WAIST & BELT', subtitle: 'Field satchel, lantern & charm', autoFocus: 'full' },
  { id: 'legs', label: 'Legs', heading: 'LEGS & KNEE PADS', subtitle: 'Knee guard style, size & colour', autoFocus: 'boots' },
  { id: 'boots', label: 'Boots', heading: 'FOOTWEAR', subtitle: 'Cuffs, auto-grounded size & soles', autoFocus: 'boots' },
  { id: 'accessories', label: 'Accessories', heading: 'ACCESSORIES', subtitle: '21 bone-mounted attachments' },
  { id: 'outfits', label: 'Outfits', heading: 'OUTFITS', subtitle: 'Curated looks & saved slots', autoFocus: 'full' },
];

const SUIT_FINISHES: readonly { id: SuitFinish; label: string }[] = [
  { id: 'matte', label: 'Matte' },
  { id: 'satin', label: 'Satin' },
  { id: 'pearl', label: 'Pearl' },
  { id: 'metallic', label: 'Metal' },
];

const HELMET_FINISHES: readonly { id: HelmetFinish; label: string }[] = [
  { id: 'satin', label: 'Satin' },
  { id: 'pearl', label: 'Pearl' },
  { id: 'rose_gold', label: 'Rose Gold' },
];

const ANTENNA_OPTIONS: readonly { id: AntennaStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'single', label: 'Single' },
  { id: 'dual', label: 'Dual' },
  { id: 'dish', label: 'Dish' },
];

const ACC_FILTER_TABS: readonly { id: 'all' | AccessoryCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'helmet', label: 'Helmet' },
  { id: 'chest', label: 'Chest' },
  { id: 'arms_belt', label: 'Arms/Belt' },
  { id: 'backpack', label: 'Pack' },
  { id: 'footwear', label: 'Boots' },
];

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue: string;
  onChange: (v: number) => void;
  onReset?: () => void;
  isModified?: boolean;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 0.01,
  displayValue,
  onChange,
  onReset,
  isModified = false,
}) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-[#eef0f6]/78">{label}</span>
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-[10px] text-[#f0d698]/90 tabular-nums">{displayValue}</span>
        {isModified && onReset && (
          <button
            type="button"
            onClick={onReset}
            title={`Reset ${label}`}
            className="text-[#eef0f6]/45 hover:text-[#f0d698] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
        )}
      </div>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full h-1.5 rounded-full appearance-none bg-[#292d46] accent-[#7a69a8] cursor-pointer"
    />
  </div>
);

interface ColorPickerRowProps {
  label: string;
  value: string;
  swatches: readonly string[];
  onSelect: (hex: string) => void;
  badgeText?: string;
}

const ColorPickerRow: React.FC<ColorPickerRowProps> = ({
  label,
  value,
  swatches,
  onSelect,
  badgeText,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between">
      <span className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
        {label}
      </span>
      <div className="flex items-center gap-1.5">
        {badgeText && (
          <span className="text-[9px] uppercase tracking-[0.1em] text-[#f0d698]/75">
            {badgeText}
          </span>
        )}
        <label
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#222539] hover:bg-[#2c304a] border border-[#eef0f6]/14 text-[10px] text-[#eef0f6]/75 cursor-pointer transition-colors"
          title={`Pick custom ${label.toLowerCase()}`}
        >
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/25"
            style={{ backgroundColor: value }}
          />
          <span className="font-mono uppercase">{value}</span>
          <input
            type="color"
            value={value}
            onChange={(e) => onSelect(e.target.value)}
            className="sr-only"
          />
        </label>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2 md:gap-1.5">
      {swatches.map((hex) => {
        const active = value.toLowerCase() === hex.toLowerCase();
        return (
          <button
            key={hex}
            type="button"
            aria-label={`${label} ${hex}`}
            onClick={() => onSelect(hex)}
            className={`w-8 h-8 md:w-6 md:h-6 rounded-full border transition-transform cursor-pointer touch-manipulation ${
              active
                ? 'border-[#f0d698] scale-110 ring-2 ring-[#f0d698]/35'
                : 'border-[#eef0f6]/20 hover:scale-105 hover:border-[#eef0f6]/50'
            }`}
            style={{ backgroundColor: hex }}
          />
        );
      })}
    </div>
  </div>
);

interface ToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onToggle: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer touch-manipulation ${
      checked
        ? 'bg-[#5a4d7c]/55 border-[#c3b2eb]/45 text-[#eef0f6]'
        : 'bg-[#1e2133] border-[#eef0f6]/10 text-[#eef0f6]/78 hover:bg-[#252940] hover:border-[#eef0f6]/22'
    }`}
  >
    <div className="min-w-0">
      <div className="text-[12px] font-medium truncate">{label}</div>
      {description && (
        <div className="text-[10px] text-[#eef0f6]/52 truncate mt-0.5">{description}</div>
      )}
    </div>
    <span
      className={`shrink-0 w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
        checked ? 'bg-[#f0d698]/90 justify-end' : 'bg-[#0e101d] justify-start border border-[#eef0f6]/15'
      }`}
    >
      <span
        className={`w-3.5 h-3.5 rounded-full transition-colors ${
          checked ? 'bg-[#181529]' : 'bg-[#eef0f6]/50'
        }`}
      />
    </span>
  </button>
);

interface MaterialEditorProps {
  matKey: ComponentMaterialKey;
  title?: string;
  appearance: AppearanceConfig;
  showEmissive?: boolean;
  showMetalness?: boolean;
}

const MaterialEditor: React.FC<MaterialEditorProps> = ({
  matKey,
  title = 'SURFACE MATERIAL',
  appearance,
  showEmissive = true,
  showMetalness = true,
}) => {
  const mat = appearance.materials[matKey];
  return (
    <div className="pt-3 border-t border-[#eef0f6]/10 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-[0.15em] text-[#f0d698]/85 font-semibold">
          {title}
        </span>
        {mat.tintStrength <= 0.005 ? (
          <span className="text-[9px] uppercase tracking-[0.1em] text-[#9ae4ff]/80">
            Original PBR
          </span>
        ) : (
          <button
            type="button"
            onClick={() => avatarSettings.updateComponentMaterial(matKey, { tintStrength: 0 })}
            className="text-[9px] uppercase tracking-[0.1em] text-[#eef0f6]/55 hover:text-[#f0d698] cursor-pointer"
          >
            Use Original
          </button>
        )}
      </div>
      <SliderRow
        label="Colour Tint Strength"
        value={mat.tintStrength}
        min={0}
        max={1}
        step={0.02}
        displayValue={mat.tintStrength <= 0.005 ? 'Orig' : `${Math.round(mat.tintStrength * 100)}%`}
        isModified={mat.tintStrength > 0.005}
        onReset={() => avatarSettings.updateComponentMaterial(matKey, { tintStrength: 0 })}
        onChange={(v) => avatarSettings.updateComponentMaterial(matKey, { tintStrength: v })}
      />
      <SliderRow
        label="Roughness"
        value={mat.roughness}
        min={0.1}
        max={0.98}
        step={0.02}
        displayValue={`${Math.round(mat.roughness * 100)}%`}
        onChange={(v) => avatarSettings.updateComponentMaterial(matKey, { roughness: v })}
      />
      {showMetalness && (
        <SliderRow
          label="Metalness"
          value={mat.metalness}
          min={0}
          max={0.95}
          step={0.02}
          displayValue={`${Math.round(mat.metalness * 100)}%`}
          onChange={(v) => avatarSettings.updateComponentMaterial(matKey, { metalness: v })}
        />
      )}
      {showEmissive && (
        <SliderRow
          label="Soft Glow"
          value={mat.emissiveIntensity}
          min={0}
          max={1.2}
          step={0.05}
          displayValue={mat.emissiveIntensity <= 0.01 ? 'Off' : `${Math.round(mat.emissiveIntensity * 100)}%`}
          isModified={mat.emissiveIntensity > 0.01}
          onReset={() => avatarSettings.updateComponentMaterial(matKey, { emissiveIntensity: 0 })}
          onChange={(v) => avatarSettings.updateComponentMaterial(matKey, { emissiveIntensity: v })}
        />
      )}
    </div>
  );
};

export const AvatarCustomizer: React.FC<AvatarCustomizerProps> = ({
  appearance,
  onClose,
  previewYawDeg,
  onChangePreviewYaw,
  previewZoom = 1.0,
  onChangePreviewZoom,
  previewFocus = 'full',
  onChangePreviewFocus,
  previewAnim = 'idle',
  onChangePreviewAnim,
  onTriggerPreviewGesture,
  onSavedToast,
  isShortLandscape = false,
}) => {
  const savedOutfits = useSyncExternalStore(
    avatarSettings.subscribe,
    avatarSettings.getSavedOutfits,
    avatarSettings.getSavedOutfits
  );

  const [activeCategory, setActiveCategory] = useState<WardrobeCategoryId>('clips');
  const [activeClipSlot, setActiveClipSlot] = useState<HairClipSlot>('hairLeft');
  const [clipFilter, setClipFilter] = useState<'all' | 'clip' | 'ornament' | 'special'>('all');
  const [accFilter, setAccFilter] = useState<'all' | AccessoryCategory>('all');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<'accessories' | 'outfits'>('accessories');
  const [mobileSheetCollapsed, setMobileSheetCollapsed] = useState<boolean>(false);
  const [newOutfitName, setNewOutfitName] = useState<string>('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [confirmResetAll, setConfirmResetAll] = useState<boolean>(false);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const yawLiveRef = useRef<number>(previewYawDeg);
  const zoomLiveRef = useRef<number>(previewZoom);
  yawLiveRef.current = previewYawDeg;
  zoomLiveRef.current = previewZoom;

  const activeCategoryMeta = useMemo(
    () => CATEGORIES.find((c) => c.id === activeCategory) ?? CATEGORIES[0],
    [activeCategory]
  );

  const notices = useMemo(() => evaluateAppearanceCompatibility(appearance), [appearance]);

  const activeAccessoryCount = useMemo(
    () =>
      WARDROBE_ACCESSORY_CATALOG.reduce(
        (sum, item) => sum + (appearance.accessories[item.id] ? 1 : 0),
        0
      ),
    [appearance.accessories]
  );

  const activeProfileLabel = useMemo(() => {
    const presetIdx = AVATAR_PRESETS.findIndex((p) => p.id === appearance.presetId);
    if (presetIdx >= 0) return `PROFILE 0${presetIdx + 1}`;
    return 'CUSTOM FIT';
  }, [appearance.presetId]);

  const handleSelectCategory = (id: WardrobeCategoryId) => {
    setActiveCategory(id);
    setMobileSheetCollapsed(false);
    const meta = CATEGORIES.find((c) => c.id === id);
    if (meta?.autoFocus && onChangePreviewFocus) {
      onChangePreviewFocus(meta.autoFocus);
    }
    if (typeof meta?.autoYaw === 'number') {
      onChangePreviewYaw(meta.autoYaw);
    }
  };

  const getPinchDistance = (): number | null => {
    if (pointersRef.current.size < 2) return null;
    const pts = Array.from(pointersRef.current.values()) as Array<{ x: number; y: number }>;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  };

  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, a')) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinchDistRef.current = getPinchDistance();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2) {
      const nextDist = getPinchDistance();
      if (nextDist !== null && pinchDistRef.current !== null && onChangePreviewZoom) {
        const delta = (nextDist - pinchDistRef.current) * 0.0055;
        const clamped = Math.max(0.65, Math.min(1.75, zoomLiveRef.current + delta));
        const rounded = Number(clamped.toFixed(3));
        zoomLiveRef.current = rounded;
        onChangePreviewZoom(rounded);
      }
      pinchDistRef.current = nextDist;
    } else if (pointersRef.current.size === 1) {
      const nextYaw = (((yawLiveRef.current + dx * 0.65) % 360) + 360) % 360;
      yawLiveRef.current = nextYaw;
      onChangePreviewYaw(nextYaw);
    }
  };

  const handlePreviewPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    pinchDistRef.current = getPinchDistance();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePreviewWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!onChangePreviewZoom) return;
    e.preventDefault();
    const next = Math.max(0.65, Math.min(1.75, zoomLiveRef.current - e.deltaY * 0.001));
    const rounded = Number(next.toFixed(2));
    zoomLiveRef.current = rounded;
    onChangePreviewZoom(rounded);
  };

  const handleSaveOutfit = () => {
    avatarSettings.saveOutfit(newOutfitName || `Explorer Look ${savedOutfits.length + 1}`);
    setNewOutfitName('');
    onSavedToast?.();
  };

  const filteredClips = useMemo(() => {
    return HAIR_CLIP_CATALOG.filter((c) => {
      if (!c.allowedSlots.includes(activeClipSlot)) return false;
      if (clipFilter !== 'all' && c.group !== clipFilter) return false;
      return true;
    });
  }, [activeClipSlot, clipFilter]);

  const filteredAccessories = useMemo(
    () =>
      accFilter === 'all'
        ? WARDROBE_ACCESSORY_CATALOG
        : WARDROBE_ACCESSORY_CATALOG.filter((a) => a.category === accFilter),
    [accFilter]
  );

  const toggleAccessory = (id: keyof AppearanceAccessories) => {
    avatarSettings.updateAccessories({ [id]: !appearance.accessories[id] });
  };

  const effectiveTrimPreview = useMemo(
    () =>
      applyHueAndIntensity(
        appearance.trimAccent,
        appearance.sliders.accentHueShift,
        appearance.sliders.accentIntensity
      ),
    [appearance.trimAccent, appearance.sliders.accentHueShift, appearance.sliders.accentIntensity]
  );

  // Build carousel item arrays
  const suitStyleItems: CarouselCardItem[] = useMemo(
    () =>
      SUIT_STYLE_CATALOG.map((s) => ({
        id: s.id,
        label: s.label,
        description: s.description,
        swatches: [s.suitColor, s.trimAccent, s.coreGlow],
        badge: s.id === 'classic_pearl' ? 'ORIG' : s.suitFinish.toUpperCase(),
      })),
    []
  );

  const helmetModeItems: CarouselCardItem[] = useMemo(
    () =>
      HELMET_MODE_CATALOG.map((m) => ({
        id: m.id,
        label: m.label,
        description: m.description,
        badge: m.id === 'open_ring' ? 'ORIG' : undefined,
      })),
    []
  );

  const backpackItems: CarouselCardItem[] = useMemo(
    () =>
      BACKPACK_STYLE_CATALOG.map((b) => ({
        id: b.id,
        label: b.label,
        description: b.description,
      })),
    []
  );

  const bootItems: CarouselCardItem[] = useMemo(
    () =>
      BOOT_STYLE_CATALOG.map((b) => ({
        id: b.id,
        label: b.label,
        description: b.description,
        badge: b.id === 'standard_cuff' ? 'ORIG' : undefined,
      })),
    []
  );

  const kneeItems: CarouselCardItem[] = useMemo(
    () =>
      KNEE_PAD_STYLE_CATALOG.map((k) => ({
        id: k.id,
        label: k.label,
        description: k.description,
        badge: k.id === 'original' ? 'ORIG' : undefined,
      })),
    []
  );

  const shoulderItems: CarouselCardItem[] = useMemo(
    () =>
      SHOULDER_ARMOR_STYLE_CATALOG.map((s) => ({
        id: s.id,
        label: s.label,
        description: s.description,
        badge: s.id === 'original' ? 'ORIG' : undefined,
      })),
    []
  );

  const gloveItems: CarouselCardItem[] = useMemo(
    () =>
      GLOVE_STYLE_CATALOG.map((g) => ({
        id: g.id,
        label: g.label,
        description: g.description,
        badge: g.id === 'original' ? 'ORIG' : undefined,
      })),
    []
  );

  const canResetCurrent = activeCategory !== 'outfits';
  const dim = appearance.dimensions;

  const renderRightPanelContent = () => {
    switch (activeCategory) {
      case 'character':
        return (
          <div className="space-y-4">
            <div className="px-3 py-2 rounded-xl bg-[#191d30] border border-[#eef0f6]/10 text-[11px] leading-relaxed text-[#eef0f6]/68">
              Warm skin tint automatically masks away the character&apos;s sculpted dark eyes, lashes, and specular catchlights.
            </div>
            <ColorPickerRow
              label="Skin Tone"
              value={appearance.skinTone}
              swatches={SKIN_TONE_SWATCHES}
              badgeText={appearance.materials.face.tintStrength <= 0.01 ? 'Original' : undefined}
              onSelect={(hex) => avatarSettings.setComponentColor('face', hex)}
            />
            <div className="pt-3 border-t border-[#eef0f6]/10 space-y-2.5">
              <div className="text-[10px] uppercase tracking-[0.15em] text-[#f0d698]/85 font-semibold">
                PROPORTIONS
              </div>
              <SliderRow
                label="Head Scale"
                value={dim.headScale}
                min={0.84}
                max={1.18}
                step={0.01}
                displayValue={`${dim.headScale.toFixed(2)}×`}
                isModified={Math.abs(dim.headScale - 1) > 0.005}
                onReset={() => avatarSettings.updateDimensions({ headScale: 1.0 })}
                onChange={(v) => avatarSettings.updateDimensions({ headScale: v })}
              />
            </div>
            <MaterialEditor
              matKey="face"
              title="SKIN FINISH"
              appearance={appearance}
              showMetalness={false}
              showEmissive={false}
            />
          </div>
        );

      case 'helmet':
        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Helmet Style (7)
              </div>
              <WardrobeCarousel
                items={helmetModeItems}
                selectedId={appearance.helmetMode}
                onSelect={(id) =>
                  avatarSettings.update({
                    presetId: 'custom',
                    helmetMode: id as AppearanceConfig['helmetMode'],
                  })
                }
                ariaLabel="Helmet style"
              />
            </div>

            {appearance.helmetMode !== 'none' && (
              <>
                <div className="pt-3 border-t border-[#eef0f6]/10 space-y-2.5">
                  <div className="text-[10px] uppercase tracking-[0.15em] text-[#f0d698]/85 font-semibold">
                    HELMET DIMENSIONS
                  </div>
                  <SliderRow
                    label="Width (X)"
                    value={dim.helmetWidth}
                    min={0.78}
                    max={1.32}
                    displayValue={`${Math.round(dim.helmetWidth * 100)}%`}
                    isModified={Math.abs(dim.helmetWidth - 1) > 0.005}
                    onReset={() => avatarSettings.updateDimensions({ helmetWidth: 1.0 })}
                    onChange={(v) => avatarSettings.updateDimensions({ helmetWidth: v })}
                  />
                  <SliderRow
                    label="Height (Y)"
                    value={dim.helmetHeight}
                    min={0.78}
                    max={1.32}
                    displayValue={`${Math.round(dim.helmetHeight * 100)}%`}
                    isModified={Math.abs(dim.helmetHeight - 1) > 0.005}
                    onReset={() => avatarSettings.updateDimensions({ helmetHeight: 1.0 })}
                    onChange={(v) => avatarSettings.updateDimensions({ helmetHeight: v })}
                  />
                  <SliderRow
                    label="Depth (Z)"
                    value={dim.helmetDepth}
                    min={0.78}
                    max={1.32}
                    displayValue={`${Math.round(dim.helmetDepth * 100)}%`}
                    isModified={Math.abs(dim.helmetDepth - 1) > 0.005}
                    onReset={() => avatarSettings.updateDimensions({ helmetDepth: 1.0 })}
                    onChange={(v) => avatarSettings.updateDimensions({ helmetDepth: v })}
                  />
                  {(appearance.helmetMode === 'clear_dome' ||
                    appearance.helmetMode === 'rounded_explorer') && (
                    <SliderRow
                      label="Glass Opacity"
                      value={appearance.sliders.domeOpacity}
                      min={0.08}
                      max={0.42}
                      displayValue={`${Math.round(appearance.sliders.domeOpacity * 100)}%`}
                      onChange={(v) => avatarSettings.updateSliders({ domeOpacity: v })}
                    />
                  )}
                  <SliderRow
                    label="Bezel Thickness"
                    value={appearance.sliders.helmetTrimWidth}
                    min={0.75}
                    max={1.35}
                    displayValue={`${appearance.sliders.helmetTrimWidth.toFixed(2)}×`}
                    isModified={Math.abs(appearance.sliders.helmetTrimWidth - 1) > 0.01}
                    onReset={() => avatarSettings.updateSliders({ helmetTrimWidth: 1.0 })}
                    onChange={(v) => avatarSettings.updateSliders({ helmetTrimWidth: v })}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                    Shell Finish
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {HELMET_FINISHES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          avatarSettings.update({ presetId: 'custom', helmetFinish: f.id })
                        }
                        className={`py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          appearance.helmetFinish === f.id
                            ? 'bg-[#5a4d7c]/85 border-[#f0d698]/60 text-[#f8f3e4]'
                            : 'bg-[#1e2133] border-[#eef0f6]/10 text-[#eef0f6]/75 hover:bg-[#272b42]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                    Antenna Mount
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {ANTENNA_OPTIONS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          avatarSettings.update({ presetId: 'custom', antennaStyle: a.id })
                        }
                        className={`py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          appearance.antennaStyle === a.id
                            ? 'bg-[#5a4d7c]/85 border-[#f0d698]/60 text-[#f8f3e4]'
                            : 'bg-[#1e2133] border-[#eef0f6]/10 text-[#eef0f6]/75 hover:bg-[#272b42]'
                        }`}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>

                <ColorPickerRow
                  label="Helmet Colour"
                  value={appearance.helmetColor}
                  swatches={SUIT_SWATCHES}
                  onSelect={(hex) => avatarSettings.setComponentColor('helmet', hex)}
                />

                {appearance.helmetMode === 'tinted_visor' && (
                  <ColorPickerRow
                    label="Visor Reflection Tint"
                    value={appearance.visorTint}
                    swatches={VISOR_SWATCHES}
                    onSelect={(hex) =>
                      avatarSettings.update({ presetId: 'custom', visorTint: hex })
                    }
                  />
                )}

                <div className="space-y-1.5 pt-2 border-t border-[#eef0f6]/10">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                    Helmet Attachments
                  </div>
                  <div className="space-y-1.5">
                    {WARDROBE_ACCESSORY_CATALOG.filter((a) => a.category === 'helmet').map((a) => (
                      <ToggleRow
                        key={a.id}
                        label={a.label}
                        description={a.description}
                        checked={appearance.accessories[a.id]}
                        onToggle={() => toggleAccessory(a.id)}
                      />
                    ))}
                  </div>
                </div>

                <MaterialEditor matKey="helmet" title="HELMET MATERIAL" appearance={appearance} />
              </>
            )}

            <div className="pt-3 border-t border-[#eef0f6]/10 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/60 font-medium">
                Functional Module
              </div>
              <div className="space-y-1">
                {FUNCTIONAL_HELMET_MODULES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => avatarSettings.updateEquipment({ functionalHelmet: m.id })}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      appearance.equipment.functionalHelmet === m.id
                        ? 'bg-[#2a2742] border-[#f0d698]/50 text-[#f8f3e4]'
                        : 'bg-[#1a1d2e] border-[#eef0f6]/8 text-[#eef0f6]/70 hover:bg-[#23273d]'
                    }`}
                  >
                    <div className="text-[11px] font-medium">{m.label}</div>
                    <div className="text-[9.5px] text-[#eef0f6]/50">{m.role}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 'hair':
        return (
          <div className="space-y-4">
            <div className="px-3 py-2 rounded-xl bg-[#191d30] border border-[#eef0f6]/10 text-[11px] leading-relaxed text-[#eef0f6]/68">
              Uses the imported model&apos;s sculpted wavy PBR hair mesh with real-time secondary swing. Adjust visibility, volume, luminance-preserving dye, or attach 21 3D clips in the <button type="button" onClick={() => setActiveCategory('clips')} className="text-[#f0d698] underline cursor-pointer">Clips</button> tab.
            </div>
            <div className="space-y-2">
              <ToggleRow
                label="Show Sculpted Hair"
                description="Toggle hair visibility independently"
                checked={appearance.showHair}
                onToggle={() =>
                  avatarSettings.update({ presetId: 'custom', showHair: !appearance.showHair })
                }
              />
              <ToggleRow
                label="Original White Daisy Clip"
                description="Built-in blossom clip on right brow"
                checked={appearance.showOrigHairClip}
                onToggle={() =>
                  avatarSettings.update({
                    presetId: 'custom',
                    showOrigHairClip: !appearance.showOrigHairClip,
                  })
                }
              />
            </div>

            {appearance.showHair && (
              <>
                <SliderRow
                  label="Hair Volume"
                  value={dim.hairVolume}
                  min={0.86}
                  max={1.2}
                  displayValue={`${Math.round(dim.hairVolume * 100)}%`}
                  isModified={Math.abs(dim.hairVolume - 1) > 0.005}
                  onReset={() => avatarSettings.updateDimensions({ hairVolume: 1.0 })}
                  onChange={(v) => avatarSettings.updateDimensions({ hairVolume: v })}
                />
                <ColorPickerRow
                  label="Hair Colour"
                  value={appearance.hairColor}
                  swatches={HAIR_COLOR_SWATCHES}
                  badgeText={appearance.materials.hair.tintStrength <= 0.01 ? 'Original' : undefined}
                  onSelect={(hex) => avatarSettings.setComponentColor('hair', hex)}
                />
                <MaterialEditor matKey="hair" title="HAIR SHADER" appearance={appearance} />
              </>
            )}
          </div>
        );

      case 'clips':
        return (
          <div className="space-y-3.5">
            {/* Slot tabs: Left / Right / Crown */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'hairLeft', label: 'Left' },
                  { id: 'hairRight', label: 'Right' },
                  { id: 'hairTop', label: 'Crown' },
                ] as const
              ).map((slot) => {
                const equipped = appearance.hairSlots[slot.id] !== 'none';
                const active = activeClipSlot === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setActiveClipSlot(slot.id)}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                      active
                        ? 'bg-[#5a4d7c]/85 border-[#f0d698]/60 text-[#f8f3e4]'
                        : 'bg-[#1e2133] border-[#eef0f6]/10 text-[#eef0f6]/75 hover:bg-[#272b42]'
                    }`}
                  >
                    <span>{slot.label}</span>
                    {equipped && <span className="w-1.5 h-1.5 rounded-full bg-[#f0d698]" />}
                  </button>
                );
              })}
            </div>

            {/* Filter row */}
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'clip', label: 'Clips' },
                  { id: 'ornament', label: 'Ornaments' },
                  { id: 'special', label: 'Special' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setClipFilter(f.id)}
                  className={`flex-1 py-1 rounded-md text-[10px] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                    clipFilter === f.id
                      ? 'bg-[#2f2c48] text-[#f0d698] border border-[#f0d698]/35'
                      : 'text-[#eef0f6]/55 hover:text-[#eef0f6]/85 border border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* 2-column minimalist glyph card grid echoing the studio reference */}
            <div className="grid grid-cols-2 gap-2 max-h-[250px] overflow-y-auto pr-0.5">
              <button
                type="button"
                onClick={() => avatarSettings.updateHairSlot(activeClipSlot, 'none')}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border transition-all cursor-pointer ${
                  appearance.hairSlots[activeClipSlot] === 'none'
                    ? 'bg-[#5a4d7c]/85 border-[#f0d698]/60 text-[#f0d698]'
                    : 'bg-[#222539] border-[#eef0f6]/10 text-[#eef0f6]/65 hover:bg-[#2a2e46]'
                }`}
              >
                <OrnamentGlyph glyph="none" size={20} />
                <span className="text-[10px] text-[#eef0f6]/85">None</span>
              </button>
              {filteredClips.map((clip) => {
                const selected = appearance.hairSlots[activeClipSlot] === clip.id;
                return (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => avatarSettings.updateHairSlot(activeClipSlot, clip.id as HairClipId)}
                    title={clip.description}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#5a4d7c]/85 border-[#f0d698]/60 text-[#f0d698] shadow-[0_4px_14px_rgba(12,10,28,0.45)]'
                        : 'bg-[#222539] border-[#eef0f6]/10 text-[#f0d698]/85 hover:bg-[#2a2e46] hover:border-[#eef0f6]/24'
                    }`}
                  >
                    <OrnamentGlyph glyph={clip.glyph} size={20} />
                    <span className="text-[10px] leading-tight text-center text-[#eef0f6]/90 truncate max-w-full">
                      {clip.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#eef0f6]/10 space-y-3">
              <ColorPickerRow
                label="Accent Colour"
                value={appearance.clipAccentColor}
                swatches={CLIP_ACCENT_SWATCHES}
                onSelect={(hex) =>
                  avatarSettings.update({ presetId: 'custom', clipAccentColor: hex })
                }
              />
              <ToggleRow
                label="Original White Clip"
                description="Built-in right-brow daisy"
                checked={appearance.showOrigHairClip}
                onToggle={() =>
                  avatarSettings.update({
                    presetId: 'custom',
                    showOrigHairClip: !appearance.showOrigHairClip,
                  })
                }
              />
            </div>
          </div>
        );

      case 'suit':
        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Suit Style Presets
              </div>
              <WardrobeCarousel
                items={suitStyleItems}
                selectedId={appearance.suitStyle}
                onSelect={(id) =>
                  avatarSettings.applySuitStyle(id as AppearanceConfig['suitStyle'])
                }
                ariaLabel="Suit style"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Surface Finish
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {SUIT_FINISHES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      const rough =
                        f.id === 'matte' ? 0.86 : f.id === 'metallic' ? 0.32 : f.id === 'pearl' ? 0.5 : 0.72;
                      const metal =
                        f.id === 'metallic' ? 0.48 : f.id === 'pearl' ? 0.16 : 0.04;
                      avatarSettings.update({
                        presetId: 'custom',
                        suitFinish: f.id,
                        materials: {
                          ...appearance.materials,
                          suit: { ...appearance.materials.suit, roughness: rough, metalness: metal },
                        },
                      });
                    }}
                    className={`py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                      appearance.suitFinish === f.id
                        ? 'bg-[#5a4d7c]/85 border-[#f0d698]/60 text-[#f8f3e4]'
                        : 'bg-[#1e2133] border-[#eef0f6]/10 text-[#eef0f6]/75 hover:bg-[#272b42]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <ColorPickerRow
              label="Main Suit Colour"
              value={appearance.suitColor}
              swatches={SUIT_SWATCHES}
              badgeText={appearance.materials.suit.tintStrength <= 0.01 ? 'Original' : undefined}
              onSelect={(hex) => avatarSettings.setComponentColor('suit', hex)}
            />

            <ColorPickerRow
              label="Trim & Harness Accent"
              value={effectiveTrimPreview}
              swatches={TRIM_SWATCHES}
              badgeText={appearance.materials.trim.tintStrength <= 0.01 ? 'Original' : undefined}
              onSelect={(hex) => {
                avatarSettings.updateSliders({ accentHueShift: 0, accentIntensity: 1.0 });
                avatarSettings.setComponentColor('trim', hex);
              }}
            />

            <ColorPickerRow
              label="Luminous Core Glow"
              value={appearance.coreGlow}
              swatches={CORE_SWATCHES}
              onSelect={(hex) => avatarSettings.update({ presetId: 'custom', coreGlow: hex })}
            />

            <div className="pt-2 border-t border-[#eef0f6]/10 space-y-2">
              <SliderRow
                label="Accent Hue Fine-Tune"
                value={appearance.sliders.accentHueShift}
                min={-180}
                max={180}
                step={2}
                displayValue={`${appearance.sliders.accentHueShift > 0 ? '+' : ''}${Math.round(appearance.sliders.accentHueShift)}°`}
                isModified={appearance.sliders.accentHueShift !== 0}
                onReset={() => avatarSettings.updateSliders({ accentHueShift: 0 })}
                onChange={(v) => {
                  avatarSettings.updateSliders({ accentHueShift: v });
                  if (appearance.materials.trim.tintStrength < 0.05) {
                    avatarSettings.updateComponentMaterial('trim', { tintStrength: 0.85 });
                  }
                }}
              />
              <SliderRow
                label="Core Glow Intensity"
                value={appearance.sliders.coreGlowIntensity}
                min={0.3}
                max={1.8}
                step={0.05}
                displayValue={`${Math.round(appearance.sliders.coreGlowIntensity * 100)}%`}
                isModified={Math.abs(appearance.sliders.coreGlowIntensity - 1) > 0.02}
                onReset={() => avatarSettings.updateSliders({ coreGlowIntensity: 1.0 })}
                onChange={(v) => avatarSettings.updateSliders({ coreGlowIntensity: v })}
              />
            </div>

            <MaterialEditor matKey="suit" title="MAIN SUIT MATERIAL" appearance={appearance} />
            <MaterialEditor matKey="trim" title="TRIM & HARNESS MATERIAL" appearance={appearance} />

            <div className="pt-3 border-t border-[#eef0f6]/10 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/60 font-medium">
                Functional Suit Rating
              </div>
              <div className="space-y-1">
                {FUNCTIONAL_SUIT_MODULES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => avatarSettings.updateEquipment({ functionalSuit: m.id })}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      appearance.equipment.functionalSuit === m.id
                        ? 'bg-[#2a2742] border-[#f0d698]/50 text-[#f8f3e4]'
                        : 'bg-[#1a1d2e] border-[#eef0f6]/8 text-[#eef0f6]/70 hover:bg-[#23273d]'
                    }`}
                  >
                    <div className="text-[11px] font-medium">{m.label}</div>
                    <div className="text-[9.5px] text-[#eef0f6]/50">{m.role}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 'torso':
        return (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <div className="text-[10px] uppercase tracking-[0.15em] text-[#f0d698]/85 font-semibold">
                TORSO PROPORTION
              </div>
              <SliderRow
                label="Torso Width"
                value={dim.torsoWidth}
                min={0.84}
                max={1.24}
                displayValue={`${Math.round(dim.torsoWidth * 100)}%`}
                isModified={Math.abs(dim.torsoWidth - 1) > 0.005}
                onReset={() => avatarSettings.updateDimensions({ torsoWidth: 1.0 })}
                onChange={(v) => avatarSettings.updateDimensions({ torsoWidth: v })}
              />
            </div>

            <ColorPickerRow
              label="Secondary Panel Accent"
              value={appearance.secondaryColor}
              swatches={SECONDARY_PANEL_SWATCHES}
              onSelect={(hex) => {
                avatarSettings.update({
                  presetId: 'custom',
                  secondaryColor: hex,
                  ...(appearance.materials.suit.tintStrength < 0.05
                    ? {
                        materials: {
                          ...appearance.materials,
                          suit: { ...appearance.materials.suit, tintStrength: 0.97 },
                        },
                      }
                    : {}),
                });
              }}
            />

            <div className="pt-3 border-t border-[#eef0f6]/10 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Chest, Collar & Companion
              </div>
              {WARDROBE_ACCESSORY_CATALOG.filter((a) => a.category === 'chest').map((a) => (
                <ToggleRow
                  key={a.id}
                  label={a.label}
                  description={a.description}
                  checked={appearance.accessories[a.id]}
                  onToggle={() => toggleAccessory(a.id)}
                />
              ))}
            </div>
          </div>
        );

      case 'arms':
        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Shoulder Armour (4)
              </div>
              <WardrobeCarousel
                items={shoulderItems}
                selectedId={appearance.shoulderArmorStyle}
                onSelect={(id) =>
                  avatarSettings.update({
                    presetId: 'custom',
                    shoulderArmorStyle: id as AppearanceConfig['shoulderArmorStyle'],
                  })
                }
                ariaLabel="Shoulder armour style"
              />
            </div>

            <SliderRow
              label="Shoulder Gear Size"
              value={dim.shoulderSize}
              min={0.78}
              max={1.38}
              displayValue={`${Math.round(dim.shoulderSize * 100)}%`}
              isModified={Math.abs(dim.shoulderSize - 1) > 0.005}
              onReset={() => avatarSettings.updateDimensions({ shoulderSize: 1.0 })}
              onChange={(v) => avatarSettings.updateDimensions({ shoulderSize: v })}
            />

            <div className="pt-3 border-t border-[#eef0f6]/10 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Shoulder Patches & Wrist Gear
              </div>
              {WARDROBE_ACCESSORY_CATALOG.filter(
                (a) =>
                  a.id === 'missionPatch' ||
                  a.id === 'shoulderEmblem' ||
                  a.id === 'wristDisplay' ||
                  a.id === 'wristband' ||
                  a.id === 'wristCharm'
              ).map((a) => (
                <ToggleRow
                  key={a.id}
                  label={a.label}
                  description={a.description}
                  checked={appearance.accessories[a.id]}
                  onToggle={() => toggleAccessory(a.id)}
                />
              ))}
            </div>
          </div>
        );

      case 'gloves':
        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Glove & Cuff Style (3)
              </div>
              <WardrobeCarousel
                items={gloveItems}
                selectedId={appearance.gloveStyle}
                onSelect={(id) =>
                  avatarSettings.update({
                    presetId: 'custom',
                    gloveStyle: id as AppearanceConfig['gloveStyle'],
                  })
                }
                ariaLabel="Glove style"
              />
            </div>

            <SliderRow
              label="Glove / Hand Size"
              value={dim.gloveSize}
              min={0.8}
              max={1.35}
              displayValue={`${Math.round(dim.gloveSize * 100)}%`}
              isModified={Math.abs(dim.gloveSize - 1) > 0.005}
              onReset={() => avatarSettings.updateDimensions({ gloveSize: 1.0 })}
              onChange={(v) => avatarSettings.updateDimensions({ gloveSize: v })}
            />

            <ColorPickerRow
              label="Glove Colour"
              value={appearance.gloveColor}
              swatches={BOOT_GLOVE_SWATCHES}
              badgeText={appearance.materials.gloves.tintStrength <= 0.01 ? 'Original' : undefined}
              onSelect={(hex) => avatarSettings.setComponentColor('gloves', hex)}
            />

            <MaterialEditor matKey="gloves" title="GLOVE MATERIAL" appearance={appearance} />
          </div>
        );

      case 'backpack':
        return (
          <div className="space-y-4">
            <ToggleRow
              label="Equip Modular Backpack"
              description="Auto-adjusts behind flowing hair or flush to suit when hair is hidden"
              checked={appearance.showBackpack}
              onToggle={() =>
                avatarSettings.update({
                  presetId: 'custom',
                  showBackpack: !appearance.showBackpack,
                })
              }
            />

            {appearance.showBackpack && (
              <>
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                    Backpack Style (6)
                  </div>
                  <WardrobeCarousel
                    items={backpackItems}
                    selectedId={appearance.backpackStyle}
                    onSelect={(id) =>
                      avatarSettings.update({
                        presetId: 'custom',
                        backpackStyle: id as AppearanceConfig['backpackStyle'],
                      })
                    }
                    ariaLabel="Backpack style"
                  />
                </div>

                <div className="pt-3 border-t border-[#eef0f6]/10 space-y-2.5">
                  <div className="text-[10px] uppercase tracking-[0.15em] text-[#f0d698]/85 font-semibold">
                    BACKPACK DIMENSIONS
                  </div>
                  <SliderRow
                    label="Width (X)"
                    value={dim.backpackWidth}
                    min={0.65}
                    max={1.45}
                    displayValue={`${Math.round(dim.backpackWidth * 100)}%`}
                    isModified={Math.abs(dim.backpackWidth - 1) > 0.005}
                    onReset={() => avatarSettings.updateDimensions({ backpackWidth: 1.0 })}
                    onChange={(v) => avatarSettings.updateDimensions({ backpackWidth: v })}
                  />
                  <SliderRow
                    label="Height (Y)"
                    value={dim.backpackHeight}
                    min={0.65}
                    max={1.45}
                    displayValue={`${Math.round(dim.backpackHeight * 100)}%`}
                    isModified={Math.abs(dim.backpackHeight - 1) > 0.005}
                    onReset={() => avatarSettings.updateDimensions({ backpackHeight: 1.0 })}
                    onChange={(v) => avatarSettings.updateDimensions({ backpackHeight: v })}
                  />
                  <SliderRow
                    label="Depth (Z)"
                    value={dim.backpackDepth}
                    min={0.65}
                    max={1.45}
                    displayValue={`${Math.round(dim.backpackDepth * 100)}%`}
                    isModified={Math.abs(dim.backpackDepth - 1) > 0.005}
                    onReset={() => avatarSettings.updateDimensions({ backpackDepth: 1.0 })}
                    onChange={(v) => avatarSettings.updateDimensions({ backpackDepth: v })}
                  />
                </div>

                <ColorPickerRow
                  label="Pack Shell Colour"
                  value={appearance.packColor}
                  swatches={SUIT_SWATCHES}
                  onSelect={(hex) => avatarSettings.setComponentColor('backpack', hex)}
                />

                <div className="space-y-1.5 pt-2 border-t border-[#eef0f6]/10">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                    Pack Attachments
                  </div>
                  {WARDROBE_ACCESSORY_CATALOG.filter((a) => a.category === 'backpack').map((a) => (
                    <ToggleRow
                      key={a.id}
                      label={a.label}
                      description={a.description}
                      checked={appearance.accessories[a.id]}
                      onToggle={() => toggleAccessory(a.id)}
                    />
                  ))}
                </div>

                <MaterialEditor
                  matKey="backpack"
                  title="PACK MATERIAL"
                  appearance={appearance}
                />
              </>
            )}

            <div className="pt-3 border-t border-[#eef0f6]/10 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/60 font-medium">
                Functional Core
              </div>
              <div className="space-y-1">
                {FUNCTIONAL_PACK_MODULES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => avatarSettings.updateEquipment({ functionalPack: m.id })}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      appearance.equipment.functionalPack === m.id
                        ? 'bg-[#2a2742] border-[#f0d698]/50 text-[#f8f3e4]'
                        : 'bg-[#1a1d2e] border-[#eef0f6]/8 text-[#eef0f6]/70 hover:bg-[#23273d]'
                    }`}
                  >
                    <div className="text-[11px] font-medium">{m.label}</div>
                    <div className="text-[9.5px] text-[#eef0f6]/50">{m.role}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 'waist':
        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Belt & Hip Equipment
              </div>
              {WARDROBE_ACCESSORY_CATALOG.filter(
                (a) => a.id === 'utilityPouches' || a.id === 'beltCharm'
              ).map((a) => (
                <ToggleRow
                  key={a.id}
                  label={a.label}
                  description={a.description}
                  checked={appearance.accessories[a.id]}
                  onToggle={() => toggleAccessory(a.id)}
                />
              ))}
            </div>
            <div className="pt-3 border-t border-[#eef0f6]/10">
              <ColorPickerRow
                label="Belt & Trim Accent"
                value={effectiveTrimPreview}
                swatches={TRIM_SWATCHES}
                onSelect={(hex) => {
                  avatarSettings.updateSliders({ accentHueShift: 0, accentIntensity: 1.0 });
                  avatarSettings.setComponentColor('trim', hex);
                }}
              />
            </div>
          </div>
        );

      case 'legs':
        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Knee Pad Style (4)
              </div>
              <WardrobeCarousel
                items={kneeItems}
                selectedId={appearance.kneePadStyle}
                onSelect={(id) =>
                  avatarSettings.update({
                    presetId: 'custom',
                    kneePadStyle: id as AppearanceConfig['kneePadStyle'],
                  })
                }
                ariaLabel="Knee pad style"
              />
            </div>

            <SliderRow
              label="Knee Pad Size"
              value={dim.kneePadSize}
              min={0.75}
              max={1.4}
              displayValue={`${Math.round(dim.kneePadSize * 100)}%`}
              isModified={Math.abs(dim.kneePadSize - 1) > 0.005}
              onReset={() => avatarSettings.updateDimensions({ kneePadSize: 1.0 })}
              onChange={(v) => avatarSettings.updateDimensions({ kneePadSize: v })}
            />

            <ColorPickerRow
              label="Knee Pad Colour"
              value={appearance.kneePadColor}
              swatches={BOOT_GLOVE_SWATCHES}
              badgeText={appearance.materials.kneepads.tintStrength <= 0.01 ? 'Original' : undefined}
              onSelect={(hex) => avatarSettings.setComponentColor('kneepads', hex)}
            />

            <MaterialEditor matKey="kneepads" title="KNEE PAD MATERIAL" appearance={appearance} />
          </div>
        );

      case 'boots':
        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/68 font-medium">
                Boot Style (4)
              </div>
              <WardrobeCarousel
                items={bootItems}
                selectedId={appearance.bootStyle}
                onSelect={(id) =>
                  avatarSettings.update({
                    presetId: 'custom',
                    bootStyle: id as AppearanceConfig['bootStyle'],
                  })
                }
                ariaLabel="Boot style"
              />
            </div>

            <div className="space-y-1">
              <SliderRow
                label="Boot Size (Auto-Grounded)"
                value={dim.bootSize}
                min={0.82}
                max={1.32}
                displayValue={`${Math.round(dim.bootSize * 100)}%`}
                isModified={Math.abs(dim.bootSize - 1) > 0.005}
                onReset={() => avatarSettings.updateDimensions({ bootSize: 1.0 })}
                onChange={(v) => avatarSettings.updateDimensions({ bootSize: v })}
              />
              <p className="text-[10px] text-[#eef0f6]/45">
                Automatically compensates stance height so boot soles remain flush on the ground.
              </p>
            </div>

            <ColorPickerRow
              label="Boot Upper Colour"
              value={appearance.bootColor}
              swatches={BOOT_GLOVE_SWATCHES}
              badgeText={appearance.materials.boots.tintStrength <= 0.01 ? 'Original' : undefined}
              onSelect={(hex) => avatarSettings.setComponentColor('boots', hex)}
            />

            <ColorPickerRow
              label="Sole Overlay Accent"
              value={appearance.soleColor}
              swatches={SOLE_SWATCHES}
              onSelect={(hex) => {
                avatarSettings.update({
                  presetId: 'custom',
                  soleColor: hex,
                  ...(appearance.materials.boots.tintStrength < 0.05
                    ? {
                        materials: {
                          ...appearance.materials,
                          boots: { ...appearance.materials.boots, tintStrength: 0.97 },
                        },
                      }
                    : {}),
                });
              }}
            />

            <ToggleRow
              label="Boot Star Clips"
              description="Mini metallic ankle charms"
              checked={appearance.accessories.bootCharm}
              onToggle={() => toggleAccessory('bootCharm')}
            />

            <MaterialEditor matKey="boots" title="BOOT MATERIAL" appearance={appearance} />
          </div>
        );

      case 'accessories':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/65">
                {activeAccessoryCount} of {WARDROBE_ACCESSORY_CATALOG.length} active
              </span>
              {activeAccessoryCount > 0 && (
                <button
                  type="button"
                  onClick={() => avatarSettings.resetComponent('accessories')}
                  className="text-[10px] text-[#eef0f6]/55 hover:text-[#f0d698] cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {ACC_FILTER_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAccFilter(t.id)}
                  className={`px-2 py-1 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                    accFilter === t.id
                      ? 'bg-[#5a4d7c]/85 text-[#f0d698] border border-[#f0d698]/40'
                      : 'bg-[#1c1f33] text-[#eef0f6]/62 border border-[#eef0f6]/8 hover:text-[#eef0f6]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              {filteredAccessories.map((a) => (
                <ToggleRow
                  key={a.id}
                  label={a.label}
                  description={a.description}
                  checked={appearance.accessories[a.id]}
                  onToggle={() => toggleAccessory(a.id)}
                />
              ))}
            </div>
          </div>
        );

      case 'outfits':
        return (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => avatarSettings.randomize()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#272a42] hover:bg-[#323654] border border-[#eef0f6]/14 text-[11px] font-medium text-[#eef0f6] transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#f0d698]" />
                Randomize
              </button>
              {confirmResetAll ? (
                <button
                  type="button"
                  onClick={() => {
                    avatarSettings.reset();
                    setConfirmResetAll(false);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#733245] hover:bg-[#8c3d54] border border-[#f29eb6]/50 text-[11px] font-medium text-white transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Confirm Reset
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  onMouseLeave={() => setConfirmResetAll(false)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#1e2133] hover:bg-[#2a2e45] border border-[#eef0f6]/12 text-[11px] font-medium text-[#eef0f6]/80 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset All
                </button>
              )}
            </div>

            {/* Save current outfit */}
            <div className="space-y-1.5 pt-2 border-t border-[#eef0f6]/10">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#f0d698]/85 font-semibold">
                Save Current Look ({savedOutfits.length}/12)
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={32}
                  value={newOutfitName}
                  onChange={(e) => setNewOutfitName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveOutfit();
                  }}
                  placeholder="Name this outfit..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#141726] border border-[#eef0f6]/15 text-[11.5px] text-[#eef0f6] placeholder:text-[#eef0f6]/35 focus:outline-none focus:border-[#f0d698]/60"
                />
                <button
                  type="button"
                  onClick={handleSaveOutfit}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#5a4d7c] hover:bg-[#6a5b91] border border-[#f0d698]/45 text-[11px] font-medium text-[#f8f3e4] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </div>

            {/* Saved outfits list */}
            {savedOutfits.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/60 font-medium">
                  Saved Outfits
                </div>
                {savedOutfits.map((outfit) => (
                  <div
                    key={outfit.id}
                    className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl bg-[#1d2033] border border-[#eef0f6]/10"
                  >
                    {renamingId === outfit.id ? (
                      <input
                        type="text"
                        autoFocus
                        maxLength={32}
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            avatarSettings.renameOutfit(outfit.id, renameDraft);
                            setRenamingId(null);
                          } else if (e.key === 'Escape') {
                            setRenamingId(null);
                          }
                        }}
                        onBlur={() => {
                          avatarSettings.renameOutfit(outfit.id, renameDraft);
                          setRenamingId(null);
                        }}
                        className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-[#101321] border border-[#f0d698]/50 text-[11px] text-[#eef0f6]"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => avatarSettings.equipOutfit(outfit.id)}
                        className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer group"
                      >
                        <span
                          className="shrink-0 w-3.5 h-3.5 rounded-full border border-white/25"
                          style={{ backgroundColor: outfit.appearance.suitColor }}
                        />
                        <span className="text-[11.5px] font-medium text-[#eef0f6]/90 group-hover:text-[#f0d698] truncate">
                          {outfit.name}
                        </span>
                      </button>
                    )}
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        title="Rename"
                        onClick={() => {
                          setRenamingId(outfit.id);
                          setRenameDraft(outfit.name);
                        }}
                        className="p-1 text-[#eef0f6]/45 hover:text-[#f0d698] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Duplicate"
                        onClick={() => avatarSettings.duplicateOutfit(outfit.id)}
                        className="p-1 text-[#eef0f6]/45 hover:text-[#f0d698] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={() => avatarSettings.deleteOutfit(outfit.id)}
                        className="p-1 text-[#eef0f6]/45 hover:text-[#f29eb6] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 7 curated presets */}
            <div className="space-y-1.5 pt-2 border-t border-[#eef0f6]/10">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#eef0f6]/60 font-medium">
                Curated Presets ({AVATAR_PRESETS.length})
              </div>
              <div className="space-y-1.5">
                {AVATAR_PRESETS.map((preset) => {
                  const active = appearance.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => avatarSettings.applyPreset(preset.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#5a4d7c]/80 border-[#f0d698]/60 text-[#f8f3e4]'
                          : 'bg-[#1d2033] border-[#eef0f6]/10 text-[#eef0f6]/82 hover:bg-[#262a42]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[12px] font-medium truncate">{preset.label}</span>
                          {preset.id === 'luna_18' && (
                            <span className="text-[8.5px] uppercase tracking-[0.12em] text-[#9ae4ff]">
                              Original
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#eef0f6]/55 truncate mt-0.5">
                          {preset.tagline}
                        </div>
                      </div>
                      <div className="flex items-center -space-x-1 shrink-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#0b0d17]"
                          style={{ backgroundColor: preset.config.suitColor }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#0b0d17]"
                          style={{ backgroundColor: preset.config.trimAccent }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#0b0d17]"
                          style={{ backgroundColor: preset.config.coreGlow }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col pointer-events-none text-[#eef0f6]"
      role="dialog"
      aria-modal="true"
      aria-label="Character Customisation Studio"
    >
      {/* Top Studio Header Bar */}
      <header
        className={`pointer-events-auto shrink-0 flex items-center justify-between px-3 md:px-6 bg-[#0b0d17]/95 border-b border-[#eef0f6]/10 l1-safe-top l1-safe-left l1-safe-right ${
          isShortLandscape ? 'h-11' : 'h-13 md:h-12'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-[12px] sm:text-[13px] md:text-[14px] font-semibold tracking-[0.14em] md:tracking-[0.16em] uppercase text-[#f0d698] truncate">
            CHARACTER CUSTOMISATION
          </h1>
          <span className="hidden sm:inline text-[10px] tracking-[0.14em] uppercase text-[#eef0f6]/45">
            {activeAccessoryCount > 0 ? `${activeAccessoryCount} gear active` : 'Original PBR'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-[11px] font-medium tracking-[0.16em] uppercase text-[#9db4d9]/80">
            {activeProfileLabel}
          </span>
          <button
            type="button"
            onClick={() => {
              onSavedToast?.();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] md:min-h-0 md:py-1 rounded-lg bg-[#5a4d7c] hover:bg-[#6a5b91] border border-[#f0d698]/50 text-[11px] font-medium text-[#f8f3e4] transition-colors cursor-pointer touch-manipulation"
          >
            <Save className="w-3.5 h-3.5 md:w-3 md:h-3 text-[#f0d698]" />
            Done
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wardrobe"
            className="w-10 h-10 md:w-7 md:h-7 rounded-lg bg-[#1d2033] hover:bg-[#2a2e47] border border-[#eef0f6]/12 flex items-center justify-center text-[#eef0f6]/75 hover:text-white transition-colors cursor-pointer touch-manipulation"
          >
            <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Responsive Studio Body (3-column on desktop or side-split in short landscape, stacked w/ collapsible sheet on portrait) */}
      <div
        className={`flex-1 min-h-0 flex ${
          isShortLandscape ? 'flex-row' : 'flex-col md:flex-row'
        }`}
      >
        {/* Left Category Rail (14 categories) */}
        <nav
          aria-label="Wardrobe categories"
          className={
            isShortLandscape
              ? 'pointer-events-auto shrink-0 w-[108px] bg-[#0b0d17]/92 border-r border-[#eef0f6]/10 px-2 py-2 flex flex-col gap-1 overflow-y-auto l1-scroll-y l1-safe-left'
              : 'pointer-events-auto shrink-0 md:w-[196px] bg-[#0b0d17]/92 md:border-r border-b md:border-b-0 border-[#eef0f6]/10 px-3 py-2 md:py-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-x-hidden md:overflow-y-auto ward-scroll-hide touch-pan-x md:touch-auto l1-scroll-y'
          }
        >
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={`shrink-0 text-left rounded-xl text-[12px] font-medium transition-all cursor-pointer border touch-manipulation ${
                  isShortLandscape
                    ? 'w-full px-2.5 py-2 text-[11px]'
                    : 'md:w-full min-h-[38px] md:min-h-0 px-3.5 py-2'
                } ${
                  active
                    ? 'bg-[#5a4d7c]/90 border-[#c3b2eb]/45 text-[#ffffff] shadow-[0_4px_14px_rgba(10,8,24,0.5)]'
                    : 'bg-[#1c1f32]/90 border-[#eef0f6]/8 text-[#eef0f6]/78 hover:bg-[#252942] hover:text-[#eef0f6]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </nav>

        {/* Centre Transparent Live 3D Preview Window (touch-none enables 2-finger pinch + 1-finger yaw) */}
        <div
          className={`pointer-events-auto relative flex-1 min-w-0 flex flex-col justify-between select-none cursor-grab active:cursor-grabbing touch-none ${
            isShortLandscape
              ? 'min-h-0 p-1.5'
              : mobileSheetCollapsed
                ? 'min-h-[260px] p-2.5 md:p-4'
                : 'min-h-[195px] p-2 md:p-4'
          }`}
          onPointerDown={handlePreviewPointerDown}
          onPointerMove={handlePreviewPointerMove}
          onPointerUp={handlePreviewPointerUp}
          onPointerCancel={handlePreviewPointerUp}
          onWheel={handlePreviewWheel}
        >
          {/* Subtle Midnight Glass outer frame border leaving center 100% transparent to WebGL */}
          <div className="pointer-events-none absolute inset-1.5 md:inset-3.5 rounded-2xl border border-[#eef0f6]/14 shadow-[inset_0_0_48px_rgba(8,10,20,0.45)]" />

          {/* Top-inside subtle preview animation & angle strip */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5 px-1.5 pt-0.5">
            {/* Idle / Walk / Run live animation toggle */}
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0d101d]/78 border border-[#eef0f6]/12">
              <Play className="w-3 h-3 text-[#f0d698]/75 ml-1.5 mr-0.5 hidden sm:inline" />
              {(['idle', 'walk', 'run'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangePreviewAnim?.(mode)}
                  className={`px-2 py-1 md:py-0.5 rounded-md text-[10px] uppercase tracking-[0.08em] font-medium transition-colors cursor-pointer touch-manipulation ${
                    previewAnim === mode
                      ? 'bg-[#5a4d7c] text-[#f8f3e4]'
                      : 'text-[#eef0f6]/65 hover:text-[#eef0f6]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {/* Focus & Gesture quick triggers */}
            <div className="inline-flex items-center gap-1">
              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0d101d]/78 border border-[#eef0f6]/12">
                {(
                  [
                    { id: 'full', label: 'Full' },
                    { id: 'head', label: 'Face' },
                    { id: 'boots', label: 'Boots' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onChangePreviewFocus?.(f.id)}
                    className={`px-2 py-1 md:py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer touch-manipulation ${
                      previewFocus === f.id
                        ? 'bg-[#5a4d7c] text-[#f8f3e4]'
                        : 'text-[#eef0f6]/65 hover:text-[#eef0f6]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {onTriggerPreviewGesture && (
                <button
                  type="button"
                  onClick={() => onTriggerPreviewGesture('wave', 1.45)}
                  title="Wave pose"
                  aria-label="Wave pose"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 rounded-lg bg-[#0d101d]/78 hover:bg-[#23273d]/90 border border-[#eef0f6]/12 text-[10px] text-[#f0d698] cursor-pointer touch-manipulation"
                >
                  <Hand className="w-3.5 h-3.5 md:w-3 md:h-3" />
                  <span className="hidden sm:inline">Wave</span>
                </button>
              )}
              {onTriggerPreviewGesture && (
                <button
                  type="button"
                  onClick={() => onTriggerPreviewGesture('celebrate', 1.5)}
                  title="Celebrate pose"
                  aria-label="Celebrate pose"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 rounded-lg bg-[#0d101d]/78 hover:bg-[#23273d]/90 border border-[#eef0f6]/12 text-[10px] text-[#c3b2eb] cursor-pointer touch-manipulation"
                >
                  <Sparkles className="w-3.5 h-3.5 md:w-3 md:h-3" />
                  <span className="hidden sm:inline">Pose</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottom live caption + angle / zoom buttons */}
          <div className="relative z-10 flex flex-col items-center gap-1 pb-0.5">
            <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[#0d101d]/78 border border-[#eef0f6]/12">
              {(
                [
                  { label: 'Front', deg: 0 },
                  { label: 'Side', deg: 90 },
                  { label: 'Back', deg: 180 },
                ] as const
              ).map((ang) => {
                const close = Math.abs((((previewYawDeg - ang.deg) + 540) % 360) - 180) < 18;
                return (
                  <button
                    key={ang.label}
                    type="button"
                    onClick={() => onChangePreviewYaw(ang.deg)}
                    className={`px-2.5 py-1 md:px-2 md:py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer touch-manipulation ${
                      close
                        ? 'bg-[#5a4d7c] text-[#f8f3e4]'
                        : 'text-[#eef0f6]/68 hover:text-[#eef0f6]'
                    }`}
                  >
                    {ang.label}
                  </button>
                );
              })}
              <span className="w-px h-3.5 bg-[#eef0f6]/15 mx-0.5" />
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => {
                  const next = Number(Math.max(0.65, zoomLiveRef.current - 0.16).toFixed(2));
                  zoomLiveRef.current = next;
                  onChangePreviewZoom?.(next);
                }}
                className="w-8 h-8 md:w-auto md:h-auto md:p-1 rounded flex items-center justify-center text-[#eef0f6]/70 hover:text-[#f0d698] cursor-pointer touch-manipulation"
              >
                <ZoomOut className="w-3.5 h-3.5 md:w-3 md:h-3" />
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => {
                  const next = Number(Math.min(1.75, zoomLiveRef.current + 0.16).toFixed(2));
                  zoomLiveRef.current = next;
                  onChangePreviewZoom?.(next);
                }}
                className="w-8 h-8 md:w-auto md:h-auto md:p-1 rounded flex items-center justify-center text-[#eef0f6]/70 hover:text-[#f0d698] cursor-pointer touch-manipulation"
              >
                <ZoomIn className="w-3.5 h-3.5 md:w-3 md:h-3" />
              </button>
              <button
                type="button"
                aria-label="Reset camera"
                title="Reset camera"
                onClick={() => {
                  yawLiveRef.current = 0;
                  zoomLiveRef.current = 1.0;
                  onChangePreviewYaw(0);
                  onChangePreviewZoom?.(1.0);
                  onChangePreviewFocus?.('full');
                  onChangePreviewAnim?.('idle');
                }}
                className="w-8 h-8 md:w-auto md:h-auto md:p-1 rounded flex items-center justify-center text-[#eef0f6]/70 hover:text-[#f0d698] cursor-pointer touch-manipulation"
              >
                <RotateCcw className="w-3.5 h-3.5 md:w-3 md:h-3" />
              </button>
            </div>

            {!isShortLandscape && (
              <div className="text-center pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] hidden sm:block">
                <div className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#f0d698]">
                  LIVE CHARACTER PREVIEW
                </div>
                <div className="text-[10px] tracking-[0.06em] text-[#eef0f6]/62">
                  Drag to rotate · Pinch or scroll to zoom
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right / Bottom Component Editor Panel */}
        <aside
          className={`pointer-events-auto shrink-0 bg-[#0b0d17]/94 flex flex-col min-h-0 ${
            isShortLandscape
              ? 'w-[258px] sm:w-[290px] max-h-none border-l border-[#eef0f6]/10 l1-safe-right'
              : `md:w-[328px] lg:w-[352px] md:border-l border-t md:border-t-0 border-[#eef0f6]/10 ${
                  mobileSheetCollapsed ? 'max-h-14 md:max-h-none' : 'max-h-[39dvh] md:max-h-none'
                }`
          }`}
        >
          <div className="shrink-0 px-3.5 md:px-4 pt-2.5 md:pt-3.5 pb-2 md:pb-2.5 border-b border-[#eef0f6]/10 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[12px] md:text-[13px] font-semibold tracking-[0.14em] uppercase text-[#f0d698] truncate">
                {activeCategoryMeta.heading}
              </h2>
              <p className="text-[10.5px] md:text-[11px] text-[#eef0f6]/58 truncate mt-0.5">
                {activeCategoryMeta.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {canResetCurrent && (
                <button
                  type="button"
                  onClick={() =>
                    avatarSettings.resetComponent(activeCategory as ResettableComponentId)
                  }
                  title={`Reset ${activeCategoryMeta.label} to original GLB defaults`}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 rounded-lg bg-[#1c1f33] hover:bg-[#2a2e47] border border-[#eef0f6]/12 text-[10px] text-[#eef0f6]/72 hover:text-[#f0d698] transition-colors cursor-pointer touch-manipulation"
                >
                  <RotateCcw className="w-3 h-3 md:w-2.5 md:h-2.5" />
                  Reset
                </button>
              )}
              {!isShortLandscape && (
                <button
                  type="button"
                  onClick={() => setMobileSheetCollapsed((v) => !v)}
                  aria-label={mobileSheetCollapsed ? 'Expand customiser controls' : 'Collapse customiser controls'}
                  className="md:hidden w-9 h-9 rounded-lg bg-[#1c1f33] border border-[#eef0f6]/15 flex items-center justify-center text-[#f0d698] cursor-pointer touch-manipulation"
                >
                  {mobileSheetCollapsed ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          </div>

          <div
            className={`flex-1 min-h-0 overflow-y-auto l1-scroll-y px-3.5 md:px-4 py-3 space-y-3 ${
              mobileSheetCollapsed && !isShortLandscape ? 'hidden md:block' : ''
            }`}
          >
            {/* Compatibility Notices (non-destructive with 1-click fixes) */}
            {notices.length > 0 && (
              <div className="space-y-1.5">
                {notices.slice(0, 2).map((n) => (
                  <div
                    key={n.id}
                    className={`px-2.5 py-2 rounded-xl border text-[10.5px] leading-snug ${
                      n.severity === 'warning'
                        ? 'bg-[#362628]/80 border-[#f2a65a]/40 text-[#fde2c2]'
                        : 'bg-[#1c2036]/85 border-[#9ae4ff]/28 text-[#d8ecff]'
                    }`}
                  >
                    <div className="flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-85" />
                      <div className="flex-1 min-w-0">
                        <p>{n.message}</p>
                        {n.fixLabel && n.fixPatch && (
                          <button
                            type="button"
                            onClick={() => avatarSettings.update(n.fixPatch!)}
                            className="mt-1 text-[10px] font-semibold text-[#f0d698] hover:underline cursor-pointer"
                          >
                            {n.fixLabel} →
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {renderRightPanelContent()}
          </div>
        </aside>
      </div>

      {/* Collapsible Bottom Drawer (matches Midnight Glass hairline + circular chevron cue) */}
      <div className="pointer-events-auto shrink-0 bg-[#0b0d17]/96 border-t border-[#eef0f6]/14 relative l1-safe-bottom l1-safe-left l1-safe-right">
        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          aria-expanded={drawerOpen}
          aria-label={drawerOpen ? 'Collapse bottom drawer' : 'Expand bottom drawer'}
          className="absolute left-1/2 -translate-x-1/2 -top-4 w-9 h-9 md:w-8 md:h-8 rounded-full bg-[#0d101d] hover:bg-[#23273e] border border-[#eef0f6]/25 text-[#eef0f6]/85 hover:text-[#f0d698] flex items-center justify-center shadow-lg transition-colors cursor-pointer z-10 touch-manipulation"
        >
          {drawerOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>

        <div className="flex items-center justify-between px-3 md:px-6 h-10 overflow-x-auto ward-scroll-hide gap-3">
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => {
                setDrawerTab('accessories');
                setDrawerOpen((v) => (drawerTab === 'accessories' ? !v : true));
              }}
              className={`text-[10.5px] md:text-[11px] font-semibold tracking-[0.12em] md:tracking-[0.14em] uppercase transition-colors cursor-pointer py-1 whitespace-nowrap ${
                drawerTab === 'accessories' && drawerOpen
                  ? 'text-[#f0d698]'
                  : 'text-[#f0d698]/80 hover:text-[#f0d698]'
              }`}
            >
              ACCESSORIES ({activeAccessoryCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setDrawerTab('outfits');
                setDrawerOpen((v) => (drawerTab === 'outfits' ? !v : true));
              }}
              className={`text-[10.5px] md:text-[11px] font-semibold tracking-[0.12em] md:tracking-[0.14em] uppercase transition-colors cursor-pointer py-1 whitespace-nowrap ${
                drawerTab === 'outfits' && drawerOpen
                  ? 'text-[#f0d698]'
                  : 'text-[#eef0f6]/55 hover:text-[#f0d698]'
              }`}
            >
              OUTFITS ({savedOutfits.length})
            </button>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => avatarSettings.randomize()}
              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.12em] text-[#eef0f6]/65 hover:text-[#f0d698] cursor-pointer py-1"
            >
              <Shuffle className="w-3 h-3" />
              <span>Shuffle</span>
            </button>
            <span className="text-[#eef0f6]/20">·</span>
            <button
              type="button"
              onClick={() => avatarSettings.reset()}
              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.12em] text-[#eef0f6]/65 hover:text-[#f0d698] cursor-pointer py-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Original GLB</span>
              <span className="sm:hidden">Reset</span>
            </button>
          </div>
        </div>

        {drawerOpen && (
          <div className="px-3 md:px-6 pb-3 pt-1 border-t border-[#eef0f6]/8 max-h-[28dvh] overflow-y-auto">
            {drawerTab === 'accessories' ? (
              <div className="flex items-stretch gap-2 overflow-x-auto touch-pan-x py-1">
                {WARDROBE_ACCESSORY_CATALOG.map((item) => {
                  const active = appearance.accessories[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleAccessory(item.id)}
                      className={`shrink-0 w-[140px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer touch-manipulation ${
                        active
                          ? 'bg-[#5a4d7c]/85 border-[#f0d698]/60 text-[#f8f3e4]'
                          : 'bg-[#1c1f32] border-[#eef0f6]/10 text-[#eef0f6]/78 hover:bg-[#252942]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9px] uppercase tracking-[0.1em] text-[#eef0f6]/50">
                          {item.category.replace('_', ' ')}
                        </span>
                        {active && <Check className="w-3 h-3 text-[#f0d698]" />}
                      </div>
                      <div className="text-[11.5px] font-medium truncate mt-0.5">{item.label}</div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center gap-2 overflow-x-auto touch-pan-x py-1">
                <div className="shrink-0 flex items-center gap-1.5 pr-2 border-r border-[#eef0f6]/12">
                  <input
                    type="text"
                    maxLength={32}
                    value={newOutfitName}
                    onChange={(e) => setNewOutfitName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveOutfit();
                    }}
                    placeholder="New outfit name..."
                    className="w-36 px-2.5 py-2 md:py-1.5 rounded-lg bg-[#141726] border border-[#eef0f6]/15 text-[11px] text-[#eef0f6] placeholder:text-[#eef0f6]/35 focus:outline-none focus:border-[#f0d698]/60"
                  />
                  <button
                    type="button"
                    onClick={handleSaveOutfit}
                    className="px-3 py-2 md:px-2.5 md:py-1.5 rounded-lg bg-[#5a4d7c] hover:bg-[#6a5b91] border border-[#f0d698]/45 text-[11px] font-medium text-[#f8f3e4] cursor-pointer"
                  >
                    Save
                  </button>
                </div>
                {savedOutfits.map((o) => (
                  <div
                    key={o.id}
                    className="shrink-0 flex items-center gap-1.5 px-2.5 py-2 md:py-1.5 rounded-xl bg-[#1d2033] border border-[#eef0f6]/12"
                  >
                    <button
                      type="button"
                      onClick={() => avatarSettings.equipOutfit(o.id)}
                      className="flex items-center gap-1.5 text-[11px] font-medium text-[#eef0f6] hover:text-[#f0d698] cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/25"
                        style={{ backgroundColor: o.appearance.suitColor }}
                      />
                      <span className="max-w-[110px] truncate">{o.name}</span>
                    </button>
                    <button
                      type="button"
                      title="Duplicate"
                      onClick={() => avatarSettings.duplicateOutfit(o.id)}
                      className="p-1 text-[#eef0f6]/45 hover:text-[#f0d698] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => avatarSettings.deleteOutfit(o.id)}
                      className="p-1 text-[#eef0f6]/45 hover:text-[#f29eb6] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    </button>
                  </div>
                ))}
                {AVATAR_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => avatarSettings.applyPreset(p.id)}
                    className={`shrink-0 px-3 py-2 md:px-2.5 md:py-1.5 rounded-xl border text-[11px] font-medium cursor-pointer transition-colors ${
                      appearance.presetId === p.id
                        ? 'bg-[#5a4d7c]/80 border-[#f0d698]/60 text-[#f8f3e4]'
                        : 'bg-[#171a2b] border-[#eef0f6]/10 text-[#eef0f6]/75 hover:bg-[#23273e]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
