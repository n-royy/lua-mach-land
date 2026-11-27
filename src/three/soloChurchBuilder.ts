import * as THREE from 'three';
import type { SacredCenterpieceId } from '../data/prayers';
import type { ProceduralTexturePack } from './proceduralTextures';
import { buildSacredStatue } from './statueBuilder';

export interface PewSeatSlot {
  index: number;
  pewRow: number;
  side: 'left' | 'right';
  seatPosOnPew: number;
  sitPosition: THREE.Vector3;
  kneelPosition: THREE.Vector3;
  standPosition: THREE.Vector3;
  lookAt: THREE.Vector3;
  cameraPosition: THREE.Vector3;
  cameraTarget: THREE.Vector3;
}

export interface SoloChurchInstance {
  group: THREE.Group;
  fog: THREE.FogExp2;
  backgroundColor: THREE.Color;
  exposure: number;
  cameraFov: number;
  seats: PewSeatSlot[];
  defaultSeatIndex: number;
  clickableSeats: THREE.Object3D[];
  candleSlots: THREE.Vector3[];
  walkBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    floorY: number;
    altarLookAt: THREE.Vector3;
  };
  setCenterpiece: (id: SacredCenterpieceId) => void;
  update: (elapsed: number, delta: number) => void;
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
        float t = uTime * 3.6 + aPhase * 6.2831;
        float swayX = sin(t * 1.25) * 0.018 + sin(t * 2.8) * 0.009;
        float swayZ = cos(t * 1.1) * 0.016 + cos(t * 2.3) * 0.008;
        float stretch = 1.0 + sin(t * 2.0) * 0.08 + cos(t * 4.1) * 0.045;
        vFlicker = 0.86 + 0.14 * sin(t * 3.0 + aPhase);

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
        vec3 whiteCore = vec3(1.0, 0.98, 0.9);
        vec3 amberMid = vec3(1.0, 0.68, 0.16);
        vec3 deepTip = vec3(0.94, 0.30, 0.05);

        vec3 col = mix(blueBase, whiteCore, smoothstep(0.0, 0.24, h));
        col = mix(col, amberMid, smoothstep(0.24, 0.68, h));
        col = mix(col, deepTip, smoothstep(0.68, 1.0, h));

        float alpha = smoothstep(0.0, 0.14, h) * (1.0 - smoothstep(0.84, 1.0, h) * 0.52);
        gl_FragColor = vec4(col * (1.28 * vFlicker), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createStainedGlassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Rich luminous cathedral stained glass gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#f59e0b');
  grad.addColorStop(0.25, '#d97706');
  grad.addColorStop(0.55, '#2563eb');
  grad.addColorStop(0.82, '#7c3aed');
  grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  // Geometric lead muntins & glowing stained medallions
  const colors = ['#fde68a', '#fbbf24', '#f43f5e', '#38bdf8', '#34d399', '#fb923c'];
  for (let row = 0; row < 8; row++) {
    const cy = 120 + row * 112;
    ctx.beginPath();
    ctx.arc(256, cy, 74, 0, Math.PI * 2);
    ctx.fillStyle = colors[row % colors.length];
    ctx.globalAlpha = 0.65;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#18120e';
    ctx.stroke();

    // Inner cross/petal motif
    ctx.beginPath();
    ctx.arc(256, cy, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#fff7db';
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Vertical mullions & arched stone framing border
  ctx.strokeStyle = '#140f0c';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 488, 1000);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(160, 0);
  ctx.lineTo(160, 1024);
  ctx.moveTo(352, 0);
  ctx.lineTo(352, 1024);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoseWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#120d0b';
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  const rad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 240);
  rad.addColorStop(0, '#fffbeb');
  rad.addColorStop(0.25, '#fbbf24');
  rad.addColorStop(0.55, '#ea580c');
  rad.addColorStop(0.8, '#2563eb');
  rad.addColorStop(1, '#1e1b4b');

  ctx.beginPath();
  ctx.arc(cx, cy, 236, 0, Math.PI * 2);
  ctx.fillStyle = rad;
  ctx.fill();

  // 16 Gothic tracery petals
  const petals = 16;
  ctx.strokeStyle = '#16110e';
  ctx.lineWidth = 7;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 236, cy + Math.sin(a) * 236);
    ctx.stroke();

    const px = cx + Math.cos(a + Math.PI / petals) * 165;
    const py = cy + Math.sin(a + Math.PI / petals) * 165;
    ctx.beginPath();
    ctx.arc(px, py, 26, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 230, 138, 0.72)' : 'rgba(96, 165, 250, 0.65)';
    ctx.fill();
    ctx.stroke();
  }

  for (const r of [64, 126, 206, 236]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = r === 236 ? 16 : 8;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMarbleFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const tiles = 4;
  const size = 512 / tiles;
  for (let x = 0; x < tiles; x++) {
    for (let y = 0; y < tiles; y++) {
      const light = (x + y) % 2 === 0;
      // Bright sunlit Carrara ivory & champagne travertine checkerboard
      ctx.fillStyle = light ? '#f4ede2' : '#e4d8c5';
      ctx.fillRect(x * size, y * size, size, size);

      // Delicate warm champagne-gold marble veining
      ctx.strokeStyle = light ? 'rgba(202, 178, 142, 0.34)' : 'rgba(255, 250, 240, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x * size + 10, y * size + (x * 23) % size);
      ctx.bezierCurveTo(
        x * size + size * 0.4,
        y * size + size * 0.25,
        x * size + size * 0.7,
        y * size + size * 0.8,
        (x + 1) * size - 6,
        y * size + size * 0.6
      );
      ctx.stroke();

      ctx.strokeStyle = 'rgba(176, 154, 124, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * size, y * size, size, size);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 22);
  tex.anisotropy = Math.max(1, maxAniso);
  return tex;
}

/**
 * Builds a spacious, realistic, serene 3D Catholic/Taizé Solo Prayer Church ("Nhà Thờ Bình An").
 * Features:
 * - Soaring vaulted nave with travertine colonnade & gothic ribbed arches
 * - Luminous stained-glass clerestory windows + diagonal golden sunbeams + rose window
 * - Raised marble sanctuary with High Altar, 6 candlesticks, floral vases & clear High-Res Statue of Christ
 * - 12 composite carved walnut wooden pews (6 left, 6 right) with kneelers & clickable seating
 * - Hanging cathedral chandeliers, votive candle stands & gently drifting golden incense dust
 */
export function buildSoloChurch(
  textures: ProceduralTexturePack,
  maxAniso: number,
  isMobile = false
): SoloChurchInstance {
  const group = new THREE.Group();

  // --- Bright Luminous Basilica Physical Materials ---
  const marbleTex = createMarbleFloorTexture(maxAniso);
  const floorMat = new THREE.MeshStandardMaterial({
    map: marbleTex,
    roughness: 0.18,
    metalness: 0.1,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xfcf8f0,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.016,
    roughness: 0.54,
    metalness: 0.05,
  });

  const warmWallMat = new THREE.MeshStandardMaterial({
    color: 0xf7f0e4,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.012,
    roughness: 0.64,
  });

  // Luminous alabaster-ivory vaulted cathedral ceiling (bright, uplifting & airy!)
  const vaultMat = new THREE.MeshStandardMaterial({
    color: 0xf5efe4,
    map: textures.stoneAlbedo,
    roughness: 0.68,
  });

  // Warm golden honey-oak wooden pews & wainscoting
  const pewWoodMat = new THREE.MeshStandardMaterial({
    color: 0xa47148,
    map: textures.woodAlbedo,
    roughness: 0.38,
    metalness: 0.06,
  });

  const pewCushionMat = new THREE.MeshStandardMaterial({
    color: 0xa12c38,
    roughness: 0.84,
  });

  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0x992530,
    roughness: 0.86,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffdf7e,
    emissive: 0xe69f28,
    emissiveIntensity: 0.68,
    roughness: 0.16,
    metalness: 0.92,
  });

  const radiantGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfff4c2,
    emissive: 0xffcc4d,
    emissiveIntensity: 1.7,
    roughness: 0.1,
    metalness: 0.95,
  });

  const linenMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf9,
    roughness: 0.84,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x5c4a38,
    roughness: 0.36,
    metalness: 0.82,
  });

  // --- 1. Grand Elongated Marble Nave Floor (58m Long!) & Royal Crimson Aisle Carpet ---
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 58), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 3.2);
  floor.receiveShadow = true;
  group.add(floor);

  const carpet = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.024, 41.5), carpetMat);
  carpet.position.set(0, 0.012, 6.4);
  carpet.receiveShadow = true;
  group.add(carpet);

  for (const sx of [-1.52, 1.52]) {
    const border = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 41.5), goldMat);
    border.position.set(sx, 0.014, 6.4);
    group.add(border);
  }

  // --- 2. Inward-Facing Single-Sided Luminous Nave Walls, Grand Apse & Soaring Alabaster Vault ---
  // Single-sided inward planes guarantee walls NEVER block or occlude the camera when orbiting 360°
  const wallHeight = 14.2;
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(56, wallHeight), warmWallMat);
    sideWall.position.set(side * 12.2, wallHeight / 2, 3.2);
    sideWall.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    sideWall.receiveShadow = true;
    group.add(sideWall);

    // Warm honey-oak carved wainscoting along lower side walls (inward-facing)
    const wainscot = new THREE.Mesh(new THREE.PlaneGeometry(55.4, 2.25), pewWoodMat);
    wainscot.position.set(side * 12.14, 1.125, 3.2);
    wainscot.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(wainscot);

    // Gilded horizontal dado rail topping the wainscoting
    const dadoRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 55.4), goldMat);
    dadoRail.position.set(side * 12.08, 2.28, 3.2);
    group.add(dadoRail);
  }

  // Grand Apse Back Wall behind the Altar (inward-facing +Z)
  const apseBackWall = new THREE.Mesh(new THREE.PlaneGeometry(25.0, 17.5), warmWallMat);
  apseBackWall.position.set(0, 8.75, -24.6);
  apseBackWall.receiveShadow = true;
  group.add(apseBackWall);

  // Rear Entrance Narthex Wall (inward-facing -Z), Grand Wooden Doors & Pipe-Organ Loft
  const rearWall = new THREE.Mesh(new THREE.PlaneGeometry(25.0, 17.0), warmWallMat);
  rearWall.position.set(0, 8.5, 30.8);
  rearWall.rotation.y = Math.PI;
  group.add(rearWall);

  const churchDoor = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.8), pewWoodMat);
  churchDoor.position.set(0, 2.9, 30.68);
  churchDoor.rotation.y = Math.PI;
  group.add(churchDoor);

  const rearDoorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.36, 0.28), stoneMat);
  rearDoorFrameTop.position.set(0, 5.92, 30.62);
  group.add(rearDoorFrameTop);
  const rearDoorDivider = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.8, 0.08), goldMat);
  rearDoorDivider.position.set(0, 2.9, 30.62);
  group.add(rearDoorDivider);

  // Grand Rear Choir Balcony & Gilded Cathedral Pipe Organ (Đàn Đại Phong Cầm)
  const loftFloor = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.36, 3.8), stoneMat);
  loftFloor.position.set(0, 6.75, 28.9);
  group.add(loftFloor);
  const loftRail = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.14, 0.18), goldMat);
  loftRail.position.set(0, 7.65, 27.1);
  group.add(loftRail);
  const organCase = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.2, 0.85), pewWoodMat);
  organCase.position.set(0, 8.5, 30.15);
  group.add(organCase);
  const pipeCount = isMobile ? 13 : 19;
  for (let p = 0; p < pipeCount; p++) {
    const frac = p / (pipeCount - 1);
    const px = -2.55 + frac * 5.1;
    const distCenter = Math.abs(frac - 0.5) * 2;
    const pipeH = 2.4 + (1 - distCenter * 0.45) * 2.1;
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, pipeH, 8),
      goldMat
    );
    pipe.position.set(px, 8.3 + pipeH * 0.5, 29.68);
    group.add(pipe);
  }

  // Soaring Pointed Alabaster Cathedral Roof Ceiling (inward-facing downward)
  for (const side of [-1, 1]) {
    const roofHolder = new THREE.Group();
    roofHolder.position.set(side * 6.3, 15.2, 3.2);
    roofHolder.rotation.z = -side * 0.27;
    const roofSlope = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 56.2), vaultMat);
    roofSlope.rotation.x = Math.PI / 2;
    roofHolder.add(roofSlope);
    group.add(roofHolder);
  }

  // Longitudinal Gilded Ridge Beam running along the entire vaulted ceiling spine
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 55.2), goldMat);
  ridgeBeam.position.set(0, 16.35, 3.2);
  group.add(ridgeBeam);

  // --- 3. 12 Colonnade Bays of Sculpted Cream-Marble Pillars & Sweeping Gothic Vault Arches ---
  const bayZs = [-21.0, -16.5, -12.0, -7.5, -3.0, 1.5, 6.0, 10.5, 15.0, 19.5, 24.0, 28.5];
  const plinthGeo = new THREE.BoxGeometry(1.18, 0.68, 1.18);
  const shaftGeo = new THREE.CylinderGeometry(0.38, 0.46, 9.6, isMobile ? 12 : 18);
  const collarGeo = new THREE.TorusGeometry(0.43, 0.06, 8, isMobile ? 14 : 22);
  const capGeo = new THREE.BoxGeometry(1.14, 0.52, 1.14);
  const bossGeo = new THREE.OctahedronGeometry(0.32, 0);

  for (const bz of bayZs) {
    for (const side of [-1, 1]) {
      const px = side * 8.2;

      const plinth = new THREE.Mesh(plinthGeo, stoneMat);
      plinth.position.set(px, 0.34, bz);
      plinth.castShadow = !isMobile;
      plinth.receiveShadow = true;
      group.add(plinth);

      const shaft = new THREE.Mesh(shaftGeo, stoneMat);
      shaft.position.set(px, 5.48, bz);
      shaft.castShadow = !isMobile;
      shaft.receiveShadow = true;
      group.add(shaft);

      const collar = new THREE.Mesh(collarGeo, goldMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(px, 10.12, bz);
      group.add(collar);

      const cap = new THREE.Mesh(capGeo, stoneMat);
      cap.position.set(px, 10.5, bz);
      group.add(cap);
    }

    // Sweeping Gothic Rib Arch across the grand nave + gilded ceiling keystone boss
    const leftRib = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-8.2, 10.55, bz),
      new THREE.Vector3(-4.9, 14.3, bz),
      new THREE.Vector3(0, 16.3, bz),
    ]);
    const rightRib = new THREE.CatmullRomCurve3([
      new THREE.Vector3(8.2, 10.55, bz),
      new THREE.Vector3(4.9, 14.3, bz),
      new THREE.Vector3(0, 16.3, bz),
    ]);
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(leftRib, isMobile ? 12 : 18, 0.25, 8, false),
        stoneMat
      )
    );
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(rightRib, isMobile ? 12 : 18, 0.25, 8, false),
        stoneMat
      )
    );
    const boss = new THREE.Mesh(bossGeo, goldMat);
    boss.position.set(0, 16.2, bz);
    group.add(boss);
  }

  // Grand Gilded Triumphal Arch Framing the High Sanctuary (z = -15.2)
  const triumphArchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.2, 9.8, -15.2),
    new THREE.Vector3(-5.5, 13.8, -15.2),
    new THREE.Vector3(0, 15.6, -15.2),
    new THREE.Vector3(5.5, 13.8, -15.2),
    new THREE.Vector3(8.2, 9.8, -15.2),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(triumphArchCurve, 24, 0.22, 10, false), goldMat));

  // --- 4. 22 Luminous Stained-Glass Clerestory Windows, Twin Rose Windows & Sunbeam Shafts ---
  const stainedTex = createStainedGlassTexture();
  const stainedMat = new THREE.MeshStandardMaterial({
    map: stainedTex,
    emissiveMap: stainedTex,
    emissive: new THREE.Color(0xfff6dc),
    emissiveIntensity: 1.85,
    roughness: 0.14,
  });

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff0c2,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const windowZs = [-18.75, -14.25, -9.75, -5.25, -0.75, 3.75, 8.25, 12.75, 17.25, 21.75, 26.25];
  const beamMeshes: THREE.Mesh[] = [];
  const winPaneGeo = new THREE.PlaneGeometry(2.25, 7.0);
  const winFrameGeo = new THREE.BoxGeometry(0.18, 7.3, 2.52);
  const beamGeo = new THREE.PlaneGeometry(2.7, 17.5);

  for (let wi = 0; wi < windowZs.length; wi++) {
    const wz = windowZs[wi];
    for (const side of [-1, 1]) {
      const wx = side * 11.82;
      const winMesh = new THREE.Mesh(winPaneGeo, stainedMat);
      winMesh.position.set(wx, 7.0, wz);
      winMesh.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      group.add(winMesh);

      const frame = new THREE.Mesh(winFrameGeo, stoneMat);
      frame.position.set(side * 11.94, 7.0, wz);
      group.add(frame);

      // Slanting morning-gold sunbeams (every bay on desktop, alternating bays on mobile for smoothness)
      if (!isMobile || wi % 2 === 0) {
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(side * 5.0, 5.9, wz + 0.35);
        beam.rotation.z = side * 0.62;
        beam.rotation.y = -side * 0.14;
        group.add(beam);
        beamMeshes.push(beam);
      }
    }
  }

  // Grand Apse Rose Window high above the Radiant Crucifix
  const roseTex = createRoseWindowTexture();
  const roseMat = new THREE.MeshStandardMaterial({
    map: roseTex,
    emissiveMap: roseTex,
    emissive: new THREE.Color(0xfff6d6),
    emissiveIntensity: 1.9,
    roughness: 0.16,
  });
  const roseWindow = new THREE.Mesh(new THREE.CircleGeometry(3.6, 44), roseMat);
  roseWindow.position.set(0, 11.8, -24.12);
  group.add(roseWindow);

  // Heavenly golden light cone cascading softly from the Rose Window onto the Crucifix
  const gloryConeMat = new THREE.MeshBasicMaterial({
    color: 0xfff0be,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const gloryCone = new THREE.Mesh(new THREE.ConeGeometry(5.4, 13.8, 24, 1, true), gloryConeMat);
  gloryCone.position.set(0, 6.7, -21.0);
  group.add(gloryCone);

  const roseRim = new THREE.Mesh(new THREE.TorusGeometry(3.68, 0.24, 12, 48), goldMat);
  roseRim.position.set(0, 11.8, -24.08);
  group.add(roseRim);

  // Matching Luminous Rear Rose Window above the Pipe Organ Loft
  const rearRoseWindow = new THREE.Mesh(new THREE.CircleGeometry(2.9, 36), roseMat);
  rearRoseWindow.position.set(0, 12.6, 30.55);
  rearRoseWindow.rotation.y = Math.PI;
  group.add(rearRoseWindow);

  const rearRoseRim = new THREE.Mesh(new THREE.TorusGeometry(2.96, 0.2, 10, 42), goldMat);
  rearRoseRim.position.set(0, 12.6, 30.5);
  group.add(rearRoseRim);

  // --- 5. Raised Cream-Marble Sanctuary Steps, Communion Rail, High Altar & 3 Sacred Statues ---
  const altarElevation = 0.6;
  for (let step = 0; step < 3; step++) {
    const stepW = 16.8 - step * 0.9;
    const stepD = 9.0 - step * 0.52;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.2, stepD), stoneMat);
    stepMesh.position.set(0, 0.1 + step * 0.2, -19.8 - step * 0.26);
    stepMesh.receiveShadow = true;
    group.add(stepMesh);
  }

  // Ornate Cream-Marble & Gold Sanctuary Communion Balustrade (Lan Can Cung Thánh)
  for (const side of [-1, 1]) {
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 0.3), stoneMat);
    railTop.position.set(side * 4.75, 0.88, -14.85);
    group.add(railTop);
    const railGold = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.05, 0.16), goldMat);
    railGold.position.set(side * 4.75, 0.96, -14.85);
    group.add(railGold);
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.32), stoneMat);
    railBase.position.set(side * 4.75, 0.07, -14.85);
    group.add(railBase);
    for (let b = 0; b < 7; b++) {
      const bx = side * (2.25 + b * 0.82);
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.72, 8), stoneMat);
      bal.position.set(bx, 0.48, -14.85);
      group.add(bal);
    }
  }

  // Sanctuary royal-crimson carpet runner on the chancel platform
  const chancelCarpet = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.02, 6.2), carpetMat);
  chancelCarpet.position.set(0, altarElevation + 0.01, -20.2);
  group.add(chancelCarpet);

  // High Altar Table (in front of Christ's shrine, framed cleanly at z = -17.8)
  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, altarElevation, -17.8);
  group.add(altarGroup);

  const altarBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.38), stoneMat);
  altarBase.position.y = 0.07;
  altarBase.receiveShadow = true;
  altarGroup.add(altarBase);

  const altarBody = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.8, 1.12), stoneMat);
  altarBody.position.y = 0.54;
  altarBody.castShadow = !isMobile;
  altarBody.receiveShadow = true;
  altarGroup.add(altarBody);

  // Carved golden cross emblem & gold trim framing the marble altar front
  const emblemV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.06), goldMat);
  emblemV.position.set(0, 0.54, 0.57);
  altarGroup.add(emblemV);
  const emblemH = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.06), goldMat);
  emblemH.position.set(0, 0.64, 0.57);
  altarGroup.add(emblemH);

  const altarMensa = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.12, 1.46), stoneMat);
  altarMensa.position.y = 1.0;
  altarMensa.castShadow = !isMobile;
  altarMensa.receiveShadow = true;
  altarGroup.add(altarMensa);

  // Crisp White Linen Altar Cloth draping over the mensa with golden lace edge
  const altarClothTop = new THREE.Mesh(new THREE.BoxGeometry(4.06, 0.04, 1.5), linenMat);
  altarClothTop.position.y = 1.08;
  altarGroup.add(altarClothTop);
  const altarClothFront = new THREE.Mesh(new THREE.BoxGeometry(4.04, 0.3, 0.03), linenMat);
  altarClothFront.position.set(0, 0.95, 0.75);
  altarGroup.add(altarClothFront);
  const altarLace = new THREE.Mesh(new THREE.BoxGeometry(4.05, 0.04, 0.035), goldMat);
  altarLace.position.set(0, 0.81, 0.755);
  altarGroup.add(altarLace);

  // Radiant gilded altar crucifix on the High Altar
  const altarCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.84, 0.058), radiantGoldMat);
  altarCrossV.position.set(0, 1.52, -0.35);
  altarGroup.add(altarCrossV);
  const altarCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.072, 0.058), radiantGoldMat);
  altarCrossH.position.set(0, 1.68, -0.35);
  altarGroup.add(altarCrossH);

  const altarCrossHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffe99c,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  altarCrossHalo.scale.set(1.85, 1.85, 1);
  altarCrossHalo.position.set(0, 1.62, -0.38);
  altarGroup.add(altarCrossHalo);

  // 4 Marble Floral Urns with White Lilies & Golden Foliage Flanking the Sanctuary
  const lilyMat = new THREE.MeshStandardMaterial({
    color: 0xfffef8,
    emissive: 0xfff3d6,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7d58, roughness: 0.75 });
  for (const [fx, fz] of [
    [-2.7, -17.5],
    [2.7, -17.5],
    [-4.1, -19.2],
    [4.1, -19.2],
  ]) {
    const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.56, 10), stoneMat);
    urn.position.set(fx, altarElevation + 0.28, fz);
    group.add(urn);
    const urnRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 14), goldMat);
    urnRim.rotation.x = Math.PI / 2;
    urnRim.position.set(fx, altarElevation + 0.56, fz);
    group.add(urnRim);
    const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), leafMat);
    foliage.position.set(fx, altarElevation + 0.72, fz);
    group.add(foliage);
    for (let k = 0; k < 5; k++) {
      const ka = (k / 5) * Math.PI * 2;
      const flower = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 6), lilyMat);
      flower.rotation.x = Math.PI;
      flower.position.set(fx + Math.cos(ka) * 0.22, altarElevation + 0.94, fz + Math.sin(ka) * 0.22);
      group.add(flower);
    }
  }

  // 1. CENTER: Grand Radiant High-Resolution Crucifix (Tượng Thánh Giá Rực Rỡ) behind the High Altar
  const centerCrucifix = buildSacredStatue(textures, {
    centerpieceId: 'crucifix_altar',
    pedestalColor: 0xfbf6ee,
    haloColor: 0xffd25a,
    scale: 1.68,
    glowOpacity: 0.9,
    radiant: true,
    maxAnisotropy: maxAniso,
  });
  centerCrucifix.group.position.set(0, altarElevation, -21.2);
  group.add(centerCrucifix.group);

  // 2. LEFT SIDE ALTAR: High-Resolution Statue of Virgin Mary (Tượng Đức Mẹ bên trái)
  const leftMaryStatue = buildSacredStatue(textures, {
    centerpieceId: 'virgin_mary',
    pedestalColor: 0xf9f3e8,
    haloColor: 0x93c5fd,
    scale: 1.24,
    glowOpacity: 0.62,
    maxAnisotropy: maxAniso,
  });
  leftMaryStatue.group.position.set(-6.15, altarElevation, -18.9);
  leftMaryStatue.group.rotation.y = 0.24;
  group.add(leftMaryStatue.group);

  // 3. RIGHT SIDE ALTAR: High-Resolution Statue of Saint Joseph (Tượng Thánh Giuse bên phải)
  const rightJosephStatue = buildSacredStatue(textures, {
    centerpieceId: 'saint_joseph',
    pedestalColor: 0xf9f3e8,
    haloColor: 0xfde047,
    scale: 1.24,
    glowOpacity: 0.62,
    maxAnisotropy: maxAniso,
  });
  rightJosephStatue.group.position.set(6.15, altarElevation, -18.9);
  rightJosephStatue.group.rotation.y = -0.24;
  group.add(rightJosephStatue.group);

  // --- 6. 12 Hanging Gilded-Brass & Sparkling Crystal Cathedral Chandeliers Along the Long Nave ---
  const chandeliers: THREE.Group[] = [];
  const chandelierBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc });
  const chandelierZs = [-12.0, -5.6, 0.8, 7.2, 13.6, 20.0];

  for (const cz of chandelierZs) {
    for (const side of [-1, 1]) {
      const ch = new THREE.Group();
      ch.position.set(side * 4.5, 8.6, cz);

      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 6.4, 8), goldMat);
      chain.position.y = 3.2;
      ch.add(chain);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.055, 8, 24), goldMat);
      ring.rotation.x = Math.PI / 2;
      ch.add(ring);

      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 6, 18), goldMat);
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 0.32;
      ch.add(innerRing);

      // 8 warm candle lights around each chandelier crown
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const lx = Math.cos(a) * 0.98;
        const lz = Math.sin(a) * 0.98;

        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.14, 8), goldMat);
        cup.position.set(lx, 0.1, lz);
        ch.add(cup);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), chandelierBulbMat);
        bulb.scale.set(0.8, 1.45, 0.8);
        bulb.position.set(lx, 0.25, lz);
        ch.add(bulb);
      }

      const glowSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.glowSprite,
          color: 0xffe49e,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glowSprite.scale.set(5.2, 5.2, 1);
      glowSprite.position.y = 0.18;
      ch.add(glowSprite);

      // Sparkling crystal drop prism under each chandelier
      const crystalDrop = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      crystalDrop.scale.set(0.75, 1.5, 0.75);
      crystalDrop.position.y = -0.38;
      ch.add(crystalDrop);

      group.add(ch);
      chandeliers.push(ch);
    }
  }

  // --- 7. 28 Sculpted Golden-Oak Church Pews (14 Left + 14 Right, 5 Seats Each = 140 Shared Seats!) ---
  const seats: PewSeatSlot[] = [];
  const clickableSeats: THREE.Object3D[] = [];
  const altarFocus = new THREE.Vector3(0, 3.6, -20.8);
  const pewRowZs = [
    -10.2, -8.0, -5.8, -3.6, -1.4, 0.8, 3.0, 5.2, 7.4, 9.6, 11.8, 14.0, 16.2, 18.4,
  ];
  const seatLocalOffsets = [-1.8, -0.9, 0, 0.9, 1.8];

  const seatProxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  let defaultSeatIndex = 0;

  const buildPew = (centerX: number, z: number, side: 'left' | 'right', rowIndex: number) => {
    const pewW = 4.8;
    const pew = new THREE.Group();
    pew.position.set(centerX, 0, z);

    // Seat bench plank (top surface at y = 0.48m — exact match for seated character hips!)
    const seatPlank = new THREE.Mesh(new THREE.BoxGeometry(pewW, 0.08, 0.54), pewWoodMat);
    seatPlank.position.set(0, 0.44, 0);
    seatPlank.castShadow = !isMobile;
    seatPlank.receiveShadow = true;
    pew.add(seatPlank);

    // Soft burgundy seat cushion strip
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(pewW - 0.16, 0.04, 0.44), pewCushionMat);
    cushion.position.set(0, 0.495, 0.01);
    cushion.receiveShadow = true;
    pew.add(cushion);

    // Ergonomic tilted wooden backrest (behind the seated user, at +z so they face -z Altar)
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(pewW, 0.56, 0.075), pewWoodMat);
    backrest.position.set(0, 0.78, 0.26);
    backrest.rotation.x = 0.14;
    backrest.castShadow = !isMobile;
    backrest.receiveShadow = true;
    pew.add(backrest);

    // Carved decorative top molding rail on backrest
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(pewW + 0.08, 0.07, 0.11), pewWoodMat);
    topRail.position.set(0, 1.06, 0.3);
    pew.add(topRail);

    // Hymnbook shelf on back of pew
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(pewW - 0.28, 0.04, 0.14), pewWoodMat);
    shelf.position.set(0, 0.72, 0.35);
    pew.add(shelf);

    // Sculpted side cheek end-panels with rounded finials
    for (const endDir of [-1, 1]) {
      const ex = endDir * (pewW / 2 - 0.06);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.06, 0.66), pewWoodMat);
      panel.position.set(ex, 0.53, 0.04);
      panel.castShadow = !isMobile;
      panel.receiveShadow = true;
      pew.add(panel);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), goldMat);
      finial.position.set(ex, 1.09, 0.29);
      pew.add(finial);
    }

    // Two inner support legs for wide 5-person shared pew
    for (const lx of [-1.15, 1.15]) {
      const midLeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.44), pewWoodMat);
      midLeg.position.set(lx, 0.21, 0);
      pew.add(midLeg);
    }

    // Cushioned wooden kneeler rail in front of the pew (-z side)
    const kneelerBoard = new THREE.Mesh(new THREE.BoxGeometry(pewW - 0.2, 0.07, 0.22), pewCushionMat);
    kneelerBoard.position.set(0, 0.16, -0.54);
    pew.add(kneelerBoard);

    group.add(pew);

    // Register all 5 side-by-side shared seat slots on this pew
    const pewSeatIndices: number[] = [];
    // Order offsets from aisle-side outward so players naturally fill aisle-side seats first
    const orderedOffsets =
      side === 'left' ? [...seatLocalOffsets].reverse() : [...seatLocalOffsets];

    orderedOffsets.forEach((offsetX, slotOnPew) => {
      const seatX = centerX + offsetX;
      const seatIndex = seats.length;
      const sitPosition = new THREE.Vector3(seatX, 0, z - 0.04);
      const kneelPosition = new THREE.Vector3(seatX, 0, z - 0.54);
      const standPosition = new THREE.Vector3(seatX, 0, z - 0.46);

      // Wide-angle 360° interior panorama framing along the elongated grand cathedral nave
      const camPos = new THREE.Vector3(0, 3.55, Math.min(18.5, z + 7.6));
      const lookDir = new THREE.Vector3(0, 3.3, -20.5).sub(camPos).normalize();
      const camTarget = camPos.clone().addScaledVector(lookDir, 1.2);

      seats.push({
        index: seatIndex,
        pewRow: rowIndex,
        side,
        seatPosOnPew: slotOnPew,
        sitPosition,
        kneelPosition,
        standPosition,
        lookAt: altarFocus.clone(),
        cameraPosition: camPos,
        cameraTarget: camTarget,
      });
      pewSeatIndices.push(seatIndex);

      // Default prime seat: Row 3 Left, aisle-side seat (majestic wide perspective of the long basilica & 3 statues)
      if (rowIndex === 2 && side === 'left' && slotOnPew === 0) {
        defaultSeatIndex = seatIndex;
      }
    });

    // Click proxy box covering this entire pew; raycasting picks the exact seat closest to clicked X!
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(pewW + 0.1, 1.15, 0.9), seatProxyMat);
    proxy.position.set(centerX, 0.58, z);
    proxy.userData.seatIndices = pewSeatIndices;
    proxy.userData.seatIndex = pewSeatIndices[0];
    group.add(proxy);
    clickableSeats.push(proxy);
  };

  pewRowZs.forEach((rz, rowIdx) => {
    buildPew(-4.55, rz, 'left', rowIdx);
    buildPew(4.55, rz, 'right', rowIdx);
  });

  // --- 8. Twin Wrought-Iron & Gold Votive Candle Stands + 6 Altar Candlesticks (Instanced Flames) ---
  const candlePositions: { pos: THREE.Vector3; height: number }[] = [];
  const candleSlots: THREE.Vector3[] = [];

  // 6 tall altar candlesticks on the High Altar
  for (const ax of [-1.55, -1.12, -0.68, 0.68, 1.12, 1.55]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.08, 0.44, 12), goldMat);
    stick.position.set(ax, altarElevation + 1.29, -18.12);
    group.add(stick);
    candlePositions.push({
      pos: new THREE.Vector3(ax, altarElevation + 1.51, -18.12),
      height: 0.28,
    });
  }

  // Twin tiered votive stands flanking the front sanctuary
  for (const side of [-1, 1]) {
    const sx = side * 5.6;
    const sz = -13.6;

    const standBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.86, 0.88), ironMat);
    standBase.position.set(sx, 0.43, sz);
    standBase.castShadow = !isMobile;
    standBase.receiveShadow = true;
    group.add(standBase);

    const trayRim = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.08, 0.96), goldMat);
    trayRim.position.set(sx, 0.88, sz);
    group.add(trayRim);

    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 10; col++) {
        const cx = sx - 0.96 + col * 0.215;
        const cy = 0.92 + row * 0.08;
        const cz = sz + 0.24 - row * 0.24;
        candlePositions.push({
          pos: new THREE.Vector3(cx, cy, cz),
          height: 0.14 + ((col + row) % 3) * 0.035,
        });
        if (row === 0 && col % 2 === 0) {
          candleSlots.push(new THREE.Vector3(cx, cy, cz + 0.04));
        }
      }
    }
  }

  const waxGeo = new THREE.CylinderGeometry(0.026, 0.03, 1, 10);
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e0,
    emissive: 0xd97706,
    emissiveIntensity: 0.28,
    roughness: 0.48,
  });
  const waxMesh = new THREE.InstancedMesh(waxGeo, waxMat, candlePositions.length);

  const flameGeo = new THREE.PlaneGeometry(0.11, 0.21);
  const flamePhases = new Float32Array(candlePositions.length);
  for (let i = 0; i < candlePositions.length; i++) {
    flamePhases[i] = Math.random();
  }
  flameGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(flamePhases, 1));
  const flameMat = createFlameShaderMaterial();
  const flameMesh = new THREE.InstancedMesh(flameGeo, flameMat, candlePositions.length);
  flameMesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  candlePositions.forEach((c, i) => {
    dummy.position.set(c.pos.x, c.pos.y + c.height / 2, c.pos.z);
    dummy.scale.set(1, c.height, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    waxMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(c.pos.x, c.pos.y + c.height + 0.09, c.pos.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    flameMesh.setMatrixAt(i, dummy.matrix);
  });
  waxMesh.instanceMatrix.needsUpdate = true;
  flameMesh.instanceMatrix.needsUpdate = true;
  waxMesh.computeBoundingSphere();
  group.add(waxMesh, flameMesh);

  // --- 9. Shimmering Golden Light Sparkles & Ethereal Cathedral Motes ("Lung Linh") ---
  const dustCount = isMobile ? 190 : 440;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    // Concentrate extra shimmering golden sparkles around the Crucifix & High Altar
    if (i < 150) {
      dustPos[i * 3] = (Math.random() - 0.5) * 11.0;
      dustPos[i * 3 + 1] = 1.0 + Math.random() * 9.5;
      dustPos[i * 3 + 2] = -22.5 + Math.random() * 8.5;
    } else {
      dustPos[i * 3] = (Math.random() - 0.5) * 21;
      dustPos[i * 3 + 1] = 0.6 + Math.random() * 12.6;
      dustPos[i * 3 + 2] = -18 + Math.random() * 44;
    }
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
      varying float vTwinkle;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        vec3 p = position;
        p.x += sin(uTime * (0.45 + aSeed * 0.4) + aSeed * 25.0) * 0.32;
        p.y = mod(p.y + uTime * (0.14 + aSeed * 0.12), 12.4) + 0.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float shimmer = 0.5 + 0.5 * sin(uTime * (2.6 + aSeed * 3.4) + aSeed * 40.0);
        vTwinkle = 0.25 + 0.75 * pow(shimmer, 1.6);
        gl_PointSize = (18.0 + aSeed * 24.0) * (0.75 + 0.45 * vTwinkle) * uPixelRatio / max(1.0, -mv.z);
      }
    `,
    fragmentShader: `
      varying float vTwinkle;
      varying float vSeed;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        // Soft radial sparkle + delicate 4-point star glint
        float core = pow(1.0 - d * 2.0, 2.4);
        float crossGlint = exp(-abs(uv.x) * 18.0) * exp(-abs(uv.y) * 5.0)
                         + exp(-abs(uv.y) * 18.0) * exp(-abs(uv.x) * 5.0);
        float intensity = clamp(core + crossGlint * 0.45, 0.0, 1.0);
        vec3 col = mix(vec3(1.0, 0.88, 0.5), vec3(1.0, 0.99, 0.94), step(0.55, vSeed));
        gl_FragColor = vec4(col, intensity * vTwinkle * 0.9);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  // --- 10. Bright Sunlit, Airy & Radiant Cathedral Lighting Rig ---
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe8d9c4, isMobile ? 2.45 : 2.25);
  group.add(hemiLight);

  const sunKeyLight = new THREE.DirectionalLight(0xfff6e3, 2.85);
  sunKeyLight.position.set(-16, 18, 6);
  sunKeyLight.castShadow = !isMobile;
  if (!isMobile) {
    sunKeyLight.shadow.mapSize.set(1024, 1024);
    sunKeyLight.shadow.camera.near = 2;
    sunKeyLight.shadow.camera.far = 65;
    sunKeyLight.shadow.camera.left = -22;
    sunKeyLight.shadow.camera.right = 22;
    sunKeyLight.shadow.camera.top = 28;
    sunKeyLight.shadow.camera.bottom = -28;
    sunKeyLight.shadow.bias = -0.0005;
    sunKeyLight.shadow.normalBias = 0.025;
  }
  group.add(sunKeyLight);

  // Radiant golden sanctuary spotlight flooding the High Altar & Crucifix
  const altarGlowLight = new THREE.PointLight(0xffe29c, 9.8, 38, 1.15);
  altarGlowLight.position.set(0, 6.2, -16.8);
  group.add(altarGlowLight);

  // Bright sunlit ivory-gold nave illumination spanning the elongated 58m cathedral
  const naveWarmLight = new THREE.PointLight(0xfff0cc, 7.6, 44, 1.2);
  naveWarmLight.position.set(0, 8.8, -1.5);
  group.add(naveWarmLight);

  if (!isMobile) {
    const midRearNaveLight = new THREE.PointLight(0xfff2d2, 6.2, 40, 1.25);
    midRearNaveLight.position.set(0, 8.6, 13.5);
    group.add(midRearNaveLight);

    const loftLight = new THREE.PointLight(0xffebc2, 4.8, 30, 1.3);
    loftLight.position.set(0, 9.2, 24.5);
    group.add(loftLight);
  }

  // Bright, airy sunlit champagne-ivory cathedral mist
  const fog = new THREE.FogExp2(0xd9cebc, 0.0034);
  const backgroundColor = new THREE.Color(0xdfd5c5);

  return {
    group,
    fog,
    backgroundColor,
    exposure: 1.46,
    cameraFov: 58,
    seats,
    defaultSeatIndex,
    clickableSeats,
    candleSlots,
    walkBounds: {
      minX: -10.2,
      maxX: 10.2,
      minZ: -13.6,
      maxZ: 27.2,
      floorY: 0,
      altarLookAt: altarFocus,
    },
    setCenterpiece: (id: SacredCenterpieceId) => {
      centerCrucifix.setCenterpiece(id);
    },
    update: (elapsed: number, _delta: number) => {
      flameMat.uniforms.uTime.value = elapsed;
      dustMat.uniforms.uTime.value = elapsed;
      centerCrucifix.update(elapsed);
      leftMaryStatue.update(elapsed);
      rightJosephStatue.update(elapsed);

      // Gentle luminous sanctuary & candle shimmer
      altarGlowLight.intensity = 9.5 + Math.sin(elapsed * 2.2) * 0.45 + Math.cos(elapsed * 4.8) * 0.18;
      naveWarmLight.intensity = 7.4 + Math.sin(elapsed * 1.7) * 0.28;
      gloryConeMat.opacity = 0.14 + Math.sin(elapsed * 1.1) * 0.035;

      // Subtle breathing sway on hanging chandeliers
      chandeliers.forEach((ch, idx) => {
        ch.rotation.z = Math.sin(elapsed * 0.45 + idx) * 0.012;
      });

      // Soft sunbeam shimmer
      beamMeshes.forEach((bm, idx) => {
        const mat = bm.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.095 + Math.sin(elapsed * 0.55 + idx * 0.9) * 0.024;
      });
    },
  };
}
