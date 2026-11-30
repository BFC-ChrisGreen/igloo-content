import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { buildRoom, F } from './room.js';
import { createUI, CW, CH } from './ui.js';
import { createApps, createGame } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, T, UI } from './util.js';
import * as A from './art.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [1172, 3]; // in the title bar, where this menu has room

const q = new URLSearchParams(location.search);
const E = createEngine({ bloom: 0.55, bloomRadius: 0.4, bloomThreshold: 1.0 });
const room = buildRoom(E.world, E.renderer);
const ui = createUI(E.rig);
if (DESKTOP) { const open0 = ui.open.bind(ui); ui.open = (app, dir) => { if (dir) E.lookToward(new THREE.Vector3(dir.x, 0, dir.z)); return open0(app, dir); }; }
const azOf = (v) => (Math.atan2(v.x, -v.z) * 180) / Math.PI;
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur) => showSubtitle(who, text, az, dur),
});
const G = createGame(parseFloat(q.get('time')) || 15);
const showCursor = q.get('cursor') !== '0' && !DESKTOP;

// ---------------------------------------------------------------- floor picture
// Floor picture: standard orientation. ?floorspin=1 turns the floor picture round 180 degrees if ever needed.
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const rawDir = (cx, cy) => E.pointerDir(cx, cy);
const correct = (d) => d;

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
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => { showMarker(k * 45); sfx.directionPing(k * 45); }, k * 1100); setTimeout(() => showMarker(null), 8 * 1100); },
  directionPing() { showMarker(0); sfx.directionPing(0); setTimeout(() => showMarker(null), 1200); },
};
let messages = ['alex1'], audioStatus = null;
const apps = createApps(G, sfx, room, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }
const OBJECTS = {
  alexPC: ["Alex's computer", () => apps.inbox],
  samPC: ["Sam's computer", () => apps.lock],
  whiteboard: ['Whiteboard', () => apps.whiteboard],
  wheel: ['Cipher wheel', () => apps.wheel],
  photo: ['Photo frame', () => apps.photo],
  cert: ['Certificate', () => apps.cert],
  phone: ['Desk phone (voicemail and hints)', () => apps.phone],
  keypad: ['Door keypad', () => (G.doorOpen ? apps.kill : apps.keypad)],
  door: [() => (G.doorOpen ? 'Server room: kill switch' : 'Server room door (locked)'), () => (G.doorOpen ? apps.kill : apps.keypad)],
  rack: ['Server rack (attack monitor)', () => apps.rack],
  notice: ['Notice board', () => apps.notice],
  tv: ['TV news', () => apps.tv],
  printer: ['Printer', () => apps.printer],
  usb: ['USB stick', () => apps.usb],
  clock: ['Wall clock', () => apps.menu],
};
const label = (id) => { const l = OBJECTS[id][0]; return typeof l === 'function' ? l() : l; };
const centre = (m) => new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);
const places = {};
for (const h of room.hit) places[h.userData.id] = azOf(centre(h));
places.door = 0; places.window = azOf(new THREE.Vector3(1.6, 0, 3.2));
sfx.setPlaces(places);

// ---------------------------------------------------------------- picking and pointer events
const ray = new THREE.Raycaster(), O = new THREE.Vector3();
function pick(dir) {
  if (!dir) return null;
  ray.set(O, dir.clone().normalize());
  const h = ray.intersectObjects(room.hit, false)[0];
  return h ? h.object : null;
}
const canUse = (id) => (G.started && !G.over) || id === 'clock' || (G.over && id === 'door');
let downAt = null;
function onMove(cx, cy) {
  const raw = rawDir(cx, cy), dir = correct(raw);
  if (ui.app) { ui.move(raw); ui.pointer(showCursor ? dir : null, null); if (DESKTOP) E.renderer.domElement.style.cursor = ui.hover ? 'pointer' : 'default'; return; }
  const obj = pick(dir), id = obj && canUse(obj.userData.id) ? obj.userData.id : null;
  ui.pointer(showCursor || id ? dir : null, id ? label(id) : null);
  if (DESKTOP) E.renderer.domElement.style.cursor = id ? 'pointer' : 'default';
}
function onClick(cx, cy) {
  sfx.unlock();
  const raw = rawDir(cx, cy);
  if (!raw) return;
  if (ui.app) { if (!ui.click(raw) && !ui.app.noClose) ui.close(); return; }
  const obj = pick(correct(raw));
  if (obj && canUse(obj.userData.id)) {
    const id = obj.userData.id;
    sfx.setFocus(places[id]); sfx.open(); sfx.foley(id, places[id]);
    if (id === 'phone') answerPhone();
    ui.open(OBJECTS[id][1](), centre(obj));
  }
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY);
  downAt = null;
});
addEventListener('contextmenu', (e) => e.preventDefault());


// on-screen view buttons, because many laptops use F2/F3 for their own shortcuts.
// Hidden on the real Igloo (the URL there says mode=igloo).
if (!DESKTOP && (PREVIEW || q.get('mode') !== 'igloo' || q.get('lap') === '1')) {
  const bar = document.createElement('div'); bar.id = 'viewbar';
  const mk = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => fn(b); bar.appendChild(b); return b; };
  mk(PREVIEW ? 'Show Igloo output' : 'Show 3D Igloo preview', () => { if (PREVIEW) { q.set('mode', 'igloo'); q.set('lap', '1'); } else { q.set('mode', 'preview'); q.delete('lap'); } location.search = q.toString(); });
  if (PREVIEW) mk('Outside view', (b) => { E.pView.outside = !E.pView.outside; b.textContent = E.pView.outside ? 'Inside view' : 'Outside view'; });
  ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'wheel'].forEach((t) => bar.addEventListener(t, (e) => e.stopPropagation()));
  document.body.appendChild(bar);
}

// keyboard is optional (it may not reach the page in the Igloo)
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
  sfx.win(); sfx.door(); room.setMood('open'); room.setSign('DOOR OPEN', '#ffb020');
  setTimeout(() => { if (!G.over) sfx.speak('evil_door', { style: 'evil', az: places.rack }); }, 2500);
  setTimeout(() => { if (!G.over) ui.open(apps.kill, dirAt(0)); }, 2600);
});
G.on('win', () => {
  sfx.win(); sfx.endGame(true); sfx.stopVoice(); room.setMood('won'); room.setSign('ATTACK STOPPED', '#30ff70');
  setTimeout(() => sfx.speak('pa_win', { style: 'pa' }), 1500);
  setTimeout(() => ui.open(apps.win, dirAt(-55)), 1800);
});
G.on('lose', () => {
  sfx.lose(); sfx.endGame(false); sfx.stopVoice(); room.setMood('lost'); room.setSign('ENCRYPTED', '#ff3030');
  setTimeout(() => sfx.speak('evil_lose', { style: 'evil', az: places.rack }), 800);
  ui.open(apps.lose, dirAt(0));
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
  if (!who) { subQueue = []; subUntil = 0; return; }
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
let last = performance.now(), t = 0, screenT = 0;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (!paused) G.tick(dt);
  if (G.started && !G.over && !paused) {
    const sec = Math.ceil(G.left);
    if (sec !== lastSec && !G.doorOpen) {
      lastSec = sec;
      room.setSign(`LOCKDOWN ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, sec <= 60 && sec % 2 ? '#ffb020' : '#ff3030');
      if (sec <= 60) sfx.tick();
    }
    alarmT += dt; if (alarmT > (G.left <= 60 ? 6 : 14)) { alarmT = 0; sfx.alarm(G.left <= 60); }
  }
  flash = Math.max(0, flash - dt * 2.5);
  E.projMat.uniforms.fade.value = 1 - flash * 0.3;
  screenT += dt;
  if (screenT > 0.5) { screenT = 0; drawScreen(room.screens.alex, apps.inbox); drawScreen(room.screens.sam, apps.lock); }
  storyUpdate();
  sfx.update({ left: G.left, total: G.total, elapsed: G.elapsed, doorOpen: G.doorOpen, over: G.over });
  subUpdate(dt);
  room.update(dt, t);
  ui.update(dt);
  E.pView.blockKeys = !!ui.app;
  if (DESKTOP) hud.textContent = `${G.started ? (G.over ? (G.won ? 'Escaped!' : 'Out of time') : `${Math.floor(Math.ceil(G.left) / 60)}:${String(Math.ceil(G.left) % 60).padStart(2, '0')} left`) : 'Not started'}${paused ? ' · paused' : ''} · drag to look around · click things to use them · A/D or arrow keys turn · F1 help`;
  else if (PREVIEW) hud.textContent = `Preview · ${G.started ? (G.over ? (G.won ? 'escaped' : 'out of time') : `${Math.floor(Math.ceil(G.left) / 60)}:${String(Math.ceil(G.left) % 60).padStart(2, '0')} left`) : 'not started'}${paused ? ' · paused' : ''} · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
drawScreen(room.screens.alex, apps.inbox); drawScreen(room.screens.sam, apps.lock);

// test hooks
window.__esc = {
  A, E, G, ui, apps, room, host, sfx, places, fired,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOf(id) { const m = room.hit.find((h) => h.userData.id === id); return E.dirToClient(centre(m)); },
  clientOfPoint(x, y, z) { return E.dirToClient(new THREE.Vector3(x, y, z)); },
  regionIds() { return ui.regions.map((r) => r.id); },
  clientOfRegion(id) { const r = ui.regions.find((rr) => rr.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
  panelClient(px, py) {
    const p = E.rig.children.find((c) => c.renderOrder === 901);
    const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld);
    return E.dirToClient(v);
  },
};

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
const ANSWERS = {
  inbox: 'Report the fake Microsoft 365 email and the Dan Hughes email: digit 4',
  pc: 'Password biscuit2019: digit 8',
  wb: 'VHYHQ with key 3 = SEVEN: digit 7',
  door: 'Door code 487',
  usb: 'Hand the USB stick in to IT Security (+30 s). Plugging it in costs 60 s.',
  kill: '10.0.4.23 is beaconing to 185.220.101.47: isolate RECEPTION-PC',
};
connectRemote(E, {
  id: 'lockdown', title: 'Lockdown',
  chime: () => sfx.click(),
  state() {
    const H = globalThis.__REMOTE_HINTS || [];
    const done = { inbox: G.solved.inbox, pc: G.solved.pc, wb: G.doorOpen, door: G.doorOpen, usb: !!G.usb, kill: G.solved.kill };
    return {
      phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing',
      timer: { left: G.left, total: G.total },
      caps: { pause: true, time: true, restart: true },
      steps: H.map(([id, name, hs]) => ({ name, done: !!done[id], hints: hs, answer: ANSWERS[id] })),
      info: [['Hints used in the game', String(G.hints.size)], ['Penalties', G.penalties ? Math.round(G.penalties) + ' s' : 'none']],
      actions: G.started ? [] : [{ id: 'start', label: 'Start the game' }],
    };
  },
  cmd(m) {
    if (m.cmd === 'pause') paused = !!m.on;
    else if (m.cmd === 'time') { G.left = Math.max(5, G.left + (+m.sec || 0)); }
    else if (m.cmd === 'restart') host.restart();
    else if (m.cmd === 'action' && m.id === 'start') { sfx.unlock(); G.start(); }
  },
});
