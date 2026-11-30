import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { buildRoom, F } from './room.js';
import { createUI, CW, CH } from './ui.js';
import { createApps, createGame } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { dirAt, redraw } from './util.js';
import * as A from './art.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [60, 904]; // where the All games button sits on the menu panel

const q = new URLSearchParams(location.search);
const E = createEngine({ bloom: 0.55, bloomRadius: 0.4, bloomThreshold: 1.0 });
const room = buildRoom(E.world, E.renderer);
const ui = createUI(E.rig);
const desk = setupDesktop(E, ui, { meshes: () => [] });
const sfx = createAudio();
const G = createGame(parseFloat(q.get('time')) || 30);
const showCursor = q.get('cursor') !== '0';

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
};
const apps = createApps(G, sfx, room, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }
const OBJECTS = {
  payrollPC: ["Raj's computer: requirements", () => apps.reqs],
  apPC: ["Claire's computer: software builds", () => apps.builds],
  tray: ["Claire's in-tray: change requests", () => apps.tray],
  notice: ['Traceability board', () => apps.trace],
  dashboard: ['Hazard assessment screen', () => apps.hazard],
  register: ['Clipboard: release authority', () => apps.register],
  printer: ['Printer: incident report', () => apps.whys],
  triangle: ['Poster: criticality levels', () => apps.poster],
  phone: ['Desk phone (voicemail and hints)', () => apps.phone],
  laptop: ['Release laptop', () => apps.laptop],
  clock: ['Wall clock', () => apps.menu],
};
const label = (id) => { const l = OBJECTS[id][0]; return typeof l === 'function' ? l() : l; };
const centre = (m) => new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);

// ---------------------------------------------------------------- picking and pointer events
const ray = new THREE.Raycaster(), O = new THREE.Vector3();
function pick(dir) {
  if (!dir) return null;
  ray.set(O, dir.clone().normalize());
  const h = ray.intersectObjects(room.hit, false)[0];
  return h ? h.object : null;
}
const canUse = (id) => !!OBJECTS[id] && ((G.started && !G.over) || id === 'clock');
let downAt = null;
function onMove(cx, cy) {
  const raw = rawDir(cx, cy), dir = correct(raw);
  if (ui.app) { ui.move(raw); ui.pointer(showCursor ? dir : null, null); return; }
  const obj = pick(dir), id = obj && canUse(obj.userData.id) ? obj.userData.id : null;
  ui.pointer(showCursor || id ? dir : null, id ? label(id) : null);
}
function onClick(cx, cy) {
  sfx.unlock();
  const raw = rawDir(cx, cy);
  if (!raw) return;
  if (ui.app) { if (!ui.click(raw) && !ui.app.noClose) ui.close(); return; }
  const obj = pick(correct(raw));
  if (obj && canUse(obj.userData.id)) { sfx.open(); ui.open(OBJECTS[obj.userData.id][1](), centre(obj)); }
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY);
  downAt = null;
});
addEventListener('contextmenu', (e) => e.preventDefault());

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
let lastSec = -1, flash = 0;
G.on('start', () => ui.close());
G.on('penalty', () => { flash = 1; });
G.on('find', () => { sfx.win(); });
G.on('win', () => {
  sfx.win(); room.setMood('won'); room.setSign('CLEARED FOR UPLOAD', '#30ff70');
  setTimeout(() => ui.open(apps.win, dirAt(0)), 1800);
});
G.on('lose', () => {
  sfx.lose(); room.setMood('lost'); room.setSign('FLIGHT DELAYED', '#ff3030');
  ui.open(apps.lose, dirAt(0));
});

// in-world monitors mirror the apps
const stub = { region: () => false, get hover() { return null; }, dirty() {} };
function drawScreen(t, app) {
  redraw(t, (x, w, h) => {
    x.scale(w / CW, h / CH); app.draw(x, stub, CW, CH);
  });
}

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now(), t = 0, screenT = 0;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
function drawScreens() { drawScreen(room.screens.payroll, apps.reqs); drawScreen(room.screens.ap, apps.builds); drawScreen(room.screens.laptop, apps.laptop); drawScreen(room.screens.dash, apps.hazard); }
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (!paused) G.tick(dt);
  if (G.started && !G.over && !paused) {
    const sec = Math.ceil(G.left);
    if (sec !== lastSec) {
      lastSec = sec;
      room.setSign(`UPLOAD IN ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, sec <= 120 ? (sec % 2 ? '#ffb020' : '#ff3030') : '#ffb020');
      if (sec <= 60) sfx.tick();
    }
  }
  flash = Math.max(0, flash - dt * 2.5);
  E.projMat.uniforms.fade.value = 1 - flash * 0.3;
  screenT += dt;
  if (screenT > 0.5) { screenT = 0; drawScreens(); }
  room.update(dt, t);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${G.started ? (G.over ? (G.won ? 'cleared for upload' : 'flight delayed') : `${Math.floor(Math.ceil(G.left) / 60)}:${String(Math.ceil(G.left) % 60).padStart(2, '0')} left`) : 'not started'}${paused ? ' · paused' : ''} · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
drawScreens();

// test hooks
window.__upl = {
  A, E, G, ui, apps, room, host,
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
const __STEPS = [['reqs', 'Requirements', 'Safety: 01, 04, 07 · Security: 02, 05, 08 · Usability: 03, 06'], ['levels', 'How bad could it be?', 'Films E · autopilot A · seatbelt sign D · fire warning B · weather radar C'], ['version', 'Which build?', 'display_v4.2.bin (checksum 7F3A-91C2)'], ['trace', 'The board', 'Click REQ-04: it has no test'], ['email', 'The email', 'Refuse politely and report it'], ['whys', 'The printer (5 Whys)', 'Problem, wrong version, newest file, similar names, nothing in process, root cause'], ['signoff', 'Sign-off', 'display_v4.2.bin · level A · Dr Amara Okafor']];
connectRemote(E, { id: 'upload', title: 'Cleared for Upload', chime: () => sfx.click(),
  state() {
    const H = Object.fromEntries((globalThis.__REMOTE_HINTS || []).map(([id, , hs]) => [id, hs]));
    return { phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing', timer: { left: G.left, total: G.total },
      caps: { pause: true, time: true, restart: true }, steps: __STEPS.map(([id, name, ans]) => ({ name, done: id === 'signoff' ? G.won : !!G.found[id], hints: H[id] || [], answer: ans })),
      info: [['KSBs', 'K12, K15, S11'], ['Hints used in the game', String(G.hints.size)], ['Penalties', G.penalties ? Math.round(G.penalties) + ' s' : 'none']],
      actions: G.started ? [] : [{ id: 'start', label: 'Start the game' }] };
  },
  cmd(m) { if (m.cmd === 'pause') paused = !!m.on; else if (m.cmd === 'time') G.left = Math.max(5, G.left + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action' && m.id === 'start') { sfx.unlock(); sfx.good(); G.start(); } },
});
