import * as THREE from 'three';

export interface ProceduralTexturePack {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  marbleAlbedo: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  meadowAlbedo: THREE.CanvasTexture;
  cobbleAlbedo: THREE.CanvasTexture;
  roseWindowAlbedo: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function createStoneTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 1024;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  ctx.fillStyle = '#3c342e';
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 5;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const shade = 68 + ((r * 23 + c * 37) % 18) - 9;
      ctx.fillStyle = `rgb(${shade + 10}, ${shade + 5}, ${shade - 2})`;
      ctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      ctx.fillStyle = 'rgba(255, 248, 236, 0.06)';
      ctx.fillRect(x + 3, y + 3, colW - 6, 4);
    }
  }

  for (let i = 0; i < 9500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = Math.random() * 2.4 + 0.5;
    const alpha = Math.random() * 0.085;
    ctx.fillStyle =
      Math.random() > 0.5 ? `rgba(250, 242, 230, ${alpha})` : `rgba(18, 14, 11, ${alpha * 1.4})`;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#8a8a8a';
  bCtx.fillRect(0, 0, size, size);

  bCtx.strokeStyle = '#2d2d2d';
  bCtx.lineWidth = 5;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();
    const offset = (r % 2) * (colW * 0.5);
    for (let c = 0; c <= cols; c++) {
      const x = (c * colW + offset) % size;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x, y + rowH);
      bCtx.stroke();
    }
  }

  for (let i = 0; i < 7200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = Math.floor(105 + Math.random() * 60);
    bCtx.fillStyle = `rgba(${g}, ${g}, ${g}, 0.25)`;
    bCtx.fillRect(x, y, 2, 2);
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(5, 5);
  albedo.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(5, 5);
  bump.anisotropy = maxAniso;

  return { albedo, bump };
}

function createMarbleFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1a1e';
  ctx.fillRect(0, 0, size, size);

  const tiles = 8;
  const step = size / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const isLight = (r + c) % 2 === 0;
      ctx.fillStyle = isLight ? '#2c2930' : '#1a1820';
      ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);

      ctx.strokeStyle = isLight ? 'rgba(240, 232, 222, 0.1)' : 'rgba(190, 185, 215, 0.06)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(c * step + 8, r * step + 18);
      ctx.bezierCurveTo(
        c * step + step * 0.4,
        r * step + step * 0.35,
        c * step + step * 0.65,
        r * step + step * 0.72,
        c * step + step - 10,
        r * step + step - 16
      );
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.anisotropy = maxAniso;
  return tex;
}

function createWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#472c1a';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.03) * 16 + Math.cos(y * 0.085) * 7;
    const lum = 54 + Math.floor(Math.sin(y * 0.07) * 12 + Math.random() * 10);
    ctx.strokeStyle = `rgba(${lum + 28}, ${lum + 6}, ${Math.max(14, lum - 14)}, 0.54)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + wave * 0.4, size * 0.66, y - wave * 0.4, size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Lush twilight woodland meadow & moss texture for outdoor Hub & forest floors
 */
function createMeadowTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b2b22';
  ctx.fillRect(0, 0, size, size);

  // Soft mossy organic patches
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 18 + Math.random() * 54;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const warm = Math.random() > 0.6;
    grad.addColorStop(0, warm ? 'rgba(46, 68, 46, 0.28)' : 'rgba(22, 46, 38, 0.32)');
    grad.addColorStop(1, 'rgba(20, 34, 28, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine twilight grass blades & clover speckles
  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = 55 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${g - 20}, ${g + 12}, ${g - 14}, ${0.14 + Math.random() * 0.16})`;
    ctx.fillRect(x, y, 2, 5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Warm flagstone & cobbled courtyard paving texture for pathways & plazas
 */
function createCobbleTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#25211d';
  ctx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (cw * 0.45);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + shift + 4;
      const y = r * rh + 4;
      const w = cw - 8;
      const h = rh - 8;
      const tone = 82 + ((r * 31 + c * 19) % 24) - 12;
      ctx.fillStyle = `rgb(${tone + 14}, ${tone + 7}, ${tone - 2})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 240, 210, 0.08)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-resolution luminous Gothic Stained-Glass Rose Window
 */
function createRoseWindowTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.48;

  ctx.fillStyle = '#09070a';
  ctx.fillRect(0, 0, size, size);

  const baseGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR);
  baseGrad.addColorStop(0.0, '#fff7d6');
  baseGrad.addColorStop(0.22, '#f59e0b');
  baseGrad.addColorStop(0.45, '#e11d48');
  baseGrad.addColorStop(0.72, '#2563eb');
  baseGrad.addColorStop(0.92, '#5b21b6');
  baseGrad.addColorStop(1.0, '#120d18');

  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.fillStyle = baseGrad;
  ctx.fill();

  const petals = 24;
  const jewelColors = ['#fbbf24', '#f43f5e', '#3b82f6', '#10b981', '#8b5cf6', '#f59e0b'];

  const drawPetalRing = (innerR: number, outerR: number, count: number, colorOffset: number) => {
    for (let i = 0; i < count; i++) {
      const a0 = (i / count) * Math.PI * 2;
      const a1 = ((i + 1) / count) * Math.PI * 2;
      const aMid = (a0 + a1) * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * innerR, cy + Math.sin(a0) * innerR);
      ctx.quadraticCurveTo(
        cx + Math.cos(aMid) * (outerR * 1.04),
        cy + Math.sin(aMid) * (outerR * 1.04),
        cx + Math.cos(a1) * innerR,
        cy + Math.sin(a1) * innerR
      );
      ctx.closePath();
      ctx.fillStyle = jewelColors[(i + colorOffset) % jewelColors.length];
      ctx.fill();
      ctx.strokeStyle = '#0f0c11';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
  };

  drawPetalRing(maxR * 0.62, maxR * 0.94, petals, 2);
  drawPetalRing(maxR * 0.34, maxR * 0.62, 12, 0);
  drawPetalRing(maxR * 0.14, maxR * 0.34, 12, 4);

  ctx.strokeStyle = '#0e0b10';
  [0.14, 0.34, 0.62, 0.94, 0.99].forEach((rFrac, idx) => {
    ctx.lineWidth = idx === 4 ? 18 : 10;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * rFrac, 0, Math.PI * 2);
    ctx.stroke();
  });

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * maxR * 0.14, cy + Math.sin(a) * maxR * 0.14);
    ctx.lineTo(cx + Math.cos(a) * maxR * 0.98, cy + Math.sin(a) * maxR * 0.98);
    ctx.stroke();
  }

  const centerGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, maxR * 0.14);
  centerGrad.addColorStop(0, '#ffffff');
  centerGrad.addColorStop(0.55, '#fde68a');
  centerGrad.addColorStop(1, '#d97706');
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.135, 0, Math.PI * 2);
  ctx.fillStyle = centerGrad;
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 250, 232, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 212, 130, 0.72)');
  grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.22)');
  grad.addColorStop(1.0, 'rgba(245, 158, 11, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.66)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTexturePack {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const stone = createStoneTextures(maxAniso);
  const marbleAlbedo = createMarbleFloorTexture(maxAniso);
  const woodAlbedo = createWoodTexture(maxAniso);
  const meadowAlbedo = createMeadowTexture(maxAniso);
  const cobbleAlbedo = createCobbleTexture(maxAniso);
  const roseWindowAlbedo = createRoseWindowTexture(maxAniso);
  const glowSprite = createRadialGlowTexture();
  const contactShadow = createContactShadowTexture();

  return {
    stoneAlbedo: stone.albedo,
    stoneBump: stone.bump,
    marbleAlbedo,
    woodAlbedo,
    meadowAlbedo,
    cobbleAlbedo,
    roseWindowAlbedo,
    glowSprite,
    contactShadow,
    dispose: () => {
      stone.albedo.dispose();
      stone.bump.dispose();
      marbleAlbedo.dispose();
      woodAlbedo.dispose();
      meadowAlbedo.dispose();
      cobbleAlbedo.dispose();
      roseWindowAlbedo.dispose();
      glowSprite.dispose();
      contactShadow.dispose();
    },
  };
}
