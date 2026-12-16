// Neon Shift: the control room and the city around it.
// The crew stands in a round glass control room high above a cyberpunk city that fills every direction.
// Six districts, 60 degrees each, clockwise from the front (0 = -z). Each district's lights follow its
// health: blackouts drain the windows, kill the neon and bring out police lights.
import * as THREE from 'three';
import { canvasTex, redraw, rng } from './util.js';

export const DISTRICTS = [
  { name: 'Neon Market', col: '#ff3fa4' },
  { name: 'Harbour', col: '#29e0ff' },
  { name: 'Data Quarter', col: '#3dff9a' },
  { name: 'Old Town', col: '#ffb02e' },
  { name: 'Skyport', col: '#a46bff' },
  { name: 'Uptown', col: '#ffe066' },
];
const F = -1.6;          // the control-room floor (eye at 0)
const GROUND = -78;      // street level far below
const GLASS = 5.2;       // radius of the glass wall
const azOf = (x, z) => (((Math.atan2(x, -z) * 180) / Math.PI) + 360) % 360;
const districtOf = (x, z) => Math.floor(azOf(x, z) / 60) % 6;

const FOG = new THREE.Color('#2a0f3d');
const FOGGLSL = /* glsl */`
  uniform vec3 fogCol; uniform float fogK;
  vec3 fogit(vec3 c, float d){ float f = 1. - exp(-pow(d * fogK, 1.6)); return mix(c, fogCol, clamp(f, 0., .93)); }`;

export function buildCity(scene) {
  const R = rng(1977);
  const lit = new Float32Array(6).fill(1);   // the shader's view of each district's lights (0 dark .. 1 bright)
  const health = new Float32Array(6).fill(1); // what the game sets; lit eases towards it
  const U = { time: { value: 0 }, lit: { value: lit }, fogCol: { value: FOG }, fogK: { value: 0.0042 }, flash: { value: 0 } };
  const updaters = [];

  // ---------------------------------------------------------------- the sky: a haze of neon light pollution
  const sky = new THREE.Mesh(new THREE.SphereGeometry(560, 48, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`
      uniform float time, flash; varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float y = vD.y, a = atan(vD.x, -vD.z);
        vec3 top = vec3(.03, .015, .09), mid = vec3(.2, .04, .26), hor = vec3(.66, .18, .42);
        vec3 c = mix(mid, top, smoothstep(.12, .95, y));
        c = mix(hor, c, smoothstep(-.06, .16, y));
        // slow clouds lit from below by the city
        float cl = n(vec2(a * 3.5 + time * .004, y * 9.)) * .6 + n(vec2(a * 9. - time * .006, y * 22.)) * .4;
        c += vec3(.34, .08, .3) * smoothstep(.45, .85, cl) * smoothstep(.5, .05, y) * smoothstep(-.05, .1, y) * .55;
        c += vec3(.75, .8, 1.) * flash * smoothstep(-.1, .4, y);
        if (y < -.02) c = mix(hor * .5, vec3(.05, .01, .06), smoothstep(-.02, -.3, y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  scene.add(sky);

  // ---------------------------------------------------------------- buildings: one instanced mesh, windows drawn in the shader
  const towers = [];
  const placeOK = (x, z, s) => towers.every((t) => Math.abs(t.x - x) > (t.s + s) * 0.55 || Math.abs(t.z - z) > (t.s + s) * 0.55);
  for (let i = 0; towers.length < 1150 && i < 20000; i++) {
    const r = 16 + Math.pow(R(), 1.35) * 330, a = R() * Math.PI * 2;
    const x = Math.sin(a) * r, z = -Math.cos(a) * r, d = districtOf(x, z);
    const s = 7 + R() * 13 + (r > 150 ? 8 : 0);
    if (!placeOK(x, z, s)) continue;
    // Uptown and the Data Quarter grow the tallest towers; the harbour and Old Town stay low
    const bias = [1, 0.75, 1.15, 0.65, 0.9, 1.35][d];
    let h = (24 + Math.pow(R(), 2.2) * 120) * bias;
    if (r < 40) h = Math.min(h, 58 + R() * 24);        // nearby blocks mostly sit below the window line
    towers.push({ x, z, s, h, d, rot: (Math.round(R() * 4) * Math.PI) / 2 + (R() - 0.5) * 0.3, seed: R() });
  }
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const bMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      varying vec3 vL, vN, vW; varying vec3 vS; varying vec3 vI;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vL = position * vS; vN = normal; vW = w.xyz; vI = instanceColor;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: FOGGLSL + /* glsl */`
      uniform float time, lit[6];
      varying vec3 vL, vN, vW, vS, vI;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float seed = vI.x; int d = int(vI.y * 6. + .5); float accent = vI.z;
        float L = lit[0]; if (d == 1) L = lit[1]; else if (d == 2) L = lit[2]; else if (d == 3) L = lit[3]; else if (d == 4) L = lit[4]; else if (d == 5) L = lit[5];
        float dist = length(vW);
        vec3 base = vec3(.022, .024, .045) + vec3(.03, .02, .06) * (vL.y / vS.y + .5);
        vec3 c = base;
        if (abs(vN.y) < .5) {
          float u = abs(vN.x) > .5 ? vL.z + vS.z * .5 : vL.x + vS.x * .5;
          float v = vL.y + vS.y * .5;
          vec2 cell = vec2(floor(u / 1.9), floor(v / 2.9)); vec2 f = vec2(fract(u / 1.9), fract(v / 2.9));
          float win = step(.2, f.x) * step(f.x, .8) * step(.3, f.y) * step(f.y, .76);
          float r = h(cell + seed * 91.7 + vN.xz * 13.);
          float on = step(.5, r) * step(v, vS.y - 2.) * (.55 + .45 * h(cell.yx + seed));
          // some windows flicker; in a failing district many more do
          float fl = step(.97 - (1. - L) * .35, h(cell + floor(time * 6.) + seed));
          vec3 wc = r > .9 ? vec3(1., .5, .95) : r > .78 ? vec3(.55, .9, 1.) : vec3(1., .78, .48);
          float bright = on * win * (L > .2 ? L : L * .3) * (1. - fl * .8);
          c += wc * bright * (dist < 60. ? 1.1 : 1.5);
          // neon edge lines on the corners of some towers
          float edge = min(u, (abs(vN.x) > .5 ? vS.z : vS.x) - u);
          vec3 ac = accent > .5 ? vec3(1., .25, .65) : vec3(.15, .9, 1.);
          c += ac * smoothstep(.45, .0, edge) * step(.62, seed) * L * 2.2;
        } else c += vec3(.02, .01, .03);
        // red aviation lights on the tallest roofs
        if (vN.y > .5 && vS.y > 95.) c += vec3(2., .1, .15) * step(.5, sin(time * 3. + seed * 30.)) * step(length(vL.xz), 1.2);
        gl_FragColor = vec4(fogit(c, dist), 1.);
      }`,
  });
  const bMesh = new THREE.InstancedMesh(boxG, bMat, towers.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  towers.forEach((t, i) => {
    q.setFromAxisAngle(up, t.rot);
    m4.compose(new THREE.Vector3(t.x, GROUND + t.h / 2, t.z), q, new THREE.Vector3(t.s, t.h, t.s * (0.7 + t.seed * 0.6)));
    bMesh.setMatrixAt(i, m4);
    bMesh.setColorAt(i, new THREE.Color(t.seed, t.d / 6, R()));
  });
  bMesh.frustumCulled = false;
  scene.add(bMesh);

  // ---------------------------------------------------------------- the streets: glowing traffic far below
  const streets = new THREE.Mesh(new THREE.CircleGeometry(420, 64), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: FOGGLSL + /* glsl */`
      uniform float time, lit[6]; varying vec3 vW;
      void main(){
        float a = atan(vW.x, -vW.z); if (a < 0.) a += 6.2831853; int d = int(a / 1.0471976);
        float L = lit[0]; if (d == 1) L = lit[1]; else if (d == 2) L = lit[2]; else if (d == 3) L = lit[3]; else if (d == 4) L = lit[4]; else if (d == 5) L = lit[5];
        vec2 g = abs(fract(vW.xz / 34.) - .5);
        float road = smoothstep(.06, .0, min(g.x, g.y));
        float dash = step(.5, fract((vW.x + vW.z) * .08 - time * .8));
        vec3 c = vec3(.01, .008, .02) + vec3(1., .55, .25) * road * (.35 + .4 * dash) * L;
        gl_FragColor = vec4(fogit(c, length(vW)), 1.);
      }`,
  }));
  streets.rotation.x = -Math.PI / 2; streets.position.y = GROUND;
  scene.add(streets);

  // ---------------------------------------------------------------- neon signs and two giant screens
  const SIGNS = [
    ['NOODLE.EXE', '#ff3fa4', 'ラーメン'], ['KERNEL KITTY', '#ffe066', 'BAR'], ['404 DINER', '#29e0ff', 'OPEN 24/7'], ['BYTE BAR', '#3dff9a', '◆'],
    ['LAMBDA BANK', '#a46bff', 'λ'], ['SYNTHWAVE FM', '#ff7a2e', '88.8'], ['QUBIT CAFE', '#29e0ff', '☕'], ['PING PONG', '#ff3fa4', 'ARCADE'],
    ['NEON NOODLES', '#ffb02e', '麺'], ['CACHE ME', '#3dff9a', 'HOTEL'], ['ROOT ACCESS', '#ff4f6d', 'CLUB'], ['HELLO WORLD', '#ffe066', 'MOTEL'],
  ];
  const signW = 512, signH = 160;
  const atlas = canvasTex(signW * 3, signH * 4, (x) => {
    x.clearRect(0, 0, signW * 3, signH * 4);
    SIGNS.forEach(([t, col, sub], i) => {
      const X = (i % 3) * signW, Y = Math.floor(i / 3) * signH;
      x.save(); x.translate(X, Y);
      x.strokeStyle = col; x.lineWidth = 6; x.shadowColor = col; x.shadowBlur = 18;
      x.strokeRect(14, 14, signW - 28, signH - 28);
      x.font = `italic 900 ${Math.min(86, (signW - 70) / (t.length * 0.62))}px Kanit, Impact, sans-serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.shadowBlur = 24;
      x.fillText(t, signW / 2, signH / 2 - 10);
      x.font = '600 26px Plex, monospace'; x.fillStyle = col; x.shadowBlur = 10;
      x.fillText(sub, signW / 2, signH - 34);
      x.restore();
    });
  });
  atlas.colorSpace = THREE.SRGBColorSpace;
  const signMats = DISTRICTS.map(() => new THREE.MeshBasicMaterial({ map: atlas, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(1.7, 1.7, 1.7), fog: false }));
  const signs = [];
  towers.filter((t) => t.h > 50 && t.seed > 0.55).slice(0, 90).forEach((t, k) => {
    const i = k % SIGNS.length, g = new THREE.PlaneGeometry(1, signH / signW);
    const uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, ((i % 3) + uv.getX(j)) / 3, 1 - (Math.floor(i / 3) + 1 - uv.getY(j)) / 4);
    const m = new THREE.Mesh(g, signMats[t.d]);
    const toward = Math.atan2(-t.x, -t.z), w = Math.min(t.s * 1.6, 22) * (0.9 + R() * 0.5);
    m.scale.setScalar(w);
    m.position.set(t.x + Math.sin(toward + Math.PI) * -t.s * 0.62, GROUND + t.h * (0.55 + R() * 0.38), t.z + Math.cos(toward + Math.PI) * -t.s * 0.62);
    m.rotation.y = toward;
    if (R() < 0.35) { m.rotation.z = Math.PI / 2; m.scale.setScalar(w * 0.9); }
    scene.add(m); signs.push(m);
  });
  // giant video screens on two landmark towers (front-left over Uptown, behind-right over the Data Quarter)
  const ads = [['CYBERCOLA', 'TASTE THE SIGNAL', '#ff3fa4', '#29e0ff'], ['ORBITAL', 'TICKETS TO THE MOON', '#3dff9a', '#ffe066']];
  const adTex = ads.map(() => canvasTex(512, 896, () => {}));
  const drawAd = (k, t) => redraw(adTex[k], (x, w, h) => {
    const [a, b, c1, c2] = ads[k];
    const g = x.createLinearGradient(0, 0, 0, h);
    const p = (Math.sin(t * 0.7 + k) + 1) / 2;
    g.addColorStop(0, '#0a0016'); g.addColorStop(0.5 + p * 0.3, c1 + '88'); g.addColorStop(1, '#05000c');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { x.fillStyle = (i % 2 ? c1 : c2) + '55'; x.beginPath(); x.arc(w / 2, h * 0.38, 60 + ((t * 70 + i * 50) % 450), 0, 7); x.lineWidth = 6; x.strokeStyle = x.fillStyle; x.stroke(); }
    x.save(); x.translate(w / 2, h * 0.38); x.rotate(t * 0.6); x.fillStyle = c2; x.shadowColor = c2; x.shadowBlur = 30;
    if (k) { x.beginPath(); x.arc(0, 0, 90, 0, 7); x.fill(); x.fillStyle = '#05000c'; x.beginPath(); x.arc(30, -20, 70, 0, 7); x.fill(); }
    else { x.fillRect(-55, -110, 110, 220); x.fillStyle = '#fff'; x.fillRect(-55, -40, 110, 40); }
    x.restore();
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.shadowColor = c1; x.shadowBlur = 24;
    x.font = 'italic 900 96px Kanit, Impact, sans-serif'; x.fillText(a, w / 2, h * 0.75, w - 40);
    x.font = '600 30px Plex, monospace'; x.fillStyle = c2; x.fillText(b, w / 2, h * 0.84, w - 40);
    x.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < h; y += 4) x.fillRect(0, y, w, 1.5);
  });
  const adPlaces = [[-28, 120], [150, 105]];
  const adMeshes = adPlaces.map(([deg, dist], k) => {
    const a = (deg * Math.PI) / 180, x = Math.sin(a) * dist, z = -Math.cos(a) * dist;
    const tower = new THREE.Mesh(boxG, new THREE.MeshBasicMaterial({ color: '#06040c', fog: false }));
    tower.scale.set(30, 150, 26); tower.position.set(x * 1.06, GROUND + 75, z * 1.06); tower.rotation.y = Math.atan2(-x, -z);
    scene.add(tower);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 45.5), new THREE.MeshBasicMaterial({ map: adTex[k], color: new THREE.Color(1.5, 1.5, 1.5), fog: false }));
    m.position.set(x, GROUND + 112, z); m.rotation.y = Math.atan2(-x, -z);
    scene.add(m);
    return { m, d: districtOf(x, z) };
  });

  // ---------------------------------------------------------------- flying traffic
  const CARS = 190;
  const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.28, 2.6), new THREE.MeshBasicMaterial({ fog: false }), CARS);
  const lanes = [];
  for (let i = 0; i < CARS; i++) {
    const r = 14 + Math.pow(R(), 1.3) * 190, y = -34 + R() * 52 - (r > 120 ? 10 : 0);
    const dir = R() < 0.5 ? 1 : -1, sp = (9 + R() * 16) / r;
    lanes.push({ r, y, a: R() * 7, sp: sp * dir, bob: R() * 7 });
    const c = R(), col = c < 0.45 ? new THREE.Color(2.4, 2.2, 2.0) : c < 0.75 ? new THREE.Color(2.6, 0.25, 0.35) : c < 0.9 ? new THREE.Color(0.3, 2.2, 2.6) : new THREE.Color(2.5, 0.4, 2.2);
    cars.setColorAt(i, col);
  }
  cars.frustumCulled = false;
  scene.add(cars);
  const carDummy = new THREE.Object3D();

  // ---------------------------------------------------------------- searchlights sweeping the clouds
  const beamMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; void main(){ float a = (1.-vUv.y) * smoothstep(0.,.5, 1.-abs(vUv.x-.5)*2.); gl_FragColor = vec4(vec3(.55,.6,1.) * a * .16, 1.); }`,
  });
  const beams = [[200, 170], [95, 210], [290, 190], [20, 240]].map(([deg, dist], i) => {
    const a = (deg * Math.PI) / 180;
    const g = new THREE.ConeGeometry(14, 260, 24, 1, true); g.translate(0, 130, 0);
    const m = new THREE.Mesh(g, beamMat);
    m.position.set(Math.sin(a) * dist, GROUND + 40, -Math.cos(a) * dist);
    scene.add(m);
    return { m, ph: i * 1.7, d: districtOf(m.position.x, m.position.z) };
  });

  // ---------------------------------------------------------------- police lights in failing districts
  const COPS = 60;
  const cops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshBasicMaterial({ fog: false }), COPS);
  const copSpots = Array.from({ length: COPS }, (_, i) => {
    const d = i % 6, a = ((d * 60 + 8 + R() * 44) * Math.PI) / 180, r = 30 + R() * 110;
    return { d, x: Math.sin(a) * r, z: -Math.cos(a) * r, y: GROUND + 2 + R() * 30, ph: R() * 6, blue: i % 2 };
  });
  cops.frustumCulled = false;
  scene.add(cops);

  // ---------------------------------------------------------------- rain falling outside
  const RAIN = 5000, rp = new Float32Array(RAIN * 6), rs = new Float32Array(RAIN * 2);
  for (let i = 0; i < RAIN; i++) {
    const r = GLASS + 1 + Math.pow(R(), 0.7) * 70, a = R() * 7, x = Math.sin(a) * r, z = -Math.cos(a) * r, y = -60 + R() * 110;
    rp.set([x, y, z, x - 0.15, y - 1.6, z], i * 6); rs[i * 2] = rs[i * 2 + 1] = R();
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('seed', new THREE.BufferAttribute(rs, 1));
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float time; attribute float seed; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y - time * (38. + seed * 14.) + 60., 110.) - 60.;
        vA = .2 + seed * .25; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float flash; varying float vA; void main(){ gl_FragColor = vec4(vec3(.55,.65,.9) * vA * (1. + flash * 3.), 1.); }`,
  }));
  rain.frustumCulled = false;
  scene.add(rain);

  // ---------------------------------------------------------------- the control room
  const room = new THREE.Group(); scene.add(room);
  const dark = (c, r = 0.6, m = 0.3) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  // floor: dark glass with a faint hex grid and a ring of light (the projected floor stays dark)
  const floorT = canvasTex(1024, 1024, (x, w, h) => {
    x.fillStyle = '#050509'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(80,120,255,.10)'; x.lineWidth = 2;
    for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(w / 2, h / 2, i * 26, 0, 7); x.stroke(); }
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; x.beginPath(); x.moveTo(w / 2, h / 2); x.lineTo(w / 2 + Math.cos(a) * w, h / 2 + Math.sin(a) * h); x.stroke(); }
    const g = x.createRadialGradient(w / 2, h / 2, w * 0.38, w / 2, h / 2, w * 0.5);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(255,60,170,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(GLASS, 72), new THREE.MeshBasicMaterial({ map: floorT, color: '#9aa0c0' }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = F; room.add(floor);
  // the glass: rain running down it and a faint reflection of the room
  const glassMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.BackSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform float time, flash; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      void main(){
        vec2 p = vec2(vUv.x * 220., vUv.y * 22.);
        float a = 0.;
        // static droplets
        vec2 c = floor(p * vec2(1., 2.)), f = fract(p * vec2(1., 2.)) - .5;
        float r = h(c); a += smoothstep(.12, .0, length(f * vec2(1., 1.6)) - r * .1) * step(.6, r) * .5;
        // runs sliding down
        float col = floor(vUv.x * 520.), s = h(vec2(col, 3.));
        float y = fract(vUv.y * (1.2 + s) + time * (.06 + s * .12) + s * 9.);
        float run = smoothstep(.05, .0, abs(fract(vUv.x * 520.) - .5) - .12) * smoothstep(.0, .5, y) * step(.82, s) * (1. - y);
        a += run * .55;
        gl_FragColor = vec4(vec3(.62, .72, 1.) * (a + .035) + vec3(.8,.85,1.) * flash * .08, a * .55 + .05);
      }`,
  });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(GLASS, GLASS, 4.8, 96, 1, true), glassMat);
  glass.position.y = F + 2.4; room.add(glass);
  // frame: mullions, a low sill and the roof ring
  const frameM = dark('#0b0c14', 0.45, 0.8);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + Math.PI / 20;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 4.8, 0.14), frameM);
    m.position.set(Math.sin(a) * (GLASS - 0.02), F + 2.4, -Math.cos(a) * (GLASS - 0.02)); m.rotation.y = -a; room.add(m);
  }
  const sill = new THREE.Mesh(new THREE.CylinderGeometry(GLASS + 0.02, GLASS + 0.02, 0.55, 96, 1, true), dark('#0a0b12', 0.5, 0.7));
  sill.material.side = THREE.DoubleSide; sill.position.y = F + 0.27; room.add(sill);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(GLASS + 0.02, GLASS + 0.02, 0.6, 96, 1, true), frameM);
  roof.material.side = THREE.DoubleSide; roof.position.y = F + 4.5; room.add(roof);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(GLASS, 72), dark('#07070c', 0.8, 0.2));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = F + 4.8; room.add(ceil);
  // light strips: one round the sill, one round the ceiling
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.5, 1.7), fog: false });
  const strip = (r, y, t = 0.025) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 160), stripMat); m.rotation.x = Math.PI / 2; m.position.y = y; room.add(m); return m; };
  strip(GLASS - 0.06, F + 0.56); strip(GLASS - 0.1, F + 4.2, 0.03); strip(2.2, F + 4.75, 0.04);
  // a ring of low consoles (decoration below the window line)
  const consoleM = dark('#0d0f1a', 0.35, 0.7);
  for (let i = 0; i < 12; i++) {
    if (i === 0 || i === 6) continue; // gaps at the front and back
    const a = (i / 12) * Math.PI * 2, r = GLASS - 0.75;
    const g = new THREE.Group(); g.position.set(Math.sin(a) * r, F, -Math.cos(a) * r); g.rotation.y = -a; room.add(g);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.7), consoleM); desk.position.y = 0.25; g.add(desk);
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 0.78), dark('#141826', 0.25, 0.8)); top.position.set(0, 0.51, 0); top.rotation.x = -0.2; g.add(top);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(...[[0.2, 2, 2.6], [2.6, 0.3, 1.6], [2.4, 1.6, 0.2]][i % 3]) }));
    glow.position.set(0, 0.49, -0.4); g.add(glow);
    // tiny keyboard lights
    for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.6 + (k % 3) * 0.4, 1.4) })); b.position.set(-0.75 + k * 0.3, 0.535, 0.1); b.rotation.x = -0.2; g.add(b); }
  }
  scene.add(new THREE.AmbientLight('#6a5aa0', 0.55));
  const pl = new THREE.PointLight('#ff4fb8', 18, 9, 1.6); pl.position.set(0, F + 3.9, 0); room.add(pl);
  const pl2 = new THREE.PointLight('#29c8ff', 3, 9, 1.6); pl2.position.set(0, F + 1.2, 0); room.add(pl2);

  // ---------------------------------------------------------------- holograms: canvas screens floating inside the glass
  const holos = {};
  function holo(id, deg, elev, wM, hM, pxW, pxH, col = '#29e0ff', dist = 4.1) {
    const tex = canvasTex(pxW, pxH, () => {});
    tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group();
    const a = (deg * Math.PI) / 180, e = (elev * Math.PI) / 180;
    g.position.set(Math.sin(a) * dist * Math.cos(e), Math.sin(e) * dist, -Math.cos(a) * dist * Math.cos(e));
    g.lookAt(0, g.position.y * 0.6, 0);
    // normal blending over a dark glass backing (drawn into the canvas), so text stays readable against the bright city;
    // colour kept under the bloom threshold so the QR code stays scannable
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, color: new THREE.Color(0.97, 0.97, 0.97) }));
    plane.renderOrder = 5;
    g.add(plane);
    // glowing brackets at the corners and a projector beam from the console below
    const c = new THREE.Color(col).multiplyScalar(2.2), lm = new THREE.LineBasicMaterial({ color: c });
    const L = Math.min(wM, hM) * 0.16, hw = wM / 2 + 0.03, hh = hM / 2 + 0.03;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sx * hw, sy * (hh - L), 0), new THREE.Vector3(sx * hw, sy * hh, 0), new THREE.Vector3(sx * (hw - L), sy * hh, 0)]);
      g.add(new THREE.Line(geo, lm));
    }
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(wM * 0.9, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { col: { value: new THREE.Color(col) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `uniform vec3 col; varying vec2 vUv; void main(){ float a = pow(1.-vUv.y, 2.) * smoothstep(0.,.25, .5-abs(vUv.x-.5)); gl_FragColor = vec4(col * a * .18, 1.); }`,
    }));
    const drop = g.position.y - F - 0.9;
    beam.scale.y = Math.max(0.2, drop - hM / 2); beam.position.y = -hM / 2 - beam.scale.y / 2; g.add(beam);
    room.add(g);
    holos[id] = { tex, g, plane, lm, w: pxW, h: pxH, deg };
    return holos[id];
  }

  // ---------------------------------------------------------------- update
  let flashT = 0, nextBolt = 6;
  function update(dt, t) {
    U.time.value = t;
    for (let i = 0; i < 6; i++) lit[i] += (health[i] - lit[i]) * Math.min(1, dt * 1.6);
    // traffic: lanes circle the room; cars in dark districts slow right down
    for (let i = 0; i < CARS; i++) {
      const l = lanes[i];
      const d = districtOf(Math.sin(l.a), -Math.cos(l.a));
      l.a += l.sp * dt * (0.25 + lit[d] * 0.75);
      const x = Math.sin(l.a) * l.r, z = -Math.cos(l.a) * l.r;
      carDummy.position.set(x, l.y + Math.sin(t * 0.6 + l.bob) * 0.8, z);
      carDummy.rotation.set(0, -l.a + (l.sp > 0 ? 0 : Math.PI), 0);
      carDummy.updateMatrix(); cars.setMatrixAt(i, carDummy.matrix);
    }
    cars.instanceMatrix.needsUpdate = true;
    // police lights where a district is failing
    copSpots.forEach((c, i) => {
      const on = lit[c.d] < 0.6 && Math.sin(t * 9 + c.ph) > 0;
      carDummy.position.set(c.x, c.y, c.z); carDummy.rotation.set(0, 0, 0);
      carDummy.scale.setScalar(on ? 1 : 0.0001); carDummy.updateMatrix(); cops.setMatrixAt(i, carDummy.matrix);
      cops.setColorAt(i, c.blue ? new THREE.Color(0.2, 0.6, 3.5) : new THREE.Color(3.5, 0.15, 0.2));
    });
    carDummy.scale.setScalar(1);
    cops.instanceMatrix.needsUpdate = true; cops.instanceColor.needsUpdate = true;
    // neon: flickers as a district fails, out when it's dark
    signMats.forEach((m, d) => {
      const L = lit[d], fl = L < 0.85 && Math.sin(t * 37 + d * 11) * Math.sin(t * 13 + d) > 0.2 - (1 - L) ? 0.15 : 1;
      m.color.setScalar(1.7 * (L < 0.25 ? 0.02 : L) * fl);
    });
    beams.forEach((b) => { b.m.rotation.z = Math.sin(t * 0.25 + b.ph) * 0.45; b.m.rotation.x = Math.cos(t * 0.19 + b.ph) * 0.3; b.m.visible = lit[b.d] > 0.35; });
    adMeshes.forEach((a, k) => { a.m.material.color.setScalar(1.5 * Math.max(0.03, lit[a.d])); if (Math.floor(t * 12) % 2 === k % 2) drawAd(k, t); });
    // lightning now and then
    nextBolt -= dt;
    if (nextBolt < 0) { flashT = 0.35; nextBolt = 14 + Math.random() * 22; updaters.forEach((f) => f('bolt')); }
    flashT = Math.max(0, flashT - dt);
    U.flash.value = flashT > 0 ? (Math.sin(flashT * 60) > 0 ? flashT * 2.2 : 0) : 0;
    stripMat.color.setRGB(2.4 * (0.75 + 0.25 * Math.sin(t * 0.8)), 0.5, 1.7);
  }

  drawAd(0, 0); drawAd(1, 0);
  return {
    DISTRICTS, holo, holos, update, F,
    setHealth(d, v) { health[d] = Math.max(0.04, Math.min(1, v)); },
    health: (d) => health[d],
    lit: (d) => lit[d],
    onEvent(f) { updaters.push(f); },
    stripMat,
    districtAz: (d) => d * 60 + 30,
  };
}
