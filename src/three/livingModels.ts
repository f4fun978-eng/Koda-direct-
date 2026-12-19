import * as THREE from 'three';
import {
  createBottleScaleTexture,
  createBrushedMetalTextures,
  createChocolateGridTexture,
  createCorkTextures,
  createPressedPowderTexture,
  createProductLabelTexture,
  createStonewareTextures,
  createWoodGrainTextures,
} from './proceduralTextures';
import {
  type BuildContext,
  createDecalMaterial,
  getCachedResource,
  groundToY,
  makeGlassMaterial,
  makeRoundedBox,
  trackTex,
} from './modelUtils';

export function buildHealthPersonalCare(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const brushed = getCachedResource(ctx, 'brushed-145', () =>
    createBrushedMetalTextures(ctx.maxAnisotropy, 145)
  );
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce0e5,
    metalness: 0.94,
    roughness: 0.18,
    bumpMap: brushed.bumpMap,
    bumpScale: 0.002,
    anisotropy: 0.8,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a44a, metalness: 0.95, roughness: 0.18 });
  const walnut = getCachedResource(ctx, 'wood-4B3120-2B1B10', () =>
    createWoodGrainTextures(ctx.maxAnisotropy, '#4B3120', '#2B1B10')
  );
  const walnutMat = new THREE.MeshStandardMaterial({
    map: walnut.map,
    bumpMap: walnut.bumpMap,
    bumpScale: 0.01,
    roughness: 0.68,
  });
  const bamboo = getCachedResource(ctx, 'wood-D1A97B-A67E50', () =>
    createWoodGrainTextures(ctx.maxAnisotropy, '#D1A97B', '#A67E50')
  );
  const bambooMat = new THREE.MeshStandardMaterial({
    map: bamboo.map,
    bumpMap: bamboo.bumpMap,
    bumpScale: 0.008,
    roughness: 0.74,
  });

  // 1. Frosted Pump Botanical Face Wash Bottle
  const washGroup = new THREE.Group();
  const bottleProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.32, 0.045),
    new THREE.Vector2(0.325, 0.7),
    new THREE.Vector2(0.295, 0.82),
    new THREE.Vector2(0.18, 0.92),
    new THREE.Vector2(0.135, 0.96),
    new THREE.Vector2(0.135, 1.05),
  ];
  const frostedMat = new THREE.MeshPhysicalMaterial({
    color: 0xe3eef5,
    roughness: 0.28,
    metalness: 0.03,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.25,
    opacity: 0.9,
    transparent: true,
    depthWrite: false,
  });
  washGroup.add(new THREE.Mesh(new THREE.LatheGeometry(bottleProfile, 36), frostedMat));

  // Inner botanical gel tint visible subtly inside neck/shoulder
  const gelCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.29, 0.56, 28),
    new THREE.MeshStandardMaterial({ color: 0xb4d1ca, roughness: 0.4, metalness: 0 })
  );
  gelCore.position.y = 0.32;
  washGroup.add(gelCore);

  // Crisp wrap label
  const labelTex = trackTex(
    ctx,
    createProductLabelTexture('FACE WASH', 'Cedar & Aloe · 250ml', '#FAF8F4', '#16201C', '#2F5D50', ctx.maxAnisotropy, {
      eyebrow: 'BOTANICAL CLEANSE',
      footer: 'SULFATE-FREE · SEALED PUMP',
      borderHex: '#DED8CE',
    })
  );
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.33, 0.44, 36, 1, true, -Math.PI * 0.46, Math.PI * 0.92),
    createDecalMaterial(labelTex, 0.78, 0)
  );
  label.position.y = 0.42;
  washGroup.add(label);

  // Pump mechanism (knurled base ring + collar + lock flange + stem + curved nozzle)
  const collarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.162, 0.04, 28), chromeMat);
  collarBase.position.y = 1.05;
  washGroup.add(collarBase);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.148, 0.11, 28), chromeMat);
  collar.position.y = 1.12;
  washGroup.add(collar);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.14, 20), chromeMat);
  stem.position.y = 1.23;
  washGroup.add(stem);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.06, 22), chromeMat);
  head.position.y = 1.31;
  washGroup.add(head);
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, 1.31, 0),
    new THREE.Vector3(0.16, 1.31, 0),
    new THREE.Vector3(0.24, 1.27, 0),
  ]);
  washGroup.add(new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 16, 0.026, 12, false), chromeMat));

  washGroup.position.set(-0.46, 0, 0.08);
  washGroup.rotation.y = 0.28;
  groundToY(washGroup, 0);
  root.add(washGroup);

  // 2. Amber Glass Eau de Parfum Flacon w/ Internal Dip Tube & Walnut Cap
  const perfumeGroup = new THREE.Group();
  const amberGlass = makeGlassMaterial(ctx, 0xb45309, {
    roughness: 0.08,
    transmission: 0.72,
    opacity: 0.72,
    ior: 1.54,
    thickness: 0.35,
    attenuationColor: 0x92400e,
    depthWrite: false,
  });
  const glassBody = new THREE.Mesh(makeRoundedBox(0.46, 0.56, 0.26, 0.06, 0.018), amberGlass);
  glassBody.position.y = 0.28;
  glassBody.renderOrder = 2;
  perfumeGroup.add(glassBody);

  // Thick weighted glass base bottom block
  const basePlate = new THREE.Mesh(
    makeRoundedBox(0.41, 0.08, 0.21, 0.04, 0.008),
    new THREE.MeshPhysicalMaterial({ color: 0x7c2d12, roughness: 0.14, clearcoat: 1 })
  );
  basePlate.position.y = 0.06;
  perfumeGroup.add(basePlate);

  // Internal fragrance liquid & clear dip tube
  const liquid = new THREE.Mesh(
    makeRoundedBox(0.39, 0.39, 0.19, 0.04, 0.006),
    new THREE.MeshPhysicalMaterial({ color: 0xd97706, roughness: 0.12, clearcoat: 0.85 })
  );
  liquid.position.y = 0.295;
  perfumeGroup.add(liquid);

  const perfMeniscus = new THREE.Mesh(
    makeRoundedBox(0.388, 0.012, 0.188, 0.038, 0.004),
    new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, roughness: 0.06, clearcoat: 1.0 })
  );
  perfMeniscus.position.y = 0.49;
  perfumeGroup.add(perfMeniscus);

  const dipTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.48, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3, transparent: true, opacity: 0.7 })
  );
  dipTube.position.y = 0.32;
  perfumeGroup.add(dipTube);

  // Cream linen recessed perfume label
  const perfLabelTex = trackTex(
    ctx,
    createProductLabelTexture('CEDAR NO.4', 'Eau de Parfum · 100ml', '#F6F1E7', '#1C1917', '#B45309', ctx.maxAnisotropy, {
      eyebrow: 'DISTILLED EXTRACT',
      footer: 'BATCH 04 · GLASS FLACON',
      borderHex: '#C9BFA9',
    })
  );
  const perfLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.21), createDecalMaterial(perfLabelTex, 0.9, 0));
  perfLabel.position.set(0, 0.3, 0.133);
  perfumeGroup.add(perfLabel);

  // Atomizer collar + sculpted fluted walnut cap
  const goldCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.08, 24), goldMat);
  goldCollar.position.y = 0.59;
  perfumeGroup.add(goldCollar);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.22, 20), walnutMat);
  cap.position.y = 0.74;
  perfumeGroup.add(cap);
  const capTopRing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.018, 24), goldMat);
  capTopRing.position.y = 0.855;
  perfumeGroup.add(capTopRing);

  perfumeGroup.position.set(0.44, 0, 0.22);
  perfumeGroup.rotation.y = 0.2;
  groundToY(perfumeGroup, 0);
  root.add(perfumeGroup);

  // 3. Speckled Stoneware Ceramic Lotion Vessel
  const lotionGroup = new THREE.Group();
  const stone = getCachedResource(ctx, 'stone-ECE5DA', () =>
    createStonewareTextures(ctx.maxAnisotropy, '#ECE5DA')
  );
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stone.map,
    bumpMap: stone.bumpMap,
    bumpScale: 0.01,
    roughness: 0.82,
    metalness: 0.02,
  });

  const vesselProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.21, 0),
    new THREE.Vector2(0.245, 0.05),
    new THREE.Vector2(0.25, 0.68),
    new THREE.Vector2(0.19, 0.79),
    new THREE.Vector2(0.12, 0.83),
    new THREE.Vector2(0.12, 0.88),
  ];
  lotionGroup.add(new THREE.Mesh(new THREE.LatheGeometry(vesselProfile, 32), stoneMat));

  const footRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.035, 30),
    new THREE.MeshStandardMaterial({ color: 0xbcae9a, roughness: 0.94 })
  );
  footRing.position.y = 0.0175;
  lotionGroup.add(footRing);

  const lCap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.118, 0.16, 24), walnutMat);
  lCap.position.y = 0.95;
  lotionGroup.add(lCap);
  const lRing = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.03, 24), goldMat);
  lRing.position.y = 0.875;
  lotionGroup.add(lRing);

  lotionGroup.position.set(0.08, 0, -0.34);
  groundToY(lotionGroup, 0);
  root.add(lotionGroup);

  // 4. Sculpted Bamboo Toothbrush on Mini Ceramic Rest
  const brushSet = new THREE.Group();
  const restBlock = new THREE.Mesh(makeRoundedBox(0.2, 0.06, 0.12, 0.028, 0.008), stoneMat);
  restBlock.position.set(0, 0.03, 0);
  brushSet.add(restBlock);

  const brush = new THREE.Group();
  const handleGeo = makeRoundedBox(0.068, 0.88, 0.026, 0.024, 0.007);
  brush.add(new THREE.Mesh(handleGeo, bambooMat));
  // Tapered bristle tufts (dual row)
  const bristleMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.94 });
  for (let r = 0; r < 5; r++) {
    for (const c of [-0.014, 0.014]) {
      const tuft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.062, 8), bristleMat);
      tuft.rotation.x = Math.PI / 2;
      tuft.position.set(c, 0.3 + r * 0.028, 0.038);
      brush.add(tuft);
    }
  }
  brush.position.set(0, 0.44, 0);
  brush.rotation.set(0.12, 0.25, -0.18);
  brushSet.add(brush);

  brushSet.position.set(0.06, 0, 0.4);
  groundToY(brushSet, 0);
  root.add(brushSet);

  return root;
}

export function buildFoodBeverages(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const brushed = getCachedResource(ctx, 'brushed-145', () =>
    createBrushedMetalTextures(ctx.maxAnisotropy, 145)
  );
  const tinRimMat = new THREE.MeshStandardMaterial({
    color: 0xd0d4d9,
    metalness: 0.92,
    roughness: 0.24,
    bumpMap: brushed.bumpMap,
    bumpScale: 0.002,
  });
  const cork = getCachedResource(ctx, 'cork-default', () =>
    createCorkTextures(ctx.maxAnisotropy)
  );
  const corkMat = new THREE.MeshStandardMaterial({
    map: cork.map,
    bumpMap: cork.bumpMap,
    bumpScale: 0.015,
    roughness: 0.94,
  });

  // 1. Crimped-Rim Single-Origin Coffee Tin
  const tinGroup = new THREE.Group();
  const tinBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.31, 0.78, 36),
    new THREE.MeshPhysicalMaterial({ color: 0x1a3150, roughness: 0.38, metalness: 0.38, clearcoat: 0.25 })
  );
  tinBody.position.y = 0.4;
  tinGroup.add(tinBody);

  const botCrimped = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.018, 12, 36), tinRimMat);
  botCrimped.rotation.x = Math.PI / 2;
  botCrimped.position.y = 0.018;
  tinGroup.add(botCrimped);

  const topLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.324, 0.324, 0.09, 36),
    new THREE.MeshStandardMaterial({ color: 0x14253d, roughness: 0.32, metalness: 0.48 })
  );
  topLid.position.y = 0.81;
  tinGroup.add(topLid);

  const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.322, 0.015, 12, 36), tinRimMat);
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = 0.85;
  tinGroup.add(topRim);

  // Pull handle bar across lid
  const pullBar = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 10, 20, Math.PI), tinRimMat);
  pullBar.position.y = 0.85;
  tinGroup.add(pullBar);

  const coffeeTex = trackTex(
    ctx,
    createProductLabelTexture('ETHIOPIA', 'Whole Bean · 250g', '#FAF6EE', '#141B24', '#C25700', ctx.maxAnisotropy, {
      eyebrow: 'SINGLE-ORIGIN ROAST',
      footer: 'VALVE SEALED · MEDIUM DARK',
      borderHex: '#DED5C6',
    })
  );
  const coffeeLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.315, 0.315, 0.38, 36, 1, true, -Math.PI * 0.48, Math.PI * 0.96),
    createDecalMaterial(coffeeTex, 0.8, 0)
  );
  coffeeLabel.position.y = 0.39;
  tinGroup.add(coffeeLabel);

  tinGroup.position.set(-0.34, 0, -0.14);
  tinGroup.rotation.y = 0.22;
  groundToY(tinGroup, 0);
  root.add(tinGroup);

  // 2. Artisanal Dark Chocolate Bar protruding from Gold Foil & Sleeve
  const barGroup = new THREE.Group();
  const choc = createChocolateGridTexture(ctx.maxAnisotropy);
  trackTex(ctx, choc.map);
  trackTex(ctx, choc.bumpMap);
  const chocBar = new THREE.Mesh(
    makeRoundedBox(0.38, 0.78, 0.06, 0.018, 0.008),
    new THREE.MeshStandardMaterial({
      map: choc.map,
      bumpMap: choc.bumpMap,
      bumpScale: 0.018,
      roughness: 0.36,
      metalness: 0.04,
    })
  );
  chocBar.position.y = 0.42;
  barGroup.add(chocBar);

  const goldFoil = new THREE.Mesh(
    makeRoundedBox(0.4, 0.42, 0.074, 0.015, 0.005),
    new THREE.MeshStandardMaterial({ color: 0xd9a84e, metalness: 0.94, roughness: 0.24 })
  );
  goldFoil.position.y = 0.28;
  barGroup.add(goldFoil);

  const sleeve = new THREE.Mesh(
    makeRoundedBox(0.415, 0.46, 0.086, 0.018, 0.005),
    new THREE.MeshStandardMaterial({ color: 0xf4eee3, roughness: 0.86 })
  );
  sleeve.position.y = 0.23;
  barGroup.add(sleeve);

  const chocLabelTex = trackTex(
    ctx,
    createProductLabelTexture('72% CACAO', 'Dark Estate · 100g', '#F4EEE3', '#2A140A', '#B45309', ctx.maxAnisotropy, {
      eyebrow: 'BEAN TO BAR',
      footer: 'STONE GROUND · UNREFINED',
    })
  );
  const chocFace = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.26), createDecalMaterial(chocLabelTex, 0.86, 0));
  chocFace.position.set(0, 0.23, 0.045);
  barGroup.add(chocFace);

  barGroup.position.set(-0.82, 0, 0.26);
  barGroup.rotation.set(-0.14, 0.46, 0);
  groundToY(barGroup, 0);
  root.add(barGroup);

  // 3. Cold-Pressed Juice Bottle with Cork Stopper & Kraft Collar
  const juiceGroup = new THREE.Group();
  const bottleOuter = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.19, 0),
    new THREE.Vector2(0.225, 0.04),
    new THREE.Vector2(0.228, 0.65),
    new THREE.Vector2(0.125, 0.88),
    new THREE.Vector2(0.11, 1.04),
  ];
  const jGlass = new THREE.Mesh(
    new THREE.LatheGeometry(bottleOuter, 32),
    makeGlassMaterial(ctx, 0xfff8eb, { transmission: 0.72, opacity: 0.48, roughness: 0.07, depthWrite: false })
  );
  jGlass.renderOrder = 2;
  juiceGroup.add(jGlass);

  const juiceCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.195, 0.62, 28),
    new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.16, clearcoat: 0.85 })
  );
  juiceCore.position.y = 0.34;
  juiceGroup.add(juiceCore);

  const juiceMeniscus = new THREE.Mesh(
    new THREE.TorusGeometry(0.196, 0.008, 8, 28),
    new THREE.MeshPhysicalMaterial({ color: 0xfde68a, roughness: 0.06, clearcoat: 1.0 })
  );
  juiceMeniscus.rotation.x = Math.PI / 2;
  juiceMeniscus.position.y = 0.65;
  juiceGroup.add(juiceMeniscus);

  const juiceLabelTex = trackTex(
    ctx,
    createProductLabelTexture('CITRUS', 'Cold-Pressed · 350ml', '#FFFBF2', '#1C1917', '#EA580C', ctx.maxAnisotropy, {
      eyebrow: 'RAW PRESS',
      footer: 'NO ADDED SUGAR',
    })
  );
  const jLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.232, 0.232, 0.26, 32, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
    createDecalMaterial(juiceLabelTex, 0.92, 0)
  );
  jLabel.position.y = 0.34;
  juiceGroup.add(jLabel);

  // Tactile kraft paper neck collar & twine ring
  const kraftCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.123, 0.134, 0.085, 24),
    new THREE.MeshStandardMaterial({ color: 0xc29e74, roughness: 0.92 })
  );
  kraftCollar.position.y = 0.93;
  juiceGroup.add(kraftCollar);
  const twineRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.124, 0.007, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x6f4f2f, roughness: 0.95 })
  );
  twineRing.rotation.x = Math.PI / 2;
  twineRing.position.y = 0.968;
  juiceGroup.add(twineRing);

  const corkTop = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.098, 0.18, 24), corkMat);
  corkTop.position.y = 1.09;
  juiceGroup.add(corkTop);

  juiceGroup.position.set(0.56, 0, 0.04);
  juiceGroup.rotation.y = -0.22;
  groundToY(juiceGroup, 0);
  root.add(juiceGroup);

  // 4. Glass Dry-Fruits Jar Filled with Instanced Almonds & Brass Lid
  const jarGroup = new THREE.Group();
  const jarWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.235, 0.235, 0.54, 28),
    makeGlassMaterial(ctx, 0xffffff, { transmission: 0.78, opacity: 0.38, roughness: 0.08, depthWrite: false })
  );
  jarWall.position.y = 0.27;
  jarWall.renderOrder = 2;
  jarGroup.add(jarWall);

  // Instanced almonds inside jar
  const almondGeo = new THREE.SphereGeometry(0.052, 10, 8);
  almondGeo.scale(1.2, 0.65, 0.72);
  const almondMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  const almondCount = 46;
  const almonds = new THREE.InstancedMesh(almondGeo, almondMat, almondCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const nutColors = [0x8c552b, 0xa36835, 0x70411e, 0xb87d44];
  for (let i = 0; i < almondCount; i++) {
    const layer = Math.floor(i / 11);
    const angle = (i * 2.3999) + layer * 0.4;
    const rad = 0.05 + ((i * 19) % 10) * 0.013;
    dummy.position.set(Math.cos(angle) * rad, 0.08 + layer * 0.085, Math.sin(angle) * rad);
    dummy.rotation.set((i * 1.1) % 3, (i * 0.7) % 3, (i * 0.5) % 2);
    const sc = 0.88 + (i % 5) * 0.06;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    almonds.setMatrixAt(i, dummy.matrix);
    tint.setHex(nutColors[i % nutColors.length]);
    almonds.setColorAt(i, tint);
  }
  almonds.instanceMatrix.needsUpdate = true;
  if (almonds.instanceColor) almonds.instanceColor.needsUpdate = true;
  almonds.computeBoundingSphere();
  jarGroup.add(almonds);

  const brassLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.242, 0.242, 0.085, 28),
    new THREE.MeshStandardMaterial({ color: 0xc9a056, metalness: 0.92, roughness: 0.22 })
  );
  brassLid.position.y = 0.565;
  jarGroup.add(brassLid);

  jarGroup.position.set(0.14, 0, 0.42);
  groundToY(jarGroup, 0);
  root.add(jarGroup);

  return root;
}

export function buildHomeKitchen(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const brushed = getCachedResource(ctx, 'brushed-145', () =>
    createBrushedMetalTextures(ctx.maxAnisotropy, 145)
  );
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce0e6,
    metalness: 0.95,
    roughness: 0.16,
    bumpMap: brushed.bumpMap,
    bumpScale: 0.002,
    anisotropy: 0.85,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a056, metalness: 0.94, roughness: 0.2 });
  const bamboo = getCachedResource(ctx, 'wood-D1A97B-A67E50', () =>
    createWoodGrainTextures(ctx.maxAnisotropy, '#D1A97B', '#A67E50')
  );
  const bambooMat = new THREE.MeshStandardMaterial({
    map: bamboo.map,
    bumpMap: bamboo.bumpMap,
    bumpScale: 0.01,
    roughness: 0.68,
  });

  // 1. Enameled Cast-Iron Dutch Oven (Crimson + Cream Enamel Rim + Domed Lid + Loop Handles)
  const ovenGroup = new THREE.Group();
  const enamelMat = new THREE.MeshPhysicalMaterial({
    color: 0xb42318,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const creamEnamelMat = new THREE.MeshStandardMaterial({ color: 0xf0e9dc, roughness: 0.35 });

  const potProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.45, 0),
    new THREE.Vector2(0.51, 0.04),
    new THREE.Vector2(0.56, 0.14),
    new THREE.Vector2(0.59, 0.48),
    new THREE.Vector2(0.625, 0.54),
    new THREE.Vector2(0.56, 0.54),
    new THREE.Vector2(0.52, 0.48),
  ];
  ovenGroup.add(new THREE.Mesh(new THREE.LatheGeometry(potProfile, 40), enamelMat));

  // Cream enameled top lip collar
  const rimLip = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.018, 12, 40), creamEnamelMat);
  rimLip.rotation.x = Math.PI / 2;
  rimLip.position.y = 0.542;
  ovenGroup.add(rimLip);

  // Heavy domed stepped lid with concentric rings
  const lidProfile = [
    new THREE.Vector2(0.6, 0.545),
    new THREE.Vector2(0.58, 0.595),
    new THREE.Vector2(0.5, 0.64),
    new THREE.Vector2(0.42, 0.66),
    new THREE.Vector2(0.32, 0.69),
    new THREE.Vector2(0.18, 0.705),
    new THREE.Vector2(0, 0.71),
  ];
  ovenGroup.add(new THREE.Mesh(new THREE.LatheGeometry(lidProfile, 40), enamelMat));

  const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.02, 24), brassMat);
  washer.position.y = 0.72;
  ovenGroup.add(washer);
  const knobStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.06, 24), steelMat);
  knobStem.position.y = 0.75;
  ovenGroup.add(knobStem);
  const knobTop = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.095, 0.065, 28), steelMat);
  knobTop.position.y = 0.805;
  ovenGroup.add(knobTop);

  // Twin curved loop side handles
  for (const side of [-1, 1]) {
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.56, 0.41, -0.14),
      new THREE.Vector3(side * 0.73, 0.43, -0.1),
      new THREE.Vector3(side * 0.76, 0.44, 0),
      new THREE.Vector3(side * 0.73, 0.43, 0.1),
      new THREE.Vector3(side * 0.56, 0.41, 0.14),
    ]);
    ovenGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hCurve, 22, 0.036, 12, false), enamelMat));
  }

  ovenGroup.position.set(-0.24, 0, 0.02);
  groundToY(ovenGroup, 0);
  root.add(ovenGroup);

  // 2. Stacked Borosilicate Glass Prep Containers w/ Silicone Gaskets & Bamboo Lids
  const stackGroup = new THREE.Group();
  const glassMat = makeGlassMaterial(ctx, 0xe8f1f4, {
    transmission: 0.76,
    opacity: 0.42,
    roughness: 0.06,
    depthWrite: false,
  });
  const gasketMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });

  const tiers: [number, number, number, number][] = [
    [0.54, 0.25, 0.4, 0xd8c3a5],
    [0.44, 0.21, 0.34, 0x8f613b],
  ];
  let sy = 0;
  tiers.forEach(([w, h, d, fillHex]) => {
    const box = new THREE.Mesh(makeRoundedBox(w, h, d, 0.045, 0.012), glassMat);
    box.position.y = sy + h / 2;
    box.renderOrder = 2;
    stackGroup.add(box);

    // Visible pantry contents inside
    const contents = new THREE.Mesh(
      makeRoundedBox(w - 0.06, h * 0.62, d - 0.06, 0.03, 0.008),
      new THREE.MeshStandardMaterial({ color: fillHex, roughness: 0.92 })
    );
    contents.position.y = sy + h * 0.36;
    stackGroup.add(contents);

    const gasket = new THREE.Mesh(makeRoundedBox(w + 0.004, 0.024, d + 0.004, 0.03, 0.004), gasketMat);
    gasket.position.y = sy + h + 0.004;
    stackGroup.add(gasket);

    const lid = new THREE.Mesh(makeRoundedBox(w + 0.028, 0.052, d + 0.028, 0.035, 0.008), bambooMat);
    lid.position.y = sy + h + 0.038;
    stackGroup.add(lid);
    sy += h + 0.066;
  });

  stackGroup.position.set(0.68, 0, -0.1);
  stackGroup.rotation.y = -0.25;
  groundToY(stackGroup, 0);
  root.add(stackGroup);

  // 3. Amber Glass Botanical Spray Bottle w/ Sculpted Trigger Sprayer
  const sprayGroup = new THREE.Group();
  const sProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.165, 0),
    new THREE.Vector2(0.175, 0.04),
    new THREE.Vector2(0.175, 0.48),
    new THREE.Vector2(0.12, 0.62),
    new THREE.Vector2(0.068, 0.68),
    new THREE.Vector2(0.068, 0.74),
  ];
  sprayGroup.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(sProfile, 28),
      new THREE.MeshPhysicalMaterial({ color: 0x6b3210, roughness: 0.14, clearcoat: 0.95 })
    )
  );
  const sLabelTex = trackTex(
    ctx,
    createProductLabelTexture('SURFACE', 'Citrus Spray · 500ml', '#F8F4EC', '#1C1917', '#B45309', ctx.maxAnisotropy, {
      eyebrow: 'PLANT CLEANER',
      footer: 'AMBER REFILLABLE GLASS',
    })
  );
  const sLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.179, 0.179, 0.28, 28, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
    createDecalMaterial(sLabelTex, 0.82, 0)
  );
  sLabel.position.y = 0.28;
  sprayGroup.add(sLabel);

  const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.48 });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.075, 22), blackPlastic);
  neck.position.y = 0.76;
  sprayGroup.add(neck);
  const shroud = new THREE.Mesh(makeRoundedBox(0.24, 0.085, 0.078, 0.024, 0.006), blackPlastic);
  shroud.position.set(0.04, 0.83, 0);
  sprayGroup.add(shroud);
  const tipSq = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.048, 0.048), new THREE.MeshStandardMaterial({ color: 0xc2412d, roughness: 0.42 }));
  tipSq.position.set(0.175, 0.83, 0);
  sprayGroup.add(tipSq);
  const triggerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.09, 0.79, 0),
    new THREE.Vector3(0.14, 0.72, 0),
    new THREE.Vector3(0.16, 0.62, 0),
  ]);
  sprayGroup.add(new THREE.Mesh(new THREE.TubeGeometry(triggerCurve, 12, 0.016, 8, false), blackPlastic));

  sprayGroup.position.set(0.46, 0, 0.46);
  sprayGroup.rotation.y = 0.58;
  groundToY(sprayGroup, 0);
  root.add(sprayGroup);

  return root;
}

export function buildBeautyGrooming(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9b05b,
    metalness: 0.96,
    roughness: 0.16,
    anisotropy: 0.75,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.48 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.86 });

  // 1. Amber Glass Hair / Glow Serum Dropper Bottle
  const serumGroup = new THREE.Group();
  const sGlassProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.19, 0),
    new THREE.Vector2(0.225, 0.035),
    new THREE.Vector2(0.225, 0.56),
    new THREE.Vector2(0.14, 0.68),
    new THREE.Vector2(0.105, 0.72),
    new THREE.Vector2(0.105, 0.76),
  ];
  serumGroup.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(sGlassProfile, 32),
      makeGlassMaterial(ctx, 0x9a3412, { transmission: 0.58, opacity: 0.88, roughness: 0.1, depthWrite: false })
    )
  );
  const innerSerum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195, 0.195, 0.48, 28),
    new THREE.MeshPhysicalMaterial({ color: 0xd97706, roughness: 0.14, clearcoat: 0.85 })
  );
  innerSerum.position.y = 0.28;
  serumGroup.add(innerSerum);

  const serumMeniscus = new THREE.Mesh(
    new THREE.TorusGeometry(0.192, 0.007, 8, 28),
    new THREE.MeshPhysicalMaterial({ color: 0xfcd34d, roughness: 0.08, clearcoat: 1.0 })
  );
  serumMeniscus.rotation.x = Math.PI / 2;
  serumMeniscus.position.y = 0.52;
  serumGroup.add(serumMeniscus);

  // Internal glass dropper pipette stem descending into serum
  const pipetteStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.012, 0.56, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.16,
      transparent: true,
      opacity: 0.65,
    })
  );
  pipetteStem.position.y = 0.44;
  serumGroup.add(pipetteStem);

  const serumTex = trackTex(
    ctx,
    createProductLabelTexture('GLOW SERUM', 'Vitamin C · 30ml', '#17171B', '#FAF7F2', '#D4A44A', ctx.maxAnisotropy, {
      eyebrow: 'BOTANICAL DROP',
      footer: 'AMBER UV-SHIELD GLASS',
      borderHex: '#4A4338',
    })
  );
  const sLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.23, 0.36, 32, 1, true, -Math.PI * 0.46, Math.PI * 0.92),
    createDecalMaterial(serumTex, 0.88, 0.04)
  );
  sLabel.position.y = 0.3;
  serumGroup.add(sLabel);

  const dropperCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.126, 0.12, 24), goldMat);
  dropperCollar.position.y = 0.79;
  serumGroup.add(dropperCollar);
  const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.14, 10, 18), rubberMat);
  bulb.position.y = 0.94;
  serumGroup.add(bulb);

  serumGroup.position.set(-0.52, 0, 0.08);
  serumGroup.rotation.y = 0.25;
  groundToY(serumGroup, 0);
  root.add(serumGroup);

  // 2. Sculpted Luxury Velvet Crimson Lipstick
  const lipGroup = new THREE.Group();
  const lacqMat = new THREE.MeshPhysicalMaterial({ color: 0x6b102c, roughness: 0.18, clearcoat: 0.95 });
  const lBase = new THREE.Mesh(makeRoundedBox(0.18, 0.38, 0.18, 0.025, 0.008), lacqMat);
  lBase.position.y = 0.19;
  lipGroup.add(lBase);
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.055, 24), goldMat);
  waist.position.y = 0.4;
  lipGroup.add(waist);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.22, 24), goldMat);
  barrel.position.y = 0.52;
  lipGroup.add(barrel);

  // Bevel-sliced crimson bullet
  const bullet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.055, 0.22, 24),
    new THREE.MeshPhysicalMaterial({ color: 0xb91c3c, roughness: 0.46, clearcoat: 0.22 })
  );
  bullet.position.y = 0.71;
  bullet.rotation.x = 0.16;
  lipGroup.add(bullet);

  lipGroup.position.set(-0.08, 0, 0.3);
  lipGroup.rotation.y = -0.35;
  groundToY(lipGroup, 0);
  root.add(lipGroup);

  // 3. Opened Luxury Powder Compact Mirror Case w/ Pressed Blush Pan
  const compactGroup = new THREE.Group();
  const caseShellMat = new THREE.MeshPhysicalMaterial({ color: 0x121417, roughness: 0.12, clearcoat: 1.0 });
  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.085, 36), caseShellMat);
  baseDisc.position.y = 0.042;
  compactGroup.add(baseDisc);
  const baseRim = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.012, 10, 36), goldMat);
  baseRim.rotation.x = Math.PI / 2;
  baseRim.position.y = 0.084;
  compactGroup.add(baseRim);

  const powderTex = trackTex(ctx, createPressedPowderTexture(ctx.maxAnisotropy));
  const pan = new THREE.Mesh(
    new THREE.CircleGeometry(0.225, 32),
    new THREE.MeshStandardMaterial({ map: powderTex, roughness: 0.92 })
  );
  pan.rotation.x = -Math.PI / 2;
  pan.position.y = 0.088;
  compactGroup.add(pan);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.085, -0.27);
  lidPivot.rotation.x = -1.62;
  const lidDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.055, 36), caseShellMat);
  lidDisc.position.set(0, 0.025, 0.27);
  lidPivot.add(lidDisc);
  const mirror = new THREE.Mesh(
    new THREE.CircleGeometry(0.23, 32),
    new THREE.MeshPhysicalMaterial({ color: 0xe6eaf0, metalness: 0.98, roughness: 0.04, clearcoat: 1 })
  );
  mirror.rotation.x = Math.PI / 2;
  mirror.position.set(0, -0.005, 0.27);
  lidPivot.add(mirror);
  compactGroup.add(lidPivot);

  compactGroup.position.set(0.1, 0, 0.06);
  compactGroup.rotation.y = 0.22;
  groundToY(compactGroup, 0);
  root.add(compactGroup);

  // 4. Minimalist Matte Cream SPF 50+ Squeeze Tube
  const tubeGroup = new THREE.Group();
  const tubeBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.115, 0.72, 28),
    new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.68 })
  );
  tubeBody.scale.set(1.18, 1, 0.56);
  tubeBody.position.y = 0.48;
  tubeGroup.add(tubeBody);

  // Pinched crimp top seam
  const crimp = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.045, 0.028), new THREE.MeshStandardMaterial({ color: 0xe8e2d7, roughness: 0.74 }));
  crimp.position.y = 0.855;
  tubeGroup.add(crimp);

  const spfTex = trackTex(
    ctx,
    createProductLabelTexture('SPF 50+', 'PA++++ Mineral Fluid', '#1E1A1D', '#FAF7F2', '#E11D48', ctx.maxAnisotropy, {
      eyebrow: 'DAILY SHIELD',
      footer: 'NO WHITE CAST · 50ml',
    })
  );
  const spfLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.24), createDecalMaterial(spfTex, 0.9, 0));
  spfLabel.position.set(0, 0.48, 0.112);
  tubeGroup.add(spfLabel);

  const flipCap = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.112, 0.14, 24), blackMat);
  flipCap.position.y = 0.07;
  tubeGroup.add(flipCap);

  tubeGroup.position.set(0.68, 0, 0.26);
  tubeGroup.rotation.y = 0.28;
  groundToY(tubeGroup, 0);
  root.add(tubeGroup);

  return root;
}

export function buildBabyKids(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const wood = getCachedResource(ctx, 'wood-D1A97B-A67E50', () =>
    createWoodGrainTextures(ctx.maxAnisotropy, '#D1A97B', '#A67E50')
  );
  const woodMat = new THREE.MeshStandardMaterial({
    map: wood.map,
    bumpMap: wood.bumpMap,
    bumpScale: 0.01,
    roughness: 0.72,
  });

  // 1. Beechwood Rainbow Stacking Rings Tower
  const stackerGroup = new THREE.Group();
  const baseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.39, 0),
    new THREE.Vector2(0.39, 0.045),
    new THREE.Vector2(0.35, 0.095),
    new THREE.Vector2(0.08, 0.1),
  ];
  stackerGroup.add(new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 32), woodMat));

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 0.9, 22), woodMat);
  post.position.y = 0.5;
  stackerGroup.add(post);

  const ringPalette = [0xc94a38, 0xe59b32, 0x3b9a7c, 0x3b78b8, 0x7c5ca8];
  ringPalette.forEach((hex, idx) => {
    const r = 0.275 - idx * 0.032;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.068, 18, 34),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.52, metalness: 0.02 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.16 + idx * 0.132;
    stackerGroup.add(ring);
  });

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 18), woodMat);
  finial.position.y = 0.94;
  stackerGroup.add(finial);

  stackerGroup.position.set(-0.38, 0, -0.02);
  groundToY(stackerGroup, 0);
  root.add(stackerGroup);

  // 2. Anti-Colic Wide-Neck Feeding Bottle w/ Graduation Scale & Handles
  const bottleGroup = new THREE.Group();
  const waistProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.19, 0),
    new THREE.Vector2(0.22, 0.04),
    new THREE.Vector2(0.215, 0.28),
    new THREE.Vector2(0.192, 0.42),
    new THREE.Vector2(0.218, 0.56),
    new THREE.Vector2(0.21, 0.72),
    new THREE.Vector2(0.185, 0.74),
  ];
  const bGlass = new THREE.Mesh(
    new THREE.LatheGeometry(waistProfile, 32),
    makeGlassMaterial(ctx, 0xf8fafc, { transmission: 0.74, opacity: 0.44, roughness: 0.1, depthWrite: false })
  );
  bGlass.renderOrder = 2;
  bottleGroup.add(bGlass);

  const milk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.192, 0.44, 28),
    new THREE.MeshStandardMaterial({ color: 0xfefae8, roughness: 0.62 })
  );
  milk.position.y = 0.25;
  bottleGroup.add(milk);

  const milkMeniscus = new THREE.Mesh(
    new THREE.TorusGeometry(0.178, 0.007, 8, 28),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, clearcoat: 0.95 })
  );
  milkMeniscus.rotation.x = Math.PI / 2;
  milkMeniscus.position.y = 0.47;
  bottleGroup.add(milkMeniscus);

  // Printed ml graduation markings wrapping bottle
  const scaleTex = trackTex(ctx, createBottleScaleTexture(ctx.maxAnisotropy));
  const scaleMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.223, 0.223, 0.42, 28, 1, true, -Math.PI * 0.4, Math.PI * 0.8),
    new THREE.MeshBasicMaterial({ map: scaleTex, transparent: true, depthWrite: false })
  );
  scaleMesh.position.y = 0.36;
  scaleMesh.renderOrder = 3;
  bottleGroup.add(scaleMesh);

  const skyCollarMat = new THREE.MeshStandardMaterial({ color: 0x5ba8d6, roughness: 0.44 });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.232, 0.115, 28), skyCollarMat);
  collar.position.y = 0.78;
  bottleGroup.add(collar);

  // Ergonomic twin side handles
  for (const side of [-1, 1]) {
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.2, 0.76, 0),
      new THREE.Vector3(side * 0.34, 0.68, 0),
      new THREE.Vector3(side * 0.35, 0.48, 0),
      new THREE.Vector3(side * 0.22, 0.42, 0),
    ]);
    bottleGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hCurve, 18, 0.025, 10, false), skyCollarMat));
  }

  const nippleProfile = [
    new THREE.Vector2(0, 0.82),
    new THREE.Vector2(0.16, 0.82),
    new THREE.Vector2(0.13, 0.9),
    new THREE.Vector2(0.068, 0.94),
    new THREE.Vector2(0.056, 1.02),
    new THREE.Vector2(0.042, 1.06),
    new THREE.Vector2(0, 1.075),
  ];
  bottleGroup.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(nippleProfile, 24),
      new THREE.MeshStandardMaterial({ color: 0xf4dca4, roughness: 0.42 })
    )
  );

  bottleGroup.position.set(0.42, 0, 0.12);
  bottleGroup.rotation.y = -0.25;
  groundToY(bottleGroup, 0);
  root.add(bottleGroup);

  // 3. Matte Platinum-Silicone Suction Baby Bowl & Spoon
  const bowlGroup = new THREE.Group();
  const siliconeMat = new THREE.MeshStandardMaterial({ color: 0xd98a6c, roughness: 0.82 });
  const bowlProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.24, 0.04),
    new THREE.Vector2(0.27, 0.2),
    new THREE.Vector2(0.24, 0.22),
    new THREE.Vector2(0.21, 0.07),
    new THREE.Vector2(0, 0.07),
  ];
  bowlGroup.add(new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 28), siliconeMat));

  const spoonHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.34, 10), woodMat);
  spoonHandle.rotation.z = Math.PI / 2.6;
  spoonHandle.position.set(0.12, 0.2, 0);
  bowlGroup.add(spoonHandle);
  const spoonTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), siliconeMat);
  spoonTip.scale.set(1.2, 0.45, 0.85);
  spoonTip.position.set(-0.04, 0.11, 0);
  bowlGroup.add(spoonTip);

  bowlGroup.position.set(0.06, 0, 0.48);
  groundToY(bowlGroup, 0);
  root.add(bowlGroup);

  return root;
}
