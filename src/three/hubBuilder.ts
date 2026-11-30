import * as THREE from 'three';
import type { HubPortalId } from '../data/prayers';
import {
  buildChristmasWreath,
  buildFestiveGarlandSwag,
  buildHubChristmasDecor,
} from './christmasDecor';
import { buildReferenceChurchExterior } from './churchExteriorBuilder';
import { createDayNightState, updateDayNightState } from './dayNightCycle';
import {
  buildChillGardenProps,
  buildCourtyardPets,
  buildGardenStoneBenches,
  buildKoiPondAndRockery,
  HUB_POND_CONFIG,
} from './hubPetsAndPond';
import {
  buildLaVangShrine,
  LA_VANG_POS,
  type BoxObstacle,
  type HubStoneSeat,
} from './laVangShrine';
import {
  buildLuaMachZone,
  LUA_MACH_POS,
  type LuaMachNearbyArea,
} from './luaMachZone';
import type { ProceduralTexturePack } from './proceduralTextures';

export interface HubCircleObstacle {
  x: number;
  z: number;
  radius: number;
  isPond?: boolean;
}

export interface HubPortalZone {
  id: HubPortalId;
  labelVi: string;
  labelEn: string;
  position: THREE.Vector3;
  triggerRadius: number;
  promptRadius: number;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beaconLight: THREE.PointLight;
  hitTarget: THREE.Mesh;
}

export interface CrossroadsHubInstance {
  group: THREE.Group;
  fog: THREE.FogExp2;
  backgroundColor: THREE.Color;
  exposure: number;
  environmentIntensity: number;
  nightFactor: number;
  spawnPosition: THREE.Vector3;
  spawnYaw: number;
  walkBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    floorY: number;
  };
  obstacles: HubCircleObstacle[];
  boxObstacles: BoxObstacle[];
  getGroundY: (x: number, z: number) => number;
  portals: HubPortalZone[];
  clickablePortals: THREE.Mesh[];
  grottoSeats: HubStoneSeat[];
  clickableGrottoBenches: THREE.Mesh[];
  clickableLaVangCandles: THREE.Mesh[];
  clickableLuaMachTargets: THREE.Mesh[];
  laVangWalkTarget: THREE.Vector3;
  laVangZone: {
    center: THREE.Vector3;
    radius: number;
    statueLookAt: THREE.Vector3;
  };
  luaMachWalkTarget: THREE.Vector3;
  luaMachZone: {
    center: THREE.Vector3;
    radius: number;
  };
  getLuaMachArea: (x: number, z: number) => LuaMachNearbyArea;
  update: (elapsed: number, delta: number, playerPos: THREE.Vector3) => void;
}

function createSignboardSprite(
  titleVi: string,
  subtitleVi: string,
  accentHex: string,
  bgGlowHex: string,
  maxAniso = 4
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 310;
  const ctx = canvas.getContext('2d')!;

  // Soft outer aura behind signboard for crisp legibility against twilight sky
  ctx.shadowColor = bgGlowHex;
  ctx.shadowBlur = 24;
  ctx.fillStyle = 'rgba(13, 10, 9, 0.94)';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(28, 22, 968, 226, 36);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  // Inner refined accent frame
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.24)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(44, 38, 936, 194, 24);
  ctx.stroke();

  // Downward pointer arrow anchoring the board clearly to the building below
  ctx.fillStyle = 'rgba(13, 10, 9, 0.95)';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(478, 246);
  ctx.lineTo(546, 246);
  ctx.lineTo(512, 290);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bold high-contrast primary title
  ctx.fillStyle = '#FFFBEB';
  ctx.font = '800 84px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleVi, 512, 108);

  // Clear bright accent subtitle
  ctx.fillStyle = accentHex;
  ctx.font = '600 36px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(subtitleVi, 512, 186);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.4, 1.62, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/**
 * Builds the atmospheric, playable 3D Game-like Crossroads Hub ("Ngã Rẽ Bình An")
 * with 2 glowing pathways:
 *   Path 1 (Left)  -> Nhà Thờ Cầu Nguyện 1 Mình (Illuminated Stone Chapel)
 *   Path 2 (Right) -> Khu Giải Trí (Cozy Timber Lantern Pavilion)
 */
export function buildCrossroadsHub(
  textures: ProceduralTexturePack,
  maxAniso = 4,
  isMobile = false
): CrossroadsHubInstance {
  const group = new THREE.Group();

  // --- 1. Real-Time Solar & Atmospheric Sky Dome (Sáng · Trưa · Chiều · Tối) ---
  const dayNight = createDayNightState();
  updateDayNightState(dayNight, new Date());

  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: dayNight.zenithColor.clone() },
      uMid: { value: dayNight.midColor.clone() },
      uHorizon: { value: dayNight.horizonColor.clone() },
      uSunGlow: { value: dayNight.sunGlowColor.clone() },
      uSunDir: { value: dayNight.sunDirection.clone() },
      uGlowStrength: { value: dayNight.glowStrength },
      uNightFactor: { value: dayNight.nightFactor },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunDir;
      uniform float uGlowStrength;
      uniform float uNightFactor;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbmClouds(vec2 uv) {
        float v = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += amp * noise2D(uv);
          uv = rot * uv * 2.04 + vec2(3.7, 1.9);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.1, 1.0);

        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.30, h));
        col = mix(col, uZenith, smoothstep(0.30, 0.88, h));

        vec3 glowDir = normalize(uSunDir);
        float sunDot = max(dot(d, glowDir), 0.0);
        float glow = pow(sunDot, 5.0);
        float tightSolar = pow(sunDot, 28.0);
        col += uSunGlow * (glow * uGlowStrength + tightSolar * 0.35 * (1.0 - uNightFactor * 0.85));

        // Drifting volumetric procedural sky clouds above the horizon
        if (d.y > 0.03) {
          vec2 cloudUv = d.xz / (d.y + 0.24) * 1.45;
          vec2 drift = vec2(uTime * 0.0085, uTime * 0.0038);
          float c1 = fbmClouds(cloudUv + drift);
          float c2 = fbmClouds(cloudUv * 1.85 - drift * 0.7 + vec2(4.2, 1.7));
          float cloudDensity = smoothstep(0.47, 0.78, c1 * 0.68 + c2 * 0.32);
          float horizonFade = smoothstep(0.03, 0.24, d.y) * smoothstep(0.98, 0.58, d.y);
          float cloudMask = cloudDensity * horizonFade;

          // Silver-lining & sunset/sunrise warm rim illumination on clouds
          float sunEdge = pow(sunDot, 3.0) * (1.0 - uNightFactor * 0.6);
          vec3 cloudDayBase = mix(vec3(0.95, 0.97, 1.0), uSunGlow * 1.25, 0.25 + sunEdge * 0.55);
          vec3 cloudNightBase = mix(uMid * 1.38, vec3(0.38, 0.44, 0.62), 0.35);
          vec3 cloudCol = mix(cloudDayBase, cloudNightBase, uNightFactor);
          col = mix(col, cloudCol, cloudMask * mix(0.62, 0.32, uNightFactor));
        }

        // Subtle luminous Milky Way / celestial mist band on deep starry nights
        if (uNightFactor > 0.25 && d.y > 0.08) {
          float band = exp(-abs(d.x * 0.62 + d.z * 0.45 - d.y * 0.42 + 0.15) * 4.5);
          float dust = fbmClouds(d.xz * 4.2 + vec2(1.4, 2.8));
          col += vec3(0.18, 0.24, 0.46) * band * dust * uNightFactor * smoothstep(0.08, 0.38, d.y) * 0.48;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(124, 40, 28), skyMat));

  // Real-Time Rising/Setting Sun + Radiant Halo (Sáng / Trưa / Chiều)
  const sunMat = new THREE.MeshBasicMaterial({
    color: 0xfff8dc,
    transparent: true,
    opacity: dayNight.sunOpacity,
  });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(3.8, 24, 24), sunMat);
  sunMesh.position.copy(dayNight.sunPosition);
  group.add(sunMesh);

  const sunHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffdf8a,
    transparent: true,
    opacity: dayNight.sunOpacity * 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunHalo = new THREE.Sprite(sunHaloMat);
  sunHalo.position.copy(dayNight.sunPosition);
  sunHalo.scale.set(30, 30, 1);
  group.add(sunHalo);

  // Real-Time Glowing Night Moon + Soft Halo (Buổi tối)
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xfff4d6,
    transparent: true,
    opacity: dayNight.moonOpacity,
  });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 24), moonMat);
  moonMesh.position.copy(dayNight.moonPosition);
  group.add(moonMesh);

  const moonHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xfde68a,
    transparent: true,
    opacity: dayNight.moonOpacity * 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.position.copy(dayNight.moonPosition);
  moonHalo.scale.set(22, 22, 1);
  group.add(moonHalo);

  // Individually twinkling multi-color starfield shader (diamond-white, pale sapphire & warm gold)
  const starCount = isMobile ? 240 : 480;
  const starPos = new Float32Array(starCount * 3);
  const starSeed = new Float32Array(starCount);
  const starSize = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.14 + Math.random() * 0.84);
    const r = 104;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    starSeed[i] = Math.random();
    starSize[i] = 1.4 + Math.pow(Math.random(), 2.2) * 3.2;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: dayNight.starOpacity },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aSeed;
      attribute float aSize;
      varying float vTwinkle;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.5 + 0.5 * sin(uTime * (1.8 + aSeed * 3.4) + aSeed * 62.83);
        vTwinkle = 0.45 + 0.55 * pow(tw, 1.8);
        gl_PointSize = aSize * (0.8 + 0.35 * vTwinkle) * uPixelRatio;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying float vTwinkle;
      varying float vSeed;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        vec3 col = vSeed < 0.33
          ? vec3(1.0, 0.91, 0.72)
          : (vSeed < 0.68 ? vec3(0.95, 0.97, 1.0) : vec3(0.74, 0.87, 1.0));
        gl_FragColor = vec4(col * 1.25, glow * vTwinkle * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // --- 2. Vast Courtyard Meadow Ground (with crisp circular cutout for the recessed Koi Pond!) ---
  const meadowMat = new THREE.MeshStandardMaterial({
    map: textures.meadowAlbedo,
    bumpMap: textures.meadowBump,
    bumpScale: 0.032,
    roughness: 0.9,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(
    new THREE.RingGeometry(HUB_POND_CONFIG.waterRadius - 0.08, 125, isMobile ? 44 : 64, 1),
    meadowMat
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(HUB_POND_CONFIG.centerX, 0, HUB_POND_CONFIG.centerZ);
  ground.receiveShadow = true;
  group.add(ground);

  // Sculpted Organic Multi-Peak Distant Mountain Ridges (replaces low-poly cones with natural misty horizon)
  const hillDayColor = new THREE.Color(0x3b5d4c);
  const hillNightColor = new THREE.Color(0x161d2b);
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x161d2b,
    roughness: 0.94,
    metalness: 0.02,
  });

  const buildOrganicMountain = (radius: number, height: number, seed: number): THREE.BufferGeometry => {
    const geo = new THREE.ConeGeometry(radius, height, isMobile ? 18 : 28, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const hFrac = THREE.MathUtils.clamp((vy + height * 0.5) / height, 0, 1);
      const ang = Math.atan2(vz, vx);
      const ridge =
        Math.sin(ang * 3.0 + seed) * 0.22 +
        Math.cos(ang * 5.0 - seed * 1.7) * 0.12 +
        Math.sin(ang * 7.0 + hFrac * 4.0 + seed) * 0.06;
      const radialMod = 1.0 + ridge * (1.0 - hFrac * 0.45);
      // Softly round the summit peak so it reads as a natural highland hill rather than a sharp spike
      const smoothY = -height * 0.5 + Math.pow(hFrac, 0.86) * height + ridge * height * 0.08 * hFrac;
      pos.setXYZ(i, vx * radialMod, smoothY, vz * radialMod);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const hillConfigs = [
    { x: -56, z: -50, r: 30, h: 19, seed: 1.2 },
    { x: -20, z: -60, r: 34, h: 23, seed: 2.7 },
    { x: 20, z: -58, r: 32, h: 21, seed: 4.1 },
    { x: 54, z: -44, r: 30, h: 18, seed: 5.5 },
    { x: -74, z: -6, r: 28, h: 17, seed: 3.3 },
    { x: 64, z: -10, r: 28, h: 16, seed: 6.2 },
    { x: 0, z: -72, r: 40, h: 26, seed: 0.8 },
  ];
  hillConfigs.forEach((h) => {
    const mesh = new THREE.Mesh(buildOrganicMountain(h.r, h.h, h.seed), hillMat);
    mesh.position.set(h.x, h.h * 0.42 - 0.6, h.z);
    group.add(mesh);
  });

  // GPU-Instanced Wind-Swaying 3D Meadow Grass Tufts & Wildflower Accents (full PBR lighting + smooth breeze!)
  const grassWindUniform = { value: 0 };
  const bladeGeo = new THREE.ConeGeometry(0.055, 0.42, 3, 2);
  bladeGeo.translate(0, 0.21, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4b7d4e,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = grassWindUniform;
    shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        float gx = instanceMatrix[3][0];
        float gz = instanceMatrix[3][2];
      #else
        float gx = 0.0;
        float gz = 0.0;
      #endif
      float tip = clamp(position.y / 0.42, 0.0, 1.0);
      float sway = sin(uWindTime * 2.1 + gx * 0.42 + gz * 0.35) * 0.095
                 + cos(uWindTime * 3.4 + gx * 0.85) * 0.032;
      transformed.x += sway * tip * tip;
      transformed.z += sway * 0.6 * tip * tip;
      `
    );
  };

  const grassCount = isMobile ? 240 : 540;
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  grassMesh.receiveShadow = true;
  const gDummy = new THREE.Object3D();
  const gColor = new THREE.Color();
  let placedGrass = 0;
  let grassSeed = 1337;
  const nextRand = () => {
    grassSeed = (grassSeed * 16807) % 2147483647;
    return (grassSeed - 1) / 2147483646;
  };
  let attempts = 0;
  while (placedGrass < grassCount && attempts < grassCount * 6) {
    attempts++;
    const gx = -32 + nextRand() * 52;
    const gz = -22 + nextRand() * 38;
    // Keep stone plazas, Koi pond, walkways, buildings, and La Vang esplanade 100% clean
    if (Math.hypot(gx - HUB_POND_CONFIG.centerX, gz - HUB_POND_CONFIG.centerZ) < 6.0) continue;
    if (Math.hypot(gx, gz - 7.6) < 5.8) continue;
    if (Math.hypot(gx + 11.6, gz + 7.2) < 9.2) continue;
    if (Math.hypot(gx - 11.6, gz + 7.2) < 7.2) continue;
    if (Math.hypot(gx - (LA_VANG_POS.x + 1.4), gz - (LA_VANG_POS.z + 1.2)) < 9.8) continue;
    if (Math.hypot(gx - LUA_MACH_POS.x, gz - LUA_MACH_POS.z) < 11.2) continue;
    // Avoid curved stone roads roughly connecting (0,5.2) to (±11.4, -6.2), La Vang Promenade & Khu Lúa Mạch Avenue!
    if (Math.abs(Math.abs(gx) - (5.2 - gz) * 0.88) < 2.45 && gz > -7.5 && gz < 6.5) continue;
    if (gx < -6.5 && gx > -20.5 && Math.abs(gz - (-0.4 + ((gx + 7.6) / -11.6) * 4.0)) < 2.35) {
      continue;
    }
    if (gx > 0.5 && gx < 11.5 && gz > 9.5 && gz < 21.0) continue;

    gDummy.position.set(gx, 0, gz);
    gDummy.rotation.set((nextRand() - 0.5) * 0.25, nextRand() * Math.PI * 2, (nextRand() - 0.5) * 0.25);
    const sc = 0.65 + nextRand() * 0.95;
    gDummy.scale.set(sc * (0.9 + nextRand() * 0.4), sc * (0.75 + nextRand() * 0.6), sc);
    gDummy.updateMatrix();
    grassMesh.setMatrixAt(placedGrass, gDummy.matrix);
    // Natural meadow greens with occasional warm sunlit yellow-green tips
    gColor.setHSL(0.27 + nextRand() * 0.11, 0.38 + nextRand() * 0.22, 0.28 + nextRand() * 0.2);
    grassMesh.setColorAt(placedGrass, gColor);
    placedGrass++;
  }
  grassMesh.count = placedGrass;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  group.add(grassMesh);

  // --- 3. Central Stone Compass Crossroads Plaza ---
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleAlbedo,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.036,
    roughnessMap: textures.cobbleRoughness,
    roughness: 0.82,
    metalness: 0.06,
  });
  const warmStoneMat = new THREE.MeshStandardMaterial({
    color: 0x62564a,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.028,
    roughness: 0.76,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x6c4328,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.02,
    roughness: 0.64,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5b95b,
    emissive: 0xd97706,
    emissiveIntensity: 0.46,
    roughness: 0.22,
    metalness: 0.88,
  });

  const centralPlaza = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.0, 0.12, 36), cobbleMat);
  centralPlaza.position.set(0, 0.06, 7.6);
  centralPlaza.receiveShadow = true;
  group.add(centralPlaza);

  const compassRing = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.055, 10, 48), goldMat);
  compassRing.rotation.x = Math.PI / 2;
  compassRing.position.set(0, 0.13, 7.6);
  group.add(compassRing);

  // Serene Koi Pond with Hòn Non Bộ Rockery, Waterfall, Lotus Blossoms & Swimming Koi Fish
  const koiPond = buildKoiPondAndRockery(textures, isMobile);
  group.add(koiPond.group);

  // Autonomous Playful Dogs & Cats roaming peacefully in the open meadows & La Vang lawn
  const courtyardPets = buildCourtyardPets();
  group.add(courtyardPets.group);

  // Cozy Chill Outdoor Garden Nooks (wooden benches outside roads, campfire, Edison lights, flowers)
  const chillGarden = buildChillGardenProps(textures, isMobile);
  group.add(chillGarden.group);

  // Grand 3D Thánh Địa La Vang Shrine (Linh Đài, Historic Ruined Bell Tower, Banyan Tree & 10 Granite Benches)
  const laVangShrine = buildLaVangShrine(textures, maxAniso, isMobile);
  group.add(laVangShrine.group);

  // Grand 3D Khu Lúa Mạch Pavilion across from the Church (Commemorative Trophy Gallery + Beer Voucher Counter)
  const luaMachZone = buildLuaMachZone(textures, maxAniso, isMobile);
  group.add(luaMachZone.group);

  // 4 Additional Scenic Granite Stone Benches overlooking the Koi Pond & Central Courtyard
  const gardenStoneBenches = buildGardenStoneBenches(
    textures,
    laVangShrine.seats.length,
    isMobile
  );
  group.add(gardenStoneBenches.group);

  const allHubStoneSeats: HubStoneSeat[] = [
    ...laVangShrine.seats,
    ...gardenStoneBenches.seats,
  ];
  const allClickableBenches: THREE.Mesh[] = [
    ...laVangShrine.clickableBenches,
    ...gardenStoneBenches.clickableBenches,
  ];

  // Keep the central plaza fork 100% open & unobstructed (all destinations have clear elevated signboards)

  // Dynamic night-responsive outdoor lamp glow halos & warm ground light pools
  const courtyardLampHaloMats: THREE.SpriteMaterial[] = [];
  const courtyardLampHaloSprites: THREE.Sprite[] = [];
  const courtyardGroundPoolMats: THREE.MeshBasicMaterial[] = [];
  const bollardPoolGeo = new THREE.PlaneGeometry(3.5, 3.5);

  // Helper to build a curved flagstone / timber stepping road with low unobstructed stone garden bollards
  const buildCurvedPath = (
    curve: THREE.CatmullRomCurve3,
    isWarmChapel: boolean
  ) => {
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const pt = curve.getPoint(t);
      const tangent = curve.getTangent(t);
      const yaw = Math.atan2(tangent.x, tangent.z);

      const slab = new THREE.Mesh(
        isWarmChapel
          ? new THREE.CylinderGeometry(1.32, 1.4, 0.09, 8)
          : new THREE.BoxGeometry(2.45, 0.09, 0.72),
        isWarmChapel ? cobbleMat : cedarMat
      );
      slab.position.set(pt.x, 0.045, pt.z);
      slab.rotation.y = yaw;
      slab.receiveShadow = true;
      group.add(slab);
    }

    // Low, crisp architectural garden lantern bollards (0.95m tall) so buildings & pond are never blocked
    const lanternMat = new THREE.MeshBasicMaterial({
      color: isWarmChapel ? 0xffd98a : 0xa5f8e3,
    });
    for (let i = 4; i < steps - 2; i += 5) {
      const t = i / steps;
      const pt = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const perp = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      for (const side of [-1, 1]) {
        const px = pt.x + perp.x * side * 2.35;
        const pz = pt.z + perp.z * side * 2.35;
        // Skip any bollard that would encroach on the Central Plaza, Koi Pond, or La Vang Promenade junction
        if (Math.hypot(px, pz - 7.6) < 5.3) continue;
        if (Math.hypot(px - HUB_POND_CONFIG.centerX, pz - HUB_POND_CONFIG.centerZ) < 6.0) continue;
        if (
          isWarmChapel &&
          px < -6.2 &&
          px > -13.5 &&
          Math.abs(pz - (-0.4 + ((px + 7.6) / -11.6) * 4.0)) < 2.8
        ) {
          continue;
        }
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 6), warmStoneMat);
        base.position.set(px, 0.09, pz);
        group.add(base);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.78, 8), cedarMat);
        pole.position.set(px, 0.56, pz);
        pole.castShadow = !isMobile;
        group.add(pole);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), lanternMat);
        bulb.position.set(px, 0.98, pz);
        group.add(bulb);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.12, 6), warmStoneMat);
        cap.position.set(px, 1.12, pz);
        group.add(cap);

        const hMat = new THREE.SpriteMaterial({
          map: textures.glowSprite,
          color: isWarmChapel ? 0xffc857 : 0x7ff5dc,
          transparent: true,
          opacity: 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const halo = new THREE.Sprite(hMat);
        halo.position.set(px, 0.98, pz);
        halo.scale.set(1.25, 1.25, 1);
        group.add(halo);
        courtyardLampHaloMats.push(hMat);
        courtyardLampHaloSprites.push(halo);

        // Soft warm ground light pool cast onto the stone/timber pathway at night
        const pMat = new THREE.MeshBasicMaterial({
          map: textures.glowSprite,
          color: isWarmChapel ? 0xffc45a : 0x7ef2d9,
          transparent: true,
          opacity: 0.15,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const pool = new THREE.Mesh(bollardPoolGeo, pMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(px, 0.055, pz);
        group.add(pool);
        courtyardGroundPoolMats.push(pMat);
      }
    }
  };

  // --- PATH 1 (LEFT): TO PRIVATE SOLO CHAPEL ---
  const leftPathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.4, 0, 5.2),
    new THREE.Vector3(-4.2, 0, 2.0),
    new THREE.Vector3(-8.2, 0, -1.6),
    new THREE.Vector3(-11.4, 0, -6.2),
  ]);
  buildCurvedPath(leftPathCurve, true);

  // --- PATH 2 (RIGHT): TO RECREATION LOUNGE PAVILION ---
  const rightPathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.4, 0, 5.2),
    new THREE.Vector3(4.2, 0, 2.0),
    new THREE.Vector3(8.2, 0, -1.6),
    new THREE.Vector3(11.4, 0, -6.2),
  ]);
  buildCurvedPath(rightPathCurve, false);

  // --- PATH 3 (SOUTHEAST ACROSS FROM CHURCH): GOLDEN PROMENADE TO KHU LÚA MẠCH ---
  const luaMachPathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.2, 0, 11.2),
    new THREE.Vector3(4.5, 0, 13.8),
    new THREE.Vector3(6.4, 0, 16.4),
    new THREE.Vector3(7.4, 0, 18.2),
  ]);
  buildCurvedPath(luaMachPathCurve, true);

  // --- 4. DESTINATION 1 (LEFT): REDESIGNED 3-DOME STORYBOOK CHURCH EXTERIOR (NHÀ THỜ) ---
  const chapelPos = new THREE.Vector3(-11.6, 0, -7.2);
  const chapelExterior = buildReferenceChurchExterior(textures, isMobile);
  const chapelGroup = chapelExterior.group;
  chapelGroup.position.copy(chapelPos);
  chapelGroup.rotation.y = 0.56;
  const chapelLight = chapelExterior.beaconLight;
  group.add(chapelGroup);

  // Crisp NHÀ THỜ signboard elevated cleanly above the tallest central cross (~14.6m)
  const chapelSign = createSignboardSprite(
    'NHÀ THỜ',
    'Cầu nguyện một mình',
    '#FBBF24',
    'rgba(245, 158, 11, 0.48)',
    maxAniso
  );
  chapelSign.position.set(-11.0, 15.85, -6.1);
  group.add(chapelSign);

  // Chapel Portal Trigger Ring & Click Proxy right in front of the curved stone steps
  const chapelPortalPos = new THREE.Vector3(-10.0, 0, -4.85);
  const chapelRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chapelRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.68, 40), chapelRingMat);
  chapelRing.rotation.x = -Math.PI / 2;
  chapelRing.position.set(chapelPortalPos.x, 0.08, chapelPortalPos.z);
  group.add(chapelRing);

  const chapelHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 14.2, 13.5),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  chapelHitProxy.position.set(-13.1, 6.8, -9.4);
  chapelHitProxy.rotation.y = 0.56;
  chapelHitProxy.userData.portalId = 'solo_chapel';
  group.add(chapelHitProxy);

  // --- 5. DESTINATION 2 (RIGHT): COZY TWILIGHT TIMBER RECREATION PAVILION ---
  const recPos = new THREE.Vector3(11.6, 0, -7.2);
  const recGroup = new THREE.Group();
  recGroup.position.copy(recPos);
  recGroup.rotation.y = -0.56;

  // Raised wooden chill deck
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.26, 8), cedarMat);
  deck.position.y = 0.13;
  deck.receiveShadow = true;
  recGroup.add(deck);

  // Open timber gazebo columns + glowing lantern veranda
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 10), cedarMat);
    col.position.set(Math.sin(a) * 3.45, 2.1, Math.cos(a) * 3.45);
    col.castShadow = true;
    recGroup.add(col);
  }

  // Inner cozy glass lounge core with warm amber-teal glow
  const loungeCore = new THREE.Mesh(
    new THREE.CylinderGeometry(2.45, 2.45, 3.2, 8),
    new THREE.MeshStandardMaterial({
      color: 0x2a2320,
      emissive: 0x3b6e68,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    })
  );
  loungeCore.position.y = 1.85;
  recGroup.add(loungeCore);

  // Glowing front doorway of the Recreation Pavilion
  const recDoorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.85),
    new THREE.MeshBasicMaterial({ color: 0x99f6e4 })
  );
  recDoorGlow.position.set(0, 1.65, 2.38);
  recGroup.add(recDoorGlow);

  // Sweeping multi-tiered cozy timber pagoda/pavilion roof
  const recRoofLower = new THREE.Mesh(
    new THREE.ConeGeometry(4.9, 2.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.72 })
  );
  recRoofLower.position.y = 4.85;
  recRoofLower.castShadow = true;
  recGroup.add(recRoofLower);

  const recRoofUpper = new THREE.Mesh(
    new THREE.ConeGeometry(2.4, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: 0x4b352a, roughness: 0.68 })
  );
  recRoofUpper.position.y = 6.2;
  recGroup.add(recRoofUpper);

  // Hanging glowing lanterns under pavilion eaves (with dynamic night glow halos!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lx = Math.sin(a) * 3.85;
    const lz = Math.cos(a) * 3.85;
    const lan = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 10, 10),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfde68a : 0x7ef7e4 })
    );
    lan.position.set(lx, 3.65, lz);
    recGroup.add(lan);

    const hMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: i % 2 === 0 ? 0xffd470 : 0x6ef2dc,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const hSprite = new THREE.Sprite(hMat);
    hSprite.position.set(lx, 3.65, lz);
    hSprite.scale.set(1.5, 1.5, 1);
    recGroup.add(hSprite);
    courtyardLampHaloMats.push(hMat);
    courtyardLampHaloSprites.push(hSprite);
  }

  // Cozy Christmas wreath + twinkling evergreen garlands draped around the Recreation Pavilion eaves
  const recWreath = buildChristmasWreath(0.48);
  recWreath.position.set(0, 3.38, 2.52);
  recGroup.add(recWreath);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const swag = buildFestiveGarlandSwag(2.4, 0.26, 10);
    swag.position.set(Math.sin(a) * 3.55, 3.85, Math.cos(a) * 3.55);
    swag.rotation.y = a;
    recGroup.add(swag);
  }

  const recLight = new THREE.PointLight(0x7ef2df, 6.8, 25, 1.32);
  recLight.position.set(0, 3.0, 3.4);
  recGroup.add(recLight);
  group.add(recGroup);

  // Crisp KHU VUI CHƠI signboard elevated cleanly above the pavilion roof apex — zero overlap!
  const recSign = createSignboardSprite(
    'KHU VUI CHƠI',
    'Sảnh chờ & giải trí',
    '#5EEAD4',
    'rgba(45, 212, 191, 0.48)',
    maxAniso
  );
  recSign.position.set(11.3, 8.35, -6.5);
  group.add(recSign);

  const recPortalPos = new THREE.Vector3(10.1, 0, -5.0);
  const recRingMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const recRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.68, 40), recRingMat);
  recRing.rotation.x = -Math.PI / 2;
  recRing.position.set(recPortalPos.x, 0.08, recPortalPos.z);
  group.add(recRing);

  const recHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 9.2, 8.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  recHitProxy.position.set(10.6, 4.2, -5.8);
  recHitProxy.userData.portalId = 'recreation';
  group.add(recHitProxy);

  // --- 6. Lush Surrounding Twilight Pine Grove (InstancedMesh Multi-Tier Trees) ---
  const treeCoords: { x: number; z: number; s: number }[] = [];
  const pineRings = isMobile ? 48 : 68;
  for (let i = 0; i < pineRings; i++) {
    const angle = (i / pineRings) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
    const dist = 24 + Math.random() * 26;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist - 2;
    // Keep front camera corridor, pilgrimage promenade, extended basilica, Khu Lúa Mạch & Thánh Địa La Vang 100% clear
    if (tz > 12 && Math.abs(tx) < 11) continue;
    if (Math.hypot(tx - LA_VANG_POS.x, tz - LA_VANG_POS.z) < 13.5) continue;
    if (Math.hypot(tx - LUA_MACH_POS.x, tz - LUA_MACH_POS.z) < 14.5) continue;
    if (Math.hypot(tx - -14.8, tz - -12.4) < 9.5) continue;
    if (tx < -9 && tx > -22 && tz > -2 && tz < 6.5) continue;
    if (tx > -1 && tx < 16 && tz > 10 && tz < 25) continue;
    treeCoords.push({ x: tx, z: tz, s: 0.85 + Math.random() * 0.65 });
  }
  // Add scenic pines framing the back pond, far west behind La Vang, and right flank
  [
    { x: -37.5, z: -6.5, s: 1.3 },
    { x: -36.5, z: 10.5, s: 1.2 },
    { x: -24.5, z: -13.2, s: 1.25 },
    { x: 17, z: -2, s: 1.15 },
    { x: 18, z: 6, s: 1.0 },
    { x: -4.5, z: -14.5, s: 1.25 },
    { x: 4.5, z: -14.5, s: 1.2 },
    { x: 0, z: -17, s: 1.4 },
  ].forEach((p) => treeCoords.push(p));

  const tCount = treeCoords.length;
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.26, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x352218, roughness: 0.92 }),
    tCount
  );
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x1c3a2d,
    roughness: 0.88,
    flatShading: true,
  });
  const coneLowInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 3.8, 7), foliageMat, tCount);
  const coneMidInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, 3.2, 7), foliageMat, tCount);
  const coneTopInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.92, 2.5, 7), foliageMat, tCount);

  const dummy = new THREE.Object3D();
  const cTint = new THREE.Color();
  treeCoords.forEach((tr, i) => {
    dummy.position.set(tr.x, 1.2 * tr.s, tr.z);
    dummy.scale.setScalar(tr.s);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tr.x, 3.2 * tr.s, tr.z);
    dummy.updateMatrix();
    coneLowInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tr.x, 5.1 * tr.s, tr.z);
    dummy.updateMatrix();
    coneMidInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tr.x, 6.7 * tr.s, tr.z);
    dummy.updateMatrix();
    coneTopInst.setMatrixAt(i, dummy.matrix);

    cTint.setHSL(0.42 + (Math.random() - 0.5) * 0.05, 0.35, 0.16 + Math.random() * 0.06);
    coneLowInst.setColorAt(i, cTint);
    coneMidInst.setColorAt(i, cTint);
    coneTopInst.setColorAt(i, cTint);
  });
  trunkInst.computeBoundingSphere();
  coneLowInst.computeBoundingSphere();
  coneMidInst.computeBoundingSphere();
  coneTopInst.computeBoundingSphere();
  group.add(trunkInst, coneLowInst, coneMidInst, coneTopInst);

  // --- 6B. Warm Christmas Trees, Gift Boxes & Gentle Winter Snowfall ---
  const hubChristmas = buildHubChristmasDecor(textures, isMobile);
  group.add(hubChristmas.group);

  // --- 7. Magical Drifting Twilight Fireflies across the Courtyard ---
  const ffCount = isMobile ? 110 : 240;
  const ffPos = new Float32Array(ffCount * 3);
  const ffSeed = new Float32Array(ffCount);
  for (let i = 0; i < ffCount; i++) {
    ffPos[i * 3] = (Math.random() - 0.5) * 38;
    ffPos[i * 3 + 1] = 0.5 + Math.random() * 6.5;
    ffPos[i * 3 + 2] = (Math.random() - 0.5) * 30 - 1;
    ffSeed[i] = Math.random();
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('aSeed', new THREE.BufferAttribute(ffSeed, 1));
  const ffMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uNightFactor: { value: dayNight.nightFactor },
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
        p.x += sin(uTime * (0.4 + aSeed * 0.4) + aSeed * 20.0) * 0.65;
        p.y += cos(uTime * (0.55 + aSeed * 0.3) + aSeed * 15.0) * 0.42;
        p.z += sin(uTime * 0.32 + aSeed * 18.0) * 0.55;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (18.0 + aSeed * 18.0) * uPixelRatio / max(1.0, -mv.z);
        vAlpha = 0.28 + 0.72 * (0.5 + 0.5 * sin(uTime * (1.8 + aSeed * 1.6) + aSeed * 30.0));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform float uNightFactor;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        // Subtle 4-point sparkle glint
        float star = exp(-abs(uv.x) * 16.0) * exp(-abs(uv.y) * 5.0)
                   + exp(-abs(uv.y) * 16.0) * exp(-abs(uv.x) * 5.0);
        vec3 dayCol = mix(vec3(1.0, 0.94, 0.72), vec3(1.0, 0.99, 0.92), step(0.5, vSeed));
        vec3 nightCol = mix(vec3(1.0, 0.82, 0.38), vec3(0.55, 0.96, 0.85), step(0.58, vSeed));
        vec3 col = mix(dayCol, nightCol, uNightFactor);
        float strength = mix(0.46, 0.9, uNightFactor);
        gl_FragColor = vec4(col, clamp(glow + star * 0.35, 0.0, 1.0) * vAlpha * strength * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  group.add(fireflies);

  // --- 8. Real-Time Dynamic Solar / Lunar Atmospheric Lighting Rig ---
  const hemiLight = new THREE.HemisphereLight(
    dayNight.hemiSkyColor,
    dayNight.hemiGroundColor,
    dayNight.hemiIntensity
  );
  group.add(hemiLight);

  const solarKey = new THREE.DirectionalLight(dayNight.keyColor, dayNight.keyIntensity);
  solarKey.position.copy(dayNight.keyPosition);
  solarKey.castShadow = !isMobile;
  if (!isMobile) {
    solarKey.shadow.mapSize.set(1024, 1024);
    solarKey.shadow.radius = 3;
    solarKey.shadow.camera.near = 2;
    solarKey.shadow.camera.far = 70;
    solarKey.shadow.camera.left = -28;
    solarKey.shadow.camera.right = 24;
    solarKey.shadow.camera.top = 24;
    solarKey.shadow.camera.bottom = -24;
    solarKey.shadow.bias = -0.0005;
    solarKey.shadow.normalBias = 0.024;
  }
  group.add(solarKey);

  // Warm Courtyard Night Lights (active on both mobile & desktop so evening walkways glow warmly!)
  const plazaLamp = new THREE.PointLight(0xffc266, 0.8 + dayNight.nightFactor * 11.2, 28, 1.28);
  plazaLamp.position.set(0, 3.8, 6.4);
  group.add(plazaLamp);

  const leftPathLamp = new THREE.PointLight(0xffc970, 0.3 + dayNight.nightFactor * 9.0, 22, 1.32);
  leftPathLamp.position.set(-6.4, 2.9, 0.6);
  group.add(leftPathLamp);

  const rightPathLamp = new THREE.PointLight(0xffcf82, 0.3 + dayNight.nightFactor * 9.0, 22, 1.32);
  rightPathLamp.position.set(6.4, 2.9, 0.6);
  group.add(rightPathLamp);

  const portals: HubPortalZone[] = [
    {
      id: 'solo_chapel',
      labelVi: 'Nhà Thờ Cầu Nguyện 1 Mình',
      labelEn: 'Private Solo Chapel',
      position: chapelPortalPos,
      triggerRadius: 2.05,
      promptRadius: 4.4,
      ringMesh: chapelRing,
      ringMat: chapelRingMat,
      beaconLight: chapelLight,
      hitTarget: chapelHitProxy,
    },
    {
      id: 'recreation',
      labelVi: 'Khu Giải Trí & Sảnh Chờ',
      labelEn: 'Recreation & Waiting Lounge',
      position: recPortalPos,
      triggerRadius: 2.05,
      promptRadius: 4.4,
      ringMesh: recRing,
      ringMat: recRingMat,
      beaconLight: recLight,
      hitTarget: recHitProxy,
    },
  ];

  // Strict solid circle barriers — pond, campfire, pavilion inner lounge core, Christmas props, shrine lamp posts
  const obstacles: HubCircleObstacle[] = [
    {
      x: HUB_POND_CONFIG.centerX,
      z: HUB_POND_CONFIG.centerZ,
      radius: HUB_POND_CONFIG.collisionRadius,
      isPond: true,
    },
    { x: recPos.x, z: recPos.z, radius: 2.65 }, // Recreation Pavilion inner glass lounge core (outer veranda deck walkable!)
    { x: 8.8, z: 6.2, radius: 1.05 }, // Stone campfire pit
    { x: -9.2, z: 11.4, radius: 1.45 }, // Illuminated Snowman Family (clear of La Vang corridor!)
    { x: 9.6, z: 11.2, radius: 1.85 }, // Illuminated Reindeer & Gift Sleigh
    { x: -12.2, z: 11.8, radius: 1.35 }, // Left outer front Christmas tree
    { x: 12.2, z: 11.8, radius: 1.35 }, // Right outer front Christmas tree
    { x: -6.2, z: -12.8, radius: 1.8 }, // Left grand rear Christmas tree
    { x: 6.2, z: -12.8, radius: 1.8 }, // Right grand rear Christmas tree
    ...laVangShrine.obstacles,
    ...luaMachZone.obstacles,
  ];

  // Solid oriented-box (OBB) obstacles: all stone/wood benches, Đài Đức Mẹ walls/planters, Khu Lúa Mạch, and Church exterior walls
  // (Leaving the 4 curved Church entry steps, 4 Đài Đức Mẹ marble steps & 3 Khu Lúa Mạch steps cleanly climbable!)
  chapelGroup.updateMatrixWorld(true);
  const addChapelBox = (lx: number, lz: number, halfW: number, halfD: number): BoxObstacle => {
    const wp = new THREE.Vector3(lx, 0, lz).applyMatrix4(chapelGroup.matrixWorld);
    return { x: wp.x, z: wp.z, halfW, halfD, yaw: 0.56 };
  };
  const boxObstacles: BoxObstacle[] = [
    ...laVangShrine.boxObstacles,
    ...luaMachZone.boxObstacles,
    ...gardenStoneBenches.boxObstacles,
    ...(chillGarden.boxObstacles ?? []),
    // Church exterior main nave, protruding porch body behind steps, and left bell tower
    addChapelBox(0, -1.6, 3.05, 3.85),
    addChapelBox(0, 2.75, 1.72, 0.52),
    addChapelBox(-3.35, 0.45, 1.2, 1.2),
  ];

  // Exact ground height across all outdoor steps, stone plazas, viewing deck & pavilion veranda
  const chapelCos = Math.cos(0.56);
  const chapelSin = Math.sin(0.56);
  const getGroundY = (x: number, z: number): number => {
    let h = Math.max(laVangShrine.getGroundY(x, z), luaMachZone.getGroundY(x, z));

    // Central compass stone plaza (y = 0.12m, R = 4.85m centered at (0, 7.6))
    if (Math.hypot(x, z - 7.6) <= 4.85 && 0.12 > h) {
      h = 0.12;
    }

    // Koi Pond front wooden lakeside viewing deck (top at y = 0.19m)
    const pondLocalZ = z - HUB_POND_CONFIG.centerZ;
    if (Math.abs(x - HUB_POND_CONFIG.centerX) <= 1.72 && pondLocalZ >= 4.4 && pondLocalZ <= 5.65) {
      if (0.19 > h) h = 0.19;
    }

    // Recreation Pavilion raised wooden veranda deck (top at y = 0.26m, R = 4.35m)
    if (Math.hypot(x - recPos.x, z - recPos.z) <= 4.35 && 0.26 > h) {
      h = 0.26;
    }

    // Church exterior 4 curved semicircular entry steps (porch at local z = 2.3, steps centered at z = 3.22)
    const cdx = x - chapelPos.x;
    const cdz = z - chapelPos.z;
    const clx = cdx * chapelCos - cdz * chapelSin;
    const clz = cdx * chapelSin + cdz * chapelCos;
    if (clz >= 3.15 && clz <= 5.85 && Math.abs(clx) <= 2.65) {
      const sr = Math.hypot(clx, clz - 3.22);
      let stepY = 0;
      if (sr <= 1.68) stepY = 0.52;
      else if (sr <= 1.94) stepY = 0.39;
      else if (sr <= 2.22) stepY = 0.26;
      else if (sr <= 2.52) stepY = 0.13;
      if (stepY > h) h = stepY;
    }

    return h;
  };

  const fog = new THREE.FogExp2(dayNight.fogColor.getHex(), dayNight.fogDensity);
  const backgroundColor = dayNight.bgColor.clone();
  let lastClockSyncSec = -10;

  const hubInstance: CrossroadsHubInstance = {
    group,
    fog,
    backgroundColor,
    exposure: dayNight.exposure,
    environmentIntensity: dayNight.environmentIntensity,
    nightFactor: dayNight.nightFactor,
    spawnPosition: new THREE.Vector3(0, 0.12, 8.6),
    spawnYaw: Math.PI, // Facing forward (-Z) toward the Koi Pond with Saint Joseph & diverging paths
    walkBounds: {
      minX: -34.5,
      maxX: 23.5,
      minZ: -12.5,
      maxZ: 32.5,
      floorY: 0,
    },
    obstacles,
    boxObstacles,
    getGroundY,
    portals,
    clickablePortals: [chapelHitProxy, recHitProxy],
    grottoSeats: allHubStoneSeats,
    clickableGrottoBenches: allClickableBenches,
    clickableLaVangCandles: laVangShrine.clickableCandles,
    clickableLuaMachTargets: luaMachZone.clickableTargets,
    laVangWalkTarget: laVangShrine.walkTarget,
    laVangZone: {
      center: laVangShrine.plazaCenter,
      radius: laVangShrine.zoneRadius,
      statueLookAt: laVangShrine.statueLookAt,
    },
    luaMachWalkTarget: luaMachZone.walkTarget,
    luaMachZone: {
      center: luaMachZone.plazaCenter,
      radius: luaMachZone.zoneRadius,
    },
    getLuaMachArea: luaMachZone.getNearbyArea,
    update: (elapsed: number, delta: number, playerPos: THREE.Vector3) => {
      // Refresh real local clock atmosphere once every 2 seconds (smooth, zero overhead)
      if (elapsed - lastClockSyncSec >= 2.0 || lastClockSyncSec < 0) {
        lastClockSyncSec = elapsed;
        updateDayNightState(dayNight, new Date());

        skyMat.uniforms.uZenith.value.copy(dayNight.zenithColor);
        skyMat.uniforms.uMid.value.copy(dayNight.midColor);
        skyMat.uniforms.uHorizon.value.copy(dayNight.horizonColor);
        skyMat.uniforms.uSunGlow.value.copy(dayNight.sunGlowColor);
        skyMat.uniforms.uSunDir.value.copy(dayNight.sunDirection);
        skyMat.uniforms.uGlowStrength.value = dayNight.glowStrength;
        skyMat.uniforms.uNightFactor.value = dayNight.nightFactor;

        sunMesh.position.copy(dayNight.sunPosition);
        sunHalo.position.copy(dayNight.sunPosition);
        sunMesh.visible = dayNight.sunOpacity > 0.02;
        sunHalo.visible = dayNight.sunOpacity > 0.02;
        sunMat.opacity = dayNight.sunOpacity;
        sunHaloMat.opacity = dayNight.sunOpacity * 0.68;

        moonMesh.position.copy(dayNight.moonPosition);
        moonHalo.position.copy(dayNight.moonPosition);
        moonMesh.visible = dayNight.moonOpacity > 0.02;
        moonHalo.visible = dayNight.moonOpacity > 0.02;
        moonMat.opacity = dayNight.moonOpacity;
        moonHaloMat.opacity = dayNight.moonOpacity * 0.36;

        starMat.uniforms.uOpacity.value = dayNight.starOpacity;
        stars.visible = dayNight.starOpacity > 0.02;

        ffMat.uniforms.uNightFactor.value = dayNight.nightFactor;
        ffMat.uniforms.uOpacity.value = 0.55 + dayNight.fireflyOpacity * 0.45;
        fireflies.visible = true;

        hemiLight.color.copy(dayNight.hemiSkyColor);
        hemiLight.groundColor.copy(dayNight.hemiGroundColor);
        hemiLight.intensity = dayNight.hemiIntensity * (isMobile ? 1.08 : 1.0);

        solarKey.color.copy(dayNight.keyColor);
        solarKey.intensity = dayNight.keyIntensity * (isMobile ? 1.06 : 1.0);
        solarKey.position.copy(dayNight.keyPosition);

        fog.color.copy(dayNight.fogColor);
        fog.density = dayNight.fogDensity;
        backgroundColor.copy(dayNight.bgColor);
        hillMat.color.copy(hillDayColor).lerp(hillNightColor, dayNight.nightFactor);

        hubInstance.exposure = dayNight.exposure;
        hubInstance.environmentIntensity = dayNight.environmentIntensity;
        hubInstance.nightFactor = dayNight.nightFactor;

        plazaLamp.intensity = 0.6 + dayNight.nightFactor * 11.5;
        leftPathLamp.intensity = 0.25 + dayNight.nightFactor * 9.2;
        rightPathLamp.intensity = 0.25 + dayNight.nightFactor * 9.2;
        chapelExterior.setNightFactor(dayNight.nightFactor);

        // Brighten all courtyard pathway bollards, pavilion eaves lanterns & ground light pools at night
        const lampHaloOp = 0.16 + dayNight.nightFactor * 0.78;
        const lampHaloSc = 0.95 + dayNight.nightFactor * 1.05;
        for (let i = 0; i < courtyardLampHaloMats.length; i++) {
          courtyardLampHaloMats[i].opacity = lampHaloOp;
          courtyardLampHaloSprites[i].scale.set(lampHaloSc, lampHaloSc, 1);
        }
        const poolOp = 0.03 + dayNight.nightFactor * 0.48;
        for (let i = 0; i < courtyardGroundPoolMats.length; i++) {
          courtyardGroundPoolMats[i].opacity = poolOp;
        }
      }

      const nf = dayNight.nightFactor;
      skyMat.uniforms.uTime.value = elapsed;
      starMat.uniforms.uTime.value = elapsed;
      grassWindUniform.value = elapsed;
      ffMat.uniforms.uTime.value = elapsed;
      hubChristmas.update(elapsed, nf);
      koiPond.update(elapsed, delta, nf);
      courtyardPets.update(elapsed, delta);
      chillGarden.update(elapsed, delta, nf);
      laVangShrine.update(elapsed, nf);
      luaMachZone.update(elapsed, nf);

      portals.forEach((p, idx) => {
        const dist = Math.hypot(playerPos.x - p.position.x, playerPos.z - p.position.z);
        const nearBoost = THREE.MathUtils.clamp(1 - dist / 6.5, 0, 1);
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.6 + idx * 1.8);
        p.ringMat.opacity = 0.42 + pulse * 0.22 + nearBoost * 0.34;
        const sc = 1.0 + pulse * 0.06 + nearBoost * 0.14;
        p.ringMesh.scale.setScalar(sc);
        p.beaconLight.intensity = (2.4 + nf * 10.6) + pulse * 0.85 + nearBoost * 2.2;
      });
    },
  };

  return hubInstance;
}
