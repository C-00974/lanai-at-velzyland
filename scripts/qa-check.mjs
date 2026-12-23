import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve('/workspace/lanai-at-velzyland/dist');
const BASE_PREFIX = '/lanai-at-velzyland';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

// Minimal pure-Node PNG decoder (supports 8-bit RGB/RGBA with all 5 PNG scanline filters)
function decodePng(buf) {
  let offset = 8;
  let width = 0, height = 0, colorType = 6;
  const idats = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === 'IDAT') {
      idats.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const out = new Uint8Array(width * height * bpp);
  function paeth(a, b, c) {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
  }
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const rowOff = y * (stride + 1) + 1;
    const outOff = y * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[rowOff + i];
      const a = i >= bpp ? out[outOff + i - bpp] : 0;
      const b = y > 0 ? out[outOff - stride + i] : 0;
      const c = (i >= bpp && y > 0) ? out[outOff - stride + i - bpp] : 0;
      let v = x;
      if (f === 1) v = (x + a) & 255;
      else if (f === 2) v = (x + b) & 255;
      else if (f === 3) v = (x + ((a + b) >> 1)) & 255;
      else if (f === 4) v = (x + paeth(a, b, c)) & 255;
      out[outOff + i] = v;
    }
  }
  return { width, height, bpp, data: out };
}

// Compare two frames separated by a +0.5 mm camera nudge.
// True z-fighting flips interior surface pixels abruptly even relative to all 3x3 neighbors in frame A.
function computeFlicker(pngA, pngB) {
  const A = decodePng(pngA);
  const B = decodePng(pngB);
  const w = A.width, h = A.height, bpp = A.bpp;
  const total = (w - 2) * (h - 2);
  let rawDiffPx = 0;
  let zFightPx = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * bpp;
      const br = B.data[idx], bg = B.data[idx + 1], bb = B.data[idx + 2];
      const dr0 = Math.abs(A.data[idx] - br);
      const dg0 = Math.abs(A.data[idx + 1] - bg);
      const db0 = Math.abs(A.data[idx + 2] - bb);
      const max0 = Math.max(dr0, dg0, db0);
      if (max0 > 18) rawDiffPx++;
      if (max0 > 42) {
        // Check 3x3 neighborhood in A so 1-px silhouette shifts are not mistaken for z-fighting
        let minNbr = 255;
        for (let ny = -1; ny <= 1; ny++) {
          for (let nx = -1; nx <= 1; nx++) {
            const ni = ((y + ny) * w + (x + nx)) * bpp;
            const d = Math.max(
              Math.abs(A.data[ni] - br),
              Math.abs(A.data[ni + 1] - bg),
              Math.abs(A.data[ni + 2] - bb)
            );
            if (d < minNbr) minNbr = d;
          }
        }
        if (minNbr > 32) zFightPx++;
      }
    }
  }
  return {
    total,
    rawDiffPx,
    rawDiffPct: Number(((rawDiffPx / total) * 100).toFixed(4)),
    zFightPx,
    zFightPct: Number(((zFightPx / total) * 100).toFixed(5)),
  };
}

const server = http.createServer((req, res) => {
  let urlPath = (req.url || '/').split('?')[0];
  if (urlPath.startsWith(BASE_PREFIX + '/')) urlPath = urlPath.slice(BASE_PREFIX.length);
  else if (urlPath === BASE_PREFIX) urlPath = '/';
  let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = 'http://127.0.0.1:' + port + '/';

const debugPort = 9231;
const chrome = spawn('/usr/bin/google-chrome', [
  '--headless=new',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--window-size=720,450',
  '--remote-debugging-port=' + debugPort,
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

async function waitForCDP() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + debugPort + '/json/list');
      if (r.ok) {
        const list = await r.json();
        const page = list.find((t) => t.type === 'page');
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Chrome CDP did not start');
}

const wsUrl = await waitForCDP();
const ws = new WebSocket(wsUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve);
  ws.addEventListener('error', reject);
});

let msgId = 1;
const pending = new Map();
const consoleErrors = [];

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data.toString());
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('EXCEPTION: ' + JSON.stringify(msg.params.exceptionDetails?.text || msg.params));
  }
  if (msg.method === 'Console.messageAdded' && msg.params.message?.level === 'error') {
    consoleErrors.push('CONSOLE_ERROR: ' + msg.params.message.text);
  }
});

function cdp(method, params = {}) {
  const id = msgId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evalVal(expression) {
  const res = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || 'Eval failed');
  return res.result?.value;
}

await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Console.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 720, height: 450, deviceScaleFactor: 1, mobile: false });
await cdp('Page.navigate', { url: baseUrl });

for (let i = 0; i < 60; i++) {
  if (await evalVal('Boolean(window.__LANAI__ && window.__LANAI__.ready)')) break;
  await new Promise((r) => setTimeout(r, 250));
}
await evalVal('window.__LANAI__.pauseLoop(true); window.__LANAI__.setSliders(true);');
await new Promise((r) => setTimeout(r, 150));

let failed = false;

// =========================================================================
// 1. 0.5 mm CAMERA-OFFSET Z-FIGHTING FLICKER CHECK
// =========================================================================
console.log('\n=== [1/3] 0.5 mm Z-FIGHTING FLICKER CHECK ===');
const flickerViews = ['lanaiJoeNancy', 'ystairAtrium', 'livingKitchen', 'bath31Primary', 'dollhouseOcean', 'arrivalGardenGarage'];
const ZFIGHT_LIMIT_PX = 180;
for (const key of flickerViews) {
  await evalVal('window.__LANAI__.setShot(' + JSON.stringify(key) + ');');
  await new Promise((r) => setTimeout(r, 100));
  const shotA = await cdp('Page.captureScreenshot', { format: 'png' });
  // Exact 0.5 mm (0.0005 m) Euclidean nudge
  await evalVal('window.__LANAI__.nudgeCamera(0.00035, 0.00020, 0.00030);');
  await new Promise((r) => setTimeout(r, 100));
  const shotB = await cdp('Page.captureScreenshot', { format: 'png' });
  const f = computeFlicker(Buffer.from(shotA.data, 'base64'), Buffer.from(shotB.data, 'base64'));
  const ok = f.zFightPx <= ZFIGHT_LIMIT_PX;
  if (!ok) failed = true;
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + key.padEnd(22) + ' zFightPx=' + String(f.zFightPx).padStart(4) + ' (' + f.zFightPct + '%)  rawDiff=' + f.rawDiffPx + ' (' + f.rawDiffPct + '%)');
}

// =========================================================================
// 2. WALKABILITY & FLOOR CONTINUITY CHECK
// =========================================================================
console.log('\n=== [2/3] WALKABILITY & FLOOR CONTINUITY CHECK ===');
const routes = [
  { name: 'Entry Approach (Basalt->Bridge->10 Risers->Main)', startY: 0.0, pts: [[-2.0, 19.5], [-2.0, 15.8], [-2.0, 11.8], [-2.0, 9.06], [-1.5, 6.5]] },
  { name: 'Main Floor (Entry->StairHall->Living->Dining->Lanai)', startY: 2.4384, pts: [[0.85, 7.5], [1.5, 4.5], [4.0, -3.5], [9.2, -3.5], [9.2, -8.5]] },
  { name: 'Lower Pool Terrace (Living Deck->2x12" Steps->+20.67)', startY: 2.4384, pts: [[2.0, -8.5], [2.0, -9.6], [2.0, -10.21], [2.0, -11.0]] },
  { name: 'Guest Wing 2-Step Transition (+22.5 -> +23.5)', startY: 2.4384, pts: [[-0.8, 0.5], [-1.65, 0.5], [-2.40, 0.5], [-8.5, -1.0]] },
  { name: 'Y-Stair Branch A -> T6 -> Upper Gallery (+33.0)', startY: 2.4384, pts: [[-0.5, 3.6], [0.6, 3.1], [1.6, 2.7], [2.6, 3.0], [3.6, 3.8], [4.8, 4.4], [6.1, 4.4]] },
  { name: 'Y-Stair Branch B -> T6 -> Upper Gallery (+33.0)', startY: 2.4384, pts: [[3.2, 0.85], [3.05, 1.15], [2.95, 1.45], [2.85, 1.80], [2.65, 2.20], [2.65, 2.75], [3.6, 3.8], [4.8, 4.4], [6.1, 4.4]] },
  { name: 'Upper Floor (Gallery->Primary 33->Bath 31->D27)', startY: 5.6388, pts: [[7.5, 3.0], [12.0, 1.0], [16.5, 2.5], [18.6, 2.5]] },
  { name: 'East Lanai -> Beach Stair -> Sand (+14.5)', startY: 2.4384, pts: [[18.0, -14.5], [18.0, -15.8], [18.0, -18.2], [18.0, -20.6], [18.0, -22.0]] },
  { name: 'Exterior Spiral Stair (18 Risers Main -> Upper)', startY: 2.4384, pts: (() => { const a = []; for (let i = 0; i <= 18; i++) { const ang = (i / 18) * Math.PI * 1.85; a.push([19.65 + Math.cos(ang) * 0.72, -4.5 + Math.sin(ang) * 0.72]); } return a; })() },
];

const walkResults = await evalVal(`(() => {
  const routes = ${JSON.stringify(routes)};
  return routes.map((r) => {
    let curY = r.startY;
    let maxJump = 0;
    let nanCount = 0;
    let samples = 0;
    for (let s = 0; s < r.pts.length - 1; s++) {
      const [x0, z0] = r.pts[s];
      const [x1, z1] = r.pts[s + 1];
      const dist = Math.hypot(x1 - x0, z1 - z0);
      const steps = Math.max(2, Math.ceil(dist / 0.15));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        const nextY = window.__LANAI__.sampleWalkFloorY(x, z, curY);
        if (!Number.isFinite(nextY)) { nanCount++; continue; }
        const jump = Math.abs(nextY - curY);
        if (jump > maxJump) maxJump = jump;
        curY = nextY;
        samples++;
      }
    }
    return { name: r.name, samples, startY: r.startY, endY: Number(curY.toFixed(3)), maxJump: Number(maxJump.toFixed(3)), nanCount };
  });
})()`);

for (const wr of walkResults) {
  const ok = wr.nanCount === 0 && wr.maxJump <= 0.45;
  if (!ok) failed = true;
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + wr.name.padEnd(52) + ' y:' + wr.startY.toFixed(2) + '->' + wr.endY.toFixed(2) + ' maxJump=' + wr.maxJump.toFixed(3) + 'm (' + wr.samples + ' pts)');
}

// =========================================================================
// 3. DOOR & OPENING CLEARANCE CHECK (3D Raycasts at Chest Height, Sliders Open)
// =========================================================================
console.log('\n=== [3/3] DOOR & OPENING CLEARANCE CHECK ===');
const openings = [
  { name: 'Entry Pivot Opening (86"x98" @ x=0.85, z=8.95)', origin: [0.85, 2.4384 + 1.2, 9.6], dir: [0, 0, -1], maxDist: 2.2, allowGlass: true },
  { name: 'Living 22 -> Ocean Lanai Sliders (x=3.5)', origin: [3.5, 2.4384 + 1.2, -4.6], dir: [0, 0, -1], maxDist: 3.5, allowGlass: false },
  { name: 'Dining 12 -> Ocean Lanai Sliders (x=9.2)', origin: [9.2, 2.4384 + 1.2, -4.6], dir: [0, 0, -1], maxDist: 3.5, allowGlass: false },
  { name: 'Guest Wing D24 Ocean Sliders (x=-8.5)', origin: [-8.5, 2.7432 + 1.2, -2.5], dir: [0, 0, -1], maxDist: 3.5, allowGlass: false },
  { name: 'Bath 31 -> D27 Cantilevered Balcony (x=17.9)', origin: [17.2, 5.6388 + 1.2, 2.4], dir: [1, 0, 0], maxDist: 1.5, allowGlass: false },
  { name: 'Y-Stair Upper Gallery Landing (x=5.6->7.2)', origin: [5.6, 5.6388 + 1.2, 4.4], dir: [1, 0, 0], maxDist: 1.6, allowGlass: false },
];

for (const op of openings) {
  const hit = await evalVal('window.__LANAI__.raycast(' + JSON.stringify(op.origin) + ', ' + JSON.stringify(op.dir) + ', ' + op.maxDist + ')');
  const ok = !hit.hit || (op.allowGlass && hit.transparent && hit.opacity < 0.7);
  if (!ok) failed = true;
  const detail = hit.hit ? ('HIT ' + hit.name + ' @ ' + hit.dist + 'm (transparent=' + hit.transparent + ', op=' + hit.opacity + ')') : ('CLEAR (' + op.maxDist + 'm)');
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + op.name.padEnd(48) + ' ' + detail);
}

console.log('\nCONSOLE_ERRORS:', consoleErrors.length);
if (consoleErrors.length > 0) {
  failed = true;
  console.log(consoleErrors.join('\n'));
}

ws.close();
chrome.kill();
server.close();
process.exit(failed ? 1 : 0);
