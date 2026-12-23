import * as THREE from 'three';

export interface MeasureController {
  isActive: () => boolean;
  setActive: (on: boolean) => void;
  toggle: () => void;
  clear: () => void;
}

function formatFeetInches(meters: number, signed = false): string {
  const sign = meters < -0.0005 ? '-' : signed ? '+' : '';
  const totalIn = Math.abs(meters) / 0.0254;
  let feet = Math.floor(totalIn / 12);
  let inches = Math.round((totalIn - feet * 12) * 10) / 10;
  if (inches >= 12) {
    feet += 1;
    inches = 0;
  }
  const inStr = inches % 1 === 0 ? inches.toFixed(0) : inches.toFixed(1);
  return sign + feet + "'-" + inStr + '"';
}

function formatMeters(meters: number, signed = false): string {
  const sign = meters < -0.0005 ? '-' : signed ? '+' : '';
  return sign + Math.abs(meters).toFixed(2) + ' m';
}

function isExcludedObject(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return true;
    if (cur.userData && (cur.userData.isHotspot || cur.userData.isMeasure)) return true;
    cur = cur.parent;
  }
  return false;
}

export function initMeasure(
  camera: THREE.PerspectiveCamera,
  scene: THREE.Scene,
  domElement: HTMLElement,
  onVisibilityChange?: (active: boolean) => void
): MeasureController {
  const btnMeasure = document.getElementById('btn-measure') as HTMLButtonElement | null;
  const pillEl = document.getElementById('measure-pill') as HTMLDivElement | null;
  const readoutEl = document.getElementById('measure-readout') as HTMLDivElement | null;
  const btnClear = document.getElementById('measure-clear') as HTMLButtonElement | null;
  const btnClose = document.getElementById('measure-close') as HTMLButtonElement | null;

  const group = new THREE.Group();
  group.name = 'PermitTapeMeasure';
  group.userData.isMeasure = true;
  group.visible = false;
  scene.add(group);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe2be7b,
    metalness: 0.86,
    roughness: 0.22,
    emissive: 0x3b2a0e,
    emissiveIntensity: 0.55,
  });
  const beadMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    metalness: 0.25,
    roughness: 0.18,
    emissive: 0xf4c977,
    emissiveIntensity: 0.85,
  });
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xf6d89c,
    transparent: true,
    opacity: 0.96,
    depthTest: true,
  });
  const tubeMat = new THREE.MeshBasicMaterial({
    color: 0xf3cf88,
    transparent: true,
    opacity: 0.92,
  });

  function createPin(label: 'A' | 'B'): THREE.Group {
    const pin = new THREE.Group();
    pin.name = 'MeasurePin_' + label;
    pin.userData.isMeasure = true;

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.014, 20), brassMat);
    collar.position.y = 0.007;
    pin.add(collar);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 10), brassMat);
    stem.position.y = 0.085;
    pin.add(stem);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 14), beadMat);
    head.position.y = 0.175;
    pin.add(head);

    return pin;
  }

  let active = false;
  let pointA: THREE.Vector3 | null = null;
  let pointB: THREE.Vector3 | null = null;
  let pinA: THREE.Group | null = null;
  let pinB: THREE.Group | null = null;
  let spanLine: THREE.Line | null = null;
  let spanTube: THREE.Mesh | null = null;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  let downPointerId: number | null = null;
  let downX = 0;
  let downY = 0;

  function clearVisuals() {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
        }
      });
    }
    pinA = null;
    pinB = null;
    spanLine = null;
    spanTube = null;
  }

  function updatePill() {
    if (!pillEl || !readoutEl) return;
    if (!active) {
      pillEl.classList.remove('show');
      return;
    }
    pillEl.classList.add('show');
    if (!pointA) {
      readoutEl.innerHTML = '<span class="m-prompt">Tape Measure · Click any two 3D surfaces</span>';
      if (btnClear) btnClear.style.display = 'none';
    } else if (!pointB) {
      readoutEl.innerHTML = '<span class="m-prompt">Point A set · Click second surface</span>';
      if (btnClear) btnClear.style.display = 'inline-flex';
    } else {
      const dist = pointA.distanceTo(pointB);
      const dy = pointB.y - pointA.y;
      readoutEl.innerHTML =
        '<span class="m-val">' + formatFeetInches(dist) + '</span>' +
        '<span class="m-sep">·</span>' +
        '<span class="m-sub">' + formatMeters(dist) + '</span>' +
        '<span class="m-sep">|</span>' +
        '<span class="m-dy">ΔY ' + formatFeetInches(dy, true) + ' (' + formatMeters(dy, true) + ')</span>';
      if (btnClear) btnClear.style.display = 'inline-flex';
    }
  }

  function buildSpan(a: THREE.Vector3, b: THREE.Vector3) {
    const geom = new THREE.BufferGeometry().setFromPoints([a, b]);
    spanLine = new THREE.Line(geom, lineMat);
    spanLine.userData.isMeasure = true;
    group.add(spanLine);

    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len > 0.002) {
      const cylGeo = new THREE.CylinderGeometry(0.0085, 0.0085, len, 8);
      spanTube = new THREE.Mesh(cylGeo, tubeMat);
      spanTube.userData.isMeasure = true;
      spanTube.position.copy(a).addScaledVector(dir, 0.5);
      spanTube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      group.add(spanTube);
    }
  }

  function clear() {
    pointA = null;
    pointB = null;
    clearVisuals();
    updatePill();
  }

  function setActive(on: boolean) {
    if (active === on) return;
    active = on;
    group.visible = active;
    if (btnMeasure) {
      btnMeasure.classList.toggle('active', active);
      btnMeasure.textContent = active ? 'Measure: On' : 'Measure';
    }
    document.body.classList.toggle('measure-active', active);
    domElement.style.cursor = active ? 'crosshair' : 'grab';
    if (!active) {
      clear();
    } else {
      updatePill();
    }
    onVisibilityChange?.(active);
  }

  function toggle() {
    setActive(!active);
  }

  function placePoint(clientX: number, clientY: number) {
    const rect = domElement.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(scene.children, true).filter((h) => {
      if (!(h.object instanceof THREE.Mesh)) return false;
      return !isExcludedObject(h.object);
    });
    if (hits.length === 0) return;
    const hitPoint = hits[0].point.clone();

    if (pointA && pointB) {
      clearVisuals();
      pointA = hitPoint;
      pointB = null;
      pinA = createPin('A');
      pinA.position.copy(pointA);
      group.add(pinA);
    } else if (!pointA) {
      pointA = hitPoint;
      pinA = createPin('A');
      pinA.position.copy(pointA);
      group.add(pinA);
    } else {
      pointB = hitPoint;
      pinB = createPin('B');
      pinB.position.copy(pointB);
      group.add(pinB);
      buildSpan(pointA, pointB);
    }
    updatePill();
  }

  domElement.addEventListener('pointerdown', (e) => {
    if (!active || e.button !== 0 || !e.isPrimary) return;
    downPointerId = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
  });

  domElement.addEventListener('pointerup', (e) => {
    if (!active || e.pointerId !== downPointerId) return;
    downPointerId = null;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
      placePoint(e.clientX, e.clientY);
    }
  });

  domElement.addEventListener('pointercancel', () => {
    downPointerId = null;
  });

  btnMeasure?.addEventListener('click', () => toggle());
  btnClear?.addEventListener('click', () => clear());
  btnClose?.addEventListener('click', () => setActive(false));

  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'KeyM') {
      e.preventDefault();
      toggle();
    } else if (e.code === 'Escape' && active) {
      e.preventDefault();
      setActive(false);
    }
  });

  return {
    isActive: () => active,
    setActive,
    toggle,
    clear,
  };
}
