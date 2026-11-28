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
  sprite.scale.set(1.36, 0.3, 1);
  return { sprite, texture };
}

/**
 * Articulated Humanoid 3D Character Rig with distinct Male & Female builds,
 * 16 gender-specific outfits across 4 styles (Thanh lịch, Năng động, Truyền thống, Thu Đông),
 * 9 curated hairstyles, and smooth walking / sitting / kneeling kinematics.
 * Pivot sits flush at bottom-center (y = 0).
 */
export function buildPrayerAvatar(
  character: CharacterDoc,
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
    (isFemale ? 0.96 : 1.0);

  // --- Physical Materials ---
  const primaryColor = new THREE.Color(primaryHex);
  const outfitMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const outfitDarkMat = new THREE.MeshStandardMaterial({
    color: primaryColor.clone().multiplyScalar(0.74),
    roughness: 0.82,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const innerWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf7f3ea,
    roughness: 0.78,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.46,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex),
    roughness: 0.6,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairHex),
    roughness: 0.76,
    metalness: 0.07,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1b1411,
    roughness: 0.22,
    metalness: 0.12,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xc97b84,
    roughness: 0.48,
    metalness: 0.04,
  });

  // Style-matched bottom & footwear colors
  const isStreetSneaker =
    outfit === 'm_street_hoodie' ||
    outfit === 'm_bomber' ||
    outfit === 'f_street_crop' ||
    outfit === 'f_street_hoodie';

  const pantsColor = (() => {
    if (outfit === 'm_robe' || outfit === 'f_robe') {
      return primaryColor.clone().multiplyScalar(0.84);
    }
    if (outfit === 'm_aodai' || outfit === 'f_aodai') {
      return new THREE.Color(0xf5f0e6);
    }
    if (outfit === 'm_suit') {
      return primaryColor.clone().multiplyScalar(0.86);
    }
    if (outfit === 'm_bomber') {
      return new THREE.Color(0x283852); // Indigo denim
    }
    if (outfit === 'm_street_hoodie' || outfit === 'f_street_hoodie') {
      return new THREE.Color(0x252933); // Urban jogger / sleek leggings
    }
    if (outfit === 'f_coat_dress' || outfit === 'f_cardigan') {
      return new THREE.Color(0x242126); // Warm winter tights / long skirt base
    }
    if (outfit === 'f_blazer' || outfit === 'f_street_crop') {
      return new THREE.Color(0x21242d);
    }
    return new THREE.Color(0x23262e);
  })();

  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.82,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: isStreetSneaker ? 0xf2f0ea : isFemale && outfit === 'f_aodai' ? 0xe5d6c5 : 0x1e1713,
    roughness: isStreetSneaker ? 0.62 : 0.42,
    metalness: isStreetSneaker ? 0.04 : 0.14,
  });

  disposables.push(
    outfitMat,
    outfitDarkMat,
    innerWhiteMat,
    accentMat,
    skinMat,
    hairMat,
    eyeMat,
    lipMat,
    pantsMat,
    shoeMat
  );

  // Soft ground contact shadow
  const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.48,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  root.add(shadow);
  disposables.push(shadowGeo, shadowMat);

  // Subtle golden ground ring beneath the user's own character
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

  // Scaled humanoid skeleton wrapper
  const rigRoot = new THREE.Group();
  rigRoot.scale.setScalar(bodyScaleFactor);
  root.add(rigRoot);

  // =========================================================================
  // 1. PELVIS ROOT (Gender-tailored hips + Skirts / Draped Flaps)
  // =========================================================================
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.87, 0);
  rigRoot.add(pelvisGroup);

  const pelvisW = isFemale ? 0.275 : 0.295;
  const pelvisGeo = isFemale
    ? new THREE.CylinderGeometry(0.125, 0.152, 0.14, 14)
    : new THREE.BoxGeometry(pelvisW, 0.14, 0.18);
  if (isFemale) {
    pelvisGeo.scale(1.02, 1.0, 0.72);
  }
  const pelvisMeshMat =
    outfit === 'f_dress' || outfit === 'f_coat_dress' ? outfitMat : pantsMat;
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pelvisMeshMat);
  pelvisMesh.position.y = 0.02;
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisGroup.add(pelvisMesh);
  disposables.push(pelvisGeo);

  // Waist belt / sash
  const beltGeo = isFemale
    ? new THREE.CylinderGeometry(0.128, 0.132, 0.04, 14)
    : new THREE.BoxGeometry(0.308, 0.042, 0.192);
  if (isFemale) {
    beltGeo.scale(1.02, 1.0, 0.72);
  }
  const useAccentBelt =
    outfit === 'm_robe' ||
    outfit === 'f_robe' ||
    outfit === 'm_aodai' ||
    outfit === 'f_aodai' ||
    outfit === 'f_dress' ||
    outfit === 'f_coat_dress' ||
    outfit === 'f_cardigan';
  const beltMesh = new THREE.Mesh(beltGeo, useAccentBelt ? accentMat : shoeMat);
  beltMesh.position.y = 0.082;
  pelvisGroup.add(beltMesh);
  disposables.push(beltGeo);

  // Optional 3D Skirt (Female dresses, pleated mini skirt, blazer skirt, winter coat/long skirt)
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
    const skirtSpec = (() => {
      if (outfit === 'f_dress') {
        return { topR: 0.138, botR: 0.255, len: 0.48, mat: outfitMat, hasTrim: true };
      }
      if (outfit === 'f_coat_dress') {
        return { topR: 0.145, botR: 0.245, len: 0.46, mat: outfitMat, hasTrim: false };
      }
      if (outfit === 'f_cardigan') {
        return { topR: 0.142, botR: 0.245, len: 0.56, mat: pantsMat, hasTrim: true };
      }
      if (outfit === 'f_street_crop') {
        return { topR: 0.136, botR: 0.23, len: 0.29, mat: pantsMat, hasTrim: true };
      }
      // f_blazer
      return { topR: 0.14, botR: 0.192, len: 0.34, mat: pantsMat, hasTrim: false };
    })();

    const skirtGeo = new THREE.CylinderGeometry(
      skirtSpec.topR,
      skirtSpec.botR,
      skirtSpec.len,
      18,
      1,
      true
    );
    skirtGeo.scale(1.02, 1.0, 0.78);
    skirtGeo.translate(0, -skirtSpec.len / 2, 0);
    skirtMesh = new THREE.Mesh(skirtGeo, skirtSpec.mat);
    skirtMesh.position.set(0, 0.06, 0);
    skirtMesh.castShadow = true;
    skirtMesh.receiveShadow = true;
    pelvisGroup.add(skirtMesh);
    disposables.push(skirtGeo);

    if (skirtSpec.hasTrim) {
      const trimGeo = new THREE.TorusGeometry(skirtSpec.botR * 0.99, 0.011, 6, 20);
      trimGeo.rotateX(Math.PI / 2);
      trimGeo.scale(1.02, 1.0, 0.78);
      const trimRing = new THREE.Mesh(trimGeo, accentMat);
      trimRing.position.y = -skirtSpec.len + 0.018;
      skirtMesh.add(trimRing);
      disposables.push(trimGeo);
    }
  } else if (
    outfit === 'm_aodai' ||
    outfit === 'f_aodai' ||
    outfit === 'm_robe' ||
    outfit === 'f_robe' ||
    outfit === 'm_trench' ||
    outfit === 'f_street_hoodie'
  ) {
    const flapLen =
      outfit === 'f_street_hoodie'
        ? 0.22
        : outfit === 'm_trench'
          ? 0.42
          : outfit === 'f_aodai'
            ? 0.66
            : 0.62;
    const flapW =
      outfit === 'm_robe' || outfit === 'f_robe'
        ? isFemale
          ? 0.29
          : 0.32
        : isFemale
          ? 0.24
          : 0.28;
    const flapGeo = new THREE.BoxGeometry(flapW, flapLen, 0.022);
    flapGeo.translate(0, -flapLen / 2, 0);
    disposables.push(flapGeo);

    frontFlap = new THREE.Mesh(flapGeo, outfitMat);
    frontFlap.position.set(0, 0.055, isFemale ? 0.088 : 0.095);
    frontFlap.castShadow = true;
    pelvisGroup.add(frontFlap);

    backFlap = new THREE.Mesh(flapGeo, outfitDarkMat);
    backFlap.position.set(0, 0.055, isFemale ? -0.088 : -0.095);
    backFlap.castShadow = true;
    pelvisGroup.add(backFlap);
  }

  // =========================================================================
  // 2. ARTICULATED LEGS (Hip -> Thigh -> Knee -> Shin -> Ankle/Shoe)
  // =========================================================================
  const thighLen = 0.42;
  const shinLen = 0.39;
  const thighR = isFemale ? 0.058 : 0.068;
  const shinR = isFemale ? 0.046 : 0.055;
  const thighGeo = new THREE.CapsuleGeometry(thighR, thighLen - 0.12, 6, 12);
  thighGeo.translate(0, -thighLen / 2, 0);
  const shinGeo = new THREE.CapsuleGeometry(shinR, shinLen - 0.11, 6, 12);
  shinGeo.translate(0, -shinLen / 2, 0);
  const shoeGeo = new THREE.BoxGeometry(isFemale ? 0.082 : 0.096, isFemale ? 0.056 : 0.064, isFemale ? 0.188 : 0.208);
  shoeGeo.translate(0, -0.028, 0.042);
  disposables.push(thighGeo, shinGeo, shoeGeo);

  // Bare lower legs for short/midi female skirts (dress, blazer, street pleated skirt)
  const bareShins =
    outfit === 'f_dress' || outfit === 'f_blazer' || outfit === 'f_street_crop';
  const bareThighLower = outfit === 'f_street_crop';
  const thighMat = bareThighLower ? skinMat : pantsMat;
  const shinMat = bareShins ? skinMat : pantsMat;

  const hipOffsetX = isFemale ? 0.08 : 0.094;
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * hipOffsetX, -0.02, 0);
    pelvisGroup.add(hip);

    const thigh = new THREE.Mesh(thighGeo, thighMat);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(shinGeo, shinMat);
    shin.castShadow = true;
    shin.receiveShadow = true;
    knee.add(shin);

    // Cute white ankle socks for f_street_crop sneakers
    if (outfit === 'f_street_crop') {
      const sockGeo = new THREE.CylinderGeometry(shinR * 1.07, shinR * 1.04, 0.1, 10);
      const sock = new THREE.Mesh(sockGeo, innerWhiteMat);
      sock.position.y = -shinLen + 0.06;
      knee.add(sock);
      disposables.push(sockGeo);
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -shinLen, 0);
    knee.add(ankle);

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.castShadow = true;
    ankle.add(shoe);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // 3. SPINE / UPPER TORSO & 16 STYLE-SPECIFIC OUTFIT DETAILS
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.08, 0);
  pelvisGroup.add(torsoGroup);

  if (isFemale) {
    // Graceful feminine torso: contoured bust + tapered slender waist
    const lowerWaistGeo = new THREE.CylinderGeometry(0.118, 0.128, 0.21, 16);
    lowerWaistGeo.scale(1.0, 1.0, 0.68);
    const lowerWaist = new THREE.Mesh(lowerWaistGeo, outfitMat);
    lowerWaist.position.y = 0.11;
    lowerWaist.castShadow = true;
    torsoGroup.add(lowerWaist);

    const upperChestGeo = new THREE.CylinderGeometry(0.146, 0.116, 0.27, 16);
    upperChestGeo.scale(1.02, 1.0, 0.72);
    const upperChest = new THREE.Mesh(upperChestGeo, outfitMat);
    upperChest.position.y = 0.335;
    upperChest.castShadow = true;
    torsoGroup.add(upperChest);

    // Subtle sculpted feminine chest curve
    const bustGeo = new THREE.SphereGeometry(0.088, 12, 10);
    bustGeo.scale(1.22, 0.82, 0.68);
    const bust = new THREE.Mesh(bustGeo, outfitMat);
    bust.position.set(0, 0.33, 0.064);
    torsoGroup.add(bust);

    const yokeGeo = new THREE.CapsuleGeometry(0.056, 0.205, 6, 12);
    yokeGeo.rotateZ(Math.PI / 2);
    const yokeMesh = new THREE.Mesh(yokeGeo, outfitMat);
    yokeMesh.position.set(0, 0.44, 0);
    yokeMesh.castShadow = true;
    torsoGroup.add(yokeMesh);

    disposables.push(lowerWaistGeo, upperChestGeo, bustGeo, yokeGeo);
  } else {
    // Broad athletic male torso with strong shoulders
    const chestGeo = new THREE.CylinderGeometry(0.175, 0.142, 0.46, 16);
    chestGeo.scale(1.07, 1.0, 0.66);
    const chestMesh = new THREE.Mesh(chestGeo, outfitMat);
    chestMesh.position.y = 0.24;
    chestMesh.castShadow = true;
    chestMesh.receiveShadow = true;
    torsoGroup.add(chestMesh);

    const yokeGeo = new THREE.CapsuleGeometry(0.073, 0.265, 6, 12);
    yokeGeo.rotateZ(Math.PI / 2);
    const yokeMesh = new THREE.Mesh(yokeGeo, outfitMat);
    yokeMesh.position.set(0, 0.44, 0);
    yokeMesh.castShadow = true;
    torsoGroup.add(yokeMesh);

    disposables.push(chestGeo, yokeGeo);
  }

  // --- Detailed Style-Specific Outfit Accents ---
  const frontZ = isFemale ? 0.104 : 0.114;

  if (outfit === 'm_suit') {
    // White inner dress shirt + V-lapels + accent silk tie + pocket square
    const shirtGeo = new THREE.BoxGeometry(0.085, 0.24, 0.02);
    const shirt = new THREE.Mesh(shirtGeo, innerWhiteMat);
    shirt.position.set(0, 0.34, frontZ - 0.004);
    torsoGroup.add(shirt);

    const tieGeo = new THREE.BoxGeometry(0.028, 0.25, 0.022);
    const tie = new THREE.Mesh(tieGeo, accentMat);
    tie.position.set(0, 0.31, frontZ + 0.004);
    torsoGroup.add(tie);

    const lapelGeo = new THREE.BoxGeometry(0.036, 0.23, 0.022);
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(lapelGeo, outfitDarkMat);
      lapel.position.set(side * 0.056, 0.345, frontZ);
      lapel.rotation.z = side * 0.16;
      torsoGroup.add(lapel);
    }

    const pocketGeo = new THREE.BoxGeometry(0.036, 0.016, 0.012);
    const pocket = new THREE.Mesh(pocketGeo, accentMat);
    pocket.position.set(0.092, 0.355, frontZ);
    torsoGroup.add(pocket);
    disposables.push(shirtGeo, tieGeo, lapelGeo, pocketGeo);
  } else if (outfit === 'm_shirt') {
    // Crisp collar + accent placket / slim tie
    const collarGeo = new THREE.TorusGeometry(0.082, 0.02, 8, 18);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, accentMat);
    collar.position.set(0, 0.468, 0.01);
    torsoGroup.add(collar);

    const placketGeo = new THREE.BoxGeometry(0.032, 0.38, 0.018);
    const placket = new THREE.Mesh(placketGeo, accentMat);
    placket.position.set(0, 0.27, frontZ);
    torsoGroup.add(placket);
    disposables.push(collarGeo, placketGeo);
  } else if (outfit === 'm_street_hoodie' || outfit === 'f_street_hoodie') {
    // Draped hood behind collar + twin drawstrings + kangaroo pocket + chest accent stripe
    const hoodRollGeo = new THREE.TorusGeometry(isFemale ? 0.088 : 0.102, 0.034, 8, 16);
    hoodRollGeo.rotateX(Math.PI / 2 + 0.25);
    const hoodRoll = new THREE.Mesh(hoodRollGeo, outfitDarkMat);
    hoodRoll.position.set(0, 0.465, -0.02);
    torsoGroup.add(hoodRoll);

    const stripeGeo = new THREE.BoxGeometry(isFemale ? 0.24 : 0.29, 0.038, 0.02);
    const stripe = new THREE.Mesh(stripeGeo, accentMat);
    stripe.position.set(0, 0.33, frontZ);
    torsoGroup.add(stripe);

    const stringGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.15, 6);
    for (const side of [-1, 1]) {
      const str = new THREE.Mesh(stringGeo, innerWhiteMat);
      str.position.set(side * 0.034, 0.39, frontZ + 0.008);
      torsoGroup.add(str);
    }

    const pocketGeo = new THREE.BoxGeometry(isFemale ? 0.16 : 0.19, 0.11, 0.026);
    const pocket = new THREE.Mesh(pocketGeo, outfitDarkMat);
    pocket.position.set(0, 0.12, frontZ + 0.004);
    torsoGroup.add(pocket);
    disposables.push(hoodRollGeo, stripeGeo, stringGeo, pocketGeo);
  } else if (outfit === 'm_bomber') {
    // Sporty bomber jacket with inner white tee, ribbed collar & bottom hem, zipper stripe
    const teeGeo = new THREE.BoxGeometry(0.092, 0.38, 0.02);
    const tee = new THREE.Mesh(teeGeo, innerWhiteMat);
    tee.position.set(0, 0.26, frontZ - 0.003);
    torsoGroup.add(tee);

    const collarGeo = new THREE.TorusGeometry(0.086, 0.024, 8, 16);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, accentMat);
    collar.position.set(0, 0.468, 0.01);
    torsoGroup.add(collar);

    const hemGeo = new THREE.CylinderGeometry(0.156, 0.152, 0.05, 16);
    hemGeo.scale(1.06, 1.0, 0.68);
    const hem = new THREE.Mesh(hemGeo, accentMat);
    hem.position.y = 0.04;
    torsoGroup.add(hem);
    disposables.push(teeGeo, collarGeo, hemGeo);
  } else if (outfit === 'm_aodai' || outfit === 'f_aodai') {
    // High Vietnamese mandarin collar + diagonal silk trim + brooch
    const collarGeo = new THREE.CylinderGeometry(
      isFemale ? 0.056 : 0.068,
      isFemale ? 0.064 : 0.075,
      0.072,
      14
    );
    const collar = new THREE.Mesh(collarGeo, accentMat);
    collar.position.set(0, 0.488, 0);
    torsoGroup.add(collar);

    const trimGeo = new THREE.BoxGeometry(0.022, 0.36, 0.018);
    const trim = new THREE.Mesh(trimGeo, accentMat);
    trim.position.set(isFemale ? 0.062 : 0.076, 0.28, frontZ);
    trim.rotation.z = -0.18;
    torsoGroup.add(trim);

    const emblemGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.012, 12);
    emblemGeo.rotateX(Math.PI / 2);
    const emblem = new THREE.Mesh(emblemGeo, accentMat);
    emblem.position.set(0, 0.36, frontZ + 0.006);
    torsoGroup.add(emblem);
    disposables.push(collarGeo, trimGeo, emblemGeo);
  } else if (outfit === 'm_robe' || outfit === 'f_robe') {
    // Taizé liturgical stole / feminine shoulder capelet
    const stoleRingGeo = new THREE.TorusGeometry(isFemale ? 0.094 : 0.11, 0.024, 8, 20);
    stoleRingGeo.rotateX(Math.PI / 2);
    const stoleRing = new THREE.Mesh(stoleRingGeo, accentMat);
    stoleRing.position.set(0, 0.465, 0.01);
    torsoGroup.add(stoleRing);

    const stoleDropGeo = new THREE.BoxGeometry(isFemale ? 0.046 : 0.056, 0.38, 0.018);
    for (const sx of [isFemale ? -0.064 : -0.08, isFemale ? 0.064 : 0.08]) {
      const drop = new THREE.Mesh(stoleDropGeo, accentMat);
      drop.position.set(sx, 0.26, frontZ);
      torsoGroup.add(drop);
    }
    disposables.push(stoleRingGeo, stoleDropGeo);
  } else if (outfit === 'm_trench' || outfit === 'f_coat_dress') {
    // Warm folded winter scarf + tail + double-breasted coat buttons
    const scarfRingGeo = new THREE.TorusGeometry(isFemale ? 0.084 : 0.096, 0.036, 8, 18);
    scarfRingGeo.rotateX(Math.PI / 2);
    const scarfRing = new THREE.Mesh(scarfRingGeo, accentMat);
    scarfRing.position.set(0, 0.472, 0.012);
    torsoGroup.add(scarfRing);

    const scarfTailGeo = new THREE.BoxGeometry(0.068, 0.25, 0.024);
    const scarfTail = new THREE.Mesh(scarfTailGeo, accentMat);
    scarfTail.position.set(0.045, 0.34, frontZ + 0.008);
    scarfTail.rotation.z = 0.08;
    torsoGroup.add(scarfTail);

    const btnGeo = new THREE.SphereGeometry(0.012, 8, 8);
    for (const bx of [-0.04, 0.04]) {
      for (const by of [0.16, 0.25]) {
        const btn = new THREE.Mesh(btnGeo, outfitDarkMat);
        btn.position.set(bx, by, frontZ + 0.004);
        torsoGroup.add(btn);
      }
    }
    disposables.push(scarfRingGeo, scarfTailGeo, btnGeo);
  } else if (outfit === 'm_sweater') {
    // Cozy turtleneck collar + layered gile/vest trim
    const turtleGeo = new THREE.CylinderGeometry(0.072, 0.08, 0.082, 16);
    const turtle = new THREE.Mesh(turtleGeo, outfitDarkMat);
    turtle.position.set(0, 0.482, 0.005);
    torsoGroup.add(turtle);

    const bandGeo = new THREE.BoxGeometry(0.31, 0.055, 0.02);
    const band = new THREE.Mesh(bandGeo, accentMat);
    band.position.set(0, 0.34, frontZ);
    torsoGroup.add(band);
    disposables.push(turtleGeo, bandGeo);
  } else if (outfit === 'f_dress') {
    // Feminine neckline cutout showing collarbone + pearl/accent brooch & waist bow
    const neckLineGeo = new THREE.CylinderGeometry(0.078, 0.058, 0.065, 14);
    const neckLine = new THREE.Mesh(neckLineGeo, skinMat);
    neckLine.position.set(0, 0.452, 0.025);
    torsoGroup.add(neckLine);

    const necklaceGeo = new THREE.TorusGeometry(0.072, 0.009, 6, 18);
    necklaceGeo.rotateX(Math.PI / 2 + 0.16);
    const necklace = new THREE.Mesh(necklaceGeo, accentMat);
    necklace.position.set(0, 0.445, 0.02);
    torsoGroup.add(necklace);

    const bowGeo = new THREE.BoxGeometry(0.085, 0.036, 0.026);
    const bow = new THREE.Mesh(bowGeo, accentMat);
    bow.position.set(0, 0.03, frontZ + 0.004);
    torsoGroup.add(bow);
    disposables.push(neckLineGeo, necklaceGeo, bowGeo);
  } else if (outfit === 'f_blazer') {
    // Open tailored female blazer over white blouse + accent ribbon tie
    const blouseGeo = new THREE.BoxGeometry(0.082, 0.35, 0.022);
    const blouse = new THREE.Mesh(blouseGeo, innerWhiteMat);
    blouse.position.set(0, 0.27, frontZ - 0.002);
    torsoGroup.add(blouse);

    const bowGeo = new THREE.BoxGeometry(0.072, 0.032, 0.024);
    const bow = new THREE.Mesh(bowGeo, accentMat);
    bow.position.set(0, 0.42, frontZ + 0.008);
    torsoGroup.add(bow);

    const lapelGeo = new THREE.BoxGeometry(0.03, 0.24, 0.022);
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(lapelGeo, outfitDarkMat);
      lapel.position.set(side * 0.052, 0.33, frontZ + 0.002);
      lapel.rotation.z = side * 0.14;
      torsoGroup.add(lapel);
    }
    disposables.push(blouseGeo, bowGeo, lapelGeo);
  } else if (outfit === 'f_street_crop') {
    // Open cropped streetwear jacket over crisp white inner top + accent trim
    const cropInnerGeo = new THREE.BoxGeometry(0.11, 0.36, 0.022);
    const cropInner = new THREE.Mesh(cropInnerGeo, innerWhiteMat);
    cropInner.position.set(0, 0.26, frontZ - 0.002);
    torsoGroup.add(cropInner);

    const collarGeo = new THREE.TorusGeometry(0.075, 0.018, 8, 16);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, accentMat);
    collar.position.set(0, 0.46, 0.01);
    torsoGroup.add(collar);

    const cropHemGeo = new THREE.BoxGeometry(0.24, 0.032, 0.022);
    const cropHem = new THREE.Mesh(cropHemGeo, accentMat);
    cropHem.position.set(0, 0.13, frontZ + 0.004);
    torsoGroup.add(cropHem);
    disposables.push(cropInnerGeo, collarGeo, cropHemGeo);
  } else if (outfit === 'f_cardigan') {
    // Cozy knit cardigan over cream top + accent collar bow + knit buttons
    const topGeo = new THREE.BoxGeometry(0.088, 0.36, 0.022);
    const top = new THREE.Mesh(topGeo, innerWhiteMat);
    top.position.set(0, 0.27, frontZ - 0.002);
    torsoGroup.add(top);

    const ribbonGeo = new THREE.TorusGeometry(0.076, 0.018, 8, 16);
    ribbonGeo.rotateX(Math.PI / 2);
    const ribbon = new THREE.Mesh(ribbonGeo, accentMat);
    ribbon.position.set(0, 0.462, 0.01);
    torsoGroup.add(ribbon);

    const btnGeo = new THREE.SphereGeometry(0.011, 8, 8);
    for (const by of [0.14, 0.22, 0.3]) {
      const btn = new THREE.Mesh(btnGeo, accentMat);
      btn.position.set(0.048, by, frontZ + 0.006);
      torsoGroup.add(btn);
    }
    disposables.push(topGeo, ribbonGeo, btnGeo);
  }

  // =========================================================================
  // 4. ARTICULATED ARMS (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  // =========================================================================
  const upperArmLen = 0.27;
  const forearmLen = 0.25;
  const upperArmGeo = new THREE.CapsuleGeometry(isFemale ? 0.04 : 0.049, upperArmLen - 0.08, 6, 10);
  upperArmGeo.translate(0, -upperArmLen / 2, 0);
  const forearmGeo = new THREE.CapsuleGeometry(isFemale ? 0.033 : 0.041, forearmLen - 0.07, 6, 10);
  forearmGeo.translate(0, -forearmLen / 2, 0);
  const handGeo = new THREE.SphereGeometry(isFemale ? 0.036 : 0.042, 10, 10);
  handGeo.scale(0.85, 1.15, 0.68);
  disposables.push(upperArmGeo, forearmGeo, handGeo);

  // Short-sleeve forearms for f_dress
  const forearmMat = outfit === 'f_dress' ? skinMat : outfitMat;
  const shoulderX = isFemale ? 0.172 : 0.208;

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderX, 0.435, 0);
    torsoGroup.add(shoulder);

    const upperArm = new THREE.Mesh(upperArmGeo, outfitMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -upperArmLen, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(forearmGeo, forearmMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -forearmLen - 0.02, 0.01);
    elbow.add(hand);

    return { shoulder, elbow, hand };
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
    candleGroup.position.set(0, 0.24, 0.28);
    torsoGroup.add(candleGroup);

    const cWaxGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.19, 10);
    const cWaxMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d8,
      emissive: 0xd97706,
      emissiveIntensity: 0.38,
      roughness: 0.5,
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
    heldFlame.position.y = 0.23;
    heldFlame.scale.set(0.32, 0.38, 1);
    candleGroup.add(heldFlame);
    disposables.push(cWaxGeo, cWaxMat, flameMat);
  }

  // =========================================================================
  // 5. NECK, HEAD, GENDER-TAILORED FACIAL FEATURES & 9 HAIRSTYLES
  // =========================================================================
  const neckGeo = new THREE.CylinderGeometry(
    isFemale ? 0.044 : 0.053,
    isFemale ? 0.052 : 0.062,
    0.11,
    12
  );
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.51, 0.005);
  torsoGroup.add(neck);
  disposables.push(neckGeo);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0.015);
  torsoGroup.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.118, 20, 18);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.scale.set(isFemale ? 0.86 : 0.92, 1.07, 0.95);
  head.castShadow = true;
  headGroup.add(head);
  disposables.push(headGeo);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.022, 8, 8);
  earGeo.scale(0.55, 1.0, 0.72);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * (isFemale ? 0.098 : 0.105), -0.005, -0.005);
    headGroup.add(ear);
  }
  disposables.push(earGeo);

  // Serene eyes, brows, and delicate female lashes + rose lips
  const eyeGeo = new THREE.SphereGeometry(isFemale ? 0.013 : 0.012, 8, 8);
  const browGeo = new THREE.BoxGeometry(isFemale ? 0.03 : 0.034, isFemale ? 0.005 : 0.008, 0.008);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.036, 0.012, 0.102);
    headGroup.add(eye);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(side * 0.036, 0.036, 0.104);
    brow.rotation.z = side * (isFemale ? -0.12 : -0.07);
    headGroup.add(brow);
  }
  disposables.push(eyeGeo, browGeo);

  if (isFemale) {
    const lashGeo = new THREE.BoxGeometry(0.022, 0.004, 0.006);
    for (const side of [-1, 1]) {
      const lash = new THREE.Mesh(lashGeo, eyeMat);
      lash.position.set(side * 0.042, 0.022, 0.106);
      lash.rotation.z = side * 0.22;
      headGroup.add(lash);
    }
    const lipsGeo = new THREE.SphereGeometry(0.016, 8, 6);
    lipsGeo.scale(1.25, 0.45, 0.55);
    const lips = new THREE.Mesh(lipsGeo, lipMat);
    lips.position.set(0, -0.045, 0.103);
    headGroup.add(lips);
    disposables.push(lashGeo, lipsGeo);
  }

  // Hair Styles (short / parted / undercut / long / wavy / ponytail / bun / bob / hooded)
  const hs = character.hairStyle;
  if (hs === 'hooded') {
    const hoodGeo = new THREE.SphereGeometry(0.15, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.78);
    const hood = new THREE.Mesh(hoodGeo, outfitMat);
    hood.position.set(0, 0.012, -0.024);
    hood.rotation.x = -0.22;
    headGroup.add(hood);
    disposables.push(hoodGeo);
  } else {
    const hairCapGeo = new THREE.SphereGeometry(0.125, 18, 16);
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.scale.set(isFemale ? 0.92 : 0.96, 1.04, 1.0);
    hairCap.position.set(0, 0.024, -0.026);
    headGroup.add(hairCap);
    disposables.push(hairCapGeo);

    if (hs === 'parted') {
      const fringeLGeo = new THREE.SphereGeometry(0.068, 12, 10);
      fringeLGeo.scale(1.15, 0.6, 0.75);
      const fringeL = new THREE.Mesh(fringeLGeo, hairMat);
      fringeL.position.set(-0.042, 0.088, 0.068);
      fringeL.rotation.z = 0.25;
      headGroup.add(fringeL);

      const fringeR = new THREE.Mesh(fringeLGeo, hairMat);
      fringeR.position.set(0.052, 0.082, 0.066);
      fringeR.rotation.z = -0.35;
      headGroup.add(fringeR);
      disposables.push(fringeLGeo);
    } else if (hs === 'undercut') {
      // Sculpted swept-up quiff on top
      const quiffGeo = new THREE.SphereGeometry(0.088, 12, 10);
      quiffGeo.scale(1.05, 0.68, 1.25);
      const quiff = new THREE.Mesh(quiffGeo, hairMat);
      quiff.position.set(0.01, 0.105, 0.035);
      quiff.rotation.x = -0.28;
      headGroup.add(quiff);
      disposables.push(quiffGeo);
    } else if (hs === 'long' || hs === 'wavy') {
      const backLen = hs === 'wavy' ? 0.39 : 0.36;
      const longGeo = new THREE.CylinderGeometry(
        0.108,
        hs === 'wavy' ? 0.148 : 0.132,
        backLen,
        14,
        1,
        false,
        Math.PI * 0.25,
        Math.PI * 1.5
      );
      const longHair = new THREE.Mesh(longGeo, hairMat);
      longHair.position.set(0, -backLen * 0.42, -0.036);
      headGroup.add(longHair);
      disposables.push(longGeo);

      // Soft front side framing locks
      const lockGeo = new THREE.CapsuleGeometry(0.028, hs === 'wavy' ? 0.24 : 0.2, 6, 8);
      for (const side of [-1, 1]) {
        const lock = new THREE.Mesh(lockGeo, hairMat);
        lock.position.set(side * 0.092, -0.065, 0.035);
        lock.rotation.z = side * (hs === 'wavy' ? 0.14 : 0.06);
        headGroup.add(lock);
      }
      disposables.push(lockGeo);

      if (hs === 'wavy') {
        const waveCurlGeo = new THREE.SphereGeometry(0.048, 10, 8);
        for (const side of [-1, 1]) {
          const curl = new THREE.Mesh(waveCurlGeo, hairMat);
          curl.position.set(side * 0.105, -0.2, -0.015);
          headGroup.add(curl);
        }
        disposables.push(waveCurlGeo);
      }
    } else if (hs === 'ponytail') {
      // High tied ponytail + accent scrunchie ribbon
      const tieGeo = new THREE.TorusGeometry(0.036, 0.014, 8, 14);
      const tie = new THREE.Mesh(tieGeo, accentMat);
      tie.position.set(0, 0.075, -0.125);
      tie.rotation.x = 0.4;
      headGroup.add(tie);

      const tailGeo = new THREE.ConeGeometry(0.056, 0.3, 12);
      const tail = new THREE.Mesh(tailGeo, hairMat);
      tail.position.set(0, -0.055, -0.155);
      tail.rotation.x = -0.25;
      headGroup.add(tail);

      const bangGeo = new THREE.SphereGeometry(0.058, 10, 8);
      bangGeo.scale(1.3, 0.52, 0.7);
      const bang = new THREE.Mesh(bangGeo, hairMat);
      bang.position.set(0, 0.09, 0.07);
      headGroup.add(bang);
      disposables.push(tieGeo, tailGeo, bangGeo);
    } else if (hs === 'bob') {
      // Sleek chin-length bob framing face
      const bobGeo = new THREE.CylinderGeometry(
        0.114,
        0.122,
        0.2,
        14,
        1,
        false,
        Math.PI * 0.22,
        Math.PI * 1.56
      );
      const bob = new THREE.Mesh(bobGeo, hairMat);
      bob.position.set(0, -0.055, -0.022);
      headGroup.add(bob);

      const sideBobGeo = new THREE.CapsuleGeometry(0.032, 0.12, 6, 8);
      for (const side of [-1, 1]) {
        const sb = new THREE.Mesh(sideBobGeo, hairMat);
        sb.position.set(side * 0.095, -0.03, 0.035);
        sb.rotation.z = side * -0.08;
        headGroup.add(sb);
      }
      disposables.push(bobGeo, sideBobGeo);
    } else if (hs === 'bun') {
      const bunGeo = new THREE.SphereGeometry(0.058, 12, 12);
      const bun = new THREE.Mesh(bunGeo, hairMat);
      bun.position.set(0, 0.068, -0.132);
      headGroup.add(bun);

      const pinGeo = new THREE.TorusGeometry(0.044, 0.01, 6, 14);
      const pin = new THREE.Mesh(pinGeo, accentMat);
      pin.position.set(0, 0.064, -0.115);
      headGroup.add(pin);
      disposables.push(bunGeo, pinGeo);
    }
  }

  // Nameplate floating cleanly above head
  const nameplate = createNameplateSprite(character.characterName, isSelf);
  root.add(nameplate.sprite);
  disposables.push(nameplate.texture, nameplate.sprite.material);

  // =========================================================================
  // 6. SMOOTH KINEMATIC ANIMATION STATE
  // =========================================================================
  let currentPosture: ChurchPosture = initialPosture;
  let walking = false;
  let walkBlend = 0;
  let walkPhase = phaseOffset;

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
      const cadenceSpeed = Math.max(2.1, speed || 3.6);
      walkPhase += cadenceSpeed * dt * 2.95;
    }

    const breath = Math.sin(elapsed * 1.35 + phaseOffset);
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);

    let targetPelvisY = 0.87;
    let targetPelvisZ = 0;
    let targetPelvisRotZ = 0;
    let targetTorsoRotX = 0;
    let targetTorsoRotY = 0;
    let targetHeadRotX = 0.02;

    let lHipX = 0;
    let rHipX = 0;
    let lKneeX = 0;
    let rKneeX = 0;
    let lAnkleX = 0;
    let rAnkleX = 0;

    let lShX = 0;
    let rShX = 0;
    let lShZ = 0.06;
    let rShZ = -0.06;
    let lElbX = -0.14;
    let rElbX = -0.14;
    let lShY = 0;
    let rShY = 0;

    let frontFlapX = -0.04;
    let backFlapX = 0.05;
    let skirtRotX = 0;
    let skirtScaleZ = 1.0;

    if (isSit) {
      targetPelvisY = 0.545 + breath * 0.004;
      targetPelvisZ = -0.02;
      targetTorsoRotX = -0.04 + breath * 0.008;
      targetHeadRotX = -0.04 + breath * 0.012;

      lHipX = -1.52;
      rHipX = -1.52;
      lKneeX = 1.5;
      rKneeX = 1.5;
      lAnkleX = 0.02;
      rAnkleX = 0.02;

      lShX = -0.34;
      rShX = -0.34;
      lShZ = 0.08;
      rShZ = -0.08;
      lShY = 0.24;
      rShY = -0.24;
      lElbX = -1.02;
      rElbX = -1.02;

      frontFlapX = -1.35;
      backFlapX = 0.08;
      skirtRotX = -0.78;
      skirtScaleZ = 1.25;
    } else if (isKneel) {
      targetPelvisY = 0.575 + breath * 0.005;
      targetPelvisZ = 0.04;
      targetTorsoRotX = 0.11 + breath * 0.01;
      targetHeadRotX = 0.22 + breath * 0.014;

      lHipX = -0.1;
      rHipX = -0.1;
      lKneeX = 1.68;
      rKneeX = 1.68;
      lAnkleX = 0.55;
      rAnkleX = 0.55;

      lShX = -0.78;
      rShX = -0.78;
      lShZ = 0.1;
      rShZ = -0.1;
      lShY = 0.42;
      rShY = -0.42;
      lElbX = -1.22;
      rElbX = -1.22;

      frontFlapX = -0.15;
      backFlapX = 0.45;
      skirtRotX = 0.12;
      skirtScaleZ = 1.08;
    } else {
      const strideAmp = (isFemale ? 0.52 : 0.58) * walkBlend;
      const armAmp = 0.46 * walkBlend;
      const gaitBob = Math.abs(s) * 0.04 * walkBlend;

      targetPelvisY = 0.87 + gaitBob + (1 - walkBlend) * breath * 0.007;
      targetPelvisRotZ = s * (isFemale ? 0.048 : 0.036) * walkBlend;
      targetTorsoRotX = 0.045 * walkBlend + (1 - walkBlend) * breath * 0.008;
      targetTorsoRotY = -s * 0.095 * walkBlend;
      targetHeadRotX = 0.02 + (1 - walkBlend) * breath * 0.012;

      lHipX = -s * strideAmp;
      rHipX = s * strideAmp;

      lKneeX = Math.max(0, -c) * 0.68 * walkBlend + Math.max(0, s) * 0.14 * walkBlend;
      rKneeX = Math.max(0, c) * 0.68 * walkBlend + Math.max(0, -s) * 0.14 * walkBlend;

      lAnkleX = -s * 0.16 * walkBlend;
      rAnkleX = s * 0.16 * walkBlend;

      if (holdingCandle && walkBlend < 0.25) {
        lShX = -0.62;
        rShX = -0.62;
        lShY = 0.34;
        rShY = -0.34;
        lElbX = -0.95;
        rElbX = -0.95;
      } else {
        const idleElbow = -0.14;
        lShX = s * armAmp;
        rShX = -s * armAmp;
        lShZ = 0.07;
        rShZ = -0.07;
        lShY = 0;
        rShY = 0;
        lElbX = idleElbow - Math.max(0, -s) * 0.42 * walkBlend - 0.12 * walkBlend;
        rElbX = idleElbow - Math.max(0, s) * 0.42 * walkBlend - 0.12 * walkBlend;
      }

      frontFlapX = -0.05 - Math.abs(s) * 0.22 * walkBlend;
      backFlapX = 0.06 + Math.abs(s) * 0.28 * walkBlend;
      skirtRotX = -0.03 * walkBlend;
      skirtScaleZ = 1.0 + Math.abs(s) * 0.14 * walkBlend;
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

    const nameY = (pelvisGroup.position.y + 1.06) * bodyScaleFactor;
    nameplate.sprite.position.set(0, nameY, pelvisGroup.position.z * bodyScaleFactor);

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
