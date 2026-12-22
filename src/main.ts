import * as THREE from 'three';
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
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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

let uiRef: ReturnType<typeof initUI> | null = null;
const nav = createNavigation(camera, scene, renderer.domElement, (vp) => {
  uiRef?.highlightViewpoint(vp);
});
uiRef = initUI(nav, env, house);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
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
    renderer.render(scene, camera);
  },
  setTime(t) {
    env.applyTimePreset(t);
    renderer.render(scene, camera);
  },
  setMode(m) {
    nav.setMode(m);
    renderer.render(scene, camera);
  },
  setSliders(open) {
    house.setSlidersOpen(open);
  },
  setHud(visible) {
    uiRef?.setHudVisible(visible);
  },
  setHotspots(visible) {
    nav.setHotspotsVisible(visible);
    renderer.render(scene, camera);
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

  renderer.render(scene, camera);

  frameCount++;
  if (frameCount === 3) {
    window.__LANAI__.ready = true;
    const loader = document.getElementById('loader');
    if (loader) loader.classList.add('hidden');
  }
}

animate();
