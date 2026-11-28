import * as THREE from 'three';
import {
  ACCENT_COLORS,
  BODY_SCALES,
  HAIR_COLORS,
  ROBE_COLORS,
  SKIN_TONES,
  resolveNormalizedOutfit,
  type ChurchPosture,
} from '../data/prayers';
import type { CharacterDoc, CharacterGender } from '../firebase/firestoreService';
import type { ProceduralTexturePack } from './proceduralTextures';

export type AvatarPoseMode = 'default' | 'standing' | 'seated' | 'kneeling';

export interface PrayerAvatarHandle {
  uid: string;
  group: THREE.Group;
  setWalking: (walking: boolean) => void;
  setPosture: (posture: ChurchPosture) => void;
  getPosture: () => ChurchPosture;
  update: (elapsed: number, delta?: number, moveSpeed?: number) => void;
  dispose: () => void;
}

function getHex<T extends { id: string; hex: string }>(
  list: T[],
  id: string | undefined,
  fallback: string
): string {
  return list.find((item) => item.id === id)?.hex ?? fallback;
}

function createNameplateSprite(label: string, isSelf: boolean): {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  const text = isSelf ? `${label} (Bạn)` : label;
  ctx.font = '500 34px "Be Vietnam Pro", sans-serif';
  const metrics = ctx.measureText(text);
  const pillW = Math.min(480, Math.max(150, metrics.width + 54));
  const pillH = 62;
  const x = (512 - pillW) / 2;
  const y = (112 - pillH) / 2;

  ctx.fillStyle = isSelf ? 'rgba(24, 17, 11, 0.86)' : 'rgba(13, 11, 10, 0.72)';
  ctx.strokeStyle = isSelf ? 'rgba(245, 158, 11, 0.72)' : 'rgba(245, 240, 230, 0.24)';
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.roundRect(x, y, pillW, pillH, 31);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isSelf ? '#FDE68A' : '#F5F0E6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 56, pillW - 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.32, 0.29, 1);
  return { sprite, texture };
}

/**
 * Generates high-resolution Pixar / PopMart vinyl face textures (Open eyes, Blink eyes, and Roughness map)
 * matching the reference image's exact clean adorable aesthetic:
 * - Creamy soft peach skin with subtle chin/forehead shading & warm airbrushed rosy cheek blush
 * - Big expressive glossy dark-espresso eyes with crisp white sclera crescent & studio catchlights
 * - Clean thick softly arched eyebrows (matching hair color)
 * - Optional sweet curved lashes & soft pink lip hue for Female
 * - Cheerful open smiling mouth with warm coral inner glow
 * - Paired roughnessMap makes eyes glossy (0.06) while skin stays velvety matte vinyl (0.72)
 */
function createVinylFaceTextures(
  skinHex: string,
  hairHex: string,
  isFemale: boolean
): {
  openMap: THREE.CanvasTexture;
  blinkMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const W = 1024;
  const H = 512;

  const skinColor = new THREE.Color(skinHex);
  const brightSkin = '#' + skinColor.clone().lerp(new THREE.Color(0xfff4eb), 0.14).getHexString();
  const baseSkin = '#' + skinColor.getHexString();
  const warmShadowSkin =
    '#' + skinColor.clone().lerp(new THREE.Color(0xd99072), 0.26).getHexString();
  const browHex =
    '#' + new THREE.Color(hairHex).lerp(new THREE.Color(0x281e1a), 0.28).getHexString();

  // Horizontal pixel scale compensates for cylindrical wrap vs vertical arc so circles look 100% round in 3D
  const sx = 0.88;
  const cx = W * 0.5;
  const eyeY = H * 0.545; // Slightly below head midline — signature adorable vinyl look!
  const eyeDx = 57;
  const eyeRx = (isFemale ? 27.5 : 26) * sx;
  const eyeRy = isFemale ? 30 : 28.5;

  const paintBaseSkin = (ctx: CanvasRenderingContext2D) => {
    // Base creamy matte skin
    ctx.fillStyle = baseSkin;
    ctx.fillRect(0, 0, W, H);

    // Soft bright forehead / mid-face glow
    const faceGlow = ctx.createRadialGradient(cx, H * 0.48, 12, cx, H * 0.52, 230);
    faceGlow.addColorStop(0, brightSkin);
    faceGlow.addColorStop(1, 'rgba(255,244,235,0)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, W, H);

    // Subtle warm chin & jaw soft subsurface shading
    const chinShade = ctx.createLinearGradient(0, H * 0.72, 0, H);
    chinShade.addColorStop(0, 'rgba(217,144,114,0)');
    chinShade.addColorStop(1, warmShadowSkin);
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = chinShade;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    ctx.globalAlpha = 1;

    // Airbrushed warm rosy coral-peach cheek blush (exact reference glow!)
    for (const side of [-1, 1]) {
      const bx = cx + side * 98;
      const by = eyeY + 42;
      const blushGrad = ctx.createRadialGradient(bx, by, 4, bx, by, 52);
      if (isFemale) {
        blushGrad.addColorStop(0, 'rgba(246, 128, 134, 0.58)');
        blushGrad.addColorStop(0.55, 'rgba(246, 128, 134, 0.24)');
        blushGrad.addColorStop(1, 'rgba(246, 128, 134, 0)');
      } else {
        blushGrad.addColorStop(0, 'rgba(240, 128, 110, 0.50)');
        blushGrad.addColorStop(0.55, 'rgba(240, 128, 110, 0.20)');
        blushGrad.addColorStop(1, 'rgba(240, 128, 110, 0)');
      }
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(1.12, 0.82);
      ctx.translate(-bx, -by);
      ctx.fillStyle = blushGrad;
      ctx.beginPath();
      ctx.arc(bx, by, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Soft sculpted rounded eyebrows
    ctx.strokeStyle = browHex;
    ctx.lineCap = 'round';
    ctx.lineWidth = isFemale ? 8.8 : 12.2;
    for (const side of [-1, 1]) {
      const ex = cx + side * eyeDx;
      const by = eyeY - 50;
      ctx.beginPath();
      ctx.moveTo(ex - side * 21, by + 4);
      ctx.quadraticCurveTo(ex, by - (isFemale ? 7 : 5.5), ex + side * 21, by + 3.5);
      ctx.stroke();
    }

    // Adorable smiling mouth centered neatly between rosy cheeks (exact reference smile!)
    const my = eyeY + 50;
    const mw = isFemale ? 22 : 25;
    const mh = isFemale ? 15 : 17;

    // Open warm smile mouth shape
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - mw, my - 2);
    ctx.quadraticCurveTo(cx, my + 2, cx + mw, my - 2);
    ctx.quadraticCurveTo(cx + mw * 0.72, my + mh * 1.32, cx, my + mh * 1.24);
    ctx.quadraticCurveTo(cx - mw * 0.72, my + mh * 1.32, cx - mw, my - 2);
    ctx.closePath();

    // Deep warm mouth interior
    ctx.fillStyle = '#4B211D';
    ctx.fill();

    // Clip inner coral-pink tongue/smile warmth
    ctx.clip();
    const tongueGrad = ctx.createRadialGradient(cx, my + mh * 1.05, 2, cx, my + mh * 1.05, mw * 0.95);
    tongueGrad.addColorStop(0, isFemale ? '#F38B92' : '#EE867A');
    tongueGrad.addColorStop(1, isFemale ? '#D6656E' : '#C96356');
    ctx.fillStyle = tongueGrad;
    ctx.beginPath();
    ctx.ellipse(cx, my + mh * 1.08, mw * 0.88, mh * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clean soft dark upper mouth outline
    ctx.strokeStyle = '#3A1D18';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - mw - 1, my - 2.5);
    ctx.quadraticCurveTo(cx, my + 2.5, cx + mw + 1, my - 2.5);
    ctx.stroke();
  };

  // --- 1. OPEN EYES FACE TEXTURE ---
  const openCanvas = document.createElement('canvas');
  openCanvas.width = W;
  openCanvas.height = H;
  const oCtx = openCanvas.getContext('2d')!;
  paintBaseSkin(oCtx);

  for (const side of [-1, 1]) {
    const ex = cx + side * eyeDx;

    // Subtle soft eye-socket shadow halo
    const socketGrad = oCtx.createRadialGradient(ex, eyeY, eyeRy * 0.6, ex, eyeY, eyeRy * 1.32);
    socketGrad.addColorStop(0, 'rgba(130, 75, 55, 0.14)');
    socketGrad.addColorStop(1, 'rgba(130, 75, 55, 0)');
    oCtx.fillStyle = socketGrad;
    oCtx.beginPath();
    oCtx.ellipse(ex, eyeY, eyeRx * 1.3, eyeRy * 1.3, 0, 0, Math.PI * 2);
    oCtx.fill();

    // Crisp pure white sclera
    oCtx.fillStyle = '#FFFFFF';
    oCtx.beginPath();
    oCtx.ellipse(ex, eyeY, eyeRx, eyeRy, 0, 0, Math.PI * 2);
    oCtx.fill();

    // Big glossy dark-espresso iris (slightly offset toward center-lower for warm lively gaze)
    const irisX = ex - side * 4.2;
    const irisY = eyeY + 1.5;
    const irisRx = eyeRx * 0.78;
    const irisRy = eyeRy * 0.8;

    const irisGrad = oCtx.createRadialGradient(
      irisX,
      irisY - irisRy * 0.25,
      2,
      irisX,
      irisY,
      irisRy * 1.05
    );
    irisGrad.addColorStop(0, '#1B1412');
    irisGrad.addColorStop(0.68, '#261B17');
    irisGrad.addColorStop(1, '#3E2B22');
    oCtx.fillStyle = irisGrad;
    oCtx.beginPath();
    oCtx.ellipse(irisX, irisY, irisRx, irisRy, 0, 0, Math.PI * 2);
    oCtx.fill();

    // Warm lower iris bounce crescent (gives rich Pixar vinyl depth!)
    oCtx.fillStyle = 'rgba(128, 86, 62, 0.34)';
    oCtx.beginPath();
    oCtx.ellipse(irisX, irisY + irisRy * 0.44, irisRx * 0.56, irisRy * 0.28, 0, 0, Math.PI * 2);
    oCtx.fill();

    // Crisp bright white primary catchlight (upper-left) + tiny sparkle (lower-right)
    oCtx.fillStyle = '#FFFFFF';
    oCtx.beginPath();
    oCtx.ellipse(irisX - 7.5, irisY - 9.5, 6.2 * sx, 6.8, -0.25, 0, Math.PI * 2);
    oCtx.fill();

    oCtx.beginPath();
    oCtx.ellipse(irisX + 6.8, irisY + 9.2, 2.7 * sx, 2.9, 0, 0, Math.PI * 2);
    oCtx.fill();

    // Clean thick dark upper eyelid arc (exact reference outline!)
    oCtx.strokeStyle = '#1E1512';
    oCtx.lineWidth = isFemale ? 7.4 : 6.4;
    oCtx.lineCap = 'round';
    oCtx.beginPath();
    oCtx.ellipse(ex, eyeY, eyeRx + 1.5, eyeRy + 1.2, 0, Math.PI * 1.06, Math.PI * 1.94);
    oCtx.stroke();

    // Sweet winged corner lashes for Female
    if (isFemale) {
      oCtx.lineWidth = 4.6;
      const tipX = ex + side * (eyeRx + 2);
      const tipY = eyeY - 7;
      oCtx.beginPath();
      oCtx.moveTo(tipX - side * 4, tipY + 2);
      oCtx.quadraticCurveTo(tipX + side * 6, tipY - 3, tipX + side * 10, tipY - 10);
      oCtx.stroke();

      oCtx.lineWidth = 3.6;
      oCtx.beginPath();
      oCtx.moveTo(tipX - side * 2, tipY + 9);
      oCtx.lineTo(tipX + side * 7, tipY + 4);
      oCtx.stroke();
    }
  }

  const openMap = new THREE.CanvasTexture(openCanvas);
  openMap.colorSpace = THREE.SRGBColorSpace;
  openMap.anisotropy = 4;

  // --- 2. BLINKING HAPPY-CURVE EYES TEXTURE ---
  const blinkCanvas = document.createElement('canvas');
  blinkCanvas.width = W;
  blinkCanvas.height = H;
  const bCtx = blinkCanvas.getContext('2d')!;
  paintBaseSkin(bCtx);

  bCtx.strokeStyle = '#1E1512';
  bCtx.lineWidth = isFemale ? 7.2 : 6.8;
  bCtx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeDx;
    bCtx.beginPath();
    bCtx.moveTo(ex - eyeRx * 0.92, eyeY + 5);
    bCtx.quadraticCurveTo(ex, eyeY - 14, ex + eyeRx * 0.92, eyeY + 5);
    bCtx.stroke();
  }

  const blinkMap = new THREE.CanvasTexture(blinkCanvas);
  blinkMap.colorSpace = THREE.SRGBColorSpace;
  blinkMap.anisotropy = 4;

  // --- 3. PAIRED ROUGHNESS MAP (Matte clay skin = 0.72, Glossy vinyl eyes = 0.06) ---
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#B8B8B8'; // ~0.72 matte clay skin
  rCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#121212'; // ~0.07 glossy eyes
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeDx;
    rCtx.beginPath();
    rCtx.ellipse(ex, eyeY, eyeRx, eyeRy, 0, 0, Math.PI * 2);
    rCtx.fill();
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  return { openMap, blinkMap, roughnessMap };
}

/**
 * Builds the exact plump, adorable soft mochi/vinyl head geometry matching the reference image,
 * with seam cleanly placed at the back (-Z) and uniform arc-length V coordinates so the 1024x512 face texture
 * has zero distortion across the cheeks, eyes, brows, and smile.
 */
function createMochiHeadGeo(): THREE.BufferGeometry {
  // Smooth soft mochi profile: gently fuller rounded lower cheeks, cute chin, plush dome crown
  const profile: [number, number][] = [
    [0.001, -0.258], // chin apex
    [0.105, -0.252],
    [0.205, -0.228],
    [0.285, -0.18],
    [0.326, -0.115], // plump adorable lower cheeks!
    [0.336, -0.045], // widest cheek fullness
    [0.33, 0.032], // eye level
    [0.312, 0.112], // forehead
    [0.272, 0.185],
    [0.208, 0.244],
    [0.118, 0.282],
    [0.001, 0.296], // crown apex
  ];

  // Compute cumulative arc length along profile for zero vertical UV stretching
  const arcLens: number[] = [0];
  let totalArc = 0;
  for (let i = 1; i < profile.length; i++) {
    const dr = profile[i][0] - profile[i - 1][0];
    const dy = profile[i][1] - profile[i - 1][1];
    totalArc += Math.hypot(dr, dy);
    arcLens.push(totalArc);
  }

  const radialSegs = 40;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy < profile.length; iy++) {
    const [r, y] = profile[iy];
    const v = arcLens[iy] / totalArc;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      // phi = -PI at u=0 (back), 0 at u=0.5 (DEAD FRONT +Z), +PI at u=1 (back)
      const phi = (u - 0.5) * Math.PI * 2;
      const x = Math.sin(phi) * r;
      const z = Math.cos(phi) * r * 0.92; // slightly softer front-to-back mochi oval
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let iy = 0; iy < profile.length - 1; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a CHUNKY, PLUSH, smoothly sculpted clay hair lock (like PopMart / Pixar vinyl figurines).
 * Broad rounded petal silhouette that hugs the head cleanly without thin spiky artifacts.
 */
function createClayHairPetalGeo(
  length: number,
  width: number,
  thickness: number,
  curveX: number,
  curveZ: number,
  tipX = 0,
  tipZ = 0,
  lengthSegs = 10,
  radialSegs = 12
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= lengthSegs; iy++) {
    const t = iy / lengthSegs;
    // Plush broad clay petal profile: full soft dome root, thick body, smooth rounded point
    let profile: number;
    if (t <= 0.001 || t >= 0.999) {
      profile = 0.002;
    } else {
      profile = Math.sin(Math.pow(t, 0.62) * Math.PI);
    }

    const rx = Math.max(0.002, width * profile);
    const rz = Math.max(0.002, thickness * Math.pow(profile, 0.85));

    const cx = curveX * Math.sin(t * Math.PI * 0.85) + tipX * t * t;
    const cy = -length * t;
    const cz = curveZ * Math.sin(t * Math.PI * 0.85) + tipZ * t * t;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      positions.push(cx + Math.cos(theta) * rx, cy, cz + Math.sin(theta) * rz);
      uvs.push(u, 1 - t);
    }
  }

  const stride = radialSegs + 1;
  for (let iy = 0; iy < lengthSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the exact cute soft A-line vinyl torso silhouette from the reference image
 * (smoothly wider at the hem, gentle soft shoulders, zero hard creases).
 */
function createVinylTorsoGeo(isFemale: boolean, isFitted: boolean): THREE.LatheGeometry {
  const hemR = isFitted ? (isFemale ? 0.168 : 0.178) : isFemale ? 0.2 : 0.208;
  const midR = isFitted ? (isFemale ? 0.148 : 0.166) : isFemale ? 0.172 : 0.184;
  const topR = isFemale ? 0.136 : 0.148;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(hemR * 0.94, 0.008),
    new THREE.Vector2(hemR, 0.032), // soft rounded shirt hem
    new THREE.Vector2(midR, 0.16),
    new THREE.Vector2(topR * 1.04, 0.275),
    new THREE.Vector2(topR * 0.92, 0.33), // soft shoulder slope
    new THREE.Vector2(0.088, 0.365), // ribbed neckline base
    new THREE.Vector2(0.068, 0.376),
    new THREE.Vector2(0.001, 0.376),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(1.04, 1.0, 0.84);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a cute smooth flared vinyl skirt (A-line or pleated) matching the chibi clay proportions.
 */
function createChibiSkirtGeo(
  topR: number,
  botR: number,
  length: number,
  pleated: boolean
): THREE.BufferGeometry {
  const segRad = pleated ? 36 : 28;
  const segH = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segH; iy++) {
    const t = iy / segH;
    const baseR = THREE.MathUtils.lerp(topR, botR, Math.pow(t, 0.85));
    const y = -length * t;

    for (let ix = 0; ix <= segRad; ix++) {
      const u = ix / segRad;
      const theta = u * Math.PI * 2;
      const wave = pleated ? Math.sin(theta * 14) * 0.011 * t : 0;
      const r = baseR + wave;
      positions.push(Math.cos(theta) * r * 1.04, y, Math.sin(theta) * r * 0.86);
      uvs.push(u, 1 - t);
    }
  }

  const stride = segRad + 1;
  for (let iy = 0; iy < segH; iy++) {
    for (let ix = 0; ix < segRad; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Exact Vinyl / Pixar-Style 3D Chibi Character Builder (Faithful 1:1 Match to Reference Image!)
 * Supports both Male & Female, all 16 outfits, all 9 hairstyles, all colors & postures,
 * with crisp high-res painted face + glossy eyes + blinking + chunky sculpted clay hair
 * + soft velvety matte PBR shading + chunky rounded sneakers.
 * Pivot sits flush at bottom-center (y = 0.000), standing height ≈ 1.44m.
 */
export function buildPrayerAvatar(
  character: Omit<CharacterDoc, 'createdAt' | 'updatedAt'>,
  textures: ProceduralTexturePack,
  isSelf: boolean,
  phaseOffset = 0,
  poseMode: AvatarPoseMode = 'default'
): PrayerAvatarHandle {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const gender: CharacterGender = character.gender ?? 'male';
  const isFemale = gender === 'female';
  const outfit = resolveNormalizedOutfit(character.outfitStyle, gender);

  const primaryHex = getHex(ROBE_COLORS, character.robeColor, '#EDE4D3');
  const accentHex = getHex(ACCENT_COLORS, character.accentColor, '#F59E0B');
  const skinHex = getHex(SKIN_TONES, character.skinTone, '#E3B694');
  const hairHex = getHex(HAIR_COLORS, character.hairColor, '#1B1817');
  const bodyScaleFactor =
    (BODY_SCALES.find((b) => b.id === character.bodyScale)?.scale ?? 1.0) *
    (isFemale ? 0.97 : 1.0);

  // =========================================================================
  // 0. VELVETY MATTE CLAY / VINYL PBR MATERIALS (Exact Reference Finish!)
  // =========================================================================
  const primaryColor = new THREE.Color(primaryHex);
  const skinColor = new THREE.Color(skinHex);
  const hairColorObj = new THREE.Color(hairHex);

  const makeClayMat = (
    color: THREE.ColorRepresentation,
    roughness = 0.72,
    emissiveBoost = 0.08,
    doubleSided = false
  ) => {
    const col = new THREE.Color(color);
    return new THREE.MeshPhysicalMaterial({
      color: col,
      emissive: col.clone().multiplyScalar(emissiveBoost),
      emissiveIntensity: 1.0,
      roughness,
      metalness: 0.02,
      sheen: 0.28,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color(0xfff5e8),
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    });
  };

  const outfitMat = makeClayMat(primaryColor, 0.74, 0.09, true);
  const outfitDarkMat = makeClayMat(primaryColor.clone().multiplyScalar(0.8), 0.78, 0.06, true);
  const innerWhiteMat = makeClayMat(0xfbf8f2, 0.72, 0.1, false);
  const accentMat = makeClayMat(accentHex, 0.56, 0.08, true);

  const skinMat = makeClayMat(skinColor, 0.68, 0.14, false);
  const earInnerMat = makeClayMat(skinColor.clone().lerp(new THREE.Color(0xe0826d), 0.34), 0.74, 0.1, false);

  // Sculpted matte-satin clay hair (exact soft warm charcoal sheen from reference!)
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: hairColorObj,
    emissive: hairColorObj.clone().multiplyScalar(0.06),
    emissiveIntensity: 1.0,
    roughness: 0.52,
    metalness: 0.04,
    sheen: 0.22,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xffe8d6),
  });

  // High-res painted vinyl face textures + glossy eye roughnessMap
  const faceTex = createVinylFaceTextures(skinHex, hairHex, isFemale);
  const headFaceMat = new THREE.MeshPhysicalMaterial({
    map: faceTex.openMap,
    roughnessMap: faceTex.roughnessMap,
    roughness: 1.0, // modulated by roughnessMap (0.72 skin, 0.07 glossy eyes!)
    metalness: 0.02,
    emissive: skinColor.clone().multiplyScalar(0.13),
    emissiveIntensity: 1.0,
    sheen: 0.24,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xfff3e6),
  });

  // Style-matched bottoms & footwear (classic navy/slate shorts/pants + chunky dark sneakers with thick white sole!)
  const isStreetSneaker =
    outfit === 'm_street_hoodie' ||
    outfit === 'm_bomber' ||
    outfit === 'f_street_crop' ||
    outfit === 'f_street_hoodie' ||
    outfit === 'm_shirt' ||
    outfit === 'm_sweater';

  const pantsColor = (() => {
    if (outfit === 'm_robe' || outfit === 'f_robe') return primaryColor.clone().multiplyScalar(0.84);
    if (outfit === 'm_aodai' || outfit === 'f_aodai') return new THREE.Color(0xf7f3eb);
    if (outfit === 'm_suit') return primaryColor.clone().multiplyScalar(0.84);
    if (outfit === 'm_bomber' || outfit === 'm_shirt' || outfit === 'm_sweater') {
      return new THREE.Color(0x364461); // Clean navy-indigo like reference shorts!
    }
    if (outfit === 'm_street_hoodie' || outfit === 'f_street_hoodie') return new THREE.Color(0x333c4e);
    return new THREE.Color(0x303746);
  })();

  const pantsMat = makeClayMat(pantsColor, 0.78, 0.07, true);
  const shoeMat = makeClayMat(
    isStreetSneaker ? 0x454952 : isFemale && outfit === 'f_aodai' ? 0xe8d9c8 : 0x38363a,
    0.58,
    0.06,
    false
  );
  const shoeSoleMat = makeClayMat(0xf5f2eb, 0.68, 0.1, false);
  const sockMat = makeClayMat(0xf2efe9, 0.76, 0.1, false);

  disposables.push(
    outfitMat,
    outfitDarkMat,
    innerWhiteMat,
    accentMat,
    skinMat,
    earInnerMat,
    hairMat,
    faceTex.openMap,
    faceTex.blinkMap,
    faceTex.roughnessMap,
    headFaceMat,
    pantsMat,
    shoeMat,
    shoeSoleMat,
    sockMat
  );

  // Soft ground contact shadow
  const shadowGeo = new THREE.PlaneGeometry(0.9, 0.9);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.44,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  root.add(shadow);
  disposables.push(shadowGeo, shadowMat);

  // Subtle golden ground ring beneath user's own character
  let selfRing: THREE.Mesh | null = null;
  if (isSelf) {
    const ringGeo = new THREE.RingGeometry(0.36, 0.41, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    selfRing = new THREE.Mesh(ringGeo, ringMat);
    selfRing.rotation.x = -Math.PI / 2;
    selfRing.position.y = 0.018;
    root.add(selfRing);
    disposables.push(ringGeo, ringMat);
  }

  // Scaled chibi vinyl skeleton wrapper
  const rigRoot = new THREE.Group();
  rigRoot.scale.setScalar(bodyScaleFactor);
  root.add(rigRoot);

  // =========================================================================
  // 1. CHIBI PELVIS ROOT, SHORTS / PANTS / SKIRTS (Exact Reference Base!)
  //    Ground = 0.000 | Ankle = 0.125 | Knee = 0.255 | Hip = 0.395 | Pelvis = 0.410
  // =========================================================================
  const pelvisBaseY = 0.41;
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, pelvisBaseY, 0);
  rigRoot.add(pelvisGroup);

  const pelvisGeo = new THREE.SphereGeometry(0.175, 22, 16);
  pelvisGeo.scale(1.06, 0.72, 0.85);
  const pelvisMeshMat = outfit === 'f_dress' || outfit === 'f_coat_dress' ? outfitMat : pantsMat;
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pelvisMeshMat);
  pelvisMesh.position.y = -0.015;
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisGroup.add(pelvisMesh);
  disposables.push(pelvisGeo);

  // Optional Flared Skirt or Flowing Long Robe / Áo Dài Panels
  let skirtMesh: THREE.Mesh | null = null;
  let frontFlap: THREE.Mesh | null = null;
  let backFlap: THREE.Mesh | null = null;

  const hasSkirt =
    outfit === 'f_dress' ||
    outfit === 'f_blazer' ||
    outfit === 'f_street_crop' ||
    outfit === 'f_coat_dress' ||
    outfit === 'f_cardigan';

  if (hasSkirt) {
    const isShortSkirt = outfit === 'f_street_crop' || outfit === 'f_blazer';
    const skirtLen = isShortSkirt ? 0.195 : 0.245;
    const skirtMat = outfit === 'f_dress' || outfit === 'f_coat_dress' ? outfitMat : pantsMat;
    const skirtGeo = createChibiSkirtGeo(
      0.168,
      isShortSkirt ? 0.242 : 0.255,
      skirtLen,
      outfit === 'f_street_crop'
    );
    skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    skirtMesh.position.set(0, 0.045, 0);
    skirtMesh.castShadow = true;
    skirtMesh.receiveShadow = true;
    pelvisGroup.add(skirtMesh);
    disposables.push(skirtGeo);

    if (outfit === 'f_dress' || outfit === 'f_street_crop' || outfit === 'f_cardigan') {
      const trimGeo = new THREE.TorusGeometry(isShortSkirt ? 0.24 : 0.252, 0.011, 8, 28);
      trimGeo.rotateX(Math.PI / 2);
      trimGeo.scale(1.04, 1.0, 0.86);
      const trimRing = new THREE.Mesh(trimGeo, accentMat);
      trimRing.position.y = -skirtLen + 0.014;
      skirtMesh.add(trimRing);
      disposables.push(trimGeo);
    }
  } else if (
    outfit === 'm_aodai' ||
    outfit === 'f_aodai' ||
    outfit === 'm_robe' ||
    outfit === 'f_robe' ||
    outfit === 'm_trench'
  ) {
    const flapLen = outfit === 'm_trench' ? 0.23 : 0.27;
    const flapGeo = new THREE.CylinderGeometry(
      0.175,
      0.215,
      flapLen,
      20,
      1,
      true,
      -Math.PI * 0.36,
      Math.PI * 0.72
    );
    flapGeo.scale(1.04, 1.0, 0.86);
    flapGeo.translate(0, -flapLen / 2, 0);
    disposables.push(flapGeo);

    frontFlap = new THREE.Mesh(flapGeo, outfitMat);
    frontFlap.position.set(0, 0.04, 0.01);
    frontFlap.castShadow = true;
    pelvisGroup.add(frontFlap);

    backFlap = new THREE.Mesh(flapGeo, outfitDarkMat);
    backFlap.position.set(0, 0.04, -0.01);
    backFlap.rotation.y = Math.PI;
    backFlap.castShadow = true;
    pelvisGroup.add(backFlap);
  }

  // =========================================================================
  // 2. CUTE SHORT CHUBBY LEGS, WHITE SOCKS & CHUNKY ROUNDED SNEAKERS (y = 0)
  // =========================================================================
  const thighLen = 0.14;
  const shinLen = 0.13;
  // Hip at y = 0.410 - 0.015 = 0.395; knee = 0.255; ankle = 0.125; shoe bottom = 0.000!

  const shortsLeg =
    outfit === 'm_shirt' ||
    outfit === 'm_sweater' ||
    outfit === 'm_bomber' ||
    outfit === 'm_street_hoodie' ||
    outfit === 'f_street_crop' ||
    outfit === 'f_dress' ||
    outfit === 'f_blazer';

  const thighGeo = new THREE.CylinderGeometry(0.088, 0.082, thighLen + 0.02, 18);
  thighGeo.translate(0, -thighLen / 2, 0);
  const cuffGeo = new THREE.TorusGeometry(0.082, 0.012, 8, 18);
  cuffGeo.rotateX(Math.PI / 2);

  const shinGeo = new THREE.CylinderGeometry(0.06, 0.056, shinLen + 0.02, 16);
  shinGeo.translate(0, -shinLen / 2, 0);

  const sockGeo = new THREE.CylinderGeometry(0.063, 0.06, 0.07, 16);
  const sockRimGeo = new THREE.TorusGeometry(0.062, 0.009, 8, 16);
  sockRimGeo.rotateX(Math.PI / 2);

  // EXACT chunky rounded vinyl sneakers from the reference image!
  const soleGeo = new THREE.CapsuleGeometry(0.075, 0.068, 8, 16);
  soleGeo.rotateX(Math.PI / 2);
  soleGeo.scale(1.06, 0.44, 1.0);

  const shoeUpperGeo = new THREE.CapsuleGeometry(0.069, 0.058, 10, 16);
  shoeUpperGeo.rotateX(Math.PI / 2);
  shoeUpperGeo.scale(1.04, 0.86, 1.0);

  const shoeToeGeo = new THREE.SphereGeometry(0.069, 14, 12);
  shoeToeGeo.scale(1.04, 0.72, 1.06);

  const shoeStrapGeo = new THREE.TorusGeometry(0.048, 0.009, 8, 16, Math.PI);

  disposables.push(
    thighGeo,
    cuffGeo,
    shinGeo,
    sockGeo,
    sockRimGeo,
    soleGeo,
    shoeUpperGeo,
    shoeToeGeo,
    shoeStrapGeo
  );

  const hipOffsetX = 0.095;
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * hipOffsetX, -0.015, 0);
    pelvisGroup.add(hip);

    const thighMat = hasSkirt && outfit === 'f_street_crop' ? skinMat : pantsMat;
    const thigh = new THREE.Mesh(thighGeo, thighMat);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    // Cute rolled shorts cuff (matching reference navy shorts!)
    if (!hasSkirt && shortsLeg) {
      const cuff = new THREE.Mesh(cuffGeo, pantsMat);
      cuff.position.y = -thighLen + 0.005;
      hip.add(cuff);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);

    const shinMat = shortsLeg ? skinMat : pantsMat;
    const shin = new THREE.Mesh(shinGeo, shinMat);
    shin.castShadow = true;
    knee.add(shin);

    // Crisp white ankle socks peeking out above chunky sneakers (exact reference detail!)
    if (shortsLeg || isStreetSneaker) {
      const sock = new THREE.Mesh(sockGeo, sockMat);
      sock.position.y = -shinLen + 0.036;
      knee.add(sock);

      const sockRim = new THREE.Mesh(sockRimGeo, sockMat);
      sockRim.position.y = -shinLen + 0.07;
      knee.add(sockRim);
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -shinLen, 0);
    knee.add(ankle);

    // Chunky rounded vinyl sneaker — bottom of sole sits at y = -0.125 -> world y = 0.000!
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.092, 0.03);
    ankle.add(shoeGroup);

    const sole = new THREE.Mesh(soleGeo, shoeSoleMat);
    sole.position.set(0, 0.0, 0);
    sole.castShadow = true;
    sole.receiveShadow = true;
    shoeGroup.add(sole);

    const upper = new THREE.Mesh(shoeUpperGeo, shoeMat);
    upper.position.set(0, 0.032, -0.004);
    upper.castShadow = true;
    shoeGroup.add(upper);

    const toe = new THREE.Mesh(shoeToeGeo, shoeMat);
    toe.position.set(0, 0.025, 0.038);
    shoeGroup.add(toe);

    // Crisp white arched sneaker lace / vamp highlight (exact reference sneaker!)
    const strap = new THREE.Mesh(shoeStrapGeo, shoeSoleMat);
    strap.position.set(0, 0.056, 0.022);
    strap.rotation.x = 0.48;
    shoeGroup.add(strap);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // 3. SOFT A-LINE VINYL TORSO & ALL 16 CUTE CLAY OUTFIT STYLES
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.015, 0);
  pelvisGroup.add(torsoGroup);

  const isFittedTop = outfit === 'm_suit' || outfit === 'f_blazer' || outfit === 'f_dress';
  const torsoGeo = createVinylTorsoGeo(isFemale, isFittedTop);
  const torsoMesh = new THREE.Mesh(torsoGeo, outfitMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);
  disposables.push(torsoGeo);

  // Soft rounded crew-neck collar ring (exact reference yellow tee ribbed neckline!)
  const collarRingGeo = new THREE.TorusGeometry(0.088, 0.018, 10, 24);
  collarRingGeo.rotateX(Math.PI / 2 + 0.1);
  const collarRing = new THREE.Mesh(collarRingGeo, outfitDarkMat);
  collarRing.position.set(0, 0.358, 0.008);
  torsoGroup.add(collarRing);
  disposables.push(collarRingGeo);

  // Soft outfit hem piping
  const frontZ = 0.162;

  if (outfit === 'm_suit') {
    const shirtGeo = new THREE.CapsuleGeometry(0.044, 0.15, 6, 12);
    shirtGeo.scale(1.15, 1.0, 0.35);
    const shirt = new THREE.Mesh(shirtGeo, innerWhiteMat);
    shirt.position.set(0, 0.255, frontZ - 0.018);
    torsoGroup.add(shirt);

    const tieGeo = new THREE.CapsuleGeometry(0.017, 0.16, 6, 10);
    tieGeo.scale(1.0, 1.0, 0.55);
    const tie = new THREE.Mesh(tieGeo, accentMat);
    tie.position.set(0, 0.235, frontZ - 0.004);
    torsoGroup.add(tie);

    const lapelGeo = new THREE.CapsuleGeometry(0.02, 0.16, 6, 10);
    lapelGeo.scale(1.0, 1.0, 0.5);
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(lapelGeo, outfitDarkMat);
      lapel.position.set(side * 0.056, 0.26, frontZ - 0.014);
      lapel.rotation.z = side * 0.22;
      torsoGroup.add(lapel);
    }
    disposables.push(shirtGeo, tieGeo, lapelGeo);
  } else if (outfit === 'm_street_hoodie' || outfit === 'f_street_hoodie') {
    const hoodRollGeo = new THREE.TorusGeometry(0.115, 0.036, 10, 22);
    hoodRollGeo.rotateX(Math.PI / 2 + 0.22);
    const hoodRoll = new THREE.Mesh(hoodRollGeo, outfitDarkMat);
    hoodRoll.position.set(0, 0.352, -0.02);
    torsoGroup.add(hoodRoll);

    const pocketGeo = new THREE.CapsuleGeometry(0.042, 0.085, 6, 12);
    pocketGeo.rotateZ(Math.PI / 2);
    pocketGeo.scale(1.0, 1.0, 0.42);
    const pocket = new THREE.Mesh(pocketGeo, outfitDarkMat);
    pocket.position.set(0, 0.095, frontZ + 0.006);
    torsoGroup.add(pocket);

    const stringGeo = new THREE.CapsuleGeometry(0.007, 0.1, 4, 8);
    for (const side of [-1, 1]) {
      const str = new THREE.Mesh(stringGeo, innerWhiteMat);
      str.position.set(side * 0.036, 0.285, frontZ - 0.006);
      torsoGroup.add(str);
    }

    const stripeGeo = new THREE.TorusGeometry(0.172, 0.014, 8, 26);
    stripeGeo.rotateX(Math.PI / 2);
    stripeGeo.scale(1.04, 1.0, 0.85);
    const stripe = new THREE.Mesh(stripeGeo, accentMat);
    stripe.position.y = 0.21;
    torsoGroup.add(stripe);
    disposables.push(hoodRollGeo, pocketGeo, stringGeo, stripeGeo);
  } else if (outfit === 'm_bomber') {
    const teeGeo = new THREE.CapsuleGeometry(0.048, 0.22, 6, 12);
    teeGeo.scale(1.1, 1.0, 0.38);
    const tee = new THREE.Mesh(teeGeo, innerWhiteMat);
    tee.position.set(0, 0.19, frontZ - 0.01);
    torsoGroup.add(tee);

    const hemGeo = new THREE.TorusGeometry(0.195, 0.022, 10, 26);
    hemGeo.rotateX(Math.PI / 2);
    hemGeo.scale(1.04, 1.0, 0.84);
    const hem = new THREE.Mesh(hemGeo, accentMat);
    hem.position.y = 0.024;
    torsoGroup.add(hem);
    disposables.push(teeGeo, hemGeo);
  } else if (outfit === 'm_aodai' || outfit === 'f_aodai') {
    const mandarinGeo = new THREE.CylinderGeometry(0.082, 0.092, 0.052, 20);
    const mandarin = new THREE.Mesh(mandarinGeo, accentMat);
    mandarin.position.set(0, 0.375, 0);
    torsoGroup.add(mandarin);

    const emblemGeo = new THREE.SphereGeometry(0.026, 12, 10);
    emblemGeo.scale(1.0, 1.0, 0.45);
    const emblem = new THREE.Mesh(emblemGeo, accentMat);
    emblem.position.set(0, 0.24, frontZ - 0.005);
    torsoGroup.add(emblem);
    disposables.push(mandarinGeo, emblemGeo);
  } else if (outfit === 'm_robe' || outfit === 'f_robe') {
    const stoleRingGeo = new THREE.TorusGeometry(0.105, 0.024, 10, 22);
    stoleRingGeo.rotateX(Math.PI / 2 + 0.14);
    const stoleRing = new THREE.Mesh(stoleRingGeo, accentMat);
    stoleRing.position.set(0, 0.354, 0.01);
    torsoGroup.add(stoleRing);

    const dropGeo = new THREE.CapsuleGeometry(0.022, 0.24, 6, 10);
    dropGeo.scale(1.0, 1.0, 0.45);
    for (const side of [-1, 1]) {
      const drop = new THREE.Mesh(dropGeo, accentMat);
      drop.position.set(side * 0.068, 0.18, frontZ - 0.006);
      torsoGroup.add(drop);
    }
    disposables.push(stoleRingGeo, dropGeo);
  } else if (outfit === 'm_trench' || outfit === 'f_coat_dress') {
    const scarfRingGeo = new THREE.TorusGeometry(0.11, 0.04, 12, 24);
    scarfRingGeo.rotateX(Math.PI / 2 + 0.12);
    const scarfRing = new THREE.Mesh(scarfRingGeo, accentMat);
    scarfRing.position.set(0, 0.356, 0.01);
    torsoGroup.add(scarfRing);

    const tailGeo = new THREE.CapsuleGeometry(0.032, 0.16, 6, 12);
    tailGeo.scale(1.05, 1.0, 0.48);
    const tail = new THREE.Mesh(tailGeo, accentMat);
    tail.position.set(0.052, 0.23, frontZ + 0.004);
    tail.rotation.z = 0.08;
    torsoGroup.add(tail);

    const btnGeo = new THREE.SphereGeometry(0.013, 10, 8);
    for (const bx of [-0.04, 0.04]) {
      for (const by of [0.1, 0.18]) {
        const btn = new THREE.Mesh(btnGeo, outfitDarkMat);
        btn.position.set(bx, by, frontZ + 0.004);
        torsoGroup.add(btn);
      }
    }
    disposables.push(scarfRingGeo, tailGeo, btnGeo);
  } else if (outfit === 'm_sweater') {
    const turtleGeo = new THREE.CylinderGeometry(0.086, 0.096, 0.064, 20);
    const turtle = new THREE.Mesh(turtleGeo, outfitDarkMat);
    turtle.position.set(0, 0.372, 0.004);
    torsoGroup.add(turtle);

    const bandGeo = new THREE.TorusGeometry(0.172, 0.018, 8, 26);
    bandGeo.rotateX(Math.PI / 2);
    bandGeo.scale(1.04, 1.0, 0.85);
    const band = new THREE.Mesh(bandGeo, accentMat);
    band.position.y = 0.22;
    torsoGroup.add(band);
    disposables.push(turtleGeo, bandGeo);
  } else if (outfit === 'f_dress') {
    const ribbonGeo = new THREE.TorusGeometry(0.17, 0.018, 10, 26);
    ribbonGeo.rotateX(Math.PI / 2);
    ribbonGeo.scale(1.04, 1.0, 0.85);
    const ribbon = new THREE.Mesh(ribbonGeo, accentMat);
    ribbon.position.y = 0.065;
    torsoGroup.add(ribbon);

    const bowGeo = new THREE.SphereGeometry(0.024, 10, 8);
    bowGeo.scale(1.3, 0.8, 0.55);
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(bowGeo, accentMat);
      b.position.set(side * 0.028, 0.068, frontZ - 0.002);
      b.rotation.z = side * -0.18;
      torsoGroup.add(b);
    }

    const neckTrimGeo = new THREE.TorusGeometry(0.092, 0.012, 8, 22);
    neckTrimGeo.rotateX(Math.PI / 2 + 0.14);
    const neckTrim = new THREE.Mesh(neckTrimGeo, accentMat);
    neckTrim.position.set(0, 0.354, 0.012);
    torsoGroup.add(neckTrim);
    disposables.push(ribbonGeo, bowGeo, neckTrimGeo);
  } else if (outfit === 'f_blazer' || outfit === 'f_cardigan' || outfit === 'f_street_crop') {
    const innerGeo = new THREE.CapsuleGeometry(0.044, 0.2, 6, 12);
    innerGeo.scale(1.12, 1.0, 0.36);
    const inner = new THREE.Mesh(innerGeo, innerWhiteMat);
    inner.position.set(0, 0.21, frontZ - 0.012);
    torsoGroup.add(inner);

    const bowGeo = new THREE.SphereGeometry(0.021, 10, 8);
    bowGeo.scale(1.3, 0.8, 0.52);
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(bowGeo, accentMat);
      b.position.set(side * 0.024, 0.31, frontZ - 0.012);
      b.rotation.z = side * -0.15;
      torsoGroup.add(b);
    }
    disposables.push(innerGeo, bowGeo);
  }

  // =========================================================================
  // 4. SHORT FLARED SLEEVES, CHUBBY ARMS & CUTE MITTEN/THUMB HANDS (Exact Reference!)
  // =========================================================================
  const upperArmLen = 0.145;
  const forearmLen = 0.13;

  const isShortSleeve =
    outfit === 'm_shirt' || outfit === 'f_dress' || outfit === 'f_street_crop';

  // Soft flared short-sleeve bell (like the yellow t-shirt in reference!) or smooth long sleeve
  const sleeveGeo = isShortSleeve
    ? new THREE.CylinderGeometry(0.054, 0.072, upperArmLen + 0.01, 16)
    : new THREE.CapsuleGeometry(0.056, upperArmLen - 0.04, 8, 14);
  sleeveGeo.translate(0, -upperArmLen / 2, 0);

  const shoulderCapGeo = new THREE.SphereGeometry(0.06, 14, 12);
  const forearmGeo = new THREE.CapsuleGeometry(0.046, forearmLen - 0.04, 8, 14);
  forearmGeo.translate(0, -forearmLen / 2, 0);

  // Plump adorable little vinyl hand + curved inward thumb (exact reference silhouette!)
  const palmGeo = new THREE.SphereGeometry(0.048, 14, 12);
  palmGeo.scale(0.92, 1.06, 0.86);
  const thumbGeo = new THREE.CapsuleGeometry(0.015, 0.022, 6, 10);

  disposables.push(sleeveGeo, shoulderCapGeo, forearmGeo, palmGeo, thumbGeo);

  const forearmMat = isShortSleeve ? skinMat : outfitMat;
  const shoulderX = isFemale ? 0.144 : 0.154;

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderX, 0.318, 0);
    torsoGroup.add(shoulder);

    const cap = new THREE.Mesh(shoulderCapGeo, outfitMat);
    cap.castShadow = true;
    shoulder.add(cap);

    const upperArm = new THREE.Mesh(sleeveGeo, outfitMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -upperArmLen, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(forearmGeo, forearmMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    const handGroup = new THREE.Group();
    handGroup.position.set(0, -forearmLen - 0.018, 0.008);
    elbow.add(handGroup);

    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.castShadow = true;
    handGroup.add(palm);

    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.position.set(-side * 0.038, 0.004, 0.02);
    thumb.rotation.z = side * 0.52;
    thumb.rotation.x = 0.2;
    handGroup.add(thumb);

    return { shoulder, elbow, hand: handGroup };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const initialPosture: ChurchPosture =
    poseMode === 'seated'
      ? 'sit'
      : poseMode === 'kneeling'
        ? 'kneel'
        : poseMode === 'standing'
          ? 'stand'
          : character.posture === 'kneeling'
            ? 'kneel'
            : character.posture === 'seated'
              ? 'sit'
              : 'stand';

  const holdingCandle =
    character.posture === 'candle' && poseMode !== 'seated' && poseMode !== 'kneeling';

  let candleGroup: THREE.Group | null = null;
  let heldFlame: THREE.Sprite | null = null;
  if (holdingCandle) {
    candleGroup = new THREE.Group();
    candleGroup.position.set(0, 0.16, 0.28);
    torsoGroup.add(candleGroup);

    const cWaxGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.18, 12);
    const cWaxMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d8,
      emissive: 0xd97706,
      emissiveIntensity: 0.38,
      roughness: 0.48,
    });
    const cWax = new THREE.Mesh(cWaxGeo, cWaxMat);
    cWax.position.y = 0.09;
    candleGroup.add(cWax);

    const flameMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffc857,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    heldFlame = new THREE.Sprite(flameMat);
    heldFlame.position.y = 0.22;
    heldFlame.scale.set(0.32, 0.38, 1);
    candleGroup.add(heldFlame);
    disposables.push(cWaxGeo, cWaxMat, flameMat);
  }

  // =========================================================================
  // 5. SHORT SOFT NECK, BIG MOCHI VINYL HEAD, CUTE BIG EARS & CHUNKY CLAY HAIR
  // =========================================================================
  const neckGeo = new THREE.CylinderGeometry(0.072, 0.082, 0.09, 16);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.388, 0.004);
  torsoGroup.add(neck);
  disposables.push(neckGeo);

  // Head pivot at base of skull (y = 0.395), mochi center sits at +0.268 -> world y ≈ 1.09, top ≈ 1.44m!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.395, 0.005);
  torsoGroup.add(headGroup);

  const headCenterY = 0.268;
  const headGeo = createMochiHeadGeo();
  const headMesh = new THREE.Mesh(headGeo, headFaceMat);
  headMesh.position.y = headCenterY;
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);
  disposables.push(headGeo);

  // Cute big rounded vinyl ears sitting low-middle beside cheeks (EXACT reference ear shape!)
  const earOuterGeo = new THREE.SphereGeometry(0.084, 18, 16);
  earOuterGeo.scale(0.82, 1.0, 0.68);
  const earInnerGeo = new THREE.SphereGeometry(0.048, 14, 12);
  earInnerGeo.scale(0.65, 0.88, 0.55);
  for (const side of [-1, 1]) {
    const earOuter = new THREE.Mesh(earOuterGeo, skinMat);
    earOuter.position.set(side * 0.33, headCenterY - 0.052, -0.005);
    earOuter.rotation.z = side * -0.16;
    earOuter.rotation.y = side * -0.14;
    earOuter.castShadow = true;
    headGroup.add(earOuter);

    const earInner = new THREE.Mesh(earInnerGeo, earInnerMat);
    earInner.position.set(side * 0.33, headCenterY - 0.056, 0.032);
    earInner.rotation.z = side * -0.16;
    earInner.rotation.y = side * -0.14;
    headGroup.add(earInner);
  }
  disposables.push(earOuterGeo, earInnerGeo);

  // =========================================================================
  // 5B. CHUNKY PLUSH SCULPTED CLAY HAIRSTYLES (EXACT REFERENCE IMAGE SILHOUETTE!)
  // =========================================================================
  const hs = character.hairStyle;
  let hairSwayGroup: THREE.Group | null = null;

  const addPetal = (
    parent: THREE.Object3D,
    pos: [number, number, number],
    rot: [number, number, number],
    len: number,
    width: number,
    thick: number,
    curveX: number,
    curveZ: number,
    tipX = 0,
    tipZ = 0
  ) => {
    const g = createClayHairPetalGeo(len, width, thick, curveX, curveZ, tipX, tipZ);
    const m = new THREE.Mesh(g, hairMat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    disposables.push(g);
    return m;
  };

  if (hs === 'hooded') {
    // Cozy sculpted plush hood framing the big adorable mochi face + bangs peeking under rim
    const hoodGeo = new THREE.SphereGeometry(0.382, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.78);
    const hood = new THREE.Mesh(hoodGeo, outfitMat);
    hood.scale.set(1.02, 0.96, 0.98);
    hood.position.set(0, headCenterY + 0.02, -0.045);
    hood.rotation.x = -0.2;
    hood.castShadow = true;
    headGroup.add(hood);

    const hoodRimGeo = new THREE.TorusGeometry(0.352, 0.036, 12, 30);
    const hoodRim = new THREE.Mesh(hoodRimGeo, outfitDarkMat);
    hoodRim.position.set(0, headCenterY + 0.015, 0.11);
    headGroup.add(hoodRim);
    disposables.push(hoodGeo, hoodRimGeo);

    // Chunky bangs peeking out from hood
    addPetal(headGroup, [-0.085, headCenterY + 0.26, 0.16], [-0.54, -0.18, 0.26], 0.21, 0.095, 0.052, -0.02, 0.045);
    addPetal(headGroup, [0.065, headCenterY + 0.265, 0.165], [-0.56, 0.15, -0.22], 0.22, 0.105, 0.056, 0.02, 0.048);
  } else {
    // Plush thick clay hair dome wrapping crown, sides & back cleanly (zero bald spots!)
    const domeGeo = new THREE.SphereGeometry(0.348, 30, 22, 0, Math.PI * 2, 0, Math.PI * 0.76);
    const dome = new THREE.Mesh(domeGeo, hairMat);
    dome.scale.set(1.03, 0.94, 0.96);
    dome.position.set(0, headCenterY + 0.035, -0.042);
    dome.rotation.x = -0.24;
    dome.castShadow = true;
    dome.receiveShadow = true;
    headGroup.add(dome);
    disposables.push(domeGeo);

    // Smooth back nape coverage cap
    const backCapGeo = new THREE.SphereGeometry(0.342, 24, 18, Math.PI * 0.45, Math.PI * 1.1, 0.35, Math.PI * 0.52);
    const backCap = new THREE.Mesh(backCapGeo, hairMat);
    backCap.scale.set(1.02, 0.94, 0.96);
    backCap.position.set(0, headCenterY + 0.01, -0.035);
    headGroup.add(backCap);
    disposables.push(backCapGeo);

    // Ear-framing chunky temple side-tucks (exact reference silhouette curving down right in front of ears!)
    if (hs !== 'undercut') {
      for (const side of [-1, 1]) {
        addPetal(
          headGroup,
          [side * 0.305, headCenterY + 0.125, 0.085],
          [-0.14, side * 0.22, side * 0.08],
          hs === 'long' || hs === 'wavy' ? 0.44 : hs === 'bob' ? 0.36 : 0.23,
          0.072,
          0.058,
          side * 0.022,
          0.022,
          -side * 0.015,
          0.01
        );
      }
    }

    if (hs === 'short') {
      // =====================================================================
      // EXACT SIGNATURE HAIRSTYLE FROM THE REFERENCE IMAGE (image_29ea7128.png)!
      // Chunky curved sweeping bangs hugging the forehead + left/right flicks + twin top-right cowlick tufts!
      // =====================================================================
      // 1. Far-left chunky curved fringe lock
      addPetal(headGroup, [-0.175, headCenterY + 0.245, 0.145], [-0.52, -0.38, -0.35], 0.25, 0.102, 0.058, -0.025, 0.055, -0.02, 0.01);
      // 2. Main big central-left plump bang sweeping softly left-down (signature big teardrop bang!)
      addPetal(headGroup, [-0.035, headCenterY + 0.278, 0.165], [-0.58, -0.1, -0.26], 0.265, 0.125, 0.068, -0.035, 0.062, -0.032, 0.008);
      // 3. Large central-right plush bang curving softly right
      addPetal(headGroup, [0.095, headCenterY + 0.272, 0.158], [-0.56, 0.16, 0.24], 0.255, 0.118, 0.064, 0.035, 0.058, 0.028, 0.008);
      // 4. Far-right outer swept bang
      addPetal(headGroup, [0.205, headCenterY + 0.23, 0.125], [-0.46, 0.4, 0.42], 0.24, 0.096, 0.056, 0.028, 0.048, 0.02, 0.008);
      // 5. Playful upper-left cute flick tip (exact reference left silhouette!)
      addPetal(headGroup, [-0.268, headCenterY + 0.195, 0.02], [0.05, -0.35, -1.85], 0.155, 0.058, 0.046, -0.02, 0.015, -0.025, 0);
      // 6. Playful upper-right cute flick tip
      addPetal(headGroup, [0.268, headCenterY + 0.195, 0.02], [0.05, 0.35, 1.32], 0.155, 0.058, 0.046, 0.02, 0.015, 0.024, 0);
      // 7. ICONIC TWIN COWLICK TUFTS ON TOP-RIGHT CROWN (exact reference image!)
      addPetal(headGroup, [0.045, headCenterY + 0.292, -0.01], [0.08, 0.15, 2.58], 0.155, 0.046, 0.036, 0.025, 0.01, 0.035, 0);
      addPetal(headGroup, [0.105, headCenterY + 0.275, -0.02], [0.1, 0.2, 2.22], 0.13, 0.036, 0.028, 0.02, 0.01, 0.028, 0);
    } else if (hs === 'parted') {
      // Plush 6/4 Korean curtain-parted clay locks hugging forehead cleanly
      addPetal(headGroup, [-0.025, headCenterY + 0.278, 0.162], [-0.56, -0.14, -0.44], 0.285, 0.118, 0.064, -0.045, 0.06, -0.035, 0.01);
      addPetal(headGroup, [-0.155, headCenterY + 0.245, 0.135], [-0.48, -0.36, -0.34], 0.26, 0.1, 0.058, -0.03, 0.052, -0.02, 0.01);
      addPetal(headGroup, [0.035, headCenterY + 0.278, 0.162], [-0.56, 0.14, 0.42], 0.285, 0.12, 0.064, 0.045, 0.06, 0.035, 0.01);
      addPetal(headGroup, [0.165, headCenterY + 0.242, 0.132], [-0.48, 0.36, 0.34], 0.255, 0.098, 0.058, 0.03, 0.05, 0.02, 0.01);
      // Soft top crown plush wave
      addPetal(headGroup, [0.03, headCenterY + 0.292, 0.0], [0.08, 0.1, 2.62], 0.135, 0.044, 0.034, 0.022, 0.01, 0.025, 0);
    } else if (hs === 'undercut') {
      // Chunky clay swept-up stylish quiff
      addPetal(headGroup, [-0.07, headCenterY + 0.255, 0.185], [-2.18, -0.14, -0.16], 0.3, 0.112, 0.072, -0.015, 0.055, 0.02, -0.025);
      addPetal(headGroup, [0.03, headCenterY + 0.268, 0.195], [-2.22, 0.06, 0.08], 0.33, 0.128, 0.08, 0.02, 0.065, 0.028, -0.03);
      addPetal(headGroup, [0.135, headCenterY + 0.245, 0.165], [-2.12, 0.22, 0.25], 0.275, 0.105, 0.068, 0.028, 0.05, 0.024, -0.02);
    } else if (hs === 'long' || hs === 'wavy') {
      // Adorable plush bangs hugging forehead + rich sculpted clay long/wavy back locks!
      addPetal(headGroup, [-0.145, headCenterY + 0.258, 0.152], [-0.52, -0.28, -0.32], 0.24, 0.098, 0.058, -0.025, 0.055);
      addPetal(headGroup, [-0.01, headCenterY + 0.278, 0.168], [-0.58, -0.02, -0.1], 0.23, 0.11, 0.062, -0.01, 0.06);
      addPetal(headGroup, [0.12, headCenterY + 0.262, 0.155], [-0.54, 0.24, 0.26], 0.24, 0.104, 0.06, 0.028, 0.056);

      hairSwayGroup = new THREE.Group();
      hairSwayGroup.position.set(0, headCenterY + 0.06, -0.16);
      headGroup.add(hairSwayGroup);

      const isWavy = hs === 'wavy';
      const backCols: [number, number, number][] = [
        [-0.24, 0.56, -0.06],
        [-0.125, 0.61, -0.03],
        [0.0, 0.63, 0.0],
        [0.125, 0.61, 0.03],
        [0.24, 0.56, 0.06],
      ];
      for (const [bx, blen, spread] of backCols) {
        addPetal(
          hairSwayGroup,
          [bx, 0.02, -0.08],
          [0.16, 0, spread * 1.4],
          blen,
          0.112,
          0.078,
          isWavy ? Math.sin(bx * 10) * 0.055 : spread * 0.5,
          isWavy ? -0.08 : -0.04,
          isWavy ? spread * 1.2 : spread * 0.6,
          isWavy ? 0.05 : -0.015
        );
      }
    } else if (hs === 'ponytail') {
      // Soft plush bangs + big cute accent ribbon scrunchie + chunky bouncy clay ponytail!
      addPetal(headGroup, [-0.14, headCenterY + 0.258, 0.155], [-0.52, -0.26, -0.28], 0.235, 0.098, 0.058, -0.025, 0.055);
      addPetal(headGroup, [0.005, headCenterY + 0.278, 0.17], [-0.58, 0.02, 0.06], 0.228, 0.112, 0.062, 0.01, 0.06);
      addPetal(headGroup, [0.14, headCenterY + 0.256, 0.15], [-0.52, 0.26, 0.28], 0.235, 0.098, 0.058, 0.025, 0.055);

      const tieGeo = new THREE.TorusGeometry(0.078, 0.028, 12, 22);
      const tie = new THREE.Mesh(tieGeo, accentMat);
      tie.position.set(0, headCenterY + 0.12, -0.33);
      tie.rotation.x = 0.4;
      headGroup.add(tie);
      disposables.push(tieGeo);

      hairSwayGroup = new THREE.Group();
      hairSwayGroup.position.set(0, headCenterY + 0.12, -0.34);
      headGroup.add(hairSwayGroup);

      addPetal(hairSwayGroup, [0, 0.01, -0.01], [0.42, 0, 0], 0.52, 0.135, 0.115, 0, -0.11, 0, -0.05);
      addPetal(hairSwayGroup, [-0.055, 0, -0.02], [0.38, -0.18, 0.2], 0.45, 0.09, 0.08, -0.045, -0.09, -0.025, -0.03);
      addPetal(hairSwayGroup, [0.055, 0, -0.02], [0.38, 0.18, -0.2], 0.45, 0.09, 0.08, 0.045, -0.09, 0.025, -0.03);
    } else if (hs === 'bob') {
      // Adorable plump inward-curling clay bob framing the chubby mochi cheeks!
      addPetal(headGroup, [-0.14, headCenterY + 0.258, 0.155], [-0.52, -0.26, -0.28], 0.235, 0.1, 0.058, -0.025, 0.055);
      addPetal(headGroup, [0.0, headCenterY + 0.278, 0.17], [-0.58, 0.0, -0.04], 0.228, 0.115, 0.062, 0, 0.06);
      addPetal(headGroup, [0.14, headCenterY + 0.258, 0.155], [-0.52, 0.26, 0.28], 0.235, 0.1, 0.058, 0.025, 0.055);

      for (let i = -3; i <= 3; i++) {
        const angle = (i / 3.3) * Math.PI * 0.78;
        const bx = Math.sin(angle) * 0.305;
        const bz = -Math.cos(angle) * 0.295 - 0.02;
        addPetal(
          headGroup,
          [bx, headCenterY + 0.08, bz],
          [0.06, -angle, 0],
          0.38,
          0.108,
          0.076,
          0,
          0.032,
          0,
          0.068 // curls adorably inward around the chin!
        );
      }
    } else if (hs === 'bun') {
      // Sweet parted bangs + big plush round sculpted clay bun + accent silk ribbon
      addPetal(headGroup, [-0.035, headCenterY + 0.275, 0.165], [-0.56, -0.15, -0.38], 0.255, 0.108, 0.06, -0.038, 0.058);
      addPetal(headGroup, [0.035, headCenterY + 0.275, 0.165], [-0.56, 0.15, 0.38], 0.255, 0.108, 0.06, 0.038, 0.058);

      const bunGeo = new THREE.SphereGeometry(0.142, 20, 18);
      bunGeo.scale(1.06, 0.94, 0.96);
      const bun = new THREE.Mesh(bunGeo, hairMat);
      bun.position.set(0, headCenterY + 0.27, -0.24);
      bun.castShadow = true;
      headGroup.add(bun);

      const bunRingGeo = new THREE.TorusGeometry(0.118, 0.024, 10, 22);
      const bunRing = new THREE.Mesh(bunRingGeo, accentMat);
      bunRing.position.set(0, headCenterY + 0.23, -0.21);
      bunRing.rotation.x = 0.65;
      headGroup.add(bunRing);
      disposables.push(bunGeo, bunRingGeo);
    }
  }

  // Nameplate floating cleanly above head (hidden inside CharacterPreview3D when name is empty)
  let nameplate: { sprite: THREE.Sprite; texture: THREE.CanvasTexture } | null = null;
  if (character.characterName && character.characterName.trim().length > 0) {
    nameplate = createNameplateSprite(character.characterName, isSelf);
    root.add(nameplate.sprite);
    disposables.push(nameplate.texture, nameplate.sprite.material);
  }

  // =========================================================================
  // 6. CUTE BOUNCY KINEMATICS & SMOOTH TEXTURE-SWAP EYE BLINKING
  // =========================================================================
  let currentPosture: ChurchPosture = initialPosture;
  let walking = false;
  let walkBlend = 0;
  let walkPhase = phaseOffset;
  let isCurrentlyBlinking = false;

  const applyTargetJoints = (dt: number, elapsed: number, speed: number, instant = false) => {
    const isSit = currentPosture === 'sit';
    const isKneel = currentPosture === 'kneel';
    const isStand = currentPosture === 'stand';

    shadow.visible = isStand;
    if (selfRing) selfRing.visible = isStand;
    if (candleGroup) candleGroup.visible = isStand && !walking;

    const targetWalk = isStand && walking ? Math.min(1, Math.max(0.35, speed / 3.8)) : 0;
    walkBlend = instant ? targetWalk : THREE.MathUtils.damp(walkBlend, targetWalk, 10, dt);

    if (walkBlend > 0.01) {
      const cadenceSpeed = Math.max(2.2, speed || 3.6);
      walkPhase += cadenceSpeed * dt * 3.4;
    }

    const breath = Math.sin(elapsed * 1.55 + phaseOffset);
    const gentleSway = Math.sin(elapsed * 0.78 + phaseOffset * 1.3);
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);

    // Crisp zero-artifact eye blinking via clean texture swap every ~4.0 seconds
    const blinkCycle = (elapsed + phaseOffset * 1.9) % 4.0;
    const shouldBlink = blinkCycle > 3.84;
    if (shouldBlink !== isCurrentlyBlinking) {
      isCurrentlyBlinking = shouldBlink;
      headFaceMat.map = shouldBlink ? faceTex.blinkMap : faceTex.openMap;
      headFaceMat.needsUpdate = true;
    }

    let targetPelvisY = pelvisBaseY;
    let targetPelvisZ = 0;
    let targetPelvisRotZ = 0;
    let targetTorsoRotX = 0;
    let targetTorsoRotY = 0;
    let targetHeadRotX = 0.0;
    let targetHeadRotY = 0;
    let targetHeadRotZ = 0;

    let lHipX = 0;
    let rHipX = 0;
    let lKneeX = 0;
    let rKneeX = 0;
    let lAnkleX = 0;
    let rAnkleX = 0;

    let lShX = 0;
    let rShX = 0;
    // Signature cute relaxed ~24° A-pose arms from the reference image!
    let lShZ = -0.34;
    let rShZ = 0.34;
    let lElbX = -0.1;
    let rElbX = -0.1;
    let lShY = 0;
    let rShY = 0;

    let frontFlapX = -0.04;
    let backFlapX = 0.05;
    let skirtRotX = 0;
    let skirtScaleZ = 1.0;
    let hairSwayX = 0;
    let hairSwayZ = 0;

    if (isSit) {
      // Scale-compensated seat top height (0.495m universal bench/pew cushion top)
      // Thigh underside = (pelvisY - 0.099) * bodyScaleFactor => rests flush ON TOP of seat without sinking!
      const sitPelvisBase = 0.495 / bodyScaleFactor + 0.105;
      targetPelvisY = sitPelvisBase + breath * 0.004;
      // Shift gently forward on seat so big chibi head & hair stay 100% clear of wooden/stone backrest
      targetPelvisZ = 0.055;
      targetTorsoRotX = -0.02 + breath * 0.01;
      targetHeadRotX = -0.015 + breath * 0.012;
      targetHeadRotY = gentleSway * 0.04;

      // Thighs extended horizontally along seat cushion, cute chibi shins hanging freely over front edge
      lHipX = -1.52;
      rHipX = -1.52;
      lKneeX = 1.36;
      rKneeX = 1.36;
      lAnkleX = 0.12;
      rAnkleX = 0.12;

      // Relaxed hands resting cleanly above lap without clipping torso or thighs
      lShX = -0.56;
      rShX = -0.56;
      lShZ = -0.18;
      rShZ = 0.18;
      lShY = 0.34;
      rShY = -0.34;
      lElbX = -0.52;
      rElbX = -0.52;

      frontFlapX = -1.28;
      backFlapX = 0.12;
      skirtRotX = -0.78;
      skirtScaleZ = 1.24;
      hairSwayX = 0.04;
    } else if (isKneel) {
      // Knees & trailing toes rest strictly flush at local y = 0.000
      // (Ground plazas put pos.y = floorY; church pew kneelers put pos.y = 0.195 kneeler cushion top!)
      targetPelvisY = 0.228 + breath * 0.004;
      targetPelvisZ = 0.02;
      targetTorsoRotX = 0.07 + breath * 0.01;
      targetHeadRotX = 0.14 + breath * 0.014;

      lHipX = -0.08;
      rHipX = -0.08;
      lKneeX = 1.56;
      rKneeX = 1.56;
      lAnkleX = 0.56;
      rAnkleX = 0.56;

      // Hands folded gently in prayer at chest height
      lShX = -0.78;
      rShX = -0.78;
      lShZ = -0.08;
      rShZ = 0.08;
      lShY = 0.46;
      rShY = -0.46;
      lElbX = -0.92;
      rElbX = -0.92;

      frontFlapX = -0.14;
      backFlapX = 0.42;
      skirtRotX = 0.14;
      skirtScaleZ = 1.08;
      hairSwayX = -0.06;
    } else {
      // Grounded chibi walk gait: stance foot stays planted at y = 0.000 with natural mid-stance rise
      // and slight contact dip (no floating/skating and no sneaker toes sinking below floor!)
      const strideAmp = 0.52 * walkBlend;
      const armAmp = 0.48 * walkBlend;
      const strideDip = -0.02 * s * s * walkBlend;
      const midStanceLift = Math.abs(c) * 0.012 * walkBlend;

      targetPelvisY = pelvisBaseY + strideDip + midStanceLift + (1 - walkBlend) * breath * 0.006;
      targetPelvisRotZ = s * 0.055 * walkBlend;
      targetTorsoRotX = 0.045 * walkBlend + (1 - walkBlend) * breath * 0.007;
      targetTorsoRotY = -s * 0.09 * walkBlend;
      targetHeadRotX = (1 - walkBlend) * breath * 0.014;
      targetHeadRotY = (1 - walkBlend) * gentleSway * 0.055;
      targetHeadRotZ = (1 - walkBlend) * gentleSway * 0.028 - s * 0.04 * walkBlend;

      lHipX = -s * strideAmp;
      rHipX = s * strideAmp;

      // Clear knee lift on swing phase so chunky sneakers pass cleanly above y = 0
      lKneeX = Math.max(0, -c) * 0.64 * walkBlend + Math.max(0, s) * 0.08 * walkBlend;
      rKneeX = Math.max(0, c) * 0.64 * walkBlend + Math.max(0, -s) * 0.08 * walkBlend;

      // Keep shoe soles level during swing/stance so chunky toes never dig below floor
      lAnkleX = THREE.MathUtils.clamp(-lHipX * 0.34 - lKneeX * 0.46, -0.22, 0.24) * walkBlend;
      rAnkleX = THREE.MathUtils.clamp(-rHipX * 0.34 - rKneeX * 0.46, -0.22, 0.24) * walkBlend;

      if (holdingCandle && walkBlend < 0.25) {
        lShX = -0.68;
        rShX = -0.68;
        lShZ = -0.1;
        rShZ = 0.1;
        lShY = 0.42;
        rShY = -0.42;
        lElbX = -0.78;
        rElbX = -0.78;
      } else {
        const restZ = 0.34 + (1 - walkBlend) * breath * 0.016;
        lShX = s * armAmp + (1 - walkBlend) * breath * 0.014;
        rShX = -s * armAmp + (1 - walkBlend) * breath * 0.014;
        lShZ = -restZ * (1 - walkBlend * 0.32);
        rShZ = restZ * (1 - walkBlend * 0.32);
        lShY = 0.04;
        rShY = -0.04;
        lElbX = -0.12 - Math.max(0, -s) * 0.32 * walkBlend;
        rElbX = -0.12 - Math.max(0, s) * 0.32 * walkBlend;
      }

      frontFlapX = -0.04 - Math.abs(s) * 0.18 * walkBlend;
      backFlapX = 0.05 + Math.abs(s) * 0.22 * walkBlend;
      skirtRotX = -0.03 * walkBlend;
      skirtScaleZ = 1.0 + Math.abs(s) * 0.12 * walkBlend;

      hairSwayX = Math.abs(s) * 0.14 * walkBlend + breath * 0.014;
      hairSwayZ = s * 0.1 * walkBlend + gentleSway * 0.02;
    }

    const rate = 11;
    const d = (curr: number, targ: number) =>
      instant ? targ : THREE.MathUtils.damp(curr, targ, rate, dt);

    pelvisGroup.position.y = d(pelvisGroup.position.y, targetPelvisY);
    pelvisGroup.position.z = d(pelvisGroup.position.z, targetPelvisZ);
    pelvisGroup.rotation.z = d(pelvisGroup.rotation.z, targetPelvisRotZ);

    torsoGroup.rotation.x = d(torsoGroup.rotation.x, targetTorsoRotX);
    torsoGroup.rotation.y = d(torsoGroup.rotation.y, targetTorsoRotY);
    headGroup.rotation.x = d(headGroup.rotation.x, targetHeadRotX);
    headGroup.rotation.y = d(headGroup.rotation.y, targetHeadRotY);
    headGroup.rotation.z = d(headGroup.rotation.z, targetHeadRotZ);

    leftLeg.hip.rotation.x = d(leftLeg.hip.rotation.x, lHipX);
    rightLeg.hip.rotation.x = d(rightLeg.hip.rotation.x, rHipX);
    leftLeg.knee.rotation.x = d(leftLeg.knee.rotation.x, lKneeX);
    rightLeg.knee.rotation.x = d(rightLeg.knee.rotation.x, rKneeX);
    leftLeg.ankle.rotation.x = d(leftLeg.ankle.rotation.x, lAnkleX);
    rightLeg.ankle.rotation.x = d(rightLeg.ankle.rotation.x, rAnkleX);

    leftArm.shoulder.rotation.x = d(leftArm.shoulder.rotation.x, lShX);
    rightArm.shoulder.rotation.x = d(rightArm.shoulder.rotation.x, rShX);
    leftArm.shoulder.rotation.z = d(leftArm.shoulder.rotation.z, lShZ);
    rightArm.shoulder.rotation.z = d(rightArm.shoulder.rotation.z, rShZ);
    leftArm.shoulder.rotation.y = d(leftArm.shoulder.rotation.y, lShY);
    rightArm.shoulder.rotation.y = d(rightArm.shoulder.rotation.y, rShY);
    leftArm.elbow.rotation.x = d(leftArm.elbow.rotation.x, lElbX);
    rightArm.elbow.rotation.x = d(rightArm.elbow.rotation.x, rElbX);

    if (frontFlap) frontFlap.rotation.x = d(frontFlap.rotation.x, frontFlapX);
    if (backFlap) backFlap.rotation.x = d(backFlap.rotation.x, backFlapX);
    if (skirtMesh) {
      skirtMesh.rotation.x = d(skirtMesh.rotation.x, skirtRotX);
      skirtMesh.scale.z = d(skirtMesh.scale.z, skirtScaleZ);
    }
    if (hairSwayGroup) {
      hairSwayGroup.rotation.x = d(hairSwayGroup.rotation.x, hairSwayX);
      hairSwayGroup.rotation.z = d(hairSwayGroup.rotation.z, hairSwayZ);
    }

    if (nameplate) {
      const nameY = (pelvisGroup.position.y + 1.18) * bodyScaleFactor;
      nameplate.sprite.position.set(0, nameY, pelvisGroup.position.z * bodyScaleFactor);
    }

    if (heldFlame) {
      const flick = 0.88 + Math.sin(elapsed * 9.5 + phaseOffset) * 0.14;
      heldFlame.scale.set(0.32 * flick, 0.38 * flick, 1);
    }
  };

  applyTargetJoints(0.016, 0, 0, true);

  return {
    uid: character.uid,
    group: root,
    setWalking: (w: boolean) => {
      walking = w;
      if (w && currentPosture !== 'stand') {
        currentPosture = 'stand';
      }
    },
    setPosture: (posture: ChurchPosture) => {
      if (currentPosture === posture) return;
      currentPosture = posture;
      if (posture !== 'stand') walking = false;
    },
    getPosture: () => currentPosture,
    update: (elapsed: number, delta = 0.016, moveSpeed = 0) => {
      applyTargetJoints(Math.min(Math.max(delta, 0.001), 0.08), elapsed, moveSpeed, false);
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
