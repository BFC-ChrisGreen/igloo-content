import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI, CW, CH } from './ui.js';
import { createApps } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { createConsoles } from './console.js';
import { buildMuseum, animateFigure } from './level.js';
import * as HS from './heist.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI } from './util.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [1172, 3]; // in the title bar, where this menu has room

const { tc, tileOf, TILE } = HS;
const q = new URLSearchParams(location.search);
const seed = parseInt(q.get('seed'), 10) || 1 + Math.floor(Math.random() * 99999);
const H = HS.makeHeist(seed);
const E = createEngine({ bloom: 0.55, bloomRadius: 0.45, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur, bark) => showSubtitle(who, text, dur, bark),
});
const rad = (d) => (d * Math.PI) / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- state
const TOTAL = (parseFloat(q.get('time')) || 12) * 60;
const G = { started: false, over: false, won: false, reason: null, elapsed: 0, caught: 0, alarmed: false, wrong: 0 };
const S = {
  seed, codes: H.codes, solo: q.get('solo') === '1', left: TOTAL, elapsed: 0, alert: 0, seenBy: null, alarm: false, alarmLeft: 75,
  objective: 'Waiting for the crew. The hacker presses START on the screen at the back.', torchOn: false, crouch: false, jewelTaken: false, padName: null,
  thief: { x: tc(HS.START[0]) + 0.6, z: tc(HS.START[1]), h: 90 }, doors: { d1: false, d2: false }, sensorOn: true,
  laserOff: 0, laserCool: 0, get lasersOn() { return this.laserOff <= 0; },
  phones: Object.fromEntries(HS.PHONES.map((p) => [p.id, { ringing: false, cool: 0 }])),
  cams: Object.fromEntries(HS.CAMERAS.map((c) => [c.id, { yaw: c.h, looped: false, loop: 0, cool: 0, seeing: false, flick: 0 }])),
  guards: [], soloPath: null, cp: 0,
};
const grid = HS.makeGrid((id) => S.doors[id]);
const CPS = [[2, 2], [12, 3], [17, 8], [10, 10]];
let paused = false, grace = 0, audioStatus = null;
const said = {};

// ---------------------------------------------------------------- world: the museum moves around the thief
const M = buildMuseum(H);
const pivot = new THREE.Group(); E.world.add(pivot); pivot.add(M.root);
const ui = createUI(E.rig);
const desk = setupDesktop(E, ui, { meshes: () => [], blockKeys: () => { try { return G.started && !G.over; } catch (e) { return false; } } });
const host = {
  start() { if (G.started) return; G.started = true; ui.close(); sfx.unlock(); sfx.startMusic(); sfx.speak('h_start', { style: 'system' }); hooks.setupSound(); },
  setSolo(v) { S.solo = v; S.soloPath = null; sfx.click(); consoles.redraw(); },
  restart() { const p = new URLSearchParams(location.search); p.delete('seed'); if (S.solo) p.set('solo', '1'); else p.delete('solo'); location.search = p.toString(); },
  togglePause() { paused = !paused; sfx.click(); },
  isPaused: () => paused,
  toggleMute() { sfx.toggleMute(); },
  isMuted: () => sfx.muted,
  audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => { showMarker(k * 45); sfx.directionPing(k * 45); }, k * 1100); setTimeout(() => showMarker(null), 8 * 1100); },
  directionPing() { showMarker(0); sfx.directionPing(0); setTimeout(() => showMarker(null), 1200); },
  pad: () => (pad.gp ? { id: pad.gp.id, axes: pad.gp.axes, buttons: pad.gp.buttons.map((b) => b.pressed) } : null),
  menu() { sfx.click(); consoles.kp.open = null; ui.open(apps.menu, dirAt(180)); },
  skip() { const n = Math.min(CPS.length - 1, S.cp + 1); if (n >= 1) openDoor('d1', true); if (n >= 3) openDoor('d2', true); S.cp = n; respawn(); sfx.click(); },
  // hacker systems
  openKeypad(id) { sfx.click(); consoles.kp.open = id; consoles.kp.val = ''; },
  keypad(k) {
    const kp = consoles.kp;
    if (k === 'cancel') { kp.open = null; sfx.click(); return; }
    if (k === 'CLR') { kp.val = ''; sfx.click(); return; }
    if (k === 'OK') {
      const want = kp.open === 'pin' ? S.codes.pin : S.codes[kp.open];
      if (kp.val === want) {
        if (kp.open === 'pin') { S.sensorOn = false; sfx.good(); sfx.speak('h_sensor', { style: 'system' }); }
        else { openDoor(kp.open); sfx.speak('h_door', { style: 'system' }); }
        kp.open = null;
      } else { G.wrong++; sfx.error(); if (!S.alarm) S.alert = Math.min(95, S.alert + 20); sfx.speak('h_denied', { style: 'system' }); kp.val = ''; }
      return;
    }
    if (kp.val.length < 4) { kp.val += k; sfx.key(); }
  },
  loop(id) { const c = S.cams[id]; if (c.looped || c.cool > 0 || !G.started) return; c.looped = true; c.loop = 15; sfx.fx('static', 212); sfx.speak('h_loop', { style: 'system' }); },
  lasersOff() { if (S.laserOff > 0 || S.laserCool > 0 || !G.started) return; S.laserOff = 8; sfx.speak('h_lasers', { style: 'system' }); sfx.fx('zap', 148); },
  ring(id) {
    const ph = S.phones[id]; if (ph.ringing || ph.cool > 0 || !G.started) return;
    ph.ringing = true; ph.left = 9; ph.cool = 25; audioPhones[id] && audioPhones[id].ring(9);
    sfx.click();
    // the closest guard walks over to answer it
    const P = HS.PHONES.find((p) => p.id === id);
    let best = null;
    for (const g of guards) { if (g.state === 'chase') continue; const pth = grid.path(tileOf(g.x), tileOf(g.z), P.tx, P.ty); if (pth && (!best || pth.length < best.p.length)) best = { g, p: pth }; }
    if (best && best.p.length < 22) { best.g.state = 'tophone'; best.g.phone = id; best.g.targets = best.p.map(([tx, ty]) => [tc(tx), tc(ty)]); }
  },
  // solo mode: the hacker's map moves the thief
  soloGo(tx, ty) { const p = grid.path(tileOf(S.thief.x), tileOf(S.thief.z), tx, ty); if (p) { S.soloPath = p; sfx.click(); } else sfx.error(); },
  soloUse() { useAction(); },
  soloCrouch() { S.crouch = !S.crouch; sfx.click(); },
  soloTorch() { toggleTorch(); },
};
const consoles = createConsoles(E.rig, S, host);
const apps = createApps(G, S, sfx, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }
const hooks = { setupSound() {} };

// ---------------------------------------------------------------- input: controller (Gamepad API) and keyboard for laptop testing
const pad = { gp: null, prev: [], rumbleT: 0 };
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.key === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); }
  if (e.key === 'F2' && !DESKTOP) { q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); e.preventDefault(); }
  if (e.key === 'F3' && PREVIEW) { E.pView.outside = !E.pView.outside; e.preventDefault(); }
  if (e.code === 'Space') { press('A'); e.preventDefault(); }
  if (e.code === 'KeyF') press('Y');
  if (e.code === 'KeyC' || e.code === 'ShiftLeft') press('B');
});
addEventListener('keyup', (e) => keys.delete(e.code));
function pollPad() {
  let gp = null;
  try { const list = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of list) if (g && g.connected !== false) { gp = g; break; } } catch (e) { gp = null; }
  pad.gp = gp; S.padName = gp ? gp.id : null;
  if (!gp) return { mx: 0, my: 0, turn: 0 };
  const b = gp.buttons.map((x) => x.pressed), was = pad.prev;
  const edge = (i) => b[i] && !was[i];
  if (edge(0)) press('A');
  if (edge(1)) press('B');
  if (edge(3)) press('Y');
  if (edge(2)) press('X');
  if (edge(9)) press('START');
  if (edge(14)) S.thief.h -= 45;
  if (edge(15)) S.thief.h += 45;
  pad.prev = b;
  const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
  return { mx: dz(gp.axes[0] || 0), my: -dz(gp.axes[1] || 0), turn: dz(gp.axes[2] || 0) };
}
function rumble(ms, strong, weak) {
  const gp = pad.gp; if (!gp || !gp.vibrationActuator) return;
  try { gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); } catch (e) { /* not supported */ }
}
function press(btn) {
  sfx.unlock();
  if (!G.started) { if ((btn === 'A' || btn === 'START') && ui.app === apps.intro) host.start(); return; }
  if (G.over) return;
  if (btn === 'A') useAction();
  if (btn === 'B') { if (consoles.noteOpen) consoles.showNote(null); else S.crouch = !S.crouch; }
  if (btn === 'Y') toggleTorch();
}
function toggleTorch() { S.torchOn = !S.torchOn; sfx.fx('torch'); }

// ---------------------------------------------------------------- thief: movement and collision
const CIRCLES = [...HS.PLINTHS.map(([x, y]) => [tc(x), tc(y), 0.55]), ...HS.SCULPTURES.flatMap((s) => [[tc(s.tx), tc(s.ty), 0.8], [tc(s.tx), tc(s.ty) + 1, 0.15]]),
  [tc(HS.JEWEL[0]), tc(HS.JEWEL[1]), 0.62], [tc(6) + 0.2, tc(12), 0.5], [tc(10) - 0.2, tc(12), 0.5], [tc(13.5), tc(9) - 0.5, 0.45], [tc(16.5), tc(12) + 0.5, 0.45]];
const BOXES = [[tc(3.6), tc(3) - 0.3, 0.8, 0.35], [tc(HS.DESK[0]), tc(HS.DESK[1]) + 0.45, 0.75, 0.38], [tc(8.5), tc(3.5), 1.1, 0.3]];
function pushBox(p, cx, cz, hx, hz, r) {
  const nx = clamp(p[0], cx - hx, cx + hx), nz = clamp(p[1], cz - hz, cz + hz), dx = p[0] - nx, dz = p[1] - nz, d = Math.hypot(dx, dz);
  if (d >= r) return;
  if (d > 1e-6) { p[0] = nx + (dx / d) * r; p[1] = nz + (dz / d) * r; return; }
  const ox = hx - Math.abs(p[0] - cx), oz = hz - Math.abs(p[1] - cz);
  if (ox < oz) p[0] = cx + Math.sign(p[0] - cx || 1) * (hx + r); else p[1] = cz + Math.sign(p[1] - cz || 1) * (hz + r);
}
function collide(x, z, r = 0.3) {
  const p = [x, z];
  for (let it = 0; it < 3; it++) {
    const tx0 = tileOf(p[0]), ty0 = tileOf(p[1]);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (grid.solid(tx0 + dx, ty0 + dy)) pushBox(p, tc(tx0 + dx), tc(ty0 + dy), 1, 1, r);
    for (const [cx, cz, cr] of CIRCLES) { const dx = p[0] - cx, dz = p[1] - cz, d = Math.hypot(dx, dz); if (d < cr + r && d > 1e-6) { p[0] = cx + (dx / d) * (cr + r); p[1] = cz + (dz / d) * (cr + r); } }
    for (const [cx, cz, hx, hz] of BOXES) pushBox(p, cx, cz, hx, hz, r);
  }
  return p;
}
const thiefAnim = { phase: 0, moving: false, eye: 1.6, bob: 0, stepPhase: 0 };
function moveThief(dt, inp) {
  const T0 = S.thief;
  let mx = inp.mx, my = inp.my, turn = inp.turn;
  if (keys.has('KeyW') || keys.has('ArrowUp')) my += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my -= 1;
  if (keys.has('KeyA')) mx -= 1;
  if (keys.has('KeyD')) mx += 1;
  if (keys.has('KeyQ') || keys.has('ArrowLeft')) turn -= 1;
  if (keys.has('KeyE') || keys.has('ArrowRight')) turn += 1;
  T0.h += turn * 130 * dt;
  const speed = S.crouch ? 1.25 : S.alarm ? 2.9 : 2.5;
  let vx = 0, vz = 0;
  if (S.solo && S.soloPath && S.soloPath.length) {
    const [tx, ty] = S.soloPath[0], gx = tc(tx), gz = tc(ty), d = Math.hypot(gx - T0.x, gz - T0.z);
    if (d < 0.15) S.soloPath.shift();
    else {
      vx = ((gx - T0.x) / d) * speed; vz = ((gz - T0.z) / d) * speed;
      const want = HS.bearing(T0.x, T0.z, gx, gz); T0.h += clamp(HS.angDiff(want, T0.h), -70 * dt, 70 * dt);
    }
    if (!S.soloPath.length) S.soloPath = null;
  } else {
    const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
    const h = rad(T0.h), fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    vx = (fx * my + rx * mx) * speed; vz = (fz * my + rz * mx) * speed;
  }
  const moving = Math.hypot(vx, vz) > 0.1;
  const p = collide(T0.x + vx * dt, T0.z + vz * dt);
  const dist = Math.hypot(p[0] - T0.x, p[1] - T0.z);
  T0.x = p[0]; T0.z = p[1];
  T0.h = ((T0.h % 360) + 360) % 360;
  thiefAnim.moving = moving && dist > 0.002;
  if (thiefAnim.moving) {
    thiefAnim.phase += dist * 3.4;
    const sp = Math.floor(thiefAnim.phase / Math.PI);
    if (sp !== thiefAnim.stepPhase) { thiefAnim.stepPhase = sp; sfx.fx('step', 180, S.crouch ? 0.08 : 0.18, true); }
  }
  thiefAnim.eye += ((S.crouch ? 1.05 : 1.6) - thiefAnim.eye) * Math.min(1, dt * 8);
  thiefAnim.bob = thiefAnim.moving ? Math.sin(thiefAnim.phase * 2) * 0.025 : thiefAnim.bob * 0.9;
}

// ---------------------------------------------------------------- doors, lasers, jewel
function openDoor(id, quiet) {
  if (S.doors[id]) return;
  S.doors[id] = true;
  const d = HS.DOORS.find((dd) => dd.id === id);
  if (!quiet) sfx.fx('door', azOf(tc(d.tx), tc(d.ty)));
  consoles.redraw();
}
const azOf = (x, z) => HS.bearing(S.thief.x, S.thief.z, x, z) - S.thief.h;
const distTo = (x, z) => Math.hypot(x - S.thief.x, z - S.thief.z);

function interactable() {
  let best = null;
  const consider = (o, d, range) => { if (d < range && (!best || d < best.d)) best = { ...o, d }; };
  for (const r of M.readables) consider({ kind: 'read', id: r.id, label: r.label }, distTo(r.x, r.z), 1.7);
  if (!S.jewelTaken) consider({ kind: 'jewel', label: 'Take the sapphire' }, distTo(tc(HS.JEWEL[0]), tc(HS.JEWEL[1]) + 0.9), 1.3);
  for (const d of HS.DOORS) if (!S.doors[d.id]) consider({ kind: 'door', id: d.id, label: `${d.name} is locked: the hacker needs the code` }, distTo(tc(d.tx), tc(d.ty)), 2.2);
  return best;
}
function useAction() {
  const it = interactable();
  if (!it) return;
  if (it.kind === 'read') { if (consoles.noteOpen && consoles.noteOpen.id === it.id) consoles.showNote(null); else { consoles.showNote({ ...M.READ[it.id], id: it.id, at: [S.thief.x, S.thief.z], t: 0 }); sfx.open(); } }
  if (it.kind === 'door') { sfx.fx('beep', azOf(tc(HS.DOORS.find((d) => d.id === it.id).tx), tc(HS.DOORS.find((d) => d.id === it.id).ty))); rumble(120, 0.2, 0.4); }
  if (it.kind === 'jewel') takeJewel();
}
function takeJewel() {
  S.jewelTaken = true; M.gem.visible = false; M.gemGlow.visible = false;
  sfx.fx('grab'); rumble(200, 0.2, 0.6);
  if (S.sensorOn) {
    S.alarm = true; G.alarmed = true; S.alarmLeft = 75; S.alert = 100;
    for (const id of ['d1', 'd2']) if (S.doors[id]) { S.doors[id] = false; const d = HS.DOORS.find((dd) => dd.id === id); sfx.fx('slam', azOf(tc(d.tx), tc(d.ty))); }
    sfx.siren(true); sfx.stopVoice(); sfx.speak('h_alarm', { style: 'system' });
    setTimeout(() => { const g = guards.reduce((a, b) => (Math.hypot(a.x - S.thief.x, a.z - S.thief.z) < Math.hypot(b.x - S.thief.x, b.z - S.thief.z) ? a : b)); sfx.bark('g_alarm', azOf(g.x, g.z), g.rate); }, 4200);
    for (const g of guards) { g.state = 'chase'; g.targets = []; g.repath = 0; }
    consoles.showBanner('ALARM!', 'The doors have sealed. Hacker: reopen them. Thief: run!', '#ff4a3a');
    rumble(700, 1, 1);
  } else { sfx.speak('h_escape', { style: 'system' }); consoles.showBanner('GOT IT', 'Now back to the lobby exit, quietly.', '#4a8aff'); }
}

// ---------------------------------------------------------------- guards
const guards = HS.GUARD_ROUTES.map((route, i) => ({
  i, route, wi: 1, x: tc(route[0][0]), z: tc(route[0][1]), h: 180, state: 'patrol', targets: [[tc(route[1][0]), tc(route[1][1])]], timer: 0,
  phase: 0, stepPhase: 0, mesh: M.guardMeshes[i], lx: 0, lz: 0, lh: 0, seenAgo: 99, sees: false, lastBark: -99, rate: i ? 0.92 : 1.0, lookH: 0, phone: null,
}));
S.guards = guards;
function guardBark(g, id, minGap = 6) { if (G.elapsed - g.lastBark < minGap) return; if (sfx.bark(id, azOf(g.x, g.z), g.rate)) g.lastBark = G.elapsed; }
function nearestRouteIndex(g) { let bi = 0, bd = 1e9; g.route.forEach(([tx, ty], k) => { const d = Math.hypot(tc(tx) - g.x, tc(ty) - g.z); if (d < bd) { bd = d; bi = k; } }); return bi; }
function guardGoTo(g, tx, ty) { const p = grid.path(tileOf(g.x), tileOf(g.z), tx, ty); g.targets = p ? p.map(([a, b]) => [tc(a), tc(b)]) : []; }
function guardSees(g) {
  if (grace > 0 || G.over) return 0;
  const d = Math.hypot(S.thief.x - g.x, S.thief.z - g.z);
  let range = 8 * (S.crouch ? 0.6 : 1) * (S.torchOn ? 1.4 : 1);
  if (d > range) return 0;
  const ang = Math.abs(HS.angDiff(HS.bearing(g.x, g.z, S.thief.x, S.thief.z), g.h));
  if (ang > 36 && d > 1.4) return 0;
  if (!grid.los(g.x, g.z, S.thief.x, S.thief.z)) return 0;
  return 1.25 - (d / range) * 0.75;
}
function updateGuard(g, dt) {
  const vis = guardSees(g);
  g.sees = vis > 0;
  let speed = 1.4;
  if (g.state === 'chase') {
    speed = 2.35;
    g.repath -= dt;
    if (g.repath <= 0) { g.repath = 0.6; guardGoTo(g, tileOf(S.thief.x), tileOf(S.thief.z)); if (g.targets.length) g.targets[g.targets.length - 1] = [S.thief.x, S.thief.z]; }
    if (Math.hypot(S.thief.x - g.x, S.thief.z - g.z) < 1.1 && grid.los(g.x, g.z, S.thief.x, S.thief.z)) { guardBark(g, 'g_got', 0); lose('caught'); }
  } else if (vis > 0 && g.state !== 'tophone') {
    if (g.state !== 'look') { g.prevState = g.state === 'search' ? g.prevState : g.state; g.state = 'look'; guardBark(g, 'g_huh', 10); }
    g.timer = 3.2; g.lookH = HS.bearing(g.x, g.z, S.thief.x, S.thief.z);
  }
  if (g.state === 'look') {
    g.h += clamp(HS.angDiff(g.lookH, g.h), -160 * dt, 160 * dt);
    if (!g.sees) { g.timer -= dt; if (g.timer <= 0) { g.state = 'return'; if (S.alert > 20) guardBark(g, 'g_wind', 4); const k = nearestRouteIndex(g); g.wi = k; guardGoTo(g, ...g.route[k]); } }
    if (S.alert > 70 && g.sees) guardBark(g, 'g_hey', 12);
    animateFigure(g.mesh, g.phase, false);
    return;
  }
  if (g.state === 'atphone') {
    g.timer -= dt;
    const P = HS.PHONES.find((p) => p.id === g.phone), pm = M.phones[g.phone];
    g.h += clamp(HS.angDiff(HS.bearing(g.x, g.z, pm.x - Math.sin(pm.group.rotation.y) * 0.6, pm.z - Math.cos(pm.group.rotation.y) * 0.6), g.h), -160 * dt, 160 * dt);
    if (g.timer <= 0) { g.state = 'return'; const k = nearestRouteIndex(g); g.wi = k; guardGoTo(g, ...g.route[k]); }
    void P; animateFigure(g.mesh, g.phase, false);
    return;
  }
  if (g.state === 'pause') {
    g.timer -= dt; g.h += Math.sin(G.elapsed * 2.2 + g.i) * 50 * dt;
    if (g.timer <= 0) { g.state = 'patrol'; g.wi = (g.wi + 1) % g.route.length; guardGoTo(g, ...g.route[g.wi]); }
    animateFigure(g.mesh, g.phase, false);
    return;
  }
  // walking
  if (!g.targets.length) {
    if (g.state === 'tophone') {
      g.state = 'atphone'; g.timer = 7; const ph = S.phones[g.phone];
      ph.ringing = false; ph.left = 0; audioPhones[g.phone] && audioPhones[g.phone].stop();
      setTimeout(() => guardBark(g, 'g_phone', 0), 600);
    } else if (g.state === 'chase') { /* wait for the next repath */ } else { g.state = 'pause'; g.timer = 1.2; }
    animateFigure(g.mesh, g.phase, false);
    return;
  }
  const [tx, tz] = g.targets[0], dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz);
  if (d < 0.08) { g.targets.shift(); return; }
  const want = HS.bearing(g.x, g.z, tx, tz);
  g.h += clamp(HS.angDiff(want, g.h), -220 * dt, 220 * dt);
  const step = Math.min(d, speed * dt);
  g.x += (dx / d) * step; g.z += (dz / d) * step;
  g.phase += step * 3.2;
  const sp = Math.floor(g.phase / Math.PI);
  if (sp !== g.stepPhase) {
    g.stepPhase = sp;
    const dd = Math.hypot(g.x - S.thief.x, g.z - S.thief.z), occl = grid.los(g.x, g.z, S.thief.x, S.thief.z) ? 1 : 0.35;
    const v = clamp(3 / (dd + 1), 0, 1) * occl;
    if (v > 0.03) sfx.fx('step', azOf(g.x, g.z), v, false);
  }
  animateFigure(g.mesh, g.phase, true);
}

// ---------------------------------------------------------------- cameras
function camSees(c, cs, x, z) {
  const d = Math.hypot(x - c.x, z - c.z);
  if (d > HS.CAM_RANGE || d < 0.5) return false;
  if (Math.abs(HS.angDiff(HS.bearing(c.x, c.z, x, z), cs.yaw)) > HS.CAM_HALF) return false;
  return grid.los(c.x, c.z, x, z);
}
function updateCameras(dt) {
  let thiefSeen = false;
  for (const c of HS.CAMERAS) {
    const cs = S.cams[c.id];
    cs.yaw = c.h + c.sweep * Math.sin((2 * Math.PI * G.elapsed) / c.period + c.x);
    if (cs.looped) { cs.loop -= dt; if (cs.loop <= 0) { cs.looped = false; cs.cool = 10; } }
    else if (cs.cool > 0) cs.cool = Math.max(0, cs.cool - dt);
    cs.seeing = !cs.looped && grace <= 0 && !G.over && camSees(c, cs, S.thief.x, S.thief.z);
    if (cs.seeing) thiefSeen = true;
    const m = M.cams[c.id];
    m.head.rotation.y = -rad(cs.yaw); m.head.rotation.x = -0.42;
    m.led.material.color.setRGB(cs.looped ? 0.2 : 3, cs.looped ? 0.2 : 0.15, cs.looped ? 0.2 : 0.1).multiplyScalar(cs.looped || Math.floor(G.elapsed * 2) % 2 ? 1 : 0.3);
  }
  // guards on the hacker's map: only while a working camera can see them
  for (const g of guards) {
    const seen = HS.CAMERAS.some((c) => !S.cams[c.id].looped && camSees(c, S.cams[c.id], g.x, g.z));
    if (seen) { g.seenAgo = 0; g.lx = g.x; g.lz = g.z; g.lh = g.h; } else g.seenAgo += dt;
  }
  return thiefSeen;
}

// ---------------------------------------------------------------- detection, caught, respawn
function respawn() {
  const [tx, ty] = CPS[S.cp];
  S.thief.x = tc(tx); S.thief.z = tc(ty); S.soloPath = null; S.alert = 0; grace = 3;
  if (consoles.noteOpen) consoles.showNote(null);
  for (const g of guards) if (g.state === 'look') { g.state = 'return'; const k = nearestRouteIndex(g); g.wi = k; guardGoTo(g, ...g.route[k]); }
}
function caught(byGuard) {
  G.caught++; S.left = Math.max(5, S.left - 30);
  sfx.fx('caught'); rumble(600, 1, 0.8);
  if (byGuard) guardBark(byGuard, 'g_got', 0);
  setTimeout(() => sfx.speak('h_caught', { style: 'system' }), byGuard ? 900 : 200);
  consoles.showBanner('SPOTTED', 'Back to the last safe spot. That cost 30 seconds.', '#ff4a3a');
  respawn();
}
function lose(reason) {
  if (G.over) return;
  G.over = true; G.reason = reason; sfx.endGame(false); sfx.stopVoice();
  sfx.speak(reason === 'dawn' ? 'h_dawn' : 'h_fail', { style: 'system' });
  consoles.showBanner(reason === 'dawn' ? 'OUT OF TIME' : 'CAUGHT', reason === 'dawn' ? 'The dawn shift has arrived.' : 'Security got the thief.', '#ff4a3a');
  rumble(900, 1, 1);
  setTimeout(() => ui.open(apps.lose, dirAt(180)), 2800);
}
function win() {
  if (G.over) return;
  G.over = G.won = true; sfx.endGame(true); sfx.win(); sfx.stopVoice();
  setTimeout(() => sfx.speak('h_win', { style: 'system' }), 700);
  consoles.showBanner('CLEAN GETAWAY', 'The Kessler Sapphire is yours.', '#3aff8a');
  setTimeout(() => ui.open(apps.win, dirAt(180)), 2800);
}
function objective() {
  const a = HS.areaAt(tileOf(S.thief.x), tileOf(S.thief.z)), id = a ? a.id : '';
  if (!G.started) return S.objective;
  if (S.alarm) return 'Run back to the lobby exit! Hacker: reopen the doors and switch off the lasers.';
  if (S.jewelTaken) return 'Get back to the lobby exit without being seen.';
  if (!S.doors.d1) return 'Find the code for the gallery door and read it out to the hacker.';
  if (id === 'lobby' || id === 'gallery') return 'Cross the gallery to the corridor on the far side. Avoid the guard and the camera.';
  if (id === 'corridor' && S.cp < 2) return 'Lasers ahead. Tell the hacker exactly when to switch them off.';
  if (!S.doors.d2) return 'Find the code for the vault door. The hacker types it in.';
  if (id !== 'vault') return 'Get into the vault.';
  return S.sensorOn ? 'Take the sapphire. Has the hacker switched the case sensor off?' : 'Take the sapphire.';
}

// ---------------------------------------------------------------- sound sources in the museum
const audioLasers = {}, audioPhones = {};
hooks.setupSound = () => {
  for (const L of HS.LASERS) if (!audioLasers[L.id]) audioLasers[L.id] = sfx.laserHum();
  for (const p of HS.PHONES) if (!audioPhones[p.id]) audioPhones[p.id] = sfx.makePhone();
};
function updateSound() {
  for (const L of HS.LASERS) { const em = audioLasers[L.id]; if (!em) continue; const x = tc(L.tx), z = tc(L.ty), d = distTo(x, z); em.set(azOf(x, z), S.lasersOn && !G.over ? clamp(2.2 / (d + 0.6), 0, 1) * (grid.los(S.thief.x, S.thief.z, x, z) ? 1 : 0.3) : 0); }
  for (const p of HS.PHONES) { const em = audioPhones[p.id]; if (!em) continue; const pm = M.phones[p.id], d = distTo(pm.x, pm.z); em.set(azOf(pm.x, pm.z), clamp(4 / (d + 1), 0.12, 1) * (grid.los(S.thief.x, S.thief.z, pm.x, pm.z) ? 1 : 0.45)); }
}

// ---------------------------------------------------------------- pointer: the hacker's consoles and pop-up screens
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(dir, null); return; }
  consoles.move(dir); ui.pointer(dir, null);
}
function onClick(cx, cy) {
  sfx.unlock(); if (G.started) hooks.setupSound();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  if (G.over) return;
  consoles.click(dir);
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY); downAt = null; });
addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------------------------------------------------------- subtitles (front for the thief, back above the consoles) and the test marker
const subT = canvasTex(1800, 220);
const subMat = new THREE.MeshBasicMaterial({ map: subT, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
const subs = [[0, 2.5, -0.7], [180, 2.6, 1.22]].map(([az, d, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4 * 220 / 1800), subMat); m.renderOrder = 950; m.position.copy(dirAt(az)).multiplyScalar(d); m.position.y = y; m.lookAt(0, y, 0); E.rig.add(m); return m; });
let subQueue = [], subUntil = 0, subShown = null;
function drawSub(who, line) {
  redraw(subT, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    rr(x, 0, 0, w, h, 26, 'rgba(8,10,14,0.82)');
    if (who) fitT(x, who, w / 2, 44, w - 80, 34, who === 'Guard' ? '#ff9a40' : '#ffc040', 700, 'center');
    const n = wrap(x, line, 0, 0, w - 120, 46, 54, null, 600);
    wrap(x, line, w / 2, (who ? 120 : 110) - (n - 1) * 27 + 12, w - 120, 46, 54, '#ffffff', 600, UI, 'center');
  });
}
function showSubtitle(who, text, dur, bark) {
  if (who === null) { subQueue = []; subUntil = 0; return; }
  const parts = text.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  for (const p of parts) { const last = chunks[chunks.length - 1]; if (last && (last + ' ' + p).length < 90) chunks[chunks.length - 1] = last + ' ' + p; else chunks.push(p); }
  const total = chunks.reduce((a, c) => a + c.length, 0), now = performance.now();
  let t = now;
  subQueue = chunks.map((c) => { const d = (c.length / total) * dur * 1000; const e = { who, line: c, from: t, to: t + d }; t += d; return e; });
  subUntil = t + 600;
  subs[1].visible = !bark;
}
function subUpdate(dt) {
  const now = performance.now(), cur = subQueue.find((e) => now >= e.from && now < e.to) || (now < subUntil ? subQueue[subQueue.length - 1] : null);
  if (cur && cur !== subShown) { subShown = cur; drawSub(cur.who, cur.line); }
  subMat.opacity += ((cur ? 1 : 0) - subMat.opacity) * Math.min(1, dt * 6);
  if (!cur && subMat.opacity < 0.02) subShown = null;
}
const marker = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.4), depthTest: false }));
marker.renderOrder = 960; marker.visible = false; E.rig.add(marker);
function showMarker(az) { if (az == null) { marker.visible = false; return; } marker.visible = true; marker.position.copy(dirAt(az)).multiplyScalar(2.6); marker.position.y = 0.1; }

// ---------------------------------------------------------------- CCTV: one feed rendered per frame
let feedI = 0;
function renderFeed() {
  const f = consoles.feeds[feedI++ % consoles.feeds.length];
  if (S.cams[f.id].looped) return; // a looped camera keeps showing its last frame
  const r = E.renderer;
  E.rig.visible = false; M.thief.visible = true;
  r.setRenderTarget(f.rt); r.render(E.world, M.cams[f.id].cam); r.setRenderTarget(null);
  E.rig.visible = true; M.thief.visible = false;
}

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now(), t = 0, seenPulse = 0;
ui.open(apps.intro, dirAt(180));
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const inp = pollPad();
  const live = G.started && !G.over && !paused;
  if (live) {
    G.elapsed += dt; S.elapsed = G.elapsed;
    if (S.alarm) { S.alarmLeft -= dt; if (S.alarmLeft <= 0) { S.alarmLeft = 0; lose('alarm'); } }
    else { S.left -= dt; if (S.left <= 0) { S.left = 0; lose('dawn'); } }
    if (S.left < 120 && !said.two && TOTAL > 180) { said.two = true; sfx.speak('h_2min', { style: 'system' }); }
    moveThief(dt, inp);
    grace = Math.max(0, grace - dt);
    if (S.laserOff > 0) { S.laserOff -= dt; if (S.laserOff <= 0) { S.laserOff = 0; S.laserCool = 12; } } else if (S.laserCool > 0) S.laserCool = Math.max(0, S.laserCool - dt);
    for (const p of HS.PHONES) { const ph = S.phones[p.id]; if (ph.ringing) { ph.left -= dt; if (ph.left <= 0) ph.ringing = false; } ph.cool = Math.max(0, ph.cool - dt); }
    for (const g of guards) updateGuard(g, dt);
    const camSeen = updateCameras(dt);
    // detection
    let rate = 0, byGuard = null;
    for (const g of guards) { const v = guardSees(g); if (v > 0) { rate += 120 * v; byGuard = g; } }
    if (camSeen) rate += 55;
    S.seenBy = rate > 0 ? (byGuard ? 'guard' : 'camera') : null;
    if (!S.alarm) {
      if (rate > 0) { S.alert = Math.min(100, S.alert + rate * dt); seenPulse -= dt; if (seenPulse <= 0) { seenPulse = 0.45; rumble(140, S.alert / 140, 0.3); } }
      else S.alert = Math.max(0, S.alert - 16 * dt);
      if (S.alert >= 100) caught(byGuard);
    }
    // lasers
    if (S.lasersOn && grace <= 0) for (const L of HS.LASERS) {
      const x = tc(L.tx), z = tc(L.ty);
      const inTile = tileOf(S.thief.x) === L.tx && tileOf(S.thief.z) === L.ty;
      const near = L.beams === 'z' ? Math.abs(S.thief.x - x) < 0.32 : Math.abs(S.thief.z - z) < 0.32;
      if (inTile && near) { sfx.fx('zap', 0); rumble(400, 0.8, 1); sfx.speak('h_laser', { style: 'system' }); if (S.alarm) lose('caught'); else caught(null); break; }
    }
    // checkpoints and the exit
    CPS.forEach(([tx, ty], k) => { if (k > S.cp && tileOf(S.thief.x) === tx && tileOf(S.thief.z) === ty) S.cp = k; });
    if (S.jewelTaken && distTo(tc(HS.START[0]), tc(HS.START[1])) < 1.4) win();
  }
  S.objective = objective();
  // prompts and notes
  if (G.started && !G.over) {
    const it = interactable();
    consoles.setPrompt(it ? (it.kind === 'door' ? null : it.label) : null);
    if (it && it.kind === 'door' && !consoles.noteOpen) consoles.setPrompt(null);
    const n = consoles.noteOpen;
    if (n) { n.t += dt; if (n.t > 14 || distTo(n.at[0], n.at[1]) > 2.2) consoles.showNote(null); }
  } else consoles.setPrompt(null);

  // world transform: the museum turns and slides around the thief
  pivot.rotation.y = rad(S.thief.h);
  M.root.position.set(-S.thief.x, -(thiefAnim.eye + thiefAnim.bob), -S.thief.z);
  for (const g of guards) { g.mesh.position.set(g.x, 0, g.z); g.mesh.rotation.y = -rad(g.h); }
  M.thief.position.set(S.thief.x, 0, S.thief.z); M.thief.rotation.y = -rad(S.thief.h); M.thief.scale.y = S.crouch ? 0.7 : 1; animateFigure(M.thief, thiefAnim.phase, thiefAnim.moving);
  { const h = rad(S.thief.h), fx = Math.sin(h), fz = -Math.cos(h);
    M.torch.position.set(S.thief.x + fx * 0.2 + Math.cos(h) * 0.25, thiefAnim.eye - 0.25, S.thief.z + fz * 0.2 + Math.sin(h) * 0.25);
    M.torch.target.position.set(S.thief.x + fx * 6, 0.7, S.thief.z + fz * 6); M.torch.intensity += ((S.torchOn ? 28 : 0) - M.torch.intensity) * Math.min(1, dt * 12); }
  for (const d of HS.DOORS) { const dm = M.doors[d.id], target = S.doors[d.id] ? 1 : 0; dm.open += (target - dm.open) * Math.min(1, dt * (target ? 1.6 : 6)); dm.panel.position.y = HS.WALL_H / 2 + dm.open * (HS.WALL_H - 0.25); dm.scr.material.color.setRGB(target ? 0.2 : 1.6, target ? 1.6 : 0.2, 0.15); }
  for (const L of HS.LASERS) { const lm = M.lasers[L.id], on = S.lasersOn && !G.over; lm.beams.forEach((b) => { b.visible = on && Math.random() > 0.004; }); }
  for (const p of HS.PHONES) { const pm = M.phones[p.id], r = S.phones[p.id].ringing; pm.light.material.color.setRGB(r && Math.floor(t * 4) % 2 ? 3 : 0.2, r && Math.floor(t * 4) % 2 ? 0.6 : 0.06, 0.05); pm.handset.position.x = -0.07 + (r ? Math.sin(t * 60) * 0.004 : 0); }
  M.gem.rotation.y += dt * 0.6; M.sensorLed.material.color.setRGB(S.sensorOn ? 3 : 0.2, S.sensorOn ? 0.2 : 3, 0.2);
  M.exitRing.material.opacity = S.jewelTaken ? 0.5 + 0.4 * Math.sin(t * 4) : 0;
  E.projMat.uniforms.flashCol.value.setRGB(1, 0.06, 0.03);
  E.projMat.uniforms.flash.value = S.alarm && !G.over ? Math.pow(Math.max(0, Math.sin(t * 5)), 2) * 0.16 : 0;

  sfx.update({ left: S.left, total: TOTAL, elapsed: G.elapsed, over: G.over, level: !G.started ? 0 : S.alarm ? 4 : S.alert > 70 ? 3 : S.alert > 25 || S.seenBy ? 2 : 1 });
  if (G.started) updateSound();
  subUpdate(dt);
  consoles.update(dt);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${G.started ? (G.over ? (G.won ? 'escaped' : 'caught') : `${Math.ceil(S.left)}s · alert ${Math.round(S.alert)}`) : 'not started'} · WASD move, Q/E turn, Space use, F torch, C crouch · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  renderFeed();
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__hs = {
  E, G, S, H, M, ui, apps, sfx, consoles, guards, host, press,
  set paused(v) { paused = v; },
  setThief(x, z, h) { S.thief.x = x; S.thief.z = z; if (h != null) S.thief.h = h; },
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  regionIds() { return ui.regions.map((r) => r.id); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
  panelClient(px, py) { const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  consoleClient(which, id) { const r = consoles.regions(which).find((rr2) => rr2.id === id); return r ? E.dirToClient(consoles.pointOn(which, r.x + r.w / 2, r.y + r.h / 2)) : null; },
  consoleIds(which) { return consoles.regions(which).map((r) => r.id); },
};
void wrap; void TILE;

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
connectRemote(E, { id: 'heist', title: 'The Heist', chime: () => sfx.click(),
  state() {
    return { phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing', timer: { left: S.left, total: TOTAL, label: 'Until dawn' },
      caps: { pause: true, time: true, restart: true },
      steps: [{ name: 'Gallery door', done: S.doors.d1, answer: `${S.codes.d1}: staff noticeboard in the lobby` }, { name: 'Case sensor off', done: !S.sensorOn, answer: `PIN ${S.codes.pin}: note on the gallery desk` }, { name: 'Vault door', done: S.doors.d2, answer: `${S.codes.d2}: year on the tall sculpture's plaque` }, { name: 'Take the sapphire', done: S.jewelTaken }, { name: 'Get out', done: G.won }],
      info: [['Objective', S.objective], ['Times caught', String(G.caught)], ['Mode', S.solo ? 'Solo' : 'Crew']],
      actions: G.started ? [{ id: 'skip', label: 'Skip to next checkpoint', confirm: true }] : [{ id: 'start', label: 'Start the heist' }] };
  },
  cmd(m) { if (m.cmd === 'pause') paused = !!m.on; else if (m.cmd === 'time') S.left = Math.max(5, S.left + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action' && m.id === 'start') host.start(); else if (m.cmd === 'action' && m.id === 'skip') host.skip(); },
});
