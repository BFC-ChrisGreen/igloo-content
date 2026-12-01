// Lockdown: Head Office. The Lockdown escape room spread over a whole office floor that the
// players walk round: click a sign, the floor or anything far away to walk there, use the
// movement pad on the Surface (Igloo Remote), or W/A/S/D in the desktop version.
import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { buildBuilding, ROOMS, DOORWAYS, roomAt, F, WT, DH } from './building.js';
import { createNav } from './nav.js';
import { createUI, faceEye, CW, CH } from './ui.js';
import { createApps, createGame } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { redraw, canvasTex, fitT, wrap, rr, T, hdr } from './util.js';
import * as A from './art.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [1172, 3]; // in the title bar, where this menu has room

const q = new URLSearchParams(location.search);
const E = createEngine({ bloom: 0.55, bloomRadius: 0.4, bloomThreshold: 1.0 });
const B = buildBuilding(E.world, E.renderer);
const nav = createNav(B.colliders, ROOMS);
const ui = createUI(E.rig);
const rig = E.rig;
const BASE_YAW = CFG.yaw;
const START = [0, 4.7];
// eye height: the building is laid out for an eye 1.6 m above the floor; the rig sits EYE_Y lower,
// so players see the office from about 1.45 m (more like standing in it than looking down on it)
const EYE_Y = -0.15;
rig.position.set(START[0], EYE_Y, START[1]);
if (DESKTOP) { const open0 = ui.open.bind(ui); ui.open = (app, dir) => { if (dir) E.lookToward(new THREE.Vector3(dir.x, 0, dir.z)); return open0(app, dir); }; }
const azOf = (v) => (Math.atan2(v.x, -v.z) * 180) / Math.PI;
const deg = (r) => (r * 180) / Math.PI;
// the way the group is facing: in the Igloo the front of the room, on a PC the camera
const heading = () => (DESKTOP ? E.pView.yaw : PREVIEW ? CFG.yaw - E.pView.yaw : CFG.yaw);
const frontDir = () => { const h = heading(); return new THREE.Vector3(Math.sin(h), 0, -Math.cos(h)); };
const sfx = createAudio({
  listener: () => (DESKTOP ? deg(E.pView.yaw) : PREVIEW ? deg(-E.pView.yaw + CFG.yaw) : deg(CFG.yaw)),
  subtitle: (who, text, az, dur) => showSubtitle(who, text, az, dur),
});
const G = createGame(parseFloat(q.get('time')) || 20);
const showCursor = q.get('cursor') !== '0' && !DESKTOP;
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;

let paused = false;
const host = {
  restart() { location.reload(); },
  togglePause() { paused = !paused; sfx.click(); },
  isPaused: () => paused,
  toggleMute() { sfx.toggleMute(); },
  isMuted: () => sfx.muted,
  messages: () => messages,
  playMsg(id) { sfx.stopVoice(); sfx.speak(id, { style: 'phone', az: places.phone }); },
  stopMsg() { sfx.stopVoice(); },
  audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; ui.redraw && ui.redraw(); }); },
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => { showMarker(k * 45); sfx.directionPing(k * 45 + deg(heading())); }, k * 1100); setTimeout(() => showMarker(null), 8 * 1100); },
  directionPing() { showMarker(0); sfx.directionPing(deg(heading())); setTimeout(() => showMarker(null), 1200); },
};
let messages = ['alex1'], audioStatus = null;
const apps = createApps(G, sfx, B, host);
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui2, w, h) { d0.call(this, x, ui2, w, h); homeButton(x, ui2, HOME_AT[0], HOME_AT[1]); }; }

// ---------------------------------------------------------------- things to use, and where to stand to use them
const OBJECTS = {
  alexPC: ["Alex's computer", () => apps.inbox, [-6.3, -1.9]],
  phone: ['Desk phone (voicemail and hints)', () => apps.phone, [-6.3, -1.6]],
  wheel: ['Cipher wheel', () => apps.wheel, [-6.3, -2.2]],
  samPC: ["Sam's computer", () => apps.lock, [-6.3, -5.3]],
  photo: ['Photo frame', () => apps.photo, [-6.3, -5.0]],
  cert: ['Certificate', () => apps.cert, [-6.3, -5.4]],
  whiteboard: ['Whiteboard', () => apps.whiteboard, [7.6, -3.8]],
  usb: ['USB stick', () => apps.usb, [2.35, -5.4]],
  tv: ['TV news', () => apps.tv, [0.2, 4.4]],
  printer: ['Printer', () => apps.printer, [3.2, -0.2]],
  notice: ['Notice board', () => apps.notice, [3.8, -1.4]],
  keypad: ['Door keypad', () => (G.doorOpen ? apps.kill : apps.keypad), [7.3, 2.3]],
  door: [() => (G.doorOpen ? 'Walk into the server room' : 'Server room door (locked)'), () => apps.keypad, [7.3, 2.3]],
  rack: ['Server rack (attack monitor)', () => apps.rack, [7.0, -0.5]],
  kill: ['Kill switch', () => apps.kill, [7.0, -1.3]],
  clock: ['Wall clock (facilitator menu)', () => apps.menu, null],
};
const label = (id) => {
  if (id.startsWith('go:')) { const r = ROOMS[id.slice(3)]; return `Walk to the ${r.name.toLowerCase()} (${Math.round(Math.hypot(r.centre[0] - rig.position.x, r.centre[1] - rig.position.z))} m)`; }
  const l = OBJECTS[id][0]; return typeof l === 'function' ? l() : l;
};
const centre = (m) => new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);

// signs over the doorways: each side names the room beyond. Click one to walk there.
const signHits = [];
{
  const blockedFaces = { 'd-rec:reception': 1, 'd-srv:corridor': 1 }; // a countdown sign is already there
  for (const d of DOORWAYS) {
    for (const side of [d.a, d.b]) {
      if (blockedFaces[d.id + ':' + side]) continue;
      const other = side === d.a ? d.b : d.a, rc = ROOMS[side].centre;
      // which way this face points: towards the room it is seen from
      const n = d.axis === 'z' ? new THREE.Vector3(0, 0, Math.sign(rc[1] - d.at[1])) : new THREE.Vector3(Math.sign(rc[0] - d.at[0]), 0, 0);
      const t = canvasTex(720, 170, (x, w, h) => {
        rr(x, 4, 4, w - 8, h - 8, 18, '#12304f', '#7fb6e6', 6);
        T(x, '▲', 70, h / 2 + 4, 64, '#ffc040', 800, 'center');
        fitT(x, ROOMS[other].name.toUpperCase(), 140, h / 2 + 4, w - 170, 64, '#ffffff', 800, 'left');
      });
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.225), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.93, 0.93, 0.93) }));
      const off = WT / 2 + 0.03;
      s.position.set(d.at[0] + n.x * off, F + DH + 0.24, d.at[1] + n.z * off);
      s.lookAt(s.position.clone().add(n));
      E.world.add(s);
      const hb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.12), new THREE.MeshBasicMaterial());
      hb.visible = false; hb.position.copy(s.position); hb.quaternion.copy(s.quaternion); hb.userData.id = 'go:' + other;
      E.world.add(hb); hb.updateMatrixWorld(); signHits.push(hb);
    }
  }
}
const hits = () => [...B.hit, ...signHits];

// ---------------------------------------------------------------- picking
const ray = new THREE.Raycaster();
ray.far = 40;
const eye = () => rig.position;
function pick(dir) {
  if (!dir) return null;
  ray.set(eye(), dir.clone().normalize());
  const h = ray.intersectObjects([...hits(), ...B.occluders], false)[0];
  if (h && h.object.userData.id) return { obj: h.object, dist: h.distance };
  // nothing to use: the floor, if it can be seen and walked to
  const d = ray.ray.direction;
  if (d.y >= -0.02) return null;
  const t = (F - eye().y) / d.y;
  if (h && h.distance < t) return null;
  const p = eye().clone().addScaledVector(d, t);
  if (!roomAt(p.x, p.z)) return null;
  return { floor: p, dist: t };
}
function visible(obj) {
  const c = centre(obj), d = c.clone().sub(eye()), L = d.length();
  ray.set(eye(), d.normalize());
  const h = ray.intersectObjects(B.occluders, false)[0];
  return !h || h.distance > L - 0.2;
}
const canUse = (id) => (G.started && !G.over) || id === 'clock';

// ---------------------------------------------------------------- walking
const WALK = 1.7, AUTO = 2.1, TURN = 1.4;
const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
const pad = { x: 0, y: 0, t: 0, turn: 0, tt: 0 };
let route = null; // { pts, i, then }
const vel = new THREE.Vector2();
function walkTo(x, z, then) {
  const p = nav.path([rig.position.x, rig.position.z], [x, z]);
  if (!p) { sfx.error && sfx.error(); return false; }
  route = { pts: p, i: 1, then };
  if (ui.app && !ui.app.noClose) ui.close();
  showTarget(p[p.length - 1]);
  return true;
}
// walk to the middle of a room, then (on a PC) turn to face the main thing in it
function faceRoom(rid) { const l = ROOMS[rid].look; if (l) E.lookToward(new THREE.Vector3(l[0] - rig.position.x, -0.12 * Math.hypot(l[0] - rig.position.x, l[1] - rig.position.z), l[1] - rig.position.z)); }
function goRoom(rid) {
  if (rid === 'server' && !G.doorOpen) { const k = B.hit.find((h) => h.userData.id === 'keypad'); if (k) use('keypad', k); return; }
  const c = ROOMS[rid].centre; walkTo(c[0], c[1], () => faceRoom(rid));
}
function stopWalking() { route = null; showTarget(null); }
function use(id, obj) {
  if (id.startsWith('go:')) { goRoom(id.slice(3)); sfx.click(); return; }
  if ((id === 'door' || id === 'keypad') && G.doorOpen) { goRoom('server'); sfx.click(); return; }
  const o = OBJECTS[id], c = centre(obj);
  const near = Math.hypot(c.x - rig.position.x, c.z - rig.position.z) <= 3.4 && visible(obj);
  const open = () => {
    places[id] = azOf(centre(obj).sub(eye()));
    sfx.setFocus(places[id]); sfx.open(); sfx.foley(id, places[id]);
    if (id === 'phone') answerPhone();
    const d = centre(obj).sub(eye()); d.y = 0;
    ui.open(o[1](), d.lengthSq() > 1e-4 ? d.normalize() : frontDir());
  };
  if (near || !o[2]) { stopWalking(); open(); return; }
  sfx.click();
  walkTo(o[2][0], o[2][1], open);
}
function stepWalk(dt) {
  // input: keys (W/A/S/D anywhere; arrows and Q/E turn outside the desktop version) and the Surface pad
  const now = performance.now();
  let fx = 0, sx = 0;
  if (keys.has('w')) fx += 1; if (keys.has('s')) fx -= 1;
  if (keys.has('d')) sx += 1; if (keys.has('a')) sx -= 1;
  if (!DESKTOP) { if (keys.has('arrowup')) fx += 1; if (keys.has('arrowdown')) fx -= 1; }
  if (now - pad.t < 600) { fx += pad.y; sx += pad.x; }
  let turn = 0;
  if (!DESKTOP) { if (keys.has('arrowleft') || keys.has('q')) turn -= 1; if (keys.has('arrowright') || keys.has('e')) turn += 1; }
  if (now - pad.tt < 1500) turn += pad.turn;
  const blocked = G.over;
  if (turn && !blocked) { if (DESKTOP) { E.pView.yaw += turn * TURN * dt; E.pView.focus = null; } else CFG.yaw += turn * TURN * dt; }
  const manual = Math.hypot(fx, sx) > 0.05 && !blocked;
  if (manual) {
    if (route) stopWalking();
    if (ui.app && !ui.app.noClose) ui.close();
    const m = Math.min(1, Math.hypot(fx, sx)), h = heading();
    const f = new THREE.Vector2(Math.sin(h), -Math.cos(h)), r = new THREE.Vector2(Math.cos(h), Math.sin(h));
    const want = f.multiplyScalar(fx).add(r.multiplyScalar(sx));
    if (want.length() > 0) want.setLength(WALK * m);
    vel.lerp(want, Math.min(1, dt * 8));
  } else vel.multiplyScalar(Math.max(0, 1 - dt * 10));
  const p = new THREE.Vector3(rig.position.x, 0, rig.position.z);
  if (route) {
    const tgt = route.pts[route.i], dx = tgt[0] - p.x, dz = tgt[1] - p.z, L = Math.hypot(dx, dz), stepL = AUTO * dt;
    if (DESKTOP && L > 0.3) E.lookToward(new THREE.Vector3(dx, -0.05 * L, dz));
    if (L <= stepL) { p.x = tgt[0]; p.z = tgt[1]; route.i++; if (route.i >= route.pts.length) { const then = route.then; stopWalking(); rig.position.set(p.x, EYE_Y, p.z); if (then) then(); return; } }
    else { p.x += (dx / L) * stepL; p.z += (dz / L) * stepL; }
  } else if (vel.lengthSq() > 1e-6) { p.x += vel.x * dt; p.z += vel.y * dt; nav.collide(p); }
  rig.position.set(p.x, EYE_Y, p.z);
}
addEventListener('keydown', (e) => { if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown'].includes(e.key.toLowerCase()) && !ui.app) e.preventDefault(); });

// floor markers: where a walk ends, and (in the Igloo) which way the movement pad's "forward" is
const ringT = canvasTex(256, 256, (x, w, h) => { x.strokeStyle = '#ffc040'; x.lineWidth = 18; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 14, 0, 7); x.stroke(); x.fillStyle = 'rgba(255,192,64,0.35)'; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 40, 0, 7); x.fill(); });
const target = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: ringT, transparent: true, depthWrite: false, color: hdr('#ffffff', 1.3) }));
target.rotation.x = -Math.PI / 2; target.visible = false; E.world.add(target);
const hoverRing = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: ringT, transparent: true, depthWrite: false, opacity: 0.6 }));
hoverRing.rotation.x = -Math.PI / 2; hoverRing.visible = false; E.world.add(hoverRing);
function showTarget(p) { target.visible = !!p; if (p) target.position.set(p[0], F + 0.012, p[1]); }
const fwdT = canvasTex(256, 256, (x, w, h) => { x.fillStyle = 'rgba(255,192,64,0.85)'; x.beginPath(); x.moveTo(w / 2, 10); x.lineTo(w - 30, h - 40); x.lineTo(w / 2, h - 90); x.lineTo(30, h - 40); x.closePath(); x.fill(); });
const fwd = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: fwdT, transparent: true, depthWrite: false, opacity: 0.7 }));
fwd.rotation.order = 'YXZ'; fwd.visible = !DESKTOP; rig.add(fwd);

// ---------------------------------------------------------------- pointer events
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  hoverRing.visible = false;
  if (ui.app) { ui.move(dir); ui.pointer(showCursor ? dir : null, null); if (DESKTOP) E.renderer.domElement.style.cursor = ui.hover ? 'pointer' : 'default'; return; }
  const p = pick(dir);
  const id = p && p.obj && canUse(p.obj.userData.id) ? p.obj.userData.id : null;
  const walkable = p && p.floor && G.started && !G.over;
  if (walkable) { const f = nav.nearestFree(p.floor.x, p.floor.z); if (f) { hoverRing.position.set(f[0], F + 0.01, f[1]); hoverRing.visible = true; } }
  ui.pointer(showCursor || id || walkable ? dir : null, id ? label(id) : walkable ? 'Walk here' : null);
  if (DESKTOP) E.renderer.domElement.style.cursor = id || walkable ? 'pointer' : 'default';
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  const p = pick(dir);
  if (p && p.obj && canUse(p.obj.userData.id)) { use(p.obj.userData.id, p.obj); return; }
  if (p && p.floor && G.started && !G.over) { const f = nav.nearestFree(p.floor.x, p.floor.z); if (f) walkTo(f[0], f[1]); }
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY);
  downAt = null;
});
addEventListener('contextmenu', (e) => e.preventDefault());

// on-screen buttons for laptops. Hidden on the real Igloo (the URL there says mode=igloo).
if (!DESKTOP && (PREVIEW || q.get('mode') !== 'igloo' || q.get('lap') === '1')) {
  const bar = document.createElement('div'); bar.id = 'viewbar';
  const mk = (txt, fn) => { const b = document.createElement('button'); b.textContent = txt; b.onclick = () => fn(b); bar.appendChild(b); return b; };
  mk(PREVIEW ? 'Show Igloo output' : 'Show 3D Igloo preview', () => { if (PREVIEW) { q.set('mode', 'igloo'); q.set('lap', '1'); } else { q.set('mode', 'preview'); q.delete('lap'); } location.search = q.toString(); });
  if (PREVIEW) mk('Outside view', (b) => { E.pView.outside = !E.pView.outside; b.textContent = E.pView.outside ? 'Inside view' : 'Outside view'; });
  ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'wheel'].forEach((t) => bar.addEventListener(t, (e) => e.stopPropagation()));
  document.body.appendChild(bar);
}
// desktop: a row of buttons to walk straight to each room
if (DESKTOP) {
  const bar = document.createElement('div'); bar.id = 'rooms';
  for (const [id, r] of Object.entries(ROOMS)) {
    const b = document.createElement('button'); b.textContent = r.name; b.dataset.room = id;
    b.onclick = () => { sfx.unlock(); if (!G.started || G.over) return; goRoom(id); };
    bar.appendChild(b);
  }
  ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'wheel'].forEach((t) => bar.addEventListener(t, (e) => e.stopPropagation()));
  document.body.appendChild(bar);
}

addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); return; }
  if (k === 'F2' && !DESKTOP) { q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); e.preventDefault(); return; }
  if (k === 'F3' && PREVIEW) { E.pView.outside = !E.pView.outside; e.preventDefault(); return; }
  if (k === 'F7') { sfx.toggleMute(); e.preventDefault(); return; }
  if (k === 'F8') { paused = !paused; e.preventDefault(); return; }
  if (ui.app && ui.key(e)) { if (k === 'Backspace' || k === ' ' || k.startsWith('Arrow')) e.preventDefault(); return; }
  if (k === 'Escape' && ui.app && !ui.app.noClose) ui.close();
});

// ---------------------------------------------------------------- game events
let alarmT = 0, lastSec = -1, flash = 0;
G.on('start', () => {
  ui.close(); sfx.startMusic();
  sfx.speak('pa_start', { style: 'pa', done: () => { if (!G.over && !answered.alex1) { ringingFor = 'alex1'; sfx.ring(places.phone, 8); } } });
});
G.on('penalty', () => { flash = 1; });
G.on('door', () => {
  sfx.win(); sfx.door(); B.setMood('open'); B.setSign('DOOR OPEN', '#ffb020');
  B.openDoor(); nav.rebuild();
  setTimeout(() => { if (!G.over) sfx.speak('evil_door', { style: 'evil', az: places.rack }); }, 2500);
  setTimeout(() => { if (!G.over && ui.app === apps.keypad) ui.close(); }, 1800);
});
G.on('win', () => {
  sfx.win(); sfx.endGame(true); sfx.stopVoice(); B.setMood('won'); B.setSign('ATTACK STOPPED', '#30ff70'); stopWalking();
  setTimeout(() => sfx.speak('pa_win', { style: 'pa' }), 1500);
  setTimeout(() => ui.open(apps.win, frontDir()), 1800);
});
G.on('lose', () => {
  sfx.lose(); sfx.endGame(false); sfx.stopVoice(); B.setMood('lost'); B.setSign('ENCRYPTED', '#ff3030'); B.ransom(); stopWalking();
  setTimeout(() => sfx.speak('evil_lose', { style: 'evil', az: places.rack }), 800);
  ui.open(apps.lose, frontDir());
});

// ---------------------------------------------------------------- story sounds on a timeline
const answered = {}, fired = {};
let ringingFor = null;
function answerPhone() {
  if (!sfx.ringing) return;
  sfx.stopRing(true);
  if (ringingFor === 'alex2') { answered.alex2 = true; sfx.stopVoice(); sfx.speak('alex2', { style: 'phone', az: places.phone }); }
  ringingFor = null;
}
function storyUpdate() {
  if (!G.started || G.over || paused) return;
  const once = (k, cond, fn) => { if (!fired[k] && cond) { fired[k] = true; fn(); } };
  once('evil1', G.elapsed > 150, () => sfx.speak('evil1', { style: 'evil', az: places.rack }));
  once('alex2', G.elapsed > G.total * 0.5 && !G.doorOpen, () => {
    if (!messages.includes('alex2')) messages = [...messages, 'alex2'];
    ringingFor = 'alex2';
    sfx.ring(places.phone, 3, () => { ringingFor = null; if (!G.over) sfx.speak('alex2', { style: 'phone', az: places.phone }); });
  });
  once('pa_warn', G.left <= 300, () => sfx.speak('pa_warn', { style: 'pa' }));
  once('evil2', G.left <= 120 && !G.solved.kill, () => sfx.speak('evil2', { style: 'evil', az: places.rack }));
}

// sound positions follow the players round the building
const places = {};
const placeSrc = {};
for (const h of B.hit) if (!placeSrc[h.userData.id]) placeSrc[h.userData.id] = centre(h);
placeSrc.door = new THREE.Vector3(7, 0, 1); placeSrc.window = new THREE.Vector3(5.4, 0, -8);
function updatePlaces() {
  for (const [id, v] of Object.entries(placeSrc)) places[id] = azOf(v.clone().sub(eye()));
  // the nearest clock ticks
  let best = null, bd = Infinity;
  for (const h of B.hit) if (h.userData.id === 'clock') { const c = centre(h), d = c.distanceToSquared(eye()); if (d < bd) { bd = d; best = c; } }
  if (best) places.clock = azOf(best.sub(eye()));
  sfx.setPlaces(places);
}
updatePlaces();

// ---------------------------------------------------------------- subtitles and the direction-test marker (they travel with the rig)
const subT = canvasTex(1800, 220);
const subMat = new THREE.MeshBasicMaterial({ map: subT, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
const subs = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6 * 220 / 1800), subMat); m.renderOrder = 950; m.visible = false; rig.add(m); return m; });
let subQueue = [], subUntil = 0;
function placeAt(m, az, dist, y) { const r = (az * Math.PI) / 180; m.position.set(Math.sin(r) * dist, y, -Math.cos(r) * dist); faceEye(m, y); }
function drawSub(who, line) {
  redraw(subT, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    rr(x, 0, 0, w, h, 26, 'rgba(8,10,14,0.82)');
    if (who) fitT(x, who, w / 2, 44, w - 80, 34, '#ffc040', 700, 'center');
    const n = wrap(x, line, 0, 0, w - 120, 46, 54, null, 600);
    wrap(x, line, w / 2, (who ? 120 : 110) - (n - 1) * 27 + 12, w - 120, 46, 54, '#ffffff', 600, undefined, 'center');
  });
}
function showSubtitle(who, text, az, dur) {
  if (!who) { subQueue = []; subUntil = 0; return; }
  const parts = text.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  for (const p of parts) { const last = chunks[chunks.length - 1]; if (last && (last + ' ' + p).length < 90) chunks[chunks.length - 1] = last + ' ' + p; else chunks.push(p); }
  const total = chunks.reduce((a, c) => a + c.length, 0), now = performance.now();
  let t = now;
  subQueue = chunks.map((c) => { const d = (c.length / total) * dur * 1000; const e = { who, line: c, from: t, to: t + d }; t += d; return e; });
  subUntil = t + 600;
  // subtitles go where the group is looking (and opposite, for people facing the other way)
  const front = deg(heading());
  subs.forEach((m, i) => { m.visible = true; placeAt(m, front + i * 180, 2.5, 0.8); });
}
let subShown = null;
function subUpdate(dt) {
  const now = performance.now(), cur = subQueue.find((e) => now >= e.from && now < e.to) || (now < subUntil ? subQueue[subQueue.length - 1] : null);
  if (cur && cur !== subShown) { subShown = cur; drawSub(cur.who, cur.line); }
  subMat.opacity += ((cur ? 1 : 0) - subMat.opacity) * Math.min(1, dt * 6);
  if (!cur && subMat.opacity < 0.02) { subShown = null; subs.forEach((m) => { m.visible = false; }); }
}
const marker = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.4), depthTest: false }));
marker.renderOrder = 960; marker.visible = false; rig.add(marker);
function showMarker(az) { if (az == null) { marker.visible = false; return; } marker.visible = true; placeAt(marker, az + deg(heading()), 2.6, 0.1); }

// in-world monitors mirror the apps
const stub = { region: () => false, get hover() { return null; }, dirty() {} };
function drawScreen(t, app) {
  redraw(t, (x, w, h) => {
    if (G.over && !G.won) return A.drawRansom(x, w, h);
    x.scale(w / CW, h / CH); app.draw(x, stub, CW, CH);
  });
}

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
const fmt = (s) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
let last = performance.now(), t = 0, screenT = 0, here = null;
ui.open(apps.intro, frontDir());
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (!paused) G.tick(dt);
  if (G.started && !G.over && !paused) {
    const sec = Math.ceil(G.left);
    if (sec !== lastSec && !G.doorOpen) {
      lastSec = sec;
      B.setSign(`LOCKDOWN ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, sec <= 60 && sec % 2 ? '#ffb020' : '#ff3030');
      if (sec <= 60) sfx.tick();
    }
    alarmT += dt; if (alarmT > (G.left <= 60 ? 6 : 14)) { alarmT = 0; sfx.alarm(G.left <= 60); }
  }
  if (G.started && !paused) stepWalk(dt);
  here = roomAt(rig.position.x, rig.position.z) || here;
  updatePlaces();
  const h = heading(); fwd.position.set(Math.sin(h) * 0.95, F - EYE_Y + 0.015, -Math.cos(h) * 0.95); fwd.rotation.set(-Math.PI / 2, -h, 0, 'YXZ');
  target.rotation.z += dt * 0.8;
  flash = Math.max(0, flash - dt * 2.5);
  E.projMat.uniforms.fade.value = 1 - flash * 0.3;
  screenT += dt;
  if (screenT > 0.5) { screenT = 0; drawScreen(B.screens.alex, apps.inbox); drawScreen(B.screens.sam, apps.lock); }
  storyUpdate();
  sfx.update({ left: G.left, total: G.total, elapsed: G.elapsed, doorOpen: G.doorOpen, over: G.over });
  subUpdate(dt);
  B.update(dt, t);
  ui.update(dt);
  E.pView.blockKeys = !!ui.app;
  const status = G.started ? (G.over ? (G.won ? 'Escaped!' : 'Out of time') : `${fmt(G.left)} left`) : 'Not started';
  const where = here ? ROOMS[here].name : '';
  if (DESKTOP) hud.textContent = `${status}${paused ? ' · paused' : ''} · ${where} · W/A/S/D walk · drag or Q/E to turn · click the floor or a sign to walk there · F1 help`;
  else if (PREVIEW) hud.textContent = `Preview · ${status}${paused ? ' · paused' : ''} · ${where} · W/A/S/D walk, Q/E turn, drag to look, click to use · F1 help`;
  else hud.hidden = true;
  if (DESKTOP) document.querySelectorAll('#rooms button').forEach((b) => b.classList.toggle('here', b.dataset.room === here));
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
drawScreen(B.screens.alex, apps.inbox); drawScreen(B.screens.sam, apps.lock);

// ---------------------------------------------------------------- test hooks
window.__hq = {
  A, E, G, B, ui, apps, host, sfx, places, fired, nav, ROOMS,
  get here() { return here; },
  get route() { return route; },
  eye: () => [rig.position.x, rig.position.z],
  teleport(x, z) { stopWalking(); rig.position.set(x, EYE_Y, z); },
  walkTo,
  panelPNG() { const p = rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  // page coordinates of an object (or a sign: 'go:meeting'), or null if it can't be seen from here
  clientOf(id) {
    const m = hits().find((h) => h.userData.id === id && visible(h));
    if (!m) return null;
    const d = centre(m).sub(eye());
    const c = E.dirToClient(d);
    return c[0] >= 0 && c[0] <= innerWidth && c[1] >= 0 && c[1] <= innerHeight ? c : null;
  },
  clientOfFloor(x, z) { return E.dirToClient(new THREE.Vector3(x, F, z).sub(eye())); },
  regionIds() { return ui.regions.map((r) => r.id); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
  panelClient(px, py) {
    const p = rig.children.find((c) => c.renderOrder === 901);
    p.updateMatrixWorld();
    const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld).sub(eye());
    return E.dirToClient(v);
  },
  pad(x, y) { pad.x = x; pad.y = y; pad.t = performance.now(); },
};

// ---------------------------------------------------------------- Igloo Remote: trackpad, movement pad and facilitator screen
const ANSWERS = {
  inbox: 'Report the fake Microsoft 365 email and the Dan Hughes email: digit 4',
  pc: 'Password biscuit2019: digit 8',
  wb: 'VHYHQ with key 3 = SEVEN: digit 7',
  door: 'Door code 487',
  usb: 'Hand the USB stick in to IT Security (+30 s). Plugging it in costs 60 s.',
  kill: '10.0.4.23 is beaconing to 185.220.101.47: isolate RECEPTION-PC',
};
connectRemote(E, {
  id: 'lockdown-hq', title: 'Lockdown: Head Office',
  chime: () => sfx.click(),
  move(m) {
    if (m.cmd === 'move') { pad.x = Math.max(-1, Math.min(1, +m.x || 0)); pad.y = Math.max(-1, Math.min(1, +m.y || 0)); pad.t = performance.now(); }
    else if (m.cmd === 'turn') { pad.turn = Math.max(-1, Math.min(1, +m.d || 0)); pad.tt = performance.now(); }
  },
  state() {
    const H = globalThis.__REMOTE_HINTS || [];
    const done = { inbox: G.solved.inbox, pc: G.solved.pc, wb: G.doorOpen, door: G.doorOpen, usb: !!G.usb, kill: G.solved.kill };
    const actions = G.started ? [] : [{ id: 'start', label: 'Start the game' }];
    if (G.started && !G.over) actions.push({ id: 'goStart', label: 'Bring them back to reception' });
    return {
      phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing',
      timer: { left: G.left, total: G.total },
      caps: { pause: true, time: true, restart: true },
      steps: H.map(([id, name, hs]) => ({ name, done: !!done[id], hints: hs, answer: ANSWERS[id] })),
      info: [['Where they are', here ? ROOMS[here].name : '—'], ['Hints used in the game', String(G.hints.size)], ['Penalties', G.penalties ? Math.round(G.penalties) + ' s' : 'none']],
      actions,
    };
  },
  cmd(m) {
    if (m.cmd === 'pause') paused = !!m.on;
    else if (m.cmd === 'time') { G.left = Math.max(5, G.left + (+m.sec || 0)); }
    else if (m.cmd === 'restart') host.restart();
    else if (m.cmd === 'action' && m.id === 'start') { sfx.unlock(); G.start(); }
    else if (m.cmd === 'action' && m.id === 'goStart') { walkTo(START[0], START[1]); }
  },
});
