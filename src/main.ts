import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createMaterialLibrary } from './textures';
import { buildEnvironment } from './environment';
import { buildHouse } from './house';
import { buildFurniture } from './furniture';
import { createNavigation, sampleWalkFloorY } from './navigation';
import { initCompare, type CompareMode } from './compare';
import { initMeasure } from './measure';
import { initUI } from './ui';
import { createSoundscape } from './audio';
import { SHOWCASE_CAMERAS, TimePreset, ViewMode } from './constants';

const container = document.getElementById('app')!;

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

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.12, 1600);

// Build PBR textures, Hawaiian Sky IBL + Velzyland ocean/palms, Levy House architecture & luxury interiors
const mats = createMaterialLibrary(renderer);
const env = buildEnvironment(scene, renderer, mats);
const house = buildHouse(scene, mats);
const furniture = buildFurniture(scene, mats);

// Refine sun shadow bias & penumbra softness for silky, acne-free interior architectural shadows
scene.traverse((obj) => {
  if (obj instanceof THREE.DirectionalLight && obj.castShadow) {
    obj.shadow.bias = -0.00022;
    obj.shadow.normalBias = 0.022;
    obj.shadow.radius = 2.6;
  }
});

// Arch-Viz Real-Time Post-Processing Pipeline:
// HalfFloat HDR MSAA render target -> RenderPass -> time-tuned UnrealBloomPass -> OutputPass (ACES + sRGB)
const isWebGL2 = renderer.capabilities.isWebGL2;
const renderTarget = new THREE.WebGLRenderTarget(
  Math.max(1, Math.floor(window.innerWidth * initialPixelRatio)),
  Math.max(1, Math.floor(window.innerHeight * initialPixelRatio)),
  {
    type: THREE.HalfFloatType,
    samples: isWebGL2 ? Math.min(4, renderer.capabilities.maxSamples) : 0,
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
  twilight: { threshold: 0.85, strength: 0.34, radius: 0.56 },
};

function applyBloomPreset(preset: TimePreset) {
  const cfg = BLOOM_PRESETS[preset];
  bloomPass.threshold = cfg.threshold;
  bloomPass.strength = cfg.strength;
  bloomPass.radius = cfg.radius;
}

// Wrap environment controller so UI buttons & programmatic time switches keep bloom synced
const envController = {
  ...env,
  applyTimePreset(preset: TimePreset) {
    env.applyTimePreset(preset);
    applyBloomPreset(preset);
  },
  setTimeBlend(from: TimePreset, to: TimePreset, t: number) {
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

// Programmatic verification & showcase hook
declare global {
  interface Window {
    __LANAI__: {
      ready: boolean;
      setShot: (key: keyof typeof SHOWCASE_CAMERAS) => void;
      setTime: (t: TimePreset) => void;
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
    renderFrame();
  },
  setTime(t) {
    envController.applyTimePreset(t);
    renderFrame();
  },
  setMode(m) {
    nav.setMode(m);
    renderFrame();
  },
  setSliders(open) {
    house.setSlidersOpen(open);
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
    const loader = document.getElementById('loader');
    if (loader) loader.classList.add('hidden');
  }
}

animate();
