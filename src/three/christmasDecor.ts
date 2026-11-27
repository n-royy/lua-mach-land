import * as THREE from 'three';
import type { ProceduralTexturePack } from './proceduralTextures';

export interface ChristmasDecorUpdateHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
}

const _dummy = new THREE.Object3D();
const _tint = new THREE.Color();

/**
 * Builds a warm, lush, multi-tier Christmas Tree with:
 * - Sculpted pine tiers + snow-frosted accents
 * - Radiant Golden Bethlehem Star topper + warm glow halo
 * - GPU-instanced crimson/gold/pearl ornaments & warm twinkling fairy lights
 * - Cozy wrapped gift boxes at the base (optional)
 */
export function buildWarmChristmasTree(
  textures: ProceduralTexturePack,
  options: {
    scale?: number;
    withGifts?: boolean;
    isMobile?: boolean;
  } = {}
): { group: THREE.Group; update: (elapsed: number) => void } {
  const tree = new THREE.Group();
  const s = options.scale ?? 1.0;
  const isMobile = options.isMobile ?? false;

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x422918,
    roughness: 0.9,
  });
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x164a2e,
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
  });
  const snowTipMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.92,
  });
  const starGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfff0a8,
    emissive: 0xffc436,
    emissiveIntensity: 1.7,
    roughness: 0.16,
    metalness: 0.92,
  });

  // Trunk & decorative woven tree skirt base
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.32, 0.1, 14),
    new THREE.MeshStandardMaterial({ color: 0x8b1d24, roughness: 0.88 })
  );
  skirt.position.y = 0.05;
  tree.add(skirt);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.05, 8), trunkMat);
  trunk.position.y = 0.55;
  tree.add(trunk);

  // 4 layered conical pine tiers
  const tiers = [
    { y: 1.55, r: 1.55, h: 1.85 },
    { y: 2.55, r: 1.28, h: 1.65 },
    { y: 3.45, r: 0.98, h: 1.42 },
    { y: 4.22, r: 0.64, h: 1.15 },
  ];
  const seg = isMobile ? 8 : 11;
  tiers.forEach((t, idx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, seg), pineMat);
    cone.position.y = t.y;
    cone.rotation.y = idx * 0.45;
    tree.add(cone);

    // Soft snow-frosted rim collar
    const frost = new THREE.Mesh(
      new THREE.TorusGeometry(t.r * 0.88, 0.055, 5, seg),
      snowTipMat
    );
    frost.rotation.x = Math.PI / 2;
    frost.position.y = t.y - t.h * 0.44;
    tree.add(frost);
  });

  // Radiant Golden Bethlehem Star Topper
  const starGroup = new THREE.Group();
  starGroup.position.y = 4.92;
  const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), starGoldMat);
  starCore.scale.set(1, 1.25, 0.45);
  starGroup.add(starCore);
  const starCross = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), starGoldMat);
  starCross.rotation.z = Math.PI / 4;
  starCross.scale.set(1.15, 0.9, 0.45);
  starGroup.add(starCross);

  const starHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffe285,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starHalo = new THREE.Sprite(starHaloMat);
  starHalo.scale.set(2.35, 2.35, 1);
  starGroup.add(starHalo);
  tree.add(starGroup);

  // GPU-Instanced Christmas Baubles (Crimson, Gold, Warm Pearl, Amber)
  const baubleCount = isMobile ? 22 : 38;
  const baubleGeo = new THREE.SphereGeometry(0.088, 7, 7);
  const baubleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x4a2408,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.72,
  });
  const baubleInst = new THREE.InstancedMesh(baubleGeo, baubleMat, baubleCount);
  const palette = [0xdc2626, 0xfbbf24, 0xfff5db, 0xe11d48, 0xf59e0b];

  for (let i = 0; i < baubleCount; i++) {
    const t = i / baubleCount;
    const y = 0.85 + t * 3.65;
    const radius = THREE.MathUtils.lerp(1.42, 0.32, t);
    const angle = i * 2.39996; // Golden-angle spiral distribution
    _dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(0.85 + (i % 3) * 0.14);
    _dummy.updateMatrix();
    baubleInst.setMatrixAt(i, _dummy.matrix);
    _tint.setHex(palette[i % palette.length]);
    baubleInst.setColorAt(i, _tint);
  }
  baubleInst.instanceMatrix.needsUpdate = true;
  if (baubleInst.instanceColor) baubleInst.instanceColor.needsUpdate = true;
  baubleInst.computeBoundingSphere();
  tree.add(baubleInst);

  // Warm Twinkling Spiral Fairy Lights (InstancedMesh)
  const lightCount = isMobile ? 28 : 48;
  const bulbGeo = new THREE.SphereGeometry(0.052, 6, 6);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe7a0 });
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lightCount);

  for (let i = 0; i < lightCount; i++) {
    const t = i / lightCount;
    const y = 0.78 + t * 3.85;
    const radius = THREE.MathUtils.lerp(1.48, 0.34, t);
    const angle = t * Math.PI * 11; // 5.5 warm glowing spirals
    _dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    bulbInst.setMatrixAt(i, _dummy.matrix);
    _tint.setHex(i % 3 === 0 ? 0xffd166 : i % 3 === 1 ? 0xfff3cc : 0xff9f43);
    bulbInst.setColorAt(i, _tint);
  }
  bulbInst.instanceMatrix.needsUpdate = true;
  if (bulbInst.instanceColor) bulbInst.instanceColor.needsUpdate = true;
  bulbInst.computeBoundingSphere();
  tree.add(bulbInst);

  // Cozy Wrapped Christmas Gift Boxes tucked under the tree
  if (options.withGifts) {
    const giftSpecs = [
      { x: 0.72, z: 0.65, w: 0.44, h: 0.34, d: 0.42, c: 0xb91c1c, r: 0.25 },
      { x: -0.68, z: 0.72, w: 0.38, h: 0.42, d: 0.38, c: 0x166534, r: -0.35 },
      { x: 0.12, z: 0.94, w: 0.48, h: 0.28, d: 0.36, c: 0xf5e9d4, r: 0.12 },
      { x: -0.92, z: -0.25, w: 0.4, h: 0.32, d: 0.4, c: 0xd97706, r: 0.5 },
    ];
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xffd56b,
      emissive: 0x925e14,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.8,
    });
    giftSpecs.forEach((g) => {
      const boxGroup = new THREE.Group();
      boxGroup.position.set(g.x, g.h / 2 + 0.08, g.z);
      boxGroup.rotation.y = g.r;

      const box = new THREE.Mesh(
        new THREE.BoxGeometry(g.w, g.h, g.d),
        new THREE.MeshStandardMaterial({ color: g.c, roughness: 0.62 })
      );
      boxGroup.add(box);

      const rib1 = new THREE.Mesh(
        new THREE.BoxGeometry(g.w + 0.02, g.h + 0.02, 0.065),
        ribbonMat
      );
      const rib2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, g.h + 0.02, g.d + 0.02),
        ribbonMat
      );
      boxGroup.add(rib1, rib2);
      tree.add(boxGroup);
    });
  }

  tree.scale.setScalar(s);

  return {
    group: tree,
    update: (elapsed: number) => {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + s * 4.0);
      starHaloMat.opacity = 0.68 + pulse * 0.26;
      starGroup.rotation.y = elapsed * 0.45;
      bulbMat.color.setHSL(0.115, 0.95, 0.72 + pulse * 0.12);
    },
  };
}

/**
 * Builds a traditional evergreen Christmas Wreath with crimson velvet bow & warm golden berries.
 */
export function buildChristmasWreath(radius = 0.62): THREE.Group {
  const wreath = new THREE.Group();

  const pineRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.22, 8, 22),
    new THREE.MeshStandardMaterial({
      color: 0x165332,
      roughness: 0.85,
      flatShading: true,
    })
  );
  wreath.add(pineRing);

  const bowMat = new THREE.MeshStandardMaterial({
    color: 0xc81e1e,
    emissive: 0x450a0a,
    emissiveIntensity: 0.25,
    roughness: 0.55,
  });
  // Crimson bow at top or bottom of wreath
  const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.16, 8, 8), bowMat);
  bowCenter.position.set(0, -radius * 0.96, radius * 0.2);
  wreath.add(bowCenter);

  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.2, 8, 8), bowMat);
    loop.scale.set(1.4, 0.75, 0.5);
    loop.position.set(side * radius * 0.28, -radius * 0.94, radius * 0.2);
    loop.rotation.z = side * 0.35;
    wreath.add(loop);

    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.16, radius * 0.58, 0.04),
      bowMat
    );
    tail.position.set(side * radius * 0.16, -radius * 1.28, radius * 0.18);
    tail.rotation.z = side * 0.22;
    wreath.add(tail);
  }

  // Warm golden berry lights around wreath ring
  const berryMat = new THREE.MeshBasicMaterial({ color: 0xffe28a });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.08, 6, 6), berryMat);
    b.position.set(Math.cos(a) * radius, Math.sin(a) * radius, radius * 0.22);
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
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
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
        gl_PointSize = (12.0 + aSeed * 14.0) * uPixelRatio / max(1.0, -mv.z);

        float fadeBottom = smoothstep(uMinY, uMinY + 1.2, p.y);
        float fadeTop = 1.0 - smoothstep(uMinY + uHeight - 1.4, uMinY + uHeight, p.y);
        vAlpha = fadeBottom * fadeTop * (0.52 + aSeed * 0.34);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 1.7);
        gl_FragColor = vec4(1.0, 0.97, 0.92, soft * vAlpha);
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
 * Adds festive warm Christmas decorations to the Crossroads Hub:
 * - 2 Grand illuminated Christmas trees with presents flanking the reflection pond (never blocking paths/signs!)
 * - 2 Smaller cozy festive trees near the entrance plaza
 * - Wreaths with crimson ribbons above the Chapel & Recreation entrances
 * - Gentle winter snowfall across the twilight courtyard
 */
export function buildHubChristmasDecor(
  textures: ProceduralTexturePack,
  isMobile: boolean
): ChristmasDecorUpdateHandle {
  const group = new THREE.Group();
  const updaters: ((elapsed: number) => void)[] = [];

  // 2 Grand Christmas Trees flanking the pond & central courtyard (completely clear of pathways & signboards)
  const treeSpecs = [
    { x: -5.2, z: -9.8, scale: 1.38, gifts: true },
    { x: 5.2, z: -9.8, scale: 1.38, gifts: true },
    { x: -6.4, z: 7.4, scale: 0.96, gifts: true },
    { x: 6.4, z: 7.4, scale: 0.96, gifts: true },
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

  // Warm Christmas Wreath hanging on the central wooden signpost
  const postWreath = buildChristmasWreath(0.36);
  postWreath.position.set(0, 1.55, 2.34);
  group.add(postWreath);

  // Soft warm holiday ambient glow light near the central pond & Christmas trees
  const holidayGlow = new THREE.PointLight(0xffc966, 4.2, 22, 1.4);
  holidayGlow.position.set(0, 4.2, -7.8);
  group.add(holidayGlow);

  // Peaceful gentle snowfall drifting across the courtyard
  const snow = buildGentleSnowfall({
    count: isMobile ? 160 : 360,
    width: 44,
    height: 16,
    depth: 38,
    centerZ: -1,
  });
  group.add(snow.group);
  updaters.push(snow.update);

  return {
    group,
    update: (elapsed: number) => {
      for (const fn of updaters) fn(elapsed);
      holidayGlow.intensity = 3.9 + Math.sin(elapsed * 1.9) * 0.35;
    },
  };
}

/**
 * Adds warm, reverent Christmas cathedral decorations inside the Solo Church:
 * - Twin grand illuminated Christmas trees framing the left & right flanks of the Sanctuary (outside the 3 statues)
 * - Festive pine & golden berry garland draped across the front of the High Altar
 * - Christmas wreaths with crimson bows hanging on the stone colonnade pillars & rear doors
 */
export function buildSoloChurchChristmasDecor(
  textures: ProceduralTexturePack,
  isMobile: boolean
): ChristmasDecorUpdateHandle {
  const group = new THREE.Group();
  const updaters: ((elapsed: number) => void)[] = [];

  // Twin majestic Sanctuary Christmas Trees (framing outside Virgin Mary & Saint Joseph, zero statue occlusion!)
  for (const side of [-1, 1]) {
    const tree = buildWarmChristmasTree(textures, {
      scale: 1.24,
      withGifts: false,
      isMobile,
    });
    tree.group.position.set(side * 8.45, 0, -10.8);
    group.add(tree.group);
    updaters.push(tree.update);

    // Secondary cozy trees near the rear nave entrance
    const rearTree = buildWarmChristmasTree(textures, {
      scale: 0.96,
      withGifts: true,
      isMobile,
    });
    rearTree.group.position.set(side * 6.8, 0, 15.2);
    group.add(rearTree.group);
    updaters.push(rearTree.update);
  }

  // Evergreen Christmas Wreaths mounted on alternating nave colonnade pillars
  const wreathZs = [-9.2, -0.6, 8.0, 16.2];
  for (const wz of wreathZs) {
    for (const side of [-1, 1]) {
      const wreath = buildChristmasWreath(0.46);
      wreath.position.set(side * 7.12, 3.35, wz);
      wreath.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      group.add(wreath);
    }
  }

  // Festive evergreen & gold garland swags along the front of the High Altar mensa
  const garlandMat = new THREE.MeshStandardMaterial({
    color: 0x165332,
    roughness: 0.84,
    flatShading: true,
  });
  const berryGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe28a });
  const bowRedMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.55 });

  for (const segX of [-1.25, 0, 1.25]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(segX - 0.62, 1.48, -9.66),
      new THREE.Vector3(segX, 1.22, -9.63),
      new THREE.Vector3(segX + 0.62, 1.48, -9.66),
    ]);
    const swag = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 12, 0.075, 6, false),
      garlandMat
    );
    group.add(swag);

    for (let k = 1; k <= 4; k++) {
      const pt = curve.getPoint(k / 5);
      const lightBulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), berryGlowMat);
      lightBulb.position.set(pt.x, pt.y, pt.z + 0.06);
      group.add(lightBulb);
    }
  }
  for (const bx of [-1.85, -0.62, 0.62, 1.85]) {
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), bowRedMat);
    bow.scale.set(1.3, 0.9, 0.6);
    bow.position.set(bx, 1.48, -9.62);
    group.add(bow);
  }

  // Grand Wreath above the rear cathedral entrance doors
  const doorWreath = buildChristmasWreath(0.68);
  doorWreath.position.set(0, 4.15, 18.28);
  doorWreath.rotation.y = Math.PI;
  group.add(doorWreath);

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
  updaters.push(leftTree.update);

  const rightTree = buildWarmChristmasTree(textures, {
    scale: 1.18,
    withGifts: true,
    isMobile: options.isMobile,
  });
  rightTree.group.position.set(options.rightPos[0], options.floorY, options.rightPos[1]);
  group.add(rightTree.group);
  updaters.push(rightTree.update);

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
    updaters.push(snow.update);
  }

  return {
    group,
    update: (elapsed: number) => {
      for (const fn of updaters) fn(elapsed);
    },
  };
}
