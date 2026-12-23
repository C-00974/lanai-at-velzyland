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

    const addPlanLabel = (x: number, y: number, text: string, color = 'rgba(240, 232, 218, 0.58)', size = 1.25) => {
      const t = svgEl('text', { x, y, fill: color, 'font-size': size, 'text-anchor': 'middle', 'pointer-events': 'none' });
      t.textContent = text;
      fpSvg.appendChild(t);
    };

    // Ocean band at top (-Z)
    fpSvg.appendChild(svgEl('rect', { x: -25, y: -23, width: 48, height: 6.0, fill: 'rgba(28, 128, 152, 0.28)' }));
    const oceanTxt = svgEl('text', { x: -1, y: -19.2, fill: '#7fd8e8', 'font-size': 2.0, 'text-anchor': 'middle', 'letter-spacing': '0.18em' });
    oceanTxt.textContent = 'VELZYLAND OCEAN';
    fpSvg.appendChild(oceanTxt);

    if (currentLevel === 'main') {
      // Round 32: Synced Main Level (+22.5' / +23.5') Permit A003 Architecture
      // 75'-0" Multi-Arm Infinity Pool: Main Basin + 11'-6" East Arm + 11'-0" South Arm + Raised NW Waterfall Basin + Flush East Spa
      fpSvg.appendChild(svgEl('rect', { x: -9.8, y: -17.6, width: 16.5, height: 3.8, rx: 0.35, fill: 'rgba(38, 198, 212, 0.42)', stroke: '#6ae8f2', 'stroke-width': 0.24 }));
      fpSvg.appendChild(svgEl('rect', { x: 6.7, y: -16.8, width: 5.8, height: 3.0, rx: 0.3, fill: 'rgba(38, 198, 212, 0.38)', stroke: '#6ae8f2', 'stroke-width': 0.22 }));
      fpSvg.appendChild(svgEl('rect', { x: -11.4, y: -13.8, width: 3.3, height: 5.6, rx: 0.3, fill: 'rgba(38, 198, 212, 0.38)', stroke: '#6ae8f2', 'stroke-width': 0.22 }));
      fpSvg.appendChild(svgEl('rect', { x: -11.4, y: -17.6, width: 3.2, height: 2.2, rx: 0.25, fill: 'rgba(116, 232, 240, 0.55)', stroke: '#a4f4fa', 'stroke-width': 0.2 }));
      fpSvg.appendChild(svgEl('rect', { x: 9.8, y: -16.6, width: 2.6, height: 2.5, rx: 0.25, fill: 'rgba(92, 224, 236, 0.52)', stroke: '#9cf0f8', 'stroke-width': 0.2 }));
      // Honed-Coral Lower Terrace (+20.67') + Two 12" Teak Steps (DN)
      fpSvg.appendChild(svgEl('rect', { x: -5.2, y: -13.8, width: 13.6, height: 4.2, fill: 'rgba(218, 206, 186, 0.24)', stroke: '#d8c9b0', 'stroke-width': 0.2 }));
      fpSvg.appendChild(svgEl('line', { x1: -2.1, y1: -9.6, x2: 8.4, y2: -9.6, stroke: '#e5c185', 'stroke-width': 0.22 }));
      fpSvg.appendChild(svgEl('line', { x1: -2.1, y1: -10.1, x2: 8.4, y2: -10.1, stroke: '#e5c185', 'stroke-width': 0.18 }));
      // Covered Main Ocean Lanai + East Sun Deck
      fpSvg.appendChild(svgEl('rect', { x: -2.1, y: -9.6, width: 10.5, height: 3.5, fill: 'rgba(182, 130, 78, 0.35)', stroke: '#c79a63', 'stroke-width': 0.24 }));
      fpSvg.appendChild(svgEl('rect', { x: 8.4, y: -11.3, width: 11.4, height: 5.2, fill: 'rgba(182, 130, 78, 0.35)', stroke: '#c79a63', 'stroke-width': 0.24 }));
      // Confirmed 2 Oceanfront Line A.1 Columns at Grids 6 (x=6.10) & 8 (x=18.29)
      for (const colX of [6.10, 18.29]) {
        fpSvg.appendChild(svgEl('rect', { x: colX - 0.42, y: -10.92, width: 0.84, height: 0.84, fill: '#f0e2c8', stroke: '#16212b', 'stroke-width': 0.2 }));
      }
      // Outdoor Summer Kitchen on East Lanai (x=15.6..18.1, z=-7.2..-6.3)
      fpSvg.appendChild(svgEl('rect', { x: 15.6, y: -7.15, width: 2.5, height: 0.85, fill: 'rgba(220, 224, 228, 0.45)', stroke: '#f0e6d4', 'stroke-width': 0.18 }));
      // Main Ocean Bays (Living 22, Dining 12, Family Bay, Kitchen 18, Library 21)
      fpSvg.appendChild(svgEl('rect', { x: 0, y: -6.1, width: 18.3, height: 12.2, fill: 'rgba(240, 232, 218, 0.14)', stroke: '#e8d7bc', 'stroke-width': 0.3 }));
      // Study 26 & Library 20 inland pavilion (z = 6.1..9.3)
      fpSvg.appendChild(svgEl('rect', { x: 0, y: 6.1, width: 8.3, height: 3.2, fill: 'rgba(240, 232, 218, 0.12)', stroke: '#d8c5a8', 'stroke-width': 0.24 }));
      fpSvg.appendChild(svgEl('line', { x1: 4.55, y1: 6.1, x2: 4.55, y2: 9.3, stroke: 'rgba(232, 215, 188, 0.45)', 'stroke-width': 0.18 }));
      // Kitchen 18 flush double-sided bar, prep island & tall east cabinets + Library 21 screen
      fpSvg.appendChild(svgEl('rect', { x: 7.9, y: 1.05, width: 4.0, height: 0.65, fill: 'rgba(196, 128, 72, 0.48)', stroke: '#e5c185', 'stroke-width': 0.16 }));
      fpSvg.appendChild(svgEl('rect', { x: 8.0, y: 2.45, width: 4.1, height: 0.85, fill: 'rgba(196, 128, 72, 0.48)', stroke: '#e5c185', 'stroke-width': 0.16 }));
      fpSvg.appendChild(svgEl('rect', { x: 14.9, y: 1.8, width: 0.65, height: 3.4, fill: 'rgba(182, 114, 62, 0.52)', stroke: '#d8a972', 'stroke-width': 0.16 }));
      fpSvg.appendChild(svgEl('line', { x1: 15.65, y1: 0.6, x2: 15.65, y2: 6.1, stroke: 'rgba(232, 215, 188, 0.45)', 'stroke-width': 0.18 }));
      addPlanLabel(17.0, 3.6, 'Lib 21');
      addPlanLabel(15.2, -3.0, 'Family');
      // Y-Stair Void & Widened 86" x 98" Pivot Entry Opening (x=0.85, z=6.1)
      fpSvg.appendChild(svgEl('rect', { x: 0, y: 0, width: 6.1, height: 6.1, fill: 'rgba(214, 179, 120, 0.18)', stroke: '#e5c185', 'stroke-width': 0.22, 'stroke-dasharray': '0.6 0.4' }));
      fpSvg.appendChild(svgEl('line', { x1: -0.24, y1: 6.1, x2: 1.94, y2: 6.1, stroke: '#ffdf9e', 'stroke-width': 0.52 }));
      // Guest Wing (+23.5') with Suites 14, 15, 16 & Hall 17 partitions
      fpSvg.appendChild(svgEl('rect', { x: -22.4, y: -3.75, width: 20.3, height: 9.85, fill: 'rgba(240, 232, 218, 0.11)', stroke: '#d6c3a5', 'stroke-width': 0.28 }));
      for (const gx of [-14.3, -8.9]) {
        fpSvg.appendChild(svgEl('line', { x1: gx, y1: -3.75, x2: gx, y2: 2.7, stroke: 'rgba(214, 195, 165, 0.45)', 'stroke-width': 0.18 }));
      }
      fpSvg.appendChild(svgEl('line', { x1: -14.3, y1: 2.7, x2: -2.1, y2: 2.7, stroke: 'rgba(214, 195, 165, 0.4)', 'stroke-width': 0.16 }));
      addPlanLabel(-18.4, 1.2, 'Guest 16');
      addPlanLabel(-11.6, -1.0, '14');
      addPlanLabel(-5.8, -1.0, '15');
      // 18-Riser Exterior Spiral Stair (x=19.65, z=-4.5)
      fpSvg.appendChild(svgEl('circle', { cx: 19.65, cy: -4.5, r: 1.15, fill: 'rgba(30, 36, 42, 0.55)', stroke: '#e5c185', 'stroke-width': 0.22 }));
      fpSvg.appendChild(svgEl('circle', { cx: 19.65, cy: -4.5, r: 0.25, fill: '#e5c185' }));
    } else if (currentLevel === 'upper') {
      // Round 32: Synced Upper Level (+33.0') Permit Architecture
      // Y-Stair Gallery Void (dashed amber)
      fpSvg.appendChild(svgEl('rect', { x: 0, y: 0, width: 6.1, height: 6.1, fill: 'rgba(214, 179, 120, 0.12)', stroke: '#e5c185', 'stroke-width': 0.22, 'stroke-dasharray': '0.6 0.4' }));
      addPlanLabel(3.05, 3.4, 'Atrium Void', 'rgba(229, 193, 133, 0.72)');
      // Upper Pavilion (Study 32, Primary 33, Bath 31, WIC/Laundry 34)
      fpSvg.appendChild(svgEl('rect', { x: 6.1, y: -6.1, width: 12.3, height: 12.2, fill: 'rgba(240, 232, 218, 0.16)', stroke: '#e8d7bc', 'stroke-width': 0.3 }));
      fpSvg.appendChild(svgEl('line', { x1: 10.4, y1: -6.1, x2: 10.4, y2: 0.0, stroke: 'rgba(232, 215, 188, 0.48)', 'stroke-width': 0.2 }));
      fpSvg.appendChild(svgEl('line', { x1: 6.1, y1: 0.0, x2: 18.4, y2: 0.0, stroke: 'rgba(232, 215, 188, 0.48)', 'stroke-width': 0.2 }));
      // Upper Ocean Balcony
      fpSvg.appendChild(svgEl('rect', { x: 6.1, y: -9.1, width: 12.3, height: 3.0, fill: 'rgba(182, 130, 78, 0.32)', stroke: '#c79a63', 'stroke-width': 0.25 }));
      // Primary Bath 31 + D27 Cantilevered East Balcony
      fpSvg.appendChild(svgEl('rect', { x: 15.85, y: 0, width: 2.55, height: 6.1, fill: 'rgba(104, 200, 206, 0.20)', stroke: '#84dce2', 'stroke-width': 0.24 }));
      fpSvg.appendChild(svgEl('rect', { x: 18.4, y: 1.2, width: 1.35, height: 4.8, fill: 'rgba(182, 130, 78, 0.34)', stroke: '#e5c185', 'stroke-width': 0.22 }));
      addPlanLabel(8.25, -2.8, 'Study 32');
      addPlanLabel(14.4, -2.8, 'Primary 33');
      addPlanLabel(10.9, 3.4, 'WIC / Ldry 34');
      addPlanLabel(17.1, 3.4, 'Bath 31', '#a4ecf2');
      // 18-Riser Exterior Spiral Stair Upper Landing (x=19.65, z=-4.5)
      fpSvg.appendChild(svgEl('circle', { cx: 19.65, cy: -4.5, r: 1.15, fill: 'rgba(30, 36, 42, 0.55)', stroke: '#e5c185', 'stroke-width': 0.22 }));
      fpSvg.appendChild(svgEl('circle', { cx: 19.65, cy: -4.5, r: 0.25, fill: '#e5c185' }));
    } else {
      // Round 32: Synced Ground Level (+15.0') Permit Architecture
      // 3-Bay Garage (x = -22.4..-5.35, z = -0.18..6.09) + 3 inland & 2 seaward garage bay ticks
      fpSvg.appendChild(svgEl('rect', { x: -22.4, y: -0.2, width: 17.06, height: 6.27, fill: 'rgba(212, 198, 176, 0.18)', stroke: '#d8c5a8', 'stroke-width': 0.3 }));
      for (const gx of [-19.8, -16.15, -12.5]) {
        fpSvg.appendChild(svgEl('line', { x1: gx - 1.3, y1: 6.07, x2: gx + 1.3, y2: 6.07, stroke: '#f0cfa0', 'stroke-width': 0.45 }));
      }
      addPlanLabel(-13.9, 3.2, '3-Bay Garage');
      // Sheltered 3-Board Surf Alcove & Ground Rinse Shower (x = -9.6..-5.6, z = -1.2..-0.2)
      fpSvg.appendChild(svgEl('rect', { x: -9.6, y: -1.35, width: 4.1, height: 1.15, rx: 0.2, fill: 'rgba(92, 196, 206, 0.28)', stroke: '#7fd8e8', 'stroke-width': 0.2 }));
      // Cascade Stream + +17.5' Horizontal Wood Bridge + 10-Riser Entry Stair + 4 Cut Basalt Walk Stones
      fpSvg.appendChild(svgEl('rect', { x: -5.4, y: 12.1, width: 5.6, height: 2.0, rx: 0.4, fill: 'rgba(38, 198, 212, 0.36)', stroke: '#6ae8f2', 'stroke-width': 0.18 }));
      fpSvg.appendChild(svgEl('rect', { x: -3.0, y: 9.1, width: 2.04, height: 2.8, fill: 'rgba(214, 179, 120, 0.34)', stroke: '#e5c185', 'stroke-width': 0.24 }));
      for (let t = 0; t < 5; t++) {
        const ty = 9.45 + t * 0.52;
        fpSvg.appendChild(svgEl('line', { x1: -2.95, y1: ty, x2: -1.01, y2: ty, stroke: 'rgba(245, 220, 175, 0.55)', 'stroke-width': 0.12 }));
      }
      fpSvg.appendChild(svgEl('rect', { x: -3.0, y: 11.9, width: 2.04, height: 2.7, fill: 'rgba(182, 130, 78, 0.42)', stroke: '#f0cfa0', 'stroke-width': 0.24 }));
      for (let b = 0; b < 4; b++) {
        fpSvg.appendChild(svgEl('rect', { x: -2.85, y: 15.1 + b * 1.15, width: 1.74, height: 0.72, rx: 0.16, fill: 'rgba(140, 148, 156, 0.45)', stroke: '#c8d0d6', 'stroke-width': 0.18 }));
      }
      addPlanLabel(1.8, 13.5, 'Bridge + 10 Risers');
      addPlanLabel(1.6, 17.5, '4 Basalt Stones');
      // Beach Stair (x = 16.9..19.3, z = -20.6..-15.8) + Outdoor Beach Rinse Shower (x = 19.65, z = -14.85)
      fpSvg.appendChild(svgEl('rect', { x: 16.9, y: -20.6, width: 2.4, height: 4.8, fill: 'rgba(182, 130, 78, 0.35)', stroke: '#c79a63', 'stroke-width': 0.25 }));
      fpSvg.appendChild(svgEl('rect', { x: 19.1, y: -15.4, width: 1.15, height: 1.15, rx: 0.2, fill: 'rgba(92, 196, 206, 0.34)', stroke: '#7fd8e8', 'stroke-width': 0.2 }));
      addPlanLabel(18.1, -13.6, 'Beach Stair & Shw');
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
