export interface CompressedUploadResult {
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
}

const MAX_DATA_URL_CHARS = 95_000;
const ACCEPTED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode this image file. Please choose a JPG, PNG, or WebP photo.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export function compressCanvasToDataUrl(
  sourceCanvas: HTMLCanvasElement,
  maxChars = MAX_DATA_URL_CHARS
): CompressedUploadResult {
  const workCanvas = document.createElement('canvas');
  const workCtx = workCanvas.getContext('2d');
  if (!workCtx) {
    throw new Error('Browser canvas unavailable for image optimization.');
  }

  const maxDimensions = [760, 640, 520, 420];
  const qualities = [0.8, 0.7, 0.6, 0.48];
  const srcW = sourceCanvas.width || 640;
  const srcH = sourceCanvas.height || 480;

  for (const maxDim of maxDimensions) {
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));
    workCanvas.width = width;
    workCanvas.height = height;
    workCtx.fillStyle = '#F5F1E9';
    workCtx.fillRect(0, 0, width, height);
    workCtx.drawImage(sourceCanvas, 0, 0, width, height);

    for (const quality of qualities) {
      const candidate = workCanvas.toDataURL('image/jpeg', quality);
      if (candidate.length <= maxChars) {
        return {
          dataUrl: candidate,
          sizeKb: Math.max(1, Math.round((candidate.length * 3) / 4 / 1024)),
          width,
          height,
        };
      }
    }
  }

  throw new Error('This edited image could not be compressed small enough. Try zooming in or using a simpler photo.');
}

/**
 * Compresses any user-uploaded photo (even multi-MB mobile camera photos)
 * into a crisp JPEG data URL strictly bounded under 95 KB so up to 5 images
 * fit comfortably inside a single product record and load fast on mobile.
 */
export async function compressProductImageFile(file: File): Promise<CompressedUploadResult> {
  if (!file.type || !ACCEPTED_MIME.has(file.type.toLowerCase())) {
    throw new Error('Please upload a raster image file (JPG, PNG, WebP, GIF, or AVIF). SVG files are not allowed.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file is larger than 15 MB. Please choose a smaller photo.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas unavailable for image optimization.');
  }

  const maxDim = 760;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));
  canvas.width = width;
  canvas.height = height;

  // Fill warm white backdrop in case PNG has transparency
  ctx.fillStyle = '#F5F1E9';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return compressCanvasToDataUrl(canvas, MAX_DATA_URL_CHARS);
}
