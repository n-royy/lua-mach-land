import * as THREE from 'three';
import type { ProceduralTexturePack } from './proceduralTextures';

export interface HubStoneSeat {
  index: number;
  zone: 'lavang' | 'garden';
  sitPosition: THREE.Vector3;
  kneelPosition: THREE.Vector3;
  standPosition: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export interface BoxObstacle {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  yaw: number;
}

export interface LaVangShrineHandle {
  group: THREE.Group;
  seats: HubStoneSeat[];
  clickableBenches: THREE.Mesh[];
  clickableCandles: THREE.Mesh[];
  obstacles: { x: number; z: number; radius: number }[];
  boxObstacles: BoxObstacle[];
  getGroundY: (x: number, z: number) => number;
  walkTarget: THREE.Vector3;
  plazaCenter: THREE.Vector3;
  zoneRadius: number;
  statueLookAt: THREE.Vector3;
  update: (elapsed: number, nightFactor?: number) => void;
}

/**
 * Grand Neoclassical Đài Đức Mẹ Monument positioned at a stately walking
 * distance (~16.5m) from the Chapel (-11.6, 0, -7.2) on its own ceremonial esplanade.
 */
export const LA_VANG_POS = new THREE.Vector3(-24.8, 0, 1.8);
export const LA_VANG_YAW = 1.12;

// ---------------------------------------------------------------------------
// Procedural Canvas Textures (Zero external 404s, crisp sRGB & anisotropy)
// ---------------------------------------------------------------------------

function createSpeckledMarbleStepsTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#c8baa5';
  ctx.fillRect(0, 0, size, size);

  // Mottled warm beige/champagne granite-marble speckles like classical sanctuary stairs
  for (let i = 0; i < 950; i++) {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 43758.5453;
    const s3 = Math.sin(i * 39.425) * 43758.5453;
    const rx = (s1 - Math.floor(s1)) * size;
    const ry = (s2 - Math.floor(s2)) * size;
    const t = s3 - Math.floor(s3);
    const rad = 1.5 + t * 5.2;
    if (t > 0.68) {
      ctx.fillStyle = 'rgba(247, 241, 232, 0.55)';
    } else if (t > 0.36) {
      ctx.fillStyle = 'rgba(138, 118, 95, 0.42)';
    } else {
      ctx.fillStyle = 'rgba(84, 70, 56, 0.34)';
    }
    ctx.beginPath();
    ctx.ellipse(rx, ry, rad * 1.35, rad * 0.78, t * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle horizontal stone joint lines
  ctx.strokeStyle = 'rgba(92, 78, 62, 0.22)';
  ctx.lineWidth = 1.5;
  for (let y = 32; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.anisotropy = maxAniso;
  return tex;
}

function createVeinedTaupeMarbleTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#afa28f');
  grad.addColorStop(0.28, '#c6baa8');
  grad.addColorStop(0.5, '#d3c8b8');
  grad.addColorStop(0.75, '#beb29f');
  grad.addColorStop(1, '#a99b88');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft vertical marble mineral veins
  for (let v = 0; v < 26; v++) {
    const startX = (v / 26) * w + Math.sin(v * 3.1) * 14;
    ctx.strokeStyle =
      v % 3 === 0 ? 'rgba(248, 244, 236, 0.24)' : 'rgba(96, 84, 70, 0.16)';
    ctx.lineWidth = 1.2 + (v % 4) * 1.1;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    for (let y = 0; y <= h; y += 32) {
      const dx = Math.sin(y * 0.018 + v * 1.7) * 9;
      ctx.lineTo(startX + dx, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createArchInscriptionTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const textRadius = size * 0.448;
  const message = 'XIN MẸ BAN BÌNH AN CHO MỖI GIA ĐÌNH CHÚNG CON';

  ctx.save();
  ctx.font = '700 35px "Be Vietnam Pro", Georgia, serif';
  ctx.fillStyle = '#4c2c26';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Span cleanly across the upper semicircle from left (~170 deg) over top (90 deg) to right (~10 deg)
  const chars = Array.from(message);
  const startAngle = Math.PI * 0.94;
  const endAngle = Math.PI * 0.06;
  const step = (endAngle - startAngle) / Math.max(1, chars.length - 1);

  for (let i = 0; i < chars.length; i++) {
    const angle = startAngle + i * step;
    const px = cx + Math.cos(angle) * textRadius;
    const py = cy - Math.sin(angle) * textRadius;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI / 2 - angle);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createAngelReliefTexture(maxAniso: number, flipX: boolean): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Serene Marian celestial slate-blue to warm ivory niche gradient harmonizing with the nearby church domes
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 24, w * 0.5, h * 0.45, h * 0.56);
  bg.addColorStop(0, '#eef4f8');
  bg.addColorStop(0.52, '#a7c2d4');
  bg.addColorStop(1, '#5d8199');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  if (flipX) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }

  // Subtle gilded sunburst grooves behind angel
  ctx.strokeStyle = 'rgba(246, 224, 172, 0.34)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.44);
    ctx.lineTo(w * 0.5 + Math.cos(a) * w * 0.9, h * 0.44 + Math.sin(a) * h * 0.65);
    ctx.stroke();
  }

  // Sculpted silver-marble shadow + highlight relief silhouette of Guardian Angel
  const drawWing = (dir: number) => {
    ctx.save();
    ctx.translate(w * 0.5, h * 0.36);
    ctx.scale(dir, 1);
    const wg = ctx.createLinearGradient(0, -140, 175, 220);
    wg.addColorStop(0, '#ffffff');
    wg.addColorStop(0.45, '#b8bcc4');
    wg.addColorStop(1, '#585d68');
    ctx.fillStyle = wg;
    ctx.strokeStyle = '#474c56';
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(18, -32);
    ctx.bezierCurveTo(95, -185, 185, -135, 175, 20);
    ctx.bezierCurveTo(165, 155, 128, 255, 76, 305);
    ctx.bezierCurveTo(54, 210, 42, 110, 18, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Feathered relief grooves
    ctx.strokeStyle = 'rgba(65, 70, 80, 0.52)';
    ctx.lineWidth = 2.4;
    for (let f = 0; f < 9; f++) {
      const fy = -75 + f * 34;
      ctx.beginPath();
      ctx.moveTo(32, fy * 0.5);
      ctx.quadraticCurveTo(118, fy - 18, 152 - f * 7, fy + 58);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawWing(-1);
  drawWing(1);

  // Flowing sculpted marble angel gown
  const robeGrad = ctx.createLinearGradient(w * 0.25, h * 0.32, w * 0.75, h * 0.85);
  robeGrad.addColorStop(0, '#ffffff');
  robeGrad.addColorStop(0.48, '#d4d7de');
  robeGrad.addColorStop(0.85, '#686e7a');
  robeGrad.addColorStop(1, '#9ca2ae');
  ctx.fillStyle = robeGrad;
  ctx.strokeStyle = '#4e5460';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.41, h * 0.31);
  ctx.quadraticCurveTo(w * 0.33, h * 0.52, w * 0.30, h * 0.82);
  ctx.quadraticCurveTo(w * 0.5, h * 0.87, w * 0.70, h * 0.82);
  ctx.quadraticCurveTo(w * 0.67, h * 0.52, w * 0.59, h * 0.31);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Vertical drapery folds
  ctx.strokeStyle = 'rgba(72, 78, 88, 0.5)';
  ctx.lineWidth = 3;
  for (const fx of [0.39, 0.45, 0.51, 0.57, 0.62]) {
    ctx.beginPath();
    ctx.moveTo(w * fx, h * 0.43);
    ctx.quadraticCurveTo(w * (fx + (fx - 0.5) * 0.22), h * 0.64, w * (fx + (fx - 0.5) * 0.32), h * 0.81);
    ctx.stroke();
  }

  // Head & serene hair
  const headGrad = ctx.createRadialGradient(w * 0.48, h * 0.25, 6, w * 0.5, h * 0.27, 46);
  headGrad.addColorStop(0, '#ffffff');
  headGrad.addColorStop(0.65, '#c6cbd4');
  headGrad.addColorStop(1, '#646a76');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.265, 34, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#505662';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Subtle carved praying hands / folded arms at chest
  ctx.fillStyle = '#edf0f5';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.40, 26, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cloud console beneath feet
  const cloudGrad = ctx.createLinearGradient(0, h * 0.80, 0, h * 0.90);
  cloudGrad.addColorStop(0, '#f5f6f8');
  cloudGrad.addColorStop(1, '#7c828e');
  ctx.fillStyle = cloudGrad;
  for (const [cx, cy, r] of [
    [w * 0.37, h * 0.85, 36],
    [w * 0.50, h * 0.86, 48],
    [w * 0.63, h * 0.85, 36],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createMarianSignSprite(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 310;
  const ctx = canvas.getContext('2d')!;

  ctx.shadowColor = 'rgba(251, 191, 36, 0.52)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = 'rgba(13, 12, 18, 0.94)';
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(26, 20, 972, 224, 34);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(42, 36, 940, 192, 24);
  ctx.stroke();

  // Downward pointer arrow
  ctx.fillStyle = 'rgba(13, 12, 18, 0.95)';
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(476, 244);
  ctx.lineTo(548, 244);
  ctx.lineTo(512, 290);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFBEB';
  ctx.font = '800 76px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ĐÀI ĐỨC MẸ', 512, 102);

  ctx.fillStyle = '#BAE6FD';
  ctx.font = '600 32px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('Xin Mẹ ban bình an · Chạm ghế đá trắng để cầu nguyện', 512, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      fog: false,
    })
  );
  sprite.scale.set(5.8, 1.75, 1);
  sprite.renderOrder = 20;
  return sprite;
}

// ---------------------------------------------------------------------------
// Reusable Sculptural Architectural Helpers
// ---------------------------------------------------------------------------

/**
 * Reusable white carved marble stone bench (Ghế Đá Trắng) with 3 clickable seats.
 */
export function buildCarvedStoneBench(
  stoneMat: THREE.Material,
  accentMat: THREE.Material,
  sharedGeos: {
    slab: THREE.BoxGeometry;
    back: THREE.BoxGeometry;
    leg: THREE.BoxGeometry;
    arm: THREE.BoxGeometry;
    hit: THREE.BoxGeometry;
  },
  isMobile: boolean
): { group: THREE.Group; hitProxy: THREE.Mesh } {
  const bGroup = new THREE.Group();

  // Smooth carved white marble seat slab (top y = 0.490m matching church pews for flush seated contact)
  const slab = new THREE.Mesh(sharedGeos.slab, stoneMat);
  slab.position.set(0, 0.435, 0);
  slab.castShadow = !isMobile;
  slab.receiveShadow = true;
  bGroup.add(slab);

  // Carved stone backrest with gentle ergonomic recline
  const back = new THREE.Mesh(sharedGeos.back, stoneMat);
  back.position.set(0, 0.685, 0.26);
  back.rotation.x = 0.14;
  back.castShadow = !isMobile;
  bGroup.add(back);

  // Sculpted white marble pedestal legs & armrests
  for (const sx of [-0.82, 0.82]) {
    const leg = new THREE.Mesh(sharedGeos.leg, accentMat);
    leg.position.set(sx, 0.21, 0);
    bGroup.add(leg);
  }
  for (const sx of [-1.02, 1.02]) {
    const arm = new THREE.Mesh(sharedGeos.arm, accentMat);
    arm.position.set(sx, 0.575, 0.04);
    bGroup.add(arm);
  }

  const hitProxy = new THREE.Mesh(
    sharedGeos.hit,
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 0.56, 0);
  bGroup.add(hitProxy);

  return { group: bGroup, hitProxy };
}

function buildCorinthianColumn(
  height: number,
  radius: number,
  whiteMat: THREE.Material,
  trimMat: THREE.Material,
  isMobile: boolean
): THREE.Group {
  const g = new THREE.Group();
  const baseH = 0.34;
  const capH = 0.44;
  const shaftH = Math.max(0.6, height - baseH - capH);

  // Square plinth & twin Attic torus base moldings
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.85, 0.16, radius * 2.85),
    trimMat
  );
  plinth.position.y = 0.08;
  g.add(plinth);

  const torus1 = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.32, radius * 1.42, 0.1, isMobile ? 10 : 14),
    whiteMat
  );
  torus1.position.y = 0.21;
  g.add(torus1);

  const torus2 = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.12, radius * 1.26, 0.08, isMobile ? 10 : 14),
    whiteMat
  );
  torus2.position.y = 0.30;
  g.add(torus2);

  // Tapered classical fluted shaft
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius * 1.0, shaftH, isMobile ? 10 : 16),
    whiteMat
  );
  shaft.position.y = baseH + shaftH * 0.5;
  shaft.castShadow = !isMobile;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Corinthian capital: necking ring + acanthus flared bell + corner volutes + abacus
  const neckY = baseH + shaftH;
  const neckRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.92, 0.032, 6, 12),
    trimMat
  );
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.y = neckY + 0.02;
  g.add(neckRing);

  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.36, radius * 0.92, 0.30, isMobile ? 8 : 12),
    whiteMat
  );
  bell.position.y = neckY + 0.19;
  g.add(bell);

  // 4 sculpted corner volute scrolls on the Corinthian capital
  const volGeo = new THREE.SphereGeometry(radius * 0.34, 6, 6);
  for (const vx of [-1, 1]) {
    for (const vz of [-1, 1]) {
      const vol = new THREE.Mesh(volGeo, trimMat);
      vol.position.set(vx * radius * 1.06, neckY + 0.31, vz * radius * 1.06);
      g.add(vol);
    }
  }

  const abacus = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.95, 0.12, radius * 2.95),
    whiteMat
  );
  abacus.position.y = neckY + 0.38;
  g.add(abacus);

  return g;
}

/**
 * Sculpted 3D pure white marble statue of Our Lady (Đức Mẹ chắp tay cầu nguyện)
 * faithful to the central white marble statue in the reference design.
 */
function buildWhiteMarbleVirginMary(
  marbleMat: THREE.Material,
  softShadeMat: THREE.Material,
  marianBlueMat: THREE.Material,
  goldMat: THREE.Material,
  isMobile: boolean
): THREE.Group {
  const group = new THREE.Group();

  // 1. Flowing pleated full-length marble gown (LatheGeometry)
  const gownPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.38, 0.08),
    new THREE.Vector2(0.34, 0.32),
    new THREE.Vector2(0.31, 0.68),
    new THREE.Vector2(0.27, 1.02),
    new THREE.Vector2(0.21, 1.32),
    new THREE.Vector2(0.24, 1.54),
    new THREE.Vector2(0.20, 1.68),
    new THREE.Vector2(0.11, 1.74),
  ];
  const gown = new THREE.Mesh(
    new THREE.LatheGeometry(gownPts, isMobile ? 16 : 24),
    marbleMat
  );
  gown.castShadow = !isMobile;
  gown.receiveShadow = true;
  group.add(gown);

  // Sculpted vertical robe drapery folds down the front
  for (let i = -2; i <= 2; i++) {
    const fold = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.056, 1.24, 7),
      softShadeMat
    );
    fold.position.set(i * 0.085, 0.66, 0.22 - Math.abs(i) * 0.03);
    fold.rotation.z = -i * 0.035;
    group.add(fold);
  }

  // 2. Draped Marian mantle/cloak sweeping over both shoulders & cascading gracefully
  const cloakShape = new THREE.Shape();
  cloakShape.moveTo(-0.34, 0.14);
  cloakShape.quadraticCurveTo(-0.42, 0.85, -0.30, 1.62);
  cloakShape.quadraticCurveTo(0, 1.82, 0.30, 1.62);
  cloakShape.quadraticCurveTo(0.42, 0.85, 0.34, 0.14);
  cloakShape.quadraticCurveTo(0, 0.06, -0.34, 0.14);
  const cloak = new THREE.Mesh(
    new THREE.ExtrudeGeometry(cloakShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
    marianBlueMat
  );
  cloak.position.set(0, 0, -0.22);
  group.add(cloak);

  // Draped Marian celestial-blue shoulder mantle scarves framing her forearms
  for (const side of [-1, 1]) {
    const drape = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.085, 0.72, 5, 8),
      marianBlueMat
    );
    drape.position.set(side * 0.25, 1.18, 0.06);
    drape.rotation.z = side * 0.14;
    group.add(drape);
  }

  // 3. Serene head & sculpted flowing veil hood
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.085, 0.14, 10), marbleMat);
  neck.position.set(0, 1.76, 0.02);
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 14), marbleMat);
  head.scale.set(0.88, 1.08, 0.94);
  head.position.set(0, 1.94, 0.04);
  head.rotation.x = 0.12; // Gentle compassionate downward gaze
  group.add(head);

  // Flowing sculpted veil arching softly around her face & down her shoulders
  const veilHood = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
    softShadeMat
  );
  veilHood.scale.set(1.02, 1.16, 1.14);
  veilHood.position.set(0, 1.97, -0.015);
  veilHood.rotation.x = -0.25;
  group.add(veilHood);

  for (const side of [-1, 1]) {
    const veilSide = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068, 0.42, 5, 8),
      marbleMat
    );
    veilSide.position.set(side * 0.16, 1.72, -0.02);
    veilSide.rotation.z = side * 0.24;
    group.add(veilSide);
  }

  // 4. Graceful bent arms & hands clasped gently in prayer at her heart
  for (const side of [-1, 1]) {
    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.28, 4, 8),
      marbleMat
    );
    forearm.position.set(side * 0.13, 1.44, 0.18);
    forearm.rotation.set(0.55, 0, -side * 0.72);
    group.add(forearm);
  }
  const hands = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 8), marbleMat);
  hands.position.set(0, 1.54, 0.26);
  hands.rotation.x = 0.28;
  group.add(hands);

  // Subtle sculpted cloud base directly beneath her feet
  for (const [cx, cz, r] of [
    [-0.18, 0.12, 0.13],
    [0.0, 0.16, 0.15],
    [0.18, 0.12, 0.13],
    [0.0, -0.1, 0.16],
  ]) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), softShadeMat);
    puff.scale.set(1.2, 0.58, 1.1);
    puff.position.set(cx, 0.04, cz);
    group.add(puff);
  }

  // Delicate luminous golden halo ring behind her veiled head
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.015, 8, 24),
    goldMat
  );
  haloRing.position.set(0, 1.98, -0.12);
  group.add(haloRing);

  return group;
}

/**
 * Sculpted 3D white marble Rooftop Guardian Angel (facing forward with tall arched wings
 * and clasped praying hands, matching the twin roofline angels in the reference).
 */
function buildRooftopWhiteAngel(
  marbleMat: THREE.Material,
  softShadeMat: THREE.Material,
  isMobile: boolean
): THREE.Group {
  const g = new THREE.Group();

  // Molded pedestal base
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.68), softShadeMat);
  ped.position.y = 0.1;
  g.add(ped);

  // Flowing pleated white robe
  const robePts = [
    new THREE.Vector2(0, 0.2),
    new THREE.Vector2(0.26, 0.2),
    new THREE.Vector2(0.22, 0.65),
    new THREE.Vector2(0.16, 1.05),
    new THREE.Vector2(0.19, 1.24),
    new THREE.Vector2(0.09, 1.34),
  ];
  const robe = new THREE.Mesh(
    new THREE.LatheGeometry(robePts, isMobile ? 10 : 16),
    marbleMat
  );
  robe.castShadow = !isMobile;
  g.add(robe);

  // Head & praying hands
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), marbleMat);
  head.position.set(0, 1.46, 0.03);
  g.add(head);

  const hands = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 7), marbleMat);
  hands.position.set(0, 1.18, 0.19);
  hands.rotation.x = 0.25;
  g.add(hands);

  // Tall graceful arched feathered angel wings rising above shoulders
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.04, 0.12);
  wingShape.bezierCurveTo(0.24, 0.72, 0.56, 0.64, 0.52, 0.08);
  wingShape.bezierCurveTo(0.46, -0.35, 0.26, -0.68, 0.08, -0.78);
  wingShape.quadraticCurveTo(0.05, -0.32, 0.04, 0.12);

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
  });

  const rightWing = new THREE.Mesh(wingGeo, marbleMat);
  rightWing.position.set(0.06, 1.18, -0.1);
  rightWing.rotation.y = -0.22;
  g.add(rightWing);

  const leftWing = new THREE.Mesh(wingGeo, marbleMat);
  leftWing.scale.x = -1;
  leftWing.position.set(-0.06, 1.18, -0.1);
  leftWing.rotation.y = 0.22;
  g.add(leftWing);

  return g;
}

/**
 * Classical sculpted white marble chalice urn (LatheGeometry) matching the 6 urns in the photo.
 */
function buildClassicalMarbleUrn(marbleMat: THREE.Material, isMobile: boolean): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.19, 0.0),
    new THREE.Vector2(0.18, 0.06),
    new THREE.Vector2(0.08, 0.12),
    new THREE.Vector2(0.075, 0.21),
    new THREE.Vector2(0.22, 0.30),
    new THREE.Vector2(0.27, 0.44),
    new THREE.Vector2(0.24, 0.52),
    new THREE.Vector2(0.30, 0.56),
    new THREE.Vector2(0.23, 0.57),
    new THREE.Vector2(0.20, 0.44),
  ];
  const urn = new THREE.Mesh(new THREE.LatheGeometry(pts, isMobile ? 10 : 16), marbleMat);
  urn.castShadow = !isMobile;
  urn.receiveShadow = true;
  return urn;
}

/**
 * Builds a single miniature Romanesque blind arcade row (used both in the central tympanum
 * and across both side wing attics, matching the architectural rhythm of the photo).
 */
function buildBlindArcadeRow(
  count: number,
  spacing: number,
  pillarH: number,
  whiteMat: THREE.Material,
  recessMat: THREE.Material
): THREE.Group {
  const row = new THREE.Group();
  const totalW = (count - 1) * spacing;
  const halfArchR = spacing * 0.38;

  const colGeo = new THREE.CylinderGeometry(0.042, 0.048, pillarH, 8);
  const archGeo = new THREE.TorusGeometry(halfArchR, 0.045, 6, 12, Math.PI);
  const recessRectGeo = new THREE.BoxGeometry(halfArchR * 1.9, pillarH, 0.08);
  const recessTopGeo = new THREE.CylinderGeometry(halfArchR * 0.95, halfArchR * 0.95, 0.08, 10, 1, false, 0, Math.PI);
  recessTopGeo.rotateX(Math.PI / 2);
  recessTopGeo.rotateZ(Math.PI / 2);

  for (let i = 0; i < count; i++) {
    const cx = -totalW / 2 + i * spacing;
    const arch = new THREE.Mesh(archGeo, whiteMat);
    arch.position.set(cx, pillarH, 0.03);
    row.add(arch);

    const rec = new THREE.Mesh(recessRectGeo, recessMat);
    rec.position.set(cx, pillarH * 0.5, -0.02);
    row.add(rec);

    const recTop = new THREE.Mesh(
      new THREE.CircleGeometry(halfArchR * 0.96, 10, 0, Math.PI),
      recessMat
    );
    recTop.position.set(cx, pillarH, 0.021);
    row.add(recTop);
  }
  for (let i = 0; i <= count; i++) {
    const px = -totalW / 2 - spacing * 0.5 + i * spacing;
    const col = new THREE.Mesh(colGeo, whiteMat);
    col.position.set(px, pillarH * 0.5, 0.03);
    row.add(col);
  }
  return row;
}

/**
 * Vintage 3-globe golden lamppost flanking the far left & right edges of Đài Đức Mẹ.
 */
function buildVintageThreeGlobeLamp(
  bronzeGoldMat: THREE.Material,
  lampMat: THREE.Material,
  glowSpriteTex: THREE.Texture,
  haloMatsOut: THREE.SpriteMaterial[],
  haloSpritesOut: THREE.Sprite[],
  groundPoolMatsOut: THREE.MeshBasicMaterial[]
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.45, 8), bronzeGoldMat);
  base.position.y = 0.225;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 2.75, 8), bronzeGoldMat);
  pole.position.y = 1.8;
  g.add(pole);

  const armCross = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.055, 0.055), bronzeGoldMat);
  armCross.position.y = 3.12;
  g.add(armCross);

  for (const [gx, gy] of [
    [-0.44, 3.28],
    [0, 3.44],
    [0.44, 3.28],
  ]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, gy - 3.12, 6), bronzeGoldMat);
    stem.position.set(gx, 3.12 + (gy - 3.12) * 0.5, 0);
    g.add(stem);

    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lampMat);
    globe.position.set(gx, gy + 0.08, 0);
    g.add(globe);
  }

  const hMat = new THREE.SpriteMaterial({
    map: glowSpriteTex,
    color: 0xffdf85,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(hMat);
  halo.position.set(0, 3.4, 0);
  halo.scale.set(2.8, 2.8, 1);
  g.add(halo);
  haloMatsOut.push(hMat);
  haloSpritesOut.push(halo);

  // Warm golden light pool cast on the esplanade ground below the 3-globe lamppost at night
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowSpriteTex,
    color: 0xffcf70,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6.2), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.035;
  g.add(pool);
  groundPoolMatsOut.push(poolMat);

  return g;
}

/**
 * Lush leafy broadleaf tree framing the rear-left and rear-right sides of Đài Đức Mẹ.
 */
function buildLushSanctuaryTree(scale: number, isMobile: boolean): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.92 });
  const leafDark = new THREE.MeshStandardMaterial({
    color: 0x1e4d2b,
    roughness: 0.84,
    flatShading: true,
  });
  const leafMid = new THREE.MeshStandardMaterial({
    color: 0x2f6b3a,
    roughness: 0.82,
    flatShading: true,
  });
  const leafBright = new THREE.MeshStandardMaterial({
    color: 0x428547,
    roughness: 0.80,
    flatShading: true,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 3.4, 7), trunkMat);
  trunk.position.y = 1.7;
  g.add(trunk);

  const puffGeo = new THREE.DodecahedronGeometry(1.0, isMobile ? 0 : 1);
  const puffs = [
    { x: 0, y: 4.5, z: 0, sx: 2.0, sy: 1.55, sz: 1.85, m: leafMid },
    { x: -1.35, y: 3.9, z: 0.45, sx: 1.45, sy: 1.2, sz: 1.35, m: leafDark },
    { x: 1.35, y: 4.0, z: 0.35, sx: 1.5, sy: 1.25, sz: 1.35, m: leafBright },
    { x: -0.65, y: 5.45, z: -0.45, sx: 1.4, sy: 1.15, sz: 1.3, m: leafBright },
    { x: 0.85, y: 5.3, z: -0.35, sx: 1.35, sy: 1.15, sz: 1.25, m: leafMid },
    { x: 0.05, y: 6.15, z: 0.1, sx: 1.25, sy: 1.05, sz: 1.2, m: leafBright },
  ];
  puffs.forEach((p, idx) => {
    const m = new THREE.Mesh(puffGeo, p.m);
    m.position.set(p.x, p.y, p.z);
    m.scale.set(p.sx, p.sy, p.sz);
    m.rotation.set(idx * 0.3, idx * 0.7, 0);
    g.add(m);
  });

  g.scale.setScalar(scale);
  return g;
}

// ---------------------------------------------------------------------------
// Main Monument Builder: ĐÀI ĐỨC MẸ
// ---------------------------------------------------------------------------

/**
 * Builds the grand white neoclassical 3D Đài Đức Mẹ monument matching the reference design:
 * - Wide travertine esplanade with white marble central aisle carpet
 * - 4 angled speckled-marble ceremonial steps & outer corner flower planters
 * - Symmetrical 3-bay white neoclassical facade:
 *     * Grand stepped crown arch topped by sculpted white Trefoil Cross
 *     * 7-arch blind Romanesque tympanum arcade
 *     * Curved Vietnamese inscription arch ("XIN MẸ BAN BÌNH AN CHO MỖI GIA ĐÌNH CHÚNG CON")
 *     * Warm golden backlit 25-rib sunburst shell dome
 *     * 3D sculpted pure white marble Statue of Our Lady with clasped hands on recessed marble pedestal
 *     * Twin paired fluted Corinthian columns + outer corner columns & dentil entablatures
 *     * Left & right arched niches housing sculpted silver-white Guardian Angel high-reliefs
 *     * Twin rooftop 3D sculpted white marble Angels with outstretched wings
 * - Abundant multi-colored 3D flowers (420+ instanced blooms in 8 vivid colors!) surrounding Our Lady's feet,
 *   filling all 6 white marble classical urns, outer planter boxes, and flanking step borders
 * - 10 luminous WHITE carved marble stone benches arranged in 2 concentric semicircular arcs
 *   directly facing Đài Đức Mẹ with a wide, stately open central aisle!
 */
export function buildLaVangShrine(
  textures: ProceduralTexturePack,
  maxAniso = 4,
  isMobile = false
): LaVangShrineHandle {
  const root = new THREE.Group();

  // --- Shared PBR Materials ---
  const speckledStepsTex = createSpeckledMarbleStepsTexture(maxAniso);
  const veinedBackdropTex = createVeinedTaupeMarbleTexture(maxAniso);
  const inscriptionTex = createArchInscriptionTexture(maxAniso);
  const angelLeftTex = createAngelReliefTexture(maxAniso, false);
  const angelRightTex = createAngelReliefTexture(maxAniso, true);

  const whitePlasterMat = new THREE.MeshStandardMaterial({
    color: 0xf4ebe0,
    roughness: 0.44,
    metalness: 0.04,
  });
  const whiteMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xfaf4ea,
    roughness: 0.30,
    metalness: 0.06,
  });
  const whiteSoftShadeMat = new THREE.MeshStandardMaterial({
    color: 0xe6d6c7,
    roughness: 0.48,
    metalness: 0.05,
  });
  const whiteRecessMat = new THREE.MeshStandardMaterial({
    color: 0xd7b6a8,
    roughness: 0.58,
    metalness: 0.04,
  });
  const marianBlueMat = new THREE.MeshStandardMaterial({
    color: 0x8db8d8,
    roughness: 0.36,
    metalness: 0.08,
  });
  const celestialNicheArchMat = new THREE.MeshStandardMaterial({
    color: 0x6287a0,
    roughness: 0.52,
    metalness: 0.06,
  });
  const beigeRusticBandMat = new THREE.MeshStandardMaterial({
    color: 0xd0b09a,
    roughness: 0.54,
    metalness: 0.04,
  });
  const veinedBackdropMat = new THREE.MeshStandardMaterial({
    map: veinedBackdropTex,
    roughness: 0.34,
    metalness: 0.08,
  });
  const speckledMarbleMat = new THREE.MeshStandardMaterial({
    map: speckledStepsTex,
    roughness: 0.48,
    metalness: 0.08,
  });
  const travertineMat = new THREE.MeshStandardMaterial({
    color: 0xdfd5c7,
    map: textures.stoneAlbedo,
    roughness: 0.56,
    metalness: 0.04,
  });
  const whiteBenchMat = new THREE.MeshStandardMaterial({
    color: 0xf2e9dc,
    map: textures.stoneAlbedo,
    roughness: 0.42,
    metalness: 0.05,
  });
  const whiteBenchTrimMat = new THREE.MeshStandardMaterial({
    color: 0xcfb7a4,
    roughness: 0.54,
    metalness: 0.06,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf0c565,
    emissive: 0xd97706,
    emissiveIntensity: 0.44,
    roughness: 0.24,
    metalness: 0.86,
  });
  const bronzeGoldMat = new THREE.MeshStandardMaterial({
    color: 0xa6813e,
    roughness: 0.34,
    metalness: 0.82,
  });
  const warmCoveGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cc,
    emissive: 0xffc864,
    emissiveIntensity: 1.35,
    roughness: 0.3,
  });
  const sunburstBackMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xf5b852,
    emissiveIntensity: 0.88,
    roughness: 0.45,
  });
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleAlbedo,
    roughness: 0.76,
    metalness: 0.05,
  });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });

  // --- 1. Lantern-Lit Pilgrimage Promenade Connecting Central Road -> Đài Đức Mẹ ---
  const promenadeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-7.6, 0, -0.4),
    new THREE.Vector3(-11.4, 0, 1.4),
    new THREE.Vector3(-15.6, 0, 3.0),
    new THREE.Vector3(-19.2, 0, 3.6),
  ]);
  const paverSteps = 16;
  const paverGeo = new THREE.CylinderGeometry(1.18, 1.24, 0.08, 10);
  for (let i = 0; i <= paverSteps; i++) {
    const pt = promenadeCurve.getPoint(i / paverSteps);
    const slab = new THREE.Mesh(paverGeo, cobbleMat);
    slab.position.set(pt.x, 0.04, pt.z);
    slab.receiveShadow = true;
    root.add(slab);
  }

  const nightLampHaloMats: THREE.SpriteMaterial[] = [];
  const nightLampHaloSprites: THREE.Sprite[] = [];
  const nightGroundPoolMats: THREE.MeshBasicMaterial[] = [];

  const bollardPoleGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.15, 6);
  const bollardLampGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const bollardCapGeo = new THREE.ConeGeometry(0.24, 0.16, 6);
  const bollardPoolGeo = new THREE.PlaneGeometry(3.4, 3.4);
  for (const t of [0.34, 0.62, 0.88]) {
    const pt = promenadeCurve.getPoint(t);
    const tan = promenadeCurve.getTangent(t);
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    for (const side of [-1, 1]) {
      const lx = pt.x + perp.x * side * 2.15;
      const lz = pt.z + perp.z * side * 2.15;
      const pole = new THREE.Mesh(bollardPoleGeo, whiteBenchTrimMat);
      pole.position.set(lx, 0.575, lz);
      root.add(pole);
      const lamp = new THREE.Mesh(bollardLampGeo, lampBulbMat);
      lamp.position.set(lx, 1.25, lz);
      root.add(lamp);
      const cap = new THREE.Mesh(bollardCapGeo, whiteBenchMat);
      cap.position.set(lx, 1.44, lz);
      root.add(cap);

      const hMat = new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: 0xffcf6a,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(hMat);
      halo.position.set(lx, 1.25, lz);
      halo.scale.set(1.4, 1.4, 1);
      root.add(halo);
      nightLampHaloMats.push(hMat);
      nightLampHaloSprites.push(halo);

      const pMat = new THREE.MeshBasicMaterial({
        map: textures.glowSprite,
        color: 0xffca63,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pool = new THREE.Mesh(bollardPoolGeo, pMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lx, 0.055, lz);
      root.add(pool);
      nightGroundPoolMats.push(pMat);
    }
  }

  // --- 2. Main Đài Đức Mẹ Sanctuary Group ---
  const shrine = new THREE.Group();
  shrine.position.copy(LA_VANG_POS);
  shrine.rotation.y = LA_VANG_YAW;
  root.add(shrine);

  // Wide Ceremonial Marble-Travertine Esplanade (R = 9.4m centered at local (0, 0, 1.8))
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(9.4, 9.7, 0.12, isMobile ? 28 : 48),
    travertineMat
  );
  plazaBase.position.set(0, 0.06, 1.8);
  plazaBase.receiveShadow = true;
  shrine.add(plazaBase);

  const innerMedallion = new THREE.Mesh(
    new THREE.CylinderGeometry(5.8, 5.9, 0.135, isMobile ? 24 : 40),
    new THREE.MeshStandardMaterial({
      color: 0xefece6,
      map: textures.stoneAlbedo,
      roughness: 0.44,
    })
  );
  innerMedallion.position.set(0, 0.0675, 1.8);
  innerMedallion.receiveShadow = true;
  shrine.add(innerMedallion);

  // Subtle White Marble Central Aisle Carpet leading cleanly between the curved white stone benches
  const aisleRunner = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.025, 8.2),
    whiteMarbleMat
  );
  aisleRunner.position.set(0, 0.132, 4.35);
  aisleRunner.receiveShadow = true;
  shrine.add(aisleRunner);

  for (const ax of [-1.09, 1.09]) {
    const aisleEdge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.028, 8.2), goldMat);
    aisleEdge.position.set(ax, 0.134, 4.35);
    shrine.add(aisleEdge);
  }

  const plazaGoldRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(9.05, 0.05, 8, isMobile ? 32 : 56),
    goldMat
  );
  plazaGoldRingOuter.rotation.x = Math.PI / 2;
  plazaGoldRingOuter.position.set(0, 0.132, 1.8);
  shrine.add(plazaGoldRingOuter);

  // --- 3. GRAND NEOCLASSICAL ĐÀI ĐỨC MẸ MONUMENT (Exact Reference Architecture) ---
  const monument = new THREE.Group();
  monument.position.set(0, 0.12, -2.55);
  shrine.add(monument);

  // 3A. 4 Wide Angled Ceremonial Speckled-Marble Steps (Exact trapezoidal chamfered profile)
  const buildAngledStep = (
    halfW: number,
    frontZ: number,
    backZ: number,
    wingFrontZ: number,
    wingStartX: number,
    height: number,
    yBottom: number
  ) => {
    const sh = new THREE.Shape();
    sh.moveTo(-halfW, backZ);
    sh.lineTo(halfW, backZ);
    sh.lineTo(halfW, wingFrontZ);
    sh.lineTo(wingStartX, frontZ);
    sh.lineTo(-wingStartX, frontZ);
    sh.lineTo(-halfW, wingFrontZ);
    sh.closePath();

    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: height,
      bevelEnabled: false,
    });
    // ExtrudeGeometry builds in XY and extrudes along +Z; rotate so XY -> XZ with +Y upward
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, speckledMarbleMat);
    mesh.position.y = yBottom;
    mesh.receiveShadow = true;
    mesh.castShadow = !isMobile;
    return mesh;
  };

  // Note: after rotateX(-PI/2), shape Y maps to -Z, so negative shape Y = forward (+Z)!
  const stepCount = 4;
  const stepH = 0.15;
  for (let s = 0; s < stepCount; s++) {
    const inset = s * 0.24;
    const stepMesh = buildAngledStep(
      6.45 - inset * 0.72,
      -(2.35 - inset),
      1.35,
      -(1.62 - inset * 0.78),
      3.85 - inset * 0.5,
      stepH,
      s * stepH
    );
    monument.add(stepMesh);
  }
  const deckY = stepCount * stepH; // 0.60m local above esplanade (0.72m world)

  // Outer Corner Speckled-Marble Rectangular Planter Boxes (far left & far right on top terrace)
  for (const side of [-1, 1]) {
    const planter = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.56, 0.92),
      speckledMarbleMat
    );
    planter.position.set(side * 5.75, deckY + 0.28, 0.42);
    planter.receiveShadow = true;
    monument.add(planter);

    const planterRim = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.08, 1.0),
      whiteMarbleMat
    );
    planterRim.position.set(side * 5.75, deckY + 0.58, 0.42);
    monument.add(planterRim);
  }

  // 3B. Solid Monumental Back Structural Wall & Side Wings (360° solid classical architecture)
  // Center Pavilion Core Back Wall
  const centerCore = new THREE.Mesh(
    new THREE.BoxGeometry(4.5, 6.2, 1.35),
    whitePlasterMat
  );
  centerCore.position.set(0, deckY + 3.1, -0.58);
  centerCore.castShadow = !isMobile;
  centerCore.receiveShadow = true;
  monument.add(centerCore);

  // Left & Right Side Wing Main Bodies
  for (const side of [-1, 1]) {
    const wingBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.25, 5.15, 1.18),
      whitePlasterMat
    );
    wingBody.position.set(side * 3.72, deckY + 2.575, -0.45);
    wingBody.castShadow = !isMobile;
    wingBody.receiveShadow = true;
    monument.add(wingBody);

    // Wing Lower Plinth Kick-Base
    const wingBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.42, 0.28, 1.38),
      whiteSoftShadeMat
    );
    wingBase.position.set(side * 3.72, deckY + 0.14, -0.42);
    monument.add(wingBase);
  }

  // 3C. Central Statue Niche: Veined Taupe Marble Backdrop + Horizontally Rusticated Side Piers
  const nicheBackdrop = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 3.85, 0.12),
    veinedBackdropMat
  );
  nicheBackdrop.position.set(0, deckY + 1.92, 0.08);
  nicheBackdrop.receiveShadow = true;
  monument.add(nicheBackdrop);

  // Horizontally Rusticated Alternating Beige/White Stone Bands flanking the Central Niche
  for (const side of [-1, 1]) {
    const pierBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 3.85, 0.42),
      whitePlasterMat
    );
    pierBack.position.set(side * 1.24, deckY + 1.92, 0.22);
    monument.add(pierBack);

    // 7 alternating horizontal rusticated beige stone bands (exact architectural detail from photo!)
    for (let b = 0; b < 7; b++) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 0.24, 0.46),
        beigeRusticBandMat
      );
      band.position.set(side * 1.24, deckY + 0.36 + b * 0.52, 0.23);
      monument.add(band);
    }
  }

  // 3D. Radiant Backlit Sunburst Shell Dome + Curved Inscription Arch ("XIN MẸ BAN BÌNH AN...")
  const archCenterY = deckY + 3.78;
  const innerArchR = 1.62;

  // Semicircular golden glowing dome backing
  const sunburstBack = new THREE.Mesh(
    new THREE.CircleGeometry(innerArchR, 28, 0, Math.PI),
    sunburstBackMat
  );
  sunburstBack.position.set(0, archCenterY, 0.15);
  monument.add(sunburstBack);

  // 25 Sculpted 3D Radiating Sunburst Fluted Ribs fanning from the center medallion!
  const rayCount = isMobile ? 19 : 25;
  const rayGeo = new THREE.BoxGeometry(0.055, innerArchR * 0.94, 0.18);
  for (let i = 0; i < rayCount; i++) {
    const a = 0.06 + (i / (rayCount - 1)) * (Math.PI - 0.12);
    const ray = new THREE.Mesh(rayGeo, whiteSoftShadeMat);
    const midR = innerArchR * 0.50;
    ray.position.set(Math.cos(a) * midR, archCenterY + Math.sin(a) * midR, 0.24);
    ray.rotation.z = a - Math.PI / 2;
    monument.add(ray);
  }

  // Sculpted central sunburst keystone shell hub
  const hubHalf = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 0.26, 14, 1, false, 0, Math.PI),
    whiteMarbleMat
  );
  hubHalf.rotation.x = Math.PI / 2;
  hubHalf.rotation.z = Math.PI / 2;
  hubHalf.position.set(0, archCenterY + 0.04, 0.24);
  monument.add(hubHalf);

  // Raised White Inscription Arch Band + Crisp Curved Vietnamese Lettering
  const archBandOuterR = 2.02;
  const archBandMesh = new THREE.Mesh(
    new THREE.RingGeometry(innerArchR - 0.02, archBandOuterR, 36, 1, 0, Math.PI),
    whiteMarbleMat
  );
  archBandMesh.position.set(0, archCenterY, 0.46);
  monument.add(archBandMesh);

  // Thick extruded depth rim behind the inscription arch
  const archExtrudeRim = new THREE.Mesh(
    new THREE.TorusGeometry(innerArchR, 0.11, 8, 30, Math.PI),
    whitePlasterMat
  );
  archExtrudeRim.position.set(0, archCenterY, 0.38);
  monument.add(archExtrudeRim);

  const archOuterMolding = new THREE.Mesh(
    new THREE.TorusGeometry(archBandOuterR, 0.085, 8, 32, Math.PI),
    goldMat
  );
  archOuterMolding.position.set(0, archCenterY, 0.48);
  monument.add(archOuterMolding);

  // Curved inscription canvas overlay (polygonOffset prevents Z-fighting)
  const inscriptionMat = new THREE.MeshBasicMaterial({
    map: inscriptionTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const inscriptionPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(archBandOuterR * 2.04, archBandOuterR * 2.04),
    inscriptionMat
  );
  inscriptionPlane.position.set(0, archCenterY, 0.485);
  monument.add(inscriptionPlane);

  // 3E. Grand Stepped Outer Crown Arch & Tympanum Blind Romanesque Arcade
  const crownArchY = deckY + 5.15;
  const crownOuterR = 2.68;

  // Solid semicircular white tympanum wall filling the grand upper arch
  const tympanumShape = new THREE.Shape();
  tympanumShape.absarc(0, 0, crownOuterR, 0, Math.PI, false);
  tympanumShape.lineTo(-crownOuterR, -0.3);
  tympanumShape.lineTo(crownOuterR, -0.3);
  tympanumShape.closePath();

  const tympanumGeo = new THREE.ExtrudeGeometry(tympanumShape, {
    depth: 1.05,
    bevelEnabled: false,
  });
  const tympanumMesh = new THREE.Mesh(tympanumGeo, whitePlasterMat);
  tympanumMesh.position.set(0, crownArchY, -0.82);
  tympanumMesh.castShadow = !isMobile;
  monument.add(tympanumMesh);

  // Multi-stepped classical architrave crown moldings framing the grand outer arch
  for (const [rad, tube, zOff, mat] of [
    [crownOuterR - 0.16, 0.085, 0.28, whiteSoftShadeMat],
    [crownOuterR + 0.02, 0.125, 0.34, whiteMarbleMat],
    [crownOuterR + 0.22, 0.14, 0.40, whitePlasterMat],
  ] as [number, number, number, THREE.Material][]) {
    const molding = new THREE.Mesh(
      new THREE.TorusGeometry(rad, tube, 8, 36, Math.PI),
      mat
    );
    molding.position.set(0, crownArchY, zOff);
    monument.add(molding);
  }

  // Dentil ornament blocks tracing the grand crown arch curve
  const dentilGeo = new THREE.BoxGeometry(0.11, 0.14, 0.18);
  const dentilCount = isMobile ? 19 : 27;
  for (let d = 0; d < dentilCount; d++) {
    const a = 0.08 + (d / (dentilCount - 1)) * (Math.PI - 0.16);
    const dent = new THREE.Mesh(dentilGeo, whiteMarbleMat);
    const dr = crownOuterR + 0.12;
    dent.position.set(Math.cos(a) * dr, crownArchY + Math.sin(a) * dr, 0.36);
    dent.rotation.z = a - Math.PI / 2;
    monument.add(dent);
  }

  // 7-Arch Miniature Blind Romanesque Arcade crowning the Tympanum
  const tympArcade = buildBlindArcadeRow(7, 0.46, 0.85, whiteMarbleMat, whiteRecessMat);
  tympArcade.position.set(0, crownArchY + 0.72, 0.26);
  monument.add(tympArcade);

  // Flanking classical scroll brackets at the springing points of the grand arch
  for (const side of [-1, 1]) {
    const springCornice = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.22, 0.78),
      whiteMarbleMat
    );
    springCornice.position.set(side * 2.75, crownArchY + 0.02, 0.14);
    monument.add(springCornice);

    const scroll = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.48, 5, 8),
      whiteSoftShadeMat
    );
    scroll.position.set(side * 2.22, crownArchY - 0.62, 0.34);
    scroll.rotation.z = side * 0.22;
    monument.add(scroll);
  }

  // 3F. Stepped Apex Pedestal & Sculpted Pure White Trefoil Cross (Thánh Giá Trắng Ba Lá)
  const apexY = crownArchY + crownOuterR + 0.22; // ~8.05m above deck
  const crossPed1 = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.24, 0.78), whiteMarbleMat);
  crossPed1.position.set(0, apexY + 0.08, 0.02);
  monument.add(crossPed1);
  const crossPed2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 0.62), whitePlasterMat);
  crossPed2.position.set(0, apexY + 0.42, 0.02);
  monument.add(crossPed2);
  const crossPed3 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.48), whiteMarbleMat);
  crossPed3.position.set(0, apexY + 0.72, 0.02);
  monument.add(crossPed3);

  // Subtle golden uplight glowing right at the foot of the white cross (like the photo!)
  const crossUplightStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.06, 0.14),
    warmCoveGlowMat
  );
  crossUplightStrip.position.set(0, apexY + 0.82, 0.26);
  monument.add(crossUplightStrip);

  const crossBaseY = apexY + 0.84;
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.32, 0.18), whiteMarbleMat);
  crossV.position.set(0, crossBaseY + 0.66, 0.02);
  monument.add(crossV);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.21, 0.18), whiteMarbleMat);
  crossH.position.set(0, crossBaseY + 0.94, 0.02);
  monument.add(crossH);

  // Subtle gilded inlay bars accenting the cream-marble Trefoil Cross
  const crossGoldInlayV = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.16, 0.205), goldMat);
  crossGoldInlayV.position.set(0, crossBaseY + 0.68, 0.02);
  monument.add(crossGoldInlayV);
  const crossGoldInlayH = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.075, 0.205), goldMat);
  crossGoldInlayH.position.set(0, crossBaseY + 0.94, 0.02);
  monument.add(crossGoldInlayH);

  // Sculpted trefoil / budded tips on Top, Left, and Right arms of the Cross
  const budGeo = new THREE.SphereGeometry(0.095, 8, 8);
  const budCoords: [number, number][] = [
    [0, crossBaseY + 1.38],
    [-0.08, crossBaseY + 1.30],
    [0.08, crossBaseY + 1.30],
    [-0.48, crossBaseY + 0.94],
    [-0.41, crossBaseY + 1.02],
    [-0.41, crossBaseY + 0.86],
    [0.48, crossBaseY + 0.94],
    [0.41, crossBaseY + 1.02],
    [0.41, crossBaseY + 0.86],
  ];
  for (const [bx, by] of budCoords) {
    const bud = new THREE.Mesh(budGeo, whiteMarbleMat);
    bud.position.set(bx, by, 0.02);
    monument.add(bud);
  }

  const crossHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xfff0c2,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  crossHalo.position.set(0, crossBaseY + 0.72, 0.12);
  crossHalo.scale.set(2.8, 2.8, 1);
  monument.add(crossHalo);

  // 3G. Twin Paired Fluted Corinthian Columns (Center Flanks) & Outer Corner Columns
  const colHeight = 3.55;
  const colSpecs: { x: number; z: number; r: number }[] = [
    // Left pair flanking central arch
    { x: -1.96, z: 0.56, r: 0.195 },
    { x: -2.62, z: 0.56, r: 0.195 },
    // Right pair flanking central arch
    { x: 1.96, z: 0.56, r: 0.195 },
    { x: 2.62, z: 0.56, r: 0.195 },
    // Far outer corner Corinthian columns
    { x: -5.06, z: 0.36, r: 0.205 },
    { x: 5.06, z: 0.36, r: 0.205 },
  ];

  // Shared projecting pedestals & entablatures for the paired inner columns
  for (const side of [-1, 1]) {
    // Stepped lower pedestal supporting each pair of Corinthian columns
    const pairPedBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.24, 0.98),
      speckledMarbleMat
    );
    pairPedBase.position.set(side * 2.29, deckY + 0.12, 0.52);
    monument.add(pairPedBase);

    const pairPedBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.36, 0.88),
      whiteMarbleMat
    );
    pairPedBody.position.set(side * 2.29, deckY + 0.42, 0.52);
    monument.add(pairPedBody);

    // Ornate projecting entablature cornice crowning each paired column pier
    const entabY = deckY + 0.60 + colHeight;
    const frieze = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.46, 0.96),
      whitePlasterMat
    );
    frieze.position.set(side * 2.29, entabY + 0.23, 0.52);
    monument.add(frieze);

    // Sculpted gilded shell medallion centered on frieze
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      goldMat
    );
    shell.rotation.x = Math.PI / 2;
    shell.position.set(side * 2.29, entabY + 0.23, 0.99);
    monument.add(shell);

    const corniceTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.74, 0.22, 1.16),
      whiteMarbleMat
    );
    corniceTop.position.set(side * 2.29, entabY + 0.56, 0.56);
    monument.add(corniceTop);

    // Warm architectural LED uplight under the entablature overhang
    const coveLight = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.045, 0.08),
      warmCoveGlowMat
    );
    coveLight.position.set(side * 2.29, entabY + 0.46, 1.02);
    monument.add(coveLight);

    // Far-outer column base & crowning entablature supporting the rooftop white angel!
    const outerBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.60, 0.92),
      whiteMarbleMat
    );
    outerBase.position.set(side * 5.06, deckY + 0.30, 0.34);
    monument.add(outerBase);

    const outerEntab = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.48, 1.08),
      whitePlasterMat
    );
    outerEntab.position.set(side * 5.06, entabY + 0.24, 0.34);
    monument.add(outerEntab);

    const outerCornice = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.22, 1.24),
      whiteMarbleMat
    );
    outerCornice.position.set(side * 5.06, entabY + 0.58, 0.36);
    monument.add(outerCornice);
  }

  colSpecs.forEach((cs) => {
    const col = buildCorinthianColumn(colHeight, cs.r, whiteMarbleMat, whiteSoftShadeMat, isMobile);
    col.position.set(cs.x, deckY + 0.60, cs.z);
    monument.add(col);
  });

  // 3H. Left & Right Side Wings: Arched Guardian Angel Relief Niches + Upper Blind Arcade + Rooftop Angels
  const wingEntabY = deckY + 0.60 + colHeight; // 4.75m
  for (const side of [-1, 1]) {
    const wingX = side * 3.84;

    // Arched recessed Guardian Angel Relief Plaque (framed by crisp white neoclassical arch)
    const reliefTex = side < 0 ? angelLeftTex : angelRightTex;
    const reliefMat = new THREE.MeshStandardMaterial({
      map: reliefTex,
      roughness: 0.42,
      metalness: 0.14,
    });
    const reliefRect = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 2.35), reliefMat);
    reliefRect.position.set(wingX, deckY + 1.85, 0.16);
    monument.add(reliefRect);

    // Semicircular arch top framing the niche
    const nicheArchFrame = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.085, 8, 22, Math.PI),
      whiteMarbleMat
    );
    nicheArchFrame.position.set(wingX, deckY + 3.02, 0.18);
    monument.add(nicheArchFrame);

    const nicheArchFill = new THREE.Mesh(
      new THREE.CircleGeometry(0.72, 20, 0, Math.PI),
      celestialNicheArchMat
    );
    nicheArchFill.position.set(wingX, deckY + 3.02, 0.155);
    monument.add(nicheArchFill);

    // Vertical white pilaster frames flanking the niche
    for (const dx of [-0.75, 0.75]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.38, 0.18), whiteMarbleMat);
      jamb.position.set(wingX + dx, deckY + 1.85, 0.18);
      monument.add(jamb);
    }

    // Subtle niche bottom sill & warm LED uplight bar
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.14, 0.28), whiteMarbleMat);
    sill.position.set(wingX, deckY + 0.62, 0.22);
    monument.add(sill);

    const nicheGlow = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.045, 0.06), warmCoveGlowMat);
    nicheGlow.position.set(wingX, deckY + 0.71, 0.24);
    monument.add(nicheGlow);

    // Horizontal Wing Main Cornice Ledge
    const wingCornice = new THREE.Mesh(
      new THREE.BoxGeometry(3.25, 0.24, 0.92),
      whiteMarbleMat
    );
    wingCornice.position.set(wingX, wingEntabY + 0.32, 0.12);
    monument.add(wingCornice);

    // Attic Story with 6-Arch Blind Romanesque Miniature Arcade + Warm Uplight Cove
    const atticBack = new THREE.Mesh(
      new THREE.BoxGeometry(3.38, 1.18, 0.88),
      whitePlasterMat
    );
    atticBack.position.set(wingX, wingEntabY + 1.02, -0.22);
    monument.add(atticBack);

    const wingArcade = buildBlindArcadeRow(6, 0.42, 0.56, whiteMarbleMat, whiteRecessMat);
    wingArcade.position.set(wingX, wingEntabY + 0.56, 0.24);
    monument.add(wingArcade);

    const atticGlow = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.04, 0.06), warmCoveGlowMat);
    atticGlow.position.set(wingX, wingEntabY + 0.52, 0.28);
    monument.add(atticGlow);

    // Top Roofline Cornice Parapet over Side Wing
    const wingRoofCap = new THREE.Mesh(
      new THREE.BoxGeometry(3.65, 0.24, 1.12),
      whiteMarbleMat
    );
    wingRoofCap.position.set(wingX, wingEntabY + 1.66, -0.14);
    monument.add(wingRoofCap);

    // Outer Rooftop Pedestal & 3D Sculpted White Marble Standing Guardian Angel!
    const angelPed = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.34, 1.12),
      whiteMarbleMat
    );
    angelPed.position.set(side * 5.06, wingEntabY + 1.72, 0.18);
    monument.add(angelPed);

    const rooftopAngel = buildRooftopWhiteAngel(whiteMarbleMat, whiteSoftShadeMat, isMobile);
    rooftopAngel.position.set(side * 5.06, wingEntabY + 1.88, 0.18);
    rooftopAngel.rotation.y = -side * 0.14;
    monument.add(rooftopAngel);
  }

  // 3I. Centerpiece Sculpted White Marble Pedestal & Statue of Our Lady (Đức Mẹ)
  const maryPed = new THREE.Group();
  maryPed.position.set(0, deckY, 0.56);
  monument.add(maryPed);

  const mpBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.92), whiteSoftShadeMat);
  mpBase.position.y = 0.11;
  maryPed.add(mpBase);

  const mpShaft = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.86, 0.68), whiteMarbleMat);
  mpShaft.position.y = 0.65;
  mpShaft.castShadow = !isMobile;
  maryPed.add(mpShaft);

  // Recessed ornamental panel on front of Mary's pedestal
  const mpPanel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.04), whiteRecessMat);
  mpPanel.position.set(0, 0.65, 0.34);
  maryPed.add(mpPanel);

  const mpCap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.18, 0.88), whiteMarbleMat);
  mpCap.position.y = 1.16;
  maryPed.add(mpCap);

  const virginMary = buildWhiteMarbleVirginMary(
    whiteMarbleMat,
    whiteSoftShadeMat,
    marianBlueMat,
    goldMat,
    isMobile
  );
  virginMary.position.set(0, 1.25, 0);
  virginMary.scale.setScalar(1.08);
  maryPed.add(virginMary);

  // Luminous soft golden-white aura behind Our Lady
  const shrineHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xfff0be,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shrineHalo = new THREE.Sprite(shrineHaloMat);
  shrineHalo.position.set(0, deckY + 2.95, 0.36);
  shrineHalo.scale.set(4.6, 4.6, 1);
  monument.add(shrineHalo);

  // Primary Warm Sanctuary Light Illuminating Our Lady, Sunburst Dome & Curved White Benches
  const shrineKeyLight = new THREE.PointLight(0xffe1a0, 12.0, 32, 1.28);
  shrineKeyLight.position.set(0, deckY + 4.2, 2.9);
  monument.add(shrineKeyLight);

  // Extra courtyard front-bench warm golden light illuminating all 10 curved benches brightly at night
  const shrinePlazaLamp = new THREE.PointLight(0xffcf78, 2.0, 24, 1.32);
  shrinePlazaLamp.position.set(0, 3.85, 5.1);
  shrine.add(shrinePlazaLamp);

  let maryAccentLight: THREE.PointLight | null = null;
  if (!isMobile) {
    maryAccentLight = new THREE.PointLight(0xfff4d6, 5.2, 12, 1.5);
    maryAccentLight.position.set(0, deckY + 2.2, 1.65);
    monument.add(maryAccentLight);
  }

  // --- 4. SIX CLASSICAL WHITE MARBLE URNS + ABUNDANT MULTICOLORED FLOWERS AT OUR LADY'S FEET ---
  const urnPositions: [number, number, number][] = [
    [-0.92, deckY, 1.06],
    [0.92, deckY, 1.06],
    [-2.42, deckY, 1.12],
    [2.42, deckY, 1.12],
    [-3.88, deckY, 0.92],
    [3.88, deckY, 0.92],
  ];
  urnPositions.forEach(([ux, uy, uz]) => {
    const urn = buildClassicalMarbleUrn(whiteMarbleMat, isMobile);
    urn.position.set(ux, uy, uz);
    monument.add(urn);
  });

  // High-efficiency InstancedMesh Multi-Colored Flower Sanctuary (420+ vibrant blooms + 240+ lush leaves!)
  interface FlowerSpot {
    x: number;
    y: number;
    z: number;
    scale: number;
    colorHex: number;
  }
  interface LeafSpot {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    colorHex: number;
  }

  const vibrantFlowerPalette = [
    0xe11d48, // Ruby Crimson Rose
    0xec4899, // Vibrant Magenta Pink
    0xf472b6, // Pastel Rose Pink
    0xfacc15, // Sunny Golden Yellow
    0xfb923c, // Warm Marigold Orange
    0xa855f7, // Royal Lavender Purple
    0x38bdf8, // Heavenly Hydrangea Blue
    0xffffff, // Pure Marian White Lily
    0xf43f5e, // Coral Rose
    0xfde047, // Lemon Buttercup
  ];
  const leafPalette = [0x15803d, 0x166534, 0x22c55e, 0x1e6b3a];

  const flowerSpots: FlowerSpot[] = [];
  const leafSpots: LeafSpot[] = [];

  const addFlowerCluster = (
    cx: number,
    cy: number,
    cz: number,
    radiusX: number,
    radiusZ: number,
    heightSpread: number,
    bloomCount: number,
    leafCount: number,
    seedOffset: number
  ) => {
    for (let i = 0; i < leafCount; i++) {
      const s1 = Math.sin((seedOffset + i) * 19.31) * 0.5 + 0.5;
      const s2 = Math.cos((seedOffset + i) * 43.17) * 0.5 + 0.5;
      const ang = (i / Math.max(1, leafCount)) * Math.PI * 2 + s1 * 0.6;
      const dist = Math.sqrt(s2);
      leafSpots.push({
        x: cx + Math.cos(ang) * radiusX * dist,
        y: cy + s1 * heightSpread * 0.62,
        z: cz + Math.sin(ang) * radiusZ * dist,
        sx: 0.16 + s1 * 0.11,
        sy: 0.12 + s2 * 0.08,
        sz: 0.16 + s2 * 0.11,
        colorHex: leafPalette[(i + seedOffset) % leafPalette.length],
      });
    }
    for (let i = 0; i < bloomCount; i++) {
      const s1 = Math.sin((seedOffset + i) * 27.91 + 1.3) * 0.5 + 0.5;
      const s2 = Math.cos((seedOffset + i) * 61.73 + 2.7) * 0.5 + 0.5;
      const s3 = Math.sin((seedOffset + i) * 11.47 + 4.1) * 0.5 + 0.5;
      const ang = (i / Math.max(1, bloomCount)) * Math.PI * 2 + s1 * 0.9;
      const dist = 0.15 + Math.sqrt(s2) * 0.92;
      flowerSpots.push({
        x: cx + Math.cos(ang) * radiusX * dist,
        y: cy + 0.08 + s3 * heightSpread,
        z: cz + Math.sin(ang) * radiusZ * dist,
        scale: 0.072 + s1 * 0.055,
        colorHex: vibrantFlowerPalette[(i * 3 + seedOffset) % vibrantFlowerPalette.length],
      });
    }
  };

  // A. EXTRA-LUSH TIERED MULTICOLORED FLOWER GARDEN RIGHT AT OUR LADY'S FEET!
  // Wrapping closely around her white marble pedestal in 2 lush floral tiers (front & sides)
  const feetArcPts = isMobile ? 11 : 15;
  for (let i = 0; i < feetArcPts; i++) {
    const a = -Math.PI * 0.62 + (i / (feetArcPts - 1)) * (Math.PI * 1.24);
    // Inner higher flower garland hugging the pedestal base
    const rInner = 0.68;
    addFlowerCluster(
      Math.sin(a) * rInner,
      deckY + 0.18,
      0.56 + Math.cos(a) * rInner,
      0.24,
      0.22,
      0.28,
      isMobile ? 9 : 13,
      isMobile ? 5 : 7,
      100 + i * 17
    );
    // Outer sweeping colorful flower carpet directly below Our Lady's feet
    const rOuter = 1.22;
    addFlowerCluster(
      Math.sin(a) * rOuter,
      deckY + 0.03,
      0.58 + Math.cos(a) * rOuter * 0.85,
      0.32,
      0.26,
      0.22,
      isMobile ? 8 : 11,
      isMobile ? 4 : 6,
      300 + i * 23
    );
  }

  // Front floral cascade right along the upper sanctuary edge below Mary (still leaving room to admire her)
  for (const fx of [-1.55, -0.52, 0, 0.52, 1.55]) {
    addFlowerCluster(
      fx,
      deckY - 0.12,
      1.68,
      0.36,
      0.24,
      0.20,
      isMobile ? 7 : 10,
      4,
      500 + Math.round((fx + 2) * 19)
    );
  }

  // B. Overflowing Multicolored Bouquets inside all 6 Classical White Marble Urns
  urnPositions.forEach(([ux, uy, uz], idx) => {
    addFlowerCluster(
      ux,
      uy + 0.56,
      uz,
      0.28,
      0.28,
      0.26,
      isMobile ? 12 : 16,
      isMobile ? 6 : 9,
      700 + idx * 31
    );
  });

  // C. Overflowing Colorful Flower Beds in both Outer Corner Marble Planter Boxes
  for (const side of [-1, 1]) {
    addFlowerCluster(
      side * 5.75,
      deckY + 0.60,
      0.42,
      0.56,
      0.42,
      0.28,
      isMobile ? 18 : 26,
      isMobile ? 10 : 14,
      900 + (side > 0 ? 50 : 0)
    );
    // Cascading vibrant flower border along the foot of the outer steps (leaving center aisle 100% open!)
    for (let k = 0; k < 4; k++) {
      const bx = side * (1.85 + k * 1.15);
      const bz = 2.25 - k * 0.18;
      addFlowerCluster(
        bx,
        0.04,
        bz,
        0.48,
        0.34,
        0.24,
        isMobile ? 10 : 14,
        isMobile ? 5 : 8,
        1100 + k * 29 + (side > 0 ? 200 : 0)
      );
    }
  }

  // Build InstancedMesh for emerald/forest foliage cushions
  const leafGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    flatShading: true,
  });
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafSpots.length);
  const fDummy = new THREE.Object3D();
  const fColor = new THREE.Color();
  for (let i = 0; i < leafSpots.length; i++) {
    const ls = leafSpots[i];
    fDummy.position.set(ls.x, ls.y, ls.z);
    fDummy.rotation.set(i * 0.37, i * 0.83, i * 0.21);
    fDummy.scale.set(ls.sx, ls.sy, ls.sz);
    fDummy.updateMatrix();
    leafInst.setMatrixAt(i, fDummy.matrix);
    fColor.setHex(ls.colorHex);
    leafInst.setColorAt(i, fColor);
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  leafInst.computeBoundingSphere();
  monument.add(leafInst);

  // Build InstancedMesh for vibrant multicolored rose/hydrangea/marigold flower heads
  const bloomGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const bloomMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.02,
    emissive: 0x221614,
    emissiveIntensity: 0.24,
  });
  const bloomInst = new THREE.InstancedMesh(bloomGeo, bloomMat, flowerSpots.length);
  for (let i = 0; i < flowerSpots.length; i++) {
    const fs = flowerSpots[i];
    fDummy.position.set(fs.x, fs.y, fs.z);
    fDummy.rotation.set(i * 0.51, i * 1.13, i * 0.29);
    fDummy.scale.set(fs.scale, fs.scale * 0.84, fs.scale);
    fDummy.updateMatrix();
    bloomInst.setMatrixAt(i, fDummy.matrix);
    fColor.setHex(fs.colorHex);
    bloomInst.setColorAt(i, fColor);
  }
  bloomInst.instanceMatrix.needsUpdate = true;
  if (bloomInst.instanceColor) bloomInst.instanceColor.needsUpdate = true;
  bloomInst.computeBoundingSphere();
  monument.add(bloomInst);

  // Twin Symmetrical Votive Candle Racks Flanking the Bottom Steps (Keeping Center Aisle 100% Clear!)
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.55 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffdf7a });
  const candleFlames: THREE.Mesh[] = [];
  const clickableCandles: THREE.Mesh[] = [];
  const candleBodyGeo = new THREE.CylinderGeometry(0.028, 0.03, 0.16, 6);
  const candleFlameGeo = new THREE.ConeGeometry(0.022, 0.075, 5);
  const candleHitGeo = new THREE.BoxGeometry(1.78, 1.38, 0.92);
  const candleHitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rackIronMat = new THREE.MeshStandardMaterial({
    color: 0x3a2e25,
    roughness: 0.42,
    metalness: 0.78,
  });

  for (const side of [-1, 1]) {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(side * 2.15, 0.0, 2.75);
    rackGroup.rotation.y = -side * 0.18;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 0.30), rackIronMat);
    tray.position.y = 0.56;
    rackGroup.add(tray);
    for (const lx of [-0.56, 0.56]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.56, 6), bronzeGoldMat);
      leg.position.set(lx, 0.28, 0);
      rackGroup.add(leg);
    }
    const perRack = isMobile ? 5 : 7;
    for (let c = 0; c < perRack; c++) {
      const cx = -0.54 + (c / (perRack - 1)) * 1.08;
      const body = new THREE.Mesh(candleBodyGeo, waxMat);
      body.scale.y = 0.78 + (c % 3) * 0.2;
      body.position.set(cx, 0.67, 0);
      rackGroup.add(body);
      const fl = new THREE.Mesh(candleFlameGeo, flameMat);
      fl.position.set(cx, 0.78 + (c % 3) * 0.02, 0);
      rackGroup.add(fl);
      candleFlames.push(fl);
    }
    // Subtle warm candlelight aura over the rack
    const candleGlowMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffc864,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const candleGlow = new THREE.Sprite(candleGlowMat);
    candleGlow.position.set(0, 0.86, 0);
    candleGlow.scale.set(1.65, 0.95, 1);
    rackGroup.add(candleGlow);

    // Generous invisible raycast proxy so tapping/clicking the candles opens the community prayer list
    const hitMesh = new THREE.Mesh(candleHitGeo, candleHitMat);
    hitMesh.position.set(0, 0.68, 0);
    hitMesh.userData = { isLaVangCandleRack: true };
    rackGroup.add(hitMesh);
    clickableCandles.push(hitMesh);

    monument.add(rackGroup);
  }

  // --- 5. Flanking 3-Globe Golden Lamp Posts & Lush Green Backdrop Trees (Exact Reference Framing) ---
  for (const side of [-1, 1]) {
    const lamp = buildVintageThreeGlobeLamp(
      bronzeGoldMat,
      lampBulbMat,
      textures.glowSprite,
      nightLampHaloMats,
      nightLampHaloSprites,
      nightGroundPoolMats
    );
    lamp.position.set(side * 7.25, 0.12, -1.75);
    shrine.add(lamp);

    // Conical trimmed ornamental evergreen cypress shrub beside each lamppost (just like the photo!)
    const shrub = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.65, 9),
      new THREE.MeshStandardMaterial({ color: 0x2d5e2e, roughness: 0.85, flatShading: true })
    );
    shrub.position.set(side * 6.55, 0.94, -2.05);
    shrine.add(shrub);
  }

  // Lush leafy trees framing the rear-left and rear-right flanks behind the white monument
  const leftTree = buildLushSanctuaryTree(1.08, isMobile);
  leftTree.position.set(-6.9, 0, -4.6);
  shrine.add(leftTree);

  const rightTree1 = buildLushSanctuaryTree(1.22, isMobile);
  rightTree1.position.set(6.4, 0, -4.9);
  shrine.add(rightTree1);

  const rightTree2 = buildLushSanctuaryTree(0.96, isMobile);
  rightTree2.position.set(8.2, 0, -3.2);
  shrine.add(rightTree2);

  // --- 6. Peaceful White Doves Circling High Above Đài Đức Mẹ ---
  interface DoveHandle {
    root: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    radius: number;
    height: number;
    speed: number;
    phase: number;
  }
  const doves: DoveHandle[] = [];
  const doveMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const doveBodyGeo = new THREE.CapsuleGeometry(0.065, 0.16, 4, 6);
  doveBodyGeo.rotateX(Math.PI / 2);
  const doveWingGeo = new THREE.BoxGeometry(0.28, 0.02, 0.12);
  const doveCount = isMobile ? 3 : 4;
  for (let i = 0; i < doveCount; i++) {
    const dRoot = new THREE.Group();
    dRoot.add(new THREE.Mesh(doveBodyGeo, doveMat));
    const lw = new THREE.Mesh(doveWingGeo, doveMat);
    lw.position.set(-0.14, 0.02, 0);
    const rw = new THREE.Mesh(doveWingGeo, doveMat);
    rw.position.set(0.14, 0.02, 0);
    dRoot.add(lw, rw);
    shrine.add(dRoot);
    doves.push({
      root: dRoot,
      leftWing: lw,
      rightWing: rw,
      radius: 5.4 + i * 1.1,
      height: 9.8 + (i % 2) * 1.4,
      speed: 0.34 + i * 0.05,
      phase: (i / doveCount) * Math.PI * 2,
    });
  }

  // --- 7. Illuminated Floating Signboard: ĐÀI ĐỨC MẸ ---
  const signSprite = createMarianSignSprite();
  signSprite.position.set(0, 11.45, -2.25);
  shrine.add(signSprite);

  // --- 8. 10 WHITE MARBLE STONE BENCHES IN 2 SEMICIRCULAR ARCS FACING ĐÀI ĐỨC MẸ (WIDE CENTER AISLE!) ---
  shrine.updateMatrixWorld(true);
  const seats: HubStoneSeat[] = [];
  const clickableBenches: THREE.Mesh[] = [];
  const statueWorldTarget = new THREE.Vector3(0, 2.85, -2.0).applyMatrix4(shrine.matrixWorld);

  const sharedBenchGeos = {
    slab: new THREE.BoxGeometry(2.08, 0.11, 0.54),
    back: new THREE.BoxGeometry(2.08, 0.38, 0.09),
    leg: new THREE.BoxGeometry(0.2, 0.42, 0.44),
    arm: new THREE.BoxGeometry(0.11, 0.24, 0.46),
    hit: new THREE.BoxGeometry(2.4, 1.25, 1.05),
  };

  // True mathematical semicircular amphitheater centered at (0, cz = -0.8) facing Đài Đức Mẹ!
  // Local bench front is -Z, so setting rotY = angleRad aligns every bench's front & knees directly toward (0, cz).
  const arcCenterZ = -0.8;
  const deg = (d: number) => (d * Math.PI) / 180;
  const arcBenchSpecs: { radius: number; angleDeg: number }[] = [
    // Inner Semicircular Arc (4 white stone benches: 2 left, 2 right — wide ~2.85m center aisle!)
    { radius: 4.95, angleDeg: -57 },
    { radius: 4.95, angleDeg: -28 },
    { radius: 4.95, angleDeg: 28 },
    { radius: 4.95, angleDeg: 57 },
    // Outer Semicircular Arc (6 white stone benches: 3 left, 3 right — clear ~3.0m center aisle!)
    { radius: 7.15, angleDeg: -62 },
    { radius: 7.15, angleDeg: -41 },
    { radius: 7.15, angleDeg: -20 },
    { radius: 7.15, angleDeg: 20 },
    { radius: 7.15, angleDeg: 41 },
    { radius: 7.15, angleDeg: 62 },
  ];

  const boxObstacles: BoxObstacle[] = [];

  arcBenchSpecs.forEach(({ radius, angleDeg }) => {
    const theta = deg(angleDeg);
    const bx = Math.sin(theta) * radius;
    const bz = arcCenterZ + Math.cos(theta) * radius;

    const { group: bGroup, hitProxy } = buildCarvedStoneBench(
      whiteBenchMat,
      whiteBenchTrimMat,
      sharedBenchGeos,
      isMobile
    );
    bGroup.position.set(bx, 0.12, bz);
    bGroup.rotation.y = theta;
    shrine.add(bGroup);
    bGroup.updateMatrixWorld(true);

    // Solid OBB collider for this curved white stone bench so characters never walk through it
    const benchWorldCenter = new THREE.Vector3(0, 0, 0.02).applyMatrix4(bGroup.matrixWorld);
    boxObstacles.push({
      x: benchWorldCenter.x,
      z: benchWorldCenter.z,
      halfW: 1.04,
      halfD: 0.28,
      yaw: LA_VANG_YAW + theta,
    });

    const benchSeatIndices: number[] = [];
    for (const localX of [-0.66, 0, 0.66]) {
      const seatIdx = seats.length;
      benchSeatIndices.push(seatIdx);
      const sitWorld = new THREE.Vector3(localX, 0, -0.08).applyMatrix4(bGroup.matrixWorld);
      sitWorld.y = 0.12;
      const kneelWorld = new THREE.Vector3(localX, 0, -0.66).applyMatrix4(bGroup.matrixWorld);
      kneelWorld.y = 0.12;
      // Stand clear in front of the stone bench collider (halfD 0.28 + player radius 0.28 = 0.56 -> 0.64)
      const standWorld = new THREE.Vector3(localX, 0, -0.64).applyMatrix4(bGroup.matrixWorld);
      standWorld.y = 0.12;
      seats.push({
        index: seatIdx,
        zone: 'lavang',
        sitPosition: sitWorld,
        kneelPosition: kneelWorld,
        standPosition: standWorld,
        lookAt: statueWorldTarget.clone(),
      });
    }
    hitProxy.userData.hubSeatIndices = benchSeatIndices;
    clickableBenches.push(hitProxy);
  });

  // 2 Additional Crisp White Stone Benches Resting Outside the Promenade Edges
  const promenadeBenches: { x: number; z: number; rotY: number; look: THREE.Vector3 }[] = [
    { x: -13.2, z: 4.95, rotY: 0.28, look: new THREE.Vector3(-12.2, 1.2, 0.5) },
    { x: -16.8, z: 0.35, rotY: -2.75, look: new THREE.Vector3(-16.0, 1.2, 3.5) },
  ];
  promenadeBenches.forEach((pb) => {
    const { group: bGroup, hitProxy } = buildCarvedStoneBench(
      whiteBenchMat,
      whiteBenchTrimMat,
      sharedBenchGeos,
      isMobile
    );
    bGroup.position.set(pb.x, 0, pb.z);
    bGroup.rotation.y = pb.rotY;
    root.add(bGroup);
    bGroup.updateMatrixWorld(true);

    boxObstacles.push({
      x: pb.x,
      z: pb.z,
      halfW: 1.04,
      halfD: 0.28,
      yaw: pb.rotY,
    });

    const benchSeatIndices: number[] = [];
    for (const localX of [-0.66, 0, 0.66]) {
      const seatIdx = seats.length;
      benchSeatIndices.push(seatIdx);
      const sitWorld = new THREE.Vector3(localX, 0, -0.08).applyMatrix4(bGroup.matrixWorld);
      sitWorld.y = 0;
      const kneelWorld = new THREE.Vector3(localX, 0, -0.66).applyMatrix4(bGroup.matrixWorld);
      kneelWorld.y = 0;
      const standWorld = new THREE.Vector3(localX, 0, -0.64).applyMatrix4(bGroup.matrixWorld);
      standWorld.y = 0;
      seats.push({
        index: seatIdx,
        zone: 'garden',
        sitPosition: sitWorld,
        kneelPosition: kneelWorld,
        standPosition: standWorld,
        lookAt: pb.look.clone(),
      });
    }
    hitProxy.userData.hubSeatIndices = benchSeatIndices;
    clickableBenches.push(hitProxy);
  });

  // Solid OBB obstacles for Đài Đức Mẹ monument walls, statue pedestal, corner planters & votive candle racks
  // (Leaving the 4 angled front marble steps cleanly walkable & climbable via getGroundY!)
  monument.updateMatrixWorld(true);
  const addMonumentBox = (lx: number, lz: number, halfW: number, halfD: number, localYaw = 0) => {
    const wp = new THREE.Vector3(lx, 0, lz).applyMatrix4(monument.matrixWorld);
    boxObstacles.push({
      x: wp.x,
      z: wp.z,
      halfW,
      halfD,
      yaw: LA_VANG_YAW + localYaw,
    });
  };
  // Main monument body + Mary pedestal + urn row (front blocked cleanly at monument local z = +1.15)
  addMonumentBox(0, -0.15, 5.25, 1.25);
  // Left & Right outer corner marble planter boxes
  addMonumentBox(-5.75, 0.42, 0.68, 0.56);
  addMonumentBox(5.75, 0.42, 0.68, 0.56);
  // Twin votive candle racks flanking the bottom steps
  addMonumentBox(-2.15, 2.75, 0.72, 0.22, 0.18);
  addMonumentBox(2.15, 2.75, 0.72, 0.22, -0.18);

  // Flanking vintage lampposts & shrubs as slim circle obstacles
  const leftLampWorld = new THREE.Vector3(-7.25, 0, -1.75).applyMatrix4(shrine.matrixWorld);
  const rightLampWorld = new THREE.Vector3(7.25, 0, -1.75).applyMatrix4(shrine.matrixWorld);
  const walkTarget = new THREE.Vector3(0, 0, 8.15).applyMatrix4(shrine.matrixWorld);
  walkTarget.y = 0.12;
  const plazaCenter = new THREE.Vector3(0, 0, 1.8).applyMatrix4(shrine.matrixWorld);
  plazaCenter.y = 0;

  // Exact ground elevation helper for Đài Đức Mẹ esplanade (0.12m) & 4 angled marble steps (0.27 -> 0.72m)
  const cosShrine = Math.cos(LA_VANG_YAW);
  const sinShrine = Math.sin(LA_VANG_YAW);
  const getGroundY = (worldX: number, worldZ: number): number => {
    const dx = worldX - LA_VANG_POS.x;
    const dz = worldZ - LA_VANG_POS.z;
    // World -> shrine local coordinates (inverse Y rotation by LA_VANG_YAW)
    const sx = dx * cosShrine - dz * sinShrine;
    const sz = dx * sinShrine + dz * cosShrine;

    // Monument-local coordinates (monument sits at shrine-local (0, 0.12, -2.55))
    const mx = sx;
    const mz = sz + 2.55;

    // Check 4 trapezoidal angled steps from highest (s=3 -> 0.72m) down to lowest (s=0 -> 0.27m)
    for (let s = stepCount - 1; s >= 0; s--) {
      const inset = s * 0.24;
      const halfW = 6.45 - inset * 0.72;
      const frontZ = 2.35 - inset;
      const wingFrontZ = 1.62 - inset * 0.78;
      const wingStartX = 3.85 - inset * 0.5;
      const ax = Math.abs(mx);
      if (ax <= halfW && mz >= -1.35) {
        const allowedFrontZ =
          ax <= wingStartX
            ? frontZ
            : frontZ - ((ax - wingStartX) / Math.max(0.001, halfW - wingStartX)) * (frontZ - wingFrontZ);
        if (mz <= allowedFrontZ + 0.06) {
          return 0.12 + (s + 1) * stepH;
        }
      }
    }

    // Main circular travertine esplanade (radius 9.4m centered at shrine-local (0, 1.8))
    if (Math.hypot(sx, sz - 1.8) <= 9.45) {
      return 0.12;
    }
    return 0;
  };

  return {
    group: root,
    seats,
    clickableBenches,
    clickableCandles,
    obstacles: [
      { x: leftLampWorld.x, z: leftLampWorld.z, radius: 0.52 },
      { x: rightLampWorld.x, z: rightLampWorld.z, radius: 0.52 },
    ],
    boxObstacles,
    getGroundY,
    walkTarget,
    plazaCenter,
    zoneRadius: 11.0,
    statueLookAt: statueWorldTarget,
    update: (elapsed: number, nightFactor = 0.5) => {
      const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.75);
      shrineHaloMat.opacity = 0.34 + nf * 0.44 + pulse * 0.16;
      shrineKeyLight.intensity = 8.5 + nf * 11.5 + pulse * 1.4;
      shrinePlazaLamp.intensity = 0.4 + nf * 9.8 + pulse * 0.5;
      if (maryAccentLight) {
        maryAccentLight.intensity = 3.2 + nf * 5.8;
      }
      warmCoveGlowMat.emissiveIntensity = 0.85 + nf * 1.55;
      sunburstBackMat.emissiveIntensity = 0.65 + nf * 0.95;
      crossHalo.scale.setScalar(2.45 + nf * 0.95 + pulse * 0.35);

      // Dynamically brighten promenade bollards & 3-globe golden lampposts at night
      const haloOpacity = 0.18 + nf * 0.74;
      const haloScale = 0.9 + nf * 0.95;
      for (let i = 0; i < nightLampHaloMats.length; i++) {
        nightLampHaloMats[i].opacity = haloOpacity;
        nightLampHaloSprites[i].scale.set(haloScale, haloScale, 1);
      }
      const poolOpacity = 0.03 + nf * 0.46;
      for (let i = 0; i < nightGroundPoolMats.length; i++) {
        nightGroundPoolMats[i].opacity = poolOpacity;
      }

      for (let i = 0; i < candleFlames.length; i++) {
        candleFlames[i].scale.y = 0.86 + Math.sin(elapsed * 7.2 + i * 1.25) * 0.18;
      }

      // Peaceful white doves gliding in slow circles overhead
      for (let i = 0; i < doves.length; i++) {
        const d = doves[i];
        const a = elapsed * d.speed + d.phase;
        const dx = Math.cos(a) * d.radius;
        const dz = -1.2 + Math.sin(a) * (d.radius * 0.8);
        const dy = d.height + Math.sin(elapsed * 1.3 + d.phase) * 0.45;
        d.root.position.set(dx, dy, dz);
        d.root.rotation.y = Math.atan2(-Math.sin(a) * d.radius, Math.cos(a) * d.radius * 0.8);
        const flap = Math.sin(elapsed * 7.5 + d.phase * 3.0) * 0.52;
        d.leftWing.rotation.z = flap;
        d.rightWing.rotation.z = -flap;
      }
    },
  };
}
