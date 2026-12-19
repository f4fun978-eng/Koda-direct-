import * as THREE from 'three';

function setupColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

function setupDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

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

    for (let i = 0; i < 180; i++) {
      const y = (i * 3.7 + (i % 7) * 11) % size;
      const h = 2 + (i % 5);
      const alpha = 0.04 + (i % 4) * 0.02;
      ctx.fillStyle =
        i % 2 === 0 ? `rgba(176, 162, 142, ${alpha})` : `rgba(255, 252, 246, ${alpha * 1.2})`;
      ctx.fillRect(0, y, size, h);

      bCtx.fillStyle = i % 2 === 0 ? 'rgba(95, 95, 95, 0.25)' : 'rgba(160, 160, 160, 0.2)';
      bCtx.fillRect(0, y, size, h);
    }

    for (let i = 0; i < 460; i++) {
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

  return {
    map: setupColorTexture(colorCanvas, maxAnisotropy, true),
    bumpMap: setupDataTexture(bumpCanvas, maxAnisotropy, true),
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(17, 19, 21, 0.44)');
    grad.addColorStop(0.55, 'rgba(17, 19, 21, 0.16)');
    grad.addColorStop(1, 'rgba(17, 19, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return setupColorTexture(canvas, 1, false);
}

/** Directional brushed aluminum/steel bump & roughness maps */
export function createBrushedMetalTextures(
  maxAnisotropy: number,
  baseGray = 135
): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');

  if (bCtx && rCtx) {
    bCtx.fillStyle = `rgb(${baseGray},${baseGray},${baseGray})`;
    bCtx.fillRect(0, 0, w, h);
    rCtx.fillStyle = 'rgb(74,74,74)';
    rCtx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y++) {
      const n = Math.sin(y * 12.9898) * 43758.5453;
      const frac = n - Math.floor(n);
      const delta = (frac - 0.5) * 46;
      const v = Math.max(40, Math.min(220, Math.round(baseGray + delta)));
      bCtx.fillStyle = `rgb(${v},${v},${v})`;
      bCtx.fillRect(0, y, w, 1);

      const rv = Math.max(38, Math.min(130, Math.round(74 + (frac - 0.5) * 38)));
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(0, y, w, 1);
    }

    for (let i = 0; i < 650; i++) {
      const sx = (i * 137) % w;
      const sy = (i * 41) % h;
      const len = 30 + (i % 90);
      const light = i % 2 === 0;
      bCtx.fillStyle = light ? 'rgba(220,220,220,0.22)' : 'rgba(60,60,60,0.22)';
      bCtx.fillRect(sx, sy, len, 1);
      rCtx.fillStyle = light ? 'rgba(42,42,42,0.25)' : 'rgba(115,115,115,0.25)';
      rCtx.fillRect(sx, sy, len, 1);
    }
  }

  return {
    bumpMap: setupDataTexture(bumpCanvas, maxAnisotropy, true),
    roughnessMap: setupDataTexture(roughCanvas, maxAnisotropy, true),
  };
}

/** Diamond-knurled metal bump texture for dumbbell handles & pen cups */
export function createKnurlBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#505050';
    ctx.fillRect(0, 0, size, size);
    const step = 16;
    ctx.strokeStyle = '#E0E0E0';
    ctx.lineWidth = 3;
    for (let i = -size; i < size * 2; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, size);
      ctx.lineTo(i + size, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = '#202020';
    ctx.lineWidth = 1.5;
    for (let i = -size; i < size * 2; i += step) {
      ctx.beginPath();
      ctx.moveTo(i + step / 2, 0);
      ctx.lineTo(i + size + step / 2, size);
      ctx.stroke();
    }
  }
  const tex = setupDataTexture(canvas, maxAnisotropy, true);
  tex.repeat.set(6, 2);
  return tex;
}

/** Diagonal herringbone braided nylon albedo + bump for cables & ropes */
export function createBraidedWeaveTextures(
  maxAnisotropy: number,
  primaryHex: string,
  secondaryHex: string,
  repeatX = 16,
  repeatY = 3
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#585858';
    bCtx.fillRect(0, 0, size, size);

    const cell = 32;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const flip = ((x / cell) + (y / cell)) % 2 === 0;
        ctx.fillStyle = flip ? primaryHex : secondaryHex;
        bCtx.fillStyle = flip ? '#D4D4D4' : '#9A9A9A';

        ctx.save();
        bCtx.save();
        ctx.translate(x + cell / 2, y + cell / 2);
        bCtx.translate(x + cell / 2, y + cell / 2);
        const angle = flip ? Math.PI / 4 : -Math.PI / 4;
        ctx.rotate(angle);
        bCtx.rotate(angle);
        ctx.fillRect(-cell * 0.45, -cell * 0.22, cell * 0.9, cell * 0.44);
        bCtx.fillRect(-cell * 0.45, -cell * 0.2, cell * 0.9, cell * 0.4);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(-cell * 0.45, cell * 0.16, cell * 0.9, 2);
        ctx.restore();
        bCtx.restore();
      }
    }
  }

  const map = setupColorTexture(cCanvas, maxAnisotropy, true);
  map.repeat.set(repeatX, repeatY);
  const bumpMap = setupDataTexture(bCanvas, maxAnisotropy, true);
  bumpMap.repeat.set(repeatX, repeatY);
  return { map, bumpMap };
}

/** Organic wood/bamboo grain albedo + bump texture */
export function createWoodGrainTextures(
  maxAnisotropy: number,
  baseHex: string,
  grainHex: string
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);

    ctx.strokeStyle = grainHex;
    bCtx.strokeStyle = '#525252';
    for (let i = 0; i < 95; i++) {
      const yBase = (i / 95) * size;
      ctx.globalAlpha = 0.12 + ((i * 7) % 5) * 0.045;
      ctx.lineWidth = 1 + (i % 3);
      bCtx.globalAlpha = 0.28;
      bCtx.lineWidth = 1 + (i % 2);
      ctx.beginPath();
      bCtx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const wave = Math.sin(x * 0.018 + i * 0.35) * 5 + Math.cos(x * 0.042 - i) * 2;
        if (x === 0) {
          ctx.moveTo(x, yBase + wave);
          bCtx.moveTo(x, yBase + wave);
        } else {
          ctx.lineTo(x, yBase + wave);
          bCtx.lineTo(x, yBase + wave);
        }
      }
      ctx.stroke();
      bCtx.stroke();
    }
    ctx.globalAlpha = 1;
    bCtx.globalAlpha = 1;
  }

  return {
    map: setupColorTexture(cCanvas, maxAnisotropy, true),
    bumpMap: setupDataTexture(bCanvas, maxAnisotropy, true),
  };
}

/** Pebbled full-grain leather albedo + bump texture */
export function createLeatherTextures(
  maxAnisotropy: number,
  baseHex: string,
  poreHex: string
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#606060';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1600; i++) {
      const x = (i * 73 + Math.sin(i) * 41) % size;
      const y = (i * 151 + Math.cos(i) * 29) % size;
      const r = 1.6 + (i % 3) * 0.7;
      ctx.fillStyle = poreHex;
      ctx.globalAlpha = 0.25 + (i % 4) * 0.08;
      ctx.beginPath();
      ctx.arc((x + size) % size, (y + size) % size, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = i % 3 === 0 ? '#A8A8A8' : '#858585';
      bCtx.beginPath();
      bCtx.arc((x + size) % size, (y + size) % size, r, 0, Math.PI * 2);
      bCtx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const map = setupColorTexture(cCanvas, maxAnisotropy, true);
  map.repeat.set(3, 3);
  const bumpMap = setupDataTexture(bCanvas, maxAnisotropy, true);
  bumpMap.repeat.set(3, 3);
  return { map, bumpMap };
}

/** Speckled matte stoneware ceramic texture */
export function createStonewareTextures(
  maxAnisotropy: number,
  baseHex = '#E8E0D5'
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 600; i++) {
      const x = (i * 89) % size;
      const y = (i * 59) % size;
      const r = 0.8 + (i % 3) * 0.6;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(92,78,64,0.42)' : 'rgba(138,122,106,0.28)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = i % 2 === 0 ? '#686868' : '#969696';
      bCtx.fillRect(x, y, r * 1.4, r * 1.4);
    }
  }

  return {
    map: setupColorTexture(cCanvas, maxAnisotropy, true),
    bumpMap: setupDataTexture(bCanvas, maxAnisotropy, true),
  };
}

/** Natural cork stopper texture */
export function createCorkTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#B88A5A';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
    const tones = ['#9D7042', '#C99C6A', '#875B33', '#D4A877'];
    for (let i = 0; i < 420; i++) {
      const x = (i * 67) % size;
      const y = (i * 43) % size;
      const w = 3 + (i % 10);
      const h = 2 + (i % 6);
      ctx.fillStyle = tones[i % tones.length];
      ctx.fillRect(x, y, w, h);
      bCtx.fillStyle = i % 4 === 0 ? '#3E3E3E' : '#A2A2A2';
      bCtx.fillRect(x, y, w, h);
    }
  }

  return {
    map: setupColorTexture(cCanvas, maxAnisotropy, true),
    bumpMap: setupDataTexture(bCanvas, maxAnisotropy, true),
  };
}

/** Crisp editorial product label CanvasTexture */
export function createProductLabelTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
  maxAnisotropy: number,
  options?: { eyebrow?: string; footer?: string; borderHex?: string }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle paper grain
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect((i * 73) % 512, (i * 41) % 256, 3, 2);
    }

    if (options?.borderHex) {
      ctx.strokeStyle = options.borderHex;
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, 484, 228);
    }

    ctx.fillStyle = accentHex;
    ctx.fillRect(38, 36, 52, 6);

    ctx.fillStyle = fgHex;
    ctx.globalAlpha = 0.6;
    ctx.font = '600 16px "DM Sans", sans-serif';
    ctx.fillText((options?.eyebrow ?? 'BOTANICAL EDITION').toUpperCase(), 104, 45);
    ctx.globalAlpha = 1;

    ctx.fillStyle = fgHex;
    ctx.font = '700 40px "DM Sans", sans-serif';
    ctx.fillText(title.toUpperCase(), 38, 122);

    ctx.globalAlpha = 0.78;
    ctx.font = '500 22px "DM Sans", sans-serif';
    ctx.fillText(subtitle, 38, 162);

    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(38, 186, 436, 1.5);

    ctx.fillStyle = fgHex;
    ctx.globalAlpha = 0.55;
    ctx.font = '600 15px monospace';
    ctx.fillText(options?.footer ?? 'SEALED ORIGINAL · DIRECT SUPPLY', 38, 214);
    ctx.globalAlpha = 1;
  }

  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Realistic flagship smartphone OLED lock screen texture */
export function createPhoneScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#090D14');
    bg.addColorStop(0.38, '#172338');
    bg.addColorStop(0.68, '#3B2820');
    bg.addColorStop(1, '#0C0F14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Architectural glowing arcs (minimal wallpaper)
    const glow1 = ctx.createRadialGradient(w * 0.75, h * 0.42, 10, w * 0.75, h * 0.42, 340);
    glow1.addColorStop(0, 'rgba(244, 152, 74, 0.52)');
    glow1.addColorStop(0.55, 'rgba(196, 86, 42, 0.16)');
    glow1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, w, h);

    const glow2 = ctx.createRadialGradient(w * 0.22, h * 0.62, 15, w * 0.22, h * 0.62, 320);
    glow2.addColorStop(0, 'rgba(92, 148, 224, 0.42)');
    glow2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, w, h);

    // Subtle glass curve lines
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 1.05, 580, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Status bar icons
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '600 22px "DM Sans", sans-serif';
    ctx.fillText('5G', 42, 54);
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(390 + i * 9, 46 - i * 4, 6, 8 + i * 4);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(438, 36, 36, 18);
    ctx.fillRect(442, 40, 26, 10);

    // Dynamic Island
    ctx.fillStyle = '#050608';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 74, 28, 148, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#142642';
    ctx.beginPath();
    ctx.arc(w / 2 + 44, 46, 6, 0, Math.PI * 2);
    ctx.fill();

    // Date & Clock
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 26px "DM Sans", sans-serif';
    ctx.fillText('FRI 18 DEC', w / 2, 168);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 132px "DM Sans", sans-serif';
    ctx.fillText('10:42', w / 2, 296);

    // Minimal frosted widget pills at bottom
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(52, 740, 408, 92, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8CF0B6';
    ctx.font = '700 24px monospace';
    ctx.fillText('PD 65W · 88%', 82, 795);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '500 20px "DM Sans", sans-serif';
    ctx.fillText('Fast Charge', 432, 794);

    // Quick action buttons
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(92, 910, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w - 92, 910, 34, 0, Math.PI * 2);
    ctx.fill();

    // Home indicator bar
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 90, 984, 180, 9, 5);
    ctx.fill();
  }

  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Crisp OLED readout window for the 20,000mAh power bank */
export function createPowerBankDisplayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#07090C';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Main battery percentage
    ctx.fillStyle = '#F5F7FA';
    ctx.font = '700 108px monospace';
    ctx.fillText('88', 36, 138);
    ctx.fillStyle = '#6CE9A6';
    ctx.font = '700 54px monospace';
    ctx.fillText('%', 180, 134);

    // PD Output badge
    ctx.fillStyle = '#12261E';
    ctx.beginPath();
    ctx.roundRect(272, 48, 200, 56, 12);
    ctx.fill();
    ctx.strokeStyle = '#32D583';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#6CE9A6';
    ctx.font = '700 28px monospace';
    ctx.fillText('65W PD OUT', 288, 86);

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '500 22px monospace';
    ctx.fillText('20.0V · 3.25A', 274, 140);

    // Segmented battery level bar
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i < 9 ? '#32D583' : '#1E252D';
      ctx.fillRect(36 + i * 44, 180, 36, 26);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 16px "DM Sans", sans-serif';
    ctx.fillText('20,000 mAh · LITHIUM POLYMER', 36, 232);
  }

  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Laser-etched faceplate graphic for the 65W GaN charger */
export function createGanChargerBadgeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#1F2329';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, size - 36, size - 36);

    ctx.fillStyle = '#F3EFE8';
    ctx.font = '700 48px "DM Sans", sans-serif';
    ctx.fillText('65W', 34, 96);

    ctx.fillStyle = '#D4A44A';
    ctx.font = '700 26px "DM Sans", sans-serif';
    ctx.fillText('GaN III', 142, 92);

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(34, 118, 188, 2);

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '600 18px monospace';
    ctx.fillText('C1 · C2 · USB-A', 34, 158);

    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.font = '500 15px monospace';
    ctx.fillText('PD 3.0 · PPS FAST', 34, 198);
  }

  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Detailed chronograph steel watch dial texture */
export function createWatchDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Deep obsidian-navy sunburst chronograph dial (zero glare blowout)
    const dialGrad = ctx.createRadialGradient(cx - 28, cy - 28, 16, cx, cy, 250);
    dialGrad.addColorStop(0, '#1B2D48');
    dialGrad.addColorStop(0.65, '#101B2E');
    dialGrad.addColorStop(1, '#080E1A');
    ctx.fillStyle = dialGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 256, 0, Math.PI * 2);
    ctx.fill();

    // Outer tachymeter / minute track
    ctx.strokeStyle = 'rgba(232, 204, 146, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 60; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 30);
      if (i % 5 === 0) {
        ctx.fillStyle = '#F3ECE0';
        ctx.fillRect(-5, -226, 10, i % 15 === 0 ? 34 : 26);
        ctx.fillStyle = '#D4AF55';
        ctx.fillRect(-2, -223, 4, 20);
      } else {
        ctx.fillStyle = 'rgba(243, 236, 224, 0.45)';
        ctx.fillRect(-1.5, -228, 3, 11);
      }
      ctx.restore();
    }

    // Two crisp ivory reverse-panda chronograph subdials (3 and 9 o'clock)
    for (const sx of [-92, 92]) {
      ctx.fillStyle = '#EDE6D8';
      ctx.beginPath();
      ctx.arc(sx, 8, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C9A056';
      ctx.lineWidth = 3;
      ctx.stroke();
      for (let t = 0; t < 12; t++) {
        ctx.save();
        ctx.translate(sx, 8);
        ctx.rotate((t * Math.PI) / 6);
        ctx.fillStyle = '#111827';
        ctx.fillRect(-1.5, -46, 3, t % 3 === 0 ? 12 : 7);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(sx, 8);
      ctx.rotate(sx < 0 ? 0.8 : -0.5);
      ctx.fillStyle = '#D92D20';
      ctx.fillRect(-2, -36, 4, 40);
      ctx.restore();
    }

    // Date window at 6 o'clock
    ctx.fillStyle = '#F5EFE6';
    ctx.fillRect(-22, 112, 44, 30);
    ctx.strokeStyle = '#C9A056';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-22, 112, 44, 30);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('18', 0, 134);

    ctx.fillStyle = '#F8F4EC';
    ctx.font = '700 30px "DM Sans", sans-serif';
    ctx.fillText('CHRONO', 0, -98);
    ctx.fillStyle = '#D4AF55';
    ctx.font = '600 15px monospace';
    ctx.fillText('AUTOMATIC · 5 ATM', 0, -74);

    // Sculpted luminous steel hour hand (10:10)
    ctx.save();
    ctx.rotate((-55 * Math.PI) / 180);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(-8, 18);
    ctx.lineTo(-5, -124);
    ctx.lineTo(0, -140);
    ctx.lineTo(5, -124);
    ctx.lineTo(8, 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Minute hand
    ctx.save();
    ctx.rotate((60 * Math.PI) / 180);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(-6, 22);
    ctx.lineTo(-4, -172);
    ctx.lineTo(0, -192);
    ctx.lineTo(4, -172);
    ctx.lineTo(6, 22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Crimson sweep seconds hand
    ctx.save();
    ctx.rotate(Math.PI * 0.92);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-2.5, -198, 5, 240);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#D4AF55';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.restore();
  }

  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Monochrome LCD screen with solar strip for desktop calculator */
export function createCalculatorLcdTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#9FB090';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(14, 24, 14, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = 'rgba(14, 24, 14, 0.72)';
    ctx.font = '700 20px monospace';
    ctx.fillText('GT  M+', 26, 40);

    ctx.fillStyle = '#0B120C';
    ctx.textAlign = 'right';
    ctx.font = '700 84px monospace';
    ctx.fillText('1,248.50', w - 26, 118);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(14, 24, 14, 0.62)';
    ctx.font = '700 16px monospace';
    ctx.fillText('TAX+  INR', 26, 138);
  }

  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Stacked notebook page block lines */
export function createPageEdgesTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F3ECE0';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(120, 108, 92, 0.26)' : 'rgba(255,255,255,0.4)';
      ctx.fillRect(0, y, size, 1);
    }
  }
  return setupColorTexture(canvas, maxAnisotropy, true);
}

/** Rolled yoga mat spiral end-cap texture */
export function createMatSpiralTexture(
  maxAnisotropy: number,
  outerHex: string,
  innerHex: string
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2A1014';
    ctx.fillRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 420; i++) {
      const t = i / 28;
      const r = 10 + t * 7.6;
      const x = cx + Math.cos(t) * r;
      const y = cy + Math.sin(t) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = outerHex;
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < 420; i++) {
      const t = i / 28;
      const r = 13.5 + t * 7.6;
      const x = cx + Math.cos(t) * r;
      const y = cy + Math.sin(t) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = innerHex;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Dumbbell embossed weight cap texture */
export function createWeightCapTexture(
  label: string,
  bgHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 128, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 66px "DM Sans", sans-serif';
    ctx.fillText(label, 128, 124);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '600 20px monospace';
    ctx.fillText('NEOPRENE CAST', 128, 178);
  }
  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Baby bottle ml graduation print */
export function createBottleScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(30, 58, 95, 0.85)';
    ctx.strokeStyle = 'rgba(30, 58, 95, 0.85)';
    ctx.lineWidth = 3;
    const marks = ['240 ml', '180', '120', '60'];
    marks.forEach((m, idx) => {
      const y = 44 + idx * 54;
      ctx.beginPath();
      ctx.moveTo(210, y);
      ctx.lineTo(270, y);
      ctx.stroke();
      ctx.font = '700 22px "DM Sans", sans-serif';
      ctx.fillText(m, 282, y + 7);
    });
    for (let y = 44; y <= 206; y += 18) {
      ctx.beginPath();
      ctx.moveTo(210, y);
      ctx.lineTo(238, y);
      ctx.stroke();
    }
  }
  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Pressed blush/powder concentric texture inside compact mirror */
export function createPressedPowderTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(110, 110, 10, 128, 128, 128);
    grad.addColorStop(0, '#E2A08E');
    grad.addColorStop(0.65, '#C87D6B');
    grad.addColorStop(1, '#A65F50');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    for (let r = 18; r < 120; r += 14) {
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  return setupColorTexture(canvas, maxAnisotropy, false);
}

/** Segmented dark chocolate squares bump map */
export function createChocolateGridTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#2A140A';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#222222';
    bCtx.fillRect(0, 0, size, size);
    const cols = 4;
    const rows = 4;
    const cw = size / cols;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = '#3B1D10';
        ctx.fillRect(c * cw + 6, r * ch + 6, cw - 12, ch - 12);
        ctx.strokeStyle = '#4E2A1A';
        ctx.lineWidth = 3;
        ctx.strokeRect(c * cw + 12, r * ch + 12, cw - 24, ch - 24);
        bCtx.fillStyle = '#E0E0E0';
        bCtx.fillRect(c * cw + 5, r * ch + 5, cw - 10, ch - 10);
      }
    }
  }
  return {
    map: setupColorTexture(cCanvas, maxAnisotropy, false),
    bumpMap: setupDataTexture(bCanvas, maxAnisotropy, false),
  };
}
