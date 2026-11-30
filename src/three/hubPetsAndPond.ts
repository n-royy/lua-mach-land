import * as THREE from 'three';
import saintJosephImgUrl from '../assets/images/statue_saint_joseph_1795769738625.jpg';
import type { ProceduralTexturePack } from './proceduralTextures';

import { buildCarvedStoneBench, type BoxObstacle, type HubStoneSeat } from './laVangShrine';

export interface AnimatedSubScene {
  group: THREE.Group;
  boxObstacles?: BoxObstacle[];
  update: (elapsed: number, delta: number, nightFactor?: number) => void;
}

export interface PondConfig {
  centerX: number;
  centerZ: number;
  waterRadius: number;
  collisionRadius: number;
}

export interface GardenStoneBenchesHandle {
  group: THREE.Group;
  seats: HubStoneSeat[];
  clickableBenches: THREE.Mesh[];
  boxObstacles: BoxObstacle[];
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
  const wetStoneMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b4a48,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.045,
    roughness: 0.54,
    metalness: 0.08,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x6f472c,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.02,
    roughness: 0.62,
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

  // Animated Underwater Caustics Light-Net projected across the pond bed & pebbles
  const causticsMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNightFactor: { value: 0.5 },
    },
    vertexShader: `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uNightFactor;
      varying vec2 vPos;

      float causticPattern(vec2 p, float t) {
        vec2 i = p;
        float c = 0.0;
        float inten = 0.045;
        for (int n = 0; n < 3; n++) {
          float fn = float(n) + 1.0;
          i = p + vec2(
            cos(t * 0.65 * fn - i.x * 1.4) + sin(t * 0.52 + i.y * 1.3),
            sin(t * 0.58 * fn - i.y * 1.35) + cos(t * 0.48 + i.x * 1.25)
          );
          c += 1.0 / max(0.18, length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten))));
        }
        c /= 3.0;
        return clamp(pow(c * 0.14, 1.8), 0.0, 1.0);
      }

      void main() {
        float r = length(vPos);
        float edgeFade = smoothstep(4.75, 3.85, r) * smoothstep(1.15, 1.8, r);
        float caust = causticPattern(vPos * 0.72, uTime * 0.85);
        vec3 dayCol = vec3(0.45, 0.94, 0.96);
        vec3 nightCol = vec3(0.28, 0.78, 0.76);
        vec3 col = mix(dayCol, nightCol, uNightFactor);
        float alpha = caust * edgeFade * mix(0.42, 0.28, uNightFactor);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const causticsMesh = new THREE.Mesh(new THREE.CircleGeometry(waterRadius, 40), causticsMat);
  causticsMesh.rotation.x = -Math.PI / 2;
  causticsMesh.position.y = -0.44;
  causticsMesh.renderOrder = 2;
  group.add(causticsMesh);

  // Subtle warm underwater illumination glow so Koi fish shine clearly at twilight/night
  let underwaterLight: THREE.PointLight | null = null;
  if (!isMobile) {
    underwaterLight = new THREE.PointLight(0x5eead4, 4.4, 12.5, 1.5);
    underwaterLight.position.set(0, 0.45, 0.65);
    group.add(underwaterLight);
  }

  const statueWarmLight = new THREE.PointLight(0xffd78a, isMobile ? 6.2 : 5.4, 14.5, 1.45);
  statueWarmLight.position.set(0, 3.15, 1.45);
  group.add(statueWarmLight);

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

  const pondLampHaloMats: THREE.SpriteMaterial[] = [];
  const pondLampHaloSprites: THREE.Sprite[] = [];
  const pondGroundPoolMats: THREE.MeshBasicMaterial[] = [];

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

    const hMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffd068,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(hMat);
    halo.position.set(side * 1.56, 1.0, -0.22);
    halo.scale.set(1.3, 1.3, 1);
    deckGroup.add(halo);
    pondLampHaloMats.push(hMat);
    pondLampHaloSprites.push(halo);
  }
  // Low protective rope/timber handrail over the water side of the deck
  const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.12, 8), cedarMat);
  railBar.rotation.z = Math.PI / 2;
  railBar.position.set(0, 0.72, -0.22);
  deckGroup.add(railBar);
  group.add(deckGroup);

  // Traditional Carved Stone Garden Lanterns (Đèn đá) on the left & right flanks of the pond
  const stoneLanternPoolGeo = new THREE.PlaneGeometry(3.8, 3.8);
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
    const gMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffc857,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glow = new THREE.Sprite(gMat);
    glow.position.y = 1.26;
    glow.scale.set(1.6, 1.6, 1);
    lg.add(glow);
    pondLampHaloMats.push(gMat);
    pondLampHaloSprites.push(glow);

    const pMat = new THREE.MeshBasicMaterial({
      map: textures.glowSprite,
      color: 0xffc55e,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(stoneLanternPoolGeo, pMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.05;
    lg.add(pool);
    pondGroundPoolMats.push(pMat);

    group.add(lg);
  };
  buildStoneLantern(-waterRadius - 0.35, 1.35);
  buildStoneLantern(waterRadius + 0.35, 1.35);
  buildStoneLantern(0, -waterRadius - 0.55);

  // --- 3. Sculpted Marble Island Fountain & Sanctuary Monument of Saint Joseph (Tượng Thánh Giuse) ---
  const monument = new THREE.Group();
  monument.position.set(0, 0, -0.25);

  const creamMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xf1e8da,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.016,
    roughness: 0.34,
    metalness: 0.06,
  });
  const warmSandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xd8cab6,
    map: textures.stoneAlbedo,
    roughness: 0.56,
    metalness: 0.05,
  });
  const brushedGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf7cf74,
    emissive: 0xc87d1a,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.9,
  });
  const bronzeSpoutMat = new THREE.MeshStandardMaterial({
    color: 0x7c5b34,
    roughness: 0.32,
    metalness: 0.84,
  });

  // Submerged & rising circular stepped marble island pedestal grounded cleanly into the pond floor
  const submergedBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.58, 1.92, 0.66, isMobile ? 16 : 28),
    warmSandstoneMat
  );
  submergedBase.position.y = -0.22;
  monument.add(submergedBase);

  const lotusBasinTier = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.54, 0.24, isMobile ? 16 : 28),
    creamMarbleMat
  );
  lotusBasinTier.position.y = 0.2;
  lotusBasinTier.castShadow = !isMobile;
  lotusBasinTier.receiveShadow = true;
  monument.add(lotusBasinTier);

  const basinRimRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.42, 0.065, 8, isMobile ? 20 : 36),
    brushedGoldMat
  );
  basinRimRing.rotation.x = Math.PI / 2;
  basinRimRing.position.y = 0.33;
  monument.add(basinRimRing);

  // Octagonal carved marble column pedestal supporting Saint Joseph
  const pedShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(1.04, 1.18, 0.88, 8),
    creamMarbleMat
  );
  pedShaft.position.y = 0.76;
  pedShaft.rotation.y = Math.PI / 8;
  pedShaft.castShadow = !isMobile;
  pedShaft.receiveShadow = true;
  monument.add(pedShaft);

  const pedCap = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.06, 0.16, 8),
    creamMarbleMat
  );
  pedCap.position.y = 1.24;
  pedCap.rotation.y = Math.PI / 8;
  monument.add(pedCap);

  const pedGoldMolding = new THREE.Mesh(
    new THREE.TorusGeometry(1.14, 0.042, 8, 8),
    brushedGoldMat
  );
  pedGoldMolding.rotation.x = Math.PI / 2;
  pedGoldMolding.rotation.z = Math.PI / 8;
  pedGoldMolding.position.y = 1.32;
  monument.add(pedGoldMolding);

  // Engraved gilded marble nameplate: "THÁNH GIUSE"
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 512;
  plaqueCanvas.height = 128;
  const pCtx = plaqueCanvas.getContext('2d')!;
  pCtx.fillStyle = '#241a12';
  pCtx.fillRect(0, 0, 512, 128);
  pCtx.strokeStyle = '#F5C451';
  pCtx.lineWidth = 8;
  pCtx.strokeRect(8, 8, 496, 112);
  pCtx.fillStyle = '#FFF6D8';
  pCtx.font = '700 50px "Be Vietnam Pro", serif';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillText('THÁNH GIUSE', 256, 66);
  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = 4;

  const plaqueMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 0.27),
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      emissiveMap: plaqueTex,
      emissive: new THREE.Color(0xffe7aa),
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.4,
    })
  );
  plaqueMesh.position.set(0, 0.78, 1.07);
  monument.add(plaqueMesh);

  // Classical 4-Column Marble Shrine Tabernacle Framing the Statue of Saint Joseph
  const shrineY = 1.32;
  const artW = 1.62;
  const artH = 2.16; // exact 3:4 aspect ratio matching the high-res Saint Joseph statue artwork
  const artCenterY = shrineY + artH * 0.5 + 0.14;

  // Solid architectural carved stone sanctuary niche backing (360° finished from back & sides)
  const shrineBack = new THREE.Mesh(
    new THREE.BoxGeometry(artW + 0.26, artH + 0.24, 0.32),
    creamMarbleMat
  );
  shrineBack.position.set(0, artCenterY, -0.18);
  shrineBack.castShadow = !isMobile;
  shrineBack.receiveShadow = true;
  monument.add(shrineBack);

  // Ornate gilded rear cross relief on the back face so orbiting behind the pond looks reverent & sculpted
  const rearCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.32, 0.05), brushedGoldMat);
  rearCrossV.position.set(0, artCenterY + 0.08, -0.35);
  monument.add(rearCrossV);
  const rearCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.05), brushedGoldMat);
  rearCrossH.position.set(0, artCenterY + 0.36, -0.35);
  monument.add(rearCrossH);

  // 4 Fluted Marble Shrine Colonnettes with Gilded Capitals
  const colOffs: [number, number][] = [
    [-0.94, 0.16],
    [0.94, 0.16],
    [-0.94, -0.44],
    [0.94, -0.44],
  ];
  const colShaftGeo = new THREE.CylinderGeometry(0.075, 0.09, artH + 0.28, isMobile ? 8 : 14);
  const colCapGeo = new THREE.BoxGeometry(0.24, 0.13, 0.24);
  colOffs.forEach(([cx, cz]) => {
    const shaft = new THREE.Mesh(colShaftGeo, creamMarbleMat);
    shaft.position.set(cx, artCenterY, cz);
    shaft.castShadow = !isMobile;
    monument.add(shaft);
    const cap = new THREE.Mesh(colCapGeo, brushedGoldMat);
    cap.position.set(cx, shrineY + artH + 0.32, cz);
    monument.add(cap);
  });

  // Sculpted Gilded Inner Frame Surrounding Saint Joseph
  const frameBarThick = 0.06;
  const topFrameBar = new THREE.Mesh(
    new THREE.BoxGeometry(artW + frameBarThick * 2, frameBarThick, 0.07),
    brushedGoldMat
  );
  topFrameBar.position.set(0, artCenterY + artH * 0.5 + frameBarThick * 0.5, 0.0);
  monument.add(topFrameBar);
  const botFrameBar = new THREE.Mesh(
    new THREE.BoxGeometry(artW + frameBarThick * 2, frameBarThick, 0.07),
    brushedGoldMat
  );
  botFrameBar.position.set(0, artCenterY - artH * 0.5 - frameBarThick * 0.5, 0.0);
  monument.add(botFrameBar);
  for (const side of [-1, 1]) {
    const sideFrameBar = new THREE.Mesh(
      new THREE.BoxGeometry(frameBarThick, artH + frameBarThick * 2, 0.07),
      brushedGoldMat
    );
    sideFrameBar.position.set(side * (artW * 0.5 + frameBarThick * 0.5), artCenterY, 0.0);
    monument.add(sideFrameBar);
  }

  // High-Resolution Sculpted Statue Texture of Saint Joseph Holding White Lilies
  const josephTex = new THREE.TextureLoader().load(saintJosephImgUrl);
  josephTex.colorSpace = THREE.SRGBColorSpace;
  josephTex.minFilter = THREE.LinearMipmapLinearFilter;
  josephTex.generateMipmaps = true;
  josephTex.anisotropy = 4;

  const josephMat = new THREE.MeshStandardMaterial({
    map: josephTex,
    emissiveMap: josephTex,
    emissive: new THREE.Color(0xfff4dd),
    emissiveIntensity: 0.62,
    roughness: 0.32,
    metalness: 0.04,
  });
  const josephArtwork = new THREE.Mesh(new THREE.PlaneGeometry(artW, artH), josephMat);
  josephArtwork.position.set(0, artCenterY, 0.01);
  monument.add(josephArtwork);

  // Classical Marble Cornice, Curved Cupola Dome & Radiant Golden Cross Finial Crowning the Shrine
  const roofY = shrineY + artH + 0.44;
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.2, 1.05), creamMarbleMat);
  cornice.position.set(0, roofY, -0.14);
  cornice.castShadow = !isMobile;
  monument.add(cornice);

  const cupolaDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, isMobile ? 12 : 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    creamMarbleMat
  );
  cupolaDome.scale.set(1.12, 0.72, 0.58);
  cupolaDome.position.set(0, roofY + 0.08, -0.14);
  monument.add(cupolaDome);

  const cupolaBand = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.06, 1.1),
    brushedGoldMat
  );
  cupolaBand.position.set(0, roofY + 0.08, -0.14);
  monument.add(cupolaBand);

  const topOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), brushedGoldMat);
  topOrb.position.set(0, roofY + 0.82, -0.14);
  monument.add(topOrb);

  const topCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.76, 0.085), brushedGoldMat);
  topCrossV.position.set(0, roofY + 1.24, -0.14);
  monument.add(topCrossV);

  const topCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.085, 0.085), brushedGoldMat);
  topCrossH.position.set(0, roofY + 1.38, -0.14);
  monument.add(topCrossH);

  // Soft Radiant Golden Halo Behind Saint Joseph
  const josephHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffdf85,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const josephHalo = new THREE.Sprite(josephHaloMat);
  josephHalo.position.set(0, artCenterY + 0.35, -0.36);
  josephHalo.scale.set(4.8, 5.2, 1);
  monument.add(josephHalo);

  // Twin Marble Urns with White Lilies (Hoa Huệ Trắng — Biểu Tượng Thánh Giuse) & Votive Candles
  const lilyStemMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.78 });
  const lilyPetalMat = new THREE.MeshStandardMaterial({
    color: 0xfffef8,
    emissive: 0xfff3d4,
    emissiveIntensity: 0.25,
    roughness: 0.32,
  });
  const votiveFlames: THREE.Mesh[] = [];
  const votiveFlameMat = new THREE.MeshBasicMaterial({ color: 0xffe084 });
  const votiveWaxMat = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.5 });

  for (const side of [-1, 1]) {
    const ux = side * 1.06;
    const uz = 0.56;
    const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.32, 10), creamMarbleMat);
    urn.position.set(ux, 0.48, uz);
    monument.add(urn);
    for (let f = 0; f < 4; f++) {
      const fa = (f / 4) * Math.PI * 2 + 0.3;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.36, 5), lilyStemMat);
      stem.position.set(ux + Math.cos(fa) * 0.055, 0.76, uz + Math.sin(fa) * 0.055);
      monument.add(stem);
      const lily = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 6), lilyPetalMat);
      lily.rotation.x = Math.PI;
      lily.position.set(ux + Math.cos(fa) * 0.075, 0.96, uz + Math.sin(fa) * 0.075);
      monument.add(lily);
    }

    // Flickering votive candles flanking the pedestal
    const cx = side * 0.64;
    const cz = 0.78;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.22, 8), votiveWaxMat);
    candle.position.set(cx, 1.43, cz);
    monument.add(candle);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.09, 6), votiveFlameMat);
    flame.position.set(cx, 1.58, cz);
    monument.add(flame);
    votiveFlames.push(flame);
  }

  // 4 Graceful Arching Fountain Streams Pouring Around the Marble Pedestal into the Koi Pond
  const fountainWaterMat = new THREE.MeshStandardMaterial({
    color: 0xdff8ff,
    emissive: 0x5eead4,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.66,
    roughness: 0.1,
  });
  const waterfallDrops: WaterfallDrop[] = [];
  const dropGeo = new THREE.SphereGeometry(0.048, 6, 6);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xeafcff,
    transparent: true,
    opacity: 0.78,
  });

  const spoutAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  const dropsPerSpout = isMobile ? 3 : 4;
  spoutAngles.forEach((ang, sIdx) => {
    const dirX = Math.cos(ang);
    const dirZ = Math.sin(ang);
    const sx = dirX * 1.28;
    const sz = dirZ * 1.28;
    const ex = dirX * 1.98;
    const ez = dirZ * 1.98;

    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.24, 6), bronzeSpoutMat);
    spout.position.set(sx, 0.42, sz);
    spout.rotation.z = -dirX * (Math.PI / 2.2);
    spout.rotation.x = dirZ * (Math.PI / 2.2);
    monument.add(spout);

    const jetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.42, sz),
      new THREE.Vector3(dirX * 1.62, 0.56, dirZ * 1.62),
      new THREE.Vector3(dirX * 1.84, 0.32, dirZ * 1.84),
      new THREE.Vector3(ex, 0.04, ez),
    ]);
    monument.add(new THREE.Mesh(new THREE.TubeGeometry(jetCurve, 12, 0.032, 6, false), fountainWaterMat));

    for (let k = 0; k < dropsPerSpout; k++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      monument.add(m);
      waterfallDrops.push({
        mesh: m,
        phase: (k / dropsPerSpout) + sIdx * 0.19,
        speed: 1.05 + (k % 2) * 0.16,
        startX: sx,
        startY: 0.44,
        startZ: sz,
        endX: ex,
        endZ: ez,
      });
    }
  });

  group.add(monument);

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

  // --- 5. Real-Time GLSL Animated Fresnel Water Surface + Floating Lotus & Ripple Rings ---
  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNightFactor: { value: 0.5 },
      uRadius: { value: waterRadius },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vLocalPos;
      void main() {
        vLocalPos = position.xy;
        vec3 pos = position;
        float wave = sin(pos.x * 2.4 + uTime * 1.8) * 0.008
                   + cos(pos.y * 2.6 - uTime * 1.55) * 0.008;
        pos.z += wave;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uNightFactor;
      uniform float uRadius;
      varying vec3 vWorldPos;
      varying vec2 vLocalPos;

      float waveHeight(vec2 p, float t) {
        float h = 0.0;
        // Organic cross-breeze micro ripples
        h += sin(p.x * 3.8 + t * 2.1 + sin(p.y * 1.9)) * 0.25;
        h += cos(p.y * 4.2 - t * 1.85 + cos(p.x * 2.2)) * 0.22;
        h += sin((p.x + p.y) * 5.6 + t * 2.7) * 0.14;
        // Concentric fountain splash waves from the 4 spouts around Saint Joseph's pedestal
        float d1 = length(p - vec2(1.4, -1.15));
        float d2 = length(p - vec2(-1.4, -1.15));
        float d3 = length(p - vec2(1.4, 1.65));
        float d4 = length(p - vec2(-1.4, 1.65));
        h += sin(d1 * 12.5 - t * 5.4) * exp(-d1 * 0.85) * 0.42;
        h += sin(d2 * 12.5 - t * 5.2) * exp(-d2 * 0.85) * 0.42;
        h += sin(d3 * 12.5 - t * 5.0) * exp(-d3 * 0.85) * 0.42;
        h += sin(d4 * 12.5 - t * 5.6) * exp(-d4 * 0.85) * 0.42;
        return h;
      }

      void main() {
        float eps = 0.06;
        float hC = waveHeight(vLocalPos, uTime);
        float hX = waveHeight(vLocalPos + vec2(eps, 0.0), uTime);
        float hY = waveHeight(vLocalPos + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((hC - hX) * 0.48, 1.0, (hY - hC) * 0.48));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - NdotV, 3.2);

        // Day vs Night deep water & sky reflection palette
        vec3 deepWaterDay = vec3(0.06, 0.34, 0.42);
        vec3 deepWaterNight = vec3(0.03, 0.14, 0.20);
        vec3 skyRefDay = vec3(0.58, 0.84, 0.98);
        vec3 skyRefNight = vec3(0.22, 0.32, 0.54);

        vec3 baseWater = mix(deepWaterDay, deepWaterNight, uNightFactor);
        vec3 skyReflect = mix(skyRefDay, skyRefNight, uNightFactor);
        vec3 color = mix(baseWater, skyReflect, clamp(fresnel * 0.95 + 0.14, 0.0, 0.92));

        // Sparkling sun/moon & warm lantern specular highlights on wave crests
        vec3 lightDir = normalize(mix(vec3(0.42, 0.85, 0.3), vec3(0.25, 0.72, -0.45), uNightFactor));
        vec3 H = normalize(lightDir + V);
        float spec = pow(max(dot(N, H), 0.0), 86.0);
        vec3 specCol = mix(vec3(1.0, 0.97, 0.86), vec3(1.0, 0.86, 0.56), uNightFactor);
        color += specCol * spec * mix(0.95, 0.75, uNightFactor);

        // Warm golden lantern bounce near Saint Joseph monument center
        float distCenter = length(vLocalPos);
        float lampGlow = exp(-distCenter * 0.48) * (0.18 + uNightFactor * 0.35);
        color += vec3(1.0, 0.76, 0.36) * lampGlow * (0.65 + 0.35 * hC);

        // Delicate aerated water foam around center marble pedestal & outer stone coping
        float innerFoam = smoothstep(1.62, 1.36, distCenter) * smoothstep(1.05, 1.34, distCenter);
        float outerFoam = smoothstep(uRadius - 0.32, uRadius - 0.02, distCenter);
        float foamWave = 0.65 + 0.35 * sin(distCenter * 18.0 - uTime * 3.0);
        float foam = clamp((innerFoam * 0.62 + outerFoam * 0.38) * foamWave, 0.0, 0.72);
        color = mix(color, vec3(0.92, 0.98, 1.0), foam * 0.65);

        // Crystal-clear looking straight down into Koi fish, reflective at grazing angles
        float alpha = clamp(0.32 + fresnel * 0.52 + spec * 0.25 + foam * 0.35, 0.3, 0.86);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const waterSurface = new THREE.Mesh(new THREE.CircleGeometry(waterRadius, isMobile ? 48 : 64), waterMat);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.y = 0.03;
  waterSurface.renderOrder = 4;
  group.add(waterSurface);

  // Expanding surface ripples (4 fountain splashes + gentle fish rings)
  const ripples: RippleRingHandle[] = [];
  const rippleGeo = new THREE.RingGeometry(0.18, 0.23, 28);
  const rippleOrigins = [
    { x: 1.4, z: 1.15, maxScale: 3.4, speed: 0.52 },
    { x: -1.4, z: 1.15, maxScale: 3.4, speed: 0.5 },
    { x: 1.4, z: -1.65, maxScale: 3.2, speed: 0.48 },
    { x: -1.4, z: -1.65, maxScale: 3.2, speed: 0.54 },
    { x: 2.3, z: 1.9, maxScale: 2.6, speed: 0.34 },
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
    update: (elapsed: number, _delta: number, nightFactor = 1) => {
      // Drive animated GLSL water ripples, Fresnel sky reflections & underwater caustics
      waterMat.uniforms.uTime.value = elapsed;
      waterMat.uniforms.uNightFactor.value = nightFactor;
      causticsMat.uniforms.uTime.value = elapsed;
      causticsMat.uniforms.uNightFactor.value = nightFactor;

      // Animate Koi fish swimming organically around Saint Joseph's marble island pedestal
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

      // Animate 4 graceful fountain arcs pouring around Saint Joseph's pedestal
      for (let i = 0; i < waterfallDrops.length; i++) {
        const d = waterfallDrops[i];
        const p = (elapsed * d.speed + d.phase) % 1.0;
        const parabolicY = d.startY * (1 - p) + 0.04 * p + Math.sin(p * Math.PI) * 0.24;
        d.mesh.position.set(
          THREE.MathUtils.lerp(d.startX, d.endX, p),
          parabolicY,
          THREE.MathUtils.lerp(d.startZ, d.endZ, p)
        );
        d.mesh.scale.setScalar(0.65 + p * 0.55);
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

      // Gentle flickering votive flames & day/night-responsive golden sanctuary halo
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.65);
      for (let i = 0; i < votiveFlames.length; i++) {
        votiveFlames[i].scale.y = 0.88 + Math.sin(elapsed * 7.5 + i * 2.1) * 0.16;
      }
      const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
      josephHaloMat.opacity = (0.24 + nf * 0.56) * (0.88 + pulse * 0.2);
      josephMat.emissiveIntensity = 0.22 + nf * 0.68;
      statueWarmLight.intensity = (1.8 + nf * 8.6) * (0.94 + pulse * 0.12);

      // Brighten deck lanterns & carved stone lanterns warmly at night
      const lOp = 0.2 + nf * 0.74;
      const lSc = 1.1 + nf * 1.05;
      for (let i = 0; i < pondLampHaloMats.length; i++) {
        pondLampHaloMats[i].opacity = lOp;
        pondLampHaloSprites[i].scale.set(lSc, lSc, 1);
      }
      const pOp = 0.03 + nf * 0.45;
      for (let i = 0; i < pondGroundPoolMats.length; i++) {
        pondGroundPoolMats[i].opacity = pOp;
      }

      // Subtle underwater shimmer (brighter at night, crisp turquoise in daytime)
      if (underwaterLight) {
        underwaterLight.intensity = (1.2 + nf * 4.5) * (0.9 + Math.sin(elapsed * 2.1) * 0.1);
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

/**
 * Builds 8 lively autonomous dogs & cats playing peacefully around the open courtyard
 * meadows, Koi pond viewing deck, and La Vang lawn (zero interaction UI, zero road blocking).
 */
export function buildCourtyardPets(): AnimatedSubScene {
  const group = new THREE.Group();

  // 1. Pair A (Left-Front Open Meadow): Golden Puppy & Ginger Kitty chasing in a gentle figure-8
  const goldenPup = buildDogRig(0xd99b43, 0xf6e3be, 0xdc2626, 1.05);
  const gingerCat = buildCatRig(0xe07b39, 0xfff3e0, 0x38bdf8, 1.0);
  group.add(goldenPup.root, gingerCat.root);

  // 2. Pair B (Right-Front Open Meadow): Cream Corgi & Tuxedo Kitty playing with a bouncing orange ball
  const creamPup = buildDogRig(0xead6b0, 0xfffaf0, 0x10b981, 0.94);
  const tuxedoCat = buildCatRig(0x282930, 0xf8fafc, 0xf59e0b, 0.96);
  group.add(creamPup.root, tuxedoCat.root);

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

  // 3. Curious Calico Cat perched on the Koi pond wooden deck watching the fish
  const pondCat = buildCatRig(0xf5efe6, 0xd97706, 0xec4899, 0.98);
  pondCat.root.position.set(
    -1.18,
    0.19,
    HUB_POND_CONFIG.centerZ + HUB_POND_CONFIG.waterRadius + 0.16
  );
  pondCat.root.rotation.y = Math.PI + 0.28;
  pondCat.legs[2].rotation.x = -0.95;
  pondCat.legs[3].rotation.x = -0.95;
  pondCat.bodyPivot.position.y = -0.05;
  group.add(pondCat.root);

  // 4. Fluffy Brown-White Dog trotting peacefully in the right outer meadow (clear of Right Path)
  const gardenDog = buildDogRig(0x8c5b3c, 0xf3e5d0, 0xf59e0b, 1.08);
  group.add(gardenDog.root);

  // 5. Cozy White-Cream Kitty resting peacefully near the left lawn garden bench
  const cozyCat = buildCatRig(0xf4ece1, 0xe7c6a4, 0xef4444, 0.92);
  cozyCat.root.position.set(-7.2, 0, 5.1);
  cozyCat.root.rotation.y = 0.82;
  group.add(cozyCat.root);

  // 6. Cheerful Golden-Cream Puppy playing on the open lawn beside Thánh Địa La Vang
  const laVangPup = buildDogRig(0xeab354, 0xfff8e7, 0x38bdf8, 0.96);
  group.add(laVangPup.root);

  return {
    group,
    update: (elapsed: number) => {
      // Pair A: Autonomous figure-8 chase on the left-front meadow (cleanly off the stone road)
      const tA = elapsed * 0.62;
      const ax1 = -6.0 + Math.sin(tA) * 1.25;
      const az1 = 5.2 + Math.sin(tA * 2) * 0.85;
      gingerCat.root.position.set(ax1, 0, az1);
      gingerCat.root.rotation.y = Math.atan2(Math.cos(tA) * 1.25, Math.cos(tA * 2) * 1.7);
      animatePetQuadruped(gingerCat, elapsed, 0, 0.6, 0.07);

      const tA2 = tA - 0.62;
      const ax2 = -6.0 + Math.sin(tA2) * 1.25;
      const az2 = 5.2 + Math.sin(tA2 * 2) * 0.85;
      goldenPup.root.position.set(ax2, 0, az2);
      goldenPup.root.rotation.y = Math.atan2(Math.cos(tA2) * 1.25, Math.cos(tA2 * 2) * 1.7);
      animatePetQuadruped(goldenPup, elapsed, 1.2, 0.66, 0.09);

      // Pair B: Autonomous ball chase on the right-front meadow (cleanly off the timber road)
      const ballAngle = elapsed * 0.88;
      const bx = 6.3 + Math.cos(ballAngle) * 1.05;
      const bz = 3.8 + Math.sin(ballAngle) * 0.85;
      const bounce = Math.abs(Math.sin(elapsed * 4.2)) * 0.22;
      playBall.position.set(bx, 0.16 + bounce, bz);
      playBall.rotation.x = elapsed * 3.4;
      playBall.rotation.z = elapsed * 2.2;

      const dAngle = elapsed * 0.88 - 0.72;
      const dx1 = bx + Math.cos(dAngle) * 0.98;
      const dz1 = bz + Math.sin(dAngle) * 0.88;
      creamPup.root.position.set(dx1, 0, dz1);
      creamPup.root.rotation.y = Math.atan2(bx - dx1, bz - dz1);
      animatePetQuadruped(creamPup, elapsed, 2.1, 0.64, 0.09);

      const cAngle = elapsed * 0.88 + 2.25;
      const cx1 = bx + Math.cos(cAngle) * 0.94;
      const cz1 = bz + Math.sin(cAngle) * 0.84;
      tuxedoCat.root.position.set(cx1, 0, cz1);
      tuxedoCat.root.rotation.y = Math.atan2(bx - cx1, bz - cz1);
      animatePetQuadruped(tuxedoCat, elapsed, 3.4, 0.58, 0.075);

      // Pond Cat watching swimming Koi fish & gently waving paw
      pondCat.headPivot.rotation.y = Math.sin(elapsed * 1.25) * 0.42;
      pondCat.headPivot.rotation.x = 0.24 + Math.sin(elapsed * 2.1) * 0.06;
      pondCat.tailPivot.rotation.z = Math.sin(elapsed * 2.6) * 0.35;
      const pawWave = Math.max(0, Math.sin(elapsed * 1.6 - 0.5));
      pondCat.legs[1].rotation.x = -pawWave * 0.85;

      // Garden Dog trotting peacefully in right outer meadow (cleanly clear of Right Path)
      const gT = elapsed * 0.44;
      const gx = 10.6 + Math.cos(gT) * 1.15;
      const gz = 0.2 + Math.sin(gT) * 1.35;
      gardenDog.root.position.set(gx, 0, gz);
      gardenDog.root.rotation.y = Math.atan2(-Math.sin(gT) * 1.15, Math.cos(gT) * 1.35);
      animatePetQuadruped(gardenDog, elapsed, 4.2, 0.52, 0.065);

      // Cozy White Kitty relaxing & swaying tail
      cozyCat.headPivot.rotation.y = Math.sin(elapsed * 0.8) * 0.35;
      cozyCat.tailPivot.rotation.z = Math.sin(elapsed * 1.8) * 0.26;
      cozyCat.bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.012;

      // La Vang Lawn Puppy bounding happily on the open grass near the shrine
      const lT = elapsed * 0.58;
      const lx = -15.6 + Math.cos(lT) * 1.5;
      const lz = 6.5 + Math.sin(lT) * 0.9;
      laVangPup.root.position.set(lx, 0, lz);
      laVangPup.root.rotation.y = Math.atan2(-Math.sin(lT) * 1.5, Math.cos(lT) * 0.9);
      animatePetQuadruped(laVangPup, elapsed, 5.1, 0.64, 0.09);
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

  const chillBoxObstacles: BoxObstacle[] = [];
  const chillHaloMats: THREE.SpriteMaterial[] = [];
  const chillHaloSprites: THREE.Sprite[] = [];
  const chillPoolMats: THREE.MeshBasicMaterial[] = [];

  // --- 1. Cozy Wooden Garden Benches with Soft Cushions & Floor Lanterns ---
  const buildBench = (x: number, z: number, yaw: number) => {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = yaw;

    chillBoxObstacles.push({
      x,
      z,
      halfW: 1.0,
      halfD: 0.3,
      yaw,
    });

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

    // Small warm brass floor lantern beside bench + bright night halo & ground glow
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

    const lHaloMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffcb62,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lHalo = new THREE.Sprite(lHaloMat);
    lHalo.position.set(-1.18, 0.22, 0.12);
    lHalo.scale.set(1.1, 1.1, 1);
    bg.add(lHalo);
    chillHaloMats.push(lHaloMat);
    chillHaloSprites.push(lHalo);

    const lPoolMat = new THREE.MeshBasicMaterial({
      map: textures.glowSprite,
      color: 0xffc45a,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lPool = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), lPoolMat);
    lPool.rotation.x = -Math.PI / 2;
    lPool.position.set(-1.18, 0.04, 0.12);
    bg.add(lPool);
    chillPoolMats.push(lPoolMat);

    group.add(bg);
  };

  // Garden benches placed cleanly in the outer lawn meadows (100% clear of all roads & La Vang promenade!)
  buildBench(-7.8, 4.2, 0.72);
  buildBench(10.2, 2.4, -1.18);

  // --- 2. Cozy Stone Campfire / Brazier Nook on the Right-Side Lawn (x=8.8, z=6.2) ---
  const fireGroup = new THREE.Group();
  fireGroup.position.set(8.8, 0, 6.2);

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

  const fireLight = new THREE.PointLight(0xff9b42, 6.2, 16.5, 1.38);
  fireLight.position.set(0, 0.95, 0);
  fireGroup.add(fireLight);

  // Two rustic wooden log seats curved around the firepit (with solid colliders!)
  for (const ang of [2.15, 3.25]) {
    const lx = Math.cos(ang) * 1.85;
    const lz = Math.sin(ang) * 1.85;
    const seatLog = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 1.35, 10), cedarMat);
    seatLog.rotation.z = Math.PI / 2;
    seatLog.rotation.y = ang + Math.PI / 2;
    seatLog.position.set(lx, 0.22, lz);
    fireGroup.add(seatLog);
    chillBoxObstacles.push({
      x: 8.8 + lx,
      z: 6.2 + lz,
      halfW: 0.72,
      halfD: 0.26,
      yaw: ang + Math.PI / 2,
    });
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

  // Positioned cleanly outside Central Plaza, both curved roads, and the La Vang walk corridor
  const postCoords: [number, number][] = [
    [-5.6, 11.6],
    [-6.8, 5.2],
    [5.6, 11.6],
    [6.8, 5.2],
  ];
  postCoords.forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 3.75, 8), cedarMat);
    post.position.set(px, 1.875, pz);
    group.add(post);
  });

  const garlandSpans: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(-5.6, 3.65, 11.6), new THREE.Vector3(-6.8, 3.65, 5.2)],
    [new THREE.Vector3(5.6, 3.65, 11.6), new THREE.Vector3(6.8, 3.65, 5.2)],
    [new THREE.Vector3(-5.6, 3.65, 11.6), new THREE.Vector3(5.6, 3.65, 11.6)],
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

      const bHaloMat = new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: k % 2 === 0 ? 0xffdb78 : 0xffbe68,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const bHalo = new THREE.Sprite(bHaloMat);
      bHalo.position.set(pt.x, pt.y - 0.08, pt.z);
      bHalo.scale.set(0.85, 0.85, 1);
      group.add(bHalo);
      chillHaloMats.push(bHaloMat);
      chillHaloSprites.push(bHalo);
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
    // Keep wildflowers strictly out of pond water, central plaza, and all curved walkways
    const dPond = Math.hypot(fx - HUB_POND_CONFIG.centerX, fz - HUB_POND_CONFIG.centerZ);
    const dPlaza = Math.hypot(fx, fz - 7.6);
    const onSideRoad = Math.abs(Math.abs(fx) - (5.2 - fz) * 0.88) < 2.55 && fz > -7.5 && fz < 6.6;
    const onLaVangRoad =
      fx < -6.5 && fx > -20.5 && Math.abs(fz - (-0.4 + ((fx + 7.6) / -11.6) * 4.0)) < 2.4;
    const hideFlower = dPond < HUB_POND_CONFIG.collisionRadius + 0.4 || dPlaza < 5.4 || onSideRoad || onLaVangRoad;
    dummy.position.set(fx, hideFlower ? -2.0 : 0.08, fz);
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
    boxObstacles: chillBoxObstacles,
    update: (elapsed: number, _delta: number, nightFactor = 0.5) => {
      const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
      // Gentle living campfire flicker (much brighter & cozier at night)
      const flick = 0.88 + Math.sin(elapsed * 8.2) * 0.1 + Math.sin(elapsed * 13.7) * 0.07;
      fireFlameOuter.scale.set(0.95 + Math.sin(elapsed * 7.1) * 0.08, flick, 0.95);
      fireFlameInner.scale.set(0.92, flick * 0.95, 0.92);
      fireLight.intensity = (3.8 + nf * 7.2) + Math.sin(elapsed * 6.5) * 0.9;
      fireHalo.scale.setScalar(2.4 + nf * 1.45 + Math.sin(elapsed * 5.2) * 0.25);

      const hOp = 0.16 + nf * 0.74;
      const hSc = 0.65 + nf * 0.78;
      for (let i = 0; i < chillHaloMats.length; i++) {
        chillHaloMats[i].opacity = hOp;
        chillHaloSprites[i].scale.set(hSc, hSc, 1);
      }
      const pOp = 0.03 + nf * 0.44;
      for (let i = 0; i < chillPoolMats.length; i++) {
        chillPoolMats[i].opacity = pOp;
      }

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
    color: 0xf2e9dc,
    map: textures.stoneAlbedo,
    roughness: 0.42,
    metalness: 0.05,
  });
  const darkGraniteMat = new THREE.MeshStandardMaterial({
    color: 0xcfb7a4,
    roughness: 0.54,
    metalness: 0.06,
  });
  const sharedGeos = {
    slab: new THREE.BoxGeometry(2.15, 0.11, 0.52),
    back: new THREE.BoxGeometry(2.15, 0.36, 0.09),
    leg: new THREE.BoxGeometry(0.18, 0.42, 0.44),
    arm: new THREE.BoxGeometry(0.1, 0.22, 0.44),
    hit: new THREE.BoxGeometry(2.45, 1.2, 1.0),
  };

  // Scenic stone benches overlooking the Koi Pond, Hòn Non Bộ, playful pets, and Central Plaza
  // (100% clear of all pathways and pond rim!)
  const pondTarget = new THREE.Vector3(HUB_POND_CONFIG.centerX, 0.9, HUB_POND_CONFIG.centerZ);
  const courtyardTarget = new THREE.Vector3(0, 1.0, 4.2);

  const placements: { x: number; z: number; rotY: number; look: THREE.Vector3 }[] = [
    // Overlooking the Koi Pond & Saint Joseph monument cleanly beside the deck (>2.7m clear of roads!)
    { x: -2.75, z: -0.35, rotY: -0.45, look: pondTarget },
    { x: 2.75, z: -0.35, rotY: 0.45, look: pondTarget },
    // Peaceful outer courtyard stone benches framing the central compass plaza (clear of candy canes!)
    { x: -5.6, z: 10.2, rotY: -2.42, look: courtyardTarget },
    { x: 5.6, z: 10.2, rotY: 2.42, look: courtyardTarget },
  ];

  const boxObstacles: BoxObstacle[] = [];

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

    boxObstacles.push({
      x: pl.x,
      z: pl.z,
      halfW: 1.08,
      halfD: 0.27,
      yaw: pl.rotY,
    });

    const benchSeatIndices: number[] = [];
    for (const localX of [-0.68, 0, 0.68]) {
      const seatIdx = startSeatIndex + seats.length;
      benchSeatIndices.push(seatIdx);
      const sitWorld = new THREE.Vector3(localX, 0, -0.08).applyMatrix4(bGroup.matrixWorld);
      sitWorld.y = 0;
      const kneelWorld = new THREE.Vector3(localX, 0, -0.66).applyMatrix4(bGroup.matrixWorld);
      kneelWorld.y = 0;
      // Stand cleanly ahead of the stone bench collider so standing/approaching never clips
      const standWorld = new THREE.Vector3(localX, 0, -0.64).applyMatrix4(bGroup.matrixWorld);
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

  return { group, seats, clickableBenches, boxObstacles };
}

