import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createMaterialLibrary, releaseAllCanvasTextures } from './textures';
import { buildEnvironment } from './environment';
import { buildHouse } from './house';
import { buildFurniture } from './furniture';
import { createNavigation, sampleWalkFloorY } from './navigation';
import { initCompare, COMPARE_VIEWS, type CompareMode } from './compare';
import { initMeasure } from './measure';
import { initUI } from './ui';
import { createSoundscape } from './audio';
import { SHOWCASE_CAMERAS, TimePreset, ViewMode } from './constants';

const loaderEl = document.getElementById('loader');
const loaderStatusEl = document.getElementById('loader-status');
const loaderErrorEl = document.getElementById('loader-error');

function setLoaderStatus(msg: string) {
  if (loaderStatusEl) loaderStatusEl.textContent = msg;
}

function showFatalError(title: string, detail?: string) {
  if (loaderEl) loaderEl.classList.remove('hidden');
  if (loaderStatusEl) loaderStatusEl.textContent = title;
  if (!loaderErrorEl) return;
  loaderErrorEl.style.display = 'block';
  loaderErrorEl.textContent = '';
  const heading = document.createElement('strong');
  heading.textContent = title;
  loaderErrorEl.appendChild(heading);
  if (detail) {
    const pre = document.createElement('pre');
    pre.textContent = detail;
    loaderErrorEl.appendChild(pre);
  }
  const btn = document.createElement('button');
  btn.textContent = 'Reload Walkthrough';
  btn.addEventListener('click', () => window.location.reload());
  loaderErrorEl.appendChild(btn);
}

window.addEventListener('error', (ev) => {
  const stack = ev.error && ev.error.stack ? String(ev.error.stack) : `${ev.filename || ''}:${ev.lineno || 0}:${ev.colno || 0}`;
  showFatalError('Walkthrough startup error', `${ev.message || 'Unknown error'}\n${stack}`);
});

window.addEventListener('unhandledrejection', (ev) => {
  const reason = ev.reason;
  const msg = reason instanceof Error ? `${reason.message}\n${reason.stack || ''}` : String(reason);
  showFatalError('Walkthrough async error', msg);
});

// Yield to the browser compositor so #loader paints immediately and GC can reclaim scratch buffers between stages
function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => window.setTimeout(resolve, 0));
  });
}

// Programmatic verification & showcase hook
declare global {
  interface Window {
    __LANAI__: {
      ready: boolean;
      setShot: (key: keyof typeof SHOWCASE_CAMERAS) => void;
      setTime: (t: TimePreset) => void;
      setSolarHour: (hour: number) => void;
      setMode: (m: ViewMode) => void;
      setSliders: (open: boolean) => void;
      setHud: (visible: boolean) => void;
      setHotspots: (visible: boolean) => void;
      pauseLoop: (paused: boolean) => void;
      setCompare: (id: string | null, mode?: CompareMode, mix?: number) => Promise<void>;
      nudgeCamera: (dx: number, dy: number, dz: number) => void;
      sampleWalkFloorY: (x: number, z: number, curY: number) => number;
      raycast: (origin: [number, number, number], dir: [number, number, number], maxDist: number) => { hit: boolean; dist: number; name: string; transparent: boolean; opacity: number };
    };
  }
}

async function boot() {
  // Let the HTML title & loading screen paint before any heavy JS/WebGL allocation runs
  await nextPaint();

  const container = document.getElementById('app')!;

  setLoaderStatus('Initializing WebGL2 renderer…');
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  const initialPixelRatio = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(initialPixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.78;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  renderer.domElement.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    showFatalError('WebGL graphics context was lost', 'The browser reset the 3D graphics context. Tap Reload Walkthrough to restore.');
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.12, 1600);

  // Build PBR textures (each uploaded straight to GPU and its 2D canvas backing store freed immediately)
  setLoaderStatus('Generating architectural PBR materials…');
  await nextPaint();
  const mats = createMaterialLibrary(renderer);

  setLoaderStatus('Building Velzyland coastal environment…');
  await nextPaint();
  const env = buildEnvironment(scene, renderer, mats);
  releaseAllCanvasTextures(scene, renderer);

  setLoaderStatus('Constructing Levy House architecture…');
  await nextPaint();
  const house = buildHouse(scene, mats);
  releaseAllCanvasTextures(scene, renderer);

  setLoaderStatus('Furnishing interiors & lanai…');
  await nextPaint();
  const furniture = buildFurniture(scene, mats);
  releaseAllCanvasTextures(scene, renderer);

  // Refine sun shadow bias & penumbra softness for silky, acne-free interior architectural shadows
  scene.traverse((obj) => {
    if (obj instanceof THREE.DirectionalLight && obj.castShadow) {
      obj.shadow.bias = -0.00022;
      obj.shadow.normalBias = 0.022;
      obj.shadow.radius = 2.6;
    }
  });

  setLoaderStatus('Preparing post-processing & shaders…');
  await nextPaint();

  // Arch-Viz Real-Time Post-Processing Pipeline:
  // HalfFloat HDR MSAA render target -> RenderPass -> time-tuned UnrealBloomPass -> OutputPass (ACES + sRGB)
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(window.innerWidth * initialPixelRatio)),
    Math.max(1, Math.floor(window.innerHeight * initialPixelRatio)),
    {
      type: THREE.HalfFloatType,
      samples: isWebGL2 ? Math.min(4, renderer.capabilities.maxSamples) : 0,
      stencilBuffer: false,
    }
  );

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(initialPixelRatio);
  composer.setSize(window.innerWidth, window.innerHeight);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.16, // strength (updated per time preset)
    0.35, // radius
    0.96  // high luminance threshold so only true speculars & emissives glow
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const BLOOM_PRESETS: Record<TimePreset, { threshold: number; strength: number; radius: number }> = {
    midday: { threshold: 0.96, strength: 0.16, radius: 0.35 },
    golden: { threshold: 0.90, strength: 0.26, radius: 0.48 },
    bluehour: { threshold: 0.82, strength: 0.38, radius: 0.58 },
  };

  function applyBloomPreset(preset: TimePreset) {
    const cfg = BLOOM_PRESETS[preset];
    bloomPass.threshold = cfg.threshold;
    bloomPass.strength = cfg.strength;
    bloomPass.radius = cfg.radius;
  }

  let activeTimePreset: TimePreset = 'midday';
  function normalizeTimePreset(raw: string): TimePreset | null {
    const s = raw.trim().toLowerCase();
    if (s === 'midday') return 'midday';
    if (s === 'golden' || s === 'sunset') return 'golden';
    if (s === 'bluehour' || s === 'twilight') return 'bluehour';
    return null;
  }

  // Wrap environment controller so UI buttons & programmatic time switches keep bloom synced
  const envController = {
    ...env,
    applyTimePreset(preset: TimePreset) {
      activeTimePreset = preset;
      env.applyTimePreset(preset);
      applyBloomPreset(preset);
    },
    setSolarHour(hour: number) {
      const info = env.setSolarHour(hour);
      if (info.preset) {
        activeTimePreset = info.preset;
        applyBloomPreset(info.preset);
      } else if (hour >= 18.6) {
        applyBloomPreset('bluehour');
      } else if (hour >= 17.5 || hour <= 6.8) {
        applyBloomPreset('golden');
      } else {
        applyBloomPreset('midday');
      }
      return info;
    },
    setTimeBlend(from: TimePreset, to: TimePreset, t: number) {
      if (t >= 0.999) activeTimePreset = to;
      else if (t <= 0.001) activeTimePreset = from;
      env.setTimeBlend(from, to, t);
      const a = BLOOM_PRESETS[from];
      const b = BLOOM_PRESETS[to];
      bloomPass.threshold = THREE.MathUtils.lerp(a.threshold, b.threshold, t);
      bloomPass.strength = THREE.MathUtils.lerp(a.strength, b.strength, t);
      bloomPass.radius = THREE.MathUtils.lerp(a.radius, b.radius, t);
    },
  };
  applyBloomPreset('midday');

  function renderFrame() {
    composer.render();
  }

  let uiRef: ReturnType<typeof initUI> | null = null;
  const sound = createSoundscape();
  const nav = createNavigation(camera, scene, renderer.domElement, (vp) => {
    uiRef?.stopTour();
    uiRef?.highlightViewpoint(vp);
  });
  uiRef = initUI(nav, envController, house, sound);
  let measureCtrl: ReturnType<typeof initMeasure> | null = null;
  const compareCtrl = initCompare(camera, nav, renderFrame, (isOpen) => {
    if (isOpen) {
      uiRef?.stopTour();
      measureCtrl?.setActive(false);
    }
    document.body.classList.toggle('compare-active', isOpen);
  });
  measureCtrl = initMeasure(camera, scene, renderer.domElement, (isActive) => {
    if (isActive) {
      uiRef?.stopTour();
      if (compareCtrl.isActive()) compareCtrl.close();
    }
  });

  // Round 36: One-Click Shareable Camera Deep-Links (#cam=px,py,pz,tx,ty,tz,fov,tod[,compareId])
  function encodeCameraHash(): string {
    const pos = camera.position;
    const tgt = nav.getLookTarget();
    const fov = Math.round(THREE.MathUtils.clamp(camera.fov, 25, 95));
    const tod = activeTimePreset === 'golden' ? 'sunset' : activeTimePreset;
    const parts = [
      pos.x.toFixed(2), pos.y.toFixed(2), pos.z.toFixed(2),
      tgt[0].toFixed(2), tgt[1].toFixed(2), tgt[2].toFixed(2),
      String(fov),
      tod,
    ];
    const cmpId = compareCtrl.getActiveViewId();
    if (cmpId) parts.push(encodeURIComponent(cmpId));
    return '#cam=' + parts.join(',');
  }

  async function copyTextSafe(text: string): Promise<boolean> {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  const btnShare = document.getElementById('btn-share');
  let shareResetTimer: number | null = null;
  btnShare?.addEventListener('click', () => {
    const hash = encodeCameraHash();
    try {
      window.history.replaceState(null, '', hash);
    } catch {}
    const fullUrl = window.location.href;
    void copyTextSafe(fullUrl);
    if (btnShare) {
      btnShare.textContent = 'Link Copied';
      btnShare.classList.add('active');
      if (shareResetTimer) window.clearTimeout(shareResetTimer);
      shareResetTimer = window.setTimeout(() => {
        btnShare.textContent = 'Share';
        btnShare.classList.remove('active');
      }, 2000);
    }
    uiRef?.showToast('Camera link copied to clipboard');
  });

  function restoreFromCameraHash() {
    const params = new URLSearchParams(window.location.search);
    if (params.has('shot')) return;
    const rawHash = window.location.hash || '';
    if (!rawHash.startsWith('#cam=')) return;
    const parts = rawHash.slice(5).split(',').map((s) => s.trim());
    if (parts.length < 7 || parts.length > 9) return;
    const nums = parts.slice(0, 6).map(Number);
    if (nums.some((n) => !Number.isFinite(n))) return;
    const [px, py, pz, tx, ty, tz] = nums;
    if (
      Math.abs(px) > 400 || Math.abs(pz) > 400 || py < -20 || py > 250 ||
      Math.abs(tx) > 500 || Math.abs(tz) > 500 || ty < -40 || ty > 250
    ) return;
    if (Math.hypot(tx - px, ty - py, tz - pz) < 0.05) return;

    // Support both 7-part (px,py,pz,tx,ty,tz,tod[,compareId]) and 8-part (px,py,pz,tx,ty,tz,fov,tod[,compareId])
    let fov = camera.fov;
    let todIdx = 6;
    const maybeFov = Number(parts[6]);
    if (Number.isFinite(maybeFov) && maybeFov >= 25 && maybeFov <= 95 && parts.length >= 8) {
      fov = maybeFov;
      todIdx = 7;
    }
    const tod = normalizeTimePreset(parts[todIdx] || '');
    if (!tod) return;
    const compareRaw = parts[todIdx + 1] ? decodeURIComponent(parts[todIdx + 1]) : null;

    envController.applyTimePreset(tod);
    uiRef?.setActiveTimeBtn(tod);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    nav.setMode('walk');
    nav.setCameraImmediate([px, py, pz], [tx, ty, tz]);
    if (compareRaw && COMPARE_VIEWS.some((v) => v.id === compareRaw)) {
      void compareCtrl.open(compareRaw);
    }
    renderFrame();
  }
  restoreFromCameraHash();

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  });

  let loopPaused = false;
  window.__LANAI__ = {
    pauseLoop(p: boolean) { loopPaused = p; },
    ready: false,
    setShot(key) {
      const cam = SHOWCASE_CAMERAS[key];
      if (key === 'dollhouseOcean') {
        nav.setMode('dollhouse');
        nav.update(0.016, 0);
      } else {
        nav.setMode('walk');
        nav.setCameraImmediate(cam.pos, cam.target);
      }
      uiRef?.updateFloorPlanCursor();
      renderFrame();
    },
    setTime(t) {
      const norm = normalizeTimePreset(String(t)) ?? 'midday';
      envController.applyTimePreset(norm);
      uiRef?.setActiveTimeBtn(norm);
      renderFrame();
    },
    setSolarHour(hour) {
      const info = envController.setSolarHour(hour);
      if (info.preset) uiRef?.setActiveTimeBtn(info.preset);
      renderFrame();
    },
    setMode(m) {
      nav.setMode(m);
      renderFrame();
    },
    setSliders(open) {
      house.setSlidersOpen(open, loopPaused);
      renderFrame();
    },
    setHud(visible) {
      uiRef?.setHudVisible(visible);
    },
    setHotspots(visible) {
      nav.setHotspotsVisible(visible);
      renderFrame();
    },
    async setCompare(id, mode, mix) {
      if (!id) {
        compareCtrl.close();
        renderFrame();
        return;
      }
      await compareCtrl.open(id, mode, mix);
      renderFrame();
    },
    nudgeCamera(dx, dy, dz) {
      camera.position.x += dx;
      camera.position.y += dy;
      camera.position.z += dz;
      camera.updateMatrixWorld(true);
      renderFrame();
    },
    sampleWalkFloorY(x, z, curY) {
      return sampleWalkFloorY(x, z, curY);
    },
    raycast(origin, dir, maxDist) {
      const rc = new THREE.Raycaster(
        new THREE.Vector3(origin[0], origin[1], origin[2]),
        new THREE.Vector3(dir[0], dir[1], dir[2]).normalize(),
        0.01,
        maxDist
      );
      const hits = rc.intersectObjects(scene.children, true).filter((h) => {
        let o: THREE.Object3D | null = h.object;
        while (o) { if (!o.visible) return false; o = o.parent; }
        if (!(h.object instanceof THREE.Mesh)) return false;
        if (h.object.userData && (h.object.userData.isHotspot || h.object.userData.isMeasure)) return false;
        return true;
      });
      if (hits.length === 0) return { hit: false, dist: maxDist, name: '', transparent: false, opacity: 1 };
      const h = hits[0];
      const rawMat = (h.object as THREE.Mesh).material;
      const m = Array.isArray(rawMat) ? rawMat[0] : rawMat;
      const mat = m as THREE.MeshStandardMaterial;
      return {
        hit: true,
        dist: Number(h.distance.toFixed(4)),
        name: h.object.name || (h.object.parent ? h.object.parent.name : '') || 'mesh',
        transparent: Boolean(mat && mat.transparent),
        opacity: mat && typeof mat.opacity === 'number' ? Number(mat.opacity.toFixed(2)) : 1,
      };
    },
  };

  const clock = new THREE.Clock();
  let frameCount = 0;

  function animate() {
    requestAnimationFrame(animate);
    if (loopPaused) return;
    const dt = clock.getDelta();
    const elapsed = clock.elapsedTime;

    env.update(elapsed);
    house.update(dt);
    furniture.update(elapsed);
    nav.update(dt, elapsed);
    uiRef?.update(dt);
    uiRef?.updateFloorPlanCursor();
    sound.update(camera.position.x, camera.position.y, camera.position.z);

    renderFrame();

    frameCount++;
    if (frameCount === 3) {
      window.__LANAI__.ready = true;
      if (loaderEl) loaderEl.classList.add('hidden');
    }
  }

  animate();
}

void boot().catch((err) => {
  const msg = err instanceof Error ? `${err.message}\n${err.stack || ''}` : String(err);
  showFatalError('Failed to initialize walkthrough', msg);
});
