import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LEVELS } from './constants';
import { MaterialLibrary } from './textures';

export interface HouseSystem {
  setSlidersOpen: (open: boolean) => void;
  update: (dt: number) => void;
}

interface SliderPanel {
  mesh: THREE.Object3D;
  closedPos: THREE.Vector3;
  openPos: THREE.Vector3;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

// Architectural hipped roof builder (clean 4-slope pyramid/hip with deep overhang & cedar soffit)
function buildHippedRoof(
  parent: THREE.Object3D,
  cx: number,
  yEave: number,
  cz: number,
  w: number,
  d: number,
  ridgeH: number,
  roofMat: THREE.Material,
  soffitMat: THREE.Material,
  fasciaMat: THREE.Material
) {
  const hw = w / 2;
  const hd = d / 2;
  const ridgeLenX = Math.max(0.2, w - d * 0.85);
  const ridgeLenZ = Math.max(0.2, d - w * 0.85);
  const hrX = w >= d ? ridgeLenX / 2 : 0.08;
  const hrZ = d > w ? ridgeLenZ / 2 : 0.08;

  const verts = new Float32Array([
    // Base corners
    -hw, 0, -hd, // 0 NW
    hw, 0, -hd,  // 1 NE
    hw, 0, hd,   // 2 SE
    -hw, 0, hd,  // 3 SW
    // Ridge ends
    -hrX, ridgeH, -hrZ, // 4
    hrX, ridgeH, -hrZ,  // 5
    hrX, ridgeH, hrZ,   // 6
    -hrX, ridgeH, hrZ,  // 7
  ]);

  const indices = [
    // North (ocean) slope
    0, 5, 1, 0, 4, 5,
    // East slope
    1, 5, 6, 1, 6, 2,
    // South (inland) slope
    2, 6, 7, 2, 7, 3,
    // West slope
    3, 7, 4, 3, 4, 0,
    // Tiny top cap
    4, 7, 6, 4, 6, 5,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(indices);
  const nonIndexed = geo.toNonIndexed();
  nonIndexed.computeVertexNormals();

  // Compute clean planar UVs from world slope coordinates
  const pos = nonIndexed.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + hw) * 0.14;
    uvs[i * 2 + 1] = (pos.getZ(i) + hd) * 0.14;
  }
  nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const group = new THREE.Group();
  group.position.set(cx, yEave, cz);

  const roofMesh = new THREE.Mesh(nonIndexed, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Warm tongue-and-groove cedar soffit underside
  const soffit = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.14, d - 0.08), soffitMat);
  soffit.position.y = -0.07;
  soffit.receiveShadow = true;
  group.add(soffit);

  // Deep crisp cedar/bronze fascia band around the whole eave perimeter
  const ft = 0.09;
  const fh = 0.28;
  addBox(group, w + 0.06, fh, ft, 0, -0.06, -hd, fasciaMat, true, false);
  addBox(group, w + 0.06, fh, ft, 0, -0.06, hd, fasciaMat, true, false);
  addBox(group, ft, fh, d + 0.06, -hw, -0.06, 0, fasciaMat, true, false);
  addBox(group, ft, fh, d + 0.06, hw, -0.06, 0, fasciaMat, true, false);

  parent.add(group);
}

// Build a coral-stone column with warm architectural capital cove uplight (matches joe_kitchen_web.jpg)
function buildCoralColumn(
  parent: THREE.Object3D,
  x: number,
  yBottom: number,
  yTop: number,
  z: number,
  size: number,
  mats: MaterialLibrary
) {
  const h = yTop - yBottom;
  addBox(parent, size, h, size, x, yBottom + h / 2, z, mats.coralStone);
  // Subtle recessed bronze shadow reveal + warm LED uplight collar at top
  addBox(parent, size + 0.02, 0.05, size + 0.02, x, yTop - 0.05, z, mats.coveGlow, false, false);
  // Clean stone base plinth
  addBox(parent, size + 0.04, 0.1, size + 0.04, x, yBottom + 0.05, z, mats.coralStone);
}

// Build frameless architectural glass railing with stainless standoffs and teak top handrail
function buildGlassRailing(
  parent: THREE.Object3D,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  yFloor: number,
  mats: MaterialLibrary
) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const ang = Math.atan2(dx, dz);

  const g = new THREE.Group();
  g.position.set((x1 + x2) / 2, yFloor, (z1 + z2) / 2);
  g.rotation.y = ang;

  const railH = 1.04;
  // Clear low-iron architectural glass panel
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.022, railH - 0.1, len - 0.04), mats.balustradeGlass);
  glass.position.y = railH / 2 + 0.02;
  g.add(glass);

  // Sculpted teak top cap rail
  const cap = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.045, len + 0.04, 3, 0.012), mats.teakDeck);
  cap.position.y = railH;
  cap.castShadow = true;
  g.add(cap);

  // Stainless steel bottom standoffs every ~1.2m
  const posts = Math.max(2, Math.round(len / 1.25) + 1);
  const puckGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.08, 12);
  puckGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1) - 0.5;
    const pz = t * (len - 0.24);
    const puck = new THREE.Mesh(puckGeo, mats.stainlessSteel);
    puck.position.set(0, 0.08, pz);
    g.add(puck);
  }
  parent.add(g);
}

// Build a deep bronze-framed pocketing glass sliding door assembly
function buildSlidingDoor(
  parent: THREE.Object3D,
  sliders: SliderPanel[],
  cx: number,
  yFloor: number,
  cz: number,
  width: number,
  height: number,
  leaves: number,
  axis: 'x' | 'z',
  slideDir: number,
  mats: MaterialLibrary
) {
  const frameDepth = 0.16;
  const leafW = width / leaves;
  const g = new THREE.Group();
  g.position.set(cx, yFloor, cz);
  if (axis === 'z') g.rotation.y = Math.PI / 2;

  // Recessed bronze floor track & overhead pocket header
  addBox(g, width + 0.16, 0.03, frameDepth + 0.06, 0, 0.015, 0, mats.bronzeMetal, false, true);
  addBox(g, width + 0.16, 0.1, frameDepth + 0.06, 0, height + 0.05, 0, mats.bronzeMetal, true, false);
  // Side jambs
  addBox(g, 0.07, height, frameDepth, -width / 2, height / 2, 0, mats.bronzeMetal);
  addBox(g, 0.07, height, frameDepth, width / 2, height / 2, 0, mats.bronzeMetal);

  for (let i = 0; i < leaves; i++) {
    const panel = new THREE.Group();
    const closedX = -width / 2 + leafW * (i + 0.5);
    const trackZ = (i - (leaves - 1) / 2) * 0.045;
    panel.position.set(closedX, 0, trackZ);

    // Bronze stiles & rails (layered architectural mullion detail)
    const st = 0.065;
    addBox(panel, leafW, st, 0.048, 0, height - st / 2, 0, mats.bronzeMetal);
    addBox(panel, leafW, st + 0.02, 0.048, 0, st / 2 + 0.01, 0, mats.bronzeMetal);
    addBox(panel, st, height, 0.048, -leafW / 2 + st / 2, height / 2, 0, mats.bronzeMetal);
    addBox(panel, st, height, 0.048, leafW / 2 - st / 2, height / 2, 0, mats.bronzeMetal);

    // Clear reflective glass pane
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(leafW - st * 1.8, height - st * 2, 0.014),
      mats.architecturalGlass
    );
    pane.position.y = height / 2;
    panel.add(pane);

    // Brushed bronze vertical pull handle
    addBox(panel, 0.025, 0.34, 0.07, leafW / 2 - 0.08, 1.05, 0, mats.brushedBrass, false, false);

    g.add(panel);

    // Slide into pocket on the slideDir side
    const pocketX = slideDir > 0 ? width / 2 - leafW * 0.35 : -width / 2 + leafW * 0.35;
    sliders.push({
      mesh: panel,
      closedPos: new THREE.Vector3(closedX, 0, trackZ),
      openPos: new THREE.Vector3(pocketX, 0, trackZ),
    });
  }

  parent.add(g);
}

// Build Joe Lancor's signature Sculpted Y-Staircase (Stair 23) inside the 6.096 m square void at 5/B
function buildYStaircase(parent: THREE.Object3D, mats: MaterialLibrary) {
  const stairGroup = new THREE.Group();
  const F = LEVELS.MAIN;
  const rise = 0.16844; // 19 rises * 168.44 mm = 3.2004 m (exact!)

  const treadGeo = new RoundedBoxGeometry(1.38, 0.085, 0.34, 3, 0.014);
  const treadMat = mats.interiorWood;
  const darkSpineMat = new THREE.MeshStandardMaterial({
    color: 0x3b2414,
    roughness: 0.42,
    metalness: 0.05,
  });

  // Lower Branch A (5 curved treads sweeping from Living/Entry side toward T6)
  const branchAPts: THREE.Vector3[] = [];
  for (let i = 1; i <= 5; i++) {
    const t = (i - 1) / 5;
    const x = 1.45 + t * 1.9;
    const z = 3.65 - Math.sin(t * Math.PI * 0.5) * 0.72;
    const y = F + i * rise;
    const tread = new THREE.Mesh(treadGeo, treadMat);
    tread.position.set(x, y - 0.04, z);
    tread.rotation.y = Math.PI / 2 - (1 - t) * 0.34;
    tread.castShadow = true;
    tread.receiveShadow = true;
    stairGroup.add(tread);
    branchAPts.push(new THREE.Vector3(x, y - 0.18, z));
  }

  // Lower Branch B (5 curved treads sweeping from Study/Garden Entry side toward T6)
  const branchBPts: THREE.Vector3[] = [];
  for (let i = 1; i <= 5; i++) {
    const t = (i - 1) / 5;
    const x = 2.65 + t * 0.85;
    const z = 5.05 - t * 1.85;
    const y = F + i * rise;
    const tread = new THREE.Mesh(treadGeo, treadMat);
    tread.position.set(x, y - 0.04, z);
    tread.rotation.y = (1 - t) * 0.35;
    tread.castShadow = true;
    tread.receiveShadow = true;
    stairGroup.add(tread);
    branchBPts.push(new THREE.Vector3(x, y - 0.18, z));
  }

  // Shared upper flight T6..T18 (13 treads rising smoothly to Second Level landing at (7.25, 4.12))
  const mainPts: THREE.Vector3[] = [];
  const leftRailPts: THREE.Vector3[] = [];
  const rightRailPts: THREE.Vector3[] = [];

  for (let i = 6; i <= 18; i++) {
    const t = (i - 6) / 12;
    const x = 3.52 + t * 3.55;
    const z = 2.95 + Math.pow(t, 1.35) * 1.15 - Math.sin(t * Math.PI) * 0.35;
    const y = F + i * rise;
    const yaw = Math.PI / 2 + Math.cos(t * Math.PI) * 0.16;

    const w = i === 6 ? 1.85 : 1.46; // wide sculpted convergence landing at T6
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, 0.088, 0.34, 3, 0.015), treadMat);
    mesh.position.set(x, y - 0.04, z);
    mesh.rotation.y = yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    stairGroup.add(mesh);

    mainPts.push(new THREE.Vector3(x, y - 0.18, z));

    // Left & right continuous bent-koa handrail curve points
    const nx = Math.cos(yaw) * (w / 2 - 0.04);
    const nz = -Math.sin(yaw) * (w / 2 - 0.04);
    leftRailPts.push(new THREE.Vector3(x - nx, y + 0.94, z - nz));
    rightRailPts.push(new THREE.Vector3(x + nx, y + 0.94, z + nz));

    // Curved glass balustrade segments with stainless standoffs
    if (i < 18) {
      const nextT = (i - 5) / 12;
      const nx2 = 3.52 + nextT * 3.55;
      const nz2 = 2.95 + Math.pow(nextT, 1.35) * 1.15 - Math.sin(nextT * Math.PI) * 0.35;
      const ny2 = F + (i + 1) * rise;
      for (const side of [-1, 1]) {
        const px1 = x + side * nx;
        const pz1 = z + side * nz;
        const px2 = nx2 + side * nx;
        const pz2 = nz2 + side * nz;
        const segLen = Math.hypot(px2 - px1, pz2 - pz1);
        const glassPane = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.92, segLen + 0.03), mats.balustradeGlass);
        glassPane.position.set((px1 + px2) / 2, (y + ny2) / 2 + 0.44, (pz1 + pz2) / 2);
        glassPane.rotation.y = Math.atan2(px2 - px1, pz2 - pz1);
        stairGroup.add(glassPane);

        // Stainless standoff puck
        const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.06, 10).rotateZ(Math.PI / 2), mats.stainlessSteel);
        puck.position.set(px1, y + 0.04, pz1);
        stairGroup.add(puck);
      }
    }
  }

  // Sculpted dark laminated curved spine stringers (Branch A, Branch B, and Main Y-Spine)
  const addSpine = (pts: THREE.Vector3[], radius: number) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 36, radius, 12, false);
    const m = new THREE.Mesh(geo, darkSpineMat);
    m.castShadow = true;
    m.receiveShadow = true;
    stairGroup.add(m);
  };
  addSpine([new THREE.Vector3(1.25, F + 0.02, 3.72), ...branchAPts, mainPts[0]], 0.11);
  addSpine([new THREE.Vector3(2.6, F + 0.02, 5.2), ...branchBPts, mainPts[0]], 0.10);
  addSpine(mainPts, 0.125);

  // Continuous smooth TubeGeometry bent-koa handrails following the Y-curve!
  const addHandrail = (pts: THREE.Vector3[]) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.034, 12, false), mats.curlyKoa);
    rail.castShadow = true;
    stairGroup.add(rail);
  };
  addHandrail([
    new THREE.Vector3(1.3, F + 1.05, 4.35),
    new THREE.Vector3(2.4, F + 1.55, 3.85),
    ...leftRailPts,
  ]);
  addHandrail([
    new THREE.Vector3(1.5, F + 1.05, 3.0),
    new THREE.Vector3(2.55, F + 1.55, 2.4),
    ...rightRailPts,
  ]);
  // Branch B outer bent-koa handrail
  addHandrail([
    new THREE.Vector3(2.05, F + 1.05, 5.15),
    new THREE.Vector3(2.45, F + 1.45, 4.2),
    leftRailPts[0],
  ]);

  parent.add(stairGroup);
}

// Build Hollow Sculpted Oval Freestanding Soaking Tub in Primary Bath 31
// Exact coordinates: (17.008, 1.890) angled +30°, 1.880 × 0.763 m, rim 0.457 m
function buildSculptedOvalTub(parent: THREE.Object3D, mats: MaterialLibrary) {
  const tubGroup = new THREE.Group();
  tubGroup.position.set(17.008, LEVELS.UPPER, 1.89);
  tubGroup.rotation.y = THREE.MathUtils.degToRad(30);

  // Lathe profile creating a genuine HOLLOW thin-walled sculpted porcelain basin with rolled rim!
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.03),
    new THREE.Vector2(0.32, 0.03),   // outer bottom
    new THREE.Vector2(0.45, 0.14),   // lower curve
    new THREE.Vector2(0.5, 0.34),    // outer wall
    new THREE.Vector2(0.5, 0.445),   // outer rim
    new THREE.Vector2(0.482, 0.457), // top rolled rim (exact 0.457 m!)
    new THREE.Vector2(0.456, 0.445), // inner lip
    new THREE.Vector2(0.435, 0.28),  // inner slope
    new THREE.Vector2(0.32, 0.095),  // inner basin floor
    new THREE.Vector2(0.0, 0.088),   // drain center
  ];
  const latheGeo = new THREE.LatheGeometry(pts, 48);
  const tubMesh = new THREE.Mesh(latheGeo, mats.tubPorcelain);
  // Scale unit radius 0.5 -> X length 1.880 m (radius 0.94), Z width 0.763 m (radius 0.3815)
  tubMesh.scale.set(1.88, 1.0, 0.763);
  tubMesh.castShadow = true;
  tubMesh.receiveShadow = true;
  tubGroup.add(tubMesh);

  // Brushed brass drain
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.01, 16), mats.brushedBrass);
  drain.position.set(0, 0.092, 0);
  tubGroup.add(drain);

  // Floor-mounted curved brushed-brass freestanding tub filler beside the tub
  const fillerPts = [
    new THREE.Vector3(0.65, 0.0, -0.48),
    new THREE.Vector3(0.65, 0.78, -0.48),
    new THREE.Vector3(0.6, 0.88, -0.36),
    new THREE.Vector3(0.52, 0.82, -0.24),
  ];
  const fillerCurve = new THREE.CatmullRomCurve3(fillerPts);
  const filler = new THREE.Mesh(new THREE.TubeGeometry(fillerCurve, 24, 0.018, 10, false), mats.brushedBrass);
  filler.castShadow = true;
  tubGroup.add(filler);
  const fillerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.03, 16), mats.brushedBrass);
  fillerBase.position.set(0.65, 0.015, -0.48);
  tubGroup.add(fillerBase);

  parent.add(tubGroup);
}

// Build 7 ft (2.13 m) Exterior Spiral Stair (14 rises)
function buildExteriorSpiralStair(parent: THREE.Object3D, x: number, z: number, mats: MaterialLibrary) {
  const g = new THREE.Group();
  g.position.set(x, LEVELS.MAIN, z);
  const totalH = LEVELS.UPPER - LEVELS.MAIN;
  const rises = 14;
  const stepH = totalH / rises;
  const radius = 1.06; // 7 ft diameter

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, totalH + 1.05, 16), mats.bronzeMetal);
  pole.position.y = (totalH + 1.05) / 2;
  pole.castShadow = true;
  g.add(pole);

  const railPts: THREE.Vector3[] = [];
  for (let i = 0; i < rises; i++) {
    const ang = (i / rises) * Math.PI * 1.85;
    const y = (i + 1) * stepH;
    const tread = new THREE.Mesh(new RoundedBoxGeometry(radius, 0.055, 0.34, 2, 0.008), mats.teakDeck);
    tread.position.set(Math.cos(ang) * (radius * 0.5), y, Math.sin(ang) * (radius * 0.5));
    tread.rotation.y = -ang;
    tread.castShadow = true;
    tread.receiveShadow = true;
    g.add(tread);

    // Outer baluster
    const bx = Math.cos(ang) * (radius - 0.05);
    const bz = Math.sin(ang) * (radius - 0.05);
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 8), mats.bronzeMetal);
    bal.position.set(bx, y + 0.5, bz);
    g.add(bal);
    railPts.push(new THREE.Vector3(bx, y + 1.0, bz));
  }
  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 36, 0.022, 8, false), mats.bronzeMetal);
  g.add(rail);

  parent.add(g);
}

export function buildHouse(scene: THREE.Scene, mats: MaterialLibrary): HouseSystem {
  const root = new THREE.Group();
  const sliders: SliderPanel[] = [];
  const F = LEVELS.MAIN;
  const G = LEVELS.GUEST;
  const U = LEVELS.UPPER;

  // =========================================================================
  // 1. GROUND LEVEL (y = 0.0) — Garage, Foundation Plinth, Garden & Beach Stairs
  // =========================================================================
  // Structural coral-stone plinth under Main Bays
  addBox(root, 20.0, F, 13.4, 9.0, F / 2, 0.2, mats.coralStone);
  // Under-lanai concrete support piers
  for (const px of [-0.1, 6.1, 12.2, 18.2]) {
    addBox(root, 0.52, F, 0.52, px, F / 2, -10.35, mats.concrete);
  }

  // Garage (x: -22.411..-5.352, z: -0.177..6.092) with 5 horizontal-cedar doors (entry5.jpg)
  const garW = 17.06;
  const garD = 6.27;
  const garCX = -13.88;
  const garCZ = 2.96;
  addBox(root, garW, G, garD, garCX, G / 2, garCZ, mats.coralStone);
  // 5 horizontal cedar garage doors facing inland (+Z = 6.092) with top glass slits
  for (let i = 0; i < 5; i++) {
    const dx = -20.6 + i * 3.35;
    addBox(root, 2.85, 2.25, 0.12, dx, 1.13, 6.12, mats.cedarTG);
    // Clerestory glass window slits along top of garage door
    for (let s = 0; s < 4; s++) {
      addBox(root, 0.54, 0.22, 0.14, dx - 0.96 + s * 0.64, 1.98, 6.14, mats.bronzeMetal, false, false);
    }
  }

  // Coral-stone planter retaining wall along entry (entry5.jpg)
  addBox(root, 11.2, 0.95, 1.4, -5.8, 0.48, 10.6, mats.coralStone);
  addBox(root, 10.0, 0.95, 1.4, 5.4, 0.48, 10.6, mats.coralStone);

  // Garden Entry Stair (x = -1.97, z = 13.94 -> 9.10, 2.04 m wide, 15 rises)
  for (let i = 0; i < 15; i++) {
    const y = ((i + 1) / 15) * F;
    const z = 13.94 - (i / 14) * 4.84;
    addBox(root, 2.04, 0.16, 0.36, -1.97, y - 0.08, z, mats.coralStone);
  }
  // Coral cheek walls for garden stair
  addBox(root, 0.34, 1.4, 5.1, -3.15, 0.7, 11.5, mats.coralStone);
  addBox(root, 0.34, 1.4, 5.1, -0.78, 0.7, 11.5, mats.coralStone);

  // Beach Stair (x = 18.10, z = -20.60 -> -15.80, 2.40 m wide, 15 rises)
  for (let i = 0; i < 15; i++) {
    const y = ((i + 1) / 15) * F;
    const z = -20.6 + (i / 14) * 4.8;
    addBox(root, 2.4, 0.12, 0.35, 18.1, y - 0.06, z, mats.teakDeck);
  }
  // Teak landing bridge connecting lanai to beach stair
  addBox(root, 3.2, 0.24, 5.2, 18.1, F - 0.12, -13.2, mats.teakDeck);

  // =========================================================================
  // 2. MAIN LEVEL (F = 2.4384 m) — Ocean Bays, Diagonal-Mitered Lanai, Atrium, Kitchen 18
  // =========================================================================
  // Wide-plank walnut/teak interior floor for Main Bays (x = -0.2..18.6, z = -6.1..6.2)
  addBox(root, 18.8, 0.22, 12.3, 9.2, F - 0.11, 0.05, mats.interiorWood);
  // Study 26 & Entry extension floor (x = -3.8..8.5, z = 6.1..9.3)
  addBox(root, 12.4, 0.22, 3.3, 2.35, F - 0.11, 7.75, mats.interiorWood);

  // Deep Oceanfront Diagonal-Mitered Honey-Teak Lanai Deck (z = -6.1..-11.2, plus east pool deck to -14.8)
  addBox(root, 21.8, 0.22, 5.2, 8.8, F - 0.11, -8.7, mats.teakDeck);
  // Diagonal-mitered corner deck panel right where Joe & Nancy stood in their photo!
  addBox(root, 6.2, 0.225, 5.2, -0.5, F - 0.108, -8.7, mats.teakDeckDiag);
  // Side teak walkway along pool east side
  addBox(root, 14.8, 0.22, 4.2, 11.2, F - 0.11, -13.2, mats.teakDeck);
  // Crisp bronze deck edge fascia
  addBox(root, 21.9, 0.26, 0.08, 8.8, F - 0.13, -11.3, mats.cedarTG);

  // Frameless glass ocean railings on east lanai deck (leaving pool side open!)
  buildGlassRailing(root, 4.2, -15.25, 16.8, -15.25, F, mats);
  buildGlassRailing(root, 18.6, -15.25, 18.6, -6.1, F, mats);

  // Structural Honed Coral-Stone Columns with warm LED uplights (exact 6.096 m bay rhythm)
  const mainCeilY = F + 3.05;
  for (const x of [0.0, 6.096, 12.192, 18.29]) {
    buildCoralColumn(root, x, F, mainCeilY, -6.096, 0.54, mats);
    buildCoralColumn(root, x, F, mainCeilY, 0.0, 0.54, mats);
    buildCoralColumn(root, x, F, mainCeilY, 6.096, 0.54, mats);
  }
  // Signature board-formed concrete oceanfront corner column from Joe & Nancy's photo!
  addBox(root, 0.52, 3.08, 0.52, -0.1, F + 1.54, -10.35, mats.concrete);
  addBox(root, 0.52, 3.08, 0.52, 6.096, F + 1.54, -10.35, mats.concrete);
  addBox(root, 0.52, 3.08, 0.52, 12.192, F + 1.54, -10.35, mats.concrete);
  addBox(root, 0.52, 3.08, 0.52, 18.29, F + 1.54, -10.35, mats.concrete);

  // Deep Cantilevered Douglas-Fir Glulam Beams + Dark Steel Knife-Plate Connectors & Bolts
  for (const x of [0.0, 6.096, 12.192, 18.29]) {
    // Ocean-to-inland cantilevered main glulam beam
    addBox(root, 0.28, 0.46, 18.6, x, mainCeilY + 0.22, -2.5, mats.glulam);
    // Steel knife-plate bracket + bolts at column capital
    addBox(root, 0.34, 0.36, 0.34, x, mainCeilY + 0.05, -10.35, mats.darkSteel);
    addBox(root, 0.34, 0.36, 0.34, x, mainCeilY + 0.05, -6.096, mats.darkSteel);
  }
  // Longitudinal oceanfront header glulam beam spanning the lanai overhang
  addBox(root, 20.4, 0.42, 0.28, 9.1, mainCeilY + 0.2, -10.35, mats.glulam);
  addBox(root, 19.6, 0.38, 0.26, 9.1, mainCeilY + 0.18, -6.096, mats.glulam);

  // Tongue-and-groove cedar lanai soffit & recessed LED downlights
  addBox(root, 21.6, 0.14, 6.2, 9.0, mainCeilY + 0.44, -8.8, mats.cedarTG);
  for (let x = 0.8; x <= 17.6; x += 3.0) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 12), mats.coveGlow);
    lamp.position.set(x, mainCeilY + 0.36, -8.8);
    root.add(lamp);
  }

  // Main Ocean Bay Pocketing Sliding-Glass Walls (z = -6.096, 3 bays × 6.096 m)
  buildSlidingDoor(root, sliders, 3.048, F, -6.096, 5.45, 2.95, 3, 'x', -1, mats);
  buildSlidingDoor(root, sliders, 9.144, F, -6.096, 5.45, 2.95, 3, 'x', 1, mats);
  buildSlidingDoor(root, sliders, 15.24, F, -6.096, 5.45, 2.95, 3, 'x', 1, mats);

  // Architectural Walls on Main Level (coral stone + warm plaster, keeping open sightlines!)
  // East end wall (Library 21 / Family bay side) with ocean-facing window
  addBox(root, 0.32, 3.05, 6.2, 18.42, F + 1.525, 3.0, mats.coralStone);
  // Kitchen 18 inland back wall (z = 6.096, x = 8.4..18.4)
  addBox(root, 10.2, 3.05, 0.32, 13.4, F + 1.525, 6.18, mats.coralStone);
  // Study 26 enclosure walls (x = 0..4.55, z = 6.1..9.3)
  addBox(root, 0.28, 3.05, 3.2, -0.1, F + 1.525, 7.7, mats.coralStone);
  addBox(root, 4.7, 3.05, 0.28, 2.25, F + 1.525, 9.25, mats.coralStone);
  // Atrium coral-stone feature wall on west side of Y-stair (matches Levy_Stairs_View1_c1.jpg!)
  addBox(root, 0.36, 3.05, 5.6, -0.15, F + 1.525, 2.8, mats.coralStone);

  // Grand Center-Pivot Teak Entry Door + Three Stacked W7/W26 Window Bays at z = 6.096 (Atrium)
  const entryX = 1.65;
  addBox(root, 1.38, 2.75, 0.1, entryX, F + 1.375, 6.096, mats.curlyKoa);
  addBox(root, 0.04, 1.1, 0.16, entryX + 0.45, F + 1.15, 6.096, mats.brushedBrass); // long architectural pull
  // Three stacked W7/W26 window bays beside entry (z = 6.096, x = 2.8..6.0)
  for (let tier = 0; tier < 3; tier++) {
    const wy = F + 0.9 + tier * 1.95;
    addBox(root, 3.1, 0.09, 0.14, 4.35, wy - 0.85, 6.096, mats.cedarTG);
    addBox(root, 3.1, 0.09, 0.14, 4.35, wy + 0.85, 6.096, mats.cedarTG);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.65, 0.02), mats.architecturalGlass);
    gl.position.set(4.35, wy, 6.096);
    root.add(gl);
  }

  // Vaulted Cathedral Ceiling & Radiating Cedar Rafters over the Y-Stair Atrium (Levy_Stairs_View1_c1.jpg!)
  const atriumCeilY = U + 2.85;
  for (let i = 0; i < 6; i++) {
    const rx = 0.5 + i * 1.12;
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 6.4), mats.glulam);
    rafter.position.set(rx, atriumCeilY - 0.18, 2.9);
    rafter.castShadow = true;
    root.add(rafter);
  }

  // Floating Backlit Cedar Ceiling Coffers above Kitchen 18 (matches joe_kitchen_web.jpg!)
  addBox(root, 10.6, 0.18, 6.4, 13.0, F + 2.98, 2.8, mats.plasterWhite);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const cx = 9.0 + col * 2.15;
      const cz = 1.65 + row * 1.95;
      // Glowing warm cove light plane above each floating coffer
      addBox(root, 1.65, 0.04, 1.38, cx, F + 2.87, cz, mats.coveGlow, false, false);
      // Floating cedar coffer box
      addBox(root, 1.55, 0.16, 1.28, cx, F + 2.78, cz, mats.cedarTG);
    }
  }

  // Build Joe's Signature Sculpted Y-Staircase (Stair 23)
  buildYStaircase(root, mats);

  // =========================================================================
  // 3. GUEST WING (G = 2.7432 m, two 152.4 mm rises above Main)
  // =========================================================================
  // Two crisp teak transition steps from Main to Guest Wing
  addBox(root, 2.6, 0.1524, 0.34, -1.6, F + 0.076, 1.4, mats.interiorWood);
  addBox(root, 2.6, 0.1524, 0.34, -1.94, F + 0.228, 1.4, mats.interiorWood);

  // Guest Wing Floor (x = -22.4..-2.1, z = -3.75..6.1)
  addBox(root, 20.3, 0.24, 9.9, -12.25, G - 0.12, 1.18, mats.interiorWood);
  // Guest Wing oceanfront teak deck & wraparound entry deck (entry5.jpg)
  addBox(root, 20.6, 0.22, 4.4, -12.3, G - 0.11, -5.95, mats.teakDeck);
  addBox(root, 20.65, 0.28, 0.1, -12.3, G - 0.14, -8.15, mats.cedarTG);
  for (const gx of [-21.5, -15.5, -9.5, -3.5]) addBox(root, 0.42, G, 0.42, gx, G / 2, -7.8, mats.concrete);
  addBox(root, 20.6, 0.22, 2.6, -12.3, G - 0.11, 7.35, mats.teakDeck);
  // Horizontal cedar timber rail along Guest Wing entry terrace (entry5.jpg)
  addBox(root, 19.6, 0.1, 0.1, -12.2, G + 1.02, 8.55, mats.cedarTG);
  for (let x = -21.6; x <= -2.8; x += 2.35) {
    addBox(root, 0.09, 1.02, 0.09, x, G + 0.51, 8.55, mats.cedarTG);
  }
  buildGlassRailing(root, -22.4, -8.1, -2.5, -8.1, G, mats);

  // Guest Wing Walls (horizontal cedar siding exterior + coral stone interior)
  addBox(root, 20.3, 2.95, 0.28, -12.25, G + 1.475, 6.08, mats.cedarTG);
  addBox(root, 0.28, 2.95, 9.8, -22.35, G + 1.475, 1.18, mats.cedarTG);
  // Hall 17 partition walls (z = 2.719..3.934) with recessed D23 door at (-14.291, 2.692)
  addBox(root, 10.6, 2.95, 0.18, -7.8, G + 1.475, 2.72, mats.plasterWhite);
  addBox(root, 6.8, 2.95, 0.18, -18.8, G + 1.475, 2.72, mats.plasterWhite);
  addBox(root, 1.0, 2.35, 0.08, -14.291, G + 1.175, 2.692, mats.curlyKoa); // D23 door into Guest 16

  // Guest Wing D24 Ocean Sliders at x = -10.747 and -7.043 on z = -3.755
  buildSlidingDoor(root, sliders, -10.747, G, -3.755, 3.3, 2.75, 2, 'x', -1, mats);
  buildSlidingDoor(root, sliders, -7.043, G, -3.755, 3.3, 2.75, 2, 'x', 1, mats);
  // Guest Wing interior ceiling
  addBox(root, 20.6, 0.18, 10.4, -12.3, G + 2.96, 1.15, mats.cedarTG);

  // =========================================================================
  // 4. SECOND LEVEL (U = 5.6388 m) — Gallery, Library Loft, Primary Suite & Bath 31
  // =========================================================================
  // Upper floor slab (keeps 6.096 m square void open over Y-staircase at x = 0..6.096, z = 0..6.096!)
  addBox(root, 12.6, 0.24, 12.4, 12.4, U - 0.12, 0.0, mats.interiorWood);
  // Oceanfront balcony for Primary Suite
  addBox(root, 12.6, 0.22, 3.0, 12.4, U - 0.11, -7.6, mats.teakDeck);
  buildGlassRailing(root, 6.2, -9.05, 18.6, -9.05, U, mats);
  buildGlassRailing(root, 6.2, -9.05, 6.2, -6.1, U, mats);

  // Gallery overlooking the 6.096 m Y-Staircase Void
  buildGlassRailing(root, 6.18, 0.0, 6.18, 3.35, U, mats);
  buildGlassRailing(root, 6.18, 4.95, 6.18, 6.05, U, mats);

  // Upper structural coral-stone columns & glulam ceiling beams
  const upperCeilY = U + 2.95;
  for (const x of [6.096, 12.192, 18.29]) {
    buildCoralColumn(root, x, U, upperCeilY, -6.096, 0.48, mats);
    buildCoralColumn(root, x, U, upperCeilY, 6.096, 0.48, mats);
  }
  // Primary Suite oceanfront sliding glass wall
  buildSlidingDoor(root, sliders, 12.2, U, -6.096, 5.6, 2.78, 3, 'x', 1, mats);

  // Primary Suite & Bath 31 architectural walls
  // Inland wall (x = 6.1..18.6, z = 6.096)
  addBox(root, 12.6, 2.95, 0.28, 12.4, U + 1.475, 6.12, mats.coralStone);
  // Dividing wall between Primary Suite & Bath 31 (leaving wide open doorway at z = 0..1.4!)
  addBox(root, 0.22, 2.95, 4.4, 15.85, U + 1.475, 3.9, mats.plasterWhite);
  addBox(root, 0.22, 2.95, 5.8, 15.85, U + 1.475, -3.2, mats.plasterWhite);
  // Bath 31 east exterior wall (x = 18.8) with large frameless view window
  addBox(root, 0.28, 0.95, 6.4, 18.75, U + 0.475, 2.9, mats.coralStone);
  addBox(root, 0.28, 0.55, 6.4, 18.75, U + 2.68, 2.9, mats.coralStone);
  const bathWin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.5, 5.8), mats.architecturalGlass);
  bathWin.position.set(18.75, U + 1.68, 2.9);
  root.add(bathWin);

  // Primary Bath 31: 3-Leaf Slider D27 at (17.961, 3.6562)
  buildSlidingDoor(root, sliders, 17.961, U, 3.6562, 1.68, 2.45, 3, 'x', 1, mats);

  // Primary Bath 31: Sculpted Hollow Oval Freestanding Soaking Tub at (17.008, 1.890) angled +30°
  buildSculptedOvalTub(root, mats);

  // Primary Bath 31: Recessed Dual Curly-Koa Vanities along inland coral-stone wall (z = 5.6, x = 16.05..18.55)
  // Completely unobstructed circulation from (15.92, 0.31) around the sculpted oval tub at (17.008, 1.890)!
  addBox(root, 2.55, 0.84, 0.62, 17.3, U + 0.42, 5.62, mats.curlyKoa);
  addBox(root, 2.6, 0.05, 0.66, 17.3, U + 0.865, 5.62, mats.quartzite);
  for (const vx of [16.65, 17.95]) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.08, 24), mats.tubPorcelain);
    basin.scale.set(1.15, 1, 0.85);
    basin.position.set(vx, U + 0.88, 5.58);
    root.add(basin);
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.22, 10), mats.brushedBrass);
    faucet.position.set(vx, U + 0.99, 5.84);
    root.add(faucet);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.14), mats.brushedBrass);
    spout.position.set(vx, U + 1.09, 5.77);
    root.add(spout);
    const backGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 32).rotateX(Math.PI / 2), mats.coveGlow);
    backGlow.scale.set(1, 1.38, 1);
    backGlow.position.set(vx, U + 1.65, 5.95);
    root.add(backGlow);
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.025, 32).rotateX(Math.PI / 2), mats.mirrorGlass);
    mirror.scale.set(1, 1.36, 1);
    mirror.position.set(vx, U + 1.65, 5.93);
    root.add(mirror);
  }

  // Primary Bath 31: Frameless Glass Walk-In Rain Shower (northeast corner x = 16.9..18.6, z = -1.6..0.0)
  addBox(root, 1.8, 0.06, 1.6, 17.7, U + 0.03, -0.8, mats.coralStone);
  const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.35, 0.02), mats.balustradeGlass);
  showerGlass.position.set(17.7, U + 1.18, 0.02);
  root.add(showerGlass);
  const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 20), mats.brushedBrass);
  rainHead.position.set(17.8, U + 2.55, -0.8);
  root.add(rainHead);

  // Full-Height Cedar Bookcase near x = 8.466 on Second Level
  addBox(root, 0.42, 2.85, 3.6, 8.466, U + 1.425, 4.1, mats.cedarTG);

  // 7 ft Exterior Spiral Stair (14 rises)
  buildExteriorSpiralStair(root, 19.65, -4.5, mats);

  // =========================================================================
  // 5. MULTI-TIERED HAWAIIAN HIPPED ROOFS (matches Steve_1.jpeg!)
  // =========================================================================
  // Lower Copper-Bronze Standing-Seam Hipped Roof over Guest Wing
  buildHippedRoof(root, -12.3, G + 3.05, 1.1, 22.8, 13.8, 2.45, mats.copperRoof, mats.cedarTG, mats.bronzeMetal);
  // Lower Copper-Bronze Hipped Roof over Main Ocean Lanai / Living 22 bay
  buildHippedRoof(root, 3.0, mainCeilY + 0.55, -6.4, 14.5, 11.4, 2.05, mats.copperRoof, mats.cedarTG, mats.bronzeMetal);
  buildHippedRoof(root, 13.0, mainCeilY + 0.55, -8.8, 14.2, 6.8, 1.65, mats.copperRoof, mats.cedarTG, mats.bronzeMetal);

  // Upper Pavilion Dark Architectural Slate Hipped Roof over Primary Suite & Bath 31
  buildHippedRoof(root, 12.6, upperCeilY + 0.2, 0.0, 15.8, 15.6, 3.15, mats.slateRoof, mats.cedarTG, mats.bronzeMetal);

  // Glazed Clerestory Skylight Collar + Dark Slate Pavilion Roof over Y-Staircase Atrium!
  const skyCollarY = upperCeilY - 0.15;
  for (const [w, d, x, z] of [
    [6.6, 0.06, 3.05, -0.25],
    [6.6, 0.06, 3.05, 6.35],
    [0.06, 6.6, -0.25, 3.05],
    [0.06, 6.6, 6.35, 3.05],
  ]) {
    const gl = new THREE.Mesh(new THREE.BoxGeometry(w, 0.85, d), mats.architecturalGlass);
    gl.position.set(x, skyCollarY + 0.42, z);
    root.add(gl);
  }
  buildHippedRoof(root, 3.05, skyCollarY + 0.88, 3.05, 8.8, 8.8, 2.35, mats.slateRoof, mats.cedarTG, mats.bronzeMetal);

  scene.add(root);

  // Smooth animated slider open/closed state
  let targetOpen = 1.0; // default Open for seamless indoor-outdoor Hawaiian living
  let currentOpen = 1.0;

  // Apply initial open position immediately
  for (const s of sliders) {
    s.mesh.position.copy(s.openPos);
  }

  function setSlidersOpen(open: boolean) {
    targetOpen = open ? 1.0 : 0.0;
  }

  function update(dt: number) {
    if (Math.abs(currentOpen - targetOpen) > 0.001) {
      currentOpen += (targetOpen - currentOpen) * Math.min(1, dt * 4.5);
      for (const s of sliders) {
        s.mesh.position.lerpVectors(s.closedPos, s.openPos, currentOpen);
      }
    }
  }

  return { setSlidersOpen, update };
}
