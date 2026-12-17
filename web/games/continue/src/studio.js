// CONTINUE?: the TV studio that wraps the whole Igloo, and MAXX, the holographic host.
// The players stand on the stage at the origin (eye at y = 0, floor at y = -1.6). The host floats above a podium
// at the front (az 0, 9 m away). The audience sits behind (az 180 ± 62°). corruption 0..1 slowly breaks it all:
// lights flicker, the set floats apart, the walls dissolve into a red void and MAXX's face fills the sky.
import * as THREE from 'three';
import { canvasTex, redraw, rng, hdr, rr, fitT, T, UI } from './util.js';

const PI = Math.PI, TAU = PI * 2, FLOOR = -1.6;
const dir = (az) => [Math.sin((az * PI) / 180), -Math.cos((az * PI) / 180)]; // az 0 = front (-z), clockwise
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// mood palettes: two HDR colours (A, B), beam behaviour and floor pattern
const MOODS = {
  lobby: { a: [0.2, 0.85, 1.7], b: [1.7, 0.2, 1.25], beam: 'swirl', pat: 0.3, speed: 0.6 },
  question: { a: [0.25, 0.45, 1.9], b: [0.2, 1.3, 1.7], beam: 'front', pat: 0.0, speed: 0.5 },
  tension: { a: [1.9, 0.85, 0.12], b: [1.8, 0.12, 0.08], beam: 'sweep', pat: 0.8, speed: 1.6 },
  reveal: { a: [1.8, 1.6, 1.1], b: [0.3, 1.5, 1.9], beam: 'converge', pat: 0.2, speed: 1.0 },
  twist: { a: [1.3, 0.2, 1.9], b: [0.3, 1.7, 0.6], beam: 'jitter', pat: 1.0, speed: 2.0 },
  boss: { a: [2.0, 0.08, 0.12], b: [1.9, 0.5, 0.05], beam: 'players', pat: 0.9, speed: 1.8 },
  final: { a: [1.9, 1.35, 0.3], b: [1.7, 0.2, 1.3], beam: 'dance', pat: 0.5, speed: 1.2 },
  results: { a: [1.9, 1.4, 0.35], b: [0.25, 1.5, 1.9], beam: 'dance', pat: 0.4, speed: 1.0 },
};
const RED = new THREE.Color(1.9, 0.08, 0.15), PURPLE = new THREE.Color(1.0, 0.1, 1.5);

// ---------------------------------------------------------------- MAXX's face (also used for the boss in the sky)
const FACE_COL = { happy: '#5ff4ff', smug: '#a8f0ff', shock: '#ffe866', angry: '#ff7a3a', glitch: '#c070ff', evil: '#ff2840' };
function drawFace(x, w, h, face, mouth, t, boss) {
  const col = boss ? '#ff2840' : FACE_COL[face] || FACE_COL.happy;
  x.fillStyle = boss ? 'rgba(0,0,0,0)' : '#04101a'; x.fillRect(0, 0, w, h);
  if (!boss) { const g = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6); g.addColorStop(0, 'rgba(40,120,160,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  x.save();
  x.strokeStyle = col; x.fillStyle = col; x.lineCap = 'round'; x.lineJoin = 'round';
  x.shadowColor = col; x.shadowBlur = boss ? 40 : 22;
  const s = w / 512, ex = 140 * s, ey = h * 0.4, lw = 22 * s;
  x.lineWidth = lw;
  const blink = !boss && face !== 'shock' && (t % 4.3) < 0.12;
  const eye = (cx, side) => {
    x.beginPath();
    if (blink) { x.moveTo(cx - 40 * s, ey); x.lineTo(cx + 40 * s, ey); x.stroke(); return; }
    if (face === 'happy') { x.arc(cx, ey + 18 * s, 42 * s, PI * 1.15, PI * 1.85); x.stroke(); }
    else if (face === 'smug') { x.moveTo(cx - 44 * s, ey); x.lineTo(cx + 44 * s, ey); x.stroke(); x.beginPath(); x.arc(cx, ey + 4 * s, 30 * s, 0, PI); x.fill(); if (side > 0) { x.beginPath(); x.moveTo(cx - 40 * s, ey - 52 * s); x.lineTo(cx + 40 * s, ey - 66 * s); x.stroke(); } }
    else if (face === 'shock') { x.arc(cx, ey, 46 * s, 0, TAU); x.stroke(); x.beginPath(); x.arc(cx, ey, 14 * s, 0, TAU); x.fill(); }
    else if (face === 'angry' || face === 'evil' || boss) {
      x.moveTo(cx - 48 * s * side, ey - 50 * s); x.lineTo(cx + 44 * s * side, ey - 18 * s); x.stroke();
      x.beginPath(); x.moveTo(cx - 40 * s, ey + 6 * s); x.lineTo(cx + 40 * s, ey + 6 * s); x.lineTo(cx + 26 * s * side, ey + 34 * s); x.lineTo(cx - 26 * s * side, ey + 34 * s); x.closePath(); x.fill();
    } else { // glitch: offset blocks
      for (let k = 0; k < 3; k++) { const o = (Math.sin(t * 37 + k * 3 + side) * 18) * s; x.fillRect(cx - 40 * s + o, ey - 30 * s + k * 22 * s, 80 * s, 14 * s); }
    }
  };
  eye(w / 2 - ex, -1); eye(w / 2 + ex, 1);
  const my = h * 0.74, mw = 150 * s, open = clamp(mouth, 0, 1);
  x.beginPath();
  if (boss || face === 'evil') { // jagged grin
    const n = 9; x.moveTo(w / 2 - mw * 1.25, my - 30 * s);
    for (let i = 0; i <= n; i++) x.lineTo(w / 2 - mw * 1.25 + (i * mw * 2.5) / n, my - 30 * s + (i % 2 ? 34 : 0) * s + open * 30 * s * (i % 2));
    x.stroke(); x.beginPath(); x.moveTo(w / 2 - mw * 1.25, my - 30 * s); x.quadraticCurveTo(w / 2, my + (70 + open * 60) * s, w / 2 + mw * 1.25, my - 30 * s); x.stroke();
  } else if (face === 'shock') { x.ellipse(w / 2, my, 40 * s, (40 + open * 30) * s, 0, 0, TAU); x.stroke(); }
  else if (face === 'angry') { x.moveTo(w / 2 - mw, my + 20 * s); x.quadraticCurveTo(w / 2, my - (40 + open * 40) * s, w / 2 + mw, my + 20 * s); x.stroke(); }
  else if (face === 'glitch') { for (let k = 0; k < 4; k++) { const o = Math.sin(t * 29 + k) * 40 * s; x.fillRect(w / 2 - mw + o, my - 20 * s + k * 12 * s, mw * 2 * (0.3 + 0.7 * Math.abs(Math.sin(t * 11 + k))), 8 * s); } }
  else if (face === 'smug') { x.moveTo(w / 2 - mw * 0.8, my + 6 * s); x.quadraticCurveTo(w / 2, my + 36 * s + open * 30 * s, w / 2 + mw, my - 26 * s); x.stroke(); }
  else { // happy
    if (open > 0.08) { x.moveTo(w / 2 - mw, my - 20 * s); x.quadraticCurveTo(w / 2, my + (30 + open * 90) * s, w / 2 + mw, my - 20 * s); x.closePath(); x.fill(); }
    else { x.moveTo(w / 2 - mw, my - 20 * s); x.quadraticCurveTo(w / 2, my + 50 * s, w / 2 + mw, my - 20 * s); x.stroke(); }
  }
  x.restore();
}

// ---------------------------------------------------------------- shaders
const NOISE = 'float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }';
function floorMat(U) {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uCor, uFlash, uPat, uSpeed, uFlick; uniform vec3 uA, uB, uFlashCol; varying vec2 vP; ${NOISE}
    void main(){
      vec2 p = vP; float r = length(p), a = atan(p.x, -p.y);
      vec3 col;
      if (r < 13.9) {
        vec2 g = fract(p / 0.8) - 0.5; vec2 cell = floor(p / 0.8); float h = h21(cell);
        float line = smoothstep(0.43, 0.5, max(abs(g.x), abs(g.y)));
        float ring = 0.5 + 0.5 * sin(r * 1.1 - uT * 3.0 * uSpeed);
        float sweep = 0.5 + 0.5 * sin(a * 4.0 + uT * 1.6 * uSpeed - r * 0.25);
        float pat = mix(pow(ring, 5.0), pow(sweep, 7.0), uPat);
        float tw = step(0.96, fract(h * 13.0 + uT * 0.35));
        vec3 led = mix(uA, uB, 0.5 + 0.5 * sin(a * 2.0 + r * 0.3 + uT * 0.7));
        col = vec3(0.008, 0.008, 0.016) + led * (pat * 0.42 + tw * 0.3) * (1.0 - line) * uFlick;
        col += led * line * 0.07;
        col += vec3(0.05, 0.035, 0.08) * (1.0 - smoothstep(0.0, 12.0, r));            // gloss sheen in the centre
        col += mix(uA, uB, 0.5 + 0.5 * sin(a * 6.0 - uT * 2.0)) * 1.3 * smoothstep(0.22, 0.0, abs(r - 13.5)) * uFlick; // edge neon
        col += uA * 0.9 * smoothstep(0.06, 0.0, abs(r - 3.2)) * (0.6 + 0.4 * sin(uT * 2.0));                         // contestant ring
        float gb = step(1.0 - uCor * 0.28, h21(floor(p / vec2(2.4, 0.55)) + floor(uT * 7.0)));
        col = mix(col, vec3(1.2, 0.05, 0.25) * (0.4 + h), gb * uCor * 0.7);
        col *= 1.0 - uCor * 0.85 * step(0.62, h) * step(0.35, uCor);                     // tiles drop out
      } else {
        vec2 g = fract(p / 2.0) - 0.5; float line = smoothstep(0.46, 0.5, max(abs(g.x), abs(g.y)));
        col = vec3(0.016, 0.016, 0.024) + vec3(0.03) * line;
        col += mix(uA, uB, 0.5) * 0.05 * (1.0 - smoothstep(14.0, 30.0, r));
        float hole = h21(floor(p / 3.0));
        if (hole < uCor * 1.2 - 0.25 && r > 15.0) discard;                              // the studio floor breaks away
      }
      col += uFlashCol * uFlash * 0.35;
      gl_FragColor = vec4(col, 1.0);
    }`,
  });
}
function wallMat(U) {
  return new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uCor, uFlash, uSpeed, uFlick; uniform vec3 uA, uB, uFlashCol; varying vec3 vP; ${NOISE}
    void main(){
      float a = atan(vP.x, -vP.z), y = vP.y;
      float n = h21(floor(vec2(a * 18.0, y * 0.7)));
      if (n < uCor * 1.45 - 0.42) discard;
      float col_ = fract(a / 6.2831853 * 72.0);
      float strip = smoothstep(0.06, 0.0, abs(col_ - 0.5) - 0.0) ;
      float chase = 0.5 + 0.5 * sin(y * 0.6 - uT * 3.0 * uSpeed + a * 2.0);
      vec3 led = mix(uA, uB, 0.5 + 0.5 * sin(a * 3.0 + uT * 0.5));
      vec3 c = vec3(0.012, 0.012, 0.02);
      c += vec3(0.02) * step(0.96, fract(y / 2.4));                 // panel seams
      c += led * strip * (0.25 + 0.75 * pow(chase, 3.0)) * 1.1 * uFlick * step(y, 13.0);
      c += led * 0.9 * smoothstep(0.25, 0.0, abs(y - 13.5));        // a glowing band under the ticker
      vec2 cell = fract(vec2(a * 18.0, y * 0.7));                     // burning rims round the holes, not solid blocks
      float bd = min(min(cell.x, 1.0 - cell.x), min(cell.y, 1.0 - cell.y));
      float edge = step(n, uCor * 1.45 - 0.36) * smoothstep(0.1, 0.0, bd) * (0.55 + 0.45 * sin(uT * 9.0 + n * 40.0));
      c = mix(c, vec3(1.8, 0.1, 0.25), edge * step(0.01, uCor));
      c += uFlashCol * uFlash * 0.25;
      gl_FragColor = vec4(c, 1.0);
    }`,
  });
}
function ceilMat(U) {
  return new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uCor, uT; uniform vec3 uA; varying vec2 vP; ${NOISE}
    void main(){ float n = h21(floor(vP / 3.0)); if (n < uCor * 1.45 - 0.4) discard;
      vec2 g = fract(vP / 3.0) - 0.5; float line = smoothstep(0.47, 0.5, max(abs(g.x), abs(g.y)));
      vec3 c = vec3(0.008, 0.008, 0.014) + vec3(0.02) * line; c += uA * 0.02;
      gl_FragColor = vec4(c, 1.0); }`,
  });
}
function voidMat(U) {
  return new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uCor; varying vec3 vP; ${NOISE}
    void main(){
      vec3 d = normalize(vP); float a = atan(d.x, -d.z);
      float sw = 0.5 + 0.5 * sin(a * 3.0 + d.y * 7.0 + uT * 0.35 + sin(a * 5.0 - uT * 0.2) * 1.5);
      vec3 c = mix(vec3(0.22, 0.0, 0.04), vec3(0.75, 0.03, 0.12), sw);
      c = mix(c, vec3(0.3, 0.02, 0.42), smoothstep(0.15, 0.85, d.y));
      c = mix(c, vec3(0.05, 0.0, 0.02), smoothstep(-0.05, -0.5, d.y));
      vec2 px = floor(vec2(a * 60.0, d.y * 60.0));
      c += vec3(1.6, 0.2, 0.4) * step(0.997, h21(px + floor(uT * 3.0)));
      float bolt = step(0.985, h21(vec2(floor(uT * 1.7), 3.0))) * smoothstep(0.02, 0.0, abs(sin(a * 9.0 + floor(uT * 1.7)) * 0.2 - d.y + 0.3));
      c += vec3(2.0, 0.5, 0.8) * bolt;
      gl_FragColor = vec4(c * smoothstep(0.05, 0.6, uCor), 1.0);
    }`,
  });
}
function screenMat(U, tex) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uTex: { value: tex }, uBright: { value: 1.3 } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uTex; uniform float uT, uCor, uFlash, uBright, uFlick; uniform vec3 uA, uB, uFlashCol; varying vec2 vUv; ${NOISE}
    void main(){
      vec2 uv = vec2(1.0 - vUv.x, vUv.y);
      float gl = step(1.0 - uCor * 0.6, h21(vec2(floor(uv.y * 30.0), floor(uT * 9.0))));
      uv.x += gl * (h21(vec2(floor(uv.y * 30.0), floor(uT * 13.0))) - 0.5) * 0.25;
      vec3 c = vec3(texture2D(uTex, uv + vec2(0.004 * uCor, 0.0)).r, texture2D(uTex, uv).g, texture2D(uTex, uv - vec2(0.004 * uCor, 0.0)).b);
      vec2 px = fract(vUv * vec2(320.0, 110.0));
      c *= 0.65 + 0.35 * smoothstep(0.5, 0.2, length(px - 0.5));           // LED pixels
      c *= 0.88 + 0.12 * sin(vUv.y * 700.0 - uT * 20.0);                     // scanlines
      float st = h21(floor(vUv * vec2(200.0, 80.0)) + floor(uT * 24.0));
      c = mix(c, vec3(st) * vec3(1.0, 0.3, 0.5), clamp(uCor * 1.3 - 0.35, 0.0, 0.85));
      c += uFlashCol * uFlash * 0.3;
      gl_FragColor = vec4(c * uBright * uFlick, 1.0);
    }`,
  });
}
function holoMat(U, base) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uCol: { value: new THREE.Color(...base) }, uAlpha: { value: 0.75 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN; varying vec3 vW; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT, uCor, uAlpha; uniform vec3 uCol; varying vec3 vN; varying vec3 vW; varying vec3 vV; ${NOISE}
    void main(){
      float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
      float scan = 0.55 + 0.45 * sin(vW.y * 40.0 - uT * 6.0);
      float band = smoothstep(0.0, 0.1, fract(vW.y * 0.4 - uT * 0.6)) * 0.4 + 0.6;
      float gl = step(1.0 - uCor * 0.5, h21(vec2(floor(vW.y * 8.0), floor(uT * 10.0))));
      vec3 c = mix(uCol, vec3(2.0, 0.1, 0.2), uCor * 0.85);
      float a = (0.18 + fr * 0.9) * scan * band * uAlpha * (1.0 - gl * 0.8);
      gl_FragColor = vec4(c * a, 1.0);
    }`,
  });
}
function beamMat(col) {
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: col }, uOp: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vH; varying vec3 vN; varying vec3 vV; void main(){ vH = -position.y / 16.0; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 uCol; uniform float uOp; varying float vH; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float a = pow(1.0 - clamp(vH, 0.0, 1.0), 1.3) * f * 0.16 * uOp; gl_FragColor = vec4(uCol * a, 1.0); }',
  });
}

// ---------------------------------------------------------------- build
export function buildStudio() {
  const root = new THREE.Group();
  const R = rng(4242);
  const U = {
    uT: { value: 0 }, uCor: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 1, 1) },
    uA: { value: new THREE.Color(...MOODS.lobby.a) }, uB: { value: new THREE.Color(...MOODS.lobby.b) },
    uPat: { value: MOODS.lobby.pat }, uSpeed: { value: MOODS.lobby.speed }, uFlick: { value: 1 },
  };
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.5, ...o });
  const neon = (c, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
  const put = (parent, m, x, y, z) => { m.position.set(x, y, z); parent.add(m); return m; };
  const breakables = []; // set pieces that float away with corruption
  const breakable = (obj, th) => { breakables.push({ obj, th: th ?? 0.25 + R() * 0.6, base: obj.position.clone(), rot: obj.rotation.clone(), sp: 0.4 + R(), ph: R() * TAU, drift: new THREE.Vector3((R() - 0.5) * 2, 1 + R() * 2, (R() - 0.5) * 2), vanish: R() < 0.3 }); return obj; };

  // floor, walls, ceiling, void
  const floorGeo = new THREE.CircleGeometry(40, 96); floorGeo.rotateX(-PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat(U)); floor.position.y = FLOOR; root.add(floor);
  const WALL_R = 36, WALL_H = 26;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(WALL_R, WALL_R, WALL_H, 128, 1, true), wallMat(U)); wall.position.y = FLOOR + WALL_H / 2;
  // shader uses local y: shift so y=0 is the floor
  wall.geometry.translate(0, WALL_H / 2, 0); wall.position.y = FLOOR; root.add(wall);
  const ceilGeo = new THREE.CircleGeometry(WALL_R, 64);
  const ceil = new THREE.Mesh(ceilGeo, ceilMat(U)); ceil.rotation.x = PI / 2; ceil.position.y = FLOOR + WALL_H; root.add(ceil);
  const voidSky = new THREE.Mesh(new THREE.SphereGeometry(260, 48, 24), voidMat(U)); voidSky.renderOrder = -1; root.add(voidSky);

  // ticker band all the way round (the screens' words scroll on it)
  const tickTex = canvasTex(4096, 128);
  const ticker = new THREE.Mesh(new THREE.CylinderGeometry(WALL_R - 0.6, WALL_R - 0.6, 2.4, 160, 1, true), screenMat(U, tickTex));
  ticker.material.uniforms.uBright.value = 1.6; ticker.position.y = FLOOR + 15.6; ticker.material.side = THREE.BackSide; root.add(ticker);
  tickTex.wrapS = THREE.RepeatWrapping; tickTex.repeat.x = 3;

  // side LED screens (curved), az ±42
  const scrTex = canvasTex(1024, 512);
  const screens = [];
  for (const az of [-42, 42]) {
    const span = 34, rad = 22, h = 8, th0 = PI - (az * PI) / 180 - (span * PI) / 360;
    const g = new THREE.Group();
    const scr = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 48, 1, true, th0, (span * PI) / 180), screenMat(U, scrTex));
    scr.material.side = THREE.BackSide; g.add(scr);
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.3, rad + 0.3, h + 0.7, 48, 1, true, th0 - 0.01, (span * PI) / 180 + 0.02), std({ color: 0x0a0a10, metalness: 0.8, roughness: 0.3, side: THREE.BackSide }));
    g.add(frame);
    for (const yy of [-h / 2 - 0.3, h / 2 + 0.3]) { const lip = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.05, 0.05, 6, 48, (span * PI) / 180), new THREE.MeshBasicMaterial({ color: 0xffffff })); lip.rotation.x = PI / 2; lip.rotation.z = PI / 2 - th0 - (span * PI) / 180; lip.position.y = yy; lip.userData.neon = 'a'; g.add(lip); }
    g.position.y = FLOOR + 2.0 + h / 2 + 0.6;
    root.add(breakable(g, 0.45 + R() * 0.3)); screens.push(scr);
  }
  // the APPLAUSE sign above the audience
  const appTex = canvasTex(1024, 256, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); });
  const applause = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), new THREE.MeshBasicMaterial({ map: appTex, color: new THREE.Color(1, 1, 1) }));
  { const [dx, dz] = dir(180); applause.position.set(dx * 30, FLOOR + 11.5, dz * 30); applause.lookAt(0, applause.position.y, 0); root.add(breakable(applause, 0.5)); }
  let applauseOn = 0;
  const drawApplause = (on) => redraw(appTex, (x, w, h) => {
    x.fillStyle = '#080404'; x.fillRect(0, 0, w, h);
    rr(x, 8, 8, w - 16, h - 16, 30, null, on ? '#ff4060' : '#3a1418', 10);
    x.save(); if (on) { x.shadowColor = '#ff3050'; x.shadowBlur = 40; }
    fitT(x, 'APPLAUSE', w / 2, h / 2 + 6, w - 100, 150, on ? '#ffd0d8' : '#3a1418', 900, 'center', UI); x.restore();
  });
  drawApplause(false);

  // the neon arch behind the host, and a dark backdrop
  const arch = new THREE.Group(); arch.position.set(0, FLOOR + 7.5, -27); root.add(arch);
  const archMats = [];
  [9, 10.2, 11.4].forEach((r, i) => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff }); archMats.push(m); const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 8, 96, PI * 1.25), m); t.rotation.z = -PI * 0.125; arch.add(breakable(t, 0.55 + i * 0.12)); });
  const backdrop = arch.userData.backdrop = new THREE.Mesh(new THREE.CircleGeometry(12.5, 64), std({ color: 0x07070c, roughness: 0.6 })); backdrop.position.z = -0.6; arch.add(backdrop);
  // dots on the backdrop
  { const n = 260, dm = new THREE.InstancedMesh(new THREE.CircleGeometry(0.09, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), n), M = new THREE.Matrix4(), C = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 12; M.makeTranslation(Math.cos(a) * r, Math.sin(a) * r, -0.5); dm.setMatrixAt(i, M); dm.setColorAt(i, C.setRGB(0.6 + R(), 0.5 + R() * 0.5, 1.2 + R())); }
    arch.add(dm); arch.userData.dots = dm; }

  // truss ring overhead, four towers, moving head lamps and beams
  const TR = 14, TY = FLOOR + 11.5;
  const segN = 72, trussGeo = new THREE.BoxGeometry(1, 0.08, 0.08), trussMat = std({ color: 0x8a8f98, metalness: 0.9, roughness: 0.35 });
  const truss = new THREE.InstancedMesh(trussGeo, trussMat, segN * 4);
  const trussBase = [];
  for (let i = 0; i < segN; i++) {
    const a0 = (i / segN) * TAU, a1 = ((i + 1) / segN) * TAU, len = 2 * TR * Math.sin(PI / segN) + 0.02;
    for (const [dy, dr] of [[0, 0], [-0.6, 0], [0, 0.6], [-0.6, 0.6]]) {
      const r = TR + dr, am = (a0 + a1) / 2;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(am) * r, TY + dy, -Math.cos(am) * r), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -am), new THREE.Vector3(len, 1, 1));
      trussBase.push({ m, th: 0.3 + R() * 0.65, drift: new THREE.Vector3((R() - 0.5) * 3, 1 + R() * 4, (R() - 0.5) * 3), ph: R() * TAU });
    }
  }
  trussBase.forEach((b, i) => truss.setMatrixAt(i, b.m)); root.add(truss);
  for (const az of [45, 135, 225, 315]) {
    const [dx, dz] = dir(az), tower = new THREE.Group(); tower.position.set(dx * TR, FLOOR, dz * TR);
    for (const [ox, oz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, TY - FLOOR, 0.08), trussMat); p.position.set(ox, (TY - FLOOR) / 2, oz); tower.add(p); }
    for (let y = 0.6; y < TY - FLOOR; y += 0.9) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.05), trussMat); c.position.y = y; c.rotation.z = (y * 7) % 2 ? 0.6 : -0.6; tower.add(c); }
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, TY - FLOOR - 1, 0.04), new THREE.MeshBasicMaterial({ color: 0xffffff })); strip.position.set(0.34, (TY - FLOOR) / 2, 0.34); strip.userData.neon = 'b'; tower.add(strip);
    root.add(breakable(tower, 0.6 + R() * 0.3));
  }
  const beamGeo = new THREE.ConeGeometry(1.5, 16, 24, 1, true); beamGeo.translate(0, -8, 0);
  const lampGeo = new THREE.CylinderGeometry(0.22, 0.3, 0.55, 12); lampGeo.rotateX(PI / 2);
  const lamps = [];
  for (let i = 0; i < 16; i++) {
    const az = (i / 16) * 360 + 11.25, [dx, dz] = dir(az);
    const g = new THREE.Group(); g.position.set(dx * TR, TY - 0.7, dz * TR); root.add(g);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.55, 12), std({ color: 0x15151a, metalness: 0.7 })); g.add(body);
    const lensM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), lensM); lens.position.y = -0.28; lens.rotation.x = PI / 2; g.add(lens);
    const beam = new THREE.Mesh(beamGeo, beamMat(new THREE.Color(1, 1, 1))); g.add(beam);
    lamps.push({ g, beam, body, lens, lensM, az, ph: R() * TAU, target: new THREE.Vector3(), cur: new THREE.Vector3(dx * 6, FLOOR, dz * 6), useB: i % 2 === 1 });
  }

  // audience: tiered rows behind the players, instanced people with arms
  const ROWS = 6, people = [];
  const seatMat = std({ color: 0x1a1a24, roughness: 0.8, metalness: 0.2 });
  const riserGeo = new THREE.BoxGeometry(1, 1, 1);
  const risers = [];
  for (let row = 0; row < ROWS; row++) {
    const r = 17 + row * 1.6, baseY = FLOOR + row * 0.85, span = 124, step = (0.95 / r) * (180 / PI);
    for (let az = 180 - span / 2; az <= 180 + span / 2; az += step) {
      const [dx, dz] = dir(az);
      risers.push({ x: dx * r, z: dz * r, y: baseY, h: row * 0.85 + 0.45, az });
      people.push({ x: dx * (r + 0.1), z: dz * (r + 0.1), y: baseY + 0.45 + (row ? 0 : 0), az, ph: R() * TAU, sp: 0.7 + R() * 0.6, fan: R() < 0.75, lean: 0, arm: 0, armT: 0, col: new THREE.Color().setHSL(R(), 0.45 + R() * 0.3, 0.32 + R() * 0.2) });
    }
  }
  const riserIM = new THREE.InstancedMesh(riserGeo, seatMat, risers.length);
  // riser boxes: top at y + 0.45, bottom at the floor
  risers.forEach((s, i) => { const top = s.y + 0.45; riserIM.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(s.x, (top + FLOOR) / 2, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -(s.az * PI) / 180), new THREE.Vector3(1.0, top - FLOOR, 1.6))); });
  root.add(riserIM);
  // neon lip along each row
  for (let row = 0; row < ROWS; row++) { const r = 17 + row * 1.6 - 0.8, y = FLOOR + row * 0.85 + 0.46, lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 4, 96, (124 * PI) / 180), new THREE.MeshBasicMaterial({ color: 0xffffff })); lip.rotation.x = PI / 2; lip.rotation.z = PI / 2 - ((180 - 62) * PI) / 180 - (124 * PI) / 180 + PI; lip.position.y = y; lip.userData.neon = row % 2 ? 'a' : 'b'; root.add(lip); }
  const NP = people.length;
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  const torsoIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.62, 0.28).scale(1.3, 1.3, 1.3), bodyMat, NP);
  const headIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshStandardMaterial({ roughness: 0.7, color: 0xffffff }), NP);
  const armGeo = new THREE.BoxGeometry(0.13, 0.66, 0.13); armGeo.translate(0, -0.33, 0);
  const armIM = new THREE.InstancedMesh(armGeo, bodyMat, NP * 2);
  const eyeIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.15, 0.2) }), NP * 2);
  const skin = [0xf1c7a5, 0xd9a07a, 0xa86d48, 0x7a4a2c, 0x5a3420];
  people.forEach((p, i) => { torsoIM.setColorAt(i, p.col); armIM.setColorAt(i * 2, p.col); armIM.setColorAt(i * 2 + 1, p.col); headIM.setColorAt(i, new THREE.Color(skin[Math.floor(R() * skin.length)])); });
  root.add(torsoIM, headIM, armIM, eyeIM); eyeIM.visible = false;
  const crowd = { cheer: 0, boo: 0, gasp: 0, frozenT: 0 };

  // camera crane (az 100) and confetti cannons
  const crane = new THREE.Group(); { const [dx, dz] = dir(100); crane.position.set(dx * 15, FLOOR, dz * 15); root.add(breakable(crane, 0.5)); }
  const craneMat = std({ color: 0x22242a, metalness: 0.8, roughness: 0.3 });
  put(crane, new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.5, 20), craneMat), 0, 0.25, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.2, 12), craneMat); mast.position.y = 2.0; crane.add(mast);
  const boomPivot = new THREE.Group(); boomPivot.position.y = 3.6; crane.add(boomPivot);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 9), craneMat); boom.position.z = -2.5; boomPivot.add(boom);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.9), craneMat); counter.position.z = 2.2; boomPivot.add(counter);
  const camHead = new THREE.Group(); camHead.position.z = -7; boomPivot.add(camHead);
  camHead.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.8), std({ color: 0x111114 })));
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.35, 14), std({ color: 0x050506, roughness: 0.1 })); camLens.rotation.x = PI / 2; camLens.position.z = -0.55; camHead.add(camLens);
  const tally = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.1, 0.1) })); tally.position.set(0, 0.3, -0.3); camHead.add(tally);

  const cannons = [];
  for (const az of [58, -58, 122, -122]) {
    const [dx, dz] = dir(az), g = new THREE.Group(); g.position.set(dx * 12, FLOOR, dz * 12); root.add(g);
    put(g, new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), craneMat), 0, 0.25, 0);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.6, 16), std({ color: 0xc8ccd4, metalness: 0.9, roughness: 0.25 })); tube.position.y = 1.2; tube.rotation.x = 0.35; g.add(tube);
    g.lookAt(0, FLOOR, 0); tube.rotation.x = -0.4;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.03, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.position.y = 1.95; ring.rotation.x = PI / 2 - 0.4; ring.userData.neon = 'b'; g.add(ring);
    cannons.push({ g, x: dx * 12, z: dz * 12 });
  }
  const CN = 900, confG = new THREE.PlaneGeometry(0.09, 0.055);
  const conf = new THREE.InstancedMesh(confG, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xffffff }), CN);
  const cp = new Float32Array(CN * 3), cv = new Float32Array(CN * 3), cr = new Float32Array(CN * 3), clife = new Float32Array(CN);
  const confCols = [[1.6, 1.3, 0.2], [1.6, 0.2, 1.0], [0.2, 1.2, 1.7], [0.3, 1.6, 0.5], [1.7, 1.7, 1.7], [1.7, 0.5, 0.1]];
  for (let i = 0; i < CN; i++) { conf.setColorAt(i, new THREE.Color(...confCols[i % confCols.length])); conf.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); }
  conf.frustumCulled = false; root.add(conf);
  let confNext = 0;

  // ---------------------------------------------------------------- MAXX
  const host = new THREE.Group(); host.position.set(0, 0, -9); root.add(host);
  const podium = new THREE.Group(); host.add(podium);
  put(podium, new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 1.1, 40), std({ color: 0x0a0a10, metalness: 0.8, roughness: 0.2 })), 0, FLOOR + 0.55, 0);
  const podRings = [0.25, 0.75].map((y) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.035, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.rotation.x = PI / 2; m.position.y = FLOOR + y; m.userData.neon = 'a'; podium.add(m); return m; });
  const projector = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.6, 2.0) })); projector.rotation.x = -PI / 2; projector.position.y = FLOOR + 1.105; podium.add(projector);
  const holoBeamGeo = new THREE.CylinderGeometry(1.4, 1.0, 2.2, 32, 1, true); holoBeamGeo.translate(0, 1.1, 0);
  const holoBeam = new THREE.Mesh(holoBeamGeo, beamMat(new THREE.Color(0.3, 1.2, 1.8))); holoBeam.material.uniforms.uOp.value = 0.6; holoBeam.position.y = FLOOR + 1.1; podium.add(holoBeam);
  void podRings;
  const holo = new THREE.Group(); host.add(holo); // floats
  const HC = [0.25, 1.1, 1.7];
  const holoBody = holoMat(U, HC);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.35, 1.7, 24, 1, true), holoBody); chest.position.y = 1.65; holo.add(chest);
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.7, 6, 16), holoBody); shoulders.rotation.z = PI / 2; shoulders.position.y = 2.55; holo.add(shoulders);
  const bowtie = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.3, 1.2) })); bowtie.rotation.z = PI / 2; bowtie.position.set(0.18, 2.45, 0.45); holo.add(bowtie);
  const bowtie2 = bowtie.clone(); bowtie2.rotation.z = -PI / 2; bowtie2.position.x = -0.18; holo.add(bowtie2);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 16, 1, true), holoBody); neck.position.y = 3.0; holo.add(neck);
  const head = new THREE.Group(); head.position.y = 4.15; holo.add(head);
  const tvMat = std({ color: 0x15161c, metalness: 0.85, roughness: 0.25 });
  const tv = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.75, 1.0), tvMat); head.add(tv);
  const faceTex = canvasTex(512, 360);
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, color: new THREE.Color(1.45, 1.45, 1.45) });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 1.47), faceMat); face.position.z = 0.505; head.add(face);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.04, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff })); bezel.rotation.z = PI / 4; bezel.scale.set(1.17, 0.79, 1); bezel.position.z = 0.52; bezel.userData.neon = 'a'; head.add(bezel);
  const ants = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.9, 6), tvMat); a.position.set(s * 0.55, 1.25, 0); a.rotation.z = -s * 0.45; head.add(a);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.3, 1.2) })); tip.position.set(s * 0.75, 1.66, 0); head.add(tip); ants.push(tip);
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 20), tvMat); ear.rotation.z = PI / 2; ear.position.x = s * 1.32; head.add(ear);
    const earGlow = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff })); earGlow.rotation.y = PI / 2; earGlow.position.x = s * 1.41; earGlow.userData.neon = 'b'; head.add(earGlow);
  }
  const hostLight = new THREE.PointLight(0x60d8ff, 30, 14, 2); hostLight.position.set(0, 3.5, 2.5); host.add(hostLight);
  const H = { talking: false, face: 'happy', lookAz: 0, yaw: 0, mouth: 0, faceDirty: true, faceT: 0 };

  // the boss face in the sky
  const bossTex = canvasTex(1024, 720);
  const bossFace = new THREE.Mesh(new THREE.PlaneGeometry(250, 176), new THREE.MeshBasicMaterial({ map: bossTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(2.4, 1.5, 1.5) }));
  bossFace.position.set(0, 66, -165); bossFace.lookAt(0, 0, 0); root.add(bossFace);

  // lights
  const hemi = new THREE.HemisphereLight(0x5a5aa0, 0x0a0a14, 0.9); root.add(hemi);
  const fillA = new THREE.PointLight(0xffffff, 60, 40, 2); fillA.position.set(0, 8, -6); root.add(fillA);
  const fillB = new THREE.PointLight(0xffffff, 80, 45, 2); fillB.position.set(0, 9, 18); root.add(fillB);
  const fillC = new THREE.PointLight(0xffffff, 30, 30, 2); fillC.position.set(0, 6, 0); root.add(fillC);

  // ---------------------------------------------------------------- screens text
  let scrText = 'CONTINUE?', scrSub = 'THE GAME SHOW', tickerOff = 0;
  function drawScreens() {
    redraw(scrTex, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#120428'); g.addColorStop(1, '#03142a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.globalAlpha = 0.25; for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? '#ff3fa4' : '#29d8ff'; x.fillRect(0, i * 40 - 10, w, 6); } x.globalAlpha = 1;
      x.save(); x.shadowColor = '#ff3fa4'; x.shadowBlur = 30;
      fitT(x, scrText, w / 2, h * 0.46, w - 80, 220, '#ffffff', 900, 'center', UI); x.restore();
      if (scrSub) fitT(x, scrSub, w / 2, h * 0.82, w - 100, 64, '#9fe8ff', 700, 'center', UI);
    });
    redraw(tickTex, (x, w, h) => {
      x.fillStyle = '#05030c'; x.fillRect(0, 0, w, h);
      const msg = `  ★  ${scrText}${scrSub ? '  ·  ' + scrSub : ''}`;
      x.font = `900 92px ${UI}`; const mw = x.measureText(msg).width;
      for (let X = 0; X < w + mw; X += mw) { x.fillStyle = '#ffd84a'; x.textBaseline = 'middle'; x.fillText(msg, X, h / 2 + 4); }
    });
  }
  drawScreens();

  // ---------------------------------------------------------------- state
  const st = { cor: 0, corT: 0, mood: 'lobby', A: new THREE.Color(...MOODS.lobby.a), B: new THREE.Color(...MOODS.lobby.b), flash: 0, beamMode: 'swirl', speed: 0.6, flick: 1 };
  const tmpA = new THREE.Color(), tmpB = new THREE.Color(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), UPY = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
  const neonMeshes = []; root.traverse((o) => { if (o.userData && o.userData.neon) neonMeshes.push(o); });

  function update(dt, t) {
    U.uT.value = t;
    st.cor += (st.corT - st.cor) * Math.min(1, dt * 1.2);
    const cor = st.cor; U.uCor.value = cor;
    // colours: the mood, pulled towards red and purple as it breaks
    const m = MOODS[st.mood] || MOODS.lobby;
    tmpA.setRGB(...m.a).lerp(RED, cor * 0.75); tmpB.setRGB(...m.b).lerp(PURPLE, cor * 0.7);
    st.A.lerp(tmpA, Math.min(1, dt * 3)); st.B.lerp(tmpB, Math.min(1, dt * 3));
    U.uA.value.copy(st.A); U.uB.value.copy(st.B);
    U.uPat.value += (m.pat - U.uPat.value) * Math.min(1, dt * 2); U.uSpeed.value += (m.speed - U.uSpeed.value) * Math.min(1, dt * 2);
    st.flash = Math.max(0, st.flash - dt * 1.8); U.uFlash.value = st.flash;
    // flicker once it starts going wrong
    const fl = cor > 0.15 ? (Math.random() < cor * 0.12 ? 0.15 + Math.random() * 0.4 : 1) : 1;
    st.flick += (fl - st.flick) * 0.5; U.uFlick.value = st.flick;
    hemi.intensity = (0.9 + st.flash * 1.5) * st.flick * (1 - cor * 0.4);
    hemi.color.copy(st.A).multiplyScalar(0.35).addScalar(0.15);
    fillA.color.copy(st.A).multiplyScalar(0.5); fillB.color.copy(st.B).multiplyScalar(0.5); fillC.color.copy(st.A).lerp(st.B, 0.5).multiplyScalar(0.4);
    fillA.intensity = 60 * st.flick; fillB.intensity = 80 * st.flick;
    for (const o of neonMeshes) { o.material.color.copy(o.userData.neon === 'a' ? st.A : st.B).multiplyScalar(st.flick); }
    archMats.forEach((mm, i) => mm.color.copy(i % 2 ? st.B : st.A).multiplyScalar((0.7 + 0.3 * Math.sin(t * 3 - i)) * st.flick * 1.2));
    ants.forEach((a, i) => a.material.color.setRGB(1.9, 0.3, 1.2).lerp(RED, cor).multiplyScalar(0.6 + 0.4 * Math.sin(t * 5 + i * 2)));
    // lamps and beams
    for (const L of lamps) {
      const ph = t * st.speed * 0.6 + L.ph, mode = st.beamMode;
      let tx, tz;
      if (mode === 'front') { tx = Math.sin(ph) * 4; tz = -9 + Math.cos(ph * 0.7) * 3; }
      else if (mode === 'players') { tx = Math.sin(ph * 2) * 3; tz = Math.cos(ph * 1.7) * 3; }
      else if (mode === 'converge') { const k = 0.5 + 0.5 * Math.sin(t * 1.2); tx = Math.sin((L.az * PI) / 180) * 9 * k; tz = -Math.cos((L.az * PI) / 180) * 9 * k; }
      else if (mode === 'sweep') { const a = t * 1.4 + (L.az * PI) / 180; tx = Math.sin(a) * 9; tz = -Math.cos(a) * 9; }
      else if (mode === 'jitter') { tx = Math.sin(L.ph * 7 + Math.floor(t * 4)) * 9; tz = Math.cos(L.ph * 5 + Math.floor(t * 4)) * 9; }
      else if (mode === 'dance') { const a = (L.az * PI) / 180 + Math.sin(t * 1.3 + L.ph) * 1.2; const r = 5 + 4 * Math.sin(t * 0.9 + L.ph); tx = Math.sin(a) * r; tz = -Math.cos(a) * r; }
      else { const a = (L.az * PI) / 180 + t * 0.25; const r = 7 + 3 * Math.sin(ph); tx = Math.sin(a) * r; tz = -Math.cos(a) * r; }
      L.target.set(tx, FLOOR, tz); L.cur.lerp(L.target, Math.min(1, dt * 2.5));
      V.copy(L.cur).sub(L.g.position).normalize();
      Q.setFromUnitVectors(DOWN, V); L.g.quaternion.copy(Q);
      const c = L.useB ? st.B : st.A;
      L.beam.material.uniforms.uCol.value.copy(c);
      const dead = cor > 0.3 && ((L.ph * 10) % 1) < (cor - 0.3) * 1.2; // lamps die one by one
      L.beam.material.uniforms.uOp.value = dead ? 0 : st.flick * (st.mood === 'tension' ? 0.6 + 0.4 * Math.sin(t * 8 + L.ph) : 1);
      L.lensM.color.copy(c).multiplyScalar(dead ? 0 : 1.5 * st.flick);
    }
    // truss floats apart
    if (cor > 0.25 || st.trussMoved) {
      st.trussMoved = cor > 0.25;
      for (let i = 0; i < trussBase.length; i++) {
        const b = trussBase[i], k = sstep(b.th, b.th + 0.3, cor);
        if (k <= 0) { truss.setMatrixAt(i, b.m); continue; }
        M4.copy(b.m); V.copy(b.drift).multiplyScalar(k).add(new THREE.Vector3(0, Math.sin(t + b.ph) * 0.3 * k, 0));
        const R2 = new THREE.Matrix4().makeRotationAxis(UPY, k * (b.ph - 3) * 0.3);
        M4.premultiply(new THREE.Matrix4().makeTranslation(V.x, V.y, V.z)); M4.multiply(R2);
        if (k > 0.85 && b.ph > 4.5) M4.makeScale(0, 0, 0);
        truss.setMatrixAt(i, M4);
      }
      truss.instanceMatrix.needsUpdate = true;
    }
    for (const b of breakables) {
      const k = sstep(b.th, b.th + 0.35, cor);
      b.obj.position.copy(b.base).addScaledVector(b.drift, k * 2.5);
      b.obj.position.y += Math.sin(t * b.sp + b.ph) * 0.4 * k;
      b.obj.rotation.set(b.rot.x + k * 0.25 * Math.sin(b.ph), b.rot.y + k * 0.3 * Math.cos(b.ph), b.rot.z + k * 0.2 * Math.sin(t * 0.3 + b.ph));
      b.obj.visible = !(b.vanish && cor > b.th + 0.4 && Math.sin(t * 9 + b.ph) > -0.3) && !(b.vanish && cor > 0.95);
    }
    // the backdrop behind MAXX dissolves so the sky face can show through
    { const k = sstep(0.55, 0.8, cor), gone = k > 0.98 || (k > 0 && Math.random() < k * 0.5); arch.userData.backdrop.visible = arch.userData.dots.visible = !gone; }
    // crane swing
    boomPivot.rotation.y = Math.sin(t * 0.25) * 0.8 - 0.3 + (cor > 0.5 ? Math.sin(t * 3) * 0.2 * cor : 0);
    boomPivot.rotation.x = Math.sin(t * 0.18) * 0.15 - 0.05;
    tally.material.color.setRGB(Math.floor(t * 2) % 2 ? 3 : 0.4, 0.05, 0.05);
    // applause sign
    const wantApp = crowd.cheer > 0.35;
    if (wantApp !== !!applauseOn) { applauseOn = wantApp; drawApplause(wantApp); }
    // audience
    crowd.cheer = Math.max(0, crowd.cheer - dt * 0.35); crowd.boo = Math.max(0, crowd.boo - dt * 0.4); crowd.gasp = Math.max(0, crowd.gasp - dt * 1.4);
    const frozen = cor > 0.42, sil = sstep(0.45, 0.75, cor);
    if (!frozen) crowd.frozenT = t;
    const ct = frozen ? crowd.frozenT : t;
    bodyMat.color.setScalar(1 - sil * 0.97); headIM.material.color.setScalar(1 - sil * 0.97);
    eyeIM.visible = cor > 0.55;
    eyeIM.material.color.setRGB(3, 0.15, 0.2).multiplyScalar(sstep(0.55, 0.8, cor) * (0.7 + 0.3 * Math.sin(t * 6)));
    for (let i = 0; i < NP; i++) {
      const p = people[i], yaw = -(p.az * PI) / 180; // face the stage (their +z towards the origin)
      const ch = p.fan ? crowd.cheer : crowd.cheer * 0.4;
      const bob = Math.abs(Math.sin(ct * (2 + p.sp * 3) + p.ph)) * (0.04 + ch * 0.22);
      const sway = Math.sin(ct * p.sp + p.ph) * 0.05 + (crowd.boo > 0 ? Math.sin(ct * 6 + p.ph) * 0.12 * crowd.boo : 0);
      const lean = -crowd.gasp * 0.35;
      const armUp = clamp(ch * 1.6, 0, 1);
      Q.setFromEuler(new THREE.Euler(lean, yaw, sway, 'YXZ'));
      const base = new THREE.Vector3(p.x, p.y + bob, p.z);
      M4.compose(V.set(0, 0.4, 0).applyQuaternion(Q).add(base), Q, S1); torsoIM.setMatrixAt(i, M4);
      const headP = new THREE.Vector3(0, 1.0, 0).applyQuaternion(Q).add(base);
      M4.compose(headP, Q, S1); headIM.setMatrixAt(i, M4);
      if (eyeIM.visible) for (const s of [-1, 1]) { M4.compose(new THREE.Vector3(s * 0.07, 1.03, 0.17).applyQuaternion(Q).add(base), Q, S1); eyeIM.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M4); }
      for (const s of [-1, 1]) {
        const wave = armUp > 0 ? Math.sin(ct * 9 + p.ph + s) * 0.35 : 0;
        const ang = lerp(0.12, PI - 0.25, armUp) + wave * armUp;
        const aQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, s * ang * (crowd.boo > 0.3 ? 0.2 : 1)));
        const fq = Q.clone().multiply(aQ);
        M4.compose(new THREE.Vector3(s * 0.37, 0.76, 0).applyQuaternion(Q).add(base), fq, S1);
        armIM.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M4);
      }
    }
    torsoIM.instanceMatrix.needsUpdate = headIM.instanceMatrix.needsUpdate = armIM.instanceMatrix.needsUpdate = true;
    if (eyeIM.visible) eyeIM.instanceMatrix.needsUpdate = true;
    // confetti
    let any = false;
    for (let i = 0; i < CN; i++) {
      if (clife[i] <= 0) continue; any = true;
      clife[i] -= dt;
      const j = i * 3;
      cv[j + 1] -= 6 * dt; cv[j] *= 1 - dt * 0.9; cv[j + 1] *= 1 - dt * 0.9; cv[j + 2] *= 1 - dt * 0.9;
      if (cv[j + 1] < -1.6) cv[j + 1] = -1.6 + Math.sin(t * 5 + i) * 0.3;
      cp[j] += cv[j] * dt + Math.sin(t * 3 + i) * 0.01; cp[j + 1] += cv[j + 1] * dt; cp[j + 2] += cv[j + 2] * dt;
      cr[j] += dt * 5; cr[j + 1] += dt * 3.3;
      if (cp[j + 1] < FLOOR + 0.02) { cp[j + 1] = FLOOR + 0.02; cv[j] = cv[j + 1] = cv[j + 2] = 0; }
      const sc = clife[i] < 0.6 ? clife[i] / 0.6 : 1;
      M4.compose(V.set(cp[j], cp[j + 1], cp[j + 2]), Q.setFromEuler(new THREE.Euler(cr[j], cr[j + 1], 0)), new THREE.Vector3(sc, sc, sc));
      conf.setMatrixAt(i, M4);
      if (clife[i] <= 0) conf.setMatrixAt(i, M4.makeScale(0, 0, 0));
    }
    if (any || st.confAny) conf.instanceMatrix.needsUpdate = true;
    st.confAny = any;
    // MAXX
    holo.position.y = Math.sin(t * 1.3) * 0.12;
    holo.rotation.z = Math.sin(t * 0.7) * 0.02 + (cor > 0.4 && Math.random() < cor * 0.08 ? (Math.random() - 0.5) * 0.2 : 0);
    const want = clamp(H.lookAz, -60, 60) * PI / 180 * 0.6;
    H.yaw += (want - H.yaw) * Math.min(1, dt * 3); head.rotation.y = H.yaw; head.rotation.z = Math.sin(t * 0.9) * 0.04;
    holoBody.uniforms.uAlpha.value = 0.75 * st.flick;
    const scale = 1 + sstep(0.6, 1, cor) * 0.25; holo.scale.setScalar(scale);
    H.mouth = H.talking ? 0.5 + 0.5 * Math.sin(t * 17) * Math.sin(t * 5.3 + 1) : Math.max(0, H.mouth - dt * 4);
    H.faceT -= dt;
    if (H.faceDirty || H.talking || H.face === 'glitch' || (H.faceT <= 0)) {
      H.faceT = 0.08; H.faceDirty = false;
      const f = cor > 0.85 && H.face !== 'happy' ? 'evil' : (cor > 0.5 && Math.random() < 0.06 ? 'glitch' : H.face);
      redraw(faceTex, (x, w, h) => drawFace(x, w, h, f, H.mouth, t, false));
    }
    faceMat.color.setScalar(1.45 * st.flick);
    // the sky face
    const bossK = sstep(0.72, 1, cor);
    bossFace.material.opacity = bossK * (0.85 + 0.15 * Math.sin(t * 2));
    if (bossK > 0) { st.bossT = (st.bossT || 0) - dt; if (st.bossT <= 0) { st.bossT = 0.1; redraw(bossTex, (x, w, h) => { x.clearRect(0, 0, w, h); drawFace(x, w, h, 'evil', H.talking ? H.mouth : 0.2 + 0.2 * Math.sin(t * 2), t, true); }); } }
    bossFace.position.y = 66 + Math.sin(t * 0.6) * 3;
    // ticker scrolls
    tickerOff = (tickerOff + dt * 0.02) % 1; tickTex.offset.x = tickerOff;
    hostLight.color.copy(st.A).multiplyScalar(0.6); hostLight.intensity = 30 * st.flick;
  }

  const api = {
    root, update,
    setCorruption(v) { st.corT = clamp(v, 0, 1); },
    setMood(m) { if (!MOODS[m]) return; st.mood = m; st.beamMode = MOODS[m].beam; st.speed = MOODS[m].speed; },
    cheer(level = 1) { crowd.cheer = Math.max(crowd.cheer, clamp(level, 0, 1)); },
    boo() { crowd.boo = 1; crowd.cheer = 0; },
    gasp() { crowd.gasp = 1; },
    confetti() {
      for (const c of cannons) for (let k = 0; k < 200; k++) {
        const i = confNext; confNext = (confNext + 1) % CN; const j = i * 3;
        cp[j] = c.x; cp[j + 1] = FLOOR + 2; cp[j + 2] = c.z;
        const inx = -c.x / 12, inz = -c.z / 12, sp = 6 + Math.random() * 8;
        cv[j] = inx * sp * 0.6 + (Math.random() - 0.5) * 5; cv[j + 1] = 9 + Math.random() * 9; cv[j + 2] = inz * sp * 0.6 + (Math.random() - 0.5) * 5;
        cr[j] = Math.random() * 6; cr[j + 1] = Math.random() * 6; clife[i] = 5 + Math.random() * 3;
      }
    },
    flash(color = '#ffffff') { U.uFlashCol.value.set(color); st.flash = 1; },
    host: {
      talk(on) { H.talking = !!on; },
      setFace(f) { if (FACE_COL[f] && f !== H.face) { H.face = f; H.faceDirty = true; } },
      lookAt(az) { H.lookAz = ((((az + 180) % 360) + 360) % 360) - 180; },
    },
    setScreens(text, sub = '') { scrText = String(text || ''); scrSub = String(sub || ''); drawScreens(); },
  };
  return api;
}
void T; void hdr;
