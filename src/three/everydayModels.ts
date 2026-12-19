import * as THREE from 'three';
import {
  createBraidedWeaveTextures,
  createBrushedMetalTextures,
  createCalculatorLcdTexture,
  createKnurlBumpTexture,
  createLeatherTextures,
  createMatSpiralTexture,
  createPageEdgesTexture,
  createProductLabelTexture,
  createWatchDialTexture,
  createWeightCapTexture,
  createWoodGrainTextures,
} from './proceduralTextures';
import {
  type BuildContext,
  createDecalMaterial,
  getCachedResource,
  groundToY,
  makeRoundedBox,
  trackTex,
} from './modelUtils';

export function buildStationeryOffice(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const knurlBump = getCachedResource(ctx, 'knurl-bump', () =>
    createKnurlBumpTexture(ctx.maxAnisotropy)
  );
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    metalness: 0.9,
    roughness: 0.24,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a056, metalness: 0.94, roughness: 0.2 });

  // 1. Lay-Flat Hardcover Spiral A5 Notebook w/ Page Block Edges & Ribbon
  const bookGroup = new THREE.Group();
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xc24921, roughness: 0.82 });
  const pageTex = trackTex(ctx, createPageEdgesTexture(ctx.maxAnisotropy));
  const pagesMat = new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.92 });

  const frontCover = new THREE.Mesh(makeRoundedBox(0.64, 0.84, 0.024, 0.028, 0.005), linenMat);
  frontCover.position.z = 0.056;
  bookGroup.add(frontCover);
  const backCover = new THREE.Mesh(makeRoundedBox(0.64, 0.84, 0.024, 0.028, 0.005), linenMat);
  backCover.position.z = -0.056;
  bookGroup.add(backCover);
  const pageBlock = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.092), pagesMat);
  pageBlock.position.set(0.01, 0, 0);
  bookGroup.add(pageBlock);

  // Subtle debossed cover label band
  const coverLabelTex = trackTex(
    ctx,
    createProductLabelTexture('JOURNAL', '120gsm Dot Grid · A5', '#1B1917', '#FAF6EE', '#E05A2B', ctx.maxAnisotropy, {
      eyebrow: 'ARCHIVAL EDITION',
      footer: '192 NUMBERED PAGES',
    })
  );
  const coverBand = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.22), createDecalMaterial(coverLabelTex, 0.85, 0));
  coverBand.position.set(0.04, 0.14, 0.071);
  bookGroup.add(coverBand);

  // Double-loop wire spiral coils
  for (let i = 0; i < 9; i++) {
    const spiral = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 10, 18), metalMat);
    spiral.position.set(-0.325, -0.32 + i * 0.08, 0);
    spiral.rotation.y = Math.PI / 2;
    bookGroup.add(spiral);
  }
  // Bookmark ribbon tab
  const ribbon = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.14, 0.008),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 })
  );
  ribbon.position.set(0.14, -0.45, 0.02);
  bookGroup.add(ribbon);

  bookGroup.position.set(-0.38, 0, -0.08);
  bookGroup.rotation.set(-0.22, 0.28, 0);
  groundToY(bookGroup, 0);
  root.add(bookGroup);

  // 2. Retro-Modern Tactile Desktop Calculator w/ LCD & Solar Strip
  const calcGroup = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.42, metalness: 0.22 });
  const body = new THREE.Mesh(makeRoundedBox(0.56, 0.11, 0.76, 0.048, 0.014), bodyMat);
  calcGroup.add(body);

  // Recessed LCD bezel & monochrome LCD screen
  const lcdBezel = new THREE.Mesh(
    makeRoundedBox(0.47, 0.02, 0.19, 0.025, 0.005),
    new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.3 })
  );
  lcdBezel.position.set(0, 0.056, -0.22);
  calcGroup.add(lcdBezel);

  const lcdTex = trackTex(ctx, createCalculatorLcdTexture(ctx.maxAnisotropy));
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.14), createDecalMaterial(lcdTex, 0.22, 0.04));
  lcd.rotation.x = -Math.PI / 2;
  lcd.position.set(0, 0.068, -0.22);
  calcGroup.add(lcd);

  // Mini solar cell strip above keys
  const solar = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.008, 0.045),
    new THREE.MeshPhysicalMaterial({ color: 0x2c1b1d, roughness: 0.14, metalness: 0.35, clearcoat: 1 })
  );
  solar.position.set(0.13, 0.058, -0.09);
  calcGroup.add(solar);

  // Sculpted rounded-cap tactile mechanical keys
  const keyDark = new THREE.MeshStandardMaterial({ color: 0x3f4652, roughness: 0.48 });
  const keyLight = new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 0.56 });
  const keyAccent = new THREE.MeshStandardMaterial({ color: 0xc24921, roughness: 0.38 });
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const isAccent = r === 3 && c === 3;
      const isTop = r === 0;
      const key = new THREE.Mesh(
        makeRoundedBox(0.095, 0.04, 0.088, 0.018, 0.006),
        isAccent ? keyAccent : isTop ? keyDark : keyLight
      );
      key.position.set(-0.165 + c * 0.11, 0.072, 0.0 + r * 0.1);
      calcGroup.add(key);
    }
  }

  calcGroup.position.set(0.38, 0, 0.26);
  calcGroup.rotation.set(0.2, -0.24, 0);
  groundToY(calcGroup, 0);
  root.add(calcGroup);

  // 3. Hollow Knurled Anodized Pen Cup holding Brass Pen, Hex Pencil & Markers
  const cupGroup = new THREE.Group();
  const cupProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.175, 0),
    new THREE.Vector2(0.18, 0.46),
    new THREE.Vector2(0.162, 0.46),
    new THREE.Vector2(0.155, 0.04),
    new THREE.Vector2(0, 0.04),
  ];
  const cupMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b1e23,
    metalness: 0.85,
    roughness: 0.38,
    bumpMap: knurlBump,
    bumpScale: 0.008,
  });
  cupGroup.add(new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 32), cupMat));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.171, 0.011, 10, 32), brassMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.46;
  cupGroup.add(rim);

  // Brass rollerball pen w/ clip
  const pen1 = new THREE.Group();
  pen1.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.66, 14), brassMat));
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.18, 0.014), metalMat);
  clip.position.set(0.024, 0.18, 0);
  pen1.add(clip);
  pen1.position.set(-0.06, 0.38, 0.04);
  pen1.rotation.set(0.12, 0.3, 0.14);
  cupGroup.add(pen1);

  // Sharpened Hexagonal Pencil w/ Eraser & Ferrule
  const pencil = new THREE.Group();
  pencil.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.6 })));
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.06, 12), metalMat);
  ferrule.position.y = 0.32;
  pencil.add(ferrule);
  const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.045, 12), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.85 }));
  eraser.position.y = 0.37;
  pencil.add(eraser);
  pencil.position.set(0.05, 0.41, -0.04);
  pencil.rotation.set(-0.08, 0, -0.15);
  cupGroup.add(pencil);

  // Blue & Crimson architectural fineliners
  const colors = [0x2563eb, 0xb91c1c];
  colors.forEach((hex, idx) => {
    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.023, 0.62, 12),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.38 })
    );
    marker.position.set(idx === 0 ? 0.01 : 0.07, 0.36, idx === 0 ? -0.06 : 0.06);
    marker.rotation.set(idx === 0 ? -0.12 : 0.1, 0, idx === 0 ? -0.08 : -0.18);
    cupGroup.add(marker);
  });

  cupGroup.position.set(0.46, 0, -0.34);
  groundToY(cupGroup, 0);
  root.add(cupGroup);

  return root;
}

export function buildFashionAccessories(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const brushed = getCachedResource(ctx, 'brushed-145', () =>
    createBrushedMetalTextures(ctx.maxAnisotropy, 145)
  );
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9dde2,
    metalness: 0.96,
    roughness: 0.15,
    bumpMap: brushed.bumpMap,
    bumpScale: 0.002,
    anisotropy: 0.88,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a056, metalness: 0.94, roughness: 0.2 });

  const blackLeatherTex = getCachedResource(ctx, 'leather-1A1B1E-0A0B0D', () =>
    createLeatherTextures(ctx.maxAnisotropy, '#1A1B1E', '#0A0B0D')
  );
  const blackLeatherMat = new THREE.MeshStandardMaterial({
    map: blackLeatherTex.map,
    bumpMap: blackLeatherTex.bumpMap,
    bumpScale: 0.008,
    roughness: 0.68,
  });

  const brownLeatherTex = getCachedResource(ctx, 'leather-4D3222-2B1A10', () =>
    createLeatherTextures(ctx.maxAnisotropy, '#4D3222', '#2B1A10')
  );
  const brownLeatherMat = new THREE.MeshStandardMaterial({
    map: brownLeatherTex.map,
    bumpMap: brownLeatherTex.bumpMap,
    bumpScale: 0.009,
    roughness: 0.72,
  });

  // 1. Structured Full-Grain Leather Tote Bag w/ Rolled Handles & Brass Feet
  const toteGroup = new THREE.Group();
  const toteBody = new THREE.Mesh(makeRoundedBox(0.68, 0.56, 0.24, 0.055, 0.02), blackLeatherMat);
  toteBody.position.y = 0.295;
  toteGroup.add(toteBody);

  // Subtle brass clasp emblem & bottom protective feet
  const clasp = new THREE.Mesh(makeRoundedBox(0.095, 0.052, 0.022, 0.012, 0.004), brassMat);
  clasp.position.set(0, 0.44, 0.125);
  toteGroup.add(clasp);

  for (const fx of [-0.25, 0.25]) {
    for (const fz of [-0.07, 0.07]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.024, 14), brassMat);
      foot.position.set(fx, 0.012, fz);
      toteGroup.add(foot);
    }
  }

  // Twin curved rolled leather handles + brass anchor rings
  for (const hz of [-0.085, 0.085]) {
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.54, hz),
      new THREE.Vector3(-0.16, 0.78, hz),
      new THREE.Vector3(0, 0.85, hz),
      new THREE.Vector3(0.16, 0.78, hz),
      new THREE.Vector3(0.18, 0.54, hz),
    ]);
    toteGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hCurve, 28, 0.022, 12, false), blackLeatherMat));
    for (const rx of [-0.18, 0.18]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 16), brassMat);
      ring.position.set(rx, 0.56, hz);
      toteGroup.add(ring);
    }
  }

  toteGroup.position.set(0.46, 0, -0.2);
  toteGroup.rotation.y = -0.34;
  groundToY(toteGroup, 0);
  root.add(toteGroup);

  // 2. Chronograph Stainless Steel Watch on Minimal Matte Display Stand
  const watchStand = new THREE.Group();
  const standBase = new THREE.Mesh(makeRoundedBox(0.32, 0.036, 0.3, 0.025, 0.006), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.78 }));
  watchStand.add(standBase);
  const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.32, 16), steelMat);
  standPost.position.set(0, 0.17, -0.04);
  watchStand.add(standPost);

  const watch = new THREE.Group();
  // Stepped steel case & bezel
  const caseCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.23, 0.095, 36), steelMat);
  caseCyl.rotation.x = Math.PI / 2;
  watch.add(caseCyl);
  const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.018, 12, 36), steelMat);
  bezelRing.position.z = 0.046;
  watch.add(bezelRing);

  const dialTex = trackTex(ctx, createWatchDialTexture(ctx.maxAnisotropy));
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.214, 36), createDecalMaterial(dialTex, 0.32, 0.05));
  dial.position.z = 0.05;
  watch.add(dial);

  // Crystal glass cover
  const crystal = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 32),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.14, depthWrite: false })
  );
  crystal.position.z = 0.056;
  crystal.renderOrder = 2;
  watch.add(crystal);

  // Knurled crown + twin chronograph pushers
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.046, 16), steelMat);
  crown.rotation.z = Math.PI / 2;
  crown.position.set(0.255, 0, 0);
  watch.add(crown);
  for (const py of [-0.09, 0.09]) {
    const pusher = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 14), steelMat);
    pusher.rotation.z = Math.PI / 2;
    pusher.position.set(0.242, py, 0);
    watch.add(pusher);
  }

  // Sculpted lugs & curved full-grain brown leather straps
  for (const sy of [-1, 1]) {
    for (const lx of [-0.11, 0.11]) {
      const lug = new THREE.Mesh(makeRoundedBox(0.042, 0.11, 0.055, 0.012, 0.004), steelMat);
      lug.position.set(lx, sy * 0.23, -0.01);
      watch.add(lug);
    }
    const strap = new THREE.Mesh(makeRoundedBox(0.18, 0.3, 0.038, 0.02, 0.006), brownLeatherMat);
    strap.position.set(0, sy * 0.34, -0.05);
    strap.rotation.x = sy * -0.4;
    watch.add(strap);
  }
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 8, 16), steelMat);
  buckle.position.set(0, -0.46, -0.1);
  watch.add(buckle);

  watch.position.set(0, 0.42, 0.01);
  watch.rotation.x = -0.28;
  watchStand.add(watch);

  watchStand.position.set(-0.08, 0, 0.18);
  watchStand.rotation.y = 0.18;
  groundToY(watchStand, 0);
  root.add(watchStand);

  // 3. Polarized Matte Acetate Wayfarer Sunglasses
  const shadesGroup = new THREE.Group();
  const frameMat = new THREE.MeshPhysicalMaterial({ color: 0x131518, roughness: 0.32, clearcoat: 0.4 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1a2c,
    roughness: 0.05,
    metalness: 0.48,
    clearcoat: 1.0,
  });

  for (const sx of [-0.21, 0.21]) {
    // Rounded trapezoidal acetate lens rim
    const outer = new THREE.Shape();
    outer.moveTo(-0.145, -0.095);
    outer.quadraticCurveTo(0, -0.125, 0.145, -0.09);
    outer.quadraticCurveTo(0.165, 0, 0.15, 0.095);
    outer.quadraticCurveTo(0, 0.11, -0.155, 0.095);
    outer.quadraticCurveTo(-0.17, 0, -0.145, -0.095);
    const hole = new THREE.Path();
    hole.absellipse(0, -0.005, 0.12, 0.082, 0, Math.PI * 2, true, 0);
    outer.holes.push(hole);

    const rimGeo = new THREE.ExtrudeGeometry(outer, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
    rimGeo.center();
    const rim = new THREE.Mesh(rimGeo, frameMat);
    rim.position.set(sx, 0.12, 0);
    shadesGroup.add(rim);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.124, 24), lensMat);
    lens.scale.set(1, 0.72, 1);
    lens.position.set(sx, 0.115, 0.005);
    shadesGroup.add(lens);

    // Metallic temple rivet dot
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), steelMat);
    rivet.rotation.x = Math.PI / 2;
    rivet.position.set(sx + (sx > 0 ? 0.13 : -0.13), 0.175, 0.02);
    shadesGroup.add(rivet);

    // Hinged temple arm angled back
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx > 0 ? 0.36 : -0.36, 0.17, -0.01),
      new THREE.Vector3(sx > 0 ? 0.38 : -0.38, 0.15, -0.36),
      new THREE.Vector3(sx > 0 ? 0.36 : -0.36, 0.05, -0.52),
    ]);
    shadesGroup.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 18, 0.016, 8, false), frameMat));
  }
  const bridge = new THREE.Mesh(makeRoundedBox(0.13, 0.032, 0.028, 0.01, 0.004), frameMat);
  bridge.position.set(0, 0.155, 0);
  shadesGroup.add(bridge);

  shadesGroup.position.set(-0.56, 0, 0.24);
  shadesGroup.rotation.y = 0.48;
  groundToY(shadesGroup, 0);
  root.add(shadesGroup);

  return root;
}

export function buildSportsFitness(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const knurlBump = getCachedResource(ctx, 'knurl-bump', () =>
    createKnurlBumpTexture(ctx.maxAnisotropy)
  );
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9dde2,
    metalness: 0.94,
    roughness: 0.2,
    anisotropy: 0.78,
  });
  const knurledChromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4d8dd,
    metalness: 0.95,
    roughness: 0.28,
    bumpMap: knurlBump,
    bumpScale: 0.012,
  });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.88 });

  // 1. Rolled High-Grip Alignment Yoga Mat w/ Real Spiral End-Caps & Buckled Straps
  const matGroup = new THREE.Group();
  const matOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.225, 0.225, 1.16, 36, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xb42336, roughness: 0.86 })
  );
  matOuter.rotation.z = Math.PI / 2;
  matGroup.add(matOuter);

  const spiralTex = trackTex(ctx, createMatSpiralTexture(ctx.maxAnisotropy, '#C8283C', '#242930'));
  for (const sx of [-0.58, 0.58]) {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.225, 36), createDecalMaterial(spiralTex, 0.88, 0));
    cap.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    cap.position.x = sx;
    matGroup.add(cap);
  }

  for (const offset of [-0.32, 0.32]) {
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.232, 0.068, 36), strapMat);
    strap.rotation.z = Math.PI / 2;
    strap.position.x = offset;
    matGroup.add(strap);
    const buckle = new THREE.Mesh(makeRoundedBox(0.08, 0.055, 0.018, 0.012, 0.004), steelMat);
    buckle.position.set(offset, 0.236, 0);
    matGroup.add(buckle);
  }

  matGroup.position.set(0.12, 0, -0.32);
  matGroup.rotation.y = -0.28;
  groundToY(matGroup, 0);
  root.add(matGroup);

  // 2. Powder-Coated Vacuum Insulated Thermo Flask w/ Loop Cap
  const flaskGroup = new THREE.Group();
  const fProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.17, 0),
    new THREE.Vector2(0.19, 0.03),
    new THREE.Vector2(0.19, 0.78),
    new THREE.Vector2(0.15, 0.89),
    new THREE.Vector2(0.132, 0.94),
  ];
  flaskGroup.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(fProfile, 32),
      new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.62, metalness: 0.24 })
    )
  );
  // Brushed steel bottom bumper ring
  const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.188, 0.055, 32), steelMat);
  bumper.position.y = 0.03;
  flaskGroup.add(bumper);

  // Brushed steel neck collar & ribbed cap w/ pivoted wire carry loop
  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.152, 0.075, 28), steelMat);
  neckCollar.position.y = 0.95;
  flaskGroup.add(neckCollar);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.13, 28), strapMat);
  cap.position.y = 1.05;
  flaskGroup.add(cap);

  const carryLoop = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.014, 10, 24, Math.PI), steelMat);
  carryLoop.position.y = 1.1;
  carryLoop.rotation.x = 0.35;
  flaskGroup.add(carryLoop);

  flaskGroup.scale.setScalar(0.88);
  flaskGroup.position.set(-0.48, 0, 0.02);
  groundToY(flaskGroup, 0);
  root.add(flaskGroup);

  // 3. Pair of Hexagonal Cast-Iron Neoprene Dumbbells w/ Knurled Chrome Bars & 5 KG End Caps
  const neoMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.72, metalness: 0.04 });
  const weightTex = trackTex(ctx, createWeightCapTexture('5 KG', '#1E3A8A', ctx.maxAnisotropy));
  const weightCapMat = createDecalMaterial(weightTex, 0.65, 0.05);

  const makeDumbbell = (x: number, z: number, rotY: number) => {
    const dGroup = new THREE.Group();
    const handleProfile = [
      new THREE.Vector2(0.034, -0.2),
      new THREE.Vector2(0.042, 0),
      new THREE.Vector2(0.034, 0.2),
    ];
    const bar = new THREE.Mesh(new THREE.LatheGeometry(handleProfile, 22), knurledChromeMat);
    bar.rotation.z = Math.PI / 2;
    dGroup.add(bar);

    for (const sx of [-0.215, 0.215]) {
      const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.165, 6), neoMat);
      hex.rotation.z = Math.PI / 2;
      hex.position.x = sx;
      dGroup.add(hex);

      const capDisk = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), weightCapMat);
      capDisk.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      capDisk.position.x = sx + (sx > 0 ? 0.084 : -0.084);
      dGroup.add(capDisk);
    }
    dGroup.position.set(x, 0, z);
    dGroup.rotation.y = rotY;
    groundToY(dGroup, 0);
    root.add(dGroup);
  };

  makeDumbbell(0.18, 0.36, 0.34);
  makeDumbbell(0.56, 0.12, -0.58);

  return root;
}

export function buildPetCare(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const wood = getCachedResource(ctx, 'wood-D1A97B-A67E50', () =>
    createWoodGrainTextures(ctx.maxAnisotropy, '#D1A97B', '#A67E50')
  );
  const bambooMat = new THREE.MeshStandardMaterial({
    map: wood.map,
    bumpMap: wood.bumpMap,
    bumpScale: 0.008,
    roughness: 0.72,
  });

  // 1. Glazed Crimson Stoneware Pet Bowl w/ Instanced Crunchy Kibble
  const bowlGroup = new THREE.Group();
  const bowlProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.44, 0),
    new THREE.Vector2(0.46, 0.04),
    new THREE.Vector2(0.41, 0.29),
    new THREE.Vector2(0.38, 0.31),
    new THREE.Vector2(0.35, 0.29),
    new THREE.Vector2(0.34, 0.08),
    new THREE.Vector2(0, 0.08),
  ];
  bowlGroup.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(bowlProfile, 36),
      new THREE.MeshPhysicalMaterial({ color: 0xb92b27, roughness: 0.18, clearcoat: 0.92 })
    )
  );
  // Matte non-slip silicone base gasket
  const gasket = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.016, 10, 36),
    new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.88 })
  );
  gasket.rotation.x = Math.PI / 2;
  gasket.position.y = 0.016;
  bowlGroup.add(gasket);

  // Mound core + 72 instanced varied-tint crunchy kibble pellets
  const kibbleCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.31, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    new THREE.MeshStandardMaterial({ color: 0x563218, roughness: 0.94 })
  );
  kibbleCore.scale.set(1, 0.4, 1);
  kibbleCore.position.y = 0.15;
  bowlGroup.add(kibbleCore);

  const pelGeo = new THREE.CylinderGeometry(0.036, 0.034, 0.028, 7);
  const pelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  const kibbleCount = 72;
  const kibbleMesh = new THREE.InstancedMesh(pelGeo, pelMat, kibbleCount);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  const tones = [0x6e401d, 0x804b24, 0x5a3316, 0x8c562c];
  for (let i = 0; i < kibbleCount; i++) {
    const r = Math.sqrt(i / kibbleCount) * 0.3;
    const theta = i * 2.39996;
    const h = 0.285 - r * r * 1.1;
    dummy.position.set(Math.cos(theta) * r, h, Math.sin(theta) * r);
    dummy.rotation.set(i * 0.6, i * 1.3, i * 0.4);
    dummy.scale.setScalar(0.84 + (i % 4) * 0.12);
    dummy.updateMatrix();
    kibbleMesh.setMatrixAt(i, dummy.matrix);
    c.setHex(tones[i % tones.length]);
    kibbleMesh.setColorAt(i, c);
  }
  kibbleMesh.instanceMatrix.needsUpdate = true;
  if (kibbleMesh.instanceColor) kibbleMesh.instanceColor.needsUpdate = true;
  kibbleMesh.computeBoundingSphere();
  bowlGroup.add(kibbleMesh);

  bowlGroup.position.set(-0.26, 0, 0.12);
  groundToY(bowlGroup, 0);
  root.add(bowlGroup);

  // 2. Stand-Up Gusseted Grain-Free Pet Food Pouch w/ Heat-Seal Crimp
  const bagGroup = new THREE.Group();
  const bagBody = new THREE.Mesh(
    makeRoundedBox(0.54, 0.82, 0.24, 0.055, 0.018),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.62 })
  );
  bagBody.position.y = 0.41;
  bagGroup.add(bagBody);

  // Pinched heat-seal top flap & zip crease line
  const crimpTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.545, 0.075, 0.036),
    new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.56 })
  );
  crimpTop.position.y = 0.84;
  bagGroup.add(crimpTop);

  const bagTex = trackTex(
    ctx,
    createProductLabelTexture('SALMON & OAT', 'Adult Kibble · 2 kg', '#103532', '#FAF7F0', '#F59E0B', ctx.maxAnisotropy, {
      eyebrow: 'GRAIN-FREE NUTRITION',
      footer: 'OMEGA-3 · MOISTURE-LOCK BAG',
      borderHex: '#437A74',
    })
  );
  const bagLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.36), createDecalMaterial(bagTex, 0.82, 0));
  bagLabel.position.set(0, 0.43, 0.125);
  bagGroup.add(bagLabel);

  bagGroup.position.set(0.48, 0, -0.18);
  bagGroup.rotation.y = 0.22;
  groundToY(bagGroup, 0);
  root.add(bagGroup);

  // 3. Double-Helix Braided Cotton Chew Rope Toy w/ Chunky Knotted Ends
  const ropeGroup = new THREE.Group();
  const weave1 = createBraidedWeaveTextures(ctx.maxAnisotropy, '#D95B26', '#E8834F', 14, 2);
  trackTex(ctx, weave1.map);
  trackTex(ctx, weave1.bumpMap);
  const weave2 = createBraidedWeaveTextures(ctx.maxAnisotropy, '#EAE1D2', '#CFC3AE', 14, 2);
  trackTex(ctx, weave2.map);
  trackTex(ctx, weave2.bumpMap);

  const strandMats = [
    new THREE.MeshStandardMaterial({ map: weave1.map, bumpMap: weave1.bumpMap, bumpScale: 0.015, roughness: 0.94 }),
    new THREE.MeshStandardMaterial({ map: weave2.map, bumpMap: weave2.bumpMap, bumpScale: 0.015, roughness: 0.94 }),
  ];

  const baseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 0.06, 0.56),
    new THREE.Vector3(-0.08, 0.07, 0.64),
    new THREE.Vector3(0.32, 0.06, 0.44),
    new THREE.Vector3(0.62, 0.06, 0.48),
  ]);

  for (let s = 0; s < 2; s++) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      const p = baseCurve.getPoint(t);
      const angle = t * Math.PI * 10 + s * Math.PI;
      p.y += Math.sin(angle) * 0.022;
      p.z += Math.cos(angle) * 0.022;
      pts.push(p);
    }
    ropeGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.036, 10, false), strandMats[s]));
  }
  for (const tEnd of [0, 1]) {
    const ep = baseCurve.getPoint(tEnd);
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.052, 0.022, 32, 8, 2, 3), strandMats[tEnd]);
    knot.position.copy(ep);
    ropeGroup.add(knot);
  }
  groundToY(ropeGroup, 0);
  root.add(ropeGroup);

  // 4. Compact Bamboo Pet Grooming Brush
  const brushGroup = new THREE.Group();
  const paddle = new THREE.Mesh(makeRoundedBox(0.24, 0.042, 0.34, 0.11, 0.01), bambooMat);
  paddle.position.y = 0.025;
  brushGroup.add(paddle);
  const bHandle = new THREE.Mesh(makeRoundedBox(0.075, 0.036, 0.24, 0.03, 0.008), bambooMat);
  bHandle.position.set(0, 0.022, 0.24);
  brushGroup.add(bHandle);
  const cushion = new THREE.Mesh(
    makeRoundedBox(0.19, 0.022, 0.27, 0.085, 0.005),
    new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.88 })
  );
  cushion.position.y = 0.052;
  brushGroup.add(cushion);

  const pinMat = new THREE.MeshStandardMaterial({ color: 0xd4d8dd, metalness: 0.9, roughness: 0.2 });
  const pinGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.042, 6);
  const pins = new THREE.InstancedMesh(pinGeo, pinMat, 25);
  let pi = 0;
  for (let r = -2; r <= 2; r++) {
    for (let col = -2; col <= 2; col++) {
      dummy.position.set(col * 0.032, 0.082, r * 0.042);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      pins.setMatrixAt(pi++, dummy.matrix);
    }
  }
  pins.instanceMatrix.needsUpdate = true;
  pins.computeBoundingSphere();
  brushGroup.add(pins);

  brushGroup.position.set(0.38, 0, 0.2);
  brushGroup.rotation.y = 0.72;
  groundToY(brushGroup, 0);
  root.add(brushGroup);

  return root;
}
