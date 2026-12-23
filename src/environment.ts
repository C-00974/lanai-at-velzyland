import * as THREE from 'three';
import { LEVELS, TimePreset } from './constants';
import { MaterialLibrary, createCloudTexture } from './textures';

export interface SolarInfo {
  hour: number;
  altDeg: number;
  azDeg: number;
  preset: TimePreset | null;
}

export interface EnvironmentSystem {
  applyTimePreset: (preset: TimePreset) => void;
  setTimeBlend: (from: TimePreset, to: TimePreset, t: number) => void;
  setSolarHour: (hour: number) => SolarInfo;
  getSolarInfo: () => SolarInfo;
  update: (elapsed: number) => void;
}

interface SolarPaletteConfig {
    solarHour: number;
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

const TIME_CONFIGS: Record<TimePreset, SolarPaletteConfig> = {
  midday: {
    solarHour: 15.2,
    elevation: 50.4,
    azimuth: -134,
    sunColor: 0xfff5e0,
    sunIntensity: 2.42,
    hemiSky: 0x76c0f0,
    hemiGround: 0x946f45,
    hemiIntensity: 0.36,
    fogColor: 0xbde0f2,
    fogDensity: 0.00155,
    exposure: 0.91,
    interiorGlow: 0.64,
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
    solarHour: 18.35,
    elevation: 7.3,
    azimuth: -108,
    sunColor: 0xffa652,
    sunIntensity: 2.65,
    hemiSky: 0xf4a978,
    hemiGround: 0x6f4d36,
    hemiIntensity: 0.60,
    fogColor: 0xe69f74,
    fogDensity: 0.0021,
    exposure: 1.00,
    interiorGlow: 1.72,
    oceanDeep: [0.03, 0.11, 0.28],
    oceanShallow: [0.12, 0.48, 0.52],
    oceanReef: [0.04, 0.19, 0.24],
    skyZenith: [0.13, 0.19, 0.44],
    skyHorizon: [0.98, 0.58, 0.36],
    skyGround: [0.46, 0.33, 0.29],
    cloudLit: 0xffd1a3,
    cloudRim: 0xff8547,
    cloudShadow: 0x735675,
    cloudOpacity: 0.86,
    neighborGlow: 1.45,
  },
  bluehour: {
    solarHour: 18.92, // 18:55 tropical Blue Hour over Velzyland (WNW residual amber-coral horizon + cobalt-indigo zenith)
    elevation: -0.4,
    azimuth: -101,
    sunColor: 0xff7c54,
    sunIntensity: 0.72,
    hemiSky: 0x48629e,
    hemiGround: 0x332622,
    hemiIntensity: 0.50,
    fogColor: 0x2a3356,
    fogDensity: 0.00255,
    exposure: 1.02,
    interiorGlow: 3.18,
    oceanDeep: [0.010, 0.055, 0.165],
    oceanShallow: [0.035, 0.20, 0.32],
    oceanReef: [0.015, 0.09, 0.165],
    skyZenith: [0.038, 0.082, 0.235],
    skyHorizon: [0.58, 0.31, 0.39],
    skyGround: [0.13, 0.14, 0.23],
    cloudLit: 0xc2898e,
    cloudRim: 0xff8b5a,
    cloudShadow: 0x2f2f52,
    cloudOpacity: 0.68,
    neighborGlow: 2.45,
  },
};

// Continuous True-North Pupukea (21.65° N) solar stops from 06:00 Sunrise through 19:00 Blue Hour
// Preserves exact TIME_CONFIGS parity at Midday (15.2), Golden Hour (18.35), and Blue Hour (18.92)
const SOLAR_STOPS: SolarPaletteConfig[] = [
  {
    solarHour: 6.0,
    elevation: 2.1,
    azimuth: 71,
    sunColor: 0xff9f68,
    sunIntensity: 1.45,
    hemiSky: 0xd99e8e,
    hemiGround: 0x5c463c,
    hemiIntensity: 0.48,
    fogColor: 0xdba896,
    fogDensity: 0.00205,
    exposure: 0.96,
    interiorGlow: 1.48,
    oceanDeep: [0.025, 0.11, 0.27],
    oceanShallow: [0.10, 0.46, 0.54],
    oceanReef: [0.035, 0.19, 0.25],
    skyZenith: [0.14, 0.23, 0.49],
    skyHorizon: [0.96, 0.66, 0.49],
    skyGround: [0.44, 0.36, 0.35],
    cloudLit: 0xffd7bd,
    cloudRim: 0xff9766,
    cloudShadow: 0x726485,
    cloudOpacity: 0.80,
    neighborGlow: 1.15,
  },
  {
    solarHour: 8.5,
    elevation: 35.8,
    azimuth: 80,
    sunColor: 0xfff2d8,
    sunIntensity: 2.28,
    hemiSky: 0x7ec5f2,
    hemiGround: 0x8e6d48,
    hemiIntensity: 0.39,
    fogColor: 0xc2e2f4,
    fogDensity: 0.00162,
    exposure: 0.92,
    interiorGlow: 0.72,
    oceanDeep: [0.016, 0.165, 0.41],
    oceanShallow: [0.075, 0.67, 0.72],
    oceanReef: [0.03, 0.25, 0.30],
    skyZenith: [0.11, 0.42, 0.75],
    skyHorizon: [0.68, 0.85, 0.96],
    skyGround: [0.45, 0.57, 0.65],
    cloudLit: 0xffffff,
    cloudRim: 0xfff6e6,
    cloudShadow: 0x99b7cf,
    cloudOpacity: 0.82,
    neighborGlow: 0.18,
  },
  TIME_CONFIGS.midday,
  TIME_CONFIGS.golden,
  TIME_CONFIGS.bluehour,
  {
    solarHour: 19.0,
    elevation: -1.5,
    azimuth: -100,
    sunColor: 0xf06c4c,
    sunIntensity: 0.52,
    hemiSky: 0x3a518a,
    hemiGround: 0x2b201e,
    hemiIntensity: 0.46,
    fogColor: 0x222a4a,
    fogDensity: 0.00265,
    exposure: 1.03,
    interiorGlow: 3.35,
    oceanDeep: [0.008, 0.045, 0.145],
    oceanShallow: [0.028, 0.17, 0.29],
    oceanReef: [0.012, 0.075, 0.145],
    skyZenith: [0.028, 0.065, 0.205],
    skyHorizon: [0.48, 0.26, 0.36],
    skyGround: [0.10, 0.11, 0.20],
    cloudLit: 0xa87680,
    cloudRim: 0xf07850,
    cloudShadow: 0x262646,
    cloudOpacity: 0.64,
    neighborGlow: 2.65,
  },
];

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
  const p1 = new THREE.Vector3(leanX * 0.25, height * 0.33, leanZ * 0.25);
  const p2 = new THREE.Vector3(leanX * 0.70, height * 0.72, leanZ * 0.70);
  const p3 = new THREE.Vector3(leanX, height, leanZ);
  const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);

  const segs = 26;
  const radial = 10;
  const trunkGeo = new THREE.TubeGeometry(curve, segs, 0.22, radial, false);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = curve.getPointAt(t);
    const flare = t < 0.14 ? (0.14 - t) * 2.4 : 0;
    const ring = 1 + Math.sin(t * 78) * 0.045;
    const scale = (1.34 + flare - t * 0.72) * ring;
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      pos.setXYZ(idx, center.x + vx * scale, center.y + vy * scale, center.z + vz * scale);
    }
  }
  // Swap TubeGeometry UVs so u wraps circumferentially and v runs vertically up the trunk height (true horizontal leaf-scar rings!)
  const uv = trunkGeo.attributes.uv;
  if (uv) {
    for (let k = 0; k < uv.count; k++) {
      const oldU = uv.getX(k);
      const oldV = uv.getY(k);
      uv.setXY(k, oldV, oldU);
    }
    uv.needsUpdate = true;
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

  const crownCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.23, 0.52, 8),
    coconutMat
  );
  crownCollar.position.set(0, -0.14, 0);
  crown.add(crownCollar);

  for (let c = 0; c < 10; c++) {
    const ang = (c / 10) * Math.PI * 2 + seed;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), coconutMat);
    nut.scale.set(0.88, 1.18, 0.88);
    nut.position.set(Math.cos(ang) * 0.24, -0.22 - (c % 3) * 0.09, Math.sin(ang) * 0.24);
    crown.add(nut);
  }

  let sRng = Math.floor(seed * 9973 + 137) & 0x7fffffff;
  const rand = () => {
    sRng = (sRng * 16807) % 2147483647;
    return (sRng - 1) / 2147483646;
  };

  const buildTier = (count: number, tierType: 'upper' | 'mid' | 'lower', mat: THREE.Material) => {
    const frondPositions: number[] = [];
    const frondNormals: number[] = [];
    const frondColors: number[] = [];
    const frondIndices: number[] = [];
    let vOff = 0;

    const addTri = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      c: THREE.Vector3,
      ca: [number, number, number],
      cb: [number, number, number],
      cc: [number, number, number]
    ) => {
      const ab = new THREE.Vector3().subVectors(b, a);
      const ac = new THREE.Vector3().subVectors(c, a);
      const n = new THREE.Vector3().crossVectors(ab, ac);
      if (n.lengthSq() > 1e-8) n.normalize();
      else n.set(0, 1, 0);
      frondPositions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      frondNormals.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
      frondColors.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
      frondIndices.push(vOff, vOff + 1, vOff + 2);
      vOff += 3;
    };

    for (let f = 0; f < count; f++) {
      const isUp = tierType === 'upper';
      const isMid = tierType === 'mid';
      const yawJitter = (rand() - 0.5) * 0.28;
      const yaw = (f / count) * Math.PI * 2 + seed * 0.9 + (isUp ? 0.35 : isMid ? 0.16 : 0) + yawJitter;
      const length = isUp ? 2.6 + rand() * 0.5 : isMid ? 3.55 + rand() * 0.55 : 3.85 + rand() * 0.65;
      const lift = isUp ? 1.85 + rand() * 0.3 : isMid ? 1.05 + rand() * 0.25 : 0.38 + rand() * 0.22;
      const droop = isUp ? 1.25 : isMid ? 2.15 : 2.95;

      const dirX = Math.cos(yaw);
      const dirZ = Math.sin(yaw);
      const sideX = -dirZ;
      const sideZ = dirX;
      const roll = (rand() - 0.5) * 0.32;
      const sunBleach = tierType === 'lower' ? 0.22 + rand() * 0.24 : isMid ? 0.08 + rand() * 0.1 : 0.0;

      // Linear-space PBR tropical palm greens (deep emerald base -> lush olive mid -> warm sun-kissed tips)
      const baseCol: [number, number, number] = isUp
        ? [0.045, 0.145, 0.018]
        : isMid
          ? [0.032, 0.105, 0.014]
          : [0.026, 0.082, 0.012];
      const midCol: [number, number, number] = isUp
        ? [0.085, 0.225, 0.028]
        : isMid
          ? [0.062, 0.172, 0.022]
          : [0.058 + sunBleach * 0.14, 0.135 + sunBleach * 0.06, 0.018];
      const tipCol: [number, number, number] = [
        Math.min(1, midCol[0] + 0.075 + sunBleach * 0.22),
        Math.min(1, midCol[1] + 0.065 + sunBleach * 0.11),
        Math.min(1, midCol[2] + 0.015 + sunBleach * 0.04),
      ];
      const rachisCol: [number, number, number] = [0.16, 0.19, 0.04];

      const rachisPts: THREE.Vector3[] = [];
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const r = t * length;
        const y = lift * Math.pow(t, 0.78) - droop * Math.pow(t, 2.15);
        const swayLat = Math.sin(t * Math.PI) * roll * 0.35;
        rachisPts.push(new THREE.Vector3(dirX * r + sideX * swayLat, y, dirZ * r + sideZ * swayLat));
      }

      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const w0 = (1 - t * 0.82) * 0.045;
        const w1 = (1 - ((s + 1) / steps) * 0.82) * 0.045;
        const pA = rachisPts[s];
        const pB = rachisPts[s + 1];
        const aL = pA.clone().add(new THREE.Vector3(sideX * -w0, 0.015, sideZ * -w0));
        const aR = pA.clone().add(new THREE.Vector3(sideX * w0, 0.015, sideZ * w0));
        const bL = pB.clone().add(new THREE.Vector3(sideX * -w1, 0.01, sideZ * -w1));
        const bR = pB.clone().add(new THREE.Vector3(sideX * w1, 0.01, sideZ * w1));
        addTri(aL, aR, bR, rachisCol, rachisCol, rachisCol);
        addTri(aL, bR, bL, rachisCol, rachisCol, rachisCol);
      }

      for (let s = 2; s < steps; s++) {
        const t = s / steps;
        const pA = rachisPts[s];
        const pNext = rachisPts[s + 1];
        const env = Math.sin(Math.pow((t - 0.08) / 0.92, 0.82) * Math.PI);
        const leafLen = Math.max(0.18, env * (isUp ? 0.82 : 1.05));
        const midLift = isUp ? 0.14 : 0.07;
        const tipDrop = (isUp ? 0.28 : 0.48) + t * 0.42;

        for (const side of [-1, 1]) {
          const base1 = pA.clone();
          const base2 = pA.clone().lerp(pNext, 0.68);
          const fwdShift = 0.26 + t * 0.22;
          const midPt = pA
            .clone()
            .lerp(pNext, 0.55)
            .add(
              new THREE.Vector3(
                sideX * side * leafLen * 0.54 + dirX * fwdShift * 0.38,
                midLift - tipDrop * 0.24,
                sideZ * side * leafLen * 0.54 + dirZ * fwdShift * 0.38
              )
            );
          const midPt2 = midPt.clone().add(new THREE.Vector3(dirX * 0.055, -0.015, dirZ * 0.055));
          const tip = pA
            .clone()
            .lerp(pNext, 0.95)
            .add(
              new THREE.Vector3(
                sideX * side * leafLen + dirX * fwdShift,
                -tipDrop,
                sideZ * side * leafLen + dirZ * fwdShift
              )
            );

          addTri(base1, base2, midPt2, baseCol, baseCol, midCol);
          addTri(base1, midPt2, midPt, baseCol, midCol, midCol);
          addTri(midPt, midPt2, tip, midCol, midCol, tipCol);
        }
      }
    }

    const frondsGeo = new THREE.BufferGeometry();
    frondsGeo.setAttribute('position', new THREE.Float32BufferAttribute(frondPositions, 3));
    frondsGeo.setAttribute('normal', new THREE.Float32BufferAttribute(frondNormals, 3));
    frondsGeo.setAttribute('color', new THREE.Float32BufferAttribute(frondColors, 3));
    frondsGeo.setIndex(frondIndices);
    const frondsMesh = new THREE.Mesh(frondsGeo, mat);
    frondsMesh.castShadow = true;
    frondsMesh.receiveShadow = true;
    crown.add(frondsMesh);
  };

  buildTier(8, 'upper', frondMatUpper);
  buildTier(10, 'mid', frondMatUpper);
  buildTier(10, 'lower', frondMatLower);

  return group;
}

// ============================================================================
// PROCEDURAL ALPHA-TESTED HAWAIIAN BOTANICAL TEXTURES & CURVED FOLIAGE BUILDERS
// (Naupaka, Monstera Deliciosa, Bird-of-Paradise, Plumeria, Hibiscus, Kukui/Monkeypod)
// ============================================================================

function mergeIndexedGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    pos.set(p.array as Float32Array, vOffset * 3);
    norm.set(n.array as Float32Array, vOffset * 3);
    uv.set(u.array as Float32Array, vOffset * 2);
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) {
        idx[iOffset + k] = gi[k] + vOffset;
      }
      iOffset += gi.length;
    } else {
      for (let k = 0; k < p.count; k++) {
        idx[iOffset + k] = vOffset + k;
      }
      iOffset += p.count;
    }
    vOffset += p.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function makeBotanicalRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Coastal Naupaka / Tropical Understory / Silvery Kukui & Monkeypod Leaf-Spray Card (512x512)
function createTropicalSprayTexture(
  variant: 'naupaka' | 'understory' | 'canopy',
  seed: number
): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const rand = makeBotanicalRng(seed);
  const cx = size * 0.5;
  const cy = size * 0.54;

  const palettes: Record<typeof variant, { dark: string[]; mid: string[]; bright: string[]; vein: string; stem: string }> = {
    naupaka: {
      dark: ['#1e4a18', '#25551d', '#2b5d21'],
      mid: ['#3c7726', '#4a882c', '#569433'],
      bright: ['#74ab42', '#86ba4e', '#659d39'],
      vein: 'rgba(182, 224, 118, 0.55)',
      stem: '#4f462c',
    },
    understory: {
      dark: ['#133516', '#18421b', '#1e4c20'],
      mid: ['#245c26', '#2e6b2d', '#387733'],
      bright: ['#4c8c3b', '#5d9c44', '#417e36'],
      vein: 'rgba(135, 190, 108, 0.45)',
      stem: '#3e3525',
    },
    canopy: {
      dark: ['#1d3f1d', '#264b25', '#2f572b'],
      mid: ['#3b6a34', '#4b7b3f', '#578348'],
      bright: ['#729b5b', '#86ad6d', '#678f52'],
      vein: 'rgba(170, 204, 146, 0.42)',
      stem: '#4a3d2d',
    },
  };
  const pal = palettes[variant];

  // Woody radiating twigs from center-base
  ctx.strokeStyle = pal.stem;
  ctx.lineCap = 'round';
  const branchCount = variant === 'canopy' ? 9 : 7;
  const branchTips: { x: number; y: number; ang: number }[] = [];
  for (let b = 0; b < branchCount; b++) {
    const ang = (b / branchCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const len = 105 + rand() * 88;
    const tx = cx + Math.cos(ang) * len;
    const ty = cy + Math.sin(ang) * len * 0.92;
    ctx.lineWidth = 4.5 + rand() * 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 20);
    ctx.quadraticCurveTo(
      cx + Math.cos(ang) * len * 0.5 + (rand() - 0.5) * 24,
      cy + Math.sin(ang) * len * 0.45,
      tx,
      ty
    );
    ctx.stroke();
    branchTips.push({ x: tx, y: ty, ang });
  }

  const drawLeaf = (
    lx: number,
    ly: number,
    ang: number,
    len: number,
    wid: number,
    fillHex: string,
    tipHex: string
  ) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, fillHex);
    grad.addColorStop(0.68, tipHex);
    grad.addColorStop(1, tipHex);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    if (variant === 'naupaka') {
      // Obovate / spatulate fleshy coastal naupaka leaf
      ctx.bezierCurveTo(len * 0.25, -wid * 0.68, len * 0.78, -wid * 1.05, len, 0);
      ctx.bezierCurveTo(len * 0.78, wid * 1.05, len * 0.25, wid * 0.68, 0, 0);
    } else if (variant === 'canopy') {
      // Compound feathery / broad kukui-monkeypod leaf cluster
      ctx.bezierCurveTo(len * 0.22, -wid * 0.95, len * 0.72, -wid * 0.85, len, 0);
      ctx.bezierCurveTo(len * 0.72, wid * 0.85, len * 0.22, wid * 0.95, 0, 0);
    } else {
      // Glossy pointed tropical lanceolate/ovate leaf
      ctx.bezierCurveTo(len * 0.28, -wid * 0.95, len * 0.68, -wid * 0.62, len, 0);
      ctx.bezierCurveTo(len * 0.68, wid * 0.62, len * 0.28, wid * 0.95, 0, 0);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle dark edge for crisp separation
    ctx.strokeStyle = 'rgba(12, 30, 10, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Central midrib & soft lateral veins
    ctx.strokeStyle = pal.vein;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(len * 0.88, 0);
    ctx.stroke();

    ctx.lineWidth = 0.9;
    for (let v = 1; v <= 3; v++) {
      const vx = len * (0.24 + v * 0.17);
      const vw = wid * (0.55 - v * 0.08);
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + len * 0.1, -vw);
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + len * 0.1, vw);
      ctx.stroke();
    }
    ctx.restore();
  };

  // Layer 1: Deep shaded inner leaves for lush density & self-occlusion
  const totalOuter = variant === 'canopy' ? 54 : 42;
  for (let i = 0; i < totalOuter; i++) {
    const tip = branchTips[i % branchTips.length];
    const spread = (rand() - 0.5) * 1.9;
    const t = 0.25 + rand() * 0.8;
    const lx = cx + (tip.x - cx) * t + (rand() - 0.5) * 32;
    const ly = cy + (tip.y - cy) * t + (rand() - 0.5) * 32;
    const ang = tip.ang + spread;
    const len = (variant === 'canopy' ? 54 : 62) + rand() * 44;
    const wid = len * (variant === 'naupaka' ? 0.34 : 0.29);
    const baseHex = pal.dark[Math.floor(rand() * pal.dark.length)];
    const midHex = pal.mid[Math.floor(rand() * pal.mid.length)];
    drawLeaf(lx, ly, ang, len, wid, baseHex, midHex);
  }

  // Layer 2: Sunlit upper rosette leaves catching Hawaiian sun
  const totalTop = variant === 'canopy' ? 38 : 30;
  for (let i = 0; i < totalTop; i++) {
    const tip = branchTips[i % branchTips.length];
    const ang = tip.ang + (rand() - 0.5) * 1.5;
    const t = 0.42 + rand() * 0.62;
    const lx = cx + (tip.x - cx) * t + (rand() - 0.5) * 26;
    const ly = cy + (tip.y - cy) * t + (rand() - 0.5) * 26;
    const len = (variant === 'canopy' ? 48 : 54) + rand() * 38;
    const wid = len * (variant === 'naupaka' ? 0.35 : 0.28);
    const midHex = pal.mid[Math.floor(rand() * pal.mid.length)];
    const brightHex = pal.bright[Math.floor(rand() * pal.bright.length)];
    drawLeaf(lx, ly, ang, len, wid, midHex, brightHex);
  }

  // Tiny delicate white coastal Naupaka half-flowers on naupaka variant
  if (variant === 'naupaka') {
    for (let f = 0; f < 5; f++) {
      const tip = branchTips[f % branchTips.length];
      const fx = tip.x + (rand() - 0.5) * 34;
      const fy = tip.y + (rand() - 0.5) * 34;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = '#fffdf4';
      for (let p = -2; p <= 2; p++) {
        ctx.beginPath();
        ctx.ellipse(Math.cos(p * 0.45) * 7, Math.sin(p * 0.45) * 7, 6, 2.6, p * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e7d06b';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// True Fenestrated (Split-Leaf) Monstera Deliciosa Blade Texture (512x512)
function createMonsteraLeafTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  // Glossy heart-shaped tropical blade
  const grad = ctx.createRadialGradient(cx, size * 0.42, 24, cx, size * 0.5, size * 0.48);
  grad.addColorStop(0, '#1f5a23');
  grad.addColorStop(0.55, '#2d722b');
  grad.addColorStop(1, '#3d8635');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(cx, size * 0.92); // Base lobe notch
  ctx.bezierCurveTo(cx - 88, size * 0.96, cx - 208, size * 0.78, cx - 210, size * 0.52);
  ctx.bezierCurveTo(cx - 212, size * 0.24, cx - 110, size * 0.08, cx, size * 0.04); // Pointed tip
  ctx.bezierCurveTo(cx + 110, size * 0.08, cx + 212, size * 0.24, cx + 210, size * 0.52);
  ctx.bezierCurveTo(cx + 208, size * 0.78, cx + 88, size * 0.96, cx, size * 0.92);
  ctx.closePath();
  ctx.fill();

  // Cut crisp Monstera fenestration splits out of alpha channel
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const splits = [
    { y: 0.25, len: 130, w: 15, tilt: -0.22 },
    { y: 0.40, len: 162, w: 18, tilt: -0.14 },
    { y: 0.56, len: 165, w: 19, tilt: -0.04 },
    { y: 0.72, len: 135, w: 16, tilt: 0.14 },
  ];
  for (const sp of splits) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * 224, size * sp.y);
      ctx.rotate(side * sp.tilt);
      ctx.beginPath();
      ctx.moveTo(0, -sp.w * 0.75);
      ctx.quadraticCurveTo(-side * sp.len * 0.65, -sp.w * 0.52, -side * sp.len, 0);
      ctx.quadraticCurveTo(-side * sp.len * 0.65, sp.w * 0.52, 0, sp.w * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  // Inner oval perforations
  for (const [ox, oy, rx, ry] of [
    [-46, 0.36, 13, 8],
    [48, 0.42, 14, 8],
    [-54, 0.55, 15, 9],
    [52, 0.60, 14, 8],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx + ox, size * oy, rx, ry, ox < 0 ? -0.35 : 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Central midrib & bold lateral ribs
  ctx.strokeStyle = 'rgba(130, 198, 96, 0.62)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.96);
  ctx.lineTo(cx, size * 0.10);
  ctx.stroke();

  ctx.lineWidth = 3.5;
  for (const y of [0.18, 0.33, 0.48, 0.64, 0.79]) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, size * y);
      ctx.quadraticCurveTo(cx + side * 85, size * (y - 0.03), cx + side * 160, size * (y - 0.07));
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Bird-of-Paradise (Strelitzia) Graceful Upright Paddle Leaf Texture (256x512)
function createBirdOfParadiseLeafTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  // Slender upright stem petiole
  ctx.strokeStyle = '#336a27';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.99);
  ctx.lineTo(cx, h * 0.68);
  ctx.stroke();

  // Long paddle blade
  const grad = ctx.createLinearGradient(0, h * 0.72, 0, h * 0.04);
  grad.addColorStop(0, '#1e5420');
  grad.addColorStop(0.55, '#2f722c');
  grad.addColorStop(1, '#4b8d38');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.74);
  ctx.bezierCurveTo(cx - 88, h * 0.62, cx - 96, h * 0.24, cx, h * 0.03);
  ctx.bezierCurveTo(cx + 96, h * 0.24, cx + 88, h * 0.62, cx, h * 0.74);
  ctx.closePath();
  ctx.fill();

  // Subtle trade-wind margin notches
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (const [side, ny] of [[-1, 0.28], [1, 0.42], [-1, 0.53]]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 95, h * ny);
    ctx.lineTo(cx + side * 38, h * (ny + 0.015));
    ctx.lineTo(cx + side * 95, h * (ny + 0.035));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Golden-green central midrib & fine parallel veins
  ctx.strokeStyle = 'rgba(176, 214, 110, 0.68)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.74);
  ctx.lineTo(cx, h * 0.08);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(145, 195, 102, 0.30)';
  ctx.lineWidth = 1.2;
  for (let y = 0.14; y <= 0.66; y += 0.035) {
    ctx.beginPath();
    ctx.moveTo(cx, h * y);
    ctx.lineTo(cx - 64, h * (y - 0.03));
    ctx.moveTo(cx, h * y);
    ctx.lineTo(cx + 64, h * (y - 0.03));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Flowering Plumeria / Hibiscus Leafy Branch Spray Texture (512x512)
function createFloweringSprayTexture(species: 'plumeria' | 'hibiscusCoral' | 'hibiscusGold'): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.55;
  const rand = makeBotanicalRng(species === 'plumeria' ? 101 : species === 'hibiscusCoral' ? 202 : 303);

  // Woody branch core
  ctx.strokeStyle = '#5a4b38';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.96);
  ctx.lineTo(cx, cy);
  ctx.stroke();

  // Radiating glossy lanceolate leaves
  const leafCount = 16;
  for (let i = 0; i < leafCount; i++) {
    const ang = -Math.PI * 0.95 + (i / (leafCount - 1)) * Math.PI * 1.9 + (rand() - 0.5) * 0.14;
    const len = 115 + rand() * 58;
    const wid = species === 'plumeria' ? 26 + rand() * 8 : 34 + rand() * 10;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, '#1c4d1a');
    grad.addColorStop(0.65, '#316f29');
    grad.addColorStop(1, '#4c8e38');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.3, -wid, len * 0.78, -wid * 0.8, len, 0);
    ctx.bezierCurveTo(len * 0.78, wid * 0.8, len * 0.3, wid, 0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(165, 210, 118, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(len * 0.9, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Clustered tropical blossoms on top
  const flowers = [
    { x: cx - 42, y: cy - 36, s: 1.05 },
    { x: cx + 44, y: cy - 28, s: 0.95 },
    { x: cx + 4, y: cy - 72, s: 1.1 },
    { x: cx - 18, y: cy + 16, s: 0.88 },
    { x: cx + 38, y: cy + 24, s: 0.82 },
  ];
  for (const fl of flowers) {
    ctx.save();
    ctx.translate(fl.x, fl.y);
    ctx.scale(fl.s, fl.s);
    ctx.rotate(rand() * Math.PI * 2);
    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p / 5) * Math.PI * 2);
      if (species === 'plumeria') {
        const pg = ctx.createRadialGradient(0, 0, 2, 14, 0, 30);
        pg.addColorStop(0, '#f5c02e');
        pg.addColorStop(0.38, '#fff4b8');
        pg.addColorStop(1, '#fffef7');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(18, -3, 19, 11, 0.18, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const base = species === 'hibiscusCoral' ? '#9e1b18' : '#c45814';
        const mid = species === 'hibiscusCoral' ? '#e8493a' : '#f2a829';
        const edge = species === 'hibiscusCoral' ? '#ff7d6b' : '#ffe066';
        const hg = ctx.createRadialGradient(0, 0, 3, 16, 0, 36);
        hg.addColorStop(0, base);
        hg.addColorStop(0.45, mid);
        hg.addColorStop(1, edge);
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.ellipse(20, 0, 21, 15, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // Blossom throat / stamen
    ctx.fillStyle = species === 'plumeria' ? '#e6a817' : '#fff08a';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Curved arched leaf card with pivot at base (y = 0)
function createCurvedLeafCard(width: number, height: number, arch = 0.24, cup = 0.08): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 3, 5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0, pos.getY(i) + height * 0.5); // shift pivot to base (clamp Float32 epsilon)
    const t = Math.max(0, Math.min(1, y / height));
    const zCurve = -arch * Math.pow(t, 1.85) * height + cup * (1 - Math.abs((x / (width * 0.5)))) * width * Math.sin(t * Math.PI);
    pos.setXYZ(i, x, y, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

// 6-card organic dome rosette (lush from both eye-level AND aerial dollhouse camera)
function createShrubRosetteGeometry(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];

  const makeDomedCard = (w: number, h: number, dome: number) => {
    const g = new THREE.PlaneGeometry(w, h, 3, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const r2 = (x * x) / (w * w * 0.25) + (y * y) / (h * h * 0.25);
      p.setZ(i, dome * (1 - Math.min(1.2, r2 * 0.65)));
    }
    g.computeVertexNormals();
    return g;
  };

  // 3 outer lower cascading sprays around perimeter
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.25;
    const g = makeDomedCard(1.08, 1.02, 0.18);
    g.rotateX(-0.72);
    g.rotateY(ang);
    g.translate(Math.cos(ang) * 0.16, 0.34, Math.sin(ang) * 0.16);
    cards.push(g);
  }

  // 2 crossed upright-tilted mid-body sprays (adds full horizontal silhouette)
  for (let i = 0; i < 2; i++) {
    const ang = i * Math.PI * 0.5 + 0.6;
    const g = makeDomedCard(1.04, 0.96, 0.14);
    g.rotateX(-0.28);
    g.rotateY(ang);
    g.translate(0, 0.44, 0);
    cards.push(g);
  }

  // 1 upper crowning domed canopy spray (crucial for aerial dollhouse realism!)
  const crown = makeDomedCard(1.16, 1.16, 0.24);
  crown.rotateX(-Math.PI * 0.46);
  crown.rotateY(0.4);
  crown.translate(0, 0.56, 0);
  cards.push(crown);

  return mergeIndexedGeometries(cards);
}

// Broad umbrella tree canopy cluster (7 layered domed foliage cards for Monkeypod / Kukui / Foothills)
function createTreeCanopyGeometry(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  const makeCanopyCard = (w: number, h: number, dome: number) => {
    const g = new THREE.PlaneGeometry(w, h, 3, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const r2 = (x * x) / (w * w * 0.25) + (y * y) / (h * h * 0.25);
      p.setZ(i, dome * (1 - Math.min(1.2, r2 * 0.7)));
    }
    g.computeVertexNormals();
    return g;
  };

  // 4 broad spreading lower-to-mid horizontal canopy umbrellas
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.35;
    const g = makeCanopyCard(1.38, 1.32, 0.24);
    g.rotateX(-Math.PI * 0.38);
    g.rotateY(ang);
    g.translate(Math.cos(ang) * 0.32, 0.12 + (i % 2) * 0.14, Math.sin(ang) * 0.32);
    cards.push(g);
  }

  // 2 crossed vertical-ish foliage skirts for rich side profile
  for (let i = 0; i < 2; i++) {
    const g = makeCanopyCard(1.32, 0.88, 0.16);
    g.rotateY(i * Math.PI * 0.5 + 0.2);
    g.translate(0, 0.18, 0);
    cards.push(g);
  }

  // 1 top dappled crown
  const top = makeCanopyCard(1.42, 1.42, 0.28);
  top.rotateX(-Math.PI * 0.49);
  top.rotateY(0.8);
  top.translate(0, 0.42, 0);
  cards.push(top);

  return mergeIndexedGeometries(cards);
}

// Branched North Shore shade tree (Monkeypod / Kukui / Ironwood) with gnarled trunk + spreading limbs
function createBranchedTreeTrunk(
  scene: THREE.Scene,
  x: number,
  y: number,
  z: number,
  height: number,
  baseRadius: number,
  spread: number,
  trunkMat: THREE.Material,
  rand: () => number
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Main trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 0.62, baseRadius, height * 0.66, 9),
    trunkMat
  );
  trunk.position.y = height * 0.33;
  trunk.rotation.z = (rand() - 0.5) * 0.12;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 4-5 spreading woody primary limbs reaching into the umbrella canopy
  const limbCount = 5;
  for (let b = 0; b < limbCount; b++) {
    const ang = (b / limbCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const limbLen = spread * (0.58 + rand() * 0.32);
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(baseRadius * 0.18, baseRadius * 0.42, limbLen, 7),
      trunkMat
    );
    limb.position.set(
      Math.cos(ang) * limbLen * 0.34,
      height * 0.58 + limbLen * 0.26,
      Math.sin(ang) * limbLen * 0.34
    );
    limb.rotation.order = 'YXZ';
    limb.rotation.y = -ang + Math.PI / 2;
    limb.rotation.x = 0.72 + rand() * 0.22;
    limb.castShadow = true;
    g.add(limb);
  }

  scene.add(g);
}

function createTropicalShrubBelt(scene: THREE.Scene) {
  const naupakaTex = createTropicalSprayTexture('naupaka', 41);
  const understoryTex = createTropicalSprayTexture('understory', 73);
  const canopyTex = createTropicalSprayTexture('canopy', 109);

  const makeFoliageMat = (tex: THREE.CanvasTexture, tint: number, roughness: number) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      color: tint,
      alphaTest: 0.44,
      side: THREE.DoubleSide,
      roughness,
      metalness: 0.02,
    });

  const makeDepthMat = (tex: THREE.CanvasTexture) =>
    new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: tex,
      alphaTest: 0.44,
    });

  const shrubMats = [
    makeFoliageMat(naupakaTex, 0xf6fff0, 0.66),    // 0: Sunlit coastal Naupaka
    makeFoliageMat(naupakaTex, 0xd8f0cb, 0.70),    // 1: Shaded Naupaka olive-jade
    makeFoliageMat(understoryTex, 0xe8f5e1, 0.62), // 2: Rich tropical emerald understory
    makeFoliageMat(canopyTex, 0xeef5e4, 0.72),     // 3: Silvery-olive Kukui / coastal screen
  ];
  const shrubDepthMats = [
    makeDepthMat(naupakaTex),
    makeDepthMat(naupakaTex),
    makeDepthMat(understoryTex),
    makeDepthMat(canopyTex),
  ];

  const canopyMats = [
    makeFoliageMat(canopyTex, 0xf0f7e6, 0.72),     // 0: Sunlit Monkeypod / Kukui
    makeFoliageMat(understoryTex, 0xdfefd8, 0.68), // 1: Deep forest ironwood / tropical canopy
    makeFoliageMat(naupakaTex, 0xdcebd0, 0.74),    // 2: Warm sunlit hill canopy
  ];
  const canopyDepthMats = [
    makeDepthMat(canopyTex),
    makeDepthMat(understoryTex),
    makeDepthMat(naupakaTex),
  ];

  const shrubGeo = createShrubRosetteGeometry();
  const canopyGeo = createTreeCanopyGeometry();

  type InstanceItem = { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; tilt: number; m: number };
  const shrubItems: InstanceItem[] = [];
  const canopyItems: InstanceItem[] = [];
  const rand = makeBotanicalRng(42);

  // 1. Full-Horizon Coastal Naupaka kahakai & Sea-Grape dune buffer along Velzyland beachfront (x = -95..95, Beach Stair x=16.2..20.0 clear)
  for (let x = -95; x <= 95; x += 0.95) {
    if (x > 16.2 && x < 20.0) continue;
    const duneWave = Math.sin(x * 0.085) * 1.15 + Math.cos(x * 0.19) * 0.48;
    const isNeighborWing = Math.abs(x) >= 28;
    const count = Math.abs(x) < 34 ? 4 : 3;
    for (let k = 0; k < count; k++) {
      const cx = x + (rand() - 0.5) * 1.35;
      let cz = -16.15 + duneWave - rand() * 3.45;
      // Keep Naupaka shrubs clear of the 75'-0" A003 multi-arm infinity pool & NW raised waterfall basin
      if (cx > -20.6 && cx < -2.2 && cz > -21.4) cz = -21.5 - rand() * 1.9;
      else if (cx >= -2.2 && cx < 9.2 && cz > -16.2) cz = -16.5 - rand() * 2.4;
      // Lower creeping Naupaka toward the beach berm, fuller mounding shrubs along the lawn edge
      const seawardFactor = Math.max(0, Math.min(1, (-16.8 - cz) / 3.0));
      const sc = (0.80 + rand() * 0.94) * (1.0 - seawardFactor * 0.24);
      shrubItems.push({
        x: cx,
        y: 0.01 + rand() * 0.15,
        z: cz,
        sx: sc * (1.20 + rand() * 0.40),
        sy: sc * (0.72 + rand() * 0.42) * (1.0 - seawardFactor * 0.22),
        sz: sc * (1.20 + rand() * 0.40),
        ry: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.28,
        m: k < 2 ? 0 : k === 2 ? 1 : 2,
      });
    }
    // Secondary inland coastal sea-grape & Naupaka dune pockets along neighboring parcels (x = -95..-28 & +28..+95)
    // softening the sand-to-lawn transition behind neighboring beachfront homes
    if (isNeighborWing && Math.abs(x % 2.4) < 1.05) {
      const backWave = Math.sin(x * 0.055) * 2.1 + Math.cos(x * 0.13) * 0.85;
      for (let b = 0; b < 2; b++) {
        const bx = x + (rand() - 0.5) * 2.2;
        const bz = -11.5 + backWave + (rand() - 0.45) * 4.5;
        // Keep clear of neighboring home footprints
        const nearWestHome1 = Math.abs(bx + 45) < 7.2 && Math.abs(bz - 2.0) < 6.5;
        const nearWestHome2 = Math.abs(bx + 68) < 6.8 && Math.abs(bz + 2.0) < 6.2;
        const nearEastHome1 = Math.abs(bx - 43) < 7.0 && Math.abs(bz - 3.5) < 6.5;
        const nearEastHome2 = Math.abs(bx - 66) < 6.6 && Math.abs(bz + 1.5) < 6.2;
        if (nearWestHome1 || nearWestHome2 || nearEastHome1 || nearEastHome2) continue;
        const bsc = 0.95 + rand() * 1.15;
        shrubItems.push({
          x: bx,
          y: 0.02 + rand() * 0.12,
          z: bz,
          sx: bsc * (1.28 + rand() * 0.36),
          sy: bsc * (0.78 + rand() * 0.42),
          sz: bsc * (1.28 + rand() * 0.36),
          ry: rand() * Math.PI * 2,
          tilt: (rand() - 0.5) * 0.24,
          m: b === 0 ? 1 : 2,
        });
      }
    }
  }

  // 2. Lush side privacy screens (layered understory shrubs + taller multi-canopy coastal trees)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x584838, roughness: 0.92 });
  for (let z = -15; z <= 28; z += 1.55) {
    for (const sideX of [-26.5, 24.4]) {
      // Lower dense leafy understory
      for (let k = 0; k < 3; k++) {
        const sc = 1.15 + rand() * 1.45;
        shrubItems.push({
          x: sideX + (sideX < 0 ? -rand() * 8.2 : rand() * 8.2),
          y: 0.08 + rand() * 0.9,
          z: z + (rand() - 0.5) * 1.8,
          sx: sc * 1.25,
          sy: sc * 1.05,
          sz: sc * 1.25,
          ry: rand() * Math.PI * 2,
          tilt: (rand() - 0.5) * 0.22,
          m: Math.floor(rand() * 4),
        });
      }
      // Mid-to-upper canopy screens every ~4.5 m
      if (Math.abs(z % 4.5) < 1.6) {
        const tx = sideX + (sideX < 0 ? -(2.4 + rand() * 6.0) : 2.4 + rand() * 6.0);
        const tz = z + (rand() - 0.5) * 1.5;
        const th = 3.2 + rand() * 2.2;
        createBranchedTreeTrunk(scene, tx, 0, tz, th, 0.22 + rand() * 0.12, 2.6 + rand() * 1.2, trunkMat, rand);
        for (let c = 0; c < 4; c++) {
          const ang = (c / 4) * Math.PI * 2 + rand() * 0.6;
          const rad = 0.6 + rand() * 1.5;
          const sc = 1.7 + rand() * 1.3;
          canopyItems.push({
            x: tx + Math.cos(ang) * rad,
            y: th * 0.85 + rand() * 1.1,
            z: tz + Math.sin(ang) * rad,
            sx: sc * 1.28,
            sy: sc * 0.95,
            sz: sc * 1.28,
            ry: rand() * Math.PI * 2,
            tilt: (rand() - 0.5) * 0.18,
            m: Math.floor(rand() * 3),
          });
        }
      }
    }
  }

  // 3. Arrival planter beds along coral retaining wall (keeping Garden Stair x=-3.3..-0.5 clear)
  for (let x = -10.4; x <= 9.4; x += 0.85) {
    if (x > -3.3 && x < -0.5) continue;
    for (let k = 0; k < 2; k++) {
      const sc = 0.58 + rand() * 0.58;
      shrubItems.push({
        x: x + (rand() - 0.5) * 0.65,
        y: 0.68 + rand() * 0.22,
        z: 9.75 + rand() * 1.55,
        sx: sc * 1.1,
        sy: sc * 0.86,
        sz: sc * 1.1,
        ry: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.22,
        m: k === 0 ? 2 : Math.floor(rand() * 3),
      });
    }
  }

  // 3b. Rich variegated tropical foliage contrast in right-side arrival planter bed (croton, variegated shell ginger & crimson Ti)
  {
    const crotonGoldMat = new THREE.MeshStandardMaterial({ color: 0xd99e1e, roughness: 0.42, side: THREE.DoubleSide });
    const crotonCoralMat = new THREE.MeshStandardMaterial({ color: 0xc94f22, roughness: 0.44, side: THREE.DoubleSide });
    const crotonGreenMat = new THREE.MeshStandardMaterial({ color: 0x2c6626, roughness: 0.44, side: THREE.DoubleSide });
    const varGingerMat = new THREE.MeshStandardMaterial({ color: 0x9cc46b, roughness: 0.46, side: THREE.DoubleSide });
    const tiCrimsonMat = new THREE.MeshStandardMaterial({ color: 0x8b1e34, roughness: 0.46, side: THREE.DoubleSide });
    const tiMagentaMat = new THREE.MeshStandardMaterial({ color: 0xb52b4c, roughness: 0.44, side: THREE.DoubleSide });

    const leafGeo = new THREE.PlaneGeometry(0.14, 0.46, 1, 3);
    leafGeo.translate(0, 0.23, 0);
    const lPos = leafGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const y = lPos.getY(i);
      const t = y / 0.46;
      const w = Math.sin(t * Math.PI);
      lPos.setX(i, lPos.getX(i) * (0.28 + 0.85 * w));
      lPos.setZ(i, -t * t * 0.14);
    }
    leafGeo.computeVertexNormals();

    // Gold-speckled Hawaiian Croton clusters (Codiaeum variegatum)
    const crotonSpots: [number, number, number][] = [
      [0.65, 1.06, 10.75],
      [3.15, 1.06, 10.85],
      [6.40, 1.06, 10.72],
      [8.65, 1.06, 10.82],
      [-5.90, 1.06, 10.78],
    ];
    for (const [cx, cy, cz] of crotonSpots) {
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      const matsArr = [crotonGoldMat, crotonGreenMat, crotonCoralMat];
      for (let k = 0; k < 14; k++) {
        const ang = (k / 14) * Math.PI * 2 + cx * 0.6;
        const leaf = new THREE.Mesh(leafGeo, matsArr[k % 3]);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.y = ang;
        leaf.rotation.x = 0.42 + (k % 3) * 0.22;
        const sc = 0.68 + (k % 4) * 0.12;
        leaf.scale.set(sc * 0.9, sc, sc);
        leaf.castShadow = true;
        cg.add(leaf);
      }
      scene.add(cg);
    }

    // Variegated Shell Ginger arching sprays (Alpinia zerumbet 'Variegata')
    const gingerSpots: [number, number, number][] = [
      [1.85, 1.06, 10.45],
      [4.95, 1.06, 10.42],
      [7.75, 1.06, 10.48],
    ];
    for (const [gx, gy, gz] of gingerSpots) {
      const gg = new THREE.Group();
      gg.position.set(gx, gy, gz);
      for (let k = 0; k < 11; k++) {
        const ang = (k / 11) * Math.PI * 2 + gx * 0.4;
        const frond = new THREE.Mesh(leafGeo, k % 2 === 0 ? varGingerMat : crotonGreenMat);
        frond.rotation.order = 'YXZ';
        frond.rotation.y = ang;
        frond.rotation.x = 0.56 + (k % 3) * 0.18;
        const sc = 1.08 + (k % 3) * 0.18;
        frond.scale.set(sc * 0.85, sc * 1.35, sc);
        frond.castShadow = true;
        gg.add(frond);
      }
      scene.add(gg);
    }

    // Crimson & magenta Hawaiian Ti Plant rosettes (Cordyline fruticosa)
    const tiSpots: [number, number, number][] = [
      [0.15, 1.06, 10.35],
      [3.85, 1.06, 10.32],
      [7.05, 1.06, 10.35],
      [9.45, 1.06, 10.45],
    ];
    for (const [tx, ty, tz] of tiSpots) {
      const tg = new THREE.Group();
      tg.position.set(tx, ty, tz);
      for (let k = 0; k < 12; k++) {
        const ang = (k / 12) * Math.PI * 2 + tx * 0.7;
        const leaf = new THREE.Mesh(leafGeo, k % 3 === 0 ? tiMagentaMat : tiCrimsonMat);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.y = ang;
        leaf.rotation.x = 0.28 + (k % 3) * 0.20;
        const sc = 0.88 + (k % 3) * 0.15;
        leaf.scale.set(sc * 0.92, sc * 1.25, sc);
        leaf.castShadow = true;
        tg.add(leaf);
      }
      scene.add(tg);
    }
  }

  // 4a. Signature Sprawling Arrival Monkeypod Shade Tree framing right side of motor court (entry4.jpg)
  // Rooted safely at (11.2, 0, 14.8) with gnarled arching boughs extending over the motor-court edge (clear of house z=9.25)
  {
    const base = new THREE.Vector3(11.2, -0.1, 14.8);
    const fork = new THREE.Vector3(10.6, 3.1, 14.4);
    const mainTrunkCurve = new THREE.CatmullRomCurve3([
      base,
      new THREE.Vector3(11.0, 1.4, 14.6),
      fork,
    ]);
    const mainTrunk = new THREE.Mesh(new THREE.TubeGeometry(mainTrunkCurve, 10, 0.42, 9, false), trunkMat);
    mainTrunk.castShadow = true;
    mainTrunk.receiveShadow = true;
    scene.add(mainTrunk);

    // 5 wide-spreading sculpted boughs reaching gracefully across the upper-right frame of entry4.jpg
    const boughs: [THREE.Vector3, THREE.Vector3, number][] = [
      [new THREE.Vector3(8.2, 5.2, 13.4), new THREE.Vector3(5.6, 6.4, 12.6), 0.22], // sweeping left-forward over entry lawn
      [new THREE.Vector3(8.8, 6.1, 14.9), new THREE.Vector3(6.2, 7.6, 15.6), 0.21], // high left canopy arch
      [new THREE.Vector3(10.4, 6.3, 12.8), new THREE.Vector3(9.6, 7.8, 11.8), 0.19], // north-side upper limb (clear of eave)
      [new THREE.Vector3(12.6, 5.6, 14.2), new THREE.Vector3(15.0, 6.9, 13.5), 0.21], // east spreading limb
      [new THREE.Vector3(11.8, 5.4, 16.4), new THREE.Vector3(13.2, 6.7, 18.2), 0.20], // south-east balancing limb
    ];
    for (const [mid, tip, rad] of boughs) {
      const bCurve = new THREE.CatmullRomCurve3([fork, mid, tip]);
      const bMesh = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 10, rad, 8, false), trunkMat);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      scene.add(bMesh);

      // Secondary spreading sub-branches for natural Hawaiian monkeypod umbrella silhouette
      for (const s of [-1, 1]) {
        const subTip = tip.clone().add(new THREE.Vector3(s * 1.15, 0.75 + rand() * 0.45, (rand() - 0.5) * 1.3));
        const subCurve = new THREE.CatmullRomCurve3([mid.clone().lerp(tip, 0.55), subTip]);
        const subMesh = new THREE.Mesh(new THREE.TubeGeometry(subCurve, 6, rad * 0.55, 6, false), trunkMat);
        subMesh.castShadow = true;
        scene.add(subMesh);
      }

      // Deep layered under-canopy shade-leaf clusters (rich forest-emerald interior occlusion matching entry4.jpg)
      for (let s = 0; s < 4; s++) {
        const t = 0.42 + (s / 3) * 0.56;
        const pt = bCurve.getPoint(Math.min(1, t));
        const sc = 1.95 + rand() * 1.35;
        canopyItems.push({
          x: pt.x + (rand() - 0.5) * 1.9,
          y: pt.y + 0.12 + rand() * 0.55,
          z: pt.z + (rand() - 0.5) * 1.8,
          sx: sc * 1.52,
          sy: sc * 0.72,
          sz: sc * 1.52,
          ry: rand() * Math.PI * 2,
          tilt: (rand() - 0.5) * 0.16,
          m: 1, // deep forest shade foliage
        });
      }
      // Sunlit mid-to-upper feathery monkeypod umbrella leaf clusters along each bough
      for (let c = 0; c < 7; c++) {
        const t = 0.40 + (c / 6) * 0.65;
        const pt = bCurve.getPoint(Math.min(1, t));
        const sc = 2.15 + rand() * 1.65;
        canopyItems.push({
          x: pt.x + (rand() - 0.5) * 2.3,
          y: pt.y + 0.62 + rand() * 1.25,
          z: pt.z + (rand() - 0.5) * 2.1,
          sx: sc * 1.52,
          sy: sc * 0.80,
          sz: sc * 1.52,
          ry: rand() * Math.PI * 2,
          tilt: (rand() - 0.5) * 0.14,
          m: c % 3 === 0 ? 0 : c % 3 === 1 ? 2 : 0,
        });
      }
    }
    // Dense multi-tiered crown dome clusters uniting the wide Hawaiian monkeypod umbrella
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * Math.PI * 2 + rand() * 0.28;
      const r = 0.8 + rand() * 3.8;
      const sc = 2.35 + rand() * 1.55;
      const isShadeTier = k % 3 === 1;
      canopyItems.push({
        x: 10.1 + Math.cos(ang) * r,
        y: (isShadeTier ? 6.85 : 7.55) + (1 - r / 5.2) * 1.45 + (rand() - 0.5) * 0.55,
        z: 14.5 + Math.sin(ang) * r * 0.88,
        sx: sc * 1.55,
        sy: sc * 0.78,
        sz: sc * 1.55,
        ry: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.13,
        m: isShadeTier ? 1 : k % 2 === 0 ? 0 : 2,
      });
    }
  }

  // 4b. Mature Umbrella Monkeypod & Kukui Shade Trees framing arrival & Napo'onala Place
  const monkeypodSpecs: [number, number, number, number, number][] = [
    [-25.5, 5.8, 28.5, 7.2, 18],
    [28.0, 5.2, 24.5, 6.2, 16],
    [-11.5, 5.0, 32.5, 5.8, 14],
    [12.0, 5.1, 35.0, 6.0, 14],
  ];
  for (const [mx, my, mz, radMax, count] of monkeypodSpecs) {
    createBranchedTreeTrunk(scene, mx, 0, mz, my, 0.54, radMax * 0.72, trunkMat, rand);
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const rad = (0.18 + Math.sqrt(rand()) * 0.82) * radMax * 0.78;
      const sc = 2.0 + rand() * 1.65;
      canopyItems.push({
        x: mx + Math.cos(ang) * rad,
        y: my * 0.88 + (1 - rad / (radMax + 1)) * 1.9 + (rand() - 0.5) * 0.85,
        z: mz + Math.sin(ang) * rad,
        sx: sc * 1.35,
        sy: sc * 0.88,
        sz: sc * 1.35,
        ry: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.16,
        m: k % 3 === 0 ? 0 : k % 3 === 1 ? 1 : 2,
      });
    }
  }

  // 4c. Far-East & Far-West Pupukea Coastal Ironwood / Kamani Tree Line screening neighbor horizons (x = -112..-50 & +50..+112)
  // Closes the bright open lawn strip behind beachfront neighbors in dollhouse aerials for a continuous North Shore canopy
  const horizonTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3d30, roughness: 0.92 });
  const horizonTrunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.4, 7);
  const horizonTrunks: [number, number, number, number][] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 42; i++) {
      const hx = side * (50 + rand() * 64);
      const hz = -12 + rand() * 54;
      // Keep clear of neighboring beachfront home footprints ((-68,-2), (-45,2), (43,3.5), (66,-1.5))
      const nearWestHouse = Math.hypot(hx + 68, hz + 2) < 10.5 || Math.hypot(hx + 45, hz - 2) < 10.5;
      const nearEastHouse = Math.hypot(hx - 66, hz + 1.5) < 10.5 || Math.hypot(hx - 43, hz - 3.5) < 10.5;
      if (nearWestHouse || nearEastHouse) continue;

      const tElev = Math.max(0, (hz - 23) / 190);
      const groundY = Math.pow(tElev, 1.45) * 24;
      const sc = 2.6 + rand() * 2.8;
      const crownY = groundY + 3.0 + rand() * 2.8;
      canopyItems.push({
        x: hx,
        y: crownY,
        z: hz,
        sx: sc * 1.48,
        sy: sc * 0.92,
        sz: sc * 1.48,
        ry: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.16,
        m: i % 4 === 0 ? 0 : i % 3 === 0 ? 2 : 1,
      });
      // Layered lower Kamani / Naupaka understory skirt beneath coastal ironwoods
      shrubItems.push({
        x: hx + (rand() - 0.5) * 2.4,
        y: groundY + 0.85,
        z: hz + (rand() - 0.5) * 2.4,
        sx: 1.6 + rand() * 1.1,
        sy: 1.1 + rand() * 0.7,
        sz: 1.6 + rand() * 1.1,
        ry: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.12,
        m: i % 2 === 0 ? 1 : 2,
      });
      horizonTrunks.push([hx, groundY + 2.0, hz, (rand() - 0.5) * 0.14]);
    }
  }
  if (horizonTrunks.length > 0) {
    const trunkInst = new THREE.InstancedMesh(horizonTrunkGeo, horizonTrunkMat, horizonTrunks.length);
    trunkInst.castShadow = true;
    const td = new THREE.Object3D();
    horizonTrunks.forEach(([tx, ty, tz, lean], idx) => {
      td.position.set(tx, ty, tz);
      td.rotation.set(lean, idx * 1.3, lean * 0.7);
      td.scale.set(1, 0.9 + (idx % 4) * 0.18, 1);
      td.updateMatrix();
      trunkInst.setMatrixAt(idx, td.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    scene.add(trunkInst);
  }

  // 5. Multi-Canopy Pupukea Foothill Forest Belt (layered Kukui, Ironwood & Koa canopies — zero blob spheres!)
  for (let i = 0; i < 115; i++) {
    const fx = -118 + rand() * 236;
    const fz = 42 + rand() * 58;
    const t = Math.max(0, (fz - 23) / 190);
    const fy = Math.pow(t, 1.45) * 24 + 1.4 + rand() * 2.2;
    const sc = 3.1 + rand() * 3.8;
    canopyItems.push({
      x: fx,
      y: fy,
      z: fz,
      sx: sc * 1.42,
      sy: sc * 0.92,
      sz: sc * 1.42,
      ry: rand() * Math.PI * 2,
      tilt: (rand() - 0.5) * 0.18,
      m: i % 5 === 0 ? 0 : i % 3 === 0 ? 2 : 1,
    });
  }

  const dummy = new THREE.Object3D();

  // Emit instanced shrub rosettes (4 draw calls total for hundreds of lush bushes)
  const shrubBuckets: InstanceItem[][] = [[], [], [], []];
  for (const item of shrubItems) shrubBuckets[item.m].push(item);
  shrubBuckets.forEach((items, idx) => {
    if (items.length === 0) return;
    const inst = new THREE.InstancedMesh(shrubGeo, shrubMats[idx], items.length);
    inst.customDepthMaterial = shrubDepthMats[idx];
    inst.castShadow = true;
    inst.receiveShadow = true;
    items.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(c.tilt, c.ry, c.tilt * 0.7);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  });

  // Emit instanced multi-canopy tree foliage (3 draw calls total for all trees & foothills)
  const canopyBuckets: InstanceItem[][] = [[], [], []];
  for (const item of canopyItems) canopyBuckets[item.m].push(item);
  canopyBuckets.forEach((items, idx) => {
    if (items.length === 0) return;
    const inst = new THREE.InstancedMesh(canopyGeo, canopyMats[idx], items.length);
    inst.customDepthMaterial = canopyDepthMats[idx];
    inst.castShadow = true;
    inst.receiveShadow = true;
    items.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(c.tilt, c.ry, c.tilt * 0.6);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  });
}

// Bird-of-Paradise, Fenestrated Monstera, Flowering Plumeria & Hibiscus Accent Botanicals
function createHawaiianAccentBotanicals(scene: THREE.Scene) {
  const bopTex = createBirdOfParadiseLeafTexture();
  const monsteraTex = createMonsteraLeafTexture();
  const plumeriaTex = createFloweringSprayTexture('plumeria');
  const hibiscusCoralTex = createFloweringSprayTexture('hibiscusCoral');
  const hibiscusGoldTex = createFloweringSprayTexture('hibiscusGold');

  const bopLeafMat = new THREE.MeshStandardMaterial({
    map: bopTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.48,
  });
  const monsteraMat = new THREE.MeshStandardMaterial({
    map: monsteraTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.42,
  });
  const plumeriaSprayMat = new THREE.MeshStandardMaterial({
    map: plumeriaTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.54,
  });
  const hibiscusCoralMat = new THREE.MeshStandardMaterial({
    map: hibiscusCoralTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.54,
  });
  const hibiscusGoldMat = new THREE.MeshStandardMaterial({
    map: hibiscusGoldTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.54,
  });

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x2a5c22, roughness: 0.72 });
  const woodyStemMat = new THREE.MeshStandardMaterial({ color: 0x564636, roughness: 0.9 });
  const bopSpatheMat = new THREE.MeshStandardMaterial({ color: 0x486e34, roughness: 0.6 });
  const bopOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf47a1f, roughness: 0.48 });
  const bopBlueMat = new THREE.MeshStandardMaterial({ color: 0x2246b5, roughness: 0.45 });

  const bopLeafGeo = createCurvedLeafCard(0.42, 1.32, 0.22, 0.08);
  const monsteraBladeGeo = createCurvedLeafCard(0.68, 0.78, 0.28, 0.10);
  const flowerSprayGeo = createCurvedLeafCard(0.95, 0.95, 0.18, 0.08);

  // 1. Bird-of-Paradise (Strelitzia) clumps at Garden Entry, entry pillars & Beach Stair flank
  const bopSpots: [number, number, number][] = [
    [-4.2, 0.92, 10.6],
    [0.6, 0.92, 10.5],
    [3.8, 0.05, 21.8],
    [-2.8, 0.05, 21.8],
    [15.9, 0.12, -16.1],
    [20.2, 0.12, -16.7],
    [-11.8, 0.12, -16.3],
    [7.2, 0.12, -16.2],
  ];
  for (const [bx, by, bz] of bopSpots) {
    const g = new THREE.Group();
    g.position.set(bx, by, bz);
    const fanCount = 10;
    for (let k = 0; k < fanCount; k++) {
      const ang = (k / fanCount) * Math.PI * 2 + bx * 0.35;
      const tilt = 0.28 + (k % 3) * 0.16;
      const sc = 0.78 + (k % 4) * 0.11;
      const leaf = new THREE.Mesh(bopLeafGeo, bopLeafMat);
      leaf.position.set(Math.cos(ang) * 0.08, 0, Math.sin(ang) * 0.08);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = -ang + Math.PI / 2;
      leaf.rotation.x = tilt;
      leaf.scale.setScalar(sc);
      leaf.castShadow = true;
      g.add(leaf);
    }
    // Iconic orange & cobalt-blue crane blossoms on tall slender scapes
    for (let f = 0; f < 4; f++) {
      const ang = f * 2.15 + bz * 0.3;
      const scapeH = 0.96 + f * 0.11;
      const scape = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, scapeH, 6), stemMat);
      scape.position.set(Math.cos(ang) * 0.14, scapeH * 0.5, Math.sin(ang) * 0.14);
      scape.rotation.z = -Math.cos(ang) * 0.18;
      scape.rotation.x = Math.sin(ang) * 0.18;
      g.add(scape);

      const head = new THREE.Group();
      head.position.set(Math.cos(ang) * 0.24, scapeH, Math.sin(ang) * 0.24);
      head.rotation.y = -ang;
      const spathe = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.22, 5), bopSpatheMat);
      spathe.rotation.z = -Math.PI * 0.42;
      head.add(spathe);
      for (let p = 0; p < 3; p++) {
        const sepal = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 4), bopOrangeMat);
        sepal.position.set(0.03 + p * 0.028, 0.075, (p - 1) * 0.014);
        sepal.rotation.z = -0.35 + p * 0.18;
        head.add(sepal);
      }
      const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.12, 4), bopBlueMat);
      tongue.position.set(0.09, 0.055, 0);
      tongue.rotation.z = -0.95;
      head.add(tongue);
      g.add(head);
    }
    scene.add(g);
  }

  // 2. Fenestrated Monstera Deliciosa broadleaf clumps in entry planters, pool flanks & shaded corners
  const monsteraSpots: [number, number, number][] = [
    [-6.6, 0.85, 10.15],
    [-8.5, 0.85, 10.35],
    [2.4, 0.85, 10.25],
    [5.8, 0.85, 10.15],
    [15.3, 0.15, -15.6],
    [-14.2, 0.12, -16.2],
    [-4.8, 0.12, -16.1],
    [11.4, 0.12, -16.2],
  ];
  for (const [mx, my, mz] of monsteraSpots) {
    const mg = new THREE.Group();
    mg.position.set(mx, my, mz);
    const leafCount = 9;
    for (let k = 0; k < leafCount; k++) {
      const ang = (k / leafCount) * Math.PI * 2 + mx * 0.7;
      const petioleH = 0.34 + (k % 3) * 0.15;
      const reach = 0.24 + (k % 3) * 0.10;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.015, petioleH, 5), stemMat);
      stem.position.set(Math.cos(ang) * reach * 0.45, petioleH * 0.48, Math.sin(ang) * reach * 0.45);
      stem.rotation.order = 'YXZ';
      stem.rotation.y = -ang + Math.PI / 2;
      stem.rotation.x = 0.42;
      mg.add(stem);

      const blade = new THREE.Mesh(monsteraBladeGeo, monsteraMat);
      blade.position.set(Math.cos(ang) * reach, petioleH * 0.88, Math.sin(ang) * reach);
      blade.rotation.order = 'YXZ';
      blade.rotation.y = -ang + Math.PI / 2;
      blade.rotation.x = 0.92 + (k % 2) * 0.24;
      const sc = 0.72 + (k % 3) * 0.18;
      blade.scale.setScalar(sc);
      blade.castShadow = true;
      mg.add(blade);
    }
    scene.add(mg);
  }

  // 3. Flowering Plumeria & Coral/Gold Hibiscus Woody Shrubs along entry planters & boundary edges
  const floweringSpots: [number, number, number, 'plumeria' | 'coral' | 'gold', number][] = [
    [-9.8, 0.85, 10.2, 'plumeria', 1.05],
    [-7.4, 0.85, 10.4, 'coral', 0.92],
    [-5.1, 0.85, 10.3, 'gold', 0.95],
    [1.4, 0.85, 10.3, 'plumeria', 1.1],
    [4.1, 0.85, 10.2, 'coral', 0.96],
    [7.3, 0.85, 10.3, 'gold', 0.98],
    [9.1, 0.85, 10.4, 'plumeria', 1.02],
    [-16.5, 0.1, -16.4, 'coral', 1.12],
    [22.4, 0.1, -16.5, 'plumeria', 1.15],
    [12.4, 0.0, 14.2, 'plumeria', 1.38],
    [-11.65, 0.0, 10.55, 'gold', 1.08],
    [-10.95, 0.0, 10.85, 'coral', 0.88],
  ];
  for (const [fx, fy, fz, kind, sc] of floweringSpots) {
    const fg = new THREE.Group();
    fg.position.set(fx, fy, fz);
    const mat = kind === 'plumeria' ? plumeriaSprayMat : kind === 'coral' ? hibiscusCoralMat : hibiscusGoldMat;

    // Multi-stemmed woody shrub base
    for (let b = 0; b < 3; b++) {
      const ang = (b / 3) * Math.PI * 2 + fx;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.65 * sc, 6), woodyStemMat);
      stem.position.set(Math.cos(ang) * 0.12, 0.30 * sc, Math.sin(ang) * 0.12);
      stem.rotation.z = -Math.cos(ang) * 0.25;
      stem.rotation.x = Math.sin(ang) * 0.25;
      fg.add(stem);
    }

    // 5 lush crossed & domed flowering leafy branch sprays
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + fz * 0.4;
      const spray = new THREE.Mesh(flowerSprayGeo, mat);
      spray.position.set(Math.cos(ang) * 0.16 * sc, (0.36 + (k % 2) * 0.16) * sc, Math.sin(ang) * 0.16 * sc);
      spray.rotation.order = 'YXZ';
      spray.rotation.y = ang;
      spray.rotation.x = k === 4 ? 1.18 : 0.48 + (k % 2) * 0.22;
      spray.scale.setScalar(sc * (0.88 + (k % 3) * 0.1));
      spray.castShadow = true;
      fg.add(spray);
    }
    scene.add(fg);
  }
}

// Coastal Velzyland Dune Accents: Pohuehue (Beach Morning Glory) runners + Hawaiian Beach Spider Lilies
function createCoastalDuneAccents(scene: THREE.Scene) {
  const g = new THREE.Group();
  const rand = makeBotanicalRng(909);

  // 1. Pohuehue (Ipomoea pes-caprae) wind-sculpted trailing coastal dune runners, glossy heart-shaped leaves & lavender-pink trumpet blooms
  const vineLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2f7c33,
    roughness: 0.34,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });
  const vineStemMat = new THREE.MeshStandardMaterial({
    color: 0x5c6e3b,
    roughness: 0.72,
    metalness: 0.02,
  });
  const bloomMat = new THREE.MeshStandardMaterial({
    color: 0xe384c6,
    emissive: 0x4d173d,
    emissiveIntensity: 0.22,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  // Sculpted bilobed / heart-shaped glossy coastal goat's-foot morning-glory leaf
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.095);
  heartShape.bezierCurveTo(0.085, -0.085, 0.125, -0.005, 0.105, 0.068);
  heartShape.bezierCurveTo(0.088, 0.118, 0.028, 0.108, 0.0, 0.062);
  heartShape.bezierCurveTo(-0.028, 0.108, -0.088, 0.118, -0.105, 0.068);
  heartShape.bezierCurveTo(-0.125, -0.005, -0.085, -0.085, 0, -0.095);
  const leafGeo = new THREE.ShapeGeometry(heartShape, 8);
  leafGeo.rotateX(-Math.PI / 2);
  // Subtle natural upward leaf-cupping along outer lobes
  {
    const lp = leafGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const lx = lp.getX(i);
      const lz = lp.getZ(i);
      lp.setY(i, (lx * lx + lz * lz) * 1.45);
    }
    leafGeo.computeVertexNormals();
  }
  // Flared trumpet morning-glory blossom (LatheGeometry)
  const bloomPts = [
    new THREE.Vector2(0.008, 0.0),
    new THREE.Vector2(0.018, 0.032),
    new THREE.Vector2(0.044, 0.068),
    new THREE.Vector2(0.076, 0.088),
    new THREE.Vector2(0.084, 0.082),
  ];
  const bloomGeo = new THREE.LatheGeometry(bloomPts, 10);
  const stemGeo = new THREE.CylinderGeometry(0.011, 0.013, 0.44, 5).rotateX(Math.PI / 2);

  const leafMatrices: THREE.Matrix4[] = [];
  const stemMatrices: THREE.Matrix4[] = [];
  const bloomMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  // Helper to estimate Velzyland beach berm elevation so runners hug the seaward sand slope cleanly
  const bermY = (wz: number) => Math.max(0.04, 0.14 - Math.max(0, -18.5 - wz) * 0.055);

  for (let x = -48; x <= 48; x += 2.0) {
    if (x > 16.0 && x < 20.2) continue;
    const baseZ = -17.8 + Math.sin(x * 0.09) * 0.95 - rand() * 1.25;
    const runnerAngle = (rand() - 0.5) * 1.05;
    const steps = 8 + Math.floor(rand() * 6);
    let prevX = x;
    let prevZ = baseZ;
    for (let s = 0; s < steps; s++) {
      const rx = prevX + Math.sin(runnerAngle + Math.sin(s * 0.65) * 0.35) * 0.36 + (rand() - 0.5) * 0.14;
      const rz = prevZ - Math.cos(runnerAngle + Math.sin(s * 0.65) * 0.35) * 0.32 + (rand() - 0.5) * 0.12;
      if (rx > 16.0 && rx < 20.2) break;
      const sy = bermY(rz);

      // Ground-hugging trailing runner stem segment connecting nodes
      const midX = (prevX + rx) * 0.5;
      const midZ = (prevZ + rz) * 0.5;
      const segAng = Math.atan2(rx - prevX, rz - prevZ);
      dummy.position.set(midX, sy - 0.015, midZ);
      dummy.rotation.set(0.05, segAng, 0);
      dummy.scale.set(1, 1, 1.05);
      dummy.updateMatrix();
      stemMatrices.push(dummy.matrix.clone());

      // Paired alternating glossy heart-shaped leaves along each runner node
      for (const side of [-1, 1]) {
        if (side === 1 && rand() < 0.30) continue;
        const offAng = segAng + side * (Math.PI * 0.5 + (rand() - 0.5) * 0.35);
        const lx = rx + Math.sin(offAng) * (0.11 + rand() * 0.07);
        const lz = rz + Math.cos(offAng) * (0.11 + rand() * 0.07);
        dummy.position.set(lx, sy + 0.025 + rand() * 0.035, lz);
        dummy.rotation.set((rand() - 0.5) * 0.28, offAng + (rand() - 0.5) * 0.6, (rand() - 0.5) * 0.24);
        const lsc = 0.85 + rand() * 0.65;
        dummy.scale.set(lsc * 1.12, 1, lsc);
        dummy.updateMatrix();
        leafMatrices.push(dummy.matrix.clone());
      }

      // Occasional sculpted lavender-pink morning glory trumpet blossom
      if (rand() < 0.26) {
        dummy.position.set(rx + (rand() - 0.5) * 0.14, sy + 0.045 + rand() * 0.035, rz + (rand() - 0.5) * 0.14);
        dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
        const bsc = 0.92 + rand() * 0.45;
        dummy.scale.setScalar(bsc);
        dummy.updateMatrix();
        bloomMatrices.push(dummy.matrix.clone());
      }
      prevX = rx;
      prevZ = rz;
    }
  }

  if (stemMatrices.length > 0) {
    const stemIM = new THREE.InstancedMesh(stemGeo, vineStemMat, stemMatrices.length);
    stemMatrices.forEach((m, i) => stemIM.setMatrixAt(i, m));
    stemIM.instanceMatrix.needsUpdate = true;
    g.add(stemIM);
  }

  const leafIM = new THREE.InstancedMesh(leafGeo, vineLeafMat, leafMatrices.length);
  leafMatrices.forEach((m, i) => leafIM.setMatrixAt(i, m));
  leafIM.instanceMatrix.needsUpdate = true;
  leafIM.receiveShadow = true;
  g.add(leafIM);

  if (bloomMatrices.length > 0) {
    const bloomIM = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomMatrices.length);
    bloomMatrices.forEach((m, i) => bloomIM.setMatrixAt(i, m));
    bloomIM.instanceMatrix.needsUpdate = true;
    g.add(bloomIM);
  }

  // 2. Hawaiian Beach Spider Lilies (Crinum asiaticum) framing Beach Stair, pool flanks & dune pockets
  const lilyLeafGeo = createCurvedLeafCard(0.24, 1.05, 0.44, 0.06);
  const lilyLeafMat = new THREE.MeshStandardMaterial({
    color: 0x4e8c38,
    roughness: 0.44,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const lilyBloomMat = new THREE.MeshStandardMaterial({
    color: 0xfbfaf4,
    emissive: 0x444236,
    emissiveIntensity: 0.15,
    roughness: 0.48,
  });
  const lilySpots: [number, number, number][] = [
    [15.6, -16.8, 1.05], [15.9, -18.2, 0.92],
    [20.4, -16.9, 1.02], [20.7, -18.4, 0.88],
    [4.8, -16.2, 0.95], [5.8, -16.5, 0.86],
    [-8.6, -16.0, 0.96], [-9.6, -16.4, 0.88],
    [-16.8, -16.6, 0.92], [11.2, -16.5, 0.90],
    [-24.2, -16.8, 0.94], [25.6, -16.6, 0.92],
  ];

  const lilyLeafMats: THREE.Matrix4[] = [];
  for (const [lx, lz, sc] of lilySpots) {
    const numLeaves = 9;
    for (let i = 0; i < numLeaves; i++) {
      const ang = (i / numLeaves) * Math.PI * 2 + rand() * 0.35;
      dummy.position.set(lx, 0.04, lz);
      dummy.rotation.set(0.32 + rand() * 0.28, ang, 0);
      dummy.scale.set(sc, sc * (0.85 + rand() * 0.3), sc);
      dummy.updateMatrix();
      lilyLeafMats.push(dummy.matrix.clone());
    }
    // Slender flower stalk + starry white umbel bloom cluster
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.72 * sc, 6), lilyLeafMat);
    stalk.position.set(lx, 0.36 * sc, lz);
    g.add(stalk);
    for (let p = 0; p < 5; p++) {
      const pang = (p / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.055 * sc, 6, 5), lilyBloomMat);
      petal.scale.set(1.6, 0.55, 0.7);
      petal.position.set(lx + Math.cos(pang) * 0.075 * sc, 0.74 * sc, lz + Math.sin(pang) * 0.075 * sc);
      petal.rotation.y = pang;
      g.add(petal);
    }
  }
  const lilyIM = new THREE.InstancedMesh(lilyLeafGeo, lilyLeafMat, lilyLeafMats.length);
  lilyLeafMats.forEach((m, i) => lilyIM.setMatrixAt(i, m));
  lilyIM.instanceMatrix.needsUpdate = true;
  lilyIM.castShadow = true;
  lilyIM.receiveShadow = true;
  g.add(lilyIM);

  scene.add(g);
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

// Authentic Pupukea / Velzyland North Shore Coastal Homes (weathered cedar/sand stucco, shaded lanais & palm/hedge screening)
function createNeighborHomes(
  scene: THREE.Scene,
  mats: MaterialLibrary,
  neighborWindowMat: THREE.MeshStandardMaterial
) {
  const wallPalette = [
    new THREE.MeshStandardMaterial({ color: 0xcabca6, roughness: 0.88 }), // Warm Oahu coral-sand stucco
    new THREE.MeshStandardMaterial({ color: 0xa69b8b, roughness: 0.89 }), // Weathered driftwood-taupe board-and-batten
    mats.cedarTG, // Warm weathered North Shore horizontal cedar siding
    new THREE.MeshStandardMaterial({ color: 0x87684e, roughness: 0.84 }), // Deep koa-stained coastal cedar
  ];
  const roofPalette = [
    mats.slateRoof,
    mats.copperRoof,
    new THREE.MeshStandardMaterial({ color: 0x354246, roughness: 0.54, metalness: 0.44 }),
  ];
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x32261d, roughness: 0.70 });
  const mullionMat = new THREE.MeshStandardMaterial({ color: 0x222528, roughness: 0.40, metalness: 0.48 });
  const cedarPostMat = new THREE.MeshStandardMaterial({ color: 0x734b2f, roughness: 0.78 });
  const soffitMat = new THREE.MeshStandardMaterial({ color: 0x8c5e3c, roughness: 0.80 });
  const recessShadowMat = new THREE.MeshStandardMaterial({ color: 0x25201b, roughness: 0.94 });
  const screenFoliageA = new THREE.MeshStandardMaterial({ color: 0x3d6b35, roughness: 0.82 });
  const screenFoliageB = new THREE.MeshStandardMaterial({ color: 0x2e5829, roughness: 0.85 });
  const screenTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4b3b, roughness: 0.92 });
  const bushGeo = new THREE.DodecahedronGeometry(1.0, 1);

  const specs: { x: number; z: number; w: number; d: number; h: number; rotY: number; wi: number; ri: number; screen: boolean }[] = [
    // West Velzyland beach flank (low-slung, screened by coastal trees/hedges)
    { x: -45, z: 2.0, w: 12.6, d: 9.2, h: 4.8, rotY: 0.05, wi: 2, ri: 0, screen: true },
    { x: -68, z: -2.0, w: 11.8, d: 8.6, h: 4.6, rotY: -0.06, wi: 0, ri: 2, screen: true },
    // East Velzyland beach flank (prominent in dollhouse ocean aerial — rich cedar/sand coastal architecture)
    { x: 43, z: 3.5, w: 12.4, d: 9.2, h: 4.7, rotY: -0.04, wi: 2, ri: 1, screen: true },
    { x: 66, z: -1.5, w: 11.6, d: 8.6, h: 4.5, rotY: 0.05, wi: 1, ri: 0, screen: true },
    // Inland across Napo'onala Place (+Z = 40..48, tucked behind mature tree canopy)
    { x: -34, z: 43, w: 13.0, d: 9.5, h: 5.2, rotY: 0.04, wi: 1, ri: 2, screen: false },
    { x: -4, z: 47, w: 14.0, d: 9.8, h: 5.4, rotY: -0.03, wi: 0, ri: 0, screen: false },
    { x: 27, z: 43, w: 12.4, d: 9.0, h: 5.0, rotY: 0.05, wi: 3, ri: 1, screen: false },
  ];

  for (const sp of specs) {
    const g = new THREE.Group();
    g.position.set(sp.x, 0, sp.z);
    g.rotation.y = sp.rotY;

    // Raised honed coral-stone coastal post-and-pier base
    const base = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.7, 1.32, sp.d + 0.7), mats.coralStone);
    base.position.y = 0.66;
    base.receiveShadow = true;
    g.add(base);

    // Main residence volume + horizontal cedar accent band at roofline
    const body = new THREE.Mesh(new THREE.BoxGeometry(sp.w, sp.h - 1.22, sp.d), wallPalette[sp.wi]);
    body.position.y = 1.22 + (sp.h - 1.22) / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const upperBand = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.14, 0.36, sp.d + 0.14), cedarPostMat);
    upperBand.position.y = sp.h - 0.18;
    g.add(upperBand);

    // Deep recessed shaded teak lanai apron facing ocean (-Z)
    const lanaiW = sp.w * 0.90;
    const lanaiD = 2.9;
    const lanaiZ = -sp.d / 2 - lanaiD * 0.5;
    const lanai = new THREE.Mesh(new THREE.BoxGeometry(lanaiW, 0.18, lanaiD), mats.teakDeck);
    lanai.position.set(0, 1.34, lanaiZ);
    lanai.receiveShadow = true;
    g.add(lanai);

    // Subtle shaded interior recess backing behind the oceanfront sliders
    const recessBack = new THREE.Mesh(new THREE.PlaneGeometry(sp.w * 0.76, sp.h - 1.55), recessShadowMat);
    recessBack.position.set(0, 1.35 + (sp.h - 1.55) * 0.5, -sp.d / 2 - 0.02);
    recessBack.rotation.y = Math.PI;
    g.add(recessBack);

    // Warm cedar lanai posts, header beam & slim dark-bronze cable railing
    const postH = sp.h - 1.38;
    const postZ = -sp.d / 2 - lanaiD + 0.18;
    const postCount = 5;
    for (let i = 0; i < postCount; i++) {
      const px = -lanaiW * 0.47 + (i / (postCount - 1)) * lanaiW * 0.94;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.17, postH, 0.17), cedarPostMat);
      post.position.set(px, 1.38 + postH * 0.5, postZ);
      post.castShadow = true;
      g.add(post);
    }
    const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(lanaiW + 0.35, 0.24, 0.22), cedarPostMat);
    headerBeam.position.set(0, sp.h - 0.12, postZ);
    g.add(headerBeam);

    // Top teak cap rail & 2 slim dark-bronze mid rails
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(lanaiW, 0.06, 0.08), cedarPostMat);
    topRail.position.set(0, 2.34, postZ);
    g.add(topRail);
    for (const ry of [1.72, 2.02]) {
      const cable = new THREE.Mesh(new THREE.BoxGeometry(lanaiW, 0.022, 0.025), mullionMat);
      cable.position.set(0, ry, postZ);
      g.add(cable);
    }

    // Generous overhanging Hawaiian roof soffit & dark-bronze fascia eave box
    const eaveW = sp.w + 2.4;
    const eaveD = sp.d + 4.1;
    const eaveZ = -0.85;
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(eaveW, 0.18, eaveD), soffitMat);
    soffit.position.set(0, sp.h + 0.02, eaveZ);
    soffit.castShadow = true;
    g.add(soffit);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(eaveW + 0.10, 0.24, eaveD + 0.10), fasciaMat);
    fascia.position.set(0, sp.h + 0.11, eaveZ);
    g.add(fascia);

    // Overhanging Hawaiian hipped standing-seam roof with dark-bronze ridge cap
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(eaveW, eaveD) * 0.72, 2.35, 4),
      roofPalette[sp.ri]
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(eaveW / Math.max(eaveW, eaveD), 1.0, eaveD / Math.max(eaveW, eaveD));
    roof.position.set(0, sp.h + 1.32, eaveZ);
    roof.castShadow = true;
    g.add(roof);

    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.36, 0.15, 0.18), fasciaMat);
    ridgeCap.position.set(0, sp.h + 2.44, eaveZ);
    g.add(ridgeCap);

    // Glazed architectural windows with dark-bronze mullions & transom bar (front, back & sides)
    const winW = sp.w * 0.74;
    const winH = 2.05;
    const winY = sp.h - 1.52;
    for (const wz of [-sp.d / 2 - 0.05, sp.d / 2 + 0.05]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), neighborWindowMat);
      win.position.set(0, winY, wz);
      if (wz < 0) win.rotation.y = Math.PI;
      g.add(win);

      const dir = wz < 0 ? -1 : 1;
      for (const fy of [winY + winH * 0.5, winY + winH * 0.22, winY - winH * 0.5]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.14, 0.075, 0.08), mullionMat);
        bar.position.set(0, fy, wz + dir * 0.02);
        g.add(bar);
      }
      for (let m = 0; m < 6; m++) {
        const mx = -winW * 0.5 + (m / 5) * winW;
        const mull = new THREE.Mesh(new THREE.BoxGeometry(0.06, winH, 0.08), mullionMat);
        mull.position.set(mx, winY, wz + dir * 0.02);
        g.add(mull);
      }
    }

    // Side-elevation glazed clerestory windows
    const sideWinW = sp.d * 0.48;
    for (const sx of [-sp.w / 2 - 0.04, sp.w / 2 + 0.04]) {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(sideWinW, 1.2), neighborWindowMat);
      sw.position.set(sx, winY + 0.24, 0);
      sw.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(sw);
      const midDiv = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.24, 0.06), mullionMat);
      midDiv.position.set(sx + (sx < 0 ? -0.02 : 0.02), winY + 0.24, 0);
      g.add(midDiv);
    }

    // Lush coastal hedge & shade-tree screening flanking beachfront neighbors
    if (sp.screen) {
      const hedgeSpecs: [number, number, number, number, number][] = [
        [-sp.w * 0.62, 1.35, -1.8, 2.5, 1.5],
        [-sp.w * 0.58, 1.65, 2.6, 2.8, 1.8],
        [sp.w * 0.62, 1.45, -1.4, 2.6, 1.6],
        [sp.w * 0.64, 1.75, 3.2, 3.1, 2.1],
        [sp.w * 0.15, 1.55, sp.d * 0.72, 3.4, 2.0],
        [-sp.w * 0.28, 1.85, sp.d * 0.76, 3.2, 2.3],
      ];
      for (let hi = 0; hi < hedgeSpecs.length; hi++) {
        const [hx, hy, hz, rx, ry] = hedgeSpecs[hi];
        const bush = new THREE.Mesh(bushGeo, hi % 2 === 0 ? screenFoliageA : screenFoliageB);
        bush.position.set(hx, hy, hz);
        bush.scale.set(rx, ry, rx * 0.88);
        bush.rotation.set(0.15, hi * 1.1, 0.1);
        bush.castShadow = true;
        bush.receiveShadow = true;
        g.add(bush);
      }
      // Coastal Kamani / Milo shade tree beside the neighbor house
      const treeSide = sp.x > 0 ? 1 : -1;
      const tx = treeSide * (sp.w * 0.68 + 1.8);
      const tz = 1.6;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 4.2, 7), screenTrunkMat);
      trunk.position.set(tx, 2.1, tz);
      trunk.rotation.z = -treeSide * 0.08;
      g.add(trunk);
      const crown = new THREE.Mesh(bushGeo, screenFoliageB);
      crown.position.set(tx + treeSide * 0.4, 4.9, tz);
      crown.scale.set(3.8, 2.1, 3.4);
      crown.castShadow = true;
      g.add(crown);
    }

    scene.add(g);
  }
}

// Velzyland Beachfront Storytelling: Worn Sand Beach-Access Footpath, Bleached Driftwood, Tide-Line Basalt & Distant Longboard Surfers
interface OffshoreSurfer {
  group: THREE.Group;
  baseY: number;
  phase: number;
}

function createVelzylandBeachDetails(
  scene: THREE.Scene,
  mats: MaterialLibrary,
  shoreZAt: (x: number) => number
): OffshoreSurfer[] {
  const beachYAt = (x: number, worldZ: number) => {
    const sz = shoreZAt(x);
    if (worldZ > sz + 5.5) {
      return 0.16 + Math.sin(x * 0.045) * 0.10;
    }
    const t = Math.min(1, Math.max(0, (sz + 5.5 - worldZ) / 18.5));
    return 0.16 * (1 - t) - t * 1.55 + Math.sin(x * 0.08) * 0.05;
  };

  // 1. Subtle worn golden-sand beach-access footpath winding from Beach Stair landing (x=18.1, z=-20.6) toward shorebreak
  const pathPts = [
    new THREE.Vector3(18.10, 0, -19.8),
    new THREE.Vector3(18.18, 0, -21.2),
    new THREE.Vector3(17.85, 0, -22.7),
    new THREE.Vector3(18.25, 0, -24.4),
    new THREE.Vector3(18.85, 0, -26.2),
    new THREE.Vector3(19.20, 0, -27.8),
  ];
  const pathCurve = new THREE.CatmullRomCurve3(pathPts);
  const segs = 28;
  const pathPositions: number[] = [];
  const pathUvs: number[] = [];
  const pathIndices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = pathCurve.getPoint(u);
    const tang = pathCurve.getTangent(u);
    const sideX = -tang.z;
    const sideZ = tang.x;
    const halfW = 0.85 + Math.sin(u * Math.PI) * 0.35;
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      const wx = p.x + sideX * halfW * side;
      const wz = p.z + sideZ * halfW * side;
      const wy = beachYAt(wx, wz) + 0.022;
      pathPositions.push(wx, wy, wz);
      pathUvs.push(s, u);
    }
    if (i < segs) {
      const b = i * 2;
      pathIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const pathGeo = new THREE.BufferGeometry();
  pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(pathPositions, 3));
  pathGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pathUvs, 2));
  pathGeo.setIndex(pathIndices);
  pathGeo.computeVertexNormals();

  const pathCanvas = document.createElement('canvas');
  pathCanvas.width = 64;
  pathCanvas.height = 128;
  const pCtx = pathCanvas.getContext('2d')!;
  const pGradX = pCtx.createLinearGradient(0, 0, 64, 0);
  pGradX.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  pGradX.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  pGradX.addColorStop(0.50, 'rgba(255,255,255,0.88)');
  pGradX.addColorStop(0.72, 'rgba(255,255,255,0.72)');
  pGradX.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  pCtx.fillStyle = pGradX;
  pCtx.fillRect(0, 0, 64, 128);
  pCtx.globalCompositeOperation = 'destination-in';
  const pGradY = pCtx.createLinearGradient(0, 0, 0, 128);
  pGradY.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  pGradY.addColorStop(0.14, 'rgba(255,255,255,1.0)');
  pGradY.addColorStop(0.80, 'rgba(255,255,255,0.85)');
  pGradY.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  pCtx.fillStyle = pGradY;
  pCtx.fillRect(0, 0, 64, 128);
  const pathAlpha = new THREE.CanvasTexture(pathCanvas);

  const pathMat = new THREE.MeshStandardMaterial({
    color: 0xc2ab84,
    alphaMap: pathAlpha,
    transparent: true,
    roughness: 0.95,
    depthWrite: false,
  });
  const footpath = new THREE.Mesh(pathGeo, pathMat);
  footpath.receiveShadow = true;
  scene.add(footpath);

  // Half-buried weathered coral-sandstone stepping pads right at Beach Stair landing
  const padCoords: [number, number, number, number][] = [
    [18.10, -20.85, 0.72, 0.12],
    [18.02, -21.55, 0.62, -0.18],
    [17.88, -22.25, 0.56, 0.22],
  ];
  for (const [px, pz, r, rot] of padCoords) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, 0.08, 9), mats.coralStone);
    pad.position.set(px, beachYAt(px, pz) + 0.015, pz);
    pad.scale.set(1.18, 1, 0.78);
    pad.rotation.y = rot;
    pad.receiveShadow = true;
    scene.add(pad);
  }

  // Round 18: Wind-drifted coral sand mounds lapping softly around bottom two Beach Stair treads & stringer toes
  {
    const sandDriftMat = mats.sand;
    const driftSpecs: [number, number, number, number, number, number][] = [
      // [x, z, rx, ry, rz, rotY]
      [16.82, -20.52, 1.05, 0.24, 0.95, 0.25],   // west stringer toe drift lapping tread 1 & 2
      [19.34, -20.48, 1.12, 0.25, 1.02, -0.22],  // east stringer toe drift lapping tread 1 & 2
      [18.08, -20.66, 1.48, 0.17, 0.52, 0.06],   // front toe sand apron lapping bottom tread
      [17.15, -20.12, 0.68, 0.30, 0.62, 0.38],   // wind-blown west corner pocket on tread 2
      [19.04, -20.14, 0.72, 0.29, 0.64, -0.34],  // wind-blown east corner pocket on tread 2
      [19.95, -20.45, 0.96, 0.16, 0.88, 0.15],   // soft sand berm cradling foot-wash drain stone
    ];
    for (const [dx, dz, rx, ry, rz, rot] of driftSpecs) {
      const moundGeo = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
      const mound = new THREE.Mesh(moundGeo, sandDriftMat);
      mound.scale.set(rx, ry, rz);
      mound.position.set(dx, beachYAt(dx, dz) - 0.04, dz);
      mound.rotation.y = rot;
      mound.receiveShadow = true;
      scene.add(mound);
    }

    // Scattered coastal coral pebbles & bleached sea shells tucked along sand drifts and landing pads
    const coralPebMat = new THREE.MeshStandardMaterial({ color: 0xddd4c2, roughness: 0.88 });
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xf1eadb, roughness: 0.62 });
    const lavaPebMat = new THREE.MeshStandardMaterial({ color: 0x454442, roughness: 0.86 });
    const pebGeo = new THREE.DodecahedronGeometry(0.055, 0);
    let pSeed = 9181;
    const pRnd = () => {
      pSeed = (pSeed * 1664525 + 1013904223) >>> 0;
      return pSeed / 4294967296;
    };
    for (let i = 0; i < 42; i++) {
      const px = 16.2 + pRnd() * 4.5;
      const pz = -22.5 + pRnd() * 2.8;
      // Keep clear of the center of the bottom stair treads
      if (px > 17.1 && px < 19.1 && pz > -20.5 && pz < -19.6) continue;
      const mat = i % 5 === 0 ? shellMat : i % 3 === 0 ? lavaPebMat : coralPebMat;
      const peb = new THREE.Mesh(pebGeo, mat);
      const sc = 0.55 + pRnd() * 1.15;
      peb.scale.set(sc * (0.9 + pRnd() * 0.4), sc * 0.42, sc * (0.85 + pRnd() * 0.4));
      peb.position.set(px, beachYAt(px, pz) + 0.015, pz);
      peb.rotation.set(pRnd() * 0.4, pRnd() * Math.PI * 2, pRnd() * 0.4);
      peb.receiveShadow = true;
      scene.add(peb);
    }

    // Weathered Western Red Cedar Beach Foot-Wash / Rinse Post beside Beach Stair landing (x = 19.92, z = -20.38)
    const fwX = 19.92;
    const fwZ = -20.38;
    const fwY = beachYAt(fwX, fwZ);
    const fwGroup = new THREE.Group();
    fwGroup.position.set(fwX, fwY, fwZ);

    const weatheredCedarMat = new THREE.MeshStandardMaterial({
      map: mats.cedarTG.map,
      normalMap: mats.cedarTG.normalMap,
      color: 0xa6896d,
      roughness: 0.86,
      metalness: 0.01,
    });

    // 6x6 weathered Western Red Cedar timber post + chamfered dark-bronze post cap
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.165, 1.18, 0.165), weatheredCedarMat);
    post.position.set(0, 0.56, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    fwGroup.add(post);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.036, 0.195), mats.bronzeMetal);
    cap.position.set(0, 1.168, 0);
    cap.castShadow = true;
    fwGroup.add(cap);

    // Subtle brushed-bronze vertical supply riser pipe on inland face
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.78, 8), mats.bronzeMetal);
    riser.position.set(0, 0.36, 0.095);
    fwGroup.add(riser);

    // Upper brushed-bronze cross-handle shutoff valve & hose bibb (facing stair landing -X)
    const escutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.014, 12), mats.brushedBrass);
    escutcheon.rotation.z = Math.PI / 2;
    escutcheon.position.set(-0.088, 0.74, 0);
    fwGroup.add(escutcheon);

    const bibbStem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.11, 8), mats.brushedBrass);
    bibbStem.rotation.z = Math.PI / 2;
    bibbStem.position.set(-0.135, 0.74, 0);
    fwGroup.add(bibbStem);

    // Cross-handle wheel atop bibb
    const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), mats.brushedBrass);
    valveStem.position.set(-0.135, 0.775, 0);
    fwGroup.add(valveStem);
    for (const rotY of [0, Math.PI / 2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.010, 0.012), mats.brushedBrass);
      bar.position.set(-0.135, 0.802, 0);
      bar.rotation.y = rotY;
      fwGroup.add(bar);
    }

    // Lower angled brushed-bronze foot-rinse spout aimed onto the slatted coral drain stone
    const spoutArm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.18, 8), mats.brushedBrass);
    spoutArm.rotation.z = Math.PI / 2 + 0.24;
    spoutArm.position.set(-0.16, 0.42, 0);
    fwGroup.add(spoutArm);

    // Coiled dark-olive rinse hose hung neatly on a brushed-brass hook on the ocean (+Z/-Z) side
    const hoseMat = new THREE.MeshStandardMaterial({ color: 0x3b483d, roughness: 0.72 });
    const hoseHook = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.024, 0.075), mats.brushedBrass);
    hoseHook.position.set(0, 0.68, -0.11);
    fwGroup.add(hoseHook);
    for (let ring = 0; ring < 3; ring++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14 + ring * 0.012, 0.013, 8, 20), hoseMat);
      coil.position.set(0, 0.54, -0.115 - ring * 0.022);
      coil.castShadow = true;
      fwGroup.add(coil);
    }

    // Slatted honed coral-stone & teak drain pad set flush into the sand directly beneath the foot-rinse spout
    const drainX = -0.36;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.075, 0.68), mats.coralStone);
    curb.position.set(drainX, 0.018, 0);
    curb.receiveShadow = true;
    fwGroup.add(curb);

    const soakBed = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.04, 0.54),
      new THREE.MeshStandardMaterial({ color: 0x2c2f32, roughness: 0.90 })
    );
    soakBed.position.set(drainX, 0.042, 0);
    soakBed.receiveShadow = true;
    fwGroup.add(soakBed);

    for (let s = 0; s < 5; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.024, 0.078), weatheredCedarMat);
      slat.position.set(drainX, 0.064, -0.20 + s * 0.10);
      slat.castShadow = true;
      slat.receiveShadow = true;
      fwGroup.add(slat);
    }

    scene.add(fwGroup);
  }

  // 2. Bleached Hawaiian Driftwood Logs tucked organically along the upper sand berm
  const driftwoodMat = new THREE.MeshStandardMaterial({
    color: 0xafa79a,
    roughness: 0.94,
    metalness: 0.0,
  });
  const driftSpecs: [number, number, number, number, number][] = [
    [-19.5, -21.4, 3.4, 0.15, 0.22],
    [-6.2, -21.0, 2.6, 0.12, -0.35],
    [9.4, -20.8, 2.9, 0.13, 0.42],
    [25.2, -20.6, 3.8, 0.16, -0.18],
    [35.5, -21.8, 3.1, 0.13, 0.55],
    [-34.0, -20.9, 3.2, 0.14, -0.40],
  ];
  for (const [dx, dz, len, rad, rotY] of driftSpecs) {
    const dg = new THREE.Group();
    const by = beachYAt(dx, dz);
    dg.position.set(dx, by + rad * 0.42, dz);
    dg.rotation.y = rotY;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-len * 0.5, -0.02, 0.08),
      new THREE.Vector3(-len * 0.15, 0.04, -0.09),
      new THREE.Vector3(len * 0.22, 0.02, 0.07),
      new THREE.Vector3(len * 0.5, -0.04, -0.05),
    ]);
    const log = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, rad, 7, false), driftwoodMat);
    log.castShadow = true;
    log.receiveShadow = true;
    dg.add(log);
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.35, rad * 0.62, len * 0.26, 6), driftwoodMat);
    stub.position.set(len * 0.14, rad * 0.55, 0.16);
    stub.rotation.set(0.55, 0.3, -0.45);
    stub.castShadow = true;
    dg.add(stub);
    scene.add(dg);
  }

  // 3. Dark Volcanic Tide-Line Basalt Rocks & Upper-Berm Lava Shelves
  const wetBasaltMat = new THREE.MeshStandardMaterial({
    color: 0x26282b,
    roughness: 0.42,
    metalness: 0.06,
  });
  const lavaGeo = new THREE.IcosahedronGeometry(1, 1);
  const lp = lavaGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const lx = lp.getX(i), ly = lp.getY(i), lz = lp.getZ(i);
    const roughF = 0.84 + Math.sin(lx * 4.7 + lz * 3.9) * 0.14 + Math.cos(ly * 5.8) * 0.10;
    lp.setXYZ(i, lx * roughF, ly * roughF * 0.58, lz * roughF);
  }
  lavaGeo.computeVertexNormals();

  const bermRocks: [number, number, number, boolean][] = [
    [-28.5, -22.2, 0.95, false],
    [-27.4, -22.8, 0.58, false],
    [-14.2, -21.6, 0.68, false],
    [-13.5, -22.1, 0.42, false],
    [-3.8, -22.0, 0.52, false],
    [13.8, -21.8, 0.64, false],
    [22.4, -21.2, 0.72, false],
    [23.2, -21.8, 0.46, false],
    [31.8, -22.5, 0.88, false],
    [32.9, -23.1, 0.54, false],
    [-22.0, -26.8, 0.92, true],
    [-20.8, -27.2, 0.55, true],
    [28.5, -26.4, 0.86, true],
    [29.7, -26.9, 0.52, true],
    [42.0, -25.8, 1.05, true],
    // Round 30: Sculpted volcanic lava-rock coastal outcrops flanking Beach Stair base (x=16.5..19.7 clear!)
    [14.8, -21.2, 1.15, false],
    [15.7, -22.1, 0.82, false],
    [14.1, -23.4, 1.28, true],
    [15.4, -24.5, 0.96, true],
    [16.1, -25.2, 0.64, true],
    [20.4, -21.4, 1.08, false],
    [21.6, -22.2, 1.32, false],
    [20.7, -23.6, 1.18, true],
    [22.1, -24.6, 1.42, true],
    [23.4, -25.4, 0.92, true],
    [21.2, -25.6, 0.72, true],
  ];
  for (const [rx, rz, sc, wet] of bermRocks) {
    const rock = new THREE.Mesh(lavaGeo, wet ? wetBasaltMat : mats.basaltRock);
    const by = beachYAt(rx, rz);
    rock.position.set(rx, by + sc * 0.18, rz);
    rock.scale.set(sc * 1.32, sc * 0.74, sc * 1.06);
    rock.rotation.set(0.08, rx * 0.7, -0.05);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }

  // 4. 3 Subtle Distant Longboard Surfers sitting out past the Velzyland reef break (scale-accurate silhouettes)
  const surfers: OffshoreSurfer[] = [];
  const wetsuitMat = new THREE.MeshStandardMaterial({ color: 0x1e252c, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x9b6d4d, roughness: 0.72 });
  const boardColors = [0xf2ece0, 0x62a9b5, 0xd98a5b];
  const surferSpecs: [number, number, number, number][] = [
    [-22, -74, 0.25, 0],
    [14, -84, -0.18, 1],
    [44, -94, 0.32, 2],
  ];
  for (let i = 0; i < surferSpecs.length; i++) {
    const [sx, sz, rotY, ci] = surferSpecs[i];
    const sg = new THREE.Group();
    const baseY = -0.34;
    sg.position.set(sx, baseY, sz);
    sg.rotation.y = rotY;

    const boardMat = new THREE.MeshStandardMaterial({ color: boardColors[ci], roughness: 0.34, metalness: 0.04 });
    const board = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 2.85, 10), boardMat);
    board.rotation.x = Math.PI / 2;
    board.scale.set(1.0, 1.0, 0.14);
    sg.add(board);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.44, 4, 8), wetsuitMat);
    torso.position.set(0, 0.38, 0.12);
    torso.rotation.x = 0.08;
    sg.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 8), skinMat);
    head.position.set(0, 0.76, 0.14);
    sg.add(head);

    scene.add(sg);
    surfers.push({ group: sg, baseY, phase: i * 2.1 });
  }

  return surfers;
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
  'uniform float uSunsetFactor;',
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
  'float fbm(vec2 p) {',
  '  float v = 0.0;',
  '  v += noise(p) * 0.54;',
  '  v += noise(p * 2.13 + vec2(17.3, -9.1)) * 0.29;',
  '  v += noise(p * 4.47 + vec2(-11.7, 23.4)) * 0.17;',
  '  return v;',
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
  '  float shallowT = smoothstep(0.0, 12.5, distFromShore);',
  '  float midTurqT = smoothstep(3.0, 20.0, distFromShore);',
  '  float deepT = smoothstep(12.0, 56.0, distFromShore);',
  '  float cobaltT = smoothstep(28.0, 96.0, distFromShore);',
  '  vec3 sandTint = mix(vec3(0.78, 0.73, 0.58), uShallowColor * vec3(1.00, 1.14, 0.98), smoothstep(0.0, 3.8, distFromShore));',
  '  vec3 emeraldTint = uShallowColor * vec3(0.72, 1.08, 0.98);',
  '  vec3 waterCol = mix(sandTint, emeraldTint, shallowT);',
  '  waterCol = mix(waterCol, uShallowColor * vec3(0.72, 0.94, 1.10), midTurqT * 0.62);',
  '  waterCol = mix(waterCol, uDeepColor * vec3(0.88, 0.96, 1.08), deepT);',
  '  waterCol = mix(waterCol, uDeepColor * vec3(0.54, 0.74, 1.12), cobaltT * 0.76);',
  '  // Round 30: Multi-band Velzyland outer-reef turquoise bathymetry & coral shelf channels',
  '  float reefMacro = fbm(uv * 0.024 + vec2(1.4, -0.7));',
  '  float reefMicro = noise(uv * 0.088 + vec2(-2.1, 3.4));',
  '  float reefN = reefMacro * 0.62 + reefMicro * 0.38;',
  '  float innerReefBand = smoothstep(4.2, 13.5, distFromShore) * (1.0 - smoothstep(34.0, 62.0, distFromShore));',
  '  float outerReefBand = smoothstep(36.0, 56.0, distFromShore) * (1.0 - smoothstep(76.0, 118.0, distFromShore));',
  '  float reefMask = smoothstep(0.38, 0.64, reefN) * innerReefBand;',
  '  float outerShelfMask = smoothstep(0.34, 0.62, reefN * 0.85 + 0.12) * outerReefBand;',
  '  float turqChannel = smoothstep(0.52, 0.76, 1.0 - reefN) * smoothstep(3.5, 12.0, distFromShore) * (1.0 - smoothstep(28.0, 56.0, distFromShore));',
  '  waterCol = mix(waterCol, uReefColor * vec3(0.56, 0.76, 0.90), reefMask * 0.86);',
  '  waterCol = mix(waterCol, uShallowColor * vec3(0.46, 0.92, 0.96), outerShelfMask * 0.46);',
  '  waterCol = mix(waterCol, uShallowColor * vec3(0.98, 1.18, 1.10), turqChannel * 0.56);',
  '  float sss = pow(max(dot(V, -L + N * 0.45), 0.0), 3.0) * max(0.0, vWaveH + 0.14) * 1.4;',
  '  waterCol += uShallowColor * sss * (0.4 + 0.6 * (1.0 - deepT));',
  '  vec3 R = reflect(-V, N);',
  '  vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.62));',
  '  vec3 col = mix(waterCol, skyRefl, clamp(fresnel * 0.86 + 0.05, 0.0, 0.90));',
  '  vec3 H = normalize(L + V);',
  '  float NdotH = max(dot(N, H), 0.0);',
  '  float glintNoise = noise(uv * 2.4 + vec2(uTime * 0.85, -uTime * 1.15));',
  '  float glintFine = noise(uv * 6.2 + vec2(-uTime * 1.35, -uTime * 1.95));',
  '  vec3 Rsoft = reflect(-V, normalize(vec3(N.x * 0.52, 1.0, N.z * 0.52)));',
  '  float sunPath = pow(max(dot(Rsoft, L), 0.0), mix(22.0, 14.0, uSunsetFactor));',
  '  float goldenRibbon = pow(max(dot(Rsoft, L), 0.0), 48.0) * (0.65 + 0.85 * glintNoise) * uSunsetFactor;',
  '  float goldenGlitter = pow(NdotH, 240.0) * (1.8 + glintFine * 3.2) * uSunsetFactor;',
  '  float sparkle = pow(NdotH, 420.0) * (2.6 + glintNoise * 2.4) + pow(NdotH, 76.0) * 0.48 + sunPath * mix(0.24, 0.72, uSunsetFactor);',
  '  vec3 goldenTint = mix(uSunColor, vec3(1.0, 0.72, 0.34), uSunsetFactor * 0.55);',
  '  col += uSunColor * sparkle + goldenTint * (goldenRibbon * 0.95 + goldenGlitter * 1.15);',
  '  // Organic North Shore Velzyland surf breakup: pocketed curls + wispy lacy foam trails',
  '  float warp = fbm(uv * 0.048 + vec2(0.0, -uTime * 0.06)) * 5.6 + noise(uv * 0.16 + vec2(uTime * 0.05, -uTime * 0.12)) * 1.9;',
  '  float setBreak1 = smoothstep(0.28, 0.72, fbm(vec2(uv.x * 0.036 + 1.3, distFromShore * 0.04 - uTime * 0.04)));',
  '  float setBreak2 = smoothstep(0.24, 0.70, fbm(vec2(uv.x * 0.055 - 2.7, distFromShore * 0.06 - uTime * 0.05)));',
  '  float laceCoarse = fbm(uv * 0.42 + vec2(0.0, -uTime * 0.34));',
  '  float laceFine = fbm(uv * 1.35 + vec2(uTime * 0.14, -uTime * 0.62));',
  '  float foamLace = laceCoarse * 0.56 + laceFine * 0.44;',
  '  float outerPhase = distFromShore * 0.21 + uTime * 1.08 + warp;',
  '  float outerCrest = smoothstep(0.76, 0.99, sin(outerPhase)) * smoothstep(74.0, 46.0, distFromShore) * smoothstep(26.0, 40.0, distFromShore) * setBreak1;',
  '  float midPhase = distFromShore * 0.37 + uTime * 1.38 + warp * 1.15 + 1.2;',
  '  float midCrest = smoothstep(0.68, 0.98, sin(midPhase)) * smoothstep(34.0, 12.0, distFromShore) * smoothstep(3.0, 9.5, distFromShore) * setBreak2;',
  '  float outerTrail = smoothstep(0.34, 0.86, sin(outerPhase - 0.95)) * smoothstep(68.0, 34.0, distFromShore) * smoothstep(22.0, 36.0, distFromShore) * setBreak1 * 0.44;',
  '  float midTrail = smoothstep(0.28, 0.84, sin(midPhase - 0.90)) * smoothstep(34.0, 7.0, distFromShore) * smoothstep(2.0, 7.5, distFromShore) * setBreak2 * 0.58;',
  '  float innerPhase = distFromShore * 0.64 + uTime * 1.62 + warp * 0.85;',
  '  float innerCrest = smoothstep(0.64, 0.97, sin(innerPhase)) * smoothstep(14.0, 3.6, distFromShore) * smoothstep(0.4, 3.0, distFromShore) * (0.48 + 0.52 * setBreak1);',
  '  float innerTrail = smoothstep(0.30, 0.82, sin(innerPhase - 0.80)) * smoothstep(12.0, 2.2, distFromShore) * smoothstep(0.4, 2.4, distFromShore) * 0.46;',
  '  float swashPush = sin(uv.x * 0.09 + uTime * 0.78) * 2.1 + fbm(vec2(uv.x * 0.18, uTime * 0.25)) * 2.6 - 1.2;',
  '  float swashBand = smoothstep(5.8, 0.0, distFromShore + swashPush);',
  '  float swashLace = swashBand * smoothstep(0.28, 0.68, foamLace + (1.0 - distFromShore * 0.20) * 0.38);',
  '  float webLace = smoothstep(0.40, 0.76, laceFine * 0.65 + laceCoarse * 0.35);',
  '  float curlFoam = outerCrest * smoothstep(0.22, 0.64, foamLace + 0.18)',
  '                 + outerTrail * webLace',
  '                 + midCrest * smoothstep(0.20, 0.62, foamLace + 0.20)',
  '                 + midTrail * webLace',
  '                 + innerCrest * smoothstep(0.22, 0.64, foamLace + 0.18)',
  '                 + innerTrail * webLace;',
  '  // Subtle aerated turquoise-mint glow under breaking whitewater',
  '  col = mix(col, uShallowColor * vec3(1.18, 1.24, 1.20), clamp((midCrest + innerCrest + midTrail) * 0.42, 0.0, 0.55));',
  '  float foam = clamp(curlFoam * 0.95 + swashLace * 0.88, 0.0, 1.0);',
  '  vec3 foamTint = mix(vec3(0.95, 0.98, 1.0), uSunColor * 0.42 + vec3(0.60), 0.28);',
  '  col = mix(col, foamTint, foam * 0.86);',
  '  float horizonFade = smoothstep(95.0, 375.0, camDist);',
  '  vec3 marineMist = mix(uSkyHorizon, uSunColor, 0.10);',
  '  col = mix(col, marineMist, pow(horizonFade, 1.12) * 0.96);',
  '  float alpha = smoothstep(0.0, 3.6, distFromShore + 1.4);',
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
  'uniform float uPoolGlow;',
  'varying vec2 vUv;',
  'float causticWeb(vec2 p, float t) {',
  '  vec2 q = p + vec2(sin(p.y * 1.9 + t * 1.15) * 0.45, cos(p.x * 1.7 - t * 1.05) * 0.45);',
  '  float w1 = 1.0 - abs(sin(q.x * 2.3 + q.y * 1.4 + t * 1.35));',
  '  float w2 = 1.0 - abs(sin(q.x * 1.5 - q.y * 2.5 - t * 1.18));',
  '  float ridge = pow(clamp(w1 * w2, 0.0, 1.0), 3.15);',
  '  float filament = pow(clamp(max(w1, w2), 0.0, 1.0), 6.8) * 0.54;',
  '  return ridge * 1.28 + filament;',
  '}',
  'void main() {',
  '  vec2 p1 = vUv * vec2(15.0, 5.8);',
  '  vec2 p2 = vUv * vec2(23.0, 9.2) + vec2(2.7, 1.9);',
  '  float c = causticWeb(p1, uTime) * 0.78 + causticWeb(p2, -uTime * 0.82) * 0.48;',
  '  vec2 g = abs(fract(vUv * vec2(44.0, 16.0) - 0.5) - 0.5);',
  '  float grout = smoothstep(0.025, 0.070, min(g.x, g.y));',
  '  float edgeShade = smoothstep(0.0, 0.14, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));',
  '  // Deeper emerald-aqua optical depth absorption toward the oceanfront negative-edge weir (vUv.y -> 0)',
  '  float weirDepth = smoothstep(0.88, 0.06, vUv.y);',
  '  vec3 shallowTile = mix(vec3(0.03, 0.40, 0.48), vec3(0.10, 0.72, 0.78), grout);',
  '  vec3 deepTile = mix(vec3(0.01, 0.24, 0.34), vec3(0.03, 0.48, 0.58), grout);',
  '  vec3 tileCol = mix(shallowTile, deepTile, weirDepth * 0.72);',
  '  tileCol *= 0.94;',
  '  vec3 causticTint = vec3(0.52, 0.94, 0.96) + uSunColor * 0.42;',
  '  vec3 col = tileCol * mix(1.0, 0.72, uPoolGlow) + causticTint * c * mix(1.34, 1.58, uPoolGlow);',
  '  float lamp1 = exp(-length((vUv - vec2(0.28, 0.52)) * vec2(3.8, 2.2)) * 2.1);',
  '  float lamp2 = exp(-length((vUv - vec2(0.72, 0.52)) * vec2(3.8, 2.2)) * 2.1);',
  '  col += vec3(0.14, 0.88, 0.96) * (lamp1 + lamp2) * uPoolGlow * 0.72;',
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
  'uniform float uPoolGlow;',
  'uniform float uSunsetFactor;',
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
  '  float weirDepth = smoothstep(0.85, 0.05, vUv.y);',
  '  vec3 shallowAqua = mix(vec3(0.06, 0.74, 0.80), vec3(0.04, 0.60, 0.74), uPoolGlow);',
  '  vec3 deepEmerald = mix(vec3(0.02, 0.44, 0.54), vec3(0.02, 0.36, 0.52), uPoolGlow);',
  '  vec3 turquoise = mix(shallowAqua, deepEmerald, weirDepth * 0.68);',
  '  vec3 col = mix(turquoise, skyRefl, clamp(fresnel * mix(0.68, 0.52, uPoolGlow), 0.0, 0.78));',
  '  col += vec3(0.09, 0.84, 0.94) * uPoolGlow * (0.34 + 0.14 * sin(vUv.x * 18.0 + uTime * 1.4));',
  '  vec3 H = normalize(L + V);',
  '  float poolGlint = 0.55 + 0.45 * sin(vWorldPos.x * 11.0 + uTime * 3.1) * cos(vWorldPos.z * 13.0 - uTime * 2.6);',
  '  float spec = pow(max(dot(N, H), 0.0), 190.0) * 2.35 + pow(max(dot(N, H), 0.0), 38.0) * mix(0.24, 0.52, uSunsetFactor);',
  '  float sunsetShimmer = pow(max(dot(R, L), 0.0), 26.0) * (0.65 + 0.65 * poolGlint) * uSunsetFactor;',
  '  col += uSunColor * (spec + sunsetShimmer * 0.85);',
  '  // Gleaming spillover highlight along oceanfront negative-edge weir',
  '  float weirEdge = smoothstep(0.09, 0.0, vUv.y);',
  '  col += vec3(0.45, 0.94, 1.0) * weirEdge * (0.30 + uPoolGlow * 0.48 + 0.14 * sin(vUv.x * 48.0 + uTime * 3.5));',
  '  gl_FragColor = vec4(col, 0.36 + fresnel * 0.36 + weirEdge * 0.20);',
  '}',
].join('\n');

const WEIR_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uSkyHorizon;',
  'uniform vec3 uSunColor;',
  'uniform float uPoolGlow;',
  'varying vec2 vUv;',
  'void main() {',
  '  float streak1 = sin(vUv.x * 72.0 + sin(vUv.y * 8.0 + uTime * 4.5)) * 0.5 + 0.5;',
  '  float streak2 = sin(vUv.x * 130.0 - uTime * 1.4 + vUv.y * 24.0 + uTime * 6.2) * 0.5 + 0.5;',
  '  float flow = streak1 * 0.55 + streak2 * 0.45;',
  '  float topGleam = smoothstep(0.84, 1.0, vUv.y);',
  '  float baseFoam = smoothstep(0.18, 0.0, vUv.y) * (0.55 + 0.45 * streak2);',
  '  vec3 col = mix(vec3(0.14, 0.68, 0.76), uSkyHorizon, 0.36);',
  '  col += uSunColor * (flow * 0.22 + topGleam * 0.55);',
  '  col += vec3(0.14, 0.88, 0.98) * uPoolGlow * (0.34 + topGleam * 0.58 + flow * 0.24);',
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
  '  if (tex.a < 0.012) discard;',
  '  vec3 dirToCloud = normalize(vWorldPos);',
  '  float sunAlign = pow(max(dot(dirToCloud, normalize(uSunDir)), 0.0), 2.6);',
  '  float topGrad = smoothstep(0.20, 0.80, vUv.y);',
  '  float underBounce = smoothstep(0.45, 0.16, vUv.y) * 0.22;',
  '  vec3 warmUnderside = mix(uShadowColor, uRimColor * vec3(0.88, 0.93, 0.96), underBounce);',
  '  vec3 baseCol = mix(warmUnderside, uLitColor, clamp(tex.r * 0.58 + topGrad * 0.62, 0.0, 1.0));',
  '  float edgeRim = smoothstep(0.68, 0.10, tex.a) * (0.42 + 0.58 * sunAlign);',
  '  vec3 col = mix(baseCol, uRimColor, clamp(edgeRim * 0.82 + sunAlign * 0.42 * topGrad, 0.0, 0.95));',
  '  float horizFade = smoothstep(0.01, 0.11, dirToCloud.y);',
  '  gl_FragColor = vec4(col, tex.a * uOpacity * (0.35 + 0.65 * horizFade));',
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
    uSunsetFactor: { value: 0.0 },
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
      'uniform float uSunsetFactor;',
      'varying vec3 vDir;',
      'float sHash(vec2 p) {',
      '  p = fract(p * vec2(127.1, 311.7));',
      '  p += dot(p, p + 34.23);',
      '  return fract(p.x * p.y);',
      '}',
      'float sNoise(vec2 p) {',
      '  vec2 i = floor(p); vec2 f = fract(p);',
      '  vec2 u = f * f * (3.0 - 2.0 * f);',
      '  return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), u.x),',
      '             mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), u.x), u.y);',
      '}',
      'float sFbm(vec2 p) {',
      '  float v = sNoise(p) * 0.55;',
      '  v += sNoise(p * 2.18 + vec2(13.1, -7.4)) * 0.28;',
      '  v += sNoise(p * 4.52 + vec2(-9.2, 19.6)) * 0.17;',
      '  return v;',
      '}',
      'void main() {',
      '  vec3 d = normalize(vDir);',
      '  float h = clamp(d.y, 0.0, 1.0);',
      '  vec3 col = mix(uHorizon, uZenith, pow(h, 0.50));',
      '  // High-altitude Hawaiian trade-wind cirrus wisps & distant marine cumulus veil',
      '  if (d.y > 0.01) {',
      '    vec2 skyUv = d.xz / (d.y + 0.22);',
      '    float cirrus = sFbm(skyUv * vec2(1.35, 2.6) + vec2(2.4, -1.1));',
      '    float wispMask = smoothstep(0.54, 0.84, cirrus) * smoothstep(0.02, 0.18, d.y) * (1.0 - smoothstep(0.52, 0.92, d.y));',
      '    vec3 cirrusCol = mix(vec3(0.98, 0.98, 1.0), uSunCol, 0.26);',
      '    col = mix(col, cirrusCol, wispMask * 0.34);',
      '  }',
      '  float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);',
      '  // Round 30: Golden-hour coral-amber horizon band & soft indigo-violet zenith transition (0 at midday)',
      '  if (uSunsetFactor > 0.001) {',
      '    vec3 roseMid = vec3(0.76, 0.42, 0.52);',
      '    vec3 indigoTop = vec3(0.10, 0.13, 0.36);',
      '    vec3 coralBand = vec3(1.00, 0.52, 0.26);',
      '    float midBand = smoothstep(0.05, 0.24, h) * (1.0 - smoothstep(0.26, 0.62, h));',
      '    float topBand = smoothstep(0.28, 0.85, h);',
      '    float lowCoral = pow(1.0 - h, 5.2) * (0.38 + 0.62 * pow(sunAmt, 1.8));',
      '    col = mix(col, roseMid, midBand * uSunsetFactor * 0.36);',
      '    col = mix(col, indigoTop, topBand * uSunsetFactor * 0.32);',
      '    col = mix(col, coralBand, lowCoral * uSunsetFactor * 0.52);',
      '  }',
      '  // Warm coastal marine-layer atmospheric horizon glow',
      '  float mist = exp(-abs(d.y) * 11.5) * mix(0.30, 0.42, uSunsetFactor);',
      '  col = mix(col, mix(uHorizon, uSunCol, mix(0.16, 0.42, uSunsetFactor)), mist);',
      '  if (d.y < 0.0) col = mix(uHorizon, uGround, clamp(-d.y * 3.0, 0.0, 1.0));',
      '  col += uSunCol * pow(sunAmt, 6.0) * mix(0.24, 0.46, uSunsetFactor);',
      '  col += uSunCol * pow(sunAmt, 38.0) * mix(0.38, 0.62, uSunsetFactor);',
      '  col += uSunCol * smoothstep(0.9985, 0.9997, sunAmt) * mix(2.6, 3.4, uSunsetFactor);',
      '  gl_FragColor = vec4(col, 1.0);',
      '}',
    ].join('\n'),
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(960, 36, 22), skyMat);
  scene.add(sky);

  // Round 36: Subtle high-twilight tropical starfield dome (0 opacity in Midday/Golden Hour, softly emerges in Blue Hour)
  const starCount = 340;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = ((i * 137.508) % 360) * (Math.PI / 180);
    const u = Math.abs(Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
    const phi = Math.acos(0.16 + 0.82 * u);
    const r = 560;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 48;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xdbe9ff,
    size: 2.2,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false,
  });
  const starField = new THREE.Points(starGeo, starMat);
  starField.visible = false;
  scene.add(starField);

  const sunVec = new THREE.Vector3();
  let envRT: THREE.WebGLRenderTarget | null = null;

  const sunLight = new THREE.DirectionalLight(0xfff8ea, 3.1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 120;
  sunLight.shadow.camera.left = -27;
  sunLight.shadow.camera.right = 27;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -22;
  sunLight.shadow.bias = -0.00025;
  sunLight.shadow.normalBias = 0.022;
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
  // Warm indirect architectural bounce lights (cedar ceiling & travertine floor radiosity fill at midday, easing at twilight)
  const bounceLights: { light: THREE.PointLight; baseIntensity: number }[] = [];
  const addBounceLight = (x: number, y: number, z: number, color: number, baseIntensity: number, dist: number) => {
    const pt = new THREE.PointLight(color, baseIntensity, dist, 1.6);
    pt.position.set(x, y, z);
    scene.add(pt);
    bounceLights.push({ light: pt, baseIntensity });
  };
  addBounceLight(3.2, LEVELS.MAIN + 1.35, -1.6, 0xffd59c, 2.5, 11);
  addBounceLight(9.8, LEVELS.MAIN + 1.55, 1.2, 0xffcf8e, 2.6, 12);
  addBounceLight(1.6, LEVELS.MAIN + 1.8, 2.6, 0xffd699, 2.3, 11);
  addBounceLight(16.4, LEVELS.UPPER + 2.38, 2.8, 0xffe0b5, 1.8, 9);

  // Dedicated 2700K architectural accent light pools (subtle at midday, warm inviting pools at Golden Hour & Twilight)
  const archLights: { light: THREE.PointLight; baseIntensity: number }[] = [];
  const addArchLight = (x: number, y: number, z: number, color: number, baseIntensity: number, dist: number) => {
    const pt = new THREE.PointLight(color, baseIntensity, dist, 1.7);
    pt.position.set(x, y, z);
    scene.add(pt);
    archLights.push({ light: pt, baseIntensity });
  };
  // A007/A008 Y-stair handrail LED & mezzanine fascia wash
  addArchLight(2.1, LEVELS.MAIN + 1.55, 2.85, 0xffc980, 3.8, 8.5);
  addArchLight(5.1, LEVELS.UPPER - 0.35, 4.1, 0xffc575, 4.2, 9.0);
  // Kitchen 18 backlit ceiling coffer glow, dual island 2700K toe-kick floor wash, under-cabinet task pools & coral column-top cove pools
  addArchLight(11.1, LEVELS.MAIN + 2.55, 2.4, 0xffca7a, 5.0, 10.0);
  addArchLight(9.85, LEVELS.MAIN + 0.14, 0.72, 0xffc26c, 2.4, 5.5);
  addArchLight(11.65, LEVELS.MAIN + 0.14, 2.62, 0xffc26c, 2.2, 5.5);
  // Round 25: Warm 2700K under-cabinet LED task lights washing Kitchen 18 honed quartzite counter & aqua sea-glass backsplash
  addArchLight(10.55, LEVELS.MAIN + 1.68, 5.64, 0xffca76, 4.8, 4.8);
  addArchLight(13.85, LEVELS.MAIN + 1.68, 5.64, 0xffca76, 4.8, 4.8);
  addArchLight(6.1, LEVELS.MAIN + 2.75, 0.0, 0xffc672, 3.2, 7.5);
  addArchLight(12.2, LEVELS.MAIN + 2.75, 0.0, 0xffc672, 3.2, 7.5);
  // Primary Bedroom 33 bedside reading glow & Upper Study 32 warm brass desk lamp wash
  addArchLight(12.60, LEVELS.UPPER + 1.38, -0.82, 0xffc676, 3.6, 8.5);
  addArchLight(8.15, LEVELS.UPPER + 1.25, -3.35, 0xffc878, 3.2, 7.5);
  // Round 31: Guest Wing Suites 14, 15, 16 & Hall 17 warm 2700K bedside/sconce accent pools (wired into smooth twilight ramp)
  addArchLight(-10.75, LEVELS.GUEST + 1.38, 0.12, 0xffc676, 3.2, 7.5);
  addArchLight(-7.05, LEVELS.GUEST + 1.38, 0.12, 0xffc676, 3.2, 7.5);
  addArchLight(-18.20, LEVELS.GUEST + 1.42, -0.15, 0xffc676, 3.4, 8.5);
  addArchLight(-7.80, LEVELS.GUEST + 1.95, 3.32, 0xffc878, 2.4, 8.5);
  // Outdoor Beach Rinse Shower & Ground Surf Alcove subtle 2700K twilight accents
  addArchLight(19.45, LEVELS.MAIN + 1.95, -14.85, 0xffc87a, 2.2, 6.0);
  addArchLight(-7.60, 1.85, -0.78, 0xffc676, 2.4, 6.5);
  // Round 32: Library 21 integrated shelf-lighting & reading lamp, Entry Foyer console lamp, Family Bay & Summer Kitchen 2700K twilight accents
  addArchLight(16.95, LEVELS.MAIN + 1.75, 2.95, 0xffc878, 3.2, 7.5);
  addArchLight(4.53, LEVELS.MAIN + 1.42, 5.45, 0xffc878, 2.8, 6.5);
  addArchLight(15.20, LEVELS.MAIN + 2.55, -3.10, 0xffc97e, 2.8, 7.5);
  addArchLight(16.85, LEVELS.MAIN + 1.85, -6.95, 0xffc878, 2.6, 6.0);
  // Primary Bath 31 floating curly-koa vanity under-glow & softly elevated ceiling vanity wash (avoids direct mirror glare)
  addArchLight(16.95, LEVELS.UPPER + 0.10, 5.42, 0xffc472, 3.4, 5.5);
  addArchLight(16.95, LEVELS.UPPER + 2.42, 4.15, 0xffd59c, 2.8, 7.5);
  // Cedar lanai soffit recessed downlight pools
  addArchLight(3.0, LEVELS.MAIN + 2.85, -8.8, 0xffcb80, 4.4, 10.5);
  addArchLight(9.2, LEVELS.MAIN + 2.85, -8.8, 0xffcb80, 4.4, 10.5);
  addArchLight(15.2, LEVELS.MAIN + 2.85, -8.8, 0xffcb80, 4.2, 10.5);
  // Arrival garden stair, moss-rock cascade & exterior up/down sconce warm pools (dynamic Midday/Golden/Twilight)
  addArchLight(0.0, 1.85, 10.4, 0xffca7c, 4.8, 11.0);
  addArchLight(-17.98, 2.05, 6.45, 0xffc676, 3.2, 7.5);
  addArchLight(-14.32, 2.05, 6.45, 0xffc676, 3.2, 7.5);
  addArchLight(0.85, LEVELS.MAIN + 2.05, 6.65, 0xffc97a, 3.4, 8.0);
  addArchLight(6.10, LEVELS.MAIN + 2.05, -9.85, 0xffca7e, 3.0, 7.5);
  // Right-side stepping-stone forecourt bollard warm pools (balanced across full arrival court at Twilight)
  addArchLight(-2.2, 0.72, 14.5, 0xffc06a, 2.8, 7.5);
  addArchLight(1.8, 0.72, 15.2, 0xffc06a, 2.6, 7.5);

  // Low-glare weathered dark-bronze architectural landscape uplight canisters tucked at monkeypod trunk & moss-rock entry walls
  const uplightCanMat = new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.46, metalness: 0.74 });
  const uplightLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: new THREE.Color(0xffbd66),
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const addLandscapeUplight = (
    ux: number,
    uz: number,
    aimX: number,
    aimY: number,
    aimZ: number,
    poolIntensity: number,
    poolDist: number
  ) => {
    const ug = new THREE.Group();
    ug.position.set(ux, 0.0, uz);
    // Ground stake & swivel knuckle
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.010, 0.10, 8), uplightCanMat);
    stake.position.y = 0.05;
    ug.add(stake);
    // Swivelled low-glare bronze optical canister w/ angled anti-glare visor hood
    const headPivot = new THREE.Group();
    headPivot.position.y = 0.11;
    headPivot.lookAt(aimX, aimY, aimZ);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.13, 12).rotateX(Math.PI / 2), uplightCanMat);
    body.castShadow = true;
    headPivot.add(body);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.038, 0.06, 12, 1, true, -Math.PI * 0.6, Math.PI * 1.2).rotateX(Math.PI / 2), uplightCanMat);
    visor.position.z = 0.075;
    headPivot.add(visor);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 12).rotateX(Math.PI / 2), uplightLensMat);
    lens.position.z = 0.064;
    headPivot.add(lens);
    ug.add(headPivot);
    scene.add(ug);
    // Subtle warm 2700K upward graze pool wired into dynamic time-of-day archLights
    addArchLight(
      ux + (aimX - ux) * 0.35,
      Math.min(aimY * 0.65, 2.4),
      uz + (aimZ - uz) * 0.35,
      0xffc270,
      poolIntensity,
      poolDist
    );
  };
  // Pair of monkeypod trunk & bough uplights (grazing gnarled trunk & lower umbrella limbs)
  addLandscapeUplight(10.25, 14.35, 10.6, 3.6, 14.4, 3.6, 9.5);
  addLandscapeUplight(11.85, 15.25, 10.8, 3.8, 14.5, 3.4, 9.5);
  // 3 Moss-rock entry retaining-wall & bronze plaque low-glare graze uplights
  addLandscapeUplight(-6.15, 11.62, -6.15, 0.95, 11.2, 1.5, 5.5);
  addLandscapeUplight(1.85, 11.62, 1.85, 1.25, 11.1, 1.5, 5.5);
  addLandscapeUplight(5.85, 11.62, 5.85, 1.25, 11.1, 1.5, 5.5);
  // Luminous turquoise underwater infinity-pool accent lights at Golden Hour & Twilight
  addArchLight(-3.8, LEVELS.MAIN - 0.35, -13.2, 0x2de6f2, 3.6, 11.0);
  addArchLight(1.4, LEVELS.MAIN - 0.35, -13.2, 0x2de6f2, 3.6, 11.0);
  // Warm 2700K coastal path lantern pools flanking Velzyland Beach Stair top landing
  addArchLight(16.86, LEVELS.MAIN + 0.55, -15.62, 0xffc472, 2.8, 6.5);
  addArchLight(19.34, LEVELS.MAIN + 0.55, -15.62, 0xffc472, 2.8, 6.5);

  // East Perimeter Hawaiian Moss-Rock & Honed Coral-Stone Garden Wall + Layered Tropical Privacy Foliage
  // Frames the open Living/Dining/Spiral-Stair view (03-living-kitchen.png) & screens the adjacent east parcel cleanly
  {
    const eastWallGroup = new THREE.Group();
    const wLen = 19.0;
    const wH = 1.35;
    const wBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, wH, wLen), mats.mossRock);
    wBody.position.set(23.6, wH / 2 - 0.06, -2.0);
    wBody.castShadow = true;
    wBody.receiveShadow = true;
    eastWallGroup.add(wBody);

    const wCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, wLen + 0.12), mats.coralStone);
    wCap.position.set(23.6, wH - 0.015, -2.0);
    wCap.castShadow = true;
    wCap.receiveShadow = true;
    eastWallGroup.add(wCap);

    for (const pz of [-11.3, -5.0, 1.3, 7.3]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.62, wH + 0.24, 0.62), mats.coralStone);
      pil.position.set(23.6, (wH + 0.24) / 2 - 0.06, pz);
      pil.castShadow = true;
      pil.receiveShadow = true;
      eastWallGroup.add(pil);
    }

    const hedgeDark = new THREE.MeshStandardMaterial({ color: 0x265924, roughness: 0.70 });
    const hedgeMid = new THREE.MeshStandardMaterial({ color: 0x35742c, roughness: 0.64 });
    const hedgeBright = new THREE.MeshStandardMaterial({ color: 0x488c34, roughness: 0.60 });
    const gingerRed = new THREE.MeshStandardMaterial({ color: 0xd93822, roughness: 0.44 });
    const tiBurgundy = new THREE.MeshStandardMaterial({ color: 0x6c2432, roughness: 0.52 });

    // Organic multi-blade tropical privacy foliage: slender Areca bamboo-palm canes, arching pinnate/lance leaves, Heliconia & Ti plants (zero spheres!)
    const caneMat = new THREE.MeshStandardMaterial({ color: 0x5d7a3c, roughness: 0.72 });
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.quadraticCurveTo(0.16, 0.45, 0.11, 1.05);
    bladeShape.quadraticCurveTo(0, 1.38, -0.11, 1.05);
    bladeShape.quadraticCurveTo(-0.16, 0.45, 0, 0);
    const bladeGeo = new THREE.ShapeGeometry(bladeShape, 7);
    // Gentle natural arch along each tropical leaf blade
    const bPos = bladeGeo.attributes.position;
    for (let vi = 0; vi < bPos.count; vi++) {
      const ly = bPos.getY(vi);
      bPos.setZ(vi, -ly * ly * 0.24);
    }
    bladeGeo.computeVertexNormals();

    for (let i = 0; i < 20; i++) {
      const tz = -10.8 + i * 0.94;
      const tx = 22.85 + Math.sin(i * 1.9) * 0.28;
      const clump = new THREE.Group();
      clump.position.set(tx, 0.0, tz);

      // 3 slender Areca / bamboo-palm canes rising to 2.6..4.4 m with arching crown sprays
      const caneCount = i % 2 === 0 ? 3 : 2;
      for (let c = 0; c < caneCount; c++) {
        const cH = 2.4 + ((i * 5 + c * 3) % 5) * 0.42;
        const ox = (c - 1) * 0.22;
        const oz = ((c % 2) - 0.5) * 0.24;
        const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, cH, 6), caneMat);
        cane.position.set(ox, cH / 2, oz);
        cane.rotation.z = (c - 1) * 0.07;
        cane.rotation.x = ((i + c) % 3 - 1) * 0.05;
        clump.add(cane);

        // Arching tropical leaf spray at top & mid-cane
        for (let b = 0; b < 7; b++) {
          const leaf = new THREE.Mesh(bladeGeo, b % 3 === 0 ? hedgeDark : b % 3 === 1 ? hedgeMid : hedgeBright);
          leaf.material.side = THREE.DoubleSide;
          const sc = 0.72 + ((i + b) % 4) * 0.16;
          leaf.scale.set(sc, sc * 1.05, sc);
          leaf.position.set(ox, cH * (b < 4 ? 0.92 : 0.62), oz);
          leaf.rotation.y = (b / 7) * Math.PI * 2 + i * 0.65;
          leaf.rotation.x = 0.45 + (b % 3) * 0.22;
          leaf.castShadow = true;
          clump.add(leaf);
        }
      }

      // Lush lower Heliconia, Ti & fern understory rising above the 1.35 m moss-rock wall
      for (let u = 0; u < 6; u++) {
        const uLeaf = new THREE.Mesh(bladeGeo, u % 4 === 0 ? tiBurgundy : u % 2 === 0 ? hedgeDark : hedgeMid);
        uLeaf.material.side = THREE.DoubleSide;
        const usc = 0.58 + ((i + u) % 3) * 0.18;
        uLeaf.scale.set(usc * 1.15, usc, usc);
        uLeaf.position.set(-0.28 + (u % 3) * 0.18, 0.95 + (u % 2) * 0.25, ((u % 3) - 1) * 0.22);
        uLeaf.rotation.y = (u / 6) * Math.PI * 2 + i * 0.4;
        uLeaf.rotation.x = 0.52 + (u % 3) * 0.16;
        clump.add(uLeaf);
      }

      if (i % 3 === 1) {
        const bract = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 6), gingerRed);
        bract.position.set(-0.34, 1.85 + (i % 2) * 0.35, 0.08);
        bract.rotation.z = 0.12;
        clump.add(bract);
      }

      eastWallGroup.add(clump);
    }

    scene.add(eastWallGroup);
  }

  const fog = new THREE.FogExp2(0xcfe8f5, 0.0018);
  scene.fog = fog;

  // Rich Textured North Shore Hawaiian Tropical Grass Lawn (PBR map + normal + roughness)
  const lawnGeo = new THREE.PlaneGeometry(580, 185);
  lawnGeo.rotateX(-Math.PI / 2);
  const lawn = new THREE.Mesh(lawnGeo, mats.tropicalLawn);
  lawn.position.set(0, -0.06, 84);
  lawn.receiveShadow = true;
  scene.add(lawn);

  // Napo'onala Place coral-gravel motor court leading to the 3 inland D1 garage doors
  const courtGeo = new THREE.PlaneGeometry(20.4, 24);
  courtGeo.rotateX(-Math.PI / 2);
  const court = new THREE.Mesh(courtGeo, mats.motorCourt);
  court.position.set(-21.8, 0.008, 18.5);
  court.receiveShadow = true;
  scene.add(court);

  // Organic cut-basalt & sandstone stepping-stone forecourt leading to the Garden Stair (entry4.jpg & A003)
  // Softly alpha-feathered along the south (z = 21.5) & east (x = 5.8) borders so it blends organically into the zoysia lawn
  const driveGeo = new THREE.PlaneGeometry(18, 14);
  driveGeo.rotateX(-Math.PI / 2);
  const driveAlphaC = document.createElement('canvas');
  driveAlphaC.width = 256;
  driveAlphaC.height = 256;
  const daCtx = driveAlphaC.getContext('2d')!;
  const daImg = daCtx.createImageData(256, 256);
  for (let py = 0; py < 256; py++) {
    const v = py / 255; // 0 = north (-Z, z=7.5), 1 = south (+Z, z=21.5)
    for (let px = 0; px < 256; px++) {
      const u = px / 255; // 0 = west (-X, x=-12.2), 1 = east (+X, x=+5.8)
      const southWave = 0.80 + Math.sin(u * 22.0) * 0.035 + Math.cos(u * 11.0 + 1.2) * 0.028;
      const eastWave = 0.85 + Math.sin(v * 18.0 + 0.6) * 0.030 + Math.cos(v * 9.0) * 0.025;
      const aSouth = v <= southWave ? 1 : Math.max(0, 1 - (v - southWave) / 0.14);
      const aEast = u <= eastWave ? 1 : Math.max(0, 1 - (u - eastWave) / 0.12);
      const a = Math.round(Math.min(aSouth, aEast) * 255);
      const idx = (py * 256 + px) * 4;
      daImg.data[idx] = a;
      daImg.data[idx + 1] = a;
      daImg.data[idx + 2] = a;
      daImg.data[idx + 3] = 255;
    }
  }
  daCtx.putImageData(daImg, 0, 0);
  const driveAlphaTex = new THREE.CanvasTexture(driveAlphaC);
  const driveMat = mats.steppingDrive.clone();
  driveMat.alphaMap = driveAlphaTex;
  driveMat.transparent = true;
  driveMat.depthWrite = false;
  const drive = new THREE.Mesh(driveGeo, driveMat);
  drive.position.set(-3.2, 0.018, 14.5);
  drive.receiveShadow = true;
  scene.add(drive);

  // Subtle instanced olive-emerald zoysia grass tufts peeking organically between the honed sandstone forecourt slabs
  {
    const tuftGeos: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + 0.25;
      const blade = new THREE.PlaneGeometry(0.032, 0.068, 1, 2);
      const bp = blade.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const t = (bp.getY(i) + 0.034) / 0.068; // 0 at root, 1 at tip
        bp.setX(i, bp.getX(i) * (1.0 - t * 0.78));
        bp.setY(i, t * 0.068);
        bp.setZ(i, t * t * 0.026);
      }
      blade.rotateX(0.18 + (b % 2) * 0.14);
      blade.rotateY(ang);
      blade.computeVertexNormals();
      tuftGeos.push(blade);
    }
    // Merge the 5 blades into one lightweight tuft BufferGeometry
    const posArr: number[] = [];
    const normArr: number[] = [];
    const idxArr: number[] = [];
    let vOff = 0;
    for (const bg of tuftGeos) {
      const p = bg.attributes.position;
      const n = bg.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        posArr.push(p.getX(i), p.getY(i), p.getZ(i));
        normArr.push(n.getX(i), n.getY(i), n.getZ(i));
      }
      const idx = bg.index;
      if (idx) {
        for (let i = 0; i < idx.count; i++) idxArr.push(idx.getX(i) + vOff);
      }
      vOff += p.count;
      bg.dispose();
    }
    const tuftGeo = new THREE.BufferGeometry();
    tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    tuftGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
    tuftGeo.setIndex(idxArr);

    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    // Place tufts along the forecourt's recurring zoysia grass-joint ribbons (matching 2.5 x 2.0 texture tiling over 18 x 14 m)
    const tuftCoords: [number, number, number, number][] = [];
    const tileW = 18.0 / 2.5; // 7.2 m
    const tileH = 14.0 / 2.0; // 7.0 m
    // Approximate grass-joint U/V corridors between the organic slabs in createSteppingStonePBR
    const jointUVs: [number, number][] = [
      [0.03, 0.20], [0.27, 0.19], [0.56, 0.20], [0.85, 0.19],
      [0.21, 0.39], [0.46, 0.39], [0.75, 0.39], [0.96, 0.39],
      [0.05, 0.59], [0.33, 0.59], [0.63, 0.58], [0.88, 0.59],
      [0.25, 0.78], [0.53, 0.78], [0.81, 0.78], [0.97, 0.79],
      [0.04, 0.96], [0.32, 0.96], [0.62, 0.96], [0.90, 0.97],
      [0.26, 0.10], [0.57, 0.10], [0.85, 0.10],
      [0.20, 0.29], [0.47, 0.29], [0.76, 0.30],
      [0.33, 0.49], [0.63, 0.49], [0.91, 0.49],
      [0.25, 0.69], [0.53, 0.68], [0.82, 0.69],
      [0.32, 0.88], [0.62, 0.88], [0.90, 0.88],
    ];
    let seedT = 4173;
    const randT = () => {
      seedT = (seedT * 1664525 + 1013904223) >>> 0;
      return seedT / 4294967296;
    };
    for (let tx = 0; tx < 3; tx++) {
      for (let tz = 0; tz < 2; tz++) {
        for (const [ju, jv] of jointUVs) {
          const wx = -12.2 + (tx + ju) * tileW + (randT() - 0.5) * 0.26;
          const wz = 7.5 + (tz + jv) * tileH + (randT() - 0.5) * 0.26;
          // Stay cleanly inside the visible stepping-stone forecourt & clear of Garden Stair / cascade / retaining walls
          if (wx < -10.8 || wx > 5.4 || wz < 11.7 || wz > 20.9) continue;
          if (wx > -4.45 && wx < 0.80 && wz < 19.25) continue; // Permit A003 10-riser stair, +17.5' bridge, basalt stream & 4 cut basalt walk stones
          tuftCoords.push([wx, wz, 0.78 + randT() * 0.62, randT() * Math.PI * 2]);
          // Pair a second smaller sister tuft nearby for organic grass-ribbon clustering
          if (randT() > 0.35) {
            const wx2 = wx + (randT() - 0.5) * 0.32;
            const wz2 = wz + (randT() - 0.5) * 0.32;
            if (wx2 >= -10.8 && wx2 <= 5.4 && wz2 >= 11.7 && wz2 <= 20.9) {
              tuftCoords.push([wx2, wz2, 0.62 + randT() * 0.45, randT() * Math.PI * 2]);
            }
          }
        }
      }
    }
    const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCoords.length);
    const dummy = new THREE.Object3D();
    const tCol = new THREE.Color();
    for (let i = 0; i < tuftCoords.length; i++) {
      const [wx, wz, sc, rot] = tuftCoords[i];
      dummy.position.set(wx, 0.017, wz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(i, dummy.matrix);
      tCol.setHSL(0.245 + (randT() - 0.5) * 0.035, 0.48 + randT() * 0.14, 0.22 + randT() * 0.09);
      tuftInst.setColorAt(i, tCol);
    }
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    tuftInst.receiveShadow = true;
    scene.add(tuftInst);
  }

  // Round 18: Feather the south-east border of the stepping-stone forecourt (z = 21.5 & x = 5.8) naturally into the zoysia lawn
  // with staggered organic honed Oahu sandstone transition pads & low dark-emerald mondo-grass / coastal sedge border tufts
  {
    const featherToneMats = [
      new THREE.MeshStandardMaterial({
        map: mats.coralStone.map,
        normalMap: mats.coralStone.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        color: 0xd9cdb8,
        roughness: 0.82,
      }),
      new THREE.MeshStandardMaterial({
        map: mats.coralStone.map,
        normalMap: mats.coralStone.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        color: 0xcec0a8,
        roughness: 0.84,
      }),
      new THREE.MeshStandardMaterial({
        map: mats.coralStone.map,
        normalMap: mats.coralStone.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        color: 0xc2b399,
        roughness: 0.86,
      }),
    ];

    // Organic beveled 9-sided Oahu sandstone stepping-pad geometry
    const padGeo = new THREE.CylinderGeometry(0.56, 0.62, 0.096, 9);
    const padPos = padGeo.attributes.position;
    for (let i = 0; i < padPos.count; i++) {
      const vx = padPos.getX(i);
      const vz = padPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const warp = 1.0 + Math.sin(ang * 3 + 0.5) * 0.11 + Math.cos(ang * 2 - 0.8) * 0.09;
      padPos.setX(i, vx * warp);
      padPos.setZ(i, vz * warp);
    }
    padGeo.computeVertexNormals();

    // Staggered sandstone transition pads stepping out along the south (z ~ 21.5) & east (x ~ 5.8) forecourt edges
    const featherPads: [number, number, number, number, number][] = [
      // South border (x = -10.6 -> +6.2, bridging the feathered z = 19.6..21.5 transition & stepping out into zoysia)
      [-10.2, 19.95, 1.15, 0.88, 0.18],
      [-9.0, 20.45, 0.98, 0.78, -0.35],
      [-7.7, 19.85, 1.18, 0.90, 0.42],
      [-6.4, 20.65, 1.02, 0.82, -0.18],
      [-5.1, 20.05, 1.14, 0.88, 0.28],
      [-3.8, 20.92, 0.94, 0.76, -0.52],
      [-2.5, 19.95, 1.20, 0.92, 0.12],
      [-1.2, 20.78, 1.04, 0.84, -0.25],
      [0.1, 20.15, 1.12, 0.86, 0.36],
      [1.4, 21.05, 0.94, 0.78, -0.44],
      [2.6, 20.05, 1.16, 0.90, 0.22],
      [3.9, 20.85, 0.98, 0.80, -0.16],
      [5.1, 20.20, 1.10, 0.86, 0.48],
      [6.0, 20.95, 0.88, 0.72, -0.32],
      [-9.6, 21.55, 0.82, 0.66, 0.28],
      [-7.1, 21.68, 0.86, 0.70, -0.24],
      [-4.4, 21.75, 0.80, 0.64, 0.38],
      [-1.8, 21.82, 0.84, 0.68, -0.32],
      [0.8, 21.85, 0.82, 0.66, 0.22],
      [3.4, 21.72, 0.84, 0.68, -0.40],
      // Secondary outer-step stones feathering further into the zoysia turf
      [-8.3, 22.65, 0.68, 0.56, 0.62],
      [-5.6, 22.88, 0.64, 0.52, -0.40],
      [-2.9, 22.92, 0.72, 0.58, 0.30],
      [-0.4, 23.02, 0.66, 0.54, -0.55],
      [2.1, 22.96, 0.70, 0.56, 0.18],
      [4.5, 22.85, 0.62, 0.50, -0.28],
      // East border (z = 11.4 -> 21.2, straddling x = 5.8 and stepping out to x = 7.4)
      [5.85, 11.6, 1.05, 0.84, 0.24],
      [6.35, 12.7, 0.90, 0.74, -0.38],
      [5.90, 13.8, 1.12, 0.88, 0.15],
      [6.55, 14.9, 0.86, 0.72, -0.48],
      [5.88, 16.0, 1.08, 0.86, 0.34],
      [6.48, 17.1, 0.92, 0.76, -0.22],
      [5.92, 18.2, 1.10, 0.85, 0.46],
      [6.58, 19.3, 0.88, 0.74, -0.30],
      [5.96, 20.4, 1.04, 0.82, 0.18],
      [7.05, 13.5, 0.64, 0.52, 0.52],
      [7.18, 15.8, 0.68, 0.56, -0.35],
      [7.12, 18.1, 0.62, 0.50, 0.28],
      [6.95, 20.5, 0.66, 0.54, -0.42],
    ];
    featherPads.forEach(([px, pz, sx, sz, rot], idx) => {
      const pad = new THREE.Mesh(padGeo, featherToneMats[idx % featherToneMats.length]);
      pad.scale.set(sx, 1.0, sz);
      pad.position.set(px, -0.012, pz);
      pad.rotation.y = rot;
      pad.receiveShadow = true;
      scene.add(pad);
    });

    // Low dark-emerald tropical border tufts (mondo grass / dwarf Liriope / coastal sedge) framing the feathered border
    const sedgeBladeGeos: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 7; b++) {
      const ang = (b / 7) * Math.PI * 2 + 0.18;
      const bh = 0.15 + (b % 3) * 0.035;
      const blade = new THREE.PlaneGeometry(0.038, bh, 1, 3);
      const bp = blade.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const t = (bp.getY(i) + bh * 0.5) / bh;
        bp.setX(i, bp.getX(i) * (1.0 - t * 0.82));
        bp.setY(i, t * bh);
        bp.setZ(i, t * t * 0.085);
      }
      blade.rotateX(0.32 + (b % 2) * 0.18);
      blade.rotateY(ang);
      blade.computeVertexNormals();
      sedgeBladeGeos.push(blade);
    }
    const sPos: number[] = [];
    const sNorm: number[] = [];
    const sIdx: number[] = [];
    let sOff = 0;
    for (const bg of sedgeBladeGeos) {
      const p = bg.attributes.position;
      const n = bg.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        sPos.push(p.getX(i), p.getY(i), p.getZ(i));
        sNorm.push(n.getX(i), n.getY(i), n.getZ(i));
      }
      if (bg.index) {
        for (let i = 0; i < bg.index.count; i++) sIdx.push(bg.index.getX(i) + sOff);
      }
      sOff += p.count;
      bg.dispose();
    }
    const sedgeGeo = new THREE.BufferGeometry();
    sedgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sedgeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sNorm, 3));
    sedgeGeo.setIndex(sIdx);

    const sedgeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      side: THREE.DoubleSide,
    });
    const sedgePalette = [
      new THREE.Color(0x1f4924), // deep mondo grass emerald
      new THREE.Color(0x285a2b), // dwarf Liriope green
      new THREE.Color(0x346931), // sunlit coastal sedge olive-emerald
    ];

    const sedgePts: [number, number, number, number][] = [];
    let fSeed = 1806;
    const fRnd = () => {
      fSeed = (fSeed * 1664525 + 1013904223) >>> 0;
      return fSeed / 4294967296;
    };
    // Cluster border tufts organically along south border (z = 19.6..23.2)
    for (let i = 0; i < 120; i++) {
      const sx = -10.8 + fRnd() * 18.2;
      const sz = 19.65 + fRnd() * 3.45;
      // Avoid sitting directly atop the center of a stepping pad
      let onPad = false;
      for (const [px, pz, psx, psz] of featherPads) {
        const dx = (sx - px) / (psx * 0.58);
        const dz = (sz - pz) / (psz * 0.58);
        if (dx * dx + dz * dz < 0.92) {
          onPad = true;
          break;
        }
      }
      if (!onPad) sedgePts.push([sx, sz, 0.82 + fRnd() * 0.65, fRnd() * Math.PI * 2]);
    }
    // Cluster border tufts organically along east border (x = 5.5..7.8, z = 11.0..21.5)
    for (let i = 0; i < 65; i++) {
      const sx = 5.55 + fRnd() * 2.35;
      const sz = 11.0 + fRnd() * 10.6;
      let onPad = false;
      for (const [px, pz, psx, psz] of featherPads) {
        const dx = (sx - px) / (psx * 0.58);
        const dz = (sz - pz) / (psz * 0.58);
        if (dx * dx + dz * dz < 0.92) {
          onPad = true;
          break;
        }
      }
      if (!onPad) sedgePts.push([sx, sz, 0.82 + fRnd() * 0.65, fRnd() * Math.PI * 2]);
    }

    const sedgeInst = new THREE.InstancedMesh(sedgeGeo, sedgeMat, sedgePts.length);
    const sDummy = new THREE.Object3D();
    sedgePts.forEach(([sx, sz, sc, rot], idx) => {
      sDummy.position.set(sx, -0.048, sz);
      sDummy.rotation.set(0, rot, 0);
      sDummy.scale.set(sc, sc * (0.85 + (idx % 3) * 0.14), sc);
      sDummy.updateMatrix();
      sedgeInst.setMatrixAt(idx, sDummy.matrix);
      sedgeInst.setColorAt(idx, sedgePalette[idx % sedgePalette.length]);
    });
    sedgeInst.instanceMatrix.needsUpdate = true;
    if (sedgeInst.instanceColor) sedgeInst.instanceColor.needsUpdate = true;
    sedgeInst.castShadow = true;
    sedgeInst.receiveShadow = true;
    scene.add(sedgeInst);
  }

  // Organic weathered coral/lava-stone motor-court border, dark volcanic lava-mulch beds & staggered stepping pavers (entry4.jpg)
  const weatheredCobbleMat = new THREE.MeshStandardMaterial({ color: 0x6f685e, roughness: 0.89, metalness: 0.02 });
  const warmStoneEdgeMat = new THREE.MeshStandardMaterial({ color: 0x8d8476, roughness: 0.86, metalness: 0.02 });
  const lavaMulchMat = new THREE.MeshStandardMaterial({ color: 0x56493d, roughness: 0.96, metalness: 0.0 });

  // Lush low tropical border plantings (Hawaiian crimson Ti plants, bird's-nest ferns & dwarf Heliconia)
  // tucked neatly along the junction where the left coral-gravel drive meets the west moss-rock retaining wall
  {
    const tiLeafMat = new THREE.MeshStandardMaterial({ color: 0x6b2130, roughness: 0.56, side: THREE.DoubleSide });
    const tiEdgeMat = new THREE.MeshStandardMaterial({ color: 0x456b2e, roughness: 0.58, side: THREE.DoubleSide });
    const fernMat = new THREE.MeshStandardMaterial({ color: 0x4e8532, roughness: 0.52, side: THREE.DoubleSide });
    const heliLeafMat = new THREE.MeshStandardMaterial({ color: 0x2c6628, roughness: 0.54, side: THREE.DoubleSide });
    const heliBractMat = new THREE.MeshStandardMaterial({ color: 0xd9381e, roughness: 0.44 });
    const heliTipMat = new THREE.MeshStandardMaterial({ color: 0xf0b829, roughness: 0.46 });

    // Low volcanic-mulch border strip hugging the west corner & south-west base of the moss-rock retaining wall
    const wallBorderBed = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.022, 0.58), lavaMulchMat);
    wallBorderBed.position.set(-11.65, 0.014, 11.56);
    wallBorderBed.receiveShadow = true;
    scene.add(wallBorderBed);

    // Bird's-nest fern rosettes (arching lime-emerald lanceolate fronds)
    const fernBladeGeo = new THREE.PlaneGeometry(0.11, 0.42, 1, 3);
    const fPos = fernBladeGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const vy = (fPos.getY(i) + 0.21) / 0.42;
      fPos.setX(i, fPos.getX(i) * Math.sin(vy * Math.PI) * 1.15);
      fPos.setZ(i, Math.pow(vy, 1.8) * 0.16);
    }
    fernBladeGeo.computeVertexNormals();

    const fernClusters: [number, number, number][] = [
      [-13.06, 10.22, 0.92],
      [-13.08, 11.15, 1.05],
      [-12.42, 11.58, 0.95],
      [-11.45, 11.58, 0.88],
      [-10.68, 11.55, 0.82],
    ];
    fernClusters.forEach(([fx, fz, sc], ci) => {
      const fg = new THREE.Group();
      fg.position.set(fx, 0.02, fz);
      for (let b = 0; b < 9; b++) {
        const ang = (b / 9) * Math.PI * 2 + ci * 0.4;
        const blade = new THREE.Mesh(fernBladeGeo, fernMat);
        blade.scale.setScalar(sc * (0.82 + (b % 3) * 0.14));
        blade.rotation.order = 'YXZ';
        blade.rotation.y = ang;
        blade.rotation.x = 0.62 + (b % 2) * 0.18;
        blade.position.set(Math.sin(ang) * 0.06, 0.16 * sc, Math.cos(ang) * 0.06);
        blade.castShadow = true;
        fg.add(blade);
      }
      scene.add(fg);
    });

    // Hawaiian crimson & emerald Ti plant rosettes (Cordyline fruticosa) framing the retaining-wall corner
    const tiSpots: [number, number, number, boolean][] = [
      [-13.08, 10.68, 1.0, true],
      [-12.82, 11.52, 0.92, true],
      [-11.92, 11.56, 0.86, false],
      [-11.02, 11.52, 0.90, true],
    ];
    tiSpots.forEach(([tx, tz, sc, crimson], idx) => {
      const tg = new THREE.Group();
      tg.position.set(tx, 0.02, tz);
      const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.34 * sc, 6), lavaMulchMat);
      cane.position.y = 0.17 * sc;
      tg.add(cane);
      for (let b = 0; b < 8; b++) {
        const ang = (b / 8) * Math.PI * 2 + idx * 0.5;
        const leaf = new THREE.Mesh(fernBladeGeo, crimson && b % 3 !== 0 ? tiLeafMat : tiEdgeMat);
        leaf.scale.set(1.15 * sc, 1.18 * sc, 1.0);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.y = ang;
        leaf.rotation.x = 0.42 + (b % 3) * 0.16;
        leaf.position.set(Math.sin(ang) * 0.05, (0.32 + (b % 2) * 0.07) * sc, Math.cos(ang) * 0.05);
        leaf.castShadow = true;
        tg.add(leaf);
      }
      scene.add(tg);
    });

    // Dwarf red-gold Heliconia shoots tucked against the west corner of the moss-rock wall
    for (const [hx, hz, sc] of [[-12.96, 11.38, 0.95], [-12.16, 11.54, 0.88]] as [number, number, number][]) {
      const hg = new THREE.Group();
      hg.position.set(hx, 0.02, hz);
      for (let l = 0; l < 4; l++) {
        const ang = l * 1.55 + 0.3;
        const hl = new THREE.Mesh(fernBladeGeo, heliLeafMat);
        hl.scale.set(1.25 * sc, 1.48 * sc, 1.0);
        hl.rotation.order = 'YXZ';
        hl.rotation.y = ang;
        hl.rotation.x = 0.34 + (l % 2) * 0.14;
        hl.position.set(Math.sin(ang) * 0.06, 0.36 * sc, Math.cos(ang) * 0.06);
        hl.castShadow = true;
        hg.add(hl);
      }
      // Lobster-claw crimson & gold bract spike
      const bract = new THREE.Mesh(new THREE.ConeGeometry(0.036 * sc, 0.18 * sc, 6), heliBractMat);
      bract.position.set(0.03, 0.56 * sc, 0.02);
      bract.rotation.z = -0.18;
      hg.add(bract);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022 * sc, 0.07 * sc, 6), heliTipMat);
      tip.position.set(0.045, 0.65 * sc, 0.02);
      tip.rotation.z = -0.18;
      hg.add(tip);
      scene.add(hg);
    }
  }

  // Subtle sun-baked volcanic soil planting pocket tucked cleanly at the moss-rock wall corner (no harsh dark ovals on gravel)
  const cornerBed = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.024, 18), lavaMulchMat);
  cornerBed.scale.set(1.05, 1, 0.92);
  cornerBed.position.set(-11.45, 0.010, 10.65);
  cornerBed.rotation.y = 0.14;
  cornerBed.receiveShadow = true;
  scene.add(cornerBed);

  for (let i = 0; i < 16; i++) {
    const pz = 10.05 + i * 0.74;
    const curveX = -12.18 + Math.sin(i * 0.34) * 0.24;
    // Softly varied weathered tumbled lava/coral edging stones (replaces harsh stark-black bar)
    const stoneW = 0.22 + (i % 3) * 0.04;
    const stoneD = 0.48 + ((i + 1) % 3) * 0.09;
    const edgeStone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.54, 0.042, 10),
      i % 3 === 0 ? warmStoneEdgeMat : weatheredCobbleMat
    );
    edgeStone.scale.set(stoneW, 1, stoneD);
    edgeStone.position.set(curveX + (i % 2 === 0 ? -0.03 : 0.03), 0.019, pz);
    edgeStone.rotation.y = Math.cos(i * 0.34) * 0.16 + ((i % 3) - 1) * 0.08;
    edgeStone.receiveShadow = true;
    scene.add(edgeStone);

    // Alternating honed sandstone transition pavers bridging coral-gravel court into flagstone forecourt
    if (i % 2 === 0) {
      const pW = 1.12 + (i % 4) * 0.14;
      const pD = 0.54 + ((i + 2) % 3) * 0.08;
      const offsetX = i % 4 === 0 ? -0.76 : 0.68;
      const paver = new THREE.Mesh(new THREE.BoxGeometry(pW, 0.038, pD), mats.coralStone);
      paver.position.set(curveX + offsetX, 0.020, pz + 0.10);
      paver.rotation.y = i % 4 === 0 ? 0.04 : -0.05;
      paver.receiveShadow = true;
      scene.add(paver);
    }
  }

  // Layered coastal mondo-grass & dwarf groundcover tufts nestled naturally inside the lava-mulch pockets
  const seamTuftMat1 = new THREE.MeshStandardMaterial({ color: 0x2d5827, roughness: 0.88 });
  const seamTuftMat2 = new THREE.MeshStandardMaterial({ color: 0x3f6e33, roughness: 0.86 });
  const tuftCoords: [number, number, number][] = [
    [-11.35, 10.55, 0.22], [-12.25, 11.15, 0.20], [-11.55, 11.65, 0.18],
    [-12.15, 12.85, 0.21], [-11.65, 13.35, 0.19], [-12.35, 14.35, 0.23],
    [-11.75, 14.85, 0.18], [-12.05, 16.20, 0.20], [-12.35, 17.35, 0.19],
  ];
  tuftCoords.forEach(([tx, tz, rad], idx) => {
    const tuft = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rad, 1),
      idx % 2 === 0 ? seamTuftMat1 : seamTuftMat2
    );
    tuft.scale.set(1.25, 0.48, 1.15);
    tuft.position.set(tx, 0.055, tz);
    tuft.rotation.y = idx * 0.9;
    tuft.castShadow = true;
    tuft.receiveShadow = true;
    scene.add(tuft);
  });

  // Low-profile dark-bronze architectural pathway bollard lights (warm 2700K hooded down-glow diffusers)
  const addPathwayBollard = (bx: number, by: number, bz: number, addLightPool = true) => {
    const bg = new THREE.Group();
    bg.position.set(bx, by, bz);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.13), mats.darkSteel);
    plinth.position.y = 0.02;
    plinth.receiveShadow = true;
    bg.add(plinth);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.46, 0.082), mats.darkSteel);
    post.position.y = 0.26;
    post.castShadow = true;
    post.receiveShadow = true;
    bg.add(post);
    // Warm 2700K frosted glass diffuser band (driven by dynamic mats.coveGlow)
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.078, 0.074), mats.coveGlow);
    diffuser.position.y = 0.525;
    bg.add(diffuser);
    // Overhanging architectural dark-sky louver hood cap
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.036, 0.125), mats.darkSteel);
    hood.position.y = 0.582;
    hood.castShadow = true;
    bg.add(hood);
    scene.add(bg);
    if (addLightPool) {
      addArchLight(bx, by + 0.54, bz, 0xffc674, 2.2, 5.2);
    }
  };
  // Bollards lining the stepping-stone forecourt transition & Garden Stair arrival landing
  addPathwayBollard(-11.42, 0.0, 12.15, true);
  addPathwayBollard(-11.62, 0.0, 15.85, true);
  addPathwayBollard(-11.82, 0.0, 19.35, false);
  addPathwayBollard(-4.85, 0.0, 15.45, true);
  addPathwayBollard(1.05, 0.0, 15.45, true);
  addPathwayBollard(-5.75, 0.0, 18.10, false);
  addPathwayBollard(2.35, 0.0, 17.65, false);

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

  // Sculpted Velzyland Golden Coral Sand Beach with organic sinuous inland taper beneath the tropical lawn
  const shoreZAt = (x: number) => -24.5 + Math.sin(x * 0.024) * 4.2 + Math.cos(x * 0.055) * 1.4;
  const duneEdgeZAt = (x: number) => -13.2 + Math.sin(x * 0.055) * 2.2 + Math.cos(x * 0.13) * 0.95;
  const beachGeo = new THREE.PlaneGeometry(380, 62, 110, 32);
  beachGeo.rotateX(-Math.PI / 2);
  const bPos = beachGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const z = bPos.getZ(i);
    const worldZ = z - 35;
    const sz = shoreZAt(x);
    const edgeZ = duneEdgeZAt(x);
    let y = 0.0;
    if (worldZ > sz + 5.5) {
      const baseBerm = 0.16 + Math.sin(x * 0.045) * 0.10;
      // Smoothly taper inland edge of beach beneath lawn (y = -0.06) along sinuous duneEdgeZAt(x)
      // so there is never a straight sand-to-grass step behind neighboring coastal homes
      if (worldZ > edgeZ) {
        const inlandT = THREE.MathUtils.clamp((worldZ - edgeZ) / 6.5, 0, 1);
        const smoothT = inlandT * inlandT * (3 - 2 * inlandT);
        y = THREE.MathUtils.lerp(baseBerm, -0.10, smoothT);
      } else {
        y = baseBerm;
      }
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

  // Full-horizon feathered golden coral-sand dune drift dissolving organically into tropical lawn across x = -140..+140
  const driftGeo = new THREE.PlaneGeometry(290, 11.5, 130, 8);
  driftGeo.rotateX(-Math.PI / 2);
  const dPos = driftGeo.attributes.position;
  const dCol = new Float32Array(dPos.count * 3);
  for (let i = 0; i < dPos.count; i++) {
    const dx = dPos.getX(i);
    const localZ = dPos.getZ(i); // -5.75 (beach side) .. +5.75 (lawn side)
    const edgeZ = duneEdgeZAt(dx);
    dPos.setZ(i, edgeZ + localZ + 1.2);
    const t = (localZ + 5.75) / 11.5; // 0 = beach, 1 = lawn
    // Hug the tapered sand-to-lawn transition just above lawn (-0.06) so alpha feathers seamlessly
    const y = THREE.MathUtils.lerp(0.11, -0.042, t) + Math.sin(dx * 0.12) * 0.014;
    dPos.setY(i, y);
    // Subtle natural dry-sand-to-coastal-turf tint shift
    dCol[i * 3] = THREE.MathUtils.lerp(0.86, 0.74, t);
    dCol[i * 3 + 1] = THREE.MathUtils.lerp(0.80, 0.71, t);
    dCol[i * 3 + 2] = THREE.MathUtils.lerp(0.67, 0.54, t);
  }
  driftGeo.setAttribute('color', new THREE.BufferAttribute(dCol, 3));
  driftGeo.computeVertexNormals();
  const driftCanvas = document.createElement('canvas');
  driftCanvas.width = 64;
  driftCanvas.height = 128;
  const dctx = driftCanvas.getContext('2d')!;
  const dgrad = dctx.createLinearGradient(0, 0, 0, 128);
  dgrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  dgrad.addColorStop(0.22, 'rgba(255,255,255,0.78)');
  dgrad.addColorStop(0.55, 'rgba(255,255,255,0.62)');
  dgrad.addColorStop(0.82, 'rgba(255,255,255,0.22)');
  dgrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  dctx.fillStyle = dgrad;
  dctx.fillRect(0, 0, 64, 128);
  const driftAlphaTex = new THREE.CanvasTexture(driftCanvas);
  const driftMat = new THREE.MeshStandardMaterial({
    map: mats.sand.map,
    alphaMap: driftAlphaTex,
    vertexColors: true,
    transparent: true,
    roughness: 0.93,
    depthWrite: false,
  });
  const duneDrift = new THREE.Mesh(driftGeo, driftMat);
  duneDrift.receiveShadow = true;
  scene.add(duneDrift);

  // Curved glistening wet-sand tidal swash zone with soft feathered alpha & realistic darkened damp sand gradient
  const wetGeo = new THREE.PlaneGeometry(360, 9.6, 110, 10);
  wetGeo.rotateX(-Math.PI / 2);
  const wPos = wetGeo.attributes.position;
  const wColors = new Float32Array(wPos.count * 3);
  for (let i = 0; i < wPos.count; i++) {
    const x = wPos.getX(i);
    const localZ = wPos.getZ(i); // -4.8 (ocean side) .. +4.8 (dry beach side)
    const waveEdge = Math.sin(x * 0.095) * 0.75 + Math.cos(x * 0.21) * 0.35;
    const worldZ = localZ + shoreZAt(x) + 0.6 + waveEdge;
    wPos.setZ(i, worldZ);
    // Match sculpted beach slope cleanly with tiny +0.015 lift to avoid z-fighting
    const sz = shoreZAt(x);
    let beachY = 0.0;
    if (worldZ > sz + 5.5) {
      beachY = 0.16 + Math.sin(x * 0.045) * 0.12;
    } else {
      const t = Math.min(1, Math.max(0, (sz + 5.5 - worldZ) / 18.5));
      beachY = 0.16 * (1 - t) - t * 1.55 + Math.sin(x * 0.08) * 0.05;
    }
    wPos.setY(i, beachY + 0.018);
    // Darker saturated wet sand near tide line, warming smoothly toward dry coral sand inland
    const dampT = THREE.MathUtils.clamp((localZ + 4.8) / 9.6, 0, 1);
    wColors[i * 3 + 0] = THREE.MathUtils.lerp(0.46, 0.76, dampT);
    wColors[i * 3 + 1] = THREE.MathUtils.lerp(0.37, 0.66, dampT);
    wColors[i * 3 + 2] = THREE.MathUtils.lerp(0.25, 0.49, dampT);
  }
  wetGeo.setAttribute('color', new THREE.BufferAttribute(wColors, 3));
  wetGeo.computeVertexNormals();
  // Soft feathered alpha canvas so the wet-sand edge dissolves organically into dry sand & surf
  const swashCanvas = document.createElement('canvas');
  swashCanvas.width = 64;
  swashCanvas.height = 128;
  const swCtx = swashCanvas.getContext('2d')!;
  const swGrad = swCtx.createLinearGradient(0, 0, 0, 128);
  swGrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  swGrad.addColorStop(0.18, 'rgba(255,255,255,0.72)');
  swGrad.addColorStop(0.55, 'rgba(255,255,255,0.58)');
  swGrad.addColorStop(0.84, 'rgba(255,255,255,0.22)');
  swGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  swCtx.fillStyle = swGrad;
  swCtx.fillRect(0, 0, 64, 128);
  const swashAlphaTex = new THREE.CanvasTexture(swashCanvas);
  const wetSandMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    alphaMap: swashAlphaTex,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 0.88,
    clearcoatRoughness: 0.10,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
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
    uSunsetFactor: { value: 0.0 },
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

  // Round 27: Permit A003 Confirmed 75'-0" Multi-Arm Oceanfront Infinity Pool (+20.5'),
  // Raised NW Waterfall Basin (+22.5', 11'x11') & Flush East-Deck Spa (+21.8', 8'x9')
  // Preserving Round 16/19/24 CAUSTIC_FRAG caustics, cobalt waterline mosaic, wet dark-basalt knife-edge weir & 316 stainless grab rail!
  const poolGroup = new THREE.Group();
  const poolTopY = 1.881;         // +20.67' Lower Terrace / honed coping level
  const poolWaterY = 1.829;       // +20.50' exact A003 pool water surface (6.0 * FT)
  const poolBottomY = 0.42;       // ~1.41 m water depth
  const poolDepth = poolTopY - poolBottomY;
  const wallT = 0.26;
  const shellH = poolTopY;

  const buildPoolWall = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = mats.concrete) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    poolGroup.add(m);
  };

  const copingMat = mats.coralStone;
  const groutMat = new THREE.MeshStandardMaterial({ color: 0x6f685d, roughness: 0.9 });
  const wetStoneMat = new THREE.MeshPhysicalMaterial({
    color: 0x8b8170,
    roughness: 0.13,
    metalness: 0.02,
    clearcoat: 0.92,
    clearcoatRoughness: 0.10,
    envMapIntensity: 1.05,
  });
  const wetBasaltWeirMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e242a,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.45,
  });
  const weirFilmMat = new THREE.MeshPhysicalMaterial({
    color: 0xb6eef4,
    roughness: 0.04,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 1.65,
    depthWrite: false,
  });

  const poolUniforms = { uTime: { value: 0 }, uPoolGlow: { value: 0 } };
  const causticMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: poolUniforms.uTime,
      uSunColor: oceanUniforms.uSunColor,
      uPoolGlow: poolUniforms.uPoolGlow,
    },
    vertexShader: CAUSTIC_VERT,
    fragmentShader: CAUSTIC_FRAG,
  });
  const poolSurfaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: poolUniforms.uTime,
      uSunDir: oceanUniforms.uSunDir,
      uSunColor: oceanUniforms.uSunColor,
      uSkyHorizon: oceanUniforms.uSkyHorizon,
      uSkyZenith: oceanUniforms.uSkyZenith,
      uPoolGlow: poolUniforms.uPoolGlow,
      uSunsetFactor: oceanUniforms.uSunsetFactor,
    },
    transparent: true,
    vertexShader: POOL_SURF_VERT,
    fragmentShader: POOL_SURF_FRAG,
  });
  const weirShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: poolUniforms.uTime,
      uSkyHorizon: oceanUniforms.uSkyHorizon,
      uSunColor: oceanUniforms.uSunColor,
      uPoolGlow: poolUniforms.uPoolGlow,
    },
    transparent: true,
    depthWrite: false,
    vertexShader: CAUSTIC_VERT,
    fragmentShader: WEIR_FRAG,
  });

  // Helper: add a connected water + caustic-floor rectangle for each arm of the 75'-0" pool
  const addPoolRect = (x0: number, z0: number, x1: number, z1: number, wy = poolWaterY, by = poolBottomY) => {
    const rw = x1 - x0;
    const rd = z1 - z0;
    const rcx = (x0 + x1) / 2;
    const rcz = (z0 + z1) / 2;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd).rotateX(-Math.PI / 2), causticMat);
    fl.position.set(rcx, by, rcz);
    poolGroup.add(fl);
    const wMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(rw, rd, Math.max(8, Math.round(rw * 3)), Math.max(6, Math.round(rd * 3))).rotateX(-Math.PI / 2),
      poolSurfaceMat
    );
    wMesh.position.set(rcx, wy, rcz);
    poolGroup.add(wMesh);
  };

  // Helper: add interior pool mosaic wall + 6-inch cobalt-turquoise waterline mosaic tile band
  const addInnerTileWall = (x0: number, z0: number, x1: number, z1: number, rotY: number, topY = poolTopY, botY = poolBottomY) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const h = topY - botY;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(len, h), mats.poolTile);
    tile.rotation.y = rotY;
    tile.position.set(cx, botY + h / 2, cz);
    poolGroup.add(tile);
    const wlH = 0.15;
    const wl = new THREE.Mesh(new THREE.PlaneGeometry(len, wlH), mats.waterlineMosaic);
    wl.rotation.y = rotY;
    wl.position.set(cx + Math.sin(rotY) * 0.008, topY - 0.085, cz + Math.cos(rotY) * 0.008);
    poolGroup.add(wl);
  };

  // Helper: add seaward infinity weir wall (concrete shell + wet dark-basalt knife-edge cap + glassy water film + turquoise mosaic + animated weir sheet)
  const addInfinityWeirX = (x0: number, x1: number, zWeir: number) => {
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    buildPoolWall(w, shellH - 0.055, wallT, cx, (shellH - 0.055) / 2, zWeir);
    addInnerTileWall(x0, zWeir + wallT / 2 + 0.004, x1, zWeir + wallT / 2 + 0.004, 0, poolTopY - 0.05, poolBottomY);
    // Wet dark-basalt knife-edge weir cap + seaward bevel + glassy overflow film
    const crest = new THREE.Mesh(new THREE.BoxGeometry(w, 0.030, 0.24), wetBasaltWeirMat);
    crest.position.set(cx, poolWaterY - 0.008, zWeir - 0.01);
    crest.receiveShadow = true;
    poolGroup.add(crest);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(w, 0.022, 0.055), wetBasaltWeirMat);
    nose.position.set(cx, poolWaterY - 0.015, zWeir - 0.135);
    nose.rotation.x = 0.28;
    poolGroup.add(nose);
    const filmTop = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.25).rotateX(-Math.PI / 2), weirFilmMat);
    filmTop.position.set(cx, poolWaterY + 0.009, zWeir - 0.01);
    poolGroup.add(filmTop);
    const filmLip = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.068), weirFilmMat);
    filmLip.position.set(cx, poolWaterY - 0.016, zWeir - 0.148);
    filmLip.rotation.y = Math.PI;
    filmLip.rotation.x = -0.34;
    poolGroup.add(filmLip);
    // Seaward turquoise glass mosaic cladding + animated falling water curtain
    const mosaic = new THREE.Mesh(new THREE.PlaneGeometry(w, shellH - 0.08), mats.poolWeirMosaic);
    mosaic.rotation.y = Math.PI;
    mosaic.position.set(cx, (shellH - 0.08) / 2, zWeir - wallT / 2 - 0.006);
    poolGroup.add(mosaic);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, shellH - 0.12), weirShaderMat);
    sheet.rotation.y = Math.PI;
    sheet.position.set(cx, (shellH - 0.12) / 2, zWeir - wallT / 2 - 0.028);
    poolGroup.add(sheet);
  };

  // Helper: add segmented honed coral-stone coping with shadow-grout joints + wet inner lip
  const addCopingRunX = (x0: number, x1: number, zCenter: number, wetInnerDirZ: number) => {
    const len = x1 - x0;
    const segs = Math.max(3, Math.round(len / 0.90));
    const segLen = len / segs;
    for (let i = 0; i < segs; i++) {
      const sx = x0 + (i + 0.5) * segLen;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(segLen - 0.012, 0.064, 0.34), copingMat);
      slab.position.set(sx, poolTopY + 0.014, zCenter);
      slab.castShadow = true;
      slab.receiveShadow = true;
      poolGroup.add(slab);
      if (i < segs - 1) {
        const joint = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.060, 0.335), groutMat);
        joint.position.set(sx + segLen / 2, poolTopY + 0.012, zCenter);
        poolGroup.add(joint);
      }
    }
    const wetLip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.036, 0.08), wetStoneMat);
    wetLip.position.set((x0 + x1) / 2, poolTopY + 0.006, zCenter + wetInnerDirZ * 0.145);
    poolGroup.add(wetLip);
  };

  // ---- A. 3 Connected Water Arms of the 75'-0" Pool (A003 exact layout) ----
  // 1) Main Oceanfront Basin (west half, 25'-6" wide, notched cleanly around the A003 angle planter at x=-5.02..-2.58, z=-17.36..-14.92)
  addPoolRect(-16.12, -19.06, -3.19, -17.36);
  addPoolRect(-16.12, -17.36, -5.02, -14.92);
  addPoolRect(-16.12, -14.92, -2.58, -11.42);
  // 2) East Arm (11'-6" wide, x = -2.58..+8.39, z = -15.08..-11.42, right in front of Living 22 & Dining 12 Lower Terrace!)
  addPoolRect(-2.58, -14.95, 8.39, -11.42);
  // 3) South Arm (11'-0" wide, x = -15.98..-5.32, z = -11.42..-7.16, extending inland toward Guest Room 14!)
  addPoolRect(-15.98, -11.42, -5.32, -7.16);

  // ---- B. Seaward Infinity Weir Edges (z = -19.19 west main basin & z = -15.08 east arm) ----
  addInfinityWeirX(-16.12, -3.19, -19.19);
  addInfinityWeirX(-2.58, 8.39, -15.08);

  // ---- C. Perimeter Concrete Shells, Inner Mosaic Walls & Honed Coral Coping ----
  // Terrace-side south wall along East Arm & Main Basin (x = -5.32..8.39, z = -11.42)
  buildPoolWall(13.71, shellH, wallT, 1.535, shellH / 2, -11.30);
  addInnerTileWall(-5.32, -11.43, 8.39, -11.43, Math.PI);
  addCopingRunX(-5.32, 8.39, -11.30, -1);

  // West wall of Main Basin & South Arm (x = -16.12, z = -19.19..-7.16)
  buildPoolWall(wallT, shellH, 12.16, -16.25, shellH / 2, -13.18);
  addInnerTileWall(-16.11, -19.06, -16.11, -7.16, Math.PI / 2);

  // Inland south wall of South Arm (x = -16.12..-5.32, z = -7.16)
  buildPoolWall(10.92, shellH, wallT, -10.72, shellH / 2, -7.04);
  addInnerTileWall(-15.98, -7.17, -5.32, -7.17, Math.PI);
  addCopingRunX(-16.05, -5.25, -7.04, -1);

  // East wall of South Arm meeting West Lower Terrace (x = -5.32, z = -11.42..-7.16)
  buildPoolWall(wallT, shellH, 4.30, -5.19, shellH / 2, -9.29);
  addInnerTileWall(-5.33, -11.42, -5.33, -7.16, -Math.PI / 2);

  // East end wall of East Arm (below flush Spa spillover at x = 8.39, z = -15.08..-11.42)
  buildPoolWall(wallT, shellH, 3.74, 8.52, shellH / 2, -13.25);
  addInnerTileWall(8.38, -14.95, 8.38, -11.42, -Math.PI / 2);

  // East-return wall of Main Basin at x = -3.19 (z = -19.19..-17.36)
  buildPoolWall(wallT, shellH, 1.90, -3.06, shellH / 2, -18.28);
  addInnerTileWall(-3.20, -19.06, -3.20, -17.36, -Math.PI / 2);

  // Honed Coral-Stone Angle Planter Pocket in the elbow of the Main Basin & East Arm (A003 "PLANTER", x = -5.02..-2.58, z = -17.36..-14.92)
  buildPoolWall(2.48, shellH + 0.04, 2.48, -3.80, (shellH + 0.04) / 2, -16.14, mats.coralStone);
  addInnerTileWall(-5.03, -17.36, -5.03, -14.92, -Math.PI / 2);
  addInnerTileWall(-5.02, -14.91, -2.58, -14.91, 0);
  addInnerTileWall(-5.02, -17.37, -2.58, -17.37, Math.PI);
  // Dark volcanic soil & lush tropical fronds (White Bird-of-Paradise + crimson Hawaiian Ti) inside the A003 pool angle planter
  const angleSoil = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.06, 2.12), new THREE.MeshStandardMaterial({ color: 0x352b22, roughness: 0.96 }));
  angleSoil.position.set(-3.80, shellH + 0.02, -16.14);
  poolGroup.add(angleSoil);
  {
    const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x2f6b2e, roughness: 0.42, side: THREE.DoubleSide });
    const leafOliveMat = new THREE.MeshStandardMaterial({ color: 0x458038, roughness: 0.44, side: THREE.DoubleSide });
    const tiCrimsonMat = new THREE.MeshStandardMaterial({ color: 0x7c2235, roughness: 0.45, side: THREE.DoubleSide });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2b5328, roughness: 0.58 });
    const clusters: [number, number, number, THREE.Material][] = [
      [-4.18, -16.48, 1.12, leafGreenMat],
      [-3.42, -16.38, 0.95, leafOliveMat],
      [-3.90, -15.72, 0.84, tiCrimsonMat],
      [-3.32, -15.78, 0.92, leafGreenMat],
    ];
    for (const [cx, cz, sc, lMat] of clusters) {
      const nFronds = 7;
      for (let f = 0; f < nFronds; f++) {
        const ang = (f / nFronds) * Math.PI * 2 + cx * 1.7;
        const tilt = 0.32 + (f % 3) * 0.22;
        const len = (0.72 + (f % 2) * 0.24) * sc;
        const g = new THREE.Group();
        g.position.set(cx, shellH + 0.05, cz);
        g.rotation.y = ang;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, len * 0.55, 6), stemMat);
        stem.position.set(0, len * 0.25, len * 0.14);
        stem.rotation.x = tilt;
        g.add(stem);
        const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.24 * sc, len * 0.72), lMat);
        blade.position.set(0, len * 0.62, len * 0.38);
        blade.rotation.x = tilt + 0.28;
        blade.castShadow = true;
        g.add(blade);
        poolGroup.add(g);
      }
    }
  }

  // ---- D. Submerged Turquoise Mosaic Entry Steps & Marine 316 Brushed-Stainless Grab Rail (West Terrace -> South Arm) ----
  const subStepMat = mats.poolTile;
  const subNoseMat = new THREE.MeshStandardMaterial({ color: 0x1b7c8e, roughness: 0.25, metalness: 0.08 });
  const coralNoseMat = new THREE.MeshStandardMaterial({ color: 0xd4cbb8, roughness: 0.62, metalness: 0.02 });
  {
    const stepW = 1.75;
    const stepD = 0.32;
    const stepCZ = -8.15;
    for (let s = 0; s < 5; s++) {
      const stepTopY = poolWaterY - 0.16 - s * 0.22;
      const stepH = stepTopY - poolBottomY;
      const sx = -5.34 - stepD * (s + 0.5);
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stepD, stepH, stepW), subStepMat);
      stepMesh.position.set(sx, poolBottomY + stepH / 2, stepCZ);
      stepMesh.receiveShadow = true;
      poolGroup.add(stepMesh);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.026, stepW), subNoseMat);
      nose.position.set(sx - stepD / 2 + 0.02, stepTopY + 0.004, stepCZ);
      poolGroup.add(nose);
      const coralNose = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.015, stepW - 0.04), coralNoseMat);
      coralNose.position.set(sx - stepD / 2 + 0.068, stepTopY + 0.007, stepCZ);
      poolGroup.add(coralNose);
    }
    // Also add shallow Baja sun-shelf steps in the East Arm (visible in Shot 01 foreground!) with brushed-stainless grab rail
    const eastStepW = 1.35;
    const eastStepD = 0.34;
    const eastStepZ = -12.18;
    for (let s = 0; s < 4; s++) {
      const stepTopY = poolWaterY - 0.24 - s * 0.25;
      const stepH = stepTopY - poolBottomY;
      const sx = 2.65 - eastStepD * (s + 0.5);
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(eastStepD, stepH, eastStepW), subStepMat);
      stepMesh.position.set(sx, poolBottomY + stepH / 2, eastStepZ);
      stepMesh.receiveShadow = true;
      poolGroup.add(stepMesh);
      const coralNose = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.015, eastStepW - 0.04), coralNoseMat);
      coralNose.position.set(sx - eastStepD / 2 + 0.06, stepTopY + 0.007, eastStepZ);
      poolGroup.add(coralNose);
    }
    // Marine-grade 316 brushed-stainless architectural grab rail anchored on the Lower Terrace coping descending into East Arm
    const railX = 2.38;
    const copingAnchorZ = -11.28;
    const copingTopY = poolTopY + 0.046;
    const stepAnchorZ = -11.98;
    const stepAnchorY = poolWaterY - 0.24;
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(railX, copingTopY, copingAnchorZ),
      new THREE.Vector3(railX, copingTopY + 0.54, copingAnchorZ),
      new THREE.Vector3(railX, copingTopY + 0.72, copingAnchorZ - 0.14),
      new THREE.Vector3(railX, copingTopY + 0.58, stepAnchorZ + 0.16),
      new THREE.Vector3(railX, copingTopY + 0.34, stepAnchorZ),
      new THREE.Vector3(railX, stepAnchorY, stepAnchorZ),
    ]);
    const grabRail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 32, 0.021, 14, false), mats.stainlessSteel);
    grabRail.castShadow = true;
    poolGroup.add(grabRail);
    const deckFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.018, 18), mats.stainlessSteel);
    deckFlange.position.set(railX, copingTopY + 0.009, copingAnchorZ);
    poolGroup.add(deckFlange);
    const stepFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.044, 0.016, 16), mats.stainlessSteel);
    stepFlange.position.set(railX, stepAnchorY + 0.008, stepAnchorZ);
    poolGroup.add(stepFlange);
  }

  // ---- E. Raised NW Waterfall Basin (+22.5' = LEVELS.MAIN, 11'-0" x 11'-0", A003 "INFINITY EDGE / WATERFALL") ----
  {
    const wfTopY = LEVELS.MAIN; // +22.5'
    const wfWaterY = wfTopY - 0.05;
    const wfBotY = wfTopY - 0.42;
    const wx0 = -19.47, wx1 = -16.12, wz0 = -20.87, wz1 = -17.51;
    const ww = wx1 - wx0, wd = wz1 - wz0, wcx = (wx0 + wx1) / 2, wcz = (wz0 + wz1) / 2;
    // Solid honed coral-stone structural plinth & outer basin walls
    buildPoolWall(ww, wfBotY, wd, wcx, wfBotY / 2, wcz, mats.coralStone);
    buildPoolWall(ww, wfTopY - wfBotY + 0.04, 0.28, wcx, (wfTopY + wfBotY) / 2, wz0 + 0.14, mats.coralStone);
    buildPoolWall(0.28, wfTopY - wfBotY + 0.04, wd, wx0 + 0.14, (wfTopY + wfBotY) / 2, wcz, mats.coralStone);
    buildPoolWall(ww, wfTopY - wfBotY + 0.04, 0.28, wcx, (wfTopY + wfBotY) / 2, wz1 - 0.14, mats.coralStone);
    // Wet dark-basalt waterfall spillway weir on the east face (x = -16.12) cascading 0.61 m into Main Basin!
    buildPoolWall(0.24, wfTopY - wfBotY - 0.03, wd - 0.56, wx1 - 0.12, (wfTopY + wfBotY) / 2 - 0.015, wcz, wetBasaltWeirMat);
    addPoolRect(wx0 + 0.28, wz0 + 0.28, wx1 - 0.24, wz1 - 0.28, wfWaterY, wfBotY + 0.01);
    // Shimmering animated waterfall sheet dropping from +22.5' NW basin into +20.5' main pool
    const dropH = wfWaterY - poolWaterY + 0.08;
    const wfSheet = new THREE.Mesh(new THREE.PlaneGeometry(wd - 0.60, dropH), weirShaderMat);
    wfSheet.rotation.y = Math.PI / 2;
    wfSheet.position.set(wx1 + 0.02, poolWaterY + dropH / 2 - 0.04, wcz);
    poolGroup.add(wfSheet);
    // Crisp lacy white foam splash line where the NW waterfall enters the main pool
    const wfFoam = new THREE.Mesh(
      new THREE.PlaneGeometry(0.26, wd - 0.64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xf2fbff, roughness: 0.35, transparent: true, opacity: 0.68, depthWrite: false })
    );
    wfFoam.position.set(wx1 + 0.14, poolWaterY + 0.012, wcz);
    poolGroup.add(wfFoam);
  }

  // ---- F. Flush A003 East-Deck Spa (+21.8' = 2.225 m, 8' x 9', x = 8.40..11.40, z = -15.08..-11.42) ----
  {
    const spaTopY = LEVELS.MAIN - 0.01;
    const spaWaterY = 2.225; // +21.8' exact A003
    const spaBotY = spaWaterY - 0.92;
    const sx0 = 8.40, sx1 = 11.40, sz0 = -15.08, sz1 = -11.42;
    const sw = sx1 - sx0, sd = sz1 - sz0, scx = (sx0 + sx1) / 2, scz = (sz0 + sz1) / 2;
    // Honed coral-stone spa shell flush with East Sun Deck
    buildPoolWall(sw, spaBotY, sd, scx, spaBotY / 2, scz, mats.coralStone);
    buildPoolWall(sw, spaTopY - spaBotY, 0.24, scx, (spaTopY + spaBotY) / 2, sz0 + 0.12, mats.coralStone);
    buildPoolWall(sw, spaTopY - spaBotY, 0.24, scx, (spaTopY + spaBotY) / 2, sz1 - 0.12, mats.coralStone);
    buildPoolWall(0.32, spaTopY - spaBotY, sd, sx1 - 0.16, (spaTopY + spaBotY) / 2, scz, mats.coralStone);
    // West spillover weir wall cascading into the East Arm at x = 8.40
    buildPoolWall(0.20, spaWaterY - spaBotY + 0.01, sd - 0.48, sx0 + 0.10, (spaWaterY + spaBotY) / 2, scz, wetBasaltWeirMat);
    addPoolRect(sx0 + 0.20, sz0 + 0.24, sx1 - 0.32, sz1 - 0.24, spaWaterY, spaBotY + 0.01);
    const spaDropH = spaWaterY - poolWaterY + 0.06;
    const spaSpill = new THREE.Mesh(new THREE.PlaneGeometry(sd - 0.56, spaDropH), weirShaderMat);
    spaSpill.rotation.y = -Math.PI / 2;
    spaSpill.position.set(sx0 - 0.02, poolWaterY + spaDropH / 2 - 0.03, scz);
    poolGroup.add(spaSpill);
  }

  // Round 36: Recessed Underwater Pool Niche LEDs along interior vertical walls of the 75' multi-arm infinity pool + NW Waterfall Basin
  const poolLedLensMat = new THREE.MeshStandardMaterial({
    color: 0xcffaff,
    emissive: 0x22ebff,
    emissiveIntensity: 0.0,
    roughness: 0.12,
    metalness: 0.08,
  });
  const poolLedHaloMat = new THREE.MeshBasicMaterial({
    color: 0x3ef2ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const nicheBezelGeo = new THREE.CylinderGeometry(0.092, 0.098, 0.018, 18);
  nicheBezelGeo.rotateX(Math.PI / 2);
  const nicheLensGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.014, 18);
  nicheLensGeo.rotateX(Math.PI / 2);
  const nicheHaloGeo = new THREE.CircleGeometry(0.36, 18);

  const addPoolNicheLED = (x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const bezel = new THREE.Mesh(nicheBezelGeo, mats.stainlessSteel);
    g.add(bezel);
    const lens = new THREE.Mesh(nicheLensGeo, poolLedLensMat);
    lens.position.z = 0.008;
    g.add(lens);
    const halo = new THREE.Mesh(nicheHaloGeo, poolLedHaloMat);
    halo.position.z = 0.022;
    g.add(halo);
    poolGroup.add(g);
  };

  const nicheY = poolWaterY - 0.56;
  // East Arm (south terrace-side interior wall facing -Z, rotY = PI)
  for (const nx of [-0.85, 1.75, 4.35, 6.85]) addPoolNicheLED(nx, nicheY, -11.456, Math.PI);
  // Main Oceanfront Basin (south inner wall facing -Z + west inner wall facing +X)
  addPoolNicheLED(-3.85, nicheY, -11.456, Math.PI);
  for (const nz of [-17.65, -15.20, -12.80]) addPoolNicheLED(-16.084, nicheY, nz, Math.PI / 2);
  // South Arm (inland south wall facing -Z)
  for (const nx of [-13.65, -10.45, -7.35]) addPoolNicheLED(nx, nicheY, -7.196, Math.PI);
  // Raised NW Waterfall Basin (south inner wall facing -Z)
  for (const nx of [-18.45, -17.10]) addPoolNicheLED(nx, LEVELS.MAIN - 0.24, -17.81, Math.PI);

  // 4 Underwater Turquoise-Aqua Pool PointLights (0.0 at Midday -> luminous tropical aqua glow at Golden Hour & Blue Hour)
  const poolUnderLights: { light: THREE.PointLight; baseIntensity: number }[] = [];
  const poolLightSpecs: [number, number, number, number, number][] = [
    [2.8, poolWaterY - 0.28, -13.15, 3.8, 13.5],     // East Arm (front of Living 22 & Dining 12)
    [-9.8, poolWaterY - 0.28, -15.35, 4.2, 15.0],    // Main Oceanfront Basin
    [-10.6, poolWaterY - 0.28, -9.25, 3.2, 11.5],    // South Arm (toward Guest Suite 14)
    [-17.8, LEVELS.MAIN - 0.14, -19.20, 3.0, 9.5],   // Raised NW Waterfall Basin
  ];
  for (const [lx, ly, lz, baseI, dist] of poolLightSpecs) {
    const pl = new THREE.PointLight(0x28ecff, 0.0, dist, 1.65);
    pl.position.set(lx, ly, lz);
    poolGroup.add(pl);
    poolUnderLights.push({ light: pl, baseIntensity: baseI });
  }

  scene.add(poolGroup);

  // Photographic Pupukea / Ko'olau Volcanic Ridgeline with Eroded Pali Flutes, Strata & Atmospheric Depth Haze
  const ridgeGeo = new THREE.PlaneGeometry(620, 220, 160, 64);
  ridgeGeo.rotateX(-Math.PI / 2);
  const rPos = ridgeGeo.attributes.position;
  const rColors = new Float32Array(rPos.count * 3);
  const ridgeHeightAt = (x: number, zLocal: number) => {
    const t = Math.max(0, (zLocal + 110) / 220);
    const valley = Math.sin(x * 0.017 + 0.5) * 15.5 + Math.cos(x * 0.041 - zLocal * 0.018) * 8.2;
    const flute = Math.pow(Math.abs(Math.sin(x * 0.054 + Math.sin(zLocal * 0.030) * 1.7)), 0.68) * 15.0;
    const spur = Math.abs(Math.cos(x * 0.105 + zLocal * 0.042)) * 4.8;
    const crag = Math.sin(x * 0.21 + zLocal * 0.14) * 2.1 + Math.cos(x * 0.35 - zLocal * 0.23) * 1.25;
    return Math.pow(t, 1.32) * (36 + valley + flute + spur + crag) - 0.35;
  };
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const z = rPos.getZ(i);
    const t = Math.max(0, (z + 110) / 220);
    const h = ridgeHeightAt(x, z);
    rPos.setY(i, h);
    const hx = ridgeHeightAt(x + 2.2, z) - h;
    const hz = ridgeHeightAt(x, z + 2.2) - h;
    const slope = Math.min(1, Math.sqrt(hx * hx + hz * hz) / 2.6);
    const elev = Math.min(1, Math.max(0, h / 56));
    const haze = Math.pow(t, 1.55) * 0.34;
    let cr = 0.78 + elev * 0.14 - (1 - elev) * 0.10 + slope * 0.16;
    let cg = 0.84 + elev * 0.10 - slope * 0.08;
    let cb = 0.76 + elev * 0.14 + slope * 0.06;
    cr = cr * (1 - haze) + 0.62 * haze;
    cg = cg * (1 - haze) + 0.76 * haze;
    cb = cb * (1 - haze) + 0.86 * haze;
    rColors[i * 3] = cr;
    rColors[i * 3 + 1] = cg;
    rColors[i * 3 + 2] = cb;
  }
  ridgeGeo.setAttribute('color', new THREE.BufferAttribute(rColors, 3));
  ridgeGeo.computeVertexNormals();
  const ridge = new THREE.Mesh(ridgeGeo, mats.mountainCanopy);
  ridge.position.set(0, 0, 126);
  scene.add(ridge);

  // Layered Hillside Tropical Canopy Clusters (alpha-tested leafy foliage cards — zero low-poly facets!)
  {
    const rngH = makeBotanicalRng(5501);
    const hillFoliageTex = createTropicalSprayTexture('canopy', 5511);
    // Build crossed-card organic leafy tree crown cluster (3 intersecting arched cards)
    const cardGeos: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const g = new THREE.PlaneGeometry(11.5, 7.2, 2, 2);
      const p = g.attributes.position;
      for (let vi = 0; vi < p.count; vi++) {
        const px = p.getX(vi);
        const py = p.getY(vi);
        p.setZ(vi, -Math.pow(px / 5.75, 2) * 1.2 - Math.pow(py / 3.6, 2) * 0.6);
      }
      g.translate(0, 3.1, 0);
      g.rotateY((k / 3) * Math.PI);
      g.computeVertexNormals();
      cardGeos.push(g);
    }
    const crownGeo = mergeIndexedGeometries(cardGeos);
    const crownMat = new THREE.MeshStandardMaterial({
      map: hillFoliageTex,
      alphaTest: 0.42,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const crownCount = 260;
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, crownCount);
    const dummy = new THREE.Object3D();
    const colTmp = new THREE.Color();
    for (let i = 0; i < crownCount; i++) {
      const rx = -210 + rngH() * 420;
      const rzLocal = -68 + rngH() * 165;
      const ry = ridgeHeightAt(rx, rzLocal);
      const tDist = Math.max(0, (rzLocal + 110) / 220);
      dummy.position.set(rx, Math.max(0.5, ry - 0.8), 126 + rzLocal);
      const sc = 0.72 + rngH() * 1.18;
      // Slightly taller silhouette near ridge crest (evoking Pupukea ironwood/Cook pine tree line)
      const tall = tDist > 0.62 ? 1.25 + rngH() * 0.55 : 0.75 + rngH() * 0.35;
      dummy.scale.set(sc, sc * tall, sc);
      dummy.rotation.y = rngH() * Math.PI * 2;
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      const pick = rngH();
      const haze = Math.pow(tDist, 1.6) * 0.32;
      let rr = pick < 0.38 ? 0.55 : pick < 0.75 ? 0.74 : 0.86;
      let gg = pick < 0.38 ? 0.66 : pick < 0.75 ? 0.82 : 0.92;
      let bb = pick < 0.38 ? 0.52 : pick < 0.75 ? 0.62 : 0.74;
      rr = rr * (1 - haze) + 0.68 * haze;
      gg = gg * (1 - haze) + 0.80 * haze;
      bb = bb * (1 - haze) + 0.90 * haze;
      colTmp.setRGB(rr, gg, bb);
      crowns.setColorAt(i, colTmp);
    }
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    scene.add(crowns);
  }

  // Round 22: Dedicated high-relief ringed Hawaiian coconut palm bark PBR (mats.palmBark, normalScale 1.8)
  const palmTrunkMat = mats.palmBark;
  const palmFrondUpperMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const palmFrondLowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3e20, roughness: 0.76 });

  const palmSpecs: [number, number, number, number, number, number][] = [
    [-21.4, -21.6, 9.6, -1.6, -1.8, 1],
    [-12.6, -21.4, 11.4, 1.1, -2.2, 2],
    [-8.8, -21.2, 8.8, -1.2, -1.4, 3],
    [-4.8, -21.5, 10.6, -0.8, -2.3, 4],
    [2.6, -19.8, 9.8, 1.4, -1.9, 5],
    [7.4, -18.8, 12.0, 1.8, -2.1, 6],
    [13.4, -19.2, 10.4, 0.9, -1.8, 7],
    [20.8, -17.8, 11.6, 2.2, -1.5, 8],
    [24.5, -14.2, 9.4, 1.9, -0.8, 9],
    [-23.5, -12.5, 10.8, -2.1, -1.2, 10],
    [-18.8, 11.2, 10.2, -1.4, 1.2, 11],
    [8.8, 13.5, 11.5, 1.2, 1.4, 12],
    [24.2, 5.4, 11.2, 0.9, 1.1, 13],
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
    // Far-west & far-east Velzyland coastal horizon coconut palm clusters framing neighboring parcels
    [-55.5, -14.5, 12.2, -2.0, -1.6, 23],
    [-61.0, 12.5, 11.4, -1.4, 0.9, 24],
    [-77.5, -11.0, 13.2, -2.3, -1.5, 25],
    [-82.0, 9.5, 11.8, -1.6, 1.1, 26],
    [-91.5, -3.5, 12.6, -1.9, -0.8, 27],
    [54.0, -14.0, 12.0, 2.1, -1.5, 28],
    [60.5, 11.0, 11.6, 1.5, 1.0, 29],
    [76.0, -10.5, 12.8, 2.2, -1.4, 30],
    [84.5, 8.0, 11.5, 1.6, 0.9, 31],
  ];

  const palmCrowns: THREE.Object3D[] = [];
  const palmTrunks: THREE.Object3D[] = [];
  for (const [x, z, h, lx, lz, seed] of palmSpecs) {
    const palm = createCoconutPalm(h, lx, lz, seed, palmTrunkMat, palmFrondUpperMat, palmFrondLowerMat, coconutMat);
    palm.position.set(x, 0, z);
    palm.userData.swayPhase = seed * 1.37 + x * 0.08 + z * 0.05;
    scene.add(palm);
    palmTrunks.push(palm);
    if (palm.children[1]) palmCrowns.push(palm.children[1]);
  }

  createTropicalShrubBelt(scene);
  createHawaiianAccentBotanicals(scene);
  createCoastalDuneAccents(scene);
  const offshoreSurfers = createVelzylandBeachDetails(scene, mats, shoreZAt);
  createSurfboardRack(scene, mats.teakDeck);
  createPupukeaPerimeterLandscaping(scene, mats);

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
    [-9.2, 0.35, -21.6, 0.92],
    [-8.3, 0.25, -22.1, 0.58],
    [-10.1, 0.22, -22.2, 0.46],
    [4.4, 0.35, -15.8, 0.82],
    [5.3, 0.22, -16.3, 0.48],
    [15.8, 0.34, -16.6, 0.78],
    [16.6, 0.24, -17.3, 0.52],
    [21.6, 0.32, -16.2, 0.68],
    [-6.8, 0.28, 11.65, 0.45],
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
    // Low Velzyland ocean-horizon trade-wind cumulus banks (visible from Main Lanai & Dollhouse)
    [-210, 42, -285, 102, 0.38],
    [-125, 48, -310, 118, 0.36],
    [-35, 40, -320, 108, 0.34],
    [52, 46, -295, 114, 0.37],
    [148, 44, -270, 106, 0.38],
    [235, 52, -210, 94, 0.42],
    [-245, 50, -175, 88, 0.40],
    // Mid-level sunlit North Shore cumulus deck
    [-165, 72, -270, 110, 0.38],
    [-55, 80, -305, 130, 0.34],
    [68, 76, -285, 122, 0.35],
    [175, 74, -235, 104, 0.38],
    // High sunlit alto-cumulus veil
    [-110, 112, -350, 158, 0.26],
    [95, 118, -340, 162, 0.25],
    // Mauka & Arrival sky cumulus banks (visible behind house in Arrival Garden shot)
    [-215, 56, 135, 102, 0.36],
    [-120, 62, 210, 116, 0.34],
    [-22, 54, 240, 112, 0.34],
    [82, 60, 225, 118, 0.34],
    [185, 58, 155, 100, 0.36],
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

  // Round 27/37: Permit A001 True North (27.8° off +X toward -Z sea) solar azimuth & Pupukea (21.65° N) ocean-sunset math
  let currentSolarInfo: SolarInfo = { hour: 15.2, altDeg: 50.4, azDeg: 294, preset: 'midday' };
  let lastScrubPmremBucket = -1;

  function computeTrueNorthSunVec(solarHour: number, out: THREE.Vector3): { altDeg: number; azDeg: number } {
    const NORTH = (27.8 * Math.PI) / 180;
    const NX = Math.cos(NORTH), NZ = -Math.sin(NORTH);
    const EX = Math.sin(NORTH), EZ = Math.cos(NORTH);
    const LAT = (21.65 * Math.PI) / 180;
    const DECL = (18.0 * Math.PI) / 180;
    const NOON = 12.4;
    const H = ((solarHour - NOON) * 15 * Math.PI) / 180;
    const sinAlt = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H);
    const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
    const az = Math.atan2(
      -Math.cos(DECL) * Math.sin(H),
      Math.cos(LAT) * Math.sin(DECL) - Math.sin(LAT) * Math.cos(DECL) * Math.cos(H)
    );
    const n = Math.cos(az) * Math.cos(alt);
    const e = Math.sin(az) * Math.cos(alt);
    out.set(NX * n + EX * e, Math.sin(alt), NZ * n + EZ * e).normalize();
    const altDeg = (alt * 180) / Math.PI;
    const azDeg = (((az * 180) / Math.PI) % 360 + 360) % 360;
    return { altDeg, azDeg };
  }

  function applyTimePreset(preset: TimePreset) {
    const cfg = TIME_CONFIGS[preset];
    const { altDeg, azDeg } = computeTrueNorthSunVec(cfg.solarHour, sunVec);
    currentSolarInfo = { hour: cfg.solarHour, altDeg, azDeg, preset };
    lastScrubPmremBucket = -1;

    skyUniforms.uZenith.value.setRGB(...cfg.skyZenith);
    skyUniforms.uHorizon.value.setRGB(...cfg.skyHorizon);
    skyUniforms.uGround.value.setRGB(...cfg.skyGround);
    skyUniforms.uSunCol.value.setHex(cfg.sunColor);
    skyUniforms.uSunDir.value.copy(sunVec);
    // Smooth sun-altitude-driven golden-hour & twilight response (0.0 at crisp midday 50.4°!)
    const sunAltDeg = Math.asin(THREE.MathUtils.clamp(sunVec.y, -1, 1)) * (180 / Math.PI);
    const sunsetFactor = THREE.MathUtils.smoothstep(22.0 - sunAltDeg, 0.0, 20.0);
    const twilightRamp = THREE.MathUtils.smoothstep(18.0 - sunAltDeg, 0.0, 17.5);
    skyUniforms.uSunsetFactor.value = sunsetFactor;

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
    oceanUniforms.uSunsetFactor.value = sunsetFactor;

    cloudUniforms.uLitColor.value.setHex(cfg.cloudLit);
    cloudUniforms.uRimColor.value.setHex(cfg.cloudRim);
    cloudUniforms.uShadowColor.value.setHex(cfg.cloudShadow);
    cloudUniforms.uSunDir.value.copy(sunVec);
    cloudUniforms.uOpacity.value = cfg.cloudOpacity;

    neighborWindowMat.emissiveIntensity = cfg.neighborGlow;

    // Round 30: Smooth sun-altitude-driven 2700K architectural lighting ramp (0.0 ramp = exact crisp midday baseline)
    const blueHourFactor = THREE.MathUtils.smoothstep(5.5 - sunAltDeg, 0.0, 5.5);
    const archMult = THREE.MathUtils.lerp(0.22, 2.65, twilightRamp);
    const bounceMult = THREE.MathUtils.lerp(1.0, 0.18, twilightRamp);
    const coveCol = new THREE.Color(0xffdfaa).lerp(new THREE.Color(0xffb454), twilightRamp);
    mats.coveGlow.emissive.copy(coveCol);
    mats.coveGlow.emissiveIntensity = THREE.MathUtils.lerp(1.25, 3.45, twilightRamp);
    const poolGlowVal = THREE.MathUtils.lerp(0.0, 1.0, twilightRamp) + blueHourFactor * 0.25;
    poolUniforms.uPoolGlow.value = poolGlowVal;
    poolLedLensMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 4.4, Math.min(1, twilightRamp * 0.72 + blueHourFactor * 0.45));
    poolLedHaloMat.opacity = THREE.MathUtils.lerp(0.0, 0.42, Math.min(1, twilightRamp * 0.65 + blueHourFactor * 0.50));
    const poolLightMult = Math.min(1.25, twilightRamp * 0.60 + blueHourFactor * 0.65);
    for (const pl of poolUnderLights) {
      pl.light.intensity = pl.baseIntensity * poolLightMult;
    }
    starMat.opacity = blueHourFactor * 0.78;
    starField.visible = starMat.opacity > 0.01;
    mats.aquaBacksplash.emissiveIntensity = THREE.MathUtils.lerp(0.40, 1.35, twilightRamp);
    uplightLensMat.emissiveIntensity = THREE.MathUtils.lerp(0.45, 2.85, twilightRamp);
    for (const item of interiorLights) {
      item.light.intensity = item.baseIntensity * cfg.interiorGlow;
    }
    for (const item of bounceLights) {
      item.light.intensity = item.baseIntensity * bounceMult;
    }
    for (const item of archLights) {
      item.light.intensity = item.baseIntensity * archMult;
    }
  }

  applyTimePreset('midday');

  function update(elapsed: number) {
    oceanUniforms.uTime.value = elapsed;
    for (let i = 0; i < offshoreSurfers.length; i++) {
      const s = offshoreSurfers[i];
      s.group.position.y = s.baseY + Math.sin(elapsed * 0.95 + s.phase) * 0.11;
      s.group.rotation.x = Math.cos(elapsed * 0.95 + s.phase) * 0.07;
      s.group.rotation.z = Math.sin(elapsed * 0.62 + s.phase) * 0.05;
    }
    poolUniforms.uTime.value = elapsed;

    // Gentle multi-harmonic North Shore NE trade-wind sway (low-amplitude, smooth, phase-offset)
    const tradeGust = 0.78 + 0.22 * Math.sin(elapsed * 0.27);
    for (const palm of palmTrunks) {
      const ph = palm.userData.swayPhase || 0;
      // Subtle lower-trunk flex in the trade wind
      palm.rotation.z = Math.sin(elapsed * 0.52 + ph) * 0.011 * tradeGust;
      palm.rotation.x = Math.cos(elapsed * 0.41 + ph * 1.2) * 0.008 * tradeGust;
    }
    for (const crown of palmCrowns) {
      const ph = crown.userData.swayPhase || 0;
      // Primary trade-wind swell + softer secondary frond flutter
      crown.rotation.z =
        (Math.sin(elapsed * 0.68 + ph) * 0.036 + Math.sin(elapsed * 1.42 + ph * 1.9) * 0.011) * tradeGust;
      crown.rotation.x =
        (Math.cos(elapsed * 0.54 + ph * 1.3) * 0.024 + Math.cos(elapsed * 1.18 + ph * 0.7) * 0.008) * tradeGust;
      crown.rotation.y = Math.sin(elapsed * 0.38 + ph * 0.85) * 0.018 * tradeGust;
    }

    for (const c of clouds) {
      c.mesh.position.x += c.speed * 0.011;
      if (c.mesh.position.x > 290) c.mesh.position.x = -290;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.14 + c.phase) * 0.45;
      c.mesh.lookAt(0, c.mesh.position.y * 0.65, 0);
    }
  }

  let lastBlendPmremBucket = -1;
  const tmpColA = new THREE.Color();
  const tmpColB = new THREE.Color();

  function setTimeBlend(from: TimePreset, to: TimePreset, rawT: number) {
    const t = THREE.MathUtils.clamp(rawT, 0, 1);
    if (t <= 0.001) {
      lastBlendPmremBucket = -1;
      applyTimePreset(from);
      return;
    }
    if (t >= 0.999) {
      lastBlendPmremBucket = -1;
      applyTimePreset(to);
      return;
    }
    const a = TIME_CONFIGS[from];
    const b = TIME_CONFIGS[to];
    const solarHour = THREE.MathUtils.lerp(a.solarHour, b.solarHour, t);
    computeTrueNorthSunVec(solarHour, sunVec);

    skyUniforms.uZenith.value.setRGB(
      THREE.MathUtils.lerp(a.skyZenith[0], b.skyZenith[0], t),
      THREE.MathUtils.lerp(a.skyZenith[1], b.skyZenith[1], t),
      THREE.MathUtils.lerp(a.skyZenith[2], b.skyZenith[2], t)
    );
    skyUniforms.uHorizon.value.setRGB(
      THREE.MathUtils.lerp(a.skyHorizon[0], b.skyHorizon[0], t),
      THREE.MathUtils.lerp(a.skyHorizon[1], b.skyHorizon[1], t),
      THREE.MathUtils.lerp(a.skyHorizon[2], b.skyHorizon[2], t)
    );
    skyUniforms.uGround.value.setRGB(
      THREE.MathUtils.lerp(a.skyGround[0], b.skyGround[0], t),
      THREE.MathUtils.lerp(a.skyGround[1], b.skyGround[1], t),
      THREE.MathUtils.lerp(a.skyGround[2], b.skyGround[2], t)
    );
    tmpColA.setHex(a.sunColor).lerp(tmpColB.setHex(b.sunColor), t);
    skyUniforms.uSunCol.value.copy(tmpColA);
    skyUniforms.uSunDir.value.copy(sunVec);

    const sunAltDeg = Math.asin(THREE.MathUtils.clamp(sunVec.y, -1, 1)) * (180 / Math.PI);
    const sunsetFactor = THREE.MathUtils.smoothstep(22.0 - sunAltDeg, 0.0, 20.0);
    const twilightRamp = THREE.MathUtils.smoothstep(18.0 - sunAltDeg, 0.0, 17.5);
    skyUniforms.uSunsetFactor.value = sunsetFactor;

    // Quantize PMREM env-map rebuild to 3 smooth steps during live tour blend so framerate stays silky 60fps
    const bucket = Math.floor(t * 3);
    if (bucket !== lastBlendPmremBucket) {
      lastBlendPmremBucket = bucket;
      const skyScene = new THREE.Scene();
      const skyClone = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), skyMat);
      skyScene.add(skyClone);
      if (envRT) envRT.dispose();
      envRT = pmrem.fromScene(skyScene, 0.04);
      scene.environment = envRT.texture;
    }

    sunLight.position.copy(sunVec).multiplyScalar(58).add(new THREE.Vector3(2, 0, -2));
    sunLight.color.copy(tmpColA);
    sunLight.intensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);

    hemiLight.color.setHex(a.hemiSky).lerp(tmpColB.setHex(b.hemiSky), t);
    hemiLight.groundColor.setHex(a.hemiGround).lerp(tmpColB.setHex(b.hemiGround), t);
    hemiLight.intensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);

    fog.color.setHex(a.fogColor).lerp(tmpColB.setHex(b.fogColor), t);
    fog.density = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t);

    oceanUniforms.uSunDir.value.copy(sunVec);
    oceanUniforms.uSunColor.value.copy(tmpColA);
    oceanUniforms.uDeepColor.value.setRGB(
      THREE.MathUtils.lerp(a.oceanDeep[0], b.oceanDeep[0], t),
      THREE.MathUtils.lerp(a.oceanDeep[1], b.oceanDeep[1], t),
      THREE.MathUtils.lerp(a.oceanDeep[2], b.oceanDeep[2], t)
    );
    oceanUniforms.uShallowColor.value.setRGB(
      THREE.MathUtils.lerp(a.oceanShallow[0], b.oceanShallow[0], t),
      THREE.MathUtils.lerp(a.oceanShallow[1], b.oceanShallow[1], t),
      THREE.MathUtils.lerp(a.oceanShallow[2], b.oceanShallow[2], t)
    );
    oceanUniforms.uReefColor.value.setRGB(
      THREE.MathUtils.lerp(a.oceanReef[0], b.oceanReef[0], t),
      THREE.MathUtils.lerp(a.oceanReef[1], b.oceanReef[1], t),
      THREE.MathUtils.lerp(a.oceanReef[2], b.oceanReef[2], t)
    );
    oceanUniforms.uSkyZenith.value.copy(skyUniforms.uZenith.value);
    oceanUniforms.uSkyHorizon.value.copy(skyUniforms.uHorizon.value);
    oceanUniforms.uSunsetFactor.value = sunsetFactor;

    cloudUniforms.uLitColor.value.setHex(a.cloudLit).lerp(tmpColB.setHex(b.cloudLit), t);
    cloudUniforms.uRimColor.value.setHex(a.cloudRim).lerp(tmpColB.setHex(b.cloudRim), t);
    cloudUniforms.uShadowColor.value.setHex(a.cloudShadow).lerp(tmpColB.setHex(b.cloudShadow), t);
    cloudUniforms.uSunDir.value.copy(sunVec);
    cloudUniforms.uOpacity.value = THREE.MathUtils.lerp(a.cloudOpacity, b.cloudOpacity, t);

    neighborWindowMat.emissiveIntensity = THREE.MathUtils.lerp(a.neighborGlow, b.neighborGlow, t);

    const blueHourFactor = THREE.MathUtils.smoothstep(5.5 - sunAltDeg, 0.0, 5.5);
    const archMult = THREE.MathUtils.lerp(0.22, 2.65, twilightRamp);
    const bounceMult = THREE.MathUtils.lerp(1.0, 0.18, twilightRamp);
    const coveCol = new THREE.Color(0xffdfaa).lerp(new THREE.Color(0xffb454), twilightRamp);
    mats.coveGlow.emissive.copy(coveCol);
    mats.coveGlow.emissiveIntensity = THREE.MathUtils.lerp(1.25, 3.45, twilightRamp);
    const poolGlowVal = THREE.MathUtils.lerp(0.0, 1.0, twilightRamp) + blueHourFactor * 0.25;
    poolUniforms.uPoolGlow.value = poolGlowVal;
    poolLedLensMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 4.4, Math.min(1, twilightRamp * 0.72 + blueHourFactor * 0.45));
    poolLedHaloMat.opacity = THREE.MathUtils.lerp(0.0, 0.42, Math.min(1, twilightRamp * 0.65 + blueHourFactor * 0.50));
    const poolLightMult = Math.min(1.25, twilightRamp * 0.60 + blueHourFactor * 0.65);
    for (const pl of poolUnderLights) {
      pl.light.intensity = pl.baseIntensity * poolLightMult;
    }
    starMat.opacity = blueHourFactor * 0.78;
    starField.visible = starMat.opacity > 0.01;
    mats.aquaBacksplash.emissiveIntensity = THREE.MathUtils.lerp(0.40, 1.35, twilightRamp);
    uplightLensMat.emissiveIntensity = THREE.MathUtils.lerp(0.45, 2.85, twilightRamp);
    const interiorGlow = THREE.MathUtils.lerp(a.interiorGlow, b.interiorGlow, t);
    for (const item of interiorLights) {
      item.light.intensity = item.baseIntensity * interiorGlow;
    }
    for (const item of bounceLights) {
      item.light.intensity = item.baseIntensity * bounceMult;
    }
    for (const item of archLights) {
      item.light.intensity = item.baseIntensity * archMult;
    }
  }

  function setSolarHour(rawHour: number): SolarInfo {
    const hour = THREE.MathUtils.clamp(rawHour, 6.0, 19.0);
    // Exact preset snap parity when within 0.015 hr of Midday, Golden Hour, or Blue Hour
    if (Math.abs(hour - TIME_CONFIGS.midday.solarHour) < 0.015) {
      applyTimePreset('midday');
      return currentSolarInfo;
    }
    if (Math.abs(hour - TIME_CONFIGS.golden.solarHour) < 0.015) {
      applyTimePreset('golden');
      return currentSolarInfo;
    }
    if (Math.abs(hour - TIME_CONFIGS.bluehour.solarHour) < 0.015) {
      applyTimePreset('bluehour');
      return currentSolarInfo;
    }

    let a = SOLAR_STOPS[0];
    let b = SOLAR_STOPS[SOLAR_STOPS.length - 1];
    for (let i = 0; i < SOLAR_STOPS.length - 1; i++) {
      if (hour >= SOLAR_STOPS[i].solarHour && hour <= SOLAR_STOPS[i + 1].solarHour) {
        a = SOLAR_STOPS[i];
        b = SOLAR_STOPS[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, b.solarHour - a.solarHour);
    const t = THREE.MathUtils.clamp((hour - a.solarHour) / span, 0, 1);

    const { altDeg, azDeg } = computeTrueNorthSunVec(hour, sunVec);
    currentSolarInfo = { hour, altDeg, azDeg, preset: null };

    skyUniforms.uZenith.value.setRGB(
      THREE.MathUtils.lerp(a.skyZenith[0], b.skyZenith[0], t),
      THREE.MathUtils.lerp(a.skyZenith[1], b.skyZenith[1], t),
      THREE.MathUtils.lerp(a.skyZenith[2], b.skyZenith[2], t)
    );
    skyUniforms.uHorizon.value.setRGB(
      THREE.MathUtils.lerp(a.skyHorizon[0], b.skyHorizon[0], t),
      THREE.MathUtils.lerp(a.skyHorizon[1], b.skyHorizon[1], t),
      THREE.MathUtils.lerp(a.skyHorizon[2], b.skyHorizon[2], t)
    );
    skyUniforms.uGround.value.setRGB(
      THREE.MathUtils.lerp(a.skyGround[0], b.skyGround[0], t),
      THREE.MathUtils.lerp(a.skyGround[1], b.skyGround[1], t),
      THREE.MathUtils.lerp(a.skyGround[2], b.skyGround[2], t)
    );
    tmpColA.setHex(a.sunColor).lerp(tmpColB.setHex(b.sunColor), t);
    skyUniforms.uSunCol.value.copy(tmpColA);
    skyUniforms.uSunDir.value.copy(sunVec);

    const sunsetFactor = THREE.MathUtils.smoothstep(22.0 - altDeg, 0.0, 20.0);
    const twilightRamp = THREE.MathUtils.smoothstep(18.0 - altDeg, 0.0, 17.5);
    skyUniforms.uSunsetFactor.value = sunsetFactor;

    const bucket = Math.floor(hour * 3);
    if (bucket !== lastScrubPmremBucket) {
      lastScrubPmremBucket = bucket;
      const skyScene = new THREE.Scene();
      const skyClone = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), skyMat);
      skyScene.add(skyClone);
      if (envRT) envRT.dispose();
      envRT = pmrem.fromScene(skyScene, 0.04);
      scene.environment = envRT.texture;
    }

    sunLight.position.copy(sunVec).multiplyScalar(58).add(new THREE.Vector3(2, 0, -2));
    sunLight.color.copy(tmpColA);
    sunLight.intensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);

    hemiLight.color.setHex(a.hemiSky).lerp(tmpColB.setHex(b.hemiSky), t);
    hemiLight.groundColor.setHex(a.hemiGround).lerp(tmpColB.setHex(b.hemiGround), t);
    hemiLight.intensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);

    fog.color.setHex(a.fogColor).lerp(tmpColB.setHex(b.fogColor), t);
    fog.density = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t);

    oceanUniforms.uSunDir.value.copy(sunVec);
    oceanUniforms.uSunColor.value.copy(tmpColA);
    oceanUniforms.uDeepColor.value.setRGB(
      THREE.MathUtils.lerp(a.oceanDeep[0], b.oceanDeep[0], t),
      THREE.MathUtils.lerp(a.oceanDeep[1], b.oceanDeep[1], t),
      THREE.MathUtils.lerp(a.oceanDeep[2], b.oceanDeep[2], t)
    );
    oceanUniforms.uShallowColor.value.setRGB(
      THREE.MathUtils.lerp(a.oceanShallow[0], b.oceanShallow[0], t),
      THREE.MathUtils.lerp(a.oceanShallow[1], b.oceanShallow[1], t),
      THREE.MathUtils.lerp(a.oceanShallow[2], b.oceanShallow[2], t)
    );
    oceanUniforms.uReefColor.value.setRGB(
      THREE.MathUtils.lerp(a.oceanReef[0], b.oceanReef[0], t),
      THREE.MathUtils.lerp(a.oceanReef[1], b.oceanReef[1], t),
      THREE.MathUtils.lerp(a.oceanReef[2], b.oceanReef[2], t)
    );
    oceanUniforms.uSkyZenith.value.copy(skyUniforms.uZenith.value);
    oceanUniforms.uSkyHorizon.value.copy(skyUniforms.uHorizon.value);
    oceanUniforms.uSunsetFactor.value = sunsetFactor;

    cloudUniforms.uLitColor.value.setHex(a.cloudLit).lerp(tmpColB.setHex(b.cloudLit), t);
    cloudUniforms.uRimColor.value.setHex(a.cloudRim).lerp(tmpColB.setHex(b.cloudRim), t);
    cloudUniforms.uShadowColor.value.setHex(a.cloudShadow).lerp(tmpColB.setHex(b.cloudShadow), t);
    cloudUniforms.uSunDir.value.copy(sunVec);
    cloudUniforms.uOpacity.value = THREE.MathUtils.lerp(a.cloudOpacity, b.cloudOpacity, t);

    neighborWindowMat.emissiveIntensity = THREE.MathUtils.lerp(a.neighborGlow, b.neighborGlow, t);

    const blueHourFactor = THREE.MathUtils.smoothstep(5.5 - altDeg, 0.0, 5.5);
    const archMult = THREE.MathUtils.lerp(0.22, 2.65, twilightRamp);
    const bounceMult = THREE.MathUtils.lerp(1.0, 0.18, twilightRamp);
    const coveCol = new THREE.Color(0xffdfaa).lerp(new THREE.Color(0xffb454), twilightRamp);
    mats.coveGlow.emissive.copy(coveCol);
    mats.coveGlow.emissiveIntensity = THREE.MathUtils.lerp(1.25, 3.45, twilightRamp);
    const poolGlowVal = THREE.MathUtils.lerp(0.0, 1.0, twilightRamp) + blueHourFactor * 0.25;
    poolUniforms.uPoolGlow.value = poolGlowVal;
    poolLedLensMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 4.4, Math.min(1, twilightRamp * 0.72 + blueHourFactor * 0.45));
    poolLedHaloMat.opacity = THREE.MathUtils.lerp(0.0, 0.42, Math.min(1, twilightRamp * 0.65 + blueHourFactor * 0.50));
    const poolLightMult = Math.min(1.25, twilightRamp * 0.60 + blueHourFactor * 0.65);
    for (const pl of poolUnderLights) {
      pl.light.intensity = pl.baseIntensity * poolLightMult;
    }
    starMat.opacity = blueHourFactor * 0.78;
    starField.visible = starMat.opacity > 0.01;
    mats.aquaBacksplash.emissiveIntensity = THREE.MathUtils.lerp(0.40, 1.35, twilightRamp);
    uplightLensMat.emissiveIntensity = THREE.MathUtils.lerp(0.45, 2.85, twilightRamp);
    const interiorGlow = THREE.MathUtils.lerp(a.interiorGlow, b.interiorGlow, t);
    for (const item of interiorLights) {
      item.light.intensity = item.baseIntensity * interiorGlow;
    }
    for (const item of bounceLights) {
      item.light.intensity = item.baseIntensity * bounceMult;
    }
    for (const item of archLights) {
      item.light.intensity = item.baseIntensity * archMult;
    }

    return currentSolarInfo;
  }

  function getSolarInfo(): SolarInfo {
    return currentSolarInfo;
  }

  return { applyTimePreset, setTimeBlend, setSolarHour, getSolarInfo, update };
}

// Round 33: West & South Pupukea Perimeter Landscaping Polish
// Sculptural Hawaiian Plumeria trees, Red Ginger / Heliconia accent pockets,
// weathered mossy lava-rock cap stones & Kupukupu groundcover ferns softening wall-to-lawn transitions.
function createPupukeaPerimeterLandscaping(scene: THREE.Scene, mats: MaterialLibrary) {
  const group = new THREE.Group();
  group.name = 'PupukeaPerimeterLandscaping';

  // Shared materials
  const plumeriaBarkMat = new THREE.MeshStandardMaterial({ color: 0x8d8273, roughness: 0.86, metalness: 0.02 });
  const plumeriaLeafMat = new THREE.MeshStandardMaterial({ color: 0x2c6028, roughness: 0.44, side: THREE.DoubleSide });
  const plumeriaPetalMat = new THREE.MeshStandardMaterial({ color: 0xfdf8eb, roughness: 0.42, side: THREE.DoubleSide });
  const plumeriaCenterMat = new THREE.MeshStandardMaterial({ color: 0xf2ba2e, roughness: 0.40 });

  const gingerLeafMat = new THREE.MeshStandardMaterial({ color: 0x245824, roughness: 0.46, side: THREE.DoubleSide });
  const redGingerBractMat = new THREE.MeshStandardMaterial({ color: 0xc92228, roughness: 0.38 });
  const redGingerTipMat = new THREE.MeshStandardMaterial({ color: 0xe64638, roughness: 0.40 });
  const heliconiaBractMat = new THREE.MeshStandardMaterial({ color: 0xd9361c, roughness: 0.42 });
  const heliconiaGoldMat = new THREE.MeshStandardMaterial({ color: 0xf2bf2c, roughness: 0.44 });

  const mossyLavaMat = new THREE.MeshStandardMaterial({ color: 0x47493f, roughness: 0.93, metalness: 0.02 });
  const mossCapAccentMat = new THREE.MeshStandardMaterial({ color: 0x3f5434, roughness: 0.90, metalness: 0.0 });
  const fernFrondMat = new THREE.MeshStandardMaterial({ color: 0x3e762c, roughness: 0.56, side: THREE.DoubleSide });
  const fernFrondLightMat = new THREE.MeshStandardMaterial({ color: 0x518c34, roughness: 0.54, side: THREE.DoubleSide });

  // Reusable arched obovate leaf geometry for Plumeria
  const plumLeafGeo = new THREE.PlaneGeometry(0.14, 0.38, 1, 3);
  const plp = plumLeafGeo.attributes.position;
  for (let i = 0; i < plp.count; i++) {
    const t = THREE.MathUtils.clamp((plp.getY(i) + 0.19) / 0.38, 0, 1);
    const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI);
    plp.setX(i, plp.getX(i) * (0.25 + widthProfile * 0.85));
    plp.setZ(i, Math.sin(t * Math.PI) * 0.045 - t * t * 0.03);
  }
  plumLeafGeo.translate(0, 0.19, 0);
  plumLeafGeo.computeVertexNormals();

  // Reusable 5-petal Plumeria blossom cluster geometry
  const petalGeo = new THREE.PlaneGeometry(0.038, 0.068, 1, 2);
  petalGeo.translate(0, 0.034, 0);
  const blossomCenterGeo = new THREE.SphereGeometry(0.018, 6, 5);

  function addPlumeriaTree(x: number, z: number, scale: number, seed: number) {
    const tree = new THREE.Group();
    tree.position.set(x, 0.0, z);
    tree.rotation.y = seed * 1.7;

    // Sculptural gnarled lower trunk
    const trunkH = 1.25 * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.105 * scale, 0.155 * scale, trunkH, 8), plumeriaBarkMat);
    trunk.position.y = trunkH * 0.5;
    trunk.rotation.z = Math.sin(seed) * 0.08;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // 4 primary ascending forked limbs -> 2 secondary twigs each with terminal leaf + creamy-gold blossom rosettes
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + seed * 0.6;
      const limbLen = (1.15 + (i % 2) * 0.25) * scale;
      const tilt = 0.44 + (i % 3) * 0.10;
      const limbGroup = new THREE.Group();
      limbGroup.position.set(0, trunkH * 0.92, 0);
      limbGroup.rotation.y = ang;

      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.062 * scale, 0.088 * scale, limbLen, 7), plumeriaBarkMat);
      limb.position.set(Math.sin(tilt) * limbLen * 0.5, Math.cos(tilt) * limbLen * 0.5, 0);
      limb.rotation.z = -tilt;
      limb.castShadow = true;
      limbGroup.add(limb);

      const tipX = Math.sin(tilt) * limbLen;
      const tipY = Math.cos(tilt) * limbLen;

      // Secondary Y-fork twigs
      for (let j = 0; j < 2; j++) {
        const subAng = (j === 0 ? -0.58 : 0.58) + (i % 2) * 0.12;
        const subLen = (0.72 + j * 0.14) * scale;
        const subTilt = 0.36 + j * 0.14;
        const twigWrap = new THREE.Group();
        twigWrap.position.set(tipX, tipY, 0);
        twigWrap.rotation.y = subAng;

        const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * scale, 0.052 * scale, subLen, 6), plumeriaBarkMat);
        twig.position.set(Math.sin(subTilt) * subLen * 0.5, Math.cos(subTilt) * subLen * 0.5, 0);
        twig.rotation.z = -subTilt;
        twig.castShadow = true;
        twigWrap.add(twig);

        // Terminal glossy leaf rosette + creamy-white & golden-center Plumeria blossom cluster
        const crown = new THREE.Group();
        crown.position.set(Math.sin(subTilt) * subLen, Math.cos(subTilt) * subLen, 0);
        for (let l = 0; l < 10; l++) {
          const la = (l / 10) * Math.PI * 2 + j * 0.4;
          const leaf = new THREE.Mesh(plumLeafGeo, plumeriaLeafMat);
          leaf.scale.setScalar(scale * (0.88 + (l % 3) * 0.12));
          leaf.rotation.order = 'YXZ';
          leaf.rotation.y = la;
          leaf.rotation.x = 0.72 + (l % 2) * 0.22;
          leaf.castShadow = true;
          crown.add(leaf);
        }
        // 3 creamy-white 5-petal flowers per twig tip
        for (let f = 0; f < 3; f++) {
          const fa = (f / 4) * Math.PI * 2 + i;
          const flower = new THREE.Group();
          flower.position.set(Math.cos(fa) * 0.08 * scale, (0.09 + (f % 2) * 0.04) * scale, Math.sin(fa) * 0.08 * scale);
          flower.rotation.set(0.25 * Math.cos(fa), fa, 0.25 * Math.sin(fa));
          const center = new THREE.Mesh(blossomCenterGeo, plumeriaCenterMat);
          center.scale.setScalar(scale);
          flower.add(center);
          for (let p = 0; p < 5; p++) {
            const petal = new THREE.Mesh(petalGeo, plumeriaPetalMat);
            petal.scale.setScalar(scale * 1.15);
            petal.rotation.order = 'YXZ';
            petal.rotation.y = (p / 5) * Math.PI * 2;
            petal.rotation.x = 1.12;
            flower.add(petal);
          }
          crown.add(flower);
        }
        twigWrap.add(crown);
        limbGroup.add(twigWrap);
      }
      tree.add(limbGroup);
    }

    group.add(tree);
  }

  // Sculptural Plumeria trees framing south arrival border & west lot perimeter (cleanly outside all camera rays & routes)
  const plumeriaSpecs: [number, number, number, number][] = [
    [8.8, 17.6, 1.06, 0.4],     // South-east courtyard lawn flank (visible right of arrival bridge)
    [5.8, 20.6, 0.94, 2.7],     // South-east lawn garden border framing the stepping-stone court
    [-21.2, 14.2, 1.02, 1.8],   // Far-west perimeter beyond coral-gravel drive
    [-18.8, 4.8, 1.12, 3.5],    // West lot perimeter beside Guest Wing (visible in Dollhouse)
    [-18.4, -7.8, 1.04, 4.9],   // North-west oceanfront perimeter (visible in Dollhouse)
  ];
  for (const [px, pz, sc, sd] of plumeriaSpecs) {
    addPlumeriaTree(px, pz, sc, sd);
  }

  // Reusable arching lanceolate leaf geometry for Red Ginger, Heliconia & Groundcover Ferns
  const lanceGeo = new THREE.PlaneGeometry(0.16, 0.62, 1, 4);
  const lp = lanceGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const t = THREE.MathUtils.clamp((lp.getY(i) + 0.31) / 0.62, 0, 1);
    const taper = Math.sin(Math.pow(t, 0.78) * Math.PI);
    lp.setX(i, lp.getX(i) * (0.18 + taper * 0.92));
    lp.setZ(i, t * t * 0.16);
  }
  lanceGeo.translate(0, 0.31, 0);
  lanceGeo.computeVertexNormals();

  // Red Ginger (Alpinia purpurata) & Heliconia tropical accent pockets
  const gingerPockets: [number, number, number, 'ginger' | 'heliconia'][] = [
    // South base of west moss-rock retaining wall (clear of cascade x=-2..2)
    [-10.45, 11.52, 0.96, 'ginger'],
    [-8.65, 11.56, 1.04, 'heliconia'],
    [-6.65, 11.54, 0.92, 'ginger'],
    [-4.95, 11.52, 0.88, 'heliconia'],
    // South base of east moss-rock retaining wall
    [4.65, 11.45, 0.96, 'ginger'],
    [6.45, 11.48, 1.05, 'heliconia'],
    [8.25, 11.46, 0.94, 'ginger'],
    // South courtyard lawn border & west perimeter pockets
    [5.2, 19.8, 1.06, 'ginger'],
    [6.6, 20.8, 1.00, 'heliconia'],
    [7.8, 18.6, 1.10, 'ginger'],
    [9.4, 16.4, 1.02, 'heliconia'],
    [-18.0, 2.2, 1.15, 'ginger'],
    [-17.8, -3.4, 1.08, 'heliconia'],
    [-18.4, 6.2, 1.05, 'ginger'],
  ];

  gingerPockets.forEach(([gx, gz, sc, kind], idx) => {
    const clump = new THREE.Group();
    clump.position.set(gx, 0.01, gz);
    // 6 lush arching tropical leaves
    for (let l = 0; l < 6; l++) {
      const ang = (l / 6) * Math.PI * 2 + idx * 0.7;
      const leaf = new THREE.Mesh(lanceGeo, gingerLeafMat);
      leaf.scale.set(sc * 0.95, sc * (0.95 + (l % 3) * 0.16), sc);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = ang;
      leaf.rotation.x = 0.36 + (l % 2) * 0.22;
      leaf.castShadow = true;
      clump.add(leaf);
    }
    // 2-3 vivid floral spikes rising cleanly above the foliage
    const spikes = kind === 'ginger' ? 3 : 2;
    for (let s = 0; s < spikes; s++) {
      const sa = s * 2.1 + idx;
      const r = 0.12 * sc;
      const stemH = (0.58 + (s % 2) * 0.16) * sc;
      const spikeGroup = new THREE.Group();
      spikeGroup.position.set(Math.cos(sa) * r, stemH, Math.sin(sa) * r);
      spikeGroup.rotation.set(Math.sin(sa) * 0.16, sa, -Math.cos(sa) * 0.18);

      if (kind === 'ginger') {
        // Layered crimson Red Ginger pinecone inflorescence
        const lower = new THREE.Mesh(new THREE.ConeGeometry(0.055 * sc, 0.19 * sc, 6), redGingerBractMat);
        spikeGroup.add(lower);
        const upper = new THREE.Mesh(new THREE.ConeGeometry(0.040 * sc, 0.14 * sc, 6), redGingerTipMat);
        upper.position.y = 0.09 * sc;
        spikeGroup.add(upper);
      } else {
        // Lobster-claw Heliconia tiered red-gold bracts
        for (let b = 0; b < 3; b++) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.038 * sc, 0.16 * sc, 5), b === 2 ? heliconiaGoldMat : heliconiaBractMat);
          claw.position.set((b % 2 === 0 ? 0.035 : -0.035) * sc, b * 0.075 * sc, 0);
          claw.rotation.z = b % 2 === 0 ? -0.58 : 0.58;
          spikeGroup.add(claw);
        }
      }
      clump.add(spikeGroup);
    }
    group.add(clump);
  });

  // Weathered mossy lava-rock cap/border stones & Kupukupu groundcover ferns softening wall-to-lawn transitions
  const lavaRockGeo = new THREE.DodecahedronGeometry(0.32, 1);
  const lrp = lavaRockGeo.attributes.position;
  for (let i = 0; i < lrp.count; i++) {
    const rx = lrp.getX(i), ry = lrp.getY(i), rz = lrp.getZ(i);
    const n = 0.84 + Math.sin(rx * 9.5 + rz * 7.2) * 0.14 + Math.cos(ry * 11.0) * 0.08;
    lrp.setXYZ(i, rx * n * 1.25, ry * n * 0.56, rz * n * 1.05);
  }
  lavaRockGeo.computeVertexNormals();

  const capStoneSpots: [number, number, number, number][] = [
    // Softening base of west moss-rock retaining wall
    [-11.4, 11.58, 0.95, 0.2],
    [-9.5, 11.62, 1.08, 1.1],
    [-7.5, 11.58, 0.88, 2.3],
    [-5.8, 11.62, 1.02, 0.8],
    [-4.3, 11.55, 0.86, 1.7],
    // Softening base of east moss-rock retaining wall
    [4.1, 11.48, 0.92, 0.6],
    [5.6, 11.54, 1.06, 2.0],
    [7.4, 11.52, 0.96, 1.3],
    [9.1, 11.48, 1.04, 2.8],
    // South courtyard lawn transition border stones
    [-9.6, 21.4, 1.12, 0.5],
    [-6.4, 21.8, 1.06, 1.9],
    [4.6, 20.8, 1.10, 2.5],
    [7.1, 19.6, 1.14, 0.9],
    [8.4, 18.4, 1.02, 2.1],
    [9.5, 17.2, 1.16, 1.4],
    // West lot perimeter weathered lava boulders
    [-17.6, 7.8, 1.25, 0.7],
    [-17.8, 0.8, 1.32, 1.6],
    [-17.4, -5.6, 1.22, 2.9],
  ];

  capStoneSpots.forEach(([rx, rz, sc, rot], idx) => {
    const rock = new THREE.Mesh(lavaRockGeo, idx % 3 === 0 ? mossCapAccentMat : mossyLavaMat);
    rock.position.set(rx, 0.08 * sc, rz);
    rock.rotation.set(0.08, rot, -0.06);
    rock.scale.setScalar(sc);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);

    // Tuck a soft Kupukupu groundcover fern rosette right beside each border stone
    const fg = new THREE.Group();
    fg.position.set(rx + Math.cos(rot) * 0.28, 0.01, rz + Math.sin(rot) * 0.24);
    for (let b = 0; b < 7; b++) {
      const ba = (b / 7) * Math.PI * 2 + rot;
      const frond = new THREE.Mesh(lanceGeo, b % 2 === 0 ? fernFrondMat : fernFrondLightMat);
      frond.scale.set(0.58 * sc, 0.62 * sc, 0.62 * sc);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = ba;
      frond.rotation.x = 0.72 + (b % 2) * 0.24;
      frond.castShadow = true;
      fg.add(frond);
    }
    group.add(fg);
  });

  scene.add(group);
}
