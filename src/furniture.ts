import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LEVELS } from './constants';
import { MaterialLibrary, createCoastalArtTexture } from './textures';

export interface FurnitureSystem {
  update: (elapsed: number) => void;
}

// Sculpted curved-back teak & linen counter stool or dining chair
function createSculptedChair(
  mats: MaterialLibrary,
  seatH: number,
  woodMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.017, 0.013, seatH, 10);
  const spread = 0.19;
  for (const [lx, lz] of [
    [-spread, -spread],
    [spread, -spread],
    [-spread, spread],
    [spread, spread],
  ]) {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, seatH / 2, lz);
    leg.rotation.z = lx > 0 ? -0.05 : 0.05;
    leg.rotation.x = lz > 0 ? 0.05 : -0.05;
    leg.castShadow = true;
    g.add(leg);
  }
  // Footrest bar for counter stools
  if (seatH > 0.55) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, spread * 2.1, 8).rotateZ(Math.PI / 2), mats.brushedBrass);
    bar.position.set(0, 0.22, spread);
    g.add(bar);
  }
  // Rounded upholstered linen seat cushion
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.07, 0.44, 3, 0.025), mats.boucleLinen);
  seat.position.y = seatH + 0.03;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  // Curved bent-wood backrest (Torus arc)
  const backGeo = new THREE.TorusGeometry(0.22, 0.024, 10, 20, Math.PI * 0.92);
  const back = new THREE.Mesh(backGeo, woodMat);
  back.rotation.x = Math.PI / 2;
  back.rotation.z = Math.PI * 0.04;
  back.position.set(0, seatH + 0.28, -0.02);
  back.castShadow = true;
  g.add(back);

  // Two backrest spindles
  for (const sx of [-0.18, 0.18]) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 8), woodMat);
    sp.position.set(sx, seatH + 0.15, -0.14);
    sp.rotation.x = -0.18;
    g.add(sp);
  }
  return g;
}

// Curved brushed-brass gooseneck kitchen faucet
function createGooseneckFaucet(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.04, 12), mats.brushedBrass);
  base.position.y = 0.02;
  g.add(base);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0, 0.28, 0),
    new THREE.Vector3(0, 0.36, -0.08),
    new THREE.Vector3(0, 0.31, -0.18),
    new THREE.Vector3(0, 0.22, -0.19),
  ]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.012, 8, false), mats.brushedBrass);
  neck.castShadow = true;
  g.add(neck);
  return g;
}

// Lathe-turned ceramic architectural vase
function createCeramicVase(color: number, scale = 1): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.08, 0.0),
    new THREE.Vector2(0.13, 0.11),
    new THREE.Vector2(0.11, 0.22),
    new THREE.Vector2(0.055, 0.3),
    new THREE.Vector2(0.068, 0.34),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.05 });
  const m = new THREE.Mesh(geo, mat);
  m.scale.setScalar(scale);
  m.castShadow = true;
  return m;
}

// Teak poolside sun lounger with plush cushion and rolled aqua towel
function createSunLounger(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Frame & legs
  const frame = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.08, 2.02, 2, 0.015), mats.teakDeck);
  frame.position.y = 0.32;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  for (const [lx, lz] of [
    [-0.32, -0.86],
    [0.32, -0.86],
    [-0.32, 0.86],
    [0.32, 0.86],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.06), mats.teakDeck);
    leg.position.set(lx, 0.16, lz);
    leg.castShadow = true;
    g.add(leg);
  }

  // Flat lower cushion
  const cush1 = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.09, 1.24, 3, 0.03), mats.boucleLinen);
  cush1.position.set(0, 0.4, 0.34);
  cush1.castShadow = true;
  g.add(cush1);

  // Angled backrest cushion
  const cush2 = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.09, 0.72, 3, 0.03), mats.boucleLinen);
  cush2.position.set(0, 0.57, -0.58);
  cush2.rotation.x = 0.48;
  cush2.castShadow = true;
  g.add(cush2);

  // Rolled aqua beach towel
  const towelMat = new THREE.MeshStandardMaterial({ color: 0x3ba8b5, roughness: 0.9 });
  const towel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.54, 14).rotateZ(Math.PI / 2), towelMat);
  towel.position.set(0, 0.5, 0.74);
  towel.castShadow = true;
  g.add(towel);

  return g;
}

// Painted North Shore longboard surfboard
function createSurfboard(color1: number, stripeColor: number): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -1.35);
  shape.bezierCurveTo(0.28, -1.25, 0.32, 0.3, 0.24, 1.05);
  shape.bezierCurveTo(0.18, 1.32, 0.05, 1.42, 0, 1.42);
  shape.bezierCurveTo(-0.05, 1.42, -0.18, 1.32, -0.24, 1.05);
  shape.bezierCurveTo(-0.32, 0.3, -0.28, -1.25, 0, -1.35);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  const mat = new THREE.MeshPhysicalMaterial({
    color: color1,
    roughness: 0.14,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });
  const board = new THREE.Mesh(geo, mat);
  board.castShadow = true;
  g.add(board);

  // Racing stripe
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 2.55, 0.098),
    new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.2 })
  );
  stripe.position.set(0, 0.02, 0.028);
  g.add(stripe);

  return g;
}

export function buildFurniture(scene: THREE.Scene, mats: MaterialLibrary): FurnitureSystem {
  const root = new THREE.Group();
  const F = LEVELS.MAIN;
  const U = LEVELS.UPPER;
  const fans: THREE.Object3D[] = [];

  // =========================================================================
  // 1. LIVING 22 (x = 0.6..5.8, z = -5.4..-0.8) — Plush L-Sectional, Rug, Monkeypod Table, Fan
  // =========================================================================
  // Woven seagrass area rug
  const rug = new THREE.Mesh(new RoundedBoxGeometry(4.6, 0.022, 3.6, 2, 0.008), mats.seagrassRug);
  rug.position.set(3.05, F + 0.011, -3.1);
  rug.receiveShadow = true;
  root.add(rug);

  // Plush bouclé linen L-Sectional Sofa facing the ocean (-Z)
  const sofa = new THREE.Group();
  sofa.position.set(3.05, F, -2.15);
  // Base plinth in teak
  const base1 = new THREE.Mesh(new RoundedBoxGeometry(3.45, 0.18, 1.02, 2, 0.02), mats.interiorWood);
  base1.position.set(0, 0.14, 0.65);
  base1.castShadow = true;
  sofa.add(base1);
  const base2 = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.18, 2.15, 2, 0.02), mats.interiorWood);
  base2.position.set(-1.22, 0.14, -0.45);
  base2.castShadow = true;
  sofa.add(base2);

  // Individual rounded seat cushions
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.22, 0.94, 4, 0.06), mats.boucleLinen);
    c.position.set(-1.12 + i * 1.12, 0.34, 0.63);
    c.castShadow = true;
    c.receiveShadow = true;
    sofa.add(c);
  }
  const chaiseCush = new THREE.Mesh(new RoundedBoxGeometry(0.94, 0.22, 1.55, 4, 0.06), mats.boucleLinen);
  chaiseCush.position.set(-1.22, 0.34, -0.68);
  chaiseCush.castShadow = true;
  chaiseCush.receiveShadow = true;
  sofa.add(chaiseCush);

  // Backrest frame & plush back cushions
  const backFrame = new THREE.Mesh(new RoundedBoxGeometry(3.45, 0.56, 0.22, 3, 0.04), mats.boucleLinen);
  backFrame.position.set(0, 0.54, 1.06);
  backFrame.castShadow = true;
  sofa.add(backFrame);
  for (let i = 0; i < 3; i++) {
    const bc = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.42, 0.22, 4, 0.08), mats.boucleLinen);
    bc.position.set(-1.1 + i * 1.1, 0.64, 0.88);
    bc.rotation.x = -0.14;
    bc.castShadow = true;
    sofa.add(bc);
  }

  // Angled coastal throw pillows (sea-glass aqua, warm terracotta, sand)
  const pillowColors = [0x4c9ba3, 0xc77752, 0xd8c3a5, 0x3b7a85];
  const pillowPos: [number, number, number, number][] = [
    [-1.42, 0.58, 0.68, 0.45],
    [-0.18, 0.57, 0.72, -0.22],
    [1.18, 0.58, 0.68, -0.4],
    [-1.35, 0.56, -0.18, 0.95],
  ];
  pillowPos.forEach(([px, py, pz, ry], i) => {
    const pil = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 0.38, 0.14, 4, 0.06),
      new THREE.MeshStandardMaterial({ color: pillowColors[i], roughness: 0.9 })
    );
    pil.position.set(px, py, pz);
    pil.rotation.set(-0.22, ry, 0.08);
    pil.castShadow = true;
    sofa.add(pil);
  });
  root.add(sofa);

  // Live-Edge Monkeypod Coffee Table + Ceramic Vessels & Surf Architecture Book
  const coffeeTop = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.085, 0.92, 4, 0.03), mats.curlyKoa);
  coffeeTop.position.set(3.25, F + 0.38, -3.15);
  coffeeTop.castShadow = true;
  coffeeTop.receiveShadow = true;
  root.add(coffeeTop);
  for (const lx of [2.7, 3.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.68), mats.bronzeMetal);
    leg.position.set(lx, F + 0.17, -3.15);
    leg.castShadow = true;
    root.add(leg);
  }
  const vase1 = createCeramicVase(0xe8dfd1, 0.85);
  vase1.position.set(2.88, F + 0.425, -3.18);
  root.add(vase1);
  const vase2 = createCeramicVase(0x3a7a82, 0.62);
  vase2.position.set(3.12, F + 0.425, -3.02);
  root.add(vase2);
  // Hardcover architecture book on coffee table
  const coffeeBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.035, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x264458, roughness: 0.55 })
  );
  coffeeBook.position.set(3.62, F + 0.44, -3.16);
  coffeeBook.rotation.y = 0.18;
  root.add(coffeeBook);

  // Brushed-Brass Arc Floor Lamp beside Living 22 sectional
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.04, 20), mats.coralStone);
  lampBase.position.set(5.15, F + 0.02, -1.65);
  root.add(lampBase);
  const arcPts = [
    new THREE.Vector3(5.15, F + 0.04, -1.65),
    new THREE.Vector3(5.15, F + 1.65, -1.65),
    new THREE.Vector3(4.9, F + 2.05, -1.85),
    new THREE.Vector3(4.55, F + 1.92, -2.02),
  ];
  const arcStem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 20, 0.014, 8, false), mats.brushedBrass);
  root.add(arcStem);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.26, 0.24, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf7ebd4, emissive: 0xffd28a, emissiveIntensity: 0.45, side: THREE.DoubleSide })
  );
  lampShade.position.set(4.55, F + 1.78, -2.02);
  root.add(lampShade);

  // Framed Oahu Coastal Art on Atrium / Living Coral-Stone Wall
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.18, 1.56), mats.curlyKoa);
  artFrame.position.set(0.05, F + 1.65, 1.65);
  root.add(artFrame);
  const artCanvas = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 1.06, 1.44),
    new THREE.MeshStandardMaterial({ map: createCoastalArtTexture(0), roughness: 0.72 })
  );
  artCanvas.position.set(0.08, F + 1.65, 1.65);
  root.add(artCanvas);

  // Slowly Rotating Carved-Koa 3-Blade Ceiling Fan in Living 22
  const fanGroup = new THREE.Group();
  fanGroup.position.set(3.05, F + 2.86, -3.1);
  const downrod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 10), mats.bronzeMetal);
  downrod.position.y = 0.19;
  fanGroup.add(downrod);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.1, 16), mats.bronzeMetal);
  fanGroup.add(hub);
  for (let b = 0; b < 3; b++) {
    const blade = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.022, 0.16, 2, 0.008), mats.curlyKoa);
    const ang = (b / 3) * Math.PI * 2;
    blade.position.set(Math.cos(ang) * 0.44, 0, Math.sin(ang) * 0.44);
    blade.rotation.y = -ang;
    blade.rotation.x = 0.12;
    blade.castShadow = true;
    fanGroup.add(blade);
  }
  root.add(fanGroup);
  fans.push(fanGroup);

  // =========================================================================
  // 2. KITCHEN 18 (Double Curly-Koa Islands, Waterfall Quartzite, Worktop F + 0.9144 m!)
  //    Sinks near (8.987, 2.56) and (11.8, 1.86)
  // =========================================================================
  const counterH = 0.9144;

  // Island 1 (Ocean-facing social/prep island with sink near (8.987, 2.56))
  const isl1 = new THREE.Group();
  const isl1Body = new THREE.Mesh(new RoundedBoxGeometry(3.85, counterH - 0.05, 1.18, 2, 0.01), mats.curlyKoa);
  isl1Body.position.set(9.85, F + (counterH - 0.05) / 2, 1.35);
  isl1Body.castShadow = true;
  isl1Body.receiveShadow = true;
  isl1.add(isl1Body);
  // Waterfall white-veined quartzite top & side slabs
  const isl1Top = new THREE.Mesh(new RoundedBoxGeometry(3.96, 0.055, 1.32, 2, 0.008), mats.quartzite);
  isl1Top.position.set(9.85, F + counterH - 0.025, 1.3);
  isl1Top.castShadow = true;
  isl1Top.receiveShadow = true;
  isl1.add(isl1Top);
  for (const sx of [7.89, 11.81]) {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(0.055, counterH, 1.32), mats.quartzite);
    wf.position.set(sx, F + counterH / 2, 1.3);
    isl1.add(wf);
  }
  // Stainless undermount sink & curved brass gooseneck faucet near (8.987, 1.35 / 2.56)
  const sink1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.44), mats.stainlessSteel);
  sink1.position.set(8.987, F + counterH + 0.002, 1.38);
  isl1.add(sink1);
  const f1 = createGooseneckFaucet(mats);
  f1.position.set(8.987, F + counterH, 1.66);
  isl1.add(f1);

  // Wooden fruit bowl & wine glasses on Island 1
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.1, 0.09, 20), mats.curlyKoa);
  bowl.position.set(10.85, F + counterH + 0.045, 1.25);
  isl1.add(bowl);
  for (let i = 0; i < 4; i++) {
    const fruit = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 8),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xe59d3c : 0x7db343, roughness: 0.4 })
    );
    fruit.position.set(10.8 + (i - 1.5) * 0.04, F + counterH + 0.095, 1.25 + (i % 2) * 0.04);
    isl1.add(fruit);
  }
  root.add(isl1);

  // 4 Sculpted curved-back counter stools along ocean side of Island 1
  for (let i = 0; i < 4; i++) {
    const stool = createSculptedChair(mats, 0.65, mats.interiorWood);
    stool.position.set(8.55 + i * 0.86, F, 0.35);
    root.add(stool);
  }

  // Island 2 (Secondary prep/chef island parallel behind Island 1, sink near (11.8, 1.86) / (11.8, 3.15))
  const isl2Body = new THREE.Mesh(new RoundedBoxGeometry(4.1, counterH - 0.05, 1.15, 2, 0.01), mats.curlyKoa);
  isl2Body.position.set(11.65, F + (counterH - 0.05) / 2, 3.25);
  isl2Body.castShadow = true;
  isl2Body.receiveShadow = true;
  root.add(isl2Body);
  const isl2Top = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.055, 1.22, 2, 0.008), mats.quartzite);
  isl2Top.position.set(11.65, F + counterH - 0.025, 3.25);
  isl2Top.receiveShadow = true;
  root.add(isl2Top);
  const sink2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.42), mats.stainlessSteel);
  sink2.position.set(11.8, F + counterH + 0.002, 3.25);
  root.add(sink2);
  const f2 = createGooseneckFaucet(mats);
  f2.position.set(11.8, F + counterH, 3.52);
  root.add(f2);

  // Kitchen Back Wall: Tall Curly-Koa Cabinetry, Backlit Aqua Sea-Glass Backsplash & Range
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, counterH, 0.72), mats.curlyKoa);
  backBase.position.set(12.2, F + counterH / 2, 5.65);
  backBase.castShadow = true;
  root.add(backBase);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(7.25, 0.05, 0.76), mats.quartzite);
  backTop.position.set(12.2, F + counterH + 0.025, 5.65);
  root.add(backTop);
  // Glowing Backlit Aqua Sea-Glass Backsplash!
  const backsplash = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.92, 0.06), mats.aquaBacksplash);
  backsplash.position.set(12.2, F + counterH + 0.52, 5.96);
  root.add(backsplash);
  // Tall curly-koa pantry towers framing the backsplash (matches joe_kitchen_web.jpg)
  for (const px of [8.95, 15.45]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.72, 0.74), mats.curlyKoa);
    tower.position.set(px, F + 1.36, 5.64);
    tower.castShadow = true;
    root.add(tower);
  }

  // =========================================================================
  // 3. DINING BAY (x = 7.4..11.2, z = -4.6..-1.8) — Monkeypod Table, 8 Chairs, Brass Pendant
  // =========================================================================
  const dinTop = new THREE.Mesh(new RoundedBoxGeometry(3.15, 0.08, 1.18, 3, 0.025), mats.curlyKoa);
  dinTop.position.set(9.2, F + 0.76, -3.25);
  dinTop.castShadow = true;
  dinTop.receiveShadow = true;
  root.add(dinTop);
  for (const lx of [8.15, 10.25]) {
    const trestle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.85), mats.bronzeMetal);
    trestle.position.set(lx, F + 0.36, -3.25);
    trestle.castShadow = true;
    root.add(trestle);
  }
  for (let i = 0; i < 3; i++) {
    const chN = createSculptedChair(mats, 0.45, mats.interiorWood);
    chN.position.set(8.2 + i * 0.98, F, -4.08);
    chN.rotation.y = Math.PI;
    root.add(chN);
    const chS = createSculptedChair(mats, 0.45, mats.interiorWood);
    chS.position.set(8.2 + i * 0.98, F, -2.42);
    root.add(chS);
  }
  // Linear architectural brass dining pendant
  const pendBar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 0.07), mats.brushedBrass);
  pendBar.position.set(9.2, F + 2.15, -3.25);
  root.add(pendBar);
  const pendGlow = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.03, 0.05), mats.coveGlow);
  pendGlow.position.set(9.2, F + 2.11, -3.25);
  root.add(pendGlow);
  for (const sx of [8.45, 9.95]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.92, 6), mats.brushedBrass);
    rod.position.set(sx, F + 2.6, -3.25);
    root.add(rod);
  }

  // =========================================================================
  // 4. UPPER LEVEL: FULL-HEIGHT CEDAR BOOKCASE (x = 8.466) & PRIMARY SUITE BED
  // =========================================================================
  // Pack the full-height cedar bookcase with colorful hardcover books
  const bookColors = [0x8b3a2b, 0x2c4d63, 0x4b6e49, 0xc79a4b, 0x5c3e5e, 0xd4c8b4, 0x334756];
  let bs = 77;
  const brand = () => {
    bs = (bs * 16807) % 2147483647;
    return (bs - 1) / 2147483646;
  };
  for (let shelf = 0; shelf < 6; shelf++) {
    const sy = U + 0.35 + shelf * 0.42;
    let bz = 2.55;
    while (bz < 5.65) {
      const bw = 0.032 + brand() * 0.032;
      const bh = 0.22 + brand() * 0.11;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, bh, bw),
        new THREE.MeshStandardMaterial({ color: bookColors[Math.floor(brand() * bookColors.length)], roughness: 0.72 })
      );
      book.position.set(8.22, sy + bh / 2, bz);
      root.add(book);
      bz += bw + 0.014 + (brand() > 0.85 ? 0.09 : 0);
    }
  }

  // Primary Suite Teak Platform Bed & Layered Bedding (x = 12.2, z = -1.6 on U)
  const bed = new THREE.Group();
  bed.position.set(12.2, U, -1.55);
  const bedFrame = new THREE.Mesh(new RoundedBoxGeometry(2.25, 0.28, 2.35, 3, 0.025), mats.interiorWood);
  bedFrame.position.y = 0.16;
  bedFrame.castShadow = true;
  bed.add(bedFrame);
  const headboard = new THREE.Mesh(new RoundedBoxGeometry(2.65, 1.15, 0.12, 3, 0.02), mats.curlyKoa);
  headboard.position.set(0, 0.65, 1.15);
  headboard.castShadow = true;
  bed.add(headboard);
  const mattress = new THREE.Mesh(new RoundedBoxGeometry(2.02, 0.34, 2.12, 4, 0.06), mats.boucleLinen);
  mattress.position.set(0, 0.45, -0.02);
  mattress.castShadow = true;
  bed.add(mattress);
  const duvet = new THREE.Mesh(
    new RoundedBoxGeometry(2.08, 0.24, 1.52, 4, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xe3dac9, roughness: 0.9 })
  );
  duvet.position.set(0, 0.54, -0.32);
  bed.add(duvet);
  // 4 plush pillows
  for (const px of [-0.48, 0.48]) {
    const pil = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.24, 0.44, 4, 0.08), mats.boucleLinen);
    pil.position.set(px, 0.72, 0.78);
    pil.rotation.x = 0.25;
    bed.add(pil);
  }
  // Nightstands with warm table lamps
  for (const nx of [-1.52, 1.52]) {
    const ns = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.48, 0.48, 2, 0.015), mats.curlyKoa);
    ns.position.set(nx, 0.24, 0.92);
    ns.castShadow = true;
    bed.add(ns);
    const lbase = createCeramicVase(0xdccbb2, 0.7);
    lbase.position.set(nx, 0.48, 0.92);
    bed.add(lbase);
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.19, 0.22, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xf7ecd8, emissive: 0xffce84, emissiveIntensity: 0.45, side: THREE.DoubleSide })
    );
    shade.position.set(nx, 0.82, 0.92);
    bed.add(shade);
  }
  root.add(bed);

  // =========================================================================
  // 5. OCEANFRONT LANAI, POOL DECK LOUNGERS & SURFBOARD RACK BY BEACH STAIR
  // =========================================================================
  // 4 Teak sun loungers lined along the east infinity pool deck facing Velzyland surf
  for (let i = 0; i < 4; i++) {
    const lounger = createSunLounger(mats);
    lounger.position.set(6.2 + i * 1.85, F, -13.15);
    lounger.rotation.y = Math.PI; // angled facing ocean!
    root.add(lounger);
  }

  // Outdoor woven lanai lounge seating on ocean deck (x = 12.0..16.0, z = -8.8)
  const outdoorTable = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.54, 0.4, 24), mats.teakDeck);
  outdoorTable.position.set(13.8, F + 0.2, -8.7);
  outdoorTable.castShadow = true;
  root.add(outdoorTable);
  for (const [cx, cz, ry] of [
    [12.75, -8.7, Math.PI / 2],
    [14.85, -8.7, -Math.PI / 2],
    [13.8, -7.65, 0],
  ]) {
    const ch = createSculptedChair(mats, 0.42, mats.teakDeck);
    ch.position.set(cx, F, cz);
    ch.rotation.y = ry;
    root.add(ch);
  }

  // Cedar Surfboard Rack with 4 Painted North Shore Longboards by Beach Stair (x = 16.2, z = -15.6)
  const rack = new THREE.Group();
  rack.position.set(16.1, 0.05, -16.4);
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.65), mats.cedarTG);
  rackBase.position.y = 0.06;
  rack.add(rackBase);
  const boardColors: [number, number][] = [
    [0xf2e8d5, 0x2a8899],
    [0xe08d4f, 0xfaf3e4],
    [0x2b7e8c, 0xf5d489],
    [0xd95843, 0x213644],
  ];
  boardColors.forEach(([c1, c2], i) => {
    const sb = createSurfboard(c1, c2);
    sb.position.set(-0.66 + i * 0.44, 1.45, 0);
    sb.rotation.set(-0.14, 0.25, 0);
    rack.add(sb);
  });
  root.add(rack);

  scene.add(root);

  function update(elapsed: number) {
    for (const fan of fans) {
      fan.rotation.y = elapsed * 0.9; // gentle tropical ceiling fan breeze
    }
  }

  return { update };
}
