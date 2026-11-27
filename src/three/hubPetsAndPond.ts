import * as THREE from 'three';
import type { ProceduralTexturePack } from './proceduralTextures';

import { buildCarvedStoneBench, type HubStoneSeat } from './laVangShrine';

export interface AnimatedSubScene {
  group: THREE.Group;
  update: (elapsed: number, delta: number) => void;
}

export interface PondConfig {
  centerX: number;
  centerZ: number;
  waterRadius: number;
  collisionRadius: number;
}

export interface PetInteractionResult {
  petId: string;
  species: 'dog' | 'cat';
  name: string;
  reactionVi: string;
}

export interface InteractivePetsHandle {
  group: THREE.Group;
  clickablePets: THREE.Mesh[];
  interactWithPet: (petId: string, playerPos: THREE.Vector3) => PetInteractionResult | null;
  update: (elapsed: number, delta: number, playerPos: THREE.Vector3) => void;
}

export interface GardenStoneBenchesHandle {
  group: THREE.Group;
  seats: HubStoneSeat[];
  clickableBenches: THREE.Mesh[];
}

export const HUB_POND_CONFIG: PondConfig = {
  centerX: 0,
  centerZ: -6.0,
  waterRadius: 4.75,
  collisionRadius: 5.45,
};

interface KoiFishHandle {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  tailPivot: THREE.Group;
  orbitRadiusX: number;
  orbitRadiusZ: number;
  orbitSpeed: number;
  phase: number;
  depthY: number;
  wobbleAmp: number;
  direction: 1 | -1;
  tailFreq: number;
  centerOffsetX: number;
  centerOffsetZ: number;
}

interface RippleRingHandle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phase: number;
  speed: number;
  maxScale: number;
  originX: number;
  originZ: number;
}

interface WaterfallDrop {
  mesh: THREE.Mesh;
  phase: number;
  speed: number;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endZ: number;
}

/**
 * Builds a serene Vietnamese/Zen Koi Pond with a sculpted multi-peak Hòn Non Bộ
 * (mossy miniature mountain rockery, bonsai pines, glowing miniature pagoda,
 * cascading waterfall, floating lotus blossoms, wooden lakeside viewing deck,
 * and 14 animated swimming Koi fish beneath crystal-clear water).
 */
export function buildKoiPondAndRockery(
  textures: ProceduralTexturePack,
  isMobile = false
): AnimatedSubScene {
  const group = new THREE.Group();
  const { centerX, centerZ, waterRadius } = HUB_POND_CONFIG;
  group.position.set(centerX, 0, centerZ);

  // --- Shared Materials ---
  const wetStoneMat = new THREE.MeshStandardMaterial({
    color: 0x4b4a48,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    roughness: 0.62,
    metalness: 0.08,
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    color: 0x363a3e,
    roughness: 0.78,
    metalness: 0.05,
    flatShading: true,
  });
  const mossyRockMat = new THREE.MeshStandardMaterial({
    color: 0x354d38,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x6f472c,
    map: textures.woodAlbedo,
    roughness: 0.64,
    metalness: 0.05,
  });
  const bedSandMat = new THREE.MeshStandardMaterial({
    color: 0x162d36,
    roughness: 0.92,
    metalness: 0.04,
  });

  // --- 1. Recessed Pond Basin & Underwater Pebbles (clearly visible beneath water) ---
  const basinFloor = new THREE.Mesh(
    new THREE.CircleGeometry(waterRadius + 0.12, 44),
    bedSandMat
  );
  basinFloor.rotation.x = -Math.PI / 2;
  basinFloor.position.y = -0.52;
  basinFloor.receiveShadow = true;
  group.add(basinFloor);

  // Inner sloped basin wall so no gaps ever appear from any viewing angle
  const basinWall = new THREE.Mesh(
    new THREE.CylinderGeometry(waterRadius + 0.08, waterRadius - 0.3, 0.62, 44, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x1d343d,
      roughness: 0.85,
      side: THREE.BackSide,
    })
  );
  basinWall.position.y = -0.22;
  group.add(basinWall);

  // Underwater smooth river pebbles & glowing aqua floor caustics
  const pebbleCount = isMobile ? 28 : 54;
  const pebbleInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.18, 1),
    new THREE.MeshStandardMaterial({ color: 0x3d555c, roughness: 0.55 }),
    pebbleCount
  );
  const dummy = new THREE.Object3D();
  const cTint = new THREE.Color();
  for (let i = 0; i < pebbleCount; i++) {
    const a = (i / pebbleCount) * Math.PI * 2 + (i % 5) * 0.37;
    const r = 1.55 + ((i * 19) % 100) / 100 * (waterRadius - 1.9);
    dummy.position.set(Math.cos(a) * r, -0.47, Math.sin(a) * r);
    dummy.scale.set(
      0.8 + (i % 4) * 0.35,
      0.32 + (i % 3) * 0.14,
      0.7 + ((i + 2) % 4) * 0.3
    );
    dummy.rotation.set(0, a * 1.7, 0);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
    cTint.setHSL(0.52 + (i % 5) * 0.02, 0.18, 0.28 + (i % 4) * 0.06);
    pebbleInst.setColorAt(i, cTint);
  }
  pebbleInst.computeBoundingSphere();
  group.add(pebbleInst);

  // Subtle warm underwater illumination glow so Koi fish shine clearly at twilight (skip extra light on mobile)
  let underwaterLight: THREE.PointLight | null = null;
  if (!isMobile) {
    underwaterLight = new THREE.PointLight(0x5eead4, 4.4, 12.5, 1.5);
    underwaterLight.position.set(0, 0.45, 0.65);
    group.add(underwaterLight);
  }

  const rockeryWarmLight = new THREE.PointLight(0xffcb74, isMobile ? 5.6 : 4.8, 12.0, 1.55);
  rockeryWarmLight.position.set(0.3, 1.95, 0.3);
  group.add(rockeryWarmLight);

  // --- 2. Natural Stone Pond Coping Rim + Decorative Boulders + Garden Stone Lanterns ---
  const stoneCoping = new THREE.Mesh(
    new THREE.TorusGeometry(waterRadius + 0.14, 0.24, 10, 48),
    wetStoneMat
  );
  stoneCoping.rotation.x = Math.PI / 2;
  stoneCoping.position.y = 0.12;
  stoneCoping.receiveShadow = true;
  group.add(stoneCoping);

  const boulderCount = 28;
  const boulderInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.42, 1),
    wetStoneMat,
    boulderCount
  );
  for (let i = 0; i < boulderCount; i++) {
    const a = (i / boulderCount) * Math.PI * 2;
    // Leave clean opening in the front-center for the wooden lakeside viewing deck
    const frontGap = Math.abs(Math.sin(a) - 1) < 0.16 && Math.abs(Math.cos(a)) < 0.42;
    const r = waterRadius + 0.32 + (i % 3) * 0.12;
    dummy.position.set(
      Math.cos(a) * r,
      frontGap ? -2.0 : 0.14 + (i % 2) * 0.08,
      Math.sin(a) * r
    );
    dummy.scale.set(
      0.85 + (i % 4) * 0.28,
      0.55 + (i % 3) * 0.24,
      0.75 + ((i + 1) % 3) * 0.25
    );
    dummy.rotation.set((i % 3) * 0.2, a, 0.15);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(i, dummy.matrix);
    cTint.setHSL(0.09, 0.08, 0.24 + (i % 4) * 0.05);
    boulderInst.setColorAt(i, cTint);
  }
  boulderInst.computeBoundingSphere();
  group.add(boulderInst);

  // Low Wooden Lakeside Viewing Deck right on the front edge (z = +waterRadius) so players can lean in & admire the fish
  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, 0, waterRadius + 0.18);
  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.05), cedarMat);
  deckBase.position.set(0, 0.12, 0.18);
  deckBase.receiveShadow = true;
  deckGroup.add(deckBase);

  // Subtle plank seams & low corner lantern posts framing the viewing spot
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.92, 8), cedarMat);
    post.position.set(side * 1.56, 0.56, -0.22);
    deckGroup.add(post);

    const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.14, 6), wetStoneMat);
    lampCap.position.set(side * 1.56, 1.14, -0.22);
    deckGroup.add(lampCap);

    const lampGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.18, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe09a })
    );
    lampGlass.position.set(side * 1.56, 1.0, -0.22);
    deckGroup.add(lampGlass);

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
    halo.position.set(side * 1.56, 1.0, -0.22);
    halo.scale.set(1.2, 1.2, 1);
    deckGroup.add(halo);
  }
  // Low protective rope/timber handrail over the water side of the deck
  const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.12, 8), cedarMat);
  railBar.rotation.z = Math.PI / 2;
  railBar.position.set(0, 0.72, -0.22);
  deckGroup.add(railBar);
  group.add(deckGroup);

  // Traditional Carved Stone Garden Lanterns (Đèn đá) on the left & right flanks of the pond
  const buildStoneLantern = (x: number, z: number) => {
    const lg = new THREE.Group();
    lg.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.24, 6), wetStoneMat);
    base.position.y = 0.12;
    lg.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.78, 6), wetStoneMat);
    shaft.position.y = 0.62;
    lg.add(shaft);
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.14, 6), wetStoneMat);
    platform.position.y = 1.06;
    lg.add(platform);
    const firebox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.28, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd584 })
    );
    firebox.position.y = 1.26;
    lg.add(firebox);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 6), wetStoneMat);
    roof.position.y = 1.52;
    lg.add(roof);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), wetStoneMat);
    finial.position.y = 1.7;
    lg.add(finial);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.position.y = 1.26;
    glow.scale.set(1.5, 1.5, 1);
    lg.add(glow);
    group.add(lg);
  };
  buildStoneLantern(-waterRadius - 0.35, 1.35);
  buildStoneLantern(waterRadius + 0.35, 1.35);
  buildStoneLantern(0, -waterRadius - 0.55);

  // --- 3. Sculpted Hòn Non Bộ (Multi-Peak Karst Rockery + Miniature Bonsai + Pagoda + Waterfall) ---
  const rockery = new THREE.Group();
  rockery.position.set(0, 0, -0.55);

  // Submerged foundation island
  const baseIsland = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 2.25, 0.72, 11),
    darkRockMat
  );
  baseIsland.position.y = -0.18;
  rockery.add(baseIsland);

  // Craggy karst peaks (primary, secondary left, tertiary right, low foreground stones)
  const peakSpecs = [
    { x: -0.12, y: 1.48, z: -0.25, rx: 1.05, ry: 2.35, rz: 0.92, mossy: false },
    { x: -0.88, y: 0.96, z: 0.15, rx: 0.78, ry: 1.55, rz: 0.74, mossy: true },
    { x: 0.94, y: 0.78, z: -0.05, rx: 0.74, ry: 1.25, rz: 0.68, mossy: false },
    { x: 0.25, y: 0.56, z: 0.76, rx: 0.68, ry: 0.78, rz: 0.58, mossy: true },
    { x: -0.52, y: 0.42, z: 0.85, rx: 0.54, ry: 0.58, rz: 0.52, mossy: false },
    { x: 0.58, y: 1.08, z: -0.42, rx: 0.62, ry: 1.48, rz: 0.55, mossy: true },
    { x: -0.15, y: 2.48, z: -0.32, rx: 0.48, ry: 0.95, rz: 0.42, mossy: false },
  ];
  peakSpecs.forEach((pk, idx) => {
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.0, 1),
      pk.mossy ? mossyRockMat : darkRockMat
    );
    mesh.position.set(pk.x, pk.y, pk.z);
    mesh.scale.set(pk.rx, pk.ry, pk.rz);
    mesh.rotation.set(idx * 0.25, idx * 0.85, idx * 0.15);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    rockery.add(mesh);
  });

  // Mossy cushions perched across the rock ledges
  const mossPads = [
    { x: -0.75, y: 1.65, z: 0.18, s: 0.42 },
    { x: 0.86, y: 1.32, z: 0.02, s: 0.38 },
    { x: 0.18, y: 0.95, z: 0.82, s: 0.34 },
    { x: -0.18, y: 2.28, z: -0.1, s: 0.28 },
  ];
  mossPads.forEach((m) => {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(m.s, 10, 8), mossyRockMat);
    pad.scale.set(1.25, 0.35, 1.05);
    pad.position.set(m.x, m.y, m.z);
    rockery.add(pad);
  });

  // Miniature sculpted Bonsai Pine Trees perched on the Hòn Non Bộ ledges
  const bonsaiTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3121, roughness: 0.88 });
  const bonsaiLeafMat = new THREE.MeshStandardMaterial({
    color: 0x26593d,
    roughness: 0.82,
    flatShading: true,
  });
  const addBonsai = (x: number, y: number, z: number, scale: number, lean: number) => {
    const bg = new THREE.Group();
    bg.position.set(x, y, z);
    bg.scale.setScalar(scale);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.24, 0.36, 0.08),
      new THREE.Vector3(lean * 0.56, 0.62, 0.14),
    ]);
    bg.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.055, 6, false), bonsaiTrunkMat));

    const pads = [
      { p: [lean * 0.26, 0.42, 0.05], r: 0.3 },
      { p: [lean * 0.56, 0.68, 0.14], r: 0.36 },
      { p: [lean * 0.12, 0.64, -0.12], r: 0.24 },
    ];
    pads.forEach((pd) => {
      const f = new THREE.Mesh(new THREE.DodecahedronGeometry(pd.r, 1), bonsaiLeafMat);
      f.scale.set(1.35, 0.44, 1.15);
      f.position.set(pd.p[0], pd.p[1], pd.p[2]);
      bg.add(f);
    });
    rockery.add(bg);
  };
  addBonsai(-0.92, 1.62, 0.18, 0.95, -1);
  addBonsai(-0.08, 2.75, -0.28, 0.78, 0.85);
  addBonsai(0.95, 1.28, -0.05, 0.72, 1);

  // Miniature Glowing Ceramic Pagoda / Pavilion resting on the right ledge of the Hòn Non Bộ
  const pagoda = new THREE.Group();
  pagoda.position.set(0.76, 1.36, 0.18);
  const pFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.31, 0.08, 6),
    new THREE.MeshStandardMaterial({ color: 0x7c5a46, roughness: 0.65 })
  );
  pagoda.add(pFloor);
  const pCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.26, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0 })
  );
  pCore.position.y = 0.17;
  pagoda.add(pCore);
  const pRoof1 = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 0.18, 6),
    new THREE.MeshStandardMaterial({ color: 0x7c2d23, roughness: 0.52 })
  );
  pRoof1.position.y = 0.36;
  pagoda.add(pRoof1);
  const pRoof2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.15, 6),
    new THREE.MeshStandardMaterial({ color: 0x8b3528, roughness: 0.5 })
  );
  pRoof2.position.y = 0.52;
  pagoda.add(pRoof2);
  rockery.add(pagoda);

  // Cascading Waterfall Stream pouring down the front cleft of the Hòn Non Bộ into the pond
  const waterfallMat = new THREE.MeshStandardMaterial({
    color: 0xdff8ff,
    emissive: 0x5eead4,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.72,
    roughness: 0.12,
  });
  const wfCurveMain = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 2.02, 0.25),
    new THREE.Vector3(0.02, 1.48, 0.56),
    new THREE.Vector3(0.06, 0.92, 0.86),
    new THREE.Vector3(0.08, 0.04, 1.24),
  ]);
  const wfMeshMain = new THREE.Mesh(
    new THREE.TubeGeometry(wfCurveMain, 18, 0.12, 8, false),
    waterfallMat
  );
  rockery.add(wfMeshMain);

  const wfCurveSide = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 1.42, 0.42),
    new THREE.Vector3(-0.36, 0.86, 0.78),
    new THREE.Vector3(-0.38, 0.04, 1.18),
  ]);
  rockery.add(
    new THREE.Mesh(new THREE.TubeGeometry(wfCurveSide, 14, 0.075, 8, false), waterfallMat)
  );

  // Animated cascading water foam droplets & splash froth at waterfall base
  const waterfallDrops: WaterfallDrop[] = [];
  const dropGeo = new THREE.SphereGeometry(0.06, 7, 7);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
    transparent: true,
    opacity: 0.82,
  });
  const dropCount = isMobile ? 10 : 18;
  for (let i = 0; i < dropCount; i++) {
    const isSide = i % 3 === 0;
    const m = new THREE.Mesh(dropGeo, dropMat);
    rockery.add(m);
    waterfallDrops.push({
      mesh: m,
      phase: (i / dropCount) * 1.0,
      speed: 0.85 + (i % 4) * 0.14,
      startX: isSide ? -0.34 : -0.05 + ((i % 3) - 1) * 0.06,
      startY: isSide ? 1.4 : 1.98,
      startZ: isSide ? 0.45 : 0.28,
      endX: isSide ? -0.38 : 0.08 + ((i % 3) - 1) * 0.08,
      endZ: isSide ? 1.22 : 1.28,
    });
  }

  group.add(rockery);

  // --- 4. Swimming 3D Koi Fish Underneath the Water (14 articulated colorful fish) ---
  const koiColors: { body: number; spot: number; fin: number }[] = [
    { body: 0xff6b2b, spot: 0xfff8ee, fin: 0xffb38a }, // Kohaku orange-white
    { body: 0xffd147, spot: 0xfff3c4, fin: 0xffe484 }, // Yamabuki gold
    { body: 0xfff6eb, spot: 0xe6392e, fin: 0xffd2cc }, // Tancho white-red
    { body: 0xf97316, spot: 0x1e293b, fin: 0xfdba74 }, // Showa calico
    { body: 0xfef3c7, spot: 0xf59e0b, fin: 0xfde68a }, // Pearl amber
    { body: 0xef4444, spot: 0xffffff, fin: 0xfca5a5 }, // Scarlet koi
  ];

  const koiBodyGeo = new THREE.SphereGeometry(0.11, 12, 10);
  koiBodyGeo.scale(0.62, 0.72, 2.05);
  const koiSpotGeo = new THREE.SphereGeometry(0.082, 10, 8);
  koiSpotGeo.scale(0.68, 0.5, 1.05);
  const koiFinGeo = new THREE.ConeGeometry(0.055, 0.16, 4);
  const koiTailGeo = new THREE.ConeGeometry(0.085, 0.22, 4);

  const koiHandles: KoiFishHandle[] = [];
  const fishCount = isMobile ? 10 : 14;
  for (let i = 0; i < fishCount; i++) {
    const palette = koiColors[i % koiColors.length];
    const fishScale = 0.82 + (i % 4) * 0.16;

    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    bodyGroup.scale.setScalar(fishScale);
    root.add(bodyGroup);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: palette.body,
      emissive: palette.body,
      emissiveIntensity: 0.26,
      roughness: 0.22,
      metalness: 0.1,
    });
    const spotMat = new THREE.MeshStandardMaterial({
      color: palette.spot,
      emissive: palette.spot,
      emissiveIntensity: 0.18,
      roughness: 0.24,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: palette.fin,
      emissive: palette.fin,
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.88,
      roughness: 0.3,
    });

    const body = new THREE.Mesh(koiBodyGeo, bodyMat);
    bodyGroup.add(body);

    // Traditional koi saddle marking on back
    const spot = new THREE.Mesh(koiSpotGeo, spotMat);
    spot.position.set(0, 0.042, 0.03);
    bodyGroup.add(spot);

    // Pectoral side fins
    for (const side of [-1, 1]) {
      const pFin = new THREE.Mesh(koiFinGeo, finMat);
      pFin.scale.set(0.35, 1, 1);
      pFin.rotation.z = side * 1.15;
      pFin.rotation.x = -0.3;
      pFin.position.set(side * 0.085, -0.015, 0.06);
      bodyGroup.add(pFin);
    }

    // Articulated wagging tail fin
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.2);
    const tail = new THREE.Mesh(koiTailGeo, finMat);
    tail.scale.set(0.22, 1.15, 1.15);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.1;
    tailPivot.add(tail);
    bodyGroup.add(tailPivot);

    group.add(root);

    const lane = i % 3;
    const baseR = 2.35 + lane * 0.68 + (i % 2) * 0.22;
    koiHandles.push({
      root,
      bodyGroup,
      tailPivot,
      orbitRadiusX: baseR + (i % 3 === 0 ? 0.28 : -0.12),
      orbitRadiusZ: baseR - (i % 3 === 1 ? 0.18 : -0.14),
      orbitSpeed: 0.24 + (i % 5) * 0.055,
      phase: (i / fishCount) * Math.PI * 2,
      depthY: -0.26 + (i % 3) * 0.06,
      wobbleAmp: 0.16 + (i % 3) * 0.06,
      direction: i % 2 === 0 ? 1 : -1,
      tailFreq: 6.2 + (i % 4) * 1.1,
      centerOffsetX: (i % 2 === 0 ? 0.15 : -0.15),
      centerOffsetZ: 0.25,
    });
  }

  // --- 5. Crystal-Clear Translucent Water Surface + Floating Lotus & Ripple Rings ---
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e5c6b,
    emissive: 0x0b2a35,
    emissiveIntensity: 0.22,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const waterSurface = new THREE.Mesh(new THREE.CircleGeometry(waterRadius, 48), waterMat);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.y = 0.03;
  waterSurface.renderOrder = 4;
  group.add(waterSurface);

  // Expanding surface ripples (waterfall splash + gentle fish rings)
  const ripples: RippleRingHandle[] = [];
  const rippleGeo = new THREE.RingGeometry(0.18, 0.23, 28);
  const rippleOrigins = [
    { x: 0.08, z: 0.7, maxScale: 4.8, speed: 0.48 },
    { x: 0.08, z: 0.7, maxScale: 4.8, speed: 0.48 },
    { x: -0.38, z: 0.65, maxScale: 3.2, speed: 0.54 },
    { x: 2.2, z: 1.8, maxScale: 2.6, speed: 0.32 },
    { x: -2.4, z: 1.5, maxScale: 2.5, speed: 0.35 },
  ];
  rippleOrigins.forEach((ro, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbef5f0,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(rippleGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(ro.x, 0.042, ro.z);
    m.renderOrder = 5;
    group.add(m);
    ripples.push({
      mesh: m,
      mat,
      phase: idx * 0.27,
      speed: ro.speed,
      maxScale: ro.maxScale,
      originX: ro.x,
      originZ: ro.z,
    });
  });

  // Floating Lotus Leaves (lá sen) & Glowing Blooming Lotus Flowers (hoa sen)
  const lotusGroup = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x266343,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const lotusPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf9a8d4,
    emissive: 0xf472b6,
    emissiveIntensity: 0.25,
    roughness: 0.38,
  });
  const lotusCreamMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d6,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.32,
    roughness: 0.35,
  });

  const lotusSpots = [
    { x: -2.8, z: 1.9, r: 0.38, bloom: true, pink: true },
    { x: -3.2, z: 1.35, r: 0.28, bloom: false, pink: false },
    { x: 2.75, z: 2.0, r: 0.4, bloom: true, pink: false },
    { x: 3.15, z: 1.45, r: 0.26, bloom: false, pink: false },
    { x: -2.9, z: -2.1, r: 0.36, bloom: true, pink: true },
    { x: 2.65, z: -2.35, r: 0.38, bloom: true, pink: false },
    { x: 1.45, z: 3.15, r: 0.3, bloom: true, pink: true },
    { x: -1.55, z: 3.1, r: 0.32, bloom: false, pink: false },
  ];
  const floatingLotuses: { node: THREE.Group; phase: number; baseY: number }[] = [];

  lotusSpots.forEach((ls, idx) => {
    const node = new THREE.Group();
    node.position.set(ls.x, 0.055, ls.z);
    // Notched lily pad
    const pad = new THREE.Mesh(
      new THREE.CircleGeometry(ls.r, 18, 0.18, Math.PI * 1.88),
      padMat
    );
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = idx * 1.1;
    node.add(pad);

    if (ls.bloom) {
      const fMat = ls.pink ? lotusPinkMat : lotusCreamMat;
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 5), fMat);
        petal.position.set(Math.cos(pa) * 0.06, 0.06, Math.sin(pa) * 0.06);
        petal.rotation.z = -Math.cos(pa) * 0.55;
        petal.rotation.x = Math.sin(pa) * 0.55;
        node.add(petal);
      }
      const stamen = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      stamen.position.y = 0.06;
      node.add(stamen);
    }
    lotusGroup.add(node);
    floatingLotuses.push({ node, phase: idx * 0.9, baseY: 0.055 });
  });
  group.add(lotusGroup);

  return {
    group,
    update: (elapsed: number) => {
      // Animate Koi fish swimming organically around the Hòn Non Bộ
      for (let i = 0; i < koiHandles.length; i++) {
        const f = koiHandles[i];
        const t = elapsed * f.orbitSpeed * f.direction + f.phase;
        const wobble = Math.sin(elapsed * 0.85 + f.phase * 2.0) * f.wobbleAmp;
        const rx = f.orbitRadiusX + wobble;
        const rz = f.orbitRadiusZ + wobble * 0.7;

        const x = f.centerOffsetX + Math.cos(t) * rx;
        const z = f.centerOffsetZ + Math.sin(t) * rz;
        // Analytical tangent for smooth forward heading
        const vx = -Math.sin(t) * rx * f.direction;
        const vz = Math.cos(t) * rz * f.direction;

        f.root.position.set(x, f.depthY + Math.sin(elapsed * 1.4 + f.phase) * 0.03, z);
        f.root.rotation.y = Math.atan2(vx, vz);

        const sway = Math.sin(elapsed * f.tailFreq + f.phase * 3.0);
        f.bodyGroup.rotation.y = sway * 0.09;
        f.tailPivot.rotation.y = -sway * 0.44;
      }

      // Animate cascading waterfall droplets
      for (let i = 0; i < waterfallDrops.length; i++) {
        const d = waterfallDrops[i];
        const p = (elapsed * d.speed + d.phase) % 1.0;
        const archZ = THREE.MathUtils.lerp(d.startZ, d.endZ, p);
        const dropY = d.startY * (1 - p * p) + 0.06;
        d.mesh.position.set(
          THREE.MathUtils.lerp(d.startX, d.endX, p),
          dropY,
          archZ
        );
        d.mesh.scale.setScalar(0.65 + p * 0.6);
      }

      // Animate expanding water ripple rings
      for (let i = 0; i < ripples.length; i++) {
        const r = ripples[i];
        const p = (elapsed * r.speed + r.phase) % 1.0;
        r.mesh.scale.setScalar(0.45 + p * r.maxScale);
        r.mat.opacity = (1 - p) * 0.36;
      }

      // Gentle bobbing lotus pads & flowers
      for (let i = 0; i < floatingLotuses.length; i++) {
        const l = floatingLotuses[i];
        l.node.position.y = l.baseY + Math.sin(elapsed * 1.5 + l.phase) * 0.015;
        l.node.rotation.z = Math.sin(elapsed * 0.9 + l.phase) * 0.04;
      }

      // Subtle underwater shimmer
      if (underwaterLight) {
        underwaterLight.intensity = 4.1 + Math.sin(elapsed * 2.1) * 0.5;
      }
    },
  };
}

interface PetRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  legs: THREE.Group[]; // [FL, FR, BL, BR]
}

function buildDogRig(coatHex: number, bellyHex: number, collarHex: number, scale = 1): PetRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.78 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: bellyHex, roughness: 0.82 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1c1715, roughness: 0.25 });
  const collarMat = new THREE.MeshStandardMaterial({
    color: collarHex,
    emissive: collarHex,
    emissiveIntensity: 0.18,
    roughness: 0.4,
  });

  // Torso + chest
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 6, 10), coatMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.34, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), bellyMat);
  chest.position.set(0, 0.33, 0.16);
  bodyPivot.add(chest);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 6, 14), collarMat);
  collar.rotation.x = Math.PI / 2.2;
  collar.position.set(0, 0.42, 0.2);
  bodyPivot.add(collar);

  // Head + muzzle + floppy ears + bright eyes
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.48, 0.24);
  bodyPivot.add(headPivot);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), coatMat);
  skull.castShadow = true;
  headPivot.add(skull);

  const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.075, 5, 8), bellyMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.025, 0.12);
  headPivot.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), noseMat);
  nose.position.set(0, -0.005, 0.175);
  headPivot.add(nose);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), noseMat);
    eye.position.set(side * 0.055, 0.03, 0.115);
    headPivot.add(eye);

    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.085, 4, 6), coatMat);
    ear.position.set(side * 0.115, 0.02, 0.01);
    ear.rotation.z = side * 0.32;
    ear.rotation.x = 0.15;
    headPivot.add(ear);
  }

  // Articulated Wagging Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.41, -0.22);
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.19, 4, 8), coatMat);
  tail.position.set(0, 0.1, -0.06);
  tail.rotation.x = -0.65;
  tailPivot.add(tail);
  bodyPivot.add(tailPivot);

  // 4 Articulated Legs
  const legs: THREE.Group[] = [];
  const legOffsets = [
    [-0.09, 0.24, 0.14],
    [0.09, 0.24, 0.14],
    [-0.09, 0.24, -0.15],
    [0.09, 0.24, -0.15],
  ];
  legOffsets.forEach(([lx, ly, lz]) => {
    const lp = new THREE.Group();
    lp.position.set(lx, ly, lz);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.15, 4, 6), coatMat);
    legMesh.position.y = -0.1;
    lp.add(legMesh);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.044, 6, 6), bellyMat);
    paw.scale.set(1, 0.6, 1.25);
    paw.position.set(0, -0.21, 0.018);
    lp.add(paw);
    bodyPivot.add(lp);
    legs.push(lp);
  });

  // Soft contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.32 * scale, 16),
    new THREE.MeshBasicMaterial({
      color: 0x050404,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  return { root, bodyPivot, headPivot, tailPivot, legs };
}

function buildCatRig(coatHex: number, accentHex: number, collarHex: number, scale = 1): PetRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.76 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xf4a5a5, roughness: 0.35 });
  const collarMat = new THREE.MeshStandardMaterial({ color: collarHex, roughness: 0.4 });

  // Lithe Cat Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.28, 6, 10), coatMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.25, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const bib = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), accentMat);
  bib.position.set(0, 0.25, 0.13);
  bodyPivot.add(bib);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 6, 12), collarMat);
  collar.rotation.x = Math.PI / 2.2;
  collar.position.set(0, 0.32, 0.16);
  bodyPivot.add(collar);

  // Cute Round Cat Head + Pointed Triangular Ears
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.38, 0.2);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.112, 12, 10), coatMat);
  head.scale.set(1.06, 0.94, 0.96);
  headPivot.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), accentMat);
  muzzle.scale.set(1.15, 0.78, 0.85);
  muzzle.position.set(0, -0.025, 0.092);
  headPivot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), noseMat);
  nose.position.set(0, -0.012, 0.128);
  headPivot.add(nose);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
    eye.position.set(side * 0.046, 0.018, 0.095);
    headPivot.add(eye);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.095, 4), coatMat);
    ear.position.set(side * 0.068, 0.108, 0.005);
    ear.rotation.z = -side * 0.22;
    headPivot.add(ear);
  }

  // Long Curved Expressive Cat Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.29, -0.18);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.14, -0.1),
    new THREE.Vector3(0, 0.29, -0.06),
    new THREE.Vector3(0, 0.34, 0.02),
  ]);
  const tailMesh = new THREE.Mesh(
    new THREE.TubeGeometry(tailCurve, 10, 0.022, 6, false),
    coatMat
  );
  tailPivot.add(tailMesh);
  bodyPivot.add(tailPivot);

  // 4 Delicate Cat Legs
  const legs: THREE.Group[] = [];
  const legOffsets = [
    [-0.068, 0.18, 0.12],
    [0.068, 0.18, 0.12],
    [-0.068, 0.18, -0.12],
    [0.068, 0.18, -0.12],
  ];
  legOffsets.forEach(([lx, ly, lz]) => {
    const lp = new THREE.Group();
    lp.position.set(lx, ly, lz);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.12, 4, 6), coatMat);
    legMesh.position.y = -0.08;
    lp.add(legMesh);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), accentMat);
    paw.scale.set(1, 0.6, 1.2);
    paw.position.set(0, -0.16, 0.015);
    lp.add(paw);
    bodyPivot.add(lp);
    legs.push(lp);
  });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.24 * scale, 14),
    new THREE.MeshBasicMaterial({
      color: 0x050404,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  return { root, bodyPivot, headPivot, tailPivot, legs };
}

function animatePetQuadruped(pet: PetRig, elapsed: number, phase: number, strideAmp: number, hopAmp: number) {
  const s = Math.sin(elapsed * 8.5 + phase);
  pet.legs[0].rotation.x = s * strideAmp;
  pet.legs[3].rotation.x = s * strideAmp;
  pet.legs[1].rotation.x = -s * strideAmp;
  pet.legs[2].rotation.x = -s * strideAmp;
  pet.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 8.5 + phase)) * hopAmp;
  pet.tailPivot.rotation.z = Math.sin(elapsed * 11.5 + phase) * 0.42;
}

function createHeartSparkleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 56);
  grad.addColorStop(0, 'rgba(255, 190, 210, 0.92)');
  grad.addColorStop(0.6, 'rgba(244, 114, 182, 0.4)');
  grad.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Cute glossy heart glyph
  ctx.fillStyle = '#FFE4EC';
  ctx.beginPath();
  ctx.moveTo(64, 96);
  ctx.bezierCurveTo(22, 70, 22, 34, 46, 34);
  ctx.bezierCurveTo(58, 34, 64, 44, 64, 48);
  ctx.bezierCurveTo(64, 44, 70, 34, 82, 34);
  ctx.bezierCurveTo(106, 34, 106, 70, 64, 96);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface InteractivePetEntry {
  id: string;
  species: 'dog' | 'cat';
  name: string;
  reactions: string[];
  rig: PetRig;
  canFollow: boolean;
  homePos: THREE.Vector3;
  excitedTimer: number;
  followTimer: number;
  spinAngle: number;
  reactionCursor: number;
}

interface HeartBurstParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  velX: number;
  velY: number;
  velZ: number;
}

/**
 * Builds 8 lively, deeply interactive animated dogs & cats playing around the courtyard & La Vang lawn!
 * - Tap/click any dog or cat to pet them: dogs leap & spin 360° with wagging tails + follow you happily;
 *   cats purr, pounce-hop playfully, and burst rising floating hearts!
 * - Walking near them makes them turn their heads eagerly & wag tails faster.
 * - Walking near the bouncing orange toy ball kicks it playfully across the grass while Cún Mít & Mèo Mướp chase it!
 */
export function buildCourtyardPets(isMobile = false): InteractivePetsHandle {
  const group = new THREE.Group();
  const clickablePets: THREE.Mesh[] = [];
  const entries: InteractivePetEntry[] = [];
  const hitGeo = new THREE.SphereGeometry(0.68, 8, 8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const registerPet = (
    id: string,
    species: 'dog' | 'cat',
    name: string,
    reactions: string[],
    rig: PetRig,
    canFollow: boolean,
    homeX: number,
    homeZ: number
  ) => {
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.set(0, 0.42, 0);
    hit.userData.petId = id;
    rig.root.add(hit);
    clickablePets.push(hit);
    group.add(rig.root);
    entries.push({
      id,
      species,
      name,
      reactions,
      rig,
      canFollow,
      homePos: new THREE.Vector3(homeX, 0, homeZ),
      excitedTimer: 0,
      followTimer: 0,
      spinAngle: 0,
      reactionCursor: 0,
    });
  };

  // 1. Pair A (Left-Front Meadow): Golden Puppy "Bông" & Ginger Kitty "Cam" chasing in a figure-8!
  const goldenPup = buildDogRig(0xd99b43, 0xf6e3be, 0xdc2626, 1.05);
  const gingerCat = buildCatRig(0xe07b39, 0xfff3e0, 0x38bdf8, 1.0);
  registerPet(
    'dog_bong',
    'dog',
    'Cún Bông',
    [
      'Cún Bông vui mừng nhảy cẫng lên, xoay vòng tròn và chạy theo bạn!',
      'Cún Bông sủa gâu gâu thích thú và vẫy đuôi rối rít!',
    ],
    goldenPup,
    true,
    -4.5,
    3.5
  );
  registerPet(
    'cat_cam',
    'cat',
    'Mèo Cam',
    [
      'Mèo Cam kêu meo meo dễ thương rồi nhảy nhót quanh chân bạn!',
      'Mèo Cam cọ má nũng nịu và rên gừ gừ cực chill!',
    ],
    gingerCat,
    true,
    -4.5,
    3.5
  );

  // 2. Pair B (Right-Front Lawn): Cream Corgi "Mít" & Tuxedo Kitty "Mướp" playing with an interactive soccer ball!
  const creamPup = buildDogRig(0xead6b0, 0xfffaf0, 0x10b981, 0.94);
  const tuxedoCat = buildCatRig(0x282930, 0xf8fafc, 0xf59e0b, 0.96);
  registerPet(
    'dog_mit',
    'dog',
    'Cún Mít',
    [
      'Cún Mít tung người đón bóng rồi chạy lon ton bên cạnh bạn!',
      'Cún Mít lắc mông siêu đáng yêu và vẫy đuôi tít mù!',
    ],
    creamPup,
    true,
    4.6,
    3.8
  );
  registerPet(
    'cat_muop',
    'cat',
    'Mèo Mướp',
    [
      'Mèo Mướp vồ nhẹ quả bóng cam rồi nhảy bật lên cực phấn khích!',
      'Mèo Mướp vươn vai dễ thương và ngoe nguẩy đuôi chào bạn!',
    ],
    tuxedoCat,
    true,
    4.6,
    3.8
  );

  const playBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 14, 12),
    new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0xb45309,
      emissiveIntensity: 0.3,
      roughness: 0.38,
    })
  );
  group.add(playBall);
  const ballPos = new THREE.Vector3(4.6, 0.16, 3.8);
  const ballVel = new THREE.Vector3(0, 0, 0);
  let ballKickedTimer = 0;

  // 3. Curious Calico Cat "Bông Sen" perched on the Koi pond deck watching the fish!
  const pondCat = buildCatRig(0xf5efe6, 0xd97706, 0xec4899, 0.98);
  pondCat.root.position.set(-1.18, 0.19, HUB_POND_CONFIG.centerZ + HUB_POND_CONFIG.waterRadius + 0.16);
  pondCat.root.rotation.y = Math.PI + 0.28;
  pondCat.legs[2].rotation.x = -0.95;
  pondCat.legs[3].rotation.x = -0.95;
  pondCat.bodyPivot.position.y = -0.05;
  registerPet(
    'cat_sen',
    'cat',
    'Mèo Bông Sen',
    [
      'Mèo Bông Sen vẫy chân trước chào bạn rồi quay lại ngắm đàn cá Koi!',
      'Mèo Bông Sen kêu meo khe khẽ và thích thú khi được bạn xoa đầu!',
    ],
    pondCat,
    false,
    pondCat.root.position.x,
    pondCat.root.position.z
  );

  // 4. Fluffy Brown-White Dog "Gấu" trotting near right meadow
  const gardenDog = buildDogRig(0x8c5b3c, 0xf3e5d0, 0xf59e0b, 1.08);
  registerPet(
    'dog_gau',
    'dog',
    'Cún Gấu',
    [
      'Cún Gấu nhảy bật lên phấn khích và chạy tới quấn quýt bên bạn!',
      'Cún Gấu xoay một vòng tròn thật vui rồi vẫy đuôi chào đón!',
    ],
    gardenDog,
    true,
    6.9,
    -1.6
  );

  // 5. Cozy White-Cream Kitty "Sữa" near outer left lantern bench
  const cozyCat = buildCatRig(0xf4ece1, 0xe7c6a4, 0xef4444, 0.92);
  cozyCat.root.position.set(-7.3, 0, 6.2);
  cozyCat.root.rotation.y = 0.82;
  registerPet(
    'cat_sua',
    'cat',
    'Mèo Sữa',
    [
      'Mèo Sữa dụi đầu ấm áp rồi nhảy lên vui vẻ chào bạn!',
      'Mèo Sữa gừ gừ êm ái và vẫy đuôi thật dễ thương!',
    ],
    cozyCat,
    false,
    -7.3,
    6.2
  );

  // 6. Cheerful Golden-Cream Puppy "Cún Vàng" playing along the peaceful lawn near Thánh Địa La Vang!
  const laVangPup = buildDogRig(0xeab354, 0xfff8e7, 0x38bdf8, 0.96);
  registerPet(
    'dog_lavang',
    'dog',
    'Cún Vàng',
    [
      'Cún Vàng tung tăng chào đón bạn đến thăm Thánh Địa La Vang!',
      'Cún Vàng nhảy cao vui nhộn và lon ton dẫn lối bên cạnh bạn!',
    ],
    laVangPup,
    true,
    -15.2,
    5.6
  );

  // Pooled 3D Rising Heart & Sparkle Sprites (Zero runtime allocation in render loop!)
  const heartTex = createHeartSparkleTexture();
  const heartPool: HeartBurstParticle[] = [];
  const poolSize = isMobile ? 12 : 20;
  for (let i = 0; i < poolSize; i++) {
    const mat = new THREE.SpriteMaterial({
      map: heartTex,
      color: i % 2 === 0 ? 0xfda4af : 0xfde68a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    sp.scale.set(0.42, 0.42, 1);
    group.add(sp);
    heartPool.push({
      sprite: sp,
      mat,
      active: false,
      age: 0,
      maxAge: 1.25,
      velX: 0,
      velY: 1.15,
      velZ: 0,
    });
  }

  const spawnHearts = (origin: THREE.Vector3, count: number) => {
    let spawned = 0;
    for (let i = 0; i < heartPool.length && spawned < count; i++) {
      const p = heartPool[i];
      if (!p.active) {
        p.active = true;
        p.age = 0;
        p.maxAge = 1.05 + (spawned % 3) * 0.22;
        const ang = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
        p.velX = Math.cos(ang) * 0.45;
        p.velY = 1.15 + Math.random() * 0.45;
        p.velZ = Math.sin(ang) * 0.45;
        p.sprite.position.set(origin.x, origin.y + 0.72, origin.z);
        p.sprite.visible = true;
        p.mat.opacity = 1;
        spawned++;
      }
    }
  };

  const byId = new Map<string, InteractivePetEntry>();
  entries.forEach((e) => byId.set(e.id, e));

  const interactWithPet = (petId: string, playerPos: THREE.Vector3): PetInteractionResult | null => {
    const entry = byId.get(petId);
    if (!entry) return null;
    entry.excitedTimer = 2.25;
    entry.spinAngle = 0;
    if (entry.canFollow) {
      entry.followTimer = 7.5;
    }
    spawnHearts(entry.rig.root.position, isMobile ? 4 : 6);

    // If petting ball-playing pets, playfully bounce the ball toward the player!
    if (petId === 'dog_mit' || petId === 'cat_muop') {
      const dx = playerPos.x - ballPos.x;
      const dz = playerPos.z - ballPos.z;
      const d = Math.max(0.5, Math.hypot(dx, dz));
      ballVel.set((dx / d) * 2.4, 0, (dz / d) * 2.4);
      ballKickedTimer = 2.5;
    }

    const msg = entry.reactions[entry.reactionCursor % entry.reactions.length];
    entry.reactionCursor += 1;
    return {
      petId: entry.id,
      species: entry.species,
      name: entry.name,
      reactionVi: msg,
    };
  };

  // Helper to smoothly steer a following pet beside the player while keeping out of the Koi Pond
  const updateFollowingPet = (
    entry: InteractivePetEntry,
    elapsed: number,
    delta: number,
    playerPos: THREE.Vector3,
    sideOffset: number
  ) => {
    const pos = entry.rig.root.position;
    const tx = playerPos.x + Math.cos(elapsed * 0.6 + sideOffset) * 1.45;
    const tz = playerPos.z + Math.sin(elapsed * 0.6 + sideOffset) * 1.45;
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.45) {
      const speed = Math.min(3.9, 2.0 + dist * 0.55);
      const step = Math.min(dist, speed * delta);
      let nx = pos.x + (dx / dist) * step;
      let nz = pos.z + (dz / dist) * step;
      // Keep pets safely out of the Koi pond water
      const pdx = nx - HUB_POND_CONFIG.centerX;
      const pdz = nz - HUB_POND_CONFIG.centerZ;
      const pd = Math.hypot(pdx, pdz);
      if (pd < HUB_POND_CONFIG.collisionRadius + 0.35 && pd > 0.01) {
        nx = HUB_POND_CONFIG.centerX + (pdx / pd) * (HUB_POND_CONFIG.collisionRadius + 0.35);
        nz = HUB_POND_CONFIG.centerZ + (pdz / pd) * (HUB_POND_CONFIG.collisionRadius + 0.35);
      }
      pos.set(nx, 0, nz);
      entry.rig.root.rotation.y = Math.atan2(dx, dz);
      animatePetQuadruped(entry.rig, elapsed, sideOffset, 0.72, 0.11);
    } else {
      // Look up eagerly at the player and wag tail fast!
      entry.rig.root.rotation.y = Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z);
      entry.rig.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 6.5)) * 0.06;
      entry.rig.tailPivot.rotation.z = Math.sin(elapsed * 18) * 0.55;
      entry.rig.headPivot.rotation.x = -0.22;
      for (const leg of entry.rig.legs) leg.rotation.x = 0;
    }
  };

  return {
    group,
    clickablePets,
    interactWithPet,
    update: (elapsed: number, delta: number, playerPos: THREE.Vector3) => {
      // 1. Update pooled rising heart particles
      for (let i = 0; i < heartPool.length; i++) {
        const p = heartPool[i];
        if (!p.active) continue;
        p.age += delta;
        if (p.age >= p.maxAge) {
          p.active = false;
          p.sprite.visible = false;
          continue;
        }
        const t = p.age / p.maxAge;
        p.sprite.position.x += p.velX * delta;
        p.sprite.position.y += p.velY * delta;
        p.sprite.position.z += p.velZ * delta;
        p.mat.opacity = 1 - t;
        const sc = 0.28 + Math.sin(t * Math.PI) * 0.28;
        p.sprite.scale.set(sc, sc, 1);
      }

      // 2. Interactive Orange Toy Ball Physics (player can kick it just by walking close!)
      const distPlayerBall = Math.hypot(playerPos.x - ballPos.x, playerPos.z - ballPos.z);
      if (distPlayerBall < 0.95 && ballKickedTimer < 1.8) {
        const kx = ballPos.x - playerPos.x;
        const kz = ballPos.z - playerPos.z;
        const kl = Math.max(0.05, Math.hypot(kx, kz));
        ballVel.set((kx / kl) * 4.2, 0, (kz / kl) * 4.2);
        ballKickedTimer = 2.8;
      }

      if (ballKickedTimer > 0) {
        ballKickedTimer = Math.max(0, ballKickedTimer - delta);
        ballPos.x += ballVel.x * delta;
        ballPos.z += ballVel.z * delta;
        ballVel.multiplyScalar(Math.exp(-1.9 * delta));
        // Keep ball safely inside right lawn bounds and out of pond
        ballPos.x = THREE.MathUtils.clamp(ballPos.x, 2.2, 9.5);
        ballPos.z = THREE.MathUtils.clamp(ballPos.z, 1.0, 7.6);
        const bounce = Math.abs(Math.sin(elapsed * 7.5)) * (0.1 + ballVel.length() * 0.14);
        playBall.position.set(ballPos.x, 0.16 + bounce, ballPos.z);
        playBall.rotation.x += ballVel.z * delta * 3.5;
        playBall.rotation.z -= ballVel.x * delta * 3.5;
      } else {
        const ballAngle = elapsed * 0.95;
        const targetBx = 4.6 + Math.cos(ballAngle) * 1.15;
        const targetBz = 3.8 + Math.sin(ballAngle) * 0.95;
        ballPos.x = THREE.MathUtils.damp(ballPos.x, targetBx, 2.5, delta);
        ballPos.z = THREE.MathUtils.damp(ballPos.z, targetBz, 2.5, delta);
        const bounce = Math.abs(Math.sin(elapsed * 4.2)) * 0.24;
        playBall.position.set(ballPos.x, 0.16 + bounce, ballPos.z);
        playBall.rotation.x = elapsed * 3.5;
        playBall.rotation.z = elapsed * 2.4;
      }

      // 3. Routine autonomous movement OR excited follow-player behavior for each pet
      const eGinger = byId.get('cat_cam')!;
      const eGolden = byId.get('dog_bong')!;
      const eCream = byId.get('dog_mit')!;
      const eTux = byId.get('cat_muop')!;
      const ePond = byId.get('cat_sen')!;
      const eGarden = byId.get('dog_gau')!;
      const eCozy = byId.get('cat_sua')!;
      const eLaVang = byId.get('dog_lavang')!;

      // Pair A: Figure-8 joyful chase on left-front lawn
      const tA = elapsed * 0.72;
      if (eGinger.followTimer > 0) {
        updateFollowingPet(eGinger, elapsed, delta, playerPos, 0.4);
      } else {
        const ax1 = -4.5 + Math.sin(tA) * 1.85;
        const az1 = 3.5 + Math.sin(tA * 2) * 1.15;
        gingerCat.root.position.set(ax1, 0, az1);
        gingerCat.root.rotation.y = Math.atan2(Math.cos(tA) * 1.85, Math.cos(tA * 2) * 2.3);
        animatePetQuadruped(gingerCat, elapsed, 0, 0.65, 0.08);
      }

      if (eGolden.followTimer > 0) {
        updateFollowingPet(eGolden, elapsed, delta, playerPos, 2.1);
      } else {
        const tA2 = tA - 0.58;
        const ax2 = -4.5 + Math.sin(tA2) * 1.85;
        const az2 = 3.5 + Math.sin(tA2 * 2) * 1.15;
        goldenPup.root.position.set(ax2, 0, az2);
        goldenPup.root.rotation.y = Math.atan2(Math.cos(tA2) * 1.85, Math.cos(tA2 * 2) * 2.3);
        animatePetQuadruped(goldenPup, elapsed, 1.2, 0.72, 0.1);
      }

      // Pair B: Ball chase on right-front lawn (always chases the live ball position!)
      if (eCream.followTimer > 0) {
        updateFollowingPet(eCream, elapsed, delta, playerPos, 3.6);
      } else {
        const dAngle = elapsed * 0.95 - 0.72;
        const dx1 = ballPos.x + Math.cos(dAngle) * 1.05;
        const dz1 = ballPos.z + Math.sin(dAngle) * 0.95;
        creamPup.root.position.x = THREE.MathUtils.damp(creamPup.root.position.x, dx1, 3.8, delta);
        creamPup.root.position.z = THREE.MathUtils.damp(creamPup.root.position.z, dz1, 3.8, delta);
        creamPup.root.rotation.y = Math.atan2(
          ballPos.x - creamPup.root.position.x,
          ballPos.z - creamPup.root.position.z
        );
        animatePetQuadruped(creamPup, elapsed, 2.1, 0.68, 0.1);
      }

      if (eTux.followTimer > 0) {
        updateFollowingPet(eTux, elapsed, delta, playerPos, 4.9);
      } else {
        const cAngle = elapsed * 0.95 + 2.25;
        const cx1 = ballPos.x + Math.cos(cAngle) * 1.02;
        const cz1 = ballPos.z + Math.sin(cAngle) * 0.9;
        tuxedoCat.root.position.x = THREE.MathUtils.damp(tuxedoCat.root.position.x, cx1, 3.6, delta);
        tuxedoCat.root.position.z = THREE.MathUtils.damp(tuxedoCat.root.position.z, cz1, 3.6, delta);
        tuxedoCat.root.rotation.y = Math.atan2(
          ballPos.x - tuxedoCat.root.position.x,
          ballPos.z - tuxedoCat.root.position.z
        );
        animatePetQuadruped(tuxedoCat, elapsed, 3.4, 0.62, 0.085);
      }

      // Pond Cat watching Koi fish & waving paw
      pondCat.headPivot.rotation.y = Math.sin(elapsed * 1.25) * 0.42;
      pondCat.headPivot.rotation.x = 0.24 + Math.sin(elapsed * 2.1) * 0.06;
      pondCat.tailPivot.rotation.z = Math.sin(elapsed * 2.6) * 0.35;
      const pawWave = Math.max(0, Math.sin(elapsed * 1.6 - 0.5));
      pondCat.legs[1].rotation.x = -pawWave * 0.85;

      // Garden Dog trotting in right meadow
      if (eGarden.followTimer > 0) {
        updateFollowingPet(eGarden, elapsed, delta, playerPos, 1.3);
      } else {
        const gT = elapsed * 0.48;
        const gx = 6.9 + Math.cos(gT) * 1.35;
        const gz = -1.6 + Math.sin(gT) * 1.85;
        gardenDog.root.position.set(gx, 0, gz);
        gardenDog.root.rotation.y = Math.atan2(-Math.sin(gT) * 1.35, Math.cos(gT) * 1.85);
        animatePetQuadruped(gardenDog, elapsed, 4.2, 0.54, 0.065);
      }

      // Cozy White Kitty swaying tail
      cozyCat.headPivot.rotation.y = Math.sin(elapsed * 0.8) * 0.35;
      cozyCat.tailPivot.rotation.z = Math.sin(elapsed * 1.8) * 0.26;
      cozyCat.bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.012;

      // La Vang Lawn Puppy bounding joyfully near the pilgrimage promenade
      if (eLaVang.followTimer > 0) {
        updateFollowingPet(eLaVang, elapsed, delta, playerPos, 5.6);
      } else {
        const lT = elapsed * 0.64;
        const lx = -15.4 + Math.cos(lT) * 1.75;
        const lz = 6.1 + Math.sin(lT) * 1.15;
        laVangPup.root.position.set(lx, 0, lz);
        laVangPup.root.rotation.y = Math.atan2(-Math.sin(lT) * 1.75, Math.cos(lT) * 1.15);
        animatePetQuadruped(laVangPup, elapsed, 5.1, 0.66, 0.095);
      }

      // 4. Overlay Joyful Excited Jump/Spin Reactions & Proximity Curiosity on all 8 pets!
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (e.followTimer > 0) {
          e.followTimer = Math.max(0, e.followTimer - delta);
        }

        const pDist = Math.hypot(
          playerPos.x - e.rig.root.position.x,
          playerPos.z - e.rig.root.position.z
        );

        if (e.excitedTimer > 0) {
          e.excitedTimer = Math.max(0, e.excitedTimer - delta);
          const progress = 1 - e.excitedTimer / 2.25;
          if (e.species === 'dog') {
            // Ecstatic double jump + happy 360° spin + turbo tail wag!
            const jumpH = Math.abs(Math.sin(progress * Math.PI * 3)) * 0.48;
            e.rig.bodyPivot.position.y += jumpH;
            e.rig.bodyPivot.rotation.y = progress * Math.PI * 4;
            e.rig.tailPivot.rotation.z = Math.sin(elapsed * 26) * 0.72;
            e.rig.headPivot.rotation.z = Math.sin(elapsed * 16) * 0.24;
          } else {
            // Adorable playful kitty pounce-hop + happy wiggle!
            const hop = Math.abs(Math.sin(progress * Math.PI * 2.5)) * 0.36;
            e.rig.bodyPivot.position.y += hop;
            e.rig.bodyPivot.rotation.z = Math.sin(elapsed * 14) * 0.22;
            e.rig.tailPivot.rotation.z = Math.sin(elapsed * 18) * 0.62;
          }
          if (e.excitedTimer <= 0.01) {
            e.rig.bodyPivot.rotation.y = 0;
            e.rig.bodyPivot.rotation.z = 0;
          }
        } else if (pDist < 3.1) {
          // Proximity curiosity: pet notices the player, perks head up, and wags tail joyfully!
          e.rig.tailPivot.rotation.z = Math.sin(elapsed * 18 + i) * 0.56;
          e.rig.headPivot.rotation.x = -0.18;
          if (!e.canFollow && e.id === 'cat_sua') {
            e.rig.root.rotation.y = Math.atan2(
              playerPos.x - e.rig.root.position.x,
              playerPos.z - e.rig.root.position.z
            );
          }
        }
      }
    },
  };
}

/**
 * Builds ultra-chill outdoor courtyard props: warm lakeside timber benches with cushions,
 * a glowing stone campfire nook with rising sparks, warm overhead fairy-light canopies,
 * and glowing twilight reed & flower clusters around the pond.
 */
export function buildChillGardenProps(
  textures: ProceduralTexturePack,
  isMobile = false
): AnimatedSubScene {
  const group = new THREE.Group();

  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x6f472c,
    map: textures.woodAlbedo,
    roughness: 0.65,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262426,
    roughness: 0.42,
    metalness: 0.78,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x9a3412,
    roughness: 0.88,
  });
  const warmStoneMat = new THREE.MeshStandardMaterial({
    color: 0x5c534a,
    roughness: 0.84,
    flatShading: true,
  });

  // --- 1. Cozy Wooden Garden Benches with Soft Cushions & Floor Lanterns ---
  const buildBench = (x: number, z: number, yaw: number) => {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = yaw;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.56), cedarMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    bg.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.08), cedarMat);
    back.position.set(0, 0.78, -0.24);
    back.rotation.x = -0.14;
    bg.add(back);

    for (const sx of [-0.78, 0.78]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.5), ironMat);
      leg.position.set(sx, 0.24, 0);
      bg.add(leg);
    }

    // Soft warm throw pillow on one end of the bench
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.18), cushionMat);
    pillow.position.set(0.54, 0.64, -0.1);
    pillow.rotation.z = -0.12;
    bg.add(pillow);

    // Small warm brass floor lantern beside bench
    const lanBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 8), ironMat);
    lanBase.position.set(-1.18, 0.025, 0.12);
    bg.add(lanBase);
    const lanCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd782 })
    );
    lanCore.position.set(-1.18, 0.16, 0.12);
    bg.add(lanCore);
    const lanCap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 8), ironMat);
    lanCap.position.set(-1.18, 0.31, 0.12);
    bg.add(lanCap);

    group.add(bg);
  };

  // Garden benches placed cleanly outside the outer edges of both roads (100% unobstructed paths!)
  buildBench(-7.8, 5.8, 0.72);
  buildBench(-9.6, 2.2, 1.05);
  buildBench(8.6, 2.0, -1.18);

  // --- 2. Cozy Stone Campfire / Brazier Nook on the Right-Side Lawn (x=8.4, z=6.0) ---
  const fireGroup = new THREE.Group();
  fireGroup.position.set(8.4, 0, 6.0);

  // Ring of warm river stones
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), warmStoneMat);
    st.position.set(Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72);
    st.scale.set(1.1, 0.72, 0.95);
    st.rotation.y = a;
    fireGroup.add(st);
  }
  // Crossed cedar logs
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.95, 7), cedarMat);
    log.position.set(0, 0.14, 0);
    log.rotation.z = Math.PI / 2 - 0.18;
    log.rotation.y = (i / 4) * Math.PI;
    fireGroup.add(log);
  }
  // Glowing ember bed + dancing warm flame tongues
  const emberBed = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({ color: 0xea580c })
  );
  emberBed.rotation.x = -Math.PI / 2;
  emberBed.position.y = 0.06;
  fireGroup.add(emberBed);

  const fireFlameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.78, 8),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
    })
  );
  fireFlameOuter.position.y = 0.45;
  fireGroup.add(fireFlameOuter);

  const fireFlameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.56, 7),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  fireFlameInner.position.y = 0.36;
  fireGroup.add(fireFlameInner);

  const fireHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffa03b,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  fireHalo.position.y = 0.55;
  fireHalo.scale.set(2.8, 2.8, 1);
  fireGroup.add(fireHalo);

  let fireLight: THREE.PointLight | null = null;
  if (!isMobile) {
    fireLight = new THREE.PointLight(0xff9b42, 6.2, 13.5, 1.5);
    fireLight.position.set(0, 0.85, 0);
    fireGroup.add(fireLight);
  }

  // Two rustic wooden log seats curved around the firepit
  for (const ang of [2.15, 3.25]) {
    const seatLog = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 1.35, 10), cedarMat);
    seatLog.rotation.z = Math.PI / 2;
    seatLog.rotation.y = ang + Math.PI / 2;
    seatLog.position.set(Math.cos(ang) * 1.85, 0.22, Math.sin(ang) * 1.85);
    fireGroup.add(seatLog);
  }

  // Rising campfire embers
  const emberSprites: { mesh: THREE.Mesh; phase: number; speed: number; radius: number }[] = [];
  const emberGeo = new THREE.SphereGeometry(0.028, 5, 5);
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const emberCount = isMobile ? 6 : 12;
  for (let i = 0; i < emberCount; i++) {
    const m = new THREE.Mesh(emberGeo, emberMat);
    fireGroup.add(m);
    emberSprites.push({
      mesh: m,
      phase: i / emberCount,
      speed: 0.35 + (i % 3) * 0.1,
      radius: 0.15 + (i % 4) * 0.08,
    });
  }
  group.add(fireGroup);

  // --- 3. Overhead Warm Edison Fairy-Light Garlands Framing the Central Courtyard ---
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.9 });
  const bulbMatWarm = new THREE.MeshBasicMaterial({ color: 0xffe49c });
  const bulbMatPeach = new THREE.MeshBasicMaterial({ color: 0xffc67c });

  const postCoords: [number, number][] = [
    [-4.8, 8.8],
    [-6.6, 2.2],
    [4.8, 8.8],
    [6.6, 2.2],
  ];
  postCoords.forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 3.7, 8), cedarMat);
    post.position.set(px, 1.85, pz);
    group.add(post);
  });

  const garlandSpans: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(-4.8, 3.55, 8.8), new THREE.Vector3(-6.6, 3.55, 2.2)],
    [new THREE.Vector3(4.8, 3.55, 8.8), new THREE.Vector3(6.6, 3.55, 2.2)],
    [new THREE.Vector3(-4.8, 3.55, 8.8), new THREE.Vector3(4.8, 3.55, 8.8)],
  ];
  garlandSpans.forEach(([a, b]) => {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.58;
    const curve = new THREE.CatmullRomCurve3([a, mid, b]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.014, 5, false), wireMat));
    const count = isMobile ? 6 : 9;
    for (let k = 1; k < count; k++) {
      const pt = curve.getPoint(k / count);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 7, 7),
        k % 2 === 0 ? bulbMatWarm : bulbMatPeach
      );
      bulb.position.set(pt.x, pt.y - 0.08, pt.z);
      group.add(bulb);
    }
  });

  // --- 4. Twilight Reeds & Soft Glowing Flower Tufts Around Pond & Meadow Edges ---
  const reedCount = isMobile ? 36 : 64;
  const reedGeo = new THREE.ConeGeometry(0.045, 0.95, 5);
  const reedInst = new THREE.InstancedMesh(
    reedGeo,
    new THREE.MeshStandardMaterial({ color: 0x2f5e41, roughness: 0.85 }),
    reedCount
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < reedCount; i++) {
    const a = (i / reedCount) * Math.PI * 2 + (i % 5) * 0.09;
    // Skip front wooden deck opening
    const isFrontDeck = Math.sin(a) > 0.72 && Math.abs(Math.cos(a)) < 0.45;
    const r = HUB_POND_CONFIG.waterRadius + 0.42 + (i % 3) * 0.2;
    dummy.position.set(
      HUB_POND_CONFIG.centerX + Math.cos(a) * r,
      isFrontDeck ? -2.0 : 0.42,
      HUB_POND_CONFIG.centerZ + Math.sin(a) * r
    );
    dummy.rotation.set((i % 3 - 1) * 0.14, a, ((i + 1) % 3 - 1) * 0.12);
    dummy.scale.set(1, 0.7 + (i % 4) * 0.22, 1);
    dummy.updateMatrix();
    reedInst.setMatrixAt(i, dummy.matrix);
  }
  reedInst.computeBoundingSphere();
  group.add(reedInst);

  // Soft twilight flower dots scattered across the lawn
  const flowerCount = isMobile ? 32 : 58;
  const flowerInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.075, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x443020,
      emissiveIntensity: 0.25,
      roughness: 0.6,
    }),
    flowerCount
  );
  const fPalette = [0xfde68a, 0xf9a8d4, 0x93c5fd, 0xfed7aa, 0xe9d5ff];
  const fColor = new THREE.Color();
  for (let i = 0; i < flowerCount; i++) {
    const a = (i / flowerCount) * Math.PI * 2;
    const r = 6.6 + (i % 7) * 1.15;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r + 1.2;
    // Keep out of pond water
    const dPond = Math.hypot(fx - HUB_POND_CONFIG.centerX, fz - HUB_POND_CONFIG.centerZ);
    dummy.position.set(fx, dPond < HUB_POND_CONFIG.collisionRadius ? -2.0 : 0.08, fz);
    dummy.scale.setScalar(0.8 + (i % 3) * 0.35);
    dummy.rotation.set(0, a, 0);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    fColor.setHex(fPalette[i % fPalette.length]);
    flowerInst.setColorAt(i, fColor);
  }
  flowerInst.computeBoundingSphere();
  group.add(flowerInst);

  return {
    group,
    update: (elapsed: number) => {
      // Gentle living campfire flicker
      const flick = 0.88 + Math.sin(elapsed * 8.2) * 0.1 + Math.sin(elapsed * 13.7) * 0.07;
      fireFlameOuter.scale.set(0.95 + Math.sin(elapsed * 7.1) * 0.08, flick, 0.95);
      fireFlameInner.scale.set(0.92, flick * 0.95, 0.92);
      if (fireLight) {
        fireLight.intensity = 5.6 + Math.sin(elapsed * 6.5) * 0.85;
      }
      fireHalo.scale.setScalar(2.65 + Math.sin(elapsed * 5.2) * 0.25);

      for (let i = 0; i < emberSprites.length; i++) {
        const e = emberSprites[i];
        const p = (elapsed * e.speed + e.phase) % 1.0;
        const ang = elapsed * 1.8 + e.phase * 12;
        e.mesh.position.set(
          Math.cos(ang) * e.radius * (1 + p),
          0.35 + p * 2.2,
          Math.sin(ang) * e.radius * (1 + p)
        );
        e.mesh.scale.setScalar(1 - p * 0.8);
      }
    },
  };
}

/**
 * Builds 4 additional scenic carved granite stone benches cleanly outside walkways around
 * the Koi Pond & Crossroads Courtyard (12 extra clickable seats where users can sit & relax!).
 */
export function buildGardenStoneBenches(
  textures: ProceduralTexturePack,
  startSeatIndex: number,
  isMobile = false
): GardenStoneBenchesHandle {
  const group = new THREE.Group();
  const seats: HubStoneSeat[] = [];
  const clickableBenches: THREE.Mesh[] = [];

  const graniteMat = new THREE.MeshStandardMaterial({
    color: 0xd5d1c9,
    map: textures.stoneAlbedo,
    roughness: 0.54,
    metalness: 0.06,
  });
  const darkGraniteMat = new THREE.MeshStandardMaterial({
    color: 0x6c6862,
    roughness: 0.72,
    metalness: 0.08,
  });
  const sharedGeos = {
    slab: new THREE.BoxGeometry(2.15, 0.11, 0.52),
    back: new THREE.BoxGeometry(2.15, 0.36, 0.09),
    leg: new THREE.BoxGeometry(0.18, 0.36, 0.44),
    arm: new THREE.BoxGeometry(0.1, 0.22, 0.44),
    hit: new THREE.BoxGeometry(2.45, 1.2, 1.0),
  };

  // Scenic stone benches overlooking the Koi Pond, Hòn Non Bộ, playful pets, and Central Plaza
  // (100% clear of all pathways and pond rim!)
  const pondTarget = new THREE.Vector3(HUB_POND_CONFIG.centerX, 0.9, HUB_POND_CONFIG.centerZ);
  const courtyardTarget = new THREE.Vector3(0, 1.0, 4.2);

  const placements: { x: number; z: number; rotY: number; look: THREE.Vector3 }[] = [
    // Overlooking the Koi Pond & Hòn Non Bộ from front-left & front-right of the viewing deck
    { x: -3.25, z: 0.18, rotY: -0.45, look: pondTarget },
    { x: 3.25, z: 0.18, rotY: 0.45, look: pondTarget },
    // Peaceful outer courtyard stone benches framing the central compass plaza
    { x: -5.4, z: 9.8, rotY: -2.42, look: courtyardTarget },
    { x: 5.4, z: 9.8, rotY: 2.42, look: courtyardTarget },
  ];

  placements.forEach((pl) => {
    const { group: bGroup, hitProxy } = buildCarvedStoneBench(
      graniteMat,
      darkGraniteMat,
      sharedGeos,
      isMobile
    );
    bGroup.position.set(pl.x, 0, pl.z);
    bGroup.rotation.y = pl.rotY;
    group.add(bGroup);
    bGroup.updateMatrixWorld(true);

    const benchSeatIndices: number[] = [];
    for (const localX of [-0.68, 0, 0.68]) {
      const seatIdx = startSeatIndex + seats.length;
      benchSeatIndices.push(seatIdx);
      const sitWorld = new THREE.Vector3(localX, 0, -0.02).applyMatrix4(bGroup.matrixWorld);
      sitWorld.y = 0;
      const kneelWorld = new THREE.Vector3(localX, 0, -0.58).applyMatrix4(bGroup.matrixWorld);
      kneelWorld.y = 0;
      const standWorld = new THREE.Vector3(localX, 0, -0.44).applyMatrix4(bGroup.matrixWorld);
      standWorld.y = 0;
      seats.push({
        index: seatIdx,
        zone: 'garden',
        sitPosition: sitWorld,
        kneelPosition: kneelWorld,
        standPosition: standWorld,
        lookAt: pl.look.clone(),
      });
    }
    hitProxy.userData.hubSeatIndices = benchSeatIndices;
    clickableBenches.push(hitProxy);
  });

  return { group, seats, clickableBenches };
}

