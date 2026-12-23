import { FloorLevel, TimePreset, VIEWPOINTS, ViewMode, Viewpoint } from './constants';
import { NavigationSystem } from './navigation';
import { EnvironmentSystem } from './environment';
import { HouseSystem } from './house';

export interface UISystem {
  highlightViewpoint: (vp: Viewpoint) => void;
  updateFloorPlanCursor: () => void;
  setHudVisible: (visible: boolean) => void;
}

export function initUI(
  nav: NavigationSystem,
  env: EnvironmentSystem,
  house: HouseSystem
): UISystem {
  const hudEl = document.getElementById('hud')!;
  const roomStrip = document.getElementById('room-strip')!;
  const toastEl = document.getElementById('room-toast')!;
  const fpPanel = document.getElementById('floorplan-panel')!;
  const fpSvg = document.getElementById('fp-svg')!;
  const btnSliders = document.getElementById('btn-sliders')!;
  const btnLook = document.getElementById('btn-look')!;
  const btnFloorPlan = document.getElementById('btn-floorplan')!;
  const btnTour = document.getElementById('btn-tour');

  let slidersOpen = true;
  let currentLevel: FloorLevel = 'main';
  let toastTimer: number | null = null;
  let hudVisible = true;
  let tourActive = false;
  let tourIndex = 0;
  let tourTimer: number | null = null;

  const showToast = (text: string) => {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 3200);
  };

  // Populate bottom room jump strip
  const roomButtons = new Map<string, HTMLButtonElement>();
  const quickRooms = VIEWPOINTS.filter((v) =>
    [
      'lanai-joe-nancy',
      'ystair-atrium',
      'living-kitchen',
      'kitchen-islands',
      'lanai-summer-kitchen',
      'guest-wing',
      'upper-loft',
      'upper-study-32',
      'primary-suite',
      'bath31-primary',
      'pool-deck',
      'garden-entry',
      'ground-surf-alcove',
    ].includes(v.id)
  );
  for (const vp of quickRooms) {
    const b = document.createElement('button');
    b.className = 'room-btn';
    b.textContent = vp.shortLabel;
    b.addEventListener('click', () => {
      stopTour();
      tourIndex = quickRooms.indexOf(vp);
      nav.glideToViewpoint(vp);
      highlightViewpoint(vp);
      setActiveModeBtn('walk');
    });
    roomStrip.appendChild(b);
    roomButtons.set(vp.id, b);
  }

  function highlightViewpoint(vp: Viewpoint) {
    roomButtons.forEach((btn, id) => btn.classList.toggle('active', id === vp.id));
    showToast(vp.label + ' — ' + vp.description);
    if (vp.level !== currentLevel) {
      currentLevel = vp.level;
      renderFloorPlan();
      document.querySelectorAll('#fp-tabs .btn').forEach((el) => {
        el.classList.toggle('active', (el as HTMLElement).dataset.level === currentLevel);
      });
    }
  }

  // Time of Day buttons
  document.querySelectorAll('#time-group .btn').forEach((el) => {
    el.addEventListener('click', () => {
      const t = (el as HTMLElement).dataset.time as TimePreset;
      env.applyTimePreset(t);
      document.querySelectorAll('#time-group .btn').forEach((b) => b.classList.toggle('active', b === el));
    });
  });

  // View Mode buttons
  const setActiveModeBtn = (m: ViewMode) => {
    document.querySelectorAll('#mode-group .btn').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.mode === m);
    });
  };
  document.querySelectorAll('#mode-group .btn').forEach((el) => {
    el.addEventListener('click', () => {
      const m = (el as HTMLElement).dataset.mode as ViewMode;
      nav.setMode(m);
      setActiveModeBtn(m);
      if (m === 'dollhouse') showToast('Dollhouse Orbit — Drag to orbit, scroll to zoom');
      if (m === 'photo') showToast("Joe & Nancy's Oceanfront Lanai Photo Match");
    });
  });

  // Sliders Open / Closed toggle
  btnSliders.addEventListener('click', () => {
    slidersOpen = !slidersOpen;
    house.setSlidersOpen(slidersOpen);
    btnSliders.textContent = slidersOpen ? 'Sliders: Open' : 'Sliders: Closed';
    btnSliders.classList.toggle('active', slidersOpen);
  });

  // Direct Look / Drag-Pan toggle
  btnLook.addEventListener('click', () => {
    const next = !nav.getDirectLook();
    nav.setDirectLook(next);
    btnLook.textContent = next ? 'Look: Direct' : 'Look: Drag-Pan';
    btnLook.classList.toggle('active', next);
    showToast(next ? 'Direct Look — Swipe right turns right, swipe up looks up' : 'Drag-Pan — Grab & pull the scene');
  });

  // Floor Plan drawer toggle
  btnFloorPlan.addEventListener('click', () => {
    const isOpen = fpPanel.classList.toggle('open');
    btnFloorPlan.classList.toggle('active', isOpen);
  });

  document.querySelectorAll('#fp-tabs .btn').forEach((el) => {
    el.addEventListener('click', () => {
      currentLevel = (el as HTMLElement).dataset.level as FloorLevel;
      document.querySelectorAll('#fp-tabs .btn').forEach((b) => b.classList.toggle('active', b === el));
      renderFloorPlan();
    });
  });

  function stopTour() {
    if (!tourActive) return;
    tourActive = false;
    if (tourTimer) {
      window.clearInterval(tourTimer);
      tourTimer = null;
    }
    if (btnTour) {
      btnTour.classList.remove('active');
      btnTour.textContent = 'Tour';
    }
  }

  function stepTour(delta: number) {
    tourIndex = (tourIndex + delta + quickRooms.length) % quickRooms.length;
    const vp = quickRooms[tourIndex];
    nav.glideToViewpoint(vp);
    highlightViewpoint(vp);
    setActiveModeBtn('walk');
  }

  if (btnTour) {
    btnTour.addEventListener('click', () => {
      if (tourActive) {
        stopTour();
        showToast('Guided Tour paused');
      } else {
        tourActive = true;
        btnTour.classList.add('active');
        btnTour.textContent = 'Tour: On';
        stepTour(1);
        tourTimer = window.setInterval(() => stepTour(1), 5200);
      }
    });
  }

  // Cancel auto-tour gracefully on manual canvas drag/interaction
  const appEl = document.getElementById('app');
  appEl?.addEventListener('pointerdown', () => stopTour());

  // Keyboard H to toggle clean HUD, [ / ] to step guided tour stops
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyH') {
      setHudVisible(!hudVisible);
    } else if (e.code === 'BracketRight') {
      stopTour();
      stepTour(1);
    } else if (e.code === 'BracketLeft') {
      stopTour();
      stepTour(-1);
    }
  });

  function setHudVisible(visible: boolean) {
    hudVisible = visible;
    hudEl.classList.toggle('hud-hidden', !visible);
  }

  // Interactive SVG Floor Plan Renderer
  const NS = 'http://www.w3.org/2000/svg';
  let camMarker: SVGGElement | null = null;

  function svgEl(tag: string, attrs: Record<string, string | number>): SVGElement {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function renderFloorPlan() {
    while (fpSvg.firstChild) fpSvg.removeChild(fpSvg.firstChild);

    // Ocean band at top (-Z)
    fpSvg.appendChild(svgEl('rect', { x: -25, y: -22, width: 48, height: 6.5, fill: 'rgba(28, 128, 152, 0.28)' }));
    const oceanTxt = svgEl('text', { x: -1, y: -17.5, fill: '#7fd8e8', 'font-size': 2.1, 'text-anchor': 'middle', 'letter-spacing': '0.18em' });
    oceanTxt.textContent = 'VELZYLAND OCEAN';
    fpSvg.appendChild(oceanTxt);

    if (currentLevel === 'main') {
      // 75'-0" Multi-Arm Infinity Pool (Main Basin + East Arm + South Arm)
      fpSvg.appendChild(svgEl('rect', { x: -9.8, y: -17.6, width: 16.5, height: 3.8, rx: 0.4, fill: 'rgba(38, 198, 212, 0.42)', stroke: '#6ae8f2', 'stroke-width': 0.25 }));
      fpSvg.appendChild(svgEl('rect', { x: 6.7, y: -16.8, width: 5.8, height: 3.0, rx: 0.3, fill: 'rgba(38, 198, 212, 0.38)', stroke: '#6ae8f2', 'stroke-width': 0.22 }));
      fpSvg.appendChild(svgEl('rect', { x: -11.4, y: -13.8, width: 3.3, height: 5.6, rx: 0.3, fill: 'rgba(38, 198, 212, 0.38)', stroke: '#6ae8f2', 'stroke-width': 0.22 }));
      // Lanai Deck
      fpSvg.appendChild(svgEl('rect', { x: -2.1, y: -11.3, width: 21.8, height: 5.2, fill: 'rgba(182, 130, 78, 0.35)', stroke: '#c79a63', 'stroke-width': 0.25 }));
      // Main Ocean Bays
      fpSvg.appendChild(svgEl('rect', { x: 0, y: -6.1, width: 18.3, height: 12.2, fill: 'rgba(240, 232, 218, 0.14)', stroke: '#e8d7bc', 'stroke-width': 0.3 }));
      // Guest Wing
      fpSvg.appendChild(svgEl('rect', { x: -22.4, y: -3.75, width: 20.3, height: 9.85, fill: 'rgba(240, 232, 218, 0.11)', stroke: '#d6c3a5', 'stroke-width': 0.28 }));
      // Y-Stair Void
      fpSvg.appendChild(svgEl('rect', { x: 0, y: 0, width: 6.1, height: 6.1, fill: 'rgba(214, 179, 120, 0.18)', stroke: '#e5c185', 'stroke-width': 0.22, 'stroke-dasharray': '0.6 0.4' }));
    } else if (currentLevel === 'upper') {
      fpSvg.appendChild(svgEl('rect', { x: 6.1, y: -6.1, width: 12.6, height: 12.2, fill: 'rgba(240, 232, 218, 0.16)', stroke: '#e8d7bc', 'stroke-width': 0.3 }));
      fpSvg.appendChild(svgEl('rect', { x: 6.1, y: -9.1, width: 12.6, height: 3.0, fill: 'rgba(182, 130, 78, 0.3)', stroke: '#c79a63', 'stroke-width': 0.25 }));
      fpSvg.appendChild(svgEl('rect', { x: 15.85, y: 0, width: 2.9, height: 4.1, fill: 'rgba(104, 200, 206, 0.18)', stroke: '#84dce2', 'stroke-width': 0.25 }));
    } else {
      fpSvg.appendChild(svgEl('rect', { x: -22.4, y: -0.2, width: 17.06, height: 6.27, fill: 'rgba(212, 198, 176, 0.18)', stroke: '#d8c5a8', 'stroke-width': 0.3 }));
      fpSvg.appendChild(svgEl('rect', { x: -3.0, y: 9.1, width: 2.04, height: 4.84, fill: 'rgba(214, 179, 120, 0.3)', stroke: '#e5c185', 'stroke-width': 0.25 }));
      fpSvg.appendChild(svgEl('rect', { x: 16.9, y: -20.6, width: 2.4, height: 4.8, fill: 'rgba(182, 130, 78, 0.35)', stroke: '#c79a63', 'stroke-width': 0.25 }));
    }

    // Clickable Viewpoint dots for this level
    for (const vp of VIEWPOINTS.filter((v) => v.level === currentLevel)) {
      const dot = svgEl('circle', {
        cx: vp.floorPos[0],
        cy: vp.floorPos[2],
        r: 1.15,
        fill: '#f5d79e',
        stroke: '#16212b',
        'stroke-width': 0.35,
        style: 'cursor:pointer',
      });
      dot.addEventListener('click', () => {
        nav.glideToViewpoint(vp);
        highlightViewpoint(vp);
        setActiveModeBtn('walk');
      });
      fpSvg.appendChild(dot);

      const lbl = svgEl('text', {
        x: vp.floorPos[0],
        y: vp.floorPos[2] + 2.7,
        fill: '#f5efe4',
        'font-size': 1.65,
        'text-anchor': 'middle',
        'pointer-events': 'none',
      });
      lbl.textContent = vp.shortLabel;
      fpSvg.appendChild(lbl);
    }

    // Live camera position + heading cone
    camMarker = svgEl('g', {}) as SVGGElement;
    camMarker.appendChild(svgEl('path', { d: 'M 0 0 L -2.2 -5.2 L 2.2 -5.2 Z', fill: 'rgba(255, 224, 160, 0.34)' }));
    camMarker.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 0.78, fill: '#ffdf9e', stroke: '#fff', 'stroke-width': 0.28 }));
    fpSvg.appendChild(camMarker);
    updateFloorPlanCursor();
  }

  function updateFloorPlanCursor() {
    if (!camMarker) return;
    const st = nav.getCameraState();
    const deg = -(st.yaw * 180) / Math.PI;
    camMarker.setAttribute('transform', 'translate(' + st.x.toFixed(2) + ' ' + st.z.toFixed(2) + ') rotate(' + deg.toFixed(1) + ')');
  }

  renderFloorPlan();
  highlightViewpoint(VIEWPOINTS[0]);

  return { highlightViewpoint, updateFloorPlanCursor, setHudVisible };
}
