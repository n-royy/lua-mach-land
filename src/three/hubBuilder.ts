import * as THREE from 'three';
import type { HubPortalId } from '../data/prayers';
import { buildChristmasWreath, buildHubChristmasDecor } from './christmasDecor';
import {
  buildChillGardenProps,
  buildCourtyardPets,
  buildGardenStoneBenches,
  buildKoiPondAndRockery,
  HUB_POND_CONFIG,
  type PetInteractionResult,
} from './hubPetsAndPond';
import {
  buildLaVangShrine,
  LA_VANG_POS,
  type HubStoneSeat,
} from './laVangShrine';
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
  portals: HubPortalZone[];
  clickablePortals: THREE.Mesh[];
  grottoSeats: HubStoneSeat[];
  clickableGrottoBenches: THREE.Mesh[];
  clickablePets: THREE.Mesh[];
  laVangWalkTarget: THREE.Vector3;
  laVangZone: {
    center: THREE.Vector3;
    radius: number;
    statueLookAt: THREE.Vector3;
  };
  interactWithPet: (petId: string, playerPos: THREE.Vector3) => PetInteractionResult | null;
  update: (elapsed: number, delta: number, playerPos: THREE.Vector3) => void;
}

function createSignboardSprite(
  titleVi: string,
  subtitleVi: string,
  accentHex: string,
  bgGlowHex: string
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 310;
  const ctx = canvas.getContext('2d')!;

  // Soft outer aura behind signboard for crisp legibility against twilight sky
  ctx.shadowColor = bgGlowHex;
  ctx.shadowBlur = 28;
  ctx.fillStyle = 'rgba(13, 10, 9, 0.95)';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(28, 22, 968, 226, 36);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  // Inner refined accent frame
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.22)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(44, 38, 936, 194, 24);
  ctx.stroke();

  // Downward pointer arrow anchoring the board clearly to the building below
  ctx.fillStyle = 'rgba(13, 10, 9, 0.96)';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(476, 246);
  ctx.lineTo(548, 246);
  ctx.lineTo(512, 292);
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
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(7.6, 2.3, 1);
  sprite.renderOrder = 50;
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

  // --- 1. Dreamy Twilight Indigo-to-Peach Horizon Sky Dome ---
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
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
        vec3 zenith = vec3(0.05, 0.07, 0.16);
        vec3 mid = vec3(0.14, 0.15, 0.28);
        vec3 horizon = vec3(0.45, 0.28, 0.26);
        vec3 warmGlow = vec3(0.72, 0.44, 0.28);

        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
        col = mix(col, zenith, smoothstep(0.28, 0.85, h));

        vec3 sunsetDir = normalize(vec3(0.0, 0.08, -1.0));
        float glow = pow(max(dot(d, sunsetDir), 0.0), 6.0);
        col += warmGlow * glow * 0.42;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(120, 32, 24), skyMat));

  // Soft Glowing Twilight Moon in back sky
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff4d6 })
  );
  moonMesh.position.set(0, 26, -78);
  group.add(moonMesh);

  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xfde68a,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  moonHalo.position.copy(moonMesh.position);
  moonHalo.scale.set(22, 22, 1);
  group.add(moonHalo);

  // Subtle starry night dome points (lighter count on mobile)
  const starCount = isMobile ? 160 : 320;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.16 + Math.random() * 0.82);
    const r = 104;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0xe8eefc,
      size: 0.55,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  group.add(stars);

  // --- 2. Vast Twilight Meadow Ground (with crisp circular cutout for the recessed Koi Pond!) ---
  const meadowMat = new THREE.MeshStandardMaterial({
    map: textures.meadowAlbedo,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(
    new THREE.RingGeometry(HUB_POND_CONFIG.waterRadius - 0.08, 125, isMobile ? 40 : 64, 1),
    meadowMat
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(HUB_POND_CONFIG.centerX, 0, HUB_POND_CONFIG.centerZ);
  ground.receiveShadow = true;
  group.add(ground);

  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x171c26,
    roughness: 0.95,
    flatShading: true,
  });
  const hillConfigs = [
    { x: -52, z: -46, r: 26, h: 16 },
    { x: -18, z: -56, r: 30, h: 19 },
    { x: 18, z: -54, r: 28, h: 17 },
    { x: 48, z: -40, r: 26, h: 15 },
    { x: -70, z: -4, r: 26, h: 15 },
    { x: 58, z: -8, r: 24, h: 13 },
  ];
  hillConfigs.forEach((h) => {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(h.r, h.h, 9), hillMat);
    mesh.position.set(h.x, h.h * 0.44 - 0.5, h.z);
    group.add(mesh);
  });

  // --- 3. Central Stone Compass Crossroads Plaza ---
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleAlbedo,
    roughness: 0.74,
    metalness: 0.06,
  });
  const warmStoneMat = new THREE.MeshStandardMaterial({
    color: 0x62564a,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.025,
    roughness: 0.78,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x6c4328,
    map: textures.woodAlbedo,
    roughness: 0.66,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5b95b,
    emissive: 0xd97706,
    emissiveIntensity: 0.42,
    roughness: 0.28,
    metalness: 0.85,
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

  // Playful Interactive Dogs & Cats playing around the courtyard & La Vang lawn
  const courtyardPets = buildCourtyardPets(isMobile);
  group.add(courtyardPets.group);

  // Cozy Chill Outdoor Garden Nooks (wooden benches outside roads, campfire, Edison lights, flowers)
  const chillGarden = buildChillGardenProps(textures, isMobile);
  group.add(chillGarden.group);

  // Grand 3D Thánh Địa La Vang Shrine (Linh Đài, Historic Ruined Bell Tower, Banyan Tree & 10 Granite Benches)
  const laVangShrine = buildLaVangShrine(textures, maxAniso, isMobile);
  group.add(laVangShrine.group);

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

  // Wooden directional signpost at the fork (z = 2.5)
  const forkPost = new THREE.Group();
  forkPost.position.set(0, 0, 2.2);
  const postPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.75, 12), cedarMat);
  postPole.position.y = 1.375;
  postPole.castShadow = true;
  forkPost.add(postPole);

  const leftArmSign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 0.08), cedarMat);
  leftArmSign.position.set(-0.62, 2.28, 0);
  leftArmSign.rotation.y = 0.28;
  forkPost.add(leftArmSign);

  const rightArmSign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 0.08), cedarMat);
  rightArmSign.position.set(0.62, 1.92, 0);
  rightArmSign.rotation.y = -0.28;
  forkPost.add(rightArmSign);

  const postLantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffd584 })
  );
  postLantern.position.y = 2.86;
  forkPost.add(postLantern);
  group.add(forkPost);

  // Helper to build a curved flagstone / timber stepping road with lantern posts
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

    // Lantern posts lining the edges of the pathway
    const lanternMat = new THREE.MeshBasicMaterial({
      color: isWarmChapel ? 0xffcf70 : 0x8ef2d8,
    });
    const postPositions: THREE.Vector3[] = [];
    for (let i = 3; i < steps - 1; i += 4) {
      const t = i / steps;
      const pt = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const perp = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      for (const side of [-1, 1]) {
        const px = pt.x + perp.x * side * 1.95;
        const pz = pt.z + perp.z * side * 1.95;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.2, 8), cedarMat);
        pole.position.set(px, 1.1, pz);
        pole.castShadow = true;
        group.add(pole);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 6), warmStoneMat);
        cap.position.set(px, 2.28, pz);
        group.add(cap);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), lanternMat);
        bulb.position.set(px, 2.08, pz);
        group.add(bulb);

        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: textures.glowSprite,
            color: isWarmChapel ? 0xf59e0b : 0x5eead4,
            transparent: true,
            opacity: 0.52,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        halo.position.set(px, 2.08, pz);
        halo.scale.set(1.4, 1.4, 1);
        group.add(halo);
        if (side === 1) postPositions.push(new THREE.Vector3(px, 2.15, pz));
      }
    }

    // Overhead glowing fairy-light catenary garlands on the Recreation path
    if (!isWarmChapel && postPositions.length >= 2) {
      for (let i = 0; i < postPositions.length - 1; i++) {
        const a = postPositions[i];
        const b = postPositions[i + 1];
        const mid = a.clone().lerp(b, 0.5);
        mid.y -= 0.42;
        const wireCurve = new THREE.CatmullRomCurve3([a, mid, b]);
        group.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(wireCurve, 12, 0.015, 6, false),
            new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.9 })
          )
        );
        for (let k = 1; k <= 4; k++) {
          const gp = wireCurve.getPoint(k / 5);
          const fairy = new THREE.Mesh(
            new THREE.SphereGeometry(0.06, 8, 8),
            new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? 0xfde68a : 0x7dd3fc })
          );
          fairy.position.copy(gp);
          group.add(fairy);
        }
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

  // --- 4. DESTINATION 1 (LEFT): GRAND LUMINOUS IVORY-MARBLE GOTHIC BASILICA (NHÀ THỜ) ---
  const chapelPos = new THREE.Vector3(-11.6, 0, -7.2);
  const chapelGroup = new THREE.Group();
  chapelGroup.position.copy(chapelPos);
  chapelGroup.rotation.y = 0.56;

  // Bright, radiant limestone, cream marble & warm gold exterior palette
  const brightChurchStoneMat = new THREE.MeshStandardMaterial({
    color: 0xf6efe4,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.018,
    roughness: 0.56,
    metalness: 0.05,
  });
  const brightChurchTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    roughness: 0.36,
    metalness: 0.08,
  });
  const brightChurchRoofMat = new THREE.MeshStandardMaterial({
    color: 0x647896,
    roughness: 0.48,
    metalness: 0.16,
  });
  const stainedExteriorMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffd269,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  const radiantCrossMat = new THREE.MeshStandardMaterial({
    color: 0xfff5cc,
    emissive: 0xffcf4d,
    emissiveIntensity: 1.85,
    roughness: 0.12,
    metalness: 0.94,
  });

  // Grand 3-step cream marble ceremonial terrace extending along the elongated basilica
  const chapelPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.32, 13.4),
    brightChurchTrimMat
  );
  chapelPlinth.position.set(0, 0.16, -3.5);
  chapelPlinth.receiveShadow = true;
  chapelGroup.add(chapelPlinth);

  const frontStep1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 1.4), brightChurchTrimMat);
  frontStep1.position.set(0, 0.07, 3.2);
  chapelGroup.add(frontStep1);
  const frontStep2 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.95), brightChurchTrimMat);
  frontStep2.position.set(0, 0.21, 2.9);
  chapelGroup.add(frontStep2);

  // Elongated Luminous Main Basilica Nave (11.6m long!)
  const chapelBody = new THREE.Mesh(
    new THREE.BoxGeometry(6.6, 6.2, 11.6),
    brightChurchStoneMat
  );
  chapelBody.position.set(0, 3.4, -3.6);
  chapelBody.castShadow = !isMobile;
  chapelBody.receiveShadow = true;
  chapelGroup.add(chapelBody);

  // Semicircular Rear Apse Rotunda & Conical Dome extending the church silhouette even further
  const rearApse = new THREE.Mesh(
    new THREE.CylinderGeometry(2.75, 2.85, 5.4, isMobile ? 12 : 20),
    brightChurchStoneMat
  );
  rearApse.position.set(0, 3.0, -9.4);
  chapelGroup.add(rearApse);

  const rearApseDome = new THREE.Mesh(
    new THREE.ConeGeometry(3.0, 2.1, isMobile ? 12 : 20),
    brightChurchRoofMat
  );
  rearApseDome.position.set(0, 6.72, -9.4);
  chapelGroup.add(rearApseDome);

  // Side Nave Aisles & Sculpted Gothic Buttresses with Luminous Arched Stained-Glass Windows
  const buttressGeo = new THREE.BoxGeometry(0.42, 6.45, 0.56);
  const sideWinGeo = new THREE.PlaneGeometry(0.95, 2.65);
  const sideArchGeo = new THREE.CircleGeometry(0.475, 10, 0, Math.PI);
  const naveWindowZs = [0.4, -2.2, -4.8, -7.4];

  for (const side of [-1, 1]) {
    // Low side-aisle gallery wing for authentic basilica depth
    const aisleWing = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 3.6, 10.6),
      brightChurchTrimMat
    );
    aisleWing.position.set(side * 3.72, 2.1, -3.6);
    chapelGroup.add(aisleWing);

    // Buttress pilasters along the long nave
    for (const bz of [1.8, -0.9, -3.5, -6.1, -8.7]) {
      const pilaster = new THREE.Mesh(buttressGeo, brightChurchTrimMat);
      pilaster.position.set(side * 3.36, 3.5, bz);
      chapelGroup.add(pilaster);
    }

    // 4 tall glowing Gothic windows on each long side of the nave
    for (const wz of naveWindowZs) {
      const pane = new THREE.Mesh(sideWinGeo, stainedExteriorMat);
      pane.position.set(side * 3.34, 4.55, wz);
      pane.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
      chapelGroup.add(pane);

      const archTop = new THREE.Mesh(sideArchGeo, stainedExteriorMat);
      archTop.position.set(side * 3.34, 5.87, wz);
      archTop.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
      chapelGroup.add(archTop);
    }
  }

  // Soaring Pitched Cathedral Gable Roof (spanning full 12.2m length!) with Gilded Roof Ridge
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.9, 0);
  roofShape.lineTo(0, 3.35);
  roofShape.lineTo(3.9, 0);
  roofShape.closePath();
  const chapelRoof = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roofShape, { depth: 12.2, bevelEnabled: false }),
    brightChurchRoofMat
  );
  chapelRoof.position.set(0, 6.45, -9.7);
  chapelRoof.castShadow = !isMobile;
  chapelGroup.add(chapelRoof);

  // Gilded roof spine trim & front gable gold cornice
  const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 12.25), goldMat);
  roofRidge.position.set(0, 9.85, -3.6);
  chapelGroup.add(roofRidge);

  // Twin Graceful Front Gothic Bell Turrets Flanking the Bright Ivory Facade
  for (const side of [-1, 1]) {
    const turretBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 8.6, 1.55),
      brightChurchTrimMat
    );
    turretBase.position.set(side * 3.25, 4.6, 1.75);
    chapelGroup.add(turretBase);

    const turretBelt = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.2, 1.75), goldMat);
    turretBelt.position.set(side * 3.25, 8.92, 1.75);
    chapelGroup.add(turretBelt);

    const turretSpire = new THREE.Mesh(
      new THREE.ConeGeometry(1.02, 3.6, 8),
      brightChurchRoofMat
    );
    turretSpire.position.set(side * 3.25, 10.8, 1.75);
    chapelGroup.add(turretSpire);

    const miniCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), goldMat);
    miniCrossV.position.set(side * 3.25, 12.85, 1.75);
    chapelGroup.add(miniCrossV);
    const miniCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.1), goldMat);
    miniCrossH.position.set(side * 3.25, 12.98, 1.75);
    chapelGroup.add(miniCrossH);

    // Tall glowing front lancet window on each tower
    const towerWin = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 2.2), stainedExteriorMat);
    towerWin.position.set(side * 3.25, 6.3, 2.54);
    chapelGroup.add(towerWin);
  }

  // Central Gable Spire + Brilliant Radiant Golden Cross Crowning the Basilica
  const spireBase = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.35, 0.9), brightChurchTrimMat);
  spireBase.position.set(0, 10.1, 2.15);
  chapelGroup.add(spireBase);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.35, 0.24), radiantCrossMat);
  crossV.position.set(0, 11.9, 2.15);
  chapelGroup.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 0.24), radiantCrossMat);
  crossH.position.set(0, 12.3, 2.15);
  chapelGroup.add(crossH);

  const crossHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffe694,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  crossHalo.scale.set(4.8, 4.8, 1);
  crossHalo.position.set(0, 12.22, 2.2);
  chapelGroup.add(crossHalo);

  // Grand Luminous Stained-Glass Rose Window & Golden Rim above the Entrance Portico
  const chapelRose = new THREE.Mesh(
    new THREE.CircleGeometry(1.22, 32),
    new THREE.MeshBasicMaterial({ map: textures.roseWindowAlbedo })
  );
  chapelRose.position.set(0, 5.75, 2.24);
  chapelGroup.add(chapelRose);

  const roseOuterRing = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.08, 8, 32), goldMat);
  roseOuterRing.position.set(0, 5.75, 2.24);
  chapelGroup.add(roseOuterRing);

  // Warm Radiant Golden Open Sanctuary Portal Doorway & Pointed Arch Pediment
  const doorwayGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 3.45),
    new THREE.MeshBasicMaterial({ color: 0xfff0be })
  );
  doorwayGlow.position.set(0, 2.02, 2.23);
  chapelGroup.add(doorwayGlow);

  // Flanking Cream-Marble Entrance Portico Columns & Gilded Capitals
  for (const side of [-1, 1]) {
    for (const offset of [1.45, 2.05]) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 3.8, 10),
        brightChurchTrimMat
      );
      col.position.set(side * offset, 2.2, 2.48);
      chapelGroup.add(col);
      const colCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.46), goldMat);
      colCap.position.set(side * offset, 4.12, 2.48);
      chapelGroup.add(colCap);
    }
  }
  const porticoLintel = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.32, 0.95),
    brightChurchTrimMat
  );
  porticoLintel.position.set(0, 4.28, 2.48);
  chapelGroup.add(porticoLintel);

  // Warm Christmas wreath welcoming visitors above the Basilica doorway
  const chapelWreath = buildChristmasWreath(0.48);
  chapelWreath.position.set(0, 4.28, 2.98);
  chapelGroup.add(chapelWreath);

  const chapelLight = new THREE.PointLight(0xffe09c, 12.8, 26, 1.35);
  chapelLight.position.set(0, 4.2, 4.2);
  chapelGroup.add(chapelLight);
  group.add(chapelGroup);

  // Large, crystal-clear NHÀ THỜ signboard positioned cleanly in open air above the chapel entrance
  const chapelSign = createSignboardSprite(
    'NHÀ THỜ',
    'Cầu nguyện một mình',
    '#FBBF24',
    'rgba(245, 158, 11, 0.55)'
  );
  chapelSign.position.set(-9.4, 5.2, -3.5);
  group.add(chapelSign);

  // Chapel Portal Trigger Ring & Click Proxy (covers elongated basilica + large signboard)
  const chapelPortalPos = new THREE.Vector3(-10.1, 0, -5.0);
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
    new THREE.BoxGeometry(9.5, 12.5, 14.5),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  chapelHitProxy.position.set(-13.2, 5.5, -9.8);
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

  // Hanging glowing lanterns under pavilion eaves
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lan = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 10, 10),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfde68a : 0x5eead4 })
    );
    lan.position.set(Math.sin(a) * 3.85, 3.65, Math.cos(a) * 3.85);
    recGroup.add(lan);
  }

  // Cozy Christmas wreath above the Recreation Pavilion doorway
  const recWreath = buildChristmasWreath(0.46);
  recWreath.position.set(0, 3.38, 2.52);
  recGroup.add(recWreath);

  const recLight = new THREE.PointLight(0x6ee7d8, 6.8, 18, 1.5);
  recLight.position.set(0, 2.8, 3.2);
  recGroup.add(recLight);
  group.add(recGroup);

  // Large, crystal-clear KHU VUI CHƠI signboard positioned cleanly in open air above the pavilion entrance
  const recSign = createSignboardSprite(
    'KHU VUI CHƠI',
    'Sảnh chờ & giải trí',
    '#5EEAD4',
    'rgba(45, 212, 191, 0.52)'
  );
  recSign.position.set(9.4, 4.45, -3.6);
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
    // Keep front camera corridor, pilgrimage promenade, extended basilica & Thánh Địa La Vang 100% clear
    if (tz > 12 && Math.abs(tx) < 11) continue;
    if (Math.hypot(tx - LA_VANG_POS.x, tz - LA_VANG_POS.z) < 13.5) continue;
    if (Math.hypot(tx - -14.8, tz - -12.4) < 9.5) continue;
    if (tx < -9 && tx > -22 && tz > -2 && tz < 6.5) continue;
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
        gl_PointSize = (20.0 + aSeed * 20.0) * uPixelRatio / max(1.0, -mv.z);
        vAlpha = 0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * (1.8 + aSeed * 1.4) + aSeed * 30.0));
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vSeed;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        vec3 col = mix(vec3(1.0, 0.82, 0.38), vec3(0.55, 0.96, 0.85), step(0.58, vSeed));
        gl_FragColor = vec4(col, glow * vAlpha * 0.88);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  group.add(fireflies);

  // --- 8. Warm/Cool Atmospheric Lighting Rig (Mobile-optimized light budget) ---
  group.add(new THREE.HemisphereLight(0x8899d6, 0x2b2019, isMobile ? 1.08 : 0.92));
  const moonKey = new THREE.DirectionalLight(0xffd7a8, isMobile ? 1.6 : 1.45);
  moonKey.position.set(12, 22, 16);
  moonKey.castShadow = !isMobile;
  if (!isMobile) {
    moonKey.shadow.mapSize.set(1024, 1024);
    moonKey.shadow.camera.near = 2;
    moonKey.shadow.camera.far = 55;
    moonKey.shadow.camera.left = -28;
    moonKey.shadow.camera.right = 22;
    moonKey.shadow.camera.top = 22;
    moonKey.shadow.camera.bottom = -22;
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.025;
  }
  group.add(moonKey);

  if (!isMobile) {
    const plazaLamp = new THREE.PointLight(0xffb454, 4.2, 16, 1.5);
    plazaLamp.position.set(0, 3.6, 5.8);
    group.add(plazaLamp);
  }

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

  // Strict solid collision barriers (player can admire the pond right from the rim but NEVER walk into water)
  const obstacles: HubCircleObstacle[] = [
    {
      x: HUB_POND_CONFIG.centerX,
      z: HUB_POND_CONFIG.centerZ,
      radius: HUB_POND_CONFIG.collisionRadius,
      isPond: true,
    },
    { x: 0, z: 2.2, radius: 0.45 }, // Center wooden signpost
    { x: 8.4, z: 6.0, radius: 1.05 }, // Stone campfire pit
    { x: -6.4, z: 7.4, radius: 1.35 }, // Left front Christmas tree
    { x: 6.4, z: 7.4, radius: 1.35 }, // Right front Christmas tree
    { x: -5.2, z: -9.8, radius: 1.75 }, // Left back Christmas tree
    { x: 5.2, z: -9.8, radius: 1.75 }, // Right back Christmas tree
    ...laVangShrine.obstacles, // Linh Đài Dais, Historic Bell Tower, Ancient Banyan Trunk
  ];

  return {
    group,
    fog: new THREE.FogExp2(0x161724, 0.0115),
    backgroundColor: new THREE.Color(0x161724),
    exposure: 1.18,
    spawnPosition: new THREE.Vector3(0, 0, 8.6),
    spawnYaw: Math.PI, // Facing forward (-Z) toward the two diverging pathways & Hòn Non Bộ pond
    walkBounds: {
      minX: -34.5,
      maxX: 16.5,
      minZ: -12.5,
      maxZ: 14.5,
      floorY: 0,
    },
    obstacles,
    portals,
    clickablePortals: [chapelHitProxy, recHitProxy],
    grottoSeats: allHubStoneSeats,
    clickableGrottoBenches: allClickableBenches,
    clickablePets: courtyardPets.clickablePets,
    laVangWalkTarget: laVangShrine.walkTarget,
    laVangZone: {
      center: laVangShrine.plazaCenter,
      radius: laVangShrine.zoneRadius,
      statueLookAt: laVangShrine.statueLookAt,
    },
    interactWithPet: courtyardPets.interactWithPet,
    update: (elapsed: number, delta: number, playerPos: THREE.Vector3) => {
      ffMat.uniforms.uTime.value = elapsed;
      hubChristmas.update(elapsed);
      koiPond.update(elapsed, delta);
      courtyardPets.update(elapsed, delta, playerPos);
      chillGarden.update(elapsed, delta);
      laVangShrine.update(elapsed);
      portals.forEach((p, idx) => {
        const dist = Math.hypot(playerPos.x - p.position.x, playerPos.z - p.position.z);
        const nearBoost = THREE.MathUtils.clamp(1 - dist / 6.5, 0, 1);
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.6 + idx * 1.8);
        p.ringMat.opacity = 0.42 + pulse * 0.22 + nearBoost * 0.34;
        const sc = 1.0 + pulse * 0.06 + nearBoost * 0.14;
        p.ringMesh.scale.setScalar(sc);
        p.beaconLight.intensity = 6.6 + pulse * 1.2 + nearBoost * 3.0;
      });
    },
  };
}
