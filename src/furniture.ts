import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LEVELS } from './constants';
import { MaterialLibrary, createCoastalArtTexture } from './textures';

export interface FurnitureSystem {
  update: (elapsed: number) => void;
}

// ============================================================================
// SHARED ACCENT MATERIALS & GEOMETRY HELPERS (60fps-friendly, minimal allocations)
// ============================================================================
interface AccentPalette {
  leather: THREE.MeshStandardMaterial;
  espressoLeather: THREE.MeshStandardMaterial;
  lampShade: THREE.MeshStandardMaterial;
  frostedGlass: THREE.MeshPhysicalMaterial;
  duvetCream: THREE.MeshStandardMaterial;
  throwAqua: THREE.MeshStandardMaterial;
  throwTerracotta: THREE.MeshStandardMaterial;
  throwSand: THREE.MeshStandardMaterial;
  towelCream: THREE.MeshStandardMaterial;
  towelAqua: THREE.MeshStandardMaterial;
  ceramicIvory: THREE.MeshStandardMaterial;
  ceramicTeal: THREE.MeshStandardMaterial;
  ceramicTerracotta: THREE.MeshStandardMaterial;
  ceramicCharcoal: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  foliageBright: THREE.MeshStandardMaterial;
  soilDark: THREE.MeshStandardMaterial;
  matteBlack: THREE.MeshStandardMaterial;
  bookMats: THREE.MeshStandardMaterial[];
  pillowMats: THREE.MeshStandardMaterial[];
  garmentMats: THREE.MeshStandardMaterial[];
}

// Procedural warm natural slub woven-linen lamp shade texture (512x256)
let cachedLampShadeTex: THREE.CanvasTexture | null = null;
function getWovenLinenShadeTexture(): THREE.CanvasTexture {
  if (cachedLampShadeTex) return cachedLampShadeTex;
  const W = 512;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  const rand = makeRng(2101);
  // Warm oatmeal-flax linen base with subtle vertical 2700K internal bulb warmth gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, '#d8cab4');
  grad.addColorStop(0.28, '#e8dcc7');
  grad.addColorStop(0.54, '#f0e4ce');
  grad.addColorStop(0.78, '#e6d8c0');
  grad.addColorStop(1.0, '#d4c5ad');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Fine horizontal weft slub threads
  for (let y = 0; y < H; y += 2) {
    const tone = 212 + Math.floor((rand() - 0.5) * 28);
    ctx.fillStyle = `rgba(${tone},${tone - 14},${tone - 32},${0.18 + rand() * 0.16})`;
    ctx.fillRect(0, y, W, 1);
    if (rand() < 0.35) {
      const sx = rand() * W;
      const slen = 24 + rand() * 88;
      ctx.fillStyle = 'rgba(154,136,112,0.22)';
      ctx.fillRect(sx, y, slen, 1.5);
    }
  }
  // Fine vertical warp threads
  for (let x = 0; x < W; x += 3) {
    const tone = 205 + Math.floor((rand() - 0.5) * 24);
    ctx.fillStyle = `rgba(${tone},${tone - 12},${tone - 28},0.16)`;
    ctx.fillRect(x, 0, 1, H);
  }
  // Subtle tailored rolled-linen trim bands along top & bottom drum rims
  ctx.fillStyle = 'rgba(148,132,110,0.34)';
  ctx.fillRect(0, 0, W, 6);
  ctx.fillRect(0, H - 6, W, 6);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  cachedLampShadeTex = tex;
  return tex;
}

// Procedural warm oatmeal waffle-weave organic cotton linen PBR (albedo + bump) for Bath 31 spa towels
let cachedWafflePBR: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
function getWaffleLinenPBR(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedWafflePBR) return cachedWafflePBR;
  const S = 256;
  const aCv = document.createElement('canvas');
  const bCv = document.createElement('canvas');
  aCv.width = bCv.width = S;
  aCv.height = bCv.height = S;
  const aCtx = aCv.getContext('2d')!;
  const bCtx = bCv.getContext('2d')!;
  const rand = makeRng(2107);
  // Warm oatmeal organic cotton ridges
  aCtx.fillStyle = '#ddd0bc';
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#e0e0e0';
  bCtx.fillRect(0, 0, S, S);
  const cell = 8;
  for (let y = 0; y < S; y += cell) {
    for (let x = 0; x < S; x += cell) {
      const jitter = (rand() - 0.5) * 8;
      // Recessed waffle pocket
      aCtx.fillStyle = `rgb(${Math.round(196 + jitter)},${Math.round(181 + jitter)},${Math.round(160 + jitter)})`;
      aCtx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      // Inner pocket shadow
      aCtx.fillStyle = 'rgba(136,121,102,0.32)';
      aCtx.fillRect(x + 2, y + 2, cell - 4, 1);
      aCtx.fillRect(x + 2, y + 2, 1, cell - 4);
      // Matching recessed bump cell
      bCtx.fillStyle = '#686868';
      bCtx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      bCtx.fillStyle = '#9a9a9a';
      bCtx.fillRect(x + 1, y + 1, cell - 2, 1);
      bCtx.fillRect(x + 1, y + 1, 1, cell - 2);
    }
  }
  const map = new THREE.CanvasTexture(aCv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  const bumpMap = new THREE.CanvasTexture(bCv);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  cachedWafflePBR = { map, bumpMap };
  return cachedWafflePBR;
}

// Procedural coastal-weave & striped linen pillow textures (6 editorial variants)
function createCoastalPillowTexture(variant: number, baseHex: number): THREE.CanvasTexture {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;
  const rand = makeRng(2120 + variant * 31);
  const baseCol = new THREE.Color(baseHex);
  const r = Math.round(baseCol.r * 255);
  const g = Math.round(baseCol.g * 255);
  const b = Math.round(baseCol.b * 255);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, S, S);

  // Subtle woven linen slub grid
  for (let y = 0; y < S; y += 2) {
    const dv = Math.round((rand() - 0.5) * 20);
    ctx.fillStyle = `rgba(${Math.min(255, Math.max(0, r + dv))},${Math.min(255, Math.max(0, g + dv))},${Math.min(255, Math.max(0, b + dv))},0.35)`;
    ctx.fillRect(0, y, S, 1);
  }
  for (let x = 0; x < S; x += 3) {
    ctx.fillStyle = 'rgba(240,232,218,0.12)';
    ctx.fillRect(x, 0, 1, S);
  }

  // Editorial coastal stripe / ticking accents differentiated per variant
  if (variant === 0 || variant === 3) {
    // Ocean-slate / lagoon-teal with crisp warm-oatmeal horizontal woven stripes
    ctx.fillStyle = 'rgba(235,227,212,0.72)';
    for (const sy of [42, 54, 122, 134, 202, 214]) {
      ctx.fillRect(0, sy, S, 5);
    }
    ctx.fillStyle = 'rgba(235,227,212,0.34)';
    for (const sy of [86, 168]) {
      ctx.fillRect(0, sy, S, 10);
    }
  } else if (variant === 1) {
    // Warm terracotta-clay with fine ivory woven ticking bands
    ctx.fillStyle = 'rgba(242,233,218,0.68)';
    for (const sy of [58, 66, 186, 194]) {
      ctx.fillRect(0, sy, S, 4);
    }
    ctx.fillStyle = 'rgba(130,68,42,0.30)';
    ctx.fillRect(0, 114, S, 28);
  } else if (variant === 2 || variant === 5) {
    // Oatmeal-flax / driftwood-sand with coastal slate & charcoal-taupe center band
    ctx.fillStyle = 'rgba(72,96,104,0.52)';
    ctx.fillRect(0, 96, S, 14);
    ctx.fillRect(0, 146, S, 14);
    ctx.fillStyle = 'rgba(72,96,104,0.28)';
    ctx.fillRect(0, 118, S, 20);
  } else {
    // Sage-olive coastal herringbone / woven tick
    ctx.fillStyle = 'rgba(236,229,215,0.56)';
    for (let y = 24; y < S; y += 36) {
      ctx.fillRect(0, y, S, 4);
      ctx.fillRect(0, y + 8, S, 2);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Procedural woven natural seagrass texture for Dining 12 centerpiece tray
let cachedSeagrassTex: THREE.CanvasTexture | null = null;
function getSeagrassTrayTexture(): THREE.CanvasTexture {
  if (cachedSeagrassTex) return cachedSeagrassTex;
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;
  const rand = makeRng(2143);
  ctx.fillStyle = '#c2a678';
  ctx.fillRect(0, 0, S, S);
  const step = 12;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const over = ((x / step + y / step) | 0) % 2 === 0;
      const dv = Math.round((rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${194 + dv},${165 + dv},${118 + Math.round(dv * 0.7)})`;
      if (over) {
        ctx.fillRect(x + 1, y + 2, step - 2, step - 4);
        ctx.fillStyle = 'rgba(98,74,42,0.34)';
        ctx.fillRect(x, y + step - 2, step, 2);
      } else {
        ctx.fillRect(x + 2, y + 1, step - 4, step - 2);
        ctx.fillStyle = 'rgba(98,74,42,0.34)';
        ctx.fillRect(x + step - 2, y, 2, step);
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  cachedSeagrassTex = tex;
  return tex;
}

// Round 35: Procedural woven natural rattan/cane texture for Dining 12 cane-back teak chairs
let cachedWovenCaneTex: THREE.CanvasTexture | null = null;
function getWovenCaneTexture(): THREE.CanvasTexture {
  if (cachedWovenCaneTex) return cachedWovenCaneTex;
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#3b2b18';
  ctx.fillRect(0, 0, S, S);
  const step = 16;
  ctx.lineWidth = 3.2;
  for (let y = 0; y <= S; y += step) {
    ctx.strokeStyle = '#d8bc89';
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
    ctx.strokeStyle = '#c5a570';
    ctx.beginPath(); ctx.moveTo(0, y + step * 0.5); ctx.lineTo(S, y + step * 0.5); ctx.stroke();
  }
  for (let x = 0; x <= S; x += step) {
    ctx.strokeStyle = '#d1b37d';
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
    ctx.strokeStyle = '#b99762';
    ctx.beginPath(); ctx.moveTo(x + step * 0.5, 0); ctx.lineTo(x + step * 0.5, S); ctx.stroke();
  }
  ctx.lineWidth = 2.0;
  ctx.strokeStyle = 'rgba(222, 194, 146, 0.72)';
  for (let d = -S; d <= S * 2; d += step) {
    ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + S, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(d, S); ctx.lineTo(d + S, 0); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 1.5);
  cachedWovenCaneTex = tex;
  return tex;
}

function createCaneBackDiningChair(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const seatH = 0.455;
  const woodMat = mats.interiorWood;
  const spread = 0.20;

  // Tapered solid teak legs
  const legGeo = new THREE.CylinderGeometry(0.017, 0.0125, seatH, 10);
  for (const [lx, lz] of [
    [-spread, -spread],
    [spread, -spread],
    [-spread, spread],
    [spread, spread],
  ]) {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, seatH * 0.5, lz);
    leg.rotation.z = lx > 0 ? -0.045 : 0.045;
    leg.rotation.x = lz > 0 ? 0.045 : -0.045;
    leg.castShadow = true;
    g.add(leg);
  }
  // Subtle H-stretcher rails for refined craft proportion
  for (const sx of [-spread * 0.96, spread * 0.96]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, spread * 1.92, 8).rotateX(Math.PI / 2), woodMat);
    rail.position.set(sx, 0.16, 0);
    g.add(rail);
  }
  const crossRail = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, spread * 1.92, 8).rotateZ(Math.PI / 2), woodMat);
  crossRail.position.set(0, 0.16, -0.02);
  g.add(crossRail);

  // Sculpted teak seat apron + tailored warm bouclé-linen seat cushion with subtle welt trim
  const apron = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.034, 0.43, 2, 0.01), woodMat);
  apron.position.y = seatH - 0.006;
  apron.castShadow = true;
  g.add(apron);

  const warmLinenMat = new THREE.MeshStandardMaterial({ color: 0xeee5d5, roughness: 0.9 });
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.455, 0.068, 0.445, 3, 0.026), warmLinenMat);
  seat.position.y = seatH + 0.034;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  // Rear curved teak backrest uprights & steam-bent arched top crest rail
  for (const sx of [-0.205, 0.205]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.38, 10), woodMat);
    post.position.set(sx, seatH + 0.20, 0.205);
    post.rotation.x = 0.09;
    post.castShadow = true;
    g.add(post);
  }
  const topCrest = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.042, 0.032, 3, 0.014), woodMat);
  topCrest.position.set(0, seatH + 0.385, 0.222);
  topCrest.rotation.x = 0.09;
  topCrest.castShadow = true;
  g.add(topCrest);

  const lowBackRail = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.026, 0.024, 2, 0.008), woodMat);
  lowBackRail.position.set(0, seatH + 0.10, 0.196);
  lowBackRail.rotation.x = 0.09;
  g.add(lowBackRail);

  // Inset woven natural rattan/cane back panel
  const caneMat = new THREE.MeshStandardMaterial({
    map: getWovenCaneTexture(),
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const canePanel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.255, 0.012), caneMat);
  canePanel.position.set(0, seatH + 0.242, 0.209);
  canePanel.rotation.x = 0.09;
  canePanel.castShadow = true;
  g.add(canePanel);

  // Sculpted wrap-around teak arm curves meeting the front seat rail
  for (const sx of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.21, seatH + 0.24, 0.21),
      new THREE.Vector3(sx * 0.24, seatH + 0.22, 0.06),
      new THREE.Vector3(sx * 0.23, seatH + 0.18, -0.10),
      new THREE.Vector3(sx * 0.21, seatH + 0.03, -0.16),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.015, 8, false), woodMat);
    arm.castShadow = true;
    g.add(arm);
  }

  return g;
}

// Procedural concentric soft ripple normal map for Bath 31 soaking tub bathwater
function createBathWaterRippleNormal(): THREE.CanvasTexture {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    const v = (y / S) * 2 - 1;
    for (let x = 0; x < S; x++) {
      const u = (x / S) * 2 - 1;
      const idx = (y * S + x) * 4;
      const r1 = Math.hypot(u - 0.22, v - 0.08);
      const r2 = Math.hypot(u + 0.28, v + 0.06);
      const dr1 = Math.cos(r1 * 28.0) * Math.exp(-r1 * 1.8) * 0.42;
      const dr2 = Math.cos(r2 * 24.0) * Math.exp(-r2 * 1.6) * 0.36;
      const gentle = Math.sin(u * 14.0 + v * 9.0) * 0.14;
      const nx = (dr1 * ((u - 0.22) / (r1 + 0.04)) + dr2 * ((u + 0.28) / (r2 + 0.04)) + gentle) * 0.45;
      const ny = (dr1 * ((v - 0.08) / (r1 + 0.04)) + dr2 * ((v + 0.06) / (r2 + 0.04)) - gentle * 0.8) * 0.45;
      d[idx] = Math.max(0, Math.min(255, Math.round(128 + nx * 127)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + ny * 127)));
      d[idx + 2] = 248;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// Sculpted ivory-and-gold Hawaiian plumeria blossom (5 overlapping cupped petals around golden throat)
function createPlumeriaBlossom(): THREE.Group {
  const g = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xfefbf1,
    emissive: 0x3b331c,
    emissiveIntensity: 0.12,
    roughness: 0.44,
    side: THREE.DoubleSide,
  });
  const goldCenterMat = new THREE.MeshStandardMaterial({
    color: 0xf0b832,
    emissive: 0x5c3e08,
    emissiveIntensity: 0.22,
    roughness: 0.48,
  });
  const pShape = new THREE.Shape();
  pShape.moveTo(0, 0);
  pShape.bezierCurveTo(0.018, 0.008, 0.025, 0.032, 0.015, 0.048);
  pShape.bezierCurveTo(0.007, 0.056, -0.007, 0.056, -0.013, 0.044);
  pShape.bezierCurveTo(-0.020, 0.028, -0.012, 0.008, 0, 0);
  const pGeo = new THREE.ShapeGeometry(pShape, 8);
  pGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const petal = new THREE.Mesh(pGeo, petalMat);
    petal.rotation.order = 'YXZ';
    petal.rotation.y = (i / 5) * Math.PI * 2;
    petal.rotation.x = -0.22;
    petal.rotation.z = 0.16;
    petal.position.y = 0.003;
    g.add(petal);
  }
  const throat = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), goldCenterMat);
  throat.scale.set(1.1, 0.55, 1.1);
  throat.position.y = 0.007;
  g.add(throat);
  return g;
}

function createAccentPalette(mats: MaterialLibrary): AccentPalette {
  const bookHex = [0x8b3a2b, 0x2c4d63, 0x4b6e49, 0xc79a4b, 0x5c3e5e, 0xd4c8b4, 0x334756, 0xa8643f, 0x28545c, 0x6e5b47];
  const pillowHex = [0x4c9ba3, 0xc77752, 0xd8c3a5, 0x3b7a85, 0x8f9e8b, 0xbfa382];
  const garmentHex = [0xede6da, 0xd7cbb8, 0x7c979c, 0x56686b, 0xc4b59f, 0x3d4b52];

  return {
    leather: new THREE.MeshStandardMaterial({
      color: 0x8b522c,
      roughness: 0.44,
      metalness: 0.05,
      normalMap: mats.boucleLinen.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      envMapIntensity: 0.72,
    }),
    espressoLeather: new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.46, metalness: 0.05 }),
    lampShade: (() => {
      const shadeTex = getWovenLinenShadeTexture();
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: shadeTex,
        emissive: 0xffc675,
        emissiveMap: shadeTex,
        emissiveIntensity: 0.24,
        roughness: 0.92,
        side: THREE.DoubleSide,
      });
    })(),
    frostedGlass: new THREE.MeshPhysicalMaterial({
      color: 0xfff6e8,
      emissive: 0xffd48f,
      emissiveIntensity: 0.46,
      roughness: 0.26,
      transmission: 0.0,
      transparent: true,
      opacity: 0.78,
    }),
    duvetCream: new THREE.MeshStandardMaterial({ color: 0xe8e0d2, roughness: 0.92 }),
    throwAqua: new THREE.MeshStandardMaterial({ color: 0x4b939b, roughness: 0.92 }),
    throwTerracotta: new THREE.MeshStandardMaterial({ color: 0xba6b49, roughness: 0.92 }),
    throwSand: new THREE.MeshStandardMaterial({ color: 0xcbb89d, roughness: 0.92 }),
    towelCream: (() => {
      const wf = getWaffleLinenPBR();
      return new THREE.MeshStandardMaterial({
        color: 0xf6efe3,
        map: wf.map,
        bumpMap: wf.bumpMap,
        bumpScale: 0.014,
        roughness: 0.95,
        metalness: 0.0,
      });
    })(),
    towelAqua: new THREE.MeshStandardMaterial({ color: 0x3ba8b5, roughness: 0.9 }),
    ceramicIvory: new THREE.MeshStandardMaterial({ color: 0xe8dfd1, roughness: 0.38, metalness: 0.04 }),
    ceramicTeal: new THREE.MeshStandardMaterial({ color: 0x356e78, roughness: 0.34, metalness: 0.06 }),
    ceramicTerracotta: new THREE.MeshStandardMaterial({ color: 0xb66341, roughness: 0.58, metalness: 0.02 }),
    ceramicCharcoal: new THREE.MeshStandardMaterial({ color: 0x2f3337, roughness: 0.42, metalness: 0.08 }),
    foliageDeep: new THREE.MeshStandardMaterial({ color: 0x285432, roughness: 0.58, side: THREE.DoubleSide }),
    foliageBright: new THREE.MeshStandardMaterial({ color: 0x3f7541, roughness: 0.55, side: THREE.DoubleSide }),
    soilDark: new THREE.MeshStandardMaterial({ color: 0x342921, roughness: 0.95 }),
    matteBlack: new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.38, metalness: 0.45 }),
    bookMats: bookHex.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 })),
    pillowMats: pillowHex.map(
      (c, idx) =>
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: createCoastalPillowTexture(idx, c),
          roughness: 0.91,
          normalMap: mats.boucleLinen.normalMap,
          normalScale: new THREE.Vector2(0.92, 0.92),
          roughnessMap: mats.boucleLinen.roughnessMap,
          envMapIntensity: 0.34,
        })
    ),
    garmentMats: garmentHex.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })),
  };
}

// Deterministic seeded PRNG for consistent books, pillows & accents
function makeRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Shared lathe geometry for architectural ceramic vases
const VASE_GEO = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.08, 0.0),
    new THREE.Vector2(0.13, 0.11),
    new THREE.Vector2(0.11, 0.22),
    new THREE.Vector2(0.055, 0.3),
    new THREE.Vector2(0.068, 0.34),
  ],
  18
);

const BOWL_GEO = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.18, 0.045),
    new THREE.Vector2(0.2, 0.095),
    new THREE.Vector2(0.188, 0.095),
    new THREE.Vector2(0.16, 0.04),
    new THREE.Vector2(0.0, 0.02),
  ],
  18
);

function createCeramicVase(mat: THREE.Material, scale = 1): THREE.Mesh {
  const m = new THREE.Mesh(VASE_GEO, mat);
  m.scale.setScalar(scale);
  m.castShadow = true;
  return m;
}

// ============================================================================
// REUSABLE ARCHITECTURAL FURNITURE & MILLWORK BUILDERS
// ============================================================================

// Sculpted curved-back teak & linen counter stool or dining chair
function createSculptedChair(
  mats: MaterialLibrary,
  seatH: number,
  woodMat: THREE.Material,
  seatMat?: THREE.Material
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
  if (seatH > 0.55) {
    // 3-sided brushed-brass footrest stretcher + protective front kick-bar & brass leg ferrules
    const frontBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, spread * 2.08, 10).rotateZ(Math.PI / 2),
      mats.brushedBrass
    );
    frontBar.position.set(0, 0.23, spread + 0.008);
    g.add(frontBar);
    for (const sx of [-spread, spread]) {
      const sideBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0085, 0.0085, spread * 2.0, 8).rotateX(Math.PI / 2),
        mats.brushedBrass
      );
      sideBar.position.set(sx, 0.23, 0);
      g.add(sideBar);
    }
    const backBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.0085, spread * 2.04, 8).rotateZ(Math.PI / 2),
      mats.brushedBrass
    );
    backBar.position.set(0, 0.23, -spread);
    g.add(backBar);
    // Tapered brushed-brass foot ferrules on all 4 barstool legs
    const ferruleGeo = new THREE.CylinderGeometry(0.015, 0.0135, 0.065, 10);
    for (const [fx, fz] of [[-spread, -spread], [spread, -spread], [-spread, spread], [spread, spread]]) {
      const fer = new THREE.Mesh(ferruleGeo, mats.brushedBrass);
      fer.position.set(fx * 1.04, 0.032, fz * 1.04);
      g.add(fer);
    }
  }
  // Sculpted teak seat apron rail beneath upholstered cushion
  const apron = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.032, 0.41, 2, 0.01), woodMat);
  apron.position.y = seatH - 0.008;
  g.add(apron);

  const seat = new THREE.Mesh(
    new RoundedBoxGeometry(0.45, 0.066, 0.44, 3, 0.024),
    seatMat ?? mats.boucleLinen
  );
  seat.position.y = seatH + 0.034;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  // Crisp dark-taupe tailored welt-piping seam around upholstered chair/stool cushion perimeter
  const chairWeltMat = new THREE.MeshStandardMaterial({ color: 0x8f806e, roughness: 0.92 });
  const weltY = seatH + 0.056;
  for (const wz of [-0.214, 0.214]) {
    const wBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.41, 8).rotateZ(Math.PI / 2), chairWeltMat);
    wBar.position.set(0, weltY, wz);
    g.add(wBar);
  }
  for (const wx of [-0.219, 0.219]) {
    const wBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.40, 8).rotateX(Math.PI / 2), chairWeltMat);
    wBar.position.set(wx, weltY, 0);
    g.add(wBar);
  }

  // Steam-bent curved teak crest rail + lower rail framing a woven-rattan cane backrest panel
  const backH = seatH > 0.55 ? 0.24 : 0.30;
  const topRail = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.021, 10, 22, Math.PI * 0.94), woodMat);
  topRail.rotation.x = Math.PI / 2;
  topRail.rotation.z = Math.PI * 0.03;
  topRail.position.set(0, seatH + backH, -0.02);
  topRail.castShadow = true;
  g.add(topRail);

  const lowRail = new THREE.Mesh(new THREE.TorusGeometry(0.216, 0.014, 8, 20, Math.PI * 0.88), woodMat);
  lowRail.rotation.x = Math.PI / 2;
  lowRail.rotation.z = Math.PI * 0.06;
  lowRail.position.set(0, seatH + 0.105, -0.02);
  g.add(lowRail);

  // Curved woven-rattan cane backrest panel spanning cleanly between lower and upper curved teak rails
  const canePanelH = Math.max(0.11, backH - 0.11);
  const caneGeo = new THREE.CylinderGeometry(
    0.219,
    0.215,
    canePanelH,
    18,
    1,
    true,
    Math.PI * 0.58,
    Math.PI * 0.84
  );
  const canePanel = new THREE.Mesh(caneGeo, mats.rattanCane);
  canePanel.position.set(0, seatH + 0.105 + canePanelH * 0.5, -0.02);
  canePanel.castShadow = true;
  g.add(canePanel);

  // Tapered curved rear stiles anchoring the crest rail to the seat frame
  for (const sx of [-0.195, 0.195]) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, backH, 8), woodMat);
    sp.position.set(sx, seatH + backH * 0.48, -0.13);
    sp.rotation.x = -0.14;
    sp.castShadow = true;
    g.add(sp);
  }
  return g;
}

// Procedural coastal-stripe woven lumbar fabric (warm sand/linen with muted ocean-slate horizontal bands)
let cachedCoastalStripeTex: THREE.CanvasTexture | null = null;
function getCoastalStripeTexture(): THREE.CanvasTexture {
  if (cachedCoastalStripeTex) return cachedCoastalStripeTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ddd1be';
  ctx.fillRect(0, 0, 256, 256);
  // Muted ocean-slate & driftwood horizontal woven bands
  const bands: [number, number, string][] = [
    [28, 22, '#4f6d78'],
    [56, 7, '#6f878f'],
    [98, 52, '#46616c'],
    [156, 7, '#6f878f'],
    [194, 22, '#4f6d78'],
    [224, 6, '#9c8a73'],
  ];
  for (const [y, h, col] of bands) {
    ctx.fillStyle = col;
    ctx.fillRect(0, y, 256, h);
  }
  // Fine woven slub crosshatch texture
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,248,236,0.12)' : 'rgba(55,45,35,0.08)';
    ctx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,248,236,0.09)' : 'rgba(40,35,30,0.07)';
    ctx.fillRect(x, 0, 1, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  cachedCoastalStripeTex = tex;
  return tex;
}

// Procedural coastal-striped Turkish linen pool towel texture (warm cream with muted indigo-slate & sand stripes)
let cachedTurkishTowelTex: THREE.CanvasTexture | null = null;
function getTurkishTowelTexture(): THREE.CanvasTexture {
  if (cachedTurkishTowelTex) return cachedTurkishTowelTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#efe7d8';
  ctx.fillRect(0, 0, 256, 512);
  // Subtle Turkish peshtemal end-stripe bands in muted coastal indigo & warm driftwood sand
  const stripes: [number, number, string][] = [
    [34, 8, '#9b8b74'],
    [50, 26, '#3d586e'],
    [82, 8, '#5f7a8f'],
    [98, 6, '#3d586e'],
    [408, 6, '#3d586e'],
    [422, 8, '#5f7a8f'],
    [436, 26, '#3d586e'],
    [470, 8, '#9b8b74'],
  ];
  for (const [y, h, col] of stripes) {
    ctx.fillStyle = col;
    ctx.fillRect(0, y, 256, h);
  }
  // Subtle herringbone/linen weave micro-grain
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,252,244,0.14)' : 'rgba(90,78,62,0.06)';
    ctx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 5) {
    ctx.fillStyle = x % 10 === 0 ? 'rgba(85,74,58,0.05)' : 'rgba(255,250,242,0.08)';
    ctx.fillRect(x, 0, 1, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  cachedTurkishTowelTex = tex;
  return tex;
}

// Sculpted Hawaiian teak & leather (or linen) lounge / club chair
function createLoungeChair(
  mats: MaterialLibrary,
  cushionMat: THREE.Material,
  woodMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const wMat = woodMat ?? mats.interiorWood;
  // Low angled teak frame
  const legGeo = new THREE.CylinderGeometry(0.022, 0.017, 0.42, 8);
  for (const [lx, lz, rx] of [
    [-0.34, 0.28, 0.12],
    [0.34, 0.28, 0.12],
    [-0.34, -0.28, -0.16],
    [0.34, -0.28, -0.16],
  ]) {
    const leg = new THREE.Mesh(legGeo, wMat);
    leg.position.set(lx, 0.2, lz);
    leg.rotation.x = rx;
    leg.castShadow = true;
    g.add(leg);
  }
  const isOutdoorSunbrella = cushionMat === mats.outdoorSunbrella;
  const baseCol = (cushionMat as THREE.MeshStandardMaterial).color;
  const isLeather = !isOutdoorSunbrella && (cushionMat as THREE.MeshStandardMaterial).roughness < 0.72;

  // Sculpted armrests + subtle brushed-brass arm-rail accent pins / rivets on leather club chairs
  const brassPinGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.006, 10);
  const sidePinGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 10).rotateZ(Math.PI / 2);
  for (const ax of [-0.36, 0.36]) {
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.045, 0.68, 2, 0.015), wMat);
    arm.position.set(ax, 0.56, 0.0);
    arm.castShadow = true;
    g.add(arm);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), wMat);
    post.position.set(ax, 0.44, 0.26);
    g.add(post);
    if (isLeather) {
      for (const pz of [0.26, -0.26]) {
        const topPin = new THREE.Mesh(brassPinGeo, mats.brushedBrass);
        topPin.position.set(ax, 0.583, pz);
        g.add(topPin);
        const sidePin = new THREE.Mesh(sidePinGeo, mats.brushedBrass);
        sidePin.position.set(ax + Math.sign(ax) * 0.028, 0.56, pz);
        g.add(sidePin);
      }
    }
  }
  // Architectural teak seat slats & rear arm-to-backrest posts
  for (const sz of [-0.21, -0.07, 0.07, 0.21]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.022, 0.068), wMat);
    slat.position.set(0, 0.305 - sz * 0.06, sz);
    slat.rotation.x = -0.08;
    slat.castShadow = true;
    g.add(slat);
  }
  for (const ax of [-0.36, 0.36]) {
    const rearPost = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.27, 8), wMat);
    rearPost.position.set(ax, 0.44, -0.26);
    rearPost.rotation.x = -0.14;
    g.add(rearPost);
  }
  const weltColor = isOutdoorSunbrella
    ? new THREE.Color(0x887662)
    : baseCol && baseCol.getHex() !== 0xffffff
      ? baseCol.clone().multiplyScalar(0.84)
      : new THREE.Color(0x9a8c7b);
  const weltMat = new THREE.MeshStandardMaterial({ color: weltColor, roughness: 0.92, metalness: 0.0 });
  const stitchMat = isLeather
    ? new THREE.MeshStandardMaterial({ color: 0xeadbc2, roughness: 0.78, metalness: 0.0 })
    : null;
  // Deep seat cushion with tailored welt piping + fine warm-cream leather saddle-stitching
  const seatGroup = new THREE.Group();
  seatGroup.position.set(0, 0.385, 0.02);
  seatGroup.rotation.x = -0.08;
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.14, 0.62, 3, 0.04), cushionMat);
  seat.castShadow = true;
  seat.receiveShadow = true;
  seatGroup.add(seat);
  for (const wy of [-0.056, 0.056]) {
    const frontWelt = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.56, 4, 8).rotateZ(Math.PI / 2), weltMat);
    frontWelt.position.set(0, wy, 0.305);
    seatGroup.add(frontWelt);
    for (const wx of [-0.315, 0.315]) {
      const sideWelt = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.54, 4, 8).rotateX(Math.PI / 2), weltMat);
      sideWelt.position.set(wx, wy, 0);
      seatGroup.add(sideWelt);
    }
  }
  if (stitchMat) {
    // Crisp warm-cream leather saddle-stitch dashes along top front & side cushion perimeter
    const dashX = new THREE.BoxGeometry(0.015, 0.003, 0.0035);
    const dashZ = new THREE.BoxGeometry(0.0035, 0.003, 0.015);
    for (let sx = -0.26; sx <= 0.265; sx += 0.028) {
      const st = new THREE.Mesh(dashX, stitchMat);
      st.position.set(sx, 0.0705, 0.266);
      seatGroup.add(st);
    }
    for (const wx of [-0.275, 0.275]) {
      for (let sz = -0.24; sz <= 0.245; sz += 0.028) {
        const st = new THREE.Mesh(dashZ, stitchMat);
        st.position.set(wx, 0.0705, sz);
        seatGroup.add(st);
      }
    }
  }
  g.add(seatGroup);
  // Sloped backrest cushion with perimeter welt piping + leather saddle-stitching & tailored coastal lumbar pillow
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.66, -0.24);
  backGroup.rotation.x = -0.24;
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.46, 0.14, 3, 0.04), cushionMat);
  back.castShadow = true;
  back.receiveShadow = true;
  backGroup.add(back);
  for (const wz of [-0.058, 0.058]) {
    const topWelt = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.54, 4, 8).rotateZ(Math.PI / 2), weltMat);
    topWelt.position.set(0, 0.222, wz);
    backGroup.add(topWelt);
    for (const wx of [-0.304, 0.304]) {
      const sideWelt = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.38, 4, 8), weltMat);
      sideWelt.position.set(wx, 0, wz);
      backGroup.add(sideWelt);
    }
  }
  if (stitchMat) {
    // Crisp warm-cream leather saddle-stitch dashes inset along backrest front perimeter
    const dashX = new THREE.BoxGeometry(0.015, 0.0035, 0.003);
    const dashY = new THREE.BoxGeometry(0.0035, 0.015, 0.003);
    for (const by of [0.186, -0.186]) {
      for (let sx = -0.25; sx <= 0.255; sx += 0.028) {
        const st = new THREE.Mesh(dashX, stitchMat);
        st.position.set(sx, by, 0.0705);
        backGroup.add(st);
      }
    }
    for (const bx of [-0.266, 0.266]) {
      for (let sy = -0.16; sy <= 0.165; sy += 0.028) {
        const st = new THREE.Mesh(dashY, stitchMat);
        st.position.set(bx, sy, 0.0705);
        backGroup.add(st);
      }
    }
  }
  g.add(backGroup);
  for (const sx of [-0.34, 0.34]) {
    const stretcher = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.045, 0.60), wMat);
    stretcher.position.set(sx, 0.31, 0.0);
    g.add(stretcher);
  }
  const useCoastalStripe = isOutdoorSunbrella || isLeather;
  const lumbarMat = useCoastalStripe
    ? new THREE.MeshStandardMaterial({
        map: getCoastalStripeTexture(),
        roughness: 0.93,
        metalness: 0.0,
        envMapIntensity: 0.22,
      })
    : new THREE.MeshStandardMaterial({ color: 0x4f727a, roughness: 0.91, envMapIntensity: 0.25 });
  const lumbarWeltMat = new THREE.MeshStandardMaterial({
    color: isLeather ? 0x5a4c3e : isOutdoorSunbrella ? 0x5c6e75 : 0x3a5860,
    roughness: 0.92,
  });
  const lumbarGroup = new THREE.Group();
  lumbarGroup.position.set(0, 0.54, -0.14);
  lumbarGroup.rotation.x = -0.18;
  const lumbar = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.21, 0.10, 3, 0.04), lumbarMat);
  lumbar.castShadow = true;
  lumbarGroup.add(lumbar);
  // Crisp dark-taupe contrast piped seam around lumbar pillow front perimeter (top, bottom & sides)
  for (const ly of [-0.095, 0.095]) {
    const lw = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.38, 4, 8).rotateZ(Math.PI / 2), lumbarWeltMat);
    lw.position.set(0, ly, 0.044);
    lumbarGroup.add(lw);
  }
  for (const lx of [-0.208, 0.208]) {
    const lsw = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.155, 4, 8), lumbarWeltMat);
    lsw.position.set(lx, 0, 0.044);
    lumbarGroup.add(lsw);
  }
  g.add(lumbarGroup);
  return g;
}

// Curved brushed-brass gooseneck kitchen faucet (with optional architectural bridge mixer + soap dispenser)
function createGooseneckFaucet(mats: MaterialLibrary, bridgeStyle = false): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.045, 12), mats.brushedBrass);
  base.position.y = 0.022;
  g.add(base);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.04, 0),
    new THREE.Vector3(0, 0.30, 0),
    new THREE.Vector3(0, 0.39, -0.085),
    new THREE.Vector3(0, 0.33, -0.185),
    new THREE.Vector3(0, 0.23, -0.195),
  ]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.0125, 10, false), mats.brushedBrass);
  neck.castShadow = true;
  g.add(neck);
  // Flared aerator nozzle collar
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.028, 12), mats.brushedBrass);
  nozzle.position.set(0, 0.222, -0.195);
  g.add(nozzle);

  if (bridgeStyle) {
    // Classic architectural bridge crossbar & twin hot/cold risers with cross-handles
    const bridgeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.20, 10).rotateZ(Math.PI / 2), mats.brushedBrass);
    bridgeBar.position.set(0, 0.085, 0);
    g.add(bridgeBar);
    for (const sx of [-0.095, 0.095]) {
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.11, 12), mats.brushedBrass);
      riser.position.set(sx, 0.055, 0);
      g.add(riser);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.014, 12), mats.brushedBrass);
      collar.position.set(sx, 0.007, 0);
      g.add(collar);
      // Cross valve handle
      const hBar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.068, 8).rotateZ(Math.PI / 2), mats.brushedBrass);
      hBar1.position.set(sx, 0.122, 0);
      g.add(hBar1);
      const hBar2 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.068, 8).rotateX(Math.PI / 2), mats.brushedBrass);
      hBar2.position.set(sx, 0.122, 0);
      g.add(hBar2);
    }
    // Matching deck-mounted brushed-brass soap dispenser beside bridge faucet
    const soapBase = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, 0.065, 10), mats.brushedBrass);
    soapBase.position.set(0.185, 0.032, 0.01);
    g.add(soapBase);
    const soapSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.075, 8).rotateX(Math.PI / 2.2), mats.brushedBrass);
    soapSpout.position.set(0.185, 0.072, -0.022);
    g.add(soapSpout);
  } else {
    // Slim side mixer lever
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 6).rotateZ(Math.PI / 3), mats.brushedBrass);
    lever.position.set(0.05, 0.07, 0);
    g.add(lever);
  }
  return g;
}

// Recessed dark undermount stainless workstation sink basin with bottom grid, strainer & optional koa cutting ledge
function createWorkstationSink(mats: MaterialLibrary, w: number, d: number, withKoaLedge = true): THREE.Group {
  const g = new THREE.Group();
  const darkBasinMat = new THREE.MeshStandardMaterial({
    color: 0x1d2125,
    roughness: 0.34,
    metalness: 0.80,
  });
  const rimT = 0.022;
  // Crisp chamfered brushed-stainless flush undermount rim collar
  const rimFront = new THREE.Mesh(new THREE.BoxGeometry(w, 0.009, rimT), mats.stainlessSteel);
  rimFront.position.set(0, 0.004, -d / 2 + rimT / 2);
  const rimBack = new THREE.Mesh(new THREE.BoxGeometry(w, 0.009, rimT), mats.stainlessSteel);
  rimBack.position.set(0, 0.004, d / 2 - rimT / 2);
  const rimLeft = new THREE.Mesh(new THREE.BoxGeometry(rimT, 0.009, d - rimT * 2), mats.stainlessSteel);
  rimLeft.position.set(-w / 2 + rimT / 2, 0.004, 0);
  const rimRight = new THREE.Mesh(new THREE.BoxGeometry(rimT, 0.009, d - rimT * 2), mats.stainlessSteel);
  rimRight.position.set(w / 2 - rimT / 2, 0.004, 0);
  g.add(rimFront, rimBack, rimLeft, rimRight);

  // Dark recessed basin floor & inner shadow walls (sits cleanly at +0.002 to avoid z-fighting with countertop)
  const basinWell = new THREE.Mesh(new THREE.BoxGeometry(w - rimT * 1.8, 0.005, d - rimT * 1.8), darkBasinMat);
  basinWell.position.set(0, 0.002, 0);
  g.add(basinWell);

  // Subtle brushed-stainless bottom protective rinse grid & center drain strainer
  for (let i = -3; i <= 3; i++) {
    const wire = new THREE.Mesh(new THREE.BoxGeometry(w - rimT * 3.2, 0.003, 0.004), mats.stainlessSteel);
    wire.position.set(0, 0.0055, i * ((d - rimT * 3.4) / 7));
    g.add(wire);
  }
  const strainer = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.004, 16), mats.stainlessSteel);
  strainer.position.set(0.02, 0.0052, 0);
  g.add(strainer);
  const strainerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.005, 12), mats.bronzeMetal);
  strainerCore.position.set(0.02, 0.0058, 0);
  g.add(strainerCore);

  // Optional integrated curly-koa workstation sliding prep ledge
  if (withKoaLedge) {
    const ledge = new THREE.Mesh(new RoundedBoxGeometry(w * 0.34, 0.016, d - rimT * 1.2, 2, 0.004), mats.curlyKoa);
    ledge.position.set(-w * 0.30, 0.011, 0);
    ledge.castShadow = true;
    g.add(ledge);
  }
  return g;
}

// Warm brushed-brass bedside table lamp
function createTableLamp(mats: MaterialLibrary, acc: AccentPalette, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.03, 14), mats.brushedBrass);
  base.position.y = 0.015;
  g.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 10), mats.brushedBrass);
  stem.position.y = 0.19;
  g.add(stem);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.155, 0.2, 16, 1, true), acc.lampShade);
  shade.position.y = 0.37;
  g.add(shade);
  g.scale.setScalar(scale);
  return g;
}

// Slender brushed-brass reading floor lamp
function createFloorLamp(mats: MaterialLibrary, acc: AccentPalette, height = 1.56): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.03, 16), mats.brushedBrass);
  base.position.y = 0.015;
  g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, height, 10), mats.brushedBrass);
  pole.position.y = height / 2;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.28, 8).rotateZ(Math.PI / 2.4), mats.brushedBrass);
  arm.position.set(0.12, height + 0.03, 0);
  g.add(arm);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.22, 16, 1, true), acc.lampShade);
  shade.position.set(0.24, height - 0.04, 0);
  g.add(shade);
  return g;
}

// Sculpted brushed-brass & frosted-glass pendant light (suspends from topY down to bulbY)
function createPendantLight(
  mats: MaterialLibrary,
  acc: AccentPalette,
  x: number,
  topY: number,
  dropLen: number,
  z: number,
  style: 'globe' | 'cone' = 'cone'
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, topY, z);
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12), mats.brushedBrass);
  canopy.position.y = -0.015;
  g.add(canopy);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, dropLen, 8), mats.brushedBrass);
  rod.position.y = -dropLen / 2;
  g.add(rod);
  if (style === 'globe') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 12), mats.brushedBrass);
    cap.position.y = -dropLen;
    g.add(cap);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), acc.frostedGlass);
    globe.position.y = -dropLen - 0.095;
    g.add(globe);
    // Warm frosted-bulb Edison filament core tied to dynamic time-of-day mats.coveGlow
    const filamentCore = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mats.coveGlow);
    filamentCore.position.y = -dropLen - 0.095;
    g.add(filamentCore);
  } else {
    // Architectural brass socket neck & stepped collar
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.06, 14), mats.brushedBrass);
    neck.position.y = -dropLen + 0.01;
    g.add(neck);
    // Outer spun brushed-brass cone shade + rolled lower rim
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.185, 22, 1, true), mats.brushedBrass);
    shade.position.y = -dropLen - 0.085;
    shade.castShadow = true;
    g.add(shade);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.179, 0.007, 8, 24), mats.brushedBrass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -dropLen - 0.176;
    g.add(rim);
    // Translucent frosted-glass diffuser dome + warm glowing inner Edison bulb & filament loop
    const diffuser = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54),
      acc.frostedGlass
    );
    diffuser.position.y = -dropLen - 0.142;
    g.add(diffuser);
    const innerGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.112, 0.016, 16), mats.coveGlow);
    innerGlow.position.y = -dropLen - 0.152;
    g.add(innerGlow);
    const bulbCore = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), mats.coveGlow);
    bulbCore.scale.set(0.88, 1.18, 0.88);
    bulbCore.position.y = -dropLen - 0.195;
    g.add(bulbCore);
    const filamentLoop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 12), mats.coveGlow);
    filamentLoop.position.y = -dropLen - 0.198;
    g.add(filamentLoop);
  }
  return g;
}

// Recessed architectural brushed-brass & warm-glass wall sconce
function createWallSconce(mats: MaterialLibrary, acc: AccentPalette): THREE.Group {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.025), mats.brushedBrass);
  g.add(plate);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.28, 12), acc.frostedGlass);
  tube.position.z = 0.035;
  g.add(tube);
  return g;
}

// Teak platform bed with curly-koa headboard, layered linen duvet, draped throw & pillows
function createPlatformBed(
  mats: MaterialLibrary,
  acc: AccentPalette,
  size: 'king' | 'queen',
  throwMat: THREE.Material,
  pillowAccentMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const bw = size === 'king' ? 2.18 : 1.72;
  const bd = 2.28;
  const mw = size === 'king' ? 1.98 : 1.54;
  const md = 2.08;

  // Low teak platform plinth
  const frame = new THREE.Mesh(new RoundedBoxGeometry(bw, 0.26, bd, 3, 0.025), mats.interiorWood);
  frame.position.y = 0.15;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  // Recessed dark plinth kick
  const kick = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.18, 0.08, bd - 0.18), mats.bronzeMetal);
  kick.position.y = 0.04;
  g.add(kick);

  // Curly-koa architectural headboard surround (at +Z local, so bed faces -Z ocean by default)
  const hb = new THREE.Mesh(new RoundedBoxGeometry(bw + 0.38, 1.14, 0.11, 3, 0.02), mats.curlyKoa);
  hb.position.set(0, 0.65, bd / 2 - 0.02);
  hb.castShadow = true;
  hb.receiveShadow = true;
  g.add(hb);
  // Inset upholstered oatmeal-linen padded headboard panel with subtle vertical channel seams
  const hbPad = new THREE.Mesh(new RoundedBoxGeometry(bw + 0.14, 0.82, 0.055, 3, 0.022), mats.boucleLinen);
  hbPad.position.set(0, 0.71, bd / 2 - 0.082);
  hbPad.castShadow = true;
  hbPad.receiveShadow = true;
  g.add(hbPad);
  const weltMat = new THREE.MeshStandardMaterial({ color: 0x67594b, roughness: 0.92 });
  for (const sx of [-bw * 0.26, 0, bw * 0.26]) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.78, 0.012), weltMat);
    seam.position.set(sx, 0.71, bd / 2 - 0.108);
    g.add(seam);
  }
  // Subtle brushed-brass inlay strip along headboard top
  const hbTrim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.34, 0.015, 0.118), mats.brushedBrass);
  hbTrim.position.set(0, 1.14, bd / 2 - 0.02);
  g.add(hbTrim);

  // Mattress
  const mattress = new THREE.Mesh(new RoundedBoxGeometry(mw, 0.3, md, 4, 0.055), mats.boucleLinen);
  mattress.position.set(0, 0.42, -0.02);
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  g.add(mattress);

  // Layered cream linen duvet with tailored top fold-back cuff
  const duvet = new THREE.Mesh(new RoundedBoxGeometry(mw + 0.08, 0.22, md * 0.72, 4, 0.07), acc.duvetCream);
  duvet.position.set(0, 0.51, -0.30);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  g.add(duvet);
  const duvetCuff = new THREE.Mesh(new RoundedBoxGeometry(mw + 0.10, 0.085, 0.26, 3, 0.032), mats.boucleLinen);
  duvetCuff.position.set(0, 0.59, 0.32);
  duvetCuff.castShadow = true;
  g.add(duvetCuff);

  // Folded textured coastal-weave throw blanket draped across foot of bed
  const throwBlanket = new THREE.Mesh(new RoundedBoxGeometry(mw + 0.13, 0.09, 0.56, 3, 0.03), throwMat);
  throwBlanket.position.set(0, 0.595, -0.78);
  throwBlanket.castShadow = true;
  g.add(throwBlanket);
  for (const tz of [-1.04, -0.52]) {
    const throwEdge = new THREE.Mesh(new THREE.BoxGeometry(mw + 0.14, 0.012, 0.014), weltMat);
    throwEdge.position.set(0, 0.635, tz);
    g.add(throwEdge);
  }

  // Layered pillows with crisp dark-taupe welt piping + tailored coastal lumbar bolster
  const pOff = size === 'king' ? 0.48 : 0.37;
  const pW = size === 'king' ? 0.74 : 0.62;
  for (const px of [-pOff, pOff]) {
    const p1 = new THREE.Mesh(new RoundedBoxGeometry(pW, 0.24, 0.42, 4, 0.07), mats.boucleLinen);
    p1.position.set(px, 0.70, 0.76);
    p1.rotation.x = 0.26;
    p1.castShadow = true;
    g.add(p1);
    const p2 = new THREE.Mesh(new RoundedBoxGeometry(pW * 0.78, 0.19, 0.30, 4, 0.06), pillowAccentMat);
    p2.position.set(px * 0.88, 0.67, 0.52);
    p2.rotation.x = 0.34;
    p2.castShadow = true;
    g.add(p2);
    const p2Welt = new THREE.Mesh(new THREE.BoxGeometry(pW * 0.76, 0.012, 0.012), weltMat);
    p2Welt.position.set(px * 0.88, 0.76, 0.48);
    g.add(p2Welt);
  }
  const lumbar = new THREE.Mesh(new RoundedBoxGeometry(size === 'king' ? 0.88 : 0.68, 0.16, 0.19, 4, 0.055), throwMat);
  lumbar.position.set(0, 0.64, 0.33);
  lumbar.rotation.x = 0.24;
  lumbar.castShadow = true;
  g.add(lumbar);
  const lumbarPiping = new THREE.Mesh(new THREE.BoxGeometry(size === 'king' ? 0.86 : 0.66, 0.010, 0.010), weltMat);
  lumbarPiping.position.set(0, 0.715, 0.30);
  g.add(lumbarPiping);

  return g;
}

// Floating curly-koa nightstand with brass drawer pull
function createFloatingNightstand(mats: MaterialLibrary, width = 0.54): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(width, 0.26, 0.44, 2, 0.015), mats.curlyKoa);
  body.position.y = 0.42;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const pull = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.025), mats.brushedBrass);
  pull.position.set(0, 0.44, -0.23);
  g.add(pull);
  return g;
}

// Custom curly-koa built-in closet millwork with open shelving, drawers & brass hanging rail
function createClosetMillwork(
  mats: MaterialLibrary,
  acc: AccentPalette,
  width: number,
  depth: number,
  height: number,
  seed: number
): THREE.Group {
  const g = new THREE.Group();
  const rand = makeRng(seed);
  // Back panel & side gables
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.03), mats.interiorWood);
  back.position.set(0, height / 2, -depth / 2 + 0.015);
  g.add(back);
  for (const sx of [-width / 2 + 0.02, 0, width / 2 - 0.02]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.035, height, depth), mats.curlyKoa);
    side.position.set(sx, height / 2, 0);
    side.castShadow = true;
    g.add(side);
  }
  // Top shelf across full width
  const topShelf = new THREE.Mesh(new THREE.BoxGeometry(width, 0.035, depth), mats.curlyKoa);
  topShelf.position.set(0, height - 0.35, 0);
  g.add(topShelf);

  // Left half: drawer stack + open folded linen shelves
  const halfW = width / 2 - 0.05;
  const drawerBase = new THREE.Mesh(new THREE.BoxGeometry(halfW, 0.72, depth - 0.04), mats.curlyKoa);
  drawerBase.position.set(-width / 4, 0.36, 0.01);
  g.add(drawerBase);
  for (let d = 0; d < 3; d++) {
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.02), mats.brushedBrass);
    pull.position.set(-width / 4, 0.16 + d * 0.22, depth / 2);
    g.add(pull);
  }
  for (let s = 0; s < 3; s++) {
    const sy = 1.05 + s * 0.36;
    const sh = new THREE.Mesh(new THREE.BoxGeometry(halfW, 0.03, depth - 0.04), mats.curlyKoa);
    sh.position.set(-width / 4, sy, 0);
    g.add(sh);
    // Folded linen stack
    const stack = new THREE.Mesh(
      new RoundedBoxGeometry(halfW * 0.52, 0.14, depth * 0.58, 2, 0.02),
      acc.garmentMats[Math.floor(rand() * acc.garmentMats.length)]
    );
    stack.position.set(-width / 4 - halfW * 0.12, sy + 0.085, 0);
    g.add(stack);
  }

  // Right half: brushed-brass hanging rail + hanging coastal linen garments
  const railY = height - 0.62;
  const rail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, halfW, 8).rotateZ(Math.PI / 2),
    mats.brushedBrass
  );
  rail.position.set(width / 4, railY, 0);
  g.add(rail);
  const count = Math.max(4, Math.floor(halfW / 0.11));
  for (let i = 0; i < count; i++) {
    const gx = 0.08 + (i + 0.5) * ((halfW - 0.08) / count);
    const gh = 0.78 + rand() * 0.36;
    const cloth = new THREE.Mesh(
      new RoundedBoxGeometry(0.048, gh, depth * 0.72, 2, 0.015),
      acc.garmentMats[i % acc.garmentMats.length]
    );
    cloth.position.set(gx, railY - 0.06 - gh / 2, 0);
    g.add(cloth);
  }

  return g;
}

// En-suite bathroom vanity with honed quartzite counter, vessel/undermount basin, brass faucet & backlit framed mirror
function createBathVanity(
  mats: MaterialLibrary,
  acc: AccentPalette,
  width = 1.35,
  doubleBowl = false
): THREE.Group {
  const g = new THREE.Group();
  const h = 0.84;
  const d = 0.54;
  const cab = new THREE.Mesh(new RoundedBoxGeometry(width, h - 0.04, d, 2, 0.01), mats.curlyKoa);
  cab.position.y = (h - 0.04) / 2;
  cab.castShadow = true;
  cab.receiveShadow = true;
  g.add(cab);
  const top = new THREE.Mesh(new RoundedBoxGeometry(width + 0.04, 0.045, d + 0.04, 2, 0.008), mats.quartzite);
  top.position.y = h;
  top.receiveShadow = true;
  g.add(top);

  const xs = doubleBowl ? [-width * 0.26, width * 0.26] : [0];
  for (const bx of xs) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.08, 18), mats.tubPorcelain);
    basin.scale.set(1.1, 1, 0.85);
    basin.position.set(bx, h + 0.035, 0.02);
    g.add(basin);
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.2, 10), mats.brushedBrass);
    faucet.position.set(bx, h + 0.12, -0.18);
    g.add(faucet);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.12), mats.brushedBrass);
    spout.position.set(bx, h + 0.21, -0.12);
    g.add(spout);

    // Backlit framed mirror above basin
    const mw = doubleBowl ? width * 0.4 : Math.min(width * 0.72, 0.82);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(mw + 0.05, 0.96, 0.02), mats.coveGlow);
    glow.position.set(bx, h + 0.76, -d / 2 + 0.015);
    g.add(glow);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(mw + 0.02, 0.92, 0.03), mats.brushedBrass);
    frame.position.set(bx, h + 0.76, -d / 2 + 0.03);
    g.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(mw - 0.04, 0.86, 0.015), mats.mirrorGlass);
    glass.position.set(bx, h + 0.76, -d / 2 + 0.045);
    g.add(glass);
  }

  // Soap dispenser & rolled hand towel
  const soap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.038, 0.13, 12), acc.ceramicIvory);
  soap.position.set(width * 0.36, h + 0.085, -0.06);
  g.add(soap);
  const towel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.22, 12).rotateZ(Math.PI / 2),
    acc.towelCream
  );
  towel.position.set(-width * 0.35, h + 0.06, 0.06);
  g.add(towel);

  return g;
}

// Compact frameless glass walk-in shower with coral-stone base & brushed-brass rain head
function createWalkInShower(mats: MaterialLibrary, w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mats.coralStone);
  base.position.y = 0.03;
  base.receiveShadow = true;
  g.add(base);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.25, 0.016), mats.balustradeGlass);
  glass.position.set(-w * 0.14, 1.15, d / 2 - 0.02);
  g.add(glass);
  const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.022, 16), mats.brushedBrass);
  rainHead.position.set(0, 2.38, 0);
  g.add(rainHead);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), mats.brushedBrass);
  arm.position.set(0, 2.56, 0);
  g.add(arm);
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12).rotateX(Math.PI / 2), mats.brushedBrass);
  valve.position.set(0, 1.18, -d / 2 + 0.03);
  g.add(valve);
  return g;
}

// Full-height custom curly-koa bookcase populated with varied-height, varied-tone books & ceramic vessels
function createPopulatedBookcase(
  mats: MaterialLibrary,
  acc: AccentPalette,
  width: number,
  depth: number,
  height: number,
  shelves: number,
  seed: number,
  openBack = false
): THREE.Group {
  const g = new THREE.Group();
  const rand = makeRng(seed);
  const thick = 0.036;

  // Frame: left, right, top, bottom, optional back
  for (const sx of [-width / 2 + thick / 2, width / 2 - thick / 2]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(thick, height, depth), mats.curlyKoa);
    side.position.set(sx, height / 2, 0);
    side.castShadow = true;
    g.add(side);
  }
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(width, 0.05, depth + 0.02), mats.curlyKoa);
  topCap.position.set(0, height - 0.025, 0);
  g.add(topCap);
  // A007/A008 warm architectural LED uplighting strip on bookcase crown & recessed top shelf wash
  const crownLed = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 0.016, 0.028), mats.coveGlow);
  crownLed.position.set(0, height + 0.01, -depth * 0.18);
  g.add(crownLed);
  const soffitLed = new THREE.Mesh(new THREE.BoxGeometry(width - 0.10, 0.012, 0.022), mats.coveGlow);
  soffitLed.position.set(0, height - 0.058, depth * 0.22);
  g.add(soffitLed);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth), mats.curlyKoa);
  plinth.position.set(0, 0.06, 0);
  g.add(plinth);
  if (!openBack) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(width - thick * 2, height - 0.14, 0.02), mats.interiorWood);
    back.position.set(0, height / 2, -depth / 2 + 0.015);
    g.add(back);
  }

  // Vertical bays if wide
  const bays = width > 1.8 ? 3 : width > 1.1 ? 2 : 1;
  const bayW = (width - thick * (bays + 1)) / bays;
  for (let b = 1; b < bays; b++) {
    const vx = -width / 2 + thick / 2 + b * (bayW + thick);
    const div = new THREE.Mesh(new THREE.BoxGeometry(thick, height - 0.14, depth - 0.02), mats.curlyKoa);
    div.position.set(vx, height / 2, 0);
    g.add(div);
  }

  const usableH = height - 0.2;
  const shelfStep = usableH / shelves;
  const ceramicPool = [acc.ceramicIvory, acc.ceramicTeal, acc.ceramicTerracotta, acc.ceramicCharcoal];

  for (let s = 0; s < shelves; s++) {
    const sy = 0.14 + s * shelfStep;
    const shelfBoard = new THREE.Mesh(new THREE.BoxGeometry(width - thick * 2, 0.032, depth - 0.02), mats.curlyKoa);
    shelfBoard.position.set(0, sy, 0);
    shelfBoard.receiveShadow = true;
    g.add(shelfBoard);

    for (let b = 0; b < bays; b++) {
      const xStart = -width / 2 + thick + b * (bayW + thick) + 0.03;
      const xEnd = xStart + bayW - 0.06;

      // Curated editorial display niches: coastal ceramic vessels, matte-white coral sculptures & art-book stacks
      const bayMid = (xStart + xEnd) / 2;
      const nicheKind = (s * 3 + b * 2 + seed) % 7;
      if (nicheKind === 1 || nicheKind === 4 || (openBack && nicheKind === 6)) {
        if (nicheKind === 4) {
          // Matte-white branching Hawaiian coral sculpture on a thin dark-bronze plinth beside an art-book stack
          const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.12), mats.bronzeMetal);
          plinth.position.set(bayMid - 0.12, sy + 0.025, 0.02);
          g.add(plinth);
          const coral = new THREE.Group();
          coral.position.set(bayMid - 0.12, sy + 0.034, 0.02);
          const coralStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.07, 8), mats.plasterWhite);
          coralStem.position.y = 0.035;
          coral.add(coralStem);
          for (let br = 0; br < 6; br++) {
            const ba = (br / 6) * Math.PI * 2 + 0.3;
            const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.015, 0.11 + (br % 2) * 0.035, 7), mats.plasterWhite);
            branch.position.set(Math.cos(ba) * 0.032, 0.095 + (br % 2) * 0.015, Math.sin(ba) * 0.026);
            branch.rotation.z = -Math.cos(ba) * 0.48;
            branch.rotation.x = Math.sin(ba) * 0.36;
            coral.add(branch);
            const tip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 7, 6), mats.plasterWhite);
            tip.position.set(Math.cos(ba) * 0.058, 0.145 + (br % 2) * 0.022, Math.sin(ba) * 0.044);
            coral.add(tip);
          }
          g.add(coral);
          // Stack of 3 large-format coastal architecture folio books + brass accent orb
          for (let k = 0; k < 3; k++) {
            const hb = new THREE.Mesh(
              new THREE.BoxGeometry(0.26 - k * 0.018, 0.03, 0.20),
              acc.bookMats[Math.floor(rand() * acc.bookMats.length)]
            );
            hb.position.set(bayMid + 0.12, sy + 0.031 + k * 0.031, 0.01);
            hb.rotation.y = (rand() - 0.5) * 0.14;
            g.add(hb);
          }
          const brassOrb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mats.brushedBrass);
          brassOrb.position.set(bayMid + 0.12, sy + 0.142, 0.02);
          g.add(brassOrb);
        } else {
          // Paired coastal ceramic vessels (tall stoneware vase + low wide sculptural bowl) & art-book stack
          const vase = createCeramicVase(ceramicPool[Math.floor(rand() * ceramicPool.length)], 0.72 + rand() * 0.24);
          vase.position.set(bayMid - 0.13, sy + 0.016, 0.02);
          g.add(vase);
          const bowlMat = ceramicPool[(Math.floor(rand() * ceramicPool.length) + 1) % ceramicPool.length];
          const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), bowlMat);
          bowl.scale.set(1.25, 0.75, 1.15);
          bowl.position.set(bayMid + 0.03, sy + 0.068, 0.03);
          g.add(bowl);
          for (let k = 0; k < 2; k++) {
            const hb = new THREE.Mesh(
              new THREE.BoxGeometry(0.23, 0.032, 0.19),
              acc.bookMats[Math.floor(rand() * acc.bookMats.length)]
            );
            hb.position.set(bayMid + 0.15, sy + 0.032 + k * 0.034, 0.0);
            hb.rotation.y = (rand() - 0.5) * 0.16;
            g.add(hb);
          }
        }
        continue;
      }

      // Varied-height, varied-tone hardcover book row
      let bx = xStart;
      while (bx < xEnd - 0.05) {
        const bw = 0.028 + rand() * 0.028;
        const bh = Math.min(shelfStep - 0.08, 0.2 + rand() * 0.12);
        const bd = Math.min(depth - 0.08, 0.19 + rand() * 0.05);
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          acc.bookMats[Math.floor(rand() * acc.bookMats.length)]
        );
        book.position.set(bx + bw / 2, sy + 0.016 + bh / 2, (depth - bd) * 0.15);
        g.add(book);
        bx += bw + 0.008 + (rand() > 0.86 ? 0.07 : 0);
      }
    }
  }

  return g;
}

// ============================================================================
// PROCEDURAL ALPHA-TESTED PLANTER BOTANICALS (Areca/Kentia Palm, Monstera, Sprigs)
// ============================================================================
let _planterBotanicalCache: {
  arecaMat: THREE.MeshStandardMaterial;
  arecaBrightMat: THREE.MeshStandardMaterial;
  arecaDepthMat: THREE.MeshDepthMaterial;
  monsteraMat: THREE.MeshStandardMaterial;
  monsteraDepthMat: THREE.MeshDepthMaterial;
  strelitziaMat: THREE.MeshStandardMaterial;
  strelitziaSunMat: THREE.MeshStandardMaterial;
  strelitziaChartreuseMat: THREE.MeshStandardMaterial;
  strelitziaDepthMat: THREE.MeshDepthMaterial;
  sprigMat: THREE.MeshStandardMaterial;
  caneMat: THREE.MeshStandardMaterial;
  pebbleMat: THREE.MeshStandardMaterial;
  basaltDarkMat: THREE.MeshStandardMaterial;
  basaltMidMat: THREE.MeshStandardMaterial;
  ribbedTerracottaMat: THREE.MeshStandardMaterial;
  ribbedCharcoalMat: THREE.MeshStandardMaterial;
  ribbedSandstoneMat: THREE.MeshStandardMaterial;
  potGeo: THREE.LatheGeometry;
  heroPotGeo: THREE.LatheGeometry;
  arecaOuterGeo: THREE.BufferGeometry;
  arecaInnerGeo: THREE.BufferGeometry;
  strelitziaOuterGeo: THREE.BufferGeometry;
  strelitziaInnerGeo: THREE.BufferGeometry;
  monsteraGeo: THREE.BufferGeometry;
  sprigGeo: THREE.BufferGeometry;
  pebbleGeo: THREE.SphereGeometry;
} | null = null;

function createStrelitziaLeafTexture(): THREE.CanvasTexture {
  const w = 384;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  // Sculptural paddle-shaped White Bird-of-Paradise (Strelitzia nicolai) blade
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.94);
  ctx.bezierCurveTo(cx - w * 0.28, h * 0.84, cx - w * 0.42, h * 0.52, cx - w * 0.34, h * 0.22);
  ctx.bezierCurveTo(cx - w * 0.26, h * 0.07, cx - w * 0.08, h * 0.03, cx, h * 0.02);
  ctx.bezierCurveTo(cx + w * 0.08, h * 0.03, cx + w * 0.26, h * 0.07, cx + w * 0.34, h * 0.22);
  ctx.bezierCurveTo(cx + w * 0.42, h * 0.52, cx + w * 0.28, h * 0.84, cx, h * 0.94);
  ctx.closePath();

  const grad = ctx.createLinearGradient(cx - w * 0.34, h * 0.94, cx + w * 0.32, h * 0.02);
  grad.addColorStop(0.0, '#1b421f');
  grad.addColorStop(0.28, '#2d662d');
  grad.addColorStop(0.60, '#4f913a');
  grad.addColorStop(0.84, '#79ba4b');
  grad.addColorStop(1.0, '#a6da64');
  ctx.fillStyle = grad;
  ctx.fill();

  // Clip to blade for fine parallel pinnate lateral venation & warm sunlit chartreuse translucency
  ctx.clip();
  const sheen = ctx.createRadialGradient(cx + w * 0.12, h * 0.28, 10, cx, h * 0.44, w * 0.50);
  sheen.addColorStop(0, 'rgba(218, 246, 134, 0.42)');
  sheen.addColorStop(0.45, 'rgba(156, 208, 92, 0.16)');
  sheen.addColorStop(1, 'rgba(14, 38, 16, 0.26)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  // Subtle sunlit chartreuse-olive apex & outer-edge dapple
  const tipGlow = ctx.createRadialGradient(cx, h * 0.12, 8, cx, h * 0.18, w * 0.36);
  tipGlow.addColorStop(0, 'rgba(206, 240, 118, 0.34)');
  tipGlow.addColorStop(1, 'rgba(206, 240, 118, 0.0)');
  ctx.fillStyle = tipGlow;
  ctx.fillRect(0, 0, w, h);

  // Parallel pinnate lateral veins radiating cleanly from central midrib
  ctx.lineWidth = 1.6;
  for (let y = h * 0.10; y < h * 0.90; y += 8.5) {
    ctx.strokeStyle = 'rgba(168, 214, 118, 0.24)';
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.quadraticCurveTo(cx - w * 0.18, y - 5, cx - w * 0.40, y - 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.quadraticCurveTo(cx + w * 0.18, y - 5, cx + w * 0.40, y - 16);
    ctx.stroke();
  }

  // Subtle dark furrow shadow beside the raised curved central midrib for 3D botanical relief
  ctx.strokeStyle = 'rgba(18, 46, 20, 0.38)';
  ctx.lineWidth = 10.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 2, h * 0.98);
  ctx.quadraticCurveTo(cx + 4, h * 0.50, cx + 1, h * 0.05);
  ctx.stroke();

  // Luminous sunlit golden-chartreuse central midrib
  const ribGrad = ctx.createLinearGradient(cx, h * 0.98, cx, h * 0.04);
  ribGrad.addColorStop(0, '#62983b');
  ribGrad.addColorStop(0.48, '#a6d866');
  ribGrad.addColorStop(1, '#d8f494');
  ctx.strokeStyle = ribGrad;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.98);
  ctx.quadraticCurveTo(cx + 2, h * 0.50, cx, h * 0.05);
  ctx.stroke();
  ctx.restore();

  // Natural trade-wind splits & serrated tears along outer blade margin (authentic Oahu Strelitzia silhouette)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const splits: [number, number, number][] = [
    [-1, 0.24, 0.13],
    [-1, 0.40, 0.19],
    [-1, 0.64, 0.15],
    [1, 0.31, 0.16],
    [1, 0.52, 0.20],
  ];
  for (const [side, yFrac, depth] of splits) {
    const sy = h * yFrac;
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.44, sy - 14);
    ctx.lineTo(cx + side * w * (0.36 - depth), sy - 2);
    ctx.lineTo(cx + side * w * 0.44, sy + 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Petiole stem stub at base
  ctx.strokeStyle = '#3f6e2b';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.99);
  ctx.lineTo(cx, h * 0.90);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWheelThrownPotMaps(
  baseRgb: [number, number, number],
  darkRgb: [number, number, number],
  lightRgb: [number, number, number]
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colC = document.createElement('canvas');
  colC.width = size;
  colC.height = size;
  const cCtx = colC.getContext('2d')!;

  const bmpC = document.createElement('canvas');
  bmpC.width = size;
  bmpC.height = size;
  const bCtx = bmpC.getContext('2d')!;

  // Horizontal wheel-thrown ribs & subtle kiln-fired mineral variation
  for (let y = 0; y < size; y++) {
    const rib = Math.sin((y / size) * Math.PI * 36) * 0.5 + 0.5;
    const band = Math.sin((y / size) * Math.PI * 6 + 0.8) * 0.18;
    const t = Math.max(0, Math.min(1, rib * 0.72 + 0.14 + band));
    const r = Math.round(darkRgb[0] * (1 - t) + lightRgb[0] * t * 0.55 + baseRgb[0] * 0.45 * t);
    const g = Math.round(darkRgb[1] * (1 - t) + lightRgb[1] * t * 0.55 + baseRgb[1] * 0.45 * t);
    const b = Math.round(darkRgb[2] * (1 - t) + lightRgb[2] * t * 0.55 + baseRgb[2] * 0.45 * t);
    cCtx.fillStyle = `rgb(${r},${g},${b})`;
    cCtx.fillRect(0, y, size, 1);

    const bv = Math.round(70 + rib * 155);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, 1);
  }
  // Subtle artisanal stoneware mineral flecks
  let seed = 419;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 650; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rad = 0.6 + rnd() * 1.4;
    cCtx.fillStyle = rnd() > 0.45 ? 'rgba(42, 26, 18, 0.12)' : 'rgba(248, 236, 220, 0.11)';
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

function createArecaFrondCanvasTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  // Slender arching central rachis
  const rachisGrad = ctx.createLinearGradient(cx, size * 0.98, cx, size * 0.05);
  rachisGrad.addColorStop(0, '#3a6627');
  rachisGrad.addColorStop(0.5, '#4f8532');
  rachisGrad.addColorStop(1, '#6ba442');
  ctx.strokeStyle = rachisGrad;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.98);
  ctx.lineTo(cx, size * 0.06);
  ctx.stroke();

  // 16 pairs of long, slender tapering pinnate Areca / Kentia leaflets
  const pairs = 16;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1); // 0 = base, 1 = tip
    const y = size * (0.86 - t * 0.78);
    const env = Math.sin(Math.pow(t, 0.75) * Math.PI * 0.92 + 0.14);
    const leafletLen = (72 + env * 148) * (1 - t * 0.22);
    const leafletWid = 8.5 + env * 6.5;
    const sweepUp = -0.34 - t * 0.52;

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx, y);
      ctx.scale(side, 1);
      ctx.rotate(sweepUp);

      const lg = ctx.createLinearGradient(0, 0, leafletLen, 0);
      lg.addColorStop(0, i % 3 === 0 ? '#1d4f21' : '#245d26');
      lg.addColorStop(0.55, i % 2 === 0 ? '#35792e' : '#3f8634');
      lg.addColorStop(1, '#65a846');
      ctx.fillStyle = lg;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(leafletLen * 0.42, -leafletWid, leafletLen, -leafletWid * 0.12);
      ctx.quadraticCurveTo(leafletLen * 0.45, leafletWid * 0.85, 0, 2.5);
      ctx.closePath();
      ctx.fill();

      // Fine central midrib highlight
      ctx.strokeStyle = 'rgba(176, 224, 128, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.lineTo(leafletLen * 0.88, -leafletWid * 0.1);
      ctx.stroke();

      ctx.restore();
    }
  }

  // Terminal apical twin spear leaflets
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx, size * 0.09);
    ctx.scale(side, 1);
    ctx.rotate(-1.28);
    ctx.fillStyle = '#5a9b3d';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(22, -6, 46, 0);
    ctx.quadraticCurveTo(22, 6, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createPlanterMonsteraTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const grad = ctx.createRadialGradient(cx, size * 0.45, 22, cx, size * 0.5, size * 0.48);
  grad.addColorStop(0, '#194e1f');
  grad.addColorStop(0.55, '#276828');
  grad.addColorStop(1, '#398033');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(cx, size * 0.92);
  ctx.bezierCurveTo(cx - 88, size * 0.96, cx - 206, size * 0.78, cx - 208, size * 0.50);
  ctx.bezierCurveTo(cx - 208, size * 0.22, cx - 106, size * 0.07, cx, size * 0.04);
  ctx.bezierCurveTo(cx + 106, size * 0.07, cx + 208, size * 0.22, cx + 208, size * 0.50);
  ctx.bezierCurveTo(cx + 206, size * 0.78, cx + 88, size * 0.96, cx, size * 0.92);
  ctx.closePath();
  ctx.fill();

  // Fenestration splits cut cleanly out of alpha
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (const sp of [
    { y: 0.26, len: 132, w: 16, tilt: -0.2 },
    { y: 0.42, len: 162, w: 18, tilt: -0.1 },
    { y: 0.58, len: 162, w: 18, tilt: 0.0 },
    { y: 0.73, len: 128, w: 15, tilt: 0.14 },
  ]) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * 222, size * sp.y);
      ctx.rotate(side * sp.tilt);
      ctx.beginPath();
      ctx.moveTo(0, -sp.w * 0.72);
      ctx.quadraticCurveTo(-side * sp.len * 0.65, -sp.w * 0.48, -side * sp.len, 0);
      ctx.quadraticCurveTo(-side * sp.len * 0.65, sp.w * 0.48, 0, sp.w * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(138, 204, 102, 0.58)';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.96);
  ctx.lineTo(cx, size * 0.1);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createBotanicalSprigTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  ctx.strokeStyle = '#3c6334';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.98);
  ctx.quadraticCurveTo(cx + 12, h * 0.5, cx - 6, h * 0.08);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const y = h * (0.78 - t * 0.64);
    const sx = cx + Math.sin(t * Math.PI) * 6;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(sx, y);
      ctx.scale(side, 1);
      ctx.rotate(-0.48 - t * 0.25);
      const len = 46 - t * 14;
      const wid = 20 - t * 5;
      ctx.fillStyle = i % 2 === 0 ? '#3f7646' : '#538c56';
      ctx.beginPath();
      ctx.ellipse(len * 0.58, 0, len * 0.56, wid * 0.52, 0, 0, Math.PI * 2);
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

function createCurvedPlanterFrondGeo(width: number, height: number, arch: number, cup: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 4, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0, pos.getY(i) + height * 0.5); // base at y = 0 (clamp Float32 epsilon)
    const t = Math.max(0, Math.min(1, y / height));
    const zArch = -arch * Math.pow(t, 1.9) * height;
    const yDroop = y - Math.pow(t, 2.6) * arch * height * 0.34;
    const xNorm = Math.abs(x) / (width * 0.5);
    const vCup = cup * (1 - xNorm) * width * Math.sin(t * Math.PI);
    pos.setXYZ(i, x, yDroop, zArch + vCup);
  }
  geo.computeVertexNormals();
  return geo;
}

function getPlanterBotanicalAssets() {
  if (_planterBotanicalCache) return _planterBotanicalCache;

  const arecaTex = createArecaFrondCanvasTexture();
  const monsteraTex = createPlanterMonsteraTexture();
  const sprigTex = createBotanicalSprigTexture();

  const arecaMat = new THREE.MeshStandardMaterial({
    map: arecaTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.50,
    metalness: 0.02,
  });
  const arecaBrightMat = new THREE.MeshStandardMaterial({
    map: arecaTex,
    color: 0xf4ffe8,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.46,
    metalness: 0.02,
  });
  const arecaDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: arecaTex,
    alphaTest: 0.42,
  });

  const monsteraMat = new THREE.MeshStandardMaterial({
    map: monsteraTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.40,
    metalness: 0.03,
  });
  const monsteraDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: monsteraTex,
    alphaTest: 0.42,
  });

  const sprigMat = new THREE.MeshStandardMaterial({
    map: sprigTex,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.55,
  });

  const strelitziaTex = createStrelitziaLeafTexture();
  const strelitziaMat = new THREE.MeshStandardMaterial({
    map: strelitziaTex,
    color: 0xd4e6cc,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.44,
    metalness: 0.02,
  });
  const strelitziaSunMat = new THREE.MeshStandardMaterial({
    map: strelitziaTex,
    color: 0xf0f8c4,
    emissive: new THREE.Color(0x22360e),
    emissiveIntensity: 0.09,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.37,
    metalness: 0.02,
  });
  const strelitziaChartreuseMat = new THREE.MeshStandardMaterial({
    map: strelitziaTex,
    color: 0xf8fca4,
    emissive: new THREE.Color(0x3a5816),
    emissiveIntensity: 0.14,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.33,
    metalness: 0.02,
  });
  const strelitziaDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: strelitziaTex,
    alphaTest: 0.38,
  });

  const terraMaps = createWheelThrownPotMaps([186, 106, 74], [142, 74, 48], [218, 146, 112]);
  const ribbedTerracottaMat = new THREE.MeshStandardMaterial({
    map: terraMaps.map,
    bumpMap: terraMaps.bumpMap,
    bumpScale: 0.011,
    roughness: 0.68,
    metalness: 0.03,
  });
  const charMaps = createWheelThrownPotMaps([62, 65, 68], [38, 41, 44], [86, 90, 94]);
  const ribbedCharcoalMat = new THREE.MeshStandardMaterial({
    map: charMaps.map,
    bumpMap: charMaps.bumpMap,
    bumpScale: 0.010,
    roughness: 0.56,
    metalness: 0.06,
  });
  const sandMaps = createWheelThrownPotMaps([202, 184, 158], [164, 146, 120], [228, 214, 192]);
  const ribbedSandstoneMat = new THREE.MeshStandardMaterial({
    map: sandMaps.map,
    bumpMap: sandMaps.bumpMap,
    bumpScale: 0.010,
    roughness: 0.64,
    metalness: 0.03,
  });

  // Sculpted architectural tapered ceramic vessel with subtle curved belly & rolled lip
  const potGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.185, 0.0),
      new THREE.Vector2(0.195, 0.025),
      new THREE.Vector2(0.215, 0.14),
      new THREE.Vector2(0.258, 0.34),
      new THREE.Vector2(0.285, 0.48),
      new THREE.Vector2(0.292, 0.535),
      new THREE.Vector2(0.275, 0.555),
      new THREE.Vector2(0.252, 0.54),
      new THREE.Vector2(0.246, 0.48),
    ],
    24
  );

  // Architectural wheel-thrown ribbed stoneware vessel with pronounced rolled rim & recessed basalt-pebble well
  const heroPotGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.205, 0.0),
      new THREE.Vector2(0.212, 0.024),
      new THREE.Vector2(0.202, 0.042),
      new THREE.Vector2(0.238, 0.13),
      new THREE.Vector2(0.276, 0.25),
      new THREE.Vector2(0.298, 0.38),
      new THREE.Vector2(0.304, 0.49),
      new THREE.Vector2(0.296, 0.535),
      new THREE.Vector2(0.318, 0.558),
      new THREE.Vector2(0.320, 0.585),
      new THREE.Vector2(0.302, 0.602),
      new THREE.Vector2(0.274, 0.594),
      new THREE.Vector2(0.264, 0.545),
      new THREE.Vector2(0.260, 0.485),
    ],
    32
  );

  _planterBotanicalCache = {
    arecaMat,
    arecaBrightMat,
    arecaDepthMat,
    monsteraMat,
    monsteraDepthMat,
    strelitziaMat,
    strelitziaSunMat,
    strelitziaChartreuseMat,
    strelitziaDepthMat,
    sprigMat,
    caneMat: new THREE.MeshStandardMaterial({ color: 0x456b2e, roughness: 0.65 }),
    pebbleMat: new THREE.MeshStandardMaterial({ color: 0x3b3d3e, roughness: 0.78 }),
    basaltDarkMat: new THREE.MeshStandardMaterial({ color: 0x222528, roughness: 0.64, metalness: 0.04 }),
    basaltMidMat: new THREE.MeshStandardMaterial({ color: 0x383c40, roughness: 0.74, metalness: 0.03 }),
    ribbedTerracottaMat,
    ribbedCharcoalMat,
    ribbedSandstoneMat,
    potGeo,
    heroPotGeo,
    arecaOuterGeo: createCurvedPlanterFrondGeo(0.56, 1.08, 0.46, 0.12),
    arecaInnerGeo: createCurvedPlanterFrondGeo(0.46, 0.96, 0.24, 0.10),
    strelitziaOuterGeo: createCurvedPlanterFrondGeo(0.38, 1.06, 0.56, 0.09),
    strelitziaInnerGeo: createCurvedPlanterFrondGeo(0.33, 1.16, 0.38, 0.075),
    monsteraGeo: createCurvedPlanterFrondGeo(0.44, 0.48, 0.26, 0.08),
    sprigGeo: createCurvedPlanterFrondGeo(0.13, 0.30, 0.18, 0.04),
    pebbleGeo: new THREE.SphereGeometry(0.026, 7, 6),
  };
  return _planterBotanicalCache;
}

// Architectural glazed ceramic planter with lush Areca / Kentia parlor palm & split-leaf Monstera
function createTropicalPlanter(acc: AccentPalette, potMat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const assets = getPlanterBotanicalAssets();

  const pot = new THREE.Mesh(assets.potGeo, potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  // Dark potting soil mound
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.244, 0.238, 0.04, 18), acc.soilDark);
  soil.position.y = 0.50;
  soil.receiveShadow = true;
  g.add(soil);

  // Top dressing of smooth volcanic Hawaiian river pebbles
  for (let p = 0; p < 14; p++) {
    const ang = p * 2.39996;
    const rad = 0.055 + ((p * 0.037) % 0.165);
    const peb = new THREE.Mesh(assets.pebbleGeo, assets.pebbleMat);
    peb.position.set(Math.cos(ang) * rad, 0.522, Math.sin(ang) * rad);
    peb.scale.set(1.15 + (p % 3) * 0.22, 0.52, 0.95 + ((p + 1) % 3) * 0.18);
    peb.rotation.y = ang;
    g.add(peb);
  }

  // 4 slender clustered Areca palm canes rising out of the soil
  for (let c = 0; c < 4; c++) {
    const ang = (c / 4) * Math.PI * 2 + 0.4;
    const h = 0.34 + (c % 2) * 0.10;
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, h, 7), assets.caneMat);
    cane.position.set(Math.cos(ang) * 0.045, 0.51 + h * 0.46, Math.sin(ang) * 0.045);
    cane.rotation.z = -Math.cos(ang) * 0.14;
    cane.rotation.x = Math.sin(ang) * 0.14;
    g.add(cane);
  }

  // Tier 1: 8 graceful outer cascading pinnate Areca / Kentia palm fronds
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + (i % 2) * 0.18;
    const frond = new THREE.Mesh(assets.arecaOuterGeo, i % 2 === 0 ? assets.arecaMat : assets.arecaBrightMat);
    frond.customDepthMaterial = assets.arecaDepthMat;
    frond.position.set(Math.cos(ang) * 0.04, 0.62 + (i % 2) * 0.06, Math.sin(ang) * 0.04);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = -ang + Math.PI / 2;
    frond.rotation.x = 0.36 + (i % 3) * 0.10;
    frond.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
    const sc = 0.88 + (i % 3) * 0.10;
    frond.scale.setScalar(sc);
    frond.castShadow = true;
    g.add(frond);
  }

  // Tier 2: 6 upright central arching Areca palm spears for lush crown volume
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.52;
    const frond = new THREE.Mesh(assets.arecaInnerGeo, i % 2 === 0 ? assets.arecaBrightMat : assets.arecaMat);
    frond.customDepthMaterial = assets.arecaDepthMat;
    frond.position.set(Math.cos(ang) * 0.025, 0.68 + (i % 2) * 0.08, Math.sin(ang) * 0.025);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = -ang + Math.PI / 2;
    frond.rotation.x = 0.14 + (i % 3) * 0.07;
    const sc = 0.82 + (i % 3) * 0.09;
    frond.scale.setScalar(sc);
    frond.castShadow = true;
    g.add(frond);
  }

  // Tier 3: 6 lower-tier curved split-leaf Monstera blades on slender petioles tucking around the rim
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.32;
    const petioleH = 0.24 + (i % 2) * 0.08;
    const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.010, petioleH, 5), assets.caneMat);
    petiole.position.set(Math.cos(ang) * 0.10, 0.52 + petioleH * 0.42, Math.sin(ang) * 0.10);
    petiole.rotation.order = 'YXZ';
    petiole.rotation.y = -ang + Math.PI / 2;
    petiole.rotation.x = 0.58;
    g.add(petiole);

    const blade = new THREE.Mesh(assets.monsteraGeo, assets.monsteraMat);
    blade.customDepthMaterial = assets.monsteraDepthMat;
    blade.position.set(Math.cos(ang) * 0.18, 0.56 + petioleH * 0.72, Math.sin(ang) * 0.18);
    blade.rotation.order = 'YXZ';
    blade.rotation.y = -ang + Math.PI / 2;
    blade.rotation.x = 0.86 + (i % 2) * 0.18;
    const sc = 0.78 + (i % 3) * 0.12;
    blade.scale.setScalar(sc);
    blade.castShadow = true;
    g.add(blade);
  }

  g.scale.setScalar(scale);
  return g;
}

// Round 18 Hero Lanai Planter: Wheel-thrown ribbed matte coral-terracotta / glazed stoneware vessel
// with rolled rim, recessed dark volcanic basalt pebble mulch bed & sculptural arching White Bird-of-Paradise + Monstera
function createHeroLanaiPlanter(
  acc: AccentPalette,
  style: 'terracotta' | 'charcoal' | 'sandstone' = 'terracotta',
  scale = 1.08
): THREE.Group {
  const g = new THREE.Group();
  const assets = getPlanterBotanicalAssets();
  const potMat =
    style === 'terracotta'
      ? assets.ribbedTerracottaMat
      : style === 'charcoal'
        ? assets.ribbedCharcoalMat
        : assets.ribbedSandstoneMat;

  const pot = new THREE.Mesh(assets.heroPotGeo, potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  // Recessed dark potting soil bed beneath the volcanic basalt pebble mulch
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.260, 0.254, 0.036, 20), acc.soilDark);
  soil.position.y = 0.535;
  soil.receiveShadow = true;
  g.add(soil);

  // Dense top-dressing of smooth dark volcanic Hawaiian basalt pebbles tucked inside the rolled rim
  for (let p = 0; p < 26; p++) {
    const ang = p * 2.39996;
    const rad = 0.042 + ((p * 0.041) % 0.195);
    const peb = new THREE.Mesh(
      assets.pebbleGeo,
      p % 3 === 0 ? assets.basaltMidMat : assets.basaltDarkMat
    );
    peb.position.set(Math.cos(ang) * rad, 0.558 + (p % 2) * 0.006, Math.sin(ang) * rad);
    peb.scale.set(1.22 + (p % 3) * 0.24, 0.48 + (p % 2) * 0.10, 0.96 + ((p + 1) % 3) * 0.20);
    peb.rotation.set((p % 3) * 0.08, ang, ((p + 1) % 2) * 0.06);
    peb.receiveShadow = true;
    g.add(peb);
  }

  // Sculptural arching White Bird-of-Paradise (Strelitzia nicolai) stalks & paddle leaves
  const strelSpecs: [number, number, number, number, boolean][] = [
    // [azimuthRad, tiltX, petioleLen, leafScale, isInner]
    [0.25, 0.34, 0.52, 1.04, true],
    [1.45, 0.30, 0.60, 1.10, true],
    [2.85, 0.38, 0.50, 1.00, true],
    [4.35, 0.35, 0.56, 1.06, true],
    [0.85, 0.60, 0.42, 0.98, false],
    [2.10, 0.64, 0.40, 1.00, false],
    [3.45, 0.62, 0.44, 1.02, false],
    [4.95, 0.58, 0.42, 0.96, false],
    [5.75, 0.66, 0.38, 0.94, false],
  ];
  strelSpecs.forEach(([ang, tiltX, pLen, lScale, isInner], idx) => {
    const baseR = isInner ? 0.028 : 0.058;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.018, pLen, 7),
      assets.caneMat
    );
    stem.position.set(
      Math.cos(ang) * (baseR + Math.sin(tiltX) * pLen * 0.34),
      0.55 + Math.cos(tiltX) * pLen * 0.46,
      Math.sin(ang) * (baseR + Math.sin(tiltX) * pLen * 0.34)
    );
    stem.rotation.order = 'YXZ';
    stem.rotation.y = -ang + Math.PI / 2;
    stem.rotation.x = tiltX * 0.72;
    stem.castShadow = true;
    g.add(stem);

    const bladeMat = isInner
      ? idx % 2 === 0
        ? assets.strelitziaChartreuseMat
        : assets.strelitziaSunMat
      : idx % 3 === 0
        ? assets.strelitziaSunMat
        : assets.strelitziaMat;
    const blade = new THREE.Mesh(
      isInner ? assets.strelitziaInnerGeo : assets.strelitziaOuterGeo,
      bladeMat
    );
    blade.customDepthMaterial = assets.strelitziaDepthMat;
    blade.position.set(
      Math.cos(ang) * (baseR + Math.sin(tiltX) * pLen * 0.68),
      0.55 + Math.cos(tiltX) * pLen * 0.88,
      Math.sin(ang) * (baseR + Math.sin(tiltX) * pLen * 0.68)
    );
    blade.rotation.order = 'YXZ';
    blade.rotation.y = -ang + Math.PI / 2;
    blade.rotation.x = tiltX + (isInner ? 0.06 : 0.14);
    blade.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.08;
    blade.scale.setScalar(lScale);
    blade.castShadow = true;
    g.add(blade);
  });

  // Round 22: Sculptural arching White Bird-of-Paradise (Strelitzia nicolai) cream-and-indigo bird bloom
  {
    const bloomGroup = new THREE.Group();
    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 0.56, 0.02),
      new THREE.Vector3(0.14, 1.15, 0.10),
      new THREE.Vector3(0.24, 1.68, 0.16),
      new THREE.Vector3(0.32, 2.02, 0.22),
    ]);
    const stalk = new THREE.Mesh(
      new THREE.TubeGeometry(stalkCurve, 16, 0.014, 7, false),
      assets.caneMat
    );
    stalk.castShadow = true;
    bloomGroup.add(stalk);

    const head = new THREE.Group();
    head.position.set(0.32, 2.02, 0.22);
    head.rotation.set(0.04, 0.35, -0.08);
    head.scale.setScalar(1.38);

    const bractMat = new THREE.MeshStandardMaterial({
      color: 0x3b2f4d,
      roughness: 0.44,
      metalness: 0.04,
    });
    const creamSepalMat = new THREE.MeshStandardMaterial({
      color: 0xf9f4e7,
      roughness: 0.46,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const indigoTongueMat = new THREE.MeshStandardMaterial({
      color: 0x4a5aa4,
      roughness: 0.42,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const bractGeo = new THREE.ConeGeometry(0.036, 0.24, 10);
    bractGeo.scale(0.68, 1.0, 1.25);
    bractGeo.rotateZ(-Math.PI / 2);
    const bract = new THREE.Mesh(bractGeo, bractMat);
    bract.position.set(0.09, 0.0, 0);
    bract.castShadow = true;
    head.add(bract);

    const calyx = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), bractMat);
    calyx.scale.set(1.25, 0.85, 0.72);
    calyx.position.set(-0.02, -0.005, 0);
    head.add(calyx);

    const sepalGeo = new THREE.ConeGeometry(0.028, 0.22, 8);
    sepalGeo.scale(0.42, 1.0, 1.15);
    for (const [sx, sy, sz, rz, rx] of [
      [0.03, 0.11, 0.0, 0.34, 0.06],
      [0.07, 0.10, 0.014, 0.08, 0.22],
      [0.06, 0.10, -0.014, 0.14, -0.22],
    ] as [number, number, number, number, number][]) {
      const sepal = new THREE.Mesh(sepalGeo, creamSepalMat);
      sepal.position.set(sx, sy, sz);
      sepal.rotation.set(rx, 0, rz);
      sepal.castShadow = true;
      head.add(sepal);
    }

    const tongueGeo = new THREE.ConeGeometry(0.016, 0.16, 7);
    tongueGeo.scale(0.55, 1.0, 1.05);
    tongueGeo.rotateZ(-Math.PI / 2 + 0.24);
    const tongue = new THREE.Mesh(tongueGeo, indigoTongueMat);
    tongue.position.set(0.11, 0.048, 0);
    head.add(tongue);

    bloomGroup.add(head);
    g.add(bloomGroup);
  }

  // Lower tier: 7 lush curved split-leaf Monstera blades spilling naturally over the rolled terracotta rim
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + 0.24;
    const petioleH = 0.26 + (i % 2) * 0.08;
    const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, petioleH, 5), assets.caneMat);
    petiole.position.set(Math.cos(ang) * 0.11, 0.56 + petioleH * 0.42, Math.sin(ang) * 0.11);
    petiole.rotation.order = 'YXZ';
    petiole.rotation.y = -ang + Math.PI / 2;
    petiole.rotation.x = 0.62;
    g.add(petiole);

    const blade = new THREE.Mesh(assets.monsteraGeo, assets.monsteraMat);
    blade.customDepthMaterial = assets.monsteraDepthMat;
    blade.position.set(Math.cos(ang) * 0.20, 0.60 + petioleH * 0.70, Math.sin(ang) * 0.20);
    blade.rotation.order = 'YXZ';
    blade.rotation.y = -ang + Math.PI / 2;
    blade.rotation.x = 0.88 + (i % 2) * 0.16;
    blade.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.09;
    blade.scale.setScalar(0.86 + (i % 3) * 0.12);
    blade.castShadow = true;
    g.add(blade);
  }

  g.scale.setScalar(scale);
  return g;
}

// Teak poolside sun lounger with warm-sand Sunbrella cushion, driftwood piping & casually draped Turkish linen towel
function createSunLounger(mats: MaterialLibrary, _acc: AccentPalette, variant = 0): THREE.Group {
  const g = new THREE.Group();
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

  const weltMat = new THREE.MeshStandardMaterial({ color: 0x887662, roughness: 0.92 });
  const cush1 = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.09, 1.24, 3, 0.03), mats.outdoorSunbrella);
  cush1.position.set(0, 0.4, 0.34);
  cush1.castShadow = true;
  cush1.receiveShadow = true;
  g.add(cush1);
  // Subtle driftwood welt seam along seat perimeter
  for (const wx of [-0.342, 0.342]) {
    const sw = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 1.18, 4, 8).rotateX(Math.PI / 2), weltMat);
    sw.position.set(wx, 0.438, 0.34);
    g.add(sw);
  }

  const cush2 = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.09, 0.72, 3, 0.03), mats.outdoorSunbrella);
  cush2.position.set(0, 0.57, -0.58);
  cush2.rotation.x = 0.48;
  cush2.castShadow = true;
  cush2.receiveShadow = true;
  g.add(cush2);

  // Tailored coastal-stripe headrest bolster
  const bolsterMat = new THREE.MeshStandardMaterial({
    map: getCoastalStripeTexture(),
    roughness: 0.92,
    envMapIntensity: 0.22,
  });
  const bolster = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.44, 14).rotateZ(Math.PI / 2),
    bolsterMat
  );
  bolster.position.set(0, 0.69, -0.68);
  bolster.castShadow = true;
  g.add(bolster);

  // Casually draped coastal-striped Turkish linen peshtemal towel (drapes across lower lounger & cascades slightly off one side)
  const towelMat = new THREE.MeshStandardMaterial({
    map: getTurkishTowelTexture(),
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.2,
    side: THREE.DoubleSide,
  });
  const drapeSide = variant % 2 === 0 ? 1 : -1;
  const towelGroup = new THREE.Group();
  towelGroup.position.set(0, 0.452, 0.52 + (variant % 2) * 0.08);
  towelGroup.rotation.y = drapeSide * 0.06;

  // Main folded/draped towel body resting cleanly over the warm-sand cushion
  const towelTop = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.018, 0.54, 2, 0.008), towelMat);
  towelTop.castShadow = true;
  towelTop.receiveShadow = true;
  towelGroup.add(towelTop);

  // Softly cascading corner drape hanging over the side of the teak frame (clear of legs & deck)
  const towelDrop = new THREE.Mesh(new RoundedBoxGeometry(0.016, 0.24, 0.48, 2, 0.006), towelMat);
  towelDrop.position.set(drapeSide * 0.352, -0.115, 0.01);
  towelDrop.rotation.z = drapeSide * 0.08;
  towelDrop.castShadow = true;
  towelGroup.add(towelDrop);

  // Delicate cream cotton fringe tassel trim along cascading lower edge
  const fringeMat = new THREE.MeshStandardMaterial({ color: 0xebe3d3, roughness: 0.96 });
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.46), fringeMat);
  fringe.position.set(drapeSide * 0.362, -0.245, 0.01);
  towelGroup.add(fringe);

  g.add(towelGroup);

  return g;
}

// Sculpted Haiku-style 3-blade carved-koa coastal ceiling fan (aerodynamic tapered blades + brushed bronze hub)
function createCeilingFan(
  mats: MaterialLibrary,
  x: number,
  y: number,
  z: number,
  downrodLen = 0.36,
  bladeSpan = 0.78
): THREE.Group {
  const fanGroup = new THREE.Group();
  fanGroup.position.set(x, y, z);

  // Flush dark-bronze ceiling canopy escutcheon
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.045, 16), mats.bronzeMetal);
  canopy.position.y = downrodLen;
  fanGroup.add(canopy);

  // Brushed dark-bronze downrod
  const downrod = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, downrodLen, 12), mats.bronzeMetal);
  downrod.position.y = downrodLen / 2;
  fanGroup.add(downrod);

  // Sleek cylindrical brushless motor housing w/ brushed-brass collar & warm 2700K bottom diffuser lens
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.122, 0.082, 20), mats.bronzeMetal);
  hub.castShadow = true;
  fanGroup.add(hub);
  const brassRing = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.124, 0.012, 20), mats.brushedBrass);
  brassRing.position.y = -0.022;
  fanGroup.add(brassRing);
  const ledCap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.012, 16), mats.coveGlow);
  ledCap.position.y = -0.043;
  fanGroup.add(ledCap);

  // Sculpted aerodynamic tapered Haiku-style carved-koa airfoil blade profile
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.0, -0.042);
  bladeShape.bezierCurveTo(bladeSpan * 0.25, -0.088, bladeSpan * 0.68, -0.095, bladeSpan, -0.046);
  bladeShape.quadraticCurveTo(bladeSpan + 0.045, 0.0, bladeSpan, 0.042);
  bladeShape.bezierCurveTo(bladeSpan * 0.68, 0.076, bladeSpan * 0.25, 0.072, 0.0, 0.038);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.015,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  bladeGeo.rotateX(Math.PI / 2);

  for (let b = 0; b < 3; b++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (b / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, mats.curlyKoa);
    blade.position.set(0.09, 0.008, 0);
    blade.rotation.x = 0.14; // aerodynamic pitch angle
    blade.rotation.z = 0.025; // subtle upward Haiku tip sweep
    blade.castShadow = true;
    pivot.add(blade);
    fanGroup.add(pivot);
  }
  return fanGroup;
}

// Gallery Shadow-Box Framed Oahu Coastal & Botanical Artwork with Archival Linen Mat
// When galleryMode=true (Y-Stair Atrium hero piece), uses a recessed dark-bronze shadow-gap frame + overhead brushed-bronze picture light bar
function createFramedArt(
  mats: MaterialLibrary,
  variant: number,
  w: number,
  h: number,
  galleryMode = false
): THREE.Group {
  const g = new THREE.Group();
  const frameW = galleryMode ? 0.034 : 0.042;
  const frameD = galleryMode ? 0.068 : 0.056;
  const shadowGap = galleryMode ? 0.014 : 0.0;
  const matBorder = Math.min(0.085, Math.min(w, h) * 0.09);

  // Recessed dark-charcoal shadow-gap backing recess (galleryMode)
  if (galleryMode) {
    const gapBack = new THREE.Mesh(
      new THREE.BoxGeometry(w + (matBorder + shadowGap) * 2, h + (matBorder + shadowGap) * 2, 0.014),
      new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.96, metalness: 0.1 })
    );
    gapBack.position.z = 0.008;
    g.add(gapBack);
  }

  // Warm archival cream-linen mat backing board
  const matBoard = new THREE.Mesh(
    new THREE.BoxGeometry(w + matBorder * 2, h + matBorder * 2, 0.018),
    new THREE.MeshStandardMaterial({ color: 0xf1eadc, roughness: 0.92, envMapIntensity: 0.25 })
  );
  matBoard.position.z = galleryMode ? 0.022 : 0.014;
  g.add(matBoard);

  // 4 mitered perimeter rails (crisp dark-bronze gallery casing in galleryMode, curly-koa otherwise)
  const railMat = galleryMode ? mats.bronzeMetal : mats.curlyKoa;
  const outerW = w + (matBorder + shadowGap) * 2 + frameW * 2;
  const outerH = h + (matBorder + shadowGap) * 2 + frameW * 2;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(outerW, frameW, frameD), railMat);
  topRail.position.set(0, outerH / 2 - frameW / 2, frameD / 2);
  topRail.castShadow = true;
  g.add(topRail);
  const botRail = topRail.clone();
  botRail.position.y = -(outerH / 2 - frameW / 2);
  g.add(botRail);
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(frameW, outerH - frameW * 2, frameD), railMat);
  leftRail.position.set(-(outerW / 2 - frameW / 2), 0, frameD / 2);
  leftRail.castShadow = true;
  g.add(leftRail);
  const rightRail = leftRail.clone();
  rightRail.position.x = outerW / 2 - frameW / 2;
  g.add(rightRail);

  // Inset painterly Oahu canvas artwork
  const canvas = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.014),
    new THREE.MeshStandardMaterial({
      map: createCoastalArtTexture(variant),
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.25,
    })
  );
  canvas.position.z = galleryMode ? 0.036 : 0.026;
  g.add(canvas);

  // Slim brushed-bronze overhead gallery picture light bar + subtle 2700K downward canvas wash
  if (galleryMode) {
    const lightY = outerH / 2 + 0.095;
    const barW = Math.min(0.68, w * 0.52);
    const armOut = 0.21;

    // Wall escutcheon backplate & twin slim curved bronze gooseneck arms
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.044, 0.018), mats.bronzeMetal);
    plate.position.set(0, lightY - 0.02, 0.009);
    g.add(plate);
    for (const ax of [-0.055, 0.055]) {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ax, lightY - 0.02, 0.016),
        new THREE.Vector3(ax * 1.45, lightY + 0.045, armOut * 0.52),
        new THREE.Vector3(ax * 1.85, lightY + 0.015, armOut),
      ]);
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.0065, 8, false), mats.bronzeMetal);
      g.add(arm);
    }

    // Slim brushed-bronze tubular picture light shade tilted 22° toward the canvas
    const shadeGroup = new THREE.Group();
    shadeGroup.position.set(0, lightY + 0.01, armOut);
    shadeGroup.rotation.x = 0.36;
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.021, barW, 14, 1, false, 0, Math.PI * 1.35).rotateZ(Math.PI / 2),
      mats.bronzeMetal
    );
    shadeGroup.add(shade);
    // Warm brushed-brass end-cap finials
    for (const sx of [-barW / 2, barW / 2]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 12).rotateZ(Math.PI / 2), mats.brushedBrass);
      cap.position.x = sx;
      shadeGroup.add(cap);
    }
    // Warm 2700K downward LED diffuser lens
    const diffuser = new THREE.Mesh(
      new THREE.BoxGeometry(barW - 0.03, 0.007, 0.014),
      new THREE.MeshStandardMaterial({
        color: 0xfff0d2,
        emissive: 0xffc676,
        emissiveIntensity: 1.5,
        roughness: 0.3,
      })
    );
    diffuser.position.set(0, -0.012, -0.006);
    shadeGroup.add(diffuser);
    g.add(shadeGroup);

    // Subtle warm 2700K downward light grazing the upper canvas (no washout)
    const wash = new THREE.PointLight(0xffd292, 0.72, 2.2, 2.0);
    wash.position.set(0, outerH / 2 - 0.08, armOut * 0.85);
    g.add(wash);
  }

  return g;
}

// Sculpted Woven-Linen Drapery Panel Stack on Slim Dark-Bronze Track (clear of open sliders & ocean view)
function createLinenDraperyStack(
  mats: MaterialLibrary,
  height: number,
  width = 0.42
): THREE.Group {
  const g = new THREE.Group();
  const linenMat = new THREE.MeshStandardMaterial({
    color: 0xf1eadc,
    roughness: 0.90,
    metalness: 0.0,
  });
  // Slim dark-bronze ceiling track header bar
  const track = new THREE.Mesh(new THREE.BoxGeometry(width + 0.10, 0.026, 0.045), mats.bronzeMetal);
  track.position.set(0, height - 0.013, 0);
  g.add(track);

  // 5 softly undulating vertical ripple-fold woven linen pleats
  const pleats = 5;
  const pleatW = width / pleats;
  for (let i = 0; i < pleats; i++) {
    const px = -width / 2 + (i + 0.5) * pleatW;
    const zOff = (i % 2 === 0 ? 1 : -1) * 0.028;
    const fold = new THREE.Mesh(
      new THREE.CylinderGeometry(pleatW * 0.56, pleatW * 0.64, height - 0.05, 10),
      linenMat
    );
    fold.scale.set(0.88, 1.0, 1.35);
    fold.position.set(px, (height - 0.05) / 2 + 0.015, zOff);
    fold.castShadow = true;
    fold.receiveShadow = true;
    g.add(fold);
  }
  return g;
}

// ============================================================================
// MAIN ROOM-BY-ROOM BUILDER
// ============================================================================
export function buildFurniture(scene: THREE.Scene, mats: MaterialLibrary): FurnitureSystem {
  const root = new THREE.Group();
  const F = LEVELS.MAIN;
  const G = LEVELS.GUEST;
  const U = LEVELS.UPPER;
  const acc = createAccentPalette(mats);
  const fans: THREE.Object3D[] = [];

  // =========================================================================
  // 1. LIVING 22 (x = 0.6..5.8, z = -5.4..-0.8 on F)
  // =========================================================================
  // Round 24: Hand-loomed coastal seagrass area rug framed by a tailored ~9 cm stitched dark-taupe cotton border binding
  const rugBorderMat = new THREE.MeshStandardMaterial({
    color: 0x67594b,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.24,
  });
  const rugStitchMat = new THREE.MeshStandardMaterial({
    color: 0xd9cbb6,
    roughness: 0.90,
  });

  const addStitchedSeagrassRug = (cx: number, y: number, cz: number, w: number, d: number) => {
    const border = new THREE.Mesh(
      new RoundedBoxGeometry(w + 0.18, 0.021, d + 0.18, 2, 0.006),
      rugBorderMat
    );
    border.position.set(cx, y + 0.0105, cz);
    border.receiveShadow = true;
    root.add(border);
    for (const sz of [-(d / 2 + 0.025), d / 2 + 0.025]) {
      const stH = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.002, 0.007), rugStitchMat);
      stH.position.set(cx, y + 0.0218, cz + sz);
      root.add(stH);
    }
    for (const sx of [-(w / 2 + 0.025), w / 2 + 0.025]) {
      const stV = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.002, d + 0.05), rugStitchMat);
      stV.position.set(cx + sx, y + 0.0218, cz);
      root.add(stV);
    }
    const rug = new THREE.Mesh(new RoundedBoxGeometry(w, 0.024, d, 2, 0.007), mats.seagrassRug);
    rug.position.set(cx, y + 0.012, cz);
    rug.receiveShadow = true;
    root.add(rug);
  };
  const livingRugBorder = new THREE.Mesh(new RoundedBoxGeometry(4.74, 0.021, 3.74, 2, 0.006), rugBorderMat);
  livingRugBorder.position.set(3.05, F + 0.0105, -3.1);
  livingRugBorder.receiveShadow = true;
  root.add(livingRugBorder);
  // Subtle warm-cream twin-needle topstitch line inset 1.4 cm outside the seagrass field
  for (const sz of [-1.805, 1.805]) {
    const stitchH = new THREE.Mesh(new THREE.BoxGeometry(4.61, 0.002, 0.007), rugStitchMat);
    stitchH.position.set(3.05, F + 0.0218, -3.1 + sz);
    root.add(stitchH);
  }
  for (const sx of [-2.305, 2.305]) {
    const stitchV = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.002, 3.61), rugStitchMat);
    stitchV.position.set(3.05 + sx, F + 0.0218, -3.1);
    root.add(stitchV);
  }
  const livingRug = new THREE.Mesh(new RoundedBoxGeometry(4.56, 0.024, 3.56, 2, 0.007), mats.seagrassRug);
  livingRug.position.set(3.05, F + 0.012, -3.1);
  livingRug.receiveShadow = true;
  root.add(livingRug);

  // Plush tufted bouclé-linen L-Sectional Sofa facing the ocean (-Z)
  const sofa = new THREE.Group();
  sofa.position.set(3.05, F, -2.15);
  const base1 = new THREE.Mesh(new RoundedBoxGeometry(3.45, 0.18, 1.02, 2, 0.02), mats.interiorWood);
  base1.position.set(0, 0.14, 0.65);
  base1.castShadow = true;
  sofa.add(base1);
  const base2 = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.18, 2.15, 2, 0.02), mats.interiorWood);
  base2.position.set(-1.22, 0.14, -0.45);
  base2.castShadow = true;
  sofa.add(base2);

  const sofaWeltMat = new THREE.MeshStandardMaterial({ color: 0x8e7f6d, roughness: 0.92 });
  const addCushionWelt = (parent: THREE.Object3D, cx: number, cy: number, cz: number, w: number, h: number, d: number, rx = 0) => {
    const wg = new THREE.Group();
    wg.position.set(cx, cy, cz);
    wg.rotation.x = rx;
    const hw = w / 2 - 0.014;
    const hd = d / 2 - 0.014;
    const topY = h / 2 - 0.014;
    for (const wz of [-hd, hd]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, w - 0.06, 8).rotateZ(Math.PI / 2), sofaWeltMat);
      bar.position.set(0, topY, wz);
      wg.add(bar);
    }
    for (const wx of [-hw, hw]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, d - 0.06, 8).rotateX(Math.PI / 2), sofaWeltMat);
      bar.position.set(wx, topY, 0);
      wg.add(bar);
    }
    parent.add(wg);
  };

  for (let i = 0; i < 3; i++) {
    const cx = -1.12 + i * 1.12;
    const c = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.22, 0.94, 4, 0.06), mats.boucleLinen);
    c.position.set(cx, 0.34, 0.63);
    c.castShadow = true;
    c.receiveShadow = true;
    sofa.add(c);
    addCushionWelt(sofa, cx, 0.34, 0.63, 1.06, 0.22, 0.94);
  }
  const chaiseCush = new THREE.Mesh(new RoundedBoxGeometry(0.94, 0.22, 1.55, 4, 0.06), mats.boucleLinen);
  chaiseCush.position.set(-1.22, 0.34, -0.68);
  chaiseCush.castShadow = true;
  chaiseCush.receiveShadow = true;
  sofa.add(chaiseCush);
  addCushionWelt(sofa, -1.22, 0.34, -0.68, 0.94, 0.22, 1.55);

  // Casually draped woven throw blanket over chaise foot
  const sofaThrowTop = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.04, 0.56, 3, 0.015), acc.throwAqua);
  sofaThrowTop.position.set(-1.22, 0.46, -1.16);
  sofaThrowTop.rotation.y = 0.05;
  sofa.add(sofaThrowTop);
  const sofaThrowDrop = new THREE.Mesh(new RoundedBoxGeometry(0.94, 0.34, 0.04, 2, 0.012), acc.throwAqua);
  sofaThrowDrop.position.set(-1.22, 0.28, -1.46);
  sofa.add(sofaThrowDrop);

  // Round 35: Secondary draped oatmeal-linen textured throw + sculpted cylindrical bolster pillows on Living 22 sectional
  const oatThrowMat = new THREE.MeshStandardMaterial({ color: 0xddd2be, roughness: 0.94 });
  const eastThrowTop = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.036, 0.88, 3, 0.014), oatThrowMat);
  eastThrowTop.position.set(1.22, 0.455, 0.62);
  eastThrowTop.rotation.y = -0.06;
  eastThrowTop.castShadow = true;
  sofa.add(eastThrowTop);
  const eastThrowDrop = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.28, 0.036, 2, 0.012), oatThrowMat);
  eastThrowDrop.position.set(1.24, 0.30, 0.16);
  sofa.add(eastThrowDrop);

  const bolsterSpecs: [number, number, number, number, number][] = [
    [-0.58, 0.50, 0.56, 0.14, 0xb86e52], // terracotta woven linen bolster
    [0.64, 0.50, 0.58, -0.18, 0x3b586c], // coastal indigo weave bolster
  ];
  for (const [bx, by, bz, bry, col] of bolsterSpecs) {
    const bMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 });
    const bg = new THREE.Group();
    bg.position.set(bx, by, bz);
    bg.rotation.y = bry;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.46, 16).rotateZ(Math.PI / 2), bMat);
    cyl.castShadow = true;
    bg.add(cyl);
    for (const sx of [-0.228, 0.228]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.080, 0.008, 8, 16).rotateY(Math.PI / 2), sofaWeltMat);
      ring.position.x = sx;
      bg.add(ring);
    }
    sofa.add(bg);
  }

  const backFrame = new THREE.Mesh(new RoundedBoxGeometry(3.45, 0.56, 0.22, 3, 0.04), mats.boucleLinen);
  backFrame.position.set(0, 0.54, 1.06);
  backFrame.castShadow = true;
  sofa.add(backFrame);
  for (let i = 0; i < 3; i++) {
    const bx = -1.1 + i * 1.1;
    const bc = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.42, 0.22, 4, 0.08), mats.boucleLinen);
    bc.position.set(bx, 0.64, 0.88);
    bc.rotation.x = -0.14;
    bc.castShadow = true;
    sofa.add(bc);
    // Tailored dark-taupe top & side welt seam on each back cushion
    const bw = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.92, 8).rotateZ(Math.PI / 2), sofaWeltMat);
    bw.position.set(bx, 0.835, 0.845);
    sofa.add(bw);
  }

  const pillowPos: [number, number, number, number, number][] = [
    [-1.42, 0.58, 0.68, 0.45, 0],
    [-0.95, 0.56, 0.72, 0.18, 2],
    [-0.18, 0.57, 0.72, -0.22, 1],
    [1.18, 0.58, 0.68, -0.4, 3],
    [1.46, 0.56, 0.72, -0.58, 5],
    [-1.35, 0.56, -0.18, 0.95, 0],
  ];
  const pipingMat = new THREE.MeshStandardMaterial({ color: 0x8b7e6d, roughness: 0.92 });
  const creaseShadowMat = new THREE.MeshStandardMaterial({
    color: 0x1a1714,
    roughness: 1.0,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  for (const [px, py, pz, ry, mi] of pillowPos) {
    const pg = new THREE.Group();
    pg.position.set(px, py, pz);
    pg.rotation.set(-0.22, ry, 0.08);
    // Plump dual-lobe pillow silhouette with gentle center hand-chopped pinch
    const pil = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.38, 0.145, 4, 0.062), acc.pillowMats[mi]);
    pil.castShadow = true;
    pg.add(pil);
    // Tailored contrast linen welt piping around perimeter
    const pipeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.34, 8).rotateZ(Math.PI / 2), pipingMat);
    pipeTop.position.set(0, 0.184, 0);
    pg.add(pipeTop);
    const pipeBot = pipeTop.clone();
    pipeBot.position.set(0, -0.184, 0);
    pg.add(pipeBot);
    for (const sx of [-0.204, 0.204]) {
      const pipeSide = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.30, 8), pipingMat);
      pipeSide.position.set(sx, 0, 0);
      pg.add(pipeSide);
    }
    // Subtle soft diagonal fabric crease shading on front & top crown
    const crease = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.045), creaseShadowMat);
    crease.position.set(0, 0.02, -0.074);
    crease.rotation.y = Math.PI;
    crease.rotation.z = 0.18;
    pg.add(crease);
    sofa.add(pg);
  }
  root.add(sofa);

  // Live-Edge Hawaiian Monkeypod Coffee Table + Curated Coastal Vignette
  const coffeeTop = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.085, 0.94, 4, 0.03), mats.monkeypodSlab);
  coffeeTop.position.set(3.25, F + 0.38, -3.15);
  coffeeTop.castShadow = true;
  coffeeTop.receiveShadow = true;
  root.add(coffeeTop);
  for (const lx of [2.68, 3.82]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.68), mats.bronzeMetal);
    leg.position.set(lx, F + 0.17, -3.15);
    leg.castShadow = true;
    root.add(leg);
  }
  const tableTopY = F + 0.422;
  // Sculptural matte stoneware tray with raised perimeter rim
  const stonewareMat = new THREE.MeshStandardMaterial({ color: 0xd9d0c1, roughness: 0.78 });
  const trayGroup = new THREE.Group();
  trayGroup.position.set(2.96, tableTopY, -3.10);
  trayGroup.rotation.y = -0.08;
  const trayBase = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.016, 0.38, 2, 0.005), stonewareMat);
  trayBase.position.y = 0.008;
  trayBase.castShadow = true;
  trayGroup.add(trayBase);
  for (const rz of [-0.182, 0.182]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.026, 0.016), stonewareMat);
    rim.position.set(0, 0.022, rz);
    trayGroup.add(rim);
  }
  for (const rx of [-0.272, 0.272]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.38), stonewareMat);
    rim.position.set(rx, 0.022, 0);
    trayGroup.add(rim);
    // Sculpted arched brushed-brass carry handle & standoff collars on each end of the stoneware tray
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx, 0.036, -0.072),
      new THREE.Vector3(rx + Math.sign(rx) * 0.014, 0.062, -0.056),
      new THREE.Vector3(rx + Math.sign(rx) * 0.018, 0.068, 0.0),
      new THREE.Vector3(rx + Math.sign(rx) * 0.014, 0.062, 0.056),
      new THREE.Vector3(rx, 0.036, 0.072),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(hCurve, 16, 0.0052, 8, false), mats.brushedBrass);
    handle.castShadow = true;
    trayGroup.add(handle);
    for (const hz of [-0.072, 0.072]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0095, 0.008, 10), mats.brushedBrass);
      collar.position.set(rx, 0.037, hz);
      trayGroup.add(collar);
    }
  }
  // Fine inlaid brushed-brass upper rim accent along all four stoneware tray edges
  for (const rz of [-0.182, 0.182]) {
    const brassRimH = new THREE.Mesh(new THREE.BoxGeometry(0.562, 0.004, 0.005), mats.brushedBrass);
    brassRimH.position.set(0, 0.036, rz);
    trayGroup.add(brassRimH);
  }
  for (const rx of [-0.272, 0.272]) {
    const brassRimV = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.004, 0.382), mats.brushedBrass);
    brassRimV.position.set(rx, 0.036, 0);
    trayGroup.add(brassRimV);
  }
  // Low glazed ceramic bowl nestled inside stoneware tray
  const coffeeBowl = new THREE.Mesh(BOWL_GEO, acc.ceramicTeal);
  coffeeBowl.scale.set(0.74, 0.56, 0.74);
  coffeeBowl.position.set(-0.11, 0.016, -0.01);
  coffeeBowl.castShadow = true;
  trayGroup.add(coffeeBowl);
  // Sculpted natural branching cream-coral specimen beside the bowl
  const coralSpecMat = new THREE.MeshStandardMaterial({ color: 0xf1e9db, roughness: 0.88 });
  const coralGroup = new THREE.Group();
  coralGroup.position.set(0.14, 0.022, 0.02);
  for (const [angX, angZ, h, r] of [
    [0.0, 0.0, 0.11, 0.018],
    [0.42, 0.35, 0.095, 0.013],
    [-0.38, 0.45, 0.088, 0.012],
    [0.32, -0.46, 0.092, 0.013],
    [-0.44, -0.34, 0.082, 0.011],
  ]) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r, h, 8), coralSpecMat);
    branch.position.set(Math.sin(angZ) * h * 0.35, h * 0.48, Math.sin(angX) * h * 0.35);
    branch.rotation.set(angX, 0, -angZ);
    branch.castShadow = true;
    coralGroup.add(branch);
  }
  trayGroup.add(coralGroup);
  root.add(trayGroup);

  // Two linen-bound surf & coastal architecture monographs with crisp cream page blocks
  const sandLinenBookMat = new THREE.MeshStandardMaterial({ color: 0xcabca6, roughness: 0.88 });
  const slateLinenBookMat = new THREE.MeshStandardMaterial({ color: 0x5c727e, roughness: 0.86 });
  const pageBlockMat = new THREE.MeshStandardMaterial({ color: 0xf5efe4, roughness: 0.92 });
  const addMonograph = (x: number, y: number, z: number, w: number, h: number, d: number, ry: number, coverMat: THREE.Material) => {
    const bg = new THREE.Group();
    bg.position.set(x, y, z);
    bg.rotation.y = ry;
    const pages = new THREE.Mesh(new THREE.BoxGeometry(w - 0.014, h - 0.008, d - 0.014), pageBlockMat);
    bg.add(pages);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), coverMat);
    cover.scale.set(1, 0.24, 1);
    cover.position.y = h * 0.42;
    bg.add(cover);
    const backCov = cover.clone();
    backCov.position.y = -h * 0.42;
    bg.add(backCov);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.014, h, d), coverMat);
    spine.position.x = -w / 2 + 0.006;
    bg.add(spine);
    root.add(bg);
  };
  addMonograph(3.62, tableTopY + 0.020, -3.20, 0.39, 0.040, 0.29, 0.14, sandLinenBookMat);
  addMonograph(3.63, tableTopY + 0.056, -3.19, 0.33, 0.032, 0.25, 0.04, slateLinenBookMat);

  // Round 35: Honed dark lava-stone coaster tray + two coastal ceramic tumblers & fluted travertine low bowl on Living 22 coffee table
  {
    const lavaMat = new THREE.MeshStandardMaterial({ color: 0x303338, roughness: 0.82, metalness: 0.04 });
    const lavaTray = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.018, 0.18, 2, 0.006), lavaMat);
    lavaTray.position.set(3.48, tableTopY + 0.009, -2.86);
    lavaTray.rotation.y = -0.12;
    lavaTray.castShadow = true;
    root.add(lavaTray);
    const tumblerMat = new THREE.MeshPhysicalMaterial({ color: 0xb7d9d8, roughness: 0.12, transmission: 0.0, transparent: true, opacity: 0.68, ior: 1.5, reflectivity: 0.9 });
    for (const [tx, tz] of [[3.42, -2.86], [3.54, -2.85]]) {
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.085, 14), tumblerMat);
      glass.position.set(tx, tableTopY + 0.060, tz);
      glass.castShadow = true;
      root.add(glass);
    }
    const travMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc9, roughness: 0.72 });
    const travBowl = new THREE.Mesh(BOWL_GEO, travMat);
    travBowl.scale.set(0.58, 0.42, 0.58);
    travBowl.position.set(3.04, tableTopY + 0.004, -2.84);
    travBowl.castShadow = true;
    root.add(travBowl);
  }

  // Sculpted leather & teak accent lounge chair on east side of Living 22
  const livChair = createLoungeChair(mats, acc.leather, mats.interiorWood);
  livChair.position.set(5.05, F, -3.45);
  livChair.rotation.y = -Math.PI * 0.62;
  root.add(livChair);

  // Brushed-Brass Arc Floor Lamp beside Living 22 sectional
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.04, 18), mats.coralStone);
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
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.245, 0.265, 28, 1, true), acc.lampShade);
  lampShade.position.set(4.55, F + 1.78, -2.02);
  lampShade.castShadow = true;
  root.add(lampShade);
  // Subtle brushed-brass top spider ring & warm 2700K glowing internal bulb core
  const lampFinialRing = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.005, 8, 28), mats.brushedBrass);
  lampFinialRing.rotation.x = Math.PI / 2;
  lampFinialRing.position.set(4.55, F + 1.912, -2.02);
  root.add(lampFinialRing);
  const lampBulbGlow = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), mats.coveGlow);
  lampBulbGlow.position.set(4.55, F + 1.81, -2.02);
  root.add(lampBulbGlow);

  // Framed North Shore Coastal Artwork on Atrium Coral-Stone Wall (Velzyland Surf Swell)
  const atriumArt = createFramedArt(mats, 0, 1.44, 1.06, true);
  atriumArt.position.set(0.06, F + 1.65, 1.65);
  atriumArt.rotation.y = Math.PI / 2;
  root.add(atriumArt);

  // Sculpted Woven-Linen Drapery Stacks tucked neatly beside Living Room oceanfront slider piers (clear of view!)
  for (const dx of [0.46, 5.72, 6.46, 11.76]) {
    const drape = createLinenDraperyStack(mats, 2.74, 0.36);
    drape.position.set(dx, F, -5.84);
    root.add(drape);
  }

  // Subtle architectural curly-koa / stone baseboard trim along visible interior partition walls
  const baseTrim1 = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.10, 5.6), mats.curlyKoa);
  baseTrim1.position.set(0.05, F + 0.05, 3.0);
  root.add(baseTrim1);
  const baseTrim2 = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.10, 0.024), mats.curlyKoa);
  baseTrim2.position.set(13.3, F + 0.05, 6.02);
  root.add(baseTrim2);

  const livingFan = createCeilingFan(mats, 3.05, F + 2.86, -3.1);
  root.add(livingFan);
  fans.push(livingFan);

  // =========================================================================
  // 2. KITCHEN 18 (Double Curly-Koa Islands matching joe_kitchen.jpg, Waterfall Quartzite,
  //    48" Pro Range, Sculpted Koa/Brass Hood, Paneled Fridge Wall, Pendants)
  // =========================================================================
  const counterH = 0.9144;

  // Helper for book-matched vertical curly-koa cabinet door panels w/ recessed bronze reveals,
  // horizontal drawer grooves & sleek brushed-brass architectural edge/tab pulls
  const addKoaDoorPanels = (
    parent: THREE.Object3D,
    cx: number,
    yBase: number,
    zFace: number,
    totalW: number,
    panelH: number,
    panels: number,
    facingDir: number,
    withTabPulls = true,
    withDrawerReveal = false
  ) => {
    const pw = totalW / panels - 0.018;
    for (let i = 0; i < panels; i++) {
      const px = cx - totalW / 2 + (i + 0.5) * (totalW / panels);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(pw, panelH, 0.022), mats.curlyKoa);
      panel.position.set(px, yBase + panelH / 2, zFace + facingDir * 0.012);
      panel.castShadow = true;
      parent.add(panel);
      // Subtle recessed vertical dark-bronze reveal line between doors
      if (i < panels - 1) {
        const rev = new THREE.Mesh(new THREE.BoxGeometry(0.012, panelH, 0.018), mats.bronzeMetal);
        rev.position.set(px + (totalW / panels) / 2, yBase + panelH / 2, zFace + facingDir * 0.008);
        parent.add(rev);
      }
      // Horizontal recessed drawer reveal line (top utensil drawer + lower deep pot drawer)
      if (withDrawerReveal && panelH < 1.2) {
        const dY = yBase + panelH * 0.72;
        const hRev = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.004, 0.010, 0.026), mats.bronzeMetal);
        hRev.position.set(px, dY, zFace + facingDir * 0.014);
        parent.add(hRev);
        if (withTabPulls) {
          // Lower drawer brushed-brass architectural edge tab pull
          const lowPull = new THREE.Mesh(new THREE.BoxGeometry(Math.min(0.16, pw * 0.36), 0.014, 0.024), mats.brushedBrass);
          lowPull.position.set(px, dY - 0.020, zFace + facingDir * 0.024);
          parent.add(lowPull);
        }
      }
      // Top brushed-brass architectural edge/tab pull
      if (withTabPulls && panelH < 1.2) {
        const tabPull = new THREE.Mesh(new THREE.BoxGeometry(Math.min(0.16, pw * 0.36), 0.014, 0.024), mats.brushedBrass);
        tabPull.position.set(px, yBase + panelH - 0.018, zFace + facingDir * 0.024);
        parent.add(tabPull);
      }
    }
  };

  // Round 26: Dining-side Bar (Island 1) — Permit 7/A011, 12/A012 Elev D & Nov 2026 IMG_5452.jpeg fidelity
  // Flush double-sided curly-koa storage bar (~12'-6" x 2'-10" = 3.82 m x 0.86 m) — zero counter overhang, zero stools!
  const isl1 = new THREE.Group();
  const isl1Kick = new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.1, 0.74), mats.bronzeMetal);
  isl1Kick.position.set(9.85, F + 0.05, 1.35);
  isl1.add(isl1Kick);
  // Warm 2700K recessed LED toe-kick glow strips tucked cleanly beneath Island 1 curly-koa overhang
  for (const kz of [1.35 - 0.385, 1.35 + 0.385]) {
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(3.68, 0.018, 0.022), mats.coveGlow);
    ledStrip.position.set(9.85, F + 0.095, kz);
    isl1.add(ledStrip);
  }
  const isl1Body = new THREE.Mesh(new RoundedBoxGeometry(3.82, counterH - 0.14, 0.84, 2, 0.01), mats.curlyKoa);
  isl1Body.position.set(9.85, F + 0.1 + (counterH - 0.14) / 2, 1.35);
  isl1Body.castShadow = true;
  isl1Body.receiveShadow = true;
  isl1.add(isl1Body);
  // Double-sided book-matched vertical curly-koa storage doors on both Dining (-Z) and Kitchen (+Z) faces w/ brass edge pulls
  addKoaDoorPanels(isl1, 9.85, F + 0.11, 0.93, 3.72, counterH - 0.17, 6, -1, true, false);
  addKoaDoorPanels(isl1, 9.85, F + 0.11, 1.77, 3.72, counterH - 0.17, 6, 1, true, true);
  // Solid vertical curly-koa structural pilaster stiles dividing the double-sided dining bar cabinets (IMG_5452.jpeg!)
  for (const px of [8.58, 9.85, 11.12]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.055, counterH - 0.08, 0.88), mats.curlyKoa);
    stile.position.set(px, F + (counterH - 0.04) / 2, 1.35);
    stile.castShadow = true;
    isl1.add(stile);
  }

  // Flush waterfall white-veined honed quartzite top & mitered 45° side slabs (zero seating overhang!)
  const isl1Top = new THREE.Mesh(new RoundedBoxGeometry(3.94, 0.055, 0.90, 2, 0.008), mats.quartzite);
  isl1Top.position.set(9.85, F + counterH - 0.025, 1.35);
  isl1Top.castShadow = true;
  isl1Top.receiveShadow = true;
  isl1.add(isl1Top);
  // Crisp bronze shadow-gap reveal beneath top quartzite slab where koa doors meet stone
  const isl1Reveal = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.012, 0.86), mats.bronzeMetal);
  isl1Reveal.position.set(9.85, F + counterH - 0.056, 1.35);
  isl1.add(isl1Reveal);
  for (const sx of [7.90, 11.80]) {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(0.055, counterH, 0.90), mats.quartzite);
    wf.position.set(sx, F + counterH / 2, 1.35);
    wf.castShadow = true;
    isl1.add(wf);
    const miterBevel = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.904), mats.quartzite);
    miterBevel.position.set(sx + (sx < 9 ? -0.022 : 0.022), F + counterH - 0.006, 1.35);
    miterBevel.rotation.z = Math.PI / 4;
    isl1.add(miterBevel);
  }
  // Recessed dark undermount stainless workstation sink & brushed-brass gooseneck bridge faucet w/ soap dispenser
  const sink1 = createWorkstationSink(mats, 0.72, 0.45, true);
  sink1.position.set(8.987, F + counterH + 0.001, 1.38);
  isl1.add(sink1);
  const f1 = createGooseneckFaucet(mats, true);
  f1.position.set(8.987, F + counterH, 1.63);
  isl1.add(f1);

  // Countertop accents on Island 1: koa fruit bowl w/ Hawaiian golden pineapple & citrus, espresso bar & mugs
  const fruitBowl = new THREE.Mesh(BOWL_GEO, mats.curlyKoa);
  fruitBowl.position.set(10.35, F + counterH + 0.004, 1.24);
  isl1.add(fruitBowl);
  // Sculpted Hawaiian golden pineapple nestled in the koa fruit bowl
  const pineMat = new THREE.MeshStandardMaterial({ color: 0xd99626, roughness: 0.62 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f6b32, roughness: 0.58 });
  const pineBody = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.15, 10), pineMat);
  pineBody.position.set(10.38, F + counterH + 0.12, 1.27);
  pineBody.rotation.z = -0.18;
  pineBody.castShadow = true;
  isl1.add(pineBody);
  for (let l = 0; l < 6; l++) {
    const ang = (l / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.10, 5), pineLeafMat);
    leaf.position.set(10.40 + Math.cos(ang) * 0.022, F + counterH + 0.22, 1.27 + Math.sin(ang) * 0.022);
    leaf.rotation.set(Math.sin(ang) * 0.42, 0, -Math.cos(ang) * 0.42 - 0.14);
    isl1.add(leaf);
  }
  const fruitMats = [
    new THREE.MeshStandardMaterial({ color: 0xec9e2c, roughness: 0.42 }), // Meyer lemon / mango
    new THREE.MeshStandardMaterial({ color: 0x6ea838, roughness: 0.44 }), // Tahitian lime
    new THREE.MeshStandardMaterial({ color: 0xe05d34, roughness: 0.45 }), // Hawaiian sunrise papaya/mango
  ];
  for (let i = 0; i < 4; i++) {
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), fruitMats[i % 3]);
    fruit.position.set(10.27 + (i - 1.2) * 0.042, F + counterH + 0.075, 1.21 + (i % 2) * 0.045);
    isl1.add(fruit);
  }
  // Architectural stainless espresso machine w/ portafilter, pressure gauge, steam wand & Kona coffee mugs
  const espBody = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.34, 0.34, 2, 0.016), mats.stainlessSteel);
  espBody.position.set(11.35, F + counterH + 0.17, 1.48);
  espBody.castShadow = true;
  isl1.add(espBody);
  const espTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.13), acc.matteBlack);
  espTrim.position.set(11.35, F + counterH + 0.028, 1.26);
  isl1.add(espTrim);
  // Grouphead & angled walnut-handled chrome portafilter
  const groupHead = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12), mats.stainlessSteel);
  groupHead.position.set(11.35, F + counterH + 0.20, 1.27);
  isl1.add(groupHead);
  const pfHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.14, 8).rotateX(Math.PI / 2), mats.curlyKoa);
  pfHandle.position.set(11.35, F + counterH + 0.18, 1.18);
  isl1.add(pfHandle);
  // Pressure dial gauge & steam wand
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 12).rotateX(Math.PI / 2), acc.ceramicIvory);
  dial.position.set(11.35, F + counterH + 0.285, 1.31);
  isl1.add(dial);
  const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 6), mats.stainlessSteel);
  wand.position.set(11.46, F + counterH + 0.16, 1.28);
  wand.rotation.z = -0.22;
  isl1.add(wand);
  // Ceramic mugs w/ dark Kona coffee crema
  const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x3b2212, roughness: 0.25 });
  for (const cx of [11.02, 11.13]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.027, 0.072, 12), acc.ceramicIvory);
    cup.position.set(cx, F + counterH + 0.036, 1.30);
    cup.castShadow = true;
    isl1.add(cup);
    const crema = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 10), coffeeMat);
    crema.position.set(cx, F + counterH + 0.068, 1.30);
    isl1.add(crema);
  }
  // Serving tray & wine glasses
  const tray = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.018, 0.24, 2, 0.006), mats.brushedBrass);
  tray.position.set(9.78, F + counterH + 0.01, 1.08);
  isl1.add(tray);
  for (const gx of [9.7, 9.84]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.1, 8), mats.architecturalGlass);
    stem.position.set(gx, F + counterH + 0.07, 1.08);
    isl1.add(stem);
    const bowlG = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.085, 12), mats.architecturalGlass);
    bowlG.position.set(gx, F + counterH + 0.155, 1.08);
    isl1.add(bowlG);
  }
  root.add(isl1);

  // Permit 7/A011, A007 & IMG_5452.jpeg: Zero counter stools along Dining-side storage bar and zero pendants in Kitchen 18!

  // Island 2 (Secondary prep/chef island parallel behind Island 1)
  const isl2 = new THREE.Group();
  const isl2Kick = new THREE.Mesh(new THREE.BoxGeometry(3.98, 0.1, 1.02), mats.bronzeMetal);
  isl2Kick.position.set(11.65, F + 0.05, 3.25);
  isl2.add(isl2Kick);
  // Warm 2700K recessed LED toe-kick glow strips tucked cleanly beneath Island 2 curly-koa overhang
  for (const kz of [3.25 - 0.525, 3.25 + 0.525]) {
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(3.94, 0.018, 0.022), mats.coveGlow);
    ledStrip.position.set(11.65, F + 0.095, kz);
    isl2.add(ledStrip);
  }
  const isl2Body = new THREE.Mesh(new RoundedBoxGeometry(4.1, counterH - 0.14, 1.15, 2, 0.01), mats.curlyKoa);
  isl2Body.position.set(11.65, F + 0.1 + (counterH - 0.14) / 2, 3.25);
  isl2Body.castShadow = true;
  isl2Body.receiveShadow = true;
  isl2.add(isl2Body);
  addKoaDoorPanels(isl2, 11.65, F + 0.11, 2.675, 3.98, counterH - 0.17, 6, -1, true, true);
  addKoaDoorPanels(isl2, 11.65, F + 0.11, 3.825, 3.98, counterH - 0.17, 6, 1, true, true);

  const isl2Top = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.055, 1.24, 2, 0.008), mats.quartzite);
  isl2Top.position.set(11.65, F + counterH - 0.025, 3.25);
  isl2Top.receiveShadow = true;
  isl2.add(isl2Top);
  const isl2Reveal = new THREE.Mesh(new THREE.BoxGeometry(4.12, 0.012, 1.18), mats.bronzeMetal);
  isl2Reveal.position.set(11.65, F + counterH - 0.056, 3.25);
  isl2.add(isl2Reveal);
  for (const sx of [9.57, 13.73]) {
    const wf2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, counterH, 1.24), mats.quartzite);
    wf2.position.set(sx, F + counterH / 2, 3.25);
    isl2.add(wf2);
  }
  const sink2 = createWorkstationSink(mats, 0.64, 0.43, false);
  sink2.position.set(11.8, F + counterH + 0.001, 3.25);
  isl2.add(sink2);
  const f2 = createGooseneckFaucet(mats, true);
  f2.position.set(11.8, F + counterH, 3.52);
  isl2.add(f2);
  // Butcher-block koa cutting board & ceramic herb crock
  const board = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.035, 0.36, 2, 0.008), mats.interiorWood);
  board.position.set(10.65, F + counterH + 0.018, 3.22);
  isl2.add(board);
  const crock = createCeramicVase(acc.ceramicTeal, 0.58);
  crock.position.set(13.15, F + counterH, 3.32);
  isl2.add(crock);
  root.add(isl2);

  // Permit A007: Zero hanging pendants over Island 2 (lit cleanly by recessed downlights & floating ceiling coffer)

  // Round 26: Kitchen Back Wall — Permit 7/A011, 12/A012 Elev C & Nov 2026 IMG_5452.jpeg fidelity
  // Continuous flush curly-koa base cabinetry, 36" flush induction cooktop + pop-up brushed-stainless rear downdraft vent
  // (zero range hood, zero upper wall cabinets!), clean backlit ocean-teal sea-glass backsplash & smooth warm-white wall above
  const backKick = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.10, 0.66), mats.bronzeMetal);
  backKick.position.set(12.2, F + 0.05, 5.67);
  root.add(backKick);
  const backBaseRun = new THREE.Mesh(new THREE.BoxGeometry(5.30, counterH - 0.10, 0.72), mats.curlyKoa);
  backBaseRun.position.set(12.2, F + 0.10 + (counterH - 0.10) / 2, 5.65);
  backBaseRun.castShadow = true;
  backBaseRun.receiveShadow = true;
  root.add(backBaseRun);
  addKoaDoorPanels(root, 12.2, F + 0.11, 5.29, 5.20, counterH - 0.15, 7, -1, true, true);
  const backCounterTop = new THREE.Mesh(new RoundedBoxGeometry(5.32, 0.052, 0.76, 2, 0.008), mats.quartzite);
  backCounterTop.position.set(12.2, F + counterH + 0.024, 5.65);
  backCounterTop.receiveShadow = true;
  root.add(backCounterTop);

  // Flush 36" (0.914 m x 0.54 m) Induction / Stainless Cooktop set cleanly into the honed quartzite counter
  const cooktopFrame = new THREE.Mesh(new THREE.BoxGeometry(0.934, 0.012, 0.56), mats.stainlessSteel);
  cooktopFrame.position.set(12.2, F + counterH + 0.052, 5.56);
  root.add(cooktopFrame);
  const cooktopGlass = new THREE.Mesh(new THREE.BoxGeometry(0.904, 0.014, 0.53), acc.matteBlack);
  cooktopGlass.position.set(12.2, F + counterH + 0.054, 5.56);
  root.add(cooktopGlass);
  // 5 Crisp matte-silver induction zone rings + front touch-control bar
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x8e959c, roughness: 0.45, metalness: 0.35 });
  for (const [rx, rz, rad] of [
    [-0.28, -0.10, 0.095],
    [-0.28, 0.12, 0.082],
    [0.0, 0.01, 0.120],
    [0.28, -0.10, 0.085],
    [0.28, 0.12, 0.098],
  ]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(rad - 0.006, rad, 24).rotateX(-Math.PI / 2), ringMat);
    ring.position.set(12.2 + rx, F + counterH + 0.0625, 5.56 + rz);
    root.add(ring);
  }
  const touchBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.002, 0.028), ringMat);
  touchBar.position.set(12.2, F + counterH + 0.0625, 5.335);
  root.add(touchBar);

  // 36" Brushed-Stainless Pop-Up Powered Rear Downdraft Vent directly behind cooktop (z = 5.90, no overhead hood!)
  const ddBase = new THREE.Mesh(new THREE.BoxGeometry(0.93, 0.018, 0.085), mats.stainlessSteel);
  ddBase.position.set(12.2, F + counterH + 0.056, 5.89);
  root.add(ddBase);
  const ddBody = new THREE.Mesh(new THREE.BoxGeometry(0.914, 0.28, 0.058), mats.stainlessSteel);
  ddBody.position.set(12.2, F + counterH + 0.195, 5.90);
  ddBody.castShadow = true;
  root.add(ddBody);
  const ddCap = new THREE.Mesh(new THREE.BoxGeometry(0.924, 0.014, 0.066), mats.stainlessSteel);
  ddCap.position.set(12.2, F + counterH + 0.34, 5.90);
  root.add(ddCap);
  // Dark recessed stainless-mesh downdraft intake grille
  const ddGrille = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.010), mats.darkSteel);
  ddGrille.position.set(12.2, F + counterH + 0.215, 5.869);
  root.add(ddGrille);

  // Clean Backlit Ocean-Teal Sea-Glass Backsplash capped by sleek dark-bronze trim & smooth warm-white gypsum wall above (IMG_5452.jpeg!)
  const backsplash = new THREE.Mesh(new THREE.BoxGeometry(5.32, 0.90, 0.045), mats.aquaBacksplash);
  backsplash.position.set(12.2, F + counterH + 0.50, 5.98);
  root.add(backsplash);
  const bsTopTrim = new THREE.Mesh(new THREE.BoxGeometry(5.34, 0.018, 0.052), mats.bronzeMetal);
  bsTopTrim.position.set(12.2, F + counterH + 0.955, 5.98);
  root.add(bsTopTrim);
  const upperSmoothWall = new THREE.Mesh(new THREE.BoxGeometry(5.36, 1.12, 0.04), mats.plasterWhite);
  upperSmoothWall.position.set(12.2, F + counterH + 1.52, 5.99);
  upperSmoothWall.receiveShadow = true;
  root.add(upperSmoothWall);

  // West Paneled Curly-Koa Integrated Refrigerator Tower (x = 8.95)
  const fridgeTower = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.74, 0.74), mats.curlyKoa);
  fridgeTower.position.set(8.95, F + 1.37, 5.64);
  fridgeTower.castShadow = true;
  root.add(fridgeTower);
  addKoaDoorPanels(root, 8.95, F + 0.1, 5.27, 1.16, 2.56, 2, -1, false, false);
  for (const dx of [-0.08, 0.08]) {
    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 8), mats.brushedBrass);
    pull.position.set(8.95 + dx, F + 1.32, 5.22);
    root.add(pull);
  }

  // Round 26: East Kitchen Wall Full-Height Curly-Koa Tall Cabinetry w/ Open Backlit Display Niches (Nov 2026 IMG_5452.jpeg!)
  // Right-side tall pantry & backlit open niche display tower framing the east side of the backsplash (x = 15.48)
  const eastTowerBase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.92, 0.74), mats.curlyKoa);
  eastTowerBase.position.set(15.48, F + 0.46, 5.64);
  eastTowerBase.castShadow = true;
  root.add(eastTowerBase);
  addKoaDoorPanels(root, 15.48, F + 0.1, 5.27, 1.18, 0.80, 2, -1, true, false);
  // Upper full-height surround & open backlit display niches (two stacked recessed dark-koa cubbies w/ 2700K uplight strips)
  const eastTowerBack = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.82, 0.14), mats.curlyKoa);
  eastTowerBack.position.set(15.48, F + 1.83, 5.94);
  root.add(eastTowerBack);
  for (const sx of [14.88, 15.48, 16.08]) {
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.82, 0.74), mats.curlyKoa);
    sidePanel.position.set(sx, F + 1.83, 5.64);
    sidePanel.castShadow = true;
    root.add(sidePanel);
  }
  for (const sy of [F + 0.95, F + 1.62, F + 2.26, F + 2.72]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.045, 0.72), mats.curlyKoa);
    shelf.position.set(15.48, sy, 5.64);
    shelf.castShadow = true;
    root.add(shelf);
    if (sy < F + 2.5) {
      // Warm 2700K recessed niche uplight strip
      const nicheLed = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.012, 0.025), mats.coveGlow);
      nicheLed.position.set(15.48, sy + 0.028, 5.82);
      root.add(nicheLed);
    }
  }
  // Curated ceramic vessels nestled inside the backlit open curly-koa display niches
  const nVase1 = createCeramicVase(acc.ceramicIvory, 0.68);
  nVase1.position.set(15.18, F + 0.975, 5.62);
  root.add(nVase1);
  const nVase2 = createCeramicVase(acc.ceramicTeal, 0.56);
  nVase2.position.set(15.78, F + 1.645, 5.62);
  root.add(nVase2);
  const nBowl = new THREE.Mesh(BOWL_GEO, acc.ceramicTerracotta);
  nBowl.position.set(15.18, F + 1.655, 5.60);
  root.add(nBowl);
  const nVase3 = createCeramicVase(acc.ceramicCharcoal, 0.62);
  nVase3.position.set(15.78, F + 0.975, 5.62);
  root.add(nVase3);

  // =========================================================================
  // 3. DINING BAY (x = 7.0..11.4, z = -4.6..-1.8 on F) — 10-Seat Live-Edge Hawaiian Monkeypod Slab & Sculpted Trestle
  // =========================================================================
  const dinTop = new THREE.Mesh(new RoundedBoxGeometry(3.62, 0.092, 1.22, 4, 0.032), mats.monkeypodSlab);
  dinTop.position.set(9.2, F + 0.762, -3.28);
  dinTop.castShadow = true;
  dinTop.receiveShadow = true;
  root.add(dinTop);
  // Round 35: Recessed dark-bronze butterfly bowtie joinery inlays on monkeypod slab top + underside shadow apron
  for (const bx of [8.18, 10.22]) {
    const bowtieL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.004, 0.036), mats.bronzeMetal);
    bowtieL.position.set(bx, F + 0.809, -3.28);
    root.add(bowtieL);
    const bowtiePin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0045, 0.018), mats.brushedBrass);
    bowtiePin.position.set(bx, F + 0.8095, -3.28);
    root.add(bowtiePin);
  }

  // Sculpted dark-bronze architectural A-frame trapezoid trestle legs with brass end-cap bolts
  for (const lx of [8.02, 10.38]) {
    const tg = new THREE.Group();
    tg.position.set(lx, F, -3.28);
    // Chamfered floor plinth bar
    const plinth = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.055, 0.96, 2, 0.01), mats.bronzeMetal);
    plinth.position.y = 0.028;
    plinth.castShadow = true;
    tg.add(plinth);
    // Upper slab-mounting saddle bar
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.74), mats.bronzeMetal);
    saddle.position.y = 0.695;
    tg.add(saddle);
    // Pair of gracefully splayed trapezoid legs
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.69, 0.095), mats.bronzeMetal);
      leg.position.set(0, 0.365, side * 0.33);
      leg.rotation.x = side * 0.16;
      leg.castShadow = true;
      tg.add(leg);
    }
    // Mid cross-brace
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.64), mats.bronzeMetal);
    brace.position.y = 0.24;
    tg.add(brace);
    // Brushed-brass decorative tie-rod bolt caps on outer trestle faces
    const boltCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.11, 8).rotateZ(Math.PI / 2),
      mats.brushedBrass
    );
    boltCap.position.y = 0.24;
    tg.add(boltCap);
    root.add(tg);
  }
  const stretcher = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.068, 0.072), mats.bronzeMetal);
  stretcher.position.set(9.2, F + 0.24, -3.28);
  stretcher.castShadow = true;
  root.add(stretcher);

  // Editorial Dining 12 Centerpiece: low woven seagrass tray, two matte stoneware vessels & sculptural tropical Monstera branch
  {
    const dinCenter = new THREE.Group();
    dinCenter.position.set(9.2, F + 0.808, -3.28);
    const seagrassMat = new THREE.MeshStandardMaterial({
      map: getSeagrassTrayTexture(),
      roughness: 0.88,
      metalness: 0.0,
    });
    const trayFloor = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.018, 0.40, 3, 0.006), seagrassMat);
    trayFloor.position.y = 0.009;
    trayFloor.castShadow = true;
    trayFloor.receiveShadow = true;
    dinCenter.add(trayFloor);
    // Woven raised perimeter walls & braided end handles
    for (const tz of [-0.19, 0.19]) {
      const wall = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.046, 0.022, 2, 0.008), seagrassMat);
      wall.position.set(0, 0.028, tz);
      wall.castShadow = true;
      dinCenter.add(wall);
    }
    for (const tx of [-0.41, 0.41]) {
      const wall = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.046, 0.40, 2, 0.008), seagrassMat);
      wall.position.set(tx, 0.028, 0);
      wall.castShadow = true;
      dinCenter.add(wall);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 8, 14, Math.PI), seagrassMat);
      handle.rotation.y = Math.PI / 2;
      handle.position.set(tx, 0.052, 0);
      dinCenter.add(handle);
    }

    // Vessel 1: Tall matte warm-sand wheel-thrown stoneware amphora vase
    const sandStonewareMat = new THREE.MeshStandardMaterial({ color: 0xd7cbb8, roughness: 0.82, metalness: 0.02 });
    const vasePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.068, 0.0),
      new THREE.Vector2(0.105, 0.075),
      new THREE.Vector2(0.112, 0.145),
      new THREE.Vector2(0.068, 0.215),
      new THREE.Vector2(0.056, 0.248),
      new THREE.Vector2(0.066, 0.262),
      new THREE.Vector2(0.054, 0.262),
    ];
    const tallVase = new THREE.Mesh(new THREE.LatheGeometry(vasePts, 24), sandStonewareMat);
    tallVase.position.set(-0.14, 0.018, 0.02);
    tallVase.castShadow = true;
    dinCenter.add(tallVase);

    // Vessel 2: Low rounded matte volcanic-sage stoneware ceramic bowl-vessel
    const sageStonewareMat = new THREE.MeshStandardMaterial({ color: 0x6f7b6d, roughness: 0.78, metalness: 0.03 });
    const lowPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.078, 0.0),
      new THREE.Vector2(0.125, 0.052),
      new THREE.Vector2(0.118, 0.105),
      new THREE.Vector2(0.088, 0.126),
      new THREE.Vector2(0.078, 0.126),
    ];
    const lowVessel = new THREE.Mesh(new THREE.LatheGeometry(lowPts, 22), sageStonewareMat);
    lowVessel.position.set(0.18, 0.018, -0.025);
    lowVessel.castShadow = true;
    dinCenter.add(lowVessel);

    // Sculptural arching tropical Monstera & foliage branch rising from the taller stoneware vase
    const dinBot = getPlanterBotanicalAssets();
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f5e2c, roughness: 0.52 });
    const leafSpecs: [number, number, number, number, number, number][] = [
      [0.0, 0.36, 0.05, 0.58, 0.42, 0.92],
      [2.15, 0.32, -0.04, 0.72, 0.55, 0.84],
      [-1.85, 0.28, 0.03, 0.65, 0.48, 0.78],
      [0.95, 0.24, -0.02, 0.80, 0.36, 0.70],
    ];
    for (const [ry, hRise, zOff, spread, tilt, sc] of leafSpecs) {
      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.14, 0.22, 0.02),
        new THREE.Vector3(-0.14 + Math.cos(ry) * spread * 0.22, 0.22 + hRise * 0.62, 0.02 + Math.sin(ry) * spread * 0.22),
        new THREE.Vector3(-0.14 + Math.cos(ry) * spread * 0.48, 0.22 + hRise, 0.02 + Math.sin(ry) * spread * 0.48 + zOff),
      ]);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 10, 0.0055, 6, false), stemMat);
      dinCenter.add(stem);
      const blade = new THREE.Mesh(dinBot.monsteraGeo, dinBot.monsteraMat);
      const tip = stemCurve.getPoint(1);
      blade.position.copy(tip);
      blade.rotation.order = 'YXZ';
      blade.rotation.y = ry + Math.PI * 0.5;
      blade.rotation.x = tilt;
      blade.scale.setScalar(0.54 * sc);
      blade.castShadow = true;
      dinCenter.add(blade);
    }

    root.add(dinCenter);
  }
  for (const cx of [8.58, 9.82]) {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.040, 0.135, 12), mats.brushedBrass);
    holder.position.set(cx, F + 0.875, -3.28);
    root.add(holder);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), mats.coveGlow);
    flame.scale.set(0.8, 1.4, 0.8);
    flame.position.set(cx, F + 0.955, -3.28);
    root.add(flame);
  }

  // Round 35: 10 Woven cane-back teak dining chairs with warm linen seat cushions (4 north, 4 south, 2 heads)
  for (let i = 0; i < 4; i++) {
    const cx = 7.98 + i * 0.81;
    const chN = createCaneBackDiningChair(mats);
    chN.position.set(cx, F, -4.12);
    chN.rotation.y = Math.PI;
    root.add(chN);
    const chS = createCaneBackDiningChair(mats);
    chS.position.set(cx, F, -2.44);
    root.add(chS);
  }
  const headW = createCaneBackDiningChair(mats);
  headW.position.set(7.16, F, -3.28);
  headW.rotation.y = -Math.PI / 2;
  root.add(headW);
  const headE = createCaneBackDiningChair(mats);
  headE.position.set(11.24, F, -3.28);
  headE.rotation.y = Math.PI / 2;
  root.add(headE);

  // Warm sculptural brushed-brass & frosted-orb linear dining chandelier
  const pendBar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.045, 0.065), mats.brushedBrass);
  pendBar.position.set(9.2, F + 2.16, -3.28);
  root.add(pendBar);
  const pendGlow = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.025, 0.045), mats.coveGlow);
  pendGlow.position.set(9.2, F + 2.125, -3.28);
  root.add(pendGlow);
  for (let i = 0; i < 5; i++) {
    const ox = 8.2 + i * 0.5;
    const oz = -3.28 + (i % 2 === 0 ? 0.06 : -0.06);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.042, 10), mats.brushedBrass);
    collar.position.set(ox, F + 2.13, oz);
    root.add(collar);
    // Warm inner frosted-bulb filament core (dynamically warms at Golden Hour & Twilight via mats.coveGlow)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mats.coveGlow);
    bulb.scale.set(0.85, 1.15, 0.85);
    bulb.position.set(ox, F + 2.045, oz);
    root.add(bulb);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 14), acc.frostedGlass);
    orb.position.set(ox, F + 2.04, oz);
    root.add(orb);
  }
  for (const sx of [8.35, 10.05]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 6), mats.brushedBrass);
    rod.position.set(sx, F + 2.6, -3.28);
    root.add(rod);
  }

  // =========================================================================
  // 4. FAMILY BAY (East Ocean Bay, x = 12.6..17.8, z = -5.2..-0.8 on F)
  //    Round 32: Stitched-border seagrass rug, coastal cushions/throws & sculptural fluted coffee table
  // =========================================================================
  addStitchedSeagrassRug(15.2, F, -3.1, 3.55, 2.85);

  // 3-seat linen ocean-facing sofa with tailored arms, coastal throw pillows & folded woven throw
  const famSofa = new THREE.Group();
  famSofa.position.set(15.2, F, -2.05);
  const fBase = new THREE.Mesh(new RoundedBoxGeometry(2.52, 0.16, 0.94, 2, 0.02), mats.interiorWood);
  fBase.position.y = 0.14;
  fBase.castShadow = true;
  fBase.receiveShadow = true;
  famSofa.add(fBase);
  for (const sx of [-1.18, 1.18]) {
    const fArm = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.46, 0.90, 3, 0.035), mats.boucleLinen);
    fArm.position.set(sx, 0.45, 0.01);
    fArm.castShadow = true;
    famSofa.add(fArm);
  }
  for (let i = 0; i < 3; i++) {
    const sc = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.2, 0.84, 3, 0.05), mats.boucleLinen);
    sc.position.set(-0.76 + i * 0.76, 0.32, 0);
    sc.castShadow = true;
    sc.receiveShadow = true;
    famSofa.add(sc);
    const bc = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.38, 0.18, 3, 0.06), mats.boucleLinen);
    bc.position.set(-0.76 + i * 0.76, 0.58, 0.32);
    bc.rotation.x = -0.15;
    famSofa.add(bc);
  }
  const fBack = new THREE.Mesh(new RoundedBoxGeometry(2.52, 0.52, 0.18, 3, 0.04), mats.boucleLinen);
  fBack.position.set(0, 0.48, 0.42);
  famSofa.add(fBack);
  // Textured coastal accent pillows (indigo-teal, warm sand, terracotta) + draped linen throw on west arm
  const famPillowSpecs: [number, number, number, number, number][] = [
    [-0.94, 0.54, 0.14, 0.28, 0x2c6473],
    [-0.70, 0.51, 0.06, -0.12, 0xc77d54],
    [0.94, 0.54, 0.14, -0.26, 0x3b7684],
    [0.68, 0.51, 0.06, 0.14, 0xd8c9b0],
  ];
  for (const [px, py, pz, ry, col] of famPillowSpecs) {
    const pil = new THREE.Mesh(
      new RoundedBoxGeometry(0.38, 0.34, 0.12, 3, 0.045),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.88 })
    );
    pil.position.set(px, py, pz);
    pil.rotation.set(-0.22, ry, 0);
    pil.castShadow = true;
    famSofa.add(pil);
  }
  const throwMat = new THREE.MeshStandardMaterial({ color: 0xe2d8c5, roughness: 0.92 });
  const throwTop = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.045, 0.52, 3, 0.018), throwMat);
  throwTop.position.set(-1.18, 0.695, -0.06);
  famSofa.add(throwTop);
  const throwDrop = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.34, 0.50, 3, 0.016), throwMat);
  throwDrop.position.set(-1.275, 0.52, -0.06);
  famSofa.add(throwDrop);
  root.add(famSofa);

  // Sculptural fluted-teak drum & beveled honed-quartzite coffee table styled with tray, monograph & ceramic vessel
  const famTableGroup = new THREE.Group();
  famTableGroup.position.set(15.2, F, -3.28);
  const famPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.30, 0.03, 20), mats.bronzeMetal);
  famPlinth.position.y = 0.015;
  famTableGroup.add(famPlinth);
  const famPed = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.34, 18), mats.interiorWood);
  famPed.position.y = 0.19;
  famPed.castShadow = true;
  famTableGroup.add(famPed);
  for (let s = 0; s < 18; s++) {
    const a = (s / 18) * Math.PI * 2;
    const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.335, 8), mats.curlyKoa);
    flute.position.set(Math.sin(a) * 0.292, 0.19, Math.cos(a) * 0.292);
    famTableGroup.add(flute);
  }
  const famTable = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.54, 0.056, 26), mats.quartzite);
  famTable.position.y = 0.388;
  famTable.castShadow = true;
  famTable.receiveShadow = true;
  famTableGroup.add(famTable);
  const famTray = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.024, 18), mats.seagrassRug);
  famTray.position.set(-0.14, 0.428, 0.06);
  famTableGroup.add(famTray);
  const famBook = new THREE.Mesh(
    new RoundedBoxGeometry(0.30, 0.032, 0.23, 2, 0.005),
    new THREE.MeshStandardMaterial({ color: 0x264857, roughness: 0.72 })
  );
  famBook.position.set(0.18, 0.432, -0.10);
  famBook.rotation.y = 0.24;
  famTableGroup.add(famBook);
  const famBook2 = new THREE.Mesh(
    new RoundedBoxGeometry(0.25, 0.024, 0.19, 2, 0.004),
    new THREE.MeshStandardMaterial({ color: 0xefe7d6, roughness: 0.76 })
  );
  famBook2.position.set(0.18, 0.460, -0.10);
  famBook2.rotation.y = 0.18;
  famTableGroup.add(famBook2);
  const famVase = createCeramicVase(acc.ceramicTerracotta, 0.65);
  famVase.position.set(-0.14, 0.44, 0.06);
  famTableGroup.add(famVase);
  root.add(famTableGroup);

  const famChairW = createLoungeChair(mats, mats.boucleLinen, mats.interiorWood);
  famChairW.position.set(13.68, F, -3.28);
  famChairW.rotation.y = Math.PI * 0.45;
  root.add(famChairW);
  const famChairE = createLoungeChair(mats, mats.boucleLinen, mats.interiorWood);
  famChairE.position.set(16.72, F, -3.28);
  famChairE.rotation.y = -Math.PI * 0.45;
  root.add(famChairE);

  const famFan = createCeilingFan(mats, 15.2, F + 2.86, -3.1);
  root.add(famFan);
  fans.push(famFan);

  // =========================================================================
  // 5. STUDY 26 (x = 0.04..4.43, z = 6.18..9.10 on F)
  // =========================================================================
  const studyRug = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.02, 2.1, 2, 0.008), mats.seagrassRug);
  studyRug.position.set(2.25, F + 0.01, 7.68);
  studyRug.receiveShadow = true;
  root.add(studyRug);

  // Built-in curly-koa executive desk with waterfall leg & desk accessories
  const desk = new THREE.Group();
  desk.position.set(2.25, F, 7.55);
  const deskTop = new THREE.Mesh(new RoundedBoxGeometry(1.92, 0.065, 0.78, 3, 0.018), mats.curlyKoa);
  deskTop.position.y = 0.74;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  desk.add(deskTop);
  const deskInlay = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.008, 0.52), acc.espressoLeather);
  deskInlay.position.set(0, 0.775, 0);
  desk.add(deskInlay);
  // Left waterfall pedestal with drawers, right bronze sled leg
  const deskPed = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.71, 0.72), mats.curlyKoa);
  deskPed.position.set(-0.7, 0.355, 0);
  deskPed.castShadow = true;
  desk.add(deskPed);
  const deskLegR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.71, 0.66), mats.bronzeMetal);
  deskLegR.position.set(0.84, 0.355, 0);
  deskLegR.castShadow = true;
  desk.add(deskLegR);
  // Brass desk lamp & open laptop
  const dLamp = createTableLamp(mats, acc, 0.85);
  dLamp.position.set(-0.68, 0.775, -0.18);
  desk.add(dLamp);
  const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.22), mats.stainlessSteel);
  laptopBase.position.set(0.06, 0.785, 0.02);
  desk.add(laptopBase);
  const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.21, 0.008), acc.matteBlack);
  laptopScreen.position.set(0.06, 0.885, -0.09);
  laptopScreen.rotation.x = -0.22;
  desk.add(laptopScreen);
  root.add(desk);

  // Sculpted leather & teak desk chair
  const deskChair = createSculptedChair(mats, 0.46, mats.interiorWood, acc.leather);
  deskChair.position.set(2.25, F, 8.22);
  deskChair.rotation.y = Math.PI;
  root.add(deskChair);

  // Floating curly-koa credenza along east partition wall (x = 4.16, z = 7.65)
  const credenza = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.52, 2.05, 2, 0.015), mats.curlyKoa);
  credenza.position.set(4.16, F + 0.54, 7.68);
  credenza.castShadow = true;
  credenza.receiveShadow = true;
  root.add(credenza);
  const credTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 2.08), mats.quartzite);
  credTop.position.set(4.16, F + 0.815, 7.68);
  root.add(credTop);
  const credVase = createCeramicVase(acc.ceramicCharcoal, 0.78);
  credVase.position.set(4.16, F + 0.83, 7.15);
  root.add(credVase);
  const studyArt = createFramedArt(mats, 2, 1.15, 0.78);
  studyArt.position.set(4.39, F + 1.68, 7.68);
  studyArt.rotation.y = -Math.PI / 2;
  root.add(studyArt);

  // Floor-to-ceiling built-in curly-koa bookshelves along Study 26 west wall (x = 0.24)
  const studyShelf = createPopulatedBookcase(mats, acc, 2.35, 0.36, 2.82, 6, 101);
  studyShelf.position.set(0.24, F, 7.68);
  studyShelf.rotation.y = Math.PI / 2;
  root.add(studyShelf);

  // Study 26 reading lounge chair & warm brass floor lamp
  const studyLounge = createLoungeChair(mats, acc.leather, mats.interiorWood);
  studyLounge.position.set(3.48, F, 6.75);
  studyLounge.rotation.y = -Math.PI * 0.72;
  root.add(studyLounge);
  const studyLamp = createFloorLamp(mats, acc, 1.54);
  studyLamp.position.set(3.98, F, 6.52);
  studyLamp.rotation.y = Math.PI * 0.75;
  root.add(studyLamp);

  // =========================================================================
  // 6. LIBRARIES 20 & 21 (F) + SECOND-LEVEL LIBRARY LOFT (U near x = 8.466)
  // =========================================================================
  // --- LIBRARY 20 (x = 4.67..8.18, z = 6.20..9.10 on F) ---
  const lib20Rug = new THREE.Mesh(new RoundedBoxGeometry(2.45, 0.02, 2.25, 2, 0.008), mats.seagrassRug);
  lib20Rug.position.set(6.42, F + 0.01, 7.68);
  lib20Rug.receiveShadow = true;
  root.add(lib20Rug);

  // Twin full-height custom curly-koa bookcases lining west & east walls of Library 20
  const lib20West = createPopulatedBookcase(mats, acc, 2.45, 0.36, 2.85, 6, 202);
  lib20West.position.set(4.86, F, 7.68);
  lib20West.rotation.y = Math.PI / 2;
  root.add(lib20West);

  const lib20East = createPopulatedBookcase(mats, acc, 2.45, 0.36, 2.85, 6, 203);
  lib20East.position.set(7.98, F, 7.68);
  lib20East.rotation.y = -Math.PI / 2;
  root.add(lib20East);

  // Pair of saddle-leather club chairs + round travertine reading table + brass floor lamp
  const lib20Ch1 = createLoungeChair(mats, acc.leather, mats.curlyKoa);
  lib20Ch1.position.set(5.78, F, 7.38);
  lib20Ch1.rotation.y = Math.PI * 0.32;
  root.add(lib20Ch1);
  const lib20Ch2 = createLoungeChair(mats, acc.espressoLeather, mats.curlyKoa);
  lib20Ch2.position.set(7.06, F, 7.98);
  lib20Ch2.rotation.y = -Math.PI * 0.68;
  root.add(lib20Ch2);

  const lib20Tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.04, 18), mats.quartzite);
  lib20Tbl.position.set(6.42, F + 0.48, 7.68);
  lib20Tbl.castShadow = true;
  root.add(lib20Tbl);
  const lib20Leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.16, 0.46, 14), mats.brushedBrass);
  lib20Leg.position.set(6.42, F + 0.23, 7.68);
  root.add(lib20Leg);
  const lib20Lamp = createFloorLamp(mats, acc, 1.56);
  lib20Lamp.position.set(5.52, F, 8.42);
  lib20Lamp.rotation.y = -Math.PI * 0.25;
  root.add(lib20Lamp);

  // --- LIBRARY 21 (East of Kitchen 18, x = 15.6..18.2, z = 0.6..5.4 on F, under 9'-10" smooth white gypsum ceiling) ---
  // Round 32: Crisp mitered curly-koa casework, 2700K integrated shelf-lighting strips (twilight-ramped via mats.coveGlow),
  // curated hardcover monographs, volcanic-basalt/ceramic accents, reading lounge armchair + ottoman, brass floor lamp & stitched seagrass rug
  const lib21Screen = createPopulatedBookcase(mats, acc, 2.55, 0.38, 2.72, 6, 211, true);
  lib21Screen.position.set(15.65, F, 2.65);
  lib21Screen.rotation.y = Math.PI / 2;
  for (let s = 1; s < 6; s++) {
    const stripY = 0.14 + s * ((2.72 - 0.20) / 6) - 0.024;
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.008, 0.014), mats.coveGlow);
    ledStrip.position.set(0, stripY, 0.14);
    lib21Screen.add(ledStrip);
  }
  const scrKick = new THREE.Mesh(new THREE.BoxGeometry(2.51, 0.024, 0.34), mats.bronzeMetal);
  scrKick.position.set(0, 0.012, 0);
  lib21Screen.add(scrKick);
  root.add(lib21Screen);

  // Low built-in curly-koa credenza bookcase under east jalousie windows (h = 0.84 m, cleanly below sill F + 0.92 m!)
  const lib21Low = createPopulatedBookcase(mats, acc, 3.8, 0.36, 0.84, 2, 212);
  lib21Low.position.set(18.02, F, 3.05);
  lib21Low.rotation.y = -Math.PI / 2;
  const lowTopTrim = new THREE.Mesh(new RoundedBoxGeometry(3.84, 0.028, 0.39, 2, 0.006), mats.curlyKoa);
  lowTopTrim.position.set(0, 0.852, 0.005);
  lowTopTrim.castShadow = true;
  lowTopTrim.receiveShadow = true;
  lib21Low.add(lowTopTrim);
  const lowLed = new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.008, 0.014), mats.coveGlow);
  lowLed.position.set(0, 0.445, 0.13);
  lib21Low.add(lowLed);
  // Curated hardcover monographs, volcanic-basalt sculptural bowl & matte ceramic vessels on credenza top
  const folioColors = [0x243b48, 0xd8cdb8, 0x8f4e36];
  for (let k = 0; k < 3; k++) {
    const folio = new THREE.Mesh(
      new RoundedBoxGeometry(0.32 - k * 0.022, 0.028, 0.24 - k * 0.014, 2, 0.004),
      new THREE.MeshStandardMaterial({ color: folioColors[k], roughness: 0.72 })
    );
    folio.position.set(-1.12, 0.880 + k * 0.028, 0.0);
    folio.rotation.y = (k - 1) * 0.06;
    lib21Low.add(folio);
  }
  const basaltBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.088, 0.075, 18), mats.basaltRock);
  basaltBowl.position.set(0.05, 0.904, 0.0);
  basaltBowl.castShadow = true;
  lib21Low.add(basaltBowl);
  const libCer1 = createCeramicVase(acc.ceramicIvory, 0.62);
  libCer1.position.set(1.18, 0.866, 0.02);
  lib21Low.add(libCer1);
  const libCer2 = createCeramicVase(acc.ceramicTeal, 0.46);
  libCer2.position.set(1.42, 0.866, -0.02);
  lib21Low.add(libCer2);
  root.add(lib21Low);

  // Stitched dark-taupe cotton border seagrass rug centering Library 21 reading lounge
  addStitchedSeagrassRug(16.85, F, 3.05, 1.98, 3.25);

  // Tailored reading lounge armchair + matching angled curly-koa & saddle-leather ottoman
  const lib21Ch1 = createLoungeChair(mats, acc.leather, mats.curlyKoa);
  lib21Ch1.position.set(16.78, F, 1.88);
  lib21Ch1.rotation.y = Math.PI * 0.12;
  root.add(lib21Ch1);
  const lib21Ottoman = new THREE.Group();
  lib21Ottoman.position.set(16.84, F, 2.58);
  lib21Ottoman.rotation.y = Math.PI * 0.12;
  const ottFrame = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.05, 0.44, 2, 0.012), mats.curlyKoa);
  ottFrame.position.y = 0.28;
  ottFrame.castShadow = true;
  lib21Ottoman.add(ottFrame);
  const ottCush = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.11, 0.42, 3, 0.032), acc.leather);
  ottCush.position.y = 0.355;
  ottCush.castShadow = true;
  lib21Ottoman.add(ottCush);
  for (const ox of [-0.23, 0.23]) {
    for (const oz of [-0.16, 0.16]) {
      const oLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.013, 0.27, 8), mats.curlyKoa);
      oLeg.position.set(ox, 0.135, oz);
      lib21Ottoman.add(oLeg);
    }
  }
  root.add(lib21Ottoman);

  // Second reading club chair across
  const lib21Ch2 = createLoungeChair(mats, acc.espressoLeather, mats.curlyKoa);
  lib21Ch2.position.set(16.82, F, 4.24);
  lib21Ch2.rotation.y = Math.PI * 0.90;
  root.add(lib21Ch2);

  // Honed-quartzite & brushed-brass reading side table + open monograph + brushed-brass floor reading lamp
  const lib21Tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.044, 20), mats.quartzite);
  lib21Tbl.position.set(17.34, F + 0.48, 3.24);
  lib21Tbl.castShadow = true;
  root.add(lib21Tbl);
  const lib21Leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.145, 0.46, 14), mats.brushedBrass);
  lib21Leg.position.set(17.34, F + 0.23, 3.24);
  root.add(lib21Leg);
  const lib21Book = new THREE.Mesh(
    new RoundedBoxGeometry(0.24, 0.026, 0.18, 2, 0.004),
    new THREE.MeshStandardMaterial({ color: 0xf0e7d5, roughness: 0.78 })
  );
  lib21Book.position.set(17.32, F + 0.515, 3.24);
  lib21Book.rotation.y = 0.35;
  root.add(lib21Book);
  const lib21Lamp = createFloorLamp(mats, acc, 1.56);
  lib21Lamp.position.set(17.48, F, 2.32);
  lib21Lamp.rotation.y = Math.PI * 0.85;
  root.add(lib21Lamp);

  // --- MAIN ENTRY FOYER CONSOLE & PUPUKEA COASTAL ART (Round 32) ---
  // Tucked cleanly along the south foyer accent wall (x = 4.53, z = 5.76, facing -Z into Y-Stair Atrium)
  // 100% clear of the 86" x 98" pivot entry opening (x = 0.85), door-clearance ray & Main Floor walk path!
  const foyerConsole = new THREE.Group();
  foyerConsole.position.set(4.53, F, 5.76);
  const conTop = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.056, 0.40, 3, 0.016), mats.monkeypodSlab);
  conTop.position.y = 0.762;
  conTop.castShadow = true;
  conTop.receiveShadow = true;
  foyerConsole.add(conTop);
  for (const cx of [-0.62, 0.62]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.73, 0.036), mats.bronzeMetal);
    legF.position.set(cx, 0.365, -0.15);
    legF.castShadow = true;
    foyerConsole.add(legF);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.73, 0.036), mats.bronzeMetal);
    legB.position.set(cx, 0.365, 0.15);
    foyerConsole.add(legB);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.34), mats.bronzeMetal);
    foot.position.set(cx, 0.014, 0);
    foyerConsole.add(foot);
    const topTie = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.34), mats.bronzeMetal);
    topTie.position.set(cx, 0.72, 0);
    foyerConsole.add(topTie);
  }
  const conShelf = new THREE.Mesh(new RoundedBoxGeometry(1.22, 0.024, 0.32, 2, 0.006), mats.interiorWood);
  conShelf.position.y = 0.22;
  conShelf.receiveShadow = true;
  foyerConsole.add(conShelf);
  for (const bx of [-0.34, 0.34]) {
    const bsk = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.22, 0.28, 2, 0.025), mats.seagrassRug);
    bsk.position.set(bx, 0.342, 0);
    bsk.castShadow = true;
    foyerConsole.add(bsk);
  }
  const catchBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.082, 0.064, 18), mats.basaltRock);
  catchBowl.position.set(-0.32, 0.822, -0.02);
  catchBowl.castShadow = true;
  foyerConsole.add(catchBowl);
  for (const [px, pz, pr] of [[-0.35, -0.03, 0.028], [-0.29, 0.01, 0.024], [-0.31, -0.05, 0.021]] as [number, number, number][]) {
    const peb = new THREE.Mesh(new THREE.SphereGeometry(pr, 10, 8), acc.matteBlack);
    peb.scale.set(1.2, 0.55, 1.0);
    peb.position.set(px, 0.842, pz);
    foyerConsole.add(peb);
  }
  const foyerLamp = createTableLamp(mats, acc, 0.96);
  foyerLamp.position.set(0.48, 0.79, 0.0);
  foyerConsole.add(foyerLamp);
  root.add(foyerConsole);

  // Framed Pupukea coastal art with brushed-bronze gallery picture light on south foyer accent wall (z = 5.995, facing -Z)
  const foyerArt = createFramedArt(mats, 1, 1.06, 0.72, true);
  foyerArt.position.set(4.53, F + 1.48, 5.995);
  foyerArt.rotation.y = Math.PI;
  root.add(foyerArt);

  // --- SECOND-LEVEL LIBRARY LOFT (U near x = 8.466, z = 2.3..5.9) ---
  // Upgrade west face of the existing cedar bookcase at x = 8.466 with curly-koa shelving & rich book rows
  const loftBookcase = createPopulatedBookcase(mats, acc, 3.55, 0.34, 2.82, 6, 303, true);
  loftBookcase.position.set(8.2, U, 4.1);
  loftBookcase.rotation.y = -Math.PI / 2;
  root.add(loftBookcase);

  // Slim brushed-brass & curly-koa rolling library ladder mounted on upper brass rail!
  const railZ = 4.1;
  const ladderRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 3.52, 10).rotateX(Math.PI / 2),
    mats.brushedBrass
  );
  ladderRail.position.set(7.98, U + 2.52, railZ);
  root.add(ladderRail);
  for (const bz of [2.5, 4.1, 5.7]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.025), mats.brushedBrass);
    bracket.position.set(8.08, U + 2.52, bz);
    root.add(bracket);
  }
  const ladder = new THREE.Group();
  ladder.position.set(7.98, U, 4.68);
  const ladTopX = 0.0;
  const ladBotX = -0.46;
  const ladH = 2.54;
  const ladLen = Math.hypot(ladTopX - ladBotX, ladH);
  const ladTilt = Math.atan2(ladTopX - ladBotX, ladH);
  for (const lz of [-0.19, 0.19]) {
    const railSide = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, ladLen, 8), mats.brushedBrass);
    railSide.position.set((ladTopX + ladBotX) / 2, ladH / 2, lz);
    railSide.rotation.z = -ladTilt;
    railSide.castShadow = true;
    ladder.add(railSide);
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 12).rotateX(Math.PI / 2), mats.brushedBrass);
    roller.position.set(0, ladH - 0.02, lz);
    ladder.add(roller);
  }
  for (let r = 0; r < 7; r++) {
    const t = (r + 1) / 8;
    const rx = ladBotX + t * (ladTopX - ladBotX);
    const ry = t * ladH;
    const rung = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.024, 0.36, 2, 0.006), mats.curlyKoa);
    rung.position.set(rx, ry, 0);
    ladder.add(rung);
  }
  root.add(ladder);

  // Loft reading corner tucked south of hotspot (7.5, U, 2.8) so sightlines stay wide open
  const loftRug = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.018, 1.55, 2, 0.008), mats.seagrassRug);
  loftRug.position.set(7.1, U + 0.009, 5.1);
  loftRug.receiveShadow = true;
  root.add(loftRug);
  const loftChair = createLoungeChair(mats, acc.leather, mats.curlyKoa);
  loftChair.position.set(7.05, U, 5.18);
  loftChair.rotation.y = Math.PI * 0.78;
  root.add(loftChair);
  const loftLamp = createFloorLamp(mats, acc, 1.52);
  loftLamp.position.set(6.58, U, 5.58);
  loftLamp.rotation.y = -Math.PI * 0.25;
  root.add(loftLamp);

  // =========================================================================
  // 7. GUEST WING (G = 2.7432 m, 8'-10" / G + 2.69 m smooth white gypsum ceiling)
  //    Round 31: Rooms 14, 15, En-Suite Baths 4 & 5, Guest Suite 16, Hall 17 elevated to Primary 33 craft
  // =========================================================================


  const addSculptedTeakBench = (cx: number, y: number, cz: number, w: number) => {
    const frame = new THREE.Mesh(new RoundedBoxGeometry(w, 0.052, 0.44, 2, 0.014), mats.interiorWood);
    frame.position.set(cx, y + 0.355, cz);
    frame.castShadow = true;
    frame.receiveShadow = true;
    root.add(frame);
    const cush = new THREE.Mesh(new RoundedBoxGeometry(w - 0.08, 0.082, 0.40, 3, 0.028), mats.boucleLinen);
    cush.position.set(cx, y + 0.422, cz);
    cush.castShadow = true;
    cush.receiveShadow = true;
    root.add(cush);
    const legOff = w * 0.41;
    for (const bx of [cx - legOff, cx + legOff]) {
      for (const bz of [cz - 0.17, cz + 0.17]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.015, 0.34, 10), mats.interiorWood);
        leg.position.set(bx, y + 0.17, bz);
        leg.castShadow = true;
        root.add(leg);
      }
      const stretcher = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.030, 0.34), mats.interiorWood);
      stretcher.position.set(bx, y + 0.135, cz);
      root.add(stretcher);
    }
  };

  // --- ROOM 14 (x = -12.52..-8.98, z = -3.55..0.75 on G, framing D24 oceanfront sliders & 11'-0" south pool arm) ---
  addStitchedSeagrassRug(-10.75, G, -1.25, 2.52, 2.68);

  const r14Bed = createPlatformBed(mats, acc, 'queen', acc.throwTerracotta, acc.pillowMats[1]);
  r14Bed.position.set(-10.75, G, -0.58);
  root.add(r14Bed);

  for (const [idx, nx] of [-11.98, -9.52].entries()) {
    const ns = createFloatingNightstand(mats, 0.54);
    ns.position.set(nx, G, 0.36);
    root.add(ns);
    const tl = createTableLamp(mats, acc, 0.74);
    tl.position.set(nx + (idx === 0 ? -0.10 : 0.10), G + 0.55, 0.37);
    root.add(tl);
    if (idx === 0) {
      const bk1 = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.024, 0.15), acc.ceramicTeal);
      bk1.position.set(nx + 0.10, G + 0.562, 0.33);
      bk1.rotation.y = 0.09;
      root.add(bk1);
      const bk2 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.020, 0.13), acc.duvetCream);
      bk2.position.set(nx + 0.10, G + 0.584, 0.33);
      bk2.rotation.y = -0.06;
      root.add(bk2);
    } else {
      const bud = createCeramicVase(acc.ceramicIvory, 0.38);
      bud.position.set(nx - 0.10, G + 0.55, 0.32);
      root.add(bud);
    }
    const sc = createWallSconce(mats, acc);
    sc.position.set(nx, G + 1.46, 0.71);
    sc.rotation.y = Math.PI;
    root.add(sc);
  }
  // Room 14 custom closet millwork along west wall (x = -12.26, z = -2.35, 2.45 m tall < 2.69 m ceiling)
  const r14Closet = createClosetMillwork(mats, acc, 1.38, 0.44, 2.45, 414);
  r14Closet.position.set(-12.26, G, -2.35);
  r14Closet.rotation.y = Math.PI / 2;
  root.add(r14Closet);
  // Soft woven-linen drapery stacks flanking Room 14 D24 sliders (2.56 m < 2.69 m gypsum ceiling, tucked tight to partitions)
  for (const dx of [-12.42, -9.08]) {
    const dr = createLinenDraperyStack(mats, 2.56, 0.18);
    dr.position.set(dx, G, -3.56);
    root.add(dr);
  }
  const r14Planter = createTropicalPlanter(acc, acc.ceramicIvory, 0.82);
  r14Planter.position.set(-9.36, G, -3.18);
  root.add(r14Planter);

  // --- ROOM 15 (x = -8.82..-5.28, z = -3.55..0.75 on G) ---
  addStitchedSeagrassRug(-7.05, G, -1.25, 2.52, 2.68);

  const r15Bed = createPlatformBed(mats, acc, 'queen', acc.throwAqua, acc.pillowMats[0]);
  r15Bed.position.set(-7.05, G, -0.58);
  root.add(r15Bed);

  for (const [idx, nx] of [-8.28, -5.82].entries()) {
    const ns = createFloatingNightstand(mats, 0.54);
    ns.position.set(nx, G, 0.36);
    root.add(ns);
    const tl = createTableLamp(mats, acc, 0.74);
    tl.position.set(nx + (idx === 0 ? -0.10 : 0.10), G + 0.55, 0.37);
    root.add(tl);
    if (idx === 0) {
      const bud = createCeramicVase(acc.ceramicTeal, 0.38);
      bud.position.set(nx + 0.10, G + 0.55, 0.32);
      root.add(bud);
    } else {
      const bk1 = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.024, 0.15), acc.pillowMats[0]);
      bk1.position.set(nx - 0.10, G + 0.562, 0.33);
      bk1.rotation.y = -0.07;
      root.add(bk1);
      const bk2 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.020, 0.13), acc.duvetCream);
      bk2.position.set(nx - 0.10, G + 0.584, 0.33);
      bk2.rotation.y = 0.06;
      root.add(bk2);
    }
    const sc = createWallSconce(mats, acc);
    sc.position.set(nx, G + 1.46, 0.71);
    sc.rotation.y = Math.PI;
    root.add(sc);
  }
  // Room 15 custom closet millwork along east wall (x = -5.54, z = -2.35, 2.45 m tall < 2.69 m ceiling)
  const r15Closet = createClosetMillwork(mats, acc, 1.38, 0.44, 2.45, 415);
  r15Closet.position.set(-5.54, G, -2.35);
  r15Closet.rotation.y = -Math.PI / 2;
  root.add(r15Closet);
  for (const dx of [-8.74, -5.36]) {
    const dr = createLinenDraperyStack(mats, 2.56, 0.18);
    dr.position.set(dx, G, -3.56);
    root.add(dr);
  }
  const r15Planter = createTropicalPlanter(acc, acc.ceramicIvory, 0.82);
  r15Planter.position.set(-5.68, G, -3.18);
  root.add(r15Planter);

  // Ceiling fans (cleanly flush below G + 2.69 m smooth white gypsum ceiling), framed coastal art & sculpted benches in Rooms 14 & 15
  for (const [gx, artIdx] of [[-10.75, 2], [-7.05, 0]] as [number, number][]) {
    const gFan = createCeilingFan(mats, gx, G + 2.68, -1.05);
    root.add(gFan);
    fans.push(gFan);
    const gArt = createFramedArt(mats, artIdx, 1.10, 0.72);
    gArt.position.set(gx, G + 1.72, 0.71);
    gArt.rotation.y = Math.PI;
    root.add(gArt);
    addSculptedTeakBench(gx, G, -1.98, 1.44);
  }

  // Guest Wing Oceanfront Lanai seating vignette (x = -9.6..-6.8, z = -5.85 on G)
  const gwCh1 = createLoungeChair(mats, mats.outdoorSunbrella, mats.teakDeck);
  gwCh1.position.set(-9.4, G, -5.85);
  gwCh1.rotation.y = Math.PI * 0.88;
  root.add(gwCh1);
  const gwCh2 = createLoungeChair(mats, mats.outdoorSunbrella, mats.teakDeck);
  gwCh2.position.set(-7.6, G, -5.85);
  gwCh2.rotation.y = -Math.PI * 0.88;
  root.add(gwCh2);
  const gwTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.28, 0.38, 16), mats.teakDeck);
  gwTbl.position.set(-8.5, G + 0.19, -5.95);
  gwTbl.castShadow = true;
  root.add(gwTbl);
  const gwLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.082, 0.20, 12), acc.frostedGlass);
  gwLantern.position.set(-8.5, G + 0.48, -5.95);
  root.add(gwLantern);

  // Helper: En-Suite Bath finishing touches (woven bath mat + wall-mounted brushed-brass towel bar w/ draped waffle spa towel)
  const addGuestBathFinishes = (matX: number, matZ: number, barX: number, barZ: number, barRotY: number) => {
    const bMat = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.016, 0.48, 2, 0.006), acc.towelCream);
    bMat.position.set(matX, G + 0.010, matZ);
    bMat.receiveShadow = true;
    root.add(bMat);
    const barG = new THREE.Group();
    barG.position.set(barX, G + 1.18, barZ);
    barG.rotation.y = barRotY;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.56, 10).rotateZ(Math.PI / 2), mats.brushedBrass);
    barG.add(bar);
    for (const bx of [-0.25, 0.25]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.06, 8).rotateX(Math.PI / 2), mats.brushedBrass);
      post.position.set(bx, 0, -0.03);
      barG.add(post);
    }
    const drapedTowel = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.54, 0.036, 3, 0.014), acc.towelCream);
    drapedTowel.position.set(0, -0.25, 0.012);
    drapedTowel.castShadow = true;
    barG.add(drapedTowel);
    root.add(barG);
  };

  // --- EN-SUITE BATH 4 (x = -12.52..-8.98, z = 0.93..2.63 on G; door D16 at x = -11.244) ---
  const b4Vanity = createBathVanity(mats, acc, 1.32, false);
  b4Vanity.position.set(-9.82, G, 1.24);
  root.add(b4Vanity);
  const b4Shower = createWalkInShower(mats, 0.96, 0.9);
  b4Shower.position.set(-9.52, G, 2.15);
  b4Shower.rotation.y = Math.PI;
  root.add(b4Shower);
  addGuestBathFinishes(-10.45, 2.15, -12.42, 1.82, Math.PI / 2);

  // --- EN-SUITE BATH 5 (x = -8.82..-5.28, z = 0.93..2.63 on G; door D16 at x = -6.544) ---
  const b5Vanity = createBathVanity(mats, acc, 1.32, false);
  b5Vanity.position.set(-7.98, G, 1.24);
  root.add(b5Vanity);
  const b5Shower = createWalkInShower(mats, 0.96, 0.9);
  b5Shower.position.set(-8.28, G, 2.15);
  b5Shower.rotation.y = Math.PI;
  root.add(b5Shower);
  addGuestBathFinishes(-7.35, 2.15, -5.38, 1.82, -Math.PI / 2);

  // --- GUEST SUITE 16 (x = -22.2..-14.5, z = -3.5..5.9 on G) ---
  addStitchedSeagrassRug(-18.2, G, -0.95, 3.55, 3.25);

  // Architectural slatted koa backdrop screen behind Guest Suite 16 king bed (2.65 m < 2.69 m gypsum ceiling)
  const g16Screen = new THREE.Group();
  g16Screen.position.set(-18.2, G, 0.52);
  for (let i = -8; i <= 8; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.65, 0.08), mats.curlyKoa);
    slat.position.set(i * 0.17, 1.325, 0);
    slat.castShadow = true;
    g16Screen.add(slat);
  }
  root.add(g16Screen);

  const g16Bed = createPlatformBed(mats, acc, 'king', acc.throwSand, acc.pillowMats[3]);
  g16Bed.position.set(-18.2, G, -0.68);
  root.add(g16Bed);

  for (const [idx, nx] of [-19.65, -16.75].entries()) {
    const ns = createFloatingNightstand(mats, 0.56);
    ns.position.set(nx, G, 0.25);
    root.add(ns);
    const tl = createTableLamp(mats, acc, 0.76);
    tl.position.set(nx + (idx === 0 ? -0.10 : 0.10), G + 0.55, 0.26);
    root.add(tl);
    if (idx === 0) {
      const bk1 = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.024, 0.15), acc.ceramicIvory);
      bk1.position.set(nx + 0.10, G + 0.562, 0.22);
      root.add(bk1);
    } else {
      const bud = createCeramicVase(acc.ceramicTeal, 0.40);
      bud.position.set(nx - 0.10, G + 0.55, 0.22);
      root.add(bud);
    }
  }
  // Sculpted honey-teak & oatmeal-linen end-of-bed bench + ceiling fan in Guest Suite 16
  addSculptedTeakBench(-18.2, G, -2.18, 1.62);
  const g16Fan = createCeilingFan(mats, -18.2, G + 2.68, -1.05);
  root.add(g16Fan);
  fans.push(g16Fan);

  // Guest Suite 16 south window lounge nook (near W12 south windows, clear of D23 slider at x = -14.29)
  const g16NookRug = new THREE.Mesh(new RoundedBoxGeometry(2.8, 0.018, 1.9, 2, 0.008), mats.seagrassRug);
  g16NookRug.position.set(-17.4, G + 0.009, 4.35);
  root.add(g16NookRug);
  const g16Ch1 = createLoungeChair(mats, mats.boucleLinen, mats.interiorWood);
  g16Ch1.position.set(-18.35, G, 4.35);
  g16Ch1.rotation.y = Math.PI * 0.35;
  root.add(g16Ch1);
  const g16Ch2 = createLoungeChair(mats, mats.boucleLinen, mats.interiorWood);
  g16Ch2.position.set(-16.45, G, 4.35);
  g16Ch2.rotation.y = -Math.PI * 0.35;
  root.add(g16Ch2);
  const g16Tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.045, 18), mats.quartzite);
  g16Tbl.position.set(-17.4, G + 0.46, 4.35);
  root.add(g16Tbl);
  const g16TblLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.15, 0.44, 12), mats.brushedBrass);
  g16TblLeg.position.set(-17.4, G + 0.22, 4.35);
  root.add(g16TblLeg);
  const g16Lamp = createFloorLamp(mats, acc, 1.56);
  g16Lamp.position.set(-18.95, G, 4.85);
  root.add(g16Lamp);

  // Guest Suite 16 custom walk-in closet & en-suite vanity + walk-in shower along solid west wall (z = -3.4..2.0, clear of W12 at z = 3.6!)
  const g16Closet = createClosetMillwork(mats, acc, 2.2, 0.52, 2.55, 416);
  g16Closet.position.set(-21.92, G, -2.15);
  g16Closet.rotation.y = Math.PI / 2;
  root.add(g16Closet);

  const g16Shower = createWalkInShower(mats, 1.15, 1.2);
  g16Shower.position.set(-21.6, G, -0.15);
  g16Shower.rotation.y = Math.PI / 2;
  root.add(g16Shower);

  const g16Vanity = createBathVanity(mats, acc, 1.65, true);
  g16Vanity.position.set(-21.9, G, 1.52);
  g16Vanity.rotation.y = Math.PI / 2;
  root.add(g16Vanity);
  addGuestBathFinishes(-20.65, -0.15, -22.12, 2.65, Math.PI / 2);

  // --- HALL 17 (x = -12.8..-2.8, z = 2.72..3.93 on G) — Seagrass Runner, Coastal Art & Brass Sconces ---
  const hallRunner = new THREE.Mesh(new RoundedBoxGeometry(9.2, 0.015, 0.76, 2, 0.006), mats.seagrassRug);
  hallRunner.position.set(-7.8, G + 0.008, 3.325);
  hallRunner.receiveShadow = true;
  root.add(hallRunner);

  // Framed coastal artwork mounted on Hall 17 south wall (clear of doors at -9.912 & -6.129)
  const hallArtSpecs: [number, number][] = [
    [-11.35, 1],
    [-8.02, 2],
    [-4.35, 3],
  ];
  for (const [hx, variant] of hallArtSpecs) {
    const art = createFramedArt(mats, variant, 0.96, 0.72);
    art.position.set(hx, G + 1.58, 3.83);
    art.rotation.y = Math.PI;
    root.add(art);
  }
  // Subtle recessed brushed-brass wall sconces along Hall 17 north wall
  for (const sx of [-10.2, -7.8, -4.4]) {
    const sc = createWallSconce(mats, acc);
    sc.position.set(sx, G + 1.88, 2.81);
    root.add(sc);
  }

  // =========================================================================
  // 8. PRIMARY SUITE 33, WALK-IN CLOSET 34, STUDY 32 & PRIMARY BATH 31 (U = 5.6388 m)
  // =========================================================================
  // --- OCEANFRONT PRIMARY BEDROOM 33 (x = 10.2..15.6, z = -5.6..2.2 on U, ceiling U + 2.50 m) ---
  // Round 30: Tailored seagrass area rug with stitched dark-taupe cotton border binding (matching Living 22!)
  const primRugBorder = new THREE.Mesh(new RoundedBoxGeometry(3.78, 0.021, 3.88, 2, 0.006), rugBorderMat);
  primRugBorder.position.set(12.6, U + 0.0105, -2.0);
  primRugBorder.receiveShadow = true;
  root.add(primRugBorder);
  for (const sz of [-1.875, 1.875]) {
    const stH = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.002, 0.007), rugStitchMat);
    stH.position.set(12.6, U + 0.0218, -2.0 + sz);
    root.add(stH);
  }
  for (const sx of [-1.825, 1.825]) {
    const stV = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.002, 3.75), rugStitchMat);
    stV.position.set(12.6 + sx, U + 0.0218, -2.0);
    root.add(stV);
  }
  const primRug = new THREE.Mesh(new RoundedBoxGeometry(3.60, 0.024, 3.70, 2, 0.007), mats.seagrassRug);
  primRug.position.set(12.6, U + 0.012, -2.0);
  primRug.receiveShadow = true;
  root.add(primRug);

  const primBed = createPlatformBed(mats, acc, 'king', acc.throwAqua, acc.pillowMats[2]);
  primBed.position.set(12.6, U, -1.72);
  root.add(primBed);

  // Floating curly-koa nightstands with warm brushed-brass bedside reading lamps, sconces & curated books/ceramics
  for (const [idx, nx] of [11.02, 14.18].entries()) {
    const ns = createFloatingNightstand(mats, 0.60);
    ns.position.set(nx, U, -0.78);
    root.add(ns);
    const bLamp = createTableLamp(mats, acc, 0.72);
    bLamp.position.set(nx + (idx === 0 ? -0.12 : 0.12), U + 0.55, -0.76);
    root.add(bLamp);
    if (idx === 0) {
      // Curated architectural hardcover book stack + small ivory stoneware bud vase
      const bk1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.16), acc.ceramicTeal);
      bk1.position.set(nx + 0.11, U + 0.563, -0.80);
      bk1.rotation.y = 0.08;
      root.add(bk1);
      const bk2 = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.022, 0.14), acc.duvetCream);
      bk2.position.set(nx + 0.11, U + 0.587, -0.80);
      bk2.rotation.y = -0.05;
      root.add(bk2);
    } else {
      const bud = createCeramicVase(acc.ceramicIvory, 0.42);
      bud.position.set(nx - 0.12, U + 0.55, -0.82);
      root.add(bud);
    }
    const sc = createWallSconce(mats, acc);
    sc.position.set(nx, U + 1.46, -0.44);
    sc.rotation.y = Math.PI;
    root.add(sc);
  }

  // Round 30: Sleek sculpted honey-teak & upholstered oatmeal-linen bench at foot of bed
  const benchFrame = new THREE.Mesh(new RoundedBoxGeometry(1.78, 0.055, 0.46, 2, 0.014), mats.interiorWood);
  benchFrame.position.set(12.6, U + 0.365, -3.28);
  benchFrame.castShadow = true;
  benchFrame.receiveShadow = true;
  root.add(benchFrame);
  const benchCush = new THREE.Mesh(new RoundedBoxGeometry(1.70, 0.085, 0.42, 3, 0.028), mats.boucleLinen);
  benchCush.position.set(12.6, U + 0.435, -3.28);
  benchCush.castShadow = true;
  benchCush.receiveShadow = true;
  root.add(benchCush);
  for (const bx of [11.86, 13.34]) {
    for (const bz of [-3.46, -3.10]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.35, 10), mats.interiorWood);
      leg.position.set(bx, U + 0.175, bz);
      leg.castShadow = true;
      root.add(leg);
    }
    const stretcher = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.36), mats.interiorWood);
    stretcher.position.set(bx, U + 0.14, -3.28);
    root.add(stretcher);
  }

  // Curly-koa dresser along east partition wall (x = 15.36, z = -2.85)
  const dresser = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.82, 1.65, 2, 0.015), mats.curlyKoa);
  dresser.position.set(15.36, U + 0.41, -2.85);
  dresser.castShadow = true;
  dresser.receiveShadow = true;
  root.add(dresser);
  const dresserTop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.035, 1.68), mats.quartzite);
  dresserTop.position.set(15.36, U + 0.838, -2.85);
  root.add(dresserTop);
  const drVase = createCeramicVase(acc.ceramicIvory, 0.72);
  drVase.position.set(15.36, U + 0.855, -2.35);
  root.add(drVase);
  const primArt = createFramedArt(mats, 1, 1.24, 0.86);
  primArt.position.set(15.69, U + 1.66, -2.85);
  primArt.rotation.y = -Math.PI / 2;
  root.add(primArt);

  // Flush-mounted below confirmed 8'-2" (U + 2.50 m) smooth white gypsum ceiling
  const primFan = createCeilingFan(mats, 12.6, U + 2.49, -1.85);
  root.add(primFan);
  fans.push(primFan);

  const primCh1 = createLoungeChair(mats, mats.boucleLinen, mats.interiorWood);
  primCh1.position.set(11.15, U, -4.45);
  primCh1.rotation.y = Math.PI * 0.84;
  root.add(primCh1);
  const primCh2 = createLoungeChair(mats, mats.boucleLinen, mats.interiorWood);
  primCh2.position.set(13.95, U, -4.45);
  primCh2.rotation.y = -Math.PI * 0.84;
  root.add(primCh2);
  const primSideTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.44, 16), mats.curlyKoa);
  primSideTbl.position.set(12.55, U + 0.22, -4.55);
  primSideTbl.castShadow = true;
  root.add(primSideTbl);
  const primPlanter = createTropicalPlanter(acc, acc.ceramicIvory, 0.92);
  primPlanter.position.set(10.65, U, -4.95);
  root.add(primPlanter);
  // Soft woven-linen drapery stacks flanking Primary Suite 33 oceanfront sliders (trimmed to 2.46 m under 2.50 m GYP ceiling!)
  for (const pdx of [10.32, 15.22]) {
    const pDrape = createLinenDraperyStack(mats, 2.46, 0.36);
    pDrape.position.set(pdx, U, -5.84);
    root.add(pDrape);
  }

  // --- PRIMARY WALK-IN CLOSET 34 (x = 10.0..15.5, z = 2.6..5.8 on U) ---
  const wicEast = createClosetMillwork(mats, acc, 2.55, 0.48, 2.65, 534);
  wicEast.position.set(15.42, U, 4.1);
  wicEast.rotation.y = -Math.PI / 2;
  root.add(wicEast);

  const wicWest = createClosetMillwork(mats, acc, 2.55, 0.48, 2.65, 535);
  wicWest.position.set(10.35, U, 4.1);
  wicWest.rotation.y = Math.PI / 2;
  root.add(wicWest);

  // Central dressing ottoman / island in Walk-In Closet 34
  const wicIsland = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.44, 0.72, 3, 0.03), mats.curlyKoa);
  wicIsland.position.set(12.85, U + 0.22, 4.1);
  wicIsland.castShadow = true;
  root.add(wicIsland);
  const wicCush = new THREE.Mesh(new RoundedBoxGeometry(1.12, 0.1, 0.68, 3, 0.04), mats.boucleLinen);
  wicCush.position.set(12.85, U + 0.49, 4.1);
  root.add(wicCush);

  // Round 34 (A004): Upper-Level WIC/Laundry 34 Custom Curly-Koa Millwork, HLWY 29 Gallery Art/Console & Ground-Level Garage 03 Service Rack
  // 1. WIC/Laundry 34 South Built-In Curly-Koa Folding Credenza & Linen Counter (east of x = 12.192 partition, z = 5.66)
  {
    const launBody = new THREE.Mesh(new RoundedBoxGeometry(2.55, 0.84, 0.56, 2, 0.014), mats.curlyKoa);
    launBody.position.set(13.85, U + 0.44, 5.66);
    launBody.castShadow = true;
    launBody.receiveShadow = true;
    root.add(launBody);
    const launTop = new THREE.Mesh(new RoundedBoxGeometry(2.60, 0.042, 0.60, 2, 0.008), mats.quartzite);
    launTop.position.set(13.85, U + 0.881, 5.66);
    launTop.receiveShadow = true;
    root.add(launTop);
    // Warm 2700K recessed toe-kick LED glow & brushed-brass drawer pulls
    const launLed = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.016, 0.022), mats.coveGlow);
    launLed.position.set(13.85, U + 0.032, 5.38);
    root.add(launLed);
    for (let i = 0; i < 4; i++) {
      const px = 12.92 + i * 0.62;
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.022), mats.brushedBrass);
      pull.position.set(px, U + 0.72, 5.365);
      root.add(pull);
    }
    // Folded resort spa towels & woven seagrass linen basket on quartzite folding counter
    for (let t = 0; t < 3; t++) {
      const towel = new THREE.Mesh(
        new RoundedBoxGeometry(0.36, 0.055, 0.28, 2, 0.016),
        t === 1 ? acc.throwAqua : acc.duvetCream
      );
      towel.position.set(13.15, U + 0.93 + t * 0.054, 5.64);
      root.add(towel);
    }
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.16, 0.34, 16), mats.seagrassRug);
    basket.position.set(14.65, U + 1.07, 5.64);
    root.add(basket);

    // Integrated 2700K wardrobe crown LED strips along wicEast & wicWest built-ins
    for (const [lx] of [[15.14], [10.63]] as const) {
      const wLed = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 2.42), mats.coveGlow);
      wLed.position.set(lx, U + 2.44, 4.1);
      root.add(wLed);
    }

    // 2. Upper Gallery South Built-In Curly-Koa Linen & Wardrobe Credenza (west of x = 12.192 wall, x = 9.05..11.75, z = 5.66)
    const galCred = new THREE.Mesh(new RoundedBoxGeometry(2.65, 0.82, 0.52, 2, 0.014), mats.curlyKoa);
    galCred.position.set(10.4, U + 0.43, 5.66);
    galCred.castShadow = true;
    galCred.receiveShadow = true;
    root.add(galCred);
    const galCredTop = new THREE.Mesh(new RoundedBoxGeometry(2.70, 0.038, 0.56, 2, 0.008), mats.quartzite);
    galCredTop.position.set(10.4, U + 0.859, 5.66);
    root.add(galCredTop);
    for (let i = 0; i < 4; i++) {
      const px = 9.45 + i * 0.63;
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.022), mats.brushedBrass);
      pull.position.set(px, U + 0.70, 5.385);
      root.add(pull);
    }
    const galVase = createCeramicVase(acc.ceramicTeal, 0.62);
    galVase.position.set(9.65, U + 0.878, 5.62);
    root.add(galVase);

    // 3. Upper Y-Stair Gallery Overlook (HLWY 29): Framed Hawaiian Coastal Art, Brass Picture Light, Floating Console & Seagrass Runner
    // Mounted on west face of x = 12.192 partition wall (z = 3.15, cleanly between D31 @ z=1.4 and D33 @ z=4.8)
    const galArt = createFramedArt(mats, 1, 1.18, 0.82, true);
    galArt.position.set(12.065, U + 1.56, 3.15);
    galArt.rotation.y = -Math.PI / 2;
    root.add(galArt);
    // Slim brushed-brass architectural picture light above gallery artwork
    const picArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.024), mats.brushedBrass);
    picArm.position.set(11.98, U + 2.04, 3.15);
    root.add(picArm);
    const picBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 10).rotateX(Math.PI / 2), mats.brushedBrass);
    picBar.position.set(11.88, U + 2.04, 3.15);
    root.add(picBar);
    const picGlow = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.010, 0.50), mats.coveGlow);
    picGlow.position.set(11.88, U + 2.025, 3.15);
    root.add(picGlow);
    // Sleek floating curly-koa gallery console beneath artwork (depth 0.30 m, clear of walkability)
    const galCons = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.14, 1.28, 2, 0.012), mats.curlyKoa);
    galCons.position.set(11.91, U + 0.78, 3.15);
    galCons.castShadow = true;
    root.add(galCons);
    const galConsLed = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 1.16), mats.coveGlow);
    galConsLed.position.set(12.03, U + 0.70, 3.15);
    root.add(galConsLed);
    const galBowl = createCeramicVase(acc.ceramicIvory, 0.42);
    galBowl.position.set(11.90, U + 0.85, 2.82);
    root.add(galBowl);

    // Woven seagrass Upper Hallway runner rug guiding the eye from Y-Stair Gallery toward Primary Suite 33 (clear of all doors)
    const hallRunner = new THREE.Mesh(new RoundedBoxGeometry(3.85, 0.016, 1.18, 2, 0.006), mats.seagrassRug);
    hallRunner.position.set(9.35, U + 0.008, 1.18);
    hallRunner.receiveShadow = true;
    root.add(hallRunner);

    // 4. Ground-Level Garage 03 Architectural EV Wall Charger (south service wall x = -8.0, z = 6.13, cleanly between D2 doors @ -9.2 & -6.8)
    const evBox = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.38, 0.11, 2, 0.018), mats.bronzeMetal);
    evBox.position.set(-8.0, 1.24, 6.16);
    evBox.castShadow = true;
    root.add(evBox);
    const evFace = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.30, 0.018, 2, 0.01), mats.darkSteel);
    evFace.position.set(-8.0, 1.24, 6.215);
    root.add(evFace);
    const evLed = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.12, 0.012), mats.coveGlow);
    evLed.position.set(-8.0, 1.26, 6.228);
    root.add(evLed);
    const evCoil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 8, 20), mats.darkSteel);
    evCoil.position.set(-8.0, 0.96, 6.16);
    root.add(evCoil);

    // 5. Ground-Level Garage 03 Sheltered East Breezeway Surfboard Wall Rack (x = -5.30, z = 1.6..4.4, completely clear of all walkways)
    for (const rz of [2.15, 3.65]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.35, 0.055), mats.bronzeMetal);
      post.position.set(-5.31, 1.32, rz);
      root.add(post);
      for (const ry of [1.02, 1.56]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 0.042), mats.cedarTG);
        arm.position.set(-5.16, ry, rz);
        root.add(arm);
      }
    }
    const boardConfigs = [
      { y: 1.08, mat: acc.duvetCream, len: 2.68, w: 0.52 },
      { y: 1.62, mat: acc.ceramicTeal, len: 2.42, w: 0.48 },
    ];
    for (const b of boardConfigs) {
      const board = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12), b.mat);
      board.scale.set(0.068, b.w, b.len);
      board.position.set(-5.12, b.y, 2.90);
      board.rotation.z = -0.18;
      board.castShadow = true;
      root.add(board);
      // Crisp cedar stringer accent stripe
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, b.len * 0.92), mats.curlyKoa);
      stringer.position.set(-5.12, b.y, 2.90);
      root.add(stringer);
    }
  }

  // --- UPPER STUDY 32 (West Oceanfront Bay on U, x = 6.6..9.8, z = -5.4..-0.6, ceiling U + 2.50 m) ---
  // Round 30: Tailored seagrass rug with stitched dark-taupe border
  const st32RugBorder = new THREE.Mesh(new RoundedBoxGeometry(2.76, 0.021, 2.76, 2, 0.006), rugBorderMat);
  st32RugBorder.position.set(8.2, U + 0.0105, -3.1);
  st32RugBorder.receiveShadow = true;
  root.add(st32RugBorder);
  const st32Rug = new THREE.Mesh(new RoundedBoxGeometry(2.60, 0.024, 2.60, 2, 0.007), mats.seagrassRug);
  st32Rug.position.set(8.2, U + 0.012, -3.1);
  st32Rug.receiveShadow = true;
  root.add(st32Rug);

  // Mitered waterfall-edge curly-koa architectural desk with integrated pencil drawers & dark-bronze modesty rail
  const st32Desk = new THREE.Mesh(new RoundedBoxGeometry(1.66, 0.065, 0.76, 2, 0.014), mats.curlyKoa);
  st32Desk.position.set(8.2, U + 0.74, -3.45);
  st32Desk.castShadow = true;
  st32Desk.receiveShadow = true;
  root.add(st32Desk);
  const st32Apron = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.11, 0.62, 2, 0.01), mats.curlyKoa);
  st32Apron.position.set(8.2, U + 0.655, -3.45);
  st32Apron.castShadow = true;
  root.add(st32Apron);
  for (const px of [7.84, 8.56]) {
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.02), mats.brushedBrass);
    pull.position.set(px, U + 0.655, -3.13);
    root.add(pull);
  }
  for (const dx of [7.41, 8.99]) {
    const dl = new THREE.Mesh(new RoundedBoxGeometry(0.062, 0.73, 0.74, 2, 0.012), mats.curlyKoa);
    dl.position.set(dx, U + 0.365, -3.45);
    dl.castShadow = true;
    root.add(dl);
  }
  const st32Rail = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.04, 0.04), mats.bronzeMetal);
  st32Rail.position.set(8.2, U + 0.24, -3.68);
  root.add(st32Rail);

  // Sleek matte-charcoal architectural laptop & warm brushed-brass articulated desk lamp
  const st32LaptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.24), mats.bronzeMetal);
  st32LaptopBase.position.set(8.28, U + 0.778, -3.46);
  root.add(st32LaptopBase);
  const st32LaptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.01), mats.bronzeMetal);
  st32LaptopScreen.position.set(8.28, U + 0.88, -3.575);
  st32LaptopScreen.rotation.x = -0.18;
  root.add(st32LaptopScreen);

  const brassDeskLamp = new THREE.Group();
  brassDeskLamp.position.set(7.62, U + 0.773, -3.56);
  const dlBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.024, 16), mats.brushedBrass);
  dlBase.position.y = 0.012;
  brassDeskLamp.add(dlBase);
  const dlStem = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.36, 10), mats.brushedBrass);
  dlStem.position.set(0, 0.19, 0);
  brassDeskLamp.add(dlStem);
  const dlArm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.20, 10), mats.brushedBrass);
  dlArm.position.set(0.07, 0.39, 0.04);
  dlArm.rotation.z = -0.82;
  brassDeskLamp.add(dlArm);
  const dlShade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.11, 18), mats.brushedBrass);
  dlShade.position.set(0.15, 0.39, 0.06);
  dlShade.rotation.z = 0.28;
  brassDeskLamp.add(dlShade);
  const dlBulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), mats.coveGlow);
  dlBulb.position.set(0.16, 0.35, 0.06);
  brassDeskLamp.add(dlBulb);
  root.add(brassDeskLamp);

  const st32Chair = createSculptedChair(mats, 0.45, mats.interiorWood, acc.leather);
  st32Chair.position.set(8.2, U, -2.76);
  st32Chair.rotation.y = Math.PI;
  root.add(st32Chair);

  // Flush-mounted below confirmed 8'-2" (U + 2.50 m) smooth white gypsum ceiling
  const st32Fan = createCeilingFan(mats, 8.2, U + 2.49, -2.85);
  root.add(st32Fan);
  fans.push(st32Fan);

  // Built-in curly-koa credenza + floating upper display shelves, architectural monographs & coastal artwork (east wall x = 9.48..9.74)
  const st32Cred = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.72, 1.62, 2, 0.015), mats.curlyKoa);
  st32Cred.position.set(9.48, U + 0.36, -2.8);
  st32Cred.castShadow = true;
  st32Cred.receiveShadow = true;
  root.add(st32Cred);
  const st32CredTop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.028, 1.64), mats.quartzite);
  st32CredTop.position.set(9.48, U + 0.734, -2.8);
  root.add(st32CredTop);
  const st32Vase = createCeramicVase(acc.ceramicTeal, 0.56);
  st32Vase.position.set(9.46, U + 0.748, -2.25);
  root.add(st32Vase);
  for (const shY of [U + 1.98, U + 2.26]) {
    const shelf = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.032, 1.56, 2, 0.008), mats.curlyKoa);
    shelf.position.set(9.59, shY, -2.8);
    shelf.castShadow = true;
    root.add(shelf);
  }
  const bookMats = [acc.ceramicTeal, acc.duvetCream, acc.throwAqua, mats.curlyKoa];
  for (let bi = 0; bi < 6; bi++) {
    const bh = 0.18 + (bi % 3) * 0.035;
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.18, bh, 0.036), bookMats[bi % bookMats.length]);
    bk.position.set(9.57, U + 1.996 + bh / 2, -3.32 + bi * 0.055);
    root.add(bk);
  }
  const st32ShelfVessel = createCeramicVase(acc.ceramicIvory, 0.38);
  st32ShelfVessel.position.set(9.57, U + 1.996, -2.28);
  root.add(st32ShelfVessel);
  const st32Art = createFramedArt(mats, 3, 1.06, 0.72);
  st32Art.position.set(9.74, U + 1.38, -2.8);
  st32Art.rotation.y = -Math.PI / 2;
  root.add(st32Art);
  const st32Read = createLoungeChair(mats, mats.boucleLinen, mats.interiorWood);
  st32Read.position.set(7.25, U, -4.55);
  st32Read.rotation.y = Math.PI * 0.78;
  root.add(st32Read);
  const st32LampF = createFloorLamp(mats, acc, 1.52);
  st32LampF.position.set(6.72, U, -4.85);
  root.add(st32LampF);

  // Upper Gallery Hallway 29 seagrass runner & curated coastal gallery wall
  const galRunner = new THREE.Mesh(new RoundedBoxGeometry(3.8, 0.018, 1.05, 2, 0.006), mats.seagrassRug);
  galRunner.position.set(8.2, U + 0.009, 1.15);
  galRunner.receiveShadow = true;
  root.add(galRunner);
  const galArt = createFramedArt(mats, 0, 1.28, 0.84);
  galArt.position.set(8.2, U + 1.62, 2.18);
  galArt.rotation.y = Math.PI;
  root.add(galArt);
  for (const gx of [7.35, 9.05]) {
    const gSc = createWallSconce(mats, acc);
    gSc.position.set(gx, U + 1.62, 2.15);
    gSc.rotation.y = Math.PI;
    root.add(gSc);
  }

  // Upper Oceanfront Balcony pair of teak lounge chairs & side table (z = -7.6)
  const balCh1 = createLoungeChair(mats, mats.outdoorSunbrella, mats.teakDeck);
  balCh1.position.set(11.6, U, -7.65);
  balCh1.rotation.y = Math.PI * 0.88;
  root.add(balCh1);
  const balCh2 = createLoungeChair(mats, mats.outdoorSunbrella, mats.teakDeck);
  balCh2.position.set(13.4, U, -7.65);
  balCh2.rotation.y = -Math.PI * 0.88;
  root.add(balCh2);
  const balTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.44, 16), mats.teakDeck);
  balTbl.position.set(12.5, U + 0.22, -7.65);
  root.add(balTbl);

  // --- PRIMARY BATH 31 CURATED FINISHING TOUCHES (around +30° tub at (17.008, U, 1.890)) ---
  // Circulation corridor from (15.92, 0.31) kept 100% clear!
  const tubAcc = new THREE.Group();
  tubAcc.position.set(17.008, U, 1.89);
  tubAcc.rotation.y = THREE.MathUtils.degToRad(30);

  // Round 24: Sculpted architectural brushed-brass freestanding tub filler escutcheon, diverter lever,
  // side-cradled hand-shower wand & gently draping braided-brass flexible hose loop (aligns w/ house.ts standpipe at 0.65, y, -0.48)
  const fillerBrass = new THREE.MeshStandardMaterial({
    color: 0x3b332c,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 1.45,
  });
  const braidedHoseMat = new THREE.MeshStandardMaterial({
    color: 0x483f37,
    roughness: 0.36,
    metalness: 0.82,
    envMapIntensity: 1.2,
  });
  // Stepped circular floor-mounted base escutcheon flange + 3 subtle brass mounting pin accents
  const escPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.092, 0.014, 24), fillerBrass);
  escPlinth.position.set(0.65, 0.007, -0.48);
  escPlinth.castShadow = true;
  tubAcc.add(escPlinth);
  const escBevel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.014, 24), fillerBrass);
  escBevel.position.set(0.65, 0.020, -0.48);
  tubAcc.add(escBevel);
  for (let p = 0; p < 3; p++) {
    const pa = (p / 3) * Math.PI * 2 + 0.4;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.005, 8), fillerBrass);
    pin.position.set(0.65 + Math.cos(pa) * 0.072, 0.0155, -0.48 + Math.sin(pa) * 0.072);
    tubAcc.add(pin);
  }
  // Curved sculptural brass diverter lever & knurled diverter pull knob on standpipe
  const diverterHub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.044, 16), fillerBrass);
  diverterHub.position.set(0.65, 0.66, -0.48);
  tubAcc.add(diverterHub);
  const leverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.65, 0.665, -0.46),
    new THREE.Vector3(0.64, 0.675, -0.415),
    new THREE.Vector3(0.615, 0.692, -0.375),
  ]);
  const curvedLever = new THREE.Mesh(new THREE.TubeGeometry(leverCurve, 12, 0.0068, 10, false), fillerBrass);
  curvedLever.castShadow = true;
  tubAcc.add(curvedLever);
  const diverterKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.028, 12), fillerBrass);
  diverterKnob.rotation.z = Math.PI / 2;
  diverterKnob.position.set(0.615, 0.66, -0.48);
  tubAcc.add(diverterKnob);
  // Side-mounted brass cradle arm holding vertical tapered hand-shower wand
  const cradleArm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.105, 10), fillerBrass);
  cradleArm.rotation.z = Math.PI / 2;
  cradleArm.position.set(0.70, 0.635, -0.475);
  tubAcc.add(cradleArm);
  const cradleFork = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.005, 8, 16, Math.PI * 1.4), fillerBrass);
  cradleFork.rotation.x = Math.PI / 2;
  cradleFork.rotation.z = -0.35;
  cradleFork.position.set(0.752, 0.635, -0.475);
  tubAcc.add(cradleFork);
  const wandHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.010, 0.185, 14), fillerBrass);
  wandHandle.position.set(0.754, 0.625, -0.475);
  wandHandle.rotation.z = -0.06;
  wandHandle.castShadow = true;
  tubAcc.add(wandHandle);
  const wandHead = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.014, 0.072, 16), fillerBrass);
  wandHead.position.set(0.761, 0.748, -0.472);
  wandHead.rotation.z = -0.14;
  wandHead.rotation.x = 0.16;
  tubAcc.add(wandHead);
  const sprayFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.004, 16),
    new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.55, metalness: 0.2 })
  );
  sprayFace.position.set(0.752, 0.752, -0.458);
  sprayFace.rotation.x = Math.PI / 2 + 0.16;
  tubAcc.add(sprayFace);
  // Gently draping braided-brass flexible hand-shower hose loop from wand bottom down to standpipe outlet
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.748, 0.532, -0.475),
    new THREE.Vector3(0.768, 0.36, -0.455),
    new THREE.Vector3(0.728, 0.235, -0.445),
    new THREE.Vector3(0.668, 0.28, -0.458),
    new THREE.Vector3(0.654, 0.43, -0.476),
  ]);
  const showerHose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 26, 0.0068, 10, false), braidedHoseMat);
  showerHose.castShadow = true;
  tubAcc.add(showerHose);
  const hoseOutlet = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.022, 12), fillerBrass);
  hoseOutlet.rotation.z = Math.PI / 2;
  hoseOutlet.position.set(0.666, 0.43, -0.476);
  tubAcc.add(hoseOutlet);

  // Crystal-clear gently rippling bathwater surface inside the +30° oval soaking tub (y = 0.345 m)
  {
    const waterDepthMat = new THREE.MeshBasicMaterial({
      color: 0x7bc2c7,
      transparent: true,
      opacity: 0.20,
      depthWrite: false,
    });
    const waterDepthDisc = new THREE.Mesh(new THREE.CircleGeometry(0.436, 40).rotateX(-Math.PI / 2), waterDepthMat);
    waterDepthDisc.scale.set(1.88, 1.0, 0.763);
    waterDepthDisc.position.y = 0.328;
    tubAcc.add(waterDepthDisc);

    const bathWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0xc2e9ec,
      roughness: 0.06,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.62,
      normalMap: createBathWaterRippleNormal(),
      normalScale: new THREE.Vector2(0.22, 0.22),
      envMapIntensity: 1.45,
    });
    const waterSurf = new THREE.Mesh(new THREE.CircleGeometry(0.443, 44).rotateX(-Math.PI / 2), bathWaterMat);
    waterSurf.scale.set(1.88, 1.0, 0.763);
    waterSurf.position.y = 0.346;
    tubAcc.add(waterSurf);

    // Two sculpted ivory-and-gold Hawaiian plumeria blossoms floating softly on the bathwater
    const plum1 = createPlumeriaBlossom();
    plum1.position.set(0.38, 0.349, 0.08);
    plum1.rotation.y = 0.55;
    plum1.scale.setScalar(1.25);
    tubAcc.add(plum1);

    const plum2 = createPlumeriaBlossom();
    plum2.position.set(-0.46, 0.349, -0.06);
    plum2.rotation.y = 2.15;
    plum2.scale.setScalar(1.12);
    tubAcc.add(plum2);
  }

  // Teak bath caddy spanning cleanly across the +30° oval tub rim (rim height 0.457 m)
  const caddy = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.024, 0.86, 2, 0.008), mats.teakDeck);
  caddy.position.set(-0.08, 0.468, 0);
  caddy.castShadow = true;
  tubAcc.add(caddy);
  // Round 24: Neatly tri-folded oatmeal waffle-weave washcloth with subtle selvedge band on teak bath caddy
  const caddyWafflePBR = getWaffleLinenPBR();
  const caddyWaffleMat = new THREE.MeshStandardMaterial({
    map: caddyWafflePBR.map,
    bumpMap: caddyWafflePBR.bumpMap,
    bumpScale: 0.005,
    roughness: 0.94,
    metalness: 0.0,
  });
  const caddySelvedgeMat = new THREE.MeshStandardMaterial({ color: 0xc2b29a, roughness: 0.92 });
  for (let fl = 0; fl < 3; fl++) {
    const foldLayer = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.013, 0.19, 3, 0.005), caddyWaffleMat);
    foldLayer.position.set(-0.08, 0.487 + fl * 0.0125, -0.22);
    foldLayer.rotation.y = (fl - 1) * 0.025;
    foldLayer.castShadow = true;
    tubAcc.add(foldLayer);
  }
  const washclothBand = new THREE.Mesh(new THREE.BoxGeometry(0.147, 0.004, 0.018), caddySelvedgeMat);
  washclothBand.position.set(-0.08, 0.519, -0.155);
  tubAcc.add(washclothBand);
  // Round 37: Rolled oatmeal linen spa towel + sculpted stoneware ceramic vessel on teak bath caddy
  const rolledCaddyTowel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.165, 18).rotateZ(Math.PI / 2), caddyWaffleMat);
  rolledCaddyTowel.position.set(-0.08, 0.516, -0.345);
  rolledCaddyTowel.castShadow = true;
  tubAcc.add(rolledCaddyTowel);
  const vesselMat = new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.42, metalness: 0.04 });
  const vesselPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.028, 0.0),
    new THREE.Vector2(0.042, 0.035),
    new THREE.Vector2(0.038, 0.075),
    new THREE.Vector2(0.020, 0.105),
    new THREE.Vector2(0.024, 0.118),
  ];
  const ceramicVessel = new THREE.Mesh(new THREE.LatheGeometry(vesselPts, 20), vesselMat);
  ceramicVessel.position.set(-0.08, 0.480, 0.315);
  ceramicVessel.castShadow = true;
  tubAcc.add(ceramicVessel);
  // Honed coral-stone spa tray on the teak caddy with 3 warm glowing glass votive candles (wired to mats.coveGlow)
  const spaTray = new THREE.Mesh(new RoundedBoxGeometry(0.175, 0.018, 0.30, 3, 0.006), mats.coralStone);
  spaTray.position.set(-0.08, 0.489, 0.02);
  spaTray.castShadow = true;
  tubAcc.add(spaTray);

  const votiveGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4cfa0,
    roughness: 0.18,
    metalness: 0.02,
    transparent: true,
    opacity: 0.72,
    clearcoat: 0.85,
  });
  const votiveSpecs: [number, number, number, number][] = [
    [-0.085, -0.06, 0.068, 0.028],
    [-0.055, 0.025, 0.086, 0.032],
    [-0.105, 0.085, 0.054, 0.025],
  ];
  for (const [vx, vz, vh, vr] of votiveSpecs) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(vr, vr * 0.88, vh, 14), votiveGlassMat);
    cup.position.set(vx, 0.498 + vh * 0.5, vz);
    tubAcc.add(cup);
    const waxGlow = new THREE.Mesh(new THREE.CylinderGeometry(vr * 0.68, vr * 0.62, vh * 0.52, 12), mats.coveGlow);
    waxGlow.position.set(vx, 0.498 + vh * 0.42, vz);
    tubAcc.add(waxGlow);
    // Dark cotton candle wick, bright warm flame core & soft translucent amber flame halo
    const wick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0014, 0.0016, 0.014, 6),
      new THREE.MeshStandardMaterial({ color: 0x221b15, roughness: 0.95 })
    );
    wick.position.set(vx, 0.498 + vh * 0.84, vz);
    tubAcc.add(wick);
    const flameCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.0068, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff5d6 })
    );
    flameCore.scale.set(0.75, 1.65, 0.75);
    flameCore.position.set(vx, 0.498 + vh * 0.84 + 0.014, vz);
    tubAcc.add(flameCore);
    const flameHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.46, depthWrite: false })
    );
    flameHalo.scale.set(0.9, 1.45, 0.9);
    flameHalo.position.set(vx, 0.498 + vh * 0.84 + 0.016, vz);
    tubAcc.add(flameHalo);
  }
  const bathGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.018, 0.09, 12), mats.architecturalGlass);
  bathGlass.position.set(-0.08, 0.54, 0.25);
  tubAcc.add(bathGlass);

  // Soft woven-linen bath mat with delicate fringe tassels beside the freestanding tub (aligned +30° on hardwood floor)
  const bathMatGroup = new THREE.Group();
  bathMatGroup.position.set(-0.18, 0.009, 1.02);
  const matBody = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.016, 0.54, 3, 0.006), mats.boucleLinen);
  matBody.receiveShadow = true;
  bathMatGroup.add(matBody);
  // Subtle stitched woven end-hem bands
  for (const hx of [-0.41, 0.41]) {
    const hem = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.0175, 0.52), acc.towelCream);
    hem.position.set(hx, 0.001, 0);
    bathMatGroup.add(hem);
  }
  // Delicate fringe tassels along both short ends of the woven-linen bath mat
  const tasselGeo = new THREE.CylinderGeometry(0.0038, 0.0032, 0.058, 5).rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (let t = 0; t < 15; t++) {
      const tz = -0.235 + (t / 14) * 0.47;
      const tassel = new THREE.Mesh(tasselGeo, acc.towelCream);
      tassel.position.set(side * 0.486, -0.001, tz);
      tassel.rotation.y = ((t % 3) - 1) * 0.09;
      bathMatGroup.add(tassel);
    }
  }
  tubAcc.add(bathMatGroup);
  root.add(tubAcc);

  // Sculpted teak bath stool with 3 rolled linen bath towels on south-east side of tub (clear of corridor!)
  const bathStool = new THREE.Group();
  bathStool.position.set(17.42, U, 2.92);
  const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.04, 18), mats.teakDeck);
  stoolSeat.position.y = 0.42;
  stoolSeat.castShadow = true;
  bathStool.add(stoolSeat);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.42, 8), mats.teakDeck);
    sl.position.set(Math.cos(a) * 0.13, 0.21, Math.sin(a) * 0.13);
    bathStool.add(sl);
  }
  // 3 stacked rolled warm-oatmeal waffle-weave organic cotton bath towels on stool
  const towelSelvedgeMat = new THREE.MeshStandardMaterial({ color: 0xb6a58e, roughness: 0.94 });
  for (const [tx, ty, tz] of [
    [-0.06, 0.48, 0],
    [0.06, 0.48, 0],
    [0.0, 0.565, 0],
  ]) {
    const rt = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.26, 16).rotateX(Math.PI / 2), acc.towelCream);
    rt.position.set(tx, ty, tz);
    rt.castShadow = true;
    bathStool.add(rt);
    // Subtle woven taupe selvedge band & concentric rolled-end crease rings
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0532, 0.0532, 0.018, 16).rotateX(Math.PI / 2), towelSelvedgeMat);
    band.position.set(tx, ty, tz + 0.088);
    bathStool.add(band);
    for (const ez of [-0.131, 0.131]) {
      const swirl = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.032, 14), towelSelvedgeMat);
      swirl.position.set(tx, ty, tz + ez);
      if (ez < 0) swirl.rotation.y = Math.PI;
      bathStool.add(swirl);
    }
  }
  root.add(bathStool);

  // Ceramic soap dispensers, amber apothecary bottles & stone trays on Primary Bath 31 dual vanities (y = U + 0.89, z = 5.62)
  const amberGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7c461a,
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.88,
  });
  for (const vx of [16.08, 17.82]) {
    const vTray = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.016, 0.15, 2, 0.005), mats.coralStone);
    vTray.position.set(vx, U + 0.898, 5.62);
    root.add(vTray);
    const soap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.13, 12), acc.ceramicIvory);
    soap.position.set(vx - 0.04, U + 0.968, 5.62);
    root.add(soap);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.035, 8), mats.brushedBrass);
    pump.position.set(vx - 0.04, U + 1.045, 5.62);
    root.add(pump);
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.105, 12), amberGlassMat);
    bottle.position.set(vx + 0.05, U + 0.956, 5.60);
    root.add(bottle);
    const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 10), mats.brushedBrass);
    bCap.position.set(vx + 0.05, U + 1.018, 5.60);
    root.add(bCap);
  }
  // Brushed-brass towel bar with draped folded cream-linen bath towel & robe hooks on Bath 31 west partition wall (x = 15.97)
  const towelBar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.72, 12), mats.brushedBrass);
  towelBar.rotation.x = Math.PI / 2;
  towelBar.position.set(16.03, U + 1.12, 3.85);
  root.add(towelBar);
  for (const bz of [3.52, 4.18]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.07, 10), mats.brushedBrass);
    post.rotation.z = Math.PI / 2;
    post.position.set(15.995, U + 1.12, bz);
    root.add(post);
  }
  const hungTowel = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.56, 0.44, 3, 0.016), acc.towelCream);
  hungTowel.position.set(16.035, U + 0.86, 3.85);
  hungTowel.castShadow = true;
  root.add(hungTowel);
  for (const hz of [2.74, 3.16]) {
    const hBase = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.016, 16), mats.brushedBrass);
    hBase.rotation.z = Math.PI / 2;
    hBase.position.set(15.97, U + 1.58, hz);
    root.add(hBase);
    const hPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.011, 0.068, 12), mats.brushedBrass);
    hPeg.rotation.z = Math.PI / 2;
    hPeg.position.set(16.006, U + 1.58, hz);
    root.add(hPeg);
    const hTip = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.032, 10), mats.brushedBrass);
    hTip.position.set(16.036, U + 1.596, hz);
    root.add(hTip);
  }
  // Round 24: Softly draped cream-linen spa robe hanging from forward brushed-brass hook (x = 15.97, z = 2.74, clear of doors & sightlines)
  {
    const robeGroup = new THREE.Group();
    robeGroup.position.set(16.028, U + 1.56, 2.74);
    const robeMat = new THREE.MeshStandardMaterial({
      color: 0xf1eadc,
      roughness: 0.93,
      metalness: 0.0,
      envMapIntensity: 0.25,
    });
    const robeBeltMat = new THREE.MeshStandardMaterial({
      color: 0xe3d8c5,
      roughness: 0.94,
    });
    // Gathered neck loop & shawl collar resting cleanly over the brass hook
    const neckLoop = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.016, 10, 16), robeMat);
    neckLoop.rotation.y = Math.PI / 2;
    neckLoop.position.set(0.008, -0.01, 0);
    robeGroup.add(neckLoop);
    // Softly pleated cascading vertical linen drapery folds (5 sculpted overlapping tapered tubes)
    const foldSpecs: [number, number, number, number, number][] = [
      [0.018, -0.44, 0.0, 0.044, 0.86],
      [0.012, -0.42, -0.055, 0.040, 0.82],
      [0.012, -0.43, 0.056, 0.040, 0.84],
      [0.024, -0.36, -0.026, 0.034, 0.72],
      [0.022, -0.38, 0.028, 0.034, 0.74],
    ];
    for (const [fx, fy, fz, fr, fh] of foldSpecs) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(fr * 0.56, fr * 1.15, fh, 12), robeMat);
      fold.scale.set(0.58, 1.0, 1.05);
      fold.position.set(fx, fy, fz);
      fold.castShadow = true;
      robeGroup.add(fold);
    }
    // Draped shawl lapel & casually trailing waist-tie belt ribbon
    const lapel = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.34, 0.095, 3, 0.014), robeBeltMat);
    lapel.position.set(0.032, -0.22, 0.008);
    lapel.rotation.z = 0.04;
    robeGroup.add(lapel);
    const beltCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.036, -0.38, -0.05),
      new THREE.Vector3(0.044, -0.43, 0.015),
      new THREE.Vector3(0.038, -0.58, 0.048),
      new THREE.Vector3(0.032, -0.74, 0.064),
    ]);
    const beltTail = new THREE.Mesh(new THREE.TubeGeometry(beltCurve, 14, 0.0095, 8, false), robeBeltMat);
    beltTail.scale.set(0.55, 1, 1.25);
    robeGroup.add(beltTail);
    root.add(robeGroup);
  }
  // Center botanical ceramic bud vase between dual basins
  const bathVase = createCeramicVase(acc.ceramicTeal, 0.52);
  bathVase.position.set(16.95, U + 0.89, 5.68);
  root.add(bathVase);
  const bathBotanical = getPlanterBotanicalAssets();
  for (let i = 0; i < 3; i++) {
    const sprig = new THREE.Mesh(bathBotanical.sprigGeo, bathBotanical.sprigMat);
    sprig.position.set(16.95 + (i - 1) * 0.02, U + 1.05, 5.68);
    sprig.rotation.order = 'YXZ';
    sprig.rotation.y = i * 2.1 + 0.3;
    sprig.rotation.x = 0.24 + (i % 2) * 0.14;
    root.add(sprig);
  }
  // Woven teak bath mat in front of dual vanities
  const bathMat = new THREE.Mesh(new RoundedBoxGeometry(1.65, 0.018, 0.55, 2, 0.006), mats.seagrassRug);
  bathMat.position.set(16.95, U + 0.009, 4.92);
  bathMat.receiveShadow = true;
  root.add(bathMat);

  // Round 25: Sleek recessed brushed-brass framed coastal botanical & Velzyland surf line-art print
  // Mounted on foreground right plaster pier return (x = 15.85, z = 1.690 facing -Z; clear of spa robe & door swing!)
  {
    const artCanvas = document.createElement('canvas');
    artCanvas.width = 256;
    artCanvas.height = 512;
    const ctx = artCanvas.getContext('2d')!;
    // Warm ivory museum cotton-rag mat
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(0, 0, 256, 512);
    // Subtle inner mat window shadow bevel
    ctx.strokeStyle = 'rgba(92, 80, 66, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(30, 52, 196, 408);
    ctx.fillStyle = '#fbf8f1';
    ctx.fillRect(32, 54, 192, 404);
    // Soft sun-washed coastal sand-and-ocean watercolor wash behind line art
    const bgWash = ctx.createLinearGradient(0, 70, 0, 440);
    bgWash.addColorStop(0.0, 'rgba(218, 232, 230, 0.45)');
    bgWash.addColorStop(0.55, 'rgba(244, 235, 218, 0.35)');
    bgWash.addColorStop(1.0, 'rgba(222, 206, 184, 0.42)');
    ctx.fillStyle = bgWash;
    ctx.fillRect(36, 58, 184, 396);
    // Minimalist North Shore horizon & rolling Velzyland swell lines (fine charcoal-sepia ink)
    ctx.strokeStyle = '#3c3630';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(52, 366);
    ctx.bezierCurveTo(96, 352, 152, 376, 204, 360);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(60, 54, 48, 0.65)';
    ctx.beginPath();
    ctx.moveTo(58, 384);
    ctx.bezierCurveTo(108, 374, 148, 394, 198, 382);
    ctx.stroke();
    // Fine-line botanical Monstera / Bird-of-Paradise silhouette rising cleanly in center
    ctx.strokeStyle = '#2d3b2e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(128, 352);
    ctx.quadraticCurveTo(124, 240, 134, 118);
    ctx.stroke();
    // Sculptural arching botanical leaf blades (charcoal-olive line art + muted sage accent wash)
    const leafPairs: [number, number, number, number, number][] = [
      [129, 165, -48, -26, 0.34],
      [130, 168, 46, -22, 0.30],
      [128, 214, -56, -14, 0.28],
      [129, 218, 54, -12, 0.26],
      [128, 266, -50, -4, 0.24],
      [129, 270, 48, -2, 0.22],
      [128, 314, -38, 6, 0.18],
      [128, 316, 36, 8, 0.18],
    ];
    for (const [sx, sy, dx, dy, alpha] of leafPairs) {
      ctx.fillStyle = `rgba(96, 128, 98, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + dx * 0.55, sy + dy - 18, sx + dx, sy + dy);
      ctx.quadraticCurveTo(sx + dx * 0.45, sy + dy + 14, sx, sy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2d3b2e';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // Warm golden sun circle above the botanical crest
    ctx.fillStyle = 'rgba(206, 162, 102, 0.38)';
    ctx.beginPath();
    ctx.arc(166, 122, 22, 0, Math.PI * 2);
    ctx.fill();

    const artTex = new THREE.CanvasTexture(artCanvas);
    artTex.colorSpace = THREE.SRGBColorSpace;
    const artGroup = new THREE.Group();
    artGroup.position.set(15.85, U + 1.50, 1.688);
    // Recessed dark-bronze shadow backing & slim 6 mm brushed-brass gallery frame
    const frameW = 0.172;
    const frameH = 0.365;
    const backing = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.008, frameH + 0.008, 0.008), mats.bronzeMetal);
    backing.position.z = 0.002;
    artGroup.add(backing);
    const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, 0.016), mats.brushedBrass);
    frameOuter.position.z = -0.004;
    frameOuter.castShadow = true;
    artGroup.add(frameOuter);
    const artPrint = new THREE.Mesh(
      new THREE.PlaneGeometry(frameW - 0.014, frameH - 0.014),
      new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.42, metalness: 0.02 })
    );
    artPrint.position.z = -0.013;
    artPrint.rotation.y = Math.PI; // face -Z toward Bath 31 entry camera
    artGroup.add(artPrint);
    root.add(artGroup);
  }

  // Round 25: Bath 31 East D27 Balcony Exterior Tropical Foliage (Hawaiian Red Ginger Alpinia purpurata & Arching Ti/Palm)
  // Sleek cantilevered dark-bronze & cedar planter trough tucked just outside the east cable railing (x = 19.62)
  {
    const troughGroup = new THREE.Group();
    troughGroup.position.set(19.62, U - 0.18, 3.65);
    const troughBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 3.55), mats.bronzeMetal);
    troughBody.castShadow = true;
    troughBody.receiveShadow = true;
    troughGroup.add(troughBody);
    const troughSlats = new THREE.Mesh(new THREE.BoxGeometry(0.375, 0.28, 3.50), mats.teakDeck);
    troughGroup.add(troughSlats);
    const troughSoil = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.04, 3.44), acc.soilDark);
    troughSoil.position.y = 0.16;
    troughGroup.add(troughSoil);
    // Support brackets tying cleanly back to balcony slab edge
    for (const bz of [-1.45, 0.0, 1.45]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.05), mats.bronzeMetal);
      br.position.set(-0.22, 0.08, bz);
      troughGroup.add(br);
    }
    root.add(troughGroup);

    const gingerStemMat = new THREE.MeshStandardMaterial({ color: 0x3b6a2c, roughness: 0.56 });
    const gingerBractMat = new THREE.MeshStandardMaterial({
      color: 0xc61d2b,
      emissive: new THREE.Color(0x3a060b),
      emissiveIntensity: 0.14,
      roughness: 0.26,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const gingerTipMat = new THREE.MeshStandardMaterial({
      color: 0xe63642,
      emissive: new THREE.Color(0x4a0b10),
      emissiveIntensity: 0.16,
      roughness: 0.24,
      side: THREE.DoubleSide,
    });
    const tiLeafMat = new THREE.MeshStandardMaterial({
      color: 0x2f6b2f,
      roughness: 0.34,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const tiBurgundyMat = new THREE.MeshStandardMaterial({
      color: 0x6a2834,
      roughness: 0.36,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const bAssets = getPlanterBotanicalAssets();

    // 3 lush tropical foliage pockets outside D27 balcony railing (z = 2.35, 3.65, 4.95)
    const pockets: [number, number, number][] = [
      [19.65, 2.35, 1.05],
      [19.68, 3.65, 1.15],
      [19.64, 4.95, 1.00],
    ];
    for (let pi = 0; pi < pockets.length; pi++) {
      const [px, pz, pScale] = pockets[pi];
      const pg = new THREE.Group();
      pg.position.set(px, U - 0.02, pz);

      // 4 arching tropical Areca/Strelitzia fronds fanning above the handrail
      for (let f = 0; f < 4; f++) {
        const ang = (f / 4) * Math.PI * 1.4 - 0.7 + pi * 0.4;
        const frond = new THREE.Mesh(
          f % 2 === 0 ? bAssets.strelitziaOuterGeo : bAssets.arecaOuterGeo,
          f % 2 === 0 ? bAssets.strelitziaChartreuseMat : bAssets.arecaBrightMat
        );
        frond.position.set(Math.cos(ang) * 0.06, 0.42 + (f % 2) * 0.22, Math.sin(ang) * 0.14);
        frond.rotation.order = 'YXZ';
        frond.rotation.y = ang + Math.PI * 0.45;
        frond.rotation.x = 0.22 + (f % 3) * 0.10;
        frond.scale.setScalar((0.88 + (f % 2) * 0.16) * pScale);
        frond.castShadow = true;
        pg.add(frond);
      }

      // 5 sculpted tapered pointed Hawaiian Ti (Cordyline fruticosa) paddle leaves adding lush low-mid tropical fullness
      const tiShape = new THREE.Shape();
      tiShape.moveTo(0, 0);
      tiShape.bezierCurveTo(-0.075, 0.14, -0.088, 0.36, 0, 0.58);
      tiShape.bezierCurveTo(0.088, 0.36, 0.075, 0.14, 0, 0);
      const tiGeo = new THREE.ShapeGeometry(tiShape, 8);
      for (let t = 0; t < 5; t++) {
        const ang = (t / 5) * Math.PI * 2 + pi * 0.7;
        const tiLeaf = new THREE.Mesh(tiGeo, t % 3 === 0 ? tiBurgundyMat : tiLeafMat);
        tiLeaf.position.set(Math.cos(ang) * 0.11, 0.28 + (t % 2) * 0.14, Math.sin(ang) * 0.14);
        tiLeaf.rotation.order = 'YXZ';
        tiLeaf.rotation.y = ang;
        tiLeaf.rotation.x = 0.42 + (t % 3) * 0.12;
        tiLeaf.rotation.z = (t % 2 === 0 ? 1 : -1) * 0.08;
        pg.add(tiLeaf);
      }

      // 3 upright glossy crimson Hawaiian Red Ginger (Alpinia purpurata) floral plumes
      for (let gIdx = 0; gIdx < 3; gIdx++) {
        const caneH = (1.02 + gIdx * 0.22 + (pi % 2) * 0.12) * pScale;
        const leanX = -0.14 - gIdx * 0.04;
        const leanZ = (gIdx - 1) * 0.24;
        const stemCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.0, (gIdx - 1) * 0.10),
          new THREE.Vector3(leanX * 0.45, caneH * 0.52, leanZ * 0.55),
          new THREE.Vector3(leanX, caneH, leanZ),
        ]);
        const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 10, 0.014, 6, false), gingerStemMat);
        pg.add(stem);

        // Tiered imbricate crimson bract cone (6 overlapping flaring scarlet-crimson cups)
        const cone = new THREE.Group();
        cone.position.set(leanX, caneH, leanZ);
        cone.rotation.z = 0.18 + gIdx * 0.05;
        cone.rotation.x = (gIdx - 1) * 0.12;
        for (let tier = 0; tier < 6; tier++) {
          const tFrac = tier / 5;
          const rTop = (0.046 - tFrac * 0.026) * pScale;
          const rBot = (0.022 - tFrac * 0.012) * pScale;
          const bract = new THREE.Mesh(
            new THREE.CylinderGeometry(rTop, rBot, 0.052 * pScale, 8, 1, true),
            tier >= 4 ? gingerTipMat : gingerBractMat
          );
          bract.position.y = tier * 0.036 * pScale;
          cone.add(bract);
        }
        // Bright scarlet crown bud tip
        const bud = new THREE.Mesh(new THREE.ConeGeometry(0.020 * pScale, 0.065 * pScale, 7), gingerTipMat);
        bud.position.y = 6 * 0.036 * pScale + 0.01;
        cone.add(bud);
        pg.add(cone);
      }

      root.add(pg);
    }
  }

  // =========================================================================
  // 10. MIDDAY CONTACT-AO GROUNDING DECALS (Living, Dining, Kitchen, Bath 31)
  // =========================================================================
  const addFurnAO = (x: number, y: number, z: number, w: number, d: number, opacity = 0.56, rotY = 0) => {
    const mat = mats.aoShadow.clone();
    mat.opacity = opacity;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat);
    plane.position.set(x, y + 0.007, z);
    plane.rotation.y = rotY;
    root.add(plane);
  };
  // Living 22: L-sectional sofa, live-edge coffee table, accent leather chair (warmly blended into hardwood)
  addFurnAO(2.75, F, -1.85, 4.2, 2.35, 0.42);
  addFurnAO(4.35, F, -3.35, 2.0, 2.55, 0.38);
  addFurnAO(2.55, F, -3.45, 2.05, 1.35, 0.34);
  addFurnAO(5.65, F, -3.65, 1.35, 1.35, 0.32);
  // Dining Bay: 10-seat live-edge teak table + surrounding chairs
  addFurnAO(9.2, F, -3.35, 4.6, 2.55, 0.40);
  // Kitchen 18: Flush double-sided Curly-Koa dining bar, prep island & back cabinetry toe-kick shadow
  addFurnAO(9.85, F, 1.35, 4.15, 1.18, 0.42);
  addFurnAO(10.0, F, 2.85, 4.2, 1.55, 0.42);
  addFurnAO(10.2, F, 5.25, 6.2, 1.35, 0.40);
  // Family Lounge sofa & coffee table
  addFurnAO(15.2, F, -2.05, 2.85, 1.35, 0.38);
  addFurnAO(15.2, F, -3.28, 1.4, 1.4, 0.32);
  // Round 32: Library 21 reading lounge & Entry Foyer console grounding AO
  addFurnAO(16.78, F, 2.15, 1.15, 1.45, 0.34);
  addFurnAO(16.82, F, 4.24, 1.05, 1.05, 0.32);
  addFurnAO(4.53, F, 5.76, 1.65, 0.56, 0.36);
  // Primary Bath 31: +30° freestanding tub, bath stool & dual vanity toe-kick
  addFurnAO(17.008, U, 1.89, 2.35, 1.38, 0.62, THREE.MathUtils.degToRad(30));
  addFurnAO(17.42, U, 2.92, 0.65, 0.65, 0.48);
  addFurnAO(16.95, U, 5.55, 2.75, 1.05, 0.60);
  // Oceanfront Lanai & Pool Deck: layered coastal grounding contact-AO decals under foreground lounge chairs, drum table & planters
  // Tight high-density core + soft wider outer penumbra (depthWrite: false, polygonOffset) so every piece sits heavy on honey-teak decking
  addFurnAO(3.2, F, -8.25, 1.04, 1.04, 0.66);
  addFurnAO(3.2, F, -8.25, 1.62, 1.62, 0.34);
  addFurnAO(4.85, F, -8.25, 1.04, 1.04, 0.66);
  addFurnAO(4.85, F, -8.25, 1.62, 1.62, 0.34);
  addFurnAO(4.02, F, -8.42, 0.84, 0.84, 0.68);
  addFurnAO(4.02, F, -8.42, 1.28, 1.28, 0.34);
  // Round 27: All 4 Hero Lanai wheel-thrown stoneware planters (re-grounded for Lower Terrace +20.67' & open 2-column lanai!)
  const TERRACE_Y = 1.881;
  const heroPlanterAO: [number, number, number][] = [
    [-0.85, F, -6.95],
    [6.68, TERRACE_Y, -10.55],
    [12.78, F, -9.75],
    [17.65, F, -9.75],
  ];
  for (const [px, py, pz] of heroPlanterAO) {
    addFurnAO(px, py, pz, 0.78, 0.78, 0.72);
    addFurnAO(px, py, pz, 1.32, 1.32, 0.36);
  }
  addFurnAO(14.5, F, -8.55, 3.25, 2.15, 0.50);
  for (let i = 0; i < 4; i++) {
    addFurnAO(12.15 + i * 1.55, F, -13.25, 1.15, 2.25, 0.44);
  }

  // =========================================================================
  // 9. OCEANFRONT LANAI, POOL DECK LOUNGERS, OUTDOOR DINING & PLANTERS
  // =========================================================================
  // 4 Teak lounge chaises with warm-sand Sunbrella cushions & draped Turkish linen towels cleanly grounded on East Sun Deck beside flush Spa
  for (let i = 0; i < 4; i++) {
    const lounger = createSunLounger(mats, acc, i);
    lounger.position.set(12.15 + i * 1.55, F, -13.25);
    lounger.rotation.y = Math.PI;
    root.add(lounger);
  }
  // Compact sculpted slatted Hawaiian teak poolside drink tables between lounger pairs
  for (const stx of [12.92, 16.02]) {
    const stg = new THREE.Group();
    stg.position.set(stx, F, -13.15);
    const stPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.195, 0.026, 18), mats.bronzeMetal);
    stPlinth.position.y = 0.013;
    stg.add(stPlinth);
    const stCore = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.19, 0.30, 16), mats.interiorWood);
    stCore.position.y = 0.176;
    stCore.castShadow = true;
    stg.add(stCore);
    for (let s = 0; s < 14; s++) {
      const a = (s / 14) * Math.PI * 2;
      const stave = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.295, 0.018), mats.teakDeck);
      stave.position.set(Math.sin(a) * 0.208, 0.176, Math.cos(a) * 0.208);
      stave.rotation.y = a;
      stave.castShadow = true;
      stg.add(stave);
    }
    const stTop = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.232, 0.03, 20), mats.teakDeck);
    stTop.position.y = 0.342;
    stTop.castShadow = true;
    stTop.receiveShadow = true;
    stg.add(stTop);
    root.add(stg);
  }

  // Outdoor teak dining table & 6 sculpted teak chairs on east oceanfront lanai (x = 14.5, z = -8.55)
  const outDinTop = new THREE.Mesh(new RoundedBoxGeometry(2.45, 0.075, 1.05, 2, 0.02), mats.teakDeck);
  outDinTop.position.set(14.5, F + 0.74, -8.55);
  outDinTop.castShadow = true;
  outDinTop.receiveShadow = true;
  root.add(outDinTop);
  for (const [lx, lz] of [
    [13.45, -8.12],
    [15.55, -8.12],
    [13.45, -8.98],
    [15.55, -8.98],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), mats.teakDeck);
    leg.position.set(lx, F + 0.36, lz);
    leg.castShadow = true;
    root.add(leg);
  }
  for (let i = 0; i < 3; i++) {
    const cx = 13.7 + i * 0.8;
    const ocN = createSculptedChair(mats, 0.44, mats.teakDeck, mats.outdoorSunbrella);
    ocN.position.set(cx, F, -9.32);
    ocN.rotation.y = Math.PI;
    root.add(ocN);
    const ocS = createSculptedChair(mats, 0.44, mats.teakDeck, mats.outdoorSunbrella);
    ocS.position.set(cx, F, -7.78);
    root.add(ocS);
  }
  // Ceramic lantern centerpiece on outdoor dining table
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.24, 14), acc.frostedGlass);
  lantern.position.set(14.5, F + 0.9, -8.55);
  root.add(lantern);

  // Outdoor teak lounge chairs & side table on center-west lanai (keeping Joe & Nancy's corner x = -1.4 open!)
  const lanCh1 = createLoungeChair(mats, mats.outdoorSunbrella, mats.teakDeck);
  lanCh1.position.set(3.2, F, -8.25);
  lanCh1.rotation.y = Math.PI * 0.9;
  root.add(lanCh1);
  const lanCh2 = createLoungeChair(mats, mats.outdoorSunbrella, mats.teakDeck);
  lanCh2.position.set(4.85, F, -8.25);
  lanCh2.rotation.y = -Math.PI * 0.9;
  root.add(lanCh2);
  // Sculpted slatted Hawaiian teak drum side table with recessed dark-bronze shadow plinth
  const lanTblGroup = new THREE.Group();
  lanTblGroup.position.set(4.02, F, -8.42);
  const tblPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.31, 0.032, 20), mats.bronzeMetal);
  tblPlinth.position.y = 0.016;
  lanTblGroup.add(tblPlinth);
  const tblCore = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.315, 0.32, 20), mats.interiorWood);
  tblCore.position.y = 0.19;
  tblCore.castShadow = true;
  tblCore.receiveShadow = true;
  lanTblGroup.add(tblCore);
  for (let s = 0; s < 20; s++) {
    const a = (s / 20) * Math.PI * 2;
    const stave = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.315, 0.024), mats.teakDeck);
    stave.position.set(Math.sin(a) * 0.342, 0.19, Math.cos(a) * 0.342);
    stave.rotation.y = a;
    stave.castShadow = true;
    lanTblGroup.add(stave);
  }
  const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.375, 0.036, 24), mats.teakDeck);
  tblTop.position.y = 0.362;
  tblTop.castShadow = true;
  tblTop.receiveShadow = true;
  lanTblGroup.add(tblTop);
  root.add(lanTblGroup);

  // Round 35: Woven-rope & teak coastal accent lantern table beside east lanai lounge chair + low coral-stone terrace lantern plinth (clear of x=2.0 walk path & sightlines)
  {
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xbfb39d, roughness: 0.92 });
    const accentTbl = new THREE.Group();
    accentTbl.position.set(5.68, F, -8.35);
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.028, 18), mats.teakDeck);
    baseRing.position.y = 0.014;
    accentTbl.add(baseRing);
    const topDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.24, 0.030, 20), mats.teakDeck);
    topDisk.position.y = 0.44;
    topDisk.castShadow = true;
    accentTbl.add(topDisk);
    for (let r = 0; r < 14; r++) {
      const ang = (r / 14) * Math.PI * 2;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.42, 6), ropeMat);
      cord.position.set(Math.sin(ang) * 0.195, 0.225, Math.cos(ang) * 0.195);
      cord.rotation.z = Math.cos(ang) * 0.18;
      cord.rotation.x = -Math.sin(ang) * 0.18;
      accentTbl.add(cord);
    }
    // Warm slatted-bronze coastal lantern atop the woven-rope side table
    const lanCap = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.082, 0.018, 14), mats.bronzeMetal);
    lanCap.position.y = 0.464;
    accentTbl.add(lanCap);
    const lanCore = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.16, 12), mats.coveGlow);
    lanCore.position.y = 0.55;
    accentTbl.add(lanCore);
    const lanTop = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.022, 14), mats.bronzeMetal);
    lanTop.position.y = 0.64;
    accentTbl.add(lanTop);
    root.add(accentTbl);

    // Honed coral-stone & bronze low terrace lantern plinth tucked cleanly beside the charcoal planter on Lower Terrace (+20.67')
    const terPlinth = new THREE.Group();
    terPlinth.position.set(7.28, TERRACE_Y, -10.55);
    const stonePed = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.34, 0.32, 2, 0.015), mats.coralStone);
    stonePed.position.y = 0.17;
    stonePed.castShadow = true;
    stonePed.receiveShadow = true;
    terPlinth.add(stonePed);
    const terLanBase = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.092, 0.022, 14), mats.bronzeMetal);
    terLanBase.position.y = 0.351;
    terPlinth.add(terLanBase);
    const terLanGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.058, 0.19, 12), mats.coveGlow);
    terLanGlow.position.y = 0.455;
    terPlinth.add(terLanGlow);
    const terLanTop = new THREE.Mesh(new THREE.CylinderGeometry(0.080, 0.092, 0.024, 14), mats.bronzeMetal);
    terLanTop.position.y = 0.56;
    terPlinth.add(terLanTop);
    root.add(terPlinth);
  }

  // Round 18: Architectural wheel-thrown ribbed stoneware planters with sculptural White Bird-of-Paradise & Monstera
  const planterPos: [number, number, number, 'terracotta' | 'charcoal' | 'sandstone'][] = [
    [-0.85, F, -6.95, 'terracotta'],
    [6.68, TERRACE_Y, -10.55, 'charcoal'],
    [12.78, F, -9.75, 'sandstone'],
    [17.65, F, -9.75, 'terracotta'],
  ];
  for (const [px, py, pz, style] of planterPos) {
    const planter = createHeroLanaiPlanter(acc, style, 1.08);
    planter.position.set(px, py, pz);
    root.add(planter);
  }

  // Round 20: Refined Brass-Rimmed Coastal Hurricane Lanterns w/ Warm Votive Flame & Sea-Glass Tumblers on Cork Coasters
  const addCoastalLantern = (x: number, y: number, z: number, withDrinks = true) => {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.090, 0.020, 18), mats.brushedBrass);
    base.position.y = 0.010;
    base.castShadow = true;
    lg.add(base);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.006, 8, 18), mats.brushedBrass);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.022;
    lg.add(collar);
    const clearHurricaneGlass = new THREE.MeshPhysicalMaterial({
      color: 0xf6fbfa,
      transparent: true,
      opacity: 0.28,
      roughness: 0.06,
      metalness: 0.04,
      clearcoat: 1.0,
      ior: 1.5,
      depthWrite: false,
    });
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.073, 0.205, 18, 1, true), clearHurricaneGlass);
    glass.position.y = 0.125;
    lg.add(glass);
    for (let r = 0; r < 4; r++) {
      const a = (r / 4) * Math.PI * 2 + Math.PI / 4;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.208, 6), mats.brushedBrass);
      rib.position.set(Math.cos(a) * 0.076, 0.125, Math.sin(a) * 0.076);
      lg.add(rib);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.0075, 8, 18), mats.brushedBrass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.228;
    lg.add(rim);
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.030, 0.032, 0.095, 14),
      new THREE.MeshStandardMaterial({ color: 0xf7ecd4, emissive: 0xffb352, emissiveIntensity: 0.35, roughness: 0.65 })
    );
    candle.position.y = 0.068;
    lg.add(candle);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.0085, 0.028, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffaa38, emissiveIntensity: 2.6, roughness: 0.15 })
    );
    flame.position.y = 0.130;
    lg.add(flame);

    if (withDrinks) {
      const seaGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xc2e5e2,
        transparent: true,
        opacity: 0.42,
        roughness: 0.05,
        metalness: 0.05,
        clearcoat: 1.0,
        ior: 1.5,
      });
      const drinkAmberMat = new THREE.MeshStandardMaterial({
        color: 0xc98230,
        transparent: true,
        opacity: 0.80,
        roughness: 0.16,
      });
      const coasterMat = new THREE.MeshStandardMaterial({ color: 0x8f6b46, roughness: 0.94 });
      const limeMat = new THREE.MeshStandardMaterial({ color: 0x6ba640, roughness: 0.72 });
      for (const [dx, dz] of [[0.155, 0.075], [0.115, -0.11]]) {
        const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.050, 0.008, 16), coasterMat);
        coaster.position.set(dx, 0.004, dz);
        lg.add(coaster);
        const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.058, 14), drinkAmberMat);
        liquid.position.set(dx, 0.042, dz);
        lg.add(liquid);
        const tumbler = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.027, 0.098, 16), seaGlassMat);
        tumbler.position.set(dx, 0.057, dz);
        lg.add(tumbler);
        const lime = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.007, 10, 1, false, 0, Math.PI), limeMat);
        lime.position.set(dx + 0.026, 0.102, dz);
        lime.rotation.z = -0.5;
        lg.add(lime);
      }
    }
    root.add(lg);
  };
  addCoastalLantern(4.02, F + 0.38, -8.42, true);
  addCoastalLantern(7.12, F + 0.36, -13.05, true);
  addCoastalLantern(10.82, F + 0.36, -13.05, false);

  // Built-In Outdoor BBQ / Summer Kitchen Counter on East Oceanfront Lanai (x = 16.85, z = -6.75)
  const bbqGroup = new THREE.Group();
  bbqGroup.position.set(16.85, F, -6.75);
  const bbqBase = new THREE.Mesh(new RoundedBoxGeometry(2.35, 0.88, 0.74, 2, 0.015), mats.coralStone);
  bbqBase.position.y = 0.44;
  bbqBase.castShadow = true;
  bbqBase.receiveShadow = true;
  bbqGroup.add(bbqBase);
  // Horizontal Western Red Cedar cabinet doors on front (-Z) face
  for (const dx of [-0.62, 0.0, 0.62]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.03), mats.cedarTG);
    door.position.set(dx, 0.44, -0.375);
    bbqGroup.add(door);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.025), mats.stainlessSteel);
    pull.position.set(dx, 0.72, -0.395);
    bbqGroup.add(pull);
  }
  // Pair of sculpted 3-blade carved-koa Haiku coastal ceiling fans beneath Covered Main Ocean Lanai cedar T&G soffit
  // Centered in the west lounge bay (x=3.05, z=-8.8) & central dining/lanai bay (x=9.15, z=-8.8), well clear of camera sightlines
  const lanaiSoffitY = F + 3.048 + 0.37;
  const lanaiFanWest = createCeilingFan(mats, 3.05, lanaiSoffitY - 0.42, -8.8, 0.42, 0.82);
  lanaiFanWest.rotation.y = 0.4;
  root.add(lanaiFanWest);
  fans.push(lanaiFanWest);
  const lanaiFanCenter = createCeilingFan(mats, 9.15, lanaiSoffitY - 0.42, -8.8, 0.42, 0.82);
  lanaiFanCenter.rotation.y = 1.65;
  root.add(lanaiFanCenter);
  fans.push(lanaiFanCenter);

  // Round 32: Honed coastal quartzite Summer Kitchen prep countertop with crisp dark-bronze drip reveal trim
  const bbqCounter = new THREE.Mesh(new RoundedBoxGeometry(2.46, 0.058, 0.84, 2, 0.012), mats.quartzite);
  bbqCounter.position.y = 0.906;
  bbqCounter.castShadow = true;
  bbqCounter.receiveShadow = true;
  bbqGroup.add(bbqCounter);
  const bbqReveal = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.014, 0.80), mats.bronzeMetal);
  bbqReveal.position.y = 0.872;
  bbqGroup.add(bbqReveal);
  // 36" Marine-Grade Brushed Stainless BBQ Grill Hood, Thermometer Gauge, Handle Standoffs & 5-Knob Control Fascia
  const grillBase = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.14, 0.56), mats.stainlessSteel);
  grillBase.position.set(-0.35, 0.955, 0.02);
  bbqGroup.add(grillBase);
  const grillHood = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.28, 0.52, 3, 0.045), mats.stainlessSteel);
  grillHood.position.set(-0.35, 1.075, 0.04);
  grillHood.castShadow = true;
  bbqGroup.add(grillHood);
  // Recessed bronze hood seam & center analog thermometer dial
  const hoodSeam = new THREE.Mesh(new THREE.BoxGeometry(0.925, 0.010, 0.015), mats.bronzeMetal);
  hoodSeam.position.set(-0.35, 0.968, -0.222);
  bbqGroup.add(hoodSeam);
  const thermoBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.014, 14).rotateX(Math.PI / 2), mats.stainlessSteel);
  thermoBezel.position.set(-0.35, 1.11, -0.222);
  bbqGroup.add(thermoBezel);
  const thermoDial = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 12).rotateX(Math.PI / 2), acc.matteBlack);
  thermoDial.position.set(-0.35, 1.11, -0.224);
  bbqGroup.add(thermoDial);
  // Tubular stainless lid handle w/ twin standoff posts
  const grillHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.74, 10), mats.stainlessSteel);
  grillHandle.rotation.z = Math.PI / 2;
  grillHandle.position.set(-0.35, 1.02, -0.275);
  bbqGroup.add(grillHandle);
  for (const hx of [-0.30, 0.30]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.055, 8).rotateX(Math.PI / 2), mats.stainlessSteel);
    post.position.set(-0.35 + hx, 1.02, -0.245);
    bbqGroup.add(post);
  }
  // Front stainless control fascia with 5 knurled burner knobs
  const grillFascia = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.04), mats.stainlessSteel);
  grillFascia.position.set(-0.35, 0.86, -0.375);
  bbqGroup.add(grillFascia);
  for (let k = 0; k < 5; k++) {
    const kx = -0.35 - 0.30 + k * 0.15;
    const kBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.010, 12).rotateX(Math.PI / 2), mats.bronzeMetal);
    kBezel.position.set(kx, 0.86, -0.398);
    bbqGroup.add(kBezel);
    const kKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.019, 0.024, 14).rotateX(Math.PI / 2), mats.stainlessSteel);
    kKnob.position.set(kx, 0.86, -0.410);
    bbqGroup.add(kKnob);
  }
  // Heavy-gauge stainless side sear-burner grate beside main BBQ hood
  const searWell = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.016, 0.36), acc.matteBlack);
  searWell.position.set(-0.98, 0.938, 0.02);
  bbqGroup.add(searWell);
  for (let g = 0; g < 6; g++) {
    const grateBar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.33), mats.stainlessSteel);
    grateBar.position.set(-1.10 + g * 0.048, 0.950, 0.02);
    bbqGroup.add(grateBar);
  }
  // Undermount brushed-stainless bar sink + brushed-brass gooseneck prep faucet
  const prepSinkRim = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.016, 0.38, 2, 0.005), mats.stainlessSteel);
  prepSinkRim.position.set(0.66, 0.934, 0.0);
  bbqGroup.add(prepSinkRim);
  const prepSinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.010, 0.32), acc.matteBlack);
  prepSinkBasin.position.set(0.66, 0.939, 0.0);
  bbqGroup.add(prepSinkBasin);
  const prepTap = createGooseneckFaucet(mats, true);
  prepTap.position.set(0.66, 0.936, 0.24);
  prepTap.rotation.y = Math.PI;
  bbqGroup.add(prepTap);
  // Carved monkeypod wooden serving board + pair of chilled coastal tumblers
  const cutBoard = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.028, 0.28, 2, 0.008), mats.monkeypodSlab);
  cutBoard.position.set(0.22, 0.948, -0.04);
  cutBoard.castShadow = true;
  bbqGroup.add(cutBoard);
  for (const [gx, gz] of [[0.14, -0.06], [0.24, -0.10]] as [number, number][]) {
    const tumbler = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.11, 12), mats.architecturalGlass);
    tumbler.position.set(gx, 1.016, gz);
    bbqGroup.add(tumbler);
  }
  // Coastal terracotta herb planter with fresh rosemary/basil foliage on east prep end
  const herbPot = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.082, 0.15, 14), acc.ceramicTerracotta);
  herbPot.position.set(1.04, 1.01, 0.12);
  herbPot.castShadow = true;
  bbqGroup.add(herbPot);
  const herbMat = new THREE.MeshStandardMaterial({ color: 0x3b6e32, roughness: 0.78 });
  for (let h = 0; h < 7; h++) {
    const ha = (h / 7) * Math.PI * 2;
    const sprig = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), herbMat);
    sprig.scale.set(0.9, 1.35, 0.9);
    sprig.position.set(1.04 + Math.cos(ha) * 0.048, 1.11 + (h % 2) * 0.022, 0.12 + Math.sin(ha) * 0.048);
    bbqGroup.add(sprig);
  }
  root.add(bbqGroup);

  // Round 31: Teak & Brushed-Bronze Velzyland Outdoor Beach-Return Rinse Shower beside Beach Stair top landing (x = 19.65, z = -14.85)
  const shwGroup = new THREE.Group();
  shwGroup.position.set(19.65, F, -14.85);
  // River-pebble basalt drain pad + slatted honey-teak duckboard mat cleanly seated above drain pad (zero z-fighting)
  const drainPad = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.036, 1.02, 2, 0.012), mats.basaltRock);
  drainPad.position.y = 0.018;
  drainPad.receiveShadow = true;
  shwGroup.add(drainPad);
  for (const bz of [-0.32, 0.0, 0.32]) {
    const batten = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.014, 0.042), mats.bronzeMetal);
    batten.position.set(0, 0.043, bz);
    shwGroup.add(batten);
  }
  for (let s = 0; s < 8; s++) {
    const duckSlat = new THREE.Mesh(new RoundedBoxGeometry(0.088, 0.020, 0.86, 2, 0.005), mats.teakDeck);
    duckSlat.position.set(-0.365 + s * 0.104, 0.060, 0);
    duckSlat.castShadow = true;
    duckSlat.receiveShadow = true;
    shwGroup.add(duckSlat);
  }
  // Vertical cedar/teak privacy screen slats on east edge with recessed soap niche & bronze towel hook
  for (let i = 0; i < 7; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.052, 2.22, 0.115), mats.teakDeck);
    slat.position.set(0.45, 1.11, -0.40 + i * 0.135);
    slat.castShadow = true;
    slat.receiveShadow = true;
    shwGroup.add(slat);
  }
  const soapShelf = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.026, 0.32, 2, 0.006), mats.teakDeck);
  soapShelf.position.set(0.36, 1.24, -0.26);
  shwGroup.add(soapShelf);
  const soapBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.14, 12), acc.ceramicIvory);
  soapBottle.position.set(0.36, 1.32, -0.28);
  shwGroup.add(soapBottle);
  // Draped coastal-linen beach towel on brushed-bronze hook
  const towelHook = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.07, 8).rotateZ(Math.PI / 2), mats.bronzeMetal);
  towelHook.position.set(0.39, 1.56, 0.34);
  shwGroup.add(towelHook);
  const beachTowel = new THREE.Mesh(new RoundedBoxGeometry(0.045, 0.68, 0.24, 3, 0.016), acc.towelCream);
  beachTowel.position.set(0.36, 1.22, 0.34);
  beachTowel.castShadow = true;
  shwGroup.add(beachTowel);
  // Brushed-bronze rainfall shower riser, overhead curved arm, wide rainfall head, thermostatic valve & lower foot-rinse spigot
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.18, 12), mats.bronzeMetal);
  riser.position.set(0.36, 1.09, 0.0);
  shwGroup.add(riser);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 12), mats.bronzeMetal);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.15, 2.14, 0.0);
  shwGroup.add(arm);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.024, 20), mats.bronzeMetal);
  head.position.set(-0.04, 2.09, 0.0);
  shwGroup.add(head);
  const headRim = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.006, 20), mats.brushedBrass);
  headRim.position.set(-0.04, 2.075, 0.0);
  shwGroup.add(headRim);
  const mixer = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 14), mats.bronzeMetal);
  mixer.rotation.z = Math.PI / 2;
  mixer.position.set(0.33, 1.12, 0.0);
  shwGroup.add(mixer);
  const mixerLever = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.016), mats.brushedBrass);
  mixerLever.position.set(0.30, 1.15, 0.0);
  shwGroup.add(mixerLever);
  const footSpigot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 10).rotateZ(Math.PI / 2), mats.bronzeMetal);
  footSpigot.position.set(0.29, 0.46, 0.0);
  shwGroup.add(footSpigot);
  root.add(shwGroup);

  // =========================================================================
  // 11. GROUND LEVEL (y = 0.0) — VELZYLAND SURFBOARD & COASTAL SHOWER ALCOVE (A002)
  //     Sheltered seaward coral-stone breezeway wall under Guest Wing (x = -8.0, z = -0.34, clear of all walk paths)
  // =========================================================================
  const surfAlcove = new THREE.Group();
  surfAlcove.position.set(-8.0, 0.0, -0.34);

  // Horizontal teak 3-board wall rack brackets
  for (const rx of [-0.78, 0.78]) {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.56, 0.05), mats.teakDeck);
    vBar.position.set(rx, 1.62, 0.04);
    vBar.castShadow = true;
    surfAlcove.add(vBar);
    for (const ry of [1.06, 1.56, 2.06]) {
      const peg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.34), mats.teakDeck);
      peg.position.set(rx, ry, -0.14);
      peg.castShadow = true;
      surfAlcove.add(peg);
    }
  }
  // 3 Sculpted Horizontal North Shore Surfboards (9'0" balsa-stringer longboard, 7'2" redwood mid-length, 6'4" teal shortboard)
  const wallBoards: [number, number, number, number][] = [
    [2.12, 2.74, 0xf3d478, 0x4b2f19], // Classic golden honey single-fin longboard
    [1.62, 2.22, 0xd89f68, 0x623118], // Shaped redwood/cedar stringer North Shore mid-length gun
    [1.12, 1.94, 0xf5f9fa, 0x1b8a99], // Crisp white + North Shore turquoise epoxy shortboard
  ];
  for (const [by, bLen, hexMain, hexStripe] of wallBoards) {
    const bg = new THREE.Group();
    bg.position.set(0, by, -0.16);
    const bGeo = new THREE.SphereGeometry(0.24, 16, 16);
    bGeo.scale(bLen / 0.48, 1.0, 0.16);
    const bMat = new THREE.MeshPhysicalMaterial({
      color: hexMain,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    });
    const bMesh = new THREE.Mesh(bGeo, bMat);
    bMesh.castShadow = true;
    bg.add(bMesh);
    const bStripe = new THREE.Mesh(
      new THREE.BoxGeometry(bLen * 0.86, 0.040, 0.088),
      new THREE.MeshStandardMaterial({ color: hexStripe, roughness: 0.28 })
    );
    bg.add(bStripe);
    const bFin = new THREE.Mesh(
      new THREE.ConeGeometry(0.072, 0.18, 4),
      new THREE.MeshStandardMaterial({ color: hexStripe, roughness: 0.32 })
    );
    bFin.position.set(bLen * 0.34, 0, -0.10);
    bFin.rotation.x = -Math.PI * 0.45;
    bg.add(bFin);
    surfAlcove.add(bg);
  }
  // Honed coral-stone & slatted teak changing bench beneath the surfboard rack
  const alcBenchTop = new THREE.Mesh(new RoundedBoxGeometry(1.95, 0.075, 0.48, 2, 0.015), mats.teakDeck);
  alcBenchTop.position.set(0, 0.45, -0.32);
  alcBenchTop.castShadow = true;
  alcBenchTop.receiveShadow = true;
  surfAlcove.add(alcBenchTop);
  for (const bx of [-0.76, 0.76]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.42), mats.coralStone);
    leg.position.set(bx, 0.21, -0.32);
    leg.castShadow = true;
    surfAlcove.add(leg);
  }
  // Woven lauhala beach basket with rolled linen beach towels beside bench
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.16, 0.36, 14), mats.seagrassRug);
  basket.position.set(1.24, 0.18, -0.32);
  basket.castShadow = true;
  surfAlcove.add(basket);
  for (const [tx, col] of [[-0.06, 0x2c8c9e], [0.06, 0xf2ede0]] as [number, number][]) {
    const towel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.88 })
    );
    towel.position.set(1.24 + tx, 0.38, -0.32);
    towel.rotation.z = tx * 1.4;
    surfAlcove.add(towel);
  }

  // Round 31: Ground-level coastal rinse shower & slatted teak duckboard mat tucked beside surfboard alcove (x = +2.15 local -> world x = -5.85, z = -0.34)
  const gShw = new THREE.Group();
  gShw.position.set(2.15, 0.0, -0.02);
  for (const bx of [-0.36, 0.0, 0.36]) {
    const batten = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.66), mats.bronzeMetal);
    batten.position.set(bx, 0.008, -0.44);
    gShw.add(batten);
  }
  for (let s = 0; s < 7; s++) {
    const slat = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.018, 0.082, 2, 0.005), mats.teakDeck);
    slat.position.set(0, 0.024, -0.14 - s * 0.098);
    slat.castShadow = true;
    slat.receiveShadow = true;
    gShw.add(slat);
  }
  // Wall-mounted brushed-bronze rainfall riser, overhead arm, wide head & thermostatic valve
  const gRiser = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.08, 12), mats.bronzeMetal);
  gRiser.position.set(0, 1.12, -0.04);
  gShw.add(gRiser);
  const gArm = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.38, 12), mats.bronzeMetal);
  gArm.rotation.x = Math.PI / 2;
  gArm.position.set(0, 2.14, -0.22);
  gShw.add(gArm);
  const gHead = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.022, 18), mats.bronzeMetal);
  gHead.position.set(0, 2.10, -0.40);
  gShw.add(gHead);
  const gValve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.032, 14).rotateX(Math.PI / 2), mats.bronzeMetal);
  gValve.position.set(0, 1.14, -0.06);
  gShw.add(gValve);
  const gFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.12, 10).rotateX(Math.PI / 2), mats.bronzeMetal);
  gFoot.position.set(0, 0.44, -0.10);
  gShw.add(gFoot);
  surfAlcove.add(gShw);
  root.add(surfAlcove);

  scene.add(root);

  function update(elapsed: number) {
    for (const fan of fans) {
      fan.rotation.y = elapsed * 0.9;
    }
  }

  return { update };
}
