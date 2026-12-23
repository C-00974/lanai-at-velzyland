import * as THREE from 'three';
import type { NavigationSystem } from './navigation';

export type CompareMode = 'wipe' | 'fade' | 'flip';

export interface CompareView {
  id: string;
  title: string;
  file: string;
  sourceType: 'Dated Site Photo' | 'Joe Rendering';
  sourceDate: string;
  authorityTier: string;
  fit: 'Solved Camera' | 'Matched by Eye';
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
  ar: number;
  note?: string;
}

export const COMPARE_VIEWS: CompareView[] = [
  {
    id: 'deck',
    title: 'On the Deck (Joe & Nancy)',
    file: 'deck.jpg',
    sourceType: 'Dated Site Photo',
    sourceDate: 'Jan 21, 2025',
    authorityTier: 'Tier 1 · Dated Site Photo',
    fit: 'Solved Camera',
    pos: [-2.05, 4.04, -8.55],
    target: [6.85, 4.05, -12.35],
    fov: 56.0,
    ar: 4 / 3,
  },
  {
    id: 'kitchen-nov26',
    title: 'Kitchen 18 Curly-Koa Cabinetry',
    file: 'kitchen-nov26.jpg',
    sourceType: 'Dated Site Photo',
    sourceDate: 'Nov 23, 2026',
    authorityTier: 'Tier 1 · Dated Site Photo',
    fit: 'Matched by Eye',
    pos: [7.55, 4.05, -0.55],
    target: [12.35, 3.55, 3.65],
    fov: 58,
    ar: 4 / 3,
    note: 'Nov 23, 2026 site photo confirming flush double-sided curly-koa bar, backlit open niches, and floating ceiling coffers.',
  },
  {
    id: 'poolwork',
    title: 'Multi-Arm Pool Shell',
    file: 'poolwork.jpg',
    sourceType: 'Dated Site Photo',
    sourceDate: 'Site Construction',
    authorityTier: 'Tier 1 · Dated Site Photo',
    fit: 'Solved Camera',
    pos: [-31.89, 8.47, -25.96],
    target: [-0.18, 2.57, -2.29],
    fov: 49.9,
    ar: 4 / 3,
  },
  {
    id: 'roofs',
    title: 'Standing-Seam Roofs (Drone)',
    file: 'roofs.jpg',
    sourceType: 'Dated Site Photo',
    sourceDate: 'Site Drone Photo',
    authorityTier: 'Tier 1 · Dated Site Photo',
    fit: 'Solved Camera',
    pos: [-28.39, 35.30, 26.57],
    target: [-2.19, 12.05, 7.25],
    fov: 43.8,
    ar: 16 / 9,
  },
  {
    id: 'beach',
    title: 'From Velzyland Beach',
    file: 'beach.jpg',
    sourceType: 'Dated Site Photo',
    sourceDate: 'Site Construction',
    authorityTier: 'Tier 1 · Dated Site Photo',
    fit: 'Matched by Eye',
    pos: [-13.4, 2.35, -34.2],
    target: [-2.6, 3.15, 0.0],
    fov: 58,
    ar: 4 / 3,
  },
  {
    id: 'hall',
    title: 'Y-Stair Atrium & Ocean',
    file: 'hall.jpg',
    sourceType: 'Joe Rendering',
    sourceDate: 'Pre-Build Design',
    authorityTier: 'Tier 3 · Architectural Rendering',
    fit: 'Matched by Eye',
    pos: [-0.68, 4.04, 5.55],
    target: [2.38, 4.08, 0.15],
    fov: 66,
    ar: 16 / 9,
  },
  {
    id: 'branch',
    title: 'Y-Stair Branch & Bookcase',
    file: 'branch.jpg',
    sourceType: 'Joe Rendering',
    sourceDate: 'Pre-Build Design',
    authorityTier: 'Tier 3 · Architectural Rendering',
    fit: 'Matched by Eye',
    pos: [2.42, 3.88, -2.85],
    target: [2.72, 4.34, 3.0],
    fov: 74,
    ar: 16 / 9,
  },
  {
    id: 'entry',
    title: 'Arrival, Entry Bridge & Guest Wing',
    file: 'entry.jpg',
    sourceType: 'Joe Rendering',
    sourceDate: 'Nov 2024',
    authorityTier: 'Tier 3 · Architectural Rendering',
    fit: 'Matched by Eye',
    pos: [-14.0, 2.05, 29.2],
    target: [-3.9, 3.05, 6.4],
    fov: 46,
    ar: 16 / 9,
  },
  {
    id: 'lawn',
    title: 'Ocean Lawn Elevation',
    file: 'lawn.jpg',
    sourceType: 'Joe Rendering',
    sourceDate: 'Aug 2023',
    authorityTier: 'Tier 3 · Architectural Rendering',
    fit: 'Matched by Eye',
    pos: [-2.0, 2.65, -31.5],
    target: [1.5, 3.35, 0.0],
    fov: 53,
    ar: 16 / 9,
    note: 'Drawn Aug 2023 prior to the revised 75 ft multi-arm A003 pool.',
  },
  {
    id: 'ocean-east',
    title: 'Oceanfront East & Lanai Overhang',
    file: 'ocean-east.jpg',
    sourceType: 'Joe Rendering',
    sourceDate: 'Aug 2023',
    authorityTier: 'Tier 3 · Architectural Rendering',
    fit: 'Matched by Eye',
    pos: [14.5, 3.1, -31.0],
    target: [5.5, 4.3, -2.5],
    fov: 56,
    ar: 16 / 9,
    note: 'East oceanfront rendering (2.4.jpg) highlighting the 2 line A.1 concrete columns and deep lanai overhang.',
  },
];

export interface CompareController {
  isActive: () => boolean;
  getActiveViewId: () => string | null;
  open: (viewId?: string, mode?: CompareMode, mix?: number) => Promise<void>;
  close: () => void;
  toggle: () => void;
  setMode: (mode: CompareMode) => void;
  setMix: (mix: number) => void;
}

export function initCompare(
  camera: THREE.PerspectiveCamera,
  nav: NavigationSystem,
  renderFrame: () => void,
  onVisibilityChange?: (active: boolean) => void
): CompareController {
  const overlayEl = document.getElementById('compare-overlay') as HTMLDivElement;
  const frameEl = document.getElementById('compare-frame') as HTMLDivElement;
  const imgEl = document.getElementById('compare-img') as HTMLImageElement;
  const dividerEl = document.getElementById('compare-divider') as HTMLDivElement;
  const selectEl = document.getElementById('compare-select') as HTMLSelectElement;
  const badgeEl = document.getElementById('compare-badge') as HTMLDivElement;
  const tierBadgeEl = document.getElementById('compare-tier-badge') as HTMLSpanElement | null;
  const noteEl = document.getElementById('compare-note') as HTMLDivElement;
  const sliderEl = document.getElementById('compare-slider') as HTMLInputElement;
  const sliderWrapEl = document.getElementById('compare-slider-wrap') as HTMLDivElement;
  const flipHintEl = document.getElementById('compare-flip-hint') as HTMLSpanElement;
  const btnPrev = document.getElementById('compare-prev') as HTMLButtonElement;
  const btnNext = document.getElementById('compare-next') as HTMLButtonElement;
  const btnClose = document.getElementById('compare-close') as HTMLButtonElement;
  const btnCompare = document.getElementById('btn-compare') as HTMLButtonElement;

  let active = false;
  let currentIdx = 0;
  let mode: CompareMode = 'wipe';
  let mix = 0.5;
  let flipShown = true;
  let savedPose: { pos: [number, number, number]; target: [number, number, number]; fov: number } | null = null;
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let moved = false;

  COMPARE_VIEWS.forEach((v, idx) => {
    const opt = document.createElement('option');
    opt.value = v.id;
    opt.textContent = (v.sourceType === 'Dated Site Photo' ? '[Photo] ' : '[Render] ') + v.title;
    if (idx === 0) opt.selected = true;
    selectEl.appendChild(opt);
  });

  function refUrl(file: string): string {
    const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
    return (base.endsWith('/') ? base : base + '/') + 'refs/' + file;
  }

  function applyLayoutAndCamera() {
    if (!active) return;
    const v = COMPARE_VIEWS[currentIdx];
    const W = window.innerWidth;
    const H = window.innerHeight;
    const ar = (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0)
      ? imgEl.naturalWidth / imgEl.naturalHeight
      : v.ar;

    const padX = Math.max(16, Math.round(W * 0.03));
    const maxW = Math.max(240, W - padX * 2);
    const maxH = Math.max(180, H - 184);
    let bw = maxW;
    let bh = bw / ar;
    if (bh > maxH) {
      bh = maxH;
      bw = bh * ar;
    }
    bw = Math.round(bw);
    bh = Math.round(bh);
    const bx = Math.round((W - bw) / 2);
    const by = Math.round((H - bh) / 2);

    frameEl.style.left = bx + 'px';
    frameEl.style.top = by + 'px';
    frameEl.style.width = bw + 'px';
    frameEl.style.height = bh + 'px';

    const halfRad = THREE.MathUtils.degToRad(v.fov * 0.5);
    const fullFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfRad) * (H / bh)));
    camera.fov = THREE.MathUtils.clamp(fullFov, 20, 120);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();

    nav.setCameraImmediate(v.pos, v.target);
    renderFrame();
  }

  function updateVisuals() {
    const pct = Math.round(mix * 100);
    sliderEl.value = String(pct);
    document.querySelectorAll('#compare-modes .btn').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.cmode === mode);
    });

    const imgStyle = imgEl.style as CSSStyleDeclaration & { webkitClipPath?: string };
    if (mode === 'wipe') {
      imgEl.style.opacity = '1';
      const rightInset = ((1 - mix) * 100).toFixed(2);
      const clip = 'inset(0 ' + rightInset + '% 0 0)';
      imgEl.style.clipPath = clip;
      imgStyle.webkitClipPath = clip;
      dividerEl.style.display = 'flex';
      dividerEl.style.left = (mix * 100).toFixed(2) + '%';
      sliderWrapEl.style.display = 'flex';
      flipHintEl.style.display = 'none';
    } else if (mode === 'fade') {
      imgEl.style.opacity = mix.toFixed(3);
      imgEl.style.clipPath = 'none';
      imgStyle.webkitClipPath = 'none';
      dividerEl.style.display = 'none';
      sliderWrapEl.style.display = 'flex';
      flipHintEl.style.display = 'none';
    } else {
      imgEl.style.opacity = flipShown ? '1' : '0';
      imgEl.style.clipPath = 'none';
      imgStyle.webkitClipPath = 'none';
      dividerEl.style.display = 'none';
      sliderWrapEl.style.display = 'none';
      flipHintEl.style.display = 'inline-block';
      flipHintEl.textContent = flipShown
        ? 'Showing: Reference (Tap or Space to flip to Live 3D)'
        : 'Showing: Live 3D (Tap or Space to flip to Reference)';
    }
  }

  function loadView(idx: number): Promise<void> {
    currentIdx = (idx + COMPARE_VIEWS.length) % COMPARE_VIEWS.length;
    const v = COMPARE_VIEWS[currentIdx];
    selectEl.value = v.id;
    badgeEl.textContent = v.authorityTier + ' · ' + v.sourceDate + ' · ' + v.fit;
    if (tierBadgeEl) {
      const isTier1 = v.authorityTier.startsWith('Tier 1');
      tierBadgeEl.className = isTier1 ? 'tier-1' : 'tier-3';
      tierBadgeEl.textContent = (isTier1 ? 'Tier 1 · Site Photo' : 'Tier 3 · Joe Rendering') + ' (' + v.sourceDate + ')';
    }
    if (v.note) {
      noteEl.textContent = v.note;
      noteEl.style.display = 'block';
    } else {
      noteEl.textContent = '';
      noteEl.style.display = 'none';
    }

    return new Promise((resolve) => {
      const done = () => {
        applyLayoutAndCamera();
        updateVisuals();
        resolve();
      };
      imgEl.onload = done;
      imgEl.onerror = done;
      const targetSrc = refUrl(v.file);
      if (imgEl.getAttribute('data-file') === v.file && imgEl.complete && imgEl.naturalWidth > 0) {
        done();
      } else {
        imgEl.setAttribute('data-file', v.file);
        imgEl.src = targetSrc;
      }
    });
  }

  async function open(viewId?: string, newMode?: CompareMode, newMix?: number): Promise<void> {
    if (!active) {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      savedPose = {
        pos: [camera.position.x, camera.position.y, camera.position.z],
        target: [
          camera.position.x + fwd.x * 8,
          camera.position.y + fwd.y * 8,
          camera.position.z + fwd.z * 8,
        ],
        fov: camera.fov,
      };
      active = true;
      overlayEl.classList.add('open');
      btnCompare.classList.add('active');
      nav.setHotspotsVisible(false);
      nav.setInputPaused(true);
      onVisibilityChange?.(true);
    }
    if (newMode) mode = newMode;
    if (typeof newMix === 'number') {
      mix = THREE.MathUtils.clamp(newMix, 0, 1);
      flipShown = mix >= 0.5;
    }
    const idx = viewId ? COMPARE_VIEWS.findIndex((v) => v.id === viewId) : currentIdx;
    await loadView(idx >= 0 ? idx : 0);
  }

  function close() {
    if (!active) return;
    active = false;
    overlayEl.classList.remove('open');
    btnCompare.classList.remove('active');
    nav.setInputPaused(false);
    nav.setHotspotsVisible(true);
    if (savedPose) {
      camera.fov = savedPose.fov;
      camera.updateProjectionMatrix();
      nav.setCameraImmediate(savedPose.pos, savedPose.target);
      savedPose = null;
    }
    renderFrame();
    onVisibilityChange?.(false);
  }

  function toggle() {
    if (active) close();
    else void open();
  }

  function setMode(m: CompareMode) {
    mode = m;
    if (m === 'flip') flipShown = true;
    updateVisuals();
  }

  function setMix(v: number) {
    mix = THREE.MathUtils.clamp(v, 0, 1);
    flipShown = mix >= 0.5;
    updateVisuals();
  }

  frameEl.addEventListener('pointerdown', (e) => {
    if (!active) return;
    dragging = true;
    moved = false;
    downX = e.clientX;
    downY = e.clientY;
    frameEl.setPointerCapture(e.pointerId);
    if (mode === 'wipe') {
      const r = frameEl.getBoundingClientRect();
      setMix((e.clientX - r.left) / Math.max(1, r.width));
    }
  });

  frameEl.addEventListener('pointermove', (e) => {
    if (!active || !dragging) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) moved = true;
    if (mode === 'wipe' || (mode === 'fade' && moved)) {
      const r = frameEl.getBoundingClientRect();
      setMix((e.clientX - r.left) / Math.max(1, r.width));
    }
  });

  frameEl.addEventListener('pointerup', (e) => {
    if (!active || !dragging) return;
    dragging = false;
    try { frameEl.releasePointerCapture(e.pointerId); } catch {}
    if (!moved && mode === 'flip') {
      flipShown = !flipShown;
      updateVisuals();
    } else if (!moved && mode === 'fade') {
      setMix(mix > 0.5 ? 0 : 1);
    }
  });

  selectEl.addEventListener('change', () => {
    const idx = COMPARE_VIEWS.findIndex((v) => v.id === selectEl.value);
    if (idx >= 0) void loadView(idx);
  });

  btnPrev.addEventListener('click', () => { void loadView(currentIdx - 1); });
  btnNext.addEventListener('click', () => { void loadView(currentIdx + 1); });
  btnClose.addEventListener('click', close);
  btnCompare.addEventListener('click', toggle);

  document.querySelectorAll('#compare-modes .btn').forEach((el) => {
    el.addEventListener('click', () => {
      setMode((el as HTMLElement).dataset.cmode as CompareMode);
    });
  });

  sliderEl.addEventListener('input', () => {
    setMix(Number(sliderEl.value) / 100);
  });

  window.addEventListener('resize', () => {
    if (active) applyLayoutAndCamera();
  });

  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (mode !== 'flip') setMode('flip');
      else {
        flipShown = !flipShown;
        updateVisuals();
      }
    }
  });

  return {
    isActive: () => active,
    getActiveViewId: () => (active ? COMPARE_VIEWS[currentIdx].id : null),
    open,
    close,
    toggle,
    setMode,
    setMix,
  };
}
