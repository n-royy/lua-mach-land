import * as THREE from 'three';
import type { BoxObstacle } from './laVangShrine';
import type { ProceduralTexturePack } from './proceduralTextures';

export type LuaMachInteractTab = 'trophies' | 'vouchers';
export type LuaMachNearbyArea = 'trophies' | 'vouchers' | 'both' | null;

export interface LuaMachZoneHandle {
  group: THREE.Group;
  obstacles: { x: number; z: number; radius: number }[];
  boxObstacles: BoxObstacle[];
  clickableTargets: THREE.Mesh[];
  getGroundY: (x: number, z: number) => number;
  getNearbyArea: (x: number, z: number) => LuaMachNearbyArea;
  walkTarget: THREE.Vector3;
  plazaCenter: THREE.Vector3;
  zoneRadius: number;
  update: (elapsed: number, nightFactor: number) => void;
}

/**
 * Positioned directly across from the Church (-11.6, 0, -7.2, yaw 0.56) at a
 * stately distance (~37.3m across the central plaza), facing back toward the Church!
 */
export const LUA_MACH_POS = new THREE.Vector3(10.5, 0, 22.8);
export const LUA_MACH_YAW = 0.56 - Math.PI; // -2.5816 rad -> front (+Z local) faces (-0.531, -0.847) directly toward the Church

function createLuaMachBannerTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#23160B');
  bg.addColorStop(0.5, '#36210E');
  bg.addColorStop(1, '#23160B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 968, 200);

  ctx.fillStyle = '#FDE68A';
  ctx.font = '800 72px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KHU LÚA MẠCH', 512, 102);

  ctx.fillStyle = '#F59E0B';
  ctx.font = '600 34px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('KỶ NIỆM CHƯƠNG  ·  QUẦY ĐỔI BIA', 512, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createStationPlaqueTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 224;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 768, 224);
  bg.addColorStop(0, '#1D120A');
  bg.addColorStop(0.5, '#2E1C0E');
  bg.addColorStop(1, '#1D120A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 224);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 748, 204);

  ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(24, 24, 720, 176);

  ctx.fillStyle = '#FEF3C7';
  ctx.font = '800 64px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 384, 92);

  ctx.fillStyle = accentHex;
  ctx.font = '600 30px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(subtitle, 384, 158);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createBeerMenuBoardTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#18110B';
  ctx.fillRect(0, 0, 512, 384);

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 360);

  ctx.fillStyle = '#FDE68A';
  ctx.font = '800 38px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QUẦY ĐỔI BIA', 256, 62);

  ctx.fillStyle = '#34D399';
  ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('1 XU = 1 CHIP = 1 VNĐ', 256, 102);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 124);
  ctx.lineTo(470, 124);
  ctx.stroke();

  const rows = [
    ['Voucher Bia 10.000đ', '10.000 Xu'],
    ['Voucher Bia 50.000đ', '50.000 Xu'],
    ['Voucher Bia 100.000đ', '100.000 Xu'],
    ['Voucher Bia 200.000đ', '200.000 Xu'],
    ['Voucher Bia 500.000đ', '500.000 Xu'],
  ];
  ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
  rows.forEach(([label, price], idx) => {
    const y = 162 + idx * 40;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F5F0E6';
    ctx.fillText(label, 44, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FBBF24';
    ctx.fillText(price, 468, y);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createLuaMachSignSprite(maxAniso: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 310;
  const ctx = canvas.getContext('2d')!;

  ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = 'rgba(18, 12, 7, 0.95)';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(28, 22, 968, 226, 36);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(253, 230, 138, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(44, 38, 936, 194, 24);
  ctx.stroke();

  ctx.fillStyle = 'rgba(18, 12, 7, 0.96)';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(478, 246);
  ctx.lineTo(546, 246);
  ctx.lineTo(512, 290);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FEF3C7';
  ctx.font = '800 80px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KHU LÚA MẠCH', 512, 108);

  ctx.fillStyle = '#FBBF24';
  ctx.font = '600 34px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('Kỷ niệm chương & Quầy đổi bia', 512, 186);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.9, 1.78, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/**
 * Builds the 3D "Khu Lúa Mạch" Pavilion directly across from the Church:
 *  - Left wing: Illuminated Commemorative Trophy & Event Medal Showcase (5 sculpted 3D awards)
 *  - Right wing: Craft Beer Barrel & Brass Tap Bar Counter for exchanging Xu -> Beer Vouchers
 *  - Golden wheat border clusters, warm amber promenade lamps, and climbable stone steps
 */
export function buildLuaMachZone(
  textures: ProceduralTexturePack,
  maxAniso = 4,
  isMobile = false
): LuaMachZoneHandle {
  const root = new THREE.Group();

  // --- Shared PBR Materials (Distinct roughness/metalness contrast) ---
  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc9,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.022,
    roughness: 0.78,
    metalness: 0.04,
  });
  const warmTimberMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e1f,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.024,
    roughness: 0.62,
    metalness: 0.05,
  });
  const darkWalnutMat = new THREE.MeshStandardMaterial({
    color: 0x3b2214,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.018,
    roughness: 0.44,
    metalness: 0.08,
  });
  const copperRoofMat = new THREE.MeshStandardMaterial({
    color: 0x7c341d,
    roughness: 0.42,
    metalness: 0.36,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf4c45a,
    roughness: 0.18,
    metalness: 0.92,
  });
  const platinumMat = new THREE.MeshStandardMaterial({
    color: 0xe4edf7,
    roughness: 0.14,
    metalness: 0.94,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262423,
    roughness: 0.46,
    metalness: 0.78,
  });
  const beerAmberMat = new THREE.MeshStandardMaterial({
    color: 0xe89b1c,
    emissive: 0x9a5404,
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.1,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    roughness: 0.85,
    metalness: 0.0,
  });
  const vitrineGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
  });

  // --- Pavilion Local Group (centered at LUA_MACH_POS, facing Church via LUA_MACH_YAW) ---
  const pav = new THREE.Group();
  pav.position.copy(LUA_MACH_POS);
  pav.rotation.y = LUA_MACH_YAW;
  root.add(pav);

  // 1. Wide Golden-Stone Forecourt Apron (flush on meadow, y = 0.04m)
  const forecourt = new THREE.Mesh(
    new THREE.CylinderGeometry(8.6, 9.0, 0.08, isMobile ? 28 : 44),
    new THREE.MeshStandardMaterial({
      color: 0x9b8667,
      map: textures.cobbleAlbedo,
      bumpMap: textures.cobbleBump,
      bumpScale: 0.025,
      roughness: 0.84,
    })
  );
  forecourt.position.set(0, 0.04, 1.4);
  forecourt.receiveShadow = true;
  pav.add(forecourt);

  // 2. Elevated Pavilion Stone & Oak Terrace (top at y = 0.42m) + 3 Climbable Front Steps
  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.42, 7.6), limestoneMat);
  deckBase.position.set(0, 0.21, -0.4);
  deckBase.receiveShadow = true;
  pav.add(deckBase);

  // Warm inlaid oak floor center panel (offset +0.015 to prevent Z-fighting)
  const oakDeck = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.03, 6.8), warmTimberMat);
  oakDeck.position.set(0, 0.435, -0.4);
  oakDeck.receiveShadow = true;
  pav.add(oakDeck);

  // 3 Wide Front Ceremonial Steps (z = 3.4 to z = 4.95)
  const stepConfigs = [
    { z: 3.65, w: 6.6, h: 0.28, d: 0.52 },
    { z: 4.18, w: 7.2, h: 0.16, d: 0.54 },
    { z: 4.72, w: 7.8, h: 0.07, d: 0.54 },
  ];
  stepConfigs.forEach((st) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(st.w, st.h, st.d), limestoneMat);
    step.position.set(0, st.h * 0.5, st.z);
    step.receiveShadow = true;
    pav.add(step);
  });

  // Low decorative sandstone balustrade along left/right terrace flanks
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 6.9), limestoneMat);
    sideWall.position.set(side * 5.85, 0.78, -0.4);
    pav.add(sideWall);

    const railCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 7.1), warmTimberMat);
    railCap.position.set(side * 5.85, 1.18, -0.4);
    pav.add(railCap);
  }

  // Back architectural gallery wall (gives strong backdrop to trophies & beer menu!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.9, 4.4, 0.46), limestoneMat);
  backWall.position.set(0, 2.62, -4.02);
  backWall.castShadow = !isMobile;
  backWall.receiveShadow = true;
  pav.add(backWall);

  // Timber wainscoting trim along back wall
  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.3, 0.12), darkWalnutMat);
  wainscot.position.set(0, 1.07, -3.76);
  pav.add(wainscot);

  // 3. 8 Fluted Columns with Plinths & Brass Capitals
  const columnPositions: [number, number][] = [
    [-5.6, 3.1],
    [-2.8, 3.1],
    [2.8, 3.1],
    [5.6, 3.1],
    [-5.6, -3.7],
    [-2.2, -3.7],
    [2.2, -3.7],
    [5.6, -3.7],
  ];
  for (const [cx, cz] of columnPositions) {
    const colGroup = new THREE.Group();
    colGroup.position.set(cx, 0.42, cz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.56), limestoneMat);
    plinth.position.y = 0.17;
    colGroup.add(plinth);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.23, 3.9, 12),
      limestoneMat
    );
    shaft.position.y = 2.28;
    shaft.castShadow = !isMobile;
    colGroup.add(shaft);

    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 18), brassMat);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 4.18;
    colGroup.add(brassRing);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.2, 0.58), warmTimberMat);
    cap.position.y = 4.32;
    colGroup.add(cap);

    pav.add(colGroup);
  }

  // 4. Sweeping Double-Tiered Pavilion Roof + Unobstructed Projecting Entrance Signboard + Wheat Crest
  const entablature = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.55, 8.0), warmTimberMat);
  entablature.position.set(0, 4.95, -0.35);
  pav.add(entablature);

  // Projecting entrance signboard mounted cleanly IN FRONT OF the copper roof eave (z = 4.62 > roof edge 4.50)
  // so it is 100% unobstructed from every angle!
  const bannerBacking = new THREE.Mesh(new THREE.BoxGeometry(7.36, 1.38, 0.16), darkWalnutMat);
  bannerBacking.position.set(0, 4.78, 4.58);
  pav.add(bannerBacking);

  for (const bx of [-2.8, 2.8]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.15), brassMat);
    bracket.position.set(bx, 4.92, 4.05);
    pav.add(bracket);
  }

  const bannerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.16, 1.24),
    new THREE.MeshBasicMaterial({ map: createLuaMachBannerTexture(maxAniso) })
  );
  bannerMesh.position.set(0, 4.78, 4.68);
  pav.add(bannerMesh);

  // Main pitched pavilion roof lifted cleanly above the front signboard (bottom eave at y = 5.56m)
  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 2.35, 4), copperRoofMat);
  mainRoof.position.set(0, 6.74, -0.35);
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.scale.set(1.14, 1, 0.78);
  mainRoof.castShadow = !isMobile;
  pav.add(mainRoof);

  // Upper clerestory lantern cupola
  const cupolaBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.72, 2.4), warmTimberMat);
  cupolaBase.position.set(0, 7.78, -0.35);
  pav.add(cupolaBase);

  const cupolaGlow = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 0.45, 2.1),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  cupolaGlow.position.set(0, 7.78, -0.35);
  pav.add(cupolaGlow);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.35, 4), copperRoofMat);
  upperRoof.position.set(0, 8.78, -0.35);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.scale.set(1.15, 1, 0.8);
  pav.add(upperRoof);

  // Sculpted Golden Wheat-Ear Finial at roof apex
  const finialGroup = new THREE.Group();
  finialGroup.position.set(0, 9.48, -0.35);
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.4, 8), brassMat);
  stalk.position.y = 0.7;
  finialGroup.add(stalk);
  for (let i = 0; i < 6; i++) {
    for (const side of [-1, 1]) {
      const grain = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), brassMat);
      grain.scale.set(0.65, 1.45, 0.65);
      grain.position.set(side * 0.14, 0.62 + i * 0.14, 0);
      grain.rotation.z = side * -0.45;
      finialGroup.add(grain);
    }
  }
  const crownOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), brassMat);
  crownOrb.position.y = 1.56;
  finialGroup.add(crownOrb);
  pav.add(finialGroup);

  // 5. LEFT WING — COMMEMORATIVE TROPHY & MEDAL GALLERY (5 Sculpted 3D Awards on Pedestals)
  const rotatingTrophies: THREE.Object3D[] = [];
  const trophyPositions: [number, number][] = [
    [-4.3, -2.5],
    [-2.8, -2.75],
    [-1.3, -2.5],
    [-4.1, -0.25],
    [-2.4, -0.45],
  ];

  const chalicePoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.18, 0.08),
    new THREE.Vector2(0.07, 0.16),
    new THREE.Vector2(0.06, 0.34),
    new THREE.Vector2(0.24, 0.56),
    new THREE.Vector2(0.28, 0.78),
    new THREE.Vector2(0.22, 0.8),
    new THREE.Vector2(0.18, 0.58),
    new THREE.Vector2(0.0, 0.44),
  ];
  const chaliceGeo = new THREE.LatheGeometry(chalicePoints, 20);

  trophyPositions.forEach(([tx, tz], idx) => {
    const pedGroup = new THREE.Group();
    pedGroup.position.set(tx, 0.44, tz);

    // Pedestal base & walnut column with brass trim
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), brassMat);
    base.position.y = 0.07;
    pedGroup.add(base);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.02, 0.72), darkWalnutMat);
    body.position.y = 0.65;
    pedGroup.add(body);

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.08, 0.82), brassMat);
    topPlate.position.y = 1.18;
    pedGroup.add(topPlate);

    // Sculpted distinct commemorative trophy on top of each pedestal
    const awardHolder = new THREE.Group();
    awardHolder.position.y = 1.24;

    if (idx === 0) {
      // Golden Wheat-Wreath Medal on stand
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 10, 24), brassMat);
      ring.position.y = 0.38;
      awardHolder.add(ring);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 20), brassMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 0.38;
      awardHolder.add(disc);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 0.18, 12), darkWalnutMat);
      stem.position.y = 0.09;
      awardHolder.add(stem);
    } else if (idx === 1) {
      // Championship Gold Poker Cup (LatheGeometry + handles)
      const cup = new THREE.Mesh(chaliceGeo, brassMat);
      awardHolder.add(cup);
      for (const s of [-1, 1]) {
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 14, Math.PI), brassMat);
        handle.position.set(s * 0.24, 0.62, 0);
        handle.rotation.z = s * -Math.PI / 2;
        awardHolder.add(handle);
      }
    } else if (idx === 2) {
      // Platinum Star Commemorative Pillar
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.45, 6), platinumMat);
      pillar.position.y = 0.225;
      awardHolder.add(pillar);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), brassMat);
      star.position.y = 0.62;
      awardHolder.add(star);
    } else if (idx === 3) {
      // Candle Peace Shield Plaque
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.18, 0.56, 6), brassMat);
      shield.scale.set(1, 1, 0.35);
      shield.position.y = 0.36;
      awardHolder.add(shield);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), platinumMat);
      gem.position.set(0, 0.38, 0.09);
      awardHolder.add(gem);
    } else {
      // Laurel Crown Award
      const baseCup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.22, 14), brassMat);
      baseCup.position.y = 0.11;
      awardHolder.add(baseCup);
      const crown = new THREE.Mesh(new THREE.TorusKnotGeometry(0.17, 0.045, 48, 8, 2, 3), brassMat);
      crown.position.y = 0.46;
      awardHolder.add(crown);
    }

    pedGroup.add(awardHolder);
    rotatingTrophies.push(awardHolder);

    // Subtle museum display glass dome around each trophy
    const vitrine = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.94, 0.74), vitrineGlassMat);
    vitrine.position.y = 1.69;
    vitrine.renderOrder = 6;
    pedGroup.add(vitrine);

    pav.add(pedGroup);
  });

  // Overhead hanging plaque for Left Wing: KỶ NIỆM CHƯƠNG
  const trophyPlaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.88, 0.12), darkWalnutMat);
  trophyPlaqueFrame.position.set(-2.9, 3.65, 0.35);
  pav.add(trophyPlaqueFrame);
  const trophyPlaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.96, 0.76),
    new THREE.MeshBasicMaterial({
      map: createStationPlaqueTexture('KỶ NIỆM CHƯƠNG', 'Vinh danh sự kiện', '#F59E0B', maxAniso),
    })
  );
  trophyPlaqueFace.position.set(-2.9, 3.65, 0.42);
  pav.add(trophyPlaqueFace);
  for (const rx of [-1.25, 1.25]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.9, 8), brassMat);
    rod.position.set(-2.9 + rx, 4.42, 0.35);
    pav.add(rod);
  }

  // 6. RIGHT WING — CRAFT BEER BAR & VOUCHER EXCHANGE COUNTER ("QUẦY ĐỔI BIA")
  const barGroup = new THREE.Group();
  barGroup.position.set(3.05, 0.44, -1.15);
  pav.add(barGroup);

  // Main oak bar counter (L-shaped warm craft pub counter)
  const counterFront = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.08, 0.88), darkWalnutMat);
  counterFront.position.set(0, 0.54, 0.7);
  counterFront.castShadow = !isMobile;
  barGroup.add(counterFront);

  // Front counter signboard directly on the counter face: "QUẦY ĐỔI BIA"
  const counterSignMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 0.74),
    new THREE.MeshBasicMaterial({
      map: createStationPlaqueTexture('QUẦY ĐỔI BIA', 'Đổi Xu lấy Voucher 1:1', '#FBBF24', maxAniso),
    })
  );
  counterSignMesh.position.set(0, 0.62, 1.155);
  barGroup.add(counterSignMesh);

  // Overhead hanging pub sign above the beer counter: "QUẦY ĐỔI BIA"
  const beerPlaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.88, 0.12), darkWalnutMat);
  beerPlaqueFrame.position.set(3.05, 3.65, 0.35);
  pav.add(beerPlaqueFrame);
  const beerPlaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.96, 0.76),
    new THREE.MeshBasicMaterial({
      map: createStationPlaqueTexture('QUẦY ĐỔI BIA', '10k · 50k · 100k · 500k', '#FBBF24', maxAniso),
    })
  );
  beerPlaqueFace.position.set(3.05, 3.65, 0.42);
  pav.add(beerPlaqueFace);
  for (const rx of [-1.25, 1.25]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.9, 8), brassMat);
    rod.position.set(3.05 + rx, 4.42, 0.35);
    pav.add(rod);
  }

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.1, 1.06), warmTimberMat);
  counterTop.position.set(0, 1.12, 0.7);
  barGroup.add(counterTop);

  // Polished brass footrail along front of bar
  const footRail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.9, 10), brassMat);
  footRail.rotation.z = Math.PI / 2;
  footRail.position.set(0, 0.18, 1.24);
  barGroup.add(footRail);

  // 3 Gleaming Brass Draft Beer Taps mounted on counter top
  const tapTower = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.46, 0.24), brassMat);
  tapTower.position.set(-0.65, 1.4, 0.55);
  barGroup.add(tapTower);
  for (let i = -1; i <= 1; i++) {
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 8), brassMat);
    spout.rotation.x = Math.PI / 2;
    spout.position.set(-0.65 + i * 0.24, 1.52, 0.72);
    barGroup.add(spout);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.22, 8), darkWalnutMat);
    handle.position.set(-0.65 + i * 0.24, 1.72, 0.66);
    handle.rotation.x = -0.25;
    barGroup.add(handle);
  }

  // 3 Frosted Golden Beer Mugs with Creamy Foam sitting on the counter!
  for (let i = 0; i < 3; i++) {
    const mug = new THREE.Group();
    mug.position.set(0.55 + i * 0.44, 1.17, 0.72 + (i % 2) * 0.08);
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.26, 12), beerAmberMat);
    liquid.position.y = 0.13;
    mug.add(liquid);
    const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.102, 0.065, 12), foamMat);
    foam.position.y = 0.28;
    mug.add(foam);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 12, Math.PI), foamMat);
    handle.position.set(0.1, 0.15, 0);
    handle.rotation.z = -Math.PI / 2;
    mug.add(handle);
    barGroup.add(mug);
  }

  // Stacked Oak Craft Beer Barrels with Iron Hoops & Brass Tap Spigots behind/beside counter
  const buildBeerBarrel = (scale = 1): THREE.Group => {
    const barrel = new THREE.Group();
    const cask = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42 * scale, 0.42 * scale, 1.02 * scale, 14),
      warmTimberMat
    );
    cask.position.y = 0.51 * scale;
    barrel.add(cask);
    for (const hy of [0.22, 0.51, 0.8]) {
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.425 * scale, 0.024 * scale, 6, 18),
        ironMat
      );
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy * scale;
      barrel.add(hoop);
    }
    const spigot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8), brassMat);
    spigot.rotation.x = Math.PI / 2;
    spigot.position.set(0, 0.42 * scale, 0.48 * scale);
    barrel.add(spigot);
    return barrel;
  };

  const barrel1 = buildBeerBarrel(1.0);
  barrel1.position.set(-1.35, 0, -1.65);
  barGroup.add(barrel1);

  const barrel2 = buildBeerBarrel(1.0);
  barrel2.position.set(-0.35, 0, -1.65);
  barGroup.add(barrel2);

  const barrel3 = buildBeerBarrel(0.95);
  barrel3.position.set(1.5, 0, -1.55);
  barGroup.add(barrel3);

  // Glowing Beer Voucher Menu Board mounted on back wall behind the counter!
  const menuBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 2.35),
    new THREE.MeshBasicMaterial({ map: createBeerMenuBoardTexture(maxAniso) })
  );
  menuBoard.position.set(3.05, 2.75, -3.7);
  pav.add(menuBoard);

  const menuFrame = new THREE.Mesh(new THREE.BoxGeometry(3.38, 2.52, 0.08), darkWalnutMat);
  menuFrame.position.set(3.05, 2.75, -3.75);
  pav.add(menuFrame);

  // 7. Golden Wheat-Field Ornamental Clusters framing the Left & Right Front Forecourt (InstancedMesh!)
  const wheatCount = isMobile ? 90 : 180;
  const wheatStalkGeo = new THREE.ConeGeometry(0.052, 1.05, 5);
  wheatStalkGeo.translate(0, 0.525, 0);
  const wheatMat = new THREE.MeshStandardMaterial({
    color: 0xe9b644,
    emissive: 0x6b4208,
    emissiveIntensity: 0.16,
    roughness: 0.68,
    metalness: 0.08,
  });
  const wheatInst = new THREE.InstancedMesh(wheatStalkGeo, wheatMat, wheatCount);
  const wDummy = new THREE.Object3D();
  const wColor = new THREE.Color();
  for (let i = 0; i < wheatCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const angle = (row / (wheatCount / 2)) * 1.45 - 0.35;
    const rad = 6.9 + (row % 5) * 0.48;
    const wx = side * (4.6 + Math.cos(angle) * 2.7 + ((i * 19) % 10) * 0.16);
    const wz = 2.6 + Math.sin(angle) * rad * 0.42 + ((i * 31) % 9) * 0.18;
    wDummy.position.set(wx, 0.06, wz);
    wDummy.rotation.set(
      (((i * 13) % 10) - 5) * 0.04,
      (i * 1.7) % (Math.PI * 2),
      (((i * 7) % 10) - 5) * 0.04
    );
    const sc = 0.78 + ((i * 23) % 10) * 0.048;
    wDummy.scale.set(sc, sc * (0.9 + ((i * 11) % 7) * 0.05), sc);
    wDummy.updateMatrix();
    wheatInst.setMatrixAt(i, wDummy.matrix);
    wColor.setHSL(0.11 + ((i * 5) % 6) * 0.008, 0.76, 0.52 + ((i * 3) % 5) * 0.03);
    wheatInst.setColorAt(i, wColor);
  }
  wheatInst.instanceMatrix.needsUpdate = true;
  if (wheatInst.instanceColor) wheatInst.instanceColor.needsUpdate = true;
  wheatInst.computeBoundingSphere();
  pav.add(wheatInst);

  // 8. Warm Night-Responsive Lanterns & Pavilion Point Lights
  const haloMats: THREE.SpriteMaterial[] = [];
  const haloSprites: THREE.Sprite[] = [];
  const lampOffsets: [number, number, number][] = [
    [-4.9, 4.1, 3.1],
    [4.9, 4.1, 3.1],
    [-2.8, 3.8, -1.6],
    [3.0, 3.8, -0.4],
  ];
  lampOffsets.forEach(([lx, ly, lz]) => {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe49e })
    );
    bulb.position.set(lx, ly, lz);
    pav.add(bulb);

    const hMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffc65c,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(hMat);
    sp.position.set(lx, ly, lz);
    sp.scale.set(1.8, 1.8, 1);
    pav.add(sp);
    haloMats.push(hMat);
    haloSprites.push(sp);
  });

  const galleryLight = new THREE.PointLight(0xffcf70, 3.5, 22, 1.3);
  galleryLight.position.set(-2.6, 3.9, -0.8);
  pav.add(galleryLight);

  const barLight = new THREE.PointLight(0xffb84d, 3.5, 22, 1.3);
  barLight.position.set(3.0, 3.9, -0.2);
  pav.add(barLight);

  // 9. Elevated Floating Signboard Sprite cleanly above the golden wheat finial
  const signSprite = createLuaMachSignSprite(maxAniso);
  signSprite.position.set(LUA_MACH_POS.x, 12.15, LUA_MACH_POS.z);
  root.add(signSprite);

  // 10. Dedicated Clickable Proxies (Left Wing = Trophies, Right Wing = Beer Vouchers, Roof/Center = Vouchers)
  const trophyHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 4.6, 6.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  trophyHitProxy.position.set(-3.0, 2.5, -1.2);
  trophyHitProxy.userData.luaMachTab = 'trophies' as LuaMachInteractTab;
  pav.add(trophyHitProxy);

  const voucherHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 4.6, 6.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  voucherHitProxy.position.set(3.0, 2.5, -1.2);
  voucherHitProxy.userData.luaMachTab = 'vouchers' as LuaMachInteractTab;
  pav.add(voucherHitProxy);

  // 11. World-Space Collision Helpers & Ground Height Function
  pav.updateMatrixWorld(true);
  const toWorld = (lx: number, lz: number) =>
    new THREE.Vector3(lx, 0, lz).applyMatrix4(pav.matrixWorld);

  const addLocalBox = (lx: number, lz: number, halfW: number, halfD: number): BoxObstacle => {
    const wp = toWorld(lx, lz);
    return { x: wp.x, z: wp.z, halfW, halfD, yaw: LUA_MACH_YAW };
  };

  const boxObstacles: BoxObstacle[] = [
    // Back gallery wall
    addLocalBox(0, -4.02, 6.1, 0.45),
    // Left & right low terrace walls
    addLocalBox(-5.85, -0.4, 0.35, 3.6),
    addLocalBox(5.85, -0.4, 0.35, 3.6),
    // Beer bar counter & stacked barrels
    addLocalBox(3.05, -0.45, 2.25, 0.65),
    addLocalBox(3.05, -2.75, 2.2, 0.68),
    // Trophy gallery back pedestal row & front pedestals
    addLocalBox(-2.8, -2.6, 2.35, 0.62),
    addLocalBox(-3.25, -0.35, 1.55, 0.56),
  ];

  const obstacles: { x: number; z: number; radius: number }[] = columnPositions.map(([cx, cz]) => {
    const wp = toWorld(cx, cz);
    return { x: wp.x, z: wp.z, radius: 0.44 };
  });

  // Transform world (x, z) into pavilion local coordinates for exact climbable stairs & deck elevation
  const cosY = Math.cos(LUA_MACH_YAW);
  const sinY = Math.sin(LUA_MACH_YAW);
  const getGroundY = (x: number, z: number): number => {
    const dx = x - LUA_MACH_POS.x;
    const dz = z - LUA_MACH_POS.z;
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;

    // Main terrace deck
    if (Math.abs(lx) <= 6.15 && lz >= -4.25 && lz <= 3.45) {
      return 0.45;
    }
    // 3 front climbable stairs
    if (Math.abs(lx) <= 4.0 && lz > 3.45 && lz <= 5.05) {
      if (lz <= 3.92) return 0.28;
      if (lz <= 4.46) return 0.16;
      return 0.08;
    }
    // Circular forecourt stone apron
    if (Math.hypot(lx, lz - 1.4) <= 8.9) {
      return 0.08;
    }
    return 0;
  };

  const getNearbyArea = (x: number, z: number): LuaMachNearbyArea => {
    const dx = x - LUA_MACH_POS.x;
    const dz = z - LUA_MACH_POS.z;
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;

    // Must actually walk onto the steps / inside the Khu Lúa Mạch pavilion (not outside on the lawn)
    const insidePavilion = Math.abs(lx) <= 6.4 && lz >= -4.4 && lz <= 5.6;
    if (!insidePavilion) return null;

    // Left wing = Trophy Gallery, Right wing = Quầy Đổi Bia, Central aisle / steps = both
    if (lz <= 3.6 && lx <= -0.65) return 'trophies';
    if (lz <= 3.6 && lx >= 0.65) return 'vouchers';
    return 'both';
  };

  // Front plaza arrival point for walk-to button (steps right up into Khu Lúa Mạch)
  const walkTarget = toWorld(0, 3.1);
  walkTarget.y = 0.45;
  const plazaCenter = toWorld(0, 1.2);
  plazaCenter.y = 0.45;

  return {
    group: root,
    obstacles,
    boxObstacles,
    clickableTargets: [trophyHitProxy, voucherHitProxy],
    getGroundY,
    getNearbyArea,
    walkTarget,
    plazaCenter,
    zoneRadius: 7.4,
    update: (elapsed: number, nightFactor: number) => {
      // Gentle museum rotation on all 5 sculpted commemorative trophies
      for (let i = 0; i < rotatingTrophies.length; i++) {
        rotatingTrophies[i].rotation.y = elapsed * (0.45 + (i % 2) * 0.15) + i * 1.1;
      }

      // Warm night lighting boost across the pavilion
      const lampIntensity = 2.2 + nightFactor * 10.5;
      galleryLight.intensity = lampIntensity;
      barLight.intensity = lampIntensity;

      const haloOp = 0.22 + nightFactor * 0.72;
      const haloSc = 1.2 + nightFactor * 1.1;
      for (let i = 0; i < haloMats.length; i++) {
        haloMats[i].opacity = haloOp;
        haloSprites[i].scale.set(haloSc, haloSc, 1);
      }
    },
  };
}
