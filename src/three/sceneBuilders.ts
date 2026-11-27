import * as THREE from 'three';
import {
  LIGHTING_MOODS,
  type LightingMoodId,
  type SacredCenterpieceId,
  type SanctuaryId,
} from '../data/prayers';
import type { ProceduralTexturePack } from './proceduralTextures';
import { buildSacredStatue } from './statueBuilder';

export interface AvatarSlot {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export interface SanctuaryWalkBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  altarLookAt: THREE.Vector3;
}

export interface SanctuaryInstance {
  id: SanctuaryId;
  group: THREE.Group;
  fog: THREE.FogExp2;
  backgroundColor: THREE.Color;
  exposure: number;
  cameraPosition: THREE.Vector3;
  cameraTarget: THREE.Vector3;
  candleSlots: THREE.Vector3[];
  avatarSlots: AvatarSlot[];
  walkBounds: SanctuaryWalkBounds;
  setCenterpiece: (id: SacredCenterpieceId) => void;
  setLightingMood: (mood: LightingMoodId) => void;
  update: (elapsed: number, delta: number) => void;
}

export interface RisingOrbHandle {
  group: THREE.Group;
  startY: number;
  age: number;
  maxAge: number;
  baseX: number;
  baseZ: number;
  spiralSpeed: number;
}

function createFlameShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      attribute float aPhase;
      varying vec2 vUv;
      varying float vFlicker;

      void main() {
        vUv = uv;
        float t = uTime * 3.8 + aPhase * 6.2831;
        float swayX = sin(t * 1.3) * 0.022 + sin(t * 2.9) * 0.011;
        float swayZ = cos(t * 1.1) * 0.02 + cos(t * 2.4) * 0.01;
        float stretch = 1.0 + sin(t * 2.1) * 0.09 + cos(t * 4.3) * 0.05;
        vFlicker = 0.85 + 0.15 * sin(t * 3.1 + aPhase);

        vec3 pos = position;
        float tipFactor = clamp((pos.y + 0.08) / 0.24, 0.0, 1.0);
        pos.x += swayX * tipFactor * tipFactor;
        pos.z += swayZ * tipFactor * tipFactor;
        pos.y *= stretch;

        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        #endif

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vFlicker;

      void main() {
        float h = clamp(vUv.y, 0.0, 1.0);
        vec3 blueBase = vec3(0.32, 0.55, 1.0);
        vec3 whiteCore = vec3(1.0, 0.98, 0.88);
        vec3 amberMid = vec3(1.0, 0.66, 0.14);
        vec3 deepTip = vec3(0.92, 0.28, 0.04);

        vec3 col = mix(blueBase, whiteCore, smoothstep(0.0, 0.24, h));
        col = mix(col, amberMid, smoothstep(0.24, 0.68, h));
        col = mix(col, deepTip, smoothstep(0.68, 1.0, h));

        float alpha = smoothstep(0.0, 0.14, h) * (1.0 - smoothstep(0.84, 1.0, h) * 0.55);
        gl_FragColor = vec4(col * (1.35 * vFlicker), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createTeardropGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.05),
    new THREE.Vector2(0.032, -0.015),
    new THREE.Vector2(0.042, 0.035),
    new THREE.Vector2(0.03, 0.095),
    new THREE.Vector2(0.013, 0.145),
    new THREE.Vector2(0.0, 0.185),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

function createArcAvatarSlots(
  centerZ: number,
  lookAt: THREE.Vector3,
  y: number,
  innerRadius: number,
  outerRadius: number
): AvatarSlot[] {
  const slots: AvatarSlot[] = [];
  // Slot 0: prime front-center position for the local player
  slots.push({
    position: new THREE.Vector3(0, y, centerZ + innerRadius),
    lookAt: lookAt.clone(),
  });

  // 6 concentric curved amphitheater rows -> 104 total well-spaced slots (supports 100+ concurrent players!)
  const rowStep = Math.max(1.35, (outerRadius - innerRadius) * 0.72);
  const rowCounts = [12, 15, 17, 19, 20, 20];
  rowCounts.forEach((countInRow, rowIdx) => {
    const r = innerRadius + rowIdx * rowStep;
    const halfSpan = Math.min(1.16, 0.78 + rowIdx * 0.08);
    for (let i = 0; i < countInRow; i++) {
      const t = countInRow === 1 ? 0.5 : i / (countInRow - 1);
      const a = THREE.MathUtils.lerp(-halfSpan, halfSpan, t);
      // Skip dead-center on row 0 since Slot 0 occupies (a = 0, r = innerRadius)
      if (rowIdx === 0 && Math.abs(a) < 0.1) continue;
      slots.push({
        position: new THREE.Vector3(
          Math.sin(a) * r,
          y,
          centerZ + Math.cos(a) * r
        ),
        lookAt: lookAt.clone(),
      });
    }
  });
  return slots;
}

function addPineGroveRing(
  parent: THREE.Group,
  minRadius: number,
  maxRadius: number,
  count: number,
  baseY: number,
  colorHue = 0.43,
  clearFrontArc = true
): void {
  const coords: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
    const dist = minRadius + Math.random() * (maxRadius - minRadius);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (clearFrontArc && z > minRadius * 0.55 && Math.abs(x) < 11) continue;
    coords.push({ x, z, s: 0.9 + Math.random() * 0.85 });
  }
  const n = coords.length;
  if (n === 0) return;

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.3, 2.8, 7),
    new THREE.MeshStandardMaterial({ color: 0x312018, roughness: 0.92 }),
    n
  );
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x203a30,
    roughness: 0.88,
    flatShading: true,
  });
  const c1 = new THREE.InstancedMesh(new THREE.ConeGeometry(2.1, 4.2, 7), leafMat, n);
  const c2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.55, 3.5, 7), leafMat, n);
  const c3 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.0, 2.7, 7), leafMat, n);

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  coords.forEach((tr, i) => {
    dummy.scale.setScalar(tr.s);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);

    dummy.position.set(tr.x, baseY + 1.4 * tr.s, tr.z);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tr.x, baseY + 3.6 * tr.s, tr.z);
    dummy.updateMatrix();
    c1.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tr.x, baseY + 5.6 * tr.s, tr.z);
    dummy.updateMatrix();
    c2.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tr.x, baseY + 7.3 * tr.s, tr.z);
    dummy.updateMatrix();
    c3.setMatrixAt(i, dummy.matrix);

    tint.setHSL(colorHue + (Math.random() - 0.5) * 0.05, 0.32, 0.14 + Math.random() * 0.07);
    c1.setColorAt(i, tint);
    c2.setColorAt(i, tint);
    c3.setColorAt(i, tint);
  });
  trunkInst.computeBoundingSphere();
  c1.computeBoundingSphere();
  c2.computeBoundingSphere();
  c3.computeBoundingSphere();
  parent.add(trunkInst, c1, c2, c3);
}

export function createUserPrayerCandle(
  position: THREE.Vector3,
  textures: ProceduralTexturePack
): { candleGroup: THREE.Group; orb: RisingOrbHandle } {
  const candleGroup = new THREE.Group();
  candleGroup.position.copy(position);

  const height = 0.34 + Math.random() * 0.18;
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xfff3dc,
    emissive: 0xd97706,
    emissiveIntensity: 0.28,
    roughness: 0.5,
  });
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, height, 14), waxMat);
  wax.position.y = height / 2;
  candleGroup.add(wax);

  const holder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.08, 0.025, 14),
    new THREE.MeshStandardMaterial({ color: 0xb08344, roughness: 0.32, metalness: 0.85 })
  );
  holder.position.y = 0.012;
  candleGroup.add(holder);

  const flame = new THREE.Mesh(
    createTeardropGeometry(),
    new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  flame.position.y = height + 0.055;
  flame.scale.setScalar(1.18);
  candleGroup.add(flame);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.y = height + 0.12;
  halo.scale.set(0.72, 0.72, 1);
  candleGroup.add(halo);

  const orbGroup = new THREE.Group();
  orbGroup.position.set(position.x, position.y + height + 0.2, position.z);

  const orbCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 14, 14),
    new THREE.MeshBasicMaterial({
      color: 0xfff5d6,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  orbGroup.add(orbCore);

  const orbGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  orbGlow.scale.set(0.85, 0.85, 1);
  orbGroup.add(orbGlow);

  return {
    candleGroup,
    orb: {
      group: orbGroup,
      startY: position.y + height + 0.2,
      age: 0,
      maxAge: 8.5,
      baseX: position.x,
      baseZ: position.z,
      spiralSpeed: 1.4 + Math.random() * 0.6,
    },
  };
}

/* ============================================================================
 * 1. ĐỒI NẾN ẤM · NGUYỆN ĐƯỜNG RỪNG THÔNG (Pinewood Candlelight Sanctuary)
 *    Expansive open-air glass & cedar woodland chapel surrounded by misty pines,
 *    twilight starry dusk, glowing hanging lanterns, 90+ candles & sky lanterns.
 * ============================================================================ */
export function buildTaizeSanctuary(
  textures: ProceduralTexturePack,
  maxAnisotropy = 8,
  isMobile = false
): SanctuaryInstance {
  const group = new THREE.Group();

  // Dreamy Lo-Fi Dusk Sky Dome (warm twilight violet-indigo to soft amber horizon)
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.1, 1.0);
        vec3 zenith = vec3(0.05, 0.06, 0.14);
        vec3 mid = vec3(0.16, 0.11, 0.20);
        vec3 horizon = vec3(0.42, 0.22, 0.16);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
        col = mix(col, zenith, smoothstep(0.28, 0.82, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(125, 32, 24), skyMat));

  // Twinkling evening stars above the woodland canopy
  const starCount = 360;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.18 + Math.random() * 0.8);
    const r = 108;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  group.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfef3c7, size: 0.55, transparent: true, opacity: 0.82 })
    )
  );

  // Vast surrounding pine-meadow terrain extending cleanly into horizon fog
  const meadowMat = new THREE.MeshStandardMaterial({
    map: textures.meadowAlbedo,
    roughness: 0.94,
  });
  const forestGround = new THREE.Mesh(new THREE.CircleGeometry(110, 64), meadowMat);
  forestGround.rotation.x = -Math.PI / 2;
  forestGround.position.y = -0.14;
  forestGround.receiveShadow = true;
  group.add(forestGround);

  // Expansive warm stone & timber chapel terrace (18m radius!)
  const cobbleMat = new THREE.MeshStandardMaterial({
    color: 0x6f5a4a,
    map: textures.cobbleAlbedo,
    roughness: 0.68,
    metalness: 0.06,
  });
  const archStoneMat = new THREE.MeshStandardMaterial({
    color: 0x56463a,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.032,
    roughness: 0.8,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x764726,
    map: textures.woodAlbedo,
    roughness: 0.58,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdfb15b,
    emissive: 0x8f5614,
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.86,
  });

  const terrace = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 17.5, 0.16, 48), cobbleMat);
  terrace.position.set(0, -0.08, 1.5);
  terrace.receiveShadow = true;
  group.add(terrace);

  // Stepped wide sanctuary dais
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 0.2, 32), archStoneMat);
  dais1.position.set(0, 0.1, -3.5);
  dais1.receiveShadow = true;
  group.add(dais1);

  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.95, 0.22, 32), archStoneMat);
  dais2.position.set(0, 0.31, -3.5);
  dais2.receiveShadow = true;
  group.add(dais2);

  // Warm woven terracotta prayer carpet leading to the altar
  const rugMat = new THREE.MeshStandardMaterial({
    color: 0x8f3a1f,
    roughness: 0.92,
  });
  const runnerRug = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.03, 12.0), rugMat);
  runnerRug.position.set(0, 0.018, 4.2);
  runnerRug.receiveShadow = true;
  group.add(runnerRug);

  // Soaring Wide Open-Timber A-Frame Woodland Pavilion Arches (span 11.2m, height 10.6m!)
  const lanternMeshes: { mesh: THREE.Object3D; phase: number }[] = [];
  const buildWoodlandRib = (zPos: number, span: number, height: number, idx: number) => {
    const ribGroup = new THREE.Group();
    ribGroup.position.z = zPos;

    for (const side of [-1, 1]) {
      const colX = side * span;
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.15), archStoneMat);
      base.position.set(colX, 0.45, 0);
      ribGroup.add(base);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, height * 0.62, 12), cedarMat);
      post.position.set(colX, height * 0.31 + 0.7, 0);
      post.castShadow = true;
      ribGroup.add(post);
    }

    // Sweeping laminated curved timber cathedral arches
    const leftArch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-span, height * 0.62 + 0.6, 0),
      new THREE.Vector3(-span * 0.66, height * 0.92, 0),
      new THREE.Vector3(-span * 0.22, height * 1.08, 0),
      new THREE.Vector3(0, height * 1.14, 0),
    ]);
    const rightArch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(span, height * 0.62 + 0.6, 0),
      new THREE.Vector3(span * 0.66, height * 0.92, 0),
      new THREE.Vector3(span * 0.22, height * 1.08, 0),
      new THREE.Vector3(0, height * 1.14, 0),
    ]);
    ribGroup.add(new THREE.Mesh(new THREE.TubeGeometry(leftArch, 22, 0.26, 10, false), cedarMat));
    ribGroup.add(new THREE.Mesh(new THREE.TubeGeometry(rightArch, 22, 0.26, 10, false), cedarMat));

    // Warm hanging pendant glass lanterns suspended from each timber arch
    for (const lx of [-span * 0.55, 0, span * 0.55]) {
      const topY = lx === 0 ? height * 1.12 : height * 0.95;
      const dropLen = lx === 0 ? 3.2 : 3.6;
      const pendant = new THREE.Group();
      pendant.position.set(lx, topY, 0);

      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, dropLen, 6), brassMat);
      cord.position.y = -dropLen / 2;
      pendant.add(cord);

      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.44, 12), brassMat);
      shade.position.y = -dropLen;
      pendant.add(shade);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffd584 })
      );
      bulb.position.y = -dropLen - 0.08;
      pendant.add(bulb);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.glowSprite,
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.position.y = -dropLen - 0.08;
      glow.scale.set(2.4, 2.4, 1);
      pendant.add(glow);

      ribGroup.add(pendant);
      lanternMeshes.push({ mesh: pendant, phase: idx * 1.2 + lx });
    }

    return ribGroup;
  };

  [9.5, 4.5, -0.5, -5.5, -10.5].forEach((z, idx) => {
    group.add(buildWoodlandRib(z, 10.8, 9.6, idx));
  });

  // Cozy wooden meditation benches flanking the wide terrace
  for (const side of [-1, 1]) {
    for (const bz of [3.2, 6.8]) {
      const bench = new THREE.Group();
      bench.position.set(side * 7.6, 0, bz);
      bench.rotation.y = side * -0.25;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.72), cedarMat);
      seat.position.y = 0.52;
      seat.castShadow = true;
      bench.add(seat);
      for (const lx of [-1.25, 1.25]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.62), archStoneMat);
        leg.position.set(lx, 0.26, 0);
        bench.add(leg);
      }
      group.add(bench);
    }
  }

  // Towering Warm Golden Woodland Cross rising gracefully behind the shrine
  const crossGroup = new THREE.Group();
  crossGroup.position.set(0, 6.5, -7.8);
  crossGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 6.8, 0.2), cedarMat));
  const hCross = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.46, 0.2), cedarMat);
  hCross.position.y = 1.1;
  crossGroup.add(hCross);
  crossGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.3, 0.24), brassMat));
  const hGold = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.16, 0.24), brassMat);
  hGold.position.y = 1.1;
  crossGroup.add(hGold);

  const crossGlowMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const crossGlow = new THREE.Sprite(crossGlowMat);
  crossGlow.scale.set(10.5, 10.5, 1);
  crossGlow.position.set(0, 0.8, -0.3);
  crossGroup.add(crossGlow);
  group.add(crossGroup);

  // Swappable High-Resolution Sacred Shrine
  const statue = buildSacredStatue(textures, {
    centerpieceId: 'jesus_grace',
    pedestalColor: 0x5c4b3d,
    haloColor: 0xfbbf24,
    scale: 1.22,
    glowOpacity: 0.44,
    maxAnisotropy,
  });
  statue.group.position.set(0, 0.42, -3.5);
  group.add(statue.group);

  // Sweeping Crescent Amphitheater of 92 Flickering Candles
  const candlePositions: { x: number; y: number; z: number; h: number }[] = [];
  const tiers = [
    { start: -0.92, end: -0.22, radius: 4.55, y: 0.78, count: 16 },
    { start: -0.96, end: -0.25, radius: 5.35, y: 0.48, count: 18 },
    { start: 0.22, end: 0.92, radius: 4.55, y: 0.78, count: 16 },
    { start: 0.25, end: 0.96, radius: 5.35, y: 0.48, count: 18 },
  ];
  tiers.forEach((tier) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = THREE.MathUtils.lerp(tier.start, tier.end, i / 14);
      pts.push(new THREE.Vector3(Math.sin(a) * tier.radius, tier.y - 0.05, Math.cos(a) * tier.radius - 3.4));
    }
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.06, 8, false),
        cedarMat
      )
    );
    for (let i = 0; i < tier.count; i++) {
      const a = THREE.MathUtils.lerp(tier.start, tier.end, (i + 0.5) / tier.count);
      candlePositions.push({
        x: Math.sin(a) * tier.radius,
        y: tier.y,
        z: Math.cos(a) * tier.radius - 3.4,
        h: 0.24 + Math.random() * 0.34,
      });
    }
  });
  // Floor votive clusters flanking the wide walkway
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    candlePositions.push({
      x: side * (3.6 + (row % 3) * 0.85),
      y: 0.0,
      z: 0.5 + row * 0.95,
      h: 0.26 + Math.random() * 0.38,
    });
  }

  const totalCandles = candlePositions.length;
  const waxInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.05, 0.058, 1.0, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xb45309,
      emissiveIntensity: 0.26,
      roughness: 0.52,
    }),
    totalCandles
  );
  const flameGeo = createTeardropGeometry();
  const phases = new Float32Array(totalCandles);
  for (let i = 0; i < totalCandles; i++) phases[i] = Math.random();
  flameGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  const flameMat = createFlameShaderMaterial();
  const flameInst = new THREE.InstancedMesh(flameGeo, flameMat, totalCandles);

  const dummy = new THREE.Object3D();
  candlePositions.forEach((c, i) => {
    dummy.position.set(c.x, c.y + c.h * 0.5, c.z);
    dummy.scale.set(1, c.h, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    waxInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(c.x, c.y + c.h + 0.05, c.z);
    dummy.scale.setScalar(1.0 + Math.random() * 0.25);
    dummy.updateMatrix();
    flameInst.setMatrixAt(i, dummy.matrix);
  });
  waxInst.computeBoundingSphere();
  flameInst.computeBoundingSphere();
  group.add(waxInst, flameInst);

  // Surrounding Misty Pine Forest Ring (85 multi-tier pine trees!)
  addPineGroveRing(group, 19.5, 48, 88, -0.14, 0.42, true);

  // Rising Warm Floating Sky Lanterns & Golden Embers
  const skyLanterns: { mesh: THREE.Group; speed: number; baseY: number; phase: number }[] = [];
  const paperMat = new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.88 });
  for (let i = 0; i < 16; i++) {
    const lan = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.46, 10), paperMat);
    lan.add(body);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.scale.set(1.8, 1.8, 1);
    lan.add(glow);
    const a = (i / 16) * Math.PI * 2;
    const r = 13 + (i % 4) * 6;
    const y = 3.5 + Math.random() * 14;
    lan.position.set(Math.cos(a) * r, y, Math.sin(a) * r - 4);
    group.add(lan);
    skyLanterns.push({ mesh: lan, speed: 0.28 + (i % 3) * 0.12, baseY: y, phase: i * 1.4 });
  }

  // Drifting golden embers
  const dustCount = 280;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 28;
    dustPos[i * 3 + 1] = Math.random() * 12;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 26 - 1;
    dustSeed[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aSeed;
      varying float vAlpha;
      void main() {
        vec3 pos = position;
        pos.y = mod(pos.y + uTime * (0.15 + aSeed * 0.16), 12.5);
        pos.x += sin(uTime * 0.42 + aSeed * 18.0) * 0.45;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = (18.0 + aSeed * 20.0) * uPixelRatio / max(1.0, -mvPos.z);
        float fadeY = smoothstep(0.0, 1.5, pos.y) * (1.0 - smoothstep(10.0, 12.5, pos.y));
        vAlpha = fadeY * (0.45 + 0.45 * sin(uTime * 1.4 + aSeed * 25.0));
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 2.0);
        gl_FragColor = vec4(1.0, 0.8, 0.4, soft * vAlpha * 0.85);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  // Warm / Cool Lighting Rig
  group.add(new THREE.HemisphereLight(0x7c74a6, 0x331f12, 0.85));
  const keyLight = new THREE.DirectionalLight(0xffd291, 1.75);
  keyLight.position.set(6, 15, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -16;
  keyLight.shadow.camera.right = 16;
  keyLight.shadow.camera.top = 16;
  keyLight.shadow.camera.bottom = -16;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  group.add(keyLight);

  const leftCandleLight = new THREE.PointLight(0xff9232, 6.2, 22, 1.5);
  leftCandleLight.position.set(-4.2, 2.0, 1.2);
  group.add(leftCandleLight);

  const rightCandleLight = new THREE.PointLight(0xff983b, 6.2, 22, 1.5);
  rightCandleLight.position.set(4.2, 2.0, 1.2);
  group.add(rightCandleLight);

  const crossRimLight = new THREE.PointLight(0xf59e0b, 7.2, 24, 1.5);
  crossRimLight.position.set(0, 6.4, -6.2);
  group.add(crossRimLight);

  const candleSlots: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = THREE.MathUtils.lerp(-0.65, 0.65, i / 23);
    const r = 3.95 + (i % 2) * 0.45;
    candleSlots.push(new THREE.Vector3(Math.sin(a) * r, 0.42, Math.cos(a) * r - 3.5));
  }

  return {
    id: 'taize',
    group,
    fog: new THREE.FogExp2(0x161015, 0.0155),
    backgroundColor: new THREE.Color(0x161015),
    exposure: 1.16,
    cameraPosition: new THREE.Vector3(0, 4.1, 13.6),
    cameraTarget: new THREE.Vector3(0, 3.2, -3.5),
    candleSlots,
    avatarSlots: createArcAvatarSlots(-3.5, new THREE.Vector3(0, 2.2, -3.5), 0.0, 7.2, 9.2),
    walkBounds: {
      minX: -9.5,
      maxX: 9.5,
      minZ: 2.2,
      maxZ: 12.2,
      floorY: 0.0,
      altarLookAt: new THREE.Vector3(0, 2.2, -3.5),
    },
    setCenterpiece: (cid) => statue.setCenterpiece(cid),
    setLightingMood: (mood) => {
      const m = LIGHTING_MOODS.find((x) => x.id === mood) ?? LIGHTING_MOODS[0];
      statue.setAccentTint(m.tintHex);
      crossRimLight.color.setHex(m.tintHex);
    },
    update: (elapsed: number, delta: number) => {
      flameMat.uniforms.uTime.value = elapsed;
      dustMat.uniforms.uTime.value = elapsed;
      statue.update(elapsed);
      leftCandleLight.intensity = 5.9 + Math.sin(elapsed * 5.0) * 0.45;
      rightCandleLight.intensity = 5.9 + Math.cos(elapsed * 4.6) * 0.45;
      crossRimLight.intensity = 6.8 + Math.sin(elapsed * 1.4) * 0.6;
      crossGlowMat.opacity = 0.48 + Math.sin(elapsed * 1.2) * 0.08;
      for (const l of lanternMeshes) {
        l.mesh.rotation.z = Math.sin(elapsed * 0.75 + l.phase) * 0.03;
      }
      for (const sl of skyLanterns) {
        sl.mesh.position.y += sl.speed * delta;
        if (sl.mesh.position.y > 22) sl.mesh.position.y = 2.5;
        sl.mesh.position.x += Math.sin(elapsed * 0.4 + sl.phase) * 0.008;
      }
    },
  };
}

/* ============================================================================
 * 2. ĐỈNH MÂY HOÀNG HÔN · BIỂN MÂY BÌNH AN (Cloudtop Sunset Horizon)
 *    Expansive circular white travertine sky-terrace (14m radius!) with
 *    infinity mirror water rim, sweeping pergolas, sea of drifting sunset clouds,
 *    layered violet-gold mountain peaks, sunbeams & drifting warm petals.
 * ============================================================================ */
export function buildRioSanctuary(
  textures: ProceduralTexturePack,
  maxAnisotropy = 8,
  isMobile = false
): SanctuaryInstance {
  const group = new THREE.Group();

  // Pastel Rose-Gold-Lavender Sunset Sky Dome
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.35, 0.14, -0.92).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.18, 1.0);

        vec3 zenith = vec3(0.09, 0.12, 0.30);
        vec3 lavender = vec3(0.42, 0.25, 0.40);
        vec3 peach = vec3(0.96, 0.56, 0.34);
        vec3 mistBelow = vec3(0.28, 0.20, 0.30);

        vec3 col = mix(mistBelow, peach, smoothstep(-0.15, 0.02, h));
        col = mix(col, lavender, smoothstep(0.02, 0.34, h));
        col = mix(col, zenith, smoothstep(0.34, 0.85, h));

        float sunDot = max(dot(dir, uSunDir), 0.0);
        col += vec3(1.0, 0.74, 0.38) * (pow(sunDot, 8.0) * 0.55 + pow(sunDot, 48.0) * 0.75);
        col += vec3(1.0, 0.97, 0.88) * smoothstep(0.995, 0.999, sunDot) * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(130, 32, 24), skyMat));

  // Distant atmospheric mountain silhouettes encircling the cloud sea
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c3c,
    roughness: 0.95,
    flatShading: true,
  });
  const peaks = [
    { x: -42, z: -55, r: 22, h: 28 },
    { x: -16, z: -64, r: 26, h: 24 },
    { x: 18, z: -62, r: 24, h: 26 },
    { x: 46, z: -50, r: 25, h: 29 },
    { x: -60, z: -18, r: 22, h: 22 },
    { x: 60, z: -18, r: 22, h: 22 },
  ];
  peaks.forEach((pk) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(pk.r, pk.h, 9), ridgeMat);
    m.position.set(pk.x, -16 + pk.h * 0.5, pk.z);
    group.add(m);
  });

  // Grand cliff foundation under the sweeping cloudtop terrace
  const cliffBase = new THREE.Mesh(
    new THREE.CylinderGeometry(14.5, 24, 18, 24),
    new THREE.MeshStandardMaterial({ color: 0x3c3435, roughness: 0.92, flatShading: true })
  );
  cliffBase.position.y = -9.2;
  group.add(cliffBase);

  // Expansive White Travertine Sky Terrace (14m radius!) + Infinity Mirror Water Ring
  const travertineMat = new THREE.MeshStandardMaterial({
    color: 0xbcb0a4,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.02,
    roughness: 0.58,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x7a4e2f,
    map: textures.woodAlbedo,
    roughness: 0.62,
  });

  const outerRim = new THREE.Mesh(new THREE.CylinderGeometry(14.8, 15.2, 0.36, 56), travertineMat);
  outerRim.position.y = -0.18;
  outerRim.receiveShadow = true;
  group.add(outerRim);

  // Shimmering Infinity Reflection Water Ring encircling the walkable terrace
  const poolUniforms = { uTime: { value: 0 } };
  const poolMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4868,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
  });
  poolMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = poolUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        transformed.y += sin(position.x * 0.7 + uTime * 1.1) * 0.015 + cos(position.z * 0.7 + uTime * 0.9) * 0.015;
        `
      );
  };
  const infinityPool = new THREE.Mesh(new THREE.RingGeometry(11.6, 14.3, 64), poolMat);
  infinityPool.rotation.x = -Math.PI / 2;
  infinityPool.position.y = 0.03;
  group.add(infinityPool);

  // Walkable inner travertine plaza
  const innerPlaza = new THREE.Mesh(new THREE.CylinderGeometry(11.65, 11.8, 0.14, 56), travertineMat);
  innerPlaza.position.y = 0.07;
  innerPlaza.receiveShadow = true;
  group.add(innerPlaza);

  // Graceful curved side colonnade pergolas + warm stone lanterns
  const lanternBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe29a });
  for (const side of [-1, 1]) {
    const startA = side < 0 ? -Math.PI * 0.78 : Math.PI * 0.28;
    const endA = side < 0 ? -Math.PI * 0.28 : Math.PI * 0.78;
    const arcPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const a = THREE.MathUtils.lerp(startA, endA, i / 6);
      const x = Math.sin(a) * 10.6;
      const z = Math.cos(a) * 10.6;
      arcPts.push(new THREE.Vector3(x, 4.2, z));

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 12), travertineMat);
      col.position.set(x, 2.1, z);
      col.castShadow = true;
      group.add(col);

      // Warm Japanese/Mediterranean stone lantern beside alternate columns
      if (i % 2 === 0) {
        const lx = Math.sin(a) * 9.5;
        const lz = Math.cos(a) * 9.5;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.85, 8), travertineMat);
        base.position.set(lx, 0.52, lz);
        group.add(base);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lanternBulbMat);
        bulb.position.set(lx, 1.06, lz);
        group.add(bulb);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.2, 6), travertineMat);
        cap.position.set(lx, 1.28, lz);
        group.add(cap);
      }
    }
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 22, 0.2, 8, false),
        cedarMat
      )
    );
  }

  // Stepped white marble altar platform
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.34, 32), travertineMat);
  step1.position.set(0, 0.24, -3.6);
  step1.receiveShadow = true;
  group.add(step1);

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.45, 0.36, 32), travertineMat);
  step2.position.set(0, 0.58, -3.6);
  step2.receiveShadow = true;
  group.add(step2);

  // Swappable High-Resolution Sacred Monument Shrine
  const statue = buildSacredStatue(textures, {
    centerpieceId: 'sacred_heart',
    pedestalColor: 0x998e84,
    haloColor: 0xffd784,
    scale: 1.32,
    glowOpacity: 0.38,
    maxAnisotropy,
  });
  statue.group.position.set(0, 0.76, -3.6);
  group.add(statue.group);

  // Volumetric Golden Sunset Sunbeams
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xffbf6b,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(3.6 + i * 1.1, 30, 16, 1, true), rayMat);
    ray.position.set(-7.5 + i * 3.8, 8.2, -10.0);
    ray.rotation.set(0.4, 0.12, -0.48);
    group.add(ray);
  }

  // Endless Sea of 28 Drifting Pastel Sunset Clouds below & around the peak
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xf4cab8,
    emissive: 0x7a3832,
    emissiveIntensity: 0.32,
    roughness: 0.94,
    flatShading: true,
    transparent: true,
    opacity: 0.86,
  });
  const clouds: { mesh: THREE.Group; speed: number; baseY: number; phase: number }[] = [];
  const puffGeo = new THREE.IcosahedronGeometry(1.0, 1);
  for (let i = 0; i < 28; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set((p - (puffs - 1) / 2) * 2.1, (p % 2) * 0.45, (Math.random() - 0.5) * 0.8);
      const s = 1.8 + Math.random() * 1.6;
      puff.scale.set(s * 1.5, s * 0.48, s * 0.95);
      cloud.add(puff);
    }
    const angle = (i / 28) * Math.PI * 2;
    const dist = 22 + (i % 5) * 11;
    const y = -7.5 + (i % 6) * 2.1;
    cloud.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist - 10);
    group.add(cloud);
    clouds.push({ mesh: cloud, speed: 0.25 + (i % 4) * 0.11, baseY: y, phase: i * 1.3 });
  }

  // Drifting golden-rose wind blossom particles
  const pCount = 280;
  const pPos = new Float32Array(pCount * 3);
  const pSeed = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 36;
    pPos[i * 3 + 1] = Math.random() * 12;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    pSeed[i] = Math.random();
  }
  const windGeo = new THREE.BufferGeometry();
  windGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  windGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
  const windMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aSeed;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        vec3 pos = position;
        pos.x = mod(pos.x + uTime * (0.45 + aSeed * 0.45) + 18.0, 36.0) - 18.0;
        pos.y += sin(uTime * 0.65 + aSeed * 15.0) * 0.55;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (18.0 + aSeed * 18.0) * uPixelRatio / max(1.0, -mv.z);
        vAlpha = 0.35 + 0.55 * sin(uTime * 1.4 + aSeed * 22.0);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vSeed;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        vec3 col = mix(vec3(1.0, 0.86, 0.56), vec3(1.0, 0.72, 0.78), step(0.55, vSeed));
        gl_FragColor = vec4(col, glow * vAlpha * 0.82);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const windPoints = new THREE.Points(windGeo, windMat);
  windPoints.frustumCulled = false;
  group.add(windPoints);

  // Lighting Rig
  group.add(new THREE.HemisphereLight(0xa38cc9, 0x452c22, 0.95));
  const sunsetKey = new THREE.DirectionalLight(0xffaf5e, 2.35);
  sunsetKey.position.set(-14, 11, -18);
  sunsetKey.castShadow = true;
  sunsetKey.shadow.mapSize.set(1024, 1024);
  sunsetKey.shadow.camera.left = -16;
  sunsetKey.shadow.camera.right = 16;
  sunsetKey.shadow.camera.top = 16;
  sunsetKey.shadow.camera.bottom = -16;
  sunsetKey.shadow.bias = -0.0005;
  sunsetKey.shadow.normalBias = 0.025;
  group.add(sunsetKey);

  const frontFill = new THREE.DirectionalLight(0xf2bfa0, 0.92);
  frontFill.position.set(8, 8, 14);
  group.add(frontFill);

  const candleSlots: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = THREE.MathUtils.lerp(-0.72, 0.72, i / 23);
    const r = 4.6 + (i % 2) * 0.45;
    candleSlots.push(new THREE.Vector3(Math.sin(a) * r, 0.14, Math.cos(a) * r - 3.6));
  }

  return {
    id: 'rio',
    group,
    fog: new THREE.FogExp2(0x322130, 0.0115),
    backgroundColor: new THREE.Color(0x322130),
    exposure: 1.12,
    cameraPosition: new THREE.Vector3(1.2, 4.4, 14.0),
    cameraTarget: new THREE.Vector3(0, 3.6, -3.5),
    candleSlots,
    avatarSlots: createArcAvatarSlots(-3.6, new THREE.Vector3(0, 2.4, -3.6), 0.14, 6.8, 8.8),
    walkBounds: {
      minX: -8.6,
      maxX: 8.6,
      minZ: 1.8,
      maxZ: 9.8,
      floorY: 0.14,
      altarLookAt: new THREE.Vector3(0, 2.4, -3.6),
    },
    setCenterpiece: (cid) => statue.setCenterpiece(cid),
    setLightingMood: (mood) => {
      const m = LIGHTING_MOODS.find((x) => x.id === mood) ?? LIGHTING_MOODS[1];
      statue.setAccentTint(m.tintHex);
      sunsetKey.color.setHex(m.tintHex);
    },
    update: (elapsed: number, delta: number) => {
      poolUniforms.uTime.value = elapsed;
      windMat.uniforms.uTime.value = elapsed;
      statue.update(elapsed);
      for (const c of clouds) {
        c.mesh.position.x += c.speed * delta;
        if (c.mesh.position.x > 65) c.mesh.position.x = -65;
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.25 + c.phase) * 0.28;
      }
      rayMat.opacity = 0.048 + Math.sin(elapsed * 0.55) * 0.014;
    },
  };
}

/* ============================================================================
 * 3. VÒM KÍNH ÁNH SÁNG · THÁNH ĐƯỜNG HOÀNG HÔN (Cathedral of Aurora Glass)
 *    Colossal, wide, serene Gothic sanctuary (11.2m nave, 15m vault!), mirror
 *    marble floor, massive 10m stained-glass Rose Window, volumetric colored
 *    light shafts, hanging gilded candle halo chandeliers & quiet outer pews.
 * ============================================================================ */
export function buildNotreDameSanctuary(
  textures: ProceduralTexturePack,
  maxAnisotropy = 8,
  isMobile = false
): SanctuaryInstance {
  const group = new THREE.Group();

  // Polished dark mirror-veined marble floor (54m x 68m!)
  const marbleFloorMat = new THREE.MeshPhysicalMaterial({
    map: textures.marbleAlbedo,
    roughness: 0.2,
    metalness: 0.12,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(54, 68), marbleFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0x625953,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.036,
    roughness: 0.76,
    metalness: 0.05,
  });
  const goldBrassMat = new THREE.MeshStandardMaterial({
    color: 0xe8bc62,
    emissive: 0x8f5d16,
    emissiveIntensity: 0.38,
    roughness: 0.22,
    metalness: 0.92,
  });
  const oakMat = new THREE.MeshStandardMaterial({
    color: 0x563520,
    map: textures.woodAlbedo,
    roughness: 0.65,
  });

  // Grand marble altar dais
  const altarBase = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 6.2), limestoneMat);
  altarBase.position.set(0, 0.15, -4.4);
  altarBase.receiveShadow = true;
  group.add(altarBase);

  const altarTable = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.02, 1.05), limestoneMat);
  altarTable.position.set(0, 0.81, -2.0);
  altarTable.castShadow = true;
  group.add(altarTable);

  const altarTrim = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.08, 1.12), goldBrassMat);
  altarTrim.position.set(0, 1.32, -2.0);
  group.add(altarTrim);

  // 6 Wide Soaring Gothic Vaulted Bays (span 11.0m, vault height 15.2m!)
  const chandeliers: { mesh: THREE.Object3D; phase: number }[] = [];
  const buildCathedralBay = (zPos: number, idx: number) => {
    const bay = new THREE.Group();
    bay.position.z = zPos;
    const span = 10.8;
    const colH = 9.4;

    for (const side of [-1, 1]) {
      const x = side * span;
      const mainPier = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, colH, 16), limestoneMat);
      mainPier.position.set(x, colH / 2, 0);
      mainPier.castShadow = true;
      bay.add(mainPier);

      for (let k = 0; k < 4; k++) {
        const ka = (k / 4) * Math.PI * 2;
        const mini = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, colH, 10), limestoneMat);
        mini.position.set(x + Math.cos(ka) * 0.54, colH / 2, Math.sin(ka) * 0.54);
        bay.add(mini);
      }

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.72, 1.7), limestoneMat);
      plinth.position.set(x, 0.36, 0);
      bay.add(plinth);

      // Luminous side aisle stained-glass lancet windows
      const lancet = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 6.2),
        new THREE.MeshBasicMaterial({
          map: textures.roseWindowAlbedo,
          color: side < 0 ? 0xa5b4fc : 0xfcd34d,
          transparent: true,
          opacity: 0.58,
        })
      );
      lancet.position.set(side * (span + 2.4), 5.6, 0);
      lancet.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      bay.add(lancet);
    }

    // Soaring pointed Gothic vault ribs
    const leftVault = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-span, colH, 0),
      new THREE.Vector3(-span * 0.68, colH + 3.4, 0),
      new THREE.Vector3(-span * 0.22, colH + 5.2, 0),
      new THREE.Vector3(0, colH + 5.9, 0),
    ]);
    const rightVault = new THREE.CatmullRomCurve3([
      new THREE.Vector3(span, colH, 0),
      new THREE.Vector3(span * 0.68, colH + 3.4, 0),
      new THREE.Vector3(span * 0.22, colH + 5.2, 0),
      new THREE.Vector3(0, colH + 5.9, 0),
    ]);
    bay.add(new THREE.Mesh(new THREE.TubeGeometry(leftVault, 24, 0.3, 10, false), limestoneMat));
    bay.add(new THREE.Mesh(new THREE.TubeGeometry(rightVault, 24, 0.3, 10, false), limestoneMat));

    // Suspended Gilded Halo Chandelier hanging down the grand nave
    if (idx >= 1 && idx <= 3) {
      const ch = new THREE.Group();
      ch.position.set(0, colH + 5.6, 0);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 8.2, 6), goldBrassMat);
      chain.position.y = -4.1;
      ch.add(chain);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 10, 36), goldBrassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -8.2;
      ch.add(ring);

      for (let c = 0; c < 12; c++) {
        const ca = (c / 12) * Math.PI * 2;
        const glow = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffd584 })
        );
        glow.position.set(Math.sin(ca) * 2.1, -8.02, Math.cos(ca) * 2.1);
        ch.add(glow);
      }
      bay.add(ch);
      chandeliers.push({ mesh: ch, phase: idx * 1.7 });
    }

    return bay;
  };

  [12.5, 6.5, 0.5, -5.5, -11.5, -17.5].forEach((z, idx) => group.add(buildCathedralBay(z, idx)));

  // Outer aisle oak pews (leaving a massive 14m wide central open floor!)
  for (const side of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      const pew = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.88, 0.65), oakMat);
      pew.position.set(side * 8.2, 0.44, 1.5 + row * 2.7);
      pew.castShadow = true;
      group.add(pew);
    }
  }

  // Grand Apse Wall + Colossal 10m Stained-Glass Rose Window
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(28, 22, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x242029, map: textures.stoneAlbedo, roughness: 0.9 })
  );
  backWall.position.set(0, 10.5, -18.5);
  group.add(backWall);

  const roseWindow = new THREE.Mesh(
    new THREE.CircleGeometry(5.1, 56),
    new THREE.MeshBasicMaterial({ map: textures.roseWindowAlbedo, color: 0xffffff })
  );
  roseWindow.position.set(0, 9.6, -18.0);
  group.add(roseWindow);

  const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(5.18, 0.34, 12, 56), limestoneMat);
  roseFrame.position.set(0, 9.6, -17.98);
  group.add(roseFrame);

  const roseHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0x8b5cf6,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const roseHalo = new THREE.Sprite(roseHaloMat);
  roseHalo.position.set(0, 9.6, -17.5);
  roseHalo.scale.set(16.5, 16.5, 1);
  group.add(roseHalo);

  // Diagonal volumetric stained-glass aurora sunbeams descending into the wide nave
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xa78bfa,
    transparent: true,
    opacity: 0.048,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 3; i++) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(3.8 + i * 0.9, 26, 16, 1, true), beamMat);
    beam.position.set(-4.5 + i * 4.5, 7.5, -9.5 + i * 2.2);
    beam.rotation.set(0.45, 0, -0.22 + i * 0.22);
    group.add(beam);
  }

  // Swappable High-Resolution Sacred Shrine (Defaults to Virgin Mary)
  const statue = buildSacredStatue(textures, {
    centerpieceId: 'virgin_mary',
    pedestalColor: 0x625953,
    haloColor: 0x93c5fd,
    scale: 1.28,
    glowOpacity: 0.44,
    maxAnisotropy,
  });
  statue.group.position.set(0, 0.3, -5.0);
  group.add(statue.group);

  // 42 Tall Brass Cathedral Candelabra Candles
  const candlePts: { x: number; y: number; z: number; h: number }[] = [];
  for (let i = 0; i < 6; i++) {
    candlePts.push({ x: -1.25 + i * 0.5, y: 1.36, z: -2.0, h: 0.45 + (i === 2 || i === 3 ? 0.16 : 0) });
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      for (let j = 0; j < 6; j++) {
        candlePts.push({
          x: side * (3.6 + j * 0.42),
          y: 0.3 + row * 0.26,
          z: -2.4 - row * 0.72,
          h: 0.52 + Math.random() * 0.34,
        });
      }
    }
  }
  const cCount = candlePts.length;
  const cWax = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.045, 0.052, 1.0, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfff6e5,
      emissive: 0xb45309,
      emissiveIntensity: 0.22,
      roughness: 0.48,
    }),
    cCount
  );
  const fGeo = createTeardropGeometry();
  const fPhases = new Float32Array(cCount);
  for (let i = 0; i < cCount; i++) fPhases[i] = Math.random();
  fGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(fPhases, 1));
  const fMat = createFlameShaderMaterial();
  const cFlames = new THREE.InstancedMesh(fGeo, fMat, cCount);
  const dummy = new THREE.Object3D();
  candlePts.forEach((c, i) => {
    dummy.position.set(c.x, c.y + c.h * 0.5, c.z);
    dummy.scale.set(1, c.h, 1);
    dummy.updateMatrix();
    cWax.setMatrixAt(i, dummy.matrix);
    dummy.position.set(c.x, c.y + c.h + 0.055, c.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cFlames.setMatrixAt(i, dummy.matrix);
  });
  cWax.computeBoundingSphere();
  cFlames.computeBoundingSphere();
  group.add(cWax, cFlames);

  // Ascending Gold & Sapphire Cathedral Light Motes
  const moteCount = 280;
  const mPos = new Float32Array(moteCount * 3);
  const mSeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    mPos[i * 3] = (Math.random() - 0.5) * 22;
    mPos[i * 3 + 1] = Math.random() * 14;
    mPos[i * 3 + 2] = (Math.random() - 0.5) * 24 - 3;
    mSeed[i] = Math.random();
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  mGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 1));
  const mMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aSeed;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        vec3 pos = position;
        pos.y = mod(pos.y + uTime * (0.12 + aSeed * 0.14), 14.5);
        pos.x += sin(uTime * 0.32 + aSeed * 16.0) * 0.42;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (18.0 + aSeed * 18.0) * uPixelRatio / max(1.0, -mv.z);
        vAlpha = smoothstep(0.0, 1.8, pos.y) * (1.0 - smoothstep(11.5, 14.5, pos.y)) * 0.8;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vSeed;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        vec3 col = mix(vec3(1.0, 0.84, 0.45), vec3(0.66, 0.78, 1.0), step(0.55, vSeed));
        gl_FragColor = vec4(col, glow * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(mGeo, mMat);
  motes.frustumCulled = false;
  group.add(motes);

  // Cathedral Lighting Rig
  group.add(new THREE.HemisphereLight(0x7d80cc, 0x2c1e16, 0.88));
  const keyLight = new THREE.DirectionalLight(0xffe1b0, 1.55);
  keyLight.position.set(4, 14, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -16;
  keyLight.shadow.camera.right = 16;
  keyLight.shadow.camera.top = 16;
  keyLight.shadow.camera.bottom = -16;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  group.add(keyLight);

  const roseLight = new THREE.PointLight(0x9b7ff8, 9.0, 32, 1.4);
  roseLight.position.set(0, 9.6, -15.2);
  group.add(roseLight);

  const altarCandleLight = new THREE.PointLight(0xffa43c, 7.2, 24, 1.5);
  altarCandleLight.position.set(0, 2.4, -0.5);
  group.add(altarCandleLight);

  const candleSlots: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    candleSlots.push(new THREE.Vector3(side * (2.6 + (row % 3) * 0.6), 0.3, -1.6 + row * 0.55));
  }

  return {
    id: 'notredame',
    group,
    fog: new THREE.FogExp2(0x110e1c, 0.017),
    backgroundColor: new THREE.Color(0x110e1c),
    exposure: 1.15,
    cameraPosition: new THREE.Vector3(0, 4.3, 13.8),
    cameraTarget: new THREE.Vector3(0, 3.8, -5.0),
    candleSlots,
    avatarSlots: createArcAvatarSlots(-4.4, new THREE.Vector3(0, 2.3, -5.0), 0.0, 7.2, 9.4),
    walkBounds: {
      minX: -6.4,
      maxX: 6.4,
      minZ: 1.4,
      maxZ: 12.2,
      floorY: 0.0,
      altarLookAt: new THREE.Vector3(0, 2.3, -5.0),
    },
    setCenterpiece: (cid) => statue.setCenterpiece(cid),
    setLightingMood: (mood) => {
      const m = LIGHTING_MOODS.find((x) => x.id === mood) ?? LIGHTING_MOODS[2];
      statue.setAccentTint(m.tintHex);
      roseLight.color.setHex(m.tintHex);
    },
    update: (elapsed: number) => {
      fMat.uniforms.uTime.value = elapsed;
      mMat.uniforms.uTime.value = elapsed;
      statue.update(elapsed);
      altarCandleLight.intensity = 6.9 + Math.sin(elapsed * 5.2) * 0.45;
      roseLight.intensity = 8.6 + Math.sin(elapsed * 0.9) * 0.7;
      roseHaloMat.opacity = 0.34 + Math.sin(elapsed * 0.9) * 0.06;
      beamMat.opacity = 0.044 + Math.sin(elapsed * 0.7) * 0.01;
      for (const ch of chandeliers) {
        ch.mesh.rotation.y = elapsed * 0.04;
        ch.mesh.rotation.z = Math.sin(elapsed * 0.55 + ch.phase) * 0.018;
      }
    },
  };
}

/* ============================================================================
 * 4. HỒ NGUYỆT ẢNH · VƯỜN ĐOM ĐÓM ĐÊM (Moonlight Lake & Firefly Garden)
 *    Ultra-chill Studio Ghibli nocturnal alpine lake (radius 95m!), luminous
 *    full moon & starry Milky Way dome, floating white-stone & cedar island
 *    terrace (radius 11.5m!), curved wooden lantern bridges, drifting glowing
 *    lotus lanterns on the water, pine silhouettes & 320+ soft fireflies!
 * ============================================================================ */
export function buildAssisiSanctuary(
  textures: ProceduralTexturePack,
  maxAnisotropy = 8,
  isMobile = false
): SanctuaryInstance {
  const group = new THREE.Group();

  // Deep Starry Night Sky Dome with soft Milky Way tint
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.1, 1.0);
        vec3 zenith = vec3(0.02, 0.04, 0.11);
        vec3 mid = vec3(0.05, 0.10, 0.21);
        vec3 horizon = vec3(0.11, 0.18, 0.28);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.35, h));
        col = mix(col, zenith, smoothstep(0.35, 0.85, h));
        // Subtle diagonal Milky Way glow band
        float band = exp(-pow((d.x * 0.65 - d.y * 0.55 + 0.18) * 3.4, 2.0));
        col += vec3(0.08, 0.12, 0.22) * band * smoothstep(0.0, 0.25, h);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(130, 32, 24), skyMat));

  // Large Luminous Moon reflecting across the lake
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 28, 28),
    new THREE.MeshBasicMaterial({ color: 0xf4f8ff })
  );
  moon.position.set(14, 24, -74);
  group.add(moon);

  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xbdd7ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  moonHalo.position.copy(moon.position);
  moonHalo.scale.set(28, 28, 1);
  group.add(moonHalo);

  // 700 Crisp Night Stars
  const starCount = 700;
  const sPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.08 + Math.random() * 0.9);
    const r = 112;
    sPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    sPos[i * 3 + 1] = r * Math.cos(phi);
    sPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  group.add(
    new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({ color: 0xe6f0ff, size: 0.52, transparent: true, opacity: 0.88 })
    )
  );

  // Vast Shimmering Moonlit Alpine Lake (radius 95m!)
  const waterUniforms = { uTime: { value: 0 } };
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1f33,
    roughness: 0.1,
    metalness: 0.34,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float dist = length(position.xz);
        transformed.y += sin(dist * 0.65 - uTime * 1.2) * 0.045 + cos(position.x * 0.35 + uTime * 0.8) * 0.03;
        `
      );
  };
  const lakeGeo = new THREE.CircleGeometry(95, 72);
  lakeGeo.rotateX(-Math.PI / 2);
  const lake = new THREE.Mesh(lakeGeo, waterMat);
  lake.position.y = -0.08;
  lake.receiveShadow = true;
  group.add(lake);

  // Distant misty lakeside mountains & pine shoreline
  const shoreMat = new THREE.MeshStandardMaterial({
    color: 0x111b2a,
    roughness: 0.94,
    flatShading: true,
  });
  [
    { x: -46, z: -48, r: 26, h: 17 },
    { x: -12, z: -60, r: 30, h: 19 },
    { x: 24, z: -56, r: 28, h: 16 },
    { x: 52, z: -40, r: 25, h: 15 },
    { x: -58, z: -12, r: 24, h: 13 },
    { x: 58, z: -12, r: 24, h: 13 },
  ].forEach((m) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(m.r, m.h, 9), shoreMat);
    hill.position.set(m.x, m.h * 0.42 - 0.8, m.z);
    group.add(hill);
  });

  // Spacious Floating Stone & Cedar Island Sanctuary (radius 11.2m!)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x767f8c,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.025,
    roughness: 0.72,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x67432a,
    map: textures.woodAlbedo,
    roughness: 0.64,
  });

  const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 12.2, 0.32, 56), stoneMat);
  islandBase.position.set(0, 0.02, 1.0);
  islandBase.receiveShadow = true;
  group.add(islandBase);

  // Warm circular wooden promenade ring around the island edge
  const deckRing = new THREE.Mesh(new THREE.RingGeometry(9.6, 11.2, 56), cedarMat);
  deckRing.rotation.x = -Math.PI / 2;
  deckRing.position.set(0, 0.19, 1.0);
  deckRing.receiveShadow = true;
  group.add(deckRing);

  // Curved wooden lantern bridges extending gracefully out over the moonlit lake
  for (const side of [-1, 1]) {
    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 10.6, 0.22, 1.0),
      new THREE.Vector3(side * 16.5, 0.95, -0.8),
      new THREE.Vector3(side * 23.0, 0.25, -4.5),
    ]);
    for (let s = 0; s <= 16; s++) {
      const p = bridgeCurve.getPoint(s / 16);
      const t = bridgeCurve.getTangent(s / 16);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.65), cedarMat);
      plank.position.copy(p);
      plank.rotation.y = Math.atan2(t.x, t.z);
      group.add(plank);
    }
  }

  // Garden stone lanterns (Toro) encircling the floating island
  const warmBulbMat = new THREE.MeshBasicMaterial({ color: 0xffd584 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.16;
    const lx = Math.sin(a) * 10.2;
    const lz = Math.cos(a) * 10.2 + 1.0;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.05, 8), stoneMat);
    post.position.set(lx, 0.7, lz);
    group.add(post);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), warmBulbMat);
    lantern.position.set(lx, 1.36, lz);
    group.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.22, 4), stoneMat);
    cap.position.set(lx, 1.62, lz);
    cap.rotation.y = Math.PI / 4;
    group.add(cap);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(lx, 1.36, lz);
    halo.scale.set(1.6, 1.6, 1);
    group.add(halo);
  }

  // Elevated lotus altar platform
  const shrineDais = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 0.28, 32), stoneMat);
  shrineDais.position.set(0, 0.32, -3.4);
  shrineDais.receiveShadow = true;
  group.add(shrineDais);

  // Swappable High-Resolution Sacred Shrine (Defaults to Taize Cross Icon)
  const statue = buildSacredStatue(textures, {
    centerpieceId: 'taize_cross',
    pedestalColor: 0x626c7d,
    haloColor: 0x93c5fd,
    scale: 1.24,
    glowOpacity: 0.44,
    maxAnisotropy,
  });
  statue.group.position.set(0, 0.46, -3.4);
  group.add(statue.group);

  // 24 Floating Glowing Lotus Lanterns drifting peacefully on the moonlit lake!
  const lotuses: { mesh: THREE.Group; baseAngle: number; radius: number; speed: number; phase: number }[] = [];
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xfde2e4,
    emissive: 0x9a4d62,
    emissiveIntensity: 0.35,
    roughness: 0.6,
  });
  for (let i = 0; i < 24; i++) {
    const lotus = new THREE.Group();
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.8 })
    );
    lotus.add(pad);
    const blossom = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 6), petalMat);
    blossom.rotation.x = Math.PI;
    blossom.position.y = 0.08;
    lotus.add(blossom);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), warmBulbMat);
    core.position.y = 0.15;
    lotus.add(core);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.position.y = 0.18;
    glow.scale.set(1.25, 1.25, 1);
    lotus.add(glow);

    const baseAngle = (i / 24) * Math.PI * 2;
    const radius = 14.0 + (i % 4) * 3.8;
    lotus.position.set(Math.cos(baseAngle) * radius, -0.02, Math.sin(baseAngle) * radius + 1.0);
    group.add(lotus);
    lotuses.push({ mesh: lotus, baseAngle, radius, speed: 0.015 + (i % 3) * 0.008, phase: i * 1.1 });
  }

  // Distant pine trees along the outer lake islands
  addPineGroveRing(group, 28, 52, 54, -0.1, 0.48, true);

  // 340 Magical Gold & Mint-Aqua Nocturnal Fireflies!
  const ffCount = 340;
  const ffPos = new Float32Array(ffCount * 3);
  const ffSeed = new Float32Array(ffCount);
  for (let i = 0; i < ffCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 3.5 + Math.random() * 24;
    ffPos[i * 3] = Math.cos(a) * r;
    ffPos[i * 3 + 1] = 0.4 + Math.random() * 7.5;
    ffPos[i * 3 + 2] = Math.sin(a) * r;
    ffSeed[i] = Math.random();
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('aSeed', new THREE.BufferAttribute(ffSeed, 1));
  const ffMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aSeed;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        vec3 p = position;
        p.x += sin(uTime * (0.42 + aSeed * 0.38) + aSeed * 22.0) * 0.72;
        p.y += cos(uTime * (0.58 + aSeed * 0.35) + aSeed * 16.0) * 0.48;
        p.z += sin(uTime * 0.35 + aSeed * 19.0) * 0.62;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (22.0 + aSeed * 20.0) * uPixelRatio / max(1.0, -mv.z);
        vAlpha = 0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * (1.8 + aSeed * 1.6) + aSeed * 28.0));
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vSeed;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        vec3 col = mix(vec3(1.0, 0.85, 0.42), vec3(0.55, 0.96, 0.88), step(0.52, vSeed));
        gl_FragColor = vec4(col, glow * vAlpha * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  group.add(fireflies);

  // Serene Moonlight + Warm Island Lantern Lighting Rig
  group.add(new THREE.HemisphereLight(0x88b0e8, 0x16202e, 0.88));
  const moonKey = new THREE.DirectionalLight(0xc8deff, 1.75);
  moonKey.position.set(12, 18, -22);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(1024, 1024);
  moonKey.shadow.camera.left = -16;
  moonKey.shadow.camera.right = 16;
  moonKey.shadow.camera.top = 16;
  moonKey.shadow.camera.bottom = -16;
  moonKey.shadow.bias = -0.0005;
  moonKey.shadow.normalBias = 0.025;
  group.add(moonKey);

  const warmPoolAccent = new THREE.PointLight(0xffb454, 5.2, 22, 1.5);
  warmPoolAccent.position.set(0, 2.6, 2.2);
  group.add(warmPoolAccent);

  const candleSlots: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = THREE.MathUtils.lerp(-0.7, 0.7, i / 23);
    const r = 4.4 + (i % 2) * 0.45;
    candleSlots.push(new THREE.Vector3(Math.sin(a) * r, 0.18, Math.cos(a) * r - 3.4));
  }

  return {
    id: 'assisi',
    group,
    fog: new THREE.FogExp2(0x0b1424, 0.013),
    backgroundColor: new THREE.Color(0x0b1424),
    exposure: 1.14,
    cameraPosition: new THREE.Vector3(0, 4.2, 13.8),
    cameraTarget: new THREE.Vector3(0, 3.2, -3.4),
    candleSlots,
    avatarSlots: createArcAvatarSlots(-3.4, new THREE.Vector3(0, 2.2, -3.4), 0.18, 6.8, 8.8),
    walkBounds: {
      minX: -8.2,
      maxX: 8.2,
      minZ: 1.8,
      maxZ: 9.8,
      floorY: 0.18,
      altarLookAt: new THREE.Vector3(0, 2.2, -3.4),
    },
    setCenterpiece: (cid) => statue.setCenterpiece(cid),
    setLightingMood: (mood) => {
      const m = LIGHTING_MOODS.find((x) => x.id === mood) ?? LIGHTING_MOODS[3];
      statue.setAccentTint(m.tintHex);
      moonKey.color.setHex(m.tintHex);
    },
    update: (elapsed: number) => {
      waterUniforms.uTime.value = elapsed;
      ffMat.uniforms.uTime.value = elapsed;
      statue.update(elapsed);
      for (const l of lotuses) {
        const a = l.baseAngle + elapsed * l.speed;
        l.mesh.position.x = Math.cos(a) * l.radius;
        l.mesh.position.z = Math.sin(a) * l.radius + 1.0;
        l.mesh.position.y = -0.02 + Math.sin(elapsed * 1.4 + l.phase) * 0.035;
      }
      warmPoolAccent.intensity = 4.9 + Math.sin(elapsed * 3.1) * 0.35;
    },
  };
}
