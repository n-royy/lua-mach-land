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

export interface LaVangShrineHandle {
  group: THREE.Group;
  seats: HubStoneSeat[];
  clickableBenches: THREE.Mesh[];
  obstacles: { x: number; z: number; radius: number }[];
  walkTarget: THREE.Vector3;
  plazaCenter: THREE.Vector3;
  zoneRadius: number;
  statueLookAt: THREE.Vector3;
  update: (elapsed: number) => void;
}

/**
 * Grand Thánh Địa La Vang Shrine positioned cleanly at a stately, comfortable walking
 * distance (~16.5m) from the Chapel (-11.6, 0, -7.2) — neither cramped nor too far.
 */
export const LA_VANG_POS = new THREE.Vector3(-24.8, 0, 1.8);
export const LA_VANG_YAW = 1.12;

function createWeatheredBrickTexture(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  // Warm historic Quảng Trị mortar base
  ctx.fillStyle = '#5a493e';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offsetX = (r % 2) * (colW * 0.5);
    for (let k = -1; k <= cols; k++) {
      const seed = Math.sin(r * 31.7 + k * 17.3) * 0.5 + 0.5;
      const red = Math.round(148 + seed * 36);
      const green = Math.round(76 + seed * 24);
      const blue = Math.round(54 + seed * 18);
      const bx = k * colW + offsetX + 2;
      const by = r * rowH + 2;
      const bw = colW - 4;
      const bh = rowH - 4;

      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(bx, by, bw, bh);

      // Subtle age patina & moss flecks on ancient tower bricks
      if (seed > 0.78) {
        ctx.fillStyle = 'rgba(46, 62, 44, 0.28)';
        ctx.fillRect(bx, by, bw * 0.5, bh * 0.55);
      } else if (seed < 0.22) {
        ctx.fillStyle = 'rgba(42, 26, 20, 0.25)';
        ctx.fillRect(bx, by, bw, bh);
      }

      const lum = Math.round(165 + seed * 55);
      bctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      bctx.fillRect(bx, by, bw, bh);
    }
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 4);
  albedo.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 4);

  return { albedo, bump };
}

function createLaVangSignSprite(): THREE.Sprite {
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

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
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
  ctx.font = '800 72px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('THÁNH ĐỊA LA VANG', 512, 102);

  ctx.fillStyle = '#BAE6FD';
  ctx.font = '600 33px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('Linh Đài Đức Mẹ · Chạm ghế đá để cầu nguyện', 512, 178);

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
  sprite.scale.set(6.2, 1.85, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/**
 * Helper to build a reusable carved granite stone prayer bench (Ghế Đá) with 3 clickable seats.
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

  // Smooth carved granite seat slab (top y = 0.455m for natural avatar seated legs)
  const slab = new THREE.Mesh(sharedGeos.slab, stoneMat);
  slab.position.set(0, 0.4, 0);
  slab.castShadow = !isMobile;
  slab.receiveShadow = true;
  bGroup.add(slab);

  // Carved stone backrest with gentle ergonomic recline
  const back = new THREE.Mesh(sharedGeos.back, stoneMat);
  back.position.set(0, 0.65, 0.25);
  back.rotation.x = 0.14;
  back.castShadow = !isMobile;
  bGroup.add(back);

  // Subtle decorative stone trim legs & curved armrests
  for (const sx of [-0.84, 0.84]) {
    const leg = new THREE.Mesh(sharedGeos.leg, accentMat);
    leg.position.set(sx, 0.19, 0);
    bGroup.add(leg);
  }
  for (const sx of [-1.06, 1.06]) {
    const arm = new THREE.Mesh(sharedGeos.arm, accentMat);
    arm.position.set(sx, 0.54, 0.04);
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

/**
 * Builds the grand, iconic 3D Thánh Địa La Vang National Marian Shrine:
 * - Scenic lantern-lit pilgrimage promenade branching smoothly from the Chapel road
 * - Wide octagonal travertine & granite pilgrimage plaza with concentric golden inlay
 * - Monumental Linh Đài Đức Mẹ La Vang: 3-step marble dais, 4 fluted marble columns,
 *   tiered Vietnamese lotus-canopy roof, high-res Statue of Our Lady of La Vang,
 *   12 radiant stars, stone altar, white lotus/lily bouquets, and 14 flickering candles
 * - Historic 13.8m Ruined Red-Brick Bell Tower (Tháp Chuông Cổ La Vang) with Gothic arches & bronze bell
 * - Legendary Ancient Banyan Tree (Cây Đa Cổ Thụ La Vang) with hanging aerial roots & lanterns
 * - 4 Peaceful White Doves gently circling overhead
 * - 10 Carved Granite Stone Benches (8 around the Shrine + 2 along the promenade = 30 clickable seats!)
 */
export function buildLaVangShrine(
  textures: ProceduralTexturePack,
  maxAniso = 4,
  isMobile = false
): LaVangShrineHandle {
  const root = new THREE.Group();

  // --- Shared Materials (high PBR material contrast, mobile-efficient reuse) ---
  const brickTex = createWeatheredBrickTexture(maxAniso);
  const brickTowerMat = new THREE.MeshStandardMaterial({
    map: brickTex.albedo,
    bumpMap: brickTex.bump,
    bumpScale: 0.045,
    roughness: 0.86,
    metalness: 0.04,
  });
  const travertineMat = new THREE.MeshStandardMaterial({
    color: 0xd9d2c5,
    map: textures.stoneAlbedo,
    roughness: 0.58,
    metalness: 0.05,
  });
  const creamMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.28,
    metalness: 0.08,
  });
  const graniteSeatMat = new THREE.MeshStandardMaterial({
    color: 0xd7d3cc,
    map: textures.stoneAlbedo,
    roughness: 0.52,
    metalness: 0.06,
  });
  const darkGraniteMat = new THREE.MeshStandardMaterial({
    color: 0x6f6b64,
    roughness: 0.72,
    metalness: 0.08,
  });
  const terracottaRoofMat = new THREE.MeshStandardMaterial({
    color: 0x8f3a29,
    roughness: 0.55,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf8ce72,
    emissive: 0xd97706,
    emissiveIntensity: 0.58,
    roughness: 0.22,
    metalness: 0.88,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x6b4e2e,
    roughness: 0.36,
    metalness: 0.78,
  });
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleAlbedo,
    roughness: 0.76,
    metalness: 0.05,
  });

  // --- 1. Lantern-Lit Pilgrimage Promenade Connecting Left Chapel Road -> Thánh Địa La Vang ---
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

  // Low carved stone lantern bollards flanking the promenade
  const bollardPoleGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.15, 6);
  const bollardLampGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const bollardLampMat = new THREE.MeshBasicMaterial({ color: 0xffe4a0 });
  const bollardCapGeo = new THREE.ConeGeometry(0.24, 0.16, 6);
  for (const t of [0.34, 0.62, 0.88]) {
    const pt = promenadeCurve.getPoint(t);
    const tan = promenadeCurve.getTangent(t);
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    for (const side of [-1, 1]) {
      const lx = pt.x + perp.x * side * 2.15;
      const lz = pt.z + perp.z * side * 2.15;
      const pole = new THREE.Mesh(bollardPoleGeo, darkGraniteMat);
      pole.position.set(lx, 0.575, lz);
      root.add(pole);
      const lamp = new THREE.Mesh(bollardLampGeo, bollardLampMat);
      lamp.position.set(lx, 1.25, lz);
      root.add(lamp);
      const cap = new THREE.Mesh(bollardCapGeo, darkGraniteMat);
      cap.position.set(lx, 1.44, lz);
      root.add(cap);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.glowSprite,
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.set(lx, 1.26, lz);
      halo.scale.set(1.25, 1.25, 1);
      root.add(halo);
    }
  }

  // --- 2. Main La Vang Sanctuary Group ---
  const shrine = new THREE.Group();
  shrine.position.copy(LA_VANG_POS);
  shrine.rotation.y = LA_VANG_YAW;
  root.add(shrine);

  // Grand Octagonal/Circular Pilgrimage Esplanade (R = 9.2m)
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(9.2, 9.5, 0.12, isMobile ? 24 : 44),
    travertineMat
  );
  plazaBase.position.set(0, 0.06, 1.8);
  plazaBase.receiveShadow = true;
  shrine.add(plazaBase);

  const innerMedallion = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 5.7, 0.145, isMobile ? 24 : 36),
    new THREE.MeshStandardMaterial({
      color: 0xe6dfd3,
      map: textures.stoneAlbedo,
      roughness: 0.48,
    })
  );
  innerMedallion.position.set(0, 0.0725, 1.8);
  innerMedallion.receiveShadow = true;
  shrine.add(innerMedallion);

  const plazaGoldRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(8.75, 0.055, 8, isMobile ? 32 : 56),
    goldMat
  );
  plazaGoldRingOuter.rotation.x = Math.PI / 2;
  plazaGoldRingOuter.position.set(0, 0.14, 1.8);
  shrine.add(plazaGoldRingOuter);

  const plazaGoldRingInner = new THREE.Mesh(
    new THREE.TorusGeometry(5.58, 0.045, 8, isMobile ? 28 : 48),
    goldMat
  );
  plazaGoldRingInner.rotation.x = Math.PI / 2;
  plazaGoldRingInner.position.set(0, 0.16, 1.8);
  shrine.add(plazaGoldRingInner);

  // Perimeter Stone Balustrade Pillars with Glowing Lotus Globe Lamps framing the Plaza
  const balusterCount = 10;
  for (let i = 0; i < balusterCount; i++) {
    // Arc around left, back, and right perimeter leaving front pilgrimage entrance wide open
    const a = -Math.PI * 0.85 + (i / (balusterCount - 1)) * (Math.PI * 1.7);
    const bx = Math.sin(a) * 8.95;
    const bz = 1.8 - Math.cos(a) * 8.95;
    // Skip wide front entrance sector so zero pillars ever stand on the incoming pilgrimage promenade
    if (bz > 7.2 && Math.abs(bx) < 5.6) continue;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.05, 0.32), creamMarbleMat);
    post.position.set(bx, 0.62, bz);
    shrine.add(post);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.4), goldMat);
    cap.position.set(bx, 1.18, bz);
    shrine.add(cap);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), bollardLampMat);
    globe.position.set(bx, 1.38, bz);
    shrine.add(globe);
  }

  // --- 3. MONUMENTAL LINH ĐÀI ĐỨC MẸ LA VANG (Centerpiece Sacred Pavilion) ---
  const linhDai = new THREE.Group();
  linhDai.position.set(0, 0, -1.85);
  shrine.add(linhDai);

  // 3-Tiered Semicircular Ceremonial Marble Steps ascending to the Sanctuary Dais
  const stepSpecs = [
    { r: 4.4, h: 0.18, y: 0.18 },
    { r: 3.85, h: 0.18, y: 0.36 },
    { r: 3.3, h: 0.2, y: 0.55 },
  ];
  stepSpecs.forEach((st) => {
    const stepMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(st.r, st.r + 0.12, st.h, isMobile ? 20 : 32),
      creamMarbleMat
    );
    stepMesh.position.y = st.y;
    stepMesh.receiveShadow = true;
    linhDai.add(stepMesh);
  });

  // Curved Back Sanctuary Wall (Half-Cylinder Apse Screen with Luminous Deep-Sapphire & Gold Relief)
  const apseWall = new THREE.Mesh(
    new THREE.CylinderGeometry(2.95, 3.05, 4.4, isMobile ? 16 : 24, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    creamMarbleMat
  );
  apseWall.material.side = THREE.DoubleSide;
  apseWall.position.set(0, 2.85, 0);
  linhDai.add(apseWall);

  const apseInnerGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(2.82, 2.82, 3.9, isMobile ? 14 : 20, 1, true, Math.PI * 0.72, Math.PI * 0.56),
    new THREE.MeshStandardMaterial({
      color: 0x172d54,
      emissive: 0x244c8a,
      emissiveIntensity: 0.72,
      roughness: 0.55,
      side: THREE.BackSide,
    })
  );
  apseInnerGlow.position.set(0, 2.75, 0);
  linhDai.add(apseInnerGlow);

  // 4 Grand Fluted Cream-Marble Columns with Gilded Capitals Supporting the Canopy
  const colPositions: [number, number][] = [
    [-2.45, 1.35],
    [2.45, 1.35],
    [-2.55, -1.25],
    [2.55, -1.25],
  ];
  const colPlinthGeo = new THREE.BoxGeometry(0.58, 0.28, 0.58);
  const colShaftGeo = new THREE.CylinderGeometry(0.18, 0.23, 4.35, isMobile ? 10 : 14);
  const colCapGeo = new THREE.CylinderGeometry(0.32, 0.2, 0.28, 8);
  colPositions.forEach(([cx, cz]) => {
    const plinth = new THREE.Mesh(colPlinthGeo, darkGraniteMat);
    plinth.position.set(cx, 0.78, cz);
    linhDai.add(plinth);
    const shaft = new THREE.Mesh(colShaftGeo, creamMarbleMat);
    shaft.position.set(cx, 3.05, cz);
    shaft.castShadow = !isMobile;
    linhDai.add(shaft);
    const cap = new THREE.Mesh(colCapGeo, goldMat);
    cap.position.set(cx, 5.26, cz);
    linhDai.add(cap);
  });

  // Sweeping Double-Tiered Vietnamese Basilica Canopy Roof (Mái Linh Đài Cong Thanh Thoát)
  const corniceRing = new THREE.Mesh(
    new THREE.CylinderGeometry(3.45, 3.55, 0.28, 8),
    creamMarbleMat
  );
  corniceRing.position.set(0, 5.48, 0.05);
  linhDai.add(corniceRing);

  const corniceTrim = new THREE.Mesh(
    new THREE.TorusGeometry(3.52, 0.075, 8, 8),
    goldMat
  );
  corniceTrim.rotation.x = Math.PI / 2;
  corniceTrim.rotation.z = Math.PI / 8;
  corniceTrim.position.set(0, 5.42, 0.05);
  linhDai.add(corniceTrim);

  const roofLower = new THREE.Mesh(
    new THREE.ConeGeometry(4.25, 1.55, 8),
    terracottaRoofMat
  );
  roofLower.position.set(0, 6.38, 0.05);
  roofLower.rotation.y = Math.PI / 8;
  roofLower.castShadow = !isMobile;
  linhDai.add(roofLower);

  const roofMiddleDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 2.2, 0.55, 8),
    creamMarbleMat
  );
  roofMiddleDrum.position.set(0, 7.12, 0.05);
  linhDai.add(roofMiddleDrum);

  const roofUpper = new THREE.Mesh(
    new THREE.ConeGeometry(2.55, 1.35, 8),
    terracottaRoofMat
  );
  roofUpper.position.set(0, 7.98, 0.05);
  roofUpper.rotation.y = Math.PI / 8;
  linhDai.add(roofUpper);

  // Radiant Golden Cross Finial Crowning the Linh Đài
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), goldMat);
  finialOrb.position.set(0, 8.75, 0.05);
  linhDai.add(finialOrb);
  const finialV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), goldMat);
  finialV.position.set(0, 9.48, 0.05);
  linhDai.add(finialV);
  const finialH = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.14), goldMat);
  finialH.position.set(0, 9.72, 0.05);
  linhDai.add(finialH);

  const canopyCrossHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffdf7a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  canopyCrossHalo.position.set(0, 9.65, 0.08);
  canopyCrossHalo.scale.set(3.2, 3.2, 1);
  linhDai.add(canopyCrossHalo);

  // Sculpted White-Lotus & Cloud Marble Pedestal for Our Lady of La Vang
  const pedTier1 = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.35, 0.34, 12), creamMarbleMat);
  pedTier1.position.set(0, 0.82, -0.58);
  linhDai.add(pedTier1);
  const pedTier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.08, 0.78, 12), creamMarbleMat);
  pedTier2.position.set(0, 1.38, -0.58);
  linhDai.add(pedTier2);
  const pedLotusRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 18), goldMat);
  pedLotusRing.rotation.x = Math.PI / 2;
  pedLotusRing.position.set(0, 1.78, -0.58);
  linhDai.add(pedLotusRing);

  // Bespoke High-Resolution Devotional Statue of Our Lady of La Vang
  const laVangTex = new THREE.TextureLoader().load(
    '/src/assets/images/statue_our_lady_la_vang_1795788464887.jpg'
  );
  laVangTex.colorSpace = THREE.SRGBColorSpace;
  laVangTex.anisotropy = maxAniso;

  // Ornate Gilded Arch Frame Holding the Sacred Portrait
  const frameBack = new THREE.Mesh(new THREE.BoxGeometry(2.18, 2.98, 0.16), goldMat);
  frameBack.position.set(0, 3.28, -0.62);
  linhDai.add(frameBack);

  const statueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.02, 2.78),
    new THREE.MeshBasicMaterial({ map: laVangTex })
  );
  statueFace.position.set(0, 3.28, -0.52);
  linhDai.add(statueFace);

  // 12 Radiant Golden Marian Stars Curving Overhead (Single InstancedMesh!)
  const starInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.085, 0),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 }),
    12
  );
  const sDummy = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const ang = -Math.PI * 0.42 + (i / 11) * (Math.PI * 0.84);
    sDummy.position.set(Math.sin(ang) * 1.48, 3.52 + Math.cos(ang) * 1.48, -0.45);
    sDummy.rotation.set(0, 0, i * 0.4);
    sDummy.updateMatrix();
    starInst.setMatrixAt(i, sDummy.matrix);
  }
  starInst.computeBoundingSphere();
  linhDai.add(starInst);

  // Luminous Golden-Sapphire Halo Aura behind Our Lady of La Vang
  const shrineHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xfde68a,
    transparent: true,
    opacity: 0.66,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shrineHalo = new THREE.Sprite(shrineHaloMat);
  shrineHalo.position.set(0, 3.55, -0.44);
  shrineHalo.scale.set(5.4, 5.4, 1);
  linhDai.add(shrineHalo);

  // Carved Granite Sanctuary Altar (Bàn Thờ) + White Altar Cloth + Candlesticks + Lotus Bouquets
  const altarBase = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.84, 0.82), creamMarbleMat);
  altarBase.position.set(0, 1.07, 1.15);
  linhDai.add(altarBase);
  const altarTop = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 0.96), goldMat);
  altarTop.position.set(0, 1.52, 1.15);
  linhDai.add(altarTop);

  // Twin Lotus & White Lily Floral Arrangements flanking the Altar
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.8 });
  const lotusBloomMat = new THREE.MeshStandardMaterial({
    color: 0xfce7f3,
    emissive: 0xf9a8d4,
    emissiveIntensity: 0.28,
    roughness: 0.35,
  });
  for (const side of [-1, 1]) {
    const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.44, 10), creamMarbleMat);
    urn.position.set(side * 1.62, 0.86, 0.95);
    linhDai.add(urn);
    for (let f = 0; f < 5; f++) {
      const fa = (f / 5) * Math.PI * 2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 5), stemMat);
      stem.position.set(side * 1.62 + Math.cos(fa) * 0.08, 1.18, 0.95 + Math.sin(fa) * 0.08);
      linhDai.add(stem);
      const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 6), lotusBloomMat);
      bloom.rotation.x = Math.PI;
      bloom.position.set(side * 1.62 + Math.cos(fa) * 0.1, 1.38, 0.95 + Math.sin(fa) * 0.1);
      linhDai.add(bloom);
    }
  }

  // Wide Votive Candle Sanctuary Rack at the Foot of the Steps (14 Gently Flickering Candles)
  const rackGroup = new THREE.Group();
  rackGroup.position.set(0, 0.12, 3.05);
  const rackTray = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.09, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x2d241f, roughness: 0.4, metalness: 0.78 })
  );
  rackTray.position.y = 0.56;
  rackGroup.add(rackTray);
  for (const rx of [-1.1, 1.1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.56, 6), bronzeMat);
    leg.position.set(rx, 0.28, 0);
    rackGroup.add(leg);
  }
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.55 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffdf7a });
  const candleFlames: THREE.Mesh[] = [];
  const candleCount = isMobile ? 10 : 14;
  const candleBodyGeo = new THREE.CylinderGeometry(0.028, 0.03, 0.16, 6);
  const candleFlameGeo = new THREE.ConeGeometry(0.022, 0.075, 5);
  for (let c = 0; c < candleCount; c++) {
    const cx = -1.08 + (c / (candleCount - 1)) * 2.16;
    const body = new THREE.Mesh(candleBodyGeo, waxMat);
    body.scale.y = 0.75 + (c % 3) * 0.22;
    body.position.set(cx, 0.68, 0);
    rackGroup.add(body);
    const fl = new THREE.Mesh(candleFlameGeo, flameMat);
    fl.position.set(cx, 0.79 + (c % 3) * 0.02, 0);
    rackGroup.add(fl);
    candleFlames.push(fl);
  }
  linhDai.add(rackGroup);

  // Primary Warm Sanctuary Light Illuminating Our Lady & Stone Benches (1 light on mobile, 2 on desktop)
  const shrineKeyLight = new THREE.PointLight(0xffdc96, 11.5, 24, 1.35);
  shrineKeyLight.position.set(0, 4.4, 2.2);
  linhDai.add(shrineKeyLight);

  // --- 4. THÁP CHUÔNG CỔ LA VANG (Iconic 13.8m Historic Ruined Red-Brick Bell Tower) ---
  const bellTower = new THREE.Group();
  bellTower.position.set(-5.6, 0, -3.6);
  bellTower.rotation.y = 0.22;
  shrine.add(bellTower);

  // Stepped masonry foundation plinth
  const towerPlinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 3.4), darkGraniteMat);
  towerPlinth.position.y = 0.45;
  towerPlinth.receiveShadow = true;
  bellTower.add(towerPlinth);

  // Lower & Middle Historic Brick Tower Shaft
  const towerLower = new THREE.Mesh(new THREE.BoxGeometry(2.75, 5.4, 2.75), brickTowerMat);
  towerLower.position.y = 3.6;
  towerLower.castShadow = !isMobile;
  towerLower.receiveShadow = true;
  bellTower.add(towerLower);

  // Molded sandstone stringcourse belt dividing lower & belfry stories
  const belt1 = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.26, 3.02), travertineMat);
  belt1.position.y = 6.35;
  bellTower.add(belt1);

  // Upper Belfry Open-Arch Story (4 solid corner brick piers leaving open Gothic bell chamber!)
  const pierGeo = new THREE.BoxGeometry(0.76, 4.2, 0.76);
  for (const px of [-0.95, 0.95]) {
    for (const pz of [-0.95, 0.95]) {
      const pier = new THREE.Mesh(pierGeo, brickTowerMat);
      pier.position.set(px, 8.55, pz);
      bellTower.add(pier);
    }
  }

  // Corner Gothic Buttresses along the lower tower
  const buttressGeo = new THREE.BoxGeometry(0.46, 5.8, 0.46);
  for (const bx of [-1.42, 1.42]) {
    for (const bz of [-1.42, 1.42]) {
      const but = new THREE.Mesh(buttressGeo, brickTowerMat);
      but.position.set(bx, 3.4, bz);
      bellTower.add(but);
    }
  }

  // Tall Gothic Arched Window Recesses on lower shaft (warm subtle interior amber glow)
  const archWindowMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    emissive: 0xc27828,
    emissiveIntensity: 0.48,
    roughness: 0.65,
  });
  for (let side = 0; side < 4; side++) {
    const wg = new THREE.Group();
    wg.rotation.y = (side * Math.PI) / 2;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.35), archWindowMat);
    pane.position.set(0, 3.8, 1.39);
    wg.add(pane);
    const archTop = new THREE.Mesh(new THREE.CircleGeometry(0.475, 12, 0, Math.PI), archWindowMat);
    archTop.position.set(0, 4.97, 1.39);
    wg.add(archTop);
    bellTower.add(wg);
  }

  // Suspended Cast-Bronze Historic Bell Inside the Open Belfry Chamber
  const bellBeam = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.24), bronzeMat);
  bellBeam.position.set(0, 9.85, 0);
  bellTower.add(bellBeam);
  const bronzeBell = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.82, 12), bronzeMat);
  bronzeBell.position.set(0, 9.25, 0);
  bellTower.add(bronzeBell);
  const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 8, 14), goldMat);
  bellRim.rotation.x = Math.PI / 2;
  bellRim.position.set(0, 8.86, 0);
  bellTower.add(bellRim);

  // Authentic Stepped Historic Ruined Crown Parapet (evoking the iconic preserved La Vang Bell Tower!)
  const crownBelt = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.28, 2.96), travertineMat);
  crownBelt.position.y = 10.75;
  bellTower.add(crownBelt);

  const ruinBlocks = [
    { x: -0.95, y: 11.45, z: 0.95, sx: 0.85, sy: 1.25, sz: 0.85 },
    { x: 0.95, y: 11.65, z: 0.95, sx: 0.85, sy: 1.65, sz: 0.85 },
    { x: -0.95, y: 11.55, z: -0.95, sx: 0.85, sy: 1.45, sz: 0.85 },
    { x: 0.95, y: 11.3, z: -0.95, sx: 0.85, sy: 0.95, sz: 0.85 },
    { x: 0, y: 11.2, z: 1.05, sx: 1.15, sy: 0.72, sz: 0.55 },
    { x: 0, y: 11.35, z: -1.05, sx: 1.15, sy: 1.0, sz: 0.55 },
  ];
  ruinBlocks.forEach((rb) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(rb.sx, rb.sy, rb.sz), brickTowerMat);
    m.position.set(rb.x, rb.y, rb.z);
    bellTower.add(m);
  });

  // Glowing Golden Cross Atop the Historic Bell Tower
  const tCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 0.18), goldMat);
  tCrossV.position.set(0, 12.6, 0);
  bellTower.add(tCrossV);
  const tCrossH = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.18, 0.18), goldMat);
  tCrossH.position.set(0, 12.98, 0);
  bellTower.add(tCrossH);

  const towerHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  towerHalo.position.set(0, 9.2, 0);
  towerHalo.scale.set(5.2, 5.2, 1);
  bellTower.add(towerHalo);

  if (!isMobile) {
    const towerLight = new THREE.PointLight(0xffb85c, 7.2, 18, 1.5);
    towerLight.position.set(0, 9.2, 1.8);
    bellTower.add(towerLight);
  }

  // --- 5. CÂY ĐA CỔ THỤ LA VANG (Legendary Ancient Banyan Tree with Aerial Roots) ---
  const banyan = new THREE.Group();
  banyan.position.set(5.6, 0, -2.6);
  shrine.add(banyan);

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x453124, roughness: 0.92 });
  const banyanLeafMat = new THREE.MeshStandardMaterial({
    color: 0x22543d,
    roughness: 0.84,
    flatShading: true,
  });
  const banyanLeafLightMat = new THREE.MeshStandardMaterial({
    color: 0x2e6f4e,
    roughness: 0.82,
    flatShading: true,
  });

  // Buttressed gnarled central trunk
  const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.15, 3.8, 9), barkMat);
  mainTrunk.position.y = 1.9;
  banyan.add(mainTrunk);

  // Sweeping gnarled limbs radiating over the right edge of the sanctuary
  const limbCurves = [
    [new THREE.Vector3(0, 3.0, 0), new THREE.Vector3(-1.8, 4.4, 0.6), new THREE.Vector3(-3.4, 4.9, 1.1)],
    [new THREE.Vector3(0, 3.2, 0), new THREE.Vector3(1.6, 4.7, 0.8), new THREE.Vector3(3.1, 5.1, 1.4)],
    [new THREE.Vector3(0, 3.3, 0), new THREE.Vector3(-0.6, 5.0, -1.5), new THREE.Vector3(-1.4, 5.8, -2.6)],
    [new THREE.Vector3(0, 3.1, 0), new THREE.Vector3(1.1, 4.6, -1.4), new THREE.Vector3(2.2, 5.4, -2.3)],
  ];
  limbCurves.forEach((pts) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    banyan.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.24, 6, false), barkMat));
    // Hanging aerial roots (rễ phụ cây đa cổ thụ!)
    const tip = pts[2];
    const mid = pts[1];
    for (const rp of [mid, tip]) {
      const rootLen = rp.y * 0.72;
      const aerialRoot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.048, rootLen, 5),
        barkMat
      );
      aerialRoot.position.set(rp.x * 0.88, rp.y - rootLen * 0.5, rp.z * 0.88);
      banyan.add(aerialRoot);
    }
  });

  // Lush layered banyan canopy puffs
  const canopySpecs = [
    { x: 0, y: 6.2, z: 0, sx: 3.1, sy: 1.65, sz: 2.8, light: false },
    { x: -2.7, y: 5.5, z: 0.9, sx: 2.3, sy: 1.35, sz: 2.1, light: true },
    { x: 2.6, y: 5.6, z: 1.1, sx: 2.2, sy: 1.3, sz: 2.0, light: false },
    { x: -1.1, y: 6.4, z: -2.1, sx: 2.1, sy: 1.35, sz: 1.9, light: true },
    { x: 1.8, y: 6.1, z: -1.9, sx: 2.0, sy: 1.25, sz: 1.9, light: false },
    { x: 0.2, y: 7.3, z: -0.3, sx: 2.2, sy: 1.2, sz: 2.0, light: true },
  ];
  const canopyGeo = new THREE.DodecahedronGeometry(1.0, 1);
  canopySpecs.forEach((cs, idx) => {
    const puff = new THREE.Mesh(canopyGeo, cs.light ? banyanLeafLightMat : banyanLeafMat);
    puff.position.set(cs.x, cs.y, cs.z);
    puff.scale.set(cs.sx, cs.sy, cs.sz);
    puff.rotation.set(idx * 0.2, idx * 0.7, 0);
    banyan.add(puff);
  });

  // Warm hanging golden lanterns under the Ancient Banyan Tree
  for (const [lx, ly, lz] of [
    [-2.5, 4.1, 0.95],
    [2.3, 4.2, 1.05],
    [0.2, 4.0, 1.65],
  ]) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bollardLampMat);
    orb.position.set(lx, ly, lz);
    banyan.add(orb);
  }

  // --- 6. Peaceful White Doves (Chim Bồ Câu Bình An) Circling High Above Thánh Địa La Vang ---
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
      radius: 5.2 + i * 1.15,
      height: 8.8 + (i % 2) * 1.6,
      speed: 0.36 + i * 0.05,
      phase: (i / doveCount) * Math.PI * 2,
    });
  }

  // --- 7. Grand Illuminated Floating Signboard ---
  const signSprite = createLaVangSignSprite();
  signSprite.position.set(0, 11.4, -0.4);
  shrine.add(signSprite);

  // --- 8. 8 Carved Granite Stone Prayer Benches in 2 Amphitheater Arcs + 2 Promenade Stone Benches ---
  shrine.updateMatrixWorld(true);
  const seats: HubStoneSeat[] = [];
  const clickableBenches: THREE.Mesh[] = [];
  const statueWorldTarget = new THREE.Vector3(0, 2.8, -2.35).applyMatrix4(shrine.matrixWorld);

  const sharedBenchGeos = {
    slab: new THREE.BoxGeometry(2.25, 0.11, 0.54),
    back: new THREE.BoxGeometry(2.25, 0.38, 0.09),
    leg: new THREE.BoxGeometry(0.2, 0.38, 0.44),
    arm: new THREE.BoxGeometry(0.11, 0.24, 0.46),
    hit: new THREE.BoxGeometry(2.55, 1.25, 1.05),
  };

  // Two serene concentric rows of carved granite stone benches facing Linh Đài Đức Mẹ La Vang:
  // Inner row (4 benches = 12 seats) + Outer row (4 benches = 12 seats)
  const laVangBenchLayout: { x: number; z: number; rotY: number }[] = [
    // Inner arc (closest to candle rack & altar)
    { x: -3.9, z: 3.15, rotY: 0.68 },
    { x: -1.45, z: 4.15, rotY: 0.24 },
    { x: 1.45, z: 4.15, rotY: -0.24 },
    { x: 3.9, z: 3.15, rotY: -0.68 },
    // Outer amphitheater arc (wide peaceful prayer seating for many pilgrims)
    { x: -5.65, z: 4.55, rotY: 0.72 },
    { x: -2.85, z: 6.15, rotY: 0.34 },
    { x: 2.85, z: 6.15, rotY: -0.34 },
    { x: 5.65, z: 4.55, rotY: -0.72 },
  ];

  laVangBenchLayout.forEach((bs) => {
    const { group: bGroup, hitProxy } = buildCarvedStoneBench(
      graniteSeatMat,
      darkGraniteMat,
      sharedBenchGeos,
      isMobile
    );
    bGroup.position.set(bs.x, 0.12, bs.z);
    bGroup.rotation.y = bs.rotY;
    shrine.add(bGroup);
    bGroup.updateMatrixWorld(true);

    const benchSeatIndices: number[] = [];
    for (const localX of [-0.72, 0, 0.72]) {
      const seatIdx = seats.length;
      benchSeatIndices.push(seatIdx);
      const sitWorld = new THREE.Vector3(localX, 0, -0.02).applyMatrix4(bGroup.matrixWorld);
      sitWorld.y = 0.12;
      const kneelWorld = new THREE.Vector3(localX, 0, -0.58).applyMatrix4(bGroup.matrixWorld);
      kneelWorld.y = 0.12;
      const standWorld = new THREE.Vector3(localX, 0, -0.45).applyMatrix4(bGroup.matrixWorld);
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

  // 2 Additional Scenic Granite Stone Benches Resting Outside the Promenade Edges
  const promenadeBenches: { x: number; z: number; rotY: number; look: THREE.Vector3 }[] = [
    { x: -13.2, z: 4.95, rotY: 0.28, look: new THREE.Vector3(-12.2, 1.2, 0.5) },
    { x: -16.8, z: 0.35, rotY: -2.75, look: new THREE.Vector3(-16.0, 1.2, 3.5) },
  ];
  promenadeBenches.forEach((pb) => {
    const { group: bGroup, hitProxy } = buildCarvedStoneBench(
      graniteSeatMat,
      darkGraniteMat,
      sharedBenchGeos,
      isMobile
    );
    bGroup.position.set(pb.x, 0, pb.z);
    bGroup.rotation.y = pb.rotY;
    root.add(bGroup);
    bGroup.updateMatrixWorld(true);

    const benchSeatIndices: number[] = [];
    for (const localX of [-0.72, 0, 0.72]) {
      const seatIdx = seats.length;
      benchSeatIndices.push(seatIdx);
      const sitWorld = new THREE.Vector3(localX, 0, -0.02).applyMatrix4(bGroup.matrixWorld);
      sitWorld.y = 0;
      const kneelWorld = new THREE.Vector3(localX, 0, -0.58).applyMatrix4(bGroup.matrixWorld);
      kneelWorld.y = 0;
      const standWorld = new THREE.Vector3(localX, 0, -0.45).applyMatrix4(bGroup.matrixWorld);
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

  // World collision obstacles for Linh Đài Dais, Historic Bell Tower, and Ancient Banyan Trunk
  const linhDaiCenterWorld = new THREE.Vector3(0, 0, -1.85).applyMatrix4(shrine.matrixWorld);
  const bellTowerWorld = new THREE.Vector3(-5.6, 0, -3.6).applyMatrix4(shrine.matrixWorld);
  const banyanWorld = new THREE.Vector3(5.6, 0, -2.6).applyMatrix4(shrine.matrixWorld);
  const walkTarget = new THREE.Vector3(0, 0, 7.6).applyMatrix4(shrine.matrixWorld);
  walkTarget.y = 0;
  const plazaCenter = new THREE.Vector3(0, 0, 1.8).applyMatrix4(shrine.matrixWorld);
  plazaCenter.y = 0;

  return {
    group: root,
    seats,
    clickableBenches,
    obstacles: [
      { x: linhDaiCenterWorld.x, z: linhDaiCenterWorld.z, radius: 4.35 },
      { x: bellTowerWorld.x, z: bellTowerWorld.z, radius: 2.15 },
      { x: banyanWorld.x, z: banyanWorld.z, radius: 1.45 },
    ],
    walkTarget,
    plazaCenter,
    zoneRadius: 10.8,
    statueLookAt: statueWorldTarget,
    update: (elapsed: number) => {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.75);
      shrineHaloMat.opacity = 0.56 + pulse * 0.22;
      shrineKeyLight.intensity = 10.8 + pulse * 1.3;
      canopyCrossHalo.scale.setScalar(3.0 + pulse * 0.45);
      starInst.rotation.z = Math.sin(elapsed * 0.4) * 0.025;

      for (let i = 0; i < candleFlames.length; i++) {
        candleFlames[i].scale.y = 0.86 + Math.sin(elapsed * 7.2 + i * 1.25) * 0.18;
      }

      // Gentle bronze bell micro-sway
      bronzeBell.rotation.z = Math.sin(elapsed * 0.9) * 0.04;

      // Peaceful white doves gliding in slow circles overhead
      for (let i = 0; i < doves.length; i++) {
        const d = doves[i];
        const a = elapsed * d.speed + d.phase;
        const dx = Math.cos(a) * d.radius;
        const dz = -1.4 + Math.sin(a) * (d.radius * 0.82);
        const dy = d.height + Math.sin(elapsed * 1.3 + d.phase) * 0.45;
        d.root.position.set(dx, dy, dz);
        d.root.rotation.y = Math.atan2(-Math.sin(a) * d.radius, Math.cos(a) * d.radius * 0.82);
        const flap = Math.sin(elapsed * 7.5 + d.phase * 3.0) * 0.52;
        d.leftWing.rotation.z = flap;
        d.rightWing.rotation.z = -flap;
      }
    },
  };
}
