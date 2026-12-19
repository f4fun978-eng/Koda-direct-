import * as THREE from 'three';
import {
  createBraidedWeaveTextures,
  createBrushedMetalTextures,
  createGanChargerBadgeTexture,
  createPhoneScreenTexture,
  createPowerBankDisplayTexture,
} from './proceduralTextures';
import {
  type BuildContext,
  createDecalMaterial,
  getCachedResource,
  groundToY,
  makeRoundedBox,
  trackTex,
} from './modelUtils';

function createUsbPortAssembly(
  width: number,
  height: number,
  depth: number,
  steelMat: THREE.Material,
  cavityMat: THREE.Material,
  tongueMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const bezel = new THREE.Mesh(makeRoundedBox(width, height, depth, Math.min(height * 0.42, 0.012), 0.004), steelMat);
  g.add(bezel);
  const cavity = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.78, height * 0.62, depth * 0.8),
    cavityMat
  );
  cavity.position.z = depth * 0.16;
  g.add(cavity);
  const tongue = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.62, height * 0.16, depth * 0.5),
    tongueMat
  );
  tongue.position.set(0, 0, depth * 0.16);
  g.add(tongue);
  return g;
}

export function buildElectronicAccessories(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const brushedDark = getCachedResource(ctx, 'brushed-125', () =>
    createBrushedMetalTextures(ctx.maxAnisotropy, 125)
  );
  const brushedSilver = getCachedResource(ctx, 'brushed-145', () =>
    createBrushedMetalTextures(ctx.maxAnisotropy, 145)
  );

  const obsidianAlumMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e2126,
    metalness: 0.9,
    roughness: 0.34,
    bumpMap: brushedDark.bumpMap,
    bumpScale: 0.003,
    roughnessMap: brushedDark.roughnessMap,
    anisotropy: 0.75,
    clearcoat: 0.12,
  });

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x9aa0a6,
    metalness: 0.94,
    roughness: 0.24,
    bumpMap: brushedSilver.bumpMap,
    bumpScale: 0.002,
    anisotropy: 0.85,
  });

  const gunmetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f343c,
    metalness: 0.82,
    roughness: 0.32,
    bumpMap: brushedDark.bumpMap,
    bumpScale: 0.0025,
    anisotropy: 0.65,
  });

  const matteElastomerMat = new THREE.MeshStandardMaterial({
    color: 0x17191d,
    roughness: 0.82,
    metalness: 0.03,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde2,
    metalness: 0.96,
    roughness: 0.14,
  });

  const goldPinMat = new THREE.MeshStandardMaterial({
    color: 0xd4af55,
    metalness: 0.96,
    roughness: 0.16,
  });

  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x060708,
    roughness: 0.9,
    metalness: 0.1,
  });

  // =========================================================================
  // 1. Anodized 20,000mAh Power Bank with Recessed OLED Display & Metal Ports
  // =========================================================================
  const pbGroup = new THREE.Group();

  const pbBody = new THREE.Mesh(makeRoundedBox(0.92, 0.155, 0.48, 0.055, 0.018), obsidianAlumMat);
  pbGroup.add(pbBody);

  // Subtle bead-blasted grip end-cap on left side
  const pbGripBand = new THREE.Mesh(
    makeRoundedBox(0.18, 0.159, 0.484, 0.04, 0.014),
    matteElastomerMat
  );
  pbGripBand.position.x = -0.37;
  pbGroup.add(pbGripBand);

  // Precision chamfered brass seam ring separating polymer grip and aluminum shell
  const pbSeam = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.161, 0.486), goldPinMat);
  pbSeam.position.x = -0.275;
  pbGroup.add(pbSeam);

  // Recessed glossy OLED screen panel on top face
  const pbDisplayBezel = new THREE.Mesh(
    makeRoundedBox(0.36, 0.016, 0.19, 0.025, 0.004),
    matteElastomerMat
  );
  pbDisplayBezel.position.set(0.16, 0.078, 0.02);
  pbGroup.add(pbDisplayBezel);

  const pbScreenTex = trackTex(ctx, createPowerBankDisplayTexture(ctx.maxAnisotropy));
  const pbScreenMat = new THREE.MeshStandardMaterial({
    map: pbScreenTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: pbScreenTex,
    emissiveIntensity: 0.62,
    roughness: 0.12,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const pbScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.315, 0.152), pbScreenMat);
  pbScreen.rotation.x = -Math.PI / 2;
  pbScreen.position.set(0.16, 0.089, 0.02);
  pbGroup.add(pbScreen);

  // Glossy cover lens over OLED display (zero depth fight)
  const pbGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.33, 0.165),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0,
      clearcoat: 1,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  pbGlass.rotation.x = -Math.PI / 2;
  pbGlass.position.set(0.16, 0.092, 0.02);
  pbGlass.renderOrder = 2;
  pbGroup.add(pbGlass);

  // 4 recessed micro-LED status pips
  for (let i = 0; i < 4; i++) {
    const bezelPip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12), titaniumMat);
    bezelPip.position.set(-0.18 + i * 0.044, 0.079, 0.125);
    pbGroup.add(bezelPip);

    const ledMat = new THREE.MeshBasicMaterial({ color: i < 3 ? 0x6ce9a6 : 0x3b424c });
    const ledDot = new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), ledMat);
    ledDot.rotation.x = -Math.PI / 2;
    ledDot.position.set(-0.18 + i * 0.044, 0.084, 0.125);
    pbGroup.add(ledDot);
  }

  // Side machined power button on front edge
  const pwrBtn = new THREE.Mesh(makeRoundedBox(0.075, 0.028, 0.024, 0.01, 0.003), titaniumMat);
  pwrBtn.position.set(0.26, 0.0, 0.244);
  pbGroup.add(pwrBtn);

  // Right-end port plate: 2x USB-C + 1x USB-A machined port recesses
  const portPlate = new THREE.Mesh(makeRoundedBox(0.012, 0.105, 0.36, 0.02, 0.003), gunmetalMat);
  portPlate.position.set(0.46, 0, 0);
  pbGroup.add(portPlate);

  const pbUsbC1 = createUsbPortAssembly(0.068, 0.024, 0.016, steelMat, cavityMat, goldPinMat);
  pbUsbC1.rotation.y = Math.PI / 2;
  pbUsbC1.position.set(0.466, 0.01, -0.1);
  pbGroup.add(pbUsbC1);

  const pbUsbC2 = createUsbPortAssembly(0.068, 0.024, 0.016, steelMat, cavityMat, goldPinMat);
  pbUsbC2.rotation.y = Math.PI / 2;
  pbUsbC2.position.set(0.466, 0.01, 0);
  pbGroup.add(pbUsbC2);

  const pbUsbA = createUsbPortAssembly(0.095, 0.042, 0.016, steelMat, cavityMat, new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45 }));
  pbUsbA.rotation.y = Math.PI / 2;
  pbUsbA.position.set(0.466, 0.006, 0.11);
  pbGroup.add(pbUsbA);

  pbGroup.position.set(-0.34, 0, 0.22);
  pbGroup.rotation.y = 0.24;
  groundToY(pbGroup, 0);
  root.add(pbGroup);

  // =========================================================================
  // 2. 65W Multi-Port GaN Fast Charger Block with Prongs & Etched Faceplate
  // =========================================================================
  const ganGroup = new THREE.Group();

  const ganBody = new THREE.Mesh(makeRoundedBox(0.32, 0.34, 0.34, 0.05, 0.018), gunmetalMat);
  ganGroup.add(ganBody);

  // Glossy front port faceplate slightly recessed with brass perimeter ring
  const ganFaceFrame = new THREE.Mesh(makeRoundedBox(0.28, 0.3, 0.018, 0.036, 0.004), goldPinMat);
  ganFaceFrame.position.z = 0.168;
  ganGroup.add(ganFaceFrame);

  const ganFace = new THREE.Mesh(makeRoundedBox(0.265, 0.285, 0.016, 0.032, 0.004), matteElastomerMat);
  ganFace.position.z = 0.172;
  ganGroup.add(ganFace);

  // Ports on front face (2x USB-C + 1x USB-A)
  const gc1 = createUsbPortAssembly(0.068, 0.025, 0.014, steelMat, cavityMat, goldPinMat);
  gc1.position.set(0, 0.075, 0.18);
  ganGroup.add(gc1);

  const gc2 = createUsbPortAssembly(0.068, 0.025, 0.014, steelMat, cavityMat, goldPinMat);
  gc2.position.set(0, 0.012, 0.18);
  ganGroup.add(gc2);

  const ga1 = createUsbPortAssembly(0.095, 0.044, 0.014, steelMat, cavityMat, new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 }));
  ga1.position.set(0, -0.068, 0.18);
  ganGroup.add(ga1);

  // Side laser-etched "65W GaN III" badge
  const ganBadgeTex = trackTex(ctx, createGanChargerBadgeTexture(ctx.maxAnisotropy));
  const ganBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), createDecalMaterial(ganBadgeTex, 0.48, 0.18));
  ganBadge.position.set(0.163, 0, 0);
  ganBadge.rotation.y = Math.PI / 2;
  ganGroup.add(ganBadge);

  const ganBadgeL = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), createDecalMaterial(ganBadgeTex, 0.48, 0.18));
  ganBadgeL.position.set(-0.163, 0, 0);
  ganBadgeL.rotation.y = -Math.PI / 2;
  ganGroup.add(ganBadgeL);

  // Wall prongs extending cleanly backward
  for (const px of [-0.065, 0.065]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 14), matteElastomerMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(px, -0.015, -0.178);
    ganGroup.add(collar);

    const prong = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.095, 6, 12), steelMat);
    prong.rotation.x = Math.PI / 2;
    prong.position.set(px, -0.015, -0.24);
    ganGroup.add(prong);
  }

  ganGroup.position.set(-0.78, 0, -0.24);
  ganGroup.rotation.y = 0.42;
  groundToY(ganGroup, 0);
  root.add(ganGroup);

  // =========================================================================
  // 3. Machined Aluminum Phone Stand + Titanium Flagship Smartphone
  // =========================================================================
  const standGroup = new THREE.Group();

  const standBase = new THREE.Mesh(makeRoundedBox(0.46, 0.034, 0.46, 0.04, 0.008), titaniumMat);
  standGroup.add(standBase);

  // Silicone anti-slip pad on top of stand base
  const basePad = new THREE.Mesh(makeRoundedBox(0.38, 0.01, 0.38, 0.03, 0.003), matteElastomerMat);
  basePad.position.y = 0.019;
  standGroup.add(basePad);

  // Angled aluminum riser arm with hinge barrel
  const hingeBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.32, 20), steelMat);
  hingeBarrel.rotation.z = Math.PI / 2;
  hingeBarrel.position.set(0, 0.045, -0.14);
  standGroup.add(hingeBarrel);

  const armPivot = new THREE.Group();
  armPivot.position.set(0, 0.045, -0.14);
  armPivot.rotation.x = -0.34;

  // Dual upright struts leaving a central cable pass-through window
  for (const sx of [-0.095, 0.095]) {
    const strut = new THREE.Mesh(makeRoundedBox(0.075, 0.56, 0.03, 0.02, 0.006), titaniumMat);
    strut.position.set(sx, 0.28, 0);
    armPivot.add(strut);
  }
  const topCrossbar = new THREE.Mesh(makeRoundedBox(0.28, 0.14, 0.03, 0.025, 0.006), titaniumMat);
  topCrossbar.position.set(0, 0.52, 0);
  armPivot.add(topCrossbar);

  const backPad = new THREE.Mesh(makeRoundedBox(0.24, 0.11, 0.01, 0.02, 0.003), matteElastomerMat);
  backPad.position.set(0, 0.52, 0.018);
  armPivot.add(backPad);

  // Cradle ledge supporting phone
  const ledge = new THREE.Mesh(makeRoundedBox(0.32, 0.024, 0.11, 0.015, 0.005), titaniumMat);
  ledge.position.set(0, 0.11, 0.06);
  armPivot.add(ledge);
  const ledgeLip = new THREE.Mesh(makeRoundedBox(0.32, 0.055, 0.022, 0.012, 0.004), matteElastomerMat);
  ledgeLip.position.set(0, 0.135, 0.11);
  armPivot.add(ledgeLip);

  standGroup.add(armPivot);
  standGroup.position.set(0.34, 0, -0.2);
  standGroup.rotation.y = -0.18;
  groundToY(standGroup, 0);
  root.add(standGroup);

  // Separate flagship Smartphone seated cleanly on stand cradle (explodes nicely off stand!)
  const phoneGroup = new THREE.Group();
  const phoneFrame = new THREE.Mesh(makeRoundedBox(0.45, 0.92, 0.044, 0.065, 0.01), titaniumMat);
  phoneGroup.add(phoneFrame);

  // Rear satin dark titanium glass back
  const phoneBack = new THREE.Mesh(
    makeRoundedBox(0.422, 0.892, 0.01, 0.055, 0.003),
    new THREE.MeshPhysicalMaterial({ color: 0x1a1e24, roughness: 0.42, metalness: 0.25, clearcoat: 0.35 })
  );
  phoneBack.position.z = -0.02;
  phoneGroup.add(phoneBack);

  // Rear Triple-Lens Sapphire Camera Island
  const camIsland = new THREE.Mesh(makeRoundedBox(0.21, 0.22, 0.024, 0.042, 0.006), gunmetalMat);
  camIsland.position.set(-0.085, 0.305, -0.032);
  phoneGroup.add(camIsland);

  const lensRingPositions: [number, number][] = [
    [-0.13, 0.35],
    [-0.13, 0.26],
    [-0.042, 0.305],
  ];
  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.04,
    metalness: 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.77,
    envMapIntensity: 1.75,
    opacity: 0.96,
    transparent: true,
  });
  const irisCoatMat = new THREE.MeshPhysicalMaterial({
    color: 0x263f7a,
    metalness: 0.72,
    roughness: 0.14,
    iridescence: 0.85,
    iridescenceIOR: 1.5,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xeaf4ff });
  for (const [lx, ly] of lensRingPositions) {
    const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.039, 0.02, 24), steelMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.set(lx, ly, -0.046);
    phoneGroup.add(outerRing);

    const brassBevel = new THREE.Mesh(new THREE.TorusGeometry(0.0335, 0.0028, 8, 24), goldPinMat);
    brassBevel.position.set(lx, ly, -0.0565);
    phoneGroup.add(brassBevel);

    const innerBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.022, 22), cavityMat);
    innerBarrel.rotation.x = Math.PI / 2;
    innerBarrel.position.set(lx, ly, -0.047);
    phoneGroup.add(innerBarrel);

    const iris = new THREE.Mesh(new THREE.RingGeometry(0.009, 0.017, 18), irisCoatMat);
    iris.rotation.y = Math.PI;
    iris.position.set(lx, ly, -0.0585);
    phoneGroup.add(iris);

    const optic = new THREE.Mesh(new THREE.CircleGeometry(0.022, 20), lensGlassMat);
    optic.rotation.y = Math.PI;
    optic.position.set(lx, ly, -0.0595);
    phoneGroup.add(optic);

    const glint = new THREE.Mesh(new THREE.CircleGeometry(0.0042, 10), glintMat);
    glint.rotation.y = Math.PI;
    glint.position.set(lx + 0.008, ly + 0.009, -0.0602);
    phoneGroup.add(glint);
  }
  // Flash & LiDAR scanner dots
  const flash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.008, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.2, metalness: 0.2 })
  );
  flash.rotation.x = Math.PI / 2;
  flash.position.set(-0.042, 0.375, -0.044);
  phoneGroup.add(flash);

  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 16), cavityMat);
  lidar.rotation.x = Math.PI / 2;
  lidar.position.set(-0.042, 0.235, -0.044);
  phoneGroup.add(lidar);

  // Side volume / action / power buttons
  const powerBtn = new THREE.Mesh(makeRoundedBox(0.016, 0.11, 0.018, 0.006, 0.002), steelMat);
  powerBtn.position.set(0.227, 0.12, 0);
  phoneGroup.add(powerBtn);
  for (const vy of [0.22, 0.11, -0.01]) {
    const vBtn = new THREE.Mesh(
      makeRoundedBox(0.016, vy > 0.2 ? 0.045 : 0.08, 0.018, 0.006, 0.002),
      steelMat
    );
    vBtn.position.set(-0.227, vy, 0);
    phoneGroup.add(vBtn);
  }

  // Bottom USB-C port & speaker grille dots
  const phUsb = createUsbPortAssembly(0.068, 0.018, 0.012, steelMat, cavityMat, goldPinMat);
  phUsb.rotation.x = Math.PI / 2;
  phUsb.position.set(0, -0.461, 0);
  phoneGroup.add(phUsb);
  for (let s = -4; s <= 4; s++) {
    if (Math.abs(s) <= 1) continue;
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.008, 8), cavityMat);
    dot.position.set(s * 0.028, -0.46, 0);
    phoneGroup.add(dot);
  }

  // Front crisp OLED Lock Screen Display
  const screenTex = trackTex(ctx, createPhoneScreenTexture(ctx.maxAnisotropy));
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: screenTex,
    emissiveIntensity: 0.58,
    roughness: 0.08,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const bezel = new THREE.Mesh(
    makeRoundedBox(0.428, 0.896, 0.008, 0.055, 0.003),
    cavityMat
  );
  bezel.position.z = 0.021;
  phoneGroup.add(bezel);

  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.398, 0.86), screenMat);
  screenPlane.position.z = 0.026;
  phoneGroup.add(screenPlane);

  // Align smartphone directly resting inside the angled stand cradle
  const localPhonePos = new THREE.Vector3(0, 0.58, 0.06);
  standGroup.updateMatrixWorld(true);
  phoneGroup.position.copy(localPhonePos).applyMatrix4(armPivot.matrixWorld);
  phoneGroup.rotation.set(-0.34, -0.18, 0, 'YXZ');
  root.add(phoneGroup);

  // =========================================================================
  // 4. True-Wireless Earbuds in Open Hinged Pebble Charging Case
  // =========================================================================
  const caseGroup = new THREE.Group();

  // Base pebble shell
  const caseBase = new THREE.Mesh(makeRoundedBox(0.36, 0.17, 0.25, 0.085, 0.024), matteElastomerMat);
  caseGroup.add(caseBase);

  // Glossy inner deck plate
  const innerDeck = new THREE.Mesh(
    makeRoundedBox(0.32, 0.02, 0.21, 0.068, 0.006),
    new THREE.MeshPhysicalMaterial({ color: 0x0e1014, roughness: 0.14, clearcoat: 0.9 })
  );
  innerDeck.position.y = 0.082;
  caseGroup.add(innerDeck);

  // Twin oval charging wells + gold pogo pins
  for (const wx of [-0.075, 0.075]) {
    const well = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.014, 18), cavityMat);
    well.scale.set(1, 1, 1.35);
    well.position.set(wx, 0.088, 0);
    caseGroup.add(well);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 10), goldPinMat);
    pin.position.set(wx, 0.094, 0.032);
    caseGroup.add(pin);
  }

  // Front pairing LED indicator & USB-C charging port on bottom edge
  const pairLed = new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), new THREE.MeshBasicMaterial({ color: 0x6ce9a6 }));
  pairLed.position.set(0, 0.01, 0.128);
  caseGroup.add(pairLed);

  const caseUsb = createUsbPortAssembly(0.056, 0.02, 0.012, steelMat, cavityMat, goldPinMat);
  caseUsb.position.set(0, -0.045, 0.125);
  caseGroup.add(caseUsb);

  // Machined metallic rear hinge barrel
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.19, 16), titaniumMat);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 0.088, -0.115);
  caseGroup.add(hinge);

  // Open pebble lid hinged cleanly backward
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.088, -0.115);
  lidPivot.rotation.x = -1.78;
  const lidShell = new THREE.Mesh(makeRoundedBox(0.36, 0.11, 0.25, 0.082, 0.022), matteElastomerMat);
  lidShell.position.set(0, 0.05, 0.115);
  lidPivot.add(lidShell);
  const lidInner = new THREE.Mesh(
    makeRoundedBox(0.31, 0.022, 0.205, 0.065, 0.006),
    new THREE.MeshPhysicalMaterial({ color: 0x0e1014, roughness: 0.12, clearcoat: 0.9 })
  );
  lidInner.position.set(0, 0.0, 0.115);
  lidPivot.add(lidInner);
  caseGroup.add(lidPivot);

  // Realistic multi-part in-ear wireless earbuds seated inside charging wells
  const budGlossMat = new THREE.MeshPhysicalMaterial({
    color: 0x16191e,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 1.0,
  });
  const tipSiliconeMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f36,
    roughness: 0.88,
    metalness: 0.02,
  });

  const makeEarbud = (side: -1 | 1): THREE.Group => {
    const b = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.052, 20, 16), budGlossMat);
    head.scale.set(0.95, 1.0, 1.15);
    b.add(head);
    // Acoustic mesh grille ring + micro vent slit + brushed accent collar
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.008, 18), titaniumMat);
    grille.rotation.x = Math.PI / 2;
    grille.position.set(0, 0.015, 0.056);
    b.add(grille);
    const grilleAccent = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0022, 8, 18), goldPinMat);
    grilleAccent.position.set(0, 0.015, 0.06);
    b.add(grilleAccent);
    const ventSlit = new THREE.Mesh(makeRoundedBox(0.022, 0.006, 0.006, 0.002, 0.001), steelMat);
    ventSlit.position.set(side * 0.038, 0.024, 0.028);
    ventSlit.rotation.y = side * 0.7;
    b.add(ventSlit);
    // Angled sound nozzle + matte silicone dome ear tip
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.04, 14), titaniumMat);
    nozzle.rotation.z = side * 0.82;
    nozzle.position.set(-side * 0.042, 0.005, 0.012);
    b.add(nozzle);
    const earTip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), tipSiliconeMat);
    earTip.scale.set(0.82, 1.0, 1.0);
    earTip.position.set(-side * 0.058, 0.008, 0.012);
    b.add(earTip);
    // Tapered stem + brushed metal mic contact cap
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.013, 0.115, 14), budGlossMat);
    stem.rotation.x = -0.18;
    stem.position.set(side * 0.012, -0.068, 0.01);
    b.add(stem);
    const tipCap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.013, 0.022, 14), steelMat);
    tipCap.rotation.x = -0.18;
    tipCap.position.set(side * 0.012, -0.125, 0.02);
    b.add(tipCap);
    return b;
  };

  const leftBud = makeEarbud(-1);
  leftBud.position.set(-0.075, 0.165, 0.0);
  leftBud.rotation.set(-0.18, 0.25, -0.14);
  caseGroup.add(leftBud);

  const rightBud = makeEarbud(1);
  rightBud.position.set(0.075, 0.165, 0.0);
  rightBud.rotation.set(-0.18, -0.25, 0.14);
  caseGroup.add(rightBud);

  caseGroup.position.set(0.58, 0, 0.36);
  caseGroup.rotation.y = -0.38;
  groundToY(caseGroup, 0);
  root.add(caseGroup);

  // =========================================================================
  // 5. Coiled Braided Nylon USB-C Cable with Aluminum Plugs & Strain Reliefs
  // =========================================================================
  const cableGroup = new THREE.Group();
  const braid = getCachedResource(ctx, 'braid-2B3038-464D58-22-3', () =>
    createBraidedWeaveTextures(ctx.maxAnisotropy, '#2B3038', '#464D58', 22, 3)
  );

  const braidedMat = new THREE.MeshStandardMaterial({
    map: braid.map,
    bumpMap: braid.bumpMap,
    bumpScale: 0.012,
    roughness: 0.9,
    metalness: 0.04,
  });

  // Natural 2.3-turn flat coil resting on plinth
  const coilPts: THREE.Vector3[] = [];
  const totalPts = 96;
  for (let i = 0; i <= totalPts; i++) {
    const t = i / totalPts;
    const angle = t * Math.PI * 2 * 2.28;
    const radius = 0.2 + t * 0.075;
    const y = 0.025 + Math.sin(t * Math.PI * 2 * 2.28) * 0.004 + (t > 0.5 ? 0.048 * Math.min(1, (t - 0.5) * 3) : 0);
    coilPts.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(coilPts);
  const coilGeo = new THREE.TubeGeometry(curve, 128, 0.022, 12, false);
  const coilMesh = new THREE.Mesh(coilGeo, braidedMat);
  cableGroup.add(coilMesh);

  // Stitched dark-leather cable organizer strap with brushed brass snap button
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x5c3620,
    roughness: 0.76,
    metalness: 0.04,
  });
  const strapLoop = new THREE.Mesh(makeRoundedBox(0.115, 0.088, 0.078, 0.024, 0.008), strapMat);
  strapLoop.position.set(0, 0.045, 0.242);
  cableGroup.add(strapLoop);
  const snapButton = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 16), goldPinMat);
  snapButton.rotation.x = Math.PI / 2;
  snapButton.position.set(0, 0.046, 0.282);
  cableGroup.add(snapButton);

  // Two detailed USB-C connectors at start & end of coil
  const makeUsbCPlug = (pos: THREE.Vector3, tangent: THREE.Vector3) => {
    const pGroup = new THREE.Group();
    const strain = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.06, 14), matteElastomerMat);
    strain.rotation.x = Math.PI / 2;
    strain.position.z = 0.03;
    pGroup.add(strain);

    const housing = new THREE.Mesh(makeRoundedBox(0.068, 0.034, 0.11, 0.014, 0.005), obsidianAlumMat);
    housing.position.z = 0.105;
    pGroup.add(housing);

    const accentRing = new THREE.Mesh(makeRoundedBox(0.07, 0.036, 0.014, 0.014, 0.003), goldPinMat);
    accentRing.position.z = 0.145;
    pGroup.add(accentRing);

    const tip = new THREE.Mesh(makeRoundedBox(0.048, 0.018, 0.055, 0.008, 0.003), steelMat);
    tip.position.z = 0.18;
    pGroup.add(tip);

    pGroup.position.copy(pos);
    pGroup.lookAt(pos.clone().add(tangent));
    cableGroup.add(pGroup);
  };

  makeUsbCPlug(coilPts[0], curve.getTangent(0).negate());
  makeUsbCPlug(coilPts[coilPts.length - 1], curve.getTangent(1));

  cableGroup.position.set(-0.22, 0, -0.44);
  groundToY(cableGroup, 0);
  root.add(cableGroup);

  return root;
}
