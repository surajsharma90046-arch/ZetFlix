import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';

export interface CameraFilterPreset {
  id: string;
  label: string;
  swatch: string;
  emoji: string;
  sepia?: number;
  saturateDelta?: number;
  contrastDelta?: number;
  brightnessDelta?: number;
  hueRotateDeg?: number;
  grayscale?: number;
  tintGradient?: string;
  canvasTint?: { color: string; alpha: number };
  vignetteAlpha: number;
  accentCornerGlow?: string;
  filmGrainOpacity?: number;
}

export const CAMERA_FILTERS: CameraFilterPreset[] = [
  {
    id: 'none',
    label: 'Normal',
    swatch: 'from-neutral-600 to-neutral-800',
    emoji: '',
    vignetteAlpha: 0,
  },
  {
    id: 'warm',
    label: 'Warm',
    swatch: 'from-amber-400 to-orange-600',
    emoji: '',
    sepia: 0.28,
    saturateDelta: 0.35,
    brightnessDelta: 0.05,
    tintGradient:
      'linear-gradient(155deg, rgba(251, 146, 60, 0.22) 0%, rgba(245, 158, 11, 0.08) 55%, rgba(124, 45, 18, 0.28) 100%)',
    canvasTint: { color: 'rgba(245, 158, 11, 0.16)', alpha: 1 },
    vignetteAlpha: 0.36,
  },
  {
    id: 'cyber',
    label: 'Neon',
    swatch: 'from-fuchsia-500 to-cyan-500',
    emoji: '',
    contrastDelta: 0.22,
    saturateDelta: 0.58,
    hueRotateDeg: -14,
    tintGradient:
      'linear-gradient(135deg, rgba(6, 182, 212, 0.22) 0%, rgba(0, 0, 0, 0) 48%, rgba(217, 70, 239, 0.24) 100%)',
    canvasTint: { color: 'rgba(168, 85, 247, 0.16)', alpha: 1 },
    vignetteAlpha: 0.44,
    accentCornerGlow:
      'radial-gradient(circle at 18% 18%, rgba(34, 211, 238, 0.24), transparent 46%), radial-gradient(circle at 82% 84%, rgba(232, 121, 249, 0.24), transparent 48%)',
  },
  {
    id: 'vintage',
    label: 'Film',
    swatch: 'from-yellow-700 to-stone-700',
    emoji: '',
    sepia: 0.46,
    contrastDelta: 0.12,
    brightnessDelta: -0.05,
    tintGradient:
      'linear-gradient(180deg, rgba(217, 119, 6, 0.15) 0%, rgba(120, 113, 108, 0.14) 55%, rgba(28, 25, 23, 0.38) 100%)',
    canvasTint: { color: 'rgba(180, 130, 70, 0.18)', alpha: 1 },
    vignetteAlpha: 0.55,
    filmGrainOpacity: 0.18,
  },
  {
    id: 'mono',
    label: 'B&W',
    swatch: 'from-neutral-300 to-neutral-900',
    emoji: '',
    grayscale: 1,
    contrastDelta: 0.24,
    tintGradient:
      'linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(0, 0, 0, 0.22) 100%)',
    canvasTint: { color: 'rgba(20, 20, 20, 0.12)', alpha: 1 },
    vignetteAlpha: 0.5,
  },
  {
    id: 'fire',
    label: 'Fire',
    swatch: 'from-red-500 to-amber-500',
    emoji: '🔥',
    saturateDelta: 0.32,
    contrastDelta: 0.1,
    tintGradient:
      'linear-gradient(0deg, rgba(239, 68, 68, 0.3) 0%, rgba(249, 115, 22, 0.1) 45%, rgba(0, 0, 0, 0) 100%)',
    canvasTint: { color: 'rgba(239, 68, 68, 0.18)', alpha: 1 },
    vignetteAlpha: 0.38,
    accentCornerGlow:
      'radial-gradient(circle at 50% 95%, rgba(249, 115, 22, 0.34), transparent 55%)',
  },
  {
    id: 'sparkle',
    label: 'Glow',
    swatch: 'from-pink-400 to-purple-500',
    emoji: '✨',
    brightnessDelta: 0.12,
    saturateDelta: 0.26,
    tintGradient:
      'radial-gradient(circle at 50% 38%, rgba(253, 224, 71, 0.16) 0%, rgba(236, 72, 153, 0.12) 60%, rgba(88, 28, 135, 0.22) 100%)',
    canvasTint: { color: 'rgba(244, 114, 182, 0.12)', alpha: 1 },
    vignetteAlpha: 0.28,
  },
  {
    id: 'love',
    label: 'Love',
    swatch: 'from-rose-400 to-pink-600',
    emoji: '❤️',
    saturateDelta: 0.28,
    brightnessDelta: 0.06,
    tintGradient:
      'radial-gradient(circle at 50% 50%, rgba(251, 113, 133, 0.06) 35%, rgba(225, 29, 72, 0.3) 100%)',
    canvasTint: { color: 'rgba(244, 63, 94, 0.16)', alpha: 1 },
    vignetteAlpha: 0.34,
  },
  {
    id: 'cool',
    label: 'Vibe',
    swatch: 'from-sky-400 to-indigo-600',
    emoji: '😎',
    contrastDelta: 0.14,
    saturateDelta: 0.22,
    hueRotateDeg: 10,
    tintGradient:
      'linear-gradient(160deg, rgba(56, 189, 248, 0.2) 0%, rgba(99, 102, 241, 0.16) 60%, rgba(15, 23, 42, 0.36) 100%)',
    canvasTint: { color: 'rgba(56, 189, 248, 0.14)', alpha: 1 },
    vignetteAlpha: 0.42,
  },
];

export function getCameraFilterPreset(id: string): CameraFilterPreset {
  return CAMERA_FILTERS.find((f) => f.id === id) ?? CAMERA_FILTERS[0];
}

export function buildCameraFilterCss(
  presetId: string,
  intensityPct: number,
  retouch = false,
  lighting = false
): string | undefined {
  const preset = getCameraFilterPreset(presetId);
  const k = Math.max(0, Math.min(1, intensityPct / 100));
  const parts: string[] = [];

  if (preset.id !== 'none' && k > 0.01) {
    if (preset.sepia) parts.push(`sepia(${(preset.sepia * k).toFixed(2)})`);
    if (preset.grayscale) parts.push(`grayscale(${(preset.grayscale * k).toFixed(2)})`);
    if (preset.saturateDelta) parts.push(`saturate(${(1 + preset.saturateDelta * k).toFixed(2)})`);
    if (preset.contrastDelta) parts.push(`contrast(${(1 + preset.contrastDelta * k).toFixed(2)})`);
    if (preset.brightnessDelta) {
      parts.push(`brightness(${(1 + preset.brightnessDelta * k).toFixed(2)})`);
    }
    if (preset.hueRotateDeg) {
      parts.push(`hue-rotate(${Math.round(preset.hueRotateDeg * k)}deg)`);
    }
  }

  if (retouch) parts.push('brightness(1.06) contrast(0.95) saturate(1.08)');
  if (lighting) parts.push('brightness(1.2)');

  return parts.length > 0 ? parts.join(' ') : undefined;
}

export function drawCameraFilterOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  presetId: string,
  intensityPct: number
): void {
  const preset = getCameraFilterPreset(presetId);
  const k = Math.max(0, Math.min(1, intensityPct / 100));
  if (preset.id === 'none' || k <= 0.01) return;

  ctx.save();
  if (preset.canvasTint) {
    ctx.globalAlpha = k * preset.canvasTint.alpha;
    ctx.fillStyle = preset.canvasTint.color;
    ctx.fillRect(0, 0, width, height);
  }

  if (preset.vignetteAlpha > 0) {
    const cx = width / 2;
    const cy = height / 2;
    const outerRadius = Math.hypot(cx, cy);
    const vig = ctx.createRadialGradient(cx, cy, outerRadius * 0.42, cx, cy, outerRadius);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${(preset.vignetteAlpha * k).toFixed(3)})`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

interface CameraFilterOverlayProps {
  presetId: string;
  intensity: number;
  retouch?: boolean;
  lighting?: boolean;
  hidden?: boolean;
  labelPositionClass?: string;
}

export function CameraFilterOverlay({
  presetId,
  intensity,
  retouch = false,
  lighting = false,
  hidden = false,
  labelPositionClass = 'top-20 left-3.5',
}: CameraFilterOverlayProps) {
  if (hidden) return null;
  const preset = getCameraFilterPreset(presetId);
  const k = Math.max(0, Math.min(1, intensity / 100));
  const hasFilter = preset.id !== 'none' && k > 0.01;

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-10">
      {/* Atmospheric Color Tint Overlay */}
      {hasFilter && preset.tintGradient && (
        <div
          className="absolute inset-0 transition-opacity duration-150"
          style={{
            background: preset.tintGradient,
            opacity: k,
          }}
        />
      )}

      {/* Ambient Accent Glow Layer */}
      {hasFilter && preset.accentCornerGlow && (
        <div
          className="absolute inset-0 transition-opacity duration-150"
          style={{
            background: preset.accentCornerGlow,
            opacity: k,
          }}
        />
      )}

      {/* Subtle Film / Scan Texture Overlay */}
      {hasFilter && preset.filmGrainOpacity && (
        <div
          className="absolute inset-0"
          style={{
            opacity: preset.filmGrainOpacity * k,
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 3px)',
          }}
        />
      )}

      {/* Soft Camera Lighting Fill */}
      {lighting && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(255,250,235,0.16) 0%, rgba(255,255,255,0) 70%)',
          }}
        />
      )}

      {/* Radial Cinema Vignette */}
      {hasFilter && preset.vignetteAlpha > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-150"
          style={{
            background: `radial-gradient(circle, transparent 48%, rgba(0, 0, 0, ${(
              preset.vignetteAlpha * k
            ).toFixed(3)}) 100%)`,
          }}
        />
      )}

      {/* Active Camera Filter HUD Readout */}
      {(hasFilter || retouch || lighting) && (
        <div
          className={`absolute ${labelPositionClass} px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-md border border-white/15 text-[11px] font-medium text-white flex items-center gap-1.5 shadow`}
        >
          {hasFilter && (
            <span className="tabular-nums">
              {preset.label} · {Math.round(intensity)}%
            </span>
          )}
          {hasFilter && (retouch || lighting) && <span aria-hidden="true">·</span>}
          {retouch && <span>Retouch</span>}
          {retouch && lighting && <span aria-hidden="true">·</span>}
          {lighting && <span>Light</span>}
        </div>
      )}

      {/* Active Emoji Sticker Stamp */}
      {hasFilter && preset.emoji && (
        <div className="absolute top-28 left-4 text-4xl drop-shadow-xl">{preset.emoji}</div>
      )}
    </div>
  );
}

interface CameraFilterControlsProps {
  presetId: string;
  intensity: number;
  onSelectPreset: (id: string) => void;
  onChangeIntensity: (value: number) => void;
  onClose?: () => void;
}

export function CameraFilterControls({
  presetId,
  intensity,
  onSelectPreset,
  onChangeIntensity,
  onClose,
}: CameraFilterControlsProps) {
  const activePreset = getCameraFilterPreset(presetId);

  return (
    <div className="rounded-2xl bg-black/78 backdrop-blur-md border border-white/15 p-3 space-y-2.5 shadow-2xl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-white min-w-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-300 shrink-0" />
          <span className="truncate">Camera Filters</span>
          {activePreset.id !== 'none' && (
            <span className="text-[11px] font-normal text-neutral-300 tabular-nums">
              · {activePreset.label} {Math.round(intensity)}%
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {activePreset.id !== 'none' && (
            <button
              type="button"
              onClick={() => {
                onSelectPreset('none');
                onChangeIntensity(80);
              }}
              className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 hover:text-white cursor-pointer"
              aria-label="Close filter controls"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Intensity Slider */}
      {activePreset.id !== 'none' && (
        <div className="flex items-center gap-2.5 px-1">
          <span className="text-[11px] text-neutral-300 shrink-0">Intensity</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={intensity}
            onChange={(e) => onChangeIntensity(Number(e.target.value))}
            aria-label="Filter overlay intensity"
            className="flex-1 h-1.5 rounded-full accent-white cursor-pointer bg-white/20"
          />
          <span className="text-[11px] text-white tabular-nums w-9 text-right shrink-0">
            {Math.round(intensity)}%
          </span>
        </div>
      )}

      {/* Filter Preset Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {CAMERA_FILTERS.map((ef) => {
          const isActive = presetId === ef.id;
          return (
            <button
              key={ef.id}
              type="button"
              onClick={() => {
                onSelectPreset(ef.id);
                if (ef.id !== 'none' && intensity < 15) onChangeIntensity(80);
              }}
              className={`min-h-[44px] flex flex-col items-center gap-1 shrink-0 px-2 py-1.5 rounded-xl cursor-pointer transition-colors ${
                isActive ? 'bg-white/20 ring-1 ring-white' : 'hover:bg-white/10'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-full bg-gradient-to-br ${ef.swatch} flex items-center justify-center text-base border border-white/30`}
              >
                {ef.emoji || ''}
              </span>
              <span className="text-[10px] font-medium text-white whitespace-nowrap">
                {ef.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
