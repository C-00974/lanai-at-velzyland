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

// Architectural hipped roof builder (4-slope hip with deep overhang & warm cedar soffit)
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
    -hw, 0, -hd,
    hw, 0, -hd,
    hw, 0, hd,
    -hw, 0, hd,
    -hrX, ridgeH, -hrZ,
    hrX, ridgeH, -hrZ,
    hrX, ridgeH, hrZ,
    -hrX, ridgeH, hrZ,
  ]);

  const indices = [
    0, 5, 1, 0, 4, 5,
    1, 5, 6, 1, 6, 2,
    2, 6, 7, 2, 7, 3,
    3, 7, 4, 3, 4, 0,
    4, 7, 6, 4, 6, 5,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(indices);
  const nonIndexed = geo.toNonIndexed();
  nonIndexed.computeVertexNormals();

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

  const soffit = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.14, d - 0.08), soffitMat);
  soffit.position.y = -0.07;
  soffit.receiveShadow = true;
  group.add(soffit);

  const ft = 0.09;
  const fh = 0.28;
  addBox(group, w + 0.06, fh, ft, 0, -0.06, -hd, fasciaMat, true, false);
  addBox(group, w + 0.06, fh, ft, 0, -0.06, hd, fasciaMat, true, false);
  addBox(group, ft, fh, d + 0.06, -hw, -0.06, 0, fasciaMat, true, false);
  addBox(group, ft, fh, d + 0.06, hw, -0.06, 0, fasciaMat, true, false);

  parent.add(group);
}

// Coral-stone column with warm architectural capital cove uplight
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
  addBox(parent, size + 0.02, 0.05, size + 0.02, x, yTop - 0.05, z, mats.coveGlow, false, false);
  addBox(parent, size + 0.04, 0.1, size + 0.04, x, yBottom + 0.05, z, mats.coralStone);
}

// Authentic Levy House horizontal stainless cable railing with teak posts & top rail (A003/A009/A025)
function buildCableRailing(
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
  if (len < 0.25) return;
  const ang = Math.atan2(dx, dz);

  const g = new THREE.Group();
  g.position.set((x1 + x2) / 2, yFloor, (z1 + z2) / 2);
  g.rotation.y = ang;

  const railH = 1.07; // 42" permit guardrail
  // Sculpted teak top cap rail
  const cap = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.05, len + 0.05, 2, 0.012), mats.teakDeck);
  cap.position.y = railH;
  cap.castShadow = true;
  g.add(cap);

  // Teak/bronze vertical posts every ~1.8m
  const posts = Math.max(2, Math.round(len / 1.8) + 1);
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1) - 0.5;
    addBox(g, 0.065, railH, 0.065, 0, railH / 2, t * (len - 0.06), mats.cedarTG, true, false);
  }

  // 8 taut horizontal stainless steel cables
  const cableGeo = new THREE.CylinderGeometry(0.004, 0.004, len - 0.04, 6);
  cableGeo.rotateX(Math.PI / 2);
  for (let c = 1; c <= 8; c++) {
    const cy = (c / 9) * (railH - 0.08) + 0.04;
    const cable = new THREE.Mesh(cableGeo, mats.stainlessSteel);
    cable.position.set(0, cy, 0);
    g.add(cable);
  }

  parent.add(g);
}

// Frameless architectural glass railing with stainless standoffs and teak cap (for interior gallery / atrium void)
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

  const railH = 1.07;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.02, railH - 0.1, len - 0.04), mats.balustradeGlass);
  glass.position.y = railH / 2 + 0.02;
  g.add(glass);

  const cap = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.045, len + 0.04, 3, 0.012), mats.teakDeck);
  cap.position.y = railH;
  cap.castShadow = true;
  g.add(cap);

  const posts = Math.max(2, Math.round(len / 1.25) + 1);
  const puckGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.075, 10);
  puckGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1) - 0.5;
    const puck = new THREE.Mesh(puckGeo, mats.stainlessSteel);
    puck.position.set(0, 0.08, t * (len - 0.24));
    g.add(puck);
  }
  parent.add(g);
}

// Detailed framed architectural window with sill, jambs, header, glass & optional jalousie louvers
function buildWindowUnit(
  parent: THREE.Object3D,
  cx: number,
  ySill: number,
  cz: number,
  width: number,
  height: number,
  axis: 'x' | 'z',
  panes: number,
  mats: MaterialLibrary,
  jalousie = false
) {
  const g = new THREE.Group();
  g.position.set(cx, ySill + height / 2, cz);
  if (axis === 'z') g.rotation.y = Math.PI / 2;

  const f = 0.065;
  const d = 0.16;
  // Cedar outer sill, header, and side jambs
  addBox(g, width + 0.08, f + 0.02, d + 0.05, 0, -height / 2, 0, mats.cedarTG);
  addBox(g, width + 0.08, f + 0.02, d + 0.03, 0, height / 2, 0, mats.cedarTG);
  addBox(g, f, height, d, -width / 2 + f / 2, 0, 0, mats.cedarTG);
  addBox(g, f, height, d, width / 2 - f / 2, 0, 0, mats.cedarTG);

  // Vertical mullions
  for (let i = 1; i < panes; i++) {
    const mx = -width / 2 + (width / panes) * i;
    addBox(g, 0.045, height - f, d * 0.78, mx, 0, 0, mats.bronzeMetal);
  }

  // Clear reflective glass
  const gl = new THREE.Mesh(new THREE.BoxGeometry(width - f * 2, height - f * 2, 0.016), mats.architecturalGlass);
  g.add(gl);

  // Optional Hawaiian horizontal jalousie glass/wood louver blades (matches A003/A009!)
  if (jalousie) {
    const louverCount = Math.max(4, Math.floor(height / 0.16));
    for (let l = 1; l < louverCount; l++) {
      const ly = -height / 2 + (l / louverCount) * height;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(width - f * 2.2, 0.012, 0.11), mats.bronzeMetal);
      blade.position.set(0, ly, 0);
      blade.rotation.x = 0.35;
      g.add(blade);
    }
  }

  parent.add(g);
}

// Interior / Pedestrian wood swing door with cedar jambs, header, koa leaf & brass lever handle
function buildSwingDoor(
  parent: THREE.Object3D,
  cx: number,
  yFloor: number,
  cz: number,
  width: number,
  height: number,
  axis: 'x' | 'z',
  mats: MaterialLibrary,
  openAngle = 0.18
) {
  const g = new THREE.Group();
  g.position.set(cx, yFloor, cz);
  if (axis === 'z') g.rotation.y = Math.PI / 2;

  const ft = 0.06;
  const fd = 0.18;
  addBox(g, width + 0.08, ft, fd, 0, height + ft / 2, 0, mats.cedarTG);
  addBox(g, ft, height, fd, -width / 2 - ft / 2, height / 2, 0, mats.cedarTG);
  addBox(g, ft, height, fd, width / 2 + ft / 2, height / 2, 0, mats.cedarTG);

  // Pivoted door leaf
  const pivot = new THREE.Group();
  pivot.position.set(-width / 2, 0, 0);
  pivot.rotation.y = openAngle;
  addBox(pivot, width - 0.02, height - 0.02, 0.05, width / 2, height / 2, 0, mats.curlyKoa);
  // Brass lever handle
  addBox(pivot, 0.12, 0.028, 0.11, width - 0.12, 0.98, 0, mats.brushedBrass, false, false);
  g.add(pivot);

  parent.add(g);
}

// Detailed Sectional Western Red Cedar Garage Door D1 (114" x 83" = 2.896 x 2.108 m) with top clear glazing
function buildGarageDoorD1(
  parent: THREE.Object3D,
  cx: number,
  yFloor: number,
  cz: number,
  facingSign: 1 | -1,
  mats: MaterialLibrary
) {
  const w = 2.896; // 114"
  const h = 2.108; // 83"
  const g = new THREE.Group();
  g.position.set(cx, yFloor, cz);

  // Recessed bronze trim surround & header
  addBox(g, w + 0.18, 0.12, 0.24, 0, h + 0.06, 0, mats.bronzeMetal);
  addBox(g, 0.1, h, 0.24, -w / 2 - 0.05, h / 2, 0, mats.bronzeMetal);
  addBox(g, 0.1, h, 0.24, w / 2 + 0.05, h / 2, 0, mats.bronzeMetal);

  // 4 horizontal sectional Western Red Cedar planks with crisp shadow reveals
  const sections = 4;
  const sh = h / sections;
  for (let i = 0; i < sections; i++) {
    const sy = i * sh + sh / 2;
    addBox(g, w - 0.02, sh - 0.025, 0.09, 0, sy, -0.04 * facingSign, mats.cedarTG);
  }

  // Top section clear glazing lites (4 crisp architectural glass slits matching entry5.jpg & A009!)
  for (let s = 0; s < 4; s++) {
    const sx = -w / 2 + 0.4 + s * 0.7;
    addBox(g, 0.56, 0.26, 0.12, sx, h - 0.26, 0.01 * facingSign, mats.bronzeMetal, false, false);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.19, 0.02), mats.architecturalGlass);
    gl.position.set(sx, h - 0.26, 0.05 * facingSign);
    g.add(gl);
  }

  parent.add(g);
}

// Deep bronze-framed pocketing glass sliding door assembly with true pocket cavity & optional transom above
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
  mats: MaterialLibrary,
  pocketed = true,
  transomH = 0
) {
  const frameDepth = 0.18;
  const leafW = width / leaves;
  const g = new THREE.Group();
  g.position.set(cx, yFloor, cz);
  if (axis === 'z') g.rotation.y = Math.PI / 2;

  // Recessed bronze floor track & overhead pocket header
  addBox(g, width + 0.18, 0.032, frameDepth + 0.06, 0, 0.016, 0, mats.bronzeMetal, false, true);
  addBox(g, width + 0.18, 0.1, frameDepth + 0.06, 0, height + 0.05, 0, mats.bronzeMetal, true, false);
  addBox(g, 0.075, height, frameDepth, -width / 2, height / 2, 0, mats.bronzeMetal);
  addBox(g, 0.075, height, frameDepth, width / 2, height / 2, 0, mats.bronzeMetal);

  // Structural pocket cavity enclosure on the slideDir end so open leaves retract cleanly inside!
  if (pocketed) {
    const pocketW = leafW * 0.42;
    const px = slideDir > 0 ? width / 2 + pocketW * 0.45 : -width / 2 - pocketW * 0.45;
    addBox(g, pocketW, height + transomH + 0.1, 0.07, px, (height + transomH) / 2, -frameDepth * 0.65, mats.coralStone);
    addBox(g, pocketW, height + transomH + 0.1, 0.07, px, (height + transomH) / 2, frameDepth * 0.65, mats.coralStone);
  }

  // Optional high clerestory transom window above slider (matches A009 North Elevation!)
  if (transomH > 0.15) {
    buildWindowUnit(g, 0, height + 0.09, 0, width, transomH, 'x', leaves, mats, false);
  }

  for (let i = 0; i < leaves; i++) {
    const panel = new THREE.Group();
    const closedX = -width / 2 + leafW * (i + 0.5);
    const trackZ = (i - (leaves - 1) / 2) * 0.042;
    panel.position.set(closedX, 0, trackZ);

    const st = 0.065;
    addBox(panel, leafW, st, 0.046, 0, height - st / 2, 0, mats.bronzeMetal);
    addBox(panel, leafW, st + 0.02, 0.046, 0, st / 2 + 0.01, 0, mats.bronzeMetal);
    addBox(panel, st, height, 0.046, -leafW / 2 + st / 2, height / 2, 0, mats.bronzeMetal);
    addBox(panel, st, height, 0.046, leafW / 2 - st / 2, height / 2, 0, mats.bronzeMetal);

    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(leafW - st * 1.8, height - st * 2, 0.014),
      mats.architecturalGlass
    );
    pane.position.y = height / 2;
    panel.add(pane);

    addBox(panel, 0.024, 0.34, 0.07, leafW / 2 - 0.08, 1.05, 0, mats.brushedBrass, false, false);
    g.add(panel);

    const pocketX = slideDir > 0 ? width / 2 - leafW * 0.25 : -width / 2 + leafW * 0.25;
    sliders.push({
      mesh: panel,
      closedPos: new THREE.Vector3(closedX, 0, trackZ),
      openPos: new THREE.Vector3(pocketX, 0, trackZ),
    });
  }

  parent.add(g);
}

// Sculpted Y-Staircase (Stair 23) inside the 6.096 m square void at 5/B
// Two 5-tread curved lower branches converging at T6, sharing T6..T18 (19 rises x 168.44 mm) to (7.25, 4.12)
function buildYStaircase(parent: THREE.Object3D, mats: MaterialLibrary) {
  const stairGroup = new THREE.Group();
  const F = LEVELS.MAIN;
  const rise = 0.16844;

  const treadGeo = new RoundedBoxGeometry(1.38, 0.085, 0.34, 3, 0.014);
  const treadMat = mats.interiorWood;
  const darkSpineMat = new THREE.MeshStandardMaterial({
    color: 0x3b2414,
    roughness: 0.42,
    metalness: 0.05,
  });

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
    branchAPts.push(new THREE.Vector3(x, y - 0.14, z));
  }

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
    branchBPts.push(new THREE.Vector3(x, y - 0.14, z));
  }

  const mainPts: THREE.Vector3[] = [];
  const leftRailPts: THREE.Vector3[] = [];
  const rightRailPts: THREE.Vector3[] = [];

  for (let i = 6; i <= 18; i++) {
    const t = (i - 6) / 12;
    const x = 3.52 + t * 3.55;
    const z = 2.95 + Math.pow(t, 1.35) * 1.15 - Math.sin(t * Math.PI) * 0.35;
    const y = F + i * rise;
    const yaw = Math.PI / 2 + Math.cos(t * Math.PI) * 0.16;

    const w = i === 6 ? 1.85 : 1.46;
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, 0.088, 0.34, 3, 0.015), treadMat);
    mesh.position.set(x, y - 0.04, z);
    mesh.rotation.y = yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    stairGroup.add(mesh);

    mainPts.push(new THREE.Vector3(x, y - 0.14, z));

    const nx = Math.cos(yaw) * (w / 2 - 0.04);
    const nz = -Math.sin(yaw) * (w / 2 - 0.04);
    leftRailPts.push(new THREE.Vector3(x - nx, y + 0.94, z - nz));
    rightRailPts.push(new THREE.Vector3(x + nx, y + 0.94, z + nz));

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

        const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.06, 10).rotateZ(Math.PI / 2), mats.stainlessSteel);
        puck.position.set(px1, y + 0.04, pz1);
        stairGroup.add(puck);
      }
    }
  }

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
  addHandrail([
    new THREE.Vector3(2.05, F + 1.05, 5.15),
    new THREE.Vector3(2.45, F + 1.45, 4.2),
    leftRailPts[0],
  ]);

  parent.add(stairGroup);
}

// Hollow Sculpted Oval Freestanding Soaking Tub in Primary Bath 31
// Exact: (17.008, 1.890) angled +30°, 1.880 x 0.763 m, rim 0.457 m
function buildSculptedOvalTub(parent: THREE.Object3D, mats: MaterialLibrary) {
  const tubGroup = new THREE.Group();
  tubGroup.position.set(17.008, LEVELS.UPPER, 1.89);
  tubGroup.rotation.y = THREE.MathUtils.degToRad(30);

  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.03),
    new THREE.Vector2(0.32, 0.03),
    new THREE.Vector2(0.45, 0.14),
    new THREE.Vector2(0.5, 0.34),
    new THREE.Vector2(0.5, 0.445),
    new THREE.Vector2(0.482, 0.457),
    new THREE.Vector2(0.456, 0.445),
    new THREE.Vector2(0.435, 0.28),
    new THREE.Vector2(0.32, 0.095),
    new THREE.Vector2(0.0, 0.088),
  ];
  const latheGeo = new THREE.LatheGeometry(pts, 48);
  const tubMesh = new THREE.Mesh(latheGeo, mats.tubPorcelain);
  tubMesh.scale.set(1.88, 1.0, 0.763);
  tubMesh.castShadow = true;
  tubMesh.receiveShadow = true;
  tubGroup.add(tubMesh);

  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.01, 16), mats.brushedBrass);
  drain.position.set(0, 0.092, 0);
  tubGroup.add(drain);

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

// 7 ft (2.13 m) Exterior Stainless/Teak Spiral Stair (14 rises)
function buildExteriorSpiralStair(parent: THREE.Object3D, x: number, z: number, mats: MaterialLibrary) {
  const g = new THREE.Group();
  g.position.set(x, LEVELS.MAIN, z);
  const totalH = LEVELS.UPPER - LEVELS.MAIN;
  const rises = 14;
  const stepH = totalH / rises;
  const radius = 1.06;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, totalH + 1.05, 16), mats.stainlessSteel);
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

    const bx = Math.cos(ang) * (radius - 0.05);
    const bz = Math.sin(ang) * (radius - 0.05);
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 8), mats.stainlessSteel);
    bal.position.set(bx, y + 0.5, bz);
    g.add(bal);
    railPts.push(new THREE.Vector3(bx, y + 1.0, bz));
  }
  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 36, 0.022, 8, false), mats.stainlessSteel);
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
  // 1. GROUND LEVEL (y = 0.0, +14.5 ft) — A002 Garage (5x D1 + 4x D2), Plinths, Garden & Beach Stairs
  // =========================================================================
  // Honed coral-stone undercroft / breakaway screen wall under Main Bays
  addBox(root, 20.0, F, 13.4, 9.0, F / 2, 0.2, mats.coralStone);
  for (const px of [-0.1, 6.096, 12.192, 18.29]) {
    addBox(root, 0.52, F, 0.52, px, F / 2, -10.35, mats.concrete);
  }

  // Garage (x: -22.411..-5.352, z: -0.177..6.092)
  const garW = 17.06;
  const garD = 6.27;
  const garCX = -13.88;
  const garCZ = 2.96;
  addBox(root, garW, G, garD, garCX, G / 2, garCZ, mats.coralStone);

  // EXACT A002 PERMIT LAYOUT: 5x D1 sectional garage doors (114" x 83" = 2.896 x 2.108 m)
  // 3 inland along z = 6.092 (+Z motor court) + 2 seaward along z = -0.177 (-Z)!
  for (const gx of [-19.8, -16.15, -12.5]) {
    buildGarageDoorD1(root, gx, 0, 6.1, 1, mats);
  }
  for (const gx of [-18.9, -15.1]) {
    buildGarageDoorD1(root, gx, 0, -0.19, -1, mats);
  }
  // 4x D2 pedestrian openings (36" x 80" = 0.914 x 2.032 m)
  buildSwingDoor(root, -9.2, 0, 6.1, 0.914, 2.032, 'x', mats, 0.0);
  buildSwingDoor(root, -6.8, 0, 6.1, 0.914, 2.032, 'x', mats, 0.0);
  buildSwingDoor(root, -11.4, 0, -0.19, 0.914, 2.032, 'x', mats, 0.0);
  buildSwingDoor(root, -5.36, 0, 2.4, 0.914, 2.032, 'z', mats, 0.0);

  // Coral-stone garden planter retaining walls flanking the Garden Stair (entry5.jpg & A009)
  addBox(root, 9.6, 1.05, 1.5, -8.1, 0.525, 10.6, mats.coralStone);
  addBox(root, 10.8, 1.05, 1.5, 4.9, 0.525, 10.6, mats.coralStone);

  // Garden Entry Stair (x = -1.97, z = 13.94 -> 9.10, 2.04 m wide, 15 rises)
  for (let i = 0; i < 15; i++) {
    const y = ((i + 1) / 15) * F;
    const z = 13.94 - (i / 14) * 4.84;
    addBox(root, 2.04, 0.16, 0.36, -1.97, y - 0.08, z, mats.coralStone);
  }
  addBox(root, 0.34, 1.45, 5.1, -3.15, 0.725, 11.5, mats.coralStone);
  addBox(root, 0.34, 1.45, 5.1, -0.78, 0.725, 11.5, mats.coralStone);
  // Arrival landing deck at top of Garden Stair
  addBox(root, 5.4, 0.24, 3.2, -1.1, F - 0.12, 7.65, mats.teakDeck);
  buildCableRailing(root, -3.75, 9.2, -3.05, 9.2, F, mats);
  buildCableRailing(root, -0.88, 9.2, 1.55, 9.2, F, mats);

  // Beach Stair (x = 18.10, z = -20.60 -> -15.80, 2.40 m wide, 15 rises)
  for (let i = 0; i < 15; i++) {
    const y = ((i + 1) / 15) * F;
    const z = -20.6 + (i / 14) * 4.8;
    addBox(root, 2.4, 0.12, 0.35, 18.1, y - 0.06, z, mats.teakDeck);
  }
  addBox(root, 3.2, 0.24, 5.2, 18.1, F - 0.12, -13.2, mats.teakDeck);

  // =========================================================================
  // 2. MAIN LEVEL (F = 2.4384 m, +22.5 ft) — A003 Ocean Bays, Lanai, Atrium, Study 26, Libraries
  // =========================================================================
  addBox(root, 18.8, 0.22, 12.3, 9.2, F - 0.11, 0.05, mats.interiorWood);
  // Study 26 (x = 0..4.55) & Library 20 (x = 4.55..8.30) inland extension floor (z = 6.1..9.35)
  addBox(root, 8.6, 0.22, 3.3, 4.2, F - 0.11, 7.75, mats.interiorWood);

  // Oceanfront Diagonal-Mitered Honey-Teak Lanai Deck (unified honey-teak planking & seamless transition!)
  addBox(root, 22.0, 0.22, 5.2, 8.9, F - 0.11, -8.7, mats.teakDeck);
  // Diagonal-mitered corner teak deck right where Joe & Nancy stood
  addBox(root, 6.2, 0.224, 5.2, -0.5, F - 0.108, -8.7, mats.teakDeckDiag);
  addBox(root, 14.8, 0.22, 4.2, 11.2, F - 0.11, -13.2, mats.teakDeck);
  // Clean cedar edge fascia
  addBox(root, 22.1, 0.28, 0.1, 8.9, F - 0.14, -11.32, mats.cedarTG);

  // Authentic horizontal stainless cable railings along ocean deck perimeter (A003/A009)
  buildCableRailing(root, 4.2, -15.25, 16.8, -15.25, F, mats);
  buildCableRailing(root, 18.6, -15.25, 18.6, -6.1, F, mats);

  // Structural Honed Coral-Stone Columns (exact 6.096 m bay grid)
  const mainCeilY = F + 3.05;
  for (const x of [0.0, 6.096, 12.192, 18.29]) {
    buildCoralColumn(root, x, F, mainCeilY, -6.096, 0.54, mats);
    buildCoralColumn(root, x, F, mainCeilY, 0.0, 0.54, mats);
    buildCoralColumn(root, x, F, mainCeilY, 6.096, 0.54, mats);
  }
  // Oceanfront board-formed concrete corner columns
  for (const cx of [-0.1, 6.096, 12.192, 18.29]) {
    addBox(root, 0.52, 3.08, 0.52, cx, F + 1.54, -10.35, mats.concrete);
  }

  // Deep Cantilevered Douglas-Fir Glulam Beams + Dark Steel Knife-Plate Connectors
  for (const x of [0.0, 6.096, 12.192, 18.29]) {
    addBox(root, 0.28, 0.46, 18.6, x, mainCeilY + 0.22, -2.5, mats.glulam);
    addBox(root, 0.34, 0.36, 0.34, x, mainCeilY + 0.05, -10.35, mats.darkSteel);
    addBox(root, 0.34, 0.36, 0.34, x, mainCeilY + 0.05, -6.096, mats.darkSteel);
  }
  addBox(root, 20.4, 0.42, 0.28, 9.1, mainCeilY + 0.2, -10.35, mats.glulam);
  addBox(root, 19.6, 0.38, 0.26, 9.1, mainCeilY + 0.18, -6.096, mats.glulam);

  // Tongue-and-groove cedar lanai soffit & recessed LED downlights
  addBox(root, 21.6, 0.14, 6.2, 9.0, mainCeilY + 0.44, -8.8, mats.cedarTG);
  for (let x = 0.8; x <= 17.6; x += 3.0) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 12), mats.coveGlow);
    lamp.position.set(x, mainCeilY + 0.36, -8.8);
    root.add(lamp);
  }

  // Main Ocean Bay Pocketing Sliding-Glass Walls (z = -6.096) WITH recessed pockets & clerestory transoms!
  buildSlidingDoor(root, sliders, 3.048, F, -6.096, 5.15, 2.45, 3, 'x', -1, mats, true, 0.52);
  buildSlidingDoor(root, sliders, 9.144, F, -6.096, 5.15, 2.45, 3, 'x', 1, mats, true, 0.52);
  buildSlidingDoor(root, sliders, 15.24, F, -6.096, 5.15, 2.45, 3, 'x', 1, mats, true, 0.52);

  // Library 21 East Wall (x = 18.42, z = 0..6.096) with framed Hawaiian jalousie louver windows!
  addBox(root, 0.32, 0.92, 6.2, 18.42, F + 0.46, 3.0, mats.coralStone);
  addBox(root, 0.32, 0.58, 6.2, 18.42, F + 2.76, 3.0, mats.coralStone);
  buildWindowUnit(root, 18.42, F + 0.92, 1.85, 2.2, 1.55, 'z', 2, mats, true);
  buildWindowUnit(root, 18.42, F + 0.92, 4.35, 2.2, 1.55, 'z', 2, mats, true);

  // Kitchen 18 / Library 21 Inland South Wall (z = 6.18, x = 8.4..18.4) with framed jalousie windows
  addBox(root, 10.2, 0.95, 0.32, 13.4, F + 0.475, 6.18, mats.coralStone);
  addBox(root, 10.2, 0.65, 0.32, 13.4, F + 2.725, 6.18, mats.coralStone);
  addBox(root, 4.6, 1.45, 0.32, 11.4, F + 1.675, 6.18, mats.coralStone); // solid behind kitchen backsplash
  buildWindowUnit(root, 15.9, F + 0.95, 6.18, 3.2, 1.45, 'x', 3, mats, true);

  // Study 26 (x = 0..4.55 beyond z = 6.096) & Library 20 (x = 4.55..8.30)
  // Exact D10 (72" = 1.829 m pair) + W4 sidelights (40.5" x 90" = 1.029 x 2.286 m) on south wall!
  addBox(root, 0.28, 3.05, 3.2, -0.1, F + 1.525, 7.7, mats.coralStone);
  addBox(root, 0.24, 3.05, 3.2, 4.55, F + 1.525, 7.7, mats.plasterWhite); // partition between Study 26 & Library 20
  addBox(root, 0.28, 3.05, 3.2, 8.32, F + 1.525, 7.7, mats.coralStone);
  // Study 26 south wall with D10 double door + twin W4 sidelights
  addBox(root, 4.65, 0.65, 0.28, 2.25, F + 2.72, 9.25, mats.coralStone);
  buildWindowUnit(root, 0.65, F + 0.12, 9.25, 1.029, 2.286, 'x', 1, mats, false); // W4 left
  buildSwingDoor(root, 2.25, F, 9.25, 1.829, 2.38, 'x', mats, 0.0);               // D10 72" pair
  buildWindowUnit(root, 3.85, F + 0.12, 9.25, 1.029, 2.286, 'x', 1, mats, false); // W4 right
  // Library 20 south wall with framed window
  addBox(root, 3.8, 0.9, 0.28, 6.45, F + 0.45, 9.25, mats.coralStone);
  addBox(root, 3.8, 0.65, 0.28, 6.45, F + 2.72, 9.25, mats.coralStone);
  buildWindowUnit(root, 6.45, F + 0.9, 9.25, 3.1, 1.5, 'x', 3, mats, false);

  // Atrium Coral-Stone Feature Wall on west side of Y-stair (with W25 west window)
  addBox(root, 0.36, 3.05, 5.6, -0.15, F + 1.525, 2.8, mats.coralStone);

  // Grand Center-Pivot Glass-and-Koa Entry Door + Three Stacked W7/W26 Window Bays at z = 6.096 (Atrium)
  const entryX = 0.85;
  addBox(root, 0.09, 2.85, 0.18, entryX - 0.78, F + 1.425, 6.096, mats.cedarTG);
  addBox(root, 0.09, 2.85, 0.18, entryX + 0.78, F + 1.425, 6.096, mats.cedarTG);
  addBox(root, 1.65, 0.1, 0.18, entryX, F + 2.85, 6.096, mats.cedarTG);
  // Center-pivot door leaf with vertical architectural glass lite (matches stair_entry_door_glass.jpg!)
  addBox(root, 1.32, 2.74, 0.085, entryX, F + 1.37, 6.096, mats.curlyKoa);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.25, 0.095), mats.architecturalGlass);
  doorGlass.position.set(entryX - 0.2, F + 1.38, 6.096);
  root.add(doorGlass);
  addBox(root, 0.035, 1.15, 0.16, entryX + 0.44, F + 1.18, 6.096, mats.brushedBrass);

  // Three stacked W7/W26 window bays at z = 6.096 (x = 2.2..6.0) with true cedar mullions
  for (let tier = 0; tier < 3; tier++) {
    const wySill = F + 0.18 + tier * 1.92;
    buildWindowUnit(root, 4.1, wySill, 6.096, 3.65, 1.72, 'x', 3, mats, false);
  }

  // Vaulted Cathedral Ceiling & Radiating Cedar Rafters over Y-Stair Atrium
  const atriumCeilY = U + 2.85;
  for (let i = 0; i < 6; i++) {
    const rx = 0.5 + i * 1.12;
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 6.4), mats.glulam);
    rafter.position.set(rx, atriumCeilY - 0.18, 2.9);
    rafter.castShadow = true;
    root.add(rafter);
  }

  // Floating Backlit Cedar Ceiling Coffers above Kitchen 18
  addBox(root, 10.6, 0.18, 6.4, 13.0, F + 2.98, 2.8, mats.plasterWhite);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const cx = 9.0 + col * 2.15;
      const cz = 1.65 + row * 1.95;
      addBox(root, 1.65, 0.04, 1.38, cx, F + 2.87, cz, mats.coveGlow, false, false);
      addBox(root, 1.55, 0.16, 1.28, cx, F + 2.78, cz, mats.cedarTG);
    }
  }

  // Sculpted Y-Staircase (Stair 23)
  buildYStaircase(root, mats);

  // =========================================================================
  // 3. GUEST WING (G = 2.7432 m, +23.5 ft) — Exact Rooms 14, 15, Guest 16, Hall 17, D24, D23, D18, D16, W12
  // =========================================================================
  // Seamless two 152.4 mm transition steps + coral-stone riser wall between Main (F) and Guest Wing (G)
  addBox(root, 0.28, G + 0.05, 8.2, -2.18, G / 2, -4.0, mats.coralStone); // clean transition skirt wall (no floating deck!)
  addBox(root, 0.34, 0.1524, 2.6, -1.75, F + 0.076, 3.3, mats.interiorWood);
  addBox(root, 0.34, 0.1524, 2.6, -2.09, F + 0.228, 3.3, mats.interiorWood);
  // Exterior deck step transition from Guest Deck (G) down to Main Lanai (F)
  addBox(root, 0.34, 0.1524, 4.2, -2.02, F + 0.076, -6.0, mats.teakDeck);
  addBox(root, 0.34, 0.1524, 4.2, -2.36, F + 0.228, -6.0, mats.teakDeck);

  // Guest Wing Floor (x = -22.4..-2.1, z = -3.75..6.1)
  addBox(root, 20.3, 0.24, 9.9, -12.25, G - 0.12, 1.18, mats.interiorWood);
  // Guest Wing Oceanfront & Entry Teak Decks (unified honey teak + coral-stone support piers)
  addBox(root, 20.2, 0.22, 4.4, -12.4, G - 0.11, -5.95, mats.teakDeck);
  addBox(root, 20.25, 0.28, 0.1, -12.4, G - 0.14, -8.15, mats.cedarTG);
  for (const gx of [-21.5, -15.5, -9.5, -3.5]) {
    addBox(root, 0.44, G, 0.44, gx, G / 2, -7.8, mats.coralStone);
  }
  addBox(root, 20.4, 0.22, 2.6, -12.3, G - 0.11, 7.35, mats.teakDeck);
  // Authentic cable railings along Guest Wing oceanfront and inland entry decks (A003/A009)
  buildCableRailing(root, -22.4, -8.1, -2.4, -8.1, G, mats);
  buildCableRailing(root, -22.4, 8.6, -3.8, 8.6, G, mats);
  buildCableRailing(root, -22.4, -8.1, -22.4, 8.6, G, mats);

  // Guest Wing Exterior Walls with EXACT W12 windows (6 south + 1 west) and W13 beside Room 14!
  // South wall (z = 6.08) — lower sill + upper header + 6x W12 windows in Guest 16 / south side
  addBox(root, 20.3, 0.92, 0.28, -12.25, G + 0.46, 6.08, mats.cedarTG);
  addBox(root, 20.3, 0.58, 0.28, -12.25, G + 2.66, 6.08, mats.cedarTG);
  for (let i = 0; i < 6; i++) {
    buildWindowUnit(root, -19.8 + i * 1.48, G + 0.92, 6.08, 1.18, 1.45, 'x', 1, mats, false); // 6x W12 south
  }
  buildWindowUnit(root, -9.2, G + 0.92, 6.08, 2.2, 1.45, 'x', 2, mats, true);
  buildWindowUnit(root, -5.2, G + 0.92, 6.08, 2.2, 1.45, 'x', 2, mats, true);

  // West exterior wall (x = -22.35) with 1x W12 west window
  addBox(root, 0.28, 0.92, 9.8, -22.35, G + 0.46, 1.18, mats.cedarTG);
  addBox(root, 0.28, 0.58, 9.8, -22.35, G + 2.66, 1.18, mats.cedarTG);
  addBox(root, 0.28, 1.45, 5.4, -22.35, G + 1.65, -0.9, mats.cedarTG);
  buildWindowUnit(root, -22.35, G + 0.92, 3.6, 1.45, 1.45, 'z', 2, mats, false); // W12 west

  // EXACT Guest Wing Interior Partitions: Hall 17 (z = 2.719..3.934, 1.215 m wide), Rooms 14 (3.574 m) & 15 (3.554 m), Baths 4 & 5, Guest 16!
  addBox(root, 10.6, 2.95, 0.16, -7.8, G + 1.475, 2.719, mats.plasterWhite);   // Hall 17 north face
  addBox(root, 10.6, 2.95, 0.16, -7.8, G + 1.475, 3.934, mats.plasterWhite);   // Hall 17 south face
  addBox(root, 0.16, 2.95, 6.45, -12.6, G + 1.475, -0.5, mats.plasterWhite);   // Room 14 west wall (with W13)
  addBox(root, 0.16, 2.95, 6.45, -8.9, G + 1.475, -0.5, mats.plasterWhite);    // Partition between Room 14 & Room 15
  addBox(root, 0.16, 2.95, 6.45, -5.2, G + 1.475, -0.5, mats.plasterWhite);    // Room 15 east wall
  addBox(root, 7.2, 2.95, 0.16, -8.9, G + 1.475, 0.85, mats.plasterWhite);     // Bath 4 & Bath 5 north wall
  // Exact Guest swing doors: D18 & Bath D16
  buildSwingDoor(root, -11.922, G, 2.649, 0.914, 2.13, 'x', mats, 0.25); // D18 Room 14
  buildSwingDoor(root, -5.871, G, 2.649, 0.914, 2.13, 'x', mats, 0.25);  // D18 Room 15
  buildSwingDoor(root, -9.912, G, 4.004, 0.914, 2.13, 'x', mats, -0.2);  // D18 south
  buildSwingDoor(root, -6.129, G, 4.004, 0.914, 2.13, 'x', mats, -0.2);  // D18 Laundry
  buildSwingDoor(root, -11.244, G, 1.335, 0.813, 2.13, 'x', mats, 0.15); // D16 Bath 4
  buildSwingDoor(root, -6.544, G, 1.335, 0.813, 2.13, 'x', mats, 0.15);  // D16 Bath 5

  // Exact Recessed D23 Slider at (-14.291, 2.692) into Guest 16
  buildSlidingDoor(root, sliders, -14.291, G, 2.692, 3.2, 2.184, 3, 'z', 1, mats, false);
  // Exact D24 Ocean Sliders (142" x 86" = 3.607 x 2.184 m) at x = -10.747 and -7.043 on z = -3.755
  buildSlidingDoor(root, sliders, -10.747, G, -3.755, 3.607, 2.184, 4, 'x', -1, mats, false, 0.48);
  buildSlidingDoor(root, sliders, -7.043, G, -3.755, 3.607, 2.184, 4, 'x', 1, mats, false, 0.48);

  // Guest Wing interior ceiling
  addBox(root, 20.6, 0.18, 10.4, -12.3, G + 2.96, 1.15, mats.cedarTG);

  // =========================================================================
  // 4. SECOND LEVEL (U = 5.6388 m, +33.0 ft) — A004 Gallery, Study 32, Master 33, Bath 31 (Exact D27!)
  // =========================================================================
  addBox(root, 12.6, 0.24, 12.4, 12.4, U - 0.12, 0.0, mats.interiorWood);
  // Oceanfront balcony for Study 32 & Master Bedroom 33
  addBox(root, 12.6, 0.22, 3.0, 12.4, U - 0.11, -7.6, mats.teakDeck);
  buildCableRailing(root, 6.2, -9.05, 18.6, -9.05, U, mats);
  buildCableRailing(root, 6.2, -9.05, 6.2, -6.1, U, mats);

  // Gallery glass railing overlooking the 6.096 m Y-Staircase Void
  buildGlassRailing(root, 6.18, 0.0, 6.18, 3.35, U, mats);
  buildGlassRailing(root, 6.18, 4.95, 6.18, 6.05, U, mats);

  const upperCeilY = U + 2.95;
  for (const x of [6.096, 12.192, 18.29]) {
    buildCoralColumn(root, x, U, upperCeilY, -6.096, 0.48, mats);
    buildCoralColumn(root, x, U, upperCeilY, 6.096, 0.48, mats);
  }
  // Primary Suite & Study 32 Oceanfront Pocketing Sliding-Glass Walls
  buildSlidingDoor(root, sliders, 9.15, U, -6.096, 5.2, 2.35, 3, 'x', -1, mats, true, 0.45);
  buildSlidingDoor(root, sliders, 15.2, U, -6.096, 5.2, 2.35, 3, 'x', 1, mats, true, 0.45);

  // Upper South Inland Wall (z = 6.12) with W23 4-light window group in WIC/Laundry 34!
  addBox(root, 12.6, 0.95, 0.28, 12.4, U + 0.475, 6.12, mats.coralStone);
  addBox(root, 12.6, 0.62, 0.28, 12.4, U + 2.64, 6.12, mats.coralStone);
  addBox(root, 3.2, 1.45, 0.28, 17.2, U + 1.675, 6.12, mats.coralStone); // solid behind Bath 31 backlit mirrors
  buildWindowUnit(root, 11.4, U + 0.95, 6.12, 4.4, 1.45, 'x', 4, mats, false); // W23 4-light group in Room 34

  // Dividing wall between Primary Suite 33 & Primary Bath 31 (wide unobstructed opening at z = 0..1.45!)
  addBox(root, 0.22, 2.95, 4.45, 15.85, U + 1.475, 3.92, mats.plasterWhite);
  addBox(root, 0.22, 2.95, 5.8, 15.85, U + 1.475, -3.2, mats.plasterWhite);

  // EXACT A004 PRIMARY BATH 31 EAST WALL (x = 17.961):
  // 3-Leaf Slider D27 (186" x 88" = 4.724 x 2.235 m) centered at (17.961, 3.6562) running along Z!
  // Opening onto a protected exterior tropical planter strip (x = 18.0..19.3)!
  buildSlidingDoor(root, sliders, 17.961, U, 3.6562, 4.724, 2.235, 3, 'z', -1, mats, false, 0.48);
  // Exterior tropical planter ledge outside D27 (matches A004 "PLANTER" right outside Bath 31!)
  addBox(root, 1.35, 0.35, 6.2, 18.7, U - 0.05, 3.0, mats.coralStone);
  buildCableRailing(root, 19.32, 0.0, 19.32, 6.0, U, mats);

  // W18 Window at x = 18.241 (east of Primary Bedroom 33 / north of Bath 31)
  addBox(root, 0.28, 0.92, 5.8, 18.241, U + 0.46, -2.9, mats.coralStone);
  addBox(root, 0.28, 0.58, 5.8, 18.241, U + 2.66, -2.9, mats.coralStone);
  buildWindowUnit(root, 18.241, U + 0.92, -3.1, 2.6, 1.45, 'z', 2, mats, false); // W18

  // Primary Bath 31: Hollow Sculpted Oval Freestanding Soaking Tub at (17.008, 1.890) angled +30°
  buildSculptedOvalTub(root, mats);

  // Primary Bath 31: Recessed Dual Curly-Koa Vanities along inland coral-stone wall (z = 5.62)
  // Unobstructed circulation corridor from (15.92, 0.31) right past the tub!
  addBox(root, 2.15, 0.84, 0.62, 16.95, U + 0.42, 5.62, mats.curlyKoa);
  addBox(root, 2.2, 0.05, 0.66, 16.95, U + 0.865, 5.62, mats.quartzite);
  for (const vx of [16.45, 17.45]) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.15, 0.08, 24), mats.tubPorcelain);
    basin.scale.set(1.12, 1, 0.85);
    basin.position.set(vx, U + 0.88, 5.58);
    root.add(basin);
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.22, 10), mats.brushedBrass);
    faucet.position.set(vx, U + 0.99, 5.84);
    root.add(faucet);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.02, 0.14), mats.brushedBrass);
    spout.position.set(vx, U + 1.09, 5.77);
    root.add(spout);
    const backGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.02, 32).rotateX(Math.PI / 2), mats.coveGlow);
    backGlow.scale.set(1, 1.38, 1);
    backGlow.position.set(vx, U + 1.65, 5.95);
    root.add(backGlow);
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 32).rotateX(Math.PI / 2), mats.mirrorGlass);
    mirror.scale.set(1, 1.36, 1);
    mirror.position.set(vx, U + 1.65, 5.93);
    root.add(mirror);
  }

  // Primary Bath 31: Clean Frameless Glass Walk-In Rain Shower (north alcove x = 16.0..17.85, z = -1.55..-0.05)
  addBox(root, 1.85, 0.04, 1.5, 16.92, U + 0.02, -0.8, mats.coralStone);
  const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.38, 0.018), mats.balustradeGlass);
  showerGlass.position.set(16.72, U + 1.2, -0.04);
  root.add(showerGlass);
  // Subtle stainless glass clamps (NO bulky black frame!)
  for (const cy of [0.35, 2.05]) {
    addBox(root, 0.05, 0.06, 0.05, 15.98, U + cy, -0.04, mats.stainlessSteel, false, false);
  }
  const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 20), mats.brushedBrass);
  rainHead.position.set(16.95, U + 2.58, -0.8);
  root.add(rainHead);

  // Full-Height Cedar Bookcase near x = 8.466 on Second Level
  addBox(root, 0.42, 2.85, 3.6, 8.466, U + 1.425, 4.1, mats.cedarTG);

  // 7 ft Exterior Spiral Stair (14 rises)
  buildExteriorSpiralStair(root, 19.65, -4.5, mats);

  // =========================================================================
  // 5. MULTI-TIERED HAWAIIAN HIPPED ROOFS (A005 / A009 / Steve_1.jpeg)
  // =========================================================================
  buildHippedRoof(root, -12.3, G + 3.05, 1.1, 22.8, 13.8, 2.45, mats.copperRoof, mats.cedarTG, mats.bronzeMetal);
  buildHippedRoof(root, 3.0, mainCeilY + 0.55, -6.4, 14.5, 11.4, 2.05, mats.copperRoof, mats.cedarTG, mats.bronzeMetal);
  buildHippedRoof(root, 13.0, mainCeilY + 0.55, -8.8, 14.2, 6.8, 1.65, mats.copperRoof, mats.cedarTG, mats.bronzeMetal);
  buildHippedRoof(root, 4.2, mainCeilY + 0.55, 8.1, 10.6, 4.8, 1.35, mats.copperRoof, mats.cedarTG, mats.bronzeMetal);

  // Upper Pavilion Dark Architectural Slate Hipped Roofs
  buildHippedRoof(root, 12.6, upperCeilY + 0.2, 0.0, 16.2, 15.6, 3.15, mats.slateRoof, mats.cedarTG, mats.bronzeMetal);

  // Glazed Clerestory Skylight Collar + Dark Slate Pavilion Roof over Y-Staircase Atrium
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

  let targetOpen = 1.0;
  let currentOpen = 1.0;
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
