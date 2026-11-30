import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { buildRoom, F } from './room.js';
import { createUI, CW, CH } from './ui.js';
import { createApps, createGame, SONG, NOTE_HZ } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI, hdr } from './util.js';
import * as A from './art.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [1172, 3]; // in the title bar, where this menu has room

const q = new URLSearchParams(location.search);
const E = createEngine({ bloom: 0.75, bloomRadius: 0.5, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const room = buildRoom(E.world, E.renderer);
const ui = createUI(E.rig);
const desk = setupDesktop(E, ui, { meshes: () => [] });
const azOf = (v) => (Math.atan2(v.x, -v.z) * 180) / Math.PI;
const dirOfAz = (az, y = 0) => { const r = (az * Math.PI) / 180; return new THREE.Vector3(Math.sin(r), y, -Math.cos(r)).normalize(); };
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur) => showSubtitle(who, text, az, dur),
});
const G = createGame(parseFloat(q.get('time')) || 15);
const showCursor = q.get('cursor') === '1';
const shadows = q.get('shadows') !== '0';

// ---------------------------------------------------------------- where things are (for sound and panels)
const centre = (m) => new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);
const places = {};
for (const h of room.hit) places[h.userData.id] = azOf(centre(h));
places.fire = 0; places.window = 90;
sfx.setPlaces(places);

let paused = false, audioStatus = null;
const host = {
  restart() { location.reload(); },
  togglePause() { paused = !paused; sfx.click(); },
  isPaused: () => paused,
  toggleMute() { sfx.toggleMute(); },
  isMuted: () => sfx.muted,
  azOf: (id) => places[id],
  wrongTune() { sfx.shriek(places.piano); sfx.speak('e_wrong', { style: 'ghost', az: places.piano }); flash = 0.8; },
  summon() { if (ghost.state === 'hidden' && G.notes.length < 4) ghost.next = 0; ui.close(); },
  audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => { showMarker(k * 45); sfx.directionPing(k * 45); }, k * 1100); setTimeout(() => showMarker(null), 8 * 1100); },
  directionPing() { showMarker(0); sfx.directionPing(0); setTimeout(() => showMarker(null), 1200); },
};
const apps = createApps(G, sfx, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }
const OBJECTS = {
  diary: ["Eleanor's diary", () => apps.diary],
  piano: ['The piano', () => apps.piano],
  crystal: ['Crystal ball (hints)', () => apps.crystal],
  portrait: ['Portrait', () => apps.portrait],
  lord: ['Portrait', () => apps.lord],
  cabinet: ['Cabinet of curiosities', () => apps.cabinet],
  window: ['Window', () => apps.window],
  doors: ['Doors', () => apps.doors],
  books: ['Bookshelves', () => apps.books],
  mirror: ['Mirror', () => apps.mirror],
  clock: ['Grandfather clock', () => apps.menu],
};
const labelOf = (id) => (id.startsWith('glint:') ? 'Something glinting' : OBJECTS[id][0]);

// ---------------------------------------------------------------- the torch
const torch = new THREE.SpotLight(0xffefd2, 0, 0, 0.3, 0.6, 2);
torch.castShadow = shadows;
torch.shadow.mapSize.set(1024, 1024); torch.shadow.camera.near = 0.1; torch.shadow.camera.far = 12; torch.shadow.bias = -0.0008;
E.world.add(torch); E.world.add(torch.target);
const TORCH_ON = 22;
const torchDir = new THREE.Vector3(0, -0.05, -1).normalize(), aimDir = torchDir.clone();
let torchOn = false, torchDead = 0, torchFlicker = 0;
// dust motes that only show inside the beam
const NM = 1400, mp = new Float32Array(NM * 3);
for (let i = 0; i < NM; i++) { const r = 0.4 + Math.random() * 3.0, a = Math.random() * Math.PI * 2; mp[i * 3] = Math.cos(a) * r; mp[i * 3 + 1] = -1.3 + Math.random() * 2.4; mp[i * 3 + 2] = Math.sin(a) * r; }
const moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
const moteMat = new THREE.ShaderMaterial({
  uniforms: { tPos: { value: new THREE.Vector3() }, tDir: { value: new THREE.Vector3() }, uOn: { value: 0 }, uTime: { value: 0 }, uPix: { value: CFG.cube / 1536 } },
  vertexShader: `uniform vec3 tPos; uniform vec3 tDir; uniform float uTime; uniform float uPix; varying float vB;
    void main(){ vec3 p = position + vec3(sin(uTime*0.21+position.y*3.)*0.06, sin(uTime*0.13+position.x*2.)*0.05, cos(uTime*0.17+position.z*2.5)*0.06);
      vec3 d = p - tPos; float dist = length(d); float c = dot(d/dist, tDir);
      vB = smoothstep(0.955, 0.988, c) * smoothstep(4.2, 0.6, dist);
      vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = max(1.5, 7.0*uPix/max(0.4,-mv.z)); }`,
  fragmentShader: `uniform float uOn; varying float vB; void main(){ vec2 q = gl_PointCoord-0.5; float a = smoothstep(0.5,0.05,length(q)); gl_FragColor = vec4(vec3(1.0,0.93,0.8)*0.9, a*vB*uOn*0.8); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const motes = new THREE.Points(moteGeo, moteMat); motes.frustumCulled = false; E.world.add(motes);
const UP = new THREE.Vector3(0, 1, 0);
function torchUpdate(dt, t) {
  torchDir.lerp(aimDir, Math.min(1, dt * 14)).normalize();
  const right = new THREE.Vector3().crossVectors(torchDir, UP).normalize();
  torch.position.copy(right.multiplyScalar(0.22)).add(new THREE.Vector3(0, -0.32, 0)).addScaledVector(torchDir, -0.1);
  torch.target.position.copy(torchDir).multiplyScalar(3.1); // converge on what you're pointing at
  torchDead = Math.max(0, torchDead - dt); torchFlicker = Math.max(0, torchFlicker - dt);
  let k = torchOn && torchDead <= 0 ? 1 : 0;
  if (k && torchFlicker > 0) k = Math.random() < 0.35 ? 0.15 : 0.8 + Math.random() * 0.2;
  if (k && G.left < 60 && G.started && !G.over && Math.random() < 0.02) k = 0.2;
  torch.intensity = TORCH_ON * k;
  moteMat.uniforms.tPos.value.copy(torch.position); moteMat.uniforms.tDir.value.copy(torchDir); moteMat.uniforms.uOn.value = k; moteMat.uniforms.uTime.value = t;
}

// ---------------------------------------------------------------- Eleanor
const ghostTex = canvasTex(512, 1024, A.drawGhost);
const ghostMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: ghostTex }, uOp: { value: 0 }, uGlow: { value: 0 }, uTime: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: `varying vec2 vUv; uniform float uTime; void main(){ vUv = uv; vec3 p = position; p.x += sin(uTime*2.0+position.y*3.0)*0.05*(1.0-uv.y); gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
  fragmentShader: `uniform sampler2D map; uniform float uOp; uniform float uGlow; uniform float uTime; uniform vec3 uCol; varying vec2 vUv;
    void main(){ vec2 uv = vUv + vec2(sin(uTime*3.0+vUv.y*20.0)*0.005, 0.); vec4 c = texture2D(map, uv); float fl = 0.88 + 0.12*sin(uTime*23.0)*sin(uTime*7.0);
      gl_FragColor = vec4(c.rgb*uCol*(0.55 + uGlow*2.6), c.a*uOp*(0.35 + 0.65*uGlow)*fl); }`,
  transparent: true, depthWrite: false,
});
const ghostMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.9), ghostMat); ghostMesh.visible = false; ghostMesh.renderOrder = 5; E.world.add(ghostMesh);
const SPOTS = [25, 68, 112, 150, 205, 248, 292, 335];
const LINES = ['e_who', 'e_look', 'e_song', 'e_dark', 'e_here'];
const ghost = { state: 'hidden', next: 20, t: 0, az: 0, hold: 0, pos: new THREE.Vector3(), lastSpot: -1, line: 0 };
function appear() {
  // somewhere away from where the torch is pointing, so people have to turn
  const cur = azOf(torchDir);
  const opts = SPOTS.filter((a, i) => i !== ghost.lastSpot && Math.abs(((a - cur + 540) % 360) - 180) > 80);
  const az = opts[Math.floor(Math.random() * opts.length)] ?? SPOTS[0];
  ghost.lastSpot = SPOTS.indexOf(az); ghost.az = az; ghost.state = 'appearing'; ghost.t = 0; ghost.hold = 0;
  const r = 2.7 + Math.random() * 0.3;
  ghost.pos.copy(dirOfAz(az)).multiplyScalar(r).setY(-0.55);
  ghostMesh.position.copy(ghost.pos); ghostMesh.lookAt(0, -0.55, 0); ghostMesh.visible = true;
  ghostMat.uniforms.uCol.value.setRGB(1, 1, 1);
  sfx.singNote(NOTE_HZ[SONG[G.notes.length]] / 2 * 2, az);
  sfx.speak(LINES[ghost.line++ % LINES.length], { style: 'ghost', az });
  torchFlicker = 1.2;
}
const wallNotes = [];
function caught() {
  const note = SONG[G.notes.length];
  G.notes.push(note); G.catches++;
  sfx.stopSing(); sfx.speak('e_caught', { style: 'ghost', az: ghost.az }); sfx.bell(NOTE_HZ[note] * 2, ghost.az, 0, 0.12);
  ghost.state = 'leaving'; ghost.t = 0;
  // she leaves the note written on the wall
  const nt = canvasTex(400, 400, (x, w, h) => A.drawNote(x, w, h, ['I', 'II', 'III', 'IV'][G.notes.length - 1], note));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), new THREE.MeshBasicMaterial({ map: nt, transparent: true, opacity: 0, depthWrite: false, color: new THREE.Color(1.5, 1.7, 2.0) }));
  m.position.copy(dirOfAz(ghost.az, 0.05)).multiplyScalar(3.0); m.lookAt(0, 0, 0); E.world.add(m); wallNotes.push(m);
  showSubtitle('', `Note ${['I', 'II', 'III', 'IV'][G.notes.length - 1]}: ${note}`, ghost.az, 3);
  if (G.notes.length === 4) setTimeout(() => { if (!G.over) showSubtitle('', 'That\'s all four notes. Now play them on the piano.', places.piano, 4); }, 3500);
}
function missed() {
  G.misses++; ghost.state = 'leaving'; ghost.t = 0;
  sfx.stopSing(true); sfx.whoosh(ghost.az, Math.random() < 0.5 ? 1 : -1); sfx.shriek(ghost.az);
  setTimeout(() => sfx.speak('e_missed', { style: 'ghost', az: (ghost.az + 180) % 360 }), 1300);
  torchDead = 1.6; flash = 1; G.penalty(15);
}
function ghostUpdate(dt, t) {
  ghostMat.uniforms.uTime.value = t;
  const live = G.started && !G.over && !paused;
  if (ghost.state === 'hidden') {
    if (!live || G.notes.length >= 4) return;
    ghost.next -= dt;
    if (ghost.next <= 0) appear();
    return;
  }
  ghost.t += dt;
  const lit = torch.intensity > 1 && torchDir.angleTo(ghost.pos.clone().normalize()) < 0.17;
  ghostMat.uniforms.uGlow.value += ((lit ? 1 : 0) - ghostMat.uniforms.uGlow.value) * Math.min(1, dt * 8);
  if (ghost.state === 'appearing') {
    ghostMat.uniforms.uOp.value = Math.min(1, ghost.t / 1.2);
    ghostMesh.position.y = ghost.pos.y + Math.sin(t * 1.3) * 0.06;
    if (live) {
      ghost.hold = lit ? ghost.hold + dt : Math.max(0, ghost.hold - dt * 0.5);
      if (ghost.hold > 1.0) caught();
      else if (ghost.t > (G.left < 300 ? 8 : 10)) missed();
    }
  } else if (ghost.state === 'leaving') {
    ghostMat.uniforms.uOp.value = Math.max(0, 1 - ghost.t / 1.2);
    ghostMesh.position.y += dt * 0.6;
    if (ghost.t > 1.3) { ghost.state = 'hidden'; ghostMesh.visible = false; ghost.next = (G.left < 300 ? 9 : 14) + Math.random() * 10; }
  }
}

// ---------------------------------------------------------------- picking and pointer events
const ray = new THREE.Raycaster(), O = new THREE.Vector3();
function pick(dir) {
  if (!dir) return null;
  ray.set(O, dir.clone().normalize());
  const hits = ray.intersectObjects(room.hit, false);
  if (!hits.length) return null;
  // a sparkling item wins over the furniture it sits on or in front of
  const gl = hits.find((h) => h.object.userData.id.startsWith('glint:') && h.distance < hits[0].distance + 0.8);
  return (gl || hits[0]).object;
}
const canUse = (id) => (G.started && !G.over) || id === 'clock';
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (dir) aimDir.copy(dir).normalize();
  if (ui.app) { ui.move(dir); ui.pointer(showCursor ? dir : null, null); return; }
  if (dir && ghost.state === 'appearing' && dir.angleTo(ghost.pos.clone().normalize()) < 0.25) { ui.pointer(dir, 'Hold the light on her!'); return; }
  const obj = pick(dir), id = obj && canUse(obj.userData.id) ? obj.userData.id : null;
  ui.pointer(showCursor || id ? dir : null, id ? labelOf(id) : null);
}
function findGlint(id) {
  const gl = room.glints.find((g) => 'glint:' + g.id === id);
  if (!gl || gl.found) return;
  gl.found = true;
  const az = azOf(gl.pos);
  if (gl.id === 'key') { G.key = true; sfx.jingle(az); sfx.sparkle(az); }
  else sfx.sparkle(az);
  showSubtitle('', gl.text, az, 3.5);
  room.hit.splice(room.hit.findIndex((h) => h.userData.id === id), 1);
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  const obj = pick(dir);
  if (!obj || !canUse(obj.userData.id)) return;
  const id = obj.userData.id;
  if (id.startsWith('glint:')) { findGlint(id); return; }
  sfx.setFocus(places[id]); sfx.foley(id, places[id]);
  if (id === 'diary' && !G.diary) { G.diary = true; if (ghost.state === 'hidden') ghost.next = Math.min(ghost.next, 10); }
  ui.open(OBJECTS[id][1](), centre(obj));
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY); downAt = null; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { // optional, for laptop testing only
  if (e.key === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); }
  if (e.key === 'F2' && !DESKTOP) { q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); e.preventDefault(); }
  if (e.key === 'F3' && PREVIEW) { E.pView.outside = !E.pView.outside; e.preventDefault(); }
});

// ---------------------------------------------------------------- game events and the timeline
let flash = 0;
const fired = {};
G.on('start', () => {
  ui.close(); torchOn = true; sfx.torchClick(); sfx.startMusic();
  [659.25, 523.25, 587.33, 392.0].forEach((f, i) => sfx.bell(f, places.clock, 0.6 + i * 0.9, 0.16)); // the quarter chime
  setTimeout(() => sfx.speak('keeper', { style: 'keeper', az: places.doors }), 4500);
});
G.on('penalty', () => { flash = Math.max(flash, 0.6); });
G.on('win', () => {
  sfx.endGame(true); sfx.stopVoice(); sfx.fireRoar(); sfx.rainStop(); room.setMood('won');
  torchOn = false; ghost.state = 'finale'; ghost.t = 0;
  // she appears by the piano, warm and still, while her song plays
  ghost.pos.copy(dirOfAz(places.piano)).multiplyScalar(2.4).setY(-0.45);
  ghostMesh.position.copy(ghost.pos); ghostMesh.lookAt(0, -0.45, 0); ghostMesh.visible = true;
  ghostMat.uniforms.uCol.value.setRGB(1.4, 1.15, 0.8); ghostMat.uniforms.uGlow.value = 1;
  const tune = [['D', 0], ['F', 0.5], ['A', 1], ['E', 1.5], ['D', 2.5], ['F', 3], ['A', 3.5], ["C'", 4], ['A', 4.75], ['G', 5.25], ['E', 5.75], ['D', 6.5]];
  tune.forEach(([n, d]) => sfx.piano(NOTE_HZ[n], places.piano, 0.6 + d));
  [146.83, 220, 293.66].forEach((f) => sfx.piano(f, places.piano, 7.1));
  setTimeout(() => sfx.speak('e_win', { style: 'ghost', az: places.piano }), 8200);
  setTimeout(() => ui.open(apps.win, dirAt(-40)), 11000);
});
G.on('lose', () => {
  sfx.endGame(false); sfx.stopVoice(); room.setMood('lost'); ghost.state = 'hidden'; ghostMesh.visible = false;
  for (let i = 0; i < 12; i++) sfx.bell(130.81, places.clock, i * 1.7, 0.32);
  setTimeout(() => { sfx.speak('e_lose', { style: 'ghost', az: (azOf(torchDir) + 180) % 360 }); sfx.fireDie(); }, 6000);
  setTimeout(() => { torchOn = false; sfx.torchClick(); }, 12 * 1700);
  setTimeout(() => ui.open(apps.lose, dirAt(0)), 6500);
});
let nextBolt = 12, mirrorLook = 0, mirrorCool = 0;
function storyUpdate(dt) {
  if (!G.started || G.over || paused) return;
  nextBolt -= dt;
  if (nextBolt <= 0) { nextBolt = 22 + Math.random() * 28; room.lightning(); sfx.thunder(1 + Math.random() * 3, places.window); }
  const once = (k, cond, fn) => { if (!fired[k] && cond) { fired[k] = true; fn(); } };
  once('rattle', G.elapsed > 200, () => sfx.foley('doors', places.doors));
  once('late', G.left <= 60, () => sfx.speak('e_late', { style: 'ghost', az: (azOf(torchDir) + 180) % 360 }));
  // shine on the mirror for a moment and something whispers behind you
  mirrorCool -= dt;
  mirrorLook = torchDir.angleTo(dirOfAz(places.mirror)) < 0.2 ? mirrorLook + dt : 0;
  if (mirrorLook > 1.2 && mirrorCool <= 0 && ghost.state === 'hidden') { mirrorCool = 45; room.mirrorScare(); sfx.speak('e_here', { style: 'ghost', az: (places.mirror + 180) % 360 }); }
}

// ---------------------------------------------------------------- subtitles and the direction-test marker
const subT = canvasTex(1800, 220);
const subMat = new THREE.MeshBasicMaterial({ map: subT, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
const subs = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6 * 220 / 1800), subMat); m.renderOrder = 950; m.visible = false; E.world.add(m); return m; });
let subQueue = [], subUntil = 0;
function placeAt(m, az, dist, y) { const r = (az * Math.PI) / 180; m.position.set(Math.sin(r) * dist, y, -Math.cos(r) * dist); m.lookAt(0, y, 0); }
function drawSub(who, line) {
  redraw(subT, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    rr(x, 0, 0, w, h, 26, 'rgba(8,10,14,0.82)');
    if (who) fitT(x, who, w / 2, 44, w - 80, 34, '#ffc040', 700, 'center');
    const n = wrap(x, line, 0, 0, w - 120, 46, 54, null, 600);
    wrap(x, line, w / 2, (who ? 120 : 110) - (n - 1) * 27 + 12, w - 120, 46, 54, '#ffffff', 600, UI, 'center');
  });
}
function showSubtitle(who, text, az, dur) {
  if (who === null) { subQueue = []; subUntil = 0; return; }
  const parts = text.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  for (const p of parts) { const last = chunks[chunks.length - 1]; if (last && (last + ' ' + p).length < 90) chunks[chunks.length - 1] = last + ' ' + p; else chunks.push(p); }
  const total = chunks.reduce((a, c) => a + c.length, 0), now = performance.now();
  let t = now;
  subQueue = chunks.map((c) => { const d = (c.length / total) * dur * 1000; const e = { who, line: c, from: t, to: t + d }; t += d; return e; });
  subUntil = t + 600;
  const az0 = az == null ? null : az;
  subs.forEach((m, i) => { m.visible = az0 == null || i === 0; placeAt(m, az0 == null ? i * 180 : az0, 2.5, 0.8); });
}
let subShown = null;
function subUpdate(dt) {
  const now = performance.now(), cur = subQueue.find((e) => now >= e.from && now < e.to) || (now < subUntil ? subQueue[subQueue.length - 1] : null);
  if (cur && cur !== subShown) { subShown = cur; drawSub(cur.who, cur.line); }
  const target = cur ? 1 : 0;
  subMat.opacity += (target - subMat.opacity) * Math.min(1, dt * 6);
  if (!cur && subMat.opacity < 0.02) { subShown = null; subs.forEach((m) => { if (m.visible && subMat.opacity < 0.02) m.visible = subUntil > now; }); }
}
const marker = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.4), depthTest: false }));
marker.renderOrder = 960; marker.visible = false; E.world.add(marker);
function showMarker(az) { if (az == null) { marker.visible = false; return; } marker.visible = true; placeAt(marker, az, 2.6, 0.1); }

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now(), t = 0, clockT = 0;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (!paused) G.tick(dt);
  clockT += dt; if (clockT > 2 && G.started) { clockT = 0; room.setClock(Math.max(0, G.left / 60)); }
  flash = Math.max(0, flash - dt * 2.5);
  E.projMat.uniforms.fade.value = 1 - flash * 0.35;
  torchUpdate(dt, t);
  ghostUpdate(dt, t);
  if (ghost.state === 'finale') { ghost.t += dt; ghostMat.uniforms.uOp.value = ghost.t < 9 ? Math.min(1, ghost.t) : Math.max(0, 1 - (ghost.t - 9) / 3); ghostMesh.position.y += ghost.t > 9 ? dt * 0.4 : 0; ghostMat.uniforms.uTime.value = t; }
  wallNotes.forEach((m) => { m.material.opacity = Math.min(0.9, m.material.opacity + dt * 0.6); });
  storyUpdate(dt);
  sfx.update({ left: G.left, total: G.total, elapsed: G.elapsed, over: G.over });
  subUpdate(dt);
  room.update(dt, t, torchDir);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${G.started ? (G.over ? (G.won ? 'at peace' : 'midnight') : `${Math.floor(Math.ceil(G.left) / 60)}:${String(Math.ceil(G.left) % 60).padStart(2, '0')} to midnight`) : 'not started'}${paused ? ' · paused' : ''} · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  if (shadows) E.renderer.shadowMap.needsUpdate = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__tl = {
  E, G, ui, apps, room, host, sfx, places, ghost, fired, torchDir, aimDir,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOf(id) { const m = room.hit.find((h) => h.userData.id === id); return m ? E.dirToClient(centre(m)) : null; },
  clientOfGhost() { return E.dirToClient(ghost.pos.clone()); },
  regionIds() { return ui.regions.map((r) => r.id); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
  panelClient(px, py) {
    const p = E.rig.children.find((c) => c.renderOrder === 901);
    const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld);
    return E.dirToClient(v);
  },
};
void F; void hdr; void redraw; void fitT; void wrap; void rr; void UI;

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
const __ANS = { diary: 'On the writing desk to the left.', ghost: 'Hold the beam on her for about a second. "Summon her" makes her appear straight away.', key: 'On the bookshelves behind you on the left, shelf at about eye level, left of centre. It glints in the torch beam.', song: 'D, F, A, E (she gives them in this order, one per catch).' };
connectRemote(E, { id: 'torch', title: 'Torchlight', chime: () => sfx.click(),
  state() {
    const H = globalThis.__REMOTE_HINTS || [], done = { diary: G.diary, ghost: G.notes.length >= 4, key: G.key, song: G.won };
    return { phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing', timer: { left: G.left, total: G.total },
      caps: { pause: true, time: true, restart: true }, steps: H.map(([id, name, hs]) => ({ name: id === 'ghost' ? `${name} (${G.notes.length} of 4)` : name, done: !!done[id], hints: hs, answer: __ANS[id] })),
      info: [['Notes caught', G.notes.length ? G.notes.join(' ') : 'none'], ['Times she got away', String(G.misses)], ['Wrong tunes', String(G.wrongTunes)]],
      actions: G.started ? [{ id: 'summon', label: 'Summon her now' }] : [{ id: 'start', label: 'Start the game' }] };
  },
  cmd(m) { if (m.cmd === 'pause') paused = !!m.on; else if (m.cmd === 'time') G.left = Math.max(5, G.left + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action' && m.id === 'start') { sfx.unlock(); G.start(); } else if (m.cmd === 'action' && m.id === 'summon') host.summon(); },
});
