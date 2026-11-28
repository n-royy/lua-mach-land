import * as THREE from 'three';
import {
  ACCENT_COLORS,
  BODY_SCALES,
  HAIR_COLORS,
  ROBE_COLORS,
  SKIN_TONES,
  resolveNormalizedOutfit,
} from '../data/prayers';
import type { CharacterDoc } from '../firebase/firestoreService';
import type { ProceduralTexturePack } from './proceduralTextures';
import type { AvatarSlot } from './sceneBuilders';

export const MAX_CROWD_PLAYERS = 100;

export type CrowdPosture = 'seated' | 'kneeling' | 'standing' | 'candle';

export interface CrowdSlot extends AvatarSlot {
  /** Optional posture override (e.g. sitting on church pews together) */
  forcePosture?: CrowdPosture;
}

interface CrowdMemberState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  posture: CrowdPosture;
  scale: number;
  isFemale: boolean;
  phase: number;
}

export interface InstancedCrowdHandle {
  group: THREE.Group;
  setMembers: (
    characters: CharacterDoc[],
    slots: CrowdSlot[],
    maxNameplates: number
  ) => void;
  clear: () => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

function resolveColorHex<T extends { id: string; hex: string }>(
  list: T[],
  id: string | undefined,
  fallback: string
): string {
  return list.find((x) => x.id === id)?.hex ?? fallback;
}

function drawNameplateCanvas(canvas: HTMLCanvasElement, label: string): void {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font = '500 30px "Be Vietnam Pro", sans-serif';
  const metrics = ctx.measureText(label);
  const pillW = Math.min(360, Math.max(120, metrics.width + 44));
  const pillH = 52;
  const x = (canvas.width - pillW) / 2;
  const y = (canvas.height - pillH) / 2;

  ctx.fillStyle = 'rgba(13, 11, 10, 0.78)';
  ctx.strokeStyle = 'rgba(245, 240, 230, 0.25)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, pillW, pillH, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F5F0E6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, canvas.width / 2, canvas.height / 2, pillW - 24);
}

// Reusable scratch objects (zero GC in render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _hiddenScale = new THREE.Vector3(0, 0, 0);

/**
 * High-performance GPU-Instanced Humanoid Crowd Renderer supporting up to 100 concurrent players
 * sitting together on wooden church pews, kneeling together on kneelers, or standing in sanctuaries
 * in only 10 lightweight InstancedMesh draw calls!
 */
export function createInstancedCrowdRenderer(
  textures: ProceduralTexturePack,
  isMobile: boolean
): InstancedCrowdHandle {
  const group = new THREE.Group();
  const maxPool = MAX_CROWD_PLAYERS;

  const seg = isMobile ? 8 : 12;

  // Soft sculpted stylized instanced primitives matching the redesigned mature hero rig
  const shadowGeo = new THREE.PlaneGeometry(0.92, 0.92);
  shadowGeo.rotateX(-Math.PI / 2);

  const torsoPts = [
    new THREE.Vector2(0.001, -0.2),
    new THREE.Vector2(0.18, -0.19),
    new THREE.Vector2(0.155, -0.02),
    new THREE.Vector2(0.135, 0.13),
    new THREE.Vector2(0.085, 0.2),
    new THREE.Vector2(0.001, 0.21),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, seg);
  torsoGeo.scale(1.04, 1.0, 0.84);

  const accentGeo = new THREE.TorusGeometry(0.1, 0.024, 6, seg);
  accentGeo.rotateX(Math.PI / 2);

  const thighsGeo = new THREE.CapsuleGeometry(0.11, 0.14, 4, seg);
  thighsGeo.rotateX(Math.PI / 2);
  thighsGeo.scale(1.18, 0.62, 1.0);

  const shinsGeo = new THREE.CapsuleGeometry(0.1, 0.2, 4, seg);
  shinsGeo.scale(1.12, 1.0, 0.72);

  const armsGeo = new THREE.CapsuleGeometry(0.052, 0.24, 4, 8);
  armsGeo.rotateZ(Math.PI / 2);

  const headGeo = new THREE.SphereGeometry(0.24, seg, seg);
  headGeo.scale(1.04, 0.94, 0.96);
  const hairGeo = new THREE.SphereGeometry(
    0.256,
    seg,
    Math.max(6, seg - 2),
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.7
  );

  const candleGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.19, 6);
  const flameGeo = new THREE.SphereGeometry(0.044, 6, 6);

  // Shared white-base PBR materials for per-instance color tinting
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.42,
  });
  const outfitMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.16,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.64,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.05,
  });
  const candleMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e0,
    emissive: 0xd97706,
    emissiveIntensity: 0.3,
    roughness: 0.5,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffcf64,
  });

  const shadowInst = new THREE.InstancedMesh(shadowGeo, shadowMat, maxPool);
  const torsoInst = new THREE.InstancedMesh(torsoGeo, outfitMat, maxPool);
  const accentInst = new THREE.InstancedMesh(accentGeo, accentMat, maxPool);
  const thighsInst = new THREE.InstancedMesh(thighsGeo, pantsMat, maxPool);
  const shinsInst = new THREE.InstancedMesh(shinsGeo, pantsMat, maxPool);
  const armsInst = new THREE.InstancedMesh(armsGeo, outfitMat, maxPool);
  const headInst = new THREE.InstancedMesh(headGeo, headMat, maxPool);
  const hairInst = new THREE.InstancedMesh(hairGeo, hairMat, maxPool);
  const candleInst = new THREE.InstancedMesh(candleGeo, candleMat, maxPool);
  const flameInst = new THREE.InstancedMesh(flameGeo, flameMat, maxPool);

  const allInstanced = [
    shadowInst,
    torsoInst,
    accentInst,
    thighsInst,
    shinsInst,
    armsInst,
    headInst,
    hairInst,
    candleInst,
    flameInst,
  ];

  allInstanced.forEach((im) => {
    im.count = 0;
    im.frustumCulled = false;
    im.castShadow = false;
    im.receiveShadow = !isMobile;
    group.add(im);
  });

  // Recycled nearest-neighbor nameplate sprite pool
  const nameplatePoolLimit = isMobile ? 6 : 12;
  const nameplatePool: {
    sprite: THREE.Sprite;
    canvas: HTMLCanvasElement;
    texture: THREE.CanvasTexture;
  }[] = [];

  for (let i = 0; i < nameplatePoolLimit; i++) {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 84;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.22, 0.27, 1);
    sprite.visible = false;
    group.add(sprite);
    nameplatePool.push({ sprite, canvas, texture });
  }

  let members: CrowdMemberState[] = [];
  let lastAnimateTime = -1;

  const getHeadBaseY = (m: CrowdMemberState): number => {
    if (m.posture === 'seated') return m.y + 0.495 + 0.68 * m.scale;
    if (m.posture === 'kneeling') return m.y + 0.91 * m.scale;
    return m.y + 1.08 * m.scale;
  };

  const applyStaticAndInitialTransforms = () => {
    const count = members.length;
    allInstanced.forEach((im) => {
      im.count = count;
    });

    for (let i = 0; i < count; i++) {
      const m = members[i];
      const s = m.scale;
      const sinY = Math.sin(m.yaw);
      const cosY = Math.cos(m.yaw);
      const isSeated = m.posture === 'seated';
      const isKneeling = m.posture === 'kneeling';
      const hasCandle = m.posture === 'candle';

      // 1. Ground contact shadow (hidden when seated on wooden pew)
      if (isSeated) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.copy(_hiddenScale);
      } else {
        _dummy.position.set(m.x, m.y + 0.015, m.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(s, 1, s);
      }
      _dummy.updateMatrix();
      shadowInst.setMatrixAt(i, _dummy.matrix);

      // 2. Thighs & Shins tailored accurately to Chibi Seated / Kneeling / Standing
      if (isSeated) {
        // Thighs rest flush on pew cushion (top y = 0.495m), shins hang freely off front edge
        const seatTop = m.y + 0.495;
        _dummy.position.set(m.x + sinY * 0.14 * s, seatTop + 0.065 * s, m.z + cosY * 0.14 * s);
        _dummy.rotation.set(0, m.yaw, 0);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        thighsInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(m.x + sinY * 0.24 * s, seatTop - 0.1 * s, m.z + cosY * 0.24 * s);
        _dummy.rotation.set(0, m.yaw, 0);
        _dummy.scale.set(s, 0.72 * s, s);
        _dummy.updateMatrix();
        shinsInst.setMatrixAt(i, _dummy.matrix);
      } else if (isKneeling) {
        // Knees rest flush on m.y (y = 0.195m on pew kneeler, y = 0 on ground), shins trailing back
        _dummy.position.set(m.x + sinY * 0.02 * s, m.y + 0.16 * s, m.z + cosY * 0.02 * s);
        _dummy.rotation.set(0, m.yaw, 0);
        _dummy.scale.set(s, 1.25 * s, 0.56 * s);
        _dummy.updateMatrix();
        thighsInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(m.x - sinY * 0.14 * s, m.y + 0.065 * s, m.z - cosY * 0.14 * s);
        _dummy.rotation.set(Math.PI / 2, m.yaw, 0);
        _dummy.scale.set(s, 0.72 * s, 0.78 * s);
        _dummy.updateMatrix();
        shinsInst.setMatrixAt(i, _dummy.matrix);
      } else {
        // Standing upright on floor (soles flush at m.y)
        _dummy.position.set(m.x, m.y + 0.33 * s, m.z);
        _dummy.rotation.set(0, m.yaw, 0);
        _dummy.scale.set(s, 1.35 * s, 0.56 * s);
        _dummy.updateMatrix();
        thighsInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(m.x, m.y + 0.14 * s, m.z);
        _dummy.rotation.set(0, m.yaw, 0);
        _dummy.scale.set(s, 0.78 * s, s);
        _dummy.updateMatrix();
        shinsInst.setMatrixAt(i, _dummy.matrix);
      }

      // 3. Upper Torso
      const torsoY = isSeated
        ? m.y + 0.495 + 0.28 * s
        : isKneeling
          ? m.y + 0.45 * s
          : m.y + 0.62 * s;
      const torsoTilt = isKneeling ? 0.08 : isSeated ? -0.02 : 0;
      const torsoWidth = m.isFemale ? 0.92 * s : s;
      const torsoFwd = isSeated ? 0.04 * s : 0;
      _dummy.position.set(m.x + sinY * torsoFwd, torsoY, m.z + cosY * torsoFwd);
      _dummy.rotation.set(torsoTilt, m.yaw, 0);
      _dummy.scale.set(torsoWidth, s, s);
      _dummy.updateMatrix();
      torsoInst.setMatrixAt(i, _dummy.matrix);

      // 4. Collar / Accent Scarf
      const collarY = torsoY + 0.19 * s;
      _dummy.position.set(m.x + sinY * (torsoFwd + 0.02 * s), collarY, m.z + cosY * (torsoFwd + 0.02 * s));
      _dummy.rotation.set(torsoTilt, m.yaw, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      accentInst.setMatrixAt(i, _dummy.matrix);

      // 5. Arms (folded in lap / clasped in prayer / holding candle)
      const armDist = hasCandle ? 0.22 * s : isSeated ? 0.19 * s : 0.16 * s;
      const armY = isSeated ? m.y + 0.495 + 0.22 * s : torsoY + 0.02 * s;
      _dummy.position.set(m.x + sinY * armDist, armY, m.z + cosY * armDist);
      _dummy.rotation.set(0, m.yaw, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      armsInst.setMatrixAt(i, _dummy.matrix);

      // 6. Head & Hair (chibi proportions)
      const headY = getHeadBaseY(m);
      const headPitch = isKneeling ? 0.14 : isSeated ? -0.02 : 0.02;
      const headForward = isKneeling ? 0.04 * s : isSeated ? 0.05 * s : 0.01 * s;
      _dummy.position.set(m.x + sinY * headForward, headY, m.z + cosY * headForward);
      _dummy.rotation.set(headPitch, m.yaw, 0);
      _dummy.scale.set(1.22 * s, 1.22 * s, 1.22 * s);
      _dummy.updateMatrix();
      headInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(
        m.x + sinY * (headForward - 0.015 * s),
        headY + 0.028 * s,
        m.z + cosY * (headForward - 0.015 * s)
      );
      _dummy.updateMatrix();
      hairInst.setMatrixAt(i, _dummy.matrix);

      // 7. Held Prayer Candle & Flame (Sanctuary candle posture)
      if (hasCandle) {
        const candleDist = 0.32 * s;
        const cx = m.x + sinY * candleDist;
        const cz = m.z + cosY * candleDist;
        const cy = torsoY + 0.05 * s;
        _dummy.position.set(cx, cy, cz);
        _dummy.rotation.set(0, m.yaw, 0);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        candleInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(cx, cy + 0.14 * s, cz);
        _dummy.scale.set(0.85 * s, 1.45 * s, 0.85 * s);
        _dummy.updateMatrix();
        flameInst.setMatrixAt(i, _dummy.matrix);
      } else {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.copy(_hiddenScale);
        _dummy.updateMatrix();
        candleInst.setMatrixAt(i, _dummy.matrix);
        flameInst.setMatrixAt(i, _dummy.matrix);
      }
    }

    allInstanced.forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
    });
  };

  return {
    group,
    setMembers: (characters: CharacterDoc[], slots: CrowdSlot[], maxNameplates: number) => {
      const count = Math.min(characters.length, slots.length, maxPool);
      members = new Array(count);

      const allowedNameplates = Math.min(maxNameplates, nameplatePool.length);

      for (let i = 0; i < count; i++) {
        const ch = characters[i];
        const slot = slots[i];
        const dx = slot.lookAt.x - slot.position.x;
        const dz = slot.lookAt.z - slot.position.z;
        const yaw = Math.atan2(dx, dz);
        const posture: CrowdPosture = slot.forcePosture ?? ch.posture ?? 'seated';
        const isFemale = ch.gender === 'female';
        const scale =
          (BODY_SCALES.find((b) => b.id === ch.bodyScale)?.scale ?? 1.0) *
          (isFemale ? 0.96 : 1.0);
        const normOutfit = resolveNormalizedOutfit(ch.outfitStyle, ch.gender ?? 'male');

        members[i] = {
          x: slot.position.x,
          y: slot.position.y,
          z: slot.position.z,
          yaw,
          posture,
          scale,
          isFemale,
          phase: i * 0.73,
        };

        const outfitHex = resolveColorHex(ROBE_COLORS, ch.robeColor, '#EDE4D3');
        const accentHex = resolveColorHex(ACCENT_COLORS, ch.accentColor, '#F59E0B');
        const skinHex = resolveColorHex(SKIN_TONES, ch.skinTone, '#E3B694');
        const hairHex = resolveColorHex(HAIR_COLORS, ch.hairColor, '#1B1817');

        _color.set(outfitHex);
        torsoInst.setColorAt(i, _color);
        armsInst.setColorAt(i, _color);

        // Pants / dress skirt color based on outfit style
        if (
          normOutfit === 'm_robe' ||
          normOutfit === 'f_robe' ||
          normOutfit === 'f_dress' ||
          normOutfit === 'f_coat_dress' ||
          normOutfit === 'm_suit'
        ) {
          _color.set(outfitHex).multiplyScalar(0.86);
        } else if (normOutfit === 'm_aodai' || normOutfit === 'f_aodai') {
          _color.set('#F4EFE6');
        } else if (normOutfit === 'm_bomber') {
          _color.set('#283852');
        } else {
          _color.set('#252831');
        }
        thighsInst.setColorAt(i, _color);
        shinsInst.setColorAt(i, _color);

        _color.set(accentHex);
        accentInst.setColorAt(i, _color);

        _color.set(skinHex);
        headInst.setColorAt(i, _color);

        _color.set(hairHex);
        hairInst.setColorAt(i, _color);

        if (i < allowedNameplates) {
          const np = nameplatePool[i];
          drawNameplateCanvas(np.canvas, ch.characterName);
          np.texture.needsUpdate = true;
          np.sprite.position.set(
            slot.position.x,
            getHeadBaseY(members[i]) + 0.34 * scale,
            slot.position.z
          );
          np.sprite.visible = true;
        }
      }

      for (let i = Math.min(count, allowedNameplates); i < nameplatePool.length; i++) {
        nameplatePool[i].sprite.visible = false;
      }

      if (torsoInst.instanceColor) torsoInst.instanceColor.needsUpdate = true;
      if (armsInst.instanceColor) armsInst.instanceColor.needsUpdate = true;
      if (thighsInst.instanceColor) thighsInst.instanceColor.needsUpdate = true;
      if (shinsInst.instanceColor) shinsInst.instanceColor.needsUpdate = true;
      if (accentInst.instanceColor) accentInst.instanceColor.needsUpdate = true;
      if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;
      if (hairInst.instanceColor) hairInst.instanceColor.needsUpdate = true;

      applyStaticAndInitialTransforms();
    },

    clear: () => {
      members = [];
      allInstanced.forEach((im) => {
        im.count = 0;
      });
      nameplatePool.forEach((np) => {
        np.sprite.visible = false;
      });
    },

    update: (elapsed: number) => {
      const count = members.length;
      if (count === 0) return;

      // Throttle subtle crowd breathing updates to ~15Hz on mobile, ~24Hz on desktop
      const minStep = isMobile ? 0.066 : 0.042;
      if (elapsed - lastAnimateTime < minStep) return;
      lastAnimateTime = elapsed;

      let anyCandle = false;
      for (let i = 0; i < count; i++) {
        const m = members[i];
        const s = m.scale;
        const sinY = Math.sin(m.yaw);
        const cosY = Math.cos(m.yaw);
        const isKneeling = m.posture === 'kneeling';
        const isSeated = m.posture === 'seated';
        const breath = Math.sin(elapsed * 1.45 + m.phase) * 0.012 * s;
        const headY = getHeadBaseY(m) + breath;
        const headPitch = (isKneeling ? 0.2 : isSeated ? -0.03 : 0.03) + breath * 1.2;
        const headForward = isKneeling ? 0.06 * s : 0.01 * s;

        _dummy.position.set(m.x + sinY * headForward, headY, m.z + cosY * headForward);
        _dummy.rotation.set(headPitch, m.yaw, 0);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        headInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(
          m.x + sinY * (headForward - 0.015 * s),
          headY + 0.024 * s,
          m.z + cosY * (headForward - 0.015 * s)
        );
        _dummy.updateMatrix();
        hairInst.setMatrixAt(i, _dummy.matrix);

        if (m.posture === 'candle') {
          anyCandle = true;
          const torsoY = m.y + 1.18 * s;
          const flick = 0.85 + Math.sin(elapsed * 7.2 + m.phase * 3.1) * 0.16;
          _dummy.position.set(
            m.x + sinY * 0.32 * s,
            torsoY + 0.19 * s + breath * 0.5,
            m.z + cosY * 0.32 * s
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(0.85 * flick * s, 1.45 * flick * s, 0.85 * flick * s);
          _dummy.updateMatrix();
          flameInst.setMatrixAt(i, _dummy.matrix);
        }
      }

      headInst.instanceMatrix.needsUpdate = true;
      hairInst.instanceMatrix.needsUpdate = true;
      if (anyCandle) {
        flameInst.instanceMatrix.needsUpdate = true;
      }
    },

    dispose: () => {
      shadowGeo.dispose();
      torsoGeo.dispose();
      accentGeo.dispose();
      thighsGeo.dispose();
      shinsGeo.dispose();
      armsGeo.dispose();
      headGeo.dispose();
      hairGeo.dispose();
      candleGeo.dispose();
      flameGeo.dispose();
      shadowMat.dispose();
      outfitMat.dispose();
      pantsMat.dispose();
      accentMat.dispose();
      headMat.dispose();
      hairMat.dispose();
      candleMat.dispose();
      flameMat.dispose();
      nameplatePool.forEach((np) => {
        np.texture.dispose();
        np.sprite.material.dispose();
      });
    },
  };
}
