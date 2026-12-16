// Duskmarch: the valley at golden hour. Terrain, water, sky, three towns, roads, a river and bridge,
// monster camps, gathering nodes and everything that makes the world feel lived in.
// Coordinates: x east, z south (north = -z), y up, metres. Headings: 0 = north, clockwise, degrees.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, noiseFill, rng, hdr, fitT } from './util.js';

const PI = Math.PI;
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const bearing = (ax, az, bx, bz) => ((Math.atan2(bx - ax, -(bz - az)) * 180) / PI + 360) % 360;
const dirOf = (deg) => [Math.sin((deg * PI) / 180), -Math.cos((deg * PI) / 180)];

// ---------------------------------------------------------------- noise
function hash2(x, z) { let h = (x * 374761393 + z * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return mix(mix(a, b, u), mix(c, d, u), v);
}
function fbm(x, z, oct = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); n += a; a *= 0.5; f *= 2.03; } return s / n; }

// ---------------------------------------------------------------- the map
const SIZE = 1300, HALF = SIZE / 2, N = 256, CELL = SIZE / N; // terrain grid
const WR = 640;                                                // world radius
const FR = 2.5, FN = Math.round(SIZE / FR) + 1;                // fine fields (roads, ground type)
const riverX = (z) => -220 + 40 * Math.sin(z / 120);
const POND = { x: 415, z: -35, r: 20 };
const HEAD = { x: 25, z: -472 };                               // the lighthouse headland
export const TOWNS = [
  { id: 'brindle', name: 'Brindle', x: -320, z: 120, r: 60, region: 'valley', stalls: { trade: 250, vendor: 200, stable: 310 } },
  { id: 'ashtar', name: 'Ashtar Oasis', x: 360, z: -60, r: 55, region: 'desert', stalls: { trade: 225, vendor: 30, stable: 130 } },
  { id: 'saltgate', name: 'Saltgate', x: -60, z: -430, r: 55, region: 'coast', stalls: { trade: 330, vendor: 30, stable: 240 } },
];
export const SPOTS = [
  { id: 'hollow', name: 'Wolf Hollow', kind: 'wolf', x: -170, z: -140, r: 45 },
  { id: 'sandreach', name: 'Sandreach Ruins', kind: 'imp', x: 310, z: 230, r: 50 },
  { id: 'bandits', name: 'Bandit Camp', kind: 'bandit', x: 110, z: -260, r: 40 },
];
const ROADS = [
  [[-284, 112], [-250, 96], [-200, 82], [-160, 60], [-130, 30]],          // Brindle to the crossroads (over the bridge)
  [[-130, 30], [-112, -80], [-100, -200], [-82, -320], [-62, -392]],       // crossroads to Saltgate
  [[-130, 30], [-20, 22], [100, -8], [220, -42], [307, -57]],              // crossroads to Ashtar
  [[-24, -414], [70, -385], [170, -305], [250, -200], [327, -100]],        // Saltgate to Ashtar, past the bandits
  [[362, -6], [345, 100], [318, 182]],                                     // Ashtar to the ruins
];
const FIELDS = [{ x0: -425, x1: -372, z0: 140, z1: 196 }, { x0: -410, x1: -360, z0: 205, z1: 252 }, { x0: -300, x1: -250, z0: 190, z1: 236 }];
const inField = (x, z, pad = 0) => FIELDS.some((f) => x > f.x0 - pad && x < f.x1 + pad && z > f.z0 - pad && z < f.z1 + pad);

export function buildWorld(seed = 1) {
  const R = rng(seed * 7919 + 17);
  const root = new THREE.Group(), sky = new THREE.Group();
  const add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };
  const blockers = [];
  const shared = { time: { value: 0 } };

  // ------------------------------------------------ roads: sampled curves stamped into a distance field
  const roadPts = ROADS.map((pts) => {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    return c.getSpacedPoints(Math.ceil(c.getLength() / 2)).map((v) => [v.x, v.z]);
  });
  const RF = new Float32Array(FN * FN).fill(999);
  for (const line of roadPts) for (const [px, pz] of line) {
    const cx = Math.round((px + HALF) / FR), cz = Math.round((pz + HALF) / FR), rad = 10;
    for (let j = cz - rad; j <= cz + rad; j++) for (let i = cx - rad; i <= cx + rad; i++) {
      if (i < 0 || j < 0 || i >= FN || j >= FN) continue;
      const d = Math.hypot(i * FR - HALF - px, j * FR - HALF - pz), k = j * FN + i;
      if (d < RF[k]) RF[k] = d;
    }
  }
  function field(F, x, z) {
    const fx = Math.min(FN - 1.001, Math.max(0, (x + HALF) / FR)), fz = Math.min(FN - 1.001, Math.max(0, (z + HALF) / FR));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * FN + i;
    return mix(mix(F[k], F[k + 1], u), mix(F[k + FN], F[k + FN + 1], u), v);
  }
  const roadDist = (x, z) => field(RF, x, z);

  // ------------------------------------------------ height: analytic, then baked into the mesh grid
  function baseH(x, z, detail) {
    const r = Math.hypot(x, z);
    let valley = 5 + (fbm(x / 210 + 3, z / 210 + 7, 3) - 0.5) * 14;
    if (valley < 2.4) valley = 2.4 - (2.4 - valley) * 0.12;
    valley += detail ? (fbm(x / 40, z / 40, 3) - 0.5) * 2.4 : 0;
    const wd = smoothstep(120, 260, x + 30 * Math.sin(z / 90));
    const dune = 5 + 3.6 * Math.pow(Math.abs(Math.sin(x * 0.028 + 0.9 * Math.sin(z * 0.017))), 1.6) + (fbm(x / 120, z / 120, 2) - 0.5) * 6 + (detail ? (fbm(x / 25, z / 25, 2) - 0.5) * 0.8 : 0);
    let h = mix(valley, dune, wd);
    // mountains ring the valley, open to the sea in the north
    const north = smoothstep(0.55, 0.82, -z / Math.max(1, r));
    const m = smoothstep(500, 640, r) * (1 - north);
    h += m * (70 + fbm(x / 60, z / 60, 4) * 70);
    // the north coast
    const coast = smoothstep(-445, -500, z + 18 * Math.sin(x / 70));
    h = mix(h, -7, coast);
    return h;
  }
  const TH = {}; // town plaza heights from the raw terrain
  for (const t of TOWNS) TH[t.id] = Math.max(2.2, baseH(t.x, t.z, false) + 0.3);
  function heightRaw(x, z) {
    let h = baseH(x, z, true);
    const hs = baseH(x, z, false);
    // roads smooth out the bumps
    h = mix(hs, h, smoothstep(4, 12, roadDist(x, z)));
    // towns are flat
    for (const t of TOWNS) { const d = Math.hypot(x - t.x, z - t.z); if (d < t.r * 1.6) h = mix(TH[t.id], h, smoothstep(t.r * 0.75, t.r * 1.35, d)); }
    // fields are gentle
    if (inField(x, z, 12)) h = mix(h, hs, 0.8);
    // the headland under the lighthouse
    { const d = Math.hypot(x - HEAD.x, z - HEAD.z); h = mix(5.5 + (fbm(x / 6, z / 6, 2) - 0.5) * 1.5, h, smoothstep(12, 30, d)); }
    // the river, the oasis pond
    const r = Math.hypot(x, z);
    if (z > -520) { const d = Math.abs(x - riverX(z)); h = mix(h, mix(-2.6, h, smoothstep(5, 22, d)), 1 - smoothstep(520, 585, r)); }
    { const d = Math.hypot(x - POND.x, z - POND.z); h = mix(-2.2, h, smoothstep(POND.r * 0.6, POND.r * 1.35, d)); }
    return h;
  }
  const HG = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) HG[j * (N + 1) + i] = heightRaw(i * CELL - HALF, j * CELL - HALF);
  // the same triangles the mesh draws, so feet sit on the ground
  function meshH(x, z) {
    const fx = Math.min(N - 1e-4, Math.max(0, (x + HALF) / CELL)), fz = Math.min(N - 1e-4, Math.max(0, (z + HALF) / CELL));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, W = N + 1;
    const a = HG[j * W + i], d = HG[j * W + i + 1], b = HG[(j + 1) * W + i], c = HG[(j + 1) * W + i + 1];
    return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
  }

  // ------------------------------------------------ the bridge over the river (found where road 0 crosses it)
  const BR = (() => {
    const line = roadPts[0];
    let best = 0, bd = 1e9;
    line.forEach(([x, z], k) => { const d = Math.abs(x - riverX(z)); if (d < bd) { bd = d; best = k; } });
    const [ax, az] = line[Math.max(0, best - 3)], [bx, bz] = line[Math.min(line.length - 1, best + 3)];
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    const cx = line[best][0], cz = line[best][1], L = 21, Wd = 3.1;
    const hA = meshH(cx - ux * L, cz - uz * L), hB = meshH(cx + ux * L, cz + uz * L);
    return { cx, cz, ux, uz, L, W: Wd, hA, hB, deck: (t) => mix(hA, hB, t) + 1.4 * Math.sin(PI * t) + 0.12 };
  })();
  function onBridge(x, z) {
    const dx = x - BR.cx, dz = z - BR.cz, along = dx * BR.ux + dz * BR.uz, across = -dx * BR.uz + dz * BR.ux;
    if (Math.abs(along) > BR.L || Math.abs(across) > BR.W) return null;
    return (along + BR.L) / (2 * BR.L);
  }
  function heightAt(x, z) { const t = onBridge(x, z); if (t !== null) return Math.max(BR.deck(t), meshH(x, z)); return meshH(x, z); }
  const slopeAt = (x, z) => { const e = 1.5; return Math.hypot(meshH(x + e, z) - meshH(x - e, z), meshH(x, z + e) - meshH(x, z - e)) / (2 * e); };

  // ------------------------------------------------ ground types, baked
  const GT = ['grass', 'sand', 'rock', 'road', 'water', 'town'];
  const desertW = (x, z) => smoothstep(120, 260, x + 30 * Math.sin(z / 90));
  function groundRaw(x, z) {
    if (onBridge(x, z) !== null) return 3;
    const h = meshH(x, z);
    if (h < -0.15) return 4;
    for (const t of TOWNS) if (Math.hypot(x - t.x, z - t.z) < t.r * 0.5) return 5;
    if (roadDist(x, z) < 3.4) return 3;
    const r = Math.hypot(x, z);
    if (slopeAt(x, z) > 0.75 || (r > 540 && h > 14)) return 2;
    if (desertW(x, z) > 0.5) return 1;
    if (h < 1.1 && (z < -420 || Math.abs(x - riverX(z)) < 26 || Math.hypot(x - POND.x, z - POND.z) < 34)) return 1;
    return 0;
  }
  const GG = new Uint8Array(FN * FN);
  for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) GG[j * FN + i] = groundRaw(i * FR - HALF, j * FR - HALF);
  const gIdx = (x, z) => { const i = Math.round((x + HALF) / FR), j = Math.round((z + HALF) / FR); return i < 0 || j < 0 || i >= FN || j >= FN ? 2 : GG[j * FN + i]; };
  const groundAt = (x, z) => (onBridge(x, z) !== null ? 'road' : GT[gIdx(x, z)]);
  function walkable(x, z) {
    if (Math.hypot(x, z) > 600) return false;
    if (onBridge(x, z) !== null) return true;
    const h = meshH(x, z);
    if (h < -0.6) return false;
    return slopeAt(x, z) < 0.9;
  }

  // ------------------------------------------------ terrain mesh
  const detailTex = canvasTex(256, 256, (x, w, h) => {
    noiseFill(x, w, h, '#d8d8d8', 46, 5);
    const R2 = rng(9); for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${R2() > 0.5 ? 255 : 40},${R2() > 0.5 ? 255 : 40},${R2() > 0.5 ? 255 : 40},0.07)`; x.fillRect(R2() * w, R2() * h, 2 + R2() * 4, 1 + R2() * 2); }
  });
  detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping; detailTex.repeat.set(SIZE / 7, SIZE / 7);
  {
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, N, N); geo.rotateX(-PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), C = new THREE.Color(), C2 = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const i = k % (N + 1), j = Math.floor(k / (N + 1)), x = i * CELL - HALF, z = j * CELL - HALF, h = HG[k];
      pos.setY(k, h);
      const n1 = fbm(x / 30, z / 30, 3), n2 = fbm(x / 9 + 50, z / 9, 2);
      const gt = groundRaw(x, z), wd = desertW(x, z), r = Math.hypot(x, z);
      // grass: golden-green, darker in hollows and forests
      C.setRGB(0.25 + n1 * 0.12, 0.36 + n1 * 0.12, 0.13 + n2 * 0.04);
      if (Math.hypot(x + 170, z + 140) < 150 || (x < -150 && z < -150)) C.multiplyScalar(0.8);
      C2.setRGB(0.80 + n2 * 0.08, 0.62 + n2 * 0.08, 0.40 + n1 * 0.05); // sand
      C.lerp(C2, Math.max(wd, gt === 1 ? 0.9 : 0));
      if (gt === 2) { C2.setRGB(0.42 + n2 * 0.1, 0.38 + n2 * 0.08, 0.36 + n2 * 0.06); C.lerp(C2, 0.85); }
      if (r > 520 && h > 20) { C2.setRGB(0.5, 0.47, 0.5); C.lerp(C2, smoothstep(20, 60, h)); if (h > 95) C.lerp(C2.setRGB(0.9, 0.86, 0.85), smoothstep(95, 120, h)); }
      if (gt === 5) { C2.setRGB(0.52 + n2 * 0.1, 0.46 + n2 * 0.08, 0.38 + n2 * 0.05); C.lerp(C2, 0.9); }
      const rd = roadDist(x, z);
      if (rd < 6) { C2.setRGB(0.47, 0.37, 0.25); C.lerp(C2, (1 - smoothstep(2.5, 6, rd)) * 0.8); }
      if (inField(x, z)) { const stripe = Math.sin(x * 1.4) > 0 ? 1 : 0.82; C2.setRGB(0.72 * stripe, 0.58 * stripe, 0.26 * stripe); C.lerp(C2, 0.85); }
      if (h < 0.4) { C2.setRGB(0.55, 0.5, 0.4); C.lerp(C2, smoothstep(0.4, -1.5, h)); }
      col[k * 3] = C.r; col[k * 3 + 1] = C.g; col[k * 3 + 2] = C.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: detailTex, roughness: 0.95, metalness: 0 }));
    root.add(terrain);
  }

  // ------------------------------------------------ road ribbons
  {
    const dirt = canvasTex(128, 256, (x, w, h) => {
      noiseFill(x, w, h, '#8a6a46', 40, 3);
      x.fillStyle = 'rgba(60,40,20,0.35)'; x.fillRect(w * 0.22, 0, w * 0.1, h); x.fillRect(w * 0.68, 0, w * 0.1, h);
      const R2 = rng(4); for (let k = 0; k < 160; k++) { x.fillStyle = `rgba(${150 + R2() * 60},${130 + R2() * 50},${100 + R2() * 40},0.8)`; x.beginPath(); x.arc(R2() * w, R2() * h, 1 + R2() * 2.4, 0, 7); x.fill(); }
      const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(0.88, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    dirt.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: dirt, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, depthWrite: false });
    for (const line of roadPts) {
      const P = [], U = [], I = [];
      let v = 0;
      for (let k = 0; k < line.length; k++) {
        const [x, z] = line[k], [px, pz] = line[Math.max(0, k - 1)], [nx, nz] = line[Math.min(line.length - 1, k + 1)];
        const tx = nx - px, tz = nz - pz, l = Math.hypot(tx, tz) || 1, ox = -tz / l * 3.4, oz = tx / l * 3.4;
        for (const s of [-1, 1]) { const X = x + ox * s, Z = z + oz * s; P.push(X, (onBridge(X, Z) !== null || onBridge(x, z) !== null ? -50 : meshH(X, Z) + 0.07), Z); U.push(s < 0 ? 0 : 1, v); }
        if (k) { const b = (k - 1) * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
        v += 2 / 8;
      }
      // drop the quads on the bridge (the deck has its own stones)
      const idx = [];
      for (let q = 0; q < I.length; q += 3) if (P[I[q] * 3 + 1] > -40 && P[I[q + 1] * 3 + 1] > -40 && P[I[q + 2] * 3 + 1] > -40) idx.push(I[q], I[q + 1], I[q + 2]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.renderOrder = 1; root.add(m);
    }
  }

  // ------------------------------------------------ lights: golden hour
  const SUN_AZ = 250, SUN_EL = 8;
  const sunDir = new THREE.Vector3(Math.sin((SUN_AZ * PI) / 180) * Math.cos((SUN_EL * PI) / 180), Math.sin((SUN_EL * PI) / 180), -Math.cos((SUN_AZ * PI) / 180) * Math.cos((SUN_EL * PI) / 180));
  root.add(new THREE.HemisphereLight(0xffd7b0, 0x4a3c5c, 1.15));
  { const s = new THREE.DirectionalLight(0xffb070, 2.6); const L = sunDir.clone(); L.y = Math.sin((16 * PI) / 180); s.position.copy(L.normalize().multiplyScalar(200)); s.target.position.set(0, 0, 0); root.add(s, s.target); }
  const FOG = new THREE.Color('#b8979e');

  // ------------------------------------------------ sky dome, sun, clouds, far mountains (do not translate)
  {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { time: shared.time, sun: { value: sunDir }, fog: { value: FOG } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: /* glsl */`
        uniform float time; uniform vec3 sun, fog; varying vec3 vD;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * n(p); p *= 2.07; a *= .5; } return s; }
        void main(){
          vec3 d = normalize(vD); float y = d.y, s = max(dot(d, sun), 0.);
          vec3 top = vec3(.16,.22,.42), mid = vec3(.55,.46,.66), hor = fog;
          vec3 c = mix(mid, top, smoothstep(.15, .75, y));
          c = mix(hor, c, smoothstep(-.02, .2, y));
          // the warm half of the sky around the sun
          float warm = pow(s, 3.) ;
          c = mix(c, vec3(1., .66, .38), warm * (1. - smoothstep(.0, .5, y)) * .9);
          c += vec3(1., .72, .4) * pow(s, 40.) * .9;
          c += vec3(1.6, 1.2, .7) * pow(s, 600.) * 2.;
          if (s > .9993) c = vec3(3.2, 2.6, 1.8);
          // clouds: long streaks lit from below by the sun
          float az = atan(d.x, -d.z);
          vec2 cp = vec2(az * 3.2 + time * .004, y * 14.);
          float cl = fb(cp) * .7 + fb(cp * vec2(3., 1.) + 9.) * .3;
          float band = smoothstep(.04, .12, y) * (1. - smoothstep(.3, .55, y));
          float a = smoothstep(.52, .78, cl) * band;
          vec3 cc = mix(vec3(.66,.52,.68), vec3(1.25,.72,.48), pow(s, 2.));
          cc = mix(cc * .8, cc, smoothstep(.5, .9, cl));
          c = mix(c, cc, a * .85);
          if (y < -.02) c = mix(hor, vec3(.36,.3,.4), smoothstep(-.02, -.3, y));
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(560, 64, 32), mat);
    dome.renderOrder = -10; sky.add(dome);
    // a ring of distant peaks in the haze
    const segs = 360, P = [], C = [], I = [], col = new THREE.Color();
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * 2 * PI, x = Math.sin(a), z = -Math.cos(a), deg = (k / segs) * 360;
      const northOpen = smoothstep(40, 20, Math.min(deg, 360 - deg)); // low islands to the north
      const hgt = (40 + fbm(k / 18, 3, 4) * 110 + Math.pow(fbm(k / 7, 11, 2), 3) * 90) * (1 - northOpen * 0.85);
      const warm = Math.max(0, Math.cos(((deg - SUN_AZ) * PI) / 180));
      for (const [yy, top] of [[-30, 0], [hgt, 1]]) {
        P.push(x * 520, yy, z * 520);
        col.set(top ? '#6f5f88' : '#b8979e'); if (top) col.lerp(new THREE.Color('#b0707a'), warm * 0.5);
        C.push(col.r, col.g, col.b);
      }
      if (k) { const b = (k - 1) * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    ring.renderOrder = -9; sky.add(ring);
  }
  // birds wheeling overhead
  const BIRDS = 14;
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, -0.9, 0.25, -0.1, 0, 0, -0.2, 0, 0, 0.3, 0, 0, -0.2, 0.9, 0.25, -0.1], 3));
  birdGeo.computeVertexNormals();
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x2a2030, side: THREE.DoubleSide, fog: false }), BIRDS);
  birds.frustumCulled = false; sky.add(birds);
  const birdData = Array.from({ length: BIRDS }, (_, i) => ({ r: 70 + (i % 5) * 12 + R() * 10, y: 34 + R() * 14, a: (i < 7 ? 0 : 2.5) + R() * 0.5, sp: 0.07 + R() * 0.02, ph: R() * 6 }));

  // ------------------------------------------------ water: one sheet at sea level (sea, river, pond)
  const waterMat = new THREE.ShaderMaterial({
    transparent: false,
    uniforms: { time: shared.time, sun: { value: sunDir }, fogCol: { value: FOG }, fogNear: { value: 140 }, fogFar: { value: 560 } },
    vertexShader: 'uniform vec3 sun; varying vec3 vW, vS, vX, vZ; varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vP = position.xz; mat3 m = mat3(modelMatrix); vS = normalize(m * sun); vX = normalize(m * vec3(1.,0.,0.)); vZ = normalize(m * vec3(0.,0.,1.)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform float time, fogNear, fogFar; uniform vec3 fogCol; varying vec3 vW, vS, vX, vZ; varying vec2 vP;
      void main(){
        vec2 p = vP;
        float a = sin(p.x * .35 + time * 1.1) + sin(p.y * .41 - time * .9) + sin((p.x + p.y) * .7 + time * 1.7) * .5 + sin((p.x - p.y) * 1.3 - time * 2.1) * .3;
        float b = cos(p.x * .27 - time * .8) + cos(p.y * .5 + time * 1.3) + cos((p.x - p.y) * .9 + time * 1.5) * .5;
        vec3 N = normalize(vec3(0.,1.,0.) + vX * a * .06 + vZ * b * .06);
        vec3 S = normalize(vS);
        vec3 V = normalize(cameraPosition - vW);
        float fr = pow(1. - max(dot(N, V), 0.), 4.);
        vec3 deep = vec3(.09,.17,.24), skyc = mix(vec3(.6,.52,.68), vec3(1.,.7,.45), pow(max(dot(reflect(-V, N), S), 0.), 2.));
        vec3 c = mix(deep, skyc, .25 + fr * .7);
        float sp = pow(max(dot(reflect(-V, N), S), 0.), 160.);
        c += vec3(1.8, 1.3, .8) * sp * 2.2;
        float d = length(vW - cameraPosition);
        c = mix(c, fogCol, smoothstep(fogNear, fogFar, d));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  { const w = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600, 1, 1).rotateX(-PI / 2), waterMat); root.add(w); }

  // ------------------------------------------------ instancing helpers
  const dummy = new THREE.Object3D();
  function colorGeo(geo, hex) { geo = geo.index ? geo.toNonIndexed() : geo; const c = new THREE.Color(hex), a = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); return geo; }
  function jitter(geo, amt, Rj) { const p = geo.attributes.position; const seen = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!seen.has(k)) seen.set(k, [(Rj() - 0.5) * amt, (Rj() - 0.5) * amt, (Rj() - 0.5) * amt]); const o = seen.get(k); p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]); } geo.computeVertexNormals(); return geo; }
  function instanced(geo, mat, list, opts = {}) {
    const im = new THREE.InstancedMesh(geo, mat, list.length), C = new THREE.Color();
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); dummy.scale.set(it.sx || it.s || 1, it.sy || it.s || 1, it.sz || it.s || 1);
      dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      if (opts.tint) im.setColorAt(i, C.setHSL(...opts.tint(it, i)));
    });
    im.frustumCulled = false;
    root.add(im); return im;
  }

  // ------------------------------------------------ placement bookkeeping
  const occ = new Map(); // 8 m hash of everything placed, for spacing
  const key = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  function free(x, z, r) {
    const cx = Math.floor(x / 8), cz = Math.floor(z / 8);
    for (let j = cz - 2; j <= cz + 2; j++) for (let i = cx - 2; i <= cx + 2; i++) { const L = occ.get(`${i},${j}`); if (L) for (const b of L) if (Math.hypot(b.x - x, b.z - z) < b.r + r) return false; }
    return true;
  }
  function block(x, z, r, solid = true) { const b = { x, z, r }; const k = key(x, z); if (!occ.has(k)) occ.set(k, []); occ.get(k).push(b); if (solid) blockers.push(b); return b; }
  const nearTown = (x, z, pad) => TOWNS.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + pad);
  const nearBridge = (x, z, pad) => Math.hypot(x - BR.cx, z - BR.cz) < BR.L + pad;
  const okNature = (x, z, r) => {
    if (Math.hypot(x, z) > 585) return false;
    const h = meshH(x, z);
    if (h < 0.9 || roadDist(x, z) < 8 + r || nearTown(x, z, 10) || inField(x, z, 4) || nearBridge(x, z, 8)) return false;
    if (Math.hypot(x - HEAD.x, z - HEAD.z) < 14) return false;
    if (slopeAt(x, z) > 0.55) return false;
    return free(x, z, r);
  };
  // reserve towns, camps and the crossroads
  for (const t of TOWNS) block(t.x, t.z, t.r * 0.45, false);
  block(SPOTS[0].x, SPOTS[0].z, SPOTS[0].r * 0.8, false);
  block(SPOTS[2].x, SPOTS[2].z, SPOTS[2].r + 4, false);
  block(-130, 30, 10, false);

  // ------------------------------------------------ props built from parts (merged per kind, instanced)
  const lam = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  const pineGeo = mergeGeometries([
    colorGeo(new THREE.CylinderGeometry(0.22, 0.35, 3, 6).translate(0, 1.5, 0), 0x4a3424),
    colorGeo(new THREE.ConeGeometry(2.6, 4.2, 9, 1, true).translate(0, 4.0, 0), 0x2c4a2c),
    colorGeo(new THREE.ConeGeometry(2.1, 3.6, 9, 1, true).translate(0, 6.0, 0), 0x345834),
    colorGeo(new THREE.ConeGeometry(1.4, 3.0, 9, 1, true).translate(0, 8.0, 0), 0x3c6438),
  ]);
  const RJ = rng(seed + 99);
  const broadGeo = mergeGeometries([
    colorGeo(new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6).translate(0, 1.6, 0), 0x5a4230),
    colorGeo(jitter(new THREE.IcosahedronGeometry(2.4, 1), 0.6, RJ).translate(0, 4.6, 0), 0x557a34),
    colorGeo(jitter(new THREE.IcosahedronGeometry(1.8, 1), 0.5, RJ).translate(1.4, 5.4, 0.6), 0x628a3a),
    colorGeo(jitter(new THREE.IcosahedronGeometry(1.7, 1), 0.5, RJ).translate(-1.2, 5.6, -0.7), 0x4d7230),
  ]);
  const palmGeo = (() => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.4, 3.5, 0), new THREE.Vector3(1.4, 7, 0));
    const parts = [colorGeo(new THREE.TubeGeometry(curve, 8, 0.22, 6), 0x7a5a3a)];
    for (let k = 0; k < 8; k++) {
      const f = new THREE.PlaneGeometry(0.9, 3.6, 1, 6); f.translate(0, 1.8, 0);
      const p = f.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, -0.08 * y * y); p.setX(i, p.getX(i) * (1 - y / 4.2)); }
      f.rotateX(-PI / 2 + 0.35); f.rotateY((k / 8) * 2 * PI); f.translate(1.4, 7, 0);
      parts.push(colorGeo(f, k % 2 ? 0x4f7a2e : 0x5e8a36));
    }
    return mergeGeometries(parts);
  })();
  const rockGeo = colorGeo(jitter(new THREE.DodecahedronGeometry(1, 0), 0.5, RJ), 0xffffff);
  const cactusGeo = mergeGeometries([
    colorGeo(new THREE.CylinderGeometry(0.32, 0.36, 3.4, 7).translate(0, 1.7, 0), 0x4f7a3a),
    colorGeo(new THREE.CylinderGeometry(0.2, 0.22, 1.2, 6).rotateZ(PI / 2).translate(0.6, 1.6, 0), 0x4f7a3a),
    colorGeo(new THREE.CylinderGeometry(0.2, 0.22, 1.3, 6).translate(1.15, 2.2, 0), 0x4f7a3a),
    colorGeo(new THREE.CylinderGeometry(0.18, 0.2, 1.0, 6).rotateZ(PI / 2).translate(-0.5, 2.3, 0), 0x4f7a3a),
    colorGeo(new THREE.CylinderGeometry(0.17, 0.19, 0.9, 6).translate(-0.95, 2.75, 0), 0x4f7a3a),
  ]);

  // ------------------------------------------------ towns
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x6a4a30 }), darkWood = new THREE.MeshLambertMaterial({ color: 0x3e2a1c });
  const glowTex = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const glowSprite = (col, size, op = 0.7) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(size, size, 1); return s; };
  const lanterns = []; // {glow, light, ph}
  function lantern(x, z, hang = false) {
    const y = heightAt(x, z), g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6).translate(0, 1.6, 0), darkWood));
    if (hang) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.08).translate(0.35, 3.1, 0), darkWood));
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), new THREE.MeshBasicMaterial({ color: hdr(0xffb050, 2.4) }));
    lamp.position.set(hang ? 0.7 : 0, hang ? 2.75 : 3.35, 0); g.add(lamp);
    const gl = glowSprite(0xffa040, 2.2, 0.75); gl.position.copy(lamp.position); g.add(gl);
    add(g, x, y - 0.1, z, R() * PI);
    lanterns.push({ glow: gl, lamp, ph: R() * 10, light: null });
    block(x, z, 0.3);
    return g;
  }
  function pointLight(x, y, z, col, k, dist = 45) { const l = new THREE.PointLight(col, k, dist, 2); l.position.set(x, y, z); root.add(l); return l; }

  // textures for buildings
  const plaster = canvasTex(256, 256, (x, w, h) => {
    noiseFill(x, w, h, '#e9dcc0', 18, 3);
    x.fillStyle = '#4a3020';
    x.fillRect(0, 0, w, 14); x.fillRect(0, h - 14, w, 14); x.fillRect(0, h / 2 - 6, w, 12); x.fillRect(0, 0, 14, h); x.fillRect(w - 14, 0, 14, h);
    x.lineWidth = 11; x.strokeStyle = '#4a3020'; x.beginPath(); x.moveTo(14, h / 2); x.lineTo(w / 2, 14); x.moveTo(w - 14, h / 2); x.lineTo(w / 2, 14); x.stroke();
  });
  const tiles = canvasTex(256, 256, (x, w, h) => {
    noiseFill(x, w, h, '#7a3a28', 30, 4);
    for (let r = 0; r < 16; r++) { x.fillStyle = 'rgba(30,10,5,0.45)'; x.fillRect(0, r * 16, w, 3); for (let c = 0; c < 8; c++) x.fillRect(c * 32 + (r % 2) * 16, r * 16, 2, 16); }
  });
  const adobe = canvasTex(256, 256, (x, w, h) => { noiseFill(x, w, h, '#d9b386', 22, 6); x.fillStyle = 'rgba(120,70,30,0.25)'; x.fillRect(0, h - 40, w, 40); });
  const stone = canvasTex(256, 256, (x, w, h) => {
    noiseFill(x, w, h, '#8f8a84', 26, 7);
    x.strokeStyle = 'rgba(40,36,34,0.55)'; x.lineWidth = 3;
    for (let r = 0; r < 8; r++) { x.beginPath(); x.moveTo(0, r * 32); x.lineTo(w, r * 32); x.stroke(); for (let c = 0; c < 4; c++) { const xx = c * 64 + (r % 2) * 32; x.beginPath(); x.moveTo(xx, r * 32); x.lineTo(xx, r * 32 + 32); x.stroke(); } }
  });
  const slate = canvasTex(256, 256, (x, w, h) => { noiseFill(x, w, h, '#4a4e5a', 22, 8); for (let r = 0; r < 16; r++) { x.fillStyle = 'rgba(10,10,20,0.5)'; x.fillRect(0, r * 16, w, 2); } });
  const cobble = canvasTex(256, 256, (x, w, h) => {
    noiseFill(x, w, h, '#6e6458', 20, 12);
    const R2 = rng(12);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const l = 52 + R2() * 18; x.fillStyle = `hsl(${28 + R2() * 10}, 14%, ${l}%)`; x.beginPath(); x.roundRect(c * 32 + (r % 2) * 16 + 2, r * 32 + 2, 28, 28, 7); x.fill(); }
  });
  for (const t of [plaster, tiles, adobe, stone, slate, cobble]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  const winMat = new THREE.MeshBasicMaterial({ color: hdr(0xffb060, 1.35) });

  function prism(w, h, d) { // a gable roof, ridge along z
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
    return g;
  }
  // footprint ground level: the lowest corner, so walls never float
  function footY(x, z, w, d, ry) { let m = 1e9; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const lx = (a * w) / 2, lz = (b * d) / 2, c = Math.cos(ry), s = Math.sin(ry); m = Math.min(m, heightAt(x + lx * c + lz * s, z - lx * s + lz * c)); } return m; }
  function house(x, z, ry, kind) {
    const w = 7 + R() * 3, d = 6 + R() * 2.5, wallH = kind === 'adobe' ? 4 + R() * 2.5 : 4.2 + R() * 0.8, y0 = footY(x, z, w, d, ry);
    const g = new THREE.Group();
    const wallTex = kind === 'timber' ? plaster : kind === 'adobe' ? adobe : stone;
    const t = wallTex.clone(); t.needsUpdate = true; t.repeat.set(w / 5, (wallH + 2) / 5);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH + 2, d), new THREE.MeshLambertMaterial({ map: t }));
    wall.position.y = wallH / 2 - 1; g.add(wall);
    if (kind === 'adobe') {
      g.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.4, d + 0.4), new THREE.MeshLambertMaterial({ color: 0xc89f72 })), {}).translateY(wallH + 0.1));
      if (R() < 0.45) { const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * 0.35, 16, 8, 0, PI * 2, 0, PI / 2), new THREE.MeshLambertMaterial({ color: R() < 0.5 ? 0xe8dcc8 : 0x3f7f8a })); dome.position.y = wallH + 0.3; g.add(dome); }
      // awning
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, 2.2), new THREE.MeshLambertMaterial({ color: [0xc8502e, 0x2e8a8a, 0xd8a03a, 0x9a3a5a][Math.floor(R() * 4)], side: THREE.DoubleSide }));
      aw.position.set(0, 2.6, d / 2 + 0.95); aw.rotation.x = -PI / 2 + 0.45; g.add(aw);
      for (const sx of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), darkWood); pole.position.set((sx * w * 0.3) - sx * 0.05, 1.2, d / 2 + 1.9); g.add(pole); }
    } else {
      const roofT = (kind === 'timber' ? tiles : slate).clone(); roofT.needsUpdate = true;
      const roof = new THREE.Mesh(prism(w + 1.2, kind === 'timber' ? 4.2 : 3.2, d + 1.0), new THREE.MeshLambertMaterial({ map: roofT }));
      roof.position.y = wallH; g.add(roof);
      if (kind === 'timber' && R() < 0.6) { const ch = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.4, 0.7), new THREE.MeshLambertMaterial({ map: stone })); ch.position.set(w * 0.22, wallH + 2.6, d * 0.2); g.add(ch); }
    }
    // a lit window or two and a door on the plaza side (+z)
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), darkWood); door.position.set(-w * 0.18, 1.1, d / 2 + 0.02); g.add(door);
    for (const wx of [w * 0.22, -w * 0.38]) { if (wx < 0 && w < 8) continue; const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.0), R() < 0.7 ? winMat : darkWood); win.position.set(wx, 2.6, d / 2 + 0.02); g.add(win); }
    add(g, x, y0, z, ry);
    block(x, z, Math.max(w, d) * 0.55);
  }
  const signTex = (text, sub, bg, fg) => canvasTex(512, 200, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20); fitT(x, text, w / 2, sub ? 82 : 102, w - 60, 72, fg, 800, 'center', 'Georgia, serif'); if (sub) fitT(x, sub, w / 2, 152, w - 60, 40, fg, 500, 'center', 'Georgia, serif'); });
  function stall(x, z, facing, label, cloth) {
    // facing = bearing the counter faces (towards the plaza)
    const ry = -(facing * PI) / 180 + PI; // local +z towards the plaza
    const y = heightAt(x, z), g = new THREE.Group();
    for (const [px, pz] of [[-1.6, -1.1], [1.6, -1.1], [-1.6, 1.1], [1.6, 1.1]]) g.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3, 6), darkWood)).translateX(px).translateY(1.5).translateZ(pz));
    const top = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.0), new THREE.MeshLambertMaterial({ color: cloth, side: THREE.DoubleSide })); top.position.y = 3.05; top.rotation.x = -PI / 2 + 0.18; g.add(top);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.7), woodMat); counter.position.set(0, 0.5, 1.0); g.add(counter);
    for (let k = 0; k < 3; k++) { const cr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), new THREE.MeshLambertMaterial({ color: [0xb07a3a, 0x8a5a2a, 0x6a8a3a][k] })); cr.position.set(-1 + k * 0.9, 1.2, 1.0); g.add(cr); }
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.94), new THREE.MeshBasicMaterial({ map: signTex(label, null, '#2a1a10', '#e8c890'), color: 0xe6e6e6, side: THREE.DoubleSide }));
    s.position.set(0, 3.5, 1.4); g.add(s);
    add(g, x, y - 0.05, z, ry);
    const [fx, fz] = dirOf(facing); block(x - fx * 0.6, z - fz * 0.6, 1.8);
  }
  const bannerList = [];
  function banner(x, z, col) {
    const y = heightAt(x, z), g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 7, 6).translate(0, 3.5, 0), darkWood));
    const tex = canvasTex(128, 320, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = '#e8c870'; c.beginPath(); c.arc(w / 2, 110, 34, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(w / 2 + 14, 100, 30, 0, 7); c.fill(); c.fillStyle = '#e8c870'; c.fillRect(0, 0, w, 10); c.beginPath(); c.moveTo(0, h); c.lineTo(w / 2, h - 40); c.lineTo(w, h); c.lineTo(w, h - 2); c.fill(); });
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3, 1, 6), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, transparent: false }));
    cloth.geometry.translate(0.65, -1.5, 0); cloth.position.y = 6.8; g.add(cloth);
    add(g, x, y - 0.1, z, R() * PI);
    bannerList.push({ cloth, ph: R() * 6 });
    block(x, z, 0.3);
  }
  const towns = [];
  const props = [];
  function crate(x, z, s = 1) { const y = heightAt(x, z); const m = new THREE.Mesh(new THREE.BoxGeometry(0.9 * s, 0.8 * s, 0.9 * s), new THREE.MeshLambertMaterial({ color: 0x9a6a3a })); add(m, x, y + 0.38 * s, z, R() * PI); block(x, z, 0.6 * s); props.push(m); }
  function barrel(x, z) { const y = heightAt(x, z); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 10), new THREE.MeshLambertMaterial({ color: 0x7a5030 })); add(m, x, y + 0.48, z); block(x, z, 0.5); }
  for (const t of TOWNS) {
    const entries = [];
    roadPts.forEach((line) => { for (const end of [line[0], line[line.length - 1]]) if (Math.hypot(end[0] - t.x, end[1] - t.z) < t.r) entries.push(bearing(t.x, t.z, end[0], end[1])); });
    if (t.id === 'ashtar') entries.push(bearing(t.x, t.z, POND.x, POND.z));
    if (t.id === 'saltgate') entries.push(0, 330, 30);
    const angOk = (b, gap) => entries.every((e) => Math.abs(((b - e + 540) % 360) - 180) > gap);
    const spots = {};
    const cloth = { brindle: [0x7a2a2a, 0x2a5a7a, 0x5a6a2a], ashtar: [0xc8502e, 0x2e8a8a, 0xd8a03a], saltgate: [0x2a4a7a, 0x7a2a2a, 0x4a6a4a] }[t.id];
    const labels = { trade: 'TRADE MASTER', vendor: 'GENERAL GOODS', stable: 'STABLE' };
    Object.entries(t.stalls).forEach(([role, b], k) => {
      const [dx, dz] = dirOf(b), sx = t.x + dx * 20, sz = t.z + dz * 20;
      stall(sx, sz, (b + 180) % 360, labels[role], cloth[k]);
      const nx = t.x + dx * 21.4, nz = t.z + dz * 21.4;
      spots[role] = { x: +nx.toFixed(2), z: +nz.toFixed(2), h: (b + 180) % 360 };
      crate(t.x + dx * 21 + dz * 2.6, t.z + dz * 21 - dx * 2.6, 0.9);
    });
    const kind = t.id === 'brindle' ? 'timber' : t.id === 'ashtar' ? 'adobe' : 'stonehouse';
    const ring1 = t.id === 'saltgate' ? [60, 85, 112, 140, 165, 215, 245, 275, 300] : Array.from({ length: 12 }, (_, i) => i * 30 + 10);
    const ring2 = t.id === 'saltgate' ? [125, 150, 200, 230, 260] : Array.from({ length: 14 }, (_, i) => i * (360 / 14) + 5);
    const placements = [...ring1.map((b) => [b, t.r * 0.58 + R() * 3]), ...ring2.map((b) => [b, t.r * 0.9 + R() * 5])];
    for (const [b, rad0] of placements) {
      if (!angOk(b, t.id === 'saltgate' ? 13 : 17)) continue;
      const rad = rad0, [dx, dz] = dirOf(b);
      if (!free(t.x + dx * rad, t.z + dz * rad, 4.5) && rad0 > t.r * 0.8) continue;
      const x = t.x + dx * rad, z = t.z + dz * rad;
      house(x, z, Math.atan2(t.x - x, t.z - z), kind === 'stonehouse' ? 'stone' : kind);
    }
    // lanterns round the plaza, a banner or two, barrels
    for (let k = 0; k < 6; k++) { const b = k * 60 + 30; if (!angOk(b, 8)) continue; const [dx, dz] = dirOf(b); lantern(t.x + dx * t.r * 0.45, t.z + dz * t.r * 0.45, t.id === 'ashtar'); }
    for (const b of [15, 195]) { if (!angOk(b, 12)) continue; const [dx, dz] = dirOf(b); banner(t.x + dx * 12, t.z + dz * 12, t.id === 'brindle' ? '#6a1e22' : t.id === 'ashtar' ? '#8a4a12' : '#1e3a6a'); }
    for (let k = 0; k < 5; k++) { const b = R() * 360; if (!angOk(b, 14)) continue; const [dx, dz] = dirOf(b), r = t.r * 0.47 + R() * 2; if (free(t.x + dx * r, t.z + dz * r, 0.8)) barrel(t.x + dx * r, t.z + dz * r); }
    // cobbled plaza
    { const pr = t.r * 0.5, ct = cobble.clone(); ct.needsUpdate = true; ct.repeat.set(pr / 1.8, pr / 1.8);
      const plaza = new THREE.Mesh(new THREE.CircleGeometry(pr, 64).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ map: ct, color: t.id === 'ashtar' ? 0xe8c8a0 : 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      add(plaza, t.x, TH[t.id] + 0.03, t.z); }
    // a cart by the plaza edge
    { const b = [120, 60, 200][TOWNS.indexOf(t)], [dx, dz] = dirOf(b), x = t.x + dx * t.r * 0.42 + dz * 4, z = t.z + dz * t.r * 0.42 - dx * 4;
      if (angOk(b, 14) && free(x, z, 2)) { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 3).translate(0, 1.1, 0), woodMat)); for (const sx of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.15, 14).rotateZ(PI / 2), darkWood); wh.position.set(sx * 1.0, 0.6, 0.3); g.add(wh); } g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.4).translate(0.4, 0.7, -2.4), darkWood), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.4).translate(-0.4, 0.7, -2.4), darkWood));
        for (let k = 0; k < 3; k++) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6).translate((k - 1) * 0.55, 1.75, (k % 2) * 0.6 - 0.3), new THREE.MeshLambertMaterial({ color: [0xb07a3a, 0x8a5a2a, 0xc8a050][k] })));
        add(g, x, TH[t.id], z, R() * PI); block(x, z, 1.9); } }
    const hy = heightAt(t.x, t.z);
    pointLight(t.x, hy + 5, t.z, 0xffa860, 30, 50);
    towns.push({ id: t.id, name: t.name, x: t.x, z: t.z, r: t.r, region: t.region, spots });
  }
  // Brindle: well, windmill, fields, fences, hay
  const windmill = (() => {
    const x = -368, z = 172, y = heightAt(x, z), g = new THREE.Group();
    const st = stone.clone(); st.needsUpdate = true; st.repeat.set(3, 3);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 12, 12).translate(0, 5, 0), new THREE.MeshLambertMaterial({ map: st })));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.3, 3.6, 12), new THREE.MeshLambertMaterial({ map: tiles })); cap.position.y = 12.8; g.add(cap);
    const hub = new THREE.Group(); hub.position.set(0, 11.2, 3.0); g.add(hub);
    for (let k = 0; k < 4; k++) {
      const arm = new THREE.Group(); arm.rotation.z = (k * PI) / 2;
      arm.add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 9, 0.2).translate(0, 4.5, 0), darkWood));
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7.2), new THREE.MeshLambertMaterial({ color: 0xe8dcc0, side: THREE.DoubleSide })); sail.position.set(0.95, 5.2, 0.05); arm.add(sail);
      hub.add(arm);
    }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), darkWood); door.position.set(0, 1.2, 3.42); door.rotation.x = -0.08; g.add(door);
    add(g, x, y - 1, z, bearing(x, z, -320, 120) * -PI / 180 + PI);
    g.rotation.y = Math.atan2(-320 - x, 120 - z);
    block(x, z, 4);
    return hub;
  })();
  { const x = -308, z = 128, y = heightAt(x, z); const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 1.0, 14).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ map: stone })));
    for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, 0.15).translate(s * 1.05, 1.6, 0), darkWood));
    g.add(new THREE.Mesh(prism(2.8, 0.9, 1.6).rotateY(PI / 2), new THREE.MeshLambertMaterial({ map: tiles })).translateY(2.6));
    add(g, x, y - 0.05, z); block(x, z, 1.5); }
  // wheat
  const wheat = [];
  for (const f of FIELDS) for (let k = 0; k < 1400; k++) { const x = mix(f.x0 + 1, f.x1 - 1, R()), z = mix(f.z0 + 1, f.z1 - 1, R()); wheat.push({ x, y: meshH(x, z) - 0.05, z, ry: R() * PI, s: 0.8 + R() * 0.5 }); }
  // fences round the fields
  const posts = [], rails = [];
  for (const f of FIELDS) {
    const edges = [[f.x0, f.z0, f.x1, f.z0], [f.x1, f.z0, f.x1, f.z1], [f.x1, f.z1, f.x0, f.z1], [f.x0, f.z1, f.x0, f.z0]];
    for (const [ax, az, bx, bz] of edges) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 3), ry = Math.atan2(bx - ax, bz - az);
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, x0 = mix(ax, bx, t0), z0 = mix(az, bz, t0), x1 = mix(ax, bx, t1), z1 = mix(az, bz, t1);
        if (roadDist(x0, z0) < 5) continue;
        const y0 = meshH(x0, z0), y1 = meshH(x1, z1);
        posts.push({ x: x0, y: y0, z: z0, ry: 0, s: 1 });
        for (const hh of [0.55, 1.0]) rails.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 + hh, z: (z0 + z1) / 2, ry, rx: Math.atan2(y1 - y0, L / n) * 0, sz: L / n, s: 1 });
        block(x0, z0, 0.25);
      }
    }
  }
  instanced(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 5).translate(0, 0.6, 0), new THREE.MeshLambertMaterial({ color: 0x5a4028 }), posts);
  instanced(new THREE.BoxGeometry(0.07, 0.1, 1), new THREE.MeshLambertMaterial({ color: 0x6a4a30 }), rails);
  { const hay = []; for (let k = 0; k < 14; k++) { const f = FIELDS[k % 3], x = mix(f.x0 + 4, f.x1 - 4, R()), z = mix(f.z0 + 4, f.z1 - 4, R()); hay.push({ x, y: meshH(x, z) + 0.6, z, rz: PI / 2, ry: R() * PI, s: 1 }); block(x, z, 1.0); }
    instanced(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 14), new THREE.MeshLambertMaterial({ color: 0xc8a050 }), hay); }

  // Ashtar: palms round the pond, pots
  const palms = [];
  for (let k = 0; k < 18; k++) { const a = (k / 18) * 2 * PI + R() * 0.2, r = POND.r * 1.35 + R() * 8, x = POND.x + Math.sin(a) * r, z = POND.z - Math.cos(a) * r; if (meshH(x, z) < 0.6 || roadDist(x, z) < 5) continue; palms.push({ x, y: meshH(x, z) - 0.2, z, ry: R() * 2 * PI, s: 0.85 + R() * 0.35 }); block(x, z, 0.6); }
  for (let k = 0; k < 10; k++) { const a = R() * 2 * PI, r = 60 + R() * 22, x = 360 + Math.sin(a) * r, z = -60 - Math.cos(a) * r; if (!okNature(x, z, 1)) continue; palms.push({ x, y: meshH(x, z) - 0.2, z, ry: R() * 2 * PI, s: 0.9 + R() * 0.3 }); block(x, z, 0.6); }

  // Saltgate: pier, ship, lighthouse
  const ship = new THREE.Group();
  {
    const px = -60, z0 = -478, z1 = -540, deckY = 1.4, planks = new THREE.MeshLambertMaterial({ color: 0x7a5a3c });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, z0 - z1), planks); add(deck, px, deckY, (z0 + z1) / 2);
    const postL = [];
    for (let z = z0; z >= z1; z -= 5) for (const s of [-1, 1]) postL.push({ x: px + s * 2.3, y: -3, z, s: 1 });
    instanced(new THREE.CylinderGeometry(0.22, 0.22, 9, 6), darkWood, postL);
    for (let k = 0; k < 6; k++) crate(px + (R() - 0.5) * 3, z0 - 4 - R() * 40, 0.9), barrel(px + (R() - 0.5) * 3, z0 - 6 - R() * 40);
    // the ship moored alongside
    const hullGeo = new THREE.BoxGeometry(6, 3.6, 24, 6, 2, 12), p = hullGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const taper = 1 - Math.pow(Math.abs(z) / 12, 2.4) * 0.92, bottom = y < 0 ? 0.55 : 1; p.setX(i, x * taper * bottom); if (y > 0) p.setY(i, y + Math.pow(Math.abs(z) / 12, 2) * 1.2); }
    hullGeo.computeVertexNormals();
    ship.add(new THREE.Mesh(hullGeo, new THREE.MeshLambertMaterial({ color: 0x4a3020 })));
    const shipDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 20), planks); shipDeck.position.y = 1.7; ship.add(shipDeck);
    for (const [mz, mh] of [[-3, 17], [5, 13]]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, mh, 8), darkWood); mast.position.set(0, 1.7 + mh / 2, mz); ship.add(mast);
      for (const [sy, sw] of [[0.38, 7], [0.68, 5.6]]) { const sg = new THREE.PlaneGeometry(sw, mh * 0.26, 6, 1), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.cos((sp.getX(i) / sw) * PI) * 0.7); sg.computeVertexNormals(); const sail = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ color: 0xe8dcc0, side: THREE.DoubleSide })); sail.position.set(0, 1.7 + mh * sy + 1, mz + 0.4); ship.add(sail); }
      const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 7.4, 6).rotateZ(PI / 2), darkWood); yard.position.set(0, 1.7 + mh * 0.52, mz + 0.2); ship.add(yard);
    }
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 4), planks); cabin.position.set(0, 2.8, 8.5); ship.add(cabin);
    const sl = glowSprite(0xffb050, 1.4, 0.8); sl.position.set(0, 4.2, 10.8); ship.add(sl);
    add(ship, -48, 0.2, -512, 0.04);
    // lighthouse on the headland
    const hx = HEAD.x, hz = HEAD.z, hy = meshH(hx, hz), lh = new THREE.Group();
    const bands = canvasTex(64, 256, (x, w, h) => { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#b8382e' : '#efe8dc'; x.fillRect(0, k * 32, w, 32); } });
    lh.add(new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.8, 16, 16).translate(0, 8, 0), new THREE.MeshLambertMaterial({ map: bands })));
    lh.add(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.4, 16).translate(0, 16.2, 0), darkWood));
    const lampM = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.8, 12).translate(0, 17.3, 0), new THREE.MeshBasicMaterial({ color: hdr(0xfff0c0, 3.2) })); lh.add(lampM);
    lh.add(new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.8, 12).translate(0, 19.1, 0), new THREE.MeshLambertMaterial({ color: 0x3a2a2a })));
    const lg = glowSprite(0xffe0a0, 9, 0.85); lg.position.y = 17.3; lh.add(lg);
    add(lh, hx, hy - 0.4, hz); block(hx, hz, 3.2);
    pointLight(hx, hy + 17, hz, 0xffe0b0, 40, 70);
    const rk = []; for (let k = 0; k < 14; k++) { const a = R() * 2 * PI, r = 5 + R() * 10, x = hx + Math.sin(a) * r, z = hz - Math.cos(a) * r; rk.push({ x, y: meshH(x, z), z, ry: R() * 6, s: 0.8 + R() * 1.6, h: 0.08 }); }
    instanced(rockGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), rk, { tint: () => [0.08, 0.08, 0.36 + R() * 0.1] });
  }

  // ------------------------------------------------ the bridge
  {
    const segs = 14, st = stone.clone(); st.needsUpdate = true; st.repeat.set(1, 1);
    const sm = new THREE.MeshLambertMaterial({ map: st });
    const ang = Math.atan2(BR.ux, BR.uz);
    for (let k = 0; k < segs; k++) {
      const t0 = k / segs, t1 = (k + 1) / segs, tm = (t0 + t1) / 2, y0 = BR.deck(t0), y1 = BR.deck(t1), L = (2 * BR.L) / segs;
      const s = (tm - 0.5) * 2 * BR.L, x = BR.cx + BR.ux * s, z = BR.cz + BR.uz * s;
      const pitch = Math.atan2(y1 - y0, L);
      const g = new THREE.Group(); g.position.set(x, (y0 + y1) / 2, z); g.rotation.order = 'YXZ'; g.rotation.y = ang; g.rotation.x = -pitch;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(BR.W * 2 + 0.6, 0.6, L + 0.05), sm); slab.position.y = -0.3; g.add(slab);
      for (const sx of [-1, 1]) { const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, L + 0.05), sm); wall.position.set(sx * (BR.W + 0.05), 0.45, 0); g.add(wall); }
      root.add(g);
      for (const sx of [-1, 1]) { const bx = x + (-BR.uz) * sx * (BR.W + 0.4), bz = z + BR.ux * sx * (BR.W + 0.4); blockers.push({ x: bx, z: bz, r: 0.45 }); }
    }
    // the arch underneath
    const archG = new THREE.Group();
    for (let k = 0; k <= 10; k++) { const t = k / 10, s = (t - 0.5) * 2 * BR.L * 0.82, y = BR.deck(t) - 0.6; const pier = new THREE.Mesh(new THREE.BoxGeometry(BR.W * 2 + 0.4, 1.2, (2 * BR.L) / 10), sm); pier.position.set(BR.cx + BR.ux * s, y - 0.6 - (1 - Math.sin(PI * t)) * 0.0, BR.cz + BR.uz * s); pier.rotation.y = ang; archG.add(pier); }
    for (const s of [-BR.L * 0.52, BR.L * 0.52]) { const pier = new THREE.Mesh(new THREE.BoxGeometry(BR.W * 2 + 0.6, 8, 3), sm); pier.position.set(BR.cx + BR.ux * s, BR.deck(0.5 + s / (2 * BR.L)) - 4.8, BR.cz + BR.uz * s); pier.rotation.y = ang; archG.add(pier); }
    root.add(archG);
    for (const s of [-1, 1]) { const x = BR.cx + BR.ux * s * (BR.L + 1.5) + (-BR.uz) * 4.2, z = BR.cz + BR.uz * s * (BR.L + 1.5) + BR.ux * 4.2; lantern(x, z); }
  }
  // crossroads signpost
  {
    const x = -126, z = 38, y = heightAt(x, z), g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 6).translate(0, 1.8, 0), darkWood));
    [['BRINDLE', 290, 3.1], ['SALTGATE', 5, 2.6], ['ASHTAR OASIS', 95, 2.1]].forEach(([txt, b, hh]) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), new THREE.MeshLambertMaterial({ map: signTex(txt, null, '#6a4a2a', '#f0dcb0'), side: THREE.DoubleSide }));
      const [dx, dz] = dirOf(b); s.position.set(dx * 0.95, hh, dz * 0.95); s.rotation.y = Math.atan2(dx, dz) + PI / 2; g.add(s);
    });
    add(g, x, y - 0.1, z); block(x, z, 0.4);
  }

  // ------------------------------------------------ the camps
  // Bandit Camp: palisade with a gap towards the road, tents, a campfire
  let fire = null;
  {
    const S = SPOTS[2], gapB = bearing(S.x, S.z, 170, -305), stakes = [];
    for (let k = 0; k < 70; k++) {
      const b = (k / 70) * 360; if (Math.abs(((b - gapB + 540) % 360) - 180) < 14) continue;
      const [dx, dz] = dirOf(b), x = S.x + dx * (S.r - 2), z = S.z + dz * (S.r - 2), y = meshH(x, z);
      stakes.push({ x, y: y + 1.4, z, ry: R(), s: 1, sy: 0.9 + R() * 0.25, rz: (R() - 0.5) * 0.1 }); blockers.push({ x, z, r: 1.0 });
    }
    instanced(mergeGeometries([colorGeo(new THREE.CylinderGeometry(0.28, 0.3, 3.2, 6), 0x5a4028), colorGeo(new THREE.ConeGeometry(0.28, 0.7, 6).translate(0, 1.95, 0), 0x6a4a30)]), lam(), stakes);
    for (let k = 0; k < 6; k++) {
      const b = k * 60 + 20; if (Math.abs(((b - gapB + 540) % 360) - 180) < 30) continue;
      const [dx, dz] = dirOf(b), x = S.x + dx * 24, z = S.z + dz * 24, y = meshH(x, z);
      const tent = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.8, 4, 1), new THREE.MeshLambertMaterial({ color: [0x7a3a2a, 0x5a4a3a, 0x6a2a2a][k % 3], flatShading: true }));
      add(tent, x, y + 1.6, z, PI / 4 + R()); block(x, z, 2.6);
    }
    const FX = S.x + 5, FZ = S.z + 4, y = meshH(FX, FZ), fg = new THREE.Group();
    for (let k = 0; k < 5; k++) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.6, 6), darkWood); lg.rotation.z = PI / 2 - 0.3; lg.rotation.y = (k / 5) * 2 * PI; lg.position.y = 0.3; fg.add(lg); }
    const rocksRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.22, 6, 14), new THREE.MeshLambertMaterial({ color: 0x5a5550 })); rocksRing.rotation.x = PI / 2; rocksRing.position.y = 0.1; fg.add(rocksRing);
    const flames = []; for (let k = 0; k < 3; k++) { const f = glowSprite([0xff7020, 0xffa040, 0xffd080][k], 2.4 - k * 0.5, 0.9); f.position.y = 0.8 + k * 0.4; fg.add(f); flames.push(f); }
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.3, 8), new THREE.MeshBasicMaterial({ color: hdr(0xff8030, 2.8) })); core.position.y = 0.8; fg.add(core);
    const light = pointLight(FX, y + 1.6, FZ, 0xff8030, 30, 30);
    add(fg, FX, y, FZ); block(FX, FZ, 1.6);
    fire = { flames, light, core };
    for (let k = 0; k < 6; k++) { const a = R() * 2 * PI, r = 8 + R() * 10; crate(S.x + Math.sin(a) * r, S.z - Math.cos(a) * r, 1); }
  }
  // Sandreach Ruins: pillars, arches, toppled stones
  {
    const S = SPOTS[1], sand = new THREE.MeshLambertMaterial({ color: 0xc9a27a }), sand2 = new THREE.MeshLambertMaterial({ color: 0xb08a62 });
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * 2 * PI, r = S.r * (0.55 + R() * 0.45), x = S.x + Math.sin(a) * r, z = S.z - Math.cos(a) * r, y = meshH(x, z);
      const hgt = 2 + R() * 7;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, hgt, 10), k % 2 ? sand : sand2); add(p, x, y + hgt / 2 - 0.3, z); block(x, z, 1.0);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2, 0.5, 2), sand2); if (hgt > 6) add(cap, x, y + hgt - 0.05, z, R());
    }
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * 2 * PI + 0.6, r = S.r * 0.35, x = S.x + Math.sin(a) * r, z = S.z - Math.cos(a) * r, y = meshH(x, z), ry = a + PI / 2, g = new THREE.Group();
      for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 7, 1.2).translate(s * 2.6, 3.2, 0), sand));
      g.add(new THREE.Mesh(new THREE.BoxGeometry(7, 1.2, 1.4).translate(0, 7.2, 0), sand2));
      add(g, x, y - 0.3, z, ry);
      for (const s of [-1, 1]) block(x + Math.cos(ry) * s * 2.6, z - Math.sin(ry) * s * 2.6, 1.0);
    }
    for (let k = 0; k < 8; k++) { const a = R() * 2 * PI, r = R() * S.r, x = S.x + Math.sin(a) * r, z = S.z - Math.cos(a) * r, y = meshH(x, z); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 3 + R() * 3, 10), sand2); t.rotation.z = PI / 2; add(t, x, y + 0.4, z, R() * PI); block(x, z, 1.4); }
  }
  // Wolf Hollow: boulders and a fallen log in the clearing
  {
    const S = SPOTS[0], logM = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 9, 8), new THREE.MeshLambertMaterial({ color: 0x4a3424 }));
    logM.rotation.z = PI / 2; add(logM, S.x + 14, meshH(S.x + 14, S.z + 10) + 0.4, S.z + 10, 0.7);
    blockers.push({ x: S.x + 14, z: S.z + 10, r: 1.0 }, { x: S.x + 14 + Math.cos(0.7) * 3.5, z: S.z + 10 - Math.sin(0.7) * 3.5, r: 0.8 }, { x: S.x + 14 - Math.cos(0.7) * 3.5, z: S.z + 10 + Math.sin(0.7) * 3.5, r: 0.8 });
  }

  // ------------------------------------------------ nature: trees, palms, rocks, cacti
  const pines = [], broads = [], rocks = [], cacti = [];
  const tryPlace = (list, x, z, r, s, extra = {}) => { if (!okNature(x, z, r)) return false; list.push({ x, y: meshH(x, z) - 0.3, z, ry: R() * 2 * PI, s, ...extra }); block(x, z, r); return true; };
  // the pine forest round Wolf Hollow
  for (let k = 0; k < 9000 && pines.length < 520; k++) { const a = R() * 2 * PI, r = SPOTS[0].r + 6 + Math.pow(R(), 0.8) * 110, x = SPOTS[0].x + Math.sin(a) * r, z = SPOTS[0].z - Math.cos(a) * r; tryPlace(pines, x, z, 1.4, 0.9 + R() * 0.7); }
  // the north-west woods and the foothills
  for (let k = 0; k < 9000 && pines.length < 900; k++) {
    const x = (R() * 2 - 1) * 600, z = (R() * 2 - 1) * 600, r = Math.hypot(x, z);
    if (desertW(x, z) > 0.2) continue;
    const forest = (x < -120 && z < -60) || (r > 430 && r < 570);
    if (!forest || R() > 0.8) continue;
    tryPlace(pines, x, z, 1.4, 0.8 + R() * 0.8);
  }
  // broadleaf trees across the valley, in small groves
  for (let k = 0; k < 12000 && broads.length < 460; k++) {
    const x = (R() * 2 - 1) * 580, z = (R() * 2 - 1) * 580;
    if (desertW(x, z) > 0.15 || z < -400) continue;
    const grove = fbm(x / 70 + 5, z / 70, 2);
    if (grove < 0.52 && R() > 0.12) continue;
    tryPlace(broads, x, z, 2.0, 0.8 + R() * 0.6);
  }
  // a few big trees round Brindle's edges and along the river
  for (let k = 0; k < 600 && broads.length < 520; k++) { const z = -380 + R() * 900, x = riverX(z) + (R() < 0.5 ? -1 : 1) * (26 + R() * 14); tryPlace(broads, x, z, 2.0, 0.9 + R() * 0.5); }
  // desert: rocks, cacti
  for (let k = 0; k < 8000 && rocks.length < 320; k++) {
    const x = 120 + R() * 480, z = (R() * 2 - 1) * 560;
    if (desertW(x, z) < 0.6) continue;
    tryPlace(rocks, x, z, 1.2, 0.6 + Math.pow(R(), 2) * 3.2, { rx: R(), rz: R(), sand: 1 });
  }
  for (let k = 0; k < 6000 && cacti.length < 110; k++) { const x = 140 + R() * 460, z = (R() * 2 - 1) * 540; if (desertW(x, z) < 0.7) continue; tryPlace(cacti, x, z, 0.8, 0.7 + R() * 0.6); }
  // foothill and river rocks
  for (let k = 0; k < 8000 && rocks.length < 620; k++) {
    const a = R() * 2 * PI, r = 380 + R() * 210, x = Math.sin(a) * r, z = -Math.cos(a) * r;
    tryPlace(rocks, x, z, 1.4, 0.8 + Math.pow(R(), 2) * 4, { rx: R(), rz: R() });
  }
  for (let k = 0; k < 40; k++) { const a = R() * 2 * PI, r = 8 + R() * 30, x = SPOTS[0].x + Math.sin(a) * r, z = SPOTS[0].z - Math.cos(a) * r; if (Math.hypot(x - SPOTS[0].x - 14, z - SPOTS[0].z - 10) < 6) continue; if (free(x, z, 1.5)) { rocks.push({ x, y: meshH(x, z) - 0.2, z, ry: R() * 6, s: 0.7 + R() * 1.4, rx: R(), rz: R() }); block(x, z, 1.0); } if (rocks.length > 640) break; }
  const pinesIM = instanced(pineGeo, lam(), pines, { tint: () => [0.28 + R() * 0.06, 0.25, 0.85 + R() * 0.3] });
  const broadIM = instanced(broadGeo, lam(), broads, { tint: () => [0.12 + R() * 0.08, 0.35, 0.85 + R() * 0.3] });
  instanced(palmGeo, lam({ side: THREE.DoubleSide }), palms, { tint: () => [0.1 + R() * 0.05, 0.2, 0.9 + R() * 0.2] });
  instanced(rockGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), rocks, { tint: (it) => (it.sand ? [0.07 + R() * 0.03, 0.35, 0.55 + R() * 0.12] : [0.08, 0.06 + R() * 0.06, 0.4 + R() * 0.12]) });
  instanced(cactusGeo, lam(), cacti, { tint: () => [0.28, 0.3, 0.9 + R() * 0.2] });
  void pinesIM; void broadIM;

  // ------------------------------------------------ grass and wheat (blades sway)
  const bladeTex = canvasTex(128, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const R2 = rng(3);
    for (let k = 0; k < 9; k++) { const bx = 14 + R2() * 100, lean = (R2() - 0.5) * 40, top = 10 + R2() * 40; const g = x.createLinearGradient(0, h, 0, top); g.addColorStop(0, '#2a3a12'); g.addColorStop(1, '#c8c070'); x.fillStyle = g; x.beginPath(); x.moveTo(bx - 4, h); x.quadraticCurveTo(bx + lean * 0.4, (h + top) / 2, bx + lean, top); x.lineTo(bx + 4, h); x.fill(); }
  });
  const wheatTex = canvasTex(128, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const R2 = rng(5);
    for (let k = 0; k < 12; k++) { const bx = 10 + R2() * 108, top = 12 + R2() * 20; x.strokeStyle = '#a8883a'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(bx, h); x.lineTo(bx + (R2() - 0.5) * 8, top + 14); x.stroke(); x.fillStyle = '#e8c060'; x.beginPath(); x.ellipse(bx + (R2() - 0.5) * 6, top + 8, 3.5, 10, 0, 0, 7); x.fill(); }
  });
  function tuftGeo(w, h) { const parts = []; for (let k = 0; k < 3; k++) { const p = new THREE.PlaneGeometry(w, h); p.translate(0, h / 2, 0); p.rotateY((k / 3) * PI); parts.push(p); } return mergeGeometries(parts); }
  function swayMat(tex) {
    const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = shared.time;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 ip = instanceMatrix * vec4(0.,0.,0.,1.); float wv = sin(uTime * 1.6 + ip.x * .21 + ip.z * .17) + .5 * sin(uTime * 2.7 + ip.x * .5); transformed.x += wv * .14 * uv.y; transformed.z += wv * .07 * uv.y; }`);
      // grass catches the low sun: brighten the tips
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= 1.05;');
    };
    return m;
  }
  instanced(tuftGeo(1.0, 1.25), swayMat(wheatTex), wheat);
  const GRASS = 9000, GSPAN = 110, gcell = GSPAN / Math.sqrt(GRASS);
  const grass = new THREE.InstancedMesh(tuftGeo(0.7, 0.55), swayMat(bladeTex), GRASS);
  grass.frustumCulled = false; root.add(grass);
  const gBase = Array.from({ length: GRASS }, (_, i) => { const a = i % Math.sqrt(GRASS), b = Math.floor(i / Math.sqrt(GRASS)); return [a * gcell + R() * gcell, b * gcell + R() * gcell, R() * PI, 0.7 + R() * 0.8, R()]; });
  { const C = new THREE.Color(); for (let i = 0; i < GRASS; i++) grass.setColorAt(i, C.setHSL(0.2 + gBase[i][4] * 0.06, 0.45, 0.55 + gBase[i][4] * 0.25)); }
  let gLast = [1e9, 1e9];
  function placeGrass(cx, cz) {
    for (let i = 0; i < GRASS; i++) {
      const [ox, oz, ry, s] = gBase[i];
      const x = ox + GSPAN * Math.round((cx - ox) / GSPAN), z = oz + GSPAN * Math.round((cz - oz) / GSPAN);
      const d = Math.hypot(x - cx, z - cz), g = gIdx(x, z);
      const ok = g === 0 && d < GSPAN / 2 && !inField(x, z, 1);
      const sc = ok ? s * (1 - smoothstep(GSPAN * 0.38, GSPAN * 0.5, d)) : 0.0001;
      dummy.position.set(x, meshH(x, z) - 0.05, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(sc, sc, sc); dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
    }
    grass.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------ gathering nodes
  const nodes = [], nodeMeshes = {};
  const NR = rng(seed + 31);
  const nodeOk = (x, z) => walkable(x, z) && free(x, z, 1.6) && roadDist(x, z) > 6 && !nearTown(x, z, 6) && slopeAt(x, z) < 0.5;
  for (let k = 0; k < 6000 && nodes.filter((n) => n.kind === 'herb').length < 10; k++) {
    const x = -560 + NR() * 560, z = -360 + NR() * 760;
    if (desertW(x, z) > 0.1 || meshH(x, z) < 1.2 || gIdx(x, z) !== 0 || inField(x, z, 6)) continue;
    if (nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 45)) continue;
    // near trees
    if (free(x, z, 9)) continue;
    if (!nodeOk(x, z)) continue;
    nodes.push({ id: 'herb' + nodes.length, kind: 'herb', x: +x.toFixed(1), z: +z.toFixed(1) }); block(x, z, 1.2, false);
  }
  for (let k = 0; k < 6000 && nodes.filter((n) => n.kind === 'ore').length < 8; k++) {
    const x = 150 + NR() * 430, z = -440 + NR() * 880;
    if (desertW(x, z) < 0.5 || Math.hypot(x, z) > 560) continue;
    if (nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 50)) continue;
    if (!nodeOk(x, z)) continue;
    nodes.push({ id: 'ore' + nodes.length, kind: 'ore', x: +x.toFixed(1), z: +z.toFixed(1) }); block(x, z, 1.2, false);
  }
  // fish: walk from dry land towards the water and stop at the shore
  const fishStarts = [[-95, -452, 0, -1], [-28, -452, 0, -1], [POND.x - 30, POND.z, 1, 0], [POND.x, POND.z + 30, 0, -1], [riverX(-40) + 32, -40, -1, 0], [riverX(260) - 32, 260, 1, 0]];
  for (const [sx, sz, dx, dz] of fishStarts) {
    let x = sx, z = sz, wx = 0, wz = 0;
    for (let s = 0; s < 120; s++) { if (meshH(x + dx * 0.5, z + dz * 0.5) < 0.25) { wx = x + dx * 4; wz = z + dz * 4; break; } x += dx * 0.5; z += dz * 0.5; }
    x -= dx * 1.2; z -= dz * 1.2;
    nodes.push({ id: 'fish' + nodes.length, kind: 'fish', x: +x.toFixed(1), z: +z.toFixed(1), wx: +wx.toFixed(1), wz: +wz.toFixed(1) });
  }
  const nodeAnim = [];
  for (const n of nodes) {
    const g = new THREE.Group(), y = heightAt(n.x, n.z);
    if (n.kind === 'herb') {
      g.add(new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.55, 1), 0.2, NR).scale(1, 0.7, 1).translate(0, 0.35, 0), new THREE.MeshLambertMaterial({ color: 0x3a6a2a, flatShading: true })));
      for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: hdr(k % 2 ? 0xc070ff : 0x60c0ff, 2.2) })); const a = NR() * 6; f.position.set(Math.sin(a) * 0.45, 0.6 + NR() * 0.25, Math.cos(a) * 0.45); g.add(f); }
      const gl = glowSprite(0xb080ff, 1.6, 0.35); gl.position.y = 0.6; g.add(gl); nodeAnim.push({ g: gl, ph: NR() * 6, k: 'glow' });
      add(g, n.x, y - 0.05, n.z);
    } else if (n.kind === 'ore') {
      g.add(new THREE.Mesh(jitter(new THREE.DodecahedronGeometry(1.1, 0), 0.45, NR).scale(1.2, 0.8, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0x6a625e, flatShading: true })));
      for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 + NR() * 0.15, 0).scale(0.6, 1.6, 0.6), new THREE.MeshBasicMaterial({ color: hdr(0x40e0ff, 1.9) })); const a = NR() * 6; c.position.set(Math.sin(a) * 0.7, 0.9 + NR() * 0.3, Math.cos(a) * 0.6); c.rotation.set(NR() - 0.5, NR(), NR() - 0.5); g.add(c); }
      const gl = glowSprite(0x40e0ff, 1.8, 0.35); gl.position.y = 1; g.add(gl); nodeAnim.push({ g: gl, ph: NR() * 6, k: 'glow' });
      add(g, n.x, y - 0.15, n.z);
    } else {
      const wg = new THREE.Group(); wg.position.set(n.wx - n.x, 0.06 - y, n.wz - n.z); g.add(wg);
      const rings = [0, 1, 2].map((k) => { const r = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.72, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })); r.rotation.x = -PI / 2; r.userData.k = k; wg.add(r); return r; });
      const flt = new THREE.Group(); flt.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshLambertMaterial({ color: 0xd8302a }))); flt.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8, 0, PI * 2, 0, PI / 2).rotateX(PI), new THREE.MeshLambertMaterial({ color: 0xf0f0f0 }))); wg.add(flt);
      // a little jetty post on the bank
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6).translate(0, 0.5, 0), darkWood));
      nodeAnim.push({ rings, flt, ph: NR() * 6, k: 'fish' });
      add(g, n.x, y, n.z);
    }
    nodeMeshes[n.id] = g;
  }
  function setNode(id, available) { const g = nodeMeshes[id]; if (g) g.visible = !!available; }

  // ------------------------------------------------ start: Brindle plaza, facing the trade stall
  const brindle = towns[0], ts = brindle.spots.trade;
  const [sdx, sdz] = dirOf(70);
  const START = { x: brindle.x + sdx * 7, z: brindle.z + sdz * 7, h: 0 };
  START.h = Math.round(bearing(START.x, START.z, ts.x, ts.z));

  // ------------------------------------------------ update
  function update(dt, t, camX, camZ) {
    shared.time.value = t;
    if (Math.hypot(camX - gLast[0], camZ - gLast[1]) > 2.5) { gLast = [camX, camZ]; placeGrass(camX, camZ); }
    windmill.rotation.z = -t * 0.45;
    for (const b of bannerList) { b.cloth.rotation.y = Math.sin(t * 1.3 + b.ph) * 0.35; b.cloth.rotation.z = Math.sin(t * 2.1 + b.ph) * 0.04; }
    for (const L of lanterns) { const f = 0.85 + 0.15 * Math.sin(t * 9 + L.ph) * Math.sin(t * 3.7 + L.ph * 2); L.glow.material.opacity = 0.75 * f; L.lamp.material.color.setRGB(2.4 * f, 1.3 * f, 0.5 * f); }
    if (fire) { const f = 0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 7.3); fire.light.intensity = 30 * f; fire.flames.forEach((s, k) => { s.scale.setScalar((2.4 - k * 0.5) * (0.85 + 0.2 * Math.sin(t * (9 + k * 3) + k))); }); fire.core.scale.y = 0.8 + 0.3 * Math.sin(t * 11); }
    ship.position.y = 0.2 + Math.sin(t * 0.8) * 0.12; ship.rotation.z = Math.sin(t * 0.6) * 0.025;
    for (const a of nodeAnim) {
      if (a.k === 'glow') a.g.material.opacity = 0.25 + 0.15 * Math.sin(t * 2 + a.ph);
      else { a.rings.forEach((r) => { const p = ((t * 0.5 + a.ph + r.userData.k / 3) % 1); r.scale.setScalar(0.6 + p * 2.2); r.material.opacity = 0.7 * (1 - p); }); a.flt.position.y = Math.sin(t * 2.4 + a.ph) * 0.05; }
    }
    for (let i = 0; i < BIRDS; i++) {
      const b = birdData[i], a = b.a + t * b.sp * (i % 2 ? 1 : 1);
      dummy.position.set(Math.sin(a) * b.r, b.y + Math.sin(t * 0.4 + b.ph) * 2, -Math.cos(a) * b.r);
      dummy.rotation.set(0, -a - PI / 2, 0);
      const flap = Math.sin(t * 7 + b.ph); dummy.scale.set(1.3, 1 + flap * 0.9, 1.3); dummy.updateMatrix(); birds.setMatrixAt(i, dummy.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
  }
  placeGrass(START.x, START.z); gLast = [START.x, START.z];

  return {
    root, sky, heightAt, groundAt, walkable, blockers, towns, spots: SPOTS.map((s) => ({ ...s })), nodes, setNode, update, START,
    fog: { color: '#b8979e', near: 140, far: 560 },
    sunDir: sunDir.clone(),
  };
}
