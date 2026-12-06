import { useEffect, useRef, useState } from 'react';
import { Check, Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface BannerAdjustModalProps {
  file: File | null;
  saving?: boolean;
  onCancel: () => void;
  onConfirm: (adjustedFile: File) => void | Promise<void>;
}

const CANVAS_W = 1600;
const CANVAS_H = 400;

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

export function BannerAdjustModal({
  file,
  saving = false,
  onCancel,
  onConfirm,
}: BannerAdjustModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origOffsetX: 0,
    origOffsetY: 0,
  });

  const [imageReady, setImageReady] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  const getBounds = (img: HTMLImageElement, currentZoom: number) => {
    const baseScale = Math.max(CANVAS_W / img.naturalWidth, CANVAS_H / img.naturalHeight);
    const drawW = img.naturalWidth * baseScale * currentZoom;
    const drawH = img.naturalHeight * baseScale * currentZoom;
    const maxShiftX = Math.max(0, (drawW - CANVAS_W) / 2);
    const maxShiftY = Math.max(0, (drawH - CANVAS_H) / 2);
    return { drawW, drawH, maxShiftX, maxShiftY };
  };

  useEffect(() => {
    if (!file) {
      imgRef.current = null;
      setImageReady(false);
      return;
    }

    let revoked = false;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (revoked) return;
      imgRef.current = img;
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setImageReady(true);
    };
    img.onerror = () => {
      if (!revoked) setImageReady(false);
    };
    img.src = objectUrl;

    return () => {
      revoked = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !imageReady) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { drawW, drawH, maxShiftX, maxShiftY } = getBounds(img, zoom);
    const clampedX = clamp(offsetX, -maxShiftX, maxShiftX);
    const clampedY = clamp(offsetY, -maxShiftY, maxShiftY);

    ctx.fillStyle = '#0f0f0f';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const x = (CANVAS_W - drawW) / 2 + clampedX;
    const y = (CANVAS_H - drawH) / 2 + clampedY;
    ctx.drawImage(img, x, y, drawW, drawH);
  }, [imageReady, zoom, offsetX, offsetY]);

  if (!file) return null;

  const handleZoomChange = (nextZoom: number) => {
    const clampedZoom = clamp(nextZoom, 1, 2.6);
    setZoom(clampedZoom);
    const img = imgRef.current;
    if (img) {
      const { maxShiftX, maxShiftY } = getBounds(img, clampedZoom);
      setOffsetX((prev) => clamp(prev, -maxShiftX, maxShiftX));
      setOffsetY((prev) => clamp(prev, -maxShiftY, maxShiftY));
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: offsetX,
      origOffsetY: offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || !canvasRef.current || !imgRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const dx = (e.clientX - dragRef.current.startX) * scaleX;
    const dy = (e.clientY - dragRef.current.startY) * scaleY;

    const { maxShiftX, maxShiftY } = getBounds(imgRef.current, zoom);
    setOffsetX(clamp(dragRef.current.origOffsetX + dx, -maxShiftX, maxShiftX));
    setOffsetY(clamp(dragRef.current.origOffsetY + dy, -maxShiftY, maxShiftY));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      dragRef.current.active = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    }
  };

  const handleSelectConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas || !imageReady) return;
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          void onConfirm(file);
          return;
        }
        const adjustedFile = new File([blob], `banner-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        void onConfirm(adjustedFile);
      },
      'image/jpeg',
      0.92
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#181818] border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">Adjust Channel Banner</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Drag the photo to position and zoom, then click Select to apply.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Cancel banner adjustment"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Exact 4:1 Banner Frame Preview */}
          <div className="relative rounded-xl overflow-hidden bg-[#0f0f0f] border border-white/15">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full aspect-[4/1] block touch-none cursor-grab active:cursor-grabbing"
            />
            <div className="pointer-events-none absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/70 text-[11px] font-medium text-neutral-200 flex items-center gap-1.5">
              <Move className="w-3 h-3 text-sky-400" />
              <span>Drag to adjust banner</span>
            </div>
          </div>

          {/* Zoom & Position Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#0f0f0f] border border-white/10">
            <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.15)}
                className="p-1.5 rounded-lg bg-[#222222] hover:bg-[#303030] text-white cursor-pointer"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={1}
                max={2.6}
                step={0.02}
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                aria-label="Zoom banner"
                className="flex-1 accent-white cursor-pointer"
              />
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.15)}
                className="p-1.5 rounded-lg bg-[#222222] hover:bg-[#303030] text-white cursor-pointer"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-neutral-300 tabular-nums w-10 text-right">
                {zoom.toFixed(1)}x
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffsetX(0);
                setOffsetY(0);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#222222] hover:bg-[#303030] text-xs font-semibold text-neutral-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="px-4 py-2 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!imageReady || saving}
              onClick={handleSelectConfirm}
              className="px-5 py-2 rounded-full bg-white text-black hover:bg-neutral-200 disabled:opacity-60 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Applying...' : 'Select'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
