import * as THREE from 'three';
import { PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { buildRoom } from './room.js';
import { createUI, CW, CH } from './ui.js';
import { createApps, createGame, ORDER, CHECKS, HINTS } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { createSubs } from './subs.js';
import { CFG } from './engine.js';
import { dirAt, redraw } from './util.js';
import * as A from './art.js';
import * as D from './data.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [60, 904]; // where the All games button sits on the menu panel

const q = new URLSearchParams(location.search);
const E = createEngine({ bloom: 0.6, bloomRadius: 0.45, bloomThreshold: 1.0 });
const room = buildRoom(E.world, E.renderer);
const ui = createUI(E.rig);
setupDesktop(E, ui, { meshes: () => [] });
const subs = createSubs(E.rig);
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, secs) => subs.show(who, text, secs),
});
const G = createGame(parseFloat(q.get('time')) || 30);
const showCursor = q.get('cursor') !== '0';
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;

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
  cork: ["The owner's questions (cork board)", () => apps.questions],
  shoebox: ['The data pack', () => apps.shoebox],
  till: ['The till: bring the sources together', () => apps.model],
  measures: ['Your laptop: measures', () => apps.measures],
  tv: ['The old dashboard (TV)', () => apps.charts],
  laptop: ["Owner's laptop: checklist and sign-off", () => apps.laptop],
  phone: ['Café phone (voicemail and hints)', () => apps.phone],
  clock: ['Wall clock', () => apps.menu],
};
for (const s of D.SITES) OBJECTS['site:' + s.id] = [`${s.name}: compare the four corners`, () => { apps.S6.focus = s.id; return apps.compare; }];
const label = (id) => OBJECTS[id][0];
{ const az = {}; for (const h of room.hit) { const c = new THREE.Vector3().setFromMatrixPosition(h.matrixWorld); az[h.userData.id] = ((Math.atan2(c.x, -c.z) * 180) / Math.PI + 360) % 360; } sfx.setPlaces(az); }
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
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(showCursor ? dir : null, null); return; }
  const obj = pick(dir), id = obj && canUse(obj.userData.id) ? obj.userData.id : null;
  ui.pointer(showCursor || id ? dir : null, id ? label(id) : null);
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  const obj = pick(dir);
  if (obj && canUse(obj.userData.id)) { sfx.open(); sfx.station(obj.userData.id); ui.open(OBJECTS[obj.userData.id][1](), centre(obj)); }
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY);
  downAt = null;
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); return; }
  if (k === 'F2' && !DESKTOP) { q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); e.preventDefault(); return; }
  if (k === 'F3' && PREVIEW) { E.pView.outside = !E.pView.outside; e.preventDefault(); return; }
  if (k === 'F7') { sfx.toggleMute(); e.preventDefault(); return; }
  if (k === 'F8') { paused = !paused; e.preventDefault(); return; }
  if (k === 'Escape' && ui.app && !ui.app.noClose) ui.close();
});

// ---------------------------------------------------------------- game events
let lastSec = -1, flash = 0;
G.on('start', () => { ui.close(); setTimeout(() => { if (!apps.S7.played) sfx.ring(); }, 1500); });
G.on('penalty', () => { flash = 1; });
// where each station is stamped when it's completed
const STAMP = { questions: 'cork', clean: 'shoebox', model: 'till', measures: 'measures', charts: 'tv' };
G.on('find', (k) => {
  sfx.stamp(STAMP[k] || 'site:' + apps.S6.focus);
  const n = ORDER.filter((o) => G.found[o]).length;
  setTimeout(() => sfx.speak(n === ORDER.length ? 'all' : n === 3 ? 'three' : 'st_' + k, { light: true }), 900);
});
// she checks in as time runs down (only for times the game actually passes through)
const CHECKINS = [[600, 't10'], [300, 't5'], [60, 't1']].filter(([s]) => s < G.total - 30);
G.on('win', () => {
  sfx.stopVoice(); sfx.endGame(true); setTimeout(() => sfx.speak('win', { ring: true }), 1500);
  sfx.win(); room.setMood('won'); room.setSign('SIGNED OFF', '#9fe6c4'); room.fixTV();
  setTimeout(() => ui.open(apps.win, dirAt(0)), 1800);
});
G.on('lose', () => { sfx.stopVoice(); sfx.endGame(false); setTimeout(() => sfx.speak('lose', { ring: true }), 1800); sfx.lose(); room.setMood('lost'); room.setSign("TIME'S UP", '#ff7a5a'); ui.open(apps.lose, dirAt(0)); });

const stub = { region: () => false, get hover() { return null; }, dirty() {} };
const drawScreen = (t, app) => redraw(t, (x, w, h) => { x.scale(w / CW, h / CH); app.draw(x, stub, CW, CH); });
const drawScreens = () => { drawScreen(room.screens.laptop, apps.laptop); drawScreen(room.screens.measures, apps.measures); };

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now(), t = 0, screenT = 0;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw()); A.onPD(() => { ui.redraw(); drawScreens(); });
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (!paused) G.tick(dt);
  if (G.started && !G.over && !paused) {
    const sec = Math.ceil(G.left);
    if (sec !== lastSec) {
      lastSec = sec;
      room.setSign(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, sec <= 120 ? (sec % 2 ? '#ffb27a' : '#ff6a4a') : '#f6efe0');
      if (sec <= 60) sfx.tick();
      while (CHECKINS.length && sec <= CHECKINS[0][0]) sfx.speak(CHECKINS.shift()[1], { ring: true });
    }
  }
  flash = Math.max(0, flash - dt * 2.5);
  E.projMat.uniforms.fade.value = 1 - flash * 0.3;
  screenT += dt;
  if (screenT > 0.5) { screenT = 0; drawScreens(); }
  room.update(dt, t);
  ui.update(dt);
  subs.update(dt);
  sfx.update({ left: G.left, started: G.started && !G.over, paused });
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${G.started ? (G.over ? (G.won ? 'signed off' : "time's up") : `${Math.floor(Math.ceil(G.left) / 60)}:${String(Math.ceil(G.left) % 60).padStart(2, '0')} left`) : 'not started'}${paused ? ' · paused' : ''} · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hooks
window.__fc = {
  A, D, E, G, ui, apps, room, host, sfx, subs,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOf(id) { const m = room.hit.find((h) => h.userData.id === id); return E.dirToClient(centre(m)); },
  regionIds() { return ui.regions.map((r) => r.id); },
  clientOfRegion(id) { const r = ui.regions.find((rr) => rr.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
  panelClient(px, py) {
    const p = E.rig.children.find((c) => c.renderOrder === 901);
    const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld);
    return E.dirToClient(v);
  },
};

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
const __ANS = {
  questions: 'Profit → invest/fix · partly. Busy hours → rota · yes. Loyalty fee → app · partly. Bought together → deals · no. Reviews → fix one or all · no. Supplier rise → supplier · yes.',
  clean: 'Fix: site names, capitals, split row (or flag), missing price, £ prices, dates, supplier names/dates. Remove: X duplicates, zero qty. Flag: 9,999, −2, future visits, no home site.',
  model: 'Append · loyaltyId = customerId · expand visits · keep as "No loyalty ID" · Sites and Date tables',
  measures: `Third formula both times (${D.gbp(D.SPEND, 2)}, ${D.pc(D.LOY, 1)}) · "takings after discounts ÷ transactions" · "out of every 100 sales…"`,
  charts: 'Bar · Table or matrix · Card · Line · layout slots 1 to 6 in order',
  compare: D.STATEMENTS.map(([, a], i) => `${i + 1} ${['True', 'False', "Can't tell"][a]}`).join(' · '),
  signoff: 'Staff 10:00 to 13:00 and weekends · stop judging on the yearly total · start recording costs per café',
};
connectRemote(E, { id: 'fourcorners', title: 'Four Corners', chime: () => sfx.click(),
  state() {
    const H = Object.fromEntries(HINTS.map(([id, , hs]) => [id, hs]));
    return { phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing', timer: { left: G.left, total: G.total, label: 'Until 08:00' },
      caps: { pause: true, time: true, restart: true },
      steps: [...ORDER.map((k) => ({ name: CHECKS[k].title, done: !!G.found[k], hints: H[k], answer: __ANS[k] })), { name: 'Sign-off', done: G.won, hints: H.signoff, answer: __ANS.signoff }],
      info: [['Data', 'Real pack, ' + D.WEEK], ['Hints used in the game', String(G.hints.size)], ['Penalties', G.penalties ? Math.round(G.penalties) + ' s' : 'none']],
      actions: G.started ? [] : [{ id: 'start', label: 'Start the game' }] };
  },
  cmd(m) { if (m.cmd === 'pause') paused = !!m.on; else if (m.cmd === 'time') G.left = Math.max(5, G.left + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action' && m.id === 'start') { sfx.unlock(); sfx.good(); G.start(); } },
});
