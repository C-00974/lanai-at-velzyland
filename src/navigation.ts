import * as THREE from 'three';
import { VIEWPOINTS, ViewMode, Viewpoint, SHOWCASE_CAMERAS } from './constants';

export interface NavigationSystem {
  glideToViewpoint: (vp: Viewpoint) => void;
  setCameraImmediate: (pos: [number, number, number], target: [number, number, number]) => void;
  setMode: (mode: ViewMode) => void;
  setDirectLook: (direct: boolean) => void;
  getDirectLook: () => boolean;
  getMode: () => ViewMode;
  getCameraState: () => { x: number; y: number; z: number; yaw: number };
  setHotspotsVisible: (visible: boolean) => void;
  update: (dt: number, elapsed: number) => void;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function createNavigation(
  camera: THREE.PerspectiveCamera,
  scene: THREE.Scene,
  domElement: HTMLElement,
  onSelectViewpoint: (vp: Viewpoint) => void
): NavigationSystem {
  let mode: ViewMode = 'walk';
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
  const glideDuration = 1.05;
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
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(outerRingGeo, ringMat);
    node.add(ring);

    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xf7dfae,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const dot = new THREE.Mesh(innerDotGeo, dotMat);
    dot.position.y = 0.005;
    node.add(dot);

    const hit = new THREE.Mesh(hitDiscGeo, new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.viewpoint = vp;
    hit.userData.node = node;
    node.add(hit);
    hotspotMeshes.push(hit);

    hotspotGroup.add(node);
  }
  scene.add(hotspotGroup);

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const tipEl = document.getElementById('hotspot-tip')!;
  let hoveredHit: THREE.Mesh | null = null;

  // Pointer drag look + tap-to-glide detection
  let isDragging = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let movedDist = 0;

  domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    movedDist = 0;
    glideActive = false;
  });

  window.addEventListener('pointermove', (e) => {
    if (isDragging) {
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
    } else if (mode !== 'dollhouse') {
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

  window.addEventListener('pointerup', (e) => {
    if (!isDragging) return;
    isDragging = false;
    // Tap / Click on a Matterport floor hotspot ring!
    if (movedDist < 8 && mode !== 'dollhouse') {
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
  });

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
      const e = easeInOutCubic(t);
      camera.position.lerpVectors(glideStartPos, glideEndPos, e);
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
      }
    }

    // Subtle pulsing animation on Matterport floor rings
    const pulse = 1 + Math.sin(elapsed * 2.6) * 0.08;
    for (const hit of hotspotMeshes) {
      const node = hit.userData.node as THREE.Group;
      const sc = hit === hoveredHit ? 1.28 : pulse;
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
    setHotspotsVisible,
    update,
  };
}
