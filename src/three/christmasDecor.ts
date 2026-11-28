import * as THREE from 'three';
import type { ProceduralTexturePack } from './proceduralTextures';

export interface ChristmasDecorUpdateHandle {
  group: THREE.Group;
  update: (elapsed: number, nightFactor?: number) => void;
}

const _dummy = new THREE.Object3D();
const _tint = new THREE.Color();

let cachedCandyStripeTex: THREE.CanvasTexture | null = null;

function getCandyStripeTexture(): THREE.CanvasTexture {
  if (cachedCandyStripeTex) return cachedCandyStripeTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff9f2';
  ctx.fillRect(0, 0, 256, 256);

  // Classic peppermint crimson & gold pinstripes
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 34;
  for (let i = -256; i < 512; i += 86) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 5;
  for (let i = -256; i < 512; i += 86) {
    ctx.beginPath();
    ctx.moveTo(i + 20, 0);
    ctx.lineTo(i + 276, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  cachedCandyStripeTex = tex;
  return tex;
}

/**
 * Creates a GPU-shader Points material for individually-twinkling sparkling fairy lights
 * with soft 4-point star flare bloom (zero CPU per-bulb loops!).
 */
function createTwinklingLightsMaterial(baseSize: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNightBoost: { value: 1.0 },
      uBaseSize: { value: baseSize },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uBaseSize;
      uniform float uPixelRatio;
      attribute vec3 aColor;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = aColor;
        float wave = 0.5 + 0.5 * sin(uTime * (2.2 + mod(aPhase, 2.4)) + aPhase * 18.0);
        float sparkle = pow(wave, 2.6);
        vTwinkle = 0.42 + 0.58 * sparkle;

        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (uBaseSize * (0.8 + 0.55 * sparkle)) * uPixelRatio / max(1.0, -mv.z);
      }
    `,
    fragmentShader: `
      uniform float uNightBoost;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float d = length(p);
        if (d > 0.5) discard;
        // Soft round core + delicate 4-point diamond star flare
        float core = exp(-d * d * 24.0);
        float starH = exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 6.5);
        float starV = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 6.5);
        float flare = clamp(core + (starH + starV) * 0.42, 0.0, 1.0);
        float alpha = flare * vTwinkle * (0.48 + uNightBoost * 0.52);
        vec3 col = mix(vColor, vec3(1.0, 0.99, 0.94), core * 0.65);
        gl_FragColor = vec4(col * (0.95 + uNightBoost * 0.5), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Builds a dazzling, richly detailed Christmas Tree with:
 * - 5 full snow-frosted evergreen tiers + spiraling golden tinsel ribbon garland
 * - Radiant 8-point Golden Bethlehem Star topper with dual-layer glow halo
 * - Glossy metallic ruby/gold/sapphire/pearl baubles (InstancedMesh)
 * - Dense GPU-animated individually twinkling multi-color star-flare fairy lights
 * - Deluxe wrapped gift boxes with 3D metallic ribbon bows on a crimson-gold tree skirt
 */
export function buildWarmChristmasTree(
  textures: ProceduralTexturePack,
  options: {
    scale?: number;
    withGifts?: boolean;
    isMobile?: boolean;
  } = {}
): { group: THREE.Group; update: (elapsed: number, nightFactor?: number) => void } {
  const tree = new THREE.Group();
  const s = options.scale ?? 1.0;
  const isMobile = options.isMobile ?? false;

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x422918,
    roughness: 0.9,
  });
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x154d2f,
    roughness: 0.78,
    metalness: 0.04,
    flatShading: true,
  });
  const snowTipMat = new THREE.MeshStandardMaterial({
    color: 0xf6faff,
    emissive: 0x9bb8d8,
    emissiveIntensity: 0.08,
    roughness: 0.85,
  });
  const starGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b2,
    emissive: 0xffc436,
    emissiveIntensity: 1.85,
    roughness: 0.14,
    metalness: 0.94,
  });
  const tinselGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffdf7a,
    emissive: 0xe69b24,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.9,
  });

  // Crimson velvet tree skirt with golden trim ring
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.4, 0.1, 16),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.84 })
  );
  skirt.position.y = 0.05;
  tree.add(skirt);

  const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.035, 6, 20), tinselGoldMat);
  skirtTrim.rotation.x = Math.PI / 2;
  skirtTrim.position.y = 0.08;
  tree.add(skirtTrim);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 1.05, 8), trunkMat);
  trunk.position.y = 0.55;
  tree.add(trunk);

  // 5 layered lush pine tiers with soft frosted snow rims
  const tiers = [
    { y: 1.48, r: 1.65, h: 1.75 },
    { y: 2.34, r: 1.38, h: 1.56 },
    { y: 3.12, r: 1.12, h: 1.38 },
    { y: 3.82, r: 0.84, h: 1.2 },
    { y: 4.44, r: 0.54, h: 1.02 },
  ];
  const seg = isMobile ? 9 : 12;
  tiers.forEach((t, idx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, seg), pineMat);
    cone.position.y = t.y;
    cone.rotation.y = idx * 0.42;
    tree.add(cone);

    const frost = new THREE.Mesh(
      new THREE.TorusGeometry(t.r * 0.9, 0.052, 5, seg),
      snowTipMat
    );
    frost.rotation.x = Math.PI / 2;
    frost.position.y = t.y - t.h * 0.44;
    tree.add(frost);
  });

  // Spiraling brushed-gold tinsel ribbon garland sweeping gracefully around the entire tree
  const garlandPts: THREE.Vector3[] = [];
  const garlandSteps = isMobile ? 44 : 68;
  for (let i = 0; i <= garlandSteps; i++) {
    const t = i / garlandSteps;
    const y = 0.72 + t * 3.92;
    const r = THREE.MathUtils.lerp(1.56, 0.24, t);
    const a = t * Math.PI * 10.5;
    garlandPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const garlandCurve = new THREE.CatmullRomCurve3(garlandPts);
  const garlandMesh = new THREE.Mesh(
    new THREE.TubeGeometry(garlandCurve, garlandSteps, 0.034, 5, false),
    tinselGoldMat
  );
  tree.add(garlandMesh);

  // Radiant 8-Point Golden Bethlehem Star Topper with dual-layer celestial halo
  const starGroup = new THREE.Group();
  starGroup.position.y = 5.14;
  const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), starGoldMat);
  starCore.scale.set(1.0, 1.35, 0.42);
  starGroup.add(starCore);
  const starCross = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), starGoldMat);
  starCross.rotation.z = Math.PI / 4;
  starCross.scale.set(1.22, 0.92, 0.42);
  starGroup.add(starCross);
  const starCross2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), starGoldMat);
  starCross2.rotation.y = Math.PI / 2;
  starCross2.scale.set(1.0, 1.25, 0.42);
  starGroup.add(starCross2);

  const starHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffdf7a,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starHalo = new THREE.Sprite(starHaloMat);
  starHalo.scale.set(3.2, 3.2, 1);
  starGroup.add(starHalo);

  const starInnerHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffffff,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starInnerHalo = new THREE.Sprite(starInnerHaloMat);
  starInnerHalo.scale.set(1.45, 1.45, 1);
  starGroup.add(starInnerHalo);
  tree.add(starGroup);

  // Glossy Metallic Mirror-Finish Christmas Baubles (InstancedMesh)
  const baubleCount = isMobile ? 32 : 52;
  const baubleGeo = new THREE.SphereGeometry(0.095, 8, 8);
  const baubleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x3b1f08,
    emissiveIntensity: 0.3,
    roughness: 0.14,
    metalness: 0.86,
  });
  const baubleInst = new THREE.InstancedMesh(baubleGeo, baubleMat, baubleCount);
  const palette = [0xe11d48, 0xfbbf24, 0xfff7e6, 0x38bdf8, 0xdc2626, 0x34d399, 0xf59e0b];

  for (let i = 0; i < baubleCount; i++) {
    const t = i / baubleCount;
    const y = 0.8 + t * 3.85;
    const radius = THREE.MathUtils.lerp(1.52, 0.28, t);
    const angle = i * 2.39996;
    _dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(0.82 + (i % 3) * 0.18);
    _dummy.updateMatrix();
    baubleInst.setMatrixAt(i, _dummy.matrix);
    _tint.setHex(palette[i % palette.length]);
    baubleInst.setColorAt(i, _tint);
  }
  baubleInst.instanceMatrix.needsUpdate = true;
  if (baubleInst.instanceColor) baubleInst.instanceColor.needsUpdate = true;
  baubleInst.computeBoundingSphere();
  tree.add(baubleInst);

  // Dense GPU-Animated Individually-Twinkling Multi-Color Star-Flare Fairy Lights
  const fairyCount = isMobile ? 64 : 110;
  const fPos = new Float32Array(fairyCount * 3);
  const fCol = new Float32Array(fairyCount * 3);
  const fPhase = new Float32Array(fairyCount);
  const fairyPalette = [0xffe082, 0xfff8dc, 0xff6b81, 0x7dd3fc, 0xfbbf24, 0x6ee7b7];

  for (let i = 0; i < fairyCount; i++) {
    const t = i / fairyCount;
    const y = 0.72 + t * 4.02;
    const radius = THREE.MathUtils.lerp(1.62, 0.28, t) + ((i % 3) - 1) * 0.04;
    const angle = t * Math.PI * 14 + (i % 2) * 0.45;
    fPos[i * 3] = Math.cos(angle) * radius;
    fPos[i * 3 + 1] = y;
    fPos[i * 3 + 2] = Math.sin(angle) * radius;

    _tint.setHex(fairyPalette[i % fairyPalette.length]);
    fCol[i * 3] = _tint.r;
    fCol[i * 3 + 1] = _tint.g;
    fCol[i * 3 + 2] = _tint.b;
    fPhase[i] = i * 0.73 + (i % 7) * 0.41;
  }
  const fairyGeo = new THREE.BufferGeometry();
  fairyGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fairyGeo.setAttribute('aColor', new THREE.BufferAttribute(fCol, 3));
  fairyGeo.setAttribute('aPhase', new THREE.BufferAttribute(fPhase, 1));
  const fairyMat = createTwinklingLightsMaterial(isMobile ? 26.0 : 32.0);
  const fairyPoints = new THREE.Points(fairyGeo, fairyMat);
  tree.add(fairyPoints);

  // Deluxe Wrapped Christmas Gift Boxes with Sculpted Ribbon Bows tucked under the tree
  if (options.withGifts) {
    const giftSpecs = [
      { x: 0.78, z: 0.72, w: 0.48, h: 0.36, d: 0.44, c: 0xb91c1c, r: 0.25 },
      { x: -0.74, z: 0.76, w: 0.42, h: 0.46, d: 0.4, c: 0x166534, r: -0.35 },
      { x: 0.1, z: 1.02, w: 0.52, h: 0.3, d: 0.38, c: 0xf8efe0, r: 0.12 },
      { x: -0.98, z: -0.22, w: 0.42, h: 0.34, d: 0.42, c: 0x1d4ed8, r: 0.5 },
      { x: 0.96, z: -0.18, w: 0.38, h: 0.4, d: 0.36, c: 0xd97706, r: -0.45 },
      { x: 0.62, z: 0.74, w: 0.26, h: 0.24, d: 0.26, c: 0xe11d48, r: 0.6, yOff: 0.36 },
    ];
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xffe07a,
      emissive: 0xa16207,
      emissiveIntensity: 0.38,
      roughness: 0.24,
      metalness: 0.88,
    });
    giftSpecs.forEach((g) => {
      const boxGroup = new THREE.Group();
      boxGroup.position.set(g.x, g.h / 2 + 0.08 + (g.yOff ?? 0), g.z);
      boxGroup.rotation.y = g.r;

      const box = new THREE.Mesh(
        new THREE.BoxGeometry(g.w, g.h, g.d),
        new THREE.MeshStandardMaterial({ color: g.c, roughness: 0.48, metalness: 0.12 })
      );
      boxGroup.add(box);

      const rib1 = new THREE.Mesh(
        new THREE.BoxGeometry(g.w + 0.02, g.h + 0.02, 0.06),
        ribbonMat
      );
      const rib2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, g.h + 0.02, g.d + 0.02),
        ribbonMat
      );
      boxGroup.add(rib1, rib2);

      // Sculpted 3D ribbon bow loops on top of each gift
      for (const side of [-1, 1]) {
        const bowLoop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 5, 10), ribbonMat);
        bowLoop.position.set(side * 0.055, g.h / 2 + 0.045, 0);
        bowLoop.rotation.y = side * 0.45;
        boxGroup.add(bowLoop);
      }
      tree.add(boxGroup);
    });
  }

  tree.scale.setScalar(s);

  return {
    group: tree,
    update: (elapsed: number, nightFactor = 1) => {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + s * 4.0);
      fairyMat.uniforms.uTime.value = elapsed;
      fairyMat.uniforms.uNightBoost.value = nightFactor;
      starHaloMat.opacity = (0.38 + nightFactor * 0.56) * (0.85 + pulse * 0.22);
      starInnerHaloMat.opacity = (0.42 + nightFactor * 0.48) * (0.88 + pulse * 0.18);
      starGoldMat.emissiveIntensity = 0.8 + nightFactor * 1.25 + pulse * 0.25;
      tinselGoldMat.emissiveIntensity = 0.18 + nightFactor * 0.55;
      starGroup.rotation.y = elapsed * 0.5;
    },
  };
}

/**
 * Builds an illuminated peppermint-striped Candy Cane (Kẹo Gậy Giáng Sinh) with soft halo.
 */
function buildCandyCane(textures: ProceduralTexturePack, height = 1.55): THREE.Group {
  const cane = new THREE.Group();
  const h = height;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, h * 0.78, 0),
    new THREE.Vector3(0.06, h * 0.96, 0),
    new THREE.Vector3(0.24, h, 0),
    new THREE.Vector3(0.36, h * 0.88, 0),
    new THREE.Vector3(0.34, h * 0.72, 0),
  ]);
  const stripeTex = getCandyStripeTexture();
  const caneMat = new THREE.MeshStandardMaterial({
    map: stripeTex,
    emissiveMap: stripeTex,
    emissive: new THREE.Color(0xfff1dc),
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.08,
  });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.062, 8, false), caneMat);
  cane.add(mesh);

  // Small crimson velvet bow tied around the cane neck
  const bowMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 7), bowMat);
  bow.scale.set(1.5, 0.75, 0.6);
  bow.position.set(0, h * 0.66, 0.05);
  cane.add(bow);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffd28a,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.set(0.16, h * 0.86, 0);
  halo.scale.set(1.05, 1.05, 1);
  cane.add(halo);
  return cane;
}

/**
 * Builds a charming Snowman Family (Người Tuyết Giáng Sinh) with crimson knit scarf,
 * top hat with holly berry, glowing brass lantern, and mini baby snowman.
 */
function buildSnowmanFamily(textures: ProceduralTexturePack): {
  group: THREE.Group;
  update: (elapsed: number, nightFactor: number) => void;
} {
  const group = new THREE.Group();

  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8ff,
    emissive: 0xcbdcf0,
    emissiveIntensity: 0.1,
    roughness: 0.82,
    metalness: 0.02,
  });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.6 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const scarfRedMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.78 });
  const beanieGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.85,
  });
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x4b2e1a, roughness: 0.9 });

  // Soft snow mound grounding both snowmen
  const snowMound = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 0.14, 16), snowMat);
  snowMound.position.y = 0.07;
  group.add(snowMound);

  // --- Parent Snowman ---
  const papa = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 12), snowMat);
  s1.position.y = 0.56;
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), snowMat);
  s2.position.y = 1.28;
  const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), snowMat);
  s3.position.y = 1.86;
  papa.add(s1, s2, s3);

  // Crimson scarf + hanging tail
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.075, 8, 16), scarfRedMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 1.6;
  papa.add(scarfRing);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.05), scarfRedMat);
  scarfTail.position.set(0.2, 1.32, 0.28);
  scarfTail.rotation.z = 0.16;
  papa.add(scarfTail);

  // Carrot nose, coal eyes & buttons
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.26, 8), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.86, 0.36);
  papa.add(nose);
  for (const sx of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), coalMat);
    eye.position.set(sx, 1.94, 0.26);
    papa.add(eye);
  }
  for (const by of [1.15, 1.32, 1.48]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), coalMat);
    btn.position.set(0, by, 0.41);
    papa.add(btn);
  }

  // Classic Top Hat with golden ribbon band
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 14), coalMat);
  hatBrim.position.set(0, 2.12, 0);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.08, 14), scarfRedMat);
  hatBand.position.set(0, 2.18, 0);
  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.42, 14), coalMat);
  hatCrown.position.set(0, 2.34, 0);
  papa.add(hatBrim, hatBand, hatCrown);

  // Twig arms — right arm holds a warm glowing Christmas lantern!
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.72, 6), twigMat);
  leftArm.position.set(-0.56, 1.42, 0.05);
  leftArm.rotation.z = 1.05;
  papa.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.76, 6), twigMat);
  rightArm.position.set(0.58, 1.42, 0.14);
  rightArm.rotation.z = -1.1;
  papa.add(rightArm);

  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.2, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe494 })
  );
  lanternGlass.position.set(0.86, 1.36, 0.22);
  papa.add(lanternGlass);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.1, 6), goldTrimMat);
  lanternCap.position.set(0.86, 1.5, 0.22);
  papa.add(lanternCap);

  const lanternHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffc966,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lanternHalo = new THREE.Sprite(lanternHaloMat);
  lanternHalo.position.set(0.86, 1.36, 0.22);
  lanternHalo.scale.set(1.85, 1.85, 1);
  papa.add(lanternHalo);
  group.add(papa);

  // --- Cute Mini Baby Snowman ---
  const baby = new THREE.Group();
  baby.position.set(-0.88, 0, 0.38);
  baby.rotation.y = 0.28;
  baby.scale.setScalar(0.58);
  const bs1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), snowMat);
  bs1.position.y = 0.54;
  const bs2 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), snowMat);
  bs2.position.y = 1.2;
  const bNose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 6), carrotMat);
  bNose.rotation.x = Math.PI / 2;
  bNose.position.set(0, 1.2, 0.36);
  const bBeanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    beanieGreenMat
  );
  bBeanie.position.y = 1.26;
  const bPom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), goldTrimMat);
  bPom.position.y = 1.66;
  const bScarf = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.08, 6, 14), scarfRedMat);
  bScarf.rotation.x = Math.PI / 2;
  bScarf.position.y = 0.94;
  baby.add(bs1, bs2, bNose, bBeanie, bPom, bScarf);
  group.add(baby);

  return {
    group,
    update: (elapsed: number, nightFactor: number) => {
      const sway = Math.sin(elapsed * 1.4) * 0.035;
      papa.rotation.z = sway;
      baby.rotation.z = -sway * 1.3;
      lanternHaloMat.opacity = (0.28 + nightFactor * 0.56) * (0.9 + Math.sin(elapsed * 4.5) * 0.1);
    },
  };
}

/**
 * Builds a luminous Champagne-Gold Christmas Reindeer & Crimson Gift Sleigh
 * (Tuần Lộc Ánh Sáng & Cỗ Xe Quà Giáng Sinh).
 */
function buildGlowingReindeerAndSleigh(textures: ProceduralTexturePack): {
  group: THREE.Group;
  update: (elapsed: number, nightFactor: number) => void;
} {
  const group = new THREE.Group();

  const goldWireMat = new THREE.MeshStandardMaterial({
    color: 0xffe69c,
    emissive: 0xf5a623,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.92,
  });
  const crimsonSleighMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x5c0d0d,
    emissiveIntensity: 0.25,
    roughness: 0.34,
    metalness: 0.25,
  });
  const snowPadMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.85 });

  // Soft winter snow cushion underneath
  const snowBase = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.45, 0.12, 18), snowPadMat);
  snowBase.scale.set(1.2, 1, 0.82);
  snowBase.position.set(0, 0.06, 0);
  group.add(snowBase);

  // --- Sculpted Illuminated Golden Reindeer ---
  const deer = new THREE.Group();
  deer.position.set(-1.15, 0.1, 0.12);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 6, 12), goldWireMat);
  torso.rotation.z = Math.PI / 2;
  torso.position.set(0, 0.96, 0);
  deer.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.62, 10), goldWireMat);
  neck.position.set(-0.42, 1.34, 0);
  neck.rotation.z = 0.34;
  deer.add(neck);

  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.22, 6, 10), goldWireMat);
  head.rotation.z = Math.PI / 2 + 0.18;
  head.position.set(-0.62, 1.62, 0);
  deer.add(head);

  // Glowing Rudolph ruby red nose!
  const rubyNose = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b3b })
  );
  rubyNose.position.set(-0.82, 1.6, 0);
  deer.add(rubyNose);

  // Branching Golden Antlers
  for (const side of [-1, 1]) {
    const antlerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.54, 1.72, side * 0.08),
      new THREE.Vector3(-0.46, 2.02, side * 0.24),
      new THREE.Vector3(-0.56, 2.28, side * 0.36),
    ]);
    deer.add(new THREE.Mesh(new THREE.TubeGeometry(antlerCurve, 8, 0.024, 5, false), goldWireMat));
    const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.26, 5), goldWireMat);
    tine.position.set(-0.5, 2.08, side * 0.18);
    tine.rotation.z = 0.52;
    deer.add(tine);
  }

  // 4 Graceful Reindeer Legs
  const legPos: [number, number, number][] = [
    [-0.32, 0.45, 0.14],
    [-0.32, 0.45, -0.14],
    [0.32, 0.45, 0.14],
    [0.32, 0.45, -0.14],
  ];
  legPos.forEach(([lx, ly, lz], idx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.88, 6), goldWireMat);
    leg.position.set(lx, ly, lz);
    if (idx === 0) leg.rotation.z = 0.28; // graceful prancing front hoof
    deer.add(leg);
  });

  // Crimson Festive Collar with Golden Bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.036, 6, 12), crimsonSleighMat);
  collar.position.set(-0.34, 1.15, 0);
  collar.rotation.y = Math.PI / 2;
  deer.add(collar);

  const deerHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffd773,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const deerHalo = new THREE.Sprite(deerHaloMat);
  deerHalo.position.set(-0.2, 1.35, 0);
  deerHalo.scale.set(3.1, 3.1, 1);
  deer.add(deerHalo);
  group.add(deer);

  // --- Ornate Crimson & Gold Santa Sleigh Loaded with Wrapped Gifts ---
  const sleigh = new THREE.Group();
  sleigh.position.set(0.85, 0.1, 0);

  // Curved Golden Runners
  for (const sz of [-0.52, 0.52]) {
    const runnerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.05, 0.34, sz),
      new THREE.Vector3(-0.75, 0.08, sz),
      new THREE.Vector3(0.95, 0.08, sz),
      new THREE.Vector3(1.18, 0.22, sz),
    ]);
    sleigh.add(new THREE.Mesh(new THREE.TubeGeometry(runnerCurve, 16, 0.038, 6, false), goldWireMat));
  }

  // Crimson Sleigh Hull & Curved Backrest
  const sleighHull = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.54, 1.02), crimsonSleighMat);
  sleighHull.position.set(0.08, 0.46, 0);
  sleigh.add(sleighHull);

  const sleighTrim = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.07, 1.08), goldWireMat);
  sleighTrim.position.set(0.08, 0.75, 0);
  sleigh.add(sleighTrim);

  const sleighBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 1.02), crimsonSleighMat);
  sleighBack.position.set(0.88, 0.82, 0);
  sleighBack.rotation.z = -0.22;
  sleigh.add(sleighBack);

  // Piled festive gift boxes inside the sleigh
  const sleighGifts = [
    { x: 0.25, y: 0.94, z: -0.2, w: 0.44, h: 0.42, d: 0.42, c: 0x166534 },
    { x: -0.15, y: 0.88, z: 0.18, w: 0.4, h: 0.34, d: 0.38, c: 0x1d4ed8 },
    { x: 0.48, y: 0.92, z: 0.22, w: 0.36, h: 0.38, d: 0.36, c: 0xfef3c7 },
    { x: 0.12, y: 1.24, z: 0.0, w: 0.34, h: 0.3, d: 0.34, c: 0xe11d48 },
  ];
  sleighGifts.forEach((g) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(g.w, g.h, g.d),
      new THREE.MeshStandardMaterial({ color: g.c, roughness: 0.48 })
    );
    m.position.set(g.x, g.y, g.z);
    m.rotation.y = 0.25;
    sleigh.add(m);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(g.w + 0.02, g.h + 0.02, 0.05), goldWireMat);
    rib.position.copy(m.position);
    rib.rotation.copy(m.rotation);
    sleigh.add(rib);
  });

  // Glowing golden reins connecting reindeer to sleigh
  for (const rz of [-0.14, 0.14]) {
    const reinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.48, 1.22, rz),
      new THREE.Vector3(-0.65, 0.92, rz * 1.8),
      new THREE.Vector3(0.08, 0.84, rz * 2.5),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(reinCurve, 10, 0.015, 5, false), goldWireMat));
  }

  group.add(sleigh);

  return {
    group,
    update: (elapsed: number, nightFactor: number) => {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.4);
      goldWireMat.emissiveIntensity = 0.35 + nightFactor * 0.95 + pulse * 0.18;
      deerHaloMat.opacity = (0.2 + nightFactor * 0.48) * (0.88 + pulse * 0.2);
      deer.position.y = 0.1 + Math.sin(elapsed * 1.8) * 0.025;
    },
  };
}

/**
 * Builds a reusable lush evergreen & twinkling golden-light Christmas Garland Swag
 * for exterior Church portico & Recreation Pavilion eaves (never inside the church!).
 */
export function buildFestiveGarlandSwag(
  width: number,
  sag = 0.28,
  segments = 16
): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-width / 2, 0, 0),
    new THREE.Vector3(-width * 0.25, -sag * 0.78, 0.04),
    new THREE.Vector3(0, -sag, 0.06),
    new THREE.Vector3(width * 0.25, -sag * 0.78, 0.04),
    new THREE.Vector3(width / 2, 0, 0),
  ]);
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x165332,
    roughness: 0.84,
    flatShading: true,
  });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segments, 0.078, 6, false), pineMat));

  const lightColors = [0xffe082, 0xfff8dc, 0xff6b81, 0x7dd3fc];
  const bulbGeo = new THREE.SphereGeometry(0.042, 6, 6);
  const bulbs = 9;
  for (let i = 1; i < bulbs; i++) {
    const pt = curve.getPoint(i / bulbs);
    const bulb = new THREE.Mesh(
      bulbGeo,
      new THREE.MeshBasicMaterial({ color: lightColors[i % lightColors.length] })
    );
    bulb.position.set(pt.x, pt.y - 0.04, pt.z + 0.06);
    g.add(bulb);
  }
  return g;
}

/**
 * Builds a traditional evergreen Christmas Wreath with crimson velvet bow & warm golden berries.
 */
export function buildChristmasWreath(radius = 0.62): THREE.Group {
  const wreath = new THREE.Group();

  const pineRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.23, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0x165332,
      roughness: 0.84,
      flatShading: true,
    })
  );
  wreath.add(pineRing);

  const goldRibbonRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.06, 6, 20),
    new THREE.MeshStandardMaterial({
      color: 0xffd970,
      emissive: 0xc27814,
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  goldRibbonRing.position.z = radius * 0.18;
  wreath.add(goldRibbonRing);

  const bowMat = new THREE.MeshStandardMaterial({
    color: 0xc81e1e,
    emissive: 0x450a0a,
    emissiveIntensity: 0.28,
    roughness: 0.5,
  });
  const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.17, 8, 8), bowMat);
  bowCenter.position.set(0, -radius * 0.96, radius * 0.22);
  wreath.add(bowCenter);

  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.22, 8, 8), bowMat);
    loop.scale.set(1.45, 0.78, 0.5);
    loop.position.set(side * radius * 0.29, -radius * 0.94, radius * 0.22);
    loop.rotation.z = side * 0.35;
    wreath.add(loop);

    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.16, radius * 0.62, 0.04),
      bowMat
    );
    tail.position.set(side * radius * 0.16, -radius * 1.3, radius * 0.19);
    tail.rotation.z = side * 0.22;
    wreath.add(tail);
  }

  // Alternating warm golden & ruby sparkling lights around the wreath
  const goldBerryMat = new THREE.MeshBasicMaterial({ color: 0xffe694 });
  const redBerryMat = new THREE.MeshBasicMaterial({ color: 0xff5e6c });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.085, 6, 6),
      i % 3 === 0 ? redBerryMat : goldBerryMat
    );
    b.position.set(Math.cos(a) * radius, Math.sin(a) * radius, radius * 0.24);
    wreath.add(b);
  }

  return wreath;
}

/**
 * Builds a soft, peaceful, GPU-shader falling winter snowfall (zero CPU per-particle loops!).
 */
export function buildGentleSnowfall(options: {
  count: number;
  width: number;
  height: number;
  depth: number;
  centerZ?: number;
  minY?: number;
}): ChristmasDecorUpdateHandle {
  const group = new THREE.Group();
  const { count, width, height, depth, centerZ = 0, minY = 0.2 } = options;

  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * width;
    positions[i * 3 + 1] = minY + Math.random() * height;
    positions[i * 3 + 2] = centerZ + (Math.random() - 0.5) * depth;
    seeds[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHeight: { value: height },
      uMinY: { value: minY },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.8) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uHeight;
      uniform float uMinY;
      uniform float uPixelRatio;
      attribute float aSeed;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float speed = 0.45 + aSeed * 0.65;
        p.y = uMinY + mod(p.y - uMinY - uTime * speed, uHeight);
        p.x += sin(uTime * (0.55 + aSeed * 0.45) + aSeed * 31.4) * 0.55;
        p.z += cos(uTime * (0.45 + aSeed * 0.35) + aSeed * 21.7) * 0.42;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (13.0 + aSeed * 16.0) * uPixelRatio / max(1.0, -mv.z);

        float fadeBottom = smoothstep(uMinY, uMinY + 1.2, p.y);
        float fadeTop = 1.0 - smoothstep(uMinY + uHeight - 1.4, uMinY + uHeight, p.y);
        vAlpha = fadeBottom * fadeTop * (0.56 + aSeed * 0.34);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 1.6);
        gl_FragColor = vec4(1.0, 0.98, 0.95, soft * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);

  return {
    group,
    update: (elapsed: number) => {
      mat.uniforms.uTime.value = elapsed;
    },
  };
}

/**
 * Builds the dazzling, enchanting outdoor Christmas Wonderland for the Crossroads Hub:
 * - 4 Lush Sparkling Christmas Trees with golden tinsel, multi-color star-flare fairy lights,
 *   metallic baubles, Bethlehem stars, and 3D bow-wrapped gifts
 * - High-clearance Sparkling Icicle Fairy-Light Curtain spanning behind the Koi Pond between the 2 grand rear trees
 * - Illuminated Golden Reindeer & Crimson Gift Sleigh on the right outer meadow
 * - Cozy Illuminated Snowman Family with glowing brass lantern on the left outer meadow
 * - Peppermint-striped illuminated Candy Canes framing the meadow & plaza edges
 * - Twinkling golden holiday bokeh sparkles & gentle winter snowfall
 * (Zero obstruction of the Church, Saint Joseph Koi Pond, or Pavilion!)
 */
export function buildHubChristmasDecor(
  textures: ProceduralTexturePack,
  isMobile: boolean
): ChristmasDecorUpdateHandle {
  const group = new THREE.Group();
  const updaters: ((elapsed: number, nightFactor: number) => void)[] = [];

  // 1. 4 Dazzling Christmas Trees framing the outer meadow & Koi Pond backdrop
  const treeSpecs = [
    { x: -6.2, z: -12.8, scale: 1.45, gifts: true },
    { x: 6.2, z: -12.8, scale: 1.45, gifts: true },
    { x: -12.2, z: 11.8, scale: 1.06, gifts: true },
    { x: 12.2, z: 11.8, scale: 1.06, gifts: true },
  ];

  treeSpecs.forEach((ts) => {
    const t = buildWarmChristmasTree(textures, {
      scale: ts.scale,
      withGifts: ts.gifts,
      isMobile,
    });
    t.group.position.set(ts.x, 0, ts.z);
    group.add(t.group);
    updaters.push(t.update);
  });

  // 2. High-Clearance Sparkling Icicle Fairy-Light Curtain Arch spanning between the two grand rear trees
  //    (High above y = 5.2..7.6m behind the Koi Pond — breathtaking shimmering backdrop, zero occlusion!)
  const curtainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6.2, 6.8, -12.8),
    new THREE.Vector3(-3.0, 5.85, -13.2),
    new THREE.Vector3(0, 5.55, -13.35),
    new THREE.Vector3(3.0, 5.85, -13.2),
    new THREE.Vector3(6.2, 6.8, -12.8),
  ]);
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0xffdf7a,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    metalness: 0.85,
  });
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curtainCurve, 28, 0.028, 5, false), wireMat));

  // Hanging icicle light strands + floating golden star medallions along the rear curtain
  const strandCols = isMobile ? 15 : 23;
  const iciclePositions: number[] = [];
  const icicleColors: number[] = [];
  const iciclePhases: number[] = [];
  const iciclePalette = [0xffe89e, 0xffffff, 0x93c5fd, 0xffd166];

  for (let i = 0; i <= strandCols; i++) {
    const t = i / strandCols;
    const topPt = curtainCurve.getPoint(t);
    const drops = i % 2 === 0 ? 5 : 3;
    for (let d = 0; d < drops; d++) {
      iciclePositions.push(topPt.x, topPt.y - d * 0.28, topPt.z);
      _tint.setHex(iciclePalette[(i + d) % iciclePalette.length]);
      icicleColors.push(_tint.r, _tint.g, _tint.b);
      iciclePhases.push(i * 0.55 + d * 0.9);
    }
  }
  const icicleGeo = new THREE.BufferGeometry();
  icicleGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(iciclePositions), 3));
  icicleGeo.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(icicleColors), 3));
  icicleGeo.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(iciclePhases), 1));
  const icicleMat = createTwinklingLightsMaterial(isMobile ? 28.0 : 34.0);
  const iciclePoints = new THREE.Points(icicleGeo, icicleMat);
  group.add(iciclePoints);

  // 3 Hanging Illuminated Golden Star Medallions suspended along the rear arch
  const starMedallionMat = new THREE.MeshStandardMaterial({
    color: 0xfff0a8,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.16,
    metalness: 0.9,
  });
  const hangingStars: THREE.Mesh[] = [];
  for (const st of [0.25, 0.5, 0.75]) {
    const pt = curtainCurve.getPoint(st);
    const sm = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), starMedallionMat);
    sm.scale.set(1.0, 1.35, 0.35);
    sm.position.set(pt.x, pt.y - 0.52, pt.z);
    group.add(sm);
    hangingStars.push(sm);
  }

  // 3. Cozy Illuminated Snowman Family on the Left-Front Outer Meadow (100% clear of La Vang corridor!)
  const snowmanFamily = buildSnowmanFamily(textures);
  snowmanFamily.group.position.set(-9.2, 0, 11.4);
  snowmanFamily.group.rotation.y = 0.62;
  group.add(snowmanFamily.group);
  updaters.push(snowmanFamily.update);

  // 4. Illuminated Champagne-Gold Reindeer & Crimson Gift Sleigh on the Right-Front Outer Meadow
  const reindeerSleigh = buildGlowingReindeerAndSleigh(textures);
  reindeerSleigh.group.position.set(9.6, 0, 11.2);
  reindeerSleigh.group.rotation.y = -0.58;
  group.add(reindeerSleigh.group);
  updaters.push(reindeerSleigh.update);

  // 5. Peppermint-Striped Illuminated Candy Canes framing the outer festive corners (clear of benches & paths!)
  const candySpots: { x: number; z: number; rotY: number; h: number }[] = [
    { x: -6.8, z: 11.6, rotY: 0.4, h: 1.5 },
    { x: 6.8, z: 11.6, rotY: Math.PI - 0.4, h: 1.5 },
    { x: -10.4, z: 12.6, rotY: 0.5, h: 1.35 },
    { x: 10.4, z: 12.6, rotY: Math.PI - 0.5, h: 1.35 },
    { x: -4.6, z: -11.6, rotY: 0.35, h: 1.65 },
    { x: 4.6, z: -11.6, rotY: Math.PI - 0.35, h: 1.65 },
  ];
  candySpots.forEach((cs) => {
    const cane = buildCandyCane(textures, cs.h);
    cane.position.set(cs.x, 0, cs.z);
    cane.rotation.y = cs.rotY;
    group.add(cane);
  });

  // 7. Sparkling Ambient Holiday Light Points (rear pond glow + front festive meadow glow)
  const holidayGlow = new THREE.PointLight(0xffcf6e, 5.4, 26, 1.35);
  holidayGlow.position.set(0, 5.2, -10.5);
  group.add(holidayGlow);

  let frontHolidayGlow: THREE.PointLight | null = null;
  if (!isMobile) {
    frontHolidayGlow = new THREE.PointLight(0xffbe5c, 4.2, 22, 1.45);
    frontHolidayGlow.position.set(0, 3.8, 9.6);
    group.add(frontHolidayGlow);
  }

  // 8. Shimmering Golden Holiday Bokeh Starlight Floating Gently Above the Courtyard
  const bokehCount = isMobile ? 48 : 96;
  const bPos = new Float32Array(bokehCount * 3);
  const bCol = new Float32Array(bokehCount * 3);
  const bPhase = new Float32Array(bokehCount);
  const bokehPalette = [0xffe082, 0xfff5d6, 0xff94a8, 0x93c5fd];
  for (let i = 0; i < bokehCount; i++) {
    bPos[i * 3] = (Math.random() - 0.5) * 32;
    bPos[i * 3 + 1] = 1.2 + Math.random() * 8.5;
    bPos[i * 3 + 2] = -14 + Math.random() * 26;
    _tint.setHex(bokehPalette[i % bokehPalette.length]);
    bCol[i * 3] = _tint.r;
    bCol[i * 3 + 1] = _tint.g;
    bCol[i * 3 + 2] = _tint.b;
    bPhase[i] = Math.random() * 10;
  }
  const bokehGeo = new THREE.BufferGeometry();
  bokehGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bokehGeo.setAttribute('aColor', new THREE.BufferAttribute(bCol, 3));
  bokehGeo.setAttribute('aPhase', new THREE.BufferAttribute(bPhase, 1));
  const bokehMat = createTwinklingLightsMaterial(isMobile ? 22.0 : 28.0);
  const bokehPoints = new THREE.Points(bokehGeo, bokehMat);
  bokehPoints.frustumCulled = false;
  group.add(bokehPoints);

  // 9. Peaceful Gentle Snowfall Drifting Across the Courtyard
  const snow = buildGentleSnowfall({
    count: isMobile ? 190 : 420,
    width: 46,
    height: 16,
    depth: 40,
    centerZ: -1,
  });
  group.add(snow.group);
  updaters.push((el) => snow.update(el));

  return {
    group,
    update: (elapsed: number, nightFactor = 1) => {
      for (const fn of updaters) fn(elapsed, nightFactor);
      icicleMat.uniforms.uTime.value = elapsed;
      icicleMat.uniforms.uNightBoost.value = nightFactor;
      bokehMat.uniforms.uTime.value = elapsed * 0.65;
      bokehMat.uniforms.uNightBoost.value = nightFactor;

      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.9);
      wireMat.emissiveIntensity = 0.2 + nightFactor * 0.7;
      starMedallionMat.emissiveIntensity = 0.6 + nightFactor * 1.15 + pulse * 0.25;
      for (let i = 0; i < hangingStars.length; i++) {
        hangingStars[i].rotation.y = elapsed * 0.8 + i * 1.1;
      }
      holidayGlow.intensity = (1.1 + nightFactor * 4.8) * (0.92 + pulse * 0.14);
      if (frontHolidayGlow) {
        frontHolidayGlow.intensity = (0.8 + nightFactor * 3.8) * (0.94 + pulse * 0.12);
      }
    },
  };
}

/**
 * Adds warm, reverent Christmas cathedral decorations (retained for optional sanctuary use).
 */
export function buildSoloChurchChristmasDecor(
  textures: ProceduralTexturePack,
  isMobile: boolean
): ChristmasDecorUpdateHandle {
  const group = new THREE.Group();
  const updaters: ((elapsed: number) => void)[] = [];

  for (const side of [-1, 1]) {
    const tree = buildWarmChristmasTree(textures, {
      scale: 1.24,
      withGifts: false,
      isMobile,
    });
    tree.group.position.set(side * 8.45, 0, -10.8);
    group.add(tree.group);
    updaters.push((el) => tree.update(el, 1));
  }

  return {
    group,
    update: (elapsed: number) => {
      for (const fn of updaters) fn(elapsed);
    },
  };
}

/**
 * Adds cozy Christmas trees & gentle festive snowfall to any of the 4 Admin Sanctuaries.
 */
export function buildSanctuaryChristmasDecor(
  textures: ProceduralTexturePack,
  options: {
    floorY: number;
    leftPos: [number, number];
    rightPos: [number, number];
    withSnow: boolean;
    isMobile: boolean;
  }
): ChristmasDecorUpdateHandle {
  const group = new THREE.Group();
  const updaters: ((elapsed: number) => void)[] = [];

  const leftTree = buildWarmChristmasTree(textures, {
    scale: 1.18,
    withGifts: true,
    isMobile: options.isMobile,
  });
  leftTree.group.position.set(options.leftPos[0], options.floorY, options.leftPos[1]);
  group.add(leftTree.group);
  updaters.push((el) => leftTree.update(el, 1));

  const rightTree = buildWarmChristmasTree(textures, {
    scale: 1.18,
    withGifts: true,
    isMobile: options.isMobile,
  });
  rightTree.group.position.set(options.rightPos[0], options.floorY, options.rightPos[1]);
  group.add(rightTree.group);
  updaters.push((el) => rightTree.update(el, 1));

  if (options.withSnow) {
    const snow = buildGentleSnowfall({
      count: options.isMobile ? 130 : 280,
      width: 34,
      height: 15,
      depth: 32,
      centerZ: 2,
      minY: options.floorY + 0.15,
    });
    group.add(snow.group);
    updaters.push((el) => snow.update(el));
  }

  return {
    group,
    update: (elapsed: number) => {
      for (const fn of updaters) fn(elapsed);
    },
  };
}
