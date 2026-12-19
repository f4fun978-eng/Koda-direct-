import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Check,
  CopyPlus,
  FlipHorizontal2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { compressCanvasToDataUrl } from '../utils/imageUpload';

type AspectPreset = '4:3' | '1:1' | '3:4';

interface ImageEditorModalProps {
  imageSrc: string;
  imageIndex: number;
  canDuplicateAsNew: boolean;
  onClose: () => void;
  onSaveReplace: (dataUrl: string, sizeKb: number, width: number, height: number) => void;
  onSaveAsNew: (dataUrl: string, sizeKb: number, width: number, height: number) => void;
}

const ASPECT_DIMS: Record<AspectPreset, { w: number; h: number }> = {
  '4:3': { w: 720, h: 540 },
  '1:1': { w: 640, h: 640 },
  '3:4': { w: 540, h: 720 },
};

export function ImageEditorModal({
  imageSrc,
  imageIndex,
  canDuplicateAsNew,
  onClose,
  onSaveReplace,
  onSaveAsNew,
}: ImageEditorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [aspect, setAspect] = useState<AspectPreset>('4:3');
  const [rotation, setRotation] = useState(0); // degrees: 0, 90, 180, 270
  const [flipX, setFlipX] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setLoadError(null);
    const img = new Image();
    if (/^https?:\/\//i.test(imageSrc)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (!active) return;
      imgRef.current = img;
      setLoaded(true);
    };
    img.onerror = () => {
      if (!active) return;
      setLoadError(
        'This external URL blocks in-browser editing (CORS). Upload the image file from your device to crop, rotate, and adjust it.'
      );
    };
    img.src = imageSrc;
    return () => {
      active = false;
    };
  }, [imageSrc]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !loaded) return;

    const dims = ASPECT_DIMS[aspect];
    canvas.width = dims.w;
    canvas.height = dims.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.fillStyle = '#F5F1E9';
    ctx.fillRect(0, 0, dims.w, dims.h);

    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
    ctx.translate(dims.w / 2 + offsetX, dims.h / 2 + offsetY);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipX ? -zoom : zoom, zoom);

    const rotQuarter = Math.abs(rotation / 90) % 2 === 1;
    const natW = img.naturalWidth || dims.w;
    const natH = img.naturalHeight || dims.h;
    const effW = rotQuarter ? natH : natW;
    const effH = rotQuarter ? natW : natH;
    const coverScale = Math.max(dims.w / effW, dims.h / effH);

    ctx.drawImage(
      img,
      (-natW * coverScale) / 2,
      (-natH * coverScale) / 2,
      natW * coverScale,
      natH * coverScale
    );
    ctx.restore();
  }, [loaded, aspect, rotation, flipX, zoom, offsetX, offsetY, brightness, contrast, saturate]);

  const handleReset = () => {
    setAspect('4:3');
    setRotation(0);
    setFlipX(false);
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setBrightness(100);
    setContrast(100);
    setSaturate(100);
    setSaveError(null);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!loaded) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current;
    if (!start || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / Math.max(rect.width, 1);
    const scaleY = canvasRef.current.height / Math.max(rect.height, 1);
    const maxPan = Math.round(280 * zoom);
    setOffsetX(Math.max(-maxPan, Math.min(maxPan, start.ox + (e.clientX - start.x) * scaleX)));
    setOffsetY(Math.max(-maxPan, Math.min(maxPan, start.oy + (e.clientY - start.y) * scaleY)));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const exportImage = (mode: 'replace' | 'new') => {
    const canvas = canvasRef.current;
    if (!canvas || !loaded) return;
    setSaveError(null);
    try {
      const result = compressCanvasToDataUrl(canvas, 95_000);
      if (mode === 'replace') {
        onSaveReplace(result.dataUrl, result.sizeKb, result.width, result.height);
      } else {
        onSaveAsNew(result.dataUrl, result.sizeKb, result.width, result.height);
      }
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Unable to export edited image. External images may block canvas edits.'
      );
    }
  };

  return (
    <div
      data-testid="image-editor-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-editor-title"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] shadow-2xl dark:border-[#342F2A] dark:bg-[#191714]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EAE2D6] px-4 py-3 sm:px-5 dark:border-[#2C2823]">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#C2412D] dark:text-[#E86D57]" />
            <h2
              id="image-editor-title"
              className="text-sm font-bold text-[#181411] sm:text-base dark:text-[#F4EFE6]"
            >
              Re-edit Product Photo {imageIndex + 1}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image editor"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD6CA] text-[#181411] hover:bg-[#F5F1E9] dark:border-[#342F2A] dark:text-[#F4EFE6] dark:hover:bg-[#24201C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 sm:p-5 md:grid-cols-12">
          {/* Interactive Canvas Preview */}
          <div className="flex flex-col items-center justify-center md:col-span-7">
            <div className="relative flex w-full items-center justify-center overflow-hidden rounded-xl border border-[#DDD6CA] bg-[#EFE9DD] p-3 dark:border-[#342F2A] dark:bg-[#12100E]">
              {loadError ? (
                <p className="max-w-xs py-12 text-center text-xs leading-relaxed text-[#9E2A1B] dark:text-[#F3A192]">
                  {loadError}
                </p>
              ) : (
                <canvas
                  ref={canvasRef}
                  data-testid="image-editor-canvas"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="max-h-[340px] w-auto max-w-full cursor-grab touch-none rounded-lg shadow-sm active:cursor-grabbing"
                />
              )}
            </div>
            {!loadError && (
              <p className="mt-2 text-[11px] text-[#615850] dark:text-[#A39A90]">
                Drag inside the preview to pan &amp; reframe your crop. Use &ldquo;Save as New Slide&rdquo; to turn one photo into 4–5 gallery shots.
              </p>
            )}
          </div>

          {/* Editor Controls */}
          <div className="space-y-4 md:col-span-5">
            {/* Aspect Ratio */}
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#615850] dark:text-[#A39A90]">
                Crop Frame
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(['4:3', '1:1', '3:4'] as AspectPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAspect(preset)}
                    className={`h-9 rounded-lg border font-mono text-xs font-semibold transition-colors ${
                      aspect === preset
                        ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                        : 'border-[#CEC5B6] bg-white text-[#46403B] hover:border-[#181411] dark:border-[#3A3530] dark:bg-[#221F1C] dark:text-[#C4BCB2]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Transform Buttons */}
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#615850] dark:text-[#A39A90]">
                Rotate &amp; Flip
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#CEC5B6] bg-white text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#3A3530] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>-90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#CEC5B6] bg-white text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#3A3530] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>+90°</span>
                </button>
                <button
                  type="button"
                  aria-pressed={flipX}
                  onClick={() => setFlipX((f) => !f)}
                  className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg border text-xs font-semibold transition-colors ${
                    flipX
                      ? 'border-[#181411] bg-[#181411] text-white dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#181411]'
                      : 'border-[#CEC5B6] bg-white text-[#181411] hover:border-[#181411] dark:border-[#3A3530] dark:bg-[#221F1C] dark:text-[#F4EFE6]'
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  <span>Flip</span>
                </button>
              </div>
            </div>

            {/* Zoom & Studio Adjustments */}
            <div className="space-y-2.5 border-t border-[#EAE2D6] pt-3 dark:border-[#2C2823]">
              <label className="block">
                <span className="flex items-center justify-between text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
                  <span>Zoom &amp; Crop</span>
                  <span className="font-mono text-[11px] tabular-nums">{zoom.toFixed(2)}×</span>
                </span>
                <input
                  type="range"
                  data-testid="image-editor-zoom"
                  min={1}
                  max={2.6}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="mt-1 h-1.5 w-full accent-[#C2412D]"
                />
              </label>

              <label className="block">
                <span className="flex items-center justify-between text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
                  <span>Brightness</span>
                  <span className="font-mono text-[11px] tabular-nums">{brightness}%</span>
                </span>
                <input
                  type="range"
                  min={70}
                  max={135}
                  step={1}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="mt-1 h-1.5 w-full accent-[#C2412D]"
                />
              </label>

              <label className="block">
                <span className="flex items-center justify-between text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
                  <span>Contrast</span>
                  <span className="font-mono text-[11px] tabular-nums">{contrast}%</span>
                </span>
                <input
                  type="range"
                  min={75}
                  max={140}
                  step={1}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="mt-1 h-1.5 w-full accent-[#C2412D]"
                />
              </label>

              <label className="block">
                <span className="flex items-center justify-between text-xs font-semibold text-[#181411] dark:text-[#F4EFE6]">
                  <span>Color Warmth / Saturation</span>
                  <span className="font-mono text-[11px] tabular-nums">{saturate}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={160}
                  step={2}
                  value={saturate}
                  onChange={(e) => setSaturate(Number(e.target.value))}
                  className="mt-1 h-1.5 w-full accent-[#C2412D]"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-semibold text-[#615850] hover:text-[#181411] hover:underline dark:text-[#A39A90] dark:hover:text-[#F4EFE6]"
            >
              Reset adjustments
            </button>

            {saveError && (
              <p className="rounded-lg border border-[#E7C2B9] bg-[#FDF2F0] px-3 py-2 text-xs text-[#9E2A1B] dark:border-[#6A2E23] dark:bg-[#2B1B18] dark:text-[#F3A192]">
                {saveError}
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EAE2D6] bg-[#FAF7F1] px-4 py-3 sm:px-5 dark:border-[#2C2823] dark:bg-[#141210]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#CEC5B6] bg-white px-4 text-xs font-semibold text-[#181411] hover:border-[#181411] dark:border-[#3A3530] dark:bg-[#221F1C] dark:text-[#F4EFE6]"
          >
            Cancel
          </button>
          {canDuplicateAsNew && !loadError && (
            <button
              type="button"
              data-testid="image-editor-save-new"
              disabled={!loaded}
              onClick={() => exportImage('new')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2F4F44] bg-[#2F4F44]/10 px-4 text-xs font-semibold text-[#2F4F44] transition-colors hover:bg-[#2F4F44] hover:text-white disabled:opacity-50 dark:border-[#6EC1A4] dark:bg-[#6EC1A4]/15 dark:text-[#6EC1A4] dark:hover:bg-[#6EC1A4] dark:hover:text-[#181411]"
            >
              <CopyPlus className="h-3.5 w-3.5" />
              <span>Save as New Slide</span>
            </button>
          )}
          {!loadError && (
            <button
              type="button"
              data-testid="image-editor-save-replace"
              disabled={!loaded}
              onClick={() => exportImage('replace')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#181411] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C2412D] disabled:opacity-50 dark:bg-[#F4EFE6] dark:text-[#181411] dark:hover:bg-[#E05A43] dark:hover:text-white"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Save Changes</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
