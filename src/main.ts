import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createMaterialLibrary } from './textures';
import { buildEnvironment } from './environment';
import { buildHouse } from './house';
import { buildFurniture } from './furniture';
import { createNavigation } from './navigation';
import { initUI } from './ui';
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
};
applyBloomPreset('midday');

function renderFrame() {
  composer.render();
}

let uiRef: ReturnType<typeof initUI> | null = null;
const nav = createNavigation(camera, scene, renderer.domElement, (vp) => {
  uiRef?.highlightViewpoint(vp);
});
uiRef = initUI(nav, envController, house);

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
  uiRef?.updateFloorPlanCursor();

  renderFrame();

  frameCount++;
  if (frameCount === 3) {
    window.__LANAI__.ready = true;
    const loader = document.getElementById('loader');
    if (loader) loader.classList.add('hidden');
  }
}

animate();
