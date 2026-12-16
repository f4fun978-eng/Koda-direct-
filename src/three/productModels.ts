import * as THREE from 'three';
import type { CategoryId } from '../types/store';
import { createProductLabelTexture, createWatchDialTexture } from './proceduralTextures';

interface BuildContext {
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  textures: THREE.Texture[];
}

function enableShadows(group: THREE.Object3D, cast: boolean) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = cast;
      obj.receiveShadow = true;
    }
  });
}

function makeRoundedBox(w: number, h: number, d: number, radius = 0.06): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + w - radius, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + radius);
  shape.lineTo(x + w, y + h - radius);
  shape.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  shape.lineTo(x + radius, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: Math.min(radius * 0.45, 0.03),
    bevelSize: Math.min(radius * 0.45, 0.03),
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function buildHealthPersonalCare(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  // 1. Frosted Pump Face Wash Bottle (Lathe + metallic collar + nozzle)
  const bottleProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.34, 0.06),
    new THREE.Vector2(0.34, 0.72),
    new THREE.Vector2(0.28, 0.88),
    new THREE.Vector2(0.14, 0.96),
    new THREE.Vector2(0.14, 1.06),
  ];
  const frostedMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce9f2,
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.45,
  });
  const bottle = new THREE.Mesh(new THREE.LatheGeometry(bottleProfile, 28), frostedMat);
  bottle.position.set(-0.46, 0, 0.06);
  root.add(bottle);

  const labelTex = createProductLabelTexture('FACE WASH', 'Botanical 200ml', '#F8FAFC', '#0F172A', '#0F6CBD', ctx.maxAnisotropy);
  ctx.textures.push(labelTex);
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.345, 0.345, 0.42, 28, 1, true, -Math.PI * 0.4, Math.PI * 0.8),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.72, metalness: 0 })
  );
  label.position.set(-0.46, 0.42, 0.06);
  root.add(label);

  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, metalness: 0.88, roughness: 0.18 });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.14, 24), chromeMat);
  collar.position.set(-0.46, 1.1, 0.06);
  root.add(collar);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 18), chromeMat);
  stem.position.set(-0.46, 1.22, 0.06);
  root.add(stem);

  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.24, 14), chromeMat);
  nozzle.rotation.z = Math.PI / 2.2;
  nozzle.position.set(-0.34, 1.27, 0.06);
  root.add(nozzle);

  // 2. Amber Glass Eau de Parfum Flacon
  const amberMat = new THREE.MeshPhysicalMaterial({
    color: 0xb45309,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    transmission: ctx.isSoftwareGl ? 0 : 0.45,
    opacity: ctx.isSoftwareGl ? 0.92 : 1,
    transparent: true,
  });
  const perfumeBody = new THREE.Mesh(makeRoundedBox(0.46, 0.56, 0.28, 0.08), amberMat);
  perfumeBody.position.set(0.42, 0.31, 0.16);
  root.add(perfumeBody);

  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.72, metalness: 0.05 });
  const perfumeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 22), walnutMat);
  perfumeCap.position.set(0.42, 0.72, 0.16);
  root.add(perfumeCap);

  const goldRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.05, 22),
    new THREE.MeshStandardMaterial({ color: 0xd4a44a, metalness: 0.92, roughness: 0.18 })
  );
  goldRing.position.set(0.42, 0.61, 0.16);
  root.add(goldRing);

  // 3. Matte Ceramic Lotion Vessel
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.82, metalness: 0.02 });
  const lotion = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.78, 28), ceramicMat);
  lotion.position.set(0.06, 0.39, -0.34);
  root.add(lotion);

  const lotionCap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.18, 20), chromeMat);
  lotionCap.position.set(0.06, 0.87, -0.34);
  root.add(lotionCap);

  // 4. Bamboo Toothbrush leaning cleanly
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0xc59b6d, roughness: 0.76, metalness: 0 });
  const brushGroup = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 1.02, 12), bambooMat);
  handle.position.y = 0.51;
  brushGroup.add(handle);
  const bristles = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.16, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
  );
  bristles.position.set(0, 0.91, 0.045);
  brushGroup.add(bristles);
  brushGroup.position.set(0.04, 0.01, 0.34);
  brushGroup.rotation.set(0.18, 0.35, -0.22);
  root.add(brushGroup);

  return root;
}

function buildFoodBeverages(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  // 1. Matte Navy Single-Origin Coffee Tin
  const tinMat = new THREE.MeshStandardMaterial({ color: 0x1d3557, roughness: 0.42, metalness: 0.35 });
  const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.78, 30), tinMat);
  tin.position.set(-0.34, 0.39, -0.05);
  root.add(tin);

  const tinLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.335, 0.335, 0.1, 30),
    new THREE.MeshStandardMaterial({ color: 0x162842, roughness: 0.32, metalness: 0.45 })
  );
  tinLid.position.set(-0.34, 0.79, -0.05);
  root.add(tinLid);

  const coffeeLabelTex = createProductLabelTexture('ETHIOPIA', 'Whole Bean 250g', '#FAF8F5', '#111315', '#C25700', ctx.maxAnisotropy);
  ctx.textures.push(coffeeLabelTex);
  const coffeeLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.324, 0.324, 0.32, 30, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshStandardMaterial({ map: coffeeLabelTex, roughness: 0.78 })
  );
  coffeeLabel.position.set(-0.34, 0.36, -0.05);
  root.add(coffeeLabel);

  // 2. Artisanal Dark Chocolate Bar with Gold Foil
  const chocMat = new THREE.MeshStandardMaterial({ color: 0x2c160c, roughness: 0.38, metalness: 0.06 });
  const barGroup = new THREE.Group();
  const baseBar = new THREE.Mesh(makeRoundedBox(0.42, 0.84, 0.07, 0.02), chocMat);
  barGroup.add(baseBar);

  const sleeve = new THREE.Mesh(
    makeRoundedBox(0.44, 0.54, 0.09, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.82 })
  );
  sleeve.position.y = -0.14;
  barGroup.add(sleeve);

  const goldFoil = new THREE.Mesh(
    new THREE.BoxGeometry(0.43, 0.08, 0.085),
    new THREE.MeshStandardMaterial({ color: 0xd4a44a, metalness: 0.92, roughness: 0.22 })
  );
  goldFoil.position.y = 0.16;
  barGroup.add(goldFoil);
  barGroup.position.set(-0.84, 0.44, 0.26);
  barGroup.rotation.set(-0.14, 0.42, 0);
  root.add(barGroup);

  // 3. Cold-Pressed Juice Bottle with Cork Stopper
  const juiceProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.22, 0),
    new THREE.Vector2(0.23, 0.68),
    new THREE.Vector2(0.11, 0.92),
    new THREE.Vector2(0.11, 1.06),
  ];
  const juice = new THREE.Mesh(
    new THREE.LatheGeometry(juiceProfile, 26),
    new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.14, clearcoat: 0.95 })
  );
  juice.position.set(0.58, 0, 0.06);
  root.add(juice);

  const corkMat = new THREE.MeshStandardMaterial({ color: 0xb0804f, roughness: 0.92 });
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.18, 20), corkMat);
  cork.position.set(0.58, 1.12, 0.06);
  root.add(cork);

  // 4. Dry Fruits Jar
  const jar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.56, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x9a5b2b, roughness: 0.22, clearcoat: 0.8 })
  );
  jar.position.set(0.16, 0.28, 0.34);
  root.add(jar);
  const jarCork = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.12, 22), corkMat);
  jarCork.position.set(0.16, 0.61, 0.34);
  root.add(jarCork);

  return root;
}

function buildHomeKitchen(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  // 1. Glossy Crimson Enameled Dutch Oven
  const enamelMat = new THREE.MeshPhysicalMaterial({
    color: 0xb42318,
    roughness: 0.16,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const potProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.52, 0),
    new THREE.Vector2(0.58, 0.1),
    new THREE.Vector2(0.62, 0.54),
    new THREE.Vector2(0.65, 0.58),
    new THREE.Vector2(0.58, 0.58),
    new THREE.Vector2(0.55, 0.54),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potProfile, 32), enamelMat);
  pot.position.set(-0.22, 0, 0.04);
  root.add(pot);

  const lidProfile = [
    new THREE.Vector2(0.62, 0.58),
    new THREE.Vector2(0.56, 0.67),
    new THREE.Vector2(0.32, 0.72),
    new THREE.Vector2(0.08, 0.74),
    new THREE.Vector2(0, 0.74),
  ];
  const lid = new THREE.Mesh(new THREE.LatheGeometry(lidProfile, 32), enamelMat);
  lid.position.set(-0.22, 0, 0.04);
  root.add(lid);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4d8dc, metalness: 0.92, roughness: 0.18 });
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.12, 24), steelMat);
  knob.position.set(-0.22, 0.81, 0.04);
  root.add(knob);

  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.036, 12, 20, Math.PI), enamelMat);
    handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    handle.position.set(-0.22 + side * 0.62, 0.44, 0.04);
    root.add(handle);
  }

  // 2. Stacked Borosilicate Containers with Bamboo Lids
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6eff2,
    roughness: 0.12,
    clearcoat: 0.9,
    transmission: ctx.isSoftwareGl ? 0 : 0.72,
    opacity: ctx.isSoftwareGl ? 0.55 : 1,
    transparent: true,
  });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0xc89d6c, roughness: 0.72 });

  const sizes: [number, number, number][] = [
    [0.54, 0.24, 0.4],
    [0.42, 0.2, 0.32],
  ];
  let stackY = 0;
  sizes.forEach(([w, h, d]) => {
    const box = new THREE.Mesh(makeRoundedBox(w, h, d, 0.04), glassMat);
    box.position.set(0.68, stackY + h / 2 + 0.02, -0.06);
    root.add(box);

    const bLid = new THREE.Mesh(makeRoundedBox(w + 0.03, 0.045, d + 0.03, 0.02), bambooMat);
    bLid.position.set(0.68, stackY + h + 0.05, -0.06);
    root.add(bLid);
    stackY += h + 0.075;
  });

  // 3. Amber Spray Cleaner Bottle
  const sprayBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 0.62, 22),
    new THREE.MeshPhysicalMaterial({ color: 0x6b3510, roughness: 0.22, clearcoat: 0.85 })
  );
  sprayBody.position.set(0.46, 0.31, 0.44);
  root.add(sprayBody);

  const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });
  const triggerHead = new THREE.Mesh(makeRoundedBox(0.24, 0.14, 0.12, 0.02), blackMat);
  triggerHead.position.set(0.5, 0.72, 0.44);
  root.add(triggerHead);

  return root;
}

function buildBeautyGrooming(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  // 1. Amber Glass Hair Serum Dropper Bottle
  const serumGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.23, 0.64, 28),
    new THREE.MeshPhysicalMaterial({ color: 0x9a3412, roughness: 0.12, clearcoat: 1.0 })
  );
  serumGlass.position.set(-0.52, 0.32, 0.06);
  root.add(serumGlass);

  const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.48 });
  const dropperRing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 22), blackMat);
  dropperRing.position.set(-0.52, 0.71, 0.06);
  root.add(dropperRing);
  const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.14, 10, 16), blackMat);
  bulb.position.set(-0.52, 0.88, 0.06);
  root.add(bulb);

  const serumLabelTex = createProductLabelTexture('HAIR SERUM', '50ml Botanical', '#18181B', '#F8FAFC', '#D4A44A', ctx.maxAnisotropy);
  ctx.textures.push(serumLabelTex);
  const serumLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.233, 0.233, 0.34, 28, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshStandardMaterial({ map: serumLabelTex, roughness: 0.78 })
  );
  serumLabel.position.set(-0.52, 0.31, 0.06);
  root.add(serumLabel);

  // 2. Crimson Matte Lipstick with Brushed Gold Barrel
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9b05b, metalness: 0.94, roughness: 0.18 });
  const lipBase = new THREE.Mesh(makeRoundedBox(0.18, 0.36, 0.18, 0.02), new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.35 }));
  lipBase.position.set(-0.08, 0.19, 0.26);
  root.add(lipBase);

  const lipTube = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.24, 20), goldMat);
  lipTube.position.set(-0.08, 0.48, 0.26);
  root.add(lipTube);

  const bullet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.056, 0.22, 20),
    new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.52 })
  );
  bullet.position.set(-0.08, 0.69, 0.26);
  bullet.rotation.x = 0.15;
  root.add(bullet);

  // 3. Glossy Black Compact Case
  const compact = new THREE.Mesh(
    makeRoundedBox(0.5, 0.48, 0.14, 0.06),
    new THREE.MeshPhysicalMaterial({ color: 0x111315, roughness: 0.1, clearcoat: 1.0 })
  );
  compact.position.set(0.32, 0.27, -0.14);
  compact.rotation.y = -0.25;
  root.add(compact);

  // 4. SPF Sunscreen Tube
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.12, 0.76, 22),
    new THREE.MeshStandardMaterial({ color: 0xf5f3ee, roughness: 0.65 })
  );
  tube.scale.set(1.2, 1, 0.6);
  tube.position.set(0.64, 0.44, 0.18);
  root.add(tube);
  const tubeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 20), blackMat);
  tubeCap.position.set(0.64, 0.07, 0.18);
  root.add(tubeCap);

  return root;
}

function buildBabyKids(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  // 1. Beechwood Ring Stacker Toy (Non-electronic)
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd4a97d, roughness: 0.72 });
  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.1, 28), woodMat);
  baseDisc.position.set(-0.34, 0.05, 0.05);
  root.add(baseDisc);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.92, 18), woodMat);
  post.position.set(-0.34, 0.5, 0.05);
  root.add(post);

  const ringColors = [0xd92d20, 0xf59e0b, 0x10b981, 0x3b82f6, 0x8b5cf6];
  ringColors.forEach((hex, idx) => {
    const r = 0.28 - idx * 0.032;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.068, 16, 28),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.48 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-0.34, 0.17 + idx * 0.132, 0.05);
    root.add(ring);
  });

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), woodMat);
  finial.position.set(-0.34, 0.96, 0.05);
  root.add(finial);

  // 2. Anti-Colic Feeding Bottle
  const bottleGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.72, 26),
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.18,
      clearcoat: 0.85,
      transmission: ctx.isSoftwareGl ? 0 : 0.6,
      opacity: ctx.isSoftwareGl ? 0.85 : 1,
      transparent: true,
    })
  );
  bottleGlass.position.set(0.42, 0.36, 0.14);
  root.add(bottleGlass);

  const milk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.44, 24),
    new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.65 })
  );
  milk.position.set(0.42, 0.24, 0.14);
  root.add(milk);

  const ringCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.23, 0.12, 26),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.42 })
  );
  ringCollar.position.set(0.42, 0.78, 0.14);
  root.add(ringCollar);

  const nipple = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.065, 0.12, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.35 })
  );
  nipple.position.set(0.42, 0.94, 0.14);
  root.add(nipple);

  return root;
}

function buildStationeryOffice(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  // 1. Lay-Flat Spiral A5 Notebook
  const cover = new THREE.Mesh(
    makeRoundedBox(0.68, 0.86, 0.12, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.62 })
  );
  cover.position.set(-0.32, 0.46, -0.08);
  cover.rotation.set(-0.18, 0.24, 0);
  root.add(cover);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
  for (let i = 0; i < 7; i++) {
    const spiral = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 16), metalMat);
    spiral.position.set(-0.67, 0.16 + i * 0.1, -0.02);
    spiral.rotation.y = 0.24;
    root.add(spiral);
  }

  // 2. Desktop Calculator with Tactile Keys
  const calcGroup = new THREE.Group();
  const calcBody = new THREE.Mesh(
    makeRoundedBox(0.54, 0.12, 0.72, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.44, metalness: 0.15 })
  );
  calcGroup.add(calcBody);

  const lcdTex = createProductLabelTexture('100.00', 'SOLAR · DUAL POWER', '#CBD5C0', '#111315', '#111315', ctx.maxAnisotropy);
  ctx.textures.push(lcdTex);
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.14),
    new THREE.MeshStandardMaterial({ map: lcdTex, roughness: 0.25 })
  );
  lcd.rotation.x = -Math.PI / 2;
  lcd.position.set(0, 0.082, -0.2);
  calcGroup.add(lcd);

  const keyMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55 });
  const accentKeyMat = new THREE.MeshStandardMaterial({ color: 0xd92d20, roughness: 0.4 });
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const key = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.03, 0.07),
        r === 3 && c === 3 ? accentKeyMat : keyMat
      );
      key.position.set(-0.15 + c * 0.1, 0.085, -0.02 + r * 0.1);
      calcGroup.add(key);
    }
  }
  calcGroup.position.set(0.38, 0.14, 0.2);
  calcGroup.rotation.set(0.24, -0.26, 0);
  root.add(calcGroup);

  // 3. Matte Steel Pen Cup with Colored Pencils
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.16, 0.44, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 })
  );
  cup.position.set(0.42, 0.22, -0.34);
  root.add(cup);

  const penColors = [0x2563eb, 0xd92d20, 0xf59e0b, 0x10b981];
  penColors.forEach((hex, idx) => {
    const pen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4 })
    );
    pen.position.set(0.36 + idx * 0.04, 0.48, -0.34 + (idx % 2 === 0 ? 0.03 : -0.03));
    pen.rotation.z = (idx - 1.5) * 0.09;
    root.add(pen);
  });

  return root;
}

function buildElectronicAccessories(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, metalness: 0.78, roughness: 0.26 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x3f434a, metalness: 0.85, roughness: 0.18 });

  // 1. Anodized 20,000mAh Power Bank
  const pb = new THREE.Mesh(makeRoundedBox(0.92, 0.16, 0.48, 0.05), obsidianMat);
  pb.position.set(-0.34, 0.1, 0.16);
  pb.rotation.y = 0.22;
  root.add(pb);

  for (let i = 0; i < 4; i++) {
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    led.position.set(-0.56 + i * 0.05, 0.205, 0.26);
    root.add(led);
  }

  // 2. Weighted Aluminum Phone Stand + Smartphone
  const standBase = new THREE.Mesh(makeRoundedBox(0.42, 0.04, 0.44, 0.02), accentMat);
  standBase.position.set(0.34, 0.03, -0.22);
  root.add(standBase);

  const standArm = new THREE.Mesh(makeRoundedBox(0.32, 0.62, 0.035, 0.02), accentMat);
  standArm.position.set(0.34, 0.34, -0.28);
  standArm.rotation.x = -0.32;
  root.add(standArm);

  const phone = new THREE.Mesh(
    makeRoundedBox(0.46, 0.9, 0.045, 0.05),
    new THREE.MeshPhysicalMaterial({ color: 0x0d0f12, roughness: 0.08, metalness: 0.3, clearcoat: 1.0 })
  );
  phone.position.set(0.34, 0.56, -0.17);
  phone.rotation.x = -0.32;
  root.add(phone);

  // 3. Coiled Braided USB-C Cable
  const cable = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.032, 14, 36),
    new THREE.MeshStandardMaterial({ color: 0x2d3138, roughness: 0.85, metalness: 0.05 })
  );
  cable.rotation.x = Math.PI / 2;
  cable.position.set(-0.18, 0.05, -0.42);
  root.add(cable);

  // 4. Wireless Earbuds in Open Pebble Case
  const caseBase = new THREE.Mesh(makeRoundedBox(0.34, 0.16, 0.24, 0.06), obsidianMat);
  caseBase.position.set(0.56, 0.1, 0.32);
  caseBase.rotation.y = -0.35;
  root.add(caseBase);

  const caseLid = new THREE.Mesh(makeRoundedBox(0.34, 0.12, 0.22, 0.05), obsidianMat);
  caseLid.position.set(0.62, 0.27, 0.24);
  caseLid.rotation.set(-1.1, -0.35, 0);
  root.add(caseLid);

  const budMat = new THREE.MeshPhysicalMaterial({ color: 0x111315, roughness: 0.15, clearcoat: 0.9 });
  for (const offset of [-0.07, 0.07]) {
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 14), budMat);
    bud.position.set(0.56 + offset, 0.21, 0.32);
    root.add(bud);
  }

  // Keep ctx referenced cleanly
  void ctx;
  return root;
}

function buildFashionAccessories(ctx: BuildContext): THREE.Group {
  const root = new THREE.Group();

  // 1. Minimalist Steel Wristwatch with Procedural Dial
  const watchGroup = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4d7dc, metalness: 0.94, roughness: 0.16 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2b211a, roughness: 0.78 });

  const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 32), steelMat);
  caseMesh.rotation.x = Math.PI / 2;
  watchGroup.add(caseMesh);

  const dialTex = createWatchDialTexture(ctx.maxAnisotropy);
  ctx.textures.push(dialTex);
  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 32),
    new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.35 })
  );
  dial.position.z = 0.054;
  watchGroup.add(dial);

  const strapTop = new THREE.Mesh(makeRoundedBox(0.16, 0.42, 0.04, 0.015), leatherMat);
  strapTop.position.set(0, 0.36, -0.02);
  watchGroup.add(strapTop);
  const strapBot = new THREE.Mesh(makeRoundedBox(0.16, 0.42, 0.04, 0.015), leatherMat);
  strapBot.position.set(0, -0.36, -0.02);
  watchGroup.add(strapBot);

  watchGroup.position.set(-0.08, 0.42, 0.16);
  watchGroup.rotation.set(-0.35, 0.14, 0);
  root.add(watchGroup);

  // 2. Structured Black Leather Wallet
  const wallet = new THREE.Mesh(
    makeRoundedBox(0.68, 0.52, 0.11, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.68 })
  );
  wallet.position.set(0.52, 0.28, -0.14);
  wallet.rotation.y = -0.35;
  root.add(wallet);

  // 3. Polarized Matte Black Sunglasses
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.35 });
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.06, metalness: 0.35, clearcoat: 1.0 });
  const shades = new THREE.Group();
  for (const sx of [-0.22, 0.22]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.024, 12, 24), frameMat);
    rim.position.set(sx, 0.16, 0);
    shades.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.135, 24), lensMat);
    lens.position.set(sx, 0.16, 0.005);
    shades.add(lens);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 0.54), frameMat);
    arm.position.set(sx > 0 ? 0.36 : -0.36, 0.19, -0.27);
    shades.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.026, 0.026), frameMat);
  bridge.position.set(0, 0.2, 0);
  shades.add(bridge);
  shades.position.set(-0.56, 0.02, 0.28);
  shades.rotation.y = 0.45;
  root.add(shades);

  return root;
}

function buildSportsFitness(): THREE.Group {
  const root = new THREE.Group();

  // 1. Rolled Crimson High-Grip Yoga Mat
  const matMaterial = new THREE.MeshStandardMaterial({ color: 0xc81e32, roughness: 0.82 });
  const yogaMat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.18, 28), matMaterial);
  yogaMat.rotation.z = Math.PI / 2;
  yogaMat.rotation.y = -0.3;
  yogaMat.position.set(0.1, 0.24, -0.26);
  root.add(yogaMat);

  const strapMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
  for (const offset of [-0.3, 0.3]) {
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.246, 0.246, 0.06, 28), strapMat);
    strap.rotation.z = Math.PI / 2;
    strap.rotation.y = -0.3;
    strap.position.set(0.1 + offset * Math.cos(-0.3), 0.24, -0.26 - offset * Math.sin(-0.3));
    root.add(strap);
  }

  // 2. Matte Black Vacuum Insulated Water Bottle
  const flask = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.88, 28),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.52, metalness: 0.22 })
  );
  flask.position.set(-0.62, 0.44, 0.16);
  root.add(flask);

  const flaskCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0xd4d8dc, metalness: 0.92, roughness: 0.18 })
  );
  flaskCollar.position.set(-0.62, 0.93, 0.16);
  root.add(flaskCollar);

  const flaskCap = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.14, 24), strapMat);
  flaskCap.position.set(-0.62, 1.05, 0.16);
  root.add(flaskCap);

  // 3. Pair of Hexagonal Neoprene Dumbbells
  const blueNeoprene = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4d8dc, metalness: 0.9, roughness: 0.18 });

  const makeDumbbell = (x: number, z: number, rotY: number) => {
    const dGroup = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.42, 14), chromeMat);
    bar.rotation.z = Math.PI / 2;
    dGroup.add(bar);
    for (const sx of [-0.21, 0.21]) {
      const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 6), blueNeoprene);
      hex.rotation.z = Math.PI / 2;
      hex.position.x = sx;
      dGroup.add(hex);
    }
    dGroup.position.set(x, 0.13, z);
    dGroup.rotation.y = rotY;
    root.add(dGroup);
  };
  makeDumbbell(0.24, 0.34, 0.32);
  makeDumbbell(0.56, 0.16, -0.58);

  return root;
}

function buildPetCare(): THREE.Group {
  const root = new THREE.Group();

  // 1. Enameled Crimson Non-Slip Pet Bowl with Kibble
  const bowlProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.48, 0),
    new THREE.Vector2(0.42, 0.32),
    new THREE.Vector2(0.38, 0.32),
    new THREE.Vector2(0.36, 0.08),
    new THREE.Vector2(0, 0.08),
  ];
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry(bowlProfile, 30),
    new THREE.MeshPhysicalMaterial({ color: 0xd92d20, roughness: 0.22, clearcoat: 0.85 })
  );
  bowl.position.set(-0.26, 0, 0.14);
  root.add(bowl);

  const kibbleMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.9 });
  const kibbleMound = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), kibbleMat);
  kibbleMound.scale.set(1, 0.42, 1);
  kibbleMound.position.set(-0.26, 0.18, 0.14);
  root.add(kibbleMound);

  // 2. Sealed Grain-Free Pet Food Bag
  const bag = new THREE.Mesh(
    makeRoundedBox(0.56, 0.86, 0.24, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.68 })
  );
  bag.position.set(0.46, 0.45, -0.18);
  bag.rotation.y = -0.32;
  root.add(bag);

  // 3. Braided Cotton Chew Rope Toy
  const ropeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.3, 0.06, 0.56),
    new THREE.Vector3(0.1, 0.12, 0.62),
    new THREE.Vector3(0.45, 0.06, 0.42),
    new THREE.Vector3(0.68, 0.09, 0.52),
  ]);
  const rope = new THREE.Mesh(
    new THREE.TubeGeometry(ropeCurve, 28, 0.055, 10, false),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.92 })
  );
  root.add(rope);

  return root;
}

function annotateExplodeMetadata(root: THREE.Group) {
  root.children.forEach((child, idx) => {
    const base = child.position.clone();
    const horizontalLen = Math.hypot(base.x, base.z);
    const dirX = horizontalLen > 0.04 ? base.x / horizontalLen : Math.cos(idx * 1.45);
    const dirZ = horizontalLen > 0.04 ? base.z / horizontalLen : Math.sin(idx * 1.45);
    const liftY = 0.16 + (idx % 4) * 0.11;
    child.userData.basePos = base;
    child.userData.explodeVec = new THREE.Vector3(dirX * 0.34, liftY, dirZ * 0.34);
  });
}

export function applyExplodeAmount(root: THREE.Group, amount: number) {
  for (const child of root.children) {
    const base = child.userData.basePos as THREE.Vector3 | undefined;
    const vec = child.userData.explodeVec as THREE.Vector3 | undefined;
    if (base && vec) {
      child.position.set(
        base.x + vec.x * amount,
        base.y + vec.y * amount,
        base.z + vec.z * amount
      );
    }
  }
}

export function buildDepartmentShowcaseModel(
  categoryId: CategoryId,
  isSoftwareGl: boolean,
  maxAnisotropy: number
): { group: THREE.Group; textures: THREE.Texture[] } {
  const textures: THREE.Texture[] = [];
  const ctx: BuildContext = { isSoftwareGl, maxAnisotropy, textures };

  let group: THREE.Group;
  switch (categoryId) {
    case 'health-personal-care':
      group = buildHealthPersonalCare(ctx);
      break;
    case 'food-beverages':
      group = buildFoodBeverages(ctx);
      break;
    case 'home-kitchen':
      group = buildHomeKitchen(ctx);
      break;
    case 'beauty-grooming':
      group = buildBeautyGrooming(ctx);
      break;
    case 'baby-kids':
      group = buildBabyKids(ctx);
      break;
    case 'stationery-office':
      group = buildStationeryOffice(ctx);
      break;
    case 'electronic-accessories':
      group = buildElectronicAccessories(ctx);
      break;
    case 'fashion-accessories':
      group = buildFashionAccessories(ctx);
      break;
    case 'sports-fitness':
      group = buildSportsFitness();
      break;
    case 'pet-care':
      group = buildPetCare();
      break;
    default:
      group = buildElectronicAccessories(ctx);
  }

  annotateExplodeMetadata(group);
  enableShadows(group, !isSoftwareGl);
  return { group, textures };
}

export function disposeObject3D(root: THREE.Object3D, textures: THREE.Texture[]) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  textures.forEach((t) => t.dispose());
}
