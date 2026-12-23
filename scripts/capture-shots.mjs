import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const DIST_DIR = path.resolve('/workspace/lanai-at-velzyland/dist');
const SHOTS_DIR = path.resolve('/workspace/lanai-at-velzyland/shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  let urlPath = (req.url || '/').split('?')[0];
  if (urlPath.startsWith('/lanai-at-velzyland/')) urlPath = urlPath.slice('/lanai-at-velzyland'.length);
  else if (urlPath === '/lanai-at-velzyland') urlPath = '/';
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
console.log('Serving dist/ at', baseUrl);

const chrome = spawn('/usr/bin/google-chrome', [
  '--headless=new',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--window-size=1440,900',
  '--remote-debugging-port=9229',
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

async function waitForCDP() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch('http://127.0.0.1:9229/json/list');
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
const errors = [];

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data.toString());
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    errors.push('EXCEPTION: ' + JSON.stringify(msg.params.exceptionDetails?.text || msg.params));
  }
  if (msg.method === 'Console.messageAdded' && msg.params.message?.level === 'error') {
    errors.push('CONSOLE_ERROR: ' + msg.params.message.text);
  }
});

function cdp(method, params = {}) {
  const id = msgId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Console.enable');
await cdp('Emulation.setDeviceMetricsOverride', {
  width: 1440,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
});

await cdp('Page.navigate', { url: baseUrl });

// Wait until window.__LANAI__.ready === true
for (let i = 0; i < 60; i++) {
  const res = await cdp('Runtime.evaluate', { expression: 'Boolean(window.__LANAI__ && window.__LANAI__.ready)', returnByValue: true });
  if (res.result?.value === true) break;
  await new Promise((r) => setTimeout(r, 250));
}
await cdp('Runtime.evaluate', { expression: 'window.__LANAI__.pauseLoop(true);' });
await new Promise((r) => setTimeout(r, 200));

const shots = [
  { key: 'lanaiJoeNancy', file: '01-lanai-joe-nancy.png', time: 'midday' },
  { key: 'ystairAtrium', file: '02-ystair-atrium.png', time: 'midday' },
  { key: 'livingKitchen', file: '03-living-kitchen.png', time: 'midday' },
  { key: 'bath31Primary', file: '04-bath31-primary.png', time: 'midday' },
  { key: 'dollhouseOcean', file: '05-dollhouse-ocean.png', time: 'midday' },
  { key: 'arrivalGardenGarage', file: '06-arrival-garden-garage.png', time: 'midday' },
];

for (const s of shots) {
  await cdp('Runtime.evaluate', {
    expression: 'window.__LANAI__.setShot("' + s.key + '");',
  });
  await new Promise((r) => setTimeout(r, 150));
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(SHOTS_DIR, s.file);
  fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  console.log('Captured', outPath);
}

// Capture Compare Overlay verification shots (Wipe & Fade) then close cleanly
const compareShots = [
  { id: 'deck', mode: 'wipe', mix: 0.5, file: '07-compare-deck-wipe.png' },
  { id: 'hall', mode: 'fade', mix: 0.45, file: '08-compare-hall-fade.png' },
  { id: 'kitchen-nov26', mode: 'wipe', mix: 0.5, file: '09-compare-kitchen-wipe.png' },
];
for (const cs of compareShots) {
  await cdp('Runtime.evaluate', {
    expression: 'window.__LANAI__.setCompare(' + JSON.stringify(cs.id) + ', ' + JSON.stringify(cs.mode) + ', ' + cs.mix + ');',
    awaitPromise: true,
  });
  await new Promise((r) => setTimeout(r, 250));
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(SHOTS_DIR, cs.file);
  fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  console.log('Captured', outPath);
}
await cdp('Runtime.evaluate', { expression: 'window.__LANAI__.setCompare(null);', awaitPromise: true });

// Round 30: Capture Upper Primary Suite 33, Upper Study 32 (midday), and True-North Golden Hour Sunset over Velzyland
const r30Shots = [
  { key: 'primarySuite33', file: '11-primary-suite-33.png', time: 'midday' },
  { key: 'study32', file: '12-study-32.png', time: 'midday' },
  { key: 'guestSuite14', file: '13-guest-suite-14.png', time: 'midday' },
  { key: 'libraryFamilyBay', file: '14-library-family-bay.png', time: 'midday' },
  { key: 'sunsetVelzyland', file: '10-sunset-velzyland.png', time: 'golden' },
  { key: 'blueHourPool', file: '15-blue-hour-pool.png', time: 'bluehour' },
];
for (const rs of r30Shots) {
  await cdp('Runtime.evaluate', {
    expression: 'window.__LANAI__.setTime("' + rs.time + '"); window.__LANAI__.setShot("' + rs.key + '");',
  });
  await new Promise((r) => setTimeout(r, 180));
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(SHOTS_DIR, rs.file);
  fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  console.log('Captured', outPath);
}

console.log('TOTAL_ERRORS:', errors.length);
if (errors.length > 0) console.log(errors.join('\n'));

ws.close();
chrome.kill();
server.close();
