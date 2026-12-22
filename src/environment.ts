import * as THREE from 'three';
import { LEVELS, TimePreset } from './constants';
import { MaterialLibrary, createCloudTexture } from './textures';

export interface EnvironmentSystem {
  applyTimePreset: (preset: TimePreset) => void;
  update: (elapsed: number) => void;
}

const TIME_CONFIGS: Record<
  TimePreset,
  {
    elevation: number;
    azimuth: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    fogColor: number;
    fogDensity: number;
    exposure: number;
    interiorGlow: number;
    oceanDeep: [number, number, number];
    oceanShallow: [number, number, number];
    oceanReef: [number, number, number];
    skyZenith: [number, number, number];
    skyHorizon: [number, number, number];
    skyGround: [number, number, number];
    cloudLit: number;
    cloudRim: number;
    cloudShadow: number;
    cloudOpacity: number;
    neighborGlow: number;
  }
> = {
  midday: {
    elevation: 46,
    azimuth: -136,
    sunColor: 0xfff6e3,
    sunIntensity: 2.25,
    hemiSky: 0x72bef0,
    hemiGround: 0xa8865c,
    hemiIntensity: 0.48,
    fogColor: 0xbde0f2,
    fogDensity: 0.00145,
    exposure: 0.96,
    interiorGlow: 0.48,
    oceanDeep: [0.015, 0.16, 0.40],
    oceanShallow: [0.07, 0.68, 0.72],
    oceanReef: [0.03, 0.25, 0.30],
    skyZenith: [0.10, 0.40, 0.73],
    skyHorizon: [0.64, 0.84, 0.95],
    skyGround: [0.43, 0.56, 0.64],
    cloudLit: 0xffffff,
    cloudRim: 0xfff8ec,
    cloudShadow: 0x9ab8cf,
    cloudOpacity: 0.82,
    neighborGlow: 0.12,
  },
  golden: {
    elevation: 11.2,
    azimuth: -112,
    sunColor: 0xffb363,
    sunIntensity: 2.8,
    hemiSky: 0xf7b983,
    hemiGround: 0x7c593e,
    hemiIntensity: 0.68,
    fogColor: 0xebb78b,
    fogDensity: 0.0022,
    exposure: 1.02,
    interiorGlow: 1.58,
    oceanDeep: [0.04, 0.15, 0.33],
    oceanShallow: [0.14, 0.56, 0.58],
    oceanReef: [0.05, 0.22, 0.26],
    skyZenith: [0.17, 0.32, 0.56],
    skyHorizon: [0.97, 0.69, 0.46],
    skyGround: [0.54, 0.40, 0.33],
    cloudLit: 0xffe0bc,
    cloudRim: 0xff9b5e,
    cloudShadow: 0x8f6b78,
    cloudOpacity: 0.84,
    neighborGlow: 1.15,
  },
  twilight: {
    elevation: 1.8,
    azimuth: -102,
    sunColor: 0xff7b4b,
    sunIntensity: 1.08,
    hemiSky: 0x5c6f9c,
    hemiGround: 0x3b2d26,
    hemiIntensity: 0.48,
    fogColor: 0x414666,
    fogDensity: 0.0027,
    exposure: 0.99,
    interiorGlow: 2.88,
    oceanDeep: [0.015, 0.07, 0.18],
    oceanShallow: [0.05, 0.25, 0.35],
    oceanReef: [0.02, 0.11, 0.18],
    skyZenith: [0.08, 0.13, 0.28],
    skyHorizon: [0.52, 0.35, 0.47],
    skyGround: [0.20, 0.18, 0.25],
    cloudLit: 0xd49690,
    cloudRim: 0xff9466,
    cloudShadow: 0x463d5e,
    cloudOpacity: 0.62,
    neighborGlow: 2.35,
  },
};

function createRingedPalmTrunkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#826e5c';
  ctx.fillRect(0, 0, 256, 512);
  let s = 919;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let y = 0; y < 512; y += 14) {
    const shade = (rand() - 0.5) * 24;
    ctx.fillStyle = 'rgb(' + ((132 + shade) | 0) + ',' + ((114 + shade * 0.85) | 0) + ',' + ((94 + shade * 0.75) | 0) + ')';
    ctx.fillRect(0, y, 256, 11);
    ctx.fillStyle = 'rgba(54, 42, 32, 0.68)';
    ctx.fillRect(0, y + 11, 256, 3);
    ctx.fillStyle = 'rgba(186, 170, 148, 0.25)';
    ctx.fillRect(0, y + 1, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoconutPalm(
  height: number,
  leanX: number,
  leanZ: number,
  seed: number,
  trunkMat: THREE.Material,
  frondMatUpper: THREE.Material,
  frondMatLower: THREE.Material,
  coconutMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  const p0 = new THREE.Vector3(0, 0, 0);
  const p1 = new THREE.Vector3(leanX * 0.28, height * 0.34, leanZ * 0.28);
  const p2 = new THREE.Vector3(leanX * 0.72, height * 0.72, leanZ * 0.72);
  const p3 = new THREE.Vector3(leanX, height, leanZ);
  const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);

  const segs = 22;
  const radial = 8;
  const trunkGeo = new THREE.TubeGeometry(curve, segs, 0.23, radial, false);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = curve.getPointAt(t);
    const flare = t < 0.12 ? (0.12 - t) * 2.2 : 0;
    const ring = 1 + Math.sin(t * 62) * 0.055;
    const scale = (1.32 + flare - t * 0.74) * ring;
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      pos.setXYZ(idx, center.x + vx * scale, center.y + vy * scale, center.z + vz * scale);
    }
  }
  trunkGeo.computeVertexNormals();
  const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  const crown = new THREE.Group();
  crown.position.copy(p3);
  crown.userData.swayPhase = seed * 1.7;
  group.add(crown);

  for (let c = 0; c < 7; c++) {
    const ang = (c / 7) * Math.PI * 2 + seed;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 6), coconutMat);
    nut.scale.set(0.88, 1.18, 0.88);
    nut.position.set(Math.cos(ang) * 0.23, -0.18 - (c % 2) * 0.11, Math.sin(ang) * 0.23);
    crown.add(nut);
  }

  const buildTier = (count: number, tierType: 'upper' | 'lower', mat: THREE.Material) => {
    const frondPositions: number[] = [];
    const frondNormals: number[] = [];
    const frondIndices: number[] = [];
    let vOff = 0;

    const addTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
      const ab = new THREE.Vector3().subVectors(b, a);
      const ac = new THREE.Vector3().subVectors(c, a);
      const n = new THREE.Vector3().crossVectors(ab, ac).normalize();
      frondPositions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      frondNormals.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
      frondIndices.push(vOff, vOff + 1, vOff + 2);
      vOff += 3;
    };

    for (let f = 0; f < count; f++) {
      const isUp = tierType === 'upper';
      const yaw = (f / count) * Math.PI * 2 + seed * 0.9 + (isUp ? 0.32 : 0);
      const length = isUp ? 2.45 + (f % 3) * 0.25 : 3.4 + (f % 4) * 0.24;
      const lift = isUp ? 1.38 : 0.52;
      const droop = isUp ? 1.05 : 2.15;

      const dirX = Math.cos(yaw);
      const dirZ = Math.sin(yaw);
      const sideX = -dirZ;
      const sideZ = dirX;

      const rachisPts: THREE.Vector3[] = [];
      const steps = 13;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const r = t * length;
        const y = lift * t - droop * t * t;
        rachisPts.push(new THREE.Vector3(dirX * r, y, dirZ * r));
      }

      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const pA = rachisPts[s];
        const pNext = rachisPts[s + 1];
        const leafLen = Math.sin(t * Math.PI) * 0.96 + 0.14;
        const leafDrop = 0.20 + t * 0.38;

        for (const side of [-1, 1]) {
          const base1 = pA.clone();
          const base2 = pA.clone().lerp(pNext, 0.72);
          const tip = pA
            .clone()
            .lerp(pNext, 0.98)
            .add(new THREE.Vector3(sideX * side * leafLen, -leafDrop, sideZ * side * leafLen));
          addTri(base1, base2, tip);
        }
      }
    }

    const frondsGeo = new THREE.BufferGeometry();
    frondsGeo.setAttribute('position', new THREE.Float32BufferAttribute(frondPositions, 3));
    frondsGeo.setAttribute('normal', new THREE.Float32BufferAttribute(frondNormals, 3));
    frondsGeo.setIndex(frondIndices);
    const frondsMesh = new THREE.Mesh(frondsGeo, mat);
    frondsMesh.castShadow = true;
    frondsMesh.receiveShadow = true;
    crown.add(frondsMesh);
  };

  buildTier(9, 'upper', frondMatUpper);
  buildTier(13, 'lower', frondMatLower);

  return group;
}

function createTropicalShrubBelt(scene: THREE.Scene) {
  const leafGeo = new THREE.IcosahedronGeometry(0.38, 2);
  const p = leafGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const noise = 0.86 + Math.sin(x * 7 + y * 5) * 0.16 + Math.cos(z * 6) * 0.12;
    p.setXYZ(i, x * noise * 1.15, y * noise * 0.78, z * noise * 1.15);
  }
  leafGeo.computeVertexNormals();

  // Coastal naupaka bright lime-emerald + deep tropical ironwood/kukui/monkeypod greens
  const greens = [0x244d19, 0x356422, 0x1c3d13, 0x4f8031, 0x628c45];
  const mats = greens.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.82,
        metalness: 0.02,
      })
  );

  const clusters: { x: number; y: number; z: number; sx: number; sy: number; sz: number; m: number }[] = [];
  let s = 42;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Coastal Naupaka dune hedge along Velzyland beachfront (keeping Beach Stair x=16.5..19.8 clear)
  for (let x = -34; x <= 32; x += 1.0) {
    if (x > 16.3 && x < 19.9) continue;
    for (let k = 0; k < 4; k++) {
      const cx = x + (rand() - 0.5) * 1.25;
      const cz = -16.8 - rand() * 3.2;
      const sc = 0.85 + rand() * 1.1;
      clusters.push({
        x: cx,
        y: 0.24 + rand() * 0.62,
        z: cz,
        sx: sc * 1.32,
        sy: sc * 0.88,
        sz: sc * 1.18,
        m: k === 0 ? 3 : Math.floor(rand() * 4),
      });
    }
  }

  // Lush side privacy screens (flanking neighboring homes without blocking ocean views)
  for (let z = -15; z <= 28; z += 1.45) {
    for (const sideX of [-26.8, 24.2]) {
      for (let k = 0; k < 4; k++) {
        const sc = 1.35 + rand() * 2.0;
        clusters.push({
          x: sideX + (sideX < 0 ? -rand() * 8.5 : rand() * 8.5),
          y: 0.65 + rand() * 2.6,
          z: z + (rand() - 0.5) * 1.8,
          sx: sc * 1.32,
          sy: sc * 1.12,
          sz: sc * 1.32,
          m: Math.floor(rand() * 5),
        });
      }
    }
  }

  // Arrival planter beds along coral retaining wall (keeping Garden Stair x=-3.3..-0.5 clear)
  for (let x = -10; x <= 9; x += 0.9) {
    if (x > -3.3 && x < -0.5) continue;
    for (let k = 0; k < 2; k++) {
      const sc = 0.65 + rand() * 0.68;
      clusters.push({
        x: x + (rand() - 0.5) * 0.75,
        y: 0.95 + rand() * 0.45,
        z: 9.8 + rand() * 1.6,
        sx: sc * 1.12,
        sy: sc * 0.86,
        sz: sc * 1.12,
        m: Math.floor(rand() * 4),
      });
    }
  }

  // Mature umbrella Monkeypod tree at SE arrival corner + second Monkeypod near NW Napo'onala Place
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.92 });
  for (const [mx, my, mz, radMax, count] of [
    [14.5, 5.4, 15.5, 6.8, 36],
    [-25.5, 5.8, 28.5, 7.6, 32],
    [28.0, 5.2, 24.5, 6.4, 26],
  ]) {
    const mpTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, my, 10), trunkMat);
    mpTrunk.position.set(mx, my * 0.46, mz);
    mpTrunk.castShadow = true;
    scene.add(mpTrunk);
    for (let k = 0; k < count; k++) {
      const ang = rand() * Math.PI * 2;
      const rad = rand() * radMax;
      const sc = 1.6 + rand() * 1.55;
      clusters.push({
        x: mx + Math.cos(ang) * rad,
        y: my + (1 - rad / (radMax + 1)) * 2.5 + (rand() - 0.5) * 1.1,
        z: mz + Math.sin(ang) * rad,
        sx: sc * 1.48,
        sy: sc * 0.76,
        sz: sc * 1.48,
        m: Math.floor(rand() * 5),
      });
    }
  }

  // Multi-tone Pupukea foothill canopy clusters (ironwood, silvery kukui, tropical forest belt)
  for (let i = 0; i < 68; i++) {
    const fx = -110 + rand() * 220;
    const fz = 46 + rand() * 52;
    const t = Math.max(0, (fz - 23) / 190);
    const fy = Math.pow(t, 1.45) * 24 + 1.8 + rand() * 2.5;
    const sc = 3.2 + rand() * 3.6;
    clusters.push({
      x: fx,
      y: fy,
      z: fz,
      sx: sc * 1.35,
      sy: sc * 0.92,
      sz: sc * 1.35,
      m: i % 5 === 0 ? 4 : Math.floor(rand() * 4),
    });
  }

  const buckets: typeof clusters[] = [[], [], [], [], []];
  for (const c of clusters) buckets[c.m].push(c);

  const dummy = new THREE.Object3D();
  buckets.forEach((items, idx) => {
    const inst = new THREE.InstancedMesh(leafGeo, mats[idx], items.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    items.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  });
}

// Bird-of-Paradise, Monstera Broadleaf, Plumeria & Hibiscus Accent Botanicals
function createHawaiianAccentBotanicals(scene: THREE.Scene) {
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x2a5c22, roughness: 0.72 });
  const monsteraMat = new THREE.MeshStandardMaterial({
    color: 0x235920,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const bopOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf47a1f, roughness: 0.55 });
  const bopBlueMat = new THREE.MeshStandardMaterial({ color: 0x2246b5, roughness: 0.5 });
  const plumeriaMat = new THREE.MeshStandardMaterial({ color: 0xfff3c2, roughness: 0.65 });
  const plumeriaCoreMat = new THREE.MeshStandardMaterial({ color: 0xf5c842, roughness: 0.65 });
  const hibiscusCoralMat = new THREE.MeshStandardMaterial({ color: 0xe85242, roughness: 0.6 });
  const hibiscusGoldMat = new THREE.MeshStandardMaterial({ color: 0xf2b938, roughness: 0.6 });

  const paddleGeo = new THREE.ConeGeometry(0.18, 0.95, 5);
  paddleGeo.scale(1.0, 1.0, 0.16);
  const blossomGeo = new THREE.SphereGeometry(0.095, 6, 5);
  const monsteraGeo = new THREE.CircleGeometry(0.32, 7);

  // Bird-of-Paradise clumps at Garden Entry, entry pillars, and Beach Stair flank
  const bopSpots: [number, number, number][] = [
    [-4.2, 1.0, 10.6],
    [0.6, 1.0, 10.5],
    [3.8, 0.1, 21.8],
    [-2.8, 0.1, 21.8],
    [16.0, 0.2, -16.2],
    [20.2, 0.2, -16.8],
    [-11.8, 0.2, -16.4],
  ];
  for (const [bx, by, bz] of bopSpots) {
    const g = new THREE.Group();
    g.position.set(bx, by, bz);
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2 + bx * 0.4;
      const leaf = new THREE.Mesh(paddleGeo, stemMat);
      leaf.position.set(Math.cos(ang) * 0.22, 0.42, Math.sin(ang) * 0.22);
      leaf.rotation.set(Math.sin(ang) * 0.42, ang, -Math.cos(ang) * 0.42);
      leaf.castShadow = true;
      g.add(leaf);
    }
    for (let f = 0; f < 3; f++) {
      const ang = f * 2.1 + bz * 0.3;
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 4), bopOrangeMat);
      crest.position.set(Math.cos(ang) * 0.16, 0.92 + f * 0.08, Math.sin(ang) * 0.16);
      crest.rotation.set(0.55, ang, 0.4);
      g.add(crest);
      const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 4), bopBlueMat);
      tongue.position.set(Math.cos(ang) * 0.2, 0.90 + f * 0.08, Math.sin(ang) * 0.2);
      tongue.rotation.set(0.85, ang, 0.65);
      g.add(tongue);
    }
    scene.add(g);
  }

  // Monstera tropical broadleaf accents in entry planters & shaded stair corners
  const monsteraSpots: [number, number, number][] = [
    [-6.6, 1.0, 10.2],
    [-8.5, 1.0, 10.4],
    [2.4, 1.0, 10.3],
    [5.8, 1.0, 10.2],
    [15.4, 0.3, -15.6],
    [-14.2, 0.2, -16.2],
  ];
  for (const [mx, my, mz] of monsteraSpots) {
    const mg = new THREE.Group();
    mg.position.set(mx, my, mz);
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2 + mx;
      const leaf = new THREE.Mesh(monsteraGeo, monsteraMat);
      leaf.position.set(Math.cos(ang) * 0.34, 0.34 + (k % 3) * 0.14, Math.sin(ang) * 0.34);
      leaf.rotation.set(-0.95 + (k % 2) * 0.25, ang, 0.2);
      leaf.scale.set(1.15, 0.92, 1);
      mg.add(leaf);
    }
    scene.add(mg);
  }

  // Plumeria & Coral/Gold Hibiscus blossom clusters along entry planters & boundary walls
  for (let i = 0; i < 32; i++) {
    const bx = -11.2 + i * 0.72;
    if (bx > -3.2 && bx < -0.6) continue;
    const isPlum = i % 3 === 0;
    const mat = isPlum ? plumeriaMat : i % 3 === 1 ? hibiscusCoralMat : hibiscusGoldMat;
    const bl = new THREE.Mesh(blossomGeo, mat);
    bl.position.set(bx, 1.24 + (i % 3) * 0.14, 10.0 + (i % 2) * 0.72);
    scene.add(bl);
    if (isPlum) {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.042, 5, 4), plumeriaCoreMat);
      core.position.copy(bl.position).add(new THREE.Vector3(0, 0.04, 0));
      scene.add(core);
    }
  }
}

// Weathered Teak Longboard Surfboard Rack near the Beach Stair (North Shore Velzyland touch)
function createSurfboardRack(scene: THREE.Scene, teakMat: THREE.Material) {
  const rack = new THREE.Group();
  rack.position.set(20.65, 0.0, -15.35);
  rack.rotation.y = -0.34;

  // Teak A-frame rack
  const postGeo = new THREE.BoxGeometry(0.09, 1.25, 0.09);
  for (const x of [-0.72, 0.72]) {
    const p1 = new THREE.Mesh(postGeo, teakMat);
    p1.position.set(x, 0.62, -0.22);
    p1.rotation.x = 0.14;
    p1.castShadow = true;
    rack.add(p1);
    const p2 = new THREE.Mesh(postGeo, teakMat);
    p2.position.set(x, 0.62, 0.22);
    p2.rotation.x = -0.14;
    p2.castShadow = true;
    rack.add(p2);
  }
  const barLow = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.07, 0.52), teakMat);
  barLow.position.set(0, 0.14, 0);
  barLow.castShadow = true;
  rack.add(barLow);
  const barMid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.07, 0.08), teakMat);
  barMid.position.set(0, 0.92, -0.14);
  rack.add(barMid);

  // 4 colorful North Shore classic single-fin longboards
  const boards: [number, number, number, number, number][] = [
    [-0.48, 2.55, 0xf2c94c, 0x3e2a18, 0.06], // Vintage sunset yellow + dark wood stringer
    [-0.16, 2.75, 0x3db5b0, 0xfaf5e8, -0.04], // Seafoam turquoise + cream stripe
    [0.16, 2.42, 0xe05a47, 0xfef8ec, 0.05], // Coral sunset red + ivory stripe
    [0.48, 2.68, 0x1e5699, 0xf0c259, -0.05], // Deep Pacific cobalt + gold stripe
  ];
  for (const [bx, len, mainHex, stripeHex, tilt] of boards) {
    const bg = new THREE.Group();
    bg.position.set(bx, len * 0.5 + 0.15, 0.02);
    bg.rotation.set(-0.14, 0.08, tilt);

    const boardGeo = new THREE.SphereGeometry(0.26, 14, 16);
    boardGeo.scale(1.0, len / 0.52, 0.16);
    const boardMat = new THREE.MeshPhysicalMaterial({
      color: mainHex,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
    });
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.castShadow = true;
    bg.add(board);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, len * 0.86, 0.092),
      new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.3 })
    );
    bg.add(stripe);

    const fin = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.22, 4),
      new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.35 })
    );
    fin.position.set(0, -len * 0.36, -0.11);
    fin.rotation.x = -Math.PI * 0.42;
    bg.add(fin);

    rack.add(bg);
  }

  scene.add(rack);
}

// Tasteful Neighboring North Shore Coastal Homes (partially screened by Pupukea palms & trees)
function createNeighborHomes(
  scene: THREE.Scene,
  mats: MaterialLibrary,
  neighborWindowMat: THREE.MeshStandardMaterial
) {
  const wallPalette = [
    new THREE.MeshStandardMaterial({ color: 0xe9e1d2, roughness: 0.86 }), // Warm coastal board-and-batten cream
    new THREE.MeshStandardMaterial({ color: 0xc2b7a5, roughness: 0.88 }), // Weathered beach sand stucco
    new THREE.MeshStandardMaterial({ color: 0x8f6b4a, roughness: 0.82 }), // Weathered North Shore cedar
  ];
  const roofPalette = [
    mats.slateRoof,
    mats.copperRoof,
    new THREE.MeshStandardMaterial({ color: 0x3b484d, roughness: 0.52, metalness: 0.45 }),
  ];

  const specs: { x: number; z: number; w: number; d: number; h: number; rotY: number; wi: number; ri: number }[] = [
    // West Velzyland beach flank (low-slung, well outside ocean sightlines)
    { x: -45, z: 2.0, w: 12.5, d: 9.2, h: 4.8, rotY: 0.05, wi: 2, ri: 0 },
    { x: -68, z: -2.0, w: 11.8, d: 8.6, h: 4.6, rotY: -0.06, wi: 0, ri: 2 },
    // East Velzyland beach flank
    { x: 43, z: 3.5, w: 12.2, d: 9.0, h: 4.7, rotY: -0.04, wi: 0, ri: 1 },
    { x: 66, z: -1.5, w: 11.5, d: 8.4, h: 4.5, rotY: 0.05, wi: 1, ri: 0 },
    // Inland across Napo'onala Place (+Z = 40..48, tucked behind mature tree canopy)
    { x: -34, z: 43, w: 13.0, d: 9.5, h: 5.2, rotY: 0.04, wi: 1, ri: 2 },
    { x: -4, z: 47, w: 14.0, d: 9.8, h: 5.4, rotY: -0.03, wi: 0, ri: 0 },
    { x: 27, z: 43, w: 12.4, d: 9.0, h: 5.0, rotY: 0.05, wi: 2, ri: 1 },
  ];

  for (const sp of specs) {
    const g = new THREE.Group();
    g.position.set(sp.x, 0, sp.z);
    g.rotation.y = sp.rotY;

    // Raised concrete plinth / coastal post-and-pier base
    const base = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.6, 1.3, sp.d + 0.6), mats.concrete);
    base.position.y = 0.65;
    base.receiveShadow = true;
    g.add(base);

    // Main residence volume
    const body = new THREE.Mesh(new THREE.BoxGeometry(sp.w, sp.h - 1.2, sp.d), wallPalette[sp.wi]);
    body.position.y = 1.2 + (sp.h - 1.2) / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Shaded teak lanai apron facing ocean (-Z)
    const lanai = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.82, 0.16, 2.4), mats.teakDeck);
    lanai.position.set(0, 1.32, -sp.d / 2 - 1.1);
    g.add(lanai);

    // Overhanging Hawaiian hipped roof
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(sp.w, sp.d) * 0.78, 2.45, 4),
      roofPalette[sp.ri]
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(sp.w / Math.max(sp.w, sp.d), 1.0, (sp.d + 2.2) / Math.max(sp.w, sp.d));
    roof.position.set(0, sp.h + 1.15, -0.35);
    roof.castShadow = true;
    g.add(roof);

    // Warm interior windows (front & back)
    const winW = sp.w * 0.68;
    for (const wz of [-sp.d / 2 - 0.04, sp.d / 2 + 0.04]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(winW, 1.65), neighborWindowMat);
      win.position.set(0, sp.h - 1.45, wz);
      if (wz < 0) win.rotation.y = Math.PI;
      g.add(win);
    }

    scene.add(g);
  }
}

// ============================================================================
// PHOTOREAL PACIFIC OCEAN GLSL SHADERS (North Shore Oahu / Velzyland Reef)
// ============================================================================
const OCEAN_VERT = [
  'uniform float uTime;',
  'varying vec3 vWorldPos;',
  'varying float vWaveH;',
  'void main() {',
  '  vec4 wp = modelMatrix * vec4(position, 1.0);',
  '  float shoreCurve = -24.5 + sin(wp.x * 0.024) * 4.2 + cos(wp.x * 0.055) * 1.4;',
  '  float distFromShore = max(0.0, shoreCurve - wp.z);',
  '  float shoreFade = smoothstep(0.0, 20.0, distFromShore);',
  '  float shoalBoost = 1.0 + 0.45 * smoothstep(55.0, 18.0, distFromShore) * shoreFade;',
  '  float s1 = sin(wp.z * 0.14 - uTime * 1.12 + sin(wp.x * 0.032) * 1.6) * 0.22;',
  '  float s2 = sin(wp.z * 0.27 - uTime * 1.52 + wp.x * 0.075) * 0.085;',
  '  float s3 = cos(wp.z * 0.48 - uTime * 2.05 - wp.x * 0.11) * 0.035;',
  '  float h = (s1 + s2 + s3) * shoreFade * shoalBoost;',
  '  wp.y += h;',
  '  vWorldPos = wp.xyz;',
  '  vWaveH = h;',
  '  gl_Position = projectionMatrix * viewMatrix * wp;',
  '}',
].join('\n');

const OCEAN_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uSunDir;',
  'uniform vec3 uSunColor;',
  'uniform vec3 uDeepColor;',
  'uniform vec3 uShallowColor;',
  'uniform vec3 uReefColor;',
  'uniform vec3 uSkyZenith;',
  'uniform vec3 uSkyHorizon;',
  'varying vec3 vWorldPos;',
  'varying float vWaveH;',
  'float hash(vec2 p) {',
  '  p = fract(p * vec2(123.34, 456.21));',
  '  p += dot(p, p + 45.32);',
  '  return fract(p.x * p.y);',
  '}',
  'float noise(vec2 p) {',
  '  vec2 i = floor(p);',
  '  vec2 f = fract(p);',
  '  vec2 u = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),',
  '             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);',
  '}',
  'float waveHeight(vec2 uv, float t) {',
  '  float w = 0.0;',
  '  w += noise(uv * 0.18 + vec2(t * 0.18, -t * 0.42)) * 0.50;',
  '  w += noise(uv * 0.46 + vec2(-t * 0.28, -t * 0.68)) * 0.27;',
  '  w += noise(uv * 1.15 + vec2(t * 0.42, -t * 0.95)) * 0.14;',
  '  w += noise(uv * 2.65 + vec2(-t * 0.62, -t * 1.25)) * 0.09;',
  '  return w;',
  '}',
  'void main() {',
  '  vec2 uv = vWorldPos.xz;',
  '  float shoreCurve = -24.5 + sin(uv.x * 0.024) * 4.2 + cos(uv.x * 0.055) * 1.4;',
  '  float distFromShore = max(0.0, shoreCurve - uv.y);',
  '  float camDist = length(cameraPosition.xz - uv);',
  '  float detailFade = 1.0 - smoothstep(45.0, 260.0, camDist);',
  '  float eps = 0.28;',
  '  float hC = waveHeight(uv, uTime);',
  '  float hX = waveHeight(uv + vec2(eps, 0.0), uTime);',
  '  float hZ = waveHeight(uv + vec2(0.0, eps), uTime);',
  '  float swellSlope = cos(uv.y * 0.14 - uTime * 1.12 + sin(uv.x * 0.032) * 1.6) * 0.09 * smoothstep(0.0, 20.0, distFromShore);',
  '  float nScale = mix(0.45, 1.35, detailFade);',
  '  vec3 N = normalize(vec3((hC - hX) * nScale, 1.0, (hC - hZ) * nScale + swellSlope));',
  '  vec3 V = normalize(cameraPosition - vWorldPos);',
  '  vec3 L = normalize(uSunDir);',
  '  float NdotV = max(dot(N, V), 0.0);',
  '  float fresnel = 0.025 + 0.975 * pow(1.0 - NdotV, 4.4);',
  '  float shallowT = smoothstep(0.0, 18.0, distFromShore);',
  '  float deepT = smoothstep(14.0, 88.0, distFromShore);',
  '  vec3 sandTint = uShallowColor * vec3(1.18, 1.12, 0.96);',
  '  vec3 waterCol = mix(sandTint, uShallowColor, shallowT);',
  '  waterCol = mix(waterCol, uDeepColor, deepT);',
  '  float reefN = noise(uv * 0.026 + vec2(1.4, -0.7)) * 0.65 + noise(uv * 0.075) * 0.35;',
  '  float reefBand = smoothstep(7.0, 22.0, distFromShore) * (1.0 - smoothstep(42.0, 96.0, distFromShore));',
  '  float reefMask = smoothstep(0.46, 0.72, reefN) * reefBand;',
  '  waterCol = mix(waterCol, uReefColor, reefMask * 0.72);',
  '  float sss = pow(max(dot(V, -L + N * 0.45), 0.0), 3.0) * max(0.0, vWaveH + 0.14) * 1.4;',
  '  waterCol += uShallowColor * sss * (0.4 + 0.6 * (1.0 - deepT));',
  '  vec3 R = reflect(-V, N);',
  '  vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.62));',
  '  vec3 col = mix(waterCol, skyRefl, clamp(fresnel * 0.86 + 0.05, 0.0, 0.90));',
  '  vec3 H = normalize(L + V);',
  '  float NdotH = max(dot(N, H), 0.0);',
  '  float sparkle = pow(NdotH, 320.0) * 3.1 + pow(NdotH, 52.0) * 0.34;',
  '  col += uSunColor * sparkle;',
  '  float warp = noise(uv * 0.055 + vec2(0.0, -uTime * 0.08)) * 3.8;',
  '  float outerWave = sin(distFromShore * 0.22 + uTime * 1.18 + warp);',
  '  float outerSurf = smoothstep(0.84, 0.98, outerWave) * smoothstep(72.0, 48.0, distFromShore) * smoothstep(26.0, 38.0, distFromShore);',
  '  float midWave = sin(distFromShore * 0.34 + uTime * 1.48 + warp * 1.2 + 1.4);',
  '  float midSurf = smoothstep(0.80, 0.97, midWave) * smoothstep(38.0, 18.0, distFromShore) * smoothstep(3.0, 10.0, distFromShore);',
  '  float swashPush = sin(uv.x * 0.11 + uTime * 0.85) * 1.8 + sin(uv.x * 0.27 - uTime * 1.15) * 0.7;',
  '  float swash = smoothstep(6.2, 0.0, distFromShore + swashPush);',
  '  float foamFine = noise(uv * 0.95 + vec2(0.0, -uTime * 0.55)) * 0.65 + noise(uv * 2.4 + vec2(uTime * 0.2, -uTime * 0.8)) * 0.35;',
  '  float foam = clamp(outerSurf * (0.55 + foamFine * 0.65) + midSurf * (0.62 + foamFine * 0.55) + swash * smoothstep(0.24, 0.74, foamFine + (1.0 - distFromShore * 0.18)), 0.0, 1.0);',
  '  vec3 foamTint = mix(vec3(0.95, 0.98, 1.0), uSunColor * 0.45 + vec3(0.58), 0.32);',
  '  col = mix(col, foamTint, foam * 0.90);',
  '  float horizonFade = smoothstep(115.0, 410.0, camDist);',
  '  col = mix(col, uSkyHorizon, pow(horizonFade, 1.15) * 0.94);',
  '  float alpha = smoothstep(0.0, 2.8, distFromShore + 1.9);',
  '  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.98));',
  '}',
].join('\n');

// ============================================================================
// INFINITY POOL CAUSTICS, WATER SURFACE & SPILLOVER WEIR SHADERS
// ============================================================================
const CAUSTIC_VERT = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}',
].join('\n');

const CAUSTIC_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uSunColor;',
  'varying vec2 vUv;',
  'float causticLayer(vec2 p, float t) {',
  '  float a = sin(p.x * 2.2 + t * 1.45 + sin(p.y * 2.5 - t * 1.1));',
  '  float b = cos(p.y * 2.7 - t * 1.32 + cos(p.x * 2.0 + t * 0.95));',
  '  return pow(clamp((a * b) * 0.5 + 0.5, 0.0, 1.0), 3.4);',
  '}',
  'void main() {',
  '  vec2 p1 = vUv * vec2(14.0, 5.2);',
  '  vec2 p2 = vUv * vec2(21.0, 8.0) + vec2(3.1, 1.7);',
  '  float c = causticLayer(p1, uTime) * 0.72 + causticLayer(p2, -uTime * 0.85) * 0.45;',
  '  vec2 g = abs(fract(vUv * vec2(40.0, 14.0) - 0.5) - 0.5);',
  '  float grout = smoothstep(0.03, 0.075, min(g.x, g.y));',
  '  float edgeShade = smoothstep(0.0, 0.14, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));',
  '  vec3 tileCol = mix(vec3(0.03, 0.38, 0.48), vec3(0.09, 0.68, 0.76), grout);',
  '  tileCol *= (0.76 + 0.24 * edgeShade);',
  '  vec3 col = tileCol + (vec3(0.32, 0.62, 0.64) + uSunColor * 0.22) * c * 0.95;',
  '  gl_FragColor = vec4(col, 1.0);',
  '}',
].join('\n');

const POOL_SURF_VERT = [
  'uniform float uTime;',
  'varying vec3 vWorldPos;',
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  vec4 wp = modelMatrix * vec4(position, 1.0);',
  '  wp.y += sin(wp.x * 2.8 + uTime * 2.0) * 0.011 + cos(wp.z * 3.4 - uTime * 1.6) * 0.011;',
  '  vWorldPos = wp.xyz;',
  '  gl_Position = projectionMatrix * viewMatrix * wp;',
  '}',
].join('\n');

const POOL_SURF_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uSunDir;',
  'uniform vec3 uSunColor;',
  'uniform vec3 uSkyHorizon;',
  'uniform vec3 uSkyZenith;',
  'varying vec3 vWorldPos;',
  'varying vec2 vUv;',
  'void main() {',
  '  float r1 = sin(vUv.x * 38.0 + uTime * 2.3) * cos(vUv.y * 18.0 - uTime * 1.9);',
  '  float r2 = cos(vUv.x * 64.0 - uTime * 2.8 + vUv.y * 28.0);',
  '  vec3 N = normalize(vec3(r1 * 0.08 + r2 * 0.035, 1.0, r1 * 0.075 - r2 * 0.035));',
  '  vec3 V = normalize(cameraPosition - vWorldPos);',
  '  vec3 L = normalize(uSunDir);',
  '  float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 3.6);',
  '  vec3 R = reflect(-V, N);',
  '  vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.65));',
  '  vec3 turquoise = vec3(0.06, 0.74, 0.82);',
  '  vec3 col = mix(turquoise, skyRefl, clamp(fresnel * 0.72, 0.0, 0.82));',
  '  vec3 H = normalize(L + V);',
  '  float spec = pow(max(dot(N, H), 0.0), 180.0) * 2.2 + pow(max(dot(N, H), 0.0), 36.0) * 0.22;',
  '  col += uSunColor * spec;',
  '  // Gleaming spillover highlight along oceanfront negative-edge weir',
  '  float weirEdge = smoothstep(0.09, 0.0, vUv.y);',
  '  col += vec3(0.55, 0.92, 0.98) * weirEdge * (0.28 + 0.14 * sin(vUv.x * 48.0 + uTime * 3.5));',
  '  gl_FragColor = vec4(col, 0.46 + fresnel * 0.36 + weirEdge * 0.18);',
  '}',
].join('\n');

const WEIR_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uSkyHorizon;',
  'uniform vec3 uSunColor;',
  'varying vec2 vUv;',
  'void main() {',
  '  float streak1 = sin(vUv.x * 72.0 + sin(vUv.y * 8.0 + uTime * 4.5)) * 0.5 + 0.5;',
  '  float streak2 = sin(vUv.x * 130.0 - uTime * 1.4 + vUv.y * 24.0 + uTime * 6.2) * 0.5 + 0.5;',
  '  float flow = streak1 * 0.55 + streak2 * 0.45;',
  '  float topGleam = smoothstep(0.84, 1.0, vUv.y);',
  '  float baseFoam = smoothstep(0.18, 0.0, vUv.y) * (0.55 + 0.45 * streak2);',
  '  vec3 col = mix(vec3(0.14, 0.68, 0.76), uSkyHorizon, 0.36);',
  '  col += uSunColor * (flow * 0.22 + topGleam * 0.55);',
  '  col = mix(col, vec3(0.92, 0.98, 1.0), baseFoam * 0.68);',
  '  gl_FragColor = vec4(col, 0.44 + flow * 0.18 + topGleam * 0.24 + baseFoam * 0.22);',
  '}',
].join('\n');

// ============================================================================
// TRADE-WIND CUMULUS CLOUD RIM-LIT SHADER
// ============================================================================
const CLOUD_VERT = [
  'varying vec2 vUv;',
  'varying vec3 vWorldPos;',
  'void main() {',
  '  vUv = uv;',
  '  vec4 wp = modelMatrix * vec4(position, 1.0);',
  '  vWorldPos = wp.xyz;',
  '  gl_Position = projectionMatrix * viewMatrix * wp;',
  '}',
].join('\n');

const CLOUD_FRAG = [
  'uniform sampler2D uMap;',
  'uniform vec3 uLitColor;',
  'uniform vec3 uRimColor;',
  'uniform vec3 uShadowColor;',
  'uniform vec3 uSunDir;',
  'uniform float uOpacity;',
  'varying vec2 vUv;',
  'varying vec3 vWorldPos;',
  'void main() {',
  '  vec4 tex = texture2D(uMap, vUv);',
  '  if (tex.a < 0.015) discard;',
  '  vec3 dirToCloud = normalize(vWorldPos);',
  '  float sunAlign = pow(max(dot(dirToCloud, normalize(uSunDir)), 0.0), 3.0);',
  '  float topGrad = smoothstep(0.24, 0.78, vUv.y);',
  '  vec3 baseCol = mix(uShadowColor, uLitColor, clamp(tex.r * 0.6 + topGrad * 0.55, 0.0, 1.0));',
  '  float edgeRim = smoothstep(0.65, 0.12, tex.a) * (0.35 + 0.65 * sunAlign);',
  '  vec3 col = mix(baseCol, uRimColor, clamp(edgeRim * 0.75 + sunAlign * 0.35 * topGrad, 0.0, 0.92));',
  '  gl_FragColor = vec4(col, tex.a * uOpacity);',
  '}',
].join('\n');

export function buildEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  mats: MaterialLibrary
): EnvironmentSystem {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  // Hawaiian Sky Dome with Atmospheric Scattering & Soft Coastal Horizon Mist
  const skyUniforms = {
    uZenith: { value: new THREE.Color(0x1a66ba) },
    uHorizon: { value: new THREE.Color(0xa3d6f2) },
    uGround: { value: new THREE.Color(0x6d8ea3) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5).normalize() },
    uSunCol: { value: new THREE.Color(0xfff4d6) },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: [
      'varying vec3 vDir;',
      'void main() {',
      '  vDir = normalize(position);',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uZenith;',
      'uniform vec3 uHorizon;',
      'uniform vec3 uGround;',
      'uniform vec3 uSunDir;',
      'uniform vec3 uSunCol;',
      'varying vec3 vDir;',
      'void main() {',
      '  vec3 d = normalize(vDir);',
      '  float h = clamp(d.y, 0.0, 1.0);',
      '  vec3 col = mix(uHorizon, uZenith, pow(h, 0.54));',
      '  // Soft coastal marine-layer mist band hugging the horizon',
      '  float mist = exp(-abs(d.y) * 14.0) * 0.24;',
      '  col = mix(col, mix(uHorizon, uSunCol, 0.14), mist);',
      '  if (d.y < 0.0) col = mix(uHorizon, uGround, clamp(-d.y * 3.0, 0.0, 1.0));',
      '  float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);',
      '  col += uSunCol * pow(sunAmt, 8.0) * 0.22;',
      '  col += uSunCol * pow(sunAmt, 42.0) * 0.36;',
      '  col += uSunCol * smoothstep(0.9986, 0.9997, sunAmt) * 2.5;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}',
    ].join('\n'),
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(960, 36, 22), skyMat);
  scene.add(sky);

  const sunVec = new THREE.Vector3();
  let envRT: THREE.WebGLRenderTarget | null = null;

  const sunLight = new THREE.DirectionalLight(0xfff8ea, 3.1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 120;
  sunLight.shadow.camera.left = -30;
  sunLight.shadow.camera.right = 30;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  sunLight.shadow.bias = -0.0003;
  sunLight.shadow.normalBias = 0.028;
  scene.add(sunLight);
  scene.add(sunLight.target);
  sunLight.target.position.set(2, 2.5, -2);

  const hemiLight = new THREE.HemisphereLight(0x8fd2f7, 0xd9b98c, 0.92);
  scene.add(hemiLight);

  const interiorLights: { light: THREE.PointLight; baseIntensity: number }[] = [];
  const addWarmLight = (x: number, y: number, z: number, color: number, baseIntensity: number, dist: number) => {
    const pt = new THREE.PointLight(color, baseIntensity, dist, 1.5);
    pt.position.set(x, y, z);
    scene.add(pt);
    interiorLights.push({ light: pt, baseIntensity });
  };
  addWarmLight(3.2, LEVELS.MAIN + 3.8, 2.8, 0xffdfb0, 5.5, 16);
  addWarmLight(3.2, LEVELS.MAIN + 2.6, -3.0, 0xffe3b8, 5.0, 15);
  addWarmLight(10.4, LEVELS.MAIN + 2.55, 1.8, 0xffd596, 8.0, 15);
  addWarmLight(9.2, LEVELS.MAIN + 2.35, -3.2, 0xffd89c, 5.5, 13);
  addWarmLight(12.2, LEVELS.UPPER + 2.4, -1.5, 0xffe1b5, 5.0, 14);
  addWarmLight(17.1, LEVELS.UPPER + 2.5, 1.8, 0xffe5be, 6.5, 12);
  addWarmLight(-1.5, LEVELS.MAIN - 0.1, -13.2, 0x45e8f0, 4.5, 14);

  const fog = new THREE.FogExp2(0xcfe8f5, 0.0018);
  scene.fog = fog;

  // Lush Pupukea coastal ground plane
  const lawnGeo = new THREE.PlaneGeometry(580, 185);
  lawnGeo.rotateX(-Math.PI / 2);
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3b6327, roughness: 0.95 });
  const lawn = new THREE.Mesh(lawnGeo, lawnMat);
  lawn.position.set(0, -0.06, 84);
  lawn.receiveShadow = true;
  scene.add(lawn);

  // Napo'onala Place coral-gravel motor court leading to the 3 inland D1 garage doors
  const courtGeo = new THREE.PlaneGeometry(34, 24);
  courtGeo.rotateX(-Math.PI / 2);
  const court = new THREE.Mesh(courtGeo, mats.motorCourt);
  court.position.set(-14.5, 0.008, 18.5);
  court.receiveShadow = true;
  scene.add(court);

  // Organic cut-basalt stepping-stone walkway leading straight to the Garden Stair (entry5.jpg & A003)
  const driveGeo = new THREE.PlaneGeometry(18, 14);
  driveGeo.rotateX(-Math.PI / 2);
  const drive = new THREE.Mesh(driveGeo, mats.steppingDrive);
  drive.position.set(-3.2, 0.018, 14.5);
  drive.receiveShadow = true;
  scene.add(drive);

  // Low honed coral-stone Napo'onala Place garden boundary walls & entry pillars
  const wall1 = new THREE.Mesh(new THREE.BoxGeometry(16, 1.15, 0.48), mats.coralStone);
  wall1.position.set(11.5, 0.575, 22.8);
  wall1.castShadow = true;
  wall1.receiveShadow = true;
  scene.add(wall1);
  const wall2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.15, 16), mats.coralStone);
  wall2.position.set(-28.5, 0.575, 15.5);
  wall2.castShadow = true;
  scene.add(wall2);
  for (const px of [3.5, -2.5]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.48, 0.75), mats.coralStone);
    pil.position.set(px, 0.74, 22.8);
    pil.castShadow = true;
    scene.add(pil);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.32), mats.coveGlow);
    lantern.position.set(px, 1.58, 22.8);
    scene.add(lantern);
  }

  // Neighboring Pupukea coastal homes (with time-of-day warm window glow)
  const neighborWindowMat = new THREE.MeshStandardMaterial({
    color: 0x354752,
    emissive: 0xffc67c,
    emissiveIntensity: 0.15,
    roughness: 0.2,
    metalness: 0.35,
  });
  createNeighborHomes(scene, mats, neighborWindowMat);

  // Sculpted Velzyland Golden Coral Sand Beach
  const shoreZAt = (x: number) => -24.5 + Math.sin(x * 0.024) * 4.2 + Math.cos(x * 0.055) * 1.4;
  const beachGeo = new THREE.PlaneGeometry(380, 62, 88, 28);
  beachGeo.rotateX(-Math.PI / 2);
  const bPos = beachGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const z = bPos.getZ(i);
    const worldZ = z - 35;
    const sz = shoreZAt(x);
    let y = 0.0;
    if (worldZ > sz + 5.5) {
      y = 0.16 + Math.sin(x * 0.045) * 0.12;
    } else {
      const t = Math.min(1, (sz + 5.5 - worldZ) / 18.5);
      y = 0.16 * (1 - t) - t * 1.55 + Math.sin(x * 0.08) * 0.05;
    }
    bPos.setY(i, y);
  }
  beachGeo.computeVertexNormals();
  const beach = new THREE.Mesh(beachGeo, mats.sand);
  beach.position.set(0, 0, -35);
  beach.receiveShadow = true;
  scene.add(beach);

  // Curved glistening wet reflective tide swash ribbon hugging the organic shoreline
  const wetGeo = new THREE.PlaneGeometry(360, 6.8, 92, 4);
  wetGeo.rotateX(-Math.PI / 2);
  const wPos = wetGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const x = wPos.getX(i);
    const localZ = wPos.getZ(i);
    wPos.setZ(i, localZ + shoreZAt(x) - 0.8);
    wPos.setY(i, -0.32 + (localZ / 6.8) * 0.25);
  }
  wetGeo.computeVertexNormals();
  const wetSandMat = new THREE.MeshPhysicalMaterial({
    color: 0x947852,
    roughness: 0.11,
    metalness: 0.06,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.72,
  });
  const wetStrip = new THREE.Mesh(wetGeo, wetSandMat);
  wetStrip.receiveShadow = true;
  scene.add(wetStrip);

  // Photoreal Animated Pacific Ocean (Velzyland Reef & Multi-Band North Shore Surf)
  const oceanUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5).normalize() },
    uSunColor: { value: new THREE.Color(0xfff6e3) },
    uDeepColor: { value: new THREE.Color(0.015, 0.16, 0.40) },
    uShallowColor: { value: new THREE.Color(0.07, 0.68, 0.72) },
    uReefColor: { value: new THREE.Color(0.03, 0.25, 0.30) },
    uSkyZenith: { value: new THREE.Color(0.10, 0.40, 0.73) },
    uSkyHorizon: { value: new THREE.Color(0.64, 0.84, 0.95) },
  };
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    transparent: true,
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
  });
  const oceanGeo = new THREE.PlaneGeometry(820, 520, 150, 110);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, -0.40, -284);
  scene.add(ocean);

  // Raised Oceanfront Infinity Pool with Shimmering Caustics & Animated Spillover Weir
  const poolGroup = new THREE.Group();
  const px = -2.2;
  const pz = -13.15;
  const pw = 11.4;
  const pd = 3.85;
  const poolTopY = LEVELS.MAIN - 0.12;
  const poolDepth = 1.45;
  const wallT = 0.28;

  const buildPoolWall = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.concrete);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    poolGroup.add(m);
  };
  const shellH = poolTopY + 0.1;
  buildPoolWall(pw, shellH - 0.05, wallT, px, (shellH - 0.05) / 2, pz - pd / 2);
  buildPoolWall(pw, shellH, wallT, px, shellH / 2, pz + pd / 2);
  buildPoolWall(wallT, shellH, pd, px - pw / 2, shellH / 2, pz);
  buildPoolWall(wallT, shellH, pd, px + pw / 2, shellH / 2, pz);

  const copingMat = mats.coralStone;
  const copingN = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.14, 0.07, 0.36), copingMat);
  copingN.position.set(px, poolTopY + 0.02, pz + pd / 2);
  poolGroup.add(copingN);
  const copingW = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, pd + 0.14), copingMat);
  copingW.position.set(px - pw / 2, poolTopY + 0.02, pz);
  poolGroup.add(copingW);
  const copingE = copingW.clone();
  copingE.position.set(px + pw / 2, poolTopY + 0.02, pz);
  poolGroup.add(copingE);

  const poolUniforms = { uTime: { value: 0 } };
  const causticMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: poolUniforms.uTime,
      uSunColor: oceanUniforms.uSunColor,
    },
    vertexShader: CAUSTIC_VERT,
    fragmentShader: CAUSTIC_FRAG,
  });
  const poolFloor = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.5, pd - 0.5).rotateX(-Math.PI / 2), causticMat);
  poolFloor.position.set(px, poolTopY - poolDepth, pz);
  poolGroup.add(poolFloor);

  const innerN = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.5, poolDepth), mats.poolTile);
  innerN.position.set(px, poolTopY - poolDepth / 2, pz - pd / 2 + 0.16);
  poolGroup.add(innerN);
  const innerS = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.5, poolDepth), mats.poolTile);
  innerS.rotation.y = Math.PI;
  innerS.position.set(px, poolTopY - poolDepth / 2, pz + pd / 2 - 0.16);
  poolGroup.add(innerS);

  const poolSurfaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: poolUniforms.uTime,
      uSunDir: oceanUniforms.uSunDir,
      uSunColor: oceanUniforms.uSunColor,
      uSkyHorizon: oceanUniforms.uSkyHorizon,
      uSkyZenith: oceanUniforms.uSkyZenith,
    },
    transparent: true,
    vertexShader: POOL_SURF_VERT,
    fragmentShader: POOL_SURF_FRAG,
  });
  const poolWater = new THREE.Mesh(
    new THREE.PlaneGeometry(pw - 0.38, pd - 0.38, 36, 16).rotateX(-Math.PI / 2),
    poolSurfaceMat
  );
  poolWater.position.set(px, poolTopY - 0.06, pz);
  poolGroup.add(poolWater);

  // Gleaming animated spillover weir water curtain
  const weirShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: poolUniforms.uTime,
      uSkyHorizon: oceanUniforms.uSkyHorizon,
      uSunColor: oceanUniforms.uSunColor,
    },
    transparent: true,
    depthWrite: false,
    vertexShader: CAUSTIC_VERT,
    fragmentShader: WEIR_FRAG,
  });
  const weirSheet = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.45, shellH - 0.16), weirShaderMat);
  weirSheet.rotation.y = Math.PI;
  weirSheet.position.set(px, (shellH - 0.16) / 2, pz - pd / 2 - 0.165);
  poolGroup.add(weirSheet);
  scene.add(poolGroup);

  // Sculpted Pupukea / Ko'olau Volcanic Ridgeline with Eroded Pali Flutes & Valleys
  const ridgeGeo = new THREE.PlaneGeometry(600, 210, 128, 48);
  ridgeGeo.rotateX(-Math.PI / 2);
  const rPos = ridgeGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const z = rPos.getZ(i);
    const t = Math.max(0, (z + 105) / 210);
    // Sharp Ko'olau eroded ridge flutes, terraced valleys & volcanic pali crags
    const valley = Math.sin(x * 0.019 + 0.5) * 14.0 + Math.cos(x * 0.044 - z * 0.018) * 7.5;
    const flute = Math.pow(Math.abs(Math.sin(x * 0.056 + Math.sin(z * 0.032) * 1.6)), 0.72) * 13.5;
    const spur = Math.abs(Math.cos(x * 0.11 + z * 0.045)) * 4.2;
    const crag = Math.sin(x * 0.22 + z * 0.15) * 1.9 + Math.cos(x * 0.34 - z * 0.24) * 1.1;
    const h = Math.pow(t, 1.38) * (34 + valley + flute + spur + crag);
    rPos.setY(i, h - 0.35);
  }
  ridgeGeo.computeVertexNormals();
  const ridge = new THREE.Mesh(ridgeGeo, mats.mountainCanopy);
  ridge.position.set(0, 0, 124);
  scene.add(ridge);

  // Sculpted Ringed Coconut Palms (varied heights & authentic ocean-breeze lean)
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    map: createRingedPalmTrunkTexture(),
    roughness: 0.9,
  });
  const palmFrondUpperMat = new THREE.MeshStandardMaterial({
    color: 0x528f32,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const palmFrondLowerMat = new THREE.MeshStandardMaterial({
    color: 0x356922,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3e20, roughness: 0.76 });

  const palmSpecs: [number, number, number, number, number, number][] = [
    [-16.5, -18.2, 9.6, -1.6, -1.8, 1],
    [-12.2, -19.0, 11.4, 1.1, -2.2, 2],
    [-8.8, -17.6, 8.8, -1.2, -1.4, 3],
    [-5.2, -19.4, 10.6, -0.8, -2.3, 4],
    [2.6, -19.8, 9.8, 1.4, -1.9, 5],
    [7.4, -18.8, 12.0, 1.8, -2.1, 6],
    [13.4, -19.2, 10.4, 0.9, -1.8, 7],
    [20.8, -17.8, 11.6, 2.2, -1.5, 8],
    [24.5, -14.2, 9.4, 1.9, -0.8, 9],
    [-23.5, -12.5, 10.8, -2.1, -1.2, 10],
    [-18.8, 11.2, 10.2, -1.4, 1.2, 11],
    [8.8, 13.5, 11.5, 1.2, 1.4, 12],
    [21.8, 3.8, 10.6, -1.0, 0.9, 13],
    [23.2, -1.8, 9.8, 1.2, -1.1, 14],
    // Extended Velzyland coastal & neighborhood palms
    [-32.5, -16.5, 12.6, -2.4, -1.9, 15],
    [-38.0, -8.5, 10.4, -1.5, -1.2, 16],
    [32.0, -16.8, 12.4, 2.3, -1.8, 17],
    [36.5, -7.2, 10.8, 1.6, -1.0, 18],
    [-28.0, 22.0, 11.8, -1.3, 1.1, 19],
    [26.5, 18.5, 12.2, 1.4, 1.2, 20],
    [-14.5, 34.0, 13.0, -1.1, 0.8, 21],
    [16.0, 35.5, 12.5, 1.2, 0.9, 22],
  ];

  const palmCrowns: THREE.Object3D[] = [];
  for (const [x, z, h, lx, lz, seed] of palmSpecs) {
    const palm = createCoconutPalm(h, lx, lz, seed, palmTrunkMat, palmFrondUpperMat, palmFrondLowerMat, coconutMat);
    palm.position.set(x, 0, z);
    scene.add(palm);
    if (palm.children[1]) palmCrowns.push(palm.children[1]);
  }

  createTropicalShrubBelt(scene);
  createHawaiianAccentBotanicals(scene);
  createSurfboardRack(scene, mats.teakDeck);

  // Dark Volcanic Basalt Lava Rock Outcrops (layered craggy clusters)
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  const rp = rockGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const rx = rp.getX(i), ry = rp.getY(i), rz = rp.getZ(i);
    const crag = 0.82 + Math.sin(rx * 5.2 + rz * 4.1) * 0.16 + Math.cos(ry * 6.3) * 0.12;
    rp.setXYZ(i, rx * crag, ry * crag, rz * crag);
  }
  rockGeo.computeVertexNormals();

  const boulderCoords: [number, number, number, number][] = [
    [-9.2, 0.35, -15.6, 0.92],
    [-8.3, 0.25, -16.1, 0.58],
    [-10.1, 0.22, -16.2, 0.46],
    [4.4, 0.35, -15.8, 0.82],
    [5.3, 0.22, -16.3, 0.48],
    [15.8, 0.34, -16.6, 0.78],
    [16.6, 0.24, -17.3, 0.52],
    [21.6, 0.32, -16.2, 0.68],
    [-4.2, 0.38, 11.2, 0.68],
    [1.4, 0.32, 11.4, 0.60],
    [-25.5, 0.42, -18.5, 1.15],
    [26.8, 0.40, -18.8, 1.08],
  ];
  for (const [x, y, z, s] of boulderCoords) {
    const b = new THREE.Mesh(rockGeo, mats.basaltRock);
    b.position.set(x, y, z);
    b.scale.set(s * 1.35, s * 0.68, s * 1.08);
    b.rotation.set(0.28, x * 1.1, 0.18);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
  }

  // Multi-Layered Rim-Lit Hawaiian Trade-Wind Cumulus Clouds
  const cloudTex = createCloudTexture();
  const cloudUniforms = {
    uMap: { value: cloudTex },
    uLitColor: { value: new THREE.Color(0xffffff) },
    uRimColor: { value: new THREE.Color(0xfff8ec) },
    uShadowColor: { value: new THREE.Color(0x9ab8cf) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5).normalize() },
    uOpacity: { value: 0.82 },
  };
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: cloudUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: CLOUD_VERT,
    fragmentShader: CLOUD_FRAG,
  });

  const clouds: { mesh: THREE.Mesh; speed: number; baseY: number; phase: number }[] = [];
  const cloudPlaneGeo = new THREE.PlaneGeometry(1, 1);
  // Lower trade-wind cumulus deck + higher sunlit alto-cumulus layer
  const cloudSpecs: [number, number, number, number, number][] = [
    [-165, 56, -265, 92, 0.42],
    [-68, 66, -295, 118, 0.36],
    [35, 54, -270, 96, 0.40],
    [138, 64, -245, 110, 0.38],
    [225, 58, -195, 88, 0.44],
    [-235, 52, -165, 84, 0.42],
    [-110, 98, -340, 145, 0.28],
    [95, 106, -330, 152, 0.26],
    [-195, 62, 130, 96, 0.35],
    [-55, 76, 220, 115, 0.32],
    [85, 72, 230, 108, 0.34],
    [205, 66, 125, 92, 0.36],
  ];
  for (let i = 0; i < cloudSpecs.length; i++) {
    const [x, y, z, sc, aspect] = cloudSpecs[i];
    const m = new THREE.Mesh(cloudPlaneGeo, cloudMat);
    m.position.set(x, y, z);
    m.scale.set(sc * 1.95, sc * aspect * 1.95, 1);
    m.lookAt(0, y * 0.65, 0);
    scene.add(m);
    clouds.push({
      mesh: m,
      speed: 0.22 + (i % 5) * 0.06,
      baseY: y,
      phase: i * 1.3,
    });
  }

  function applyTimePreset(preset: TimePreset) {
    const cfg = TIME_CONFIGS[preset];
    const phi = THREE.MathUtils.degToRad(90 - cfg.elevation);
    const theta = THREE.MathUtils.degToRad(cfg.azimuth);
    sunVec.setFromSphericalCoords(1, phi, theta);

    skyUniforms.uZenith.value.setRGB(...cfg.skyZenith);
    skyUniforms.uHorizon.value.setRGB(...cfg.skyHorizon);
    skyUniforms.uGround.value.setRGB(...cfg.skyGround);
    skyUniforms.uSunCol.value.setHex(cfg.sunColor);
    skyUniforms.uSunDir.value.copy(sunVec);

    const skyScene = new THREE.Scene();
    const skyClone = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), skyMat);
    skyScene.add(skyClone);
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(skyScene, 0.04);
    scene.environment = envRT.texture;

    sunLight.position.copy(sunVec).multiplyScalar(58).add(new THREE.Vector3(2, 0, -2));
    sunLight.color.setHex(cfg.sunColor);
    sunLight.intensity = cfg.sunIntensity;

    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiIntensity;

    fog.color.setHex(cfg.fogColor);
    fog.density = cfg.fogDensity;
    renderer.toneMappingExposure = cfg.exposure;

    oceanUniforms.uSunDir.value.copy(sunVec);
    oceanUniforms.uSunColor.value.setHex(cfg.sunColor);
    oceanUniforms.uDeepColor.value.setRGB(...cfg.oceanDeep);
    oceanUniforms.uShallowColor.value.setRGB(...cfg.oceanShallow);
    oceanUniforms.uReefColor.value.setRGB(...cfg.oceanReef);
    oceanUniforms.uSkyZenith.value.setRGB(...cfg.skyZenith);
    oceanUniforms.uSkyHorizon.value.setRGB(...cfg.skyHorizon);

    cloudUniforms.uLitColor.value.setHex(cfg.cloudLit);
    cloudUniforms.uRimColor.value.setHex(cfg.cloudRim);
    cloudUniforms.uShadowColor.value.setHex(cfg.cloudShadow);
    cloudUniforms.uSunDir.value.copy(sunVec);
    cloudUniforms.uOpacity.value = cfg.cloudOpacity;

    neighborWindowMat.emissiveIntensity = cfg.neighborGlow;

    mats.coveGlow.emissiveIntensity = 1.4 + cfg.interiorGlow * 1.1;
    for (const item of interiorLights) {
      item.light.intensity = item.baseIntensity * cfg.interiorGlow;
    }
  }

  applyTimePreset('midday');

  function update(elapsed: number) {
    oceanUniforms.uTime.value = elapsed;
    poolUniforms.uTime.value = elapsed;

    for (const crown of palmCrowns) {
      const ph = crown.userData.swayPhase || 0;
      crown.rotation.z = Math.sin(elapsed * 0.85 + ph) * 0.042;
      crown.rotation.x = Math.cos(elapsed * 0.65 + ph * 1.3) * 0.026;
    }

    for (const c of clouds) {
      c.mesh.position.x += c.speed * 0.011;
      if (c.mesh.position.x > 290) c.mesh.position.x = -290;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.14 + c.phase) * 0.45;
      c.mesh.lookAt(0, c.mesh.position.y * 0.65, 0);
    }
  }

  return { applyTimePreset, update };
}
