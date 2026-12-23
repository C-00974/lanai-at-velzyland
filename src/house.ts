import * as THREE from 'three';
import { LEVELS } from './constants';
import type { MaterialLibrary } from './textures';

export interface SliderPanel {
  mesh: THREE.Object3D;
  closedPos: THREE.Vector3;
  openPos: THREE.Vector3;
  leafIndex: number;
  totalLeaves: number;
  openDir: 1 | -1;
}

export interface HouseSystem {
  setSlidersOpen: (open: boolean, immediate?: boolean) => void;
  getSlidersOpen: () => boolean;
  update: (dt: number) => void;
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
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

// =========================================================================
// ARCHITECTURAL STRUCTURAL & CRAFT HELPERS (Permit Set A002–A028)
// =========================================================================

// Dark-steel knife-plate connector with bearing plate and hex-bolt bosses (A013/A014)
function buildKnifePlateJoint(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  mats: MaterialLibrary
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  // Chamfered dark-bronze architectural bearing seat plate + lower collar seated flush on pier cap (A013/A014)
  addBox(g, 0.48, 0.028, 0.48, 0, -0.022, 0, mats.bronzeMetal);
  addBox(g, 0.42, 0.018, 0.42, 0, -0.044, 0, mats.darkSteel, false, false);
  // Core U-saddle wrapping glulam beam web
  addBox(g, 0.325, 0.38, 0.38, 0, 0.18, 0, mats.bronzeMetal);
  // Side architectural steel knife-plates + tapered gusset shoulders + 3x2 hex bolts w/ washer rings (E/W faces)
  const boltGeoX = new THREE.CylinderGeometry(0.013, 0.013, 0.026, 6);
  boltGeoX.rotateZ(Math.PI / 2);
  const washerGeoX = new THREE.CylinderGeometry(0.021, 0.021, 0.008, 10);
  washerGeoX.rotateZ(Math.PI / 2);
  for (const sx of [-0.168, 0.168]) {
    addBox(g, 0.024, 0.35, 0.48, sx, 0.18, 0, mats.bronzeMetal, false, false);
    // Lower horizontal flange stiffener rib
    addBox(g, 0.044, 0.024, 0.48, sx + Math.sign(sx) * 0.01, 0.012, 0, mats.bronzeMetal, false, false);
    for (const bz of [-0.155, 0, 0.155]) {
      for (const by of [0.095, 0.265]) {
        const washer = new THREE.Mesh(washerGeoX, mats.darkSteel);
        washer.position.set(sx + Math.sign(sx) * 0.013, by, bz);
        g.add(washer);
        const bolt = new THREE.Mesh(boltGeoX, mats.brushedBrass);
        bolt.position.set(sx + Math.sign(sx) * 0.020, by, bz);
        g.add(bolt);
      }
    }
  }
  // North/South face shear tabs + 2x2 hex bolts for cross-beam saddle continuity
  const boltGeoZ = new THREE.CylinderGeometry(0.012, 0.012, 0.024, 6);
  boltGeoZ.rotateX(Math.PI / 2);
  for (const sz of [-0.195, 0.195]) {
    addBox(g, 0.34, 0.32, 0.018, 0, 0.175, sz, mats.bronzeMetal, false, false);
    for (const bx of [-0.095, 0.095]) {
      for (const by of [0.10, 0.25]) {
        const bolt = new THREE.Mesh(boltGeoZ, mats.brushedBrass);
        bolt.position.set(bx, by, sz + Math.sign(sz) * 0.014);
        g.add(bolt);
      }
    }
  }
  parent.add(g);
}

// Trimless architectural dark-bronze recessed soffit downlight baffle w/ deep stepped matte-black cone & warm 2700K glass core
const _baffleMat = new THREE.MeshStandardMaterial({ color: 0x161718, roughness: 0.88, metalness: 0.15 });
function addSoffitDownlight(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  mats: MaterialLibrary
) {
  // Flush trimless dark-bronze shadow collar
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.082, 0.016, 18), mats.bronzeMetal);
  bezel.position.set(x, y + 0.002, z);
  parent.add(bezel);
  // Deep recessed matte-black anti-glare baffle throat
  const baffle = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.022, 18), _baffleMat);
  baffle.position.set(x, y - 0.004, z);
  parent.add(baffle);
  // Recessed warm 2700K frosted glass LED core tucked inside the baffle
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.008, 16), mats.coveGlow);
  lens.position.set(x, y - 0.012, z);
  parent.add(lens);
}

// Authentic 2:12 Hawaiian Hipped Roof with 16 oz Copper Ridge/Hip Caps,
// 5" Half-Round Copper Gutters, Copper Downspouts w/ Bronze Stand-Off Brackets,
// and Recessed Warm Cedar T&G Soffit Downlight Housings (A005 / A009 / A010)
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
  fasciaMat: THREE.Material,
  mats: MaterialLibrary,
  downspoutDrop = 0
) {
  const hw = w / 2;
  const hd = d / 2;
  const ridgeLenX = Math.max(0.24, w - d * 0.86);
  const ridgeLenZ = Math.max(0.24, d - w * 0.86);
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
    uvs[i * 2] = (pos.getX(i) + hw) * 0.28;
    uvs[i * 2 + 1] = (pos.getZ(i) + hd) * 0.28;
  }
  nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const group = new THREE.Group();
  group.position.set(cx, yEave, cz);

  const roofMesh = new THREE.Mesh(nonIndexed, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Cedar tongue-and-groove soffit underside
  const soffit = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.15, d - 0.08), soffitMat);
  soffit.position.y = -0.075;
  soffit.receiveShadow = true;
  group.add(soffit);

  // Crisp Western Red Cedar + 16 oz Copper drip-edge fascia trim
  const fH = 0.24;
  const fT = 0.07;
  addBox(group, w + 0.08, fH, fT, 0, -0.05, -hd, fasciaMat);
  addBox(group, w + 0.08, fH, fT, 0, -0.05, hd, fasciaMat);
  addBox(group, fT, fH, d + 0.08, -hw, -0.05, 0, fasciaMat);
  addBox(group, fT, fH, d + 0.08, hw, -0.05, 0, fasciaMat);
  // Crisp dark-bronze standing-seam drip-edge flashing along eave perimeter
  addBox(group, w + 0.16, 0.036, 0.09, 0, 0.075, -hd - 0.01, mats.bronzeMetal, false, false);
  addBox(group, w + 0.16, 0.036, 0.09, 0, 0.075, hd + 0.01, mats.bronzeMetal, false, false);
  addBox(group, 0.09, 0.036, d + 0.16, -hw - 0.01, 0.075, 0, mats.bronzeMetal, false, false);
  addBox(group, 0.09, 0.036, d + 0.16, hw + 0.01, 0.075, 0, mats.bronzeMetal, false, false);

  // Permit A014 Detail 1: Stepped Western Red Cedar sub-fascia + dark-bronze continuous soffit vent strip
  addBox(group, w - 0.04, 0.09, 0.055, 0, -0.155, -hd + 0.055, mats.glulam, false, true);
  addBox(group, w - 0.04, 0.09, 0.055, 0, -0.155, hd - 0.055, mats.glulam, false, true);
  addBox(group, 0.055, 0.09, d - 0.04, -hw + 0.055, -0.155, 0, mats.glulam, false, true);
  addBox(group, 0.055, 0.09, d - 0.04, hw - 0.055, -0.155, 0, mats.glulam, false, true);
  // Bronze soffit vent screen strip tucked cleanly beneath cedar T&G soffit
  const ventInset = 0.28;
  addBox(group, Math.max(0.4, w - ventInset * 2), 0.014, 0.055, 0, -0.156, -hd + ventInset, mats.darkSteel, false, false);
  addBox(group, Math.max(0.4, w - ventInset * 2), 0.014, 0.055, 0, -0.156, hd - ventInset, mats.darkSteel, false, false);
  addBox(group, 0.055, 0.014, Math.max(0.4, d - ventInset * 2), -hw + ventInset, -0.156, 0, mats.darkSteel, false, false);
  addBox(group, 0.055, 0.014, Math.max(0.4, d - ventInset * 2), hw - ventInset, -0.156, 0, mats.darkSteel, false, false);

  // Permit A014 Exposed Tapered Cedar/Glulam Eave Rafter Tails (2x6 architectural outlookers @ 0.84 m O.C.)
  const tailLen = 0.54;
  const tailShape = new THREE.Shape();
  // Profile in local YZ (length along +X in shape space, depth along +Y, tapered upward at outer eave tip)
  tailShape.moveTo(0, 0);
  tailShape.lineTo(tailLen, 0);
  tailShape.lineTo(tailLen, -0.065);
  tailShape.lineTo(tailLen * 0.58, -0.125);
  tailShape.lineTo(0, -0.125);
  tailShape.closePath();
  const tailGeoBase = new THREE.ExtrudeGeometry(tailShape, { depth: 0.062, bevelEnabled: false });
  tailGeoBase.translate(0, 0, -0.031); // center thickness around local Z=0

  const tailMatrices: THREE.Matrix4[] = [];
  const tDummy = new THREE.Object3D();
  const tailSpacing = 0.84;
  const tailMargin = 0.68;
  // North (-Z, pointing toward -Z) & South (+Z, pointing toward +Z) eaves
  for (let tx = -hw + tailMargin; tx <= hw - tailMargin + 0.01; tx += tailSpacing) {
    // North eave (-Z): rotate +PI/2 around Y so local +X points toward -Z
    tDummy.position.set(tx, -0.148, -hd + 0.09 + tailLen);
    tDummy.rotation.set(0, Math.PI / 2, 0);
    tDummy.updateMatrix();
    tailMatrices.push(tDummy.matrix.clone());
    // South eave (+Z): rotate -PI/2 around Y so local +X points toward +Z
    tDummy.position.set(tx, -0.148, hd - 0.09 - tailLen);
    tDummy.rotation.set(0, -Math.PI / 2, 0);
    tDummy.updateMatrix();
    tailMatrices.push(tDummy.matrix.clone());
  }
  // West (-X, pointing toward -X) & East (+X, pointing toward +X) eaves
  for (let tz = -hd + tailMargin; tz <= hd - tailMargin + 0.01; tz += tailSpacing) {
    // West eave (-X): rotate PI around Y so local +X points toward -X
    tDummy.position.set(-hw + 0.09 + tailLen, -0.148, tz);
    tDummy.rotation.set(0, Math.PI, 0);
    tDummy.updateMatrix();
    tailMatrices.push(tDummy.matrix.clone());
    // East eave (+X): local +X points toward +X
    tDummy.position.set(hw - 0.09 - tailLen, -0.148, tz);
    tDummy.rotation.set(0, 0, 0);
    tDummy.updateMatrix();
    tailMatrices.push(tDummy.matrix.clone());
  }
  if (tailMatrices.length > 0) {
    const tailInst = new THREE.InstancedMesh(tailGeoBase, mats.glulam, tailMatrices.length);
    for (let i = 0; i < tailMatrices.length; i++) tailInst.setMatrixAt(i, tailMatrices[i]);
    tailInst.instanceMatrix.needsUpdate = true;
    tailInst.castShadow = true;
    tailInst.receiveShadow = true;
    group.add(tailInst);
    // Round 36 (A014 Detail 1): Exposed glulam eave ledger trim backing the tapered rafter tails
    const ledgerOff = 0.09 + tailLen + 0.045;
    if (d > ledgerOff * 2 + 0.4) {
      addBox(group, Math.max(0.4, w - 0.18), 0.095, 0.075, 0, -0.195, -hd + ledgerOff, mats.glulam, false, true);
      addBox(group, Math.max(0.4, w - 0.18), 0.095, 0.075, 0, -0.195, hd - ledgerOff, mats.glulam, false, true);
    }
    if (w > ledgerOff * 2 + 0.4) {
      addBox(group, 0.075, 0.095, Math.max(0.4, d - 0.18), -hw + ledgerOff, -0.195, 0, mats.glulam, false, true);
      addBox(group, 0.075, 0.095, Math.max(0.4, d - 0.18), hw - ledgerOff, -0.195, 0, mats.glulam, false, true);
    }
  }

  // Architectural 16 oz Patinated-Copper Stepped Ridge & 4 Hip Cap Flashings (A005, proud of ribs with zero z-fighting)
  const addCap = (a: THREE.Vector3, b: THREE.Vector3, r = 0.068, isRidge = false) => {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 0.05) return;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const yOff = isRidge ? 0.056 : 0.046;
    const capGroup = new THREE.Group();
    capGroup.position.copy(mid);
    capGroup.position.y += yOff;
    capGroup.lookAt(b.clone().add(new THREE.Vector3(0, yOff, 0)));
    // Lower patinated-copper hemmed apron flashing skirting over the standing-seam rib ends
    const apron = new THREE.Mesh(new THREE.BoxGeometry(r * 2.85, r * 0.42, len + 0.04), mats.copperSeamRib);
    apron.position.y = -r * 0.22;
    apron.castShadow = true;
    apron.receiveShadow = true;
    capGroup.add(apron);
    // Raised crisp architectural standing-seam crest cap catching sunlit highlights
    const crest = new THREE.Mesh(new THREE.BoxGeometry(r * 1.65, r * 0.72, len + 0.02), mats.copperRoof);
    crest.position.y = r * 0.14;
    crest.castShadow = true;
    capGroup.add(crest);
    // Round 36 (A005): Crisp 16 oz patinated-copper rolled crest bead & hemmed side flashing beads
    const patCopperCapMat = new THREE.MeshStandardMaterial({ color: 0x5d7a6c, roughness: 0.34, metalness: 0.76 });
    const seam = new THREE.Mesh(new THREE.BoxGeometry(r * 0.36, r * 0.34, len + 0.025), patCopperCapMat);
    seam.position.y = r * 0.56;
    capGroup.add(seam);
    for (const side of [-1, 1]) {
      const sideBead = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, len + 0.03), patCopperCapMat);
      sideBead.position.set(side * r * 1.44, -r * 0.34, 0);
      capGroup.add(sideBead);
    }
    group.add(capGroup);
  };
  const c0 = new THREE.Vector3(-hw, 0, -hd);
  const c1 = new THREE.Vector3(hw, 0, -hd);
  const c2 = new THREE.Vector3(hw, 0, hd);
  const c3 = new THREE.Vector3(-hw, 0, hd);
  const r0 = new THREE.Vector3(-hrX, ridgeH, -hrZ);
  const r1 = new THREE.Vector3(hrX, ridgeH, -hrZ);
  const r2 = new THREE.Vector3(hrX, ridgeH, hrZ);
  const r3 = new THREE.Vector3(-hrX, ridgeH, hrZ);
  addCap(c0, r0, 0.068, false);
  addCap(c1, r1, 0.068, false);
  addCap(c2, r2, 0.068, false);
  addCap(c3, r3, 0.068, false);
  if (w >= d) {
    addCap(new THREE.Vector3(-hrX - 0.03, ridgeH, 0), new THREE.Vector3(hrX + 0.03, ridgeH, 0), 0.082, true);
  } else {
    addCap(new THREE.Vector3(0, ridgeH, -hrZ - 0.03), new THREE.Vector3(0, ridgeH, hrZ + 0.03), 0.082, true);
  }
  // Mitered patinated-copper hip-to-ridge saddle finials & corner hip end-caps
  const ridgeEnds = w >= d
    ? [new THREE.Vector3(-hrX, ridgeH + 0.072, 0), new THREE.Vector3(hrX, ridgeH + 0.072, 0)]
    : [new THREE.Vector3(0, ridgeH + 0.072, -hrZ), new THREE.Vector3(0, ridgeH + 0.072, hrZ)];
  for (const re of ridgeEnds) {
    const finial = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.095, 0.24), mats.copperSeamRib);
    finial.position.copy(re);
    finial.rotation.y = Math.PI / 4;
    group.add(finial);
  }
  for (const corner of [c0, c1, c2, c3]) {
    const endCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.16), mats.bronzeMetal);
    endCap.position.set(corner.x * 0.992, 0.045, corner.z * 0.992);
    endCap.rotation.y = Math.PI / 4;
    group.add(endCap);
  }

  // Physical 3D standing-seam copper roof ribs (19" / 0.48 m architectural module, proud of slope to prevent z-fighting)
  const ribData: { mid: THREE.Vector3; target: THREE.Vector3; len: number }[] = [];
  const ribSpacing = 0.48;
  const pushRib = (a: THREE.Vector3, b: THREE.Vector3, norm: THREE.Vector3) => {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 0.22) return;
    // Trim 4 cm off eave and 5 cm off hip/ridge so ribs tuck neatly under caps and drip edge
    const unit = dir.clone().divideScalar(len);
    const aTrim = a.clone().addScaledVector(unit, 0.04).addScaledVector(norm, 0.022);
    const bTrim = b.clone().addScaledVector(unit, -0.05).addScaledVector(norm, 0.022);
    const trimmedLen = aTrim.distanceTo(bTrim);
    if (trimmedLen < 0.14) return;
    ribData.push({ mid: aTrim.clone().add(bTrim).multiplyScalar(0.5), target: bTrim, len: trimmedLen });
  };

  // Slope outward unit normals
  const nNorth = new THREE.Vector3(0, hd - hrZ, -ridgeH).normalize();
  const nSouth = new THREE.Vector3(0, hd - hrZ, ridgeH).normalize();
  const nWest = new THREE.Vector3(-ridgeH, hw - hrX, 0).normalize();
  const nEast = new THREE.Vector3(ridgeH, hw - hrX, 0).normalize();

  // North (-Z) and South (+Z) slope standing seams
  const spanX = Math.max(0.01, hw - hrX);
  for (let x = -hw + ribSpacing; x <= hw - ribSpacing + 0.01; x += ribSpacing) {
    const absX = Math.abs(x);
    const t = absX <= hrX ? 1.0 : Math.max(0, (hw - absX) / spanX);
    const topY = t * ridgeH;
    const topZ = hd - t * (hd - hrZ);
    pushRib(new THREE.Vector3(x, 0, -hd), new THREE.Vector3(x, topY, -topZ), nNorth);
    pushRib(new THREE.Vector3(x, 0, hd), new THREE.Vector3(x, topY, topZ), nSouth);
  }
  // West (-X) and East (+X) slope standing seams
  const spanZ = Math.max(0.01, hd - hrZ);
  for (let z = -hd + ribSpacing; z <= hd - ribSpacing + 0.01; z += ribSpacing) {
    const absZ = Math.abs(z);
    const t = absZ <= hrZ ? 1.0 : Math.max(0, (hd - absZ) / spanZ);
    const topY = t * ridgeH;
    const topX = hw - t * (hw - hrX);
    pushRib(new THREE.Vector3(-hw, 0, z), new THREE.Vector3(-topX, topY, z), nWest);
    pushRib(new THREE.Vector3(hw, 0, z), new THREE.Vector3(topX, topY, z), nEast);
  }

  if (ribData.length > 0) {
    const ribGeo = new THREE.BoxGeometry(0.026, 0.032, 1.0);
    const ribInst = new THREE.InstancedMesh(ribGeo, mats.copperSeamRib, ribData.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < ribData.length; i++) {
      const r = ribData[i];
      dummy.position.copy(r.mid);
      dummy.scale.set(1, 1, r.len);
      dummy.lookAt(r.target);
      dummy.updateMatrix();
      ribInst.setMatrixAt(i, dummy.matrix);
    }
    ribInst.instanceMatrix.needsUpdate = true;
    ribInst.castShadow = false;
    ribInst.receiveShadow = true;
    group.add(ribInst);
  }

  // Round 36: Permit A005/A009/A010 — 5" Half-Round 16 oz Patinated-Copper Eave Gutters w/ Rolled Bead & Bronze Fascia Hangers (cleanly offset from fascia)
  const gR = 0.074;
  const gutterOff = 0.096;
  const gutterMat = new THREE.MeshStandardMaterial({
    color: 0x567264,
    roughness: 0.34,
    metalness: 0.76,
    side: THREE.DoubleSide,
  });
  const gutterBeadMat = new THREE.MeshStandardMaterial({
    color: 0x6f8c7d,
    roughness: 0.30,
    metalness: 0.80,
  });
  const gGeoX = new THREE.CylinderGeometry(gR, gR, w + 0.20, 14, 1, true, 0, Math.PI);
  gGeoX.rotateZ(Math.PI / 2);
  for (const gz of [-hd - gutterOff, hd + gutterOff]) {
    const gut = new THREE.Mesh(gGeoX, gutterMat);
    gut.position.set(0, -0.095, gz);
    gut.rotation.x = Math.PI;
    gut.castShadow = true;
    group.add(gut);
    // Crisp rolled outer patinated-copper lip bead + dark-bronze fascia stand-off hanger straps every 1.4 m
    addBox(group, w + 0.20, 0.020, 0.024, 0, -0.092, gz + (gz > 0 ? gR : -gR), gutterBeadMat, false, false);
    for (let hx = -hw + 0.65; hx <= hw - 0.65; hx += 1.4) {
      addBox(group, 0.024, 0.078, 0.095, hx, -0.078, gz - (gz > 0 ? 0.042 : -0.042), mats.bronzeMetal, false, false);
    }
  }
  const gGeoZ = new THREE.CylinderGeometry(gR, gR, d + 0.20, 14, 1, true, 0, Math.PI);
  gGeoZ.rotateX(Math.PI / 2);
  for (const gx of [-hw - gutterOff, hw + gutterOff]) {
    const gut = new THREE.Mesh(gGeoZ, gutterMat);
    gut.position.set(gx, -0.095, 0);
    gut.rotation.z = Math.PI;
    gut.castShadow = true;
    group.add(gut);
    addBox(group, 0.024, 0.020, d + 0.20, gx + (gx > 0 ? gR : -gR), -0.092, 0, gutterBeadMat, false, false);
    for (let hz = -hd + 0.65; hz <= hd - 0.65; hz += 1.4) {
      addBox(group, 0.095, 0.078, 0.024, gx - (gx > 0 ? 0.042 : -0.042), -0.078, hz, mats.bronzeMetal, false, false);
    }
  }
  // Mitered 16 oz patinated-copper corner gutter miters
  for (const cx2 of [-hw - gutterOff, hw + gutterOff]) {
    for (const cz2 of [-hd - gutterOff, hd + gutterOff]) {
      addBox(group, 0.16, 0.086, 0.16, cx2, -0.112, cz2, gutterMat, false, false);
    }
  }

  // 16 oz Copper downspouts with gooseneck elbows, bronze stand-off brackets & coral-stone splashblocks (A009/A010)
  if (downspoutDrop > 0.5) {
    const dsCorners: [number, number][] = [
      [-hw + 0.35, hd - 0.35],
      [hw - 0.35, hd - 0.35],
    ];
    for (const [dx, dz] of dsCorners) {
      // Curved gooseneck leader elbow from half-round gutter into downspout
      const elbow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.44, 10),
        mats.copperRoof
      );
      elbow.position.set(dx, -0.22, dz + 0.21);
      elbow.rotation.x = Math.PI * 0.38;
      group.add(elbow);

      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, downspoutDrop, 10),
        mats.copperRoof
      );
      pipe.position.set(dx, -0.24 - downspoutDrop / 2, dz);
      group.add(pipe);

      // Bronze stand-off collar brackets every 1.05 m
      for (let by = -0.65; by > -downspoutDrop + 0.25; by -= 1.05) {
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.048, 0.048, 0.028, 10),
          mats.bronzeMetal
        );
        collar.position.set(dx, by, dz);
        group.add(collar);
        addBox(group, 0.05, 0.026, 0.14, dx, by, dz - 0.07, mats.bronzeMetal, false, false);
      }

      // Turned-out bottom elbow & honed coral-stone splashblock (A009/A010 TYP.)
      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.22, 10),
        mats.copperRoof
      );
      foot.position.set(dx, -0.22 - downspoutDrop, dz + 0.07);
      foot.rotation.x = Math.PI * 0.34;
      group.add(foot);
      addBox(group, 0.26, 0.055, 0.42, dx, -0.25 - downspoutDrop, dz + 0.18, mats.coralStone, false, true);
    }
  }

  // Recessed warm soffit downlight housings around overhanging eaves
  const inset = 0.55;
  const xStep = Math.max(2.6, w / Math.max(2, Math.round(w / 3.4)));
  for (let lx = -hw + 1.2; lx <= hw - 1.2; lx += xStep) {
    addSoffitDownlight(group, lx, -0.15, -hd + inset, mats);
    addSoffitDownlight(group, lx, -0.15, hd - inset, mats);
  }

  parent.add(group);
  return group;
}

// Sliced-and-Honed White Coral Stone Structural Column
// Supports both standard piers (0.54m) and A013 Pocket Columns (1.83m x 0.82m)
function buildCoralColumn(
  parent: THREE.Object3D,
  x: number,
  yBottom: number,
  yTop: number,
  z: number,
  size: number,
  mats: MaterialLibrary,
  depth = size
) {
  const h = yTop - yBottom;
  addBox(parent, size, h, depth, x, yBottom + h / 2, z, mats.coralStone);
  // Round 25: Crisp 22 mm dark-bronze flush architectural base-shoe shadow-gap reveal where coral column meets hardwood floor (A013)
  addBox(parent, size + 0.096, 0.022, depth + 0.096, x, yBottom + 0.011, z, mats.bronzeMetal, false, true);
  addBox(parent, size + 0.068, 0.012, depth + 0.068, x, yBottom + 0.026, z, mats.darkSteel, false, false);
  // Two-tier honed coral-stone base plinth + crisp 16 mm dark-bronze upper shadow-reveal trim
  addBox(parent, size + 0.085, 0.066, depth + 0.085, x, yBottom + 0.063, z, mats.coralStone);
  addBox(parent, size + 0.048, 0.030, depth + 0.048, x, yBottom + 0.111, z, mats.coralStone);
  addBox(parent, size + 0.022, 0.016, depth + 0.022, x, yBottom + 0.134, z, mats.bronzeMetal, false, false);
  // Round 24: Crisp dark-bronze architectural shadow-reveal collar, honed-coral cap return & top bearing flange (A013)
  addBox(parent, size + 0.030, 0.024, depth + 0.030, x, yTop - 0.118, z, mats.bronzeMetal, false, false);
  addBox(parent, size + 0.058, 0.036, depth + 0.058, x, yTop - 0.088, z, mats.coralStone);
  addBox(parent, size + 0.112, 0.058, depth + 0.112, x, yTop - 0.041, z, mats.coralStone);
  addBox(parent, size + 0.122, 0.014, depth + 0.122, x, yTop - 0.005, z, mats.bronzeMetal, false, false);
}

// Authentic Horizontal Stainless Cable Railing with Teak/Cedar Cap Rail & Dark Bronze Posts
// Sculpted Patinated-Copper Lotus-Cup Rain Chain dropping cleanly from eave gutter into a Dark-Basalt River-Pebble Splash Basin
function buildCopperRainChain(
  parent: THREE.Object3D,
  x: number,
  yTop: number,
  yBottom: number,
  z: number,
  mats: MaterialLibrary
) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const patinatedCopper = new THREE.MeshStandardMaterial({
    color: 0x6f4a32,
    roughness: 0.38,
    metalness: 0.84,
    envMapIntensity: 1.15,
    side: THREE.DoubleSide,
  });
  // Gutter outlet collar & leader hook
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.034, 0.07, 12), mats.bronzeMetal);
  collar.position.y = yTop - 0.035;
  g.add(collar);

  // Stacked flared copper lotus cups descending cleanly to basin
  const cupSpacing = 0.165;
  const cupGeo = new THREE.CylinderGeometry(0.056, 0.022, 0.095, 12, 1, true);
  const rimGeo = new THREE.TorusGeometry(0.056, 0.0045, 6, 14);
  const linkGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.075, 6);

  for (let y = yTop - 0.14; y >= yBottom + 0.14; y -= cupSpacing) {
    const cup = new THREE.Mesh(cupGeo, patinatedCopper);
    cup.position.y = y;
    cup.castShadow = true;
    g.add(cup);
    const rim = new THREE.Mesh(rimGeo, patinatedCopper);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y + 0.046;
    g.add(rim);
    const link = new THREE.Mesh(linkGeo, mats.bronzeMetal);
    link.position.y = y - 0.072;
    g.add(link);
  }

  // Honed dark-basalt circular river-pebble splash basin sitting flush on deck/ground at yBottom
  const basinWallMat = new THREE.MeshStandardMaterial({ color: 0x2d2e30, roughness: 0.72, metalness: 0.06 });
  const basinRim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.078, 20), basinWallMat);
  basinRim.position.y = yBottom + 0.039;
  basinRim.castShadow = true;
  basinRim.receiveShadow = true;
  g.add(basinRim);
  const wetBedMat = new THREE.MeshStandardMaterial({ color: 0x1e2224, roughness: 0.28, metalness: 0.08 });
  const bed = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.014, 18), wetBedMat);
  bed.position.y = yBottom + 0.074;
  g.add(bed);
  // Dark wet volcanic river pebbles nestled in the splash basin
  const pebMat = new THREE.MeshStandardMaterial({ color: 0x252729, roughness: 0.32, metalness: 0.06 });
  const pebOffsets: [number, number, number][] = [
    [-0.08, 0.04, 0.036], [0.06, 0.07, 0.034], [0.02, -0.06, 0.038],
    [-0.06, -0.07, 0.032], [0.10, -0.02, 0.030], [-0.01, 0.01, 0.040],
    [-0.11, -0.01, 0.028], [0.04, 0.01, 0.032],
  ];
  for (const [px, pz, pr] of pebOffsets) {
    const peb = new THREE.Mesh(new THREE.SphereGeometry(pr, 8, 6), pebMat);
    peb.scale.set(1.25, 0.52, 1.0);
    peb.position.set(px, yBottom + 0.084, pz);
    g.add(peb);
  }

  parent.add(g);
}

function buildCableRailing(
  parent: THREE.Object3D,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  yBase: number,
  mats: MaterialLibrary,
  height = 1.04,
  airy = false
) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.1) return;
  const angle = Math.atan2(dx, dz);

  const g = new THREE.Group();
  g.position.set(x1, yBase, z1);
  g.rotation.y = angle;

  // Warm wood/teak top handrail cap (slimmer architectural profile when airy = true for entry4.jpg cedar facade)
  const capW = airy ? 0.062 : 0.085;
  const capH = airy ? 0.036 : 0.055;
  addBox(g, capW, capH, len, 0, height, len / 2, mats.teakDeck);
  // Subtle bottom steel tension bar
  addBox(g, airy ? 0.018 : 0.03, airy ? 0.016 : 0.025, len, 0, 0.08, len / 2, mats.bronzeMetal, false, false);

  // Crisp vertical dark-bronze stanchions anchored with flanged base plates & stainless anchor bolts
  const postStep = airy ? 2.2 : 1.8;
  const postW = airy ? 0.036 : 0.055;
  const plateW = airy ? 0.082 : 0.115;
  const boltOff = airy ? 0.028 : 0.04;
  const postCount = Math.max(2, Math.round(len / postStep) + 1);
  const postZs: number[] = [];
  const boltGeo = new THREE.CylinderGeometry(airy ? 0.0042 : 0.0055, airy ? 0.0042 : 0.0055, 0.008, 6);
  for (let i = 0; i < postCount; i++) {
    const pz = (i / (postCount - 1)) * len;
    postZs.push(pz);
    addBox(g, postW, height, postW, 0, height / 2, pz, mats.bronzeMetal);
    addBox(g, plateW, 0.012, plateW, 0, 0.006, pz, mats.bronzeMetal, false, true);
    for (const [bx, bz] of [[-boltOff, -boltOff], [boltOff, -boltOff], [-boltOff, boltOff], [boltOff, boltOff]] as [number, number][]) {
      const bolt = new THREE.Mesh(boltGeo, mats.stainlessSteel);
      bolt.position.set(bx, 0.014, pz + bz);
      g.add(bolt);
    }
  }

  // Taut horizontal stainless steel cables + crisp brushed-stainless end-post turnbuckles, swage studs & grommets
  const cableCount = airy ? 7 : 8;
  const cableR = airy ? 0.0026 : 0.0045;
  const cableGeo = new THREE.CylinderGeometry(cableR, cableR, len, 6).rotateX(Math.PI / 2);
  const turnbuckleGeo = new THREE.CylinderGeometry(airy ? 0.0065 : 0.0095, airy ? 0.0065 : 0.0095, airy ? 0.058 : 0.072, 8).rotateX(Math.PI / 2);
  const swageGeo = new THREE.CylinderGeometry(airy ? 0.0048 : 0.0068, airy ? 0.0048 : 0.0068, airy ? 0.032 : 0.038, 6).rotateX(Math.PI / 2);
  const lockNutGeo = new THREE.CylinderGeometry(airy ? 0.0082 : 0.0115, airy ? 0.0082 : 0.0115, 0.012, 6).rotateX(Math.PI / 2);
  const grommetGeo = new THREE.CylinderGeometry(airy ? 0.0056 : 0.0078, airy ? 0.0056 : 0.0078, airy ? 0.048 : 0.068, 6).rotateX(Math.PI / 2);
  const cableMat = airy
    ? new THREE.MeshStandardMaterial({ color: 0xd8dfe4, roughness: 0.24, metalness: 0.88 })
    : mats.stainlessSteel;

  for (let i = 1; i <= cableCount; i++) {
    const cy = 0.09 + (i / (cableCount + 1)) * (height - 0.14);
    const cable = new THREE.Mesh(cableGeo, cableMat);
    cable.position.set(0, cy, len / 2);
    g.add(cable);

    // End-post brushed-stainless turnbuckle barrels, tapered swage studs & hex lock-nuts (visible in Bath 31 D27 & lanai!)
    if (len > 0.35) {
      for (const [endZ, dir] of [[0, 1], [len, -1]] as [number, number][]) {
        const nut = new THREE.Mesh(lockNutGeo, mats.stainlessSteel);
        nut.position.set(0, cy, endZ + dir * 0.034);
        g.add(nut);
        const barrel = new THREE.Mesh(turnbuckleGeo, mats.stainlessSteel);
        barrel.position.set(0, cy, endZ + dir * 0.078);
        g.add(barrel);
        const swage = new THREE.Mesh(swageGeo, mats.stainlessSteel);
        swage.position.set(0, cy, endZ + dir * 0.132);
        g.add(swage);
      }
    }
    // Stainless pass-through protective grommet sleeves at intermediate bronze posts
    for (let p = 1; p < postZs.length - 1; p++) {
      const grom = new THREE.Mesh(grommetGeo, mats.stainlessSteel);
      grom.position.set(0, cy, postZs[p]);
      g.add(grom);
    }
  }

  parent.add(g);
}

// Interior Laminated Glass Balustrade with Stainless Standoffs & Wood Cap Rail
function buildGlassRailing(
  parent: THREE.Object3D,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  yBase: number,
  mats: MaterialLibrary,
  height = 1.07
) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.1) return;
  const angle = Math.atan2(dx, dz);

  const g = new THREE.Group();
  g.position.set(x1, yBase, z1);
  g.rotation.y = angle;

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.018, height - 0.08, len), mats.balustradeGlass);
  glass.position.set(0, (height - 0.08) / 2 + 0.04, len / 2);
  g.add(glass);

  // Continuous wood cap rail + recessed warm LED underside glow
  addBox(g, 0.068, 0.048, len, 0, height, len / 2, mats.interiorWood);
  addBox(g, 0.022, 0.012, len - 0.08, 0, height - 0.026, len / 2, mats.coveGlow, false, false);

  // Cylindrical stainless standoff pucks along base edge
  const postCount = Math.max(2, Math.round(len / 1.1) + 1);
  for (let i = 0; i < postCount; i++) {
    const pz = (i / (postCount - 1)) * len;
    const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.055, 12), mats.stainlessSteel);
    puck.rotation.z = Math.PI / 2;
    puck.position.set(0, 0.14, pz);
    g.add(puck);
  }

  parent.add(g);
}

// Framed Architectural Window Unit (Fixed, Multi-Panel Slider, or Hawaiian Jalousie Louver)
// Includes outer dark-bronze trim reveals, interior cedar/koa casing, sill, and head
function buildWindowUnit(
  parent: THREE.Object3D,
  x: number,
  ySill: number,
  z: number,
  w: number,
  h: number,
  axis: 'x' | 'z',
  mullions: number,
  mats: MaterialLibrary,
  jalousie = false,
  frameMat: THREE.Material = mats.bronzeMetal
) {
  const g = new THREE.Group();
  g.position.set(x, ySill, z);
  if (axis === 'z') g.rotation.y = Math.PI / 2;

  const t = 0.18;
  // Exterior bronze trim reveal + sloped sill & drip head
  addBox(g, w + 0.14, 0.065, t + 0.1, 0, -0.025, 0, mats.bronzeMetal);
  addBox(g, w + 0.14, 0.075, t + 0.08, 0, h + 0.03, 0, mats.bronzeMetal);
  addBox(g, 0.075, h + 0.04, t + 0.04, -w / 2 - 0.015, h / 2, 0, frameMat);
  addBox(g, 0.075, h + 0.04, t + 0.04, w / 2 + 0.015, h / 2, 0, frameMat);

  // Inner cedar/koa jamb & head liner
  addBox(g, w, 0.045, t - 0.02, 0, 0.022, 0, mats.cedarTG, false, false);
  addBox(g, w, 0.045, t - 0.02, 0, h - 0.022, 0, mats.cedarTG, false, false);

  // Crisp dark-bronze outer drip-sill lip & vertical mullions
  addBox(g, w + 0.16, 0.026, t + 0.16, 0, -0.055, 0.02, mats.bronzeMetal, false, false);
  for (let i = 1; i < mullions; i++) {
    const mx = -w / 2 + (i / mullions) * w;
    addBox(g, 0.054, h - 0.06, t + 0.02, mx, h / 2, 0, frameMat);
  }
  // Permit-elevation upper transom bar on tall non-jalousie windows (A009 / A019)
  if (!jalousie && h >= 1.55) {
    addBox(g, w - 0.04, 0.048, t + 0.02, 0, h * 0.74, 0, frameMat);
  }

  // Clear low-E glazing
  const gl = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, h - 0.08, 0.02), mats.architecturalGlass);
  gl.position.set(0, h / 2, 0);
  g.add(gl);

  // Authentic Hawaiian tilted wood/bronze jalousie louvers when requested
  if (jalousie) {
    const louverCount = Math.max(4, Math.floor(h / 0.16));
    for (let i = 1; i < louverCount; i++) {
      const ly = (i / louverCount) * h;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.014, 0.12), mats.cedarTG);
      blade.position.set(0, ly, 0.02);
      blade.rotation.x = 0.36;
      g.add(blade);
    }
  }

  parent.add(g);
}

// Interior / Exterior Swing Door with Bronze Exterior Reveal, Cedar Casing & Brushed Brass Lever
function buildSwingDoor(
  parent: THREE.Object3D,
  x: number,
  yBase: number,
  z: number,
  w: number,
  h: number,
  axis: 'x' | 'z',
  mats: MaterialLibrary,
  openAngle = 0.35,
  glazedPair = false
) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  if (axis === 'z') g.rotation.y = Math.PI / 2;

  // Crisp bronze outer trim reveal + cedar inner jambs & head
  addBox(g, w + 0.14, 0.07, 0.22, 0, h + 0.035, 0, mats.bronzeMetal);
  addBox(g, 0.065, h + 0.06, 0.22, -w / 2 - 0.02, h / 2, 0, mats.cedarTG);
  addBox(g, 0.065, h + 0.06, 0.22, w / 2 + 0.02, h / 2, 0, mats.cedarTG);

  if (glazedPair) {
    // Double koa-framed French glass door (e.g. D10 Study 26!)
    const halfW = w / 2 - 0.02;
    for (const side of [-1, 1]) {
      const lx = side * (halfW / 2 + 0.008);
      // Stiles & rails
      addBox(g, 0.11, h - 0.02, 0.055, lx - halfW / 2 + 0.055, h / 2, 0, mats.curlyKoa);
      addBox(g, 0.11, h - 0.02, 0.055, lx + halfW / 2 - 0.055, h / 2, 0, mats.curlyKoa);
      addBox(g, halfW, 0.16, 0.055, lx, 0.08, 0, mats.curlyKoa);
      addBox(g, halfW, 0.12, 0.055, lx, h - 0.06, 0, mats.curlyKoa);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(halfW - 0.22, h - 0.28, 0.02), mats.architecturalGlass);
      pane.position.set(lx, h / 2 + 0.02, 0);
      g.add(pane);
      addBox(g, 0.03, 0.18, 0.11, side * 0.06, 1.02, 0, mats.bronzeMetal, false, false);
    }
  } else {
    const pivot = new THREE.Group();
    pivot.position.set(-w / 2 + 0.02, 0, 0);
    pivot.rotation.y = openAngle;
    addBox(pivot, w - 0.04, h - 0.02, 0.048, (w - 0.04) / 2, h / 2, 0, mats.curlyKoa);
    addBox(pivot, 0.12, 0.025, 0.11, w - 0.15, 0.98, 0, mats.brushedBrass, false, false);
    g.add(pivot);
  }

  parent.add(g);
}

// Garage D1 Sectional Door (114" x 83" = 2.896 x 2.108 m) — Permit A002/A009 & entry5.jpg
// Western Red Cedar horizontal planking + 6 distinct clear rectangular top glass lites!
function buildGarageDoorD1(
  parent: THREE.Object3D,
  x: number,
  yBase: number,
  z: number,
  facingZ: 1 | -1,
  mats: MaterialLibrary
) {
  const w = 2.896;
  const h = 2.108;
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  if (facingZ === -1) g.rotation.y = Math.PI;

  // Recessed bronze perimeter jambs & header reveal (proud of garage wall face so door never clips!)
  const zFace = 0.075;
  addBox(g, w + 0.22, 0.14, 0.26, 0, h + 0.07, zFace + 0.02, mats.bronzeMetal);
  addBox(g, 0.12, h + 0.14, 0.26, -w / 2 - 0.05, h / 2, zFace + 0.02, mats.bronzeMetal);
  addBox(g, 0.12, h + 0.14, 0.26, w / 2 + 0.05, h / 2, zFace + 0.02, mats.bronzeMetal);

  // Dark interior recess backing behind top glass lites (gives crisp dark frosted window contrast as in entry4.jpg)
  addBox(g, w - 0.04, h - 0.04, 0.04, 0, h / 2, zFace - 0.03, mats.darkSteel, false, false);

  // 4 lower horizontal Western Red Cedar sectional panels with crisp shadow joints (entry4.jpg!)
  const lowerH = h * 0.78;
  const secH = lowerH / 4;
  for (let i = 0; i < 4; i++) {
    addBox(g, w - 0.04, secH - 0.02, 0.07, 0, i * secH + secH / 2, zFace, mats.cedarTG);
    // Horizontal plank seam reveal
    addBox(g, w - 0.02, 0.018, 0.076, 0, (i + 1) * secH, zFace + 0.004, mats.bronzeMetal, false, false);
  }

  // Top section: cedar header/rail framing 6 distinct horizontal dark-tinted transom glass lites (entry4.jpg!)
  const topY = lowerH;
  const topH = h - lowerH;
  addBox(g, w - 0.04, 0.09, 0.07, 0, h - 0.045, zFace, mats.cedarTG);
  addBox(g, w - 0.04, 0.09, 0.07, 0, topY + 0.045, zFace, mats.cedarTG);
  const liteCount = 6;
  const liteH = topH - 0.18;
  const liteW = (w - 0.18) / liteCount;
  for (let i = 0; i < liteCount; i++) {
    const lx = -w / 2 + 0.09 + (i + 0.5) * liteW;
    const lite = new THREE.Mesh(new THREE.BoxGeometry(liteW - 0.065, liteH, 0.024), mats.architecturalGlass);
    lite.position.set(lx, topY + topH / 2, zFace + 0.012);
    g.add(lite);
    // Crisp cedar stile between lites
    if (i < liteCount - 1) {
      addBox(g, 0.065, liteH + 0.02, 0.07, lx + liteW / 2, topY + topH / 2, zFace, mats.cedarTG);
    }
  }
  addBox(g, 0.09, liteH + 0.02, 0.07, -w / 2 + 0.045, topY + topH / 2, zFace, mats.cedarTG);
  addBox(g, 0.09, liteH + 0.02, 0.07, w / 2 - 0.045, topY + topH / 2, zFace, mats.cedarTG);

  // Crisp dark-bronze inner perimeter trim reveal & bottom weatherstrip threshold seal (entry4.jpg fidelity)
  addBox(g, w + 0.04, 0.028, 0.095, 0, h - 0.008, zFace + 0.022, mats.bronzeMetal, false, false);
  addBox(g, w + 0.06, 0.036, 0.11, 0, 0.018, zFace + 0.018, mats.darkSteel, false, true);
  // Twin forged dark-bronze architectural garage-door bar pull handles w/ standoff escutcheons
  const pullY = secH * 1.48;
  for (const px of [-0.36, 0.36]) {
    addBox(g, 0.22, 0.022, 0.018, px, pullY, zFace + 0.056, mats.bronzeMetal, true, false);
    for (const sx of [-0.085, 0.085]) {
      addBox(g, 0.022, 0.026, 0.032, px + sx, pullY, zFace + 0.040, mats.bronzeMetal, false, false);
    }
  }
  // Cast-concrete apron threshold pad meeting the flush dark-bronze linear trench drain cleanly (inland facing only)
  if (facingZ === 1) {
    const apronMat = new THREE.MeshStandardMaterial({ color: 0xb8b0a2, roughness: 0.89, metalness: 0.02 });
    addBox(g, w + 0.44, 0.020, 0.27, 0, 0.010, 0.145, apronMat, false, true);
  }

  parent.add(g);
}

// Multi-Panel Pocketing Sliding Glass Door with True Pocket Cavity, Multi-Rail Track & Clerestory Transom
function buildSlidingDoor(
  parent: THREE.Object3D,
  sliders: SliderPanel[],
  x: number,
  yBase: number,
  z: number,
  width: number,
  height: number,
  leaves: number,
  axis: 'x' | 'z',
  openDir: 1 | -1,
  mats: MaterialLibrary,
  pocketed = true,
  transomH = 0
) {
  const group = new THREE.Group();
  group.position.set(x, yBase, z);
  if (axis === 'z') group.rotation.y = Math.PI / 2;

  // Recessed dark-bronze multi-rail header track & flush recessed floor sill channel w/ drainage groove & glide rails
  addBox(group, width + 0.24, 0.095, 0.24, 0, height + 0.048, 0, mats.bronzeMetal);
  addBox(group, width + 0.26, 0.022, 0.26, 0, 0.011, 0, mats.darkSteel, false, true);
  addBox(group, width + 0.20, 0.006, 0.21, 0, 0.022, 0, mats.bronzeMetal, false, true);
  // Crisp flush drainage slot & brushed-stainless multi-slide roller rails
  addBox(group, width + 0.16, 0.005, 0.014, 0, 0.025, -0.095, mats.darkSteel, false, false);
  for (let tr = 0; tr < leaves; tr++) {
    const tz = (tr - (leaves - 1) / 2) * 0.055;
    addBox(group, width + 0.14, 0.009, 0.011, 0, 0.0265, tz, mats.stainlessSteel, false, false);
  }
  addBox(group, 0.08, height + 0.08, 0.24, -width / 2 - 0.04, height / 2, 0, mats.bronzeMetal);
  addBox(group, 0.08, height + 0.08, 0.24, width / 2 + 0.04, height / 2, 0, mats.bronzeMetal);

  // Optional clerestory glass transom above slider header (A009 / Steve_1.jpeg)
  if (transomH > 0.1) {
    const ty = height + 0.095;
    addBox(group, width + 0.24, 0.075, 0.24, 0, ty + transomH, 0, mats.bronzeMetal);
    const tGlass = new THREE.Mesh(new THREE.BoxGeometry(width, transomH - 0.04, 0.02), mats.architecturalGlass);
    tGlass.position.set(0, ty + transomH / 2, 0);
    group.add(tGlass);
    for (let i = 1; i < leaves; i++) {
      const mx = -width / 2 + (i / leaves) * width;
      addBox(group, 0.055, transomH, 0.16, mx, ty + transomH / 2, 0, mats.bronzeMetal);
    }
  }

  const leafW = width / leaves;

  // True recessed coral-stone pocket cavity housing on the stacking side (A013)
  if (pocketed) {
    const pX = openDir > 0 ? width / 2 + leafW * 0.52 : -width / 2 - leafW * 0.52;
    const pH = height + transomH + 0.2;
    addBox(group, leafW + 0.16, pH, 0.1, pX, pH / 2, -0.17, mats.coralStone);
    addBox(group, leafW + 0.16, pH, 0.1, pX, pH / 2, 0.17, mats.coralStone);
    addBox(group, 0.12, pH, 0.44, pX + openDir * (leafW * 0.52), pH / 2, 0, mats.coralStone);
  }

  const stackX = pocketed
    ? openDir * (width / 2 + leafW * 0.48)
    : openDir * (width / 2 - leafW * 0.48);

  for (let i = 0; i < leaves; i++) {
    const leaf = new THREE.Group();
    const closedX = -width / 2 + leafW * (i + 0.5);
    const zTrack = (i - (leaves - 1) / 2) * 0.055;

    const frameT = 0.068;
    addBox(leaf, frameT, height, 0.052, -leafW / 2 + frameT / 2, height / 2, 0, mats.bronzeMetal);
    addBox(leaf, frameT, height, 0.052, leafW / 2 - frameT / 2, height / 2, 0, mats.bronzeMetal);
    addBox(leaf, leafW, 0.075, 0.052, 0, height - 0.038, 0, mats.bronzeMetal);
    addBox(leaf, leafW, 0.095, 0.052, 0, 0.048, 0, mats.bronzeMetal);
    // Architectural recessed dark-bronze mortise pull plate + brushed-brass grip bar & thumb-turn escutcheon (both faces)
    const pullX = -openDir * (leafW / 2 - 0.105);
    addBox(leaf, 0.044, 0.38, 0.064, pullX, 1.05, 0, mats.darkSteel, false, false);
    addBox(leaf, 0.016, 0.30, 0.088, pullX, 1.05, 0, mats.brushedBrass, false, false);
    addBox(leaf, 0.018, 0.045, 0.072, pullX, 1.27, 0, mats.brushedBrass, false, false);

    // Crisp dark-bronze interlocking meeting stile + stainless bottom roller carriage accents
    addBox(leaf, 0.022, height - 0.02, 0.064, -openDir * (leafW / 2 - 0.012), height / 2, 0, mats.darkSteel, false, false);
    addBox(leaf, 0.08, 0.018, 0.036, -leafW * 0.34, 0.018, 0, mats.stainlessSteel, false, false);
    addBox(leaf, 0.08, 0.018, 0.036, leafW * 0.34, 0.018, 0, mats.stainlessSteel, false, false);

    // Low-iron hurricane multi-slide glass panel w/ crisp sky & ocean reflection sheen
    const sliderGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff1f5,
      roughness: 0.04,
      metalness: 0.08,
      transmission: 0.0,
      transparent: true,
      opacity: 0.28,
      reflectivity: 0.96,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.85,
      depthWrite: false,
    });
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(leafW - frameT * 2 + 0.01, height - 0.16, 0.018),
      sliderGlassMat
    );
    glass.position.set(0, height / 2, 0);
    leaf.add(glass);

    leaf.position.set(closedX, 0, zTrack);
    group.add(leaf);

    const openX = pocketed ? stackX : stackX - openDir * i * 0.04;
    sliders.push({
      mesh: leaf,
      closedPos: new THREE.Vector3(closedX, 0, zTrack),
      openPos: new THREE.Vector3(openX, 0, zTrack),
      leafIndex: i,
      totalLeaves: leaves,
      openDir,
    });
  }

  parent.add(group);
}

// =========================================================================
// SIGNATURE SCULPTED Y-STAIRCASE (STAIR 23) — Permit A028 & Levy_Stairs_View1–3
// Exact: 2 curved 5-tread lower branches converging at T6, then shared T6..T18
// (19 rises x 168.44 mm = 3.2004 m from F = 2.4384 m to U = 5.6388 m)
// Features: TWIN curved 10x10 dark-stained glulam stringers, open-riser thick
// sculpted wood treads, twin floor support blocks, curved laminated glass
// balustrade panels with cylindrical stainless standoffs, continuous curved
// round wood handrail with recessed warm LED strip, and 12" coral-stone planter!
// =========================================================================
function buildYStaircase(parent: THREE.Object3D, mats: MaterialLibrary) {
  const g = new THREE.Group();
  const baseY = LEVELS.MAIN;
  const upperY = LEVELS.UPPER;
  const rise = (upperY - baseY) / 19; // 0.16844 m exact

  // Exact 23 permit-plan tread polygons from Levy-Stair-Trace.json (A028 detail 4, Grid 5/B origin)
  const TRACE_TREADS: { id: string; y_m: number; outline: [number, number][] }[] = [
    { id: 'T1A', y_m: 0.16844, outline: [[-0.51681, 2.73169], [0.0657, 4.50494], [-0.25671, 4.75691], [-0.88934, 2.82922]] },
    { id: 'T2A', y_m: 0.33688, outline: [[-0.14563, 2.63415], [0.37998, 4.2313], [0.0657, 4.50494], [-0.51681, 2.73169]] },
    { id: 'T3A', y_m: 0.50533, outline: [[0.71594, 4.02268], [0.37998, 4.2313], [-0.14563, 2.63415], [0.22691, 2.53797]] },
    { id: 'T4A', y_m: 0.67377, outline: [[0.9801, 3.84522], [0.71594, 4.02268], [0.22691, 2.53797], [0.80129, 2.38625]] },
    { id: 'T5A', y_m: 0.84221, outline: [[0.9801, 3.84522], [0.80129, 2.38625], [1.30522, 2.21962], [1.31335, 3.75446]] },
    { id: 'T1B', y_m: 0.16844, outline: [[3.80594, 1.37025], [2.47972, 0.50868], [2.55558, 0.21336], [4.00101, 1.15214]] },
    { id: 'T2B', y_m: 0.33688, outline: [[2.40521, 0.80399], [2.47972, 0.50868], [3.80594, 1.37025], [3.64202, 1.60731]] },
    { id: 'T3B', y_m: 0.50533, outline: [[2.40521, 0.80399], [3.64202, 1.60731], [3.53229, 1.88095], [2.32393, 1.09525]] },
    { id: 'T4B', y_m: 0.67377, outline: [[2.32393, 1.09525], [3.53229, 1.88095], [3.45237, 2.12479], [2.15731, 1.45694]] },
    { id: 'T5B', y_m: 0.84221, outline: [[2.15731, 1.45694], [3.45237, 2.12479], [3.41715, 2.34967], [1.83354, 1.85657]] },
    { id: 'T6', y_m: 1.01065, outline: [[1.31335, 3.75446], [1.30522, 2.21962], [1.62357, 2.05977], [1.76581, 1.94056], [1.83354, 1.85657], [3.41715, 2.34967], [3.42257, 2.61518], [1.9514, 2.29548], [1.61273, 3.71788]] },
    { id: 'T7', y_m: 1.17909, outline: [[1.61273, 3.71788], [1.9514, 2.29548], [3.42257, 2.61518], [3.45372, 2.82245], [2.42824, 2.84141], [1.85928, 3.73956]] },
    { id: 'T8', y_m: 1.34754, outline: [[1.85928, 3.73956], [2.42824, 2.84141], [3.45372, 2.82245], [3.54449, 3.027], [2.76013, 3.21124], [2.15595, 3.81542]] },
    { id: 'T9', y_m: 1.51598, outline: [[3.60003, 3.14757], [2.42011, 3.99965], [2.15595, 3.81542], [2.76013, 3.21124], [3.54449, 3.027]] },
    { id: 'T10', y_m: 1.68442, outline: [[3.76801, 3.31013], [2.76555, 4.29362], [2.42011, 3.99965], [3.60003, 3.14757]] },
    { id: 'T11', y_m: 1.85286, outline: [[3.9414, 3.44695], [3.11641, 4.59029], [2.76555, 4.29362], [3.76801, 3.31013]] },
    { id: 'T12', y_m: 2.02131, outline: [[4.12835, 3.56074], [3.49978, 4.83955], [3.11641, 4.59029], [3.9414, 3.44695]] },
    { id: 'T13', y_m: 2.18975, outline: [[4.32748, 3.6515], [3.92244, 5.01972], [3.49978, 4.83955], [4.12835, 3.56074]] },
    { id: 'T14', y_m: 2.35819, outline: [[4.53881, 3.72195], [4.36677, 5.13215], [3.92244, 5.01972], [4.32748, 3.6515]] },
    { id: 'T15', y_m: 2.52663, outline: [[4.76369, 3.75988], [4.82465, 5.18905], [4.36677, 5.13215], [4.53881, 3.72195]] },
    { id: 'T16', y_m: 2.69507, outline: [[4.99669, 3.76123], [5.28523, 5.16873], [4.82465, 5.18905], [4.76369, 3.75988]] },
    { id: 'T17', y_m: 2.86352, outline: [[4.99669, 3.76123], [5.24188, 3.74091], [5.71737, 5.07119], [5.28523, 5.16873]] },
    { id: 'T18', y_m: 3.03196, outline: [[5.71737, 5.07119], [5.24188, 3.74091], [5.52772, 3.67995], [6.13461, 4.93437]] },
  ];

  const byId = new Map(TRACE_TREADS.map((t) => [t.id, t]));
  const treadThickness = 0.078;
  const bevelSize = 0.005;
  // Richer honey-oak end-grain tonal contrast for extruded tread nosing & side bevels (ExtrudeGeometry group 1)
  const stairEndGrainMat = mats.stairWood.clone();
  stairEndGrainMat.color = new THREE.Color('#c89c6a');
  stairEndGrainMat.roughness = 0.54;

  // Build every tread as a true beveled ExtrudeGeometry polygon matching Levy-Stair-Trace.json
  for (const t of TRACE_TREADS) {
    const shape = new THREE.Shape();
    t.outline.forEach(([px, pz], idx) => {
      // rotateX(-PI/2) maps 2D (x, y) -> 3D (x, 0, -y), so use (px, -pz) -> (px, 0, pz)
      if (idx === 0) shape.moveTo(px, -pz);
      else shape.lineTo(px, -pz);
    });
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: treadThickness,
      bevelEnabled: true,
      bevelThickness: bevelSize,
      bevelSize,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);

    // Scale world-space UVs so honey-oak grain reads at crisp architectural plank scale
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.55, uv.getY(i) * 0.55);
    }
    uv.needsUpdate = true;

    const treadMesh = new THREE.Mesh(geo, [mats.stairWood, stairEndGrainMat]);
    treadMesh.position.y = baseY + t.y_m - (treadThickness + bevelSize);
    treadMesh.castShadow = true;
    treadMesh.receiveShadow = true;
    g.add(treadMesh);

    // Subtle recessed dark-bronze architectural nosing shadow groove tucked along the underside perimeter of each honey-oak tread
    const grooveGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.009,
      bevelEnabled: false,
    });
    grooveGeo.rotateX(-Math.PI / 2);
    // Compute centroid so we can shrink slightly inward (creates crisp 1.2 cm shadow-reveal undercut)
    let cx = 0, cz = 0;
    for (const [px, pz] of t.outline) { cx += px; cz += pz; }
    cx /= t.outline.length;
    cz /= t.outline.length;
    const gPos = grooveGeo.attributes.position;
    for (let i = 0; i < gPos.count; i++) {
      gPos.setX(i, cx + (gPos.getX(i) - cx) * 0.965);
      gPos.setZ(i, cz + (gPos.getZ(i) - cz) * 0.965);
    }
    gPos.needsUpdate = true;
    const grooveMesh = new THREE.Mesh(grooveGeo, mats.bronzeMetal);
    grooveMesh.position.y = baseY + t.y_m - treadThickness - bevelSize - 0.007;
    g.add(grooveMesh);
  }

  // Exact outer/inner balustrade edge curves traced directly along the Levy-Stair-Trace.json tread edges
  // GUARD 1: South/Inland Outer Edge (T1A -> T5A -> T6 -> T18 -> Upper Gallery at x=6.18, z=4.95)
  const guard1EdgeXZ: [number, number, number][] = [
    [-0.26, 4.76, 1],
    [0.07, 4.50, 1.5],
    [0.38, 4.23, 2.5],
    [0.72, 4.02, 3.5],
    [0.98, 3.85, 4.5],
    [1.31, 3.75, 5.5],
    [1.61, 3.72, 6.5],
    [1.86, 3.74, 7.5],
    [2.16, 3.82, 8.5],
    [2.42, 4.00, 9.5],
    [2.77, 4.29, 10.5],
    [3.12, 4.59, 11.5],
    [3.50, 4.84, 12.5],
    [3.92, 5.02, 13.5],
    [4.37, 5.13, 14.5],
    [4.82, 5.19, 15.5],
    [5.29, 5.17, 16.5],
    [5.72, 5.07, 17.5],
    [6.13, 4.93, 18.5],
    [6.18, 4.95, 19.0],
  ];

  // GUARD 2: North/Ocean Outer Edge (T1B -> T5B -> T6 -> T18 -> Upper Gallery at x=6.18, z=3.52)
  const guard2EdgeXZ: [number, number, number][] = [
    [4.00, 1.15, 1],
    [3.81, 1.37, 1.5],
    [3.64, 1.61, 2.5],
    [3.53, 1.88, 3.5],
    [3.45, 2.12, 4.5],
    [3.42, 2.35, 5.5],
    [3.42, 2.62, 6.5],
    [3.45, 2.82, 7.5],
    [3.54, 3.03, 8.5],
    [3.60, 3.15, 9.5],
    [3.77, 3.31, 10.5],
    [3.94, 3.45, 11.5],
    [4.13, 3.56, 12.5],
    [4.33, 3.65, 13.5],
    [4.54, 3.72, 14.5],
    [4.76, 3.76, 15.5],
    [5.00, 3.76, 16.5],
    [5.24, 3.74, 17.5],
    [5.53, 3.68, 18.5],
    [6.18, 3.52, 19.0],
  ];

  // GUARD 3: Sculpted Inner Arch Edge (T1A north -> V-crotch saddle on T6 -> T1B west)
  const guard3EdgeXZ: [number, number, number][] = [
    [-0.89, 2.83, 1],
    [-0.52, 2.73, 1.5],
    [-0.15, 2.63, 2.5],
    [0.23, 2.54, 3.5],
    [0.80, 2.39, 4.5],
    [1.31, 2.22, 5.5],
    [1.62, 2.06, 5.85],
    [1.83, 1.86, 5.65],
    [2.16, 1.46, 4.5],
    [2.32, 1.10, 3.5],
    [2.41, 0.80, 2.5],
    [2.48, 0.51, 1.5],
    [2.56, 0.21, 1],
  ];

  // Helper: offset guard control points slightly outward (0.022 m) from tread edge & emit standoff pucks
  const buildGuardPts = (
    edgePts: [number, number, number][],
    outSign: number,
    emitPucks: boolean
  ): { bot: THREE.Vector3[]; top: THREE.Vector3[] } => {
    const bot: THREE.Vector3[] = [];
    const top: THREE.Vector3[] = [];
    for (let i = 0; i < edgePts.length; i++) {
      const [px, pz, stepF] = edgePts[i];
      const prev = edgePts[Math.max(0, i - 1)];
      const next = edgePts[Math.min(edgePts.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dz = next[1] - prev[1];
      const len = Math.hypot(dx, dz) || 1;
      // Right-hand outward normal in XZ
      const nx = (dz / len) * outSign;
      const nz = (-dx / len) * outSign;
      const ox = px + nx * 0.02;
      const oz = pz + nz * 0.02;
      const y = baseY + stepF * rise;
      bot.push(new THREE.Vector3(ox, stepF >= 19 ? upperY : y - 0.044, oz));
      top.push(new THREE.Vector3(ox, (stepF >= 19 ? upperY : y) + 0.955, oz));

      if (emitPucks && i > 0 && i < edgePts.length - 1) {
        const ang = Math.atan2(dx, dz);
        const rubberGasketMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.86, metalness: 0.05 });
        // Brushed-stainless standoff barrel anchored into tread edge
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.046, 12), mats.stainlessSteel);
        barrel.position.set(px + nx * 0.006, y - 0.042, pz + nz * 0.006);
        barrel.rotation.z = Math.PI / 2;
        barrel.rotation.y = ang;
        g.add(barrel);

        // Twin black neoprene rubber isolation gaskets sandwiching both faces of the 16 mm laminated glass
        for (const gOff of [-0.010, 0.010]) {
          const gasket = new THREE.Mesh(new THREE.CylinderGeometry(0.0245, 0.0245, 0.004, 14), rubberGasketMat);
          gasket.position.set(ox + nx * gOff, y - 0.042, oz + nz * gOff);
          gasket.rotation.z = Math.PI / 2;
          gasket.rotation.y = ang;
          g.add(gasket);
        }

        // Beveled brushed-stainless exterior standoff bolt cap with countersunk dark-bronze center pin
        const capOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.025, 0.011, 16), mats.stainlessSteel);
        capOuter.position.set(ox + nx * 0.016, y - 0.042, oz + nz * 0.016);
        capOuter.rotation.z = Math.PI / 2;
        capOuter.rotation.y = ang;
        g.add(capOuter);

        const capDimple = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 10), mats.bronzeMetal);
        capDimple.position.set(ox + nx * 0.022, y - 0.042, oz + nz * 0.022);
        capDimple.rotation.z = Math.PI / 2;
        capDimple.rotation.y = ang;
        g.add(capDimple);
      }
    }
    return { bot, top };
  };

  // Sculpted tapered double glulam stringers swept cleanly underneath the exact trace treads
  const buildTaperedStringer = (pts: THREE.Vector3[], segments: number, baseHalfW = 0.072, midDepth = 0.21, endDepth = 0.13) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const p = curve.getPoint(u);
      const tan = curve.getTangent(u);
      const side = new THREE.Vector3(-tan.z, 0, tan.x);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      else side.normalize();
      // Graceful architectural arch-beam taper (deepest through mid-span, sleek at floor & landing)
      const belly = Math.sin(u * Math.PI);
      const depth = endDepth + (midDepth - endDepth) * belly;
      const hw = baseHalfW * (0.9 + 0.15 * belly);
      const topY = p.y;
      const botY = p.y - depth;

      // 4 corners: 0=top+side, 1=top-side, 2=bot-side, 3=bot+side
      positions.push(
        p.x + side.x * hw, topY, p.z + side.z * hw,
        p.x - side.x * hw, topY, p.z - side.z * hw,
        p.x - side.x * hw, botY, p.z - side.z * hw,
        p.x + side.x * hw, botY, p.z + side.z * hw
      );
    }

    const pushQuad = (a: number, b: number, c: number, d: number) => {
      indices.push(a, b, c, a, c, d);
    };
    for (let i = 0; i < segments; i++) {
      const b = i * 4;
      const n = (i + 1) * 4;
      pushQuad(b + 0, b + 1, n + 1, n + 0); // top
      pushQuad(b + 2, b + 3, n + 3, n + 2); // bottom
      pushQuad(b + 3, b + 0, n + 0, n + 3); // +side
      pushQuad(b + 1, b + 2, n + 2, n + 1); // -side
    }
    pushQuad(0, 3, 2, 1);
    const last = segments * 4;
    pushQuad(last + 0, last + 1, last + 2, last + 3);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mats.glulam);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  };

  // Round 26: Permit A028 Details 4 & 6 + Levy_Stairs_View4_c1.jpg — THREE curved 10x10 laminated timber stringers
  // (STRINGER 1 South/Outer, STRINGER 2 Central Spine merging Branch A & Branch B inner legs, STRINGER 3 North/Outer)
  const lerpXZ = (a: [number, number], b: [number, number], t: number): [number, number] => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  const treadSpanPts3 = (
    id: string,
    sideA: [number, number],
    sideB: [number, number]
  ): [THREE.Vector3, THREE.Vector3, THREE.Vector3] => {
    const tr = byId.get(id)!;
    const y = baseY + tr.y_m - 0.085;
    const [sx, sz] = lerpXZ(sideA, sideB, 0.20);
    const [cx, cz] = lerpXZ(sideA, sideB, 0.50);
    const [nx, nz] = lerpXZ(sideA, sideB, 0.80);
    return [new THREE.Vector3(sx, y, sz), new THREE.Vector3(cx, y, cz), new THREE.Vector3(nx, y, nz)];
  };

  // Upper sweeping flight 3-stringer control points (T6..T18 -> Upper Gallery beam at x = 6.14)
  const upperSpans: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
    treadSpanPts3('T6', [1.61, 3.72], [3.42, 2.62]),
    treadSpanPts3('T8', [2.01, 3.78], [3.49, 2.93]),
    treadSpanPts3('T10', [2.60, 4.14], [3.68, 3.23]),
    treadSpanPts3('T12', [3.31, 4.72], [4.03, 3.51]),
    treadSpanPts3('T14', [4.15, 5.08], [4.43, 3.68]),
    treadSpanPts3('T16', [5.05, 5.18], [4.88, 3.76]),
    treadSpanPts3('T18', [5.92, 5.00], [5.38, 3.71]),
    [
      new THREE.Vector3(6.14, upperY - 0.10, 4.74),
      new THREE.Vector3(6.14, upperY - 0.10, 4.27),
      new THREE.Vector3(6.14, upperY - 0.10, 3.80),
    ],
  ];

  // Branch A control points (T1A..T5A) sweeping seamlessly into Upper Stringers 1 & 2
  const branchASpans: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
    treadSpanPts3('T1A', [-0.60, 2.78], [-0.10, 4.62]),
    treadSpanPts3('T2A', [-0.33, 2.68], [0.22, 4.36]),
    treadSpanPts3('T3A', [0.04, 2.58], [0.55, 4.12]),
    treadSpanPts3('T4A', [0.52, 2.46], [0.85, 3.93]),
    treadSpanPts3('T5A', [1.05, 2.30], [1.14, 3.80]),
  ];
  const anchorAL = branchASpans[0][0].clone().setY(baseY + 0.12);
  const anchorAR = branchASpans[0][2].clone().setY(baseY + 0.12);

  // Branch B control points (T1B..T5B) sweeping seamlessly into Upper Stringers 2 & 3
  const branchBSpans: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
    treadSpanPts3('T1B', [2.52, 0.36], [3.90, 1.26]),
    treadSpanPts3('T2B', [2.45, 0.66], [3.72, 1.49]),
    treadSpanPts3('T3B', [2.36, 0.95], [3.58, 1.74]),
    treadSpanPts3('T4B', [2.24, 1.28], [3.49, 2.00]),
    treadSpanPts3('T5B', [2.00, 1.66], [3.43, 2.24]),
  ];
  const anchorBL = branchBSpans[0][0].clone().setY(baseY + 0.12);
  const anchorBR = branchBSpans[0][2].clone().setY(baseY + 0.12);

  // STRINGER 1 (South/Outer): continuous sculpted 10x10 laminated timber stringer from Branch A outer through T6..T18 to Upper Gallery
  buildTaperedStringer([anchorAR, ...branchASpans.map((s) => s[2]), ...upperSpans.map((s) => s[0])], 80, 0.082, 0.23, 0.14);
  // STRINGER 2 (Central Spine): Branch A inner leg sweeps continuously into the central upper spine stringer through T6..T18 to Upper Gallery
  buildTaperedStringer([anchorAL, ...branchASpans.map((s) => s[0]), ...upperSpans.map((s) => s[1])], 80, 0.080, 0.22, 0.135);
  // Branch B inner leg converges smoothly into STRINGER 2 (Central Spine) beneath the Y-bifurcation landing (T6..T8)
  buildTaperedStringer([anchorBL, ...branchBSpans.map((s) => s[0]), upperSpans[0][1].clone(), upperSpans[1][1].clone()], 44, 0.076, 0.21, 0.13);
  // STRINGER 3 (North/Outer): continuous sculpted 10x10 laminated timber stringer from Branch B outer through T6..T18 to Upper Gallery
  buildTaperedStringer([anchorBR, ...branchBSpans.map((s) => s[2]), ...upperSpans.map((s) => s[2])], 80, 0.082, 0.23, 0.14);

  // Twin floor anchor plinth blocks w/ flanged dark-bronze steel base-shoe knife-plate gussets & brushed-brass hex bolts
  const addSteelKnifePlateGusset = (
    px: number,
    py: number,
    pz: number,
    yaw: number,
    isUpperLanding: boolean
  ) => {
    const kg = new THREE.Group();
    kg.position.set(px, py, pz);
    kg.rotation.y = yaw;
    if (isUpperLanding) {
      // Heavy welded dark-bronze backing flange bolted flush to upper mezzanine beam fascia
      const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.30, 0.24), mats.bronzeMetal);
      backPlate.position.set(0.01, -0.06, 0);
      backPlate.castShadow = true;
      kg.add(backPlate);
      // Twin vertical dark-bronze cheek gusset plates sandwiching the curved glulam stringer end
      for (const sz of [-0.088, 0.088]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.018), mats.bronzeMetal);
        cheek.position.set(-0.15, -0.06, sz);
        cheek.castShadow = true;
        kg.add(cheek);
        // 4 Brushed-brass architectural hex through-bolts on each cheek plate
        for (const [bx, by] of [[-0.08, -0.01], [-0.08, -0.11], [-0.22, -0.01], [-0.22, -0.11]]) {
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 6).rotateX(Math.PI / 2), mats.brushedBrass);
          bolt.position.set(bx, by, sz + (sz > 0 ? 0.012 : -0.012));
          kg.add(bolt);
        }
      }
      // Underside stiffener gusset fin
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.16), mats.bronzeMetal);
      fin.position.set(-0.11, -0.17, 0);
      kg.add(fin);
    } else {
      // Main-floor flanged dark-bronze steel base-shoe knife-plate gusset
      const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.020, 0.24), mats.bronzeMetal);
      basePlate.position.set(0, 0.010, 0);
      kg.add(basePlate);
      // 4 Floor lag bolts in brushed brass
      for (const [lx, lz] of [[-0.10, -0.08], [0.10, -0.08], [-0.10, 0.08], [0.10, 0.08]]) {
        const lag = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.016, 6), mats.brushedBrass);
        lag.position.set(lx, 0.024, lz);
        kg.add(lag);
      }
      // Twin side cheek plates clamping the lower glulam stringer anchor block
      for (const sz of [-0.095, 0.095]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.016), mats.bronzeMetal);
        cheek.position.set(0, 0.09, sz);
        kg.add(cheek);
        for (const bx of [-0.055, 0.055]) {
          const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 6).rotateX(Math.PI / 2), mats.brushedBrass);
          pin.position.set(bx, 0.105, sz + (sz > 0 ? 0.010 : -0.010));
          kg.add(pin);
        }
      }
    }
    g.add(kg);
  };

  for (const [pt, yaw] of [
    [anchorAL, -0.35],
    [anchorAR, -0.35],
    [anchorBL, 1.15],
    [anchorBR, 1.15],
  ] as [THREE.Vector3, number][]) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.24), mats.glulam);
    blk.position.set(pt.x, baseY + 0.07, pt.z);
    blk.castShadow = true;
    blk.receiveShadow = true;
    g.add(blk);
    addSteelKnifePlateGusset(pt.x, baseY, pt.z, yaw, false);
  }
  // Upper mezzanine landing structural knife-plate saddle gussets anchoring all 3 curved laminated timber stringers at x = 6.12
  addSteelKnifePlateGusset(6.12, upperY - 0.06, 4.74, 0.0, true);
  addSteelKnifePlateGusset(6.12, upperY - 0.06, 4.27, 0.0, true);
  addSteelKnifePlateGusset(6.12, upperY - 0.06, 3.80, 0.0, true);

  // Helper: smooth extruded curved laminated glass ribbon between botCurve & topCurve
  const createCurvedGlassRibbon = (
    botCurve: THREE.CatmullRomCurve3,
    topCurve: THREE.CatmullRomCurve3,
    segments: number,
    thickness = 0.016
  ): THREE.BufferGeometry => {
    const halfT = thickness * 0.5;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const b = botCurve.getPoint(u);
      const t = topCurve.getPoint(u);
      const tan = botCurve.getTangent(u);
      const n = new THREE.Vector3(-tan.z, 0, tan.x);
      if (n.lengthSq() < 1e-6) n.set(1, 0, 0);
      else n.normalize();

      positions.push(
        b.x + n.x * halfT, b.y, b.z + n.z * halfT,
        t.x + n.x * halfT, t.y, t.z + n.z * halfT,
        t.x - n.x * halfT, t.y, t.z - n.z * halfT,
        b.x - n.x * halfT, b.y, b.z - n.z * halfT
      );
    }

    const pushQuad = (a: number, b: number, c: number, d: number) => {
      indices.push(a, b, c, a, c, d);
    };

    for (let i = 0; i < segments; i++) {
      const base = i * 4;
      const next = (i + 1) * 4;
      pushQuad(base + 0, next + 0, next + 1, base + 1);
      pushQuad(base + 2, next + 2, next + 3, base + 3);
      pushQuad(base + 1, next + 1, next + 2, base + 2);
      pushQuad(base + 3, next + 3, next + 0, base + 0);
    }
    pushQuad(0, 1, 2, 3);
    const last = segments * 4;
    pushQuad(last + 3, last + 2, last + 1, last + 0);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  // Helper: sleek frameless glass end-edge trim & low-profile brushed-stainless base clamp
  const addEndNewel = (botPt: THREE.Vector3, topPt: THREE.Vector3, groundY: number) => {
    const postBotY = Math.min(botPt.y - 0.035, groundY);
    const postH = topPt.y - postBotY;
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, postH, 8), mats.bronzeMetal);
    edge.position.set(botPt.x, postBotY + postH * 0.5, botPt.z);
    g.add(edge);

    const shoe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.018, 12), mats.stainlessSteel);
    shoe.position.set(botPt.x, postBotY + 0.009, botPt.z);
    g.add(shoe);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), mats.stairWood);
    cap.position.copy(topPt);
    cap.castShadow = true;
    g.add(cap);
  };

  // Helper: continuous curved wood handrail + recessed warm A007/A008 LED + curved laminated glass ribbon
  const buildContinuousGuard = (
    topPts: THREE.Vector3[],
    botPts: THREE.Vector3[],
    segments: number,
    seamCount: number,
    startGroundY: number,
    endGroundY: number
  ) => {
    const topCurve = new THREE.CatmullRomCurve3(topPts, false, 'centripetal', 0.5);
    const botCurve = new THREE.CatmullRomCurve3(botPts, false, 'centripetal', 0.5);

    const rail = new THREE.Mesh(new THREE.TubeGeometry(topCurve, segments, 0.034, 14, false), mats.stairWood);
    rail.castShadow = true;
    g.add(rail);

    const ledSamples: THREE.Vector3[] = [];
    const ledSteps = Math.max(28, Math.floor(segments * 0.8));
    for (let i = 0; i <= ledSteps; i++) {
      const u = 0.015 + (i / ledSteps) * 0.97;
      const p = topCurve.getPoint(u);
      ledSamples.push(new THREE.Vector3(p.x, p.y - 0.034, p.z));
    }
    const ledCurve = new THREE.CatmullRomCurve3(ledSamples, false, 'centripetal', 0.5);
    const led = new THREE.Mesh(new THREE.TubeGeometry(ledCurve, ledSteps, 0.0115, 8, false), mats.coveGlow);
    g.add(led);

    const glassTopPts = topPts.map((p) => new THREE.Vector3(p.x, p.y - 0.016, p.z));
    const glassTopCurve = new THREE.CatmullRomCurve3(glassTopPts, false, 'centripetal', 0.5);
    const glassGeo = createCurvedGlassRibbon(botCurve, glassTopCurve, segments, 0.016);
    const glassMesh = new THREE.Mesh(glassGeo, mats.balustradeGlass);
    g.add(glassMesh);

    // Brushed-stainless top-edge glazing bevel channel & crisp bottom polished edge highlight along curved Starphire glass
    const topBevel = new THREE.Mesh(new THREE.TubeGeometry(glassTopCurve, segments, 0.0082, 8, false), mats.stainlessSteel);
    g.add(topBevel);
    const botEdgeHighlight = new THREE.Mesh(
      new THREE.TubeGeometry(botCurve, segments, 0.0052, 6, false),
      mats.stainlessSteel
    );
    g.add(botEdgeHighlight);

    for (let s = 1; s < seamCount; s++) {
      const u = s / seamCount;
      const bp = botCurve.getPoint(u);
      const tp = glassTopCurve.getPoint(u);
      const h = tp.y - bp.y;
      const seam = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, h, 6), mats.stainlessSteel);
      seam.position.set((bp.x + tp.x) * 0.5, (bp.y + tp.y) * 0.5, (bp.z + tp.z) * 0.5);
      g.add(seam);
    }

    addEndNewel(botPts[0], topPts[0], startGroundY);
    addEndNewel(botPts[botPts.length - 1], topPts[topPts.length - 1], endGroundY);
  };

  // Emit all 3 exact trace-aligned continuous guards
  const g1 = buildGuardPts(guard1EdgeXZ, -1, true);
  buildContinuousGuard(g1.top, g1.bot, 96, 10, baseY + rise - 0.085, upperY);

  const g2 = buildGuardPts(guard2EdgeXZ, 1, true);
  buildContinuousGuard(g2.top, g2.bot, 96, 10, baseY + rise - 0.085, upperY);

  const g3 = buildGuardPts(guard3EdgeXZ, 1, true);
  buildContinuousGuard(g3.top, g3.bot, 68, 6, baseY + rise - 0.085, baseY + rise - 0.085);

  // 12" High Coral-Stone Planter Wall under the upper flight (A010 Detail 4)
  addBox(g, 2.35, 0.305, 1.25, 4.35, baseY + 0.152, 4.25, mats.coralStone);
  addBox(g, 2.05, 0.08, 0.95, 4.35, baseY + 0.31, 4.25, mats.basaltRock, false, true);

  parent.add(g);
}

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
  // Round 37: Brushed dark-bronze architectural finish for Primary Bath 31 freestanding tub filler
  const tubBrassMat = new THREE.MeshStandardMaterial({
    color: 0x3b332c,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 1.45,
  });
  const fillerCurve = new THREE.CatmullRomCurve3(fillerPts);
  const filler = new THREE.Mesh(new THREE.TubeGeometry(fillerCurve, 28, 0.0185, 14, false), tubBrassMat);
  filler.castShadow = true;
  tubGroup.add(filler);
  // Stepped floor escutcheon flange & standpipe collar ring
  const fillerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.026, 20), tubBrassMat);
  fillerBase.position.set(0.65, 0.013, -0.48);
  tubGroup.add(fillerBase);
  const escRing = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.044, 0.028, 18), tubBrassMat);
  escRing.position.set(0.65, 0.036, -0.48);
  tubGroup.add(escRing);
  const bendCollar = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0045, 8, 16), tubBrassMat);
  bendCollar.rotation.x = Math.PI / 2;
  bendCollar.position.set(0.65, 0.72, -0.48);
  tubGroup.add(bendCollar);
  // Crisp tapered spout aerator nozzle bezel
  const aerator = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.028, 14), tubBrassMat);
  aerator.position.set(0.518, 0.816, -0.236);
  aerator.rotation.x = 0.52;
  aerator.rotation.z = 0.25;
  tubGroup.add(aerator);
  // Hand-shower cradle, vertical wand, curved diverter lever & draped braided-brass hose built in furniture.ts tubAcc

  parent.add(tubGroup);
}

// Round 26: 7 ft (2.13 m) Exterior Matte Dark-Steel Spiral Stair — Exact 18 Risers at 7.00" (0.1778 m)
// Verified directly against Permit 4/A010 (126" rise / 18 = 7.0" exact) and Jan 18, 2026 site photo IMG_1354.jpeg
// Features: matte dark-steel center mast, 17 wedge-shaped dark-steel tread pans + upper landing sector,
// continuous helical dark-steel outer stringer & handrail, and thin vertical dark-steel balusters!
function buildExteriorSpiralStair(parent: THREE.Object3D, x: number, z: number, mats: MaterialLibrary) {
  const g = new THREE.Group();
  const baseY = LEVELS.MAIN;
  const totalH = LEVELS.UPPER - LEVELS.MAIN; // exact 3.2004 m = 126.0"
  const radius = 1.067; // exact 7'-0" diameter (3'-6" radius)
  g.position.set(x, baseY, z);

  // Matte dark-steel central structural column with top cap & bolted base flange
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, totalH + 1.12, 20), mats.darkSteel);
  pole.position.y = (totalH + 1.12) / 2;
  pole.castShadow = true;
  g.add(pole);
  const poleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.025, 20), mats.darkSteel);
  poleCap.position.y = totalH + 1.13;
  g.add(poleCap);
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.04, 20), mats.darkSteel);
  flange.position.y = 0.02;
  g.add(flange);

  const rises = 18; // exact 18 risers @ 7.00" (0.1778 m) -> 17 wedge treads + top landing
  const totalSweep = Math.PI * 1.85; // ~333 deg helical ascent matching 4/A010 & IMG_1354.jpeg
  const stepAng = totalSweep / rises;
  const outerStringerPts: THREE.Vector3[] = [];
  const railPts: THREE.Vector3[] = [];

  // Reusable radial pie-wedge dark-steel tread pan geometry
  const makeWedgeGeo = (arcSpan: number, innerR: number, outerR: number, thickness: number) => {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, outerR, -arcSpan * 0.5, arcSpan * 0.5, false);
    sh.absarc(0, 0, innerR, arcSpan * 0.5, -arcSpan * 0.5, true);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 1,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  };
  const treadWedgeGeo = makeWedgeGeo(stepAng * 1.16, 0.085, radius - 0.015, 0.038);
  const landingWedgeGeo = makeWedgeGeo(stepAng * 2.2, 0.085, radius + 0.04, 0.052);
  const balusterGeo = new THREE.CylinderGeometry(0.009, 0.009, 1.06, 8);

  for (let i = 0; i <= rises; i++) {
    const t = i / rises;
    const ang = t * totalSweep;
    const y = t * totalH; // exact i * 0.1778 m (7.00")

    outerStringerPts.push(new THREE.Vector3(Math.cos(ang) * radius, y - 0.035, Math.sin(ang) * radius));
    railPts.push(new THREE.Vector3(Math.cos(ang) * radius, y + 1.02, Math.sin(ang) * radius));

    if (i > 0 && i < rises) {
      // Dark-steel radial wedge tread pan with crisp structural underside stiffener
      const tread = new THREE.Mesh(treadWedgeGeo, mats.darkSteel);
      tread.position.y = y - 0.038;
      tread.rotation.y = -ang;
      tread.castShadow = true;
      tread.receiveShadow = true;
      g.add(tread);
    } else if (i === rises) {
      // Top dark-steel landing sector flush with Upper Level U
      const landing = new THREE.Mesh(landingWedgeGeo, mats.darkSteel);
      landing.position.y = totalH - 0.052;
      landing.rotation.y = -ang;
      landing.castShadow = true;
      landing.receiveShadow = true;
      g.add(landing);
    }

    // Two slim vertical dark-steel balusters per tread (~3.8" spacing, matching IMG_1354.jpeg)
    if (i < rises) {
      for (const sub of [0.25, 0.75]) {
        const bt = (i + sub) / rises;
        const bAng = bt * totalSweep;
        const bY = bt * totalH;
        const baluster = new THREE.Mesh(balusterGeo, mats.darkSteel);
        baluster.position.set(Math.cos(bAng) * radius, bY + 0.49, Math.sin(bAng) * radius);
        baluster.castShadow = true;
        g.add(baluster);
      }
    }
  }

  // Continuous helical outer matte dark-steel stringer ribbon
  const stringerMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerStringerPts), 72, 0.044, 8, false),
    mats.darkSteel
  );
  stringerMesh.castShadow = true;
  g.add(stringerMesh);

  // Continuous helical matte dark-steel top handrail
  const railMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 72, 0.022, 10, false),
    mats.darkSteel
  );
  railMesh.castShadow = true;
  g.add(railMesh);

  // Ground-level honed coral-stone structural plinth supporting the exterior spiral stair landing down to grade
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(radius + 0.36, radius + 0.42, baseY, 28),
    mats.coralStone
  );
  plinth.position.y = -baseY / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Permit A010 Section 4: "12" HIGH CORAL STONE WALL PLANTER UNDER STAIRS" (0.305 m honed coral curb + dark volcanic soil + Heliconia & sword ferns)
  const curbH = 0.305;
  const curbOuterR = radius + 0.24;
  const curbInnerR = radius + 0.06;
  const planterArcStart = 0.72; // leave clean entry opening at Tread 1 (ang = 0..0.72)
  const planterArcLen = Math.PI * 2 - 0.92;
  const arcSegs = 22;
  const curbWall = new THREE.Mesh(
    new THREE.CylinderGeometry(curbOuterR, curbOuterR + 0.02, curbH, arcSegs, 1, false, planterArcStart, planterArcLen),
    mats.coralStone
  );
  curbWall.position.y = curbH / 2;
  curbWall.castShadow = true;
  curbWall.receiveShadow = true;
  g.add(curbWall);

  // Overhanging honed coral-stone coping cap along the 12" planter curb
  const copingShape = new THREE.Shape();
  copingShape.absarc(0, 0, curbOuterR + 0.035, 0, planterArcLen, false);
  copingShape.absarc(0, 0, curbInnerR - 0.02, planterArcLen, 0, true);
  copingShape.closePath();
  const copingGeo = new THREE.ExtrudeGeometry(copingShape, { depth: 0.048, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
  copingGeo.rotateX(-Math.PI / 2);
  const copingMesh = new THREE.Mesh(copingGeo, mats.coralStone);
  copingMesh.position.y = curbH - 0.005;
  copingMesh.rotation.y = Math.PI / 2 - planterArcStart;
  copingMesh.castShadow = true;
  copingMesh.receiveShadow = true;
  g.add(copingMesh);

  // Rich dark volcanic planting soil bed inside the 12" coral planter
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x34281e, roughness: 0.96, metalness: 0.0 });
  const soilBed = new THREE.Mesh(
    new THREE.CylinderGeometry(curbInnerR + 0.02, curbInnerR + 0.02, curbH - 0.05, 22, 1, false, planterArcStart, planterArcLen),
    soilMat
  );
  soilBed.position.y = (curbH - 0.05) / 2;
  soilBed.receiveShadow = true;
  g.add(soilBed);

  // Lush tropical Heliconia / red ginger blooms & layered sword ferns tucked beneath the spiral stair
  const fernDarkMat = new THREE.MeshStandardMaterial({ color: 0x2a6626, roughness: 0.62, side: THREE.DoubleSide });
  const fernBrightMat = new THREE.MeshStandardMaterial({ color: 0x3f8430, roughness: 0.56, side: THREE.DoubleSide });
  const heliconiaRedMat = new THREE.MeshStandardMaterial({ color: 0xd93822, roughness: 0.42, metalness: 0.04 });
  const heliconiaGoldMat = new THREE.MeshStandardMaterial({ color: 0xefb42c, roughness: 0.45, metalness: 0.04 });

  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.08, 0.24, 0.05, 0.56);
  frondShape.quadraticCurveTo(0, 0.72, -0.05, 0.56);
  frondShape.quadraticCurveTo(-0.08, 0.24, 0, 0);
  const frondGeo = new THREE.ShapeGeometry(frondShape, 6);

  for (let p = 0; p < 16; p++) {
    const pAng = planterArcStart + 0.22 + (p / 15) * (planterArcLen - 0.44);
    const pr = 0.46 + (p % 3) * 0.24;
    const fx = Math.sin(pAng) * pr;
    const fz = Math.cos(pAng) * pr;
    const clump = new THREE.Group();
    clump.position.set(fx, curbH - 0.04, fz);
    for (let f = 0; f < 5; f++) {
      const leaf = new THREE.Mesh(frondGeo, f % 2 === 0 ? fernDarkMat : fernBrightMat);
      const scale = 0.68 + ((p + f) % 4) * 0.14;
      leaf.scale.set(scale, scale, scale);
      leaf.rotation.y = (f / 5) * Math.PI * 2 + p * 0.4;
      leaf.rotation.x = 0.48 + (f % 3) * 0.16;
      leaf.castShadow = true;
      clump.add(leaf);
    }
    // Tall vibrant Hawaiian Heliconia / red ginger bract spikes on outer clusters
    if (p % 3 === 1) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.66, 6), fernDarkMat);
      stem.position.y = 0.33;
      clump.add(stem);
      const bract = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.22, 6), p % 2 === 0 ? heliconiaGoldMat : heliconiaRedMat);
      bract.position.y = 0.68;
      bract.rotation.z = 0.16;
      clump.add(bract);
    }
    g.add(clump);
  }

  parent.add(g);
}

// =========================================================================
// MAIN HOUSE BUILDER — JOE LANCOR'S LEVY RESIDENCE ("THE LANAI AT VELZYLAND")
// =========================================================================
export function buildHouse(scene: THREE.Scene, mats: MaterialLibrary): HouseSystem {
  const root = new THREE.Group();
  const sliders: SliderPanel[] = [];
  const F = LEVELS.MAIN;  // 2.4384 m (+22.5')
  const G = LEVELS.GUEST; // 2.7432 m (+23.5')
  const U = LEVELS.UPPER; // 5.6388 m (+33.0')

  // =========================================================================
  // 1. GROUND LEVEL (y = 0.0, +14.5 ft) — A002 Garage (5x D1 + 4x D2), Plinths, Garden & Beach Stairs
  // =========================================================================
  // Honed coral-stone undercroft / breakaway screen wall under Main Bays
  addBox(root, 20.0, F - 0.22, 13.4, 9.0, (F - 0.22) / 2, 0.2, mats.coralStone);
  // Permit A002/A003 ground piers on line A.1: Grid 6 under Lower Terrace, Grid 7 & 8 under East Lanai deck (no orphan Grid 5 stump)
  addBox(root, 0.52, 1.84, 0.52, 6.096, 0.92, -10.35, mats.concrete);
  addBox(root, 0.52, F - 0.22, 0.52, 12.192, (F - 0.22) / 2, -10.35, mats.concrete);
  addBox(root, 0.52, F - 0.22, 0.52, 18.29, (F - 0.22) / 2, -10.35, mats.concrete);
  // Round 34 (A002): Board-formed concrete pier chamfered base plinths, bronze bearing collars & under-deck 2700K breezeway downlights
  for (const [px, ph] of [[6.096, 1.84], [12.192, F - 0.22], [18.29, F - 0.22]] as const) {
    addBox(root, 0.64, 0.16, 0.64, px, 0.08, -10.35, mats.concrete, true, true);
    addBox(root, 0.58, 0.045, 0.58, px, 0.182, -10.35, mats.concrete, false, true);
    addBox(root, 0.58, 0.055, 0.58, px, ph - 0.028, -10.35, mats.bronzeMetal, false, true);
  }
  for (const [bx, bz] of [
    [3.05, -8.2], [9.14, -8.2], [15.24, -8.2],
    [18.28, -7.8], [18.28, -3.05], [18.28, 3.05],
  ] as const) {
    addSoffitDownlight(root, bx, F - 0.23, bz, mats);
  }

  // Garage (x: -22.411..-5.352, z: -0.177..6.092)
  const garW = 17.06;
  const garD = 6.27;
  const garCX = -13.88;
  const garCZ = 2.96;
  addBox(root, garW, G - 0.24, garD, garCX, (G - 0.24) / 2, garCZ, mats.coralStone);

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

  // Round 22: Crisp architectural dark-bronze slotted linear trench drain & concrete apron curb along garage threshold (z = 6.465)
  {
    const drainX1 = -22.25;
    const drainX2 = -6.05;
    const drainLen = drainX2 - drainX1;
    const drainCX = (drainX1 + drainX2) * 0.5;
    const drainZ = 6.465;
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xb5ada0, roughness: 0.90, metalness: 0.02 });
    const drainTroughMat = new THREE.MeshStandardMaterial({ color: 0x0d0c0b, roughness: 0.98, metalness: 0.05 });
    // Continuous cast-concrete apron curb framing both sides of the linear trench drain cleanly above the motor court (y = 0.008)
    addBox(root, drainLen + 0.18, 0.018, 0.075, drainCX, 0.011, drainZ - 0.132, curbMat, false, true);
    addBox(root, drainLen + 0.18, 0.016, 0.075, drainCX, 0.010, drainZ + 0.132, curbMat, false, true);
    // Deep recessed dark shadow trough
    addBox(root, drainLen, 0.012, 0.165, drainCX, 0.013, drainZ, drainTroughMat, false, true);
    // Crisp dark-bronze outer L-angle perimeter frame rails & end caps
    addBox(root, drainLen + 0.05, 0.018, 0.026, drainCX, 0.018, drainZ - 0.092, mats.bronzeMetal, false, true);
    addBox(root, drainLen + 0.05, 0.018, 0.026, drainCX, 0.018, drainZ + 0.092, mats.bronzeMetal, false, true);
    addBox(root, 0.028, 0.018, 0.21, drainX1 - 0.012, 0.018, drainZ, mats.bronzeMetal, false, true);
    addBox(root, 0.028, 0.018, 0.21, drainX2 + 0.012, 0.018, drainZ, mats.bronzeMetal, false, true);
    // Heel-proof longitudinal dark-bronze support rails & crisp instanced transverse slotted grate bars
    addBox(root, drainLen, 0.012, 0.014, drainCX, 0.021, drainZ - 0.036, mats.bronzeMetal, false, true);
    addBox(root, drainLen, 0.012, 0.014, drainCX, 0.021, drainZ + 0.036, mats.bronzeMetal, false, true);
    const barCount = Math.floor(drainLen / 0.072);
    const barGeo = new THREE.BoxGeometry(0.020, 0.012, 0.168);
    const barInst = new THREE.InstancedMesh(barGeo, mats.bronzeMetal, barCount);
    barInst.receiveShadow = true;
    const dObj = new THREE.Object3D();
    for (let i = 0; i < barCount; i++) {
      dObj.position.set(drainX1 + 0.036 + i * (drainLen / barCount), 0.0215, drainZ);
      dObj.updateMatrix();
      barInst.setMatrixAt(i, dObj.matrix);
    }
    barInst.instanceMatrix.needsUpdate = true;
    root.add(barInst);
  }
  buildSwingDoor(root, -11.4, 0, -0.19, 0.914, 2.032, 'x', mats, 0.0);
  buildSwingDoor(root, -5.36, 0, 2.4, 0.914, 2.032, 'z', mats, 0.0);

  // Dark-Bronze Architectural Up/Down Exterior Wall Sconces (wired into dynamic mats.coveGlow)
  const addExteriorSconce = (sx: number, sy: number, sz: number, rotY = 0) => {
    const sc = new THREE.Group();
    sc.position.set(sx, sy, sz);
    sc.rotation.y = rotY;
    // Recessed wall mounting backplate
    addBox(sc, 0.10, 0.24, 0.025, 0, 0, 0.012, mats.bronzeMetal, false, false);
    // Architectural cylindrical/rectangular dark-bronze up/down lantern body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.28, 12), mats.bronzeMetal);
    body.position.set(0, 0, 0.085);
    body.castShadow = true;
    sc.add(body);
    // Top & bottom warm 2700K frosted glass diffuser lenses
    for (const dy of [-0.145, 0.145]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.016, 12), mats.coveGlow);
      lens.position.set(0, dy, 0.085);
      sc.add(lens);
    }
    root.add(sc);
  };

  // Garage motor-court piers (4 sconces framing the 3 inland D1 sectional cedar garage doors)
  for (const gx of [-21.62, -17.98, -14.32, -10.68]) {
    addExteriorSconce(gx, 1.88, 6.10, 0);
  }
  // Arrival Entry Door & Study 26 south arrival coral-stone piers
  addExteriorSconce(-0.14, F + 1.88, 6.24, 0);
  addExteriorSconce(1.84, F + 1.88, 6.24, 0);
  addExteriorSconce(-0.10, F + 1.86, 9.40, 0);
  addExteriorSconce(4.55, F + 1.86, 9.40, 0);
  // Main Lanai oceanfront coral-stone columns (mounted neatly on sheltered inland face)
  for (const lx of [0.0, 6.096, 12.192, 18.288]) {
    addExteriorSconce(lx, F + 2.02, -10.09, 0);
  }

  // Permit A009 Section 1: Ground-Level Horizontal Spaced Western Red Cedar Breakaway Ventilation Screen Walls
  const addCedarScreenBay = (cx: number, cz: number, w: number, h: number, axis: 'x' | 'z') => {
    const sg = new THREE.Group();
    sg.position.set(cx, 0, cz);
    if (axis === 'z') sg.rotation.y = Math.PI / 2;
    // Vertical dark-bronze end stiles
    addBox(sg, 0.055, h, 0.075, -w / 2 + 0.028, h / 2, 0, mats.bronzeMetal, false, false);
    addBox(sg, 0.055, h, 0.075, w / 2 - 0.028, h / 2, 0, mats.bronzeMetal, false, false);
    const slats = Math.floor((h - 0.14) / 0.13);
    for (let i = 0; i < slats; i++) {
      const sy = 0.10 + i * 0.13;
      addBox(sg, w - 0.10, 0.078, 0.036, 0, sy, 0, mats.cedarTG, false, true);
    }
    root.add(sg);
  };
  // Ground-level horizontal cedar privacy/ventilation screen bays under the Main Lanai & east flank (A009/A010)
  addCedarScreenBay(3.05, -6.12, 4.9, F - 0.24, 'x');
  addCedarScreenBay(9.14, -6.12, 4.9, F - 0.24, 'x');
  addCedarScreenBay(18.28, -3.05, 5.1, F - 0.24, 'z');
  // Round 34 (A002/A009): Additional horizontal Western Red Cedar breakaway ventilation screen bays + Garage 03 service sconces & apron
  addCedarScreenBay(15.24, -6.12, 4.9, F - 0.24, 'x');
  addCedarScreenBay(18.28, 3.05, 4.9, F - 0.24, 'z');
  addCedarScreenBay(-9.0, -0.22, 5.4, G - 0.26, 'x');
  // Exterior bronze sconces flanking Garage 03 D2 pedestrian service doors
  addExteriorSconce(-8.0, 1.88, 6.10, 0);
  addExteriorSconce(-5.65, 1.88, 6.10, 0);
  // Finished troweled-concrete motor court apron slab cleanly beneath the linear trench drain curb (y = 0.004)
  {
    const apronMat = new THREE.MeshStandardMaterial({ color: 0xc2b9ab, roughness: 0.92, metalness: 0.02 });
    addBox(root, 17.2, 0.008, 2.55, -13.9, 0.004, 7.38, apronMat, false, true);
  }
  // Warm 2700K recessed linear LED strip tucked beneath Guest Wing deck fascia illuminating the 3 cedar garage doors at twilight
  addBox(root, 16.4, 0.018, 0.026, -13.9, G - 0.258, 6.26, mats.coveGlow, false, false);
  // Honed coral-stone ground-entry plinth trim along exposed undercroft east & ocean base (proud 2.5 cm, zero z-fighting)
  addBox(root, 20.06, 0.14, 0.05, 9.0, 0.07, -6.525, mats.coralStone, false, true);
  addBox(root, 0.05, 0.14, 13.46, 19.025, 0.07, 0.2, mats.coralStone, false, true);

  // Hawaiian moss-rock fieldstone garden planter retaining walls flanking the Garden Stair (entry4.jpg & A009)
  addBox(root, 9.6, 1.02, 1.55, -8.1, 0.51, 10.6, mats.mossRock);
  addBox(root, 9.72, 0.07, 1.66, -8.1, 1.055, 10.6, mats.coralStone);
  addBox(root, 10.8, 1.02, 1.55, 4.9, 0.51, 10.6, mats.mossRock);
  addBox(root, 10.92, 0.07, 1.66, 4.9, 1.055, 10.6, mats.coralStone);
  // Recessed warm 2700K under-coping LED accent strips tucked cleanly beneath honed coral capstones
  addBox(root, 9.35, 0.016, 0.022, -8.1, 1.012, 11.39, mats.coveGlow, false, false);
  addBox(root, 10.55, 0.016, 0.022, 4.9, 1.012, 11.39, mats.coveGlow, false, false);

  // Weathered dark-bronze architectural entry plaque mounted flush on east moss-rock retaining wall beside Garden Stair
  {
    const plaqueCanvas = document.createElement('canvas');
    plaqueCanvas.width = 512;
    plaqueCanvas.height = 256;
    const pctx = plaqueCanvas.getContext('2d')!;
    // Patinated dark architectural bronze background w/ subtle hand-rubbed tonal grain
    const pGrad = pctx.createLinearGradient(0, 0, 512, 256);
    pGrad.addColorStop(0, '#2e2720');
    pGrad.addColorStop(0.5, '#3b3228');
    pGrad.addColorStop(1, '#26201a');
    pctx.fillStyle = pGrad;
    pctx.fillRect(0, 0, 512, 256);
    // Double inlaid brushed-brass hairline border
    pctx.strokeStyle = '#c9a66b';
    pctx.lineWidth = 4;
    pctx.strokeRect(18, 18, 476, 220);
    pctx.strokeStyle = 'rgba(201, 166, 107, 0.45)';
    pctx.lineWidth = 1.5;
    pctx.strokeRect(28, 28, 456, 200);
    // Architectural serif lettering
    pctx.fillStyle = '#dec088';
    pctx.textAlign = 'center';
    pctx.font = '600 44px Georgia, serif';
    pctx.fillText('THE LANAI', 256, 114);
    // Thin center brass divider
    pctx.fillStyle = '#b9935a';
    pctx.fillRect(156, 134, 200, 2);
    pctx.fillStyle = '#cdb07a';
    pctx.font = '500 22px "Helvetica Neue", Arial, sans-serif';
    pctx.fillText('VELZYLAND  ·  PUPUKEA', 256, 174);

    const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.44,
      metalness: 0.72,
    });
    const plaqueGroup = new THREE.Group();
    plaqueGroup.position.set(-6.15, 0.56, 11.39);
    // Beveled dark-bronze architectural backing plate
    const backing = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.022), mats.bronzeMetal);
    backing.castShadow = true;
    plaqueGroup.add(backing);
    // Engraved bronze front face
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.80, 0.38), plaqueMat);
    face.position.z = 0.012;
    plaqueGroup.add(face);
    // 4 Corner countersunk brushed-brass architectural standoff pins
    for (const [sx, sy] of [[-0.35, -0.145], [0.35, -0.145], [-0.35, 0.145], [0.35, 0.145]]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.012, 10).rotateX(Math.PI / 2), mats.brushedBrass);
      pin.position.set(sx, sy, 0.013);
      plaqueGroup.add(pin);
    }
    root.add(plaqueGroup);
  }

  // 3-Tier Architectural Wet Volcanic-Basalt Cascading Entry Water Feature beside Garden Stair (entry4.jpg!)
  const cascadeBaseX = -4.25;
  const cascadeBaseZ = 11.65;
  const wetBasaltMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#23262a'),
    normalMap: mats.basaltRock.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.22,
    metalness: 0.05,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.95,
  });
  const pebbleBedMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1c1f22'),
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
  });
  const deepCascadeWaterMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c4f58'),
    roughness: 0.08,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.74,
    envMapIntensity: 1.15,
  });
  const waterCurtainMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#6ec0ca'),
    roughness: 0.10,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.25,
  });
  const cascadeFoamMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#edf5f7'),
    roughness: 0.42,
    metalness: 0.0,
    transparent: true,
    opacity: 0.78,
  });

  // Recessed dark river-pebble catch basin at bottom of cascade (outer basalt curb + recessed pebble bed + translucent teal water)
  addBox(root, 2.86, 0.11, 2.02, cascadeBaseX, 0.055, cascadeBaseZ - 0.14, wetBasaltMat);
  // Raised perimeter basalt coping walls framing the recessed catch pool
  addBox(root, 2.86, 0.13, 0.16, cascadeBaseX, 0.155, cascadeBaseZ + 0.79, wetBasaltMat);
  addBox(root, 0.16, 0.13, 1.86, cascadeBaseX - 1.35, 0.155, cascadeBaseZ - 0.14, wetBasaltMat);
  addBox(root, 0.16, 0.13, 1.86, cascadeBaseX + 1.35, 0.155, cascadeBaseZ - 0.14, wetBasaltMat);
  // Recessed dark river-pebble catch basin floor + smooth wet volcanic cobbles
  addBox(root, 2.54, 0.025, 1.66, cascadeBaseX, 0.118, cascadeBaseZ - 0.10, pebbleBedMat, false, true);
  const cobbleGeo = new THREE.SphereGeometry(0.058, 10, 7);
  for (let p = 0; p < 44; p++) {
    const px = cascadeBaseX + (((p * 73) % 100) / 100 - 0.5) * 2.34;
    const pz = cascadeBaseZ + 0.18 + (((p * 41) % 100) / 100) * 0.48;
    const cob = new THREE.Mesh(cobbleGeo, pebbleBedMat);
    const sx = 0.75 + ((p * 29) % 10) * 0.06;
    const sz = 0.70 + ((p * 17) % 10) * 0.055;
    cob.scale.set(sx, 0.36, sz);
    cob.position.set(px, 0.136, pz);
    cob.rotation.y = p * 0.9;
    root.add(cob);
  }
  // Deep translucent teal-emerald water surface over the pebble catch basin
  const catchWater = new THREE.Mesh(new THREE.PlaneGeometry(2.54, 1.68).rotateX(-Math.PI / 2), deepCascadeWaterMat);
  catchWater.position.set(cascadeBaseX, 0.182, cascadeBaseZ - 0.10);
  root.add(catchWater);

  for (let t = 0; t < 3; t++) {
    const tierW = 2.48 - t * 0.20;
    const tierH = 0.44 + (2 - t) * 0.35;
    const tierZ = cascadeBaseZ - (2 - t) * 0.46;
    // Wet volcanic-basalt weir riser & overhanging bullnose spillway ledge
    addBox(root, tierW, tierH, 0.48, cascadeBaseX, tierH / 2, tierZ, wetBasaltMat);
    addBox(root, tierW + 0.12, 0.058, 0.56, cascadeBaseX, tierH + 0.029, tierZ + 0.01, wetBasaltMat);
    // Low side basalt cheek curbs flanking each spillway basin
    addBox(root, 0.09, 0.036, 0.44, cascadeBaseX - tierW / 2 - 0.01, tierH + 0.068, tierZ - 0.02, wetBasaltMat);
    addBox(root, 0.09, 0.036, 0.44, cascadeBaseX + tierW / 2 + 0.01, tierH + 0.068, tierZ - 0.02, wetBasaltMat);
    // Dark submerged river-pebble basin bed + deep translucent teal-emerald water atop each tier
    addBox(root, tierW - 0.14, 0.014, 0.38, cascadeBaseX, tierH + 0.058, tierZ - 0.01, pebbleBedMat, false, true);
    const tierWater = new THREE.Mesh(
      new THREE.PlaneGeometry(tierW - 0.14, 0.40).rotateX(-Math.PI / 2),
      deepCascadeWaterMat
    );
    tierWater.position.set(cascadeBaseX, tierH + 0.072, tierZ + 0.01);
    root.add(tierWater);

    // Crisp lacy white-foam crest lip right at the overhanging basalt weir edge
    const crestFoam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, tierW - 0.20, 10).rotateZ(Math.PI / 2),
      cascadeFoamMat
    );
    crestFoam.scale.set(1, 0.55, 1.15);
    crestFoam.position.set(cascadeBaseX, tierH + 0.062, tierZ + 0.278);
    root.add(crestFoam);

    // Angled shimmering translucent falling water-curtain sheet over the wet spillway face
    const dropH = t === 2 ? tierH - 0.12 : 0.36;
    const waterCurtain = new THREE.Mesh(new THREE.PlaneGeometry(tierW - 0.22, dropH), waterCurtainMat);
    waterCurtain.position.set(cascadeBaseX, tierH + 0.055 - dropH / 2, tierZ + 0.295);
    waterCurtain.rotation.x = -0.11;
    root.add(waterCurtain);

    // Delicate vertical water-ribbon shimmer streaks & lacy aerated foam plunge collar at base of each drop
    const splashY = t === 2 ? 0.192 : tierH - 0.278;
    const splashZ = tierZ + 0.315;
    for (let s = 0; s < 9; s++) {
      const fx = cascadeBaseX + ((s / 8) - 0.5) * (tierW - 0.36);
      const streak = new THREE.Mesh(
        new THREE.PlaneGeometry(0.028 + (s % 3) * 0.012, dropH * 0.94),
        cascadeFoamMat
      );
      streak.position.set(fx, tierH + 0.05 - dropH / 2, tierZ + 0.302);
      streak.rotation.x = -0.11;
      root.add(streak);

      const foamPuff = new THREE.Mesh(new THREE.SphereGeometry(0.032 + (s % 2) * 0.014, 8, 6), cascadeFoamMat);
      foamPuff.scale.set(2.2, 0.35, 1.15);
      foamPuff.position.set(fx, splashY, splashZ + (s % 2) * 0.018);
      root.add(foamPuff);
    }
  }

  // Subtle architectural contact-AO shadow decals grounding key interior piers & Y-stair base at midday
  const addAO = (x: number, y: number, z: number, w: number, d: number, opacity = 0.58) => {
    const mat = mats.aoShadow.clone();
    mat.opacity = opacity;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat);
    m.position.set(x, y + 0.008, z);
    root.add(m);
  };
  // Ground main interior structural columns on F (Main Floor)
  for (const [cx, cz] of [[0, 0], [6.096, 0], [12.192, 0], [0, -6.096], [6.096, -6.096], [12.192, -6.096], [0, 6.096], [6.096, 6.096]]) {
    addAO(cx, F, cz, 1.50, 1.50, 0.34);
  }
  // Ground Y-staircase lower atrium footprint & planter base
  addAO(1.8, F, 2.2, 4.4, 3.8, 0.36);

  // Round 27: Permit A003 / 6/A017 Confirmed Entry Approach — 10 Risers (9 open-riser honey-teak treads, 6'-0" wide)
  // descending from +22.5' (F = 2.4384 m) upper entry court down to +17.5' (BRIDGE_Y = 0.9144 m) horizontal wood bridge
  // spanning over the wet volcanic-basalt cascade stream, then 4 honed Cut Basalt Walk Stones to the +15.0' arrival court!
  {
    const BRIDGE_Y = 0.9144; // +17.5' exact (3.0 ft above Ground 0.0)
    const stX = -1.97;
    const stW = 1.84; // 6'-0" clear over stringers
    const zTop = 9.06;
    const zBot = 11.80;
    const nRisers = 10;
    const treadRun = (zBot - zTop) / (nRisers - 1);
    const riseH = (F - BRIDGE_Y) / nRisers;

    // 9 open-riser solid honey-teak/ipe plank treads
    for (let i = 0; i < nRisers - 1; i++) {
      const ty = F - (i + 1) * riseH;
      const tz = zTop + (i + 0.5) * treadRun;
      addBox(root, stW, 0.062, treadRun + 0.035, stX, ty - 0.031, tz, mats.teakDeck);
      // Recessed warm 2700K under-tread LED wash every 3rd tread
      if (i % 3 === 1) {
        addBox(root, stW - 0.24, 0.014, 0.018, stX, ty - 0.066, tz + treadRun * 0.44, mats.coveGlow, false, false);
      }
    }

    // Twin sloped dark Douglas-Fir / bronze structural stringers
    const strLen = Math.hypot(zBot - zTop, F - BRIDGE_Y) + 0.14;
    const strSlope = Math.atan2(F - BRIDGE_Y, zBot - zTop);
    for (const sx of [stX - stW / 2 - 0.065, stX + stW / 2 + 0.065]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.26, strLen), mats.glulam);
      stringer.position.set(sx, (F + BRIDGE_Y) / 2 - 0.14, (zTop + zBot) / 2);
      stringer.rotation.x = strSlope;
      stringer.castShadow = true;
      stringer.receiveShadow = true;
      root.add(stringer);
    }

    // Stepped Hawaiian moss-rock cheek walls flanking the 10-riser upper stair (z = 9.06..11.80)
    const cheekTiers: [number, number, number][] = [
      [11.20, 1.18, 1.16],
      [9.92, 1.38, 1.88],
    ];
    for (const cx of [-3.16, -0.78]) {
      for (const [tz, td, th] of cheekTiers) {
        addBox(root, 0.34, th, td, cx, th / 2, tz, mats.mossRock);
        addBox(root, 0.42, 0.062, td + 0.05, cx, th + 0.031, tz, mats.coralStone);
        const outerSign = cx < -2 ? -1 : 1;
        addBox(root, 0.016, 0.014, td - 0.08, cx + outerSign * 0.178, th - 0.008, tz, mats.coveGlow, false, false);
      }
    }

    // Sleek dark-bronze raking stair handrails + taut stainless cables + warm teak top cap rails
    for (const sx of [stX - stW / 2 - 0.055, stX + stW / 2 + 0.055]) {
      for (let k = 0; k < 4; k++) {
        const u = k / 3;
        const pz = zTop + u * (zBot - zTop);
        const py = F - u * (F - BRIDGE_Y);
        addBox(root, 0.044, 0.96, 0.044, sx, py + 0.46, pz, mats.bronzeMetal);
      }
      const capLen = Math.hypot(zBot - zTop, F - BRIDGE_Y) + 0.06;
      const capRail = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.046, capLen), mats.teakDeck);
      capRail.position.set(sx, (F + BRIDGE_Y) / 2 + 0.95, (zTop + zBot) / 2);
      capRail.rotation.x = strSlope;
      capRail.castShadow = true;
      root.add(capRail);
      for (let c = 1; c <= 5; c++) {
        const cable = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, capLen - 0.04), mats.stainlessSteel);
        cable.position.set(sx, (F + BRIDGE_Y) / 2 + c * 0.155, (zTop + zBot) / 2);
        cable.rotation.x = strSlope;
        root.add(cable);
      }
    }

    // ---- +17.5' (y = 0.9144 m) Horizontal Western Red Cedar / Honey-Teak Wood Bridge ("BRIDGE" on A003) ----
    const bx0 = -3.00;
    const bx1 = -0.94;
    const bw = bx1 - bx0;
    const bcx = (bx0 + bx1) / 2;
    const bz0 = 11.78;
    const bz1 = 15.85;
    const bd = bz1 - bz0;
    const bcz = (bz0 + bz1) / 2;

    // Main bridge teak deck slab & transverse 2x6 plank relief + bronze drip reveal
    addBox(root, bw, 0.056, bd, bcx, BRIDGE_Y - 0.028, bcz, mats.teakDeck);
    addBox(root, bw + 0.04, 0.022, 0.028, bcx, BRIDGE_Y - 0.052, bz1 + 0.005, mats.bronzeMetal, false, false);
    // 3 longitudinal dark Douglas-Fir structural bridge stringer beams & recessed concrete piers
    for (const beamX of [bx0 + 0.12, bcx, bx1 - 0.12]) {
      addBox(root, 0.14, 0.22, bd - 0.06, beamX, BRIDGE_Y - 0.166, bcz, mats.glulam);
    }
    for (const pierZ of [bz0 + 0.26, bcz, bz1 - 0.26]) {
      addBox(root, bw - 0.08, 0.08, 0.14, bcx, BRIDGE_Y - 0.30, pierZ, mats.glulam);
      for (const pierX of [bx0 + 0.24, bx1 - 0.24]) {
        addBox(root, 0.24, BRIDGE_Y - 0.32, 0.24, pierX, (BRIDGE_Y - 0.32) / 2, pierZ, mats.concrete);
      }
    }
    // Warm 2700K linear under-bridge LED wash reflecting off the wet-basalt stream channel below
    addBox(root, bw - 0.36, 0.016, 0.022, bcx, BRIDGE_Y - 0.26, bcz - 0.5, mats.coveGlow, false, false);
    addBox(root, bw - 0.36, 0.016, 0.022, bcx, BRIDGE_Y - 0.26, bcz + 0.5, mats.coveGlow, false, false);
    // Sleek dark-bronze + taut stainless-cable bridge guardrails with warm 2x10 teak cap rails
    buildCableRailing(root, bx0 + 0.04, bz0 + 0.04, bx0 + 0.04, bz1 - 0.04, BRIDGE_Y, mats, 0.94, true);
    buildCableRailing(root, bx1 - 0.04, bz0 + 0.04, bx1 - 0.04, bz1 - 0.04, BRIDGE_Y, mats, 0.94, true);

    // ---- Wet Volcanic-Basalt Reflection Stream Channel flowing from the 3-tier cascade right under the Wood Bridge! ----
    const streamX0 = -4.25;
    const streamX1 = 0.55;
    const streamW = streamX1 - streamX0;
    const streamCX = (streamX0 + streamX1) / 2;
    const streamZ = 13.35;
    const streamD = 2.45;
    addBox(root, streamW, 0.06, streamD, streamCX, 0.03, streamZ, wetBasaltMat);
    addBox(root, streamW + 0.16, 0.12, 0.14, streamCX, 0.09, streamZ - streamD / 2, wetBasaltMat);
    addBox(root, streamW + 0.16, 0.12, 0.14, streamCX, 0.09, streamZ + streamD / 2, wetBasaltMat);
    addBox(root, 0.14, 0.12, streamD, streamX1 + 0.06, 0.09, streamZ, wetBasaltMat);
    addBox(root, streamW - 0.14, 0.02, streamD - 0.22, streamCX, 0.072, streamZ, pebbleBedMat, false, true);
    const streamWater = new THREE.Mesh(
      new THREE.PlaneGeometry(streamW - 0.14, streamD - 0.22).rotateX(-Math.PI / 2),
      deepCascadeWaterMat
    );
    streamWater.position.set(streamCX, 0.135, streamZ);
    root.add(streamWater);

    // ---- 4 Wide Honed Dark "CUT BASALT WALK STONE" Pads stepping down from the +17.5' Bridge to the +15.0' Arrival Court (A003) ----
    const cutBasaltMat = new THREE.MeshStandardMaterial({
      color: 0x3b4046,
      roughness: 0.68,
      metalness: 0.06,
      normalMap: mats.coralStone.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
    });
    const basaltStones: [number, number, number, number, number][] = [
      // [x0, z0, x1, z1, topY] — subtle A003 westward organic stagger toward the motor court
      [-3.04, 15.88, -0.96, 16.54, BRIDGE_Y - 0.183],
      [-3.40, 16.58, -1.24, 17.44, BRIDGE_Y - 0.366],
      [-3.82, 17.48, -1.62, 18.24, BRIDGE_Y - 0.549],
      [-4.18, 18.28, -1.52, 18.96, BRIDGE_Y - 0.732],
    ];
    for (const [ax, az, bx, bz, topY] of basaltStones) {
      const sw = bx - ax;
      const sd = bz - az;
      const scx = (ax + bx) / 2;
      const scz = (az + bz) / 2;
      // Recessed dark concrete plinth base + crisp overhanging honed cut-basalt top slab
      addBox(root, sw - 0.08, Math.max(0.06, topY - 0.07), sd - 0.08, scx, Math.max(0.06, topY - 0.07) / 2, scz, mats.concrete);
      addBox(root, sw, 0.075, sd, scx, topY - 0.0375, scz, cutBasaltMat);
      // Warm recessed under-lip LED step accent on leading (south) edge
      addBox(root, sw - 0.24, 0.014, 0.018, scx, topY - 0.082, bz - 0.025, mats.coveGlow, false, false);
    }
  }
  // Arrival landing deck at top of Garden Stair + warm horizontal cedar fascia band (entry4.jpg!)
  addBox(root, 5.4, 0.24, 3.2, -1.1, F - 0.12, 7.65, mats.teakDeck);
  addBox(root, 5.48, 0.34, 0.10, -1.1, F - 0.15, 9.26, mats.cedarTG);
  // Warm horizontal cedar fascia beam band wrapping Study 26 / Library 20 arrival pavilion (entry4.jpg!)
  addBox(root, 10.6, 0.32, 0.14, 4.2, F - 0.14, 9.32, mats.cedarTG);
  addBox(root, 11.4, 0.34, 0.26, 3.8, F + 3.46, 9.75, mats.cedarTG);
  addBox(root, 0.24, 0.34, 5.2, -1.8, F + 3.46, 7.2, mats.cedarTG);
  addBox(root, 0.24, 0.34, 5.2, 9.4, F + 3.46, 7.2, mats.cedarTG);
  buildCableRailing(root, -3.75, 9.2, -3.05, 9.2, F, mats);
  buildCableRailing(root, -0.88, 9.2, 1.55, 9.2, F, mats);

  // Beach Stair (x = 18.10, z = -20.60 -> -15.80, 2.40 m wide, 15 rises) + twin sloped teak stringers
  for (let i = 0; i < 15; i++) {
    const y = ((i + 1) / 15) * F;
    const z = -20.6 + (i / 14) * 4.8;
    addBox(root, 2.4, 0.12, 0.35, 18.1, y - 0.06, z, mats.teakDeck);
  }
  {
    const runZ = 4.92;
    const riseY = F - 0.10;
    const strLen = Math.hypot(runZ, riseY);
    const strAngle = Math.atan2(riseY, runZ);
    for (const side of [-1, 1]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, strLen), mats.glulam);
      stringer.position.set(18.10 + side * 1.04, riseY * 0.5 - 0.06, -18.22);
      stringer.rotation.x = -strAngle;
      stringer.castShadow = true;
      stringer.receiveShadow = true;
      root.add(stringer);
    }
  }
  addBox(root, 3.2, 0.24, 5.2, 18.1, F - 0.12, -13.2, mats.teakDeck);

  // Pair of sculpted dark-bronze & slatted-teak coastal path lanterns flanking Beach Stair top landing (wired to mats.coveGlow)
  for (const side of [-1, 1]) {
    const lGroup = new THREE.Group();
    lGroup.position.set(18.10 + side * 1.24, F, -15.62);
    // Recessed dark-bronze square mounting plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.24), mats.bronzeMetal);
    plinth.position.y = 0.0275;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    lGroup.add(plinth);
    // 4 slender dark-bronze structural corner posts
    for (const cx of [-0.092, 0.092]) {
      for (const cz of [-0.092, 0.092]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.44, 0.022), mats.bronzeMetal);
        post.position.set(cx, 0.265, cz);
        post.castShadow = true;
        lGroup.add(post);
      }
    }
    // Horizontal slatted honey-teak coastal louver bands around all 4 faces
    for (let sl = 0; sl < 5; sl++) {
      const sy = 0.11 + sl * 0.078;
      for (const sz of [-0.096, 0.096]) {
        const slatNS = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.026, 0.014), mats.teakDeck);
        slatNS.position.set(0, sy, sz);
        lGroup.add(slatNS);
      }
      for (const sx of [-0.096, 0.096]) {
        const slatEW = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.19), mats.teakDeck);
        slatEW.position.set(sx, sy, 0);
        lGroup.add(slatEW);
      }
    }
    // Warm 2700K glowing frosted-glass diffuser core (tracks Midday/Golden/Twilight via mats.coveGlow)
    const glowCore = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.34, 14), mats.coveGlow);
    glowCore.position.y = 0.265;
    lGroup.add(glowCore);
    // Pitched architectural dark-bronze lantern cap hood with top reveal
    const capBase = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.026, 0.255), mats.bronzeMetal);
    capBase.position.y = 0.498;
    capBase.castShadow = true;
    lGroup.add(capBase);
    const capRoof = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.072, 4), mats.bronzeMetal);
    capRoof.rotation.y = Math.PI / 4;
    capRoof.position.y = 0.546;
    capRoof.castShadow = true;
    lGroup.add(capRoof);
    root.add(lGroup);
  }

  // =========================================================================
  // 2. MAIN LEVEL (F = 2.4384 m, +22.5 ft) — A003 Ocean Bays, Lanai, Atrium, Study 26, Libraries
  // =========================================================================
  // Helper: world-space UV-scaled wide-plank Hawaiian engineered hardwood floor (A019: Living 22, Dining 12, Kitchen 18 = HARDWOOD)
  const addWorldScaledHardwoodSlab = (
    w: number,
    h: number,
    d: number,
    cx: number,
    cy: number,
    cz: number,
    tileMeters = 1.60
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wy = pos.getY(i) + cy;
      const wz = pos.getZ(i) + cz;
      if (Math.abs(norm.getY(i)) > 0.5) {
        uv.setXY(i, wx / tileMeters, wz / tileMeters);
      } else if (Math.abs(norm.getX(i)) > 0.5) {
        uv.setXY(i, wz / tileMeters, wy / tileMeters);
      } else {
        uv.setXY(i, wx / tileMeters, wy / tileMeters);
      }
    }
    uv.needsUpdate = true;
    const m = new THREE.Mesh(geo, mats.hardwoodFloor);
    m.position.set(cx, cy, cz);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  addWorldScaledHardwoodSlab(18.8, 0.22, 12.3, 9.2, F - 0.11, 0.05, 1.60);
  // Study 26 (x = 0..4.55) & Library 20 (x = 4.55..8.30) inland extension floor (z = 6.1..9.35)
  addWorldScaledHardwoodSlab(8.6, 0.22, 3.3, 4.2, F - 0.11, 7.75, 1.60);

  // Helper: world-space UV-scaled teak deck slab so every plank is an exact physical 14 cm width across all bays
  const addWorldScaledDeckSlab = (
    w: number,
    h: number,
    d: number,
    cx: number,
    cy: number,
    cz: number,
    tileMeters = 1.68,
    angleRad = 0
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wy = pos.getY(i) + cy;
      const wz = pos.getZ(i) + cz;
      const ny = Math.abs(norm.getY(i));
      if (ny > 0.5) {
        const rx = wx * cosA - wz * sinA;
        const rz = wx * sinA + wz * cosA;
        uv.setXY(i, rx / tileMeters, rz / tileMeters);
      } else if (Math.abs(norm.getX(i)) > 0.5) {
        uv.setXY(i, wz / tileMeters, wy / tileMeters);
      } else {
        uv.setXY(i, wx / tileMeters, wy / tileMeters);
      }
    }
    uv.needsUpdate = true;
    const m = new THREE.Mesh(geo, mats.teakDeckWorld);
    m.position.set(cx, cy, cz);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // Round 27: Permit A003 Oceanfront Diagonal-Mitered Honey-Teak Lanai Deck + Two 12" Steps (DN) + Honed Coral-Stone Lower Terrace (+20.67')
  const TERRACE_Y = 1.881; // +20.67' exact (6.17 * FT)
  // West/Living covered main lanai (x = -2.10..8.40, z = -9.60..-6.10): 45° diagonal honey-teak planking stepping down to Lower Terrace
  addWorldScaledDeckSlab(10.50, 0.22, 3.50, 3.15, F - 0.11, -7.85, 1.68, Math.PI / 4);
  // East covered main lanai (x = 8.40..19.90, z = -11.30..-6.10): continuous 45° diagonal honey-teak planking
  addWorldScaledDeckSlab(11.50, 0.22, 5.20, 14.15, F - 0.11, -8.70, 1.68, Math.PI / 4);
  // East seaward sun-deck extension (x = 11.40..18.60, z = -15.30..-11.30): parallel teak beside the flush A003 +21.8' spa (x = 8.40..11.40)
  addWorldScaledDeckSlab(7.20, 0.22, 4.00, 15.00, F - 0.11, -13.30, 1.68, 0);
  addBox(root, 11.55, 0.28, 0.10, 14.15, F - 0.14, -11.32, mats.cedarTG);

  // Two 12" (0.305 m) honey-teak steps ("DN" on A003) stepping down from Main Lanai (F = 2.4384) to Lower Pool Terrace (TERRACE_Y = 1.881)
  {
    const stepRise = (F - TERRACE_Y) / 3; // 0.1858 m per rise
    const stepRun = 0.305;                // 12" exact tread
    // North (seaward) run along Living/Dining lanai (x = -2.10..8.40, z = -9.60..-10.21)
    addBox(root, 10.50, 0.068, stepRun + 0.02, 3.15, F - stepRise - 0.034, -9.60 - stepRun * 0.5, mats.teakDeck);
    addBox(root, 10.50, 0.068, stepRun + 0.02, 3.15, F - 2 * stepRise - 0.034, -9.60 - stepRun * 1.5, mats.teakDeck);
    // Warm recessed cedar riser fascia + Round 35 recessed dark-bronze 2700K step-riser LED strips under bullnose nosings
    addBox(root, 10.50, F - TERRACE_Y - 0.04, 0.08, 3.15, (F + TERRACE_Y) / 2 - 0.02, -9.62, mats.cedarTG);
    // Recessed dark-bronze LED channels + warm 2700K coveGlow diffusers tucked under upper deck lip & both 12" teak step nosings
    for (const [ry, rz] of [
      [F - 0.078, -9.585],
      [F - stepRise - 0.076, -9.60 - stepRun + 0.015],
      [F - 2 * stepRise - 0.076, -9.60 - stepRun * 2 + 0.015],
    ]) {
      addBox(root, 10.46, 0.018, 0.024, 3.15, ry + 0.008, rz, mats.darkSteel, false, false);
      addBox(root, 10.42, 0.011, 0.014, 3.15, ry, rz - 0.006, mats.coveGlow, false, false);
    }
    // East return steps from Lower Terrace up to East Covered Lanai / Spa Deck (x = 7.79..8.40, z = -11.42..-9.60)
    addBox(root, stepRun + 0.02, 0.068, 1.82, 8.40 - stepRun * 0.5, F - stepRise - 0.034, -10.51, mats.teakDeck);
    addBox(root, stepRun + 0.02, 0.068, 1.82, 8.40 - stepRun * 1.5, F - 2 * stepRise - 0.034, -10.51, mats.teakDeck);
    addBox(root, 0.08, F - TERRACE_Y - 0.04, 1.82, 8.38, (F + TERRACE_Y) / 2 - 0.02, -10.51, mats.cedarTG);
    for (const [ry, rx] of [
      [F - 0.078, 8.385],
      [F - stepRise - 0.076, 8.40 - stepRun + 0.015],
      [F - 2 * stepRise - 0.076, 8.40 - stepRun * 2 + 0.015],
    ]) {
      addBox(root, 0.024, 0.018, 1.78, rx, ry + 0.008, -10.51, mats.darkSteel, false, false);
      addBox(root, 0.014, 0.011, 1.74, rx - 0.006, ry, -10.51, mats.coveGlow, false, false);
    }
  }

  // Honed Coral-Stone Tiled Lower Pool Terrace (+20.67', y = TERRACE_Y = 1.881) between the two 12" steps & the 75' multi-arm pool
  {
    const terFoundH = TERRACE_Y + 0.35;
    // Main oceanfront Lower Terrace band (x = -5.20..8.40, z = -11.42..-9.60)
    addBox(root, 13.60, terFoundH - 0.06, 1.84, 1.60, (terFoundH - 0.06) / 2 - 0.35, -10.51, mats.concrete);
    addBox(root, 13.60, 0.062, 1.84, 1.60, TERRACE_Y - 0.031, -10.51, mats.coralStone);
    // West Lower Terrace return wrapping around to Guest Wing steps & South Pool Arm entry (x = -5.20..-2.10, z = -9.60..-6.10)
    addBox(root, 3.10, terFoundH - 0.06, 3.52, -3.65, (terFoundH - 0.06) / 2 - 0.35, -7.85, mats.concrete);
    addBox(root, 3.10, 0.062, 3.52, -3.65, TERRACE_Y - 0.031, -7.85, mats.coralStone);
    // Crisp architectural shadow-grout paver joint lines across the honed coral Lower Terrace
    for (let gx = -4.2; gx <= 7.8; gx += 1.2) {
      addBox(root, 0.014, 0.004, 1.82, gx, TERRACE_Y + 0.001, -10.51, mats.darkSteel, false, true);
    }
    addBox(root, 13.55, 0.004, 0.014, 1.60, TERRACE_Y + 0.001, -10.82, mats.darkSteel, false, true);
  }

  // Crisp flush recessed dark-bronze architectural expansion-strip trim along structural bay transitions
  addBox(root, 0.024, 0.005, 3.48, 0.0, F + 0.0015, -7.85, mats.darkSteel, false, true);
  addBox(root, 0.024, 0.005, 3.48, 6.096, F + 0.0015, -7.85, mats.darkSteel, false, true);
  addBox(root, 0.024, 0.005, 5.18, 12.192, F + 0.0015, -8.70, mats.darkSteel, false, true);
  // Longitudinal bronze transition strip between east diagonal covered lanai (z = -11.3) and seaward sun deck
  addBox(root, 7.20, 0.005, 0.026, 15.00, F + 0.0015, -11.30, mats.darkSteel, false, true);
  // West edge miter reveal trim where Main Lanai meets Lower Terrace west return (x = -2.08)
  addBox(root, 0.024, 0.005, 3.48, -2.08, F + 0.0015, -7.85, mats.darkSteel, false, true);

  // Authentic horizontal stainless cable railings along east ocean sun deck perimeter (clear of open infinity pool & flush spa!)
  buildCableRailing(root, 11.45, -15.25, 16.8, -15.25, F, mats);
  buildCableRailing(root, 18.6, -15.25, 18.6, -6.1, F, mats);

  // Structural Honed Coral-Stone Columns (exact 6.096 m bay grid + A013 Pocket Columns on z = -6.096!)
  const mainCeilY = F + 3.05;
  for (const x of [0.0, 6.096, 12.192, 18.29]) {
    buildCoralColumn(root, x, F, mainCeilY, -6.096, 0.64, mats, 0.78); // A013 coral pocket pier
    buildCoralColumn(root, x, F, mainCeilY, 0.0, 0.54, mats);
    buildCoralColumn(root, x, F, mainCeilY, 6.096, 0.54, mats);
  }
  // Round 29: Crisp 2700K warm LED uplight cove collars atop the Kitchen 18 / Dining coral columns (Nov 23, 2026 IMG_5452.jpeg!)
  for (const kx of [6.096, 12.192]) {
    addBox(root, 0.585, 0.022, 0.585, kx, mainCeilY - 0.018, 0.0, mats.coveGlow, false, false);
  }
  // Round 27: Permit A003 / A007 / 1.4.jpg / IMG_1354.jpeg Confirmed — EXACTLY 2 Oceanfront Line A.1 Columns at Grids 6 (x=6.096) & 8 (x=18.29)!
  // Grid 6 column extends cleanly down to the honed coral Lower Terrace (TERRACE_Y = 1.881); Grid 8 rests on the East Lanai teak deck (F = 2.4384)
  for (const [cx, baseY] of [[6.096, TERRACE_Y], [18.29, F]] as [number, number][]) {
    const colH = mainCeilY - baseY;
    addBox(root, 0.52, colH, 0.52, cx, baseY + colH / 2, -10.35, mats.concrete);
    // Honed coral-stone base plinth & dark-bronze shadow reveal
    addBox(root, 0.60, 0.072, 0.60, cx, baseY + 0.036, -10.35, mats.coralStone);
    addBox(root, 0.545, 0.016, 0.545, cx, baseY + 0.080, -10.35, mats.bronzeMetal, false, false);
    // Honed capital reveal collar beneath knife-plate bearing seat
    addBox(root, 0.545, 0.016, 0.545, cx, mainCeilY - 0.086, -10.35, mats.bronzeMetal, false, false);
    addBox(root, 0.59, 0.070, 0.59, cx, mainCeilY - 0.042, -10.35, mats.coralStone);
  }

  // Deep Cantilevered Douglas-Fir Glulam Beams + Bolted Dark-Steel Knife-Plate Connectors (A013/A014)
  for (const x of [0.0, 6.096, 12.192, 18.29]) {
    // Keep x=18.29 beam top flush beneath Bath 31 D27 balcony level (U) so raw glulam never pokes through the balcony slab
    const bH = x === 18.29 ? 0.30 : 0.46;
    const bY = x === 18.29 ? mainCeilY - 0.02 : mainCeilY + 0.22;
    addBox(root, 0.28, bH, 18.6, x, bY, -2.5, mats.glulam);
    // Knife-plate column-head seats on line A.1 strictly at the 2 confirmed columns (Grids 6 & 8)
    if (x === 6.096 || x === 18.29) {
      buildKnifePlateJoint(root, x, mainCeilY + 0.04, -10.35, mats);
    }
    buildKnifePlateJoint(root, x, mainCeilY + 0.04, -6.096, mats);
    buildKnifePlateJoint(root, x, mainCeilY + 0.04, 0.0, mats);
    buildKnifePlateJoint(root, x, mainCeilY + 0.04, 6.096, mats);
  }
  addBox(root, 20.4, 0.42, 0.28, 9.1, mainCeilY + 0.2, -10.35, mats.glulam);
  addBox(root, 19.6, 0.38, 0.26, 9.1, mainCeilY + 0.18, -6.096, mats.glulam);

  // Round 26: Permit A007 — Exposed Douglas-Fir Glulam Rafters strictly in Living 22 (OPEN TO STRUCTURE, x = 0..6.096)!
  // Dining 12, Family 13 & Libraries east of Grid 6 (x > 6.096) carry smooth painted white gypsum at 9'-10" (U - 0.252)
  for (const bx of [2.0, 4.0]) {
    addBox(root, 0.16, 0.22, 5.6, bx, mainCeilY - 0.11, -3.0, mats.glulam, false, true);
    for (const endZ of [-5.80, -0.20]) {
      addBox(root, 0.176, 0.232, 0.022, bx, mainCeilY - 0.11, endZ, mats.bronzeMetal, false, false);
    }
    for (const hz of [-5.88, -0.14]) {
      addBox(root, 0.195, 0.18, 0.065, bx, mainCeilY - 0.12, hz, mats.bronzeMetal, false, false);
      addBox(root, 0.245, 0.16, 0.018, bx, mainCeilY - 0.11, hz + (hz < -3 ? -0.032 : 0.032), mats.bronzeMetal, false, false);
      for (const side of [-1, 1]) {
        addBox(root, 0.018, 0.018, 0.016, bx + side * 0.105, mainCeilY - 0.11, hz + (hz < -3 ? -0.042 : 0.042), mats.brushedBrass, false, false);
      }
    }
  }
  for (const bz of [-4.0, -2.0]) {
    addBox(root, 6.08, 0.2, 0.16, 3.048, mainCeilY - 0.1, bz, mats.glulam, false, true);
    for (const gx of [0.0, 6.096]) {
      const side = gx === 0.0 ? 1 : -1;
      addBox(root, 0.065, 0.175, 0.192, gx + side * 0.175, mainCeilY - 0.11, bz, mats.bronzeMetal, false, false);
      addBox(root, 0.018, 0.155, 0.24, gx + side * 0.148, mainCeilY - 0.105, bz, mats.bronzeMetal, false, false);
      addBox(root, 0.016, 0.018, 0.018, gx + side * 0.156, mainCeilY - 0.105, bz - 0.10, mats.brushedBrass, false, false);
      addBox(root, 0.016, 0.018, 0.018, gx + side * 0.156, mainCeilY - 0.105, bz + 0.10, mats.brushedBrass, false, false);
    }
  }
  // Crisp dark-bronze architectural reveal trim framing the Living 22 (OPEN TO STRUCTURE) -> Dining 12 (9'-10" GYP) transition at x = 6.096
  addBox(root, 0.036, 0.036, 6.2, 6.11, U - 0.268, -3.05, mats.bronzeMetal, false, false);
  // Round 35: Living 22 subtle warm 2700K indirect architectural cove uplighting along glulam perimeter valance (tracks twilight ramp via mats.coveGlow)
  addBox(root, 0.048, 0.036, 5.65, 5.96, mainCeilY - 0.16, -3.05, mats.bronzeMetal, false, false);
  addBox(root, 0.022, 0.016, 5.58, 5.94, mainCeilY - 0.135, -3.05, mats.coveGlow, false, false);
  addBox(root, 5.75, 0.036, 0.048, 3.05, mainCeilY - 0.16, -5.84, mats.bronzeMetal, false, false);
  addBox(root, 5.68, 0.016, 0.022, 3.05, mainCeilY - 0.135, -5.82, mats.coveGlow, false, false);
  addBox(root, 5.75, 0.036, 0.048, 3.05, mainCeilY - 0.16, -0.24, mats.bronzeMetal, false, false);
  addBox(root, 5.68, 0.016, 0.022, 3.05, mainCeilY - 0.135, -0.26, mats.coveGlow, false, false);

  // Tongue-and-groove cedar lanai soffit & twin rows of trimless dark-bronze recessed downlight baffles in beam bays
  addBox(root, 21.6, 0.14, 6.2, 9.0, mainCeilY + 0.44, -8.8, mats.cedarCeiling);
  for (const lx of [1.55, 4.55, 7.60, 10.68, 13.72, 16.75]) {
    for (const lz of [-7.35, -10.25]) {
      addSoffitDownlight(root, lx, mainCeilY + 0.36, lz, mats);
    }
  }
  // Interior architectural recessed ceiling can downlights across Living (OPEN TO STRUCTURE) & Dining / Family (9'-10" GYP)
  for (const cx of [1.8, 4.4]) {
    for (const cz of [-4.6, -1.8]) {
      addSoffitDownlight(root, cx, mainCeilY - 0.04, cz, mats);
    }
  }
  for (const cx of [7.6, 10.6, 13.6, 16.4]) {
    for (const cz of [-4.6, -1.8]) {
      addSoffitDownlight(root, cx, U - 0.268, cz, mats);
    }
  }
  // Warm architectural column-top LED cove uplight collars on interior coral-stone piers (joe_kitchen_web.jpg!)
  for (const [px, pz] of [[6.096, 0], [12.192, 0], [6.096, -6.096], [12.192, -6.096], [6.096, 6.096]]) {
    addBox(root, 0.62, 0.025, 0.62, px, mainCeilY - 0.03, pz, mats.coveGlow, false, false);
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
  // Exact D10 (72" = 1.829 m glazed pair) + W4 sidelights (40.5" x 90" = 1.029 x 2.286 m) on south wall!
  addBox(root, 0.28, 3.05, 3.2, -0.1, F + 1.525, 7.7, mats.coralStone);
  addBox(root, 0.24, 3.05, 3.2, 4.55, F + 1.525, 7.7, mats.plasterWhite);
  addBox(root, 0.28, 3.05, 3.2, 8.32, F + 1.525, 7.7, mats.coralStone);
  // Study 26 south wall with D10 double glazed French door + twin W4 sidelights
  addBox(root, 4.65, 0.65, 0.28, 2.25, F + 2.72, 9.25, mats.coralStone);
  buildWindowUnit(root, 0.65, F + 0.12, 9.25, 1.029, 2.286, 'x', 1, mats, false, mats.curlyKoa);
  buildSwingDoor(root, 2.25, F, 9.25, 1.829, 2.38, 'x', mats, 0.0, true); // D10 glazed koa pair!
  buildWindowUnit(root, 3.85, F + 0.12, 9.25, 1.029, 2.286, 'x', 1, mats, false, mats.curlyKoa);
  // Library 20 south wall with framed window
  addBox(root, 3.8, 0.95, 0.28, 6.45, F + 0.475, 9.25, mats.coralStone);
  addBox(root, 3.8, 0.65, 0.28, 6.45, F + 2.725, 9.25, mats.coralStone);
  buildWindowUnit(root, 6.45, F + 0.95, 9.25, 2.8, 1.45, 'x', 3, mats, false);
  // Interior door from Atrium to Study 26 (D10 koa glazed double door matching Levy_Stairs_View2!)
  buildSwingDoor(root, 2.25, F, 6.096, 1.829, 2.42, 'x', mats, 0.0, true);
  // Interior door from Library 20 to Library 21
  buildSwingDoor(root, 8.32, F, 7.6, 0.914, 2.28, 'z', mats, 0.3);

  // =========================================================================
  // ENTRY CENTER-PIVOT GLASS-AND-KOA DOOR (stair_entry_door_glass.jpg!)
  // Koa frame + 6 horizontal cedar/bronze muntin bars + chunky cantilevered
  // koa transom beam + matching horizontal-mullion clerestory above!
  // =========================================================================
  // Round 27: Permit A003 / A020 Confirmed ~86" x 98" (2.18 m x 2.49 m) Entry Pivot Opening (D20 54" + D21 30")
  // retaining glazed 6-bar horizontal wood pivot aesthetic (stair_entry_door_glass.jpg)
  const entryX = 0.85;
  const doorW = 2.18;
  const doorH = 2.49;
  // Side jambs & chunky cantilevered koa transom beam
  addBox(root, 0.11, doorH + 0.08, 0.22, entryX - doorW / 2 - 0.06, F + (doorH + 0.08) / 2, 6.096, mats.curlyKoa);
  addBox(root, 0.11, doorH + 0.08, 0.22, entryX + doorW / 2 + 0.06, F + (doorH + 0.08) / 2, 6.096, mats.curlyKoa);
  addBox(root, doorW + 0.56, 0.18, 0.34, entryX, F + doorH + 0.15, 6.096, mats.curlyKoa); // chunky cantilevered transom beam
  // Pivot door leaf stiles, rails, clear glass, and 6 horizontal muntin bars
  addBox(root, 0.11, doorH, 0.075, entryX - doorW / 2 + 0.055, F + doorH / 2, 6.096, mats.curlyKoa);
  addBox(root, 0.11, doorH, 0.075, entryX + doorW / 2 - 0.055, F + doorH / 2, 6.096, mats.curlyKoa);
  addBox(root, doorW, 0.14, 0.075, entryX, F + 0.07, 6.096, mats.curlyKoa);
  addBox(root, doorW, 0.12, 0.075, entryX, F + doorH - 0.06, 6.096, mats.curlyKoa);
  // Subtle pivot stile offset 30" (0.76 m) from west jamb matching A020 D20/D21 split
  addBox(root, 0.042, doorH - 0.24, 0.06, entryX - doorW / 2 + 0.76, F + doorH / 2, 6.096, mats.curlyKoa);
  const entryGlass = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.22, doorH - 0.26, 0.02), mats.architecturalGlass);
  entryGlass.position.set(entryX, F + doorH / 2, 6.096);
  root.add(entryGlass);
  for (let i = 1; i <= 6; i++) {
    const my = F + 0.16 + (i / 7) * (doorH - 0.3);
    addBox(root, doorW - 0.2, 0.032, 0.055, entryX, my, 6.096, mats.curlyKoa, false, false);
  }
  // Sculpted bronze/brass pull handle on latch side
  addBox(root, 0.035, 0.44, 0.14, entryX + doorW / 2 - 0.18, F + 1.05, 6.096, mats.bronzeMetal, false, false);
  // Matching upper horizontal-mullion clerestory transom above widened 86" entry door!
  buildWindowUnit(root, entryX, F + doorH + 0.28, 6.096, doorW + 0.04, 2.08, 'x', 2, mats, true, mats.curlyKoa);

  // Three stacked W7/W26 window bays at z = 6.096 (x = 3.2..6.0) with warm koa/cedar mullions
  for (let tier = 0; tier < 3; tier++) {
    const wySill = F + 0.18 + tier * 1.92;
    if (tier === 0) continue; // lower tier now holds glazed D10 into Study 26
    buildWindowUnit(root, 4.1, wySill, 6.096, 3.65, 1.72, 'x', 3, mats, false, mats.curlyKoa);
  }
  // Round 32: Solid Entry Foyer accent wall panel beneath tier-1 W7/W26 sill (x = 3.28..5.78, z = 6.096)
  // framing the low monkeypod entry console & Pupukea coastal art cleanly between D10 (x=3.165) & Grid 6 pier (x=5.826)
  addBox(root, 2.50, 2.10, 0.18, 4.53, F + 1.05, 6.096, mats.plasterWhite);
  addBox(root, 2.54, 0.045, 0.24, 4.53, F + 2.12, 6.096, mats.curlyKoa, false, true);

  // Coffered Vaulted Pyramid Ceiling & Radiating Glulam Rafters over Y-Stair Atrium (Levy_Stairs_View2!)
  const atriumCeilY = U + 2.85;
  // Round 18: Warm Western Red Cedar skylight well liner trim + crisp dark-bronze clerestory reveal channels
  addBox(root, 6.26, 0.12, 0.40, 3.05, atriumCeilY - 0.06, 0.12, mats.cedarTG);
  addBox(root, 6.26, 0.12, 0.40, 3.05, atriumCeilY - 0.06, 5.95, mats.cedarTG);
  addBox(root, 0.40, 0.12, 6.26, 0.12, atriumCeilY - 0.06, 3.05, mats.cedarTG);
  addBox(root, 0.40, 0.12, 6.26, 5.95, atriumCeilY - 0.06, 3.05, mats.cedarTG);
  // Vertical Western Red Cedar skylight well inner liner boards rising cleanly into the clerestory sill
  addBox(root, 5.66, 0.36, 0.06, 3.05, atriumCeilY + 0.16, 0.28, mats.cedarTG);
  addBox(root, 5.66, 0.36, 0.06, 3.05, atriumCeilY + 0.16, 5.79, mats.cedarTG);
  addBox(root, 0.06, 0.36, 5.66, 0.28, atriumCeilY + 0.16, 3.05, mats.cedarTG);
  addBox(root, 0.06, 0.36, 5.66, 5.79, atriumCeilY + 0.16, 3.05, mats.cedarTG);
  // Crisp dark-bronze architectural reveal channel tracing the skylight well soffit edge
  addBox(root, 5.76, 0.028, 0.036, 3.05, atriumCeilY - 0.126, 0.31, mats.bronzeMetal, false, false);
  addBox(root, 5.76, 0.028, 0.036, 3.05, atriumCeilY - 0.126, 5.76, mats.bronzeMetal, false, false);
  addBox(root, 0.036, 0.028, 5.76, 0.31, atriumCeilY - 0.126, 3.05, mats.bronzeMetal, false, false);
  addBox(root, 0.036, 0.028, 5.76, 5.76, atriumCeilY - 0.126, 3.05, mats.bronzeMetal, false, false);
  // Warm recessed cove glow ring tucked behind the cedar skylight well liner
  addBox(root, 5.4, 0.04, 0.06, 3.05, atriumCeilY + 0.03, 0.34, mats.coveGlow, false, false);
  addBox(root, 5.4, 0.04, 0.06, 3.05, atriumCeilY + 0.03, 5.74, mats.coveGlow, false, false);
  addBox(root, 0.06, 0.04, 5.4, 0.34, atriumCeilY + 0.03, 3.05, mats.coveGlow, false, false);
  addBox(root, 0.06, 0.04, 5.4, 5.74, atriumCeilY + 0.03, 3.05, mats.coveGlow, false, false);
  for (let i = 0; i < 6; i++) {
    const rx = 0.5 + i * 1.02;
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 6.1), mats.glulam);
    rafter.position.set(rx, atriumCeilY + 0.18, 3.05);
    rafter.castShadow = true;
    root.add(rafter);
    // Clean dark-bronze glulam beam-end caps & saddle shoes at both skylight well bearings
    for (const endZ of [0.33, 5.74]) {
      addBox(root, 0.21, 0.36, 0.055, rx, atriumCeilY + 0.18, endZ, mats.bronzeMetal, false, false);
      addBox(root, 0.24, 0.028, 0.09, rx, atriumCeilY + 0.005, endZ, mats.bronzeMetal, false, false);
      for (const s of [-1, 1]) {
        addBox(root, 0.018, 0.018, 0.018, rx + s * 0.108, atriumCeilY + 0.12, endZ, mats.brushedBrass, false, false);
      }
    }
    addSoffitDownlight(root, rx, atriumCeilY - 0.12, 0.18, mats);
    addSoffitDownlight(root, rx, atriumCeilY - 0.12, 5.88, mats);
  }

  // Flat Skylight with Horizontal Wood Louvers over Guest-to-Main Connector (A005 Roof Plan!)
  addBox(root, 2.4, 0.12, 4.6, -1.1, mainCeilY + 0.45, -1.5, mats.bronzeMetal);
  const skyPane = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.03, 4.3), mats.architecturalGlass);
  skyPane.position.set(-1.1, mainCeilY + 0.5, -1.5);
  root.add(skyPane);
  for (let lz = -3.4; lz <= 0.4; lz += 0.32) {
    addBox(root, 2.08, 0.14, 0.045, -1.1, mainCeilY + 0.38, lz, mats.cedarTG, false, false);
  }

  // Round 26: Permit A007 — Smooth satin-matte painted white gypsum ceiling (9'-10" = U - 0.252)
  // across Dining 12, Family 13, Libraries 20/21 & Porch 24 (Living 22, Stair 23 & Study 26 remain OPEN TO STRUCTURE!)
  addBox(root, 12.48, 0.032, 12.3, 12.36, U - 0.252, 0.0, mats.plasterWhite, false, true);
  // Smooth white gypsum ceiling over Library 20 (x = 4.55..8.30, z = 6.096..9.3) at 9'-10"
  addBox(root, 3.76, 0.04, 3.22, 6.43, F + 2.95, 7.7, mats.plasterWhite, false, true);

  // Round 26: Kitchen 18 As-Built & Permit A007 Ceiling (IMG_5452.jpeg fidelity):
  // 1) Solid horizontal wood-boarded cedar canopy over the dining-side bar (z = 0.05..2.05) w/ thick mitered cedar fascia & recessed downlights
  addBox(root, 8.45, 0.20, 2.02, 11.65, F + 2.78, 1.06, mats.cedarCeiling, true, true);
  addBox(root, 8.48, 0.22, 0.06, 11.65, F + 2.79, 0.04, mats.cedarTG, false, true); // crisp Dining-facing timber fascia board
  addBox(root, 8.48, 0.024, 0.035, 11.65, F + 2.905, 0.05, mats.bronzeMetal, false, false); // shadow-gap reveal to white gypsum ceiling
  // 2) Recessed warmly-lit smooth white gypsum coffer over inner Kitchen 18 workspace (z = 2.08..6.02)
  // Framed cleanly by mitered Western Red Cedar perimeter valance trim hiding the 2700K cove LED source (IMG_5452.jpeg!)
  addBox(root, 8.45, 0.04, 3.96, 11.65, F + 2.94, 4.05, mats.plasterWhite, false, true);
  // Cedar perimeter coffer valance beams (west, east, south) concealing the cove LED strip cleanly
  addBox(root, 0.08, 0.16, 3.94, 7.46, F + 2.86, 4.04, mats.cedarTG, false, true);
  addBox(root, 0.08, 0.16, 3.94, 15.84, F + 2.86, 4.04, mats.cedarTG, false, true);
  addBox(root, 8.46, 0.16, 0.08, 11.65, F + 2.86, 5.98, mats.cedarTG, false, true);
  // Tucked 2700K warm cove LED strips inside the cedar valance rim
  addBox(root, 8.12, 0.024, 0.04, 11.65, F + 2.91, 2.13, mats.coveGlow, false, false);
  addBox(root, 8.12, 0.024, 0.04, 11.65, F + 2.91, 5.91, mats.coveGlow, false, false);
  addBox(root, 0.04, 0.024, 3.74, 7.53, F + 2.91, 4.02, mats.coveGlow, false, false);
  addBox(root, 0.04, 0.024, 3.74, 15.77, F + 2.91, 4.02, mats.coveGlow, false, false);
  // 3) Floating thick timber acoustic/decorative ceiling panels suspended inside the lit white coffer (IMG_5452.jpeg!)
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const cx = 9.45 + col * 2.15;
      const cz = 2.95 + row * 1.72;
      addBox(root, 1.56, 0.036, 1.24, cx, F + 2.86, cz, mats.coveGlow, false, false);
      addBox(root, 1.46, 0.024, 1.16, cx, F + 2.835, cz, mats.bronzeMetal, false, false);
      addBox(root, 1.42, 0.14, 1.12, cx, F + 2.755, cz, mats.cedarTG, true, true);
    }
  }
  // 4) Permit A007: 5 crisp trimless recessed downlights in Kitchen 18 (zero pendants!)
  for (const [kx, kz, ky] of [
    [8.85, 1.06, F + 2.675],
    [11.65, 1.06, F + 2.675],
    [14.45, 1.06, F + 2.675],
    [10.52, 3.82, F + 2.915],
    [12.72, 3.82, F + 2.915],
  ]) {
    addSoffitDownlight(root, kx, ky, kz, mats);
  }

  // Sculpted Y-Staircase (Stair 23)
  buildYStaircase(root, mats);

  // =========================================================================
  // 3. GUEST WING (G = 2.7432 m, +23.5 ft) — Exact Rooms 14, 15, Guest 16, Hall 17, D24, D23, D18, D16, W12
  // =========================================================================
  addBox(root, 0.28, G + 0.05, 8.2, -2.18, G / 2, -4.0, mats.coralStone);
  addBox(root, 0.34, 0.1524, 2.6, -1.75, F + 0.076, 3.3, mats.interiorWood);
  addBox(root, 0.34, 0.1524, 2.6, -2.09, F + 0.228, 3.3, mats.interiorWood);
  addBox(root, 0.34, 0.1524, 4.2, -2.02, F + 0.076, -6.0, mats.teakDeck);
  addBox(root, 0.34, 0.1524, 4.2, -2.36, F + 0.228, -6.0, mats.teakDeck);

  // Guest Wing Floor (x = -22.4..-2.1, z = -3.75..6.1)
  addWorldScaledHardwoodSlab(20.3, 0.24, 9.9, -12.25, G - 0.12, 1.18, 1.60);
  // Guest Wing Oceanfront & Entry Teak Decks (unified 14 cm world-scaled honey teak + coral-stone support piers)
  addWorldScaledDeckSlab(20.2, 0.22, 4.4, -12.4, G - 0.11, -5.95, 1.68, 0);
  addBox(root, 20.25, 0.28, 0.1, -12.4, G - 0.14, -8.15, mats.cedarTG);
  for (const gx of [-21.5, -15.5, -9.5, -3.5]) {
    addBox(root, 0.44, G, 0.44, gx, G / 2, -7.8, mats.coralStone);
  }
  addBox(root, 20.4, 0.22, 2.6, -12.3, G - 0.11, 7.35, mats.teakDeck);
  // Helper: world-scaled horizontal Western Red Cedar T&G exterior siding (exact 14 cm horizontal board courses, entry4.jpg!)
  const addWorldScaledCedarSiding = (
    w: number,
    h: number,
    d: number,
    cx: number,
    cy: number,
    cz: number,
    tileMeters = 1.68
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wy = pos.getY(i) + cy;
      const wz = pos.getZ(i) + cz;
      if (Math.abs(norm.getZ(i)) > 0.5) {
        uv.setXY(i, wx / tileMeters, wy / tileMeters);
      } else if (Math.abs(norm.getX(i)) > 0.5) {
        uv.setXY(i, wz / tileMeters, wy / tileMeters);
      } else {
        uv.setXY(i, wx / tileMeters, wz / tileMeters);
      }
    }
    uv.needsUpdate = true;
    const m = new THREE.Mesh(geo, mats.cedarSidingWorld);
    m.position.set(cx, cy, cz);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // Prominent horizontal Western Red Cedar deck fascia, shadow-line reveal & soffit return above the 3 garage bays (entry4.jpg!)
  addWorldScaledCedarSiding(20.55, 0.44, 0.14, -12.3, G - 0.20, 8.66);
  addBox(root, 20.58, 0.022, 0.03, -12.3, G - 0.425, 8.725, mats.bronzeMetal, false, false); // lower fascia bronze shadow-line band
  addBox(root, 20.58, 0.022, 0.03, -12.3, G + 0.015, 8.725, mats.bronzeMetal, false, false); // upper deck-edge bronze drip reveal
  addWorldScaledCedarSiding(20.55, 0.08, 0.34, -12.3, G - 0.42, 8.54);
  // Warm horizontal cedar upper eave fascia band along Guest Wing south parapet
  addWorldScaledCedarSiding(21.8, 0.32, 0.18, -12.3, G + 3.06, 8.15);
  buildCableRailing(root, -22.4, -8.1, -2.4, -8.1, G, mats);
  buildCableRailing(root, -22.4, 8.6, -3.8, 8.6, G, mats, 1.04, true); // Round 25: airy slim-stanchion taut-cable south deck railing (entry4.jpg!)
  buildCableRailing(root, -22.4, -8.1, -22.4, 8.6, G, mats);

  // Round 24: Guest Wing Upper Exterior Facade — Full Horizontal Western Red Cedar T&G Siding (entry4.jpg!)
  // Bottom & top continuous horizontal cedar spandrels (z = 6.08) + solid cedar T&G wall piers between every window
  addWorldScaledCedarSiding(20.3, 0.92, 0.28, -12.25, G + 0.46, 6.08);
  addWorldScaledCedarSiding(20.3, 0.58, 0.28, -12.25, G + 2.66, 6.08);
  const gwSouthPiers: [number, number][] = [
    [-22.40, -20.42],
    [-19.18, -18.94],
    [-17.70, -17.46],
    [-16.22, -15.98],
    [-14.74, -14.50],
    [-13.26, -13.02],
    [-11.78, -10.33],
    [-8.07, -6.33],
    [-4.07, -2.10],
  ];
  for (const [x0, x1] of gwSouthPiers) {
    const pw = x1 - x0;
    addWorldScaledCedarSiding(pw, 1.45, 0.28, (x0 + x1) / 2, G + 1.645, 6.08);
  }
  // Crisp continuous dark-bronze architectural window head flashing, sill drip flashing & base shadow-line band
  addBox(root, 20.36, 0.032, 0.065, -12.25, G + 2.392, 6.238, mats.bronzeMetal, false, true); // continuous bronze window head flashing
  addBox(root, 20.36, 0.026, 0.055, -12.25, G + 0.905, 6.235, mats.bronzeMetal, false, true); // continuous bronze sill shadow-line
  addBox(root, 20.36, 0.024, 0.04, -12.25, G + 0.02, 6.23, mats.bronzeMetal, false, false);   // base-of-wall bronze reveal above deck
  // 6x W12 south windows + 2x jalousie windows with warm cedar/bronze casings
  // Round 25: Warm recessed interior suite depth, cedar ceiling soffit valance & pleated cream-linen side drapery stacks
  // Exterior-facing shaded glass depth plane (FrontSide facing +Z only -> invisible from inside Guest Suite 16!)
  const gwDepthBackdropMat = new THREE.MeshStandardMaterial({
    color: 0x362c24,
    roughness: 0.88,
    metalness: 0.0,
    transparent: true,
    opacity: 0.56,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  const gwDraperyMat = new THREE.MeshStandardMaterial({
    color: 0xd8cfc0,
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.28,
  });
  const gwDraperyShadowMat = new THREE.MeshStandardMaterial({
    color: 0xc2b6a4,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  for (let i = 0; i < 6; i++) {
    const wx = -19.8 + i * 1.48;
    buildWindowUnit(root, wx, G + 0.92, 6.08, 1.18, 1.45, 'x', 1, mats, false); // 6x W12 south
    // Warm cedar outer jamb casing trims framing each window proudly against the T&G siding
    for (const side of [-1, 1]) {
      addBox(root, 0.055, 1.47, 0.04, wx + side * 0.615, G + 1.645, 6.232, mats.cedarSidingWorld, false, true);
    }
    // Recessed warm-cedar interior valance soffit & slim dark-bronze drapery track
    addBox(root, 1.24, 0.26, 0.62, wx, G + 2.52, 5.62, mats.cedarTG, false, true);
    addBox(root, 1.16, 0.018, 0.024, wx, G + 2.38, 5.86, mats.bronzeMetal, false, false);
    // Softly pleated cream-linen side drapery stacks tucked cleanly on left/right window edges (center open!)
    for (const side of [-1, 1]) {
      for (let p = 0; p < 3; p++) {
        const px = wx + side * (0.50 - p * 0.062);
        const pleat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.038, 1.44, 10),
          p % 2 === 0 ? gwDraperyMat : gwDraperyShadowMat
        );
        pleat.scale.set(1.0, 1.0, 0.65);
        pleat.position.set(px, G + 1.645, 5.86 - (p % 2) * 0.014);
        root.add(pleat);
      }
    }
    // Exterior-only warm shaded interior room depth filter (prevents sky blow-out from arrival court; back-face culled from inside!)
    const depthPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.39), gwDepthBackdropMat);
    depthPlane.position.set(wx, G + 1.645, 5.955);
    root.add(depthPlane);
  }
  for (const jx of [-9.2, -5.2]) {
    buildWindowUnit(root, jx, G + 0.92, 6.08, 2.2, 1.45, 'x', 2, mats, true);
    for (const side of [-1, 1]) {
      addBox(root, 0.065, 1.47, 0.04, jx + side * 1.13, G + 1.645, 6.232, mats.cedarSidingWorld, false, true);
    }
  }

  // Cleanly wrapped East Guest Wing return (x = -2.14, z = 3.85..6.22) & dark-bronze corner trim (zero white-plaster seam!)
  addWorldScaledCedarSiding(0.28, 2.95, 2.38, -2.14, G + 1.475, 5.03);
  addBox(root, 0.05, 2.96, 0.05, -2.01, G + 1.475, 6.225, mats.bronzeMetal, false, true);

  // West exterior wall (x = -22.35) wrapped in matching world-scaled horizontal Western Red Cedar T&G + 1x W12 west window
  addWorldScaledCedarSiding(0.28, 0.92, 9.8, -22.35, G + 0.46, 1.18);
  addWorldScaledCedarSiding(0.28, 0.58, 9.8, -22.35, G + 2.66, 1.18);
  addWorldScaledCedarSiding(0.28, 1.45, 5.4, -22.35, G + 1.645, -0.9);
  addWorldScaledCedarSiding(0.28, 1.45, 1.75, -22.35, G + 1.645, 5.20);
  addBox(root, 0.05, 2.96, 0.05, -22.48, G + 1.475, 6.225, mats.bronzeMetal, false, true);
  buildWindowUnit(root, -22.35, G + 0.92, 3.6, 1.45, 1.45, 'z', 2, mats, false);

  // EXACT Guest Wing Interior Partitions (capped cleanly at 8'-10" = 2.69 m gypsum ceiling per A007/A008)
  addBox(root, 10.6, 2.69, 0.16, -7.8, G + 1.345, 2.719, mats.plasterWhite);
  addBox(root, 10.6, 2.69, 0.16, -7.8, G + 1.345, 3.934, mats.plasterWhite);
  addBox(root, 0.16, 2.69, 6.45, -12.6, G + 1.345, -0.5, mats.plasterWhite);
  addBox(root, 0.16, 2.69, 6.45, -8.9, G + 1.345, -0.5, mats.plasterWhite);
  addBox(root, 0.16, 2.69, 6.45, -5.2, G + 1.345, -0.5, mats.plasterWhite);
  addBox(root, 7.2, 2.69, 0.16, -8.9, G + 1.345, 0.85, mats.plasterWhite);
  // Exact Guest swing doors: D18 & Bath D16
  buildSwingDoor(root, -11.922, G, 2.649, 0.914, 2.13, 'x', mats, 0.25);
  buildSwingDoor(root, -5.871, G, 2.649, 0.914, 2.13, 'x', mats, 0.25);
  buildSwingDoor(root, -9.912, G, 4.004, 0.914, 2.13, 'x', mats, -0.2);
  buildSwingDoor(root, -6.129, G, 4.004, 0.914, 2.13, 'x', mats, -0.2);
  buildSwingDoor(root, -11.244, G, 1.335, 0.813, 2.13, 'x', mats, 0.15);
  buildSwingDoor(root, -6.544, G, 1.335, 0.813, 2.13, 'x', mats, 0.15);

  // Exact Recessed D23 Slider at (-14.291, 2.692) into Guest 16
  buildSlidingDoor(root, sliders, -14.291, G, 2.692, 3.2, 2.184, 3, 'z', 1, mats, false);
  // Exact D24 Ocean Sliders (142" x 86" = 3.607 x 2.184 m) at x = -10.747 and -7.043 on z = -3.755
  buildSlidingDoor(root, sliders, -10.747, G, -3.755, 3.607, 2.184, 4, 'x', -1, mats, false, 0.48);
  buildSlidingDoor(root, sliders, -7.043, G, -3.755, 3.607, 2.184, 4, 'x', 1, mats, false, 0.48);

  // Round 26: Permit A007/A008 — Guest Wing smooth white gypsum interior ceiling at 8'-10" (G + 2.69 m); exterior roof soffit remains cedar T&G
  addBox(root, 19.8, 0.14, 9.4, -12.25, G + 2.76, 1.15, mats.plasterWhite, false, true);

  // =========================================================================
  // 4. SECOND LEVEL (U = 5.6388 m, +33.0 ft) — A004 Gallery, Study 32, Master 33, Bath 31 (Exact D27 & W18!)
  // =========================================================================
  addWorldScaledHardwoodSlab(12.14, 0.24, 12.4, 12.17, U - 0.12, 0.0, 1.60);
  // Oceanfront balcony for Study 32 & Master Bedroom 33
  addBox(root, 12.6, 0.22, 3.0, 12.4, U - 0.11, -7.6, mats.teakDeck);
  buildCableRailing(root, 6.2, -9.05, 18.6, -9.05, U, mats);
  buildCableRailing(root, 6.2, -9.05, 6.2, -6.1, U, mats);

  // Gallery glass railing overlooking the 6.096 m Y-Staircase Void + A007/A008 mezzanine fascia LED cove
  // Framed cleanly by top & bottom dark-bronze architectural shadow-gap reveal channels along x = 6.10
  buildGlassRailing(root, 6.18, 0.0, 6.18, 3.52, U, mats);
  buildGlassRailing(root, 6.18, 4.95, 6.18, 6.05, U, mats);
  addBox(root, 0.042, 0.032, 12.4, 6.095, U - 0.016, 0.0, mats.bronzeMetal, false, true);
  addBox(root, 0.042, 0.034, 12.4, 6.095, U - 0.236, 0.0, mats.bronzeMetal, false, true);
  addBox(root, 0.05, 0.028, 6.0, 6.12, U - 0.14, 3.0, mats.coveGlow, false, false);
  // Round 34 (A004): Upper Y-Stair Gallery overlook dark-bronze glass base shoe channels, brushed-brass end-cap stanchions,
  // flush curly-koa landing threshold nosing & twilight-ramped 2700K architectural gallery ceiling cove
  addBox(root, 0.076, 0.088, 3.54, 6.18, U + 0.044, 1.76, mats.bronzeMetal, false, true);
  addBox(root, 0.076, 0.088, 1.12, 6.18, U + 0.044, 5.50, mats.bronzeMetal, false, true);
  for (const sz of [0.02, 3.50, 4.97, 6.03]) {
    const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.96, 12), mats.brushedBrass);
    stanchion.position.set(6.18, U + 0.48, sz);
    root.add(stanchion);
  }
  // Flush curly-koa landing threshold nosing across Y-stair opening (z = 3.52..4.95, y = U + 0.004 — zero raycast obstruction)
  addBox(root, 0.18, 0.008, 1.43, 6.18, U + 0.004, 4.235, mats.curlyKoa, false, true);
  // Warm 2700K architectural ceiling cove light strip inside slim dark-bronze shadow-gap valance along Upper Gallery edge
  addBox(root, 0.065, 0.045, 5.88, 6.26, U + 2.478, 3.02, mats.bronzeMetal, false, true);
  addBox(root, 0.022, 0.016, 5.82, 6.30, U + 2.482, 3.02, mats.coveGlow, false, false);

  const upperCeilY = U + 2.95;
  for (const x of [6.096, 12.192, 18.29]) {
    buildCoralColumn(root, x, U, upperCeilY, -6.096, 0.48, mats);
    buildCoralColumn(root, x, U, upperCeilY, 6.096, 0.48, mats);
    buildKnifePlateJoint(root, x, upperCeilY + 0.02, -6.096, mats);
    buildKnifePlateJoint(root, x, upperCeilY + 0.02, 6.096, mats);
  }
  // Primary Suite & Study 32 Oceanfront Pocketing Sliding-Glass Walls (D29 / D30, clean 2.35 m head under 8'-0" GYP ceiling)
  buildSlidingDoor(root, sliders, 9.15, U, -6.096, 5.2, 2.35, 3, 'x', -1, mats, false, 0.45);
  buildSlidingDoor(root, sliders, 15.2, U, -6.096, 5.2, 2.35, 3, 'x', 1, mats, false, 0.45);
  // Crisp exterior coral-stone header spandrel above D29/D30 between 2.35 m slider head & upper roof plate
  addBox(root, 12.2, 0.60, 0.28, 12.192, U + 2.65, -6.096, mats.coralStone);

  // Upper South Inland Wall (z = 6.12) — WIC/Laundry 34 spandrels (x = 6.10..15.85) cleanly separated from Bath 31
  addBox(root, 9.75, 0.95, 0.28, 10.975, U + 0.475, 6.12, mats.coralStone);
  addBox(root, 9.75, 0.55, 0.28, 10.975, U + 2.675, 6.12, mats.coralStone);
  buildWindowUnit(root, 11.4, U + 0.95, 6.12, 4.4, 1.45, 'x', 4, mats, false);
  // Primary Bath 31 South Vanity Feature Wall (x = 15.85..18.70): continuous honed coral-stone wall up to U + 2.36,
  // capped by a crisp flush dark-bronze architectural reveal & smooth 8'-0" white gypsum ceiling transition!
  addBox(root, 2.85, 2.36, 0.28, 17.275, U + 1.18, 6.12, mats.coralStone);
  addBox(root, 2.85, 0.024, 0.296, 17.275, U + 2.372, 6.118, mats.bronzeMetal, false, true);
  addBox(root, 2.85, 0.112, 0.28, 17.275, U + 2.44, 6.12, mats.limePlaster);
  addBox(root, 2.85, 0.022, 0.298, 17.275, U + 2.495, 6.118, mats.bronzeMetal, false, true);
  addBox(root, 2.85, 0.45, 0.28, 17.275, U + 2.73, 6.12, mats.coralStone); // exterior upper spandrel above interior ceiling

  // Round 26: Permit A007/A008 — Upper Level smooth white gypsum interior ceiling at 8'-2" (U + 2.50 m)
  // Spanning Primary Suite 33, Bath 31, WIC/Laundry 34, Study 32 & Upper Gallery (exterior balcony soffits remain Western Red Cedar T&G!)
  addBox(root, 11.74, 0.08, 12.06, 12.07, U + 2.54, 0.02, mats.plasterWhite, false, true);
  // Crisp white gypsum vertical drop header above Bath 31 D27 slider (x = 17.92, y = U + 2.235..2.52) & Gallery void fascia (x = 6.18)
  addBox(root, 0.14, 0.30, 6.08, 17.92, U + 2.385, 3.04, mats.plasterWhite, false, true);
  addBox(root, 0.18, 0.48, 12.06, 6.18, U + 2.74, 0.02, mats.plasterWhite, false, true);
  // Trimless recessed downlights in Primary Bath 31, Primary Suite 33, HLWY 29 Gallery & WIC/Laundry 34 flush in 8'-2" white gypsum ceiling
  for (const [ux, uz] of [
    [16.55, 4.65], [17.45, 4.65], [16.95, 2.15],
    [14.2, -2.5], [16.6, -2.5], [9.2, -2.5],
    [7.15, 1.2], [7.15, 3.8], [9.6, 1.2], [11.0, 1.2],
    [11.6, 4.1], [14.1, 4.1],
  ]) {
    addSoffitDownlight(root, ux, U + 2.495, uz, mats);
  }

  // Interior partition & doors between Study 32, Gallery 28, WIC/Laundry 34, and Master 33 (D31/D33)
  addBox(root, 0.2, 2.50, 5.8, 12.192, U + 1.25, 3.1, mats.plasterWhite);
  buildSwingDoor(root, 12.192, U, 1.4, 0.914, 2.438, 'z', mats, 0.25); // D31 36"x96"
  buildSwingDoor(root, 12.192, U, 4.8, 0.914, 2.438, 'z', mats, -0.2); // D33 36"x96"

  // Dividing wall between Primary Suite 33 & Primary Bath 31 (wide unobstructed opening at z = 0..1.45!)
  addBox(root, 0.22, 2.50, 4.45, 15.85, U + 1.25, 3.92, mats.plasterWhite);
  addBox(root, 0.22, 2.50, 5.8, 15.85, U + 1.25, -3.2, mats.plasterWhite);

  // EXACT A004 PRIMARY BATH 31 EAST WALL (x = 17.961):
  // 3-Leaf Slider D27 (186" x 88" = 4.724 x 2.235 m) centered at (17.961, 3.6562) running along Z!
  buildSlidingDoor(root, sliders, 17.961, U, 3.6562, 4.724, 2.235, 3, 'z', -1, mats, false, 0.48);
  addBox(root, 1.16, 0.24, 6.2, 18.83, U - 0.12, 3.0, mats.coralStone);
  // Crisp flush dark-bronze recessed multi-rail slider sill pan, drainage channels & teak-to-coral balcony threshold trim
  addBox(root, 0.036, 0.020, 4.96, 17.822, U + 0.008, 3.6562, mats.bronzeMetal, false, true); // interior hardwood-to-track transition nosing
  addBox(root, 0.255, 0.018, 4.96, 17.961, U + 0.009, 3.6562, mats.bronzeMetal, false, true); // recessed bronze sill pan
  for (const dx of [-0.028, 0.028]) {
    addBox(root, 0.014, 0.008, 4.86, 17.961 + dx, U + 0.019, 3.6562, mats.darkSteel, false, false); // weep/drainage channel slots
  }
  addBox(root, 0.21, 0.026, 6.2, 18.195, U + 0.004, 3.0, mats.teakDeck); // flush honey-teak balcony threshold plank
  addBox(root, 0.018, 0.028, 6.2, 18.308, U + 0.005, 3.0, mats.bronzeMetal, false, true); // crisp bronze L-angle teak-to-coral reveal
  // Round 22: Beveled honed-coral drip-edge nosing coping along exterior Primary Balcony perimeter + bronze drip flashing
  addBox(root, 0.016, 0.032, 6.24, 19.222, U + 0.006, 3.0, mats.bronzeMetal, false, true); // flush bronze reveal separating deck & coping
  addBox(root, 0.22, 0.044, 6.26, 19.34, U + 0.010, 3.0, mats.coralStone, true, true); // honed-coral east perimeter coping cap
  addBox(root, 0.18, 0.016, 6.22, 19.335, U + 0.034, 3.0, mats.coralStone, false, true); // subtle beveled top chamfer lip
  addBox(root, 0.04, 0.016, 6.26, 19.44, U - 0.018, 3.0, mats.bronzeMetal, false, false); // underside dark-bronze drip-edge flashing
  // Matching honed-coral coping returns on north & south balcony ends
  for (const bz of [-0.06, 6.06]) {
    addBox(root, 1.38, 0.044, 0.16, 18.76, U + 0.010, bz, mats.coralStone, true, true);
    addBox(root, 1.38, 0.016, 0.035, 18.76, U - 0.018, bz + (bz < 0 ? -0.07 : 0.07), mats.bronzeMetal, false, false);
  }
  // Round 37: Cantilevered Balcony D27 Frameless Low-Iron Glass Oceanfront Guard w/ Dark-Bronze Base Shoe & Top Cap Rail
  {
    const gBaseY = U + 0.042;
    const shoeH = 0.095;
    const glassH = 0.94;
    // Continuous dark-bronze extruded base shoe along east coping (x = 19.32, z = 0.0..6.0)
    addBox(root, 0.068, shoeH, 6.04, 19.32, gBaseY + shoeH / 2, 3.0, mats.bronzeMetal, true, true);
    // 3 frameless low-iron glass guard panels w/ crisp 14 mm expansion reveals & dark-bronze alignment clips
    const panelZStarts = [0.02, 2.02, 4.02];
    for (let p = 0; p < panelZStarts.length; p++) {
      const pz = panelZStarts[p] + 0.985;
      const gPane = new THREE.Mesh(new THREE.BoxGeometry(0.018, glassH, 1.97), mats.balustradeGlass);
      gPane.position.set(19.32, gBaseY + shoeH + glassH / 2, pz);
      root.add(gPane);
      if (p < panelZStarts.length - 1) {
        addBox(root, 0.036, 0.055, 0.032, 19.32, gBaseY + shoeH + glassH - 0.08, panelZStarts[p + 1] - 0.007, mats.bronzeMetal, false, false);
      }
    }
    // Crisp continuous dark-bronze top cap rail
    addBox(root, 0.048, 0.030, 6.06, 19.32, gBaseY + shoeH + glassH + 0.015, 3.0, mats.bronzeMetal, true, true);
    // Matching south cantilevered return (z = 6.02, x = 18.22..19.32)
    addBox(root, 1.12, shoeH, 0.068, 18.77, gBaseY + shoeH / 2, 6.02, mats.bronzeMetal, true, true);
    const southPane = new THREE.Mesh(new THREE.BoxGeometry(1.06, glassH, 0.018), mats.balustradeGlass);
    southPane.position.set(18.77, gBaseY + shoeH + glassH / 2, 6.02);
    root.add(southPane);
    addBox(root, 1.14, 0.030, 0.048, 18.77, gBaseY + shoeH + glassH + 0.015, 6.02, mats.bronzeMetal, true, true);
  }

  // EXACT A019 W18: 4-Panel Sliding Window on Primary Bedroom 33 East Wall (x = 18.241)
  addBox(root, 0.28, 1.05, 5.9, 18.241, U + 0.525, -2.95, mats.coralStone);
  addBox(root, 0.28, 0.65, 5.9, 18.241, U + 2.625, -2.95, mats.coralStone);
  buildWindowUnit(root, 18.241, U + 1.05, -2.95, 4.8, 1.25, 'z', 4, mats, false); // W18 4-panel slider!

  // Primary Bath 31: Hollow Sculpted Oval Freestanding Soaking Tub at (17.008, 1.890) angled +30°
  buildSculptedOvalTub(root, mats);

  // Primary Bath 31: Floating Architectural Dual Curly-Koa Vanity w/ Under-Cabinet LED Glow (z = 5.62)
  addBox(root, 2.02, 0.18, 0.44, 16.95, U + 0.09, 5.72, mats.bronzeMetal);
  addBox(root, 2.06, 0.022, 0.04, 16.95, U + 0.185, 5.36, mats.coveGlow, false, false);
  addBox(root, 2.22, 0.66, 0.62, 16.95, U + 0.51, 5.62, mats.curlyKoa);
  for (let d = 0; d < 6; d++) {
    const dx = 16.02 + d * 0.37;
    if (d > 0) addBox(root, 0.012, 0.64, 0.02, dx - 0.185, U + 0.51, 5.305, mats.bronzeMetal, false, false);
    addBox(root, 0.16, 0.014, 0.022, dx, U + 0.78, 5.295, mats.brushedBrass, false, false);
  }
  addBox(root, 2.26, 0.055, 0.66, 16.95, U + 0.868, 5.62, mats.quartzite);
  for (const vx of [16.45, 17.45]) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.08, 24), mats.tubPorcelain);
    basin.scale.set(1.14, 1, 0.86);
    basin.position.set(vx, U + 0.885, 5.58);
    root.add(basin);
    const drainCap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 14), mats.bronzeMetal);
    drainCap.position.set(vx, U + 0.892, 5.58);
    root.add(drainCap);
    // Round 37: Brushed dark-bronze wall-mount vanity faucet w/ escutcheon plate, horizontal spout & lever handles
    addBox(root, 0.21, 0.068, 0.014, vx, U + 1.08, 5.956, mats.bronzeMetal, false, false);
    const spoutArm = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.25, 12).rotateX(Math.PI / 2), mats.bronzeMetal);
    spoutArm.position.set(vx, U + 1.08, 5.825);
    root.add(spoutArm);
    const spoutTip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.036, 12), mats.bronzeMetal);
    spoutTip.position.set(vx, U + 1.062, 5.702);
    root.add(spoutTip);
    for (const hSide of [-0.072, 0.072]) {
      const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.044, 12).rotateX(Math.PI / 2), mats.bronzeMetal);
      valveStem.position.set(vx + hSide, U + 1.08, 5.928);
      root.add(valveStem);
      addBox(root, 0.046, 0.011, 0.012, vx + hSide + Math.sign(hSide) * 0.018, U + 1.08, 5.908, mats.bronzeMetal, false, false);
    }
    // Warm 2700K twilight-ramped backlit floating mirror halo (clean Z separation >= 14 mm, zero z-fighting)
    const backGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.014, 36).rotateX(Math.PI / 2), mats.coveGlow);
    backGlow.scale.set(1, 1.39, 1);
    backGlow.position.set(vx, U + 1.65, 5.956);
    root.add(backGlow);
    const bronzeRim = new THREE.Mesh(new THREE.CylinderGeometry(0.334, 0.334, 0.020, 36).rotateX(Math.PI / 2), mats.bronzeMetal);
    bronzeRim.scale.set(1, 1.365, 1);
    bronzeRim.position.set(vx, U + 1.65, 5.936);
    root.add(bronzeRim);
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.320, 0.320, 0.020, 36).rotateX(Math.PI / 2), mats.mirrorGlass);
    mirror.scale.set(1, 1.355, 1);
    mirror.position.set(vx, U + 1.65, 5.918);
    root.add(mirror);
  }
  // Slim brushed-brass & warm frosted-glass architectural vanity sconces flanking the oval mirrors
  for (const sx of [15.98, 16.95, 17.92]) {
    addBox(root, 0.045, 0.14, 0.022, sx, U + 1.65, 5.96, mats.brushedBrass, false, false);
    addBox(root, 0.022, 0.022, 0.075, sx, U + 1.65, 5.915, mats.brushedBrass, false, false);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.38, 14), mats.coveGlow);
    tube.position.set(sx, U + 1.65, 5.875);
    root.add(tube);
    for (const cy of [U + 1.845, U + 1.455]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.022, 14), mats.brushedBrass);
      cap.position.set(sx, cy, 5.875);
      root.add(cap);
    }
  }

  // Round 37: Primary Bath 31 Frameless Walk-In Rain Shower — Slatted Teak Bench, Linear Brushed-Bronze Drain, Rain Head + Mixer & Lit Shampoo Niche
  addBox(root, 1.85, 0.04, 1.5, 16.92, U + 0.02, -0.8, mats.coralStone);
  // Recessed linear brushed-bronze floor drain (clean +8 mm vertical offset above pan -> zero z-fighting!)
  addBox(root, 1.18, 0.008, 0.072, 16.92, U + 0.044, -1.35, mats.darkSteel, false, false);
  addBox(root, 1.20, 0.006, 0.010, 16.92, U + 0.049, -1.384, mats.bronzeMetal, false, false);
  addBox(root, 1.20, 0.006, 0.010, 16.92, U + 0.049, -1.316, mats.bronzeMetal, false, false);
  for (let gd = 0; gd < 11; gd++) {
    addBox(root, 0.068, 0.005, 0.056, 16.40 + gd * 0.104, U + 0.050, -1.35, mats.bronzeMetal, false, false);
  }
  // Slatted honey-teak spa shower bench on dark-bronze tubular frame
  for (const lz of [-1.24, -0.46]) {
    for (const lx of [16.06, 16.40]) {
      addBox(root, 0.032, 0.41, 0.032, lx, U + 0.245, lz, mats.bronzeMetal, true, true);
    }
    addBox(root, 0.37, 0.028, 0.032, 16.23, U + 0.435, lz, mats.bronzeMetal, false, false);
  }
  for (let sl = 0; sl < 5; sl++) {
    addBox(root, 0.064, 0.028, 0.96, 16.055 + sl * 0.088, U + 0.466, -0.85, mats.teakDeck, true, true);
  }
  // Frameless glass shower screen w/ brushed dark-bronze wall clamps & pull handle
  const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.38, 0.018), mats.balustradeGlass);
  showerGlass.position.set(16.72, U + 1.2, -0.04);
  root.add(showerGlass);
  for (const cy of [0.35, 2.05]) {
    addBox(root, 0.055, 0.065, 0.045, 15.98, U + cy, -0.04, mats.bronzeMetal, false, false);
  }
  const showerPull = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.46, 10), mats.bronzeMetal);
  showerPull.position.set(17.32, U + 1.08, -0.01);
  root.add(showerPull);
  // Wide brushed dark-bronze ceiling rainfall showerhead
  const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.022, 24), mats.bronzeMetal);
  rainHead.position.set(16.95, U + 2.34, -0.8);
  root.add(rainHead);
  const rainStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 10), mats.bronzeMetal);
  rainStem.position.set(16.95, U + 2.42, -0.8);
  root.add(rainStem);
  // Wall-mount dark-bronze thermostatic mixer valve, diverter dial & handheld wand slide bar on west shower wall (x = 15.97)
  addBox(root, 0.016, 0.26, 0.11, 15.97, U + 1.16, -0.78, mats.bronzeMetal, false, false);
  for (const vy of [U + 1.22, U + 1.10]) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.032, 16).rotateZ(Math.PI / 2), mats.bronzeMetal);
    dial.position.set(15.995, vy, -0.78);
    root.add(dial);
  }
  const slideBar = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.72, 10), mats.bronzeMetal);
  slideBar.position.set(16.02, U + 1.48, -0.58);
  root.add(slideBar);
  const shwWand = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.010, 0.20, 12), mats.bronzeMetal);
  shwWand.position.set(16.045, U + 1.56, -0.58);
  shwWand.rotation.z = -0.18;
  root.add(shwWand);
  // Recessed lit honed-marble / coral shampoo niche w/ 2700K LED top strip & apothecary bottles (x = 15.97, z = -1.24)
  addBox(root, 0.026, 0.38, 0.52, 15.975, U + 1.42, -1.24, mats.quartzite, false, true);
  addBox(root, 0.036, 0.018, 0.54, 15.982, U + 1.615, -1.24, mats.bronzeMetal, false, false);
  addBox(root, 0.036, 0.018, 0.54, 15.982, U + 1.225, -1.24, mats.bronzeMetal, false, false);
  addBox(root, 0.036, 0.40, 0.018, 15.982, U + 1.42, -1.505, mats.bronzeMetal, false, false);
  addBox(root, 0.036, 0.40, 0.018, 15.982, U + 1.42, -0.975, mats.bronzeMetal, false, false);
  addBox(root, 0.016, 0.012, 0.48, 15.992, U + 1.595, -1.24, mats.coveGlow, false, false);
  const amberBottleMat = new THREE.MeshStandardMaterial({ color: 0x6e3a18, roughness: 0.16, metalness: 0.12 });
  for (let b = 0; b < 3; b++) {
    const bz = -1.36 + b * 0.12;
    const bh = b === 1 ? 0.17 : 0.14;
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, bh, 14), b === 2 ? mats.tubPorcelain : amberBottleMat);
    bottle.position.set(16.01, U + 1.235 + bh / 2, bz);
    root.add(bottle);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.032, 10), mats.bronzeMetal);
    pump.position.set(16.01, U + 1.235 + bh + 0.016, bz);
    root.add(pump);
  }

  // Full-Height Cedar Bookcase near x = 8.466 on Second Level (matches Levy_Stairs_View2!, capped cleanly at 8'-2" GYP ceiling)
  addBox(root, 0.42, 2.48, 3.6, 8.466, U + 1.24, 4.1, mats.cedarTG);

  // 7 ft Exterior Matte Dark-Steel Spiral Stair (Exact 18 rises @ 7.00") — 4/A010 & IMG_1354.jpeg
  buildExteriorSpiralStair(root, 19.65, -4.5, mats);

  // =========================================================================
  // 5. MULTI-TIERED 2:12 HAWAIIAN HIPPED ROOFS (A005 / A009 / A010 — 25'-0" Envelope!)
  // =========================================================================
  // Guest Wing 2:12 Hip Roof (22.8 x 13.8 m, 2:12 rise ~1.18 m -> ridge inside 25 ft envelope)
  buildHippedRoof(root, -12.3, G + 3.05, 1.1, 22.8, 13.8, 1.38, mats.copperRoof, mats.cedarTG, mats.bronzeMetal, mats, 2.9);
  // Copper dryer vent cap on Guest Roof (A005 & A010: "COPPER DRYER VENT")
  const dryerVent = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.36, 12), mats.copperRoof);
  dryerVent.position.set(-14.5, G + 4.05, 3.2);
  root.add(dryerVent);

  // Main Ocean Lanai 2:12 Hip Roofs (Round 30: trimmed cleanly at x = 6.10 & z = -9.05 so zero roof intrudes into Upper Study 32 or Upper Balcony!)
  buildHippedRoof(root, 0.925, mainCeilY + 0.55, -6.4, 10.35, 11.4, 1.15, mats.copperRoof, mats.cedarTG, mats.bronzeMetal, mats, 0);
  buildHippedRoof(root, 13.05, mainCeilY + 0.55, -10.65, 14.1, 3.1, 0.62, mats.copperRoof, mats.cedarTG, mats.bronzeMetal, mats, 0);
  // Study 26 / Library 20 South Entry Porch 2:12 Hip Roof
  buildHippedRoof(root, 4.2, mainCeilY + 0.55, 8.1, 10.6, 4.8, 0.92, mats.copperRoof, mats.cedarTG, mats.bronzeMetal, mats, 2.8);

  // Upper Pavilion 2:12 Dark Architectural Split-Shake Hip Roof over Primary Suite (A005 / A009)
  // Plate at upperCeilY + 0.2 = 8.79 m, 2:12 rise = 1.48 m -> ridge = 10.27 m (true 25'-0" max height above grade!)
  buildHippedRoof(root, 12.6, upperCeilY + 0.2, 0.0, 16.2, 15.6, 1.55, mats.copperRoof, mats.cedarTG, mats.bronzeMetal, mats, 2.9);

  // Glazed Clerestory Skylight Collar + 2:12 Dark Split-Shake Pavilion Roof over Y-Staircase Atrium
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
    // Crisp dark-bronze clerestory sill & head reveal channels
    const isX = w > d;
    addBox(root, isX ? w + 0.12 : 0.11, 0.065, isX ? 0.11 : d + 0.12, x, skyCollarY + 0.015, z, mats.bronzeMetal, false, false);
    addBox(root, isX ? w + 0.12 : 0.11, 0.065, isX ? 0.11 : d + 0.12, x, skyCollarY + 0.845, z, mats.bronzeMetal, false, false);
  }
  // Vertical dark-bronze clerestory mullions & corner posts framing the atrium skylight collar
  for (const mx of [-0.25, 1.40, 3.05, 4.70, 6.35]) {
    addBox(root, 0.065, 0.86, 0.095, mx, skyCollarY + 0.43, -0.25, mats.bronzeMetal, false, false);
    addBox(root, 0.065, 0.86, 0.095, mx, skyCollarY + 0.43, 6.35, mats.bronzeMetal, false, false);
  }
  for (const mz of [1.40, 3.05, 4.70]) {
    addBox(root, 0.095, 0.86, 0.065, -0.25, skyCollarY + 0.43, mz, mats.bronzeMetal, false, false);
    addBox(root, 0.095, 0.86, 0.065, 6.35, skyCollarY + 0.43, mz, mats.bronzeMetal, false, false);
  }
  buildHippedRoof(root, 3.05, skyCollarY + 0.88, 3.05, 9.2, 9.2, 1.32, mats.copperRoof, mats.cedarTG, mats.bronzeMetal, mats, 0);

  // Round 36: Permit A005/A009/A010 — Sculpted 16 oz patinated-copper lotus-cup rain chains aligned to true eave gutter corners -> dark-basalt pebble splash basins
  // (strictly clear of walkability routes, door clearances, motor court & camera sightlines)
  buildCopperRainChain(root, 19.95, mainCeilY + 0.45, F, -12.28, mats);      // East Ocean Lanai NE eave corner
  buildCopperRainChain(root, -23.62, G + 2.95, G, -5.88, mats);              // Guest Wing Seaward NW eave corner
  buildCopperRainChain(root, 9.52, mainCeilY + 0.45, 0.0, 10.58, mats);      // Arrival Garden / Entry Porch SE eave corner
  buildCopperRainChain(root, -23.62, G + 2.95, 0.0, 8.08, mats);             // Guest Wing West Garden SW eave corner

  scene.add(root);

  let targetOpen = 1.0;
  let currentOpen = 1.0;

  function applySliderPositions(progress: number) {
    for (const s of sliders) {
      // Telescoping stagger: lead panel glides first when closing & last when opening, mimicking real Fleetwood pockets
      const leadRank = s.openDir > 0 ? s.leafIndex : (s.totalLeaves - 1 - s.leafIndex);
      const stagger = s.totalLeaves > 1 ? (leadRank / (s.totalLeaves - 1)) * 0.24 : 0;
      const localT = THREE.MathUtils.clamp((progress - stagger * 0.5) / (1 - 0.12), 0, 1);
      const eased = localT < 0.5
        ? 4 * localT * localT * localT
        : 1 - Math.pow(-2 * localT + 2, 3) / 2;
      s.mesh.position.lerpVectors(s.closedPos, s.openPos, eased);
    }
  }

  applySliderPositions(1.0);

  function setSlidersOpen(open: boolean, immediate = false) {
    targetOpen = open ? 1.0 : 0.0;
    if (immediate) {
      currentOpen = targetOpen;
      applySliderPositions(currentOpen);
    }
  }

  function getSlidersOpen() {
    return targetOpen > 0.5;
  }

  function update(dt: number) {
    const diff = targetOpen - currentOpen;
    if (Math.abs(diff) > 0.0005) {
      const step = Math.sign(diff) * Math.min(Math.abs(diff), Math.max(0.001, dt * 0.85));
      currentOpen = THREE.MathUtils.clamp(currentOpen + step, 0, 1);
      applySliderPositions(currentOpen);
    }
  }

  return { setSlidersOpen, getSlidersOpen, update };
}
