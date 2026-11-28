import * as THREE from 'three';

export interface ProceduralTexturePack {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  marbleAlbedo: THREE.CanvasTexture;
  marbleRoughness: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  meadowAlbedo: THREE.CanvasTexture;
  meadowBump: THREE.CanvasTexture;
  cobbleAlbedo: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  cobbleRoughness: THREE.CanvasTexture;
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
      const shade = 72 + ((r * 23 + c * 37) % 20) - 10;
      ctx.fillStyle = `rgb(${shade + 11}, ${shade + 6}, ${shade - 1})`;
      ctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      // Sunlit top bevel + subtle bottom occlusion edge
      ctx.fillStyle = 'rgba(255, 248, 236, 0.09)';
      ctx.fillRect(x + 3, y + 3, colW - 6, 5);
      ctx.fillStyle = 'rgba(18, 14, 10, 0.14)';
      ctx.fillRect(x + 3, y + rowH - 7, colW - 6, 4);
    }
  }

  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = Math.random() * 2.4 + 0.5;
    const alpha = Math.random() * 0.09;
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
  bCtx.fillStyle = '#929292';
  bCtx.fillRect(0, 0, size, size);

  bCtx.strokeStyle = '#242424';
  bCtx.lineWidth = 6;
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

  for (let i = 0; i < 8200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = Math.floor(105 + Math.random() * 68);
    bCtx.fillStyle = `rgba(${g}, ${g}, ${g}, 0.28)`;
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

function createMarbleFloorTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#1b1a1e';
  ctx.fillRect(0, 0, size, size);

  // Grout lines are rough (bright), marble tiles are mirror-smooth (dark)
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  const tiles = 8;
  const step = size / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const isLight = (r + c) % 2 === 0;
      ctx.fillStyle = isLight ? '#2e2b33' : '#1b1922';
      ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);

      const roughTone = isLight ? 42 : 52;
      rCtx.fillStyle = `rgb(${roughTone}, ${roughTone}, ${roughTone})`;
      rCtx.fillRect(c * step + 3, r * step + 3, step - 6, step - 6);

      ctx.strokeStyle = isLight ? 'rgba(245, 236, 224, 0.14)' : 'rgba(198, 192, 224, 0.08)';
      ctx.lineWidth = 1.6;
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

      // Subtle mineral vein roughness shimmer
      rCtx.strokeStyle = 'rgba(120, 120, 120, 0.35)';
      rCtx.lineWidth = 2;
      rCtx.beginPath();
      rCtx.moveTo(c * step + 8, r * step + 18);
      rCtx.bezierCurveTo(
        c * step + step * 0.4,
        r * step + step * 0.35,
        c * step + step * 0.65,
        r * step + step * 0.72,
        c * step + step - 10,
        r * step + step - 16
      );
      rCtx.stroke();
    }
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(7, 7);
  albedo.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(7, 7);
  roughness.anisotropy = maxAniso;

  return { albedo, roughness };
}

function createWoodTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#4c2f1c';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.03) * 16 + Math.cos(y * 0.085) * 7;
    const grain = Math.sin(y * 0.07) * 14 + Math.random() * 10;
    const lum = 56 + Math.floor(grain);
    ctx.strokeStyle = `rgba(${lum + 30}, ${lum + 8}, ${Math.max(14, lum - 12)}, 0.56)`;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + wave * 0.4, size * 0.66, y - wave * 0.4, size, y);
    ctx.stroke();

    const bg = Math.max(40, Math.min(220, Math.floor(128 + grain * 2.2)));
    bCtx.strokeStyle = `rgba(${bg}, ${bg}, ${bg}, 0.55)`;
    bCtx.lineWidth = 1.6;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.bezierCurveTo(size * 0.33, y + wave * 0.4, size * 0.66, y - wave * 0.4, size, y);
    bCtx.stroke();
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;

  return { albedo, bump };
}

/**
 * Lush sunlit & twilight woodland meadow & moss texture with micro-relief bump map
 */
function createMeadowTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#203828';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  // Soft mossy organic patches with richer emerald & sunlit olive variation
  for (let i = 0; i < 460; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 18 + Math.random() * 58;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const warm = Math.random() > 0.52;
    grad.addColorStop(0, warm ? 'rgba(64, 98, 56, 0.32)' : 'rgba(24, 58, 44, 0.34)');
    grad.addColorStop(1, 'rgba(24, 44, 34, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blades, clover highlights & bump texture
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = 66 + Math.floor(Math.random() * 54);
    ctx.fillStyle = `rgba(${g - 22}, ${g + 18}, ${g - 16}, ${0.18 + Math.random() * 0.2})`;
    ctx.fillRect(x, y, 2, 6);

    const bg = 95 + Math.floor(Math.random() * 90);
    bCtx.fillStyle = `rgba(${bg}, ${bg}, ${bg}, 0.28)`;
    bCtx.fillRect(x, y, 2, 5);
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(14, 14);
  albedo.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(14, 14);
  bump.anisotropy = maxAniso;

  return { albedo, bump };
}

/**
 * Warm flagstone & cobbled courtyard paving with crisp bump & roughness maps
 */
function createCobbleTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  // Dark mossy mortar bed
  ctx.fillStyle = '#23211c';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#ececec';
  rCtx.fillRect(0, 0, size, size);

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
      const tone = 88 + ((r * 31 + c * 19) % 28) - 14;
      ctx.fillStyle = `rgb(${tone + 16}, ${tone + 9}, ${tone - 1})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();

      // Sunlit bevel highlight on top edge of each cobblestone
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Raised stone height in bump map
      const bh = 165 + ((r * 17 + c * 29) % 45);
      bCtx.fillStyle = `rgb(${bh}, ${bh}, ${bh})`;
      bCtx.beginPath();
      bCtx.roundRect(x + 1, y + 1, w - 2, h - 2, 10);
      bCtx.fill();

      // Slightly worn smoother top face in roughness map (reflects lamps & sunset beautifully)
      const rv = 115 + ((r * 13 + c * 23) % 45);
      rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rCtx.beginPath();
      rCtx.roundRect(x + 2, y + 2, w - 4, h - 4, 9);
      rCtx.fill();
    }
  }

  // Micro granite speckles across stones
  for (let i = 0; i < 7500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const alpha = Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,248,236,${alpha})` : `rgba(18,15,12,${alpha * 1.4})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 3);
  albedo.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 3);
  bump.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(3, 3);
  roughness.anisotropy = maxAniso;

  return { albedo, bump, roughness };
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
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const stone = createStoneTextures(maxAniso);
  const marble = createMarbleFloorTextures(maxAniso);
  const wood = createWoodTextures(maxAniso);
  const meadow = createMeadowTextures(maxAniso);
  const cobble = createCobbleTextures(maxAniso);
  const roseWindowAlbedo = createRoseWindowTexture(maxAniso);
  const glowSprite = createRadialGlowTexture();
  const contactShadow = createContactShadowTexture();

  return {
    stoneAlbedo: stone.albedo,
    stoneBump: stone.bump,
    marbleAlbedo: marble.albedo,
    marbleRoughness: marble.roughness,
    woodAlbedo: wood.albedo,
    woodBump: wood.bump,
    meadowAlbedo: meadow.albedo,
    meadowBump: meadow.bump,
    cobbleAlbedo: cobble.albedo,
    cobbleBump: cobble.bump,
    cobbleRoughness: cobble.roughness,
    roseWindowAlbedo,
    glowSprite,
    contactShadow,
    dispose: () => {
      stone.albedo.dispose();
      stone.bump.dispose();
      marble.albedo.dispose();
      marble.roughness.dispose();
      wood.albedo.dispose();
      wood.bump.dispose();
      meadow.albedo.dispose();
      meadow.bump.dispose();
      cobble.albedo.dispose();
      cobble.bump.dispose();
      cobble.roughness.dispose();
      roseWindowAlbedo.dispose();
      glowSprite.dispose();
      contactShadow.dispose();
    },
  };
}
