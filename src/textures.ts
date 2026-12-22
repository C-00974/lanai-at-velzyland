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

interface PBRMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.2): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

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
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(size = 1024): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

// 1. Honey-Teak Lanai Decking (1024x1024)
function createTeakDeckPBR(aniso: number, repeatX: number, repeatY: number): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(101);
  const n = makeNoise2D(102, 32);

  const planks = 12;
  const pw = S / planks;

  aCtx.fillStyle = '#382515';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#181818';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, S, S);

  for (let i = 0; i < planks; i++) {
    const y0 = i * pw;
    const tone = (rand() - 0.5) * 24;
    const rBase = Math.min(255, Math.max(0, 152 + tone));
    const gBase = Math.min(255, Math.max(0, 98 + tone * 0.72));
    const bBase = Math.min(255, Math.max(0, 52 + tone * 0.45));

    aCtx.fillStyle = 'rgb(' + (rBase | 0) + ',' + (gBase | 0) + ',' + (bBase | 0) + ')';
    aCtx.fillRect(0, y0 + 4, S, pw - 8);
    hCtx.fillStyle = '#c8c8c8';
    hCtx.fillRect(0, y0 + 4, S, pw - 8);
    const rVal = Math.round(118 + (rand() - 0.5) * 28);
    rCtx.fillStyle = 'rgb(' + rVal + ',' + rVal + ',' + rVal + ')';
    rCtx.fillRect(0, y0 + 4, S, pw - 8);

    for (let s = 0; s < 52; s++) {
      const sy = y0 + 5 + rand() * (pw - 10);
      const dark = rand() > 0.45;
      aCtx.strokeStyle = dark
        ? 'rgba(68, 38, 16, ' + (0.09 + rand() * 0.14) + ')'
        : 'rgba(232, 184, 124, ' + (0.07 + rand() * 0.1) + ')';
      aCtx.lineWidth = 1 + rand() * 2.2;
      aCtx.beginPath();
      aCtx.moveTo(0, sy);
      for (let x = 0; x <= S; x += 64) {
        const wave = (n(x * 0.015 + i * 3, sy * 0.04) - 0.5) * 5;
        aCtx.lineTo(x, sy + wave);
      }
      aCtx.stroke();
    }

    const buttX = Math.floor(rand() * (S - 120) + 60);
    aCtx.fillStyle = 'rgba(34,20,10,0.8)';
    aCtx.fillRect(buttX, y0 + 3, 3, pw - 6);
    hCtx.fillStyle = '#2a2a2a';
    hCtx.fillRect(buttX, y0 + 3, 3, pw - 6);
  }

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 2.8), aniso, false, repeatX, repeatY),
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

// 3. Curly Hawaiian Koa (Tiger-Stripe Chatoyancy, 1024x1024)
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
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const grain = fbm(n1, u * 26, v * 4.5, 4);
      const warp = fbm(n2, u * 6, v * 6, 3) * 0.45;
      const curl = Math.sin((v * 52 + warp * 8) * Math.PI * 2) * 0.5 + 0.5;
      const curlSharp = Math.pow(curl, 1.35);
      const seam = x % 256 < 3 ? 0.38 : 1.0;

      const r = Math.min(255, Math.max(0, (74 + grain * 44 + curlSharp * 64) * seam));
      const g = Math.min(255, Math.max(0, (30 + grain * 22 + curlSharp * 38) * seam));
      const b = Math.min(255, Math.max(0, (12 + grain * 10 + curlSharp * 16) * seam));

      const idx = (y * S + x) * 4;
      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      const hv = Math.round((120 + grain * 45 + curlSharp * 50) * seam);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      const rv = Math.round(70 + (1 - curlSharp) * 58);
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
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.5), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 4. Honed Coral / Travertine Architectural Stone (1024x1024)
function createCoralStonePBR(aniso: number, repeatX = 2, repeatY = 2): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(404);
  const n1 = makeNoise2D(405, 32);
  const n2 = makeNoise2D(406, 64);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  const rows = 4;
  const cols = 2;
  const rh = S / rows;
  const cw = S / cols;

  const blockTint: number[] = [];
  for (let i = 0; i < rows * cols; i++) blockTint.push((rand() - 0.5) * 18);

  for (let y = 0; y < S; y++) {
    const row = Math.floor(y / rh);
    const localY = y - row * rh;
    for (let x = 0; x < S; x++) {
      const shiftX = (x + (row % 2) * (cw * 0.5)) % S;
      const col = Math.floor(shiftX / cw);
      const localX = shiftX - col * cw;

      const isJoint = localY < 4 || localX < 4;
      const tint = blockTint[row * cols + col];
      const v1 = fbm(n1, (x / S) * 10, (y / S) * 10, 4);
      const pore = fbm(n2, (x / S) * 42, (y / S) * 28, 3);
      const pit = pore < 0.27 ? (0.27 - pore) * 2.2 : 0;

      let r = 198 + tint + (v1 - 0.5) * 32 - pit * 62;
      let g = 180 + tint * 0.9 + (v1 - 0.5) * 28 - pit * 56;
      let b = 152 + tint * 0.8 + (v1 - 0.5) * 24 - pit * 48;
      let hv = 195 + (v1 - 0.5) * 26 - pit * 95;
      let rv = 158 + pit * 65 + (1 - v1) * 26;

      if (isJoint) {
        r *= 0.76;
        g *= 0.75;
        b *= 0.73;
        hv = 65;
        rv = 228;
      }

      const idx = (y * S + x) * 4;
      aImg.data[idx] = Math.min(255, Math.max(0, r));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, g));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, b));
      aImg.data[idx + 3] = 255;

      const hClamped = Math.min(255, Math.max(0, hv));
      hImg.data[idx] = hClamped;
      hImg.data[idx + 1] = hClamped;
      hImg.data[idx + 2] = hClamped;
      hImg.data[idx + 3] = 255;

      const rClamped = Math.min(255, Math.max(0, rv));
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
    normalMap: finalizeTexture(heightToNormalCanvas(height, 2.4), aniso, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(rough, aniso, false, repeatX, repeatY),
  };
}

// 5. Board-Formed Architectural Concrete (1024x1024)
function createConcretePBR(aniso: number, repeatX = 2, repeatY = 2): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const n = makeNoise2D(505, 32);

  const aImg = aCtx.createImageData(S, S);
  const hImg = hCtx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    const seamY = y % 128 < 3;
    for (let x = 0; x < S; x++) {
      const m = fbm(n, (x / S) * 14, (y / S) * 14, 4);
      const grain = fbm(n, (x / S) * 48, (y / S) * 6, 2);
      let base = 178 + (m - 0.5) * 30 + (grain - 0.5) * 14;
      let hv = 175 + (grain - 0.5) * 28;
      let rv = 195 + (1 - m) * 40;

      if (seamY) {
        base -= 26;
        hv = 80;
        rv = 235;
      }

      const idx = (y * S + x) * 4;
      aImg.data[idx] = Math.min(255, Math.max(0, base + 3));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, base));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, base - 5));
      aImg.data[idx + 3] = 255;

      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 256 + 128;
      const cy = row * 256 + 64;
      aCtx.fillStyle = 'rgba(72, 70, 66, 0.72)';
      aCtx.beginPath();
      aCtx.arc(cx, cy, 7, 0, Math.PI * 2);
      aCtx.fill();
      hCtx.fillStyle = '#252525';
      hCtx.beginPath();
      hCtx.arc(cx, cy, 7, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 2.2), aniso, false, repeatX, repeatY),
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

// 7. Standing-Seam Copper-Bronze Metal Roof (1024x1024)
function createCopperRoofPBR(aniso: number, repeatX = 5, repeatY = 5): PBRMaps {
  const S = 1024;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(707);

  const panels = 16;
  const pw = S / panels;
  for (let i = 0; i < panels; i++) {
    const x = i * pw;
    const v = (rand() - 0.5) * 14;
    const grad = aCtx.createLinearGradient(x, 0, x + pw, 0);
    grad.addColorStop(0, 'rgb(' + ((82 + v) | 0) + ',' + ((56 + v * 0.7) | 0) + ',' + ((48 + v * 0.6) | 0) + ')');
    grad.addColorStop(0.5, 'rgb(' + ((116 + v) | 0) + ',' + ((78 + v * 0.7) | 0) + ',' + ((66 + v * 0.6) | 0) + ')');
    grad.addColorStop(1, 'rgb(' + ((88 + v) | 0) + ',' + ((60 + v * 0.7) | 0) + ',' + ((52 + v * 0.6) | 0) + ')');
    aCtx.fillStyle = grad;
    aCtx.fillRect(x, 0, pw, S);

    aCtx.fillStyle = '#3b2822';
    aCtx.fillRect(x, 0, 5, S);
    aCtx.fillStyle = '#be8d78';
    aCtx.fillRect(x + 5, 0, 3, S);

    hCtx.fillStyle = '#888888';
    hCtx.fillRect(x, 0, pw, S);
    hCtx.fillStyle = '#f8f8f8';
    hCtx.fillRect(x, 0, 7, S);

    const rv = Math.round(92 + (rand() - 0.5) * 24);
    rCtx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
    rCtx.fillRect(x, 0, pw, S);
  }

  return {
    map: finalizeTexture(albedo, aniso, true, repeatX, repeatY),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 3.2), aniso, false, repeatX, repeatY),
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

// 9. White-Veined Quartzite Slab (1024x1024)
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
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const warp = fbm(n1, u * 5, v * 5, 4);
      const vein = Math.abs(Math.sin((u * 3.5 + v * 2.5 + warp * 2.2) * Math.PI));
      const vStr = Math.pow(1 - vein, 9);
      const fine = fbm(n2, u * 18, v * 18, 3);

      const base = 244 - fine * 10;
      const idx = (y * S + x) * 4;
      aImg.data[idx] = base - vStr * 36;
      aImg.data[idx + 1] = base - 2 - vStr * 38;
      aImg.data[idx + 2] = base - 6 - vStr * 44;
      aImg.data[idx + 3] = 255;

      const hv = Math.round(200 - vStr * 18);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      const rv = Math.round(42 + vStr * 28);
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
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.0), aniso, false, 1, 1),
    roughnessMap: finalizeTexture(rough, aniso, false, 1, 1),
  };
}

// 10. Woven Seagrass Rug (512x512)
function createSeagrassPBR(aniso: number): PBRMaps {
  const S = 512;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(1010);

  const cell = 16;
  for (let y = 0; y < S; y += cell) {
    for (let x = 0; x < S; x += cell) {
      const horiz = ((x / cell + y / cell) & 1) === 0;
      const d = (rand() - 0.5) * 18;
      aCtx.fillStyle = 'rgb(' + ((198 + d) | 0) + ',' + ((178 + d) | 0) + ',' + ((138 + d) | 0) + ')';
      aCtx.fillRect(x, y, cell, cell);
      hCtx.fillStyle = horiz ? '#c8c8c8' : '#9c9c9c';
      hCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      rCtx.fillStyle = '#dcdcdc';
      rCtx.fillRect(x, y, cell, cell);

      aCtx.strokeStyle = 'rgba(110, 92, 62, 0.32)';
      aCtx.lineWidth = 1.5;
      for (let k = 3; k < cell; k += 4) {
        aCtx.beginPath();
        if (horiz) {
          aCtx.moveTo(x, y + k);
          aCtx.lineTo(x + cell, y + k);
        } else {
          aCtx.moveTo(x + k, y);
          aCtx.lineTo(x + k, y + cell);
        }
        aCtx.stroke();
      }
    }
  }

  return {
    map: finalizeTexture(albedo, aniso, true, 5, 4),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 2.4), aniso, false, 5, 4),
    roughnessMap: finalizeTexture(rough, aniso, false, 5, 4),
  };
}

// 11. Bouclé Cream Linen Fabric (512x512)
function createLinenPBR(aniso: number): PBRMaps {
  const S = 512;
  const [albedo, aCtx] = makeCanvas(S);
  const [height, hCtx] = makeCanvas(S);
  const [rough, rCtx] = makeCanvas(S);
  const rand = mulberry32(1111);

  aCtx.fillStyle = '#ede6d8';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#eaeaea';
  rCtx.fillRect(0, 0, S, S);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const shade = (rand() - 0.5) * 20;
    aCtx.fillStyle = 'rgb(' + ((234 + shade) | 0) + ',' + ((226 + shade) | 0) + ',' + ((210 + shade) | 0) + ')';
    aCtx.fillRect(x, y, 3, 2);
    const hv = Math.round(128 + shade * 2.5);
    hCtx.fillStyle = 'rgb(' + hv + ',' + hv + ',' + hv + ')';
    hCtx.fillRect(x, y, 3, 2);
  }

  return {
    map: finalizeTexture(albedo, aniso, true, 6, 6),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.5), aniso, false, 6, 6),
    roughnessMap: finalizeTexture(rough, aniso, false, 6, 6),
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
      const speck = (rand() - 0.5) * 14;
      const idx = (y * S + x) * 4;
      aImg.data[idx] = Math.min(255, Math.max(0, 206 + ripple * 10 + speck));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, 180 + ripple * 10 + speck));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, 136 + ripple * 8 + speck));
      aImg.data[idx + 3] = 255;

      const hv = Math.round(110 + ripple * 70 + speck);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      rImg.data[idx] = 225;
      rImg.data[idx + 1] = 225;
      rImg.data[idx + 2] = 225;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedo, aniso, true, 16, 16),
    normalMap: finalizeTexture(heightToNormalCanvas(height, 1.4), aniso, false, 16, 16),
    roughnessMap: finalizeTexture(rough, aniso, false, 16, 16),
  };
}

// 13. Organic Coral Stepping Stones in Tropical Grass (entry5.jpg)
function createSteppingStoneTexture(aniso: number): THREE.CanvasTexture {
  const S = 1024;
  const [c, ctx] = makeCanvas(S);
  const rand = mulberry32(1313);

  ctx.fillStyle = '#335c22';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(72,116,42,0.38)' : 'rgba(32,62,20,0.38)';
    ctx.fillRect(rand() * S, rand() * S, 4, 4);
  }

  // Organic irregular cut-basalt / coral flagstones with stone texture variation (entry5.jpg)
  const stones = [
    [150, 145, 138, 92, 0.12],
    [475, 155, 160, 102, -0.09],
    [825, 150, 148, 95, 0.16],
    [195, 435, 156, 98, -0.14],
    [545, 445, 142, 92, 0.08],
    [860, 440, 132, 88, -0.11],
    [165, 735, 148, 96, 0.11],
    [495, 745, 165, 104, -0.06],
    [835, 740, 152, 94, 0.15],
    [330, 955, 145, 74, 0.04],
    [700, 955, 155, 78, -0.08],
  ];
  for (const [cx, cy, rx, ry, rot] of stones) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const shade = (rand() - 0.5) * 20;
    ctx.fillStyle = 'rgb(' + ((188 + shade) | 0) + ',' + ((176 + shade) | 0) + ',' + ((154 + shade) | 0) + ')';
    ctx.beginPath();
    const pts = 11;
    for (let k = 0; k < pts; k++) {
      const a = (k / pts) * Math.PI * 2;
      const jitter = 0.84 + rand() * 0.28;
      const px = Math.cos(a) * rx * jitter;
      const py = Math.sin(a) * ry * jitter;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(65, 58, 46, 0.52)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  return finalizeTexture(c, aniso, true, 2, 2);
}

export function createCoastalArtTexture(variant: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  if (variant === 0) {
    const g = ctx.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, '#c8e4ec');
    g.addColorStop(0.45, '#e8f1ef');
    g.addColorStop(0.52, '#2d8da3');
    g.addColorStop(0.75, '#4eb4ba');
    g.addColorStop(1, '#e6d4b3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(80 + i * 75, 255 + Math.sin(i) * 14, 72, 10, -0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, '#f0b878');
    g.addColorStop(0.5, '#f6d8a8');
    g.addColorStop(0.55, '#3b7d8c');
    g.addColorStop(1, '#1d4657');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = 'rgba(255, 240, 210, 0.55)';
    ctx.beginPath();
    ctx.arc(256, 170, 54, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCloudTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const blobs = [
    [128, 140, 74, 0.42],
    [82, 148, 56, 0.34],
    [176, 148, 58, 0.34],
    [106, 114, 52, 0.38],
    [152, 118, 48, 0.36],
  ];
  for (const [x, y, r, a] of blobs) {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,253,249,' + a + ')');
    g.addColorStop(0.6, 'rgba(248,246,242,' + a * 0.55 + ')');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


// 16. Volcanic Tropical Mountain Canopy & Ridge Crease Texture (Pupukea / Ko'olau hills)
function createMountainCanopyTexture(aniso: number): THREE.CanvasTexture {
  const S = 1024;
  const [c, ctx] = makeCanvas(S);
  const n1 = makeNoise2D(1616, 32);
  const n2 = makeNoise2D(1617, 64);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const macro = fbm(n1, u * 10, v * 10, 4);
      const canopy = fbm(n2, u * 44, v * 44, 3);
      const ravine = Math.pow(Math.abs(fbm(n1, u * 14 + 3.1, v * 6.5, 4) - 0.5) * 2, 0.7);
      // Rich varied Hawaiian emerald, olive, and shadowed volcanic ravine greens
      const r = 34 + macro * 42 + canopy * 24 - (1 - ravine) * 16;
      const g = 66 + macro * 54 + canopy * 34 - (1 - ravine) * 22;
      const b = 28 + macro * 22 + canopy * 14 - (1 - ravine) * 10;
      const idx = (y * S + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, r));
      img.data[idx + 1] = Math.min(255, Math.max(0, g));
      img.data[idx + 2] = Math.min(255, Math.max(0, b));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(c, aniso, true, 6, 4);
}

// 17. Napo'onala Place Coral-Gravel & Basalt Paver Motor Court Texture
function createMotorCourtTexture(aniso: number): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const rand = mulberry32(1717);
  ctx.fillStyle = '#bfb4a2';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const d = (rand() - 0.5) * 42;
    ctx.fillStyle = 'rgb(' + ((186 + d) | 0) + ',' + ((175 + d) | 0) + ',' + ((158 + d) | 0) + ')';
    ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  return finalizeTexture(c, aniso, true, 6, 4);
}

export interface MaterialLibrary {
  teakDeck: THREE.MeshStandardMaterial;
  teakDeckDiag: THREE.MeshStandardMaterial;
  interiorWood: THREE.MeshStandardMaterial;
  curlyKoa: THREE.MeshPhysicalMaterial;
  coralStone: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  cedarTG: THREE.MeshStandardMaterial;
  glulam: THREE.MeshStandardMaterial;
  copperRoof: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  quartzite: THREE.MeshPhysicalMaterial;
  aquaBacksplash: THREE.MeshPhysicalMaterial;
  seagrassRug: THREE.MeshStandardMaterial;
  boucleLinen: THREE.MeshStandardMaterial;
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
  tubPorcelain: THREE.MeshPhysicalMaterial;
  poolTile: THREE.MeshStandardMaterial;
  coveGlow: THREE.MeshStandardMaterial;
  basaltRock: THREE.MeshStandardMaterial;
  mountainCanopy: THREE.MeshStandardMaterial;
  motorCourt: THREE.MeshStandardMaterial;
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const teak = createTeakDeckPBR(aniso, 4, 4);
  const teakDiagMap = teak.map.clone();
  teakDiagMap.needsUpdate = true;
  teakDiagMap.rotation = Math.PI / 4;
  teakDiagMap.repeat.set(3.5, 3.5);
  const teakDiagNorm = teak.normalMap.clone();
  teakDiagNorm.needsUpdate = true;
  teakDiagNorm.rotation = Math.PI / 4;
  teakDiagNorm.repeat.set(3.5, 3.5);

  const intWood = createInteriorWoodPBR(aniso, 4, 4);
  const koa = createCurlyKoaPBR(aniso, 2, 1.5);
  const coral = createCoralStonePBR(aniso, 2, 2);
  const conc = createConcretePBR(aniso, 2, 2);
  const cedar = createCedarTGPBR(aniso, 3, 3);
  const copper = createCopperRoofPBR(aniso, 5, 5);
  const slate = createSlateRoofPBR(aniso, 4, 4);
  const quartz = createQuartzitePBR(aniso);
  const seagrass = createSeagrassPBR(aniso);
  const linen = createLinenPBR(aniso);
  const sand = createSandPBR(aniso);
  const stepping = createSteppingStoneTexture(aniso);
  const mtnTex = createMountainCanopyTexture(aniso);
  const courtTex = createMotorCourtTexture(aniso);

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
      normalMap: teak.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: teak.roughnessMap,
      roughness: 0.76,
      metalness: 0.03,
      envMapIntensity: 0.4,
    }),
    teakDeckDiag: new THREE.MeshStandardMaterial({
      map: teakDiagMap,
      normalMap: teakDiagNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.72,
      metalness: 0.03,
      envMapIntensity: 0.4,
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
    curlyKoa: new THREE.MeshPhysicalMaterial({
      map: koa.map,
      normalMap: koa.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: koa.roughnessMap,
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: 0.38,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.5,
    }),
    coralStone: new THREE.MeshStandardMaterial({
      map: coral.map,
      normalMap: coral.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: coral.roughnessMap,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.3,
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: conc.map,
      normalMap: conc.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: conc.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.65,
    }),
    cedarTG: new THREE.MeshStandardMaterial({
      map: cedar.map,
      normalMap: cedar.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: cedar.roughnessMap,
      roughness: 0.68,
      metalness: 0.03,
      envMapIntensity: 0.36,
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
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: copper.roughnessMap,
      roughness: 0.42,
      metalness: 0.58,
      envMapIntensity: 1.25,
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
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughnessMap: quartz.roughnessMap,
      roughness: 0.2,
      metalness: 0.02,
      clearcoat: 0.38,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.15,
    }),
    aquaBacksplash: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#6fd2cf'),
      emissive: new THREE.Color('#1f6e72'),
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.4,
    }),
    seagrassRug: new THREE.MeshStandardMaterial({
      map: seagrass.map,
      normalMap: seagrass.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: seagrass.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
    }),
    boucleLinen: new THREE.MeshStandardMaterial({
      map: linen.map,
      normalMap: linen.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: linen.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
    }),
    sand: new THREE.MeshStandardMaterial({
      map: sand.map,
      normalMap: sand.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: sand.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.55,
    }),
    steppingDrive: new THREE.MeshStandardMaterial({
      map: stepping,
      roughness: 0.88,
      metalness: 0.0,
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
      color: new THREE.Color('#d8eef2'),
      transparent: true,
      opacity: 0.22,
      roughness: 0.05,
      metalness: 0.05,
      reflectivity: 0.95,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.65,
      depthWrite: false,
    }),
    balustradeGlass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#dff4f6'),
      transparent: true,
      opacity: 0.24,
      roughness: 0.04,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.55,
      depthWrite: false,
    }),
    mirrorGlass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e8eff2'),
      roughness: 0.04,
      metalness: 0.96,
      clearcoat: 1.0,
      envMapIntensity: 1.8,
    }),
    plasterWhite: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f4efe6'),
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.28,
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
      color: new THREE.Color('#fff4dc'),
      emissive: new THREE.Color('#ffcf87'),
      emissiveIntensity: 2.2,
      roughness: 0.3,
    }),
    basaltRock: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#474542'),
      normalMap: coral.normalMap,
      roughness: 0.92,
      metalness: 0.04,
    }),
    mountainCanopy: new THREE.MeshStandardMaterial({
      map: createMountainCanopyTexture(aniso),
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.25,
    }),
    motorCourt: new THREE.MeshStandardMaterial({
      map: createMotorCourtTexture(aniso),
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.35,
    }),
  };
}
