import * as THREE from 'three';
import type { ProceduralTexturePack } from './proceduralTextures';

export interface ChurchExteriorHandle {
  group: THREE.Group;
  beaconLight: THREE.PointLight;
  setNightFactor: (nightFactor: number) => void;
}

/**
 * Creates a smooth pointed ogee/helmet dome (LatheGeometry) matching the three iconic
 * slate-teal domes in the reference church illustration.
 */
function createPointedHelmetDomeGeo(
  radius: number,
  height: number,
  radialSegments = 24
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let r: number;
    if (t < 0.12) {
      // Short crisp drum skirt
      r = radius * (0.98 + 0.02 * (t / 0.12));
    } else {
      const u = (t - 0.12) / 0.88;
      // Full rounded belly sweeping inward to a crisp Gothic pointed spire tip
      r = radius * Math.pow(Math.cos(u * Math.PI * 0.5), 0.78);
    }
    pts.push(new THREE.Vector2(Math.max(0.004, r), t * height));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a curved cream highlight rib hugging the exterior meridian of a pointed helmet dome.
 */
function createDomeRibGeo(radius: number, height: number, tubeRadius: number): THREE.TubeGeometry {
  const curvePts: THREE.Vector3[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r =
      t < 0.12
        ? radius * 1.01
        : radius * Math.pow(Math.cos(((t - 0.12) / 0.88) * Math.PI * 0.5), 0.78) + tubeRadius * 0.6;
    curvePts.push(new THREE.Vector3(0, t * height, Math.max(0.01, r)));
  }
  const curve = new THREE.CatmullRomCurve3(curvePts);
  return new THREE.TubeGeometry(curve, 14, tubeRadius, 6, false);
}

/**
 * Creates a pointed arch window shape (width w, total height h) centered horizontally at x=0, base y=0.
 */
function createArchedShape(w: number, h: number, pointed = false): THREE.Shape {
  const hw = w / 2;
  const springY = Math.max(0.1, h - hw * (pointed ? 1.15 : 1.0));
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, springY);
  if (pointed) {
    shape.quadraticCurveTo(hw * 0.85, h * 0.88, 0, h);
    shape.quadraticCurveTo(-hw * 0.85, h * 0.88, -hw, springY);
  } else {
    shape.absarc(0, springY, hw, 0, Math.PI, false);
  }
  shape.closePath();
  return shape;
}

/**
 * Creates a triangular crimson corner gablet shield (ExtrudeGeometry) crowning the belfry corners.
 */
function createCornerGabletGeo(w: number, h: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.quadraticCurveTo(w * 0.34, h * 0.56, 0, h);
  shape.quadraticCurveTo(-w * 0.34, h * 0.56, -w / 2, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the redesigned 3D Church Exterior matching the user's reference architecture:
 * - Warm ivory-cream stucco walls + dusty rose-blush plinths, pilasters, & crosses
 * - Deep burgundy-plum steep gabled nave roof with crimson-rose trim & corner gablets
 * - Iconic asymmetrical 3-tower silhouette:
 *     1. Tallest Central Crossing Ogee Dome + largest blush-stone Cross
 *     2. Tall Front-Left Bell Tower (lower arched window, open belfry, 4 crimson gablets, pointed dome & cross)
 *     3. Smaller Rear-Right Bell Turret rising from the nave roof (open belfry, crimson gablets, pointed dome & cross)
 * - Central front gabled facade with 8-spoke circular Rose Window & twin carved Gothic lotus finials
 * - Protruding gabled Entrance Portico with mahogany arched double door & 4 semicircular curved stone steps
 * - Flanking stylized olive-green courtyard bushes
 */
export function buildReferenceChurchExterior(
  textures: ProceduralTexturePack,
  isMobile: boolean
): ChurchExteriorHandle {
  const group = new THREE.Group();
  const radialSegs = isMobile ? 16 : 24;

  // =========================================================================
  // 1. HARMONIZED ARCHITECTURAL PBR MATERIAL PALETTE (1:1 REFERENCE MATCH)
  // =========================================================================
  const creamWallMat = new THREE.MeshStandardMaterial({
    color: 0xf5e6d5,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.015,
    roughness: 0.78,
    metalness: 0.02,
  });

  const blushStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd8a89c,
    roughness: 0.72,
    metalness: 0.04,
  });

  const sandstoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0xebc8b8,
    roughness: 0.62,
    metalness: 0.06,
  });

  const burgundyRoofMat = new THREE.MeshStandardMaterial({
    color: 0x52212d,
    roughness: 0.58,
    metalness: 0.1,
  });

  const crimsonAccentMat = new THREE.MeshStandardMaterial({
    color: 0x9a3d4c,
    roughness: 0.54,
    metalness: 0.08,
  });

  const slateDomeMat = new THREE.MeshStandardMaterial({
    color: 0x2f4751,
    roughness: 0.36,
    metalness: 0.34,
  });

  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x456e78,
    emissive: 0xd99b43,
    emissiveIntensity: 0.14,
    roughness: 0.18,
    metalness: 0.24,
  });

  const darkVoidMat = new THREE.MeshStandardMaterial({
    color: 0x16272e,
    roughness: 0.9,
    metalness: 0.04,
  });

  const mahoganyDoorMat = new THREE.MeshStandardMaterial({
    color: 0x7c3a29,
    roughness: 0.56,
    metalness: 0.08,
  });

  const brassHandleMat = new THREE.MeshStandardMaterial({
    color: 0xe6b96c,
    roughness: 0.28,
    metalness: 0.85,
  });

  const crossStoneMat = new THREE.MeshStandardMaterial({
    color: 0xe4b8a8,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.18,
    roughness: 0.48,
    metalness: 0.14,
  });

  const bushLightMat = new THREE.MeshStandardMaterial({
    color: 0x7e9929,
    roughness: 0.86,
    metalness: 0.02,
  });

  const bushDarkMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d1d,
    roughness: 0.9,
    metalness: 0.02,
  });

  // =========================================================================
  // HELPER BUILDERS (CROSS, LOTUS FINIAL, ARCHED WINDOW, DOME ASSEMBLY)
  // =========================================================================
  const buildStoneCross = (scale: number): THREE.Group => {
    const cg = new THREE.Group();
    const ped1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.62 * scale, 0.2 * scale, 0.62 * scale),
      blushStoneMat
    );
    ped1.position.y = 0.1 * scale;
    cg.add(ped1);

    const ped2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.42 * scale, 0.18 * scale, 0.42 * scale),
      crimsonAccentMat
    );
    ped2.position.y = 0.26 * scale;
    cg.add(ped2);

    const vBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * scale, 1.65 * scale, 0.24 * scale),
      crossStoneMat
    );
    vBeam.position.y = 1.12 * scale;
    vBeam.castShadow = !isMobile;
    cg.add(vBeam);

    const hBeam = new THREE.Mesh(
      new THREE.BoxGeometry(1.12 * scale, 0.24 * scale, 0.24 * scale),
      crossStoneMat
    );
    hBeam.position.y = 1.44 * scale;
    hBeam.castShadow = !isMobile;
    cg.add(hBeam);

    return cg;
  };

  const buildPointedDomeAssembly = (
    radius: number,
    height: number,
    crossScale: number,
    withHalo = false
  ): THREE.Group => {
    const dg = new THREE.Group();

    const domeGeo = createPointedHelmetDomeGeo(radius, height, radialSegs);
    const domeMesh = new THREE.Mesh(domeGeo, slateDomeMat);
    domeMesh.castShadow = !isMobile;
    domeMesh.receiveShadow = true;
    dg.add(domeMesh);

    // 4 curved sandstone highlight ribs defining the sculpted lobes of the dome
    const ribGeo = createDomeRibGeo(radius, height, Math.max(0.045, radius * 0.052));
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(ribGeo, sandstoneTrimMat);
      rib.rotation.y = (r * Math.PI) / 2 + Math.PI / 4;
      dg.add(rib);
    }

    // Subtle dark arched dormer accent on front & back of the dome (matching reference)
    const dormerShape = createArchedShape(radius * 0.74, height * 0.38, true);
    const dormerGeo = new THREE.ExtrudeGeometry(dormerShape, { depth: 0.14, bevelEnabled: false });
    for (const dir of [1, -1]) {
      const dormer = new THREE.Mesh(dormerGeo, darkVoidMat);
      dormer.position.set(0, height * 0.14, dir * (radius * 0.85));
      if (dir === -1) dormer.rotation.y = Math.PI;
      dormer.rotation.x = dir * -0.22;
      dg.add(dormer);
    }

    // Stepped finial base & stone cross
    const cross = buildStoneCross(crossScale);
    cross.position.y = height - 0.05;
    dg.add(cross);

    if (withHalo) {
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.glowSprite,
          color: 0xffdf85,
          transparent: true,
          opacity: 0.38,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.name = 'crossHaloSprite';
      halo.scale.set(3.4, 3.4, 1);
      halo.position.set(0, height + 1.35 * crossScale, 0.12);
      dg.add(halo);
    }

    return dg;
  };

  /** Sculpted open tulip/lotus Gothic finial crowning the twin front facade columns */
  const buildLotusFinial = (): THREE.Group => {
    const fg = new THREE.Group();
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.68), sandstoneTrimMat);
    collar.position.y = 0.09;
    fg.add(collar);

    const innerCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 0.72, 10),
      darkVoidMat
    );
    innerCore.position.y = 0.52;
    fg.add(innerCore);

    // 4 graceful arched stone ribs wrapping the dark inner core into a pointed bud
    const petalPts = [
      new THREE.Vector3(0, 0.14, 0.28),
      new THREE.Vector3(0, 0.52, 0.34),
      new THREE.Vector3(0, 0.92, 0.18),
      new THREE.Vector3(0, 1.12, 0),
    ];
    const petalCurve = new THREE.CatmullRomCurve3(petalPts);
    const petalGeo = new THREE.TubeGeometry(petalCurve, 10, 0.068, 6, false);
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(petalGeo, creamWallMat);
      p.rotation.y = (i * Math.PI) / 2;
      fg.add(p);
    }

    const tipBud = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), sandstoneTrimMat);
    tipBud.position.y = 1.15;
    fg.add(tipBud);
    return fg;
  };

  /** Arched recessed stained-glass window with cream stone surround & optional cross mullions */
  const buildArchedWindow = (w: number, h: number, withMullions: boolean): THREE.Group => {
    const wg = new THREE.Group();

    const frameShape = createArchedShape(w + 0.24, h + 0.18, true);
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: 0.16,
      bevelEnabled: false,
    });
    const frameMesh = new THREE.Mesh(frameGeo, blushStoneMat);
    wg.add(frameMesh);

    const glassShape = createArchedShape(w, h, true);
    const glassGeo = new THREE.ShapeGeometry(glassShape, 12);
    const glassMesh = new THREE.Mesh(glassGeo, windowGlassMat);
    glassMesh.position.z = 0.165;
    wg.add(glassMesh);

    // Cream window sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.12, 0.28), sandstoneTrimMat);
    sill.position.set(0, -0.02, 0.08);
    wg.add(sill);

    if (withMullions) {
      const vMullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, h * 0.94, 0.04),
        creamWallMat
      );
      vMullion.position.set(0, h * 0.47, 0.18);
      wg.add(vMullion);

      const hMullion = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.94, 0.065, 0.04),
        creamWallMat
      );
      hMullion.position.set(0, h * 0.56, 0.18);
      wg.add(hMullion);
    }

    return wg;
  };

  // =========================================================================
  // 2. MAIN BASILICA NAVE & FOUNDATION PLINTH (y = 0.0 -> 8.55, z = -7.0..+2.05)
  // =========================================================================
  // Blush-stone foundation plinth seated flush on y = 0.000
  const navePlinth = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.68, 9.4), blushStoneMat);
  navePlinth.position.set(0, 0.34, -2.45);
  navePlinth.receiveShadow = true;
  group.add(navePlinth);

  // Cream main nave body
  const naveBody = new THREE.Mesh(new THREE.BoxGeometry(5.32, 4.65, 9.05), creamWallMat);
  naveBody.position.set(0, 2.98, -2.45);
  naveBody.castShadow = !isMobile;
  naveBody.receiveShadow = true;
  group.add(naveBody);

  // Side nave pilasters, horizontal stone belts, and 3 arched windows per side
  const sidePilasterZs = [0.85, -1.55, -3.95, -6.45];
  const sideWindowZs = [-0.35, -2.75, -5.2];
  for (const side of [-1, 1]) {
    // Low protruding side-wall plinth rail
    const plinthBelt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 9.35), sandstoneTrimMat);
    plinthBelt.position.set(side * 2.8, 0.72, -2.45);
    group.add(plinthBelt);

    // Side upper eave cornice
    const eaveCornice = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 9.4), crimsonAccentMat);
    eaveCornice.position.set(side * 2.82, 5.26, -2.45);
    group.add(eaveCornice);

    for (const pz of sidePilasterZs) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.44, 4.95, 0.44), creamWallMat);
      pilaster.position.set(side * 2.74, 2.82, pz);
      pilaster.castShadow = !isMobile;
      group.add(pilaster);

      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56), blushStoneMat);
      belt.position.set(side * 2.74, 2.1, pz);
      group.add(belt);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.54), sandstoneTrimMat);
      cap.position.set(side * 2.74, 5.28, pz);
      group.add(cap);
    }

    for (const wz of sideWindowZs) {
      const win = buildArchedWindow(0.95, 1.85, false);
      win.position.set(side * 2.66, 1.82, wz);
      win.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
      group.add(win);
    }
  }

  // Steep Burgundy-Plum Pitched Nave Roof (z = -7.25 to +2.15)
  const naveRoofShape = new THREE.Shape();
  naveRoofShape.moveTo(-3.1, 0);
  naveRoofShape.lineTo(0, 3.45);
  naveRoofShape.lineTo(3.1, 0);
  naveRoofShape.closePath();

  const naveRoof = new THREE.Mesh(
    new THREE.ExtrudeGeometry(naveRoofShape, { depth: 9.45, bevelEnabled: false }),
    burgundyRoofMat
  );
  naveRoof.position.set(0, 5.18, -7.25);
  naveRoof.castShadow = !isMobile;
  naveRoof.receiveShadow = true;
  group.add(naveRoof);

  // Subtle decorative crimson side-aisle brow molding along right roof eave (as seen in reference)
  const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 7.6), crimsonAccentMat);
  rightBrow.position.set(2.94, 5.16, -2.6);
  rightBrow.rotation.z = -0.35;
  group.add(rightBrow);

  // =========================================================================
  // 3. CENTRAL FRONT GABLED FACADE, ROSE WINDOW & TWIN LOTUS FINIALS (z = +2.05)
  // =========================================================================
  // Steep triangular cream gable wall closing the front of the nave cleanly
  const frontGableShape = new THREE.Shape();
  frontGableShape.moveTo(-2.68, 0);
  frontGableShape.lineTo(2.68, 0);
  frontGableShape.lineTo(2.68, 5.22);
  frontGableShape.lineTo(0, 8.55);
  frontGableShape.lineTo(-2.68, 5.22);
  frontGableShape.closePath();

  const frontGableWall = new THREE.Mesh(
    new THREE.ExtrudeGeometry(frontGableShape, { depth: 0.42, bevelEnabled: false }),
    creamWallMat
  );
  frontGableWall.position.set(0, 0.0, 1.88);
  frontGableWall.castShadow = !isMobile;
  frontGableWall.receiveShadow = true;
  group.add(frontGableWall);

  // Subtle dusty-blush recessed front facade panel for warm illustrated contrast
  const facadeInset = new THREE.Mesh(new THREE.BoxGeometry(4.42, 4.75, 0.08), blushStoneMat);
  facadeInset.position.set(0, 2.95, 2.3);
  group.add(facadeInset);

  // Thick overhanging burgundy gable roof bargeboards forming the iconic steep V-peak
  const bargeLen = Math.hypot(3.05, 3.55);
  const bargeAngle = Math.atan2(3.55, 3.05);
  for (const side of [-1, 1]) {
    const bargeOuter = new THREE.Mesh(
      new THREE.BoxGeometry(bargeLen + 0.22, 0.28, 0.56),
      burgundyRoofMat
    );
    bargeOuter.position.set(side * 1.48, 6.96, 2.26);
    bargeOuter.rotation.z = -side * bargeAngle;
    group.add(bargeOuter);

    const bargeTrim = new THREE.Mesh(
      new THREE.BoxGeometry(bargeLen, 0.14, 0.44),
      sandstoneTrimMat
    );
    bargeTrim.position.set(side * 1.46, 6.77, 2.28);
    bargeTrim.rotation.z = -side * bargeAngle;
    group.add(bargeTrim);
  }

  // Small dark arched attic vent right beneath the front gable peak
  const atticVent = new THREE.Mesh(
    new THREE.ShapeGeometry(createArchedShape(0.56, 0.72, true), 10),
    darkVoidMat
  );
  atticVent.position.set(0, 7.12, 2.33);
  group.add(atticVent);

  // Twin Front Corner Pilaster Columns + Signature Ornate Carved Lotus Finials
  for (const side of [-1, 1]) {
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.68), blushStoneMat);
    colBase.position.set(side * 2.58, 0.36, 2.16);
    group.add(colBase);

    const colShaft = new THREE.Mesh(new THREE.BoxGeometry(0.56, 4.95, 0.56), creamWallMat);
    colShaft.position.set(side * 2.58, 3.16, 2.16);
    colShaft.castShadow = !isMobile;
    group.add(colShaft);

    for (const bandY of [2.15, 4.15, 5.56]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.15, 0.72), sandstoneTrimMat);
      band.position.set(side * 2.58, bandY, 2.16);
      group.add(band);
    }

    const finial = buildLotusFinial();
    finial.position.set(side * 2.58, 5.64, 2.16);
    group.add(finial);
  }

  // Signature 8-Spoke Circular Rose Window centered in the Front Gable (y = 5.58, z = +2.34)
  const roseGroup = new THREE.Group();
  roseGroup.position.set(0, 5.58, 2.32);

  const roseOuterBlush = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.13, 10, 28),
    blushStoneMat
  );
  roseGroup.add(roseOuterBlush);

  const roseInnerCream = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.08, 10, 28),
    creamWallMat
  );
  roseInnerCream.position.z = 0.05;
  roseGroup.add(roseInnerCream);

  const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(0.94, 28), windowGlassMat);
  roseGlass.position.z = 0.03;
  roseGroup.add(roseGlass);

  // 8 crisp radial cream stone spokes + central ring hub (exact match to reference!)
  const spokeGeo = new THREE.BoxGeometry(0.085, 1.84, 0.06);
  for (let s = 0; s < 4; s++) {
    const spoke = new THREE.Mesh(spokeGeo, creamWallMat);
    spoke.rotation.z = (s * Math.PI) / 4;
    spoke.position.z = 0.07;
    roseGroup.add(spoke);
  }
  const roseHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 16), creamWallMat);
  roseHub.rotation.x = Math.PI / 2;
  roseHub.position.z = 0.075;
  roseGroup.add(roseHub);
  group.add(roseGroup);

  // =========================================================================
  // 4. PROTRUDING GABLED ENTRANCE PORCH (PORTICO) & 4 SEMICIRCULAR CURVED STEPS
  // =========================================================================
  const porchGroup = new THREE.Group();
  porchGroup.position.set(0, 0, 2.3);

  // Porch body & gable pediment
  const porchWallShape = new THREE.Shape();
  porchWallShape.moveTo(-1.68, 0);
  porchWallShape.lineTo(1.68, 0);
  porchWallShape.lineTo(1.68, 2.65);
  porchWallShape.lineTo(0, 4.12);
  porchWallShape.lineTo(-1.68, 2.65);
  porchWallShape.closePath();

  const porchBody = new THREE.Mesh(
    new THREE.ExtrudeGeometry(porchWallShape, { depth: 1.05, bevelEnabled: false }),
    creamWallMat
  );
  porchBody.castShadow = !isMobile;
  porchBody.receiveShadow = true;
  porchGroup.add(porchBody);

  // Porch overhanging pitched burgundy roof
  const porchRoofLen = Math.hypot(1.88, 1.62);
  const porchRoofAngle = Math.atan2(1.62, 1.88);
  for (const side of [-1, 1]) {
    const pr = new THREE.Mesh(
      new THREE.BoxGeometry(porchRoofLen + 0.18, 0.22, 1.38),
      burgundyRoofMat
    );
    pr.position.set(side * 0.92, 3.44, 0.56);
    pr.rotation.z = -side * porchRoofAngle;
    porchGroup.add(pr);

    const prTrim = new THREE.Mesh(
      new THREE.BoxGeometry(porchRoofLen, 0.12, 1.24),
      sandstoneTrimMat
    );
    prTrim.position.set(side * 0.9, 3.28, 0.58);
    prTrim.rotation.z = -side * porchRoofAngle;
    porchGroup.add(prTrim);
  }

  // Tiny sculpted blush-stone fleur-de-lis crest in the porch gable tympanum
  const crestDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), blushStoneMat);
  crestDiamond.scale.set(0.85, 1.25, 0.45);
  crestDiamond.position.set(0, 3.35, 1.08);
  porchGroup.add(crestDiamond);

  // Deep recessed Gothic arched doorway opening + warm mahogany arched double doors
  const outerArchTrim = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createArchedShape(1.92, 2.62, false), {
      depth: 0.16,
      bevelEnabled: false,
    }),
    blushStoneMat
  );
  outerArchTrim.position.set(0, 0.48, 0.96);
  porchGroup.add(outerArchTrim);

  const archRecess = new THREE.Mesh(
    new THREE.ShapeGeometry(createArchedShape(1.54, 2.38, false), 18),
    darkVoidMat
  );
  archRecess.position.set(0, 0.48, 1.13);
  porchGroup.add(archRecess);

  const woodDoor = new THREE.Mesh(
    new THREE.ShapeGeometry(createArchedShape(1.34, 2.08, false), 16),
    mahoganyDoorMat
  );
  woodDoor.position.set(0, 0.48, 1.15);
  porchGroup.add(woodDoor);

  // Door center split seam & twin brass handles
  const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.98, 0.03), darkVoidMat);
  doorSeam.position.set(0, 1.48, 1.16);
  porchGroup.add(doorSeam);

  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassHandleMat);
    handle.position.set(side * 0.16, 1.38, 1.18);
    porchGroup.add(handle);

    // Signature twin small crimson-burgundy rectangular plaques flanking the arched door
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.06), crimsonAccentMat);
    plaque.position.set(side * 1.24, 1.56, 1.07);
    porchGroup.add(plaque);
  }

  // 4 Graceful Curved Semicircular Stone Entry Steps fanning out to y = 0.000!
  const stepSpecs = [
    { r: 2.48, y: 0.065, h: 0.13, mat: blushStoneMat },
    { r: 2.2, y: 0.195, h: 0.13, mat: sandstoneTrimMat },
    { r: 1.92, y: 0.325, h: 0.13, mat: blushStoneMat },
    { r: 1.66, y: 0.455, h: 0.13, mat: creamWallMat },
  ];
  for (const st of stepSpecs) {
    const stepGeo = new THREE.CylinderGeometry(
      st.r,
      st.r + 0.04,
      st.h,
      isMobile ? 16 : 24,
      1,
      false,
      -Math.PI / 2,
      Math.PI
    );
    const stepMesh = new THREE.Mesh(stepGeo, st.mat);
    stepMesh.position.set(0, st.y, 0.92);
    stepMesh.receiveShadow = true;
    porchGroup.add(stepMesh);
  }

  group.add(porchGroup);

  // =========================================================================
  // 5. TOWER 1 — TALLEST CENTRAL CROSSING DOME & LARGEST CROSS (x = 0, z = +0.2)
  // =========================================================================
  const centralTower = new THREE.Group();
  centralTower.position.set(0, 0, 0.2);

  // Square blush-cream drum rising cleanly behind the front gable apex
  const cDrum = new THREE.Mesh(new THREE.BoxGeometry(3.15, 2.75, 3.15), blushStoneMat);
  cDrum.position.y = 7.75;
  cDrum.castShadow = !isMobile;
  centralTower.add(cDrum);

  const cDrumCream = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.55, 3.22), creamWallMat);
  cDrumCream.position.y = 7.75;
  centralTower.add(cDrumCream);

  // Protruding burgundy & crimson drum cornice
  const cCornice1 = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.24, 3.55), burgundyRoofMat);
  cCornice1.position.y = 9.08;
  centralTower.add(cCornice1);

  const cCornice2 = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.18, 3.32), crimsonAccentMat);
  cCornice2.position.y = 8.92;
  centralTower.add(cCornice2);

  // Grand pointed slate-teal ogee helmet dome + tallest cross (~14.5m top!)
  const centralDome = buildPointedDomeAssembly(1.62, 3.38, 1.22, true);
  centralDome.position.y = 9.16;
  centralTower.add(centralDome);
  group.add(centralTower);

  // =========================================================================
  // 6. TOWER 2 — TALL FRONT-LEFT BELL TOWER (x = -3.45, z = +0.85)
  // =========================================================================
  const leftTower = new THREE.Group();
  leftTower.position.set(-3.45, 0, 0.85);

  // Lower plinth & cream story
  const ltPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.72, 2.48), blushStoneMat);
  ltPlinth.position.y = 0.36;
  ltPlinth.receiveShadow = true;
  leftTower.add(ltPlinth);

  const ltLower = new THREE.Mesh(new THREE.BoxGeometry(2.18, 4.18, 2.22), creamWallMat);
  ltLower.position.y = 2.8;
  ltLower.castShadow = !isMobile;
  ltLower.receiveShadow = true;
  leftTower.add(ltLower);

  // Arched teal stained-glass windows on front & left of lower tower story
  const ltWinFront = buildArchedWindow(1.06, 2.1, true);
  ltWinFront.position.set(0, 1.38, 1.12);
  leftTower.add(ltWinFront);

  const ltWinLeft = buildArchedWindow(0.95, 1.95, true);
  ltWinLeft.position.set(-1.1, 1.42, 0);
  ltWinLeft.rotation.y = -Math.PI / 2;
  leftTower.add(ltWinLeft);

  // Mid-level overhanging cornice ledge separating lower story & open belfry
  const ltLedge = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.24, 2.58), sandstoneTrimMat);
  ltLedge.position.y = 4.98;
  leftTower.add(ltLedge);

  const ltLedgeUnder = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 2.4), blushStoneMat);
  ltLedgeUnder.position.y = 4.82;
  leftTower.add(ltLedgeUnder);

  // Upper Belfry Story with 4 sturdy corner piers & tall dark open arched bell openings
  const belfryCore = new THREE.Mesh(new THREE.BoxGeometry(1.96, 3.55, 1.96), creamWallMat);
  belfryCore.position.y = 6.84;
  belfryCore.castShadow = !isMobile;
  leftTower.add(belfryCore);

  const ltArchVoidGeo = new THREE.ShapeGeometry(createArchedShape(0.92, 2.55, false), 14);
  for (let sideIdx = 0; sideIdx < 4; sideIdx++) {
    const angle = (sideIdx * Math.PI) / 2;
    const archVoid = new THREE.Mesh(ltArchVoidGeo, darkVoidMat);
    archVoid.position.set(Math.sin(angle) * 0.995, 5.58, Math.cos(angle) * 0.995);
    archVoid.rotation.y = angle;
    leftTower.add(archVoid);

    // Small sill under each belfry arch
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.18), blushStoneMat);
    sill.position.set(Math.sin(angle) * 1.02, 5.54, Math.cos(angle) * 1.02);
    sill.rotation.y = angle;
    leftTower.add(sill);
  }

  // Signature 4 Crimson-Rose Corner Gablets crowning the Left Belfry!
  const ltGabletGeo = createCornerGabletGeo(0.92, 1.15, 0.18);
  const ltGabletInnerGeo = createCornerGabletGeo(0.54, 0.68, 0.2);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const gabGroup = new THREE.Group();
      gabGroup.position.set(sx * 0.92, 8.2, sz * 0.92);
      gabGroup.rotation.y = Math.atan2(sx, sz);

      const gab = new THREE.Mesh(ltGabletGeo, crimsonAccentMat);
      gabGroup.add(gab);

      const gabInner = new THREE.Mesh(ltGabletInnerGeo, creamWallMat);
      gabInner.position.set(0, 0.06, 0.02);
      gabGroup.add(gabInner);
      leftTower.add(gabGroup);
    }
  }

  // Belfry top cap & slender pointed slate-teal ogee dome + medium Cross
  const ltTopCap = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.22, 2.26), burgundyRoofMat);
  ltTopCap.position.y = 8.66;
  leftTower.add(ltTopCap);

  const leftDome = buildPointedDomeAssembly(1.04, 2.68, 0.78, false);
  leftDome.position.y = 8.75;
  leftTower.add(leftDome);
  group.add(leftTower);

  // =========================================================================
  // 7. TOWER 3 — SMALLER REAR-RIGHT BELL TURRET (x = +2.15, z = -4.25)
  // =========================================================================
  const rearRightTower = new THREE.Group();
  rearRightTower.position.set(2.15, 0, -4.25);

  const rtShaft = new THREE.Mesh(new THREE.BoxGeometry(1.48, 3.1, 1.48), creamWallMat);
  rtShaft.position.y = 7.15;
  rtShaft.castShadow = !isMobile;
  rearRightTower.add(rtShaft);

  const rtArchGeo = new THREE.ShapeGeometry(createArchedShape(0.66, 1.52, false), 12);
  for (let sideIdx = 0; sideIdx < 4; sideIdx++) {
    const angle = (sideIdx * Math.PI) / 2;
    const voidMesh = new THREE.Mesh(rtArchGeo, darkVoidMat);
    voidMesh.position.set(Math.sin(angle) * 0.755, 6.72, Math.cos(angle) * 0.755);
    voidMesh.rotation.y = angle;
    rearRightTower.add(voidMesh);
  }

  // 4 Cute Crimson-Rose Corner Gablets on Rear-Right Belfry
  const rtGabletGeo = createCornerGabletGeo(0.68, 0.82, 0.14);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const gab = new THREE.Mesh(rtGabletGeo, crimsonAccentMat);
      gab.position.set(sx * 0.68, 8.35, sz * 0.68);
      gab.rotation.y = Math.atan2(sx, sz);
      rearRightTower.add(gab);
    }
  }

  const rtCap = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.18, 1.74), burgundyRoofMat);
  rtCap.position.y = 8.68;
  rearRightTower.add(rtCap);

  const rearRightDome = buildPointedDomeAssembly(0.8, 2.02, 0.62, false);
  rearRightDome.position.y = 8.74;
  rearRightTower.add(rearRightDome);
  group.add(rearRightTower);

  // =========================================================================
  // 8. FLANKING STYLIZED OLIVE-GREEN COURTYARD BUSHES (Matching Reference Corners)
  // =========================================================================
  const addBushCluster = (x: number, z: number, scale: number) => {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    const lobes: { lx: number; ly: number; lz: number; rx: number; ry: number; rz: number; dark: boolean }[] = [
      { lx: 0, ly: 0.72, lz: 0, rx: 0.65, ry: 0.82, rz: 0.62, dark: false },
      { lx: -0.58, ly: 0.48, lz: 0.25, rx: 0.48, ry: 0.56, rz: 0.48, dark: true },
      { lx: 0.42, ly: 0.52, lz: 0.36, rx: 0.52, ry: 0.6, rz: 0.5, dark: false },
    ];
    for (const l of lobes) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(1, isMobile ? 8 : 12, isMobile ? 6 : 10),
        l.dark ? bushDarkMat : bushLightMat
      );
      m.scale.set(l.rx * scale, l.ry * scale, l.rz * scale);
      m.position.set(l.lx * scale, l.ly * scale, l.lz * scale);
      m.castShadow = !isMobile;
      m.receiveShadow = true;
      bg.add(m);
    }
    group.add(bg);
  };

  addBushCluster(-4.85, 1.55, 1.15);
  addBushCluster(3.65, -0.8, 0.92);

  // Warm welcoming entrance porch beacon light + luminous night porch glow & ground pool
  const beaconLight = new THREE.PointLight(0xffcf7a, 6.5, 28, 1.3);
  beaconLight.position.set(0, 3.6, 4.6);
  group.add(beaconLight);

  const porchHaloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xffd27a,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const porchHalo = new THREE.Sprite(porchHaloMat);
  porchHalo.position.set(0, 2.55, 3.75);
  porchHalo.scale.set(3.4, 3.4, 1);
  group.add(porchHalo);

  const porchPoolMat = new THREE.MeshBasicMaterial({
    map: textures.glowSprite,
    color: 0xffcc70,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const porchPool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), porchPoolMat);
  porchPool.rotation.x = -Math.PI / 2;
  porchPool.position.set(0, 0.04, 5.2);
  group.add(porchPool);

  const crossHaloSprite = centralDome.getObjectByName('crossHaloSprite') as THREE.Sprite | undefined;

  return {
    group,
    beaconLight,
    setNightFactor: (nightFactor: number) => {
      // Crisp slate-teal glass by day -> bright cozy warm golden stained-glass & porch glow at night!
      windowGlassMat.emissiveIntensity = 0.08 + nightFactor * 1.65;
      crossStoneMat.emissiveIntensity = 0.08 + nightFactor * 1.15;
      porchHaloMat.opacity = 0.14 + nightFactor * 0.72;
      const pScale = 2.6 + nightFactor * 2.2;
      porchHalo.scale.set(pScale, pScale, 1);
      porchPoolMat.opacity = 0.03 + nightFactor * 0.48;
      if (crossHaloSprite) {
        (crossHaloSprite.material as THREE.SpriteMaterial).opacity =
          0.18 + nightFactor * 0.68;
      }
    },
  };
}
