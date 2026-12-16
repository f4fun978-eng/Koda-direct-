import * as THREE from 'three';

export function createTravertineTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#EAE4DA';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Subtle horizontal travertine mineral veins
    for (let i = 0; i < 160; i++) {
      const y = (i * 3.7 + (i % 7) * 11) % size;
      const h = 2 + (i % 5);
      const alpha = 0.04 + (i % 4) * 0.02;
      ctx.fillStyle = i % 2 === 0 ? `rgba(176, 162, 142, ${alpha})` : `rgba(255, 252, 246, ${alpha * 1.2})`;
      ctx.fillRect(0, y, size, h);

      bCtx.fillStyle = i % 2 === 0 ? 'rgba(95, 95, 95, 0.25)' : 'rgba(160, 160, 160, 0.2)';
      bCtx.fillRect(0, y, size, h);
    }

    // Fine mineral pores
    for (let i = 0; i < 420; i++) {
      const x = (i * 97) % size;
      const y = (i * 53) % size;
      const w = 3 + (i % 10);
      const h = 1 + (i % 2);
      ctx.fillStyle = 'rgba(145, 132, 114, 0.14)';
      ctx.fillRect(x, y, w, h);
      bCtx.fillStyle = 'rgba(40, 40, 40, 0.35)';
      bCtx.fillRect(x, y, w, h);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createProductLabelTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = accentHex;
    ctx.fillRect(36, 36, 44, 6);

    ctx.fillStyle = fgHex;
    ctx.font = '700 38px "DM Sans", sans-serif';
    ctx.fillText(title.toUpperCase(), 36, 116);

    ctx.globalAlpha = 0.72;
    ctx.font = '500 22px "DM Sans", sans-serif';
    ctx.fillText(subtitle, 36, 158);

    ctx.globalAlpha = 0.45;
    ctx.font = '500 16px monospace';
    ctx.fillText('KOVA DIRECT · SEALED ORIGINAL', 36, 214);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWatchDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#F7F5F0';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(size / 2, size / 2);
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 6);
      ctx.fillStyle = i % 3 === 0 ? '#111315' : '#6B7280';
      ctx.fillRect(-2, -104, 4, i % 3 === 0 ? 18 : 11);
      ctx.restore();
    }

    ctx.fillStyle = '#111315';
    ctx.font = '700 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KOVA', 0, -40);

    // Hour hand
    ctx.save();
    ctx.rotate(-Math.PI / 3);
    ctx.fillStyle = '#111315';
    ctx.fillRect(-3, -52, 6, 56);
    ctx.restore();

    // Minute hand
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#111315';
    ctx.fillRect(-2, -78, 4, 82);
    ctx.restore();

    // Crimson second hand
    ctx.save();
    ctx.rotate(Math.PI * 0.85);
    ctx.fillStyle = '#D92D20';
    ctx.fillRect(-1, -86, 2, 98);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#D92D20';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(17, 19, 21, 0.42)');
    grad.addColorStop(0.55, 'rgba(17, 19, 21, 0.16)');
    grad.addColorStop(1, 'rgba(17, 19, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
