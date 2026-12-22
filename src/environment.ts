import * as THREE from 'three';
import { LEVELS, TimePreset } from './constants';
import { MaterialLibrary, createCloudTexture } from './textures';

export interface EnvironmentSystem {
  applyTimePreset: (preset: TimePreset) => void;
  update: (elapsed: number) => void;
}

const TIME_CONFIGS: Record<
  TimePreset,
  {
    elevation: number;
    azimuth: number;
    turbidity: number;
    rayleigh: number;
    mieCoefficient: number;
    mieDirectionalG: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    fogColor: number;
    fogDensity: number;
    exposure: number;
    interiorGlow: number;
    oceanDeep: [number, number, number];
    oceanShallow: [number, number, number];
    skyHorizon: [number, number, number];
  }
> = {
  midday: {
    elevation: 46,
    azimuth: -136,
    turbidity: 1.5,
    rayleigh: 2.2,
    mieCoefficient: 0.0022,
    mieDirectionalG: 0.78,
    sunColor: 0xfff5e0,
    sunIntensity: 2.15,
    hemiSky: 0x6cb8eb,
    hemiGround: 0xa6835a,
    hemiIntensity: 0.46,
    fogColor: 0xb6dcf0,
    fogDensity: 0.0018,
    exposure: 0.96,
    interiorGlow: 0.48,
    oceanDeep: [0.02, 0.2, 0.44],
    oceanShallow: [0.08, 0.62, 0.68],
    skyHorizon: [0.58, 0.81, 0.96],
  },
  golden: {
    elevation: 11.5,
    azimuth: -112,
    turbidity: 6.5,
    rayleigh: 2.6,
    mieCoefficient: 0.008,
    mieDirectionalG: 0.88,
    sunColor: 0xffb86c,
    sunIntensity: 2.75,
    hemiSky: 0xf7b983,
    hemiGround: 0x7c593e,
    hemiIntensity: 0.68,
    fogColor: 0xe8b58a,
    fogDensity: 0.0028,
    exposure: 1.02,
    interiorGlow: 1.55,
    oceanDeep: [0.05, 0.17, 0.34],
    oceanShallow: [0.16, 0.54, 0.58],
    skyHorizon: [0.96, 0.72, 0.52],
  },
  twilight: {
    elevation: 1.8,
    azimuth: -102,
    turbidity: 9.5,
    rayleigh: 3.4,
    mieCoefficient: 0.012,
    mieDirectionalG: 0.9,
    sunColor: 0xff7e4f,
    sunIntensity: 1.05,
    hemiSky: 0x5c6f9c,
    hemiGround: 0x3b2d26,
    hemiIntensity: 0.48,
    fogColor: 0x3c4362,
    fogDensity: 0.0034,
    exposure: 0.98,
    interiorGlow: 2.85,
    oceanDeep: [0.02, 0.08, 0.19],
    oceanShallow: [0.06, 0.25, 0.35],
    skyHorizon: [0.46, 0.35, 0.48],
  },
};

function createCoconutPalm(
  height: number,
  leanX: number,
  leanZ: number,
  seed: number,
  trunkMat: THREE.Material,
  frondMat: THREE.Material,
  coconutMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  const p0 = new THREE.Vector3(0, 0, 0);
  const p1 = new THREE.Vector3(leanX * 0.3, height * 0.35, leanZ * 0.3);
  const p2 = new THREE.Vector3(leanX * 0.75, height * 0.72, leanZ * 0.75);
  const p3 = new THREE.Vector3(leanX, height, leanZ);
  const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);

  const segs = 18;
  const radial = 8;
  const trunkGeo = new THREE.TubeGeometry(curve, segs, 0.22, radial, false);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = curve.getPointAt(t);
    const scale = (1.35 - t * 0.72) * (1 + Math.sin(t * 48) * 0.045);
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      pos.setXYZ(idx, center.x + vx * scale, center.y + vy * scale, center.z + vz * scale);
    }
  }
  trunkGeo.computeVertexNormals();
  const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  const crown = new THREE.Group();
  crown.position.copy(p3);
  crown.userData.swayPhase = seed * 1.7;
  group.add(crown);

  for (let c = 0; c < 6; c++) {
    const ang = (c / 6) * Math.PI * 2 + seed;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 6), coconutMat);
    nut.scale.set(0.9, 1.15, 0.9);
    nut.position.set(Math.cos(ang) * 0.22, -0.18 - (c % 2) * 0.1, Math.sin(ang) * 0.22);
    crown.add(nut);
  }

  const frondPositions: number[] = [];
  const frondNormals: number[] = [];
  const frondIndices: number[] = [];
  let vOff = 0;

  const addTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const ab = new THREE.Vector3().subVectors(b, a);
    const ac = new THREE.Vector3().subVectors(c, a);
    const n = new THREE.Vector3().crossVectors(ab, ac).normalize();
    frondPositions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    frondNormals.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    frondIndices.push(vOff, vOff + 1, vOff + 2);
    vOff += 3;
  };

  const frondCount = 18;
  for (let f = 0; f < frondCount; f++) {
    const tier = f < 7 ? 1 : 0;
    const yaw = (f / frondCount) * Math.PI * 2 + seed * 0.9 + (tier ? 0.25 : 0);
    const length = tier ? 2.4 + (f % 3) * 0.2 : 3.25 + (f % 4) * 0.22;
    const lift = tier ? 1.15 : 0.45;
    const droop = tier ? 1.1 : 1.95;

    const dirX = Math.cos(yaw);
    const dirZ = Math.sin(yaw);
    const sideX = -dirZ;
    const sideZ = dirX;

    const rachisPts: THREE.Vector3[] = [];
    const steps = 11;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const r = t * length;
      const y = lift * t - droop * t * t;
      rachisPts.push(new THREE.Vector3(dirX * r, y, dirZ * r));
    }

    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const pA = rachisPts[s];
      const pNext = rachisPts[s + 1];
      const leafLen = Math.sin(t * Math.PI) * 0.88 + 0.12;
      const leafDrop = 0.22 + t * 0.32;

      for (const side of [-1, 1]) {
        const base1 = pA.clone();
        const base2 = pA.clone().lerp(pNext, 0.72);
        const tip = pA
          .clone()
          .lerp(pNext, 0.95)
          .add(new THREE.Vector3(sideX * side * leafLen, -leafDrop, sideZ * side * leafLen));
        addTri(base1, base2, tip);
      }
    }
  }

  const frondsGeo = new THREE.BufferGeometry();
  frondsGeo.setAttribute('position', new THREE.Float32BufferAttribute(frondPositions, 3));
  frondsGeo.setAttribute('normal', new THREE.Float32BufferAttribute(frondNormals, 3));
  frondsGeo.setIndex(frondIndices);
  const frondsMesh = new THREE.Mesh(frondsGeo, frondMat);
  frondsMesh.castShadow = true;
  frondsMesh.receiveShadow = true;
  crown.add(frondsMesh);

  return group;
}

function createTropicalShrubBelt(scene: THREE.Scene) {
  const leafGeo = new THREE.IcosahedronGeometry(0.38, 2);
  const p = leafGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const noise = 0.86 + Math.sin(x * 7 + y * 5) * 0.16 + Math.cos(z * 6) * 0.12;
    p.setXYZ(i, x * noise * 1.15, y * noise * 0.78, z * noise * 1.15);
  }
  leafGeo.computeVertexNormals();

  const greens = [0x264c1a, 0x356122, 0x1e3f14, 0x48762c];
  const mats = greens.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.84,
        metalness: 0.02,
      })
  );

  const clusters: { x: number; y: number; z: number; sx: number; sy: number; sz: number; m: number }[] = [];
  let s = 42;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let x = -28; x <= 26; x += 1.05) {
    if (x > 16.3 && x < 19.9) continue;
    for (let k = 0; k < 4; k++) {
      const cx = x + (rand() - 0.5) * 1.3;
      const cz = -16.8 - rand() * 3.1;
      const sc = 0.9 + rand() * 1.15;
      clusters.push({
        x: cx,
        y: 0.25 + rand() * 0.65,
        z: cz,
        sx: sc * 1.25,
        sy: sc * 0.95,
        sz: sc * 1.15,
        m: Math.floor(rand() * 4),
      });
    }
  }

  for (let z = -15; z <= 22; z += 1.45) {
    for (const sideX of [-26.5, 23.5]) {
      for (let k = 0; k < 4; k++) {
        const sc = 1.3 + rand() * 1.9;
        clusters.push({
          x: sideX + (sideX < 0 ? -rand() * 7 : rand() * 7),
          y: 0.6 + rand() * 2.2,
          z: z + (rand() - 0.5) * 1.8,
          sx: sc * 1.3,
          sy: sc * 1.1,
          sz: sc * 1.3,
          m: Math.floor(rand() * 4),
        });
      }
    }
  }

  for (let x = -9; x <= 8; x += 0.95) {
    if (x > -3.3 && x < -0.5) continue;
    for (let k = 0; k < 2; k++) {
      const sc = 0.65 + rand() * 0.65;
      clusters.push({
        x: x + (rand() - 0.5) * 0.8,
        y: 0.95 + rand() * 0.45,
        z: 9.8 + rand() * 1.6,
        sx: sc * 1.1,
        sy: sc * 0.85,
        sz: sc * 1.1,
        m: Math.floor(rand() * 4),
      });
    }
  }

  const mpCenter = new THREE.Vector3(14.5, 5.4, 15.5);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.92 });
  const mpTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 5.4, 10), trunkMat);
  mpTrunk.position.set(mpCenter.x, 2.5, mpCenter.z);
  mpTrunk.castShadow = true;
  scene.add(mpTrunk);
  for (let k = 0; k < 34; k++) {
    const ang = rand() * Math.PI * 2;
    const rad = rand() * 6.5;
    const sc = 1.6 + rand() * 1.5;
    clusters.push({
      x: mpCenter.x + Math.cos(ang) * rad,
      y: mpCenter.y + (1 - rad / 7.5) * 2.4 + (rand() - 0.5) * 1.1,
      z: mpCenter.z + Math.sin(ang) * rad,
      sx: sc * 1.45,
      sy: sc * 0.78,
      sz: sc * 1.45,
      m: Math.floor(rand() * 4),
    });
  }

  const buckets: typeof clusters[] = [[], [], [], []];
  for (const c of clusters) buckets[c.m].push(c);

  const dummy = new THREE.Object3D();
  buckets.forEach((items, idx) => {
    const inst = new THREE.InstancedMesh(leafGeo, mats[idx], items.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    items.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  });
}

const OCEAN_VERT = [
  'uniform float uTime;',
  'varying vec3 vWorldPos;',
  'varying float vWaveH;',
  'void main() {',
  '  vec4 wp = modelMatrix * vec4(position, 1.0);',
  '  float swell1 = sin(wp.z * 0.16 - uTime * 1.15 + sin(wp.x * 0.04) * 1.4) * 0.16;',
  '  float swell2 = sin(wp.z * 0.31 - uTime * 1.55 + wp.x * 0.09) * 0.06;',
  '  float shoreFade = smoothstep(-24.0, -45.0, wp.z);',
  '  float h = (swell1 + swell2) * shoreFade;',
  '  wp.y += h;',
  '  vWorldPos = wp.xyz;',
  '  vWaveH = h;',
  '  gl_Position = projectionMatrix * viewMatrix * wp;',
  '}',
].join('\n');

const OCEAN_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uSunDir;',
  'uniform vec3 uSunColor;',
  'uniform vec3 uDeepColor;',
  'uniform vec3 uShallowColor;',
  'uniform vec3 uSkyHorizon;',
  'varying vec3 vWorldPos;',
  'varying float vWaveH;',
  'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float noise(vec2 p) {',
  '  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),',
  '             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);',
  '}',
  'void main() {',
  '  vec2 uv = vWorldPos.xz;',
  '  float shoreCurve = -24.5 + sin(uv.x * 0.024) * 4.2 + cos(uv.x * 0.055) * 1.4;',
  '  float distFromShore = max(0.0, shoreCurve - uv.y);',
  '  float n1 = noise(uv * 0.22 + vec2(uTime * 0.25, -uTime * 0.45));',
  '  float n2 = noise(uv * 0.65 + vec2(-uTime * 0.35, -uTime * 0.72));',
  '  float n3 = noise(uv * 1.8 + vec2(uTime * 0.5, -uTime * 0.9));',
  '  vec3 N = normalize(vec3((n1 - 0.5) * 0.24 + (n2 - 0.5) * 0.15 + (n3 - 0.5) * 0.08, 1.0, (n2 - 0.5) * 0.28 + (n3 - 0.5) * 0.1));',
  '  vec3 V = normalize(cameraPosition - vWorldPos);',
  '  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);',
  '  float depthT = smoothstep(0.0, 58.0, distFromShore);',
  '  vec3 waterCol = mix(uShallowColor, uDeepColor, depthT);',
  '  float reef = noise(uv * 0.035) * (1.0 - smoothstep(10.0, 85.0, distFromShore));',
  '  waterCol += vec3(0.02, 0.12, 0.1) * reef;',
  '  vec3 col = mix(waterCol, uSkyHorizon, clamp(fresnel * 0.78 + 0.08, 0.0, 0.88));',
  '  vec3 H = normalize(uSunDir + V);',
  '  float spec = pow(max(dot(N, H), 0.0), 160.0) * 1.85 + pow(max(dot(N, H), 0.0), 28.0) * 0.22;',
  '  col += uSunColor * spec;',
  '  float surfWave1 = sin(distFromShore * 0.32 + uTime * 1.35 + noise(uv * 0.08) * 3.5);',
  '  float surfBand1 = smoothstep(0.84, 0.97, surfWave1) * smoothstep(55.0, 6.0, distFromShore) * smoothstep(0.0, 4.0, distFromShore);',
  '  float swash = smoothstep(5.5, 0.0, distFromShore + sin(uv.x * 0.12 + uTime * 0.9) * 1.6);',
  '  float foamNoise = noise(uv * 0.95 + vec2(0.0, -uTime * 0.6));',
  '  float foam = clamp(surfBand1 * (0.65 + foamNoise * 0.5) + swash * (0.55 + foamNoise * 0.65), 0.0, 1.0);',
  '  col = mix(col, vec3(0.96, 0.98, 0.99), foam * 0.88);',
  '  float camDist = length(cameraPosition.xz - uv);',
  '  float horizonFade = smoothstep(120.0, 420.0, camDist);',
  '  col = mix(col, uSkyHorizon, horizonFade * 0.85);',
  '  float alpha = smoothstep(0.0, 2.6, distFromShore + 1.8);',
  '  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.97));',
  '}',
].join('\n');

const CAUSTIC_VERT = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}',
].join('\n');

const CAUSTIC_FRAG = [
  'uniform float uTime;',
  'varying vec2 vUv;',
  'void main() {',
  '  vec2 p = vUv * vec2(12.0, 4.5);',
  '  float c1 = sin(p.x * 2.1 + uTime * 1.4 + sin(p.y * 2.4 - uTime * 1.1));',
  '  float c2 = cos(p.y * 2.8 - uTime * 1.3 + cos(p.x * 1.9 + uTime * 0.9));',
  '  float caustic = pow(clamp((c1 * c2) * 0.5 + 0.5, 0.0, 1.0), 3.0);',
  '  vec2 g = abs(fract(vUv * vec2(36.0, 12.0) - 0.5) - 0.5);',
  '  float grout = smoothstep(0.03, 0.07, min(g.x, g.y));',
  '  vec3 base = mix(vec3(0.04, 0.44, 0.54), vec3(0.11, 0.72, 0.78), grout);',
  '  vec3 col = base + vec3(0.35, 0.55, 0.55) * caustic * 0.85;',
  '  gl_FragColor = vec4(col, 1.0);',
  '}',
].join('\n');

const POOL_SURF_VERT = [
  'uniform float uTime;',
  'varying vec3 vWorldPos;',
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  vec4 wp = modelMatrix * vec4(position, 1.0);',
  '  wp.y += sin(wp.x * 2.6 + uTime * 1.9) * 0.012 + cos(wp.z * 3.1 - uTime * 1.5) * 0.012;',
  '  vWorldPos = wp.xyz;',
  '  gl_Position = projectionMatrix * viewMatrix * wp;',
  '}',
].join('\n');

const POOL_SURF_FRAG = [
  'uniform float uTime;',
  'uniform vec3 uSunDir;',
  'uniform vec3 uSkyHorizon;',
  'varying vec3 vWorldPos;',
  'varying vec2 vUv;',
  'void main() {',
  '  float r1 = sin(vUv.x * 34.0 + uTime * 2.2) * cos(vUv.y * 16.0 - uTime * 1.8);',
  '  vec3 N = normalize(vec3(r1 * 0.09, 1.0, r1 * 0.08));',
  '  vec3 V = normalize(cameraPosition - vWorldPos);',
  '  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);',
  '  vec3 turquoise = vec3(0.08, 0.78, 0.84);',
  '  vec3 col = mix(turquoise, uSkyHorizon, fresnel * 0.65);',
  '  vec3 H = normalize(uSunDir + V);',
  '  float spec = pow(max(dot(N, H), 0.0), 120.0) * 1.6;',
  '  col += vec3(1.0, 0.98, 0.92) * spec;',
  '  gl_FragColor = vec4(col, 0.52 + fresnel * 0.34);',
  '}',
].join('\n');

export function buildEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  mats: MaterialLibrary
): EnvironmentSystem {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const skyUniforms = {
    uZenith: { value: new THREE.Color(0x1f6bb8) },
    uHorizon: { value: new THREE.Color(0x9bd1ef) },
    uGround: { value: new THREE.Color(0x6e8fa3) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5).normalize() },
    uSunCol: { value: new THREE.Color(0xfff4d6) },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: ['varying vec3 vDir;',
'void main() {',
'  vDir = normalize(position);',
'  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
'}'].join('\n'),
    fragmentShader: ['uniform vec3 uZenith;',
'uniform vec3 uHorizon;',
'uniform vec3 uGround;',
'uniform vec3 uSunDir;',
'uniform vec3 uSunCol;',
'varying vec3 vDir;',
'void main() {',
'  vec3 d = normalize(vDir);',
'  float h = clamp(d.y, 0.0, 1.0);',
'  vec3 col = mix(uHorizon, uZenith, pow(h, 0.58));',
'  if (d.y < 0.0) col = mix(uHorizon, uGround, clamp(-d.y * 3.0, 0.0, 1.0));',
'  float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);',
'  col += uSunCol * pow(sunAmt, 14.0) * 0.35;',
'  col += uSunCol * smoothstep(0.9985, 0.9996, sunAmt) * 2.4;',
'  gl_FragColor = vec4(col, 1.0);',
'}'].join('\n'),
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 20), skyMat);
  scene.add(sky);

  const sunVec = new THREE.Vector3();
  let envRT: THREE.WebGLRenderTarget | null = null;

  const sunLight = new THREE.DirectionalLight(0xfff8ea, 3.1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 120;
  sunLight.shadow.camera.left = -30;
  sunLight.shadow.camera.right = 30;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  sunLight.shadow.bias = -0.0003;
  sunLight.shadow.normalBias = 0.028;
  scene.add(sunLight);
  scene.add(sunLight.target);
  sunLight.target.position.set(2, 2.5, -2);

  const hemiLight = new THREE.HemisphereLight(0x8fd2f7, 0xd9b98c, 0.92);
  scene.add(hemiLight);

  const interiorLights: { light: THREE.PointLight; baseIntensity: number }[] = [];
  const addWarmLight = (x: number, y: number, z: number, color: number, baseIntensity: number, dist: number) => {
    const pt = new THREE.PointLight(color, baseIntensity, dist, 1.5);
    pt.position.set(x, y, z);
    scene.add(pt);
    interiorLights.push({ light: pt, baseIntensity });
  };
  addWarmLight(3.2, LEVELS.MAIN + 3.8, 2.8, 0xffdfb0, 5.5, 16);
  addWarmLight(3.2, LEVELS.MAIN + 2.6, -3.0, 0xffe3b8, 5.0, 15);
  addWarmLight(10.4, LEVELS.MAIN + 2.55, 1.8, 0xffd596, 8.0, 15);
  addWarmLight(9.2, LEVELS.MAIN + 2.35, -3.2, 0xffd89c, 5.5, 13);
  addWarmLight(12.2, LEVELS.UPPER + 2.4, -1.5, 0xffe1b5, 5.0, 14);
  addWarmLight(17.1, LEVELS.UPPER + 2.5, 1.8, 0xffe5be, 6.5, 12);
  addWarmLight(-1.5, LEVELS.MAIN - 0.1, -13.2, 0x45e8f0, 4.5, 14);

  const fog = new THREE.FogExp2(0xcfe8f5, 0.0022);
  scene.fog = fog;

  const lawnGeo = new THREE.PlaneGeometry(560, 175);
  lawnGeo.rotateX(-Math.PI / 2);
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3b6327, roughness: 0.95 });
  const lawn = new THREE.Mesh(lawnGeo, lawnMat);
  lawn.position.set(0, -0.06, 80);
  lawn.receiveShadow = true;
  scene.add(lawn);

  // Napo'onala Place coral-gravel motor court leading to the 3 inland D1 garage doors
  const courtGeo = new THREE.PlaneGeometry(34, 24);
  courtGeo.rotateX(-Math.PI / 2);
  const court = new THREE.Mesh(courtGeo, mats.motorCourt);
  court.position.set(-14.5, 0.008, 18.5);
  court.receiveShadow = true;
  scene.add(court);

  // Organic cut-basalt stepping-stone walkway leading straight to the Garden Stair (entry5.jpg & A003)
  const driveGeo = new THREE.PlaneGeometry(18, 14);
  driveGeo.rotateX(-Math.PI / 2);
  const drive = new THREE.Mesh(driveGeo, mats.steppingDrive);
  drive.position.set(-3.2, 0.018, 14.5);
  drive.receiveShadow = true;
  scene.add(drive);

  // Low honed coral-stone Napo'onala Place garden boundary walls & entry pillars
  const wall1 = new THREE.Mesh(new THREE.BoxGeometry(16, 1.15, 0.48), mats.coralStone);
  wall1.position.set(11.5, 0.575, 22.8);
  wall1.castShadow = true;
  wall1.receiveShadow = true;
  scene.add(wall1);
  const wall2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.15, 16), mats.coralStone);
  wall2.position.set(-28.5, 0.575, 15.5);
  wall2.castShadow = true;
  scene.add(wall2);
  for (const px of [3.5, -2.5]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.48, 0.75), mats.coralStone);
    pil.position.set(px, 0.74, 22.8);
    pil.castShadow = true;
    scene.add(pil);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.32), mats.coveGlow);
    lantern.position.set(px, 1.58, 22.8);
    scene.add(lantern);
  }

  // Delicate Hawaiian plumeria & coral hibiscus blossom accents nestled in entry planters
  const blossomGeo = new THREE.SphereGeometry(0.11, 6, 5);
  const plumeriaMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, roughness: 0.7 });
  const hibiscusMat = new THREE.MeshStandardMaterial({ color: 0xe65f4c, roughness: 0.7 });
  for (let i = 0; i < 24; i++) {
    const bl = new THREE.Mesh(blossomGeo, i % 2 === 0 ? plumeriaMat : hibiscusMat);
    const bx = -10.5 + i * 0.85;
    if (bx > -3.2 && bx < -0.6) continue;
    bl.position.set(bx, 1.25 + (i % 3) * 0.14, 10.1 + (i % 2) * 0.65);
    scene.add(bl);
  }

  // Subtle neighboring Pupukea coastal tree canopy clusters behind Napo'onala Place (+Z = 28..42)
  const canopyMats = [
    new THREE.MeshStandardMaterial({ color: 0x274c1c, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x346124, roughness: 0.9 }),
  ];
  const canopyGeo = new THREE.IcosahedronGeometry(2.1, 1);
  const cp = canopyGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const n = 0.82 + Math.sin(x * 3.1 + y * 2.4) * 0.22 + Math.cos(z * 2.8) * 0.16;
    cp.setXYZ(i, x * n, y * n * 0.72, z * n);
  }
  canopyGeo.computeVertexNormals();
  for (const [cx, cy, cz, sc] of [
    [-28, 3.4, 30, 1.3],
    [-18, 3.8, 36, 1.45],
    [-4, 3.6, 35, 1.35],
    [10, 4.1, 32, 1.5],
    [24, 3.5, 25, 1.35],
    [30, 3.2, 14, 1.25],
    [-34, 3.4, 6, 1.35],
  ]) {
    for (let lobe = 0; lobe < 3; lobe++) {
      const m = new THREE.Mesh(canopyGeo, canopyMats[lobe % 2]);
      const ang = lobe * 2.1 + cx * 0.3;
      m.position.set(cx + Math.cos(ang) * 1.9, cy + (lobe === 0 ? 0.6 : -0.3), cz + Math.sin(ang) * 1.9);
      m.scale.setScalar(sc * (0.85 + lobe * 0.15));
      m.castShadow = true;
      scene.add(m);
    }
  }

  const shoreZAt = (x: number) => -24.5 + Math.sin(x * 0.024) * 4.2 + Math.cos(x * 0.055) * 1.4;
  const beachGeo = new THREE.PlaneGeometry(340, 56, 72, 24);
  beachGeo.rotateX(-Math.PI / 2);
  const bPos = beachGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const z = bPos.getZ(i);
    const worldZ = z - 34;
    const sz = shoreZAt(x);
    let y = 0.0;
    if (worldZ > sz + 5.5) {
      y = 0.14 + Math.sin(x * 0.045) * 0.12;
    } else {
      const t = Math.min(1, (sz + 5.5 - worldZ) / 18.0);
      y = 0.14 * (1 - t) - t * 1.45 + Math.sin(x * 0.08) * 0.05;
    }
    bPos.setY(i, y);
  }
  beachGeo.computeVertexNormals();
  const beach = new THREE.Mesh(beachGeo, mats.sand);
  beach.position.set(0, 0, -34);
  beach.receiveShadow = true;
  scene.add(beach);

  // Curved glistening wet reflective tide swash ribbon hugging the organic shoreline
  const wetGeo = new THREE.PlaneGeometry(320, 6.2, 80, 4);
  wetGeo.rotateX(-Math.PI / 2);
  const wPos = wetGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const x = wPos.getX(i);
    const localZ = wPos.getZ(i);
    wPos.setZ(i, localZ + shoreZAt(x) - 0.8);
    wPos.setY(i, -0.32 + (localZ / 6.2) * 0.24);
  }
  wetGeo.computeVertexNormals();
  const wetSandMat = new THREE.MeshPhysicalMaterial({
    color: 0x9b7f58,
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    transparent: true,
    opacity: 0.68,
  });
  const wetStrip = new THREE.Mesh(wetGeo, wetSandMat);
  wetStrip.receiveShadow = true;
  scene.add(wetStrip);

  const oceanUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.5).normalize() },
    uSunColor: { value: new THREE.Color(0xfff8ea) },
    uDeepColor: { value: new THREE.Color(0.03, 0.24, 0.48) },
    uShallowColor: { value: new THREE.Color(0.1, 0.68, 0.72) },
    uSkyHorizon: { value: new THREE.Color(0.76, 0.89, 0.97) },
  };

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    transparent: true,
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
  });

  const oceanGeo = new THREE.PlaneGeometry(760, 480, 120, 90);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, -0.42, -264);
  scene.add(ocean);

  // Raised Oceanfront Infinity Pool
  const poolGroup = new THREE.Group();
  const px = -2.2;
  const pz = -13.15;
  const pw = 11.4;
  const pd = 3.85;
  const poolTopY = LEVELS.MAIN - 0.12;
  const poolDepth = 1.45;
  const wallT = 0.28;

  const buildPoolWall = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.concrete);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    poolGroup.add(m);
  };
  const shellH = poolTopY + 0.1;
  buildPoolWall(pw, shellH - 0.05, wallT, px, (shellH - 0.05) / 2, pz - pd / 2);
  buildPoolWall(pw, shellH, wallT, px, shellH / 2, pz + pd / 2);
  buildPoolWall(wallT, shellH, pd, px - pw / 2, shellH / 2, pz);
  buildPoolWall(wallT, shellH, pd, px + pw / 2, shellH / 2, pz);

  const copingMat = mats.coralStone;
  const copingN = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.14, 0.07, 0.36), copingMat);
  copingN.position.set(px, poolTopY + 0.02, pz + pd / 2);
  poolGroup.add(copingN);
  const copingW = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, pd + 0.14), copingMat);
  copingW.position.set(px - pw / 2, poolTopY + 0.02, pz);
  poolGroup.add(copingW);
  const copingE = copingW.clone();
  copingE.position.set(px + pw / 2, poolTopY + 0.02, pz);
  poolGroup.add(copingE);

  const poolUniforms = { uTime: { value: 0 } };
  const causticMat = new THREE.ShaderMaterial({
    uniforms: poolUniforms,
    vertexShader: CAUSTIC_VERT,
    fragmentShader: CAUSTIC_FRAG,
  });
  const poolFloor = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.5, pd - 0.5).rotateX(-Math.PI / 2), causticMat);
  poolFloor.position.set(px, poolTopY - poolDepth, pz);
  poolGroup.add(poolFloor);

  const innerN = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.5, poolDepth), mats.poolTile);
  innerN.position.set(px, poolTopY - poolDepth / 2, pz - pd / 2 + 0.16);
  poolGroup.add(innerN);
  const innerS = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.5, poolDepth), mats.poolTile);
  innerS.rotation.y = Math.PI;
  innerS.position.set(px, poolTopY - poolDepth / 2, pz + pd / 2 - 0.16);
  poolGroup.add(innerS);

  const poolSurfaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: poolUniforms.uTime,
      uSunDir: oceanUniforms.uSunDir,
      uSkyHorizon: oceanUniforms.uSkyHorizon,
    },
    transparent: true,
    vertexShader: POOL_SURF_VERT,
    fragmentShader: POOL_SURF_FRAG,
  });
  const poolWater = new THREE.Mesh(
    new THREE.PlaneGeometry(pw - 0.38, pd - 0.38, 32, 14).rotateX(-Math.PI / 2),
    poolSurfaceMat
  );
  poolWater.position.set(px, poolTopY - 0.07, pz);
  poolGroup.add(poolWater);

  const weirMat = new THREE.MeshPhysicalMaterial({
    color: 0x62dce4,
    transparent: true,
    opacity: 0.48,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const weirSheet = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.5, shellH - 0.2), weirMat);
  weirSheet.rotation.y = Math.PI;
  weirSheet.position.set(px, (shellH - 0.2) / 2, pz - pd / 2 - 0.16);
  poolGroup.add(weirSheet);
  scene.add(poolGroup);

  // Pupukea / Ko'olau Mauka Ridgeline
  const ridgeGeo = new THREE.PlaneGeometry(560, 190, 96, 36);
  ridgeGeo.rotateX(-Math.PI / 2);
  const rPos = ridgeGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const z = rPos.getZ(i);
    const t = Math.max(0, (z + 95) / 190);
    // Volcanic Ko'olau ridge flutes & eroded coastal ravines (no smooth cones!)
    const flute = Math.abs(Math.sin(x * 0.048 + Math.sin(z * 0.035) * 1.4)) * 9.5;
    const ridge1 = Math.sin(x * 0.022 + 0.6) * 12.0 + Math.cos(x * 0.065 - z * 0.02) * 5.5;
    const crag = Math.sin(x * 0.16 + z * 0.12) * 2.4 + Math.cos(x * 0.29 - z * 0.21) * 1.2;
    const h = Math.pow(t, 1.45) * (32 + ridge1 + flute + crag);
    rPos.setY(i, h - 0.3);
  }
  ridgeGeo.computeVertexNormals();
  const ridge = new THREE.Mesh(ridgeGeo, mats.mountainCanopy);
  ridge.position.set(0, 0, 118);
  scene.add(ridge);

  // Sculpted Coconut Palms
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x806a56, roughness: 0.9 });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0x437c2a,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3e20, roughness: 0.78 });

  const palmSpecs: [number, number, number, number, number, number][] = [
    [-16.5, -18.2, 9.6, -1.6, -1.8, 1],
    [-12.2, -19.0, 11.2, 1.1, -2.1, 2],
    [-8.8, -17.6, 8.8, -1.2, -1.4, 3],
    [-5.2, -19.4, 10.4, -0.8, -2.2, 4],
    [2.6, -19.8, 9.8, 1.4, -1.9, 5],
    [7.4, -18.8, 11.6, 1.8, -2.0, 6],
    [13.4, -19.2, 10.2, 0.9, -1.8, 7],
    [20.8, -17.8, 11.4, 2.2, -1.4, 8],
    [24.5, -14.2, 9.4, 1.9, -0.8, 9],
    [-23.5, -12.5, 10.8, -2.1, -1.2, 10],
    [-18.8, 11.2, 10.2, -1.4, 1.2, 11],
    [8.8, 13.5, 11.5, 1.2, 1.4, 12],
    [21.8, 3.8, 10.6, -1.0, 0.9, 13],
    [23.2, -1.8, 9.8, 1.2, -1.1, 14],
  ];

  const palmCrowns: THREE.Object3D[] = [];
  for (const [x, z, h, lx, lz, seed] of palmSpecs) {
    const palm = createCoconutPalm(h, lx, lz, seed, palmTrunkMat, palmFrondMat, coconutMat);
    palm.position.set(x, 0, z);
    scene.add(palm);
    if (palm.children[1]) palmCrowns.push(palm.children[1]);
  }

  createTropicalShrubBelt(scene);

  const boulderCoords: [number, number, number, number][] = [
    [-9.2, 0.35, -15.6, 0.85],
    [-8.3, 0.25, -16.1, 0.55],
    [4.4, 0.35, -15.8, 0.78],
    [15.8, 0.32, -16.6, 0.72],
    [16.6, 0.22, -17.3, 0.48],
    [-4.2, 0.38, 11.2, 0.65],
    [1.4, 0.32, 11.4, 0.58],
  ];
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  for (const [x, y, z, s] of boulderCoords) {
    const b = new THREE.Mesh(rockGeo, mats.basaltRock);
    b.position.set(x, y, z);
    b.scale.set(s * 1.3, s * 0.72, s * 1.05);
    b.rotation.set(0.3, x * 1.1, 0.2);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
  }

  // Tradewind Cumulus Clouds
  const cloudTex = createCloudTexture();
  const cloudMat = new THREE.SpriteMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    fog: false,
  });
  const clouds: { sprite: THREE.Sprite; speed: number }[] = [];
  const cloudCoords: [number, number, number, number][] = [
    [-120, 62, -230, 74],
    [-35, 74, -270, 92],
    [65, 58, -240, 80],
    [155, 68, -220, 88],
    [-175, 54, -140, 68],
    [180, 64, -110, 76],
    [-60, 78, 190, 95],
    [90, 72, 210, 86],
  ];
  for (const [x, y, z, sc] of cloudCoords) {
    const sp = new THREE.Sprite(cloudMat);
    sp.position.set(x, y, z);
    sp.scale.set(sc * 1.8, sc * 0.75, 1);
    scene.add(sp);
    clouds.push({ sprite: sp, speed: 0.25 + (Math.abs(x) % 5) * 0.08 });
  }

  function applyTimePreset(preset: TimePreset) {
    const cfg = TIME_CONFIGS[preset];
    const phi = THREE.MathUtils.degToRad(90 - cfg.elevation);
    const theta = THREE.MathUtils.degToRad(cfg.azimuth);
    sunVec.setFromSphericalCoords(1, phi, theta);

    if (preset === 'midday') {
      skyUniforms.uZenith.value.setHex(0x1b66b5);
      skyUniforms.uHorizon.value.setHex(0x9fd3f0);
      skyUniforms.uGround.value.setHex(0x6d8ea3);
      skyUniforms.uSunCol.value.setHex(0xfff4d6);
    } else if (preset === 'golden') {
      skyUniforms.uZenith.value.setHex(0x28568a);
      skyUniforms.uHorizon.value.setHex(0xf2a568);
      skyUniforms.uGround.value.setHex(0x6b564a);
      skyUniforms.uSunCol.value.setHex(0xffc070);
    } else {
      skyUniforms.uZenith.value.setHex(0x141d38);
      skyUniforms.uHorizon.value.setHex(0x8e5563);
      skyUniforms.uGround.value.setHex(0x25283a);
      skyUniforms.uSunCol.value.setHex(0xff8452);
    }
    skyUniforms.uSunDir.value.copy(sunVec);

    const skyScene = new THREE.Scene();
    const skyClone = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), skyMat);
    skyScene.add(skyClone);
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(skyScene, 0.04);
    scene.environment = envRT.texture;

    sunLight.position.copy(sunVec).multiplyScalar(58).add(new THREE.Vector3(2, 0, -2));
    sunLight.color.setHex(cfg.sunColor);
    sunLight.intensity = cfg.sunIntensity;

    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiIntensity;

    fog.color.setHex(cfg.fogColor);
    fog.density = cfg.fogDensity;
    renderer.toneMappingExposure = cfg.exposure;

    oceanUniforms.uSunDir.value.copy(sunVec);
    oceanUniforms.uSunColor.value.setHex(cfg.sunColor);
    oceanUniforms.uDeepColor.value.setRGB(...cfg.oceanDeep);
    oceanUniforms.uShallowColor.value.setRGB(...cfg.oceanShallow);
    oceanUniforms.uSkyHorizon.value.setRGB(...cfg.skyHorizon);

    cloudMat.color.setHex(preset === 'twilight' ? 0xd99c8c : preset === 'golden' ? 0xffe4c4 : 0xffffff);
    cloudMat.opacity = preset === 'twilight' ? 0.52 : 0.78;

    mats.coveGlow.emissiveIntensity = 1.4 + cfg.interiorGlow * 1.1;
    for (const item of interiorLights) {
      item.light.intensity = item.baseIntensity * cfg.interiorGlow;
    }
  }

  applyTimePreset('midday');

  function update(elapsed: number) {
    oceanUniforms.uTime.value = elapsed;
    poolUniforms.uTime.value = elapsed;

    for (const crown of palmCrowns) {
      const ph = crown.userData.swayPhase || 0;
      crown.rotation.z = Math.sin(elapsed * 0.85 + ph) * 0.038;
      crown.rotation.x = Math.cos(elapsed * 0.65 + ph * 1.3) * 0.025;
    }

    for (const c of clouds) {
      c.sprite.position.x += c.speed * 0.012;
      if (c.sprite.position.x > 260) c.sprite.position.x = -260;
    }
  }

  return { applyTimePreset, update };
}
