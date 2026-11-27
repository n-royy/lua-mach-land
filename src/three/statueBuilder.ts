import * as THREE from 'three';
import {
  SACRED_CENTERPIECES,
  type SacredCenterpieceId,
} from '../data/prayers';
import type { ProceduralTexturePack } from './proceduralTextures';

export interface StatueOptions {
  /** Initial high-resolution sacred centerpiece ID */
  centerpieceId: SacredCenterpieceId;
  /** Pedestal & architectural niche stone tint */
  pedestalColor: number;
  /** Halo & gilded frame accent color */
  haloColor: number;
  /** Overall scale multiplier */
  scale?: number;
  /** Subtle glowing halo sprite opacity behind shrine */
  glowOpacity?: number;
  /** Extra luminous radiant sunburst & golden glory glow (used for central Crucifix) */
  radiant?: boolean;
  /** Max renderer anisotropy for ultra-sharp face rendering */
  maxAnisotropy?: number;
}

export interface StatueBuildResult {
  group: THREE.Group;
  setCenterpiece: (id: SacredCenterpieceId) => void;
  setAccentTint: (hex: number) => void;
  update: (elapsed: number) => void;
}

// Module-level cached TextureLoader pool so high-res sacred artworks stay crisp and never reload redundantly
const sharedTextureLoader = new THREE.TextureLoader();
const artworkTextureCache = new Map<SacredCenterpieceId, THREE.Texture>();

function getHighResArtworkTexture(
  id: SacredCenterpieceId,
  maxAnisotropy: number
): THREE.Texture {
  const cached = artworkTextureCache.get(id);
  if (cached) return cached;

  const entry = SACRED_CENTERPIECES.find((c) => c.id === id) ?? SACRED_CENTERPIECES[0];
  const tex = sharedTextureLoader.load(entry.imageUrl);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;

  artworkTextureCache.set(id, tex);
  return tex;
}

/**
 * Builds an ornate 3D Illuminated Sanctuary Retable Shrine on a multi-tiered carved stone pedestal,
 * housing a swappable high-resolution sacred statue / Taizé icon (crystal-clear sculpted face & detail).
 * Grounded at y = 0 with solid multi-part architectural framing (14+ composite 3D parts).
 */
export function buildSacredStatue(
  textures: ProceduralTexturePack,
  options: StatueOptions
): StatueBuildResult {
  const root = new THREE.Group();
  const scale = options.scale ?? 1.0;
  const maxAniso = options.maxAnisotropy ?? 8;

  // --- Physical Materials ---
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: options.pedestalColor,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.032,
    roughness: 0.82,
    metalness: 0.06,
  });

  const darkBackingMat = new THREE.MeshStandardMaterial({
    color: 0x1b1512,
    map: textures.woodAlbedo,
    roughness: 0.72,
    metalness: 0.08,
  });

  const isRadiant = options.radiant ?? false;

  const goldInlayMat = new THREE.MeshStandardMaterial({
    color: isRadiant ? 0xffdf7a : options.haloColor,
    emissive: isRadiant ? 0xffb830 : options.haloColor,
    emissiveIntensity: isRadiant ? 0.95 : 0.42,
    roughness: isRadiant ? 0.16 : 0.24,
    metalness: 0.92,
  });

  // --- 1. Ground Contact Shadow ---
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 3.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // --- 2. Multi-Tiered Carved Stone Pedestal (0.0 -> 1.10m) ---
  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.24, 1.55), pedestalMat);
  basePlinth.position.y = 0.12;
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  root.add(basePlinth);

  const midPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.22, 1.25), pedestalMat);
  midPlinth.position.y = 0.35;
  midPlinth.castShadow = true;
  midPlinth.receiveShadow = true;
  root.add(midPlinth);

  const altarBody = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.54, 0.96), pedestalMat);
  altarBody.position.y = 0.73;
  altarBody.castShadow = true;
  altarBody.receiveShadow = true;
  root.add(altarBody);

  const altarCap = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.12, 1.12), pedestalMat);
  altarCap.position.y = 1.06;
  altarCap.castShadow = true;
  altarCap.receiveShadow = true;
  root.add(altarCap);

  // Brushed gold altar molding strip
  const altarGoldStrip = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.045, 1.15), goldInlayMat);
  altarGoldStrip.position.y = 1.0;
  root.add(altarGoldStrip);

  // --- 3. Sculpted 3D Retable Shrine Architecture (y = 1.12 -> 4.55m) ---
  const shrineGroup = new THREE.Group();
  shrineGroup.position.y = 1.12;
  root.add(shrineGroup);

  // High-resolution 3:4 artwork dimensions
  const artW = 2.04;
  const artH = 2.72; // exact 3:4 aspect ratio matching our generated 3:4 high-res artworks!
  const frameDepth = 0.34;
  const artCenterY = artH / 2 + 0.16;

  // Solid architectural carved stone casing behind the sacred portrait
  const backingBox = new THREE.Mesh(
    new THREE.BoxGeometry(artW + 0.34, artH + 0.34, frameDepth),
    pedestalMat
  );
  backingBox.position.set(0, artCenterY, -frameDepth * 0.5 - 0.02);
  backingBox.castShadow = true;
  backingBox.receiveShadow = true;
  shrineGroup.add(backingBox);

  // Inner dark recessed shadow box
  const innerRecess = new THREE.Mesh(
    new THREE.BoxGeometry(artW + 0.12, artH + 0.12, 0.08),
    darkBackingMat
  );
  innerRecess.position.set(0, artCenterY, -0.04);
  shrineGroup.add(innerRecess);

  // Twin Fluted Corinthian-style Flanking Columns
  for (const side of [-1, 1]) {
    const colX = side * (artW * 0.5 + 0.22);
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.32), pedestalMat);
    colBase.position.set(colX, 0.08, 0.02);
    shrineGroup.add(colBase);

    const colShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.105, artH + 0.1, 16),
      pedestalMat
    );
    colShaft.position.set(colX, artCenterY, 0.04);
    colShaft.castShadow = true;
    shrineGroup.add(colShaft);

    const colRingTop = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 10, 24), goldInlayMat);
    colRingTop.rotation.x = Math.PI / 2;
    colRingTop.position.set(colX, artH + 0.18, 0.04);
    shrineGroup.add(colRingTop);

    const colCap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.34), pedestalMat);
    colCap.position.set(colX, artH + 0.28, 0.02);
    shrineGroup.add(colCap);
  }

  // Ornate Gilded Inner Bevel Frame (Top, Bottom, Left, Right)
  const frameThick = 0.065;
  const topBar = new THREE.Mesh(
    new THREE.BoxGeometry(artW + frameThick * 2, frameThick, 0.075),
    goldInlayMat
  );
  topBar.position.set(0, artCenterY + artH / 2 + frameThick / 2, 0.025);
  shrineGroup.add(topBar);

  const botBar = new THREE.Mesh(
    new THREE.BoxGeometry(artW + frameThick * 2, frameThick, 0.075),
    goldInlayMat
  );
  botBar.position.set(0, artCenterY - artH / 2 - frameThick / 2, 0.025);
  shrineGroup.add(botBar);

  for (const side of [-1, 1]) {
    const sideBar = new THREE.Mesh(
      new THREE.BoxGeometry(frameThick, artH + frameThick * 2, 0.075),
      goldInlayMat
    );
    sideBar.position.set(side * (artW / 2 + frameThick / 2), artCenterY, 0.025);
    shrineGroup.add(sideBar);
  }

  // Sculpted Gothic Pointed Pediment / Arch Crown at top of Shrine
  const archSpan = artW * 0.5 + 0.24;
  const archBaseY = artH + 0.34;
  const leftArchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-archSpan, archBaseY, 0.02),
    new THREE.Vector3(-archSpan * 0.65, archBaseY + 0.52, 0.02),
    new THREE.Vector3(0, archBaseY + 0.88, 0.02),
  ]);
  const rightArchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(archSpan, archBaseY, 0.02),
    new THREE.Vector3(archSpan * 0.65, archBaseY + 0.52, 0.02),
    new THREE.Vector3(0, archBaseY + 0.88, 0.02),
  ]);
  shrineGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(leftArchCurve, 18, 0.095, 10, false), pedestalMat)
  );
  shrineGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(rightArchCurve, 18, 0.095, 10, false), pedestalMat)
  );

  // Delicate gilded finial cross crowning the sanctuary shrine
  const finialV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.055), goldInlayMat);
  finialV.position.set(0, archBaseY + 1.12, 0.02);
  shrineGroup.add(finialV);
  const finialH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.055), goldInlayMat);
  finialH.position.set(0, archBaseY + 1.18, 0.02);
  shrineGroup.add(finialH);

  // --- 4. ULTRA-SHARP HIGH-RESOLUTION SACRED STATUE / ICON CANVAS ---
  const initialTex = getHighResArtworkTexture(options.centerpieceId, maxAniso);
  const artworkMat = new THREE.MeshStandardMaterial({
    map: initialTex,
    emissiveMap: initialTex,
    emissive: new THREE.Color(isRadiant ? 0xfff8e8 : 0xfff4e0),
    emissiveIntensity: isRadiant ? 0.88 : 0.62,
    roughness: 0.3,
    metalness: 0.04,
  });

  const artworkMesh = new THREE.Mesh(new THREE.PlaneGeometry(artW, artH), artworkMat);
  artworkMesh.position.set(0, artCenterY, 0.032);
  shrineGroup.add(artworkMesh);

  // Two small votive brass sconce lights at the bottom corners of the shrine
  const sconceGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
  for (const side of [-1, 1]) {
    const sx = side * (artW * 0.5 + 0.02);
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.14, 12), goldInlayMat);
    holder.position.set(sx, 0.07, 0.24);
    shrineGroup.add(holder);

    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), sconceGlowMat);
    flame.scale.set(0.75, 1.55, 0.75);
    flame.position.set(sx, 0.2, 0.24);
    shrineGroup.add(flame);
  }

  // --- 5. Ethereal Backlit Halo Aura (+ Radiant Sunburst Glory for Crucifix) ---
  const auraMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: isRadiant ? 0xffc84a : options.haloColor,
    transparent: true,
    opacity: options.glowOpacity ?? 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraSprite = new THREE.Sprite(auraMat);
  auraSprite.scale.set(isRadiant ? 8.6 : 5.2, isRadiant ? 9.0 : 5.6, 1);
  auraSprite.position.set(0, artCenterY + 0.35, -0.46);
  shrineGroup.add(auraSprite);

  let innerGloryMat: THREE.SpriteMaterial | null = null;
  let rayMat: THREE.MeshBasicMaterial | null = null;
  let sunburstGroup: THREE.Group | null = null;

  if (isRadiant) {
    // Blazing warm white-gold inner core halo
    innerGloryMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xfff6d1,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerGlory = new THREE.Sprite(innerGloryMat);
    innerGlory.scale.set(5.6, 6.2, 1);
    innerGlory.position.set(0, artCenterY + 0.4, -0.4);
    shrineGroup.add(innerGlory);

    // Sculpted 16-ray celestial golden sunburst behind the Crucifix (St. Peter's Glory motif)
    sunburstGroup = new THREE.Group();
    sunburstGroup.position.set(0, artCenterY + 0.45, -0.38);
    rayMat = new THREE.MeshBasicMaterial({
      color: 0xffdf7a,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rayCount = 16;
    for (let i = 0; i < rayCount; i++) {
      const angle = (i / rayCount) * Math.PI * 2;
      const isMajor = i % 2 === 0;
      const len = isMajor ? 4.4 : 3.0;
      const width = isMajor ? 0.16 : 0.09;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(width, len, 4), rayMat);
      ray.position.set(Math.cos(angle) * (len * 0.52), Math.sin(angle) * (len * 0.52), 0);
      ray.rotation.z = angle - Math.PI / 2;
      sunburstGroup.add(ray);
    }
    shrineGroup.add(sunburstGroup);
  }

  // Dedicated gallery picture-light illuminating the statue cleanly
  const shrineLight = new THREE.PointLight(
    isRadiant ? 0xffebba : 0xffe8c2,
    isRadiant ? 5.6 : 3.4,
    isRadiant ? 15 : 10,
    1.35
  );
  shrineLight.position.set(0, artCenterY + 0.9, 1.8);
  shrineGroup.add(shrineLight);

  root.scale.setScalar(scale);

  return {
    group: root,
    setCenterpiece: (nextId: SacredCenterpieceId) => {
      const nextTex = getHighResArtworkTexture(nextId, maxAniso);
      artworkMat.map = nextTex;
      artworkMat.emissiveMap = nextTex;
      artworkMat.needsUpdate = true;

      const meta = SACRED_CENTERPIECES.find((c) => c.id === nextId);
      if (meta) {
        const accent = new THREE.Color(meta.frameAccentHex);
        goldInlayMat.color.copy(accent);
        goldInlayMat.emissive.copy(accent);
        auraMat.color.copy(accent);
      }
    },
    setAccentTint: (hex: number) => {
      const c = new THREE.Color(hex);
      auraMat.color.lerp(c, 0.55);
      shrineLight.color.copy(c).lerp(new THREE.Color(0xfff4e0), 0.55);
    },
    update: (elapsed: number) => {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.15);
      if (isRadiant) {
        goldInlayMat.emissiveIntensity = 0.85 + pulse * 0.42;
        auraMat.opacity = (options.glowOpacity ?? 0.82) * (0.88 + pulse * 0.2);
        shrineLight.intensity = 5.3 + pulse * 0.85;
        if (innerGloryMat) {
          innerGloryMat.opacity = 0.68 + pulse * 0.22;
        }
        if (rayMat) {
          rayMat.opacity = 0.26 + pulse * 0.16;
        }
        if (sunburstGroup) {
          sunburstGroup.rotation.z = Math.sin(elapsed * 0.28) * 0.045;
        }
      } else {
        goldInlayMat.emissiveIntensity = 0.34 + pulse * 0.2;
        auraMat.opacity = (options.glowOpacity ?? 0.48) * (0.86 + pulse * 0.24);
        shrineLight.intensity = 3.2 + pulse * 0.45;
      }
    },
  };
}
