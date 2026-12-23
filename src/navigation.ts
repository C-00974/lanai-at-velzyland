import * as THREE from 'three';
import { LEVELS, EYE, VIEWPOINTS, ViewMode, Viewpoint, SHOWCASE_CAMERAS } from './constants';

export interface NavigationSystem {
  glideToViewpoint: (vp: Viewpoint) => void;
  setCameraImmediate: (pos: [number, number, number], target: [number, number, number]) => void;
  setMode: (mode: ViewMode) => void;
  setDirectLook: (direct: boolean) => void;
  getDirectLook: () => boolean;
  getMode: () => ViewMode;
  getCameraState: () => { x: number; y: number; z: number; yaw: number };
  getLookTarget: () => [number, number, number];
  setHotspotsVisible: (visible: boolean) => void;
  setInputPaused: (paused: boolean) => void;
  update: (dt: number, elapsed: number) => void;
}

// Exact 23 Levy-Stair-Trace.json tread polygons for smooth first-person Y-staircase walking
const Y_STAIR_TREADS: { y: number; poly: [number, number][] }[] = [
  { y: LEVELS.MAIN + 0.16844, poly: [[-0.51681, 2.73169], [0.0657, 4.50494], [-0.25671, 4.75691], [-0.88934, 2.82922]] },
  { y: LEVELS.MAIN + 0.33688, poly: [[-0.14563, 2.63415], [0.37998, 4.2313], [0.0657, 4.50494], [-0.51681, 2.73169]] },
  { y: LEVELS.MAIN + 0.50533, poly: [[0.71594, 4.02268], [0.37998, 4.2313], [-0.14563, 2.63415], [0.22691, 2.53797]] },
  { y: LEVELS.MAIN + 0.67377, poly: [[0.9801, 3.84522], [0.71594, 4.02268], [0.22691, 2.53797], [0.80129, 2.38625]] },
  { y: LEVELS.MAIN + 0.84221, poly: [[0.9801, 3.84522], [0.80129, 2.38625], [1.30522, 2.21962], [1.31335, 3.75446]] },
  { y: LEVELS.MAIN + 0.16844, poly: [[3.80594, 1.37025], [2.47972, 0.50868], [2.55558, 0.21336], [4.00101, 1.15214]] },
  { y: LEVELS.MAIN + 0.33688, poly: [[2.40521, 0.80399], [2.47972, 0.50868], [3.80594, 1.37025], [3.64202, 1.60731]] },
  { y: LEVELS.MAIN + 0.50533, poly: [[2.40521, 0.80399], [3.64202, 1.60731], [3.53229, 1.88095], [2.32393, 1.09525]] },
  { y: LEVELS.MAIN + 0.67377, poly: [[2.32393, 1.09525], [3.53229, 1.88095], [3.45237, 2.12479], [2.15731, 1.45694]] },
  { y: LEVELS.MAIN + 0.84221, poly: [[2.15731, 1.45694], [3.45237, 2.12479], [3.41715, 2.34967], [1.83354, 1.85657]] },
  { y: LEVELS.MAIN + 1.01065, poly: [[1.31335, 3.75446], [1.30522, 2.21962], [1.62357, 2.05977], [1.76581, 1.94056], [1.83354, 1.85657], [3.41715, 2.34967], [3.42257, 2.61518], [1.9514, 2.29548], [1.61273, 3.71788]] },
  { y: LEVELS.MAIN + 1.17909, poly: [[1.61273, 3.71788], [1.9514, 2.29548], [3.42257, 2.61518], [3.45372, 2.82245], [2.42824, 2.84141], [1.85928, 3.73956]] },
  { y: LEVELS.MAIN + 1.34754, poly: [[1.85928, 3.73956], [2.42824, 2.84141], [3.45372, 2.82245], [3.54449, 3.027], [2.76013, 3.21124], [2.15595, 3.81542]] },
  { y: LEVELS.MAIN + 1.51598, poly: [[3.60003, 3.14757], [2.42011, 3.99965], [2.15595, 3.81542], [2.76013, 3.21124], [3.54449, 3.027]] },
  { y: LEVELS.MAIN + 1.68442, poly: [[3.76801, 3.31013], [2.76555, 4.29362], [2.42011, 3.99965], [3.60003, 3.14757]] },
  { y: LEVELS.MAIN + 1.85286, poly: [[3.9414, 3.44695], [3.11641, 4.59029], [2.76555, 4.29362], [3.76801, 3.31013]] },
  { y: LEVELS.MAIN + 2.02131, poly: [[4.12835, 3.56074], [3.49978, 4.83955], [3.11641, 4.59029], [3.9414, 3.44695]] },
  { y: LEVELS.MAIN + 2.18975, poly: [[4.32748, 3.6515], [3.92244, 5.01972], [3.49978, 4.83955], [4.12835, 3.56074]] },
  { y: LEVELS.MAIN + 2.35819, poly: [[4.53881, 3.72195], [4.36677, 5.13215], [3.92244, 5.01972], [4.32748, 3.6515]] },
  { y: LEVELS.MAIN + 2.52663, poly: [[4.76369, 3.75988], [4.82465, 5.18905], [4.36677, 5.13215], [4.53881, 3.72195]] },
  { y: LEVELS.MAIN + 2.69507, poly: [[4.99669, 3.76123], [5.28523, 5.16873], [4.82465, 5.18905], [4.76369, 3.75988]] },
  { y: LEVELS.MAIN + 2.86352, poly: [[4.99669, 3.76123], [5.24188, 3.74091], [5.71737, 5.07119], [5.28523, 5.16873]] },
  { y: LEVELS.MAIN + 3.03196, poly: [[5.71737, 5.07119], [5.24188, 3.74091], [5.52772, 3.67995], [6.13461, 4.93437]] },
];

function pointInPoly2D(px: number, pz: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const intersect = (zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function sampleWalkFloorY(x: number, z: number, currentFloorY: number): number {
  // 1. Traced Y-Staircase (Branch A, Branch B, T6 merge, Upper flight -> U = 5.6388 m)
  if (x >= -1.05 && x <= 6.28 && z >= 0.05 && z <= 5.35 && currentFloorY >= LEVELS.MAIN - 0.6) {
    for (const tread of Y_STAIR_TREADS) {
      if (pointInPoly2D(x, z, tread.poly)) {
        // Avoid snapping up/down across more than ~1.1 m if walking beside the stair
        if (Math.abs(tread.y - currentFloorY) < 0.42) {
          return tread.y;
        }
      }
    }
    // Smooth top landing transition onto Upper Gallery (U)
    if (x > 5.75 && z >= 3.3 && z <= 5.4 && currentFloorY > LEVELS.MAIN + 2.2) {
      return LEVELS.UPPER;
    }
  }

  // 1b. Exterior Matte Dark-Steel Spiral Stair (center x=19.65, z=-4.5, radius ~1.07 m, 18 risers MAIN -> UPPER)
  {
    const sdx = x - 19.65;
    const sdz = z - -4.5;
    const sDist = Math.hypot(sdx, sdz);
    if (sDist >= 0.14 && sDist <= 1.28 && currentFloorY >= LEVELS.MAIN - 0.35) {
      let ang = Math.atan2(sdz, sdx);
      if (ang < 0) ang += Math.PI * 2;
      const t = THREE.MathUtils.clamp(ang / (Math.PI * 1.85), 0, 1);
      const spiralY = THREE.MathUtils.lerp(LEVELS.MAIN, LEVELS.UPPER, t);
      if (Math.abs(spiralY - currentFloorY) < 1.25) {
        return spiralY;
      }
    }
  }

  // 2. If currently on Upper Level (U), stay cleanly on Upper Level
  if (currentFloorY > LEVELS.MAIN + 2.25) {
    return LEVELS.UPPER;
  }

  // 3. Permit A003 Entry Approach: 4 Cut Basalt Walk Stones (z=18.96..15.85) -> +17.5' Wood Bridge (z=15.85..11.80) -> 10 Risers (z=11.80..9.06)
  if (x >= -4.25 && x <= -0.85 && z >= 9.00 && z <= 19.05) {
    const BRIDGE_Y = 0.9144;
    if (z >= 15.85) {
      const t = THREE.MathUtils.clamp((18.96 - z) / (18.96 - 15.85), 0, 1);
      return t * BRIDGE_Y;
    }
    if (z >= 11.80 && x >= -3.10) {
      return BRIDGE_Y;
    }
    if (x >= -3.05 && z < 11.80) {
      const t = THREE.MathUtils.clamp((11.80 - z) / (11.80 - 9.06), 0, 1);
      return THREE.MathUtils.lerp(BRIDGE_Y, LEVELS.MAIN, t);
    }
  }

  // 3b. Oceanfront Lower Pool Terrace (+20.67', y = 1.881) & two 12" steps (z = -10.21..-9.60)
  if (x >= -5.25 && x <= 8.45 && z >= -11.45 && z <= -9.55 && currentFloorY >= 1.2) {
    const TERRACE_Y = 1.881;
    if (z <= -10.21 && x <= 7.79) return TERRACE_Y;
    if (z > -10.21 && x <= 7.79) {
      const t = THREE.MathUtils.clamp((z - -10.21) / (-9.60 - -10.21), 0, 1);
      return THREE.MathUtils.lerp(TERRACE_Y, LEVELS.MAIN, t);
    }
    if (x > 7.79) {
      const t = THREE.MathUtils.clamp((x - 7.79) / (8.40 - 7.79), 0, 1);
      return THREE.MathUtils.lerp(TERRACE_Y, LEVELS.MAIN, t);
    }
  }

  // 4. Beach Stair (x = 16.85..19.35, z = -20.70..-15.70: GROUND 0.0 -> MAIN 2.4384)
  if (x >= 16.85 && x <= 19.35 && z >= -20.70 && z <= -15.70) {
    const t = THREE.MathUtils.clamp((z - -20.60) / (-15.80 - -20.60), 0, 1);
    return t * LEVELS.MAIN;
  }

  // 5. Ground Level zones (motor court / beach / lawn outside house deck)
  if (currentFloorY < 1.15) {
    return LEVELS.GROUND;
  }

  // 6. Guest Wing 2-step elevation transition (F = 2.4384 <-> G = 2.7432 at x = -2.40..-1.65)
  if (z >= -8.3 && z <= 8.7) {
    if (x <= -2.40) return LEVELS.GUEST;
    if (x < -1.65) {
      const t = THREE.MathUtils.clamp((-1.65 - x) / (-1.65 - -2.40), 0, 1);
      return THREE.MathUtils.lerp(LEVELS.MAIN, LEVELS.GUEST, t);
    }
  }

  return LEVELS.MAIN;
}

function easeInOutSilky(t: number): number {
  // C2-continuous quintic smootherstep blended with cubic for zero-jerk steadicam starts & landings
  const s = t * t * t * (t * (t * 6 - 15) + 10);
  const c = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  return s * 0.65 + c * 0.35;
}

export function createNavigation(
  camera: THREE.PerspectiveCamera,
  scene: THREE.Scene,
  domElement: HTMLElement,
  onSelectViewpoint: (vp: Viewpoint) => void
): NavigationSystem {
  let mode: ViewMode = 'walk';
  let inputPaused = false;
  let directLook = true; // Direct Look (Non-Inverted) Default!

  // First-person Euler state with smooth inertia
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  let yaw = 0;
  let pitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;

  // Dollhouse Orbit state
  const orbitTarget = new THREE.Vector3(2.5, 3.2, -2.0);
  let orbitTheta = 0.72;
  let orbitPhi = 1.05;
  let orbitRadius = 42.0;
  let targetOrbitTheta = orbitTheta;
  let targetOrbitPhi = orbitPhi;
  let targetOrbitRadius = orbitRadius;

  // Smooth Matterport-style glide animation
  let glideActive = false;
  let glideElapsed = 0;
  let glideDuration = 1.15;
  let glideArcLift = 0;
  const glideStartPos = new THREE.Vector3();
  const glideEndPos = new THREE.Vector3();
  let glideStartYaw = 0;
  let glideEndYaw = 0;
  let glideStartPitch = 0;
  let glideEndPitch = 0;

  // Keyboard movement state
  const keys = new Set<string>();
  window.addEventListener('keydown', (e) => keys.add(e.code));
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  // Virtual Analog Thumbstick (left side on touch devices)
  const joyZone = document.getElementById('joystick-zone')!;
  const joyKnob = document.getElementById('joystick-knob')!;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (isTouch) joyZone.classList.add('visible');

  let joyVecX = 0;
  let joyVecY = 0;
  let joyTouchId: number | null = null;

  const updateJoystick = (clientX: number, clientY: number) => {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyKnob.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
    joyVecX = dx / maxR;
    joyVecY = dy / maxR;
  };

  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const t = e.changedTouches[0];
    joyTouchId = t.identifier;
    updateJoystick(t.clientX, t.clientY);
  }, { passive: false });

  joyZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId) {
        updateJoystick(t.clientX, t.clientY);
      }
    }
  }, { passive: false });

  const endJoy = (e: TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId) {
        joyTouchId = null;
        joyVecX = 0;
        joyVecY = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
      }
    }
  };
  joyZone.addEventListener('touchend', endJoy);
  joyZone.addEventListener('touchcancel', endJoy);

  // --- MATTERPORT-STYLE FLOOR HOTSPOT RINGS ---
  const hotspotGroup = new THREE.Group();
  const hotspotMeshes: THREE.Mesh[] = [];
  const outerRingGeo = new THREE.RingGeometry(0.24, 0.33, 36).rotateX(-Math.PI / 2);
  const innerDotGeo = new THREE.CircleGeometry(0.11, 24).rotateX(-Math.PI / 2);
  const hitDiscGeo = new THREE.CircleGeometry(0.45, 20).rotateX(-Math.PI / 2);

  for (const vp of VIEWPOINTS) {
    const node = new THREE.Group();
    node.position.set(vp.floorPos[0], vp.floorPos[1], vp.floorPos[2]);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(outerRingGeo, ringMat);
    node.add(ring);

    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xf7dfae,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const dot = new THREE.Mesh(innerDotGeo, dotMat);
    dot.position.y = 0.005;
    node.add(dot);

    const hit = new THREE.Mesh(hitDiscGeo, new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.viewpoint = vp;
    hit.userData.node = node;
    hit.userData.ringMat = ringMat;
    hit.userData.dotMat = dotMat;
    node.add(hit);
    hotspotMeshes.push(hit);

    hotspotGroup.add(node);
  }
  scene.add(hotspotGroup);

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const tipEl = document.getElementById('hotspot-tip')!;
  let hoveredHit: THREE.Mesh | null = null;

  // Multi-touch + Pointer drag look, pinch-to-zoom, two-finger pan & tap-to-glide detection
  const activePointers = new Map<number, { x: number; y: number }>();
  let isDragging = false;
  let primaryPointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let movedDist = 0;
  let prevPinchDist = 0;
  let prevMidX = 0;
  let prevMidY = 0;
  let wasMultiTouch = false;

  const panForward = new THREE.Vector3();
  const panRight = new THREE.Vector3();

  function getTwoPointerMetrics() {
    const pts = Array.from(activePointers.values());
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    return {
      dist: Math.hypot(dx, dy),
      midX: (pts[0].x + pts[1].x) * 0.5,
      midY: (pts[0].y + pts[1].y) * 0.5,
    };
  }

  domElement.addEventListener('pointerdown', (e) => {
    if (inputPaused) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    glideActive = false;

    if (activePointers.size === 1) {
      isDragging = true;
      primaryPointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      movedDist = 0;
      wasMultiTouch = false;
    } else if (activePointers.size === 2) {
      wasMultiTouch = true;
      isDragging = false;
      const m = getTwoPointerMetrics();
      prevPinchDist = m.dist;
      prevMidX = m.midX;
      prevMidY = m.midY;
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (inputPaused) return;
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch-to-zoom + two-finger pan
    if (activePointers.size === 2) {
      const m = getTwoPointerMetrics();
      const dDist = m.dist - prevPinchDist;
      const dMidX = m.midX - prevMidX;
      const dMidY = m.midY - prevMidY;
      prevPinchDist = m.dist;
      prevMidX = m.midX;
      prevMidY = m.midY;

      camera.getWorldDirection(panForward);
      panForward.y = 0;
      if (panForward.lengthSq() > 1e-4) panForward.normalize();
      panRight.crossVectors(panForward, camera.up).normalize();

      if (mode === 'dollhouse') {
        targetOrbitRadius = THREE.MathUtils.clamp(targetOrbitRadius - dDist * 0.085, 18, 82);
        const panScale = orbitRadius * 0.0014;
        orbitTarget.addScaledVector(panRight, -dMidX * panScale);
        orbitTarget.addScaledVector(panForward, dMidY * panScale);
        orbitTarget.x = THREE.MathUtils.clamp(orbitTarget.x, -24, 24);
        orbitTarget.z = THREE.MathUtils.clamp(orbitTarget.z, -24, 24);
      } else {
        // Walk / Photo: pinch glides smoothly forward/backward; two-finger pan gently strafes
        const dolly = dDist * 0.022;
        const strafe = -dMidX * 0.012;
        const nextX = THREE.MathUtils.clamp(camera.position.x + panForward.x * dolly + panRight.x * strafe, -32, 32);
        const nextZ = THREE.MathUtils.clamp(camera.position.z + panForward.z * dolly + panRight.z * strafe, -32, 32);
        camera.position.x = nextX;
        camera.position.z = nextZ;
        const curFloorY = camera.position.y - EYE.JOE;
        const floorY = sampleWalkFloorY(nextX, nextZ, curFloorY);
        camera.position.y = floorY + EYE.JOE;
      }
      return;
    }

    if (isDragging && e.pointerId === primaryPointerId) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      movedDist += Math.hypot(dx, dy);

      if (mode === 'dollhouse') {
        targetOrbitTheta -= dx * 0.006;
        targetOrbitPhi = THREE.MathUtils.clamp(targetOrbitPhi - dy * 0.005, 0.25, 1.42);
      } else {
        // Direct Look: swipe right -> turn right (yaw -= dx), swipe up -> look up (pitch -= dy since dy < 0 when moving up!)
        const dir = directLook ? 1 : -1;
        targetYaw -= dx * 0.0038 * dir;
        targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0034 * dir, -1.18, 1.18);
      }
    } else if (!isDragging && activePointers.size === 0 && mode !== 'dollhouse') {
      if (document.body.classList.contains('measure-active')) {
        hoveredHit = null;
        tipEl.classList.remove('show');
        domElement.style.cursor = 'crosshair';
        return;
      }
      // Hover check on Matterport floor rings
      const rect = domElement.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(hotspotMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0].object as THREE.Mesh;
        hoveredHit = hit;
        const vp = hit.userData.viewpoint as Viewpoint;
        tipEl.textContent = vp.label;
        tipEl.style.left = e.clientX + 'px';
        tipEl.style.top = e.clientY + 'px';
        tipEl.classList.add('show');
        domElement.style.cursor = 'pointer';
      } else {
        hoveredHit = null;
        tipEl.classList.remove('show');
        domElement.style.cursor = 'grab';
      }
    }
  });

  const handlePointerEnd = (e: PointerEvent) => {
    const wasPrimary = e.pointerId === primaryPointerId;
    activePointers.delete(e.pointerId);

    if (activePointers.size === 1) {
      // Transition cleanly back to single-finger drag if one finger remains
      const [[remId, remPt]] = Array.from(activePointers.entries());
      primaryPointerId = remId;
      lastX = remPt.x;
      lastY = remPt.y;
      isDragging = true;
      return;
    }

    if (activePointers.size === 0) {
      const allowTap = isDragging && wasPrimary && !wasMultiTouch && movedDist < 8;
      isDragging = false;
      primaryPointerId = null;
      wasMultiTouch = false;
      // Tap / Click on a Matterport floor hotspot ring (disabled while Tape Measure is active)
      if (allowTap && mode !== 'dollhouse' && !document.body.classList.contains('measure-active')) {
        const rect = domElement.getBoundingClientRect();
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(hotspotMeshes, false);
        if (hits.length > 0) {
          const vp = hits[0].object.userData.viewpoint as Viewpoint;
          glideToViewpoint(vp);
          onSelectViewpoint(vp);
        }
      }
    }
  };

  window.addEventListener('pointerup', handlePointerEnd);
  window.addEventListener('pointercancel', handlePointerEnd);

  domElement.addEventListener('wheel', (e) => {
    if (mode === 'dollhouse') {
      e.preventDefault();
      targetOrbitRadius = THREE.MathUtils.clamp(targetOrbitRadius + e.deltaY * 0.03, 18, 82);
    }
  }, { passive: false });

  function computeYawPitchFromLook(from: THREE.Vector3, to: THREE.Vector3): [number, number] {
    const dir = new THREE.Vector3().subVectors(to, from).normalize();
    const y = Math.atan2(-dir.x, -dir.z);
    const p = Math.asin(THREE.MathUtils.clamp(dir.y, -0.99, 0.99));
    return [y, p];
  }

  function shortestAngleDelta(from: number, to: number): number {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  function setCameraImmediate(pos: [number, number, number], target: [number, number, number]) {
    glideActive = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    const [y, p] = computeYawPitchFromLook(camera.position, new THREE.Vector3(...target));
    yaw = targetYaw = y;
    pitch = targetPitch = p;
    euler.set(pitch, yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);
  }

  function glideToCoords(pos: [number, number, number], target: [number, number, number]) {
    if (mode === 'dollhouse') {
      mode = 'walk';
      hotspotGroup.visible = true;
    }
    glideStartPos.copy(camera.position);
    glideEndPos.set(pos[0], pos[1], pos[2]);
    const dist = glideStartPos.distanceTo(glideEndPos);
    glideDuration = THREE.MathUtils.clamp(0.82 + dist * 0.032, 0.85, 1.65);
    glideArcLift = dist > 3.5 ? Math.min(0.24, (dist - 3.5) * 0.012) : 0;
    const [endY, endP] = computeYawPitchFromLook(glideEndPos, new THREE.Vector3(...target));
    glideStartYaw = yaw;
    glideEndYaw = yaw + shortestAngleDelta(yaw, endY);
    glideStartPitch = pitch;
    glideEndPitch = endP;
    glideElapsed = 0;
    glideActive = true;
  }

  function glideToViewpoint(vp: Viewpoint) {
    glideToCoords(vp.pos, vp.target);
  }

  function setMode(newMode: ViewMode) {
    mode = newMode;
    if (mode === 'dollhouse') {
      glideActive = false;
      hotspotGroup.visible = false;
      tipEl.classList.remove('show');
      // Position at scenic Velzyland ocean aerial dollhouse angle
      const d = SHOWCASE_CAMERAS.dollhouseOcean;
      const offset = new THREE.Vector3(...d.pos).sub(orbitTarget);
      orbitRadius = targetOrbitRadius = offset.length();
      orbitTheta = targetOrbitTheta = Math.atan2(offset.x, offset.z);
      orbitPhi = targetOrbitPhi = Math.acos(THREE.MathUtils.clamp(offset.y / orbitRadius, -1, 1));
    } else if (mode === 'photo') {
      hotspotGroup.visible = true;
      glideToCoords(SHOWCASE_CAMERAS.lanaiJoeNancy.pos, SHOWCASE_CAMERAS.lanaiJoeNancy.target);
    } else {
      hotspotGroup.visible = true;
    }
  }

  function setDirectLook(direct: boolean) {
    directLook = direct;
  }

  function setHotspotsVisible(visible: boolean) {
    hotspotGroup.visible = visible && mode !== 'dollhouse';
  }

  // Initialize at Joe & Nancy's Oceanfront Lanai Photo Match!
  setCameraImmediate(SHOWCASE_CAMERAS.lanaiJoeNancy.pos, SHOWCASE_CAMERAS.lanaiJoeNancy.target);

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();

  function update(dt: number, elapsed: number) {
    if (inputPaused) return;
    const safeDt = Math.min(dt, 0.05);

    if (mode === 'dollhouse') {
      const k = 1 - Math.exp(-safeDt * 8);
      orbitTheta += (targetOrbitTheta - orbitTheta) * k;
      orbitPhi += (targetOrbitPhi - orbitPhi) * k;
      orbitRadius += (targetOrbitRadius - orbitRadius) * k;

      camera.position.set(
        orbitTarget.x + orbitRadius * Math.sin(orbitPhi) * Math.sin(orbitTheta),
        orbitTarget.y + orbitRadius * Math.cos(orbitPhi),
        orbitTarget.z + orbitRadius * Math.sin(orbitPhi) * Math.cos(orbitTheta)
      );
      camera.lookAt(orbitTarget);
      return;
    }

    if (glideActive) {
      glideElapsed += safeDt;
      const t = Math.min(1, glideElapsed / glideDuration);
      const e = easeInOutSilky(t);
      camera.position.lerpVectors(glideStartPos, glideEndPos, e);
      if (glideArcLift > 0) {
        camera.position.y += Math.sin(e * Math.PI) * glideArcLift;
      }
      yaw = targetYaw = THREE.MathUtils.lerp(glideStartYaw, glideEndYaw, e);
      pitch = targetPitch = THREE.MathUtils.lerp(glideStartPitch, glideEndPitch, e);
      euler.set(pitch, yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(euler);
      if (t >= 1) glideActive = false;
    } else {
      // Smooth inertia look damping
      const lookK = 1 - Math.exp(-safeDt * 12);
      yaw += (targetYaw - yaw) * lookK;
      pitch += (targetPitch - pitch) * lookK;
      euler.set(pitch, yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(euler);

      // Keyboard + Virtual Thumbstick walking
      let moveFwd = -joyVecY;
      let moveRight = joyVecX;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveFwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveFwd -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveRight += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveRight -= 1;

      if (Math.abs(moveFwd) > 0.01 || Math.abs(moveRight) > 0.01) {
        const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.8 : 3.6) * safeDt;
        forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
        right.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
        camera.position.addScaledVector(forward, moveFwd * speed);
        camera.position.addScaledVector(right, moveRight * speed);
        // Gentle world bounds
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -26, 24);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -24, 22);
        // Smooth first-person stair & floor elevation following (Y-Staircase, Garden Stair, Beach Stair, Guest Wing)
        const currentFloorY = camera.position.y - EYE.JOE;
        const targetFloorY = sampleWalkFloorY(camera.position.x, camera.position.z, currentFloorY);
        const yK = 1 - Math.exp(-safeDt * 14);
        camera.position.y += (targetFloorY + EYE.JOE - camera.position.y) * yK;
      }
    }

    // Hover-reveal Matterport floor rings (clean architectural floors at rest; smooth reveal on pointer hover)
    const pulse = 1 + Math.sin(elapsed * 3.2) * 0.06;
    const fadeK = 1 - Math.exp(-safeDt * 12);
    for (const hit of hotspotMeshes) {
      const node = hit.userData.node as THREE.Group;
      const ringMat = hit.userData.ringMat as THREE.MeshBasicMaterial;
      const dotMat = hit.userData.dotMat as THREE.MeshBasicMaterial;
      const isHovered = hit === hoveredHit;
      const targetRingOp = isHovered ? 0.82 : 0.0;
      const targetDotOp = isHovered ? 0.90 : 0.0;
      ringMat.opacity += (targetRingOp - ringMat.opacity) * fadeK;
      dotMat.opacity += (targetDotOp - dotMat.opacity) * fadeK;
      node.visible = ringMat.opacity > 0.008 || isHovered;
      const sc = isHovered ? 1.18 * pulse : 1.0;
      node.scale.set(sc, 1, sc);
    }
  }

  return {
    glideToViewpoint,
    setCameraImmediate,
    setMode,
    setDirectLook,
    getDirectLook: () => directLook,
    getMode: () => mode,
    getCameraState: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw }),
    getLookTarget: () => {
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      return [
        camera.position.x + dir.x * 6.5,
        camera.position.y + dir.y * 6.5,
        camera.position.z + dir.z * 6.5,
      ];
    },
    setHotspotsVisible,
    setInputPaused: (paused: boolean) => { inputPaused = paused; if (paused) keys.clear(); },
    update,
  };
}
