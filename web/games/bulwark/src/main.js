import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI, CW, CH } from './ui.js';
import { createAudio } from './audio.js';
import { createApps } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createStations, DEF } from './stations.js';
import { buildCabin } from './cabin.js';
import { onLogo } from './logo.js';
import * as B from './bw.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI, rng } from './util.js';
import { homeButton } from './allgames.js';
const HOME_AT = [60, 904]; // where the All games button sits on the menu panel

const q = new URLSearchParams(location.search);
const seed = parseInt(q.get('seed'), 10) || 1 + Math.floor(Math.random() * 99999);
const MS = B.makeMissions(seed);
const RND = rng(seed * 7 + 1);
const E = createEngine({ bloom: 0.6, bloomRadius: 0.5, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur) => showSubtitle(who, text, dur),
});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- state
const ST = {
  seed, clock: 0, active: false, paused: false, mi: -1, missionTitle: '', shots: 0, reconUsed: false, medalsLine: '', results: [], failReason: '',
  map: { tool: 'measure', a: null, b: null, hover: null, lines: [], linePost: 'ALDER', lineBrg: 90, pins: [], grid: [0, 0, 0, 0, 0, 0], splashes: [], destroyed: [], recon: null },
  comp: { d: [0, 0, 0], ticket: null, cranking: 0, no: 0 },
  trav: { order: [0, 9, 0, 0], orderVal: 90, bearing: 90, moving: false },
  elev: { order: [0, 0, 0], orderVal: 0, elev: 0, moving: false },
  load: { breech: 'closed', shell: 'none', charges: 0, busy: false, busyT: 0, hoistT: 0 },
  fire: { circuit: false, safety: true },
  tele: [], inFlight: null, enemy: null, trainPhase: 0, started: false, over: false,
};
let audioStatus = null;

const cabin = buildCabin(); E.world.add(cabin.group);
const ui = createUI(E.rig);
const desk = setupDesktop(E, ui, { meshes: () => { try { return Object.values(stations.meshes); } catch (e) { return []; } } });
const host = {
  start() { if (ST.started) return; ST.started = true; ui.close(); sfx.unlock(); sfx.startMusic(); setupSound(); sfx.speak('c_intro', { style: 'guard', az: 52 }); setTimeout(() => startMission(0), 1500); },
  retry() { ui.close(); startMission(ST.mi); },
  restart() { const p = new URLSearchParams(location.search); p.delete('seed'); location.search = p.toString(); },
  skipMission() { if (ST.mi < 0) return; ui.close(); complete(true); },
  togglePause() { ST.paused = !ST.paused; sfx.click(); },
  menu() { sfx.click(); ui.open(apps.menu, dirAt(52)); },
  isMuted: () => sfx.muted, toggleMute() { sfx.toggleMute(); }, audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => sfx.directionPing(k * 45), k * 1100); },
  // map table
  mapTool(k) { ST.map.tool = k; sfx.click(); },
  mapClick(p) {
    const m = ST.map;
    if (m.tool === 'measure') { const s = stations.snap(p); if (!m.a || m.b) { m.a = s; m.b = null; } else m.b = s; sfx.fx('pencil'); }
    else if (m.tool === 'pin') { m.pins.push({ x: p.x, y: p.y }); if (m.pins.length > 6) m.pins.shift(); sfx.fx('pencil'); }
  },
  linePost(k) { ST.map.linePost = k; sfx.click(); },
  lineBrg(d) { ST.map.lineBrg = (ST.map.lineBrg + d + 360) % 360; sfx.click(); },
  lineDraw() { const m = ST.map; m.lines.push({ post: m.linePost, brg: m.lineBrg }); if (m.lines.length > 4) m.lines.shift(); sfx.fx('pencil'); },
  lineDel(i) { ST.map.lines.splice(i, 1); sfx.click(); },
  gridDigit(i, d) { ST.map.grid[i] = (ST.map.grid[i] + d + 10) % 10; sfx.fx('tick'); },
  pinGrid() { const g = ST.map.grid, e = g[0] * 100 + g[1] * 10 + g[2], n = g[3] * 100 + g[4] * 10 + g[5]; ST.map.pins.push(B.fromGrid(e, n)); if (ST.map.pins.length > 6) ST.map.pins.shift(); sfx.fx('pencil'); },
  pinCross() { const c = stations.crossing(); if (c) { ST.map.pins.push(c); if (ST.map.pins.length > 6) ST.map.pins.shift(); sfx.fx('pencil'); } },
  mapClear() { Object.assign(ST.map, { a: null, b: null, lines: [], pins: [] }); sfx.click(); },
  // ballistic computer
  compDigit(i, d) { ST.comp.d[i] = (ST.comp.d[i] + d + 10) % 10; sfx.fx('tick'); },
  crank() { if (ST.comp.cranking > 0) return; ST.comp.cranking = 1.6; sfx.fx('crank'); },
  // traverse and elevation
  travDigit(i, d) { const o = ST.trav.order; if (i === 0) o[0] = (o[0] + d + 4) % 4; else if (i === 3) o[3] = (o[3] + 1) % 2; else o[i] = (o[i] + d + 10) % 10; ST.trav.orderVal = ((o[0] * 100 + o[1] * 10 + o[2] + o[3] * 0.5) % 360); sfx.fx('tick'); },
  travGo() { if (ST.trav.moving) return; if (Math.abs(angDiff(ST.trav.orderVal, ST.trav.bearing)) < 0.01) { sfx.click(); return; } ST.trav.moving = true; sfx.fx('clunk', 130); },
  elevDigit(i, d) { const o = ST.elev.order; if (i === 0) o[0] = (o[0] + d + 5) % 5; else o[i] = (o[i] + d + 10) % 10; ST.elev.orderVal = clamp(o[0] * 10 + o[1] + o[2] / 10, 0, 45); sfx.fx('tick'); },
  elevGo() { if (ST.elev.moving || Math.abs(ST.elev.orderVal - ST.elev.elev) < 0.01) { sfx.click(); return; } ST.elev.moving = true; sfx.fx('clunk', 270); },
  // loading
  breech() { const L = ST.load; if (L.busy) return; L.busy = true; L.busyT = 0.7; L.next = L.breech === 'open' ? 'closed' : 'open'; sfx.fx('breech', 205); },
  hoist() { const L = ST.load; if (L.busy || L.breech !== 'open' || L.shell !== 'none') return; L.shell = 'hoisting'; L.hoistT = 2; L.busy = true; sfx.fx('hoist', 230); },
  ram() { const L = ST.load; if (L.busy || L.shell !== 'hoisted') return; L.busy = true; L.busyT = 0.6; L.next = 'ram'; sfx.fx('ram', 200); },
  charge(d) { const L = ST.load; L.charges = clamp(L.charges + d, 0, B.MAX_CHARGES); sfx.fx('bag', 230); },
  // fire control
  circuit() { ST.fire.circuit = !ST.fire.circuit; sfx.fx('switch', 310); },
  safety() { ST.fire.safety = !ST.fire.safety; sfx.fx('switch', 310); },
  fire() { fire(); },
  recon() {
    if (ST.reconUsed || !ST.active) return;
    ST.reconUsed = true; const t = MS[ST.mi].target;
    print('RECON FLIGHT REQUESTED. Plane on its way…', 'report');
    setTimeout(() => { ST.map.recon = { x: t.x + (RND() - 0.5) * 0.16, y: t.y + (RND() - 0.5) * 0.16 }; print(`RECON: target spotted near grid ${B.gridRef(ST.map.recon)}. Marked on the map table.`, 'good'); sfx.fx('plane'); }, 4000);
  },
};
const stations = createStations(E.rig, ST, host);
const apps = createApps(ST, MS, sfx, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }
const angDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;

// ---------------------------------------------------------------- teleprinter
function print(text, kind = 'report') { ST.tele.push({ text, kind, shown: 0 }); if (ST.tele.length > 40) ST.tele.splice(0, ST.tele.length - 40); }
let printClack = 0, bellDue = true;
function teleUpdate(dt) {
  const L = ST.tele.find((l) => l.shown < l.text.length);
  if (!L) { bellDue = true; return; }
  if (bellDue) { bellDue = false; sfx.fx('bell', 52); }
  L.shown = Math.min(L.text.length, L.shown + dt * 55);
  printClack -= dt; if (printClack <= 0) { printClack = 0.075; sfx.fx('clack', 52); }
}

// ---------------------------------------------------------------- missions
function medalFor(shots, recon) { let m = shots <= 2 ? 3 : shots <= 4 ? 2 : 1; if (recon) m = Math.min(m, 2); return m; }
function medalsLine() { return 'Medals: ' + MS.map((m, i) => { const r = ST.results[i]; return r ? ['', 'bronze', 'silver', 'gold'][r.medal] : '–'; }).join('  ·  '); }
function startMission(i) {
  const m = MS[i];
  ST.mi = i; ST.missionTitle = `Order ${i + 1}: ${m.title}`; ST.clock = 0; ST.shots = 0; ST.reconUsed = false; ST.map.recon = null; ST.map.splashes = [];
  ST.inFlight = null; ST.enemy = m.kind === 'tri' ? { next: 50, idx: 0 } : null; ST.trainPhase = m.kind === 'train' ? 1 : 0;
  ST.active = true; ST.over = false; cabin.alarm(false);
  print('— — — — — — — — — —', 'report');
  m.orders.forEach((t, k) => print(t, k === 0 ? 'order' : k === 2 && m.kind === 'grid' ? 'order' : 'report'));
  sfx.speak(m.voice, { style: 'guard', az: 52 });
  ST.medalsLine = medalsLine();
}
function complete(skipped) {
  const m = MS[ST.mi];
  ST.active = false; ST.enemy = null; cabin.alarm(false);
  ST.results[ST.mi] = { medal: skipped ? 0 : medalFor(ST.shots, ST.reconUsed), shots: ST.shots, recon: ST.reconUsed };
  ST.map.destroyed.push({ ...m.target, name: m.kind === 'train' ? 'train' : m.target.name });
  ST.medalsLine = medalsLine();
  if (!skipped) { print(`TARGET DESTROYED. ${m.target.name.toUpperCase()} IS GONE. ${['', 'Bronze', 'Silver', 'Gold'][ST.results[ST.mi].medal]} medal.`, 'good'); sfx.speak('c_hit', { style: 'guard', az: 52 }); }
  if (ST.mi + 1 < MS.length) setTimeout(() => startMission(ST.mi + 1), skipped ? 300 : 7000);
  else setTimeout(() => { ST.over = true; sfx.endGame(true); sfx.win(); sfx.speak('c_win', { style: 'guard', az: 0 }); ui.open(apps.win, dirAt(0)); }, skipped ? 300 : 5000);
}
function failMission(reason) {
  if (!ST.active) return;
  ST.active = false; ST.failReason = reason; ST.inFlight = null; cabin.alarm(false);
  print('BULWARK HIT. WITHDRAW AND RE-POSITION.', 'alert');
  sfx.speak('c_fail', { style: 'guard', az: 52 });
  setTimeout(() => ui.open(apps.fail, dirAt(0)), 2500);
}

// ---------------------------------------------------------------- firing
function fire() {
  const L = ST.load, F = ST.fire;
  if (!(L.breech === 'closed' && L.shell === 'rammed' && L.charges > 0 && !ST.trav.moving && !ST.elev.moving && F.circuit && !F.safety && !ST.inFlight && ST.active)) return;
  const imp = B.shoot(ST.trav.bearing, ST.elev.elev, L.charges, RND);
  ST.inFlight = { left: imp.flight, imp };
  ST.shots++;
  Object.assign(L, { shell: 'none', charges: 0 });
  F.safety = true;
  sfx.fx('boom'); cabin.fire(); shake = 1; flash = 1;
  print(`SHOT ${ST.shots} AWAY at ${B.clockStr(ST.clock)}. Bearing ${B.fmtBrg(ST.trav.bearing)}, elevation ${ST.elev.elev.toFixed(1)}°. Flight ${imp.flight.toFixed(1)} s.`, 'report');
}
function impact(imp) {
  const m = MS[ST.mi];
  ST.map.splashes.push({ x: imp.x, y: imp.y });
  sfx.fx('distant');
  if (m.kind === 'train') {
    const T = ST.trainPhase === 1 ? m.trainAt : m.secondAt, lcName = ST.trainPhase === 1 ? m.lc : m.other, lc = B.CROSSINGS[lcName];
    const r = B.splashReport(imp, lc), dt = ST.clock - T;
    if (r.miss <= m.target.radius && Math.abs(dt) <= 4) { ST.map.destroyed.push({ ...lc, name: 'train' }); complete(false); return; }
    if (r.miss <= m.target.radius) { print(`SPOTTER: shell hit ${lcName} ${Math.abs(dt).toFixed(1)} s ${dt < 0 ? 'BEFORE the train arrived' : 'AFTER the train had passed'}.`, 'alert'); return; }
    report(r, lcName); return;
  }
  const r = B.splashReport(imp, m.target);
  if (r.miss <= m.target.radius) { complete(false); return; }
  report(r);
}
function report(r, what) {
  const R = B.distKm(B.NEST, MS[ST.mi].target) * 1000, ang = (Math.atan2(Math.abs(r.across), R) * 180) / Math.PI;
  const along = r.along === 0 ? 'on range' : `${Math.abs(r.along)} m ${r.along > 0 ? 'LONG' : 'SHORT'}`;
  const across = Math.abs(r.across) < 10 ? 'on line' : `${Math.abs(r.across)} m ${r.across > 0 ? 'RIGHT' : 'LEFT'} (about ${(Math.round(ang * 2) / 2).toFixed(1)}°)`;
  print(`SPOTTER: SPLASH ${along}, ${across}${what ? ' of ' + what : ''}. Correct and fire again.`, 'alert');
  sfx.speak('c_miss', { style: 'guard', az: 52 });
}

// ---------------------------------------------------------------- enemy salvos (order 2) and the train (order 3)
const SALVO = [1100, 800, 520, 300, 140, 0];
function enemyUpdate() {
  const e = ST.enemy; if (!e || !ST.active) return;
  if (ST.clock < e.next) return;
  const d = SALVO[Math.min(e.idx, SALVO.length - 1)];
  e.idx++; e.next = ST.clock + 42;
  sfx.fx('incoming', d);
  setTimeout(() => {
    if (!ST.active) return;
    if (d === 0) { shake = 1.6; flash = 1.4; cabin.shake(1.4); failMission('The enemy battery found its range before you found it. Next time: draw both bearing lines, pin where they cross, and get a shell away quickly.'); return; }
    shake = Math.min(1.2, 300 / d); cabin.shake(Math.min(1, 400 / d)); cabin.alarm(d < 600);
    print(`ENEMY SALVO landed ${d} m from BULWARK. They are closing in!`, 'alert');
    if (e.idx === 1) sfx.speak('c_incoming', { style: 'guard', az: 52 });
  }, 1700);
}
function trainUpdate() {
  const m = MS[ST.mi]; if (!m || m.kind !== 'train' || !ST.active) return;
  if (ST.trainPhase === 1 && ST.clock > m.trainAt + 6) { ST.trainPhase = 2; print(`SPOTTER: the train crossed ${m.lc} untouched. It reaches ${m.other} at 14:38:30. Last chance!`, 'alert'); sfx.speak('c_train', { style: 'guard', az: 52 }); sfx.fx('train'); }
  else if (ST.trainPhase === 2 && ST.clock > m.secondAt + 6) { ST.trainPhase = 3; failMission('The armoured train got through both crossings. Next time: set everything up early, then fire at the crossing time minus the flight time on the ticket.'); }
  if (ST.trainPhase === 1 && Math.abs(ST.clock - m.trainAt) < 0.05) sfx.fx('train');
}

// ---------------------------------------------------------------- machinery
let shake = 0, flash = 0;
function machinery(dt) {
  const t = ST.trav, e = ST.elev, L = ST.load, c = ST.comp;
  if (t.moving) { const d = angDiff(t.orderVal, t.bearing), step = 6 * dt; if (Math.abs(d) <= step) { t.bearing = t.orderVal; t.moving = false; sfx.fx('clunk', 130); } else t.bearing = (t.bearing + Math.sign(d) * step + 360) % 360; }
  if (e.moving) { const d = e.orderVal - e.elev, step = 3 * dt; if (Math.abs(d) <= step) { e.elev = e.orderVal; e.moving = false; sfx.fx('clunk', 270); } else e.elev += Math.sign(d) * step; }
  if (c.cranking > 0) { c.cranking -= dt; if (c.cranking <= 0) { c.cranking = 0; const r = c.d[0] * 1000 + c.d[1] * 100 + c.d[2] * 10; const tk = B.solve(r); c.no++; c.ticket = tk ? { ...tk, no: c.no } : { range: r, bad: true, no: c.no }; sfx.fx('ticket', 92); } }
  if (L.busy && L.shell === 'hoisting') { L.hoistT -= dt; if (L.hoistT <= 0) { L.shell = 'hoisted'; L.busy = false; sfx.fx('clunk', 230); } }
  else if (L.busy) { L.busyT -= dt; if (L.busyT <= 0) { L.busy = false; if (L.next === 'ram') L.shell = 'rammed'; else L.breech = L.next; } }
  if (ST.inFlight) { ST.inFlight.left -= dt; if (ST.inFlight.left <= 0) { const imp = ST.inFlight.imp; ST.inFlight = null; impact(imp); } }
  cabin.setBearing(t.bearing); cabin.setElevation(e.elev); cabin.setBreech(L.breech === 'open', L.shell === 'rammed');
}
const motors = {};
function setupSound() { if (!motors.trav) { motors.trav = sfx.motor('traverse'); motors.elev = sfx.motor('hydraulic'); } }
function soundUpdate() {
  if (motors.trav) motors.trav.set(140, ST.trav.moving ? 0.6 : 0);
  if (motors.elev) motors.elev.set(250, ST.elev.moving ? 0.5 : 0);
}

// ---------------------------------------------------------------- pointer
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (desk.active) desk.hover(!ui.app && !!desk.hitMesh(dir));
  if (ui.app) { ui.move(dir); ui.pointer(dir, null); return; }
  stations.move(dir); ui.pointer(dir, null);
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  if (desk.click(dir)) return;
  if (!ST.started) return;
  stations.click(dir);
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

// ---------------------------------------------------------------- subtitles (above the map, and above the breech)
const subT = canvasTex(1800, 220);
const subMat = new THREE.MeshBasicMaterial({ map: subT, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
[[0, 2.5, 1.05], [180, 2.5, 1.05]].forEach(([az, d, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4 * 220 / 1800), subMat); m.renderOrder = 950; m.position.copy(dirAt(az)).multiplyScalar(d); m.position.y = y; m.lookAt(0, y, 0); E.rig.add(m); });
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
    redraw(subT, (x, w, h) => { x.clearRect(0, 0, w, h); rr(x, 0, 0, w, h, 26, 'rgba(10,10,6,0.85)'); fitT(x, cur.who, w / 2, 44, w - 80, 34, '#e8b850', 700, 'center'); const n = wrap(x, cur.line, 0, 0, w - 120, 46, 54, null, 600); wrap(x, cur.line, w / 2, 120 - (n - 1) * 27 + 12, w - 120, 46, 54, '#ffffff', 600, UI, 'center'); });
  }
  subMat.opacity += ((cur ? 1 : 0) - subMat.opacity) * Math.min(1, dt * 6);
  if (!cur && subMat.opacity < 0.02) subShown = null;
}

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now(), gt = 0;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
cabin.setBearing(ST.trav.bearing);
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; gt += dt;
  if (ST.started && !ST.paused) {
    if (ST.active) ST.clock += dt;
    machinery(dt); enemyUpdate(); trainUpdate();
  }
  teleUpdate(dt);
  cabin.update(dt);
  shake = Math.max(0, shake - dt * 2.2); flash = Math.max(0, flash - dt * 4);
  E.world.position.set((Math.random() - 0.5) * 0.05 * shake, (Math.random() - 0.5) * 0.04 * shake, (Math.random() - 0.5) * 0.05 * shake);
  E.projMat.uniforms.flashCol.value.setRGB(1, 0.62, 0.3); E.projMat.uniforms.flash.value = flash * 0.22;
  const m = MS[ST.mi];
  sfx.update({ left: 999, total: 999, elapsed: gt, over: ST.over, level: !ST.started ? 0 : ST.enemy && ST.enemy.idx >= 3 ? 3 : ST.enemy || (m && m.kind === 'train' && ST.clock > m.trainAt - 60) ? 2 : 1 });
  soundUpdate();
  subUpdate(dt);
  stations.update(gt);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${ST.missionTitle || 'not started'} · ${B.clockStr(ST.clock)} · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__bw = {
  E, ST, MS, B, ui, apps, sfx, stations, host, cabin, DEF,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); if (!r) return null; const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3(((r.x + r.w / 2) / CW - 0.5) * p.geometry.parameters.width, (0.5 - (r.y + r.h / 2) / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  clientOn(st, id) { const r = stations.regions(st).find((rr2) => rr2.id === id); return r ? E.dirToClient(stations.pointOn(st, r.x + r.w / 2, r.y + r.h / 2)) : null; },
  ids(st) { return stations.regions(st).map((r) => r.id); },
  clientOfMap(p) { return E.dirToClient(stations.mapPoint(p)); },
};

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
function __bwAns(m) {
  try { const tg = m.target, brg = B.bearingTo(B.NEST, tg), rng = Math.round((B.distKm(B.NEST, tg) * 1000) / 10) * 10, tk = B.solve(rng);
    return [m.kind === 'train' ? `level crossing ${m.lc}` : m.target.name, 'grid ' + B.gridRef(tg), 'bearing ' + B.fmtBrg(brg), `range ${rng.toLocaleString('en-GB')} m`, tk ? `ticket ${tk.elev.toFixed(1)}°, ${tk.charges} charges, ${tk.flight.toFixed(1)} s` : ''].filter(Boolean).join(' · ');
  } catch (e) { return ''; }
}
connectRemote(E, { id: 'bulwark', title: 'Bulwark', chime: () => sfx.click(),
  state() {
    return { phase: !ST.started ? 'intro' : ST.over ? 'won' : ST.paused ? 'paused' : 'playing', untimed: ST.mi >= 0 ? ST.missionTitle : 'Not timed',
      caps: { pause: true, restart: true },
      steps: MS.map((m, i) => ({ name: `Order ${i + 1}: ${m.title}`, done: !!ST.results[i], hints: [], answer: __bwAns(m) })),
      info: [['Shots this order', String(ST.shots)], ['Medals', ST.medalsLine.replace('Medals: ', '') || '–']],
      actions: !ST.started ? [{ id: 'start', label: 'Start' }] : [{ id: 'skip', label: 'Skip this order', confirm: true }, { id: 'retry', label: 'Retry this order', confirm: true }] };
  },
  cmd(m) { if (m.cmd === 'pause') ST.paused = !!m.on; else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action') { if (m.id === 'start') host.start(); else if (m.id === 'skip') host.skipMission(); else if (m.id === 'retry') host.retry(); } },
});
