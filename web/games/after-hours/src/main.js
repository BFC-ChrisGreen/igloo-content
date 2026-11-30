import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI, CW, CH } from './ui.js';
import { createAudio } from './audio.js';
import { createApps } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createStations, DEF } from './stations.js';
import { buildSchool } from './school.js';
import { onLogo } from './logo.js';
import * as D from './data.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI } from './util.js';
import { homeButton } from './allgames.js';
const HOME_AT = [60, 904]; // where the All games button sits on the menu panel

const q = new URLSearchParams(location.search);
const E = createEngine({ bloom: 0.45, bloomRadius: 0.5, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur) => showSubtitle(who, text, dur),
});

// ---------------------------------------------------------------- state
const ST = {
  started: false, paused: false, over: false, t: 0, time: D.TOTAL_MIN * 60, timeAtWin: 0,
  mistakes: 0, hintsUsed: 0, flashT: 0, lowWarned: false, halfSaid: false,
  solved: {}, entry: {}, bad: {}, hintLvl: {}, hintSel: null,
};
const school = buildSchool(); E.world.add(school.group);
const ui = createUI(E.rig);
const desk = setupDesktop(E, ui, { meshes: () => { try { return Object.values(stations.meshes); } catch (e) { return []; } } });
let audioStatus = null;
const say = (id) => sfx.speak(id, { style: 'pa', az: 0 });
const azOf = (id) => (DEF[id] || DEF.door).az;

const host = {
  start() {
    if (ST.started) return; ST.started = true; ui.close(); sfx.unlock(); sfx.startMusic();
    sfx.fx('chime', 0); setTimeout(() => say('intro'), 900);
  },
  restart() { location.reload(); },
  menu() { sfx.click(); ui.open(apps.menu, dirAt(0)); },
  togglePause() { ST.paused = !ST.paused; sfx.click(); },
  addTime(s) { ST.time += s; sfx.click(); },
  skipStep() { ui.close(); const p = D.PUZZLES.find((z) => !ST.solved[z.id]); if (p) solve(p.id); else { ST.entry.exit = D.EXIT_CODE; escape(); } },
  isMuted: () => sfx.muted, toggleMute() { sfx.toggleMute(); }, audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  hint(id) {
    ST.hintSel = id; const lvl = ST.hintLvl[id] || 0;
    if (lvl < 2) { ST.hintLvl[id] = lvl + 1; ST.hintsUsed++; }
    sfx.fx('card', 0);
  },
  key(id, k) {
    if (ST.over || (id !== 'exit' && ST.solved[id])) return;
    const az = azOf(id), len = id === 'exit' ? 6 : D.PUZZLES.find((p) => p.id === id).len;
    ST.bad[id] = 0;
    const e = ST.entry[id] || '';
    if (k === 'CLR') { ST.entry[id] = ''; sfx.click(); return; }
    if (k === 'ENTER') {
      if (!e.length) return;
      if (id === 'exit') { if (e === D.EXIT_CODE) escape(); else wrong('exit'); return; }
      const p = D.PUZZLES.find((z) => z.id === id);
      if (e === p.answer) solve(id); else wrong(id);
      return;
    }
    if (e.length < len) { ST.entry[id] = e + k; sfx.fx('beep', az); }
  },
};
function wrong(id) {
  ST.time -= 30; ST.mistakes++; ST.flashT = 1.5; ST.bad[id] = 1.2; ST.entry[id] = '';
  sfx.fx('denied', azOf(id));
}
function solve(id) {
  ST.solved[id] = true; ST.entry[id] = D.PUZZLES.find((p) => p.id === id).answer;
  sfx.fx('unlock', azOf(id)); sfx.good(); stations.touch();
  const n = D.PUZZLES.filter((p) => ST.solved[p.id]).length;
  if (n === 3 && !ST.halfSaid) { ST.halfSaid = true; setTimeout(() => say('half'), 1200); }
  if (n === 6) setTimeout(() => say('allsix'), 1200);
}
function escape() {
  if (ST.over) return;
  ST.over = true; ST.timeAtWin = ST.time; ST.entry.exit = D.EXIT_CODE;
  sfx.fx('unlock', 0); setTimeout(() => sfx.fx('bigDoor'), 400); sfx.endGame(true); sfx.win();
  setTimeout(() => say('win'), 1200);
  setTimeout(() => ui.open(apps.win, dirAt(0)), 2500);
}
function alarm() {
  if (ST.over) return;
  ST.over = true; ST.alarm = true; sfx.fx('bell'); sfx.endGame(false);
  setTimeout(() => say('lose'), 4500);
  setTimeout(() => ui.open(apps.lose, dirAt(0)), 6000);
}
const stations = createStations(E.rig, ST, host);
const apps = createApps(ST, sfx, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }

// ---------------------------------------------------------------- pointer
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (desk.active) desk.hover(!ui.app && !!desk.hitMesh(dir));
  if (ui.app) { ui.move(dir); ui.pointer(dir, null); return; }
  stations.move(dir);
  const id = dir && stations.hoverLabel(dir);
  ui.pointer(dir, id === 'menu' ? 'Facilitator menu' : null);
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  if (desk.click(dir)) return;
  if (!ST.started) return;
  if (ST.over && !(stations.hoverLabel(dir) === 'menu')) return;
  if (stations.click(dir)) stations.touch();
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY); downAt = null; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.key === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); }
  if (e.key === 'F2' && !DESKTOP) { q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); e.preventDefault(); }
  if (e.key === 'F3' && PREVIEW) { E.pView.outside = !E.pView.outside; e.preventDefault(); }
});

// ---------------------------------------------------------------- subtitles (above the windscreen and above the cabin aisle)
const subT = canvasTex(1800, 220);
const subMat = new THREE.MeshBasicMaterial({ map: subT, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
[[0, 2.5, 0.95], [120, 2.5, 0.95], [240, 2.5, 0.95]].forEach(([az, d, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4 * 220 / 1800), subMat); m.renderOrder = 950; m.position.copy(dirAt(az)).multiplyScalar(d); m.position.y = y; m.lookAt(0, y, 0); E.rig.add(m); });
let subQueue = [], subUntil = 0, subShown = null;
function showSubtitle(who, text, dur) {
  if (who === null) { subQueue = []; subUntil = 0; return; }
  const parts = text.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g).map((p) => p.trim()).filter(Boolean), chunks = [];
  for (const p of parts) { const last = chunks[chunks.length - 1]; if (last && (last + ' ' + p).length < 90) chunks[chunks.length - 1] = last + ' ' + p; else chunks.push(p); }
  const total = chunks.reduce((a, c) => a + c.length, 0);
  let t = performance.now();
  subQueue = chunks.map((c) => { const d = (c.length / total) * dur * 1000; const e = { who, line: c, from: t, to: t + d }; t += d; return e; });
  subUntil = t + 600;
}
function subUpdate(dt) {
  const now = performance.now(), cur = subQueue.find((e) => now >= e.from && now < e.to) || (now < subUntil ? subQueue[subQueue.length - 1] : null);
  if (cur && cur !== subShown) {
    subShown = cur;
    redraw(subT, (x, w, h) => { x.clearRect(0, 0, w, h); rr(x, 0, 0, w, h, 26, 'rgba(6,10,14,0.85)'); fitT(x, cur.who, w / 2, 44, w - 80, 34, '#f2cc2a', 700, 'center'); const n = wrap(x, cur.line, 0, 0, w - 120, 46, 54, null, 600); wrap(x, cur.line, w / 2, 120 - (n - 1) * 27 + 12, w - 120, 46, 54, '#ffffff', 600, UI, 'center'); });
  }
  subMat.opacity += ((cur ? 1 : 0) - subMat.opacity) * Math.min(1, dt * 6);
  if (!cur && subMat.opacity < 0.02) subShown = null;
}

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now(), gt = 0;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; gt += dt;
  ST.t += dt;
  if (ST.started && !ST.paused && !ST.over) {
    ST.time -= dt;
    if (ST.time <= 300 && !ST.lowWarned) { ST.lowWarned = true; say('low'); }
    if (ST.time <= 0) { ST.time = 0; alarm(); }
  }
  ST.flashT = Math.max(0, ST.flashT - dt);
  for (const k in ST.bad) ST.bad[k] = Math.max(0, ST.bad[k] - dt);
  school.update(dt, gt, ST.alarm);
  sfx.update({ left: ST.time, total: D.TOTAL_MIN * 60, elapsed: gt, over: ST.over, level: !ST.started ? 0 : null });
  subUpdate(dt);
  stations.update(gt);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${Math.ceil(ST.time)} s · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__ah = {
  E, ST, D, ui, apps, sfx, stations, host, DEF,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); if (!r) return null; const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3(((r.x + r.w / 2) / CW - 0.5) * p.geometry.parameters.width, (0.5 - (r.y + r.h / 2) / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  clientOn(st, id) { const r = stations.regions(st).find((rr2) => rr2.id === id); return r ? E.dirToClient(stations.pointOn(st, r.x + r.w / 2, r.y + r.h / 2)) : null; },
  ids(st) { return stations.regions(st).map((r) => r.id); },
};

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
connectRemote(E, { id: 'afterhours', title: 'After Hours', chime: () => sfx.click(),
  state() {
    return { phase: !ST.started ? 'intro' : ST.over ? (ST.alarm ? 'lost' : 'won') : ST.paused ? 'paused' : 'playing', timer: { left: ST.time, total: D.TOTAL_MIN * 60 },
      caps: { pause: true, time: true, restart: true },
      steps: D.PUZZLES.map((p) => ({ name: `${p.place}: ${p.topic}`, done: !!ST.solved[p.id], hints: p.hints || [], answer: `${p.answer} (gives ${p.colour} ${p.digit})` })).concat([{ name: 'Exit door', done: ST.over && !ST.alarm, answer: D.EXIT_CODE }]),
      info: [['Wrong answers', String(ST.mistakes)], ['Hints used in the game', String(ST.hintsUsed)]],
      actions: !ST.started ? [{ id: 'start', label: 'Start' }] : ST.over ? [] : [{ id: 'skip', label: 'Solve the next lock', confirm: true }] };
  },
  cmd(m) { if (m.cmd === 'pause') ST.paused = !!m.on; else if (m.cmd === 'time') ST.time = Math.max(5, ST.time + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action') { if (m.id === 'start') host.start(); else if (m.id === 'skip') host.skipStep(); } },
});
