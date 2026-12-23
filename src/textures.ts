import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise2D(seed: number, grid = 32) {
  const rand = mulberry32(seed);
  const vals = new Float32Array(grid * grid);
  for (let i = 0; i < vals.length; i++) vals[i] = rand();
  return (x: number, y: number) => {
    const gx = ((x % grid) + grid) % grid;
    const gy = ((y % grid) + grid) % grid;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = (x0 + 1) % grid;
    const y1 = (y0 + 1) % grid;
    const sx = gx - x0;
    const sy = gy - y0;
    const u = sx * sx * (3 - 2 * sx);
    const v = sy * sy * (3 - 2 * sy);
    const a = vals[y0 * grid + x0];
    const b = vals[y0 * grid + x1];
    const c = vals[y1 * grid + x0];
    const d = vals[y1 * grid + x1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
}

function fbm(noise: (x: number, y: number) => number, x: number, y: number, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq, y * freq);
    freq *= 2;
    amp *= 0.5;
  }
  return sum;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

interface PBRMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

let activeRenderer: THREE.WebGLRenderer | null = null;

export function releaseCanvasBacking(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

export function uploadAndReleaseCanvasTexture<T extends THREE.Texture>(
  tex: T,
  renderer?: THREE.WebGLRenderer | null
): T {
  const r = renderer ?? activeRenderer;
  if (!r) return tex;
  const img = tex.image as unknown;
  if (img && typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
    if (img.width > 0 && img.height > 0) {
      r.initTexture(tex);
      releaseCanvasBacking(img);
    }
  }
  return tex;
}

const MAT_TEX_KEYS = [
  'map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap',
  'alphaMap', 'aoMap', 'emissiveMap', 'specularMap', 'clearcoatMap',
  'clearcoatRoughnessMap', 'clearcoatNormalMap', 'sheenColorMap',
  'sheenRoughnessMap', 'transmissionMap', 'thicknessMap',
] as const;

export function releaseAllCanvasTextures(root: THREE.Object3D, renderer: THREE.WebGLRenderer): void {
  const visited = new Set<THREE.Texture>();
  const releaseMat = (m: THREE.Material) => {
    const rec = m as unknown as Record<string, unknown>;
    for (const k of MAT_TEX_KEYS) {
      const t = rec[k];
      if (t instanceof THREE.Texture && !visited.has(t)) {
        visited.add(t);
        uploadAndReleaseCanvasTexture(t, renderer);
      }
    }
  };
  root.traverse((obj) => {
    const m = (obj as { material?: THREE.Material | THREE.Material[] }).material;
    if (!m) return;
    if (Array.isArray(m)) {
      for (const item of m) if (item) releaseMat(item);
    } else {
      releaseMat(m);
    }
  });
}

function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.2): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  releaseCanvasBacking(heightCanvas);

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const outCtx = out.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number) => {
    const wx = (x + w) % w;
    const wy = (y + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return out;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isSRGB: boolean,
  repeatX = 1,
  repeatY = 1,
  wrapMode: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapMode;
  tex.wrapT = wrapMode;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return uploadAndReleaseCanvasTexture(tex);
}

function makeCanvas(size = 1024): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

// 1. Honey-Teak Lanai Decking (1024x1024) — crisp chamfered seams, heartwood cathedral grain, satin oil sheen
function createTeakDeckPBR(aniso: number, repeatX: number, repeatY: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(101);
  const n1 = makeNoise2D(102, 32);
  const n2 = makeNoise2D(103, 64);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const planks = 12;
  const pw = S / planks;

  const plankTone = new Float32Array(planks);
  const plankWarm = new Float32Array(planks);
  const plankOffset = new Float32Array(planks);
  const plankButt = new Int32Array(planks);
  const plankButt2 = new Int32Array(planks);
  const plankRough = new Float32Array(planks);
  for (let i = 0; i < planks; i++) {
    plankTone[i] = (rand() - 0.5) * 28;
    plankWarm[i] = (rand() - 0.5) * 14;
    plankOffset[i] = rand() * 40;
    plankButt[i] = Math.floor(((i * 197 + 90) % (S - 180)) + 90);
    plankButt2[i] = (plankButt[i] + Math.floor(S * 0.48 + (rand() - 0.5) * 70)) % S;
    plankRough[i] = 102 + (rand() - 0.5) * 26;
  }

  for (let y = 0; y < S; y++) {
    const pIdx = Math.min(planks - 1, Math.floor(y / pw));
    const localY = y - pIdx * pw;
    const distEdgeY = Math.min(localY, pw - localY);
    const tone = plankTone[pIdx];
    const warm = plankWarm[pIdx];
    const off = plankOffset[pIdx];
    const buttX = plankButt[pIdx];
    const buttX2 = plankButt2[pIdx];
    const baseR = plankRough[pIdx];
    const plugY1 = pw * 0.24;
    const plugY2 = pw * 0.76;

    for (let x = 0; x < S; x++) {
      const dB1 = Math.min(Math.abs(x - buttX), S - Math.abs(x - buttX));
      const dB2 = Math.min(Math.abs(x - buttX2), S - Math.abs(x - buttX2));
      const distButt = Math.min(dB1, dB2);
      const isSeam = distEdgeY < 2.6 || distButt < 2.0;
      const bevelY = distEdgeY < 6.0 ? (distEdgeY - 2.6) / 3.4 : 1.0;
      const bevelX = distButt < 5.5 ? (distButt - 2.0) / 3.5 : 1.0;
      const bevel = Math.max(0, Math.min(1, Math.min(bevelY, bevelX)));

      const idx = (y * S + x) * 4;
      if (isSeam) {
        aImg.data[idx] = 36;
        aImg.data[idx + 1] = 22;
        aImg.data[idx + 2] = 12;
        aImg.data[idx + 3] = 255;
        hImg.data[idx] = 18;
        hImg.data[idx + 1] = 18;
        hImg.data[idx + 2] = 18;
        hImg.data[idx + 3] = 255;
        rImg.data[idx] = 228;
        rImg.data[idx + 1] = 228;
        rImg.data[idx + 2] = 228;
        rImg.data[idx + 3] = 255;
        continue;
      }

      const u = x / S;
      const v = localY / pw;
      const warp = fbm(n1, u * 4.5 + off, v * 2.2 + pIdx * 1.7, 3);
      const ring = Math.sin((v * 8.5 + warp * 4.6) * Math.PI * 2) * 0.5 + 0.5;
      const fine = n2(u * 60 + off, v * 22 + pIdx * 3.1);
      const pore = n2(u * 110 + off, v * 6.0);
      const mineral = Math.pow(Math.max(0, 1 - Math.abs(ring - 0.18) * 9.0), 2.5);

      // Subtle end-grain darkening near plank butt-joints + paired inset teak-bung / marine screw-plug micro-detail
      const endGrainAO = distButt < 14 ? 0.90 + 0.10 * ((distButt - 2.0) / 12.0) : 1.0;
      const nearestPlugX = dB1 <= dB2 ? (x >= buttX ? buttX + 14 : buttX - 14) : (x >= buttX2 ? buttX2 + 14 : buttX2 - 14);
      const pdx = x - nearestPlugX;
      const pdy = Math.min(Math.abs(localY - plugY1), Math.abs(localY - plugY2));
      const plugDist = Math.hypot(pdx, pdy);
      const isPlugRing = plugDist >= 2.2 && plugDist <= 3.5;
      const isPlugCore = plugDist < 2.2;

      const grainShade = (ring - 0.5) * 28 + (fine - 0.5) * 14 - mineral * 26;
      const edgeAO = (0.78 + 0.22 * bevel) * endGrainAO;

      let r = (164 + tone + warm * 0.5 + grainShade) * edgeAO;
      let g = (106 + tone * 0.72 + warm * 0.2 + grainShade * 0.72) * edgeAO;
      let b = (54 + tone * 0.42 - warm * 0.2 + grainShade * 0.44) * edgeAO;
      if (isPlugRing) {
        r *= 0.52;
        g *= 0.50;
        b *= 0.48;
      } else if (isPlugCore) {
        r = r * 0.84 + 8;
        g = g * 0.82 + 4;
        b = b * 0.80 + 2;
      }

      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
      aImg.data[idx + 3] = 255;

      const plugH = isPlugRing ? -36 : isPlugCore ? -8 : 0;
      const hv = 148 + bevel * 66 + (ring - 0.5) * 18 + (pore - 0.5) * 14 + plugH;
      const hc = clamp255(hv);
      hImg.data[idx] = hc;
      hImg.data[idx + 1] = hc;
      hImg.data[idx + 2] = hc;
      hImg.data[idx + 3] = 255;

      // Subtle satin teak-oil sheen on raised heartwood, rougher in pores, bung rings & chamfered edges
      const rv = baseR + (1 - ring) * 26 + (1 - bevel) * 44 + (pore < 0.25 ? 24 : 0) + (isPlugRing ? 48 : isPlugCore ? -10 : 0);
      const rc = clamp255(rv);
      rImg.data[idx] = rc;
      rImg.data[idx + 1] = rc;
      rImg.data[idx + 2] = rc;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 3.1), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 2. Interior Wide-Plank Walnut / Satin Teak Flooring (1024x1024)
function createInteriorWoodPBR(aniso: number, repeatX: number, repeatY: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(202);
  const n = makeNoise2D(203, 32);

  const planks = 8;
  const pw = S / planks;

  aCtx.fillStyle = '#2a1b10';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#505050';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#909090';
  rCtx.fillRect(0, 0, S, S);

  for (let i = 0; i < planks; i++) {
    const y0 = i * pw;
    const tone = (rand() - 0.5) * 26;
    const r = Math.min(255, Math.max(0, 96 + tone));
    const g = Math.min(255, Math.max(0, 60 + tone * 0.7));
    const b = Math.min(255, Math.max(0, 32 + tone * 0.48));

    aCtx.fillStyle = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    aCtx.fillRect(0, y0 + 2, S, pw - 4);
    hCtx.fillStyle = '#d4d4d4';
    hCtx.fillRect(0, y0 + 2, S, pw - 4);

    for (let s = 0; s < 65; s++) {
      const sy = y0 + 3 + rand() * (pw - 6);
      aCtx.strokeStyle =
        rand() > 0.42
          ? 'rgba(48, 26, 12, ' + (0.11 + rand() * 0.16) + ')'
          : 'rgba(196, 145, 92, ' + (0.08 + rand() * 0.11) + ')';
      aCtx.lineWidth = 1.1 + rand() * 2.6;
      aCtx.beginPath();
      aCtx.moveTo(0, sy);
      for (let x = 0; x <= S; x += 64) {
        const wv = (n(x * 0.012 + i * 5, sy * 0.035) - 0.5) * 8;
        aCtx.lineTo(x, sy + wv);
      }
      aCtx.stroke();
    }

    const rVal = Math.round(78 + (rand() - 0.5) * 24);
    rCtx.fillStyle = 'rgb(' + rVal + ',' + rVal + ',' + rVal + ')';
    rCtx.fillRect(0, y0 + 2, S, pw - 4);

    const bx = Math.floor(rand() * (S - 140) + 70);
    aCtx.fillStyle = 'rgba(28,16,8,0.65)';
    aCtx.fillRect(bx, y0 + 2, 2, pw - 4);
    hCtx.fillStyle = '#404040';
    hCtx.fillRect(bx, y0 + 2, 2, pw - 4);
  }

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.9), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}


// 2a. Permit A019 Wide-Plank Hawaiian Engineered Hardwood Floor (Living 22, Dining 12, Kitchen 18)
// World-scaled 1.60 m tile (8 wide planks = 20 cm / 8" architectural planks), rich warm honey-walnut/koa grain, satin-matte finish
function createWidePlankHardwoodPBR(aniso: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(2219);
  const n = makeNoise2D(2221, 36);
  const nFine = makeNoise2D(2223, 96);

  const planks = 8;
  const pw = S / planks;

  // Deep warm walnut micro-bevel seam groove background
  aCtx.fillStyle = '#472c18';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#484848';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#b8b8b8';
  rCtx.fillRect(0, 0, S, S);

  // Curated Hawaiian honey-walnut / warm koa-oak engineered plank palette
  const plankPalette: [number, number, number][] = [
    [168, 118, 72], // warm honey koa
    [156, 106, 63], // golden Hawaiian walnut
    [176, 128, 82], // sunlit amber oak
    [146, 98, 58],  // rich toasted teak-walnut
    [164, 114, 68], // classic natural honey
    [172, 123, 76], // warm caramel heartwood
  ];

  for (let i = 0; i < planks; i++) {
    const y0 = i * pw;
    const [pr, pg, pb] = plankPalette[Math.floor(rand() * plankPalette.length)];
    const tone = (rand() - 0.5) * 16;
    const r = clamp255(pr + tone);
    const g = clamp255(pg + tone * 0.78);
    const b = clamp255(pb + tone * 0.55);

    // Subtle lengthwise tonal gradient along each engineered board
    const bGrad = aCtx.createLinearGradient(0, y0, S, y0 + pw);
    bGrad.addColorStop(0, 'rgb(' + clamp255(r + 6) + ',' + clamp255(g + 5) + ',' + clamp255(b + 3) + ')');
    bGrad.addColorStop(0.5, 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')');
    bGrad.addColorStop(1, 'rgb(' + clamp255(r - 7) + ',' + clamp255(g - 5) + ',' + clamp255(b - 4) + ')');
    aCtx.fillStyle = bGrad;
    aCtx.fillRect(0, y0 + 2, S, pw - 4);

    // Raised beveled plank face in height map
    hCtx.fillStyle = '#dcdcdc';
    hCtx.fillRect(0, y0 + 2, S, pw - 4);
    hCtx.fillStyle = '#9a9a9a';
    hCtx.fillRect(0, y0 + 2, S, 2);
    hCtx.fillRect(0, y0 + pw - 4, S, 2);

    // Satin-matte engineered hardwood sheen (roughness 0.42..0.58 => 107..148)
    const rBase = Math.round(118 + (rand() - 0.5) * 24);
    rCtx.fillStyle = 'rgb(' + rBase + ',' + rBase + ',' + rBase + ')';
    rCtx.fillRect(0, y0 + 2, S, pw - 4);

    // Organic cathedral & linear Hawaiian hardwood grain streaks
    aCtx.save();
    aCtx.beginPath();
    aCtx.rect(0, y0 + 2, S, pw - 4);
    aCtx.clip();
    for (let s = 0; s < 78; s++) {
      const sy = y0 + 3 + rand() * (pw - 6);
      const isDark = rand() > 0.38;
      aCtx.strokeStyle = isDark
        ? 'rgba(72, 42, 20, ' + (0.08 + rand() * 0.14) + ')'
        : 'rgba(218, 174, 122, ' + (0.07 + rand() * 0.11) + ')';
      aCtx.lineWidth = 0.8 + rand() * 2.2;
      aCtx.beginPath();
      aCtx.moveTo(0, sy);
      for (let x = 0; x <= S; x += 48) {
        const wave = (n(x * 0.009 + i * 3.7, sy * 0.028) - 0.5) * 9.5;
        const micro = (nFine(x * 0.03 + i, sy * 0.06) - 0.5) * 2.4;
        aCtx.lineTo(x, sy + wave + micro);
      }
      aCtx.stroke();
    }
    // Subtle warm edge-bevel shading along plank joint
    const edgeTop = aCtx.createLinearGradient(0, y0 + 2, 0, y0 + 10);
    edgeTop.addColorStop(0, 'rgba(54, 30, 14, 0.24)');
    edgeTop.addColorStop(1, 'rgba(54, 30, 14, 0.0)');
    aCtx.fillStyle = edgeTop;
    aCtx.fillRect(0, y0 + 2, S, 8);
    aCtx.restore();

    // Staggered plank end butt-joint (with subtle tonal step on one side)
    const bx = Math.floor(((i * 317 + 160) % (S - 180)) + 90);
    aCtx.fillStyle = 'rgba(52, 30, 14, 0.58)';
    aCtx.fillRect(bx, y0 + 2, 2, pw - 4);
    hCtx.fillStyle = '#555555';
    hCtx.fillRect(bx, y0 + 2, 2, pw - 4);
  }

  return {
    map: finalizeTexture(albedo, aniso, true, 1, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.35), aniso, false, 1, 1),
    roughnessMap: finalizeTexture(rough, aniso, false, 1, 1),
  };
}

// 2b. Warm Honey-Oak / Natural Driftwood Stair Tread Timber (Levy_Stairs_View1–3 & Levy_view2_c3-3)
function createStairWoodPBR(aniso: number, repeatX = 1.6, repeatY = 1.2): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(251);
  const n = makeNoise2D(252, 32);

  const planks = 6;
  const pw = S / planks;

  aCtx.fillStyle = '#5e4429';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#606060';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#969696';
  rCtx.fillRect(0, 0, S, S);

  for (let i = 0; i < planks; i++) {
    const y0 = i * pw;
    const tone = (rand() - 0.5) * 22;
    const r = clamp255(184 + tone);
    const g = clamp255(146 + tone * 0.8);
    const b = clamp255(102 + tone * 0.62);

    aCtx.fillStyle = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    aCtx.fillRect(0, y0 + 1, S, pw - 2);
    hCtx.fillStyle = '#d8d8d8';
    hCtx.fillRect(0, y0 + 1, S, pw - 2);

    for (let s = 0; s < 85; s++) {
      const sy = y0 + 2 + rand() * (pw - 4);
      aCtx.strokeStyle =
        rand() > 0.45
          ? 'rgba(116, 82, 46, ' + (0.12 + rand() * 0.16) + ')'
          : 'rgba(222, 192, 148, ' + (0.10 + rand() * 0.13) + ')';
      aCtx.lineWidth = 1.0 + rand() * 2.4;
      aCtx.beginPath();
      aCtx.moveTo(0, sy);
      for (let x = 0; x <= S; x += 64) {
        const wv = (n(x * 0.011 + i * 4.3, sy * 0.032) - 0.5) * 7.5;
        aCtx.lineTo(x, sy + wv);
      }
      aCtx.stroke();
    }

    const rVal = Math.round(96 + (rand() - 0.5) * 20);
    rCtx.fillStyle = 'rgb(' + rVal + ',' + rVal + ',' + rVal + ')';
    rCtx.fillRect(0, y0 + 1, S, pw - 2);
  }

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.8), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 3. Curly Hawaiian Koa (Rich Chatoyant Tiger-Stripe Curl & Warm Amber-Mahogany Depth, 1024x1024)
function createCurlyKoaPBR(aniso: number, repeatX = 2, repeatY = 1.5): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);
  const n1 = makeNoise2D(301, 32);
  const n2 = makeNoise2D(302, 64);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const panel = Math.floor(x / 256);
      // Bookmatched veneer symmetry across alternating 256px panels
      const localU = (x % 256) / 256;
      const bmU = panel % 2 === 0 ? localU : 1 - localU;
      const u = bmU * 0.25 + (panel >> 1) * 0.5;

      const grain = fbm(n1, u * 34, v * 5.0, 4);
      const streak = n2(u * 90, v * 9.0);
      const warp = fbm(n2, u * 7.5, v * 6.5, 3) * 0.52;

      // Dual-frequency Hawaiian koa tiger-stripe chatoyancy
      const curlA = Math.sin((v * 46 + warp * 9.5 + u * 2.2) * Math.PI * 2) * 0.5 + 0.5;
      const curlB = Math.sin((v * 92 + warp * 15.0 - u * 1.4) * Math.PI * 2) * 0.5 + 0.5;
      const chatoyancy = Math.pow(curlA, 1.5) * 0.72 + Math.pow(curlB, 2.2) * 0.28;

      const distSeam = Math.min(x % 256, 256 - (x % 256));
      const seam = distSeam < 2 ? 0.34 : distSeam < 4 ? 0.76 : 1.0;

      // Deep reddish-mahogany heartwood valleys -> glowing amber-gold chatoyant ribbons
      const r = (66 + grain * 48 + chatoyancy * 96 + (streak - 0.5) * 18) * seam;
      const g = (24 + grain * 24 + chatoyancy * 58 + (streak - 0.5) * 10) * seam;
      const b = (9 + grain * 10 + chatoyancy * 21 + (streak - 0.5) * 5) * seam;

      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
      aImg.data[idx + 3] = 255;

      const hv = clamp255((118 + grain * 42 + chatoyancy * 58 + (streak - 0.5) * 16) * seam);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      // Silky low-roughness curl highlights vs slightly more matte dark grain valleys
      const rv = clamp255(48 + (1 - chatoyancy) * 76 + (1 - seam) * 85);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.75), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 4. Hawaiian Coral Limestone (Deepened Fossil-Coral Cavities, Honed Ashlar Bevels & Mortar Contrast, 1024x1024)
function createCoralStonePBR(aniso: number, repeatX = 2, repeatY = 2): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(404);
  const n1 = makeNoise2D(405, 32);
  const n2 = makeNoise2D(406, 64);
  const n3 = makeNoise2D(407, 64);
  const n4 = makeNoise2D(408, 128);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const rows = 4;
  const cols = 2;
  const rh = S / rows;
  const cw = S / cols;

  const blockTint: number[] = [];
  const blockWarm: number[] = [];
  const blockVeinPhase: number[] = [];
  for (let i = 0; i < rows * cols; i++) {
    blockTint.push((rand() - 0.5) * 26);
    blockWarm.push((rand() - 0.5) * 12);
    blockVeinPhase.push(rand() * 16);
  }

  for (let y = 0; y < S; y++) {
    const row = Math.floor(y / rh);
    const localY = y - row * rh;
    const edgeY = Math.min(localY, rh - localY);
    for (let x = 0; x < S; x++) {
      const shiftX = (x + (row % 2) * (cw * 0.5)) % S;
      const col = Math.floor(shiftX / cw);
      const localX = shiftX - col * cw;
      const edgeX = Math.min(localX, cw - localX);

      const minEdge = Math.min(edgeX, edgeY);
      const isJoint = minEdge < 3.5;
      const isBevelEdge = minEdge >= 3.5 && minEdge < 8.5;
      const chamfer = minEdge < 8.5 ? Math.max(0, (minEdge - 3.5) / 5.0) : 1.0;

      const bIdx = row * cols + col;
      const tint = blockTint[bIdx];
      const warm = blockWarm[bIdx];
      const bPhase = blockVeinPhase[bIdx];
      const u = x / S;
      const v = y / S;

      // Sedimentary Hawaiian coral-reef bedding + multi-scale fossilized pore clusters
      const bed = fbm(n1, u * 8.5 + bPhase * 0.12, v * 14.5, 4);
      const fossilCluster = fbm(n1, u * 16.0 + 4.3 + bPhase * 0.25, v * 15.0 + 2.1, 3);
      const poreMacro = fbm(n2, u * 34.0 + bed * 0.7, v * 28.0, 3);
      const poreMicro = n3(u * 96.0 + bed * 1.6, v * 84.0);
      const oolite = n4(u * 148.0, v * 148.0);

      // Authentic organic coral-head cavities & fine fossil vesicles
      const deepPit = poreMacro < 0.33 && fossilCluster > 0.32 ? (0.33 - poreMacro) * 3.15 : 0;
      const microPit = poreMicro < 0.26 && fossilCluster > 0.28 ? (0.26 - poreMicro) * 2.45 : 0;
      const finePore = oolite < 0.16 ? (0.16 - oolite) * 1.6 : 0;
      const pit = Math.min(1.0, deepPit + microPit + finePore);

      // Subtle warm ivory edge highlight along honed ashlar arris
      const arrisBoost = isBevelEdge ? Math.sin(chamfer * Math.PI) * 5.5 : 0;

      let r = 213 + tint + warm * 0.55 + (bed - 0.5) * 36 + arrisBoost - pit * 86;
      let g = 195 + tint * 0.92 + warm * 0.28 + (bed - 0.5) * 32 + arrisBoost * 0.95 - pit * 80;
      let b = 165 + tint * 0.82 - warm * 0.18 + (bed - 0.5) * 28 + arrisBoost * 0.85 - pit * 70;
      let hv = 194 + chamfer * 32 + (bed - 0.5) * 26 - pit * 158;
      let rv = 144 + pit * 102 + (1 - bed) * 30 + (1 - chamfer) * 42;

      if (isJoint) {
        // Deeper shadowed recessed ashlar mortar joint
        const jointCenter = 1.0 - minEdge / 3.5;
        const darken = 0.62 - jointCenter * 0.12;
        r *= darken;
        g *= darken * 0.99;
        b *= darken * 0.97;
        hv = 26 - jointCenter * 14;
        rv = 244;
      }

      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
      aImg.data[idx + 3] = 255;

      const hClamped = clamp255(hv);
      hImg.data[idx] = hClamped;
      hImg.data[idx + 1] = hClamped;
      hImg.data[idx + 2] = hClamped;
      hImg.data[idx + 3] = 255;

      const rClamped = clamp255(rv);
      rImg.data[idx] = rClamped;
      rImg.data[idx + 1] = rClamped;
      rImg.data[idx + 2] = rClamped;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 3.6), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 5. Board-Formed Architectural Concrete (Cedar Form-Board Grain Imprint, Crisp Lift Joints & Tie-Rod Cones, 1024x1024)
function createConcretePBR(aniso: number, repeatX = 1, repeatY = 2): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(504);
  const n1 = makeNoise2D(505, 32);
  const n2 = makeNoise2D(506, 64);
  const n3 = makeNoise2D(507, 128);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const bands = 10;
  const bh = S / bands;
  const bandShift = new Float32Array(bands);
  const bandPhase = new Float32Array(bands);
  const bandHeightOffset = new Float32Array(bands);
  const bandGrainFreq = new Float32Array(bands);
  for (let i = 0; i < bands; i++) {
    bandShift[i] = (rand() - 0.5) * 28;
    bandPhase[i] = rand() * 32;
    bandHeightOffset[i] = (rand() - 0.5) * 32;
    bandGrainFreq[i] = 15.0 + rand() * 11.0;
  }

  for (let y = 0; y < S; y++) {
    const bIdx = Math.min(bands - 1, Math.floor(y / bh));
    const localY = y - bIdx * bh;
    const isPourLift = (bIdx === 0 || bIdx === 5) && localY < 5.0;
    const isLiftShadow = (bIdx === 0 || bIdx === 5) && localY >= 5.0 && localY < 11.0;
    const isSeam = localY < 3.4;
    const isFin = localY >= 3.4 && localY < 6.6;
    const bShift = bandShift[bIdx];
    const bPhase = bandPhase[bIdx];
    const bHOff = bandHeightOffset[bIdx];
    const bFreq = bandGrainFreq[bIdx];

    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      // Subtle aggregate tonal mottling & hydration clouds
      const mottle = fbm(n1, u * 9.5, v * 9.5, 4);
      const hydration = fbm(n1, u * 3.8 + 5.2, v * 5.2 + 1.7, 3);

      // Authentic horizontal cedar form-board wood-grain imprint (ring lines + cathedral waves)
      const localV = localY / bh;
      const ringWarp = fbm(n2, u * 3.2 + bPhase, localV * 2.5, 3) * 1.45;
      const grainRings = Math.sin((localV * bFreq + ringWarp * 6.0) * Math.PI) * 0.5 + 0.5;
      const fineFiber = fbm(n2, u * 12.0 + bPhase, localV * 26.0, 3);
      const woodGrain = grainRings * 0.55 + fineFiber * 0.45;

      // Micro sand-aggregate & cast air bugholes
      const aggregate = n3(u * 118, v * 118);
      const bughole = aggregate < 0.065 ? (0.065 - aggregate) * 8.5 : 0;

      let base =
        176 +
        bShift +
        (mottle - 0.5) * 32 +
        (hydration - 0.5) * 20 +
        (woodGrain - 0.5) * 38 -
        bughole * 56;
      let hv =
        170 +
        bHOff +
        (woodGrain - 0.5) * 78 +
        (aggregate - 0.5) * 16 -
        bughole * 108;
      let rv = 184 + (1 - mottle) * 40 + (1 - woodGrain) * 22 + bughole * 52;

      if (isPourLift) {
        // Deep horizontal pour-lift cold joint with dark laitance recess
        base -= 58;
        hv = 22;
        rv = 248;
      } else if (isLiftShadow) {
        // Soft hydration shadow & mortar bleed directly beneath pour-lift line
        const fade = 1 - (localY - 5.0) / 6.0;
        base -= fade * 16;
        hv -= fade * 18;
        rv += fade * 12;
      } else if (isSeam) {
        // Crisp recessed cedar form-board joint groove
        base -= 44;
        hv = 42;
        rv = 242;
      } else if (isFin) {
        // Proud cement-paste fin squeezed between cedar form boards
        base += 14;
        hv = 234;
        rv -= 16;
      }

      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(base + 4);
      aImg.data[idx + 1] = clamp255(base + 1);
      aImg.data[idx + 2] = clamp255(base - 4);
      aImg.data[idx + 3] = 255;

      const hc = clamp255(hv);
      hImg.data[idx] = hc;
      hImg.data[idx + 1] = hc;
      hImg.data[idx + 2] = hc;
      hImg.data[idx + 3] = 255;

      const rc = clamp255(rv);
      rImg.data[idx] = rc;
      rImg.data[idx + 1] = rc;
      rImg.data[idx + 2] = rc;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Architectural recessed snap-tie cone holes (2 columns x 4 vertical lifts per tile — scale-accurate on 0.52m columns)
  const tieRows = [1, 3, 6, 8];
  const tieCols = [256, 768];
  for (const rIdx of tieRows) {
    const cy = Math.round((rIdx + 0.5) * bh);
    for (const cx of tieCols) {
      // Subtle pale grout halo around cone rim
      const rimGrad = aCtx.createRadialGradient(cx, cy, 8, cx, cy, 18);
      rimGrad.addColorStop(0, 'rgba(205, 201, 193, 0.35)');
      rimGrad.addColorStop(1, 'rgba(180, 176, 168, 0)');
      aCtx.fillStyle = rimGrad;
      aCtx.beginPath();
      aCtx.arc(cx, cy, 18, 0, Math.PI * 2);
      aCtx.fill();

      // Recessed dark beveled snap-tie cone dimple (crisp upper-left shadow, subtle sun-catch lower rim)
      const aGrad = aCtx.createRadialGradient(cx - 2.8, cy - 2.8, 1.8, cx, cy, 14.5);
      aGrad.addColorStop(0, 'rgba(22, 20, 18, 0.97)');
      aGrad.addColorStop(0.52, 'rgba(64, 60, 56, 0.86)');
      aGrad.addColorStop(0.82, 'rgba(136, 132, 124, 0.52)');
      aGrad.addColorStop(1, 'rgba(176, 172, 164, 0)');
      aCtx.fillStyle = aGrad;
      aCtx.beginPath();
      aCtx.arc(cx, cy, 14.5, 0, Math.PI * 2);
      aCtx.fill();

      // Deep conical recess in height map for crisp normal-map shading
      const hGrad = hCtx.createRadialGradient(cx, cy, 1.5, cx, cy, 15.0);
      hGrad.addColorStop(0, '#050505');
      hGrad.addColorStop(0.52, '#343434');
      hGrad.addColorStop(0.86, '#969696');
      hGrad.addColorStop(1, 'rgba(172,172,172,0)');
      hCtx.fillStyle = hGrad;
      hCtx.beginPath();
      hCtx.arc(cx, cy, 15.0, 0, Math.PI * 2);
      hCtx.fill();

      // Matte interior roughness inside cone
      rCtx.fillStyle = 'rgba(246,246,246,0.9)';
      rCtx.beginPath();
      rCtx.arc(cx, cy, 11.0, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 3.4), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 6. Tongue-and-Groove Western Red Cedar (1024x1024)
function createCedarTGPBR(aniso: number, repeatX = 3, repeatY = 3): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(606);

  const boards = 16;
  const bh = S / boards;
  aCtx.fillStyle = '#4a2b16';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#303030';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, S, S);

  for (let i = 0; i < boards; i++) {
    const y = i * bh;
    const d = (rand() - 0.5) * 28;
    aCtx.fillStyle = 'rgb(' + ((164 + d) | 0) + ',' + ((105 + d * 0.65) | 0) + ',' + ((56 + d * 0.45) | 0) + ')';
    aCtx.fillRect(0, y + 3, S, bh - 6);
    hCtx.fillStyle = '#d0d0d0';
    hCtx.fillRect(0, y + 3, S, bh - 6);

    for (let s = 0; s < 26; s++) {
      const sy = y + 4 + rand() * (bh - 8);
      aCtx.strokeStyle = 'rgba(74, 38, 16, ' + (0.08 + rand() * 0.14) + ')';
      aCtx.lineWidth = 1 + rand() * 1.5;
      aCtx.beginPath();
      aCtx.moveTo(0, sy);
      aCtx.lineTo(S, sy + (rand() - 0.5) * 4);
      aCtx.stroke();
    }
    const rv = Math.round(115 + (rand() - 0.5) * 24);
    rCtx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
    rCtx.fillRect(0, y + 3, S, bh - 6);
  }

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 2.4), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 7. Standing-Seam Bronze-Copper Metal Roof with Coastal Patina (1024x1024)
function createCopperRoofPBR(aniso: number, repeatX = 5, repeatY = 5): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(707);
  const n1 = makeNoise2D(708, 32);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const panels = 16;
  const pw = S / panels;
  const panelVar = new Float32Array(panels);
  const panelRough = new Float32Array(panels);
  for (let i = 0; i < panels; i++) {
    panelVar[i] = (rand() - 0.5) * 16;
    panelRough[i] = 86 + (rand() - 0.5) * 22;
  }

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const pIdx = Math.min(panels - 1, Math.floor(x / pw));
      const localX = x - pIdx * pw;
      const u = x / S;
      const pv = panelVar[pIdx];

      const isRibLeft = localX < 3;
      const isRibTop = localX >= 3 && localX < 7;
      const isRibRight = localX >= 7 && localX < 10;

      // Subtle architectural oil-canning wave + coastal oxidation patina
      const oilCan = Math.sin((localX / pw) * Math.PI) * 10 + Math.sin(v * Math.PI * 6 + pIdx * 1.9) * 4;
      const patinaNoise = fbm(n1, u * 16 + pIdx * 0.7, v * 8, 3);
      const seamProx = localX < 16 || localX > pw - 8 ? 1.0 : 0.35;
      const verdigris = Math.max(0, (patinaNoise - 0.56) * 2.4) * seamProx;

      // Crisp coastal patinated bronze-copper standing-seam tone (1.4.jpg / 2.4.jpg / entry4.jpg)
      const coastalPatina = 0.28 + verdigris * 0.85;
      let r = 94 + pv + oilCan * 1.2 - coastalPatina * 24;
      let g = 98 + pv * 0.78 + oilCan * 0.9 + coastalPatina * 22;
      let b = 88 + pv * 0.65 + oilCan * 0.7 + coastalPatina * 16;
      let hv = 124 + oilCan * 1.5;
      let rv = panelRough[pIdx] + verdigris * 65 + (patinaNoise - 0.5) * 20;

      if (isRibLeft) {
        r *= 0.42; g *= 0.44; b *= 0.44;
        hv = 205;
        rv = 110;
      } else if (isRibTop) {
        r += 42; g += 44; b += 38;
        hv = 254;
        rv = 58;
      } else if (isRibRight) {
        r *= 0.56; g *= 0.58; b *= 0.58;
        hv = 185;
        rv = 105;
      }

      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
      aImg.data[idx + 3] = 255;

      const hc = clamp255(hv);
      hImg.data[idx] = hc;
      hImg.data[idx + 1] = hc;
      hImg.data[idx + 2] = hc;
      hImg.data[idx + 3] = 255;

      const rc = clamp255(rv);
      rImg.data[idx] = rc;
      rImg.data[idx + 1] = rc;
      rImg.data[idx + 2] = rc;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 3.4), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 8. Architectural Dark Slate Roof (1024x1024)
function createSlateRoofPBR(aniso: number, repeatX = 4, repeatY = 4): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(808);

  const rows = 16;
  const cols = 8;
  const rh = S / rows;
  const cw = S / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const d = (rand() - 0.5) * 18;
      aCtx.fillStyle = 'rgb(' + ((46 + d) | 0) + ',' + ((54 + d) | 0) + ',' + ((68 + d) | 0) + ')';
      aCtx.fillRect(x + 2, y + 2, cw - 4, rh - 3);
      const hv = (150 + d) | 0;
      hCtx.fillStyle = 'rgb(' + hv + ',' + hv + ',' + hv + ')';
      hCtx.fillRect(x + 2, y + 2, cw - 4, rh - 3);
      aCtx.fillStyle = 'rgba(18, 22, 28, 0.75)';
      aCtx.fillRect(x, y + rh - 3, cw, 3);
      hCtx.fillStyle = '#383838';
      hCtx.fillRect(x, y + rh - 3, cw, 3);

      const rv = Math.round(132 + (rand() - 0.5) * 32);
      rCtx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
      rCtx.fillRect(x + 2, y + 2, cw - 4, rh - 3);
    }
  }

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 2.5), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 9. Honed White-Veined Quartzite / Travertine Slab (1024x1024)
function createQuartzitePBR(aniso: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const n1 = makeNoise2D(909, 32);
  const n2 = makeNoise2D(910, 64);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const warp1 = fbm(n1, u * 4.5, v * 4.5, 4);
      const warp2 = fbm(n2, u * 9.5 + warp1 * 1.4, v * 9.5 - warp1 * 1.1, 3);

      // Primary soft taupe-grey mineral veins + delicate warm-gold secondary fissures
      const veinMain = Math.abs(Math.sin((u * 3.2 + v * 2.2 + warp1 * 2.6 + warp2 * 0.65) * Math.PI));
      const vMainStr = Math.pow(1 - veinMain, 10);
      const veinSub = Math.abs(Math.sin((u * 5.8 - v * 3.1 + warp2 * 2.1) * Math.PI));
      const vSubStr = Math.pow(1 - veinSub, 16) * 0.55;
      const crystal = fbm(n2, u * 24, v * 24, 3);

      const base = 245 - crystal * 12;
      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(base - vMainStr * 40 - vSubStr * 16);
      aImg.data[idx + 1] = clamp255(base - 2 - vMainStr * 44 - vSubStr * 22);
      aImg.data[idx + 2] = clamp255(base - 7 - vMainStr * 52 - vSubStr * 34);
      aImg.data[idx + 3] = 255;

      const hv = clamp255(202 - vMainStr * 24 - vSubStr * 14 + (crystal - 0.5) * 10);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      const rv = clamp255(36 + vMainStr * 34 + vSubStr * 22 + crystal * 16);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, 1, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.15), aniso, false, 1, 1),
    roughnessMap: finalizeTexture(rough, aniso, false, 1, 1),
  };
}

// 10. Woven Seagrass & Jute Rug (1024x1024) — multi-strand basketweave warp/weft with natural fiber variation
function createSeagrassPBR(aniso: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(1010);

  aCtx.fillStyle = '#a78d64';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#3e3e3e';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#e6e6e6';
  rCtx.fillRect(0, 0, S, S);

  const cell = 32;
  for (let gy = 0; gy < S / cell; gy++) {
    for (let gx = 0; gx < S / cell; gx++) {
      const x = gx * cell;
      const y = gy * cell;
      const horiz = ((gx + gy) & 1) === 0;
      const cellTint = (rand() - 0.5) * 16;

      // 4 braided fiber strands per basketweave block
      const strands = 4;
      const sw = (cell - 4) / strands;
      for (let s = 0; s < strands; s++) {
        const st = cellTint + (rand() - 0.5) * 20;
        const r = Math.min(235, Math.max(145, Math.round(196 + st)));
        const g = Math.min(215, Math.max(128, Math.round(174 + st * 0.92)));
        const b = Math.min(176, Math.max(92, Math.round(132 + st * 0.78)));

        if (horiz) {
          const sy = y + 2 + s * sw;
          const grad = aCtx.createLinearGradient(x, sy, x + cell, sy);
          grad.addColorStop(0.0, 'rgb(' + ((r * 0.74) | 0) + ',' + ((g * 0.74) | 0) + ',' + ((b * 0.72) | 0) + ')');
          grad.addColorStop(0.22, 'rgb(' + r + ',' + g + ',' + b + ')');
          grad.addColorStop(0.5, 'rgb(' + Math.min(242, (r * 1.07) | 0) + ',' + Math.min(224, (g * 1.06) | 0) + ',' + Math.min(186, (b * 1.05) | 0) + ')');
          grad.addColorStop(0.78, 'rgb(' + r + ',' + g + ',' + b + ')');
          grad.addColorStop(1.0, 'rgb(' + ((r * 0.72) | 0) + ',' + ((g * 0.72) | 0) + ',' + ((b * 0.70) | 0) + ')');
          aCtx.fillStyle = grad;
          aCtx.fillRect(x + 1, sy + 0.5, cell - 2, sw - 1.2);

          const hGrad = hCtx.createLinearGradient(x, sy, x + cell, sy);
          hGrad.addColorStop(0.0, '#626262');
          hGrad.addColorStop(0.5, '#dcdcdc');
          hGrad.addColorStop(1.0, '#626262');
          hCtx.fillStyle = hGrad;
          hCtx.fillRect(x + 1, sy + 0.5, cell - 2, sw - 1.2);

          // Subtle diagonal rope twist ticks along strand
          aCtx.strokeStyle = 'rgba(92, 74, 48, 0.24)';
          aCtx.lineWidth = 1;
          for (let tx = x + 4; tx < x + cell - 2; tx += 6) {
            aCtx.beginPath();
            aCtx.moveTo(tx, sy + 0.5);
            aCtx.lineTo(tx + 2.5, sy + sw - 1.0);
            aCtx.stroke();
          }
        } else {
          const sx = x + 2 + s * sw;
          const grad = aCtx.createLinearGradient(sx, y, sx, y + cell);
          grad.addColorStop(0.0, 'rgb(' + ((r * 0.72) | 0) + ',' + ((g * 0.72) | 0) + ',' + ((b * 0.70) | 0) + ')');
          grad.addColorStop(0.24, 'rgb(' + ((r * 0.96) | 0) + ',' + ((g * 0.96) | 0) + ',' + ((b * 0.95) | 0) + ')');
          grad.addColorStop(0.5, 'rgb(' + Math.min(238, (r * 1.04) | 0) + ',' + Math.min(220, (g * 1.03) | 0) + ',' + Math.min(182, (b * 1.02) | 0) + ')');
          grad.addColorStop(0.76, 'rgb(' + ((r * 0.96) | 0) + ',' + ((g * 0.96) | 0) + ',' + ((b * 0.95) | 0) + ')');
          grad.addColorStop(1.0, 'rgb(' + ((r * 0.70) | 0) + ',' + ((g * 0.70) | 0) + ',' + ((b * 0.68) | 0) + ')');
          aCtx.fillStyle = grad;
          aCtx.fillRect(sx + 0.5, y + 1, sw - 1.2, cell - 2);

          const hGrad = hCtx.createLinearGradient(sx, y, sx, y + cell);
          hGrad.addColorStop(0.0, '#5a5a5a');
          hGrad.addColorStop(0.5, '#c6c6c6');
          hGrad.addColorStop(1.0, '#5a5a5a');
          hCtx.fillStyle = hGrad;
          hCtx.fillRect(sx + 0.5, y + 1, sw - 1.2, cell - 2);

          aCtx.strokeStyle = 'rgba(92, 74, 48, 0.24)';
          aCtx.lineWidth = 1;
          for (let ty = y + 4; ty < y + cell - 2; ty += 6) {
            aCtx.beginPath();
            aCtx.moveTo(sx + 0.5, ty);
            aCtx.lineTo(sx + sw - 1.0, ty + 2.5);
            aCtx.stroke();
          }
        }
      }

      // Roughness variation per weave cell (matte natural grass fiber)
      const rv = Math.round(218 + (rand() - 0.5) * 26);
      rCtx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
      rCtx.fillRect(x, y, cell, cell);
    }
  }

  // Organic fine dry-grass speckles across the weave
  for (let i = 0; i < 4200; i++) {
    const px = rand() * S;
    const py = rand() * S;
    const dark = rand() > 0.45;
    aCtx.fillStyle = dark ? 'rgba(95, 74, 44, 0.16)' : 'rgba(236, 224, 198, 0.18)';
    aCtx.fillRect(px, py, 2 + rand() * 3, 1.5);
  }

  return {
    map: finalizeTexture(albedo, aniso, true, 4.5, 3.6),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 3.4), aniso, false, 4.5, 3.6),
    roughnessMap: finalizeTexture(rough, aniso, false, 4.5, 3.6),
  };
}

// 10b. Architectural Interior Mirror Reflection Map (512x512) — warm cedar/travertine interior depth + beveled silvered edge
function createMirrorReflectionTex(aniso: number): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = makeCanvas(S);

  // Subtle warm-interior & coastal daylight reflection gradient (avoids flat pale-blue disc look)
  const bg = ctx.createLinearGradient(0, 0, S * 0.25, S);
  bg.addColorStop(0.0, '#c8b8a2');  // warm reflected cedar soffit / travertine upper wall
  bg.addColorStop(0.24, '#ddd5c7'); // sunlit warm plaster & coastal daylight
  bg.addColorStop(0.52, '#cfd9dc'); // soft ocean/foliage daylight horizon hint
  bg.addColorStop(0.76, '#b8b3a8'); // reflected bath stone / teak lower interior
  bg.addColorStop(1.0, '#8d8274');  // grounded lower interior shadow
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Soft hint of reflected tropical palm greenery on left edge (from D27 garden view)
  const palmGlow = ctx.createRadialGradient(S * 0.18, S * 0.48, 12, S * 0.22, S * 0.50, S * 0.34);
  palmGlow.addColorStop(0.0, 'rgba(92, 126, 94, 0.26)');
  palmGlow.addColorStop(0.6, 'rgba(116, 146, 118, 0.10)');
  palmGlow.addColorStop(1.0, 'rgba(116, 146, 118, 0.0)');
  ctx.fillStyle = palmGlow;
  ctx.fillRect(0, 0, S, S);

  // Crisp diagonal architectural glass sheen streaks
  ctx.save();
  ctx.translate(S * 0.5, S * 0.5);
  ctx.rotate(-0.48);
  const sheen1 = ctx.createLinearGradient(-S * 0.4, 0, S * 0.4, 0);
  sheen1.addColorStop(0.0, 'rgba(255, 252, 245, 0.0)');
  sheen1.addColorStop(0.32, 'rgba(255, 252, 245, 0.0)');
  sheen1.addColorStop(0.41, 'rgba(255, 252, 245, 0.26)');
  sheen1.addColorStop(0.47, 'rgba(255, 252, 245, 0.04)');
  sheen1.addColorStop(0.62, 'rgba(255, 250, 242, 0.14)');
  sheen1.addColorStop(0.70, 'rgba(255, 252, 245, 0.0)');
  sheen1.addColorStop(1.0, 'rgba(255, 252, 245, 0.0)');
  ctx.fillStyle = sheen1;
  ctx.fillRect(-S, -S, S * 2, S * 2);
  ctx.restore();

  // Subtle beveled silvered glass vignette around perimeter
  const edge = ctx.createRadialGradient(S * 0.5, S * 0.5, S * 0.36, S * 0.5, S * 0.5, S * 0.52);
  edge.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  edge.addColorStop(0.82, 'rgba(248, 245, 238, 0.18)');
  edge.addColorStop(0.94, 'rgba(130, 125, 118, 0.32)');
  edge.addColorStop(1.0, 'rgba(90, 86, 80, 0.42)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, S, S);

  return finalizeTexture(c, aniso, true, 1, 1, THREE.ClampToEdgeWrapping);
}

// 11. Coastal Woven Linen / Bouclé Upholstery Fabric (1024x1024 PBR)
function createLinenPBR(aniso: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(1111);
  const n = makeNoise2D(1119, 32);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  // Per-thread organic slub variation (warp & weft)
  const pitch = 8; // 8px thread pitch -> crisp woven linen grain at 1024px
  const threadCount = S / pitch;
  const warpTone = new Float32Array(threadCount);
  const weftTone = new Float32Array(threadCount);
  for (let i = 0; i < threadCount; i++) {
    warpTone[i] = (rand() - 0.5) * 14;
    weftTone[i] = (rand() - 0.5) * 14;
  }

  for (let y = 0; y < S; y++) {
    const ty = Math.floor(y / pitch);
    const ly = (y % pitch) / pitch; // 0..1 across weft thread
    const weftProfile = Math.sin(ly * Math.PI); // crown in center, valley at edge
    for (let x = 0; x < S; x++) {
      const tx = Math.floor(x / pitch);
      const lx = (x % pitch) / pitch;
      const warpProfile = Math.sin(lx * Math.PI);

      // Plain/basket weave interlacing: alternating over/under
      const overWarp = ((tx + ty) & 1) === 0;
      const slub = fbm(n, (x / S) * 18, (y / S) * 18, 3);
      const micro = (rand() - 0.5) * 7;

      const crown = overWarp
        ? warpProfile * 0.78 + weftProfile * 0.22
        : weftProfile * 0.78 + warpProfile * 0.22;
      const valley = 1.0 - crown;

      // Tactile warm oatmeal-linen bouclé weave with pronounced thread contrast
      const nub = slub > 0.66 ? (slub - 0.66) * 40 : 0;
      const threadTint = overWarp ? warpTone[tx] : weftTone[ty];
      const shade = (crown - 0.5) * 30 - valley * 22 + threadTint * 0.82 + (slub - 0.5) * 14 + nub * 0.48 + micro;

      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(215 + shade);
      aImg.data[idx + 1] = clamp255(202 + shade * 0.96);
      aImg.data[idx + 2] = clamp255(182 + shade * 0.90);
      aImg.data[idx + 3] = 255;

      const hv = clamp255(78 + crown * 126 + nub * 1.4 + micro * 1.2);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      // Valleys are matte (0.96), raised linen yarn crowns have soft textile sheen (0.83)
      const rv = clamp255(244 - crown * 28 - nub * 0.35 + micro);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, 5, 5),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 2.4), aniso, false, 5, 5),
    roughnessMap: finalizeTexture(rough, aniso, false, 5, 5),
  };
}

// 11b. Outdoor Warm-Sand Sunbrella Performance Basketweave Fabric (1024x1024 PBR, zero midday glare)
function createOutdoorSunbrellaPBR(aniso: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(1191);

  // Warm Oahu coastal sand base (soft, tactile, non-glare under bright sun)
  aCtx.fillStyle = '#d6c6ae';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#f0f0f0';
  rCtx.fillRect(0, 0, S, S);

  // Distinct 2x2 Sunbrella basketweave warp & weft slub threads
  const step = 4;
  for (let y = 0; y < S; y += step) {
    const rowGroup = Math.floor(y / step) % 2;
    for (let x = 0; x < S; x += step) {
      const colGroup = Math.floor(x / step) % 2;
      const isWarpOver = (rowGroup + colGroup) % 2 === 0;
      const jitter = (rand() - 0.5) * 14;
      const baseR = isWarpOver ? 221 : 204;
      const baseG = isWarpOver ? 206 : 189;
      const baseB = isWarpOver ? 183 : 166;
      aCtx.fillStyle =
        'rgb(' +
        clamp255(baseR + jitter) +
        ',' +
        clamp255(baseG + jitter * 0.95) +
        ',' +
        clamp255(baseB + jitter * 0.85) +
        ')';
      aCtx.fillRect(x, y, step, step);

      // Deeper weave height & shadow crevice between basketweave pairs
      const hv = isWarpOver ? clamp255(168 + jitter) : clamp255(94 + jitter);
      hCtx.fillStyle = 'rgb(' + hv + ',' + hv + ',' + hv + ')';
      hCtx.fillRect(x, y, step - 1, step - 1);
      hCtx.fillStyle = 'rgb(64,64,64)';
      hCtx.fillRect(x + step - 1, y, 1, step);
      hCtx.fillRect(x, y + step - 1, step, 1);

      const rv = clamp255(238 + (isWarpOver ? -6 : 10) + jitter * 0.4);
      rCtx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
      rCtx.fillRect(x, y, step, step);
    }
  }

  // Subtle woven linen slub streaks for authentic performance textile depth
  for (let i = 0; i < 650; i++) {
    const horiz = rand() > 0.5;
    const x = rand() * S;
    const y = rand() * S;
    const len = 18 + rand() * 54;
    const dark = rand() > 0.45;
    aCtx.fillStyle = dark ? 'rgba(154,136,112,0.14)' : 'rgba(244,236,222,0.16)';
    if (horiz) aCtx.fillRect(x, y, len, 1.5);
    else aCtx.fillRect(x, y, 1.5, len);
  }

return {
    map: finalizeTexture(albedo, aniso, true, 5, 5),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 2.4), aniso, false, 5, 5),
    roughnessMap: finalizeTexture(rough, aniso, false, 5, 5),
  };
}

// 12. Velzyland Golden Coral Sand (1024x1024)
function createSandPBR(aniso: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const n = makeNoise2D(1212, 32);
  const rand = mulberry32(1213);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const ripple = Math.sin((y / S) * Math.PI * 22 + fbm(n, (x / S) * 6, (y / S) * 6, 3) * 4) * 0.5 + 0.5;
      const speck = (rand() - 0.5) * 16;
      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(212 + ripple * 11 + speck);
      aImg.data[idx + 1] = clamp255(186 + ripple * 10 + speck);
      aImg.data[idx + 2] = clamp255(142 + ripple * 8 + speck);
      aImg.data[idx + 3] = 255;

      const hv = clamp255(110 + ripple * 72 + speck);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      rImg.data[idx] = 224;
      rImg.data[idx + 1] = 224;
      rImg.data[idx + 2] = 224;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, 16, 16),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.5), aniso, false, 16, 16),
    roughnessMap: finalizeTexture(rough, aniso, false, 16, 16),
  };
}

// 13. Organic Honed Oahu Sandstone Flagstones in Deep Olive-Emerald Tropical Zoysia Grass (entry4.jpg)
function createSteppingStonePBR(aniso: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(1387);
  const nGrass = makeNoise2D(1389, 64);
  const nTuft = makeNoise2D(1391, 128);
  const nStone = makeNoise2D(1393, 64);

  // Base layer: deeper, richer olive-emerald tropical zoysia grass between tight stone ribbons (entry4.jpg)
  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const macro = fbm(nGrass, u * 14, v * 14, 4);
      const blade = fbm(nTuft, u * 76, v * 76, 3);
      const sunPatch = fbm(nGrass, u * 6 + 2.7, v * 6 + 1.4, 3);
      const r = 30 + macro * 22 + blade * 16 + sunPatch * 10;
      const g = 52 + macro * 28 + blade * 22 + sunPatch * 12;
      const b = 13 + macro * 9 + blade * 6;
      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
      aImg.data[idx + 3] = 255;
      const hVal = clamp255(48 + blade * 52 + macro * 24);
      hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = hVal;
      hImg.data[idx + 3] = 255;
      const rVal = clamp255(236 + (blade - 0.5) * 24);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Organic irregular interlocking honed Oahu sandstone flagstone slabs (varied shapes & sizes, seamless across tile edges)
  const stones: [number, number, number, number, number][] = [
    [130, 108, 134, 84, 0.14],
    [418, 96, 168, 86, -0.09],
    [732, 114, 154, 88, 0.11],
    [976, 106, 118, 84, -0.08],
    [94, 294, 114, 86, -0.14],
    [328, 296, 148, 92, 0.08],
    [612, 302, 166, 90, -0.07],
    [898, 298, 150, 88, 0.12],
    [176, 488, 160, 90, 0.09],
    [488, 492, 170, 94, -0.10],
    [786, 486, 154, 88, 0.07],
    [1014, 492, 108, 86, -0.06],
    [118, 686, 138, 90, -0.11],
    [390, 690, 156, 92, 0.09],
    [680, 684, 164, 92, -0.08],
    [946, 692, 134, 88, 0.13],
    [172, 884, 164, 88, 0.06],
    [476, 888, 160, 90, -0.09],
    [776, 882, 166, 90, 0.10],
    [1012, 888, 106, 84, -0.05],
  ];

  // Richer warm buff-coral, toasted ochre & honed Oahu sandstone mineral palette (matching entry4.jpg warmth)
  const palette: [number, number, number][] = [
    [204, 180, 142], // sunlit Oahu honey sandstone
    [184, 158, 120], // honed coral-buff slab
    [212, 192, 156], // pale golden coastal travertine
    [172, 145, 110], // toasted volcanic-ochre sandstone
    [195, 171, 134], // natural island limestone
    [190, 158, 126], // warm coral-rose sandstone
  ];

  const drawSlab = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    polyBase: [number, number][],
    pr: number,
    pg: number,
    pb: number,
    warm: number,
    seedOff: number
  ) => {
    const pts = polyBase.length;
    const traceOrganic = (ctx: CanvasRenderingContext2D, ox: number, oy: number) => {
      ctx.beginPath();
      for (let k = 0; k < pts; k++) {
        const p0 = polyBase[k];
        const p1 = polyBase[(k + 1) % pts];
        const mx = (p0[0] + p1[0]) * 0.5 + ox;
        const my = (p0[1] + p1[1]) * 0.5 + oy;
        if (k === 0) ctx.moveTo(mx, my);
        else ctx.quadraticCurveTo(p0[0] + ox, p0[1] + oy, mx, my);
      }
      ctx.closePath();
    };

    const offsets: [number, number][] = [[0, 0]];
    if (cx - rx < 16) offsets.push([S, 0]);
    if (cx + rx > S - 16) offsets.push([-S, 0]);
    if (cy - ry < 16) offsets.push([0, S]);
    if (cy + ry > S - 16) offsets.push([0, -S]);

    for (const [ox, oy] of offsets) {
      aCtx.save();
      traceOrganic(aCtx, ox, oy);
      aCtx.strokeStyle = 'rgba(18, 30, 10, 0.58)';
      aCtx.lineWidth = 9;
      aCtx.stroke();

      const grad = aCtx.createRadialGradient(
        cx + ox - rx * 0.24,
        cy + oy - ry * 0.20,
        rx * 0.08,
        cx + ox,
        cy + oy,
        Math.max(rx, ry) * 1.08
      );
      grad.addColorStop(0, 'rgb(' + clamp255(pr + 12 + warm) + ',' + clamp255(pg + 10 + warm) + ',' + clamp255(pb + 6 + warm) + ')');
      grad.addColorStop(0.62, 'rgb(' + clamp255(pr - 3 + warm) + ',' + clamp255(pg - 5 + warm) + ',' + clamp255(pb - 7 + warm) + ')');
      grad.addColorStop(1, 'rgb(' + clamp255(pr - 24 + warm) + ',' + clamp255(pg - 23 + warm) + ',' + clamp255(pb - 21 + warm) + ')');
      aCtx.fillStyle = grad;
      aCtx.fill();

      aCtx.clip();
      const sRand = mulberry32(seedOff);
      for (let s = 0; s < 65; s++) {
        const sx = cx + ox + (sRand() - 0.5) * rx * 2.1;
        const sy = cy + oy + (sRand() - 0.5) * ry * 2.1;
        const nv = nStone((sx / S) * 16, (sy / S) * 16);
        aCtx.fillStyle = nv > 0.52 ? 'rgba(234,218,192,0.19)' : 'rgba(128,108,82,0.19)';
        aCtx.beginPath();
        aCtx.ellipse(sx, sy, 10 + sRand() * 28, 4 + sRand() * 12, sRand() * 0.6 - 0.3, 0, Math.PI * 2);
        aCtx.fill();
      }
      // Crisp chiseled stone bevel highlight & perimeter undercut shadow for 3D relief
      aCtx.strokeStyle = 'rgba(246, 234, 212, 0.34)';
      aCtx.lineWidth = 6.5;
      traceOrganic(aCtx, ox - 1.5, oy - 1.5);
      aCtx.stroke();
      aCtx.strokeStyle = 'rgba(84, 68, 48, 0.62)';
      aCtx.lineWidth = 4.2;
      traceOrganic(aCtx, ox, oy);
      aCtx.stroke();
      aCtx.restore();

      // Multi-stepped height bevel so sandstone slabs sit physically proud above the zoysia turf
      hCtx.save();
      traceOrganic(hCtx, ox, oy);
      hCtx.fillStyle = '#ececec';
      hCtx.fill();
      hCtx.clip();
      const hRand = mulberry32(seedOff + 31);
      for (let m = 0; m < 28; m++) {
        const mx = cx + ox + (hRand() - 0.5) * rx * 1.9;
        const my = cy + oy + (hRand() - 0.5) * ry * 1.9;
        hCtx.fillStyle = m % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(170,170,170,0.16)';
        hCtx.beginPath();
        hCtx.ellipse(mx, my, 12 + hRand() * 24, 6 + hRand() * 14, hRand() * Math.PI, 0, Math.PI * 2);
        hCtx.fill();
      }
      hCtx.strokeStyle = '#b6b6b6';
      hCtx.lineWidth = 11;
      traceOrganic(hCtx, ox, oy);
      hCtx.stroke();
      hCtx.restore();

      hCtx.save();
      traceOrganic(hCtx, ox, oy);
      hCtx.strokeStyle = '#4a4a4a';
      hCtx.lineWidth = 8.5;
      hCtx.stroke();
      hCtx.restore();

      rCtx.save();
      traceOrganic(rCtx, ox, oy);
      rCtx.fillStyle = '#b8b8b8';
      rCtx.fill();
      rCtx.restore();
    }
  };

  for (let idx = 0; idx < stones.length; idx++) {
    const [cx, cy, rx, ry, rot] = stones[idx];
    const pts = 9 + (idx % 3);
    const poly: [number, number][] = [];
    const lobePhase = rand() * Math.PI * 2;
    for (let k = 0; k < pts; k++) {
      const a = (k / pts) * Math.PI * 2 + (rand() - 0.5) * 0.16;
      const flat = 1.0 + 0.12 * Math.cos(a * 2 + lobePhase) + 0.08 * Math.sin(a * 3 - lobePhase);
      const jitter = (0.80 + rand() * 0.32) * flat;
      const lx = Math.cos(a) * rx * jitter;
      const ly = Math.sin(a) * ry * jitter;
      const wx = cx + lx * Math.cos(rot) - ly * Math.sin(rot);
      const wy = cy + lx * Math.sin(rot) + ly * Math.cos(rot);
      poly.push([wx, wy]);
    }
    const [pr, pg, pb] = palette[idx % palette.length];
    const warm = (rand() - 0.5) * 18;
    drawSlab(cx, cy, rx, ry, poly, pr, pg, pb, warm, 7100 + idx * 97);
  }

  const normal = heightToNormalCanvas(height, 3.85);
  return {
    map: finalizeTexture(albedo, aniso, true, 2.5, 2.0),
    normalMap: finalizeTexture(normal, aniso, false, 2.5, 2.0),
    roughnessMap: finalizeTexture(rough, aniso, false, 2.5, 2.0),
  };
}

// 13b. Rich North Shore Hawaiian Tropical Grass Lawn PBR (Seashore Paspalum / Zoysia Turf, 1024x1024)
function createTropicalGrassPBR(aniso: number, repeatX = 28, repeatY = 12): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const nMacro = makeNoise2D(2401, 24);
  const nMid = makeNoise2D(2402, 64);
  const nFine = makeNoise2D(2403, 128);
  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      // Soft organic coastal mowing & trade-wind sheen bands
      const mow = Math.sin((u * 3.0 + v * 1.0) * Math.PI * 2) * 0.5 + 0.5;
      const macro = fbm(nMacro, u * 6.5, v * 6.5, 4);
      const patch = fbm(nMid, u * 18.0 + 2.3, v * 18.0, 3);
      const tuft = fbm(nFine, u * 72.0, v * 72.0, 3);
      const blade = nFine(u * 165.0, v * 165.0);
      // Occasional warm sun-cured thatch & olive-gold variation
      const warmThatch = Math.max(0, (patch - 0.58) * 2.4);

      const r = 56 + macro * 34 + tuft * 24 + blade * 16 + warmThatch * 36 + mow * 8;
      const g = 92 + macro * 44 + tuft * 32 + blade * 20 + warmThatch * 22 + mow * 11;
      const b = 26 + macro * 14 + tuft * 10 + blade * 7 + warmThatch * 8;

      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
      aImg.data[idx + 3] = 255;

      const hVal = clamp255(70 + tuft * 95 + blade * 70);
      hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = hVal;
      hImg.data[idx + 3] = 255;

      const rVal = clamp255(212 + (1 - blade) * 34 - mow * 10);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normal = heightToNormalCanvas(height, 2.2);

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(normal, aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 13c. Hawaiian Moss-Rock / Dry-Stacked Fieldstone Veneer PBR (entry4.jpg & 1.4.jpg planter retaining walls)
function createMossRockPBR(aniso: number, repeatX = 4, repeatY = 1.2): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(2501);
  const n1 = makeNoise2D(2502, 48);

  // Voronoi-style polygonal irregular fieldstone grid with warm tan/basalt/ochre stones & deep recessed joints
  const cols = 10;
  const rows = 6;
  const pts: { x: number; y: number; tone: number; warm: number; moss: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      pts.push({
        x: ((c + 0.18 + rand() * 0.64) / cols) * S,
        y: ((r + 0.18 + rand() * 0.64) / rows) * S,
        tone: (rand() - 0.5) * 44,
        warm: (rand() - 0.35) * 24,
        moss: rand() > 0.72 ? rand() * 0.35 : 0,
      });
    }
  }

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      let d1 = 1e9;
      let d2 = 1e9;
      let best = pts[0];
      for (let i = 0; i < pts.length; i++) {
        let dx = Math.abs(x - pts[i].x);
        if (dx > S * 0.5) dx = S - dx;
        let dy = Math.abs(y - pts[i].y);
        if (dy > S * 0.5) dy = S - dy;
        const dist = Math.sqrt(dx * dx + dy * dy * 1.45);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
          best = pts[i];
        } else if (dist < d2) {
          d2 = dist;
        }
      }
      const edge = d2 - d1;
      const joint = edge < 7 ? 0.0 : edge < 14 ? (edge - 7) / 7 : 1.0;
      const grain = fbm(n1, u * 36, v * 36, 3);

      let rr = 148 + best.tone + best.warm + (grain - 0.5) * 32;
      let gg = 136 + best.tone + best.warm * 0.6 + (grain - 0.5) * 28;
      let bb = 114 + best.tone * 0.85 + (grain - 0.5) * 24;
      if (best.moss > 0) {
        rr = rr * (1 - best.moss) + 68 * best.moss;
        gg = gg * (1 - best.moss) + 84 * best.moss;
        bb = bb * (1 - best.moss) + 46 * best.moss;
      }

      // Dark recessed dry-stack mortar shadow in joints
      rr = rr * joint + 52 * (1 - joint);
      gg = gg * joint + 47 * (1 - joint);
      bb = bb * joint + 40 * (1 - joint);

      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(rr);
      aImg.data[idx + 1] = clamp255(gg);
      aImg.data[idx + 2] = clamp255(bb);
      aImg.data[idx + 3] = 255;

      const hVal = clamp255(joint * (165 + grain * 65) + (1 - joint) * 28);
      hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = hVal;
      hImg.data[idx + 3] = 255;

      const rVal = clamp255(218 + (1 - joint) * 30 - grain * 18);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normal = heightToNormalCanvas(height, 3.0);

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(normal, aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 13d. Oceanfront Infinity Pool Turquoise Glass Mosaic Weir Tile PBR (1.4.jpg & 2.4.jpg)
function createPoolWeirMosaicPBR(aniso: number): PBRMaps {
  const S = 512;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(2601);

  aCtx.fillStyle = '#c8e4ea';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#555555';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#c0c0c0';
  rCtx.fillRect(0, 0, S, S);

  const step = 16;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const t = rand();
      const shimmer = (rand() - 0.5) * 36;
      const r = t < 0.25 ? 36 + shimmer * 0.5 : t < 0.72 ? 58 + shimmer * 0.6 : 118 + shimmer * 0.5;
      const g = t < 0.25 ? 148 + shimmer : t < 0.72 ? 186 + shimmer : 216 + shimmer * 0.6;
      const b = t < 0.25 ? 196 + shimmer : t < 0.72 ? 218 + shimmer : 234 + shimmer * 0.5;
      aCtx.fillStyle = 'rgb(' + clamp255(r) + ',' + clamp255(g) + ',' + clamp255(b) + ')';
      aCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
      hCtx.fillStyle = '#dedede';
      hCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
      rCtx.fillStyle = '#282828';
      rCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  const normal = heightToNormalCanvas(height, 1.8);
  return {
    map: finalizeTexture(albedo, aniso, true, 9, 2.2),
    normalMap: finalizeTexture(normal, aniso, false, 9, 2.2),
    roughnessMap: finalizeTexture(rough, aniso, false, 9, 2.2),
  };
}

// 13d-2. Iridescent Cobalt-Turquoise 1"x1" Glass Mosaic Waterline Tile (6-inch pool perimeter band)
function createWaterlineMosaicPBR(aniso: number): PBRMaps {
  const S = 512;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(2619);

  // Crisp light slate-aqua grout lines
  aCtx.fillStyle = '#9dbbc6';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#484848';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#cfcfcf';
  rCtx.fillRect(0, 0, S, S);

  // 4 rows of 1.5" iridescent glass tesserae per 6-inch (0.15 m) waterline band
  const step = 64;
  const palette: [number, number, number][] = [
    [12, 74, 134],   // deep cobalt glass
    [16, 102, 152],  // cerulean-teal glass
    [22, 138, 166],  // iridescent turquoise
    [10, 88, 128],   // ocean sapphire
    [34, 162, 184],  // sunlit aqua highlight tile
    [14, 62, 116],   // midnight cobalt accent
  ];
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const [pr, pg, pb] = palette[Math.floor(rand() * palette.length)];
      const shimmer = (rand() - 0.5) * 26;
      const g = aCtx.createLinearGradient(x, y, x + step, y + step);
      g.addColorStop(0, `rgb(${clamp255(pr + shimmer + 16)},${clamp255(pg + shimmer + 20)},${clamp255(pb + shimmer + 22)})`);
      g.addColorStop(1, `rgb(${clamp255(pr + shimmer - 10)},${clamp255(pg + shimmer - 8)},${clamp255(pb + shimmer - 6)})`);
      aCtx.fillStyle = g;
      aCtx.fillRect(x + 3, y + 3, step - 6, step - 6);
      // Subtle specular glass bevel edge
      aCtx.strokeStyle = 'rgba(180, 238, 250, 0.28)';
      aCtx.lineWidth = 1.5;
      aCtx.strokeRect(x + 4, y + 4, step - 8, step - 8);
      hCtx.fillStyle = '#e6e6e6';
      hCtx.fillRect(x + 3, y + 3, step - 6, step - 6);
      rCtx.fillStyle = '#1d1d1d';
      rCtx.fillRect(x + 3, y + 3, step - 6, step - 6);
    }
  }
  const normal = heightToNormalCanvas(height, 2.2);
  return {
    map: finalizeTexture(albedo, aniso, true, 16, 1),
    normalMap: finalizeTexture(normal, aniso, false, 16, 1),
    roughnessMap: finalizeTexture(rough, aniso, false, 16, 1),
  };
}

// 13e. Soft Feathered Contact-AO Shadow Decal Texture (for grounding midday interiors & furniture)
export function createContactShadowTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.08, S / 2, S / 2, S * 0.5);
  g.addColorStop(0.0, 'rgba(30, 18, 10, 0.36)');
  g.addColorStop(0.45, 'rgba(30, 18, 10, 0.20)');
  g.addColorStop(0.78, 'rgba(30, 18, 10, 0.06)');
  g.addColorStop(1.0, 'rgba(30, 18, 10, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return uploadAndReleaseCanvasTexture(tex);
}

export function createCoastalArtTexture(variant: number): THREE.CanvasTexture {
  const W = 768;
  const H = 576;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(4100 + variant * 137);
  const v = ((variant % 4) + 4) % 4;

  if (v === 0) {
    // VELZYLAND SURF SWELL: Curling North Shore turquoise barrel, sunlit crest & trade-wind sky
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.48);
    sky.addColorStop(0, '#3a82b5');
    sky.addColorStop(0.55, '#8ec7df');
    sky.addColorStop(1, '#e8efe8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H * 0.48);

    // Sunlit trade-wind cumulus puffs along horizon
    for (let i = 0; i < 14; i++) {
      const cx = (i / 13) * W + (rand() - 0.5) * 60;
      const cy = H * (0.26 + rand() * 0.14);
      const rx = 55 + rand() * 65;
      const ry = 22 + rand() * 24;
      const cg = ctx.createRadialGradient(cx, cy - ry * 0.3, 4, cx, cy, rx);
      cg.addColorStop(0, 'rgba(255,253,246,0.92)');
      cg.addColorStop(0.65, 'rgba(222,236,244,0.62)');
      cg.addColorStop(1, 'rgba(180,210,226,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Deep Pacific horizon band
    const sea = ctx.createLinearGradient(0, H * 0.44, 0, H);
    sea.addColorStop(0, '#0f5678');
    sea.addColorStop(0.28, '#137c8f');
    sea.addColorStop(0.58, '#28a9a8');
    sea.addColorStop(0.82, '#78c9bc');
    sea.addColorStop(1, '#e2cfa8');
    ctx.fillStyle = sea;
    ctx.fillRect(0, H * 0.44, W, H * 0.56);

    // Sculpted curling North Shore wave face (translucent backlit emerald-turquoise)
    const waveGrad = ctx.createLinearGradient(W * 0.15, H * 0.36, W * 0.72, H * 0.74);
    waveGrad.addColorStop(0, '#0d6073');
    waveGrad.addColorStop(0.38, '#1c969b');
    waveGrad.addColorStop(0.72, '#5ed1bf');
    waveGrad.addColorStop(1, '#0b4459');
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.66);
    ctx.bezierCurveTo(W * 0.18, H * 0.50, W * 0.38, H * 0.32, W * 0.62, H * 0.38);
    ctx.bezierCurveTo(W * 0.78, H * 0.42, W * 0.88, H * 0.58, W, H * 0.68);
    ctx.lineTo(W, H * 0.82);
    ctx.lineTo(0, H * 0.82);
    ctx.closePath();
    ctx.fill();

    // Inner shaded barrel tube
    const tube = ctx.createRadialGradient(W * 0.52, H * 0.58, 12, W * 0.52, H * 0.58, 145);
    tube.addColorStop(0, 'rgba(7, 48, 66, 0.85)');
    tube.addColorStop(0.65, 'rgba(18, 112, 122, 0.42)');
    tube.addColorStop(1, 'rgba(30, 150, 150, 0)');
    ctx.fillStyle = tube;
    ctx.beginPath();
    ctx.ellipse(W * 0.50, H * 0.60, 165, 76, -0.14, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit translucent emerald crest & frothy white curling lip + offshore trade-wind spray
    ctx.strokeStyle = 'rgba(255,254,250,0.92)';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(W * 0.12, H * 0.56);
    ctx.bezierCurveTo(W * 0.32, H * 0.37, W * 0.52, H * 0.34, W * 0.68, H * 0.44);
    ctx.stroke();

    for (let i = 0; i < 65; i++) {
      const t = rand();
      const fx = W * (0.10 + t * 0.72) + (rand() - 0.5) * 28;
      const fy = H * (0.37 + Math.sin(t * Math.PI) * -0.05 + t * 0.14) + (rand() - 0.5) * 22;
      ctx.fillStyle = `rgba(255,255,255,${0.28 + rand() * 0.55})`;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 8 + rand() * 24, 3 + rand() * 8, -0.22 + rand() * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shorewash foam web in foreground
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = `rgba(255,252,245,${0.35 + rand() * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(rand() * W, H * (0.76 + rand() * 0.16), 34 + rand() * 78, 4 + rand() * 8, -0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (v === 1) {
    // KO'OLAU EMERALD PALI RIDGES AT GOLDEN HOUR
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.58);
    sky.addColorStop(0, '#4d7ea8');
    sky.addColorStop(0.5, '#d9b98b');
    sky.addColorStop(1, '#f4d9a6');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Distant misty Ko'olau ridge layer
    ctx.fillStyle = '#5e888a';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.56);
    for (let x = 0; x <= W; x += 24) {
      const y = H * 0.36 - Math.sin(x * 0.011) * 44 - Math.cos(x * 0.027) * 22;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Midground fluted emerald volcanic pali with sunlit/shaded vertical ribs
    const pali = ctx.createLinearGradient(0, H * 0.28, 0, H * 0.88);
    pali.addColorStop(0, '#2e6b4a');
    pali.addColorStop(0.55, '#1f5438');
    pali.addColorStop(1, '#143826');
    ctx.fillStyle = pali;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.64);
    for (let x = 0; x <= W; x += 18) {
      const y = H * 0.44 - Math.sin(x * 0.015 + 1.1) * 56 - Math.abs(Math.sin(x * 0.036)) * 28;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Vertical emerald pali flutes & sunlit misty valley veils
    for (let i = 0; i < 28; i++) {
      const fx = i * (W / 27);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 196, 128, 0.16)' : 'rgba(10, 32, 22, 0.22)';
      ctx.beginPath();
      ctx.moveTo(fx, H * 0.36);
      ctx.lineTo(fx + 22, H * 0.85);
      ctx.lineTo(fx - 14, H * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    // Warm valley mist band
    const mist = ctx.createLinearGradient(0, H * 0.60, 0, H * 0.84);
    mist.addColorStop(0, 'rgba(248,236,208,0)');
    mist.addColorStop(0.5, 'rgba(246,232,202,0.34)');
    mist.addColorStop(1, 'rgba(24,58,36,0.6)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, H * 0.60, W, H * 0.40);

    // Foreground silhouetted North Shore palm fronds
    ctx.strokeStyle = '#122b1d';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(W * 0.14, H);
    ctx.quadraticCurveTo(W * 0.17, H * 0.72, W * 0.23, H * 0.56);
    ctx.stroke();
    for (let a = 0; a < 7; a++) {
      const ang = -Math.PI * 0.9 + a * 0.42;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W * 0.23, H * 0.56);
      ctx.quadraticCurveTo(W * 0.23 + Math.cos(ang) * 58, H * 0.56 + Math.sin(ang) * 32 - 18, W * 0.23 + Math.cos(ang) * 98, H * 0.56 + Math.sin(ang) * 56 + 22);
      ctx.stroke();
    }
  } else if (v === 2) {
    // HAWAIIAN MONSTERA & BIRD-OF-PARADISE BOTANICAL GOUACHE ON WARM LINEN PAPER
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#f3ecdd');
    bg.addColorStop(0.5, '#ede4d2');
    bg.addColorStop(1, '#e4d8c1');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soft botanical sage watercolor wash behind leaves
    const wash = ctx.createRadialGradient(W * 0.48, H * 0.52, 20, W * 0.48, H * 0.52, W * 0.44);
    wash.addColorStop(0, 'rgba(132, 174, 146, 0.26)');
    wash.addColorStop(1, 'rgba(132, 174, 146, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, W, H);

    // Helper: painterly split-leaf Hawaiian Monstera deliciosa frond
    const drawMonstera = (cx: number, cy: number, sc: number, rot: number, col: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, 120);
      ctx.bezierCurveTo(-115, 75, -130, -60, 0, -135);
      ctx.bezierCurveTo(130, -60, 115, 75, 0, 120);
      ctx.closePath();
      ctx.fill();
      // Characteristic fenestration splits
      ctx.strokeStyle = '#ece3d1';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (const ly of [-72, -26, 22, 64]) {
          ctx.beginPath();
          ctx.moveTo(side * 108, ly);
          ctx.lineTo(side * 24, ly + 10);
          ctx.stroke();
        }
      }
      // Central midrib vein
      ctx.strokeStyle = 'rgba(214, 232, 196, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 145);
      ctx.lineTo(0, -118);
      ctx.stroke();
      ctx.restore();
    };

    drawMonstera(W * 0.28, H * 0.56, 1.05, -0.35, '#255c3e');
    drawMonstera(W * 0.70, H * 0.60, 0.96, 0.42, '#1c4a32');
    drawMonstera(W * 0.48, H * 0.40, 0.85, 0.08, '#367550');

    // Sculptural Hawaiian Bird-of-Paradise (Strelitzia) blossoms
    const drawBirdOfParadise = (bx: number, by: number, rot: number) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rot);
      ctx.strokeStyle = '#2b5e3c';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(0, 160);
      ctx.quadraticCurveTo(-8, 70, 0, 0);
      ctx.stroke();
      // Boat-shaped green/burgundy bract
      ctx.fillStyle = '#3a6b44';
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.quadraticCurveTo(42, -16, 118, -28);
      ctx.quadraticCurveTo(56, 18, -16, 10);
      ctx.fill();
      // Radiant tangerine-orange sepals
      for (const [dx, dy] of [[24, -84], [52, -72], [78, -56]]) {
        ctx.fillStyle = '#ea6c24';
        ctx.beginPath();
        ctx.moveTo(14, -6);
        ctx.quadraticCurveTo(dx * 0.7, dy * 0.9, dx, dy);
        ctx.quadraticCurveTo(dx + 14, dy * 0.45, 36, -12);
        ctx.fill();
      }
      // Deep cobalt-indigo tongue petal
      ctx.fillStyle = '#294899';
      ctx.beginPath();
      ctx.moveTo(28, -10);
      ctx.lineTo(96, -42);
      ctx.lineTo(62, -14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawBirdOfParadise(W * 0.46, H * 0.56, -0.18);
    drawBirdOfParadise(W * 0.58, H * 0.64, 0.22);
  } else {
    // NORTH SHORE GOLDEN SUNSET SWELL & VOLCANIC HEADLAND
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.54);
    sky.addColorStop(0, '#2a466e');
    sky.addColorStop(0.38, '#a65e68');
    sky.addColorStop(0.74, '#ea9558');
    sky.addColorStop(1, '#f9d89c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H * 0.54);

    // Radiant setting sun + halo
    const sun = ctx.createRadialGradient(W * 0.54, H * 0.46, 8, W * 0.54, H * 0.46, 150);
    sun.addColorStop(0, 'rgba(255,250,232,0.98)');
    sun.addColorStop(0.28, 'rgba(255,212,138,0.72)');
    sun.addColorStop(1, 'rgba(242,140,80,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H * 0.62);

    // Ka'ena volcanic headland silhouette
    ctx.fillStyle = '#27293c';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.54);
    ctx.lineTo(W * 0.28, H * 0.45);
    ctx.lineTo(W * 0.44, H * 0.54);
    ctx.closePath();
    ctx.fill();

    // Rolling dusk Pacific swell + golden sun-path shimmer
    const sea = ctx.createLinearGradient(0, H * 0.53, 0, H);
    sea.addColorStop(0, '#254a64');
    sea.addColorStop(0.45, '#193b52');
    sea.addColorStop(1, '#122638');
    ctx.fillStyle = sea;
    ctx.fillRect(0, H * 0.53, W, H * 0.47);
    for (let i = 0; i < 48; i++) {
      const t = i / 47;
      const y = H * (0.55 + t * 0.42);
      const halfW = 18 + t * 92 + (rand() - 0.5) * 26;
      ctx.fillStyle = `rgba(255, ${Math.round(215 - t * 65)}, ${Math.round(135 - t * 55)}, ${0.55 - t * 0.32})`;
      ctx.fillRect(W * 0.54 - halfW + (rand() - 0.5) * 24, y, halfW * 2, 3.2 + t * 2.5);
    }
  }

  // Subtle archival woven-linen canvas texture overlay
  ctx.fillStyle = 'rgba(255,250,240,0.035)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = 'rgba(40,32,24,0.025)';
  for (let x = 0; x < W; x += 4) ctx.fillRect(x, 0, 1, H);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return uploadAndReleaseCanvasTexture(tex);
}

// 15. Multi-layered Volumetric Hawaiian Trade-Wind Cumulus Texture (512x512)
export function createCloudTexture(): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const n = makeNoise2D(1516, 32);
  const img = ctx.createImageData(S, S);

  // Soft volumetric cumulus silhouette: billowy sunlit crown + softly flattened shaded base
  const puffs: [number, number, number, number][] = [
    [0.50, 0.56, 0.28, 0.16],
    [0.34, 0.58, 0.22, 0.14],
    [0.67, 0.59, 0.22, 0.14],
    [0.21, 0.62, 0.15, 0.10],
    [0.79, 0.62, 0.15, 0.10],
    [0.42, 0.44, 0.18, 0.16],
    [0.57, 0.46, 0.17, 0.15],
    [0.50, 0.36, 0.14, 0.13],
  ];

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      let d = 0;
      for (const [px, py, rx, ry] of puffs) {
        const dx = (u - px) / rx;
        const dy = (v - py) / ry;
        const r2 = dx * dx + dy * dy;
        if (r2 < 1.0) {
          const w = 1.0 - r2;
          d += w * w * 0.68;
        }
      }
      const wisp = fbm(n, u * 7.5, v * 7.5, 4);
      const density = Math.max(0, Math.min(1, (d + (wisp - 0.44) * 0.55) * 1.15 - 0.18));
      // Flatten underside slightly like real trade-wind cumulus condensation level
      const baseCut = v > 0.68 ? Math.max(0, 1 - (v - 0.68) * 6.5) : 1.0;
      const alpha = Math.pow(density * baseCut, 1.15);

      // Sunlit bright crown -> soft cool-silver belly shading
      const topLight = Math.max(0, Math.min(1, (0.72 - v) * 2.2 + (wisp - 0.45) * 0.4));
      const shade = 0.78 + topLight * 0.22;

      const idx = (y * S + x) * 4;
      img.data[idx] = clamp255(255 * shade);
      img.data[idx + 1] = clamp255(252 * shade);
      img.data[idx + 2] = clamp255((244 + (1 - topLight) * 11) * shade);
      img.data[idx + 3] = clamp255(alpha * 235);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return uploadAndReleaseCanvasTexture(tex);
}

// 16. Photographic Pupukea / Ko'olau Volcanic Ridgeline & Layered Tropical Canopy PBR (1.4.jpg & IMG_1354.jpeg)
function createMountainCanopyPBR(aniso: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const n1 = makeNoise2D(1616, 32);
  const n2 = makeNoise2D(1617, 64);
  const n3 = makeNoise2D(1618, 128);
  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const macro = fbm(n1, u * 9, v * 9, 4);
      const canopy = fbm(n2, u * 44, v * 44, 3);
      const crown = n3(u * 120, v * 120);
      // Deeply eroded vertical Ko'olau volcanic pali flutes
      const flute = Math.pow(Math.abs(fbm(n1, u * 18 + 3.1, v * 4.8, 4) - 0.5) * 2, 0.72);
      // Sunlit grassy volcanic ridge clearings & warm red-brown Hawaiian soil strata
      const grassy = Math.max(0, (fbm(n2, u * 14 + 5.2, v * 14, 3) - 0.56) * 2.8);
      // Silvery-sage kukui nut clusters nestled in moist ravines
      const kukui = Math.max(0, (fbm(n2, u * 24 + 1.7, v * 24, 3) - 0.60) * 3.0);
      // Exposed dark volcanic basalt cliff faces on steep ridge creases
      const basalt = flute < 0.22 ? Math.min(1, (0.22 - flute) * 3.8) : 0;
      const strata = Math.sin(v * 95 + macro * 14) * 0.5 + 0.5;

      // Deep pine-olive-emerald canopy (more natural, less neon green)
      let r = 34 + macro * 34 + canopy * 26 + crown * 12 + grassy * 48 + kukui * 46 - (1 - flute) * 20;
      let g = 56 + macro * 42 + canopy * 34 + crown * 16 + grassy * 46 + kukui * 52 - (1 - flute) * 26;
      let b = 28 + macro * 18 + canopy * 14 + crown * 8 + grassy * 16 + kukui * 38 - (1 - flute) * 12;

      // Blend dark charcoal-ochre volcanic basalt strata on sheer pali faces
      const br = 68 + strata * 26 + canopy * 14;
      const bg = 62 + strata * 20 + canopy * 12;
      const bb = 56 + strata * 16 + canopy * 10;
      r = r * (1 - basalt) + br * basalt;
      g = g * (1 - basalt) + bg * basalt;
      b = b * (1 - basalt) + bb * basalt;

      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
      aImg.data[idx + 3] = 255;

      const hVal = clamp255(flute * 135 + canopy * 75 + crown * 40);
      hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = hVal;
      hImg.data[idx + 3] = 255;

      const rVal = clamp255(232 - basalt * 28 + (1 - crown) * 16);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normal = heightToNormalCanvas(height, 2.8);

  return {
    map: finalizeTexture(albedo, aniso, true, 6, 4),
    normalMap: finalizeTexture(normal, aniso, false, 6, 4),
    roughnessMap: finalizeTexture(rough, aniso, false, 6, 4),
  };
}

// 17. Napo'onala Place Crushed-Coral Gravel Motor Court PBR with Subtle Driven Wheel Tracks (2048x2048 Micro-Grain)
function createMotorCourtPBR(aniso: number): PBRMaps {
  const S = 2048;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(1717);
  const nBroad = makeNoise2D(1721, 16);
  const nFine = makeNoise2D(1733, 128);

  const img = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);
  const d = img.data;
  const hd = hImg.data;
  const rd = rImg.data;

  // Plane spans world x = -32.0..-11.6 (u = 0..1), z = 6.5..30.5 (v = 0..1, top of canvas = garage apron z = 6.5)
  // Exact 3 inland garage bay centers: x = -19.8 (u=0.598), -16.15 (u=0.777), -12.5 (u=0.956)
  const bayUs = [0.598, 0.777, 0.956];
  const halfAxleU = 0.041; // ~0.84 m half-track width on 20.4 m span

  for (let y = 0; y < S; y++) {
    const v = y / S; // 0 = garage apron, 1 = Napo'onala Place street entry
    const vFade = Math.min(1, v / 0.05) * Math.min(1, (1 - v) / 0.07);
    const vPow = Math.pow(v, 1.3) * 0.65;
    const vSin = Math.sin(v * Math.PI) * 0.018;
    const apronShade = Math.max(0, 1 - v / 0.045) * 14;
    const c0 = bayUs[0] + (0.64 - bayUs[0]) * vPow - vSin;
    const c1 = bayUs[1] + (0.64 - bayUs[1]) * vPow;
    const c2 = bayUs[2] + (0.64 - bayUs[2]) * vPow + vSin;

    for (let x = 0; x < S; x++) {
      const u = x / S;
      const idx = (y * S + x) * 4;
      const broad = nBroad(u * 7.0, v * 5.5);
      const fine = nFine(u * 76.0, v * 64.0);

      // Compute recessed dual-wheel tire track compaction curving from Napo'onala Place into all 3 garage bays
      let trackWeight = 0;
      let crownWeight = 0;
      for (let b = 0; b < 3; b++) {
        const centerU = b === 0 ? c0 : b === 1 ? c1 : c2;
        const dLeft = Math.abs(u - (centerU - halfAxleU));
        const dRight = Math.abs(u - (centerU + halfAxleU));
        const dTire = dLeft < dRight ? dLeft : dRight;
        const dCenter = Math.abs(u - centerU);
        const w = Math.exp(-(dTire * dTire) / 0.000289) * vFade * (b === 1 ? 1.0 : 0.82);
        const cw = Math.exp(-(dCenter * dCenter) / 0.000484) * vFade * 0.45;
        if (w > trackWeight) trackWeight = w;
        if (cw > crownWeight) crownWeight = cw;
      }

      // Micro-sand grit noise (1px) for ultra-crisp foreground readability
      const grit = (rand() - 0.5) * 18;
      // Darker compacted golden-taupe coral sand inside wheel ruts; paler raised loose gravel outside & on crown
      const shade = (broad - 0.5) * 22 + (fine - 0.5) * 24 + grit - trackWeight * 28 + crownWeight * 10 - apronShade;
      d[idx] = clamp255(184 + shade + trackWeight * 3);
      d[idx + 1] = clamp255(171 + shade - trackWeight * 2);
      d[idx + 2] = clamp255(150 + shade - trackWeight * 10);
      d[idx + 3] = 255;

      const hv = clamp255(130 + (fine - 0.5) * 66 + grit * 1.4 - trackWeight * 36 + crownWeight * 16);
      hd[idx] = hd[idx + 1] = hd[idx + 2] = hv;
      hd[idx + 3] = 255;

      const rv = clamp255(236 - trackWeight * 18 + (fine - 0.5) * 22);
      rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }

  // 220,000 fine 1-2 cm angular Oahu crushed-coral limestone & dark volcanic-basalt micro-aggregate chips
  // Written directly to pixel buffers for razor-sharp 2048px micro-grain with fast startup
  for (let i = 0; i < 220000; i++) {
    const cx = (rand() * (S - 4) + 1) | 0;
    const cy = (rand() * (S - 4) + 1) | 0;
    const w = 1 + ((rand() * 2.15) | 0); // 1..3 px (~1.0..2.8 cm physical chip)
    const h = 1 + ((rand() * 2.15) | 0);
    const pick = rand();
    const dv = (rand() - 0.5) * 34;
    let cr: number, cg: number, cb: number, ch: number, alpha: number;
    if (pick > 0.36) {
      // Warm cream/ochre crushed coral-limestone chip
      cr = clamp255(218 + dv);
      cg = clamp255(204 + dv * 0.94);
      cb = clamp255(180 + dv * 0.85);
      ch = clamp255(198 + dv * 0.7);
      alpha = 0.76;
    } else if (pick > 0.14) {
      // Weathered mid-dark Oahu volcanic basalt chip
      cr = clamp255(98 + dv * 0.5);
      cg = clamp255(92 + dv * 0.5);
      cb = clamp255(86 + dv * 0.5);
      ch = clamp255(88 + dv * 0.5);
      alpha = 0.70;
    } else {
      // Crisp deep-charcoal lava-rock micro-fleck
      cr = clamp255(60 + dv * 0.35);
      cg = clamp255(56 + dv * 0.35);
      cb = clamp255(52 + dv * 0.35);
      ch = clamp255(62 + dv * 0.4);
      alpha = 0.76;
    }
    const invA = 1 - alpha;
    for (let dy = 0; dy < h; dy++) {
      const row = (cy + dy) * S;
      for (let dx = 0; dx < w; dx++) {
        // Clip one corner on 3x3 chips to keep angular faceted silhouette
        if (w === 3 && h === 3 && ((dx === 0 && dy === 0) || (dx === 2 && dy === 2))) continue;
        const p = (row + cx + dx) * 4;
        d[p] = (d[p] * invA + cr * alpha) | 0;
        d[p + 1] = (d[p + 1] * invA + cg * alpha) | 0;
        d[p + 2] = (d[p + 2] * invA + cb * alpha) | 0;
        const nh = (hd[p] * 0.4 + ch * 0.6) | 0;
        hd[p] = hd[p + 1] = hd[p + 2] = nh;
      }
    }
  }

  aCtx.putImageData(img, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, 1, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.55), aniso, false, 1, 1),
    roughnessMap: finalizeTexture(rough, aniso, false, 1, 1),
  };
}

// 18. Live-Edge Hawaiian Monkeypod / Suar Wood Slab PBR (1024x1024 — golden sapwood edges -> rich chocolate-walnut heartwood)
function createMonkeypodSlabPBR(aniso: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const nGrain = makeNoise2D(1801, 20);
  const nEdge = makeNoise2D(1819, 10);
  const nPore = makeNoise2D(1831, 96);

  const img = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);
  const d = img.data;
  const hd = hImg.data;
  const rd = rImg.data;

  for (let y = 0; y < S; y++) {
    const v = y / S; // across slab width (0 & 1 = live sapwood edges, 0.5 = heartwood center)
    const distFromEdge = Math.min(v, 1 - v);
    for (let x = 0; x < S; x++) {
      const u = x / S; // along slab length
      const idx = (y * S + x) * 4;

      // Sinuous live-edge sapwood-to-heartwood transition boundary
      const edgeWave = (nEdge(u * 4.5, v * 2.0) - 0.5) * 0.065;
      const sapBand = 0.145 + edgeWave;
      // 0 = golden sapwood outer edge, 1 = deep chocolate heartwood interior
      const heartMix = Math.max(0, Math.min(1, (distFromEdge - sapBand * 0.65) / 0.085));

      // Sweeping cathedral grain waves & subtle monkeypod chatoyancy
      const warp = nGrain(u * 2.6, v * 5.2) * 3.8 + nGrain(u * 6.5, v * 14.0) * 0.9;
      const ring = 0.5 + 0.5 * Math.sin((v * 26.0 + warp) * Math.PI);
      const fineStreak = nPore(u * 22.0, v * 92.0);
      const chatoyancy = 0.5 + 0.5 * Math.sin(u * 18.0 + nGrain(u * 3.2, v * 3.2) * 4.0);

      // Sapwood (warm golden honey #d4a058) -> Heartwood (deep oil-rubbed chocolate walnut #462512 with amber veins)
      const sapR = 210 + (ring - 0.5) * 28 + (chatoyancy - 0.5) * 16;
      const sapG = 158 + (ring - 0.5) * 22 + (chatoyancy - 0.5) * 12;
      const sapB = 86 + (ring - 0.5) * 14 + (chatoyancy - 0.5) * 6;

      const heartR = 86 + (ring - 0.5) * 44 + (chatoyancy - 0.5) * 22 - (1 - fineStreak) * 14;
      const heartG = 45 + (ring - 0.5) * 26 + (chatoyancy - 0.5) * 13 - (1 - fineStreak) * 10;
      const heartB = 20 + (ring - 0.5) * 13 + (chatoyancy - 0.5) * 6 - (1 - fineStreak) * 6;

      // Crisp dark mineral transition line right where golden sapwood meets dark heartwood
      const seamDip = Math.exp(-Math.pow((heartMix - 0.5) / 0.15, 2)) * 24;

      d[idx] = clamp255(sapR * (1 - heartMix) + heartR * heartMix - seamDip);
      d[idx + 1] = clamp255(sapG * (1 - heartMix) + heartG * heartMix - seamDip * 0.85);
      d[idx + 2] = clamp255(sapB * (1 - heartMix) + heartB * heartMix - seamDip * 0.7);
      d[idx + 3] = 255;

      const hv = clamp255(128 + (ring - 0.5) * 34 + (fineStreak - 0.5) * 24);
      hd[idx] = hd[idx + 1] = hd[idx + 2] = hv;
      hd[idx + 3] = 255;

      const rv = clamp255(104 + (1 - ring) * 22 + (1 - fineStreak) * 24);
      rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }
  aCtx.putImageData(img, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, 1, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 0.9), aniso, false, 1, 1),
    roughnessMap: finalizeTexture(rough, aniso, false, 1, 1),
  };
}

// 19. Woven Natural Rattan Cane Backrest PBR (512x512 — traditional coastal octagonal/hexagonal cane weave)
function createRattanCanePBR(aniso: number): PBRMaps {
  const S = 512;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(1909);

  // Dark warm recessed interstices between woven cane strands
  aCtx.fillStyle = '#4e3923';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#242424';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, S, S);

  const pitch = 32; // 16 cells across 512px -> crisp woven cane scale
  const drawStrand = (x1: number, y1: number, x2: number, y2: number, w: number, toneShift: number) => {
    aCtx.strokeStyle = 'rgb(' + clamp255(204 + toneShift) + ',' + clamp255(168 + toneShift * 0.85) + ',' + clamp255(112 + toneShift * 0.65) + ')';
    aCtx.lineWidth = w;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    // Subtle specular crown along strand center
    aCtx.strokeStyle = 'rgba(240, 214, 166, 0.38)';
    aCtx.lineWidth = Math.max(1.2, w * 0.34);
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    hCtx.strokeStyle = '#dcdcdc';
    hCtx.lineWidth = w;
    hCtx.beginPath();
    hCtx.moveTo(x1, y1);
    hCtx.lineTo(x2, y2);
    hCtx.stroke();

    rCtx.strokeStyle = '#9e9e9e';
    rCtx.lineWidth = w;
    rCtx.beginPath();
    rCtx.moveTo(x1, y1);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();
  };

  // Horizontal & vertical cane strands
  for (let i = 0; i <= S; i += pitch) {
    drawStrand(0, i, S, i, 7.2, (rand() - 0.5) * 18);
    drawStrand(i, 0, i, S, 7.2, (rand() - 0.5) * 18);
  }
  // Diagonal cross-strands forming classic coastal hexagonal/octagonal cane webbing
  for (let offset = -S; offset <= S * 2; offset += pitch) {
    drawStrand(offset, 0, offset + S, S, 5.4, (rand() - 0.5) * 20);
    drawStrand(offset, 0, offset - S, S, 5.4, (rand() - 0.5) * 20);
  }

  return {
    map: finalizeTexture(albedo, aniso, true, 3.2, 1.4),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.5), aniso, false, 3.2, 1.4),
    roughnessMap: finalizeTexture(rough, aniso, false, 3.2, 1.4),
  };
}


// 15. Backlit Ocean-Teal Sea-Glass Kitchen Backsplash PBR (Levy_view2_c3-3.jpg & Levy_Stairs_View3)
function createSeaGlassBacksplashPBR(aniso: number): PBRMaps {
  const S = 512;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(1599);
  const n = makeNoise2D(1601, 24);

  const cols = 8;
  const rows = 4;
  const cw = S / cols;
  const rh = S / rows;

  aCtx.fillStyle = '#0d3642';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#484848';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#383838';
  rCtx.fillRect(0, 0, S, S);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * rh;
      const v = (rand() - 0.5) * 28;
      const grad = aCtx.createLinearGradient(x, y, x + cw, y + rh);
      grad.addColorStop(0, 'rgb(' + clamp255(24 + v * 0.4) + ',' + clamp255(116 + v) + ',' + clamp255(142 + v) + ')');
      grad.addColorStop(0.5, 'rgb(' + clamp255(36 + v * 0.5) + ',' + clamp255(142 + v) + ',' + clamp255(166 + v) + ')');
      grad.addColorStop(1, 'rgb(' + clamp255(18 + v * 0.3) + ',' + clamp255(94 + v) + ',' + clamp255(126 + v) + ')');
      aCtx.fillStyle = grad;
      aCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4);

      // Subtle translucent sea-glass clouding
      for (let s = 0; s < 5; s++) {
        const sx = x + 8 + rand() * (cw - 16);
        const sy = y + 8 + rand() * (rh - 16);
        const nv = n(sx * 0.04, sy * 0.04);
        aCtx.fillStyle = nv > 0.5 ? 'rgba(130, 224, 232, 0.12)' : 'rgba(10, 52, 74, 0.14)';
        aCtx.beginPath();
        aCtx.ellipse(sx, sy, 12 + rand() * 18, 8 + rand() * 12, rand() * Math.PI, 0, Math.PI * 2);
        aCtx.fill();
      }

      hCtx.fillStyle = '#dcdcdc';
      hCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      const rv = Math.round(32 + rand() * 18);
      rCtx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
      rCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }

  return {
    map: finalizeTexture(albedo, aniso, true, 2.5, 1.0),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.4), aniso, false, 2.5, 1.0),
    roughnessMap: finalizeTexture(rough, aniso, false, 2.5, 1.0),
  };
}

export interface MaterialLibrary {
  teakDeck: THREE.MeshStandardMaterial;
  teakDeckDiag: THREE.MeshStandardMaterial;
  teakDeckWorld: THREE.MeshStandardMaterial;
  interiorWood: THREE.MeshStandardMaterial;
  hardwoodFloor: THREE.MeshStandardMaterial;
  stairWood: THREE.MeshStandardMaterial;
  curlyKoa: THREE.MeshPhysicalMaterial;
  monkeypodSlab: THREE.MeshPhysicalMaterial;
  rattanCane: THREE.MeshStandardMaterial;
  coralStone: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  cedarTG: THREE.MeshStandardMaterial;
  cedarSidingWorld: THREE.MeshStandardMaterial;
  cedarCeiling: THREE.MeshStandardMaterial;
  glulam: THREE.MeshStandardMaterial;
  copperRoof: THREE.MeshStandardMaterial;
  copperSeamRib: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  quartzite: THREE.MeshPhysicalMaterial;
  aquaBacksplash: THREE.MeshPhysicalMaterial;
  seagrassRug: THREE.MeshStandardMaterial;
  boucleLinen: THREE.MeshStandardMaterial;
  outdoorSunbrella: THREE.MeshStandardMaterial;
  sand: THREE.MeshStandardMaterial;
  steppingDrive: THREE.MeshStandardMaterial;
  bronzeMetal: THREE.MeshStandardMaterial;
  brushedBrass: THREE.MeshStandardMaterial;
  stainlessSteel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  architecturalGlass: THREE.MeshPhysicalMaterial;
  balustradeGlass: THREE.MeshPhysicalMaterial;
  mirrorGlass: THREE.MeshPhysicalMaterial;
  plasterWhite: THREE.MeshStandardMaterial;
  limePlaster: THREE.MeshStandardMaterial;
  palmBark: THREE.MeshStandardMaterial;
  tubPorcelain: THREE.MeshPhysicalMaterial;
  poolTile: THREE.MeshStandardMaterial;
  coveGlow: THREE.MeshStandardMaterial;
  basaltRock: THREE.MeshStandardMaterial;
  mountainCanopy: THREE.MeshStandardMaterial;
  motorCourt: THREE.MeshStandardMaterial;
  tropicalLawn: THREE.MeshStandardMaterial;
  mossRock: THREE.MeshStandardMaterial;
  poolWeirMosaic: THREE.MeshPhysicalMaterial;
  waterlineMosaic: THREE.MeshPhysicalMaterial;
  aoShadow: THREE.MeshBasicMaterial;
}


// Round 22: Hand-Troweled Hawaiian Lime Plaster (512x512) — warm #ebe4d8 mineral movement for Bath 31 clerestory frieze
function createLimePlasterPBR(aniso: number): PBRMaps {
  const S = 512;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const n1 = makeNoise2D(2201, 12);
  const n2 = makeNoise2D(2202, 36);
  const n3 = makeNoise2D(2203, 96);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      // Sweeping hand-trowel mineral arcs
      const trowel = fbm(n1, u * 4.2 + Math.sin(v * Math.PI * 2) * 0.25, v * 3.0, 3);
      const cloud = fbm(n2, u * 9.0, v * 6.5, 2);
      const grit = n3(u * 64, v * 64);

      const shade = (trowel - 0.5) * 14 + (cloud - 0.5) * 8 + (grit - 0.5) * 5;
      const idx = (y * S + x) * 4;
      // Base #ebe4d8 -> (235, 228, 216)
      aImg.data[idx] = clamp255(235 + shade);
      aImg.data[idx + 1] = clamp255(228 + shade * 0.96);
      aImg.data[idx + 2] = clamp255(216 + shade * 0.90);
      aImg.data[idx + 3] = 255;

      const hv = clamp255(132 + (trowel - 0.5) * 44 + (cloud - 0.5) * 24 + (grit - 0.5) * 18);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      const rv = clamp255(224 + (0.5 - trowel) * 18 + (grit - 0.5) * 14);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, 2.4, 1.0),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.4), aniso, false, 2.4, 1.0),
    roughnessMap: finalizeTexture(rough, aniso, false, 2.4, 1.0),
  };
}

// Round 22: High-Relief Ringed Hawaiian Coconut Palm Bark PBR (1024x1024)
// u = circumferential wrap, v = vertical trunk height; fibrous leaf-scar rings, shadowed undercuts & vertical fissures
function createPalmBarkPBR(aniso: number, repeatX: number, repeatY: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(2209);
  const nMacro = makeNoise2D(2210, 16);
  const nRing = makeNoise2D(2211, 24);
  const nFib = makeNoise2D(2212, 96);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const ringCount = 24;
  const ringTone = new Float32Array(ringCount);
  const ringPhase = new Float32Array(ringCount);
  for (let i = 0; i < ringCount; i++) {
    ringTone[i] = (rand() - 0.5) * 26;
    ringPhase[i] = rand() * Math.PI * 2;
  }

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      // Organic wavy horizontal leaf-scar ring position around circumference
      const wobble = (nRing(u * 4.0, v * 10.0) - 0.5) * 0.014 + Math.sin(u * Math.PI * 2) * 0.004;
      const vRing = ((v + wobble) % 1 + 1) % 1;
      const ringFloat = vRing * ringCount;
      const rIdx = Math.floor(ringFloat) % ringCount;
      const rFrac = ringFloat - Math.floor(ringFloat);

      // Asymmetric leaf-scar profile: deep shadowed undercut crease (0..0.16), raised weathered lip (0.16..0.34), fibrous band (0.34..1.0)
      let ringH = 0;
      let ringShade = 0;
      if (rFrac < 0.16) {
        const t = rFrac / 0.16;
        const trough = Math.sin(t * Math.PI);
        ringH = -78 * trough;
        ringShade = -44 * trough;
      } else if (rFrac < 0.34) {
        const t = (rFrac - 0.16) / 0.18;
        const lip = Math.sin(t * Math.PI);
        ringH = 42 * lip;
        ringShade = 22 * lip;
      } else {
        const t = (rFrac - 0.34) / 0.66;
        ringH = 8 * (1 - t) - 6 * t;
        ringShade = 5 * (1 - t) - 6 * t;
      }

      // Vertical bark fissures & fibrous coastal weathering
      const fissureNoise = nFib(u * 58, v * 11 + ringPhase[rIdx] * 0.1);
      const fissure = fissureNoise < 0.24 ? -Math.pow((0.24 - fissureNoise) / 0.24, 1.5) : 0;
      const microFib = (nFib(u * 120, v * 28) - 0.5) * 18;
      const lichenPatch = Math.max(0, fbm(nMacro, u * 5.0, v * 5.0, 3) - 0.62) * 2.2;

      const baseTone = ringTone[rIdx] + ringShade + fissure * 38 + microFib;
      // Weathered Hawaiian silver-taupe / warm grey coconut bark (#8f8476)
      const r = 144 + baseTone + lichenPatch * 20;
      const g = 135 + baseTone * 0.94 + lichenPatch * 24;
      const b = 122 + baseTone * 0.88 + lichenPatch * 14;

      const idx = (y * S + x) * 4;
      aImg.data[idx] = clamp255(r);
      aImg.data[idx + 1] = clamp255(g);
      aImg.data[idx + 2] = clamp255(b);
      aImg.data[idx + 3] = 255;

      const hv = clamp255(138 + ringH + fissure * 64 + microFib * 1.1);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      const rv = clamp255(222 - ringShade * 0.35 - fissure * 24 + (0.5 - nFib(u * 80, v * 24)) * 16);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 4.4), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

function clonePBR(src: PBRMaps, repeatX: number, repeatY: number, rotation = 0): PBRMaps {
  const cloneTex = (t: THREE.CanvasTexture) => {
    const c = t.clone();
    c.repeat.set(repeatX, repeatY);
    c.rotation = rotation;
    // Shares already-uploaded GPU texture source — do NOT set needsUpdate = true
    return c;
  };
  return {
    map: cloneTex(src.map),
    normalMap: cloneTex(src.normalMap),
    roughnessMap: cloneTex(src.roughnessMap),
  };
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  activeRenderer = renderer;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const teak = createTeakDeckPBR(aniso, 4, 4);
  const teakDiag = clonePBR(teak, 3.5, 3.5, Math.PI / 4);
  const teakDiagMap = teakDiag.map;
  const teakDiagNorm = teakDiag.normalMap;
  const teakDiagRough = teakDiag.roughnessMap;

  // World-space 1:1 repeat honey-teak maps for uniform physical plank width across all lanai bays
  const teakWorld = clonePBR(teak, 1, 1);
  const teakWorldMap = teakWorld.map;
  const teakWorldNorm = teakWorld.normalMap;
  const teakWorldRough = teakWorld.roughnessMap;

  const intWood = createInteriorWoodPBR(aniso, 4, 4);
  const hwFloor = createWidePlankHardwoodPBR(aniso);
  const stWood = createStairWoodPBR(aniso, 1.8, 1.2);
  const seaGlass = createSeaGlassBacksplashPBR(aniso);
  const koa = createCurlyKoaPBR(aniso, 2, 1.5);
  const coral = createCoralStonePBR(aniso, 2, 2);
  const conc = createConcretePBR(aniso, 1, 2);
  const cedar = createCedarTGPBR(aniso, 3, 3);
  const cedarWorld = clonePBR(cedar, 1, 1);
  const cedarCeil = clonePBR(cedar, 5, 4);
  const copper = createCopperRoofPBR(aniso, 5, 5);
  const slate = createSlateRoofPBR(aniso, 4, 4);
  const quartz = createQuartzitePBR(aniso);
  const seagrass = createSeagrassPBR(aniso);
  const mirrorReflTex = createMirrorReflectionTex(aniso);
  const linen = createLinenPBR(aniso);
  const outdoorSunbrella = createOutdoorSunbrellaPBR(aniso);
  const sand = createSandPBR(aniso);
  const stepping = createSteppingStonePBR(aniso);
  const tropicalGrass = createTropicalGrassPBR(aniso, 32, 12);
  const mossRock = createMossRockPBR(aniso, 4.5, 1.1);
  const poolWeir = createPoolWeirMosaicPBR(aniso);
  const waterlinePBR = createWaterlineMosaicPBR(aniso);
  const mtnPBR = createMountainCanopyPBR(aniso);
  const courtPBR = createMotorCourtPBR(aniso);
  const monkeypodPBR = createMonkeypodSlabPBR(aniso);
  const rattanPBR = createRattanCanePBR(aniso);
  const limePlasterPBR = createLimePlasterPBR(aniso);
  const palmBarkPBR = createPalmBarkPBR(aniso, 1.0, 2.8);
  const aoTex = createContactShadowTexture();

  const [ptC, ptCtx] = makeCanvas(256);
  const rand = mulberry32(1515);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const d = (rand() - 0.5) * 28;
      ptCtx.fillStyle = 'rgb(' + ((22 + d * 0.4) | 0) + ',' + ((162 + d) | 0) + ',' + ((182 + d) | 0) + ')';
      ptCtx.fillRect(x + 1, y + 1, 14, 14);
    }
  }
  const poolTileTex = finalizeTexture(ptC, aniso, true, 10, 4);

  return {
    teakDeck: new THREE.MeshStandardMaterial({
      map: teak.map,
      color: new THREE.Color('#f7efe3'),
      normalMap: teak.normalMap,
      normalScale: new THREE.Vector2(1.18, 1.18),
      roughnessMap: teak.roughnessMap,
      roughness: 0.70,
      metalness: 0.04,
      envMapIntensity: 0.45,
    }),
    teakDeckDiag: new THREE.MeshStandardMaterial({
      map: teakDiagMap,
      color: new THREE.Color('#f5ece0'),
      normalMap: teakDiagNorm,
      normalScale: new THREE.Vector2(1.22, 1.22),
      roughnessMap: teakDiagRough,
      roughness: 0.66,
      metalness: 0.04,
      envMapIntensity: 0.46,
    }),
    teakDeckWorld: new THREE.MeshStandardMaterial({
      map: teakWorldMap,
      color: new THREE.Color('#f7efe3'),
      normalMap: teakWorldNorm,
      normalScale: new THREE.Vector2(1.20, 1.20),
      roughnessMap: teakWorldRough,
      roughness: 0.67,
      metalness: 0.04,
      envMapIntensity: 0.45,
    }),
    interiorWood: new THREE.MeshStandardMaterial({
      map: intWood.map,
      normalMap: intWood.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: intWood.roughnessMap,
      roughness: 0.62,
      metalness: 0.03,
      envMapIntensity: 0.35,
    }),
    hardwoodFloor: new THREE.MeshStandardMaterial({
      map: hwFloor.map,
      normalMap: hwFloor.normalMap,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughnessMap: hwFloor.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
      envMapIntensity: 0.36,
    }),
    stairWood: new THREE.MeshStandardMaterial({
      map: stWood.map,
      normalMap: stWood.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: stWood.roughnessMap,
      roughness: 0.48,
      metalness: 0.03,
      envMapIntensity: 0.55,
    }),
    curlyKoa: new THREE.MeshPhysicalMaterial({
      map: koa.map,
      normalMap: koa.normalMap,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: koa.roughnessMap,
      roughness: 0.32,
      metalness: 0.05,
      clearcoat: 0.46,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.62,
    }),
    coralStone: new THREE.MeshStandardMaterial({
      map: coral.map,
      normalMap: coral.normalMap,
      normalScale: new THREE.Vector2(1.32, 1.32),
      roughnessMap: coral.roughnessMap,
      roughness: 0.87,
      metalness: 0.02,
      envMapIntensity: 0.30,
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: conc.map,
      normalMap: conc.normalMap,
      normalScale: new THREE.Vector2(1.82, 1.82),
      roughnessMap: conc.roughnessMap,
      roughness: 0.89,
      metalness: 0.02,
      envMapIntensity: 0.50,
    }),
    cedarTG: new THREE.MeshStandardMaterial({
      map: cedar.map,
      normalMap: cedar.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: cedar.roughnessMap,
      roughness: 0.76,
      metalness: 0.01,
      envMapIntensity: 0.24,
    }),
    cedarSidingWorld: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#deb78c'),
      map: cedarWorld.map,
      normalMap: cedarWorld.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: cedarWorld.roughnessMap,
      roughness: 0.74,
      metalness: 0.01,
      envMapIntensity: 0.36,
    }),
    cedarCeiling: new THREE.MeshStandardMaterial({
      map: cedarCeil.map,
      normalMap: cedarCeil.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: cedarCeil.roughnessMap,
      color: new THREE.Color('#d6a87c'),
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.14,
    }),
    glulam: new THREE.MeshStandardMaterial({
      map: cedar.map,
      normalMap: cedar.normalMap,
      color: new THREE.Color('#c88c52'),
      roughness: 0.58,
      metalness: 0.03,
      envMapIntensity: 0.82,
    }),
    copperRoof: new THREE.MeshStandardMaterial({
      map: copper.map,
      normalMap: copper.normalMap,
      normalScale: new THREE.Vector2(1.65, 1.65),
      roughnessMap: copper.roughnessMap,
      roughness: 0.42,
      metalness: 0.58,
      envMapIntensity: 1.15,
    }),
    copperSeamRib: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2f4840'),
      roughness: 0.34,
      metalness: 0.68,
      envMapIntensity: 1.28,
    }),
    slateRoof: new THREE.MeshStandardMaterial({
      map: slate.map,
      normalMap: slate.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: slate.roughnessMap,
      roughness: 0.68,
      metalness: 0.14,
      envMapIntensity: 0.95,
    }),
    quartzite: new THREE.MeshPhysicalMaterial({
      map: quartz.map,
      normalMap: quartz.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: quartz.roughnessMap,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.44,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.22,
    }),
    aquaBacksplash: new THREE.MeshPhysicalMaterial({
      map: seaGlass.map,
      normalMap: seaGlass.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: seaGlass.roughnessMap,
      emissive: new THREE.Color('#0f5666'),
      emissiveIntensity: 0.42,
      roughness: 0.14,
      metalness: 0.06,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
    }),
    seagrassRug: new THREE.MeshStandardMaterial({
      map: seagrass.map,
      normalMap: seagrass.normalMap,
      normalScale: new THREE.Vector2(1.6, 1.6),
      roughnessMap: seagrass.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.30,
    }),
    boucleLinen: new THREE.MeshStandardMaterial({
      map: linen.map,
      normalMap: linen.normalMap,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: linen.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.28,
    }),
    outdoorSunbrella: new THREE.MeshStandardMaterial({
      map: outdoorSunbrella.map,
      normalMap: outdoorSunbrella.normalMap,
      normalScale: new THREE.Vector2(1.85, 1.85),
      roughnessMap: outdoorSunbrella.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.22,
    }),
    sand: new THREE.MeshStandardMaterial({
      map: sand.map,
      normalMap: sand.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: sand.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.55,
    }),
    steppingDrive: new THREE.MeshStandardMaterial({
      map: stepping.map,
      normalMap: stepping.normalMap,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: stepping.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.34,
    }),
    bronzeMetal: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#342a24'),
      roughness: 0.36,
      metalness: 0.82,
      envMapIntensity: 1.2,
    }),
    brushedBrass: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cfa55b'),
      roughness: 0.24,
      metalness: 0.9,
      envMapIntensity: 1.35,
    }),
    stainlessSteel: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d9dfe4'),
      roughness: 0.18,
      metalness: 0.94,
      envMapIntensity: 1.4,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#232629'),
      roughness: 0.45,
      metalness: 0.85,
    }),
    architecturalGlass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#bfe0e4'),
      transparent: true,
      opacity: 0.15,
      roughness: 0.025,
      metalness: 0.05,
      ior: 1.52,
      reflectivity: 0.95,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.55,
      depthWrite: false,
    }),
    balustradeGlass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#b8dce0'),
      transparent: true,
      opacity: 0.14,
      roughness: 0.02,
      metalness: 0.04,
      ior: 1.52,
      reflectivity: 0.96,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    mirrorGlass: new THREE.MeshPhysicalMaterial({
      map: mirrorReflTex,
      color: new THREE.Color('#ebe5dc'),
      roughness: 0.24,
      metalness: 0.40,
      clearcoat: 0.14,
      clearcoatRoughness: 0.36,
      envMapIntensity: 0.46,
    }),
    plasterWhite: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f3ede2'),
      roughness: 0.93,
      metalness: 0.0,
      envMapIntensity: 0.16,
    }),
    limePlaster: new THREE.MeshStandardMaterial({
      map: limePlasterPBR.map,
      normalMap: limePlasterPBR.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: limePlasterPBR.roughnessMap,
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.14,
    }),
    palmBark: new THREE.MeshStandardMaterial({
      map: palmBarkPBR.map,
      normalMap: palmBarkPBR.normalMap,
      normalScale: new THREE.Vector2(1.8, 1.8),
      roughnessMap: palmBarkPBR.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.18,
    }),
    tubPorcelain: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#faf8f4'),
      roughness: 0.14,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.3,
    }),
    poolTile: new THREE.MeshStandardMaterial({
      map: poolTileTex,
      roughness: 0.35,
      metalness: 0.08,
      envMapIntensity: 0.9,
    }),
    coveGlow: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fff6e2'),
      emissive: new THREE.Color('#ffd082'),
      emissiveIntensity: 2.85,
      roughness: 0.25,
    }),
    basaltRock: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#474542'),
      normalMap: coral.normalMap,
      roughness: 0.92,
      metalness: 0.04,
    }),
    mountainCanopy: new THREE.MeshStandardMaterial({
      map: mtnPBR.map,
      normalMap: mtnPBR.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: mtnPBR.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
      vertexColors: true,
      envMapIntensity: 0.22,
    }),
    motorCourt: new THREE.MeshStandardMaterial({
      map: courtPBR.map,
      normalMap: courtPBR.normalMap,
      normalScale: new THREE.Vector2(1.85, 1.85),
      roughnessMap: courtPBR.roughnessMap,
      roughness: 0.94,
      metalness: 0.01,
      envMapIntensity: 0.24,
    }),
    monkeypodSlab: new THREE.MeshPhysicalMaterial({
      map: monkeypodPBR.map,
      normalMap: monkeypodPBR.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: monkeypodPBR.roughnessMap,
      roughness: 0.82,
      metalness: 0.01,
      clearcoat: 0.08,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.14,
    }),
    rattanCane: new THREE.MeshStandardMaterial({
      map: rattanPBR.map,
      normalMap: rattanPBR.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: rattanPBR.roughnessMap,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide,
      envMapIntensity: 0.35,
    }),
    tropicalLawn: new THREE.MeshStandardMaterial({
      map: tropicalGrass.map,
      normalMap: tropicalGrass.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: tropicalGrass.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.24,
    }),
    mossRock: new THREE.MeshStandardMaterial({
      map: mossRock.map,
      normalMap: mossRock.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: mossRock.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.28,
    }),
    waterlineMosaic: new THREE.MeshPhysicalMaterial({
      map: waterlinePBR.map,
      normalMap: waterlinePBR.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: waterlinePBR.roughnessMap,
      roughness: 0.12,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
    }),
    poolWeirMosaic: new THREE.MeshPhysicalMaterial({
      map: poolWeir.map,
      normalMap: poolWeir.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: poolWeir.roughnessMap,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
    }),
    aoShadow: new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  };
}
