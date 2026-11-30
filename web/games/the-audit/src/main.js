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
  payrollPC: ["Raj's computer: payroll", () => apps.payroll],
  apPC: ["Claire's computer: supplier payments", () => apps.ap],
  tray: ["Claire's in-tray", () => apps.tray],
  notice: ['Notice board', () => apps.notice],
  dashboard: ['Expenses analytics screen', () => apps.dashboard],
  shredder: ['Shredder bin', () => apps.shredder],
  register: ['Clipboard', () => apps.register],
  printer: ['Printer', () => apps.printer],
  triangle: ['Poster', () => apps.triangle],
  phone: ['Desk phone (voicemail and hints)', () => apps.phone],
  laptop: ['Audit laptop: evidence and report', () => apps.laptop],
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
const canUse = (id) => (G.started && !G.over) || id === 'clock';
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
  sfx.win(); room.setMood('won'); room.setSign('REPORT FILED', '#30ff70');
  setTimeout(() => ui.open(apps.win, dirAt(0)), 1800);
});
G.on('lose', () => {
  sfx.lose(); room.setMood('lost'); room.setSign('BUILDING LOCKED', '#ff3030');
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
function drawScreens() { drawScreen(room.screens.payroll, apps.payroll); drawScreen(room.screens.ap, apps.ap); drawScreen(room.screens.laptop, apps.laptop); drawScreen(room.screens.dash, apps.dashboard); }
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (!paused) G.tick(dt);
  if (G.started && !G.over && !paused) {
    const sec = Math.ceil(G.left);
    if (sec !== lastSec) {
      lastSec = sec;
      room.setSign(`LOCK-UP ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, sec <= 120 ? (sec % 2 ? '#ffb020' : '#ff3030') : '#ffb020');
      if (sec <= 60) sfx.tick();
    }
  }
  flash = Math.max(0, flash - dt * 2.5);
  E.projMat.uniforms.fade.value = 1 - flash * 0.3;
  screenT += dt;
  if (screenT > 0.5) { screenT = 0; drawScreens(); }
  room.update(dt, t);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${G.started ? (G.over ? (G.won ? 'report filed' : 'out of time') : `${Math.floor(Math.ceil(G.left) / 60)}:${String(Math.ceil(G.left) % 60).padStart(2, '0')} left`) : 'not started'}${paused ? ' · paused' : ''} · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
drawScreens();

// test hooks
window.__aud = {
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
const __ANS = { payroll: 'Query Daniel Marsh: £14,800. Helen Price is genuine (maternity leave).', payments: 'Flag the 3 Apex invoices: £23,850. Northern Gas is fine (direct debit).', expenses: 'Flag card ••••0917 (Jo Barker): £6,350. Tom\'s £2,400 is genuine.', letter: 'Swap strips until the colour band runs teal → blue → purple.', money: 'Both went into account ••••8442, opened by Ms J Barker.', report: 'Jo Barker · £45,000 · "One person could set up suppliers, change the payroll and approve payments"' };
connectRemote(E, { id: 'audit', title: 'The Audit', chime: () => sfx.click(),
  state() {
    const H = globalThis.__REMOTE_HINTS || [], done = { ...G.found, money: G.won || G.found.letter, report: G.won };
    return { phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing', timer: { left: G.left, total: G.total },
      caps: { pause: true, time: true, restart: true }, steps: H.map(([id, name, hs]) => ({ name, done: !!done[id], hints: hs, answer: __ANS[id] })),
      info: [['Hints used in the game', String(G.hints.size)], ['Reports sent back', String(G.reports)], ['Penalties', G.penalties ? Math.round(G.penalties) + ' s' : 'none']],
      actions: G.started ? [] : [{ id: 'start', label: 'Start the game' }] };
  },
  cmd(m) { if (m.cmd === 'pause') paused = !!m.on; else if (m.cmd === 'time') G.left = Math.max(5, G.left + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action' && m.id === 'start') { sfx.unlock(); sfx.good(); G.start(); } },
});
