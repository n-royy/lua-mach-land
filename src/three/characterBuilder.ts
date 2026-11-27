import * as THREE from 'three';
import {
  ACCENT_COLORS,
  BODY_SCALES,
  HAIR_COLORS,
  ROBE_COLORS,
  SKIN_TONES,
  type ChurchPosture,
} from '../data/prayers';
import type { CharacterDoc } from '../firebase/firestoreService';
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
 * Realistic Articulated Humanoid 3D Character Rig.
 * Supports:
 * - Natural human walking kinematics (alternating hip stride, swing-phase knee bend,
 *   counter-phase arm swing, elbow flexion, vertical gait bob, pelvic sway & torso counter-twist)
 * - Smooth damped posture transitions:
 *   - 'stand' (upright idle breathing or walking)
 *   - 'sit'   (seated naturally on a wooden church pew bench y = 0.50m, feet on marble floor, hands folded in lap)
 *   - 'kneel' (knees resting on cushioned pew kneeler y = 0.16m, torso & head bowed, palms clasped in prayer)
 * - Full user customization: outfitStyle (casual/coat/aodai/robe), primary color, accent color,
 *   bodyScale (compact/standard/tall), skinTone, 5 hair styles, hairColor.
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

  const outfitStyle = character.outfitStyle ?? 'casual';
  const primaryHex = getHex(ROBE_COLORS, character.robeColor, '#EDE4D3');
  const accentHex = getHex(ACCENT_COLORS, character.accentColor, '#F59E0B');
  const skinHex = getHex(SKIN_TONES, character.skinTone, '#E3B694');
  const hairHex = getHex(HAIR_COLORS, character.hairColor, '#1B1817');
  const bodyScaleFactor =
    BODY_SCALES.find((b) => b.id === character.bodyScale)?.scale ?? 1.0;

  // --- Physical Materials ---
  const primaryColor = new THREE.Color(primaryHex);
  const outfitMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: 0.74,
    metalness: 0.04,
  });
  const outfitDarkMat = new THREE.MeshStandardMaterial({
    color: primaryColor.clone().multiplyScalar(0.76),
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  // Tailored trousers color: charcoal/navy/warm-slate contrasting cleanly with upper outfit
  const pantsColor =
    outfitStyle === 'robe'
      ? primaryColor.clone().multiplyScalar(0.84)
      : outfitStyle === 'aodai'
        ? new THREE.Color(0xf4efe6)
        : new THREE.Color(0x23262e);
  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.82,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.52,
    metalness: 0.18,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex),
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairHex),
    roughness: 0.78,
    metalness: 0.06,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1b1411,
    roughness: 0.25,
    metalness: 0.1,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1e1713,
    roughness: 0.58,
    metalness: 0.08,
  });

  disposables.push(
    outfitMat,
    outfitDarkMat,
    pantsMat,
    accentMat,
    skinMat,
    hairMat,
    eyeMat,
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

  // Subtle golden ground ring beneath the user's own character (shown when standing/walking)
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
  // 1. PELVIS ROOT (Standard standing hip height = 0.87m)
  // =========================================================================
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.87, 0);
  rigRoot.add(pelvisGroup);

  const pelvisGeo = new THREE.BoxGeometry(0.29, 0.14, 0.18);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvisMesh.position.y = 0.02;
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisGroup.add(pelvisMesh);
  disposables.push(pelvisGeo);

  // Subtle belt / waist sash
  const beltGeo = new THREE.BoxGeometry(0.305, 0.042, 0.192);
  const beltMesh = new THREE.Mesh(
    beltGeo,
    outfitStyle === 'robe' || outfitStyle === 'aodai' ? accentMat : shoeMat
  );
  beltMesh.position.y = 0.08;
  pelvisGroup.add(beltMesh);
  disposables.push(beltGeo);

  // Optional draped lower panels for Robe / Coat / Áo Dài
  let frontFlap: THREE.Mesh | null = null;
  let backFlap: THREE.Mesh | null = null;
  if (outfitStyle === 'aodai' || outfitStyle === 'coat' || outfitStyle === 'robe') {
    const flapLen = outfitStyle === 'coat' ? 0.36 : 0.62;
    const flapW = outfitStyle === 'robe' ? 0.32 : 0.27;
    const flapGeo = new THREE.BoxGeometry(flapW, flapLen, 0.024);
    flapGeo.translate(0, -flapLen / 2, 0);
    disposables.push(flapGeo);

    frontFlap = new THREE.Mesh(flapGeo, outfitMat);
    frontFlap.position.set(0, 0.05, 0.095);
    frontFlap.castShadow = true;
    pelvisGroup.add(frontFlap);

    backFlap = new THREE.Mesh(flapGeo, outfitDarkMat);
    backFlap.position.set(0, 0.05, -0.095);
    backFlap.castShadow = true;
    pelvisGroup.add(backFlap);
  }

  // =========================================================================
  // 2. ARTICULATED LEGS (Hip -> Thigh -> Knee -> Shin -> Ankle/Shoe)
  // =========================================================================
  const thighLen = 0.42;
  const shinLen = 0.39;
  const thighGeo = new THREE.CapsuleGeometry(0.068, thighLen - 0.12, 6, 12);
  thighGeo.translate(0, -thighLen / 2, 0);
  const shinGeo = new THREE.CapsuleGeometry(0.055, shinLen - 0.11, 6, 12);
  shinGeo.translate(0, -shinLen / 2, 0);
  const shoeGeo = new THREE.BoxGeometry(0.095, 0.062, 0.205);
  shoeGeo.translate(0, -0.028, 0.045);
  disposables.push(thighGeo, shinGeo, shoeGeo);

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.092, -0.02, 0);
    pelvisGroup.add(hip);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.castShadow = true;
    shin.receiveShadow = true;
    knee.add(shin);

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
  // 3. SPINE / UPPER TORSO & CUSTOM OUTFIT DETAILS
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.08, 0);
  pelvisGroup.add(torsoGroup);

  // Tapered chest / upper torso
  const chestGeo = new THREE.CylinderGeometry(0.168, 0.142, 0.46, 16);
  chestGeo.scale(1.06, 1.0, 0.66);
  const chestMesh = new THREE.Mesh(chestGeo, outfitMat);
  chestMesh.position.y = 0.24;
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoGroup.add(chestMesh);
  disposables.push(chestGeo);

  // Broad natural shoulder yoke
  const yokeGeo = new THREE.CapsuleGeometry(0.072, 0.25, 6, 12);
  yokeGeo.rotateZ(Math.PI / 2);
  const yokeMesh = new THREE.Mesh(yokeGeo, outfitMat);
  yokeMesh.position.set(0, 0.44, 0);
  yokeMesh.castShadow = true;
  torsoGroup.add(yokeMesh);
  disposables.push(yokeGeo);

  // Outfit-specific craft accents (collar, stole, scarf, lapels, Áo Dài trim)
  if (outfitStyle === 'coat') {
    // Warm folded winter scarf around neck + coat lapels
    const scarfRingGeo = new THREE.TorusGeometry(0.095, 0.036, 8, 18);
    scarfRingGeo.rotateX(Math.PI / 2);
    const scarfRing = new THREE.Mesh(scarfRingGeo, accentMat);
    scarfRing.position.set(0, 0.475, 0.01);
    torsoGroup.add(scarfRing);

    const scarfTailGeo = new THREE.BoxGeometry(0.075, 0.24, 0.025);
    const scarfTail = new THREE.Mesh(scarfTailGeo, accentMat);
    scarfTail.position.set(0.045, 0.35, 0.11);
    scarfTail.rotation.z = 0.08;
    torsoGroup.add(scarfTail);
    disposables.push(scarfRingGeo, scarfTailGeo);
  } else if (outfitStyle === 'aodai') {
    // High Vietnamese mandarin collar & diagonal accent silk trim
    const collarGeo = new THREE.CylinderGeometry(0.068, 0.074, 0.072, 14);
    const collar = new THREE.Mesh(collarGeo, accentMat);
    collar.position.set(0, 0.49, 0);
    torsoGroup.add(collar);

    const trimGeo = new THREE.BoxGeometry(0.025, 0.36, 0.02);
    const trim = new THREE.Mesh(trimGeo, accentMat);
    trim.position.set(0.075, 0.28, 0.105);
    trim.rotation.z = -0.18;
    torsoGroup.add(trim);
    disposables.push(collarGeo, trimGeo);
  } else if (outfitStyle === 'robe') {
    // Taizé prayer stole draping across shoulders
    const stoleRingGeo = new THREE.TorusGeometry(0.11, 0.024, 8, 20);
    stoleRingGeo.rotateX(Math.PI / 2);
    const stoleRing = new THREE.Mesh(stoleRingGeo, accentMat);
    stoleRing.position.set(0, 0.465, 0.01);
    torsoGroup.add(stoleRing);

    const stoleDropGeo = new THREE.BoxGeometry(0.055, 0.38, 0.018);
    for (const sx of [-0.08, 0.08]) {
      const drop = new THREE.Mesh(stoleDropGeo, accentMat);
      drop.position.set(sx, 0.26, 0.105);
      torsoGroup.add(drop);
    }
    disposables.push(stoleRingGeo, stoleDropGeo);
  } else {
    // Casual refined collared shirt with subtle accent cardigan/neck trim
    const collarGeo = new THREE.TorusGeometry(0.082, 0.02, 8, 18);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, accentMat);
    collar.position.set(0, 0.468, 0.01);
    torsoGroup.add(collar);

    const placketGeo = new THREE.BoxGeometry(0.036, 0.36, 0.018);
    const placket = new THREE.Mesh(placketGeo, accentMat);
    placket.position.set(0, 0.28, 0.106);
    torsoGroup.add(placket);
    disposables.push(collarGeo, placketGeo);
  }

  // =========================================================================
  // 4. ARTICULATED ARMS (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  // =========================================================================
  const upperArmLen = 0.27;
  const forearmLen = 0.25;
  const upperArmGeo = new THREE.CapsuleGeometry(0.048, upperArmLen - 0.08, 6, 10);
  upperArmGeo.translate(0, -upperArmLen / 2, 0);
  const forearmGeo = new THREE.CapsuleGeometry(0.04, forearmLen - 0.07, 6, 10);
  forearmGeo.translate(0, -forearmLen / 2, 0);
  const handGeo = new THREE.SphereGeometry(0.042, 10, 10);
  handGeo.scale(0.85, 1.15, 0.68);
  disposables.push(upperArmGeo, forearmGeo, handGeo);

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.205, 0.435, 0);
    torsoGroup.add(shoulder);

    const upperArm = new THREE.Mesh(upperArmGeo, outfitMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -upperArmLen, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(forearmGeo, outfitMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -forearmLen - 0.02, 0.01);
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Optional held prayer candle (only when character.posture === 'candle' and not in seated/kneeling override)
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
  // 5. NECK, HEAD, SUBTLE FACIAL FEATURES & 5 HAIR STYLES
  // =========================================================================
  const neckGeo = new THREE.CylinderGeometry(0.052, 0.06, 0.11, 12);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.51, 0.005);
  torsoGroup.add(neck);
  disposables.push(neckGeo);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0.015);
  torsoGroup.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.118, 20, 18);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.scale.set(0.9, 1.08, 0.96);
  head.castShadow = true;
  headGroup.add(head);
  disposables.push(headGeo);

  // Subtle ears
  const earGeo = new THREE.SphereGeometry(0.024, 8, 8);
  earGeo.scale(0.55, 1.0, 0.72);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.104, -0.005, -0.005);
    headGroup.add(ear);
  }
  disposables.push(earGeo);

  // Tasteful minimal face features (serene eyes & brows on +Z face side)
  const eyeGeo = new THREE.SphereGeometry(0.012, 8, 8);
  const browGeo = new THREE.BoxGeometry(0.032, 0.007, 0.008);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.038, 0.012, 0.104);
    headGroup.add(eye);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(side * 0.038, 0.036, 0.106);
    brow.rotation.z = side * -0.08;
    headGroup.add(brow);
  }
  disposables.push(eyeGeo, browGeo);

  // Hair Styles (short / parted / long / bun / hooded)
  if (character.hairStyle === 'hooded') {
    const hoodGeo = new THREE.SphereGeometry(0.15, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.78);
    const hood = new THREE.Mesh(hoodGeo, outfitMat);
    hood.position.set(0, 0.012, -0.024);
    hood.rotation.x = -0.22;
    headGroup.add(hood);
    disposables.push(hoodGeo);
  } else {
    const hairCapGeo = new THREE.SphereGeometry(0.126, 18, 16);
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.scale.set(0.95, 1.04, 1.0);
    hairCap.position.set(0, 0.024, -0.026);
    headGroup.add(hairCap);
    disposables.push(hairCapGeo);

    if (character.hairStyle === 'parted') {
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
    } else if (character.hairStyle === 'long') {
      const longGeo = new THREE.CylinderGeometry(
        0.112,
        0.132,
        0.34,
        14,
        1,
        false,
        Math.PI * 0.28,
        Math.PI * 1.44
      );
      const longHair = new THREE.Mesh(longGeo, hairMat);
      longHair.position.set(0, -0.135, -0.038);
      headGroup.add(longHair);
      disposables.push(longGeo);
    } else if (character.hairStyle === 'bun') {
      const bunGeo = new THREE.SphereGeometry(0.056, 12, 12);
      const bun = new THREE.Mesh(bunGeo, hairMat);
      bun.position.set(0, 0.055, -0.135);
      headGroup.add(bun);
      disposables.push(bunGeo);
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
  let walkBlend = 0; // Smooth 0..1 gait blend
  let walkPhase = phaseOffset;

  // Immediate initial pose snap (so first frame has zero pop)
  const applyTargetJoints = (dt: number, elapsed: number, speed: number, instant = false) => {
    const isSit = currentPosture === 'sit';
    const isKneel = currentPosture === 'kneel';
    const isStand = currentPosture === 'stand';

    shadow.visible = isStand;
    if (selfRing) selfRing.visible = isStand;
    if (candleGroup) candleGroup.visible = isStand && !walking;

    // Velocity-driven walk blend & gait phase
    const targetWalk = isStand && walking ? Math.min(1, Math.max(0.35, speed / 3.8)) : 0;
    walkBlend = instant ? targetWalk : THREE.MathUtils.damp(walkBlend, targetWalk, 10, dt);

    if (walkBlend > 0.01) {
      const cadenceSpeed = Math.max(2.1, speed || 3.6);
      walkPhase += cadenceSpeed * dt * 2.95;
    }

    const breath = Math.sin(elapsed * 1.35 + phaseOffset);
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);

    // Target Pelvis transform
    let targetPelvisY = 0.87;
    let targetPelvisZ = 0;
    let targetPelvisRotZ = 0;
    let targetTorsoRotX = 0;
    let targetTorsoRotY = 0;
    let targetHeadRotX = 0.02;

    // Leg & Arm targets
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

    if (isSit) {
      // Seated comfortably on wooden church pew bench (cushion top = 0.495m)
      targetPelvisY = 0.545 + breath * 0.004;
      targetPelvisZ = -0.02;
      targetTorsoRotX = -0.04 + breath * 0.008;
      targetHeadRotX = -0.04 + breath * 0.012;

      // Thighs horizontal forward (-88°), knees bent downward (+88°), feet flat on marble floor
      lHipX = -1.52;
      rHipX = -1.52;
      lKneeX = 1.5;
      rKneeX = 1.5;
      lAnkleX = 0.02;
      rAnkleX = 0.02;

      // Arms relaxed, hands gently folded in lap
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
    } else if (isKneel) {
      // Kneeling reverently on pew kneeler cushion (top = 0.195m)
      targetPelvisY = 0.575 + breath * 0.005;
      targetPelvisZ = 0.04;
      targetTorsoRotX = 0.11 + breath * 0.01;
      targetHeadRotX = 0.22 + breath * 0.014;

      // Thighs angled slightly back/vertical, knees bent back onto kneeler with shins trailing behind
      lHipX = -0.1;
      rHipX = -0.1;
      lKneeX = 1.68;
      rKneeX = 1.68;
      lAnkleX = 0.55;
      rAnkleX = 0.55;

      // Palms clasped reverently in prayer in front of chest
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
    } else {
      // Standing Idle blended smoothly with Natural Human Walking Kinematics
      const strideAmp = 0.58 * walkBlend;
      const armAmp = 0.48 * walkBlend;
      const gaitBob = Math.abs(s) * 0.042 * walkBlend;

      targetPelvisY = 0.87 + gaitBob + (1 - walkBlend) * breath * 0.007;
      targetPelvisRotZ = s * 0.038 * walkBlend;
      targetTorsoRotX = 0.045 * walkBlend + (1 - walkBlend) * breath * 0.008;
      targetTorsoRotY = -s * 0.095 * walkBlend;
      targetHeadRotX = 0.02 + (1 - walkBlend) * breath * 0.012;

      // Alternating hip stride (+Z is forward, so negative rot.x swings thigh forward!)
      lHipX = -s * strideAmp;
      rHipX = s * strideAmp;

      // Realistic human swing-phase knee flexion (bends when leg swings forward, straightens on stance)
      lKneeX = Math.max(0, -c) * 0.68 * walkBlend + Math.max(0, s) * 0.14 * walkBlend;
      rKneeX = Math.max(0, c) * 0.68 * walkBlend + Math.max(0, -s) * 0.14 * walkBlend;

      // Subtle heel-strike / toe-off ankle flexion
      lAnkleX = -s * 0.16 * walkBlend;
      rAnkleX = s * 0.16 * walkBlend;

      // Counter-phase arm swing vs idle prayer/relaxed pose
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

    // Keep nameplate floating smoothly above actual head height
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
