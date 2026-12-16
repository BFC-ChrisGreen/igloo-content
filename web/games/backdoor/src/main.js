// BACKDOOR: a two-player phone heist for the Igloo. The wall is the thief's eyes inside Halcyon Tower;
// the hacker runs the cameras, lasers and locks from a phone (or the Surface when there are no phones).
import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI, CW, CH } from './ui.js';
import { createApps } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { buildTower, animateFigure } from './level.js';
import { buildSkyline } from './skyline.js';
import { createHud } from './hud.js';
import { createHackpad } from './hackpad.js';
import { createNet } from './net.js';
import * as TWR from './tower.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI } from './util.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [1172, 3];

const { tc, tileOf, TILE } = TWR;
const q = new URLSearchParams(location.search);
const seed = parseInt(q.get('seed'), 10) || 1 + Math.floor(Math.random() * 99999);
const TW = TWR.makeTower(seed);
const E = createEngine({ bloom: 0.6, bloomRadius: 0.45, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur, bark) => showSubtitle(who, text, dur, bark),
});
const rad = (d) => (d * Math.PI) / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- state
const TOTAL = (parseFloat(q.get('time')) || 12) * 60, ALARM_SECS = 80;
const G = { started: false, over: false, won: false, reason: null, elapsed: 0, caught: 0, alarmed: false, wrong: 0 };
const S = {
  seed, left: TOTAL, elapsed: 0, alert: 0, seenBy: null, alarm: false, alarmLeft: ALARM_SECS,
  objective: 'Waiting for the crew.', torchOn: false, crouch: false, core: false,
  thief: { x: tc(TWR.START[0]) + 0.5, z: tc(TWR.START[1]), h: 90 }, doors: { d1: false, d2: false, d3: false, d4: false },
  laserOff: 0, laserCool: 0, get lasersOn() { return this.laserOff <= 0; },
  phones: Object.fromEntries(TWR.PHONES.map((p) => [p.id, { ringing: false, left: 0, cool: 0 }])),
  cams: Object.fromEntries(TWR.CAMERAS.map((c) => [c.id, { yaw: c.h, looped: false, loop: 0, cool: 0, seeing: false }])),
  hl: {}, hacking: null, cp: 0, mv: { x: 0, y: 0, t: 0, at: 0 }, lastSeen: null,
};
const grid = TWR.makeGrid((id) => S.doors[id]);
let paused = false, grace = 0, audioStatus = null, local = q.get('local') === '1';
const said = {};

// ---------------------------------------------------------------- the world: the tower moves around the thief; the city only turns
const M = buildTower(TW);
const pivot = new THREE.Group(); E.world.add(pivot); pivot.add(M.root);
const sky = buildSkyline(pivot);
const ui = createUI(E.rig);
const hud = createHud(E.rig, S, G);
const desk = setupDesktop(E, ui, { meshes: () => [], blockKeys: () => G.started && !G.over });

// ---------------------------------------------------------------- phones
const crew = new Map(); // phone id -> { role, name }
try { for (const [k, v] of Object.entries(JSON.parse(sessionStorage.getItem('backdoor:crew') || '{}'))) crew.set(k, v); } catch (e) { /* none */ }
const saveCrew = () => { try { sessionStorage.setItem('backdoor:crew', JSON.stringify(Object.fromEntries(crew))); } catch (e) { /* fine */ } };
let qrImg = null, qrFor = '';
const net = createNet({
  onStatus(N) {
    if (N.qrUrl && N.qrUrl !== qrFor) { qrFor = N.qrUrl; const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { qrImg = im; ui.redraw(); }; im.src = N.qrUrl; }
    if (N.online && !G.started) net.lobby();
    if (N.online) pushConfig();
  },
  onRoster(list) {
    for (const p of list) { const c = crew.get(p.id); if (c) c.name = p.name; }
    for (const id of [...crew.keys()]) if (!list.some((p) => p.id === id)) crew.delete(id);
    pushConfig();
  },
  onData(id, d) { handle(id, d); },
});
const connected = (id) => (net.roster.find((p) => p.id === id) || {}).connected;
function crewNames() {
  const out = { hacker: [], thief: [], lookout: [] };
  for (const [id, c] of crew) if (connected(id) && out[c.role]) out[c.role].push(c.name || 'Guest');
  return out;
}
function pushConfig() {
  const roles = crewNames(), ready = local || roles.hacker.length > 0;
  for (const p of net.roster) net.to(p.id, { t: 'c', seed, role: (crew.get(p.id) || {}).role || null, roles, ready });
  ui.redraw();
}
function reply(id, msg) { if (id === 'local') { if (msg.t === 'r') localPad.result(msg); else if (msg.t === 'say') localPad.say(msg.text, msg.col); } else net.to(id, msg); }
function tellHackers(msg) { for (const [id, c] of crew) if (c.role === 'hacker') net.to(id, msg); if (local) reply('local', msg); }

// everything a phone can ask for
function handle(id, d) {
  const role = id === 'local' ? 'hacker' : (crew.get(id) || {}).role;
  if (d.a === 'hello') { pushConfig(); return; }
  if (d.a === 'pick') {
    if (!['hacker', 'thief', 'lookout'].includes(d.role)) return;
    let want = d.role;
    if (want === 'thief') for (const [oid, c] of crew) if (oid !== id && c.role === 'thief' && connected(oid)) want = 'lookout';
    const name = (net.roster.find((p) => p.id === id) || {}).name || 'Guest';
    crew.set(id, { role: want, name }); saveCrew(); net.role(id, want.toUpperCase());
    if (want !== d.role) net.to(id, { t: 'say', text: 'Someone is already the thief', col: '#ffb02e' });
    sfx.click(); pushConfig(); return;
  }
  if (!G.started || G.over || paused) return;
  if (role === 'thief') {
    if (d.a === 'mv') S.mv = { x: clamp(+d.x || 0, -1, 1), y: clamp(+d.y || 0, -1, 1), t: clamp(+d.t || 0, -1, 1), at: performance.now() };
    else if (d.a === 'use') useAction();
    else if (d.a === 'crouch') toggleCrouch();
    else if (d.a === 'torch') toggleTorch();
    return;
  }
  if (role !== 'hacker') return;
  if (d.a === 'hacking') { const door = TWR.DOORS.find((x) => x.id === d.door); S.hacking = door ? door.name : null; return; }
  if (d.a === 'loop') return loopCam(d.id, id);
  if (d.a === 'lasers') return cutLasers(id);
  if (d.a === 'ring') return ringPhone(d.id, id);
  if (d.a === 'fail') { if (!S.alarm) S.alert = Math.min(95, S.alert + 10); reply(id, { t: 'r', ok: false, msg: 'CIRCUIT RESET' }); sfx.error(); return; }
  if (d.a === 'solve') {
    const door = TWR.DOORS.find((x) => x.id === d.door);
    if (!door || S.doors[door.id]) return;
    if ((S.hl[door.id] || 0) > 0) { reply(id, { t: 'r', ok: false, msg: 'TERMINAL LOCKED' }); return; }
    const kind = S.alarm ? 'rewire' : door.hack;
    const ok = kind === 'rewire' ? d.answer === 'wired'
      : kind === 'password' ? d.answer === TW.password
        : kind === 'ports' ? Array.isArray(d.answer) && d.answer.join(',') === TW.knock.join(',')
          : d.answer === TW.vault;
    if (ok) {
      openDoor(door.id); S.hacking = null;
      reply(id, { t: 'r', ok: true });
      for (const [oid, c] of crew) if (oid !== id && c.role === 'hacker') net.to(oid, { t: 'say', text: `${door.name} is open`, col: '#3dff9a' });
      sfx.good(); sfx.speak(door.id === 'd1' && !S.alarm ? 'h_gate' : 'h_door', { style: 'system' });
    } else {
      G.wrong++; S.hl[door.id] = kind === 'ports' ? 4 : 6;
      if (!S.alarm) S.alert = Math.min(95, S.alert + 18);
      reply(id, { t: 'r', ok: false, msg: kind === 'password' ? 'WRONG PASSWORD' : kind === 'ports' ? 'WRONG KNOCK' : 'ACCESS DENIED' });
      sfx.error(); sfx.speak('h_denied', { style: 'system' });
    }
  }
}

// ---------------------------------------------------------------- hacker systems
function loopCam(cid, who) { const c = S.cams[cid]; if (!c || c.looped || c.cool > 0) return; c.looped = true; c.loop = 15; sfx.fx('static', 0); sfx.speak('h_loop', { style: 'system' }); void who; }
function cutLasers() { if (S.laserOff > 0 || S.laserCool > 0) return; S.laserOff = 8; sfx.speak('h_lasers', { style: 'system' }); sfx.fx('zap', 0); }
function ringPhone(pid) {
  const ph = S.phones[pid]; if (!ph || ph.ringing || ph.cool > 0) return;
  ph.ringing = true; ph.left = 9; ph.cool = 25; audioPhones[pid] && audioPhones[pid].ring(9);
  const P = TWR.PHONES.find((p) => p.id === pid);
  let best = null;
  for (const g of guards) { if (g.state === 'chase') continue; const pth = grid.path(tileOf(g.x), tileOf(g.z), P.tx, P.ty); if (pth && (!best || pth.length < best.p.length)) best = { g, p: pth }; }
  if (best && best.p.length < 26) { best.g.state = 'tophone'; best.g.phone = pid; best.g.targets = best.p.map(([tx, ty]) => [tc(tx), tc(ty)]); }
}

// the hacker's pad on the Surface (or a lookout map the room can watch)
const localPad = createHackpad({ send: (d) => handle('local', d), haptic: () => {}, sound: (k) => (k === 'good' ? sfx.good() : k === 'bad' ? sfx.error() : sfx.key()) });
function setLocal(v) { local = v; localPad.config({ seed, role: local ? 'hacker' : 'lookout' }); sfx.click(); pushConfig(); }
localPad.config({ seed, role: local ? 'hacker' : 'lookout' });

const host = {
  get net() { return net; }, get local() { return local; }, total: TOTAL,
  crew: crewNames, qrImg: () => qrImg, setLocal,
  canStart: () => local || crewNames().hacker.length > 0,
  start() {
    if (G.started || !host.canStart()) return;
    G.started = true; ui.close(); sfx.unlock(); sfx.startMusic(); sfx.speak('h_start', { style: 'system' }); hooks.setupSound();
    net.start(); pushConfig();
  },
  restart() { const p = new URLSearchParams(location.search); p.delete('seed'); if (local) p.set('local', '1'); else p.delete('local'); location.search = p.toString(); },
  togglePause() { paused = !paused; sfx.click(); },
  isPaused: () => paused,
  toggleMute() { sfx.toggleMute(); },
  isMuted: () => sfx.muted,
  audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => { showMarker(k * 45); sfx.directionPing(k * 45); }, k * 1100); setTimeout(() => showMarker(null), 8 * 1100); },
  directionPing() { showMarker(0); sfx.directionPing(0); setTimeout(() => showMarker(null), 1200); },
  pad: () => (pad.gp ? { id: pad.gp.id, axes: pad.gp.axes, buttons: pad.gp.buttons.map((b) => b.pressed) } : null),
  menu() { sfx.click(); ui.open(apps.menu, hud.backDir()); },
  skip() {
    const next = TWR.DOORS.find((d) => !S.doors[d.id]);
    if (next) { openDoor(next.id); sfx.click(); const cps = { d1: 1, d2: 3, d3: 4, d4: 5 }; S.cp = Math.max(S.cp, cps[next.id]); respawn(); }
  },
};
const apps = createApps(G, S, TW, sfx, host);
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, u, w, h) { d0.call(this, x, u, w, h); homeButton(x, u, HOME_AT[0], HOME_AT[1]); }; }
const hooks = { setupSound() {} };

// ---------------------------------------------------------------- input: controller, the thief's phone, keyboard for laptops
const pad = { gp: null, prev: [] };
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
  pad.gp = gp;
  if (!gp) return { mx: 0, my: 0, turn: 0 };
  const b = gp.buttons.map((x) => x.pressed), was = pad.prev;
  const edge = (i) => b[i] && !was[i];
  if (edge(0)) press('A'); if (edge(1)) press('B'); if (edge(3)) press('Y'); if (edge(9)) press('START');
  if (edge(14)) S.thief.h -= 45; if (edge(15)) S.thief.h += 45;
  pad.prev = b;
  const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
  return { mx: dz(gp.axes[0] || 0), my: -dz(gp.axes[1] || 0), turn: dz(gp.axes[2] || 0) };
}
function rumble(ms, strong, weak) {
  const gp = pad.gp; if (gp && gp.vibrationActuator) try { gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); } catch (e) { /* none */ }
  for (const [id, c] of crew) if (c.role === 'thief') net.to(id, { t: 'buzz', p: ms });
}
function press(btn) {
  sfx.unlock();
  if (!G.started) { if (btn === 'START' && ui.app === apps.intro) host.start(); return; }
  if (G.over) return;
  if (btn === 'A') useAction();
  if (btn === 'B') toggleCrouch();
  if (btn === 'Y') toggleTorch();
}
function toggleTorch() { S.torchOn = !S.torchOn; sfx.fx('torch'); }
function toggleCrouch() { if (hud.noteOpen) { hud.showNote(null); return; } S.crouch = !S.crouch; sfx.click(); }

// ---------------------------------------------------------------- thief: movement and collision
const CIRCLES = [[tc(TWR.CORE[0]) + 1, tc(TWR.CORE[1]) + 1, 0.9], [tc(13) + 0.35, tc(3), 0.5], [tc(1) - 0.5, tc(1) - 0.5, 0.35], [tc(3) + 0.5, tc(1) - 0.5, 0.35], [tc(12), tc(1) - 0.55, 0.15]];
const BOXES = [[tc(18.5), tc(8) + 0.2, 1.3, 0.55], [tc(17), tc(9) + 0.55, 1.1, 0.45]];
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
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const tx = tx0 + dx, ty = ty0 + dy, c = TWR.at(tx, ty);
      if (c === 'D') pushBox(p, tc(tx), tc(ty), 0.95, 0.75, r);
      else if (c === 'R') pushBox(p, tc(tx), tc(ty), 0.85, 0.95, r);
      else if (grid.solid(tx, ty)) pushBox(p, tc(tx), tc(ty), 1, 1, r);
    }
    for (const [cx, cz, cr] of CIRCLES) { const dx = p[0] - cx, dz = p[1] - cz, d = Math.hypot(dx, dz); if (d < cr + r && d > 1e-6) { p[0] = cx + (dx / d) * (cr + r); p[1] = cz + (dz / d) * (cr + r); } }
    for (const [cx, cz, hx, hz] of BOXES) pushBox(p, cx, cz, hx, hz, r);
  }
  return p;
}
const thiefAnim = { phase: 0, moving: false, eye: 1.6, bob: 0, stepPhase: 0 };
function moveThief(dt, inp) {
  const T0 = S.thief;
  const fresh = performance.now() - S.mv.at < 1500;
  let mx = inp.mx + (fresh ? S.mv.x : 0), my = inp.my + (fresh ? S.mv.y : 0), turn = inp.turn + (fresh ? S.mv.t : 0);
  if (keys.has('KeyW') || keys.has('ArrowUp')) my += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my -= 1;
  if (keys.has('KeyA')) mx -= 1;
  if (keys.has('KeyD')) mx += 1;
  if (keys.has('KeyQ') || keys.has('ArrowLeft')) turn -= 1;
  if (keys.has('KeyE') || keys.has('ArrowRight')) turn += 1;
  T0.h += clamp(turn, -1, 1) * 120 * dt;
  const speed = S.crouch ? 1.25 : S.alarm ? 2.9 : 2.5;
  const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
  const h = rad(T0.h), fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
  const vx = (fx * my + rx * mx) * speed, vz = (fz * my + rz * mx) * speed;
  const p = collide(T0.x + vx * dt, T0.z + vz * dt);
  const dist = Math.hypot(p[0] - T0.x, p[1] - T0.z);
  T0.x = p[0]; T0.z = p[1];
  T0.h = ((T0.h % 360) + 360) % 360;
  thiefAnim.moving = Math.hypot(vx, vz) > 0.1 && dist > 0.002;
  if (thiefAnim.moving) {
    thiefAnim.phase += dist * 3.4;
    const sp = Math.floor(thiefAnim.phase / Math.PI);
    if (sp !== thiefAnim.stepPhase) { thiefAnim.stepPhase = sp; sfx.fx('step', 180, S.crouch ? 0.08 : 0.18, true); }
  }
  thiefAnim.eye += ((S.crouch ? 1.05 : 1.6) - thiefAnim.eye) * Math.min(1, dt * 8);
  thiefAnim.bob = thiefAnim.moving ? Math.sin(thiefAnim.phase * 2) * 0.025 : thiefAnim.bob * 0.9;
}

// ---------------------------------------------------------------- doors, clues, HALO
const azOf = (x, z) => TWR.bearing(S.thief.x, S.thief.z, x, z) - S.thief.h;
const distTo = (x, z) => Math.hypot(x - S.thief.x, z - S.thief.z);
function openDoor(id, quiet) {
  if (S.doors[id]) return;
  S.doors[id] = true;
  const d = TWR.DOORS.find((dd) => dd.id === id);
  if (!quiet) sfx.fx('door', azOf(tc(d.tx), tc(d.ty)));
}
function closeDoor(id) {
  if (!S.doors[id]) return;
  S.doors[id] = false;
  const d = TWR.DOORS.find((dd) => dd.id === id);
  sfx.fx('slam', azOf(tc(d.tx), tc(d.ty)));
  // never shut the thief inside a door
  if (tileOf(S.thief.x) === d.tx && tileOf(S.thief.z) === d.ty) { if (d.axis === 'x') S.thief.x += S.thief.x > tc(d.tx) ? 1.1 : -1.1; else S.thief.z += S.thief.z > tc(d.ty) ? 1.1 : -1.1; }
}
const HACK_WORD = { rewire: 'rewire the gate', password: 'crack the password', ports: 'knock on the right ports', binary: 'enter the value in binary' };
function interactable() {
  let best = null;
  const consider = (o, d, range) => { if (d < range && (!best || d < best.d)) best = { ...o, d }; };
  for (const r of M.readables) consider({ kind: 'read', id: r.id, label: r.label }, distTo(r.x, r.z), 1.6);
  if (!S.core) consider({ kind: 'core', label: 'Take HALO' }, distTo(tc(TWR.CORE[0]) + 1, tc(TWR.CORE[1]) + 1), 1.9);
  for (const d of TWR.DOORS) if (!S.doors[d.id]) consider({ kind: 'door', id: d.id, label: `Locked: the hacker needs to ${S.alarm ? 'rewire it' : HACK_WORD[d.hack]}` }, distTo(tc(d.tx), tc(d.ty)), 2.3);
  return best;
}
function useAction() {
  const it = interactable();
  if (!it) return;
  if (it.kind === 'read') {
    if (hud.noteOpen && hud.noteOpen.id === it.id) hud.showNote(null);
    else { hud.showNote({ ...M.READ[it.id], id: it.id, at: [S.thief.x, S.thief.z], paper: it.id === 'sticky' || it.id === 'board' }); sfx.open(); }
  }
  if (it.kind === 'door') { const d = TWR.DOORS.find((x) => x.id === it.id); sfx.fx('beep', azOf(tc(d.tx), tc(d.ty))); rumble(120, 0.2, 0.4); tellHackers({ t: 'say', text: `Thief is waiting at the ${d.name.toLowerCase()}`, col: '#ffb02e' }); }
  if (it.kind === 'core') takeCore();
}
function takeCore() {
  S.core = true; M.core.visible = false; M.coreLight.intensity = 0;
  sfx.fx('grab'); rumble(400, 0.6, 1);
  S.alarm = true; G.alarmed = true; S.alarmLeft = ALARM_SECS; S.alert = 100; S.laserOff = 0; S.laserCool = 0;
  S.lastSeen = [S.thief.x, S.thief.z];
  for (const id of ['d1', 'd3']) closeDoor(id);
  S.hl = {};
  sfx.siren(true); sfx.stopVoice(); sfx.speak('h_core', { style: 'system' }); sfx.speak('h_alarm', { style: 'system' });
  setTimeout(() => { const g = guards[1]; sfx.bark('g_alarm', azOf(g.x, g.z), g.rate); }, 3800);
  for (const g of guards) { g.state = 'search'; g.repath = 0; g.wait = g.i === 0 ? 6 : 2.5; }
  hud.showBanner('LOCKDOWN!', 'Doors sealed. Hacker: rewire them. Thief: run for the lift!', '#ff3b4f');
}

// ---------------------------------------------------------------- guards
const guards = TWR.GUARD_ROUTES.map((route, i) => ({
  i, route, wi: 1, x: tc(route[0][0]), z: tc(route[0][1]), h: 180, state: 'patrol', targets: [[tc(route[1][0]), tc(route[1][1])]], timer: 0,
  phase: 0, stepPhase: 0, mesh: M.guardMeshes[i], lx: tc(route[0][0]), lz: tc(route[0][1]), lh: 0, seenAgo: 99, sees: false, lastBark: -99, rate: i ? 0.92 : 1.0, lookH: 0, phone: null, repath: 0, wait: 0,
}));
function guardBark(g, id, minGap = 6) { if (G.elapsed - g.lastBark < minGap) return; if (sfx.bark(id, azOf(g.x, g.z), g.rate)) g.lastBark = G.elapsed; }
function nearestRouteIndex(g) { let bi = 0, bd = 1e9; g.route.forEach(([tx, ty], k) => { const d = Math.hypot(tc(tx) - g.x, tc(ty) - g.z); if (d < bd) { bd = d; bi = k; } }); return bi; }
function guardGoTo(g, tx, ty) { const p = grid.path(tileOf(g.x), tileOf(g.z), tx, ty); g.targets = p ? p.map(([a, b]) => [tc(a), tc(b)]) : []; }
function guardSees(g) {
  if (grace > 0 || G.over) return 0;
  const d = Math.hypot(S.thief.x - g.x, S.thief.z - g.z);
  const range = 8 * (S.crouch ? 0.6 : 1) * (S.torchOn ? 1.4 : 1) * (S.alarm ? 1.2 : 1);
  if (d > range) return 0;
  const ang = Math.abs(TWR.angDiff(TWR.bearing(g.x, g.z, S.thief.x, S.thief.z), g.h));
  if (ang > 38 && d > 1.4) return 0;
  if (!grid.los(g.x, g.z, S.thief.x, S.thief.z, S.crouch)) return 0;
  return 1.25 - (d / range) * 0.75;
}
function updateGuard(g, dt) {
  const vis = guardSees(g);
  g.sees = vis > 0;
  let speed = 1.4;
  if (S.alarm && g.state !== 'tophone' && g.state !== 'atphone') {
    // lockdown: head for wherever a camera last saw the thief; chase on sight
    if (g.wait > 0) { g.wait -= dt; animateFigure(g.mesh, g.phase, false); return; }
    if (g.sees) { g.state = 'chase'; S.lastSeen = [S.thief.x, S.thief.z]; }
    speed = g.state === 'chase' ? 2.4 : 2.0;
    g.repath -= dt;
    if (g.repath <= 0 && S.lastSeen) { g.repath = g.state === 'chase' ? 0.5 : 1.2; guardGoTo(g, tileOf(S.lastSeen[0]), tileOf(S.lastSeen[1])); if (g.state === 'chase' && g.targets.length) g.targets[g.targets.length - 1] = [S.thief.x, S.thief.z]; }
    if (Math.hypot(S.thief.x - g.x, S.thief.z - g.z) < 1.1 && grid.los(g.x, g.z, S.thief.x, S.thief.z)) { guardBark(g, 'g_got', 0); lose('caught'); }
    if (!g.targets.length) { g.h += 90 * dt; if (g.state === 'chase' && !g.sees) g.state = 'search'; animateFigure(g.mesh, g.phase, false); return; }
  } else if (vis > 0 && g.state !== 'tophone') {
    if (g.state !== 'look') { g.state = 'look'; guardBark(g, 'g_huh', 10); }
    g.timer = 3.2; g.lookH = TWR.bearing(g.x, g.z, S.thief.x, S.thief.z);
  }
  if (g.state === 'look') {
    g.h += clamp(TWR.angDiff(g.lookH, g.h), -160 * dt, 160 * dt);
    if (!g.sees) { g.timer -= dt; if (g.timer <= 0) { g.state = 'return'; if (S.alert > 20) guardBark(g, 'g_wind', 4); const k = nearestRouteIndex(g); g.wi = k; guardGoTo(g, ...g.route[k]); } }
    if (S.alert > 70 && g.sees) guardBark(g, 'g_hey', 12);
    animateFigure(g.mesh, g.phase, false);
    return;
  }
  if (g.state === 'atphone') {
    g.timer -= dt;
    const pm = M.phones[g.phone];
    g.h += clamp(TWR.angDiff(TWR.bearing(g.x, g.z, pm.x - Math.sin(pm.group.rotation.y) * 0.6, pm.z - Math.cos(pm.group.rotation.y) * 0.6), g.h), -160 * dt, 160 * dt);
    if (g.timer <= 0) { if (S.alarm) { g.state = 'search'; g.repath = 0; } else { g.state = 'return'; const k = nearestRouteIndex(g); g.wi = k; guardGoTo(g, ...g.route[k]); } }
    animateFigure(g.mesh, g.phase, false);
    return;
  }
  if (g.state === 'pause') {
    g.timer -= dt; g.h += Math.sin(G.elapsed * 2.2 + g.i) * 50 * dt;
    if (g.timer <= 0) { g.state = 'patrol'; g.wi = (g.wi + 1) % g.route.length; guardGoTo(g, ...g.route[g.wi]); }
    animateFigure(g.mesh, g.phase, false);
    return;
  }
  if (!g.targets.length) {
    if (g.state === 'tophone') {
      g.state = 'atphone'; g.timer = 7; const ph = S.phones[g.phone];
      ph.ringing = false; ph.left = 0; audioPhones[g.phone] && audioPhones[g.phone].stop();
      setTimeout(() => guardBark(g, 'g_phone', 0), 600);
    } else if (!S.alarm) { g.state = 'pause'; g.timer = 1.2; }
    animateFigure(g.mesh, g.phase, false);
    return;
  }
  const [tx, tz] = g.targets[0], dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz);
  if (d < 0.08) { g.targets.shift(); return; }
  g.h += clamp(TWR.angDiff(TWR.bearing(g.x, g.z, tx, tz), g.h), -220 * dt, 220 * dt);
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
  if (d > TWR.CAM_RANGE || d < 0.5) return false;
  if (Math.abs(TWR.angDiff(TWR.bearing(c.x, c.z, x, z), cs.yaw)) > TWR.CAM_HALF) return false;
  return grid.los(c.x, c.z, x, z);
}
function updateCameras(dt) {
  let thiefSeen = false;
  for (const c of TWR.CAMERAS) {
    const cs = S.cams[c.id];
    cs.yaw = c.h + c.sweep * Math.sin((2 * Math.PI * G.elapsed * (S.alarm ? 1.6 : 1)) / c.period + c.x);
    if (cs.looped) { cs.loop -= dt; if (cs.loop <= 0) { cs.looped = false; cs.cool = 10; } }
    else if (cs.cool > 0) cs.cool = Math.max(0, cs.cool - dt);
    cs.seeing = !cs.looped && grace <= 0 && !G.over && camSees(c, cs, S.thief.x, S.thief.z);
    if (cs.seeing) thiefSeen = true;
    const m = M.cams[c.id];
    m.head.rotation.y = -rad(cs.yaw); m.head.rotation.x = -0.42;
    const blinkOn = cs.looped || Math.floor(G.elapsed * 2) % 2;
    m.led.material.color.setRGB(cs.looped ? 0.2 : 3, cs.looped ? 0.2 : 0.15, cs.looped ? 0.2 : 0.1).multiplyScalar(blinkOn ? 1 : 0.3);
    m.cone.visible = !cs.looped;
    m.cone.material.opacity = cs.seeing ? 0.09 : 0.035;
  }
  for (const g of guards) {
    const seen = TWR.CAMERAS.some((c) => !S.cams[c.id].looped && camSees(c, S.cams[c.id], g.x, g.z));
    if (seen) { g.seenAgo = 0; g.lx = g.x; g.lz = g.z; g.lh = g.h; } else g.seenAgo += dt;
  }
  if (thiefSeen && S.alarm) S.lastSeen = [S.thief.x, S.thief.z];
  return thiefSeen;
}

// ---------------------------------------------------------------- detection, caught, respawn, the end
function respawn() {
  const [tx, ty] = TWR.CHECKPOINTS[S.cp];
  S.thief.x = tc(tx); S.thief.z = tc(ty); S.alert = 0; grace = 3;
  if (hud.noteOpen) hud.showNote(null);
  for (const g of guards) if (g.state === 'look') { g.state = 'return'; const k = nearestRouteIndex(g); g.wi = k; guardGoTo(g, ...g.route[k]); }
}
function caught(byGuard) {
  G.caught++; S.left = Math.max(5, S.left - 30);
  sfx.fx('caught'); rumble(600, 1, 0.8);
  if (byGuard) guardBark(byGuard, 'g_got', 0);
  setTimeout(() => sfx.speak('h_caught', { style: 'system' }), byGuard ? 900 : 200);
  hud.showBanner('SPOTTED', 'Back to the last safe spot. That cost 30 seconds.', '#ff3b4f');
  tellHackers({ t: 'say', text: 'Thief spotted! Back to the last safe spot', col: '#ff3b4f' });
  respawn();
}
function lose(reason) {
  if (G.over) return;
  G.over = true; G.reason = reason; sfx.endGame(false); sfx.stopVoice(); sfx.siren(false);
  sfx.speak(reason === 'dawn' ? 'h_dawn' : 'h_fail', { style: 'system' });
  hud.showBanner(reason === 'dawn' ? 'OUT OF TIME' : 'CAUGHT', reason === 'dawn' ? 'The morning shift has arrived.' : 'Security got the thief.', '#ff3b4f');
  rumble(900, 1, 1);
  setTimeout(() => { ui.open(apps.lose, dirAt(0)); net.finish(); }, 2800);
}
function win() {
  if (G.over) return;
  G.over = G.won = true; sfx.endGame(true); sfx.win(); sfx.stopVoice(); sfx.siren(false);
  setTimeout(() => sfx.speak('h_win', { style: 'system' }), 700);
  hud.showBanner('CLEAN GETAWAY', 'HALO is yours.', '#3dff9a');
  setTimeout(() => { ui.open(apps.win, dirAt(0)); net.finish(); }, 2800);
}
function objective() {
  if (!G.started) return S.objective;
  const a = TWR.areaAt(tileOf(S.thief.x), tileOf(S.thief.z)), id = a ? a.id : '';
  if (S.alarm) return 'RUN for the lift! Hacker: rewire the sealed doors, loop the cameras, cut the lasers.';
  if (!S.doors.d1) return 'Get through the security gate. Hacker: tap the lock on your map and rewire it.';
  if (!S.doors.d2 && id !== 'corridor') return 'Find three clues about the CEO in the office (a photo, a plaque, a note). The hacker builds her password.';
  if (!S.doors.d2 || (id === 'corridor' && S.cp < 2)) return 'Lasers in the corridor: tell the hacker exactly when to cut them.' + (S.doors.d2 ? '' : ' The exec suite needs the password.');
  if (!S.doors.d3) return 'Read the whiteboard in the exec suite. The hacker knocks on those ports to open the server room.';
  if (!S.doors.d4) return 'Find the vault panel at the far end of the server room. The hacker enters the value in binary.';
  if (id !== 'vault') return 'Lasers at the vault. Cut them, then get inside.';
  return 'Take HALO. It will trigger a lockdown: be ready to run!';
}

// ---------------------------------------------------------------- sounds in the tower
const audioLasers = {}, audioPhones = {};
hooks.setupSound = () => {
  for (const L of TWR.LASERS) if (!audioLasers[L.id]) audioLasers[L.id] = sfx.laserHum();
  for (const p of TWR.PHONES) if (!audioPhones[p.id]) audioPhones[p.id] = sfx.makePhone();
};
function updateSound() {
  for (const L of TWR.LASERS) { const em = audioLasers[L.id]; if (!em) continue; const x = tc(L.tx), z = tc(L.ty), d = distTo(x, z); em.set(azOf(x, z), S.lasersOn && !G.over ? clamp(2.2 / (d + 0.6), 0, 1) * (grid.los(S.thief.x, S.thief.z, x, z) ? 1 : 0.3) : 0); }
  for (const p of TWR.PHONES) { const em = audioPhones[p.id]; if (!em) continue; const pm = M.phones[p.id], d = distTo(pm.x, pm.z); em.set(azOf(pm.x, pm.z), clamp(4 / (d + 1), 0.12, 1) * (grid.los(S.thief.x, S.thief.z, pm.x, pm.z) ? 1 : 0.45)); }
}

// ---------------------------------------------------------------- pointer: pop-ups, the big map behind, OPS
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(dir, null); return; }
  ui.pointer(dir, hud.opsHit(dir) ? 'Facilitator menu' : null);
}
function onClick(cx, cy) {
  sfx.unlock(); if (G.started) hooks.setupSound();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  if (hud.opsHit(dir)) { host.menu(); return; }
  const p = hud.backHit(dir);
  if (p && local && G.started) { localPad.tap(p[0], p[1]); drawBack(true); }
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY); downAt = null; });
addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------------------------------------------------------- subtitles and the direction marker
const subT = canvasTex(1800, 220);
const subMat = new THREE.MeshBasicMaterial({ map: subT, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
const subs = [[0, 2.5, 1.05], [180, 2.4, 1.0]].map(([az, d, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4 * 220 / 1800), subMat); m.renderOrder = 950; m.position.copy(dirAt(az)).multiplyScalar(d); m.position.y = y; m.lookAt(0, y, 0); E.rig.add(m); return m; });
let subQueue = [], subUntil = 0, subShown = null;
function drawSub(who, line) {
  redraw(subT, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    rr(x, 0, 0, w, h, 26, 'rgba(8,10,14,0.82)');
    if (who) fitT(x, who, w / 2, 44, w - 80, 34, who === 'Guard' ? '#ff9a40' : '#ff3fa4', 700, 'center');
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

// ---------------------------------------------------------------- what the phones see
function snapshot() {
  const r1 = (v) => Math.round(v * 10) / 10;
  const it = G.started && !G.over ? interactable() : null;
  return {
    t: 's', ph: G.over ? 'over' : G.started ? 'play' : 'lobby', won: G.won, reason: G.reason,
    left: Math.ceil(S.left), alarm: S.alarm, alL: Math.ceil(S.alarmLeft), al: Math.round(S.alert),
    th: [r1(S.thief.x), r1(S.thief.z), Math.round(S.thief.h)],
    gd: guards.map((g) => (g.seenAgo < 0.3 ? [r1(g.x), r1(g.z), Math.round(g.h), 1] : [r1(g.lx), r1(g.lz), Math.round(g.lh), 0])),
    cm: TWR.CAMERAS.map((c) => { const cs = S.cams[c.id]; return [Math.round(cs.yaw), cs.looped ? 1 : 0, Math.ceil(cs.looped ? cs.loop : cs.cool)]; }),
    dr: TWR.DOORS.map((d) => (S.doors[d.id] ? 1 : 0)),
    lz: [S.lasersOn ? 1 : 0, Math.ceil(S.laserOff), Math.ceil(S.laserCool)],
    pp: TWR.PHONES.map((p) => [S.phones[p.id].ringing ? 1 : 0, Math.ceil(S.phones[p.id].cool)]),
    hl: Object.fromEntries(Object.entries(S.hl).filter(([, v]) => v > 0).map(([k, v]) => [k, Math.ceil(v)])),
    core: S.core ? 1 : 0, obj: S.objective, pr: it ? (it.kind === 'door' ? null : it.label) : null, cr: S.crouch, to: S.torchOn,
  };
}
let snapT = 0, lastSnap = '';
function syncPhones(dt) {
  snapT -= dt;
  if (snapT > 0) return;
  snapT = 1 / 6;
  const s = snapshot();
  localPad.state(s);
  if (!net.online) return;
  const j = JSON.stringify(s);
  if (j === lastSnap && !G.started) return;
  lastSnap = j;
  for (const p of net.roster) if (p.connected && crew.has(p.id)) net.to(p.id, s);
}
let backT = 0;
function drawBack(force) {
  backT -= 1 / 60;
  if (!force && backT > 0) return;
  backT = 0.1;
  hud.backDraw((x, w, h) => localPad.draw(x, w, h, performance.now() / 1000));
}

// ---------------------------------------------------------------- loop
const hudEl = document.getElementById('hud');
let last = performance.now(), t = 0, seenPulse = 0;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const inp = pollPad();
  const live = G.started && !G.over && !paused;
  if (live) {
    G.elapsed += dt; S.elapsed = G.elapsed;
    if (S.alarm) { S.alarmLeft -= dt; if (S.alarmLeft <= 0) { S.alarmLeft = 0; lose('caught'); } }
    else { S.left -= dt; if (S.left <= 0) { S.left = 0; lose('dawn'); } }
    if (S.left < 120 && !said.two && TOTAL > 180) { said.two = true; sfx.speak('h_2min', { style: 'system' }); }
    moveThief(dt, inp);
    grace = Math.max(0, grace - dt);
    for (const k in S.hl) S.hl[k] = Math.max(0, S.hl[k] - dt);
    if (S.laserOff > 0) { S.laserOff -= dt; if (S.laserOff <= 0) { S.laserOff = 0; S.laserCool = 12; } } else if (S.laserCool > 0) S.laserCool = Math.max(0, S.laserCool - dt);
    for (const p of TWR.PHONES) { const ph = S.phones[p.id]; if (ph.ringing) { ph.left -= dt; if (ph.left <= 0) ph.ringing = false; } ph.cool = Math.max(0, ph.cool - dt); }
    for (const g of guards) updateGuard(g, dt);
    const camSeen = updateCameras(dt);
    let rate = 0, byGuard = null;
    for (const g of guards) { const v = guardSees(g); if (v > 0) { rate += 120 * v; byGuard = g; } }
    if (camSeen) rate += 55;
    S.seenBy = rate > 0 ? (byGuard ? 'guard' : 'camera') : null;
    if (!S.alarm) {
      if (rate > 0) { S.alert = Math.min(100, S.alert + rate * dt); seenPulse -= dt; if (seenPulse <= 0) { seenPulse = 0.45; rumble(140, S.alert / 140, 0.3); } }
      else S.alert = Math.max(0, S.alert - 16 * dt);
      if (S.alert >= 100) caught(byGuard);
    }
    if (S.lasersOn && grace <= 0) for (const L of TWR.LASERS) {
      const x = tc(L.tx), z = tc(L.ty);
      const inTile = tileOf(S.thief.x) === L.tx && tileOf(S.thief.z) === L.ty;
      const near = L.beams === 'z' ? Math.abs(S.thief.x - x) < 0.32 : Math.abs(S.thief.z - z) < 0.32;
      if (inTile && near) { sfx.fx('zap', 0); rumble(400, 0.8, 1); sfx.speak('h_laser', { style: 'system' }); if (S.alarm) { S.alarmLeft = Math.max(5, S.alarmLeft - 10); S.lastSeen = [S.thief.x, S.thief.z]; grace = 1.5; S.thief.x += L.beams === 'z' ? (S.thief.x > x ? 0.6 : -0.6) : 0; S.thief.z += L.beams === 'x' ? (S.thief.z > z ? 0.6 : -0.6) : 0; hud.showBanner('ZAPPED', 'The guards know where you are. Minus 10 seconds.', '#ff3b4f'); } else caught(null); break; }
    }
    TWR.CHECKPOINTS.forEach(([tx, ty], k) => { if (k > S.cp && tileOf(S.thief.x) === tx && tileOf(S.thief.z) === ty) S.cp = k; });
    if (S.core && distTo(tc(TWR.START[0]), tc(TWR.START[1])) < 1.4) win();
  }
  S.objective = objective();
  if (G.started && !G.over) {
    const it = interactable();
    hud.setPrompt(it ? (it.kind === 'door' ? it.label : (pad.gp ? 'A: ' : '') + it.label) : null);
    const n = hud.noteOpen;
    if (n && (hud.noteAge > 16 || distTo(n.at[0], n.at[1]) > 2.2)) hud.showNote(null);
  } else hud.setPrompt(null);

  // the tower turns and slides around the thief; the city only turns
  pivot.rotation.y = rad(S.thief.h);
  M.root.position.set(-S.thief.x, -(thiefAnim.eye + thiefAnim.bob), -S.thief.z);
  for (const g of guards) { g.mesh.position.set(g.x, 0, g.z); g.mesh.rotation.y = -rad(g.h); }
  { const h = rad(S.thief.h), fx = Math.sin(h), fz = -Math.cos(h);
    M.torch.position.set(S.thief.x + fx * 0.2 + Math.cos(h) * 0.25, thiefAnim.eye - 0.25, S.thief.z + fz * 0.2 + Math.sin(h) * 0.25);
    M.torch.target.position.set(S.thief.x + fx * 6, 0.7, S.thief.z + fz * 6); M.torch.intensity += ((S.torchOn ? 28 : 0) - M.torch.intensity) * Math.min(1, dt * 12); }
  for (const d of TWR.DOORS) {
    const dm = M.doors[d.id], target = S.doors[d.id] ? 1 : 0;
    dm.open += (target - dm.open) * Math.min(1, dt * (target ? 1.6 : 6));
    dm.panel.position.y = TWR.WALL_H / 2 + dm.open * (TWR.WALL_H - 0.25);
    const hacking = S.hacking === d.name && !target && Math.floor(t * 6) % 2;
    for (const s of [dm.scr, dm.scr2]) s.material.color.setRGB(target ? 0.2 : hacking ? 2.6 : 2.4, target ? 2.2 : hacking ? 1.4 : 0.15, target ? 0.4 : 0.1);
  }
  for (const L of TWR.LASERS) { const lm = M.lasers[L.id], on = S.lasersOn && !G.over; lm.beams.forEach((b) => { b.visible = on && Math.random() > 0.004; }); }
  for (const p of TWR.PHONES) { const pm = M.phones[p.id], r = S.phones[p.id].ringing; pm.light.material.color.setRGB(r && Math.floor(t * 4) % 2 ? 3 : 0.2, r && Math.floor(t * 4) % 2 ? 0.6 : 0.06, 0.05); pm.handset.position.x = -0.07 + (r ? Math.sin(t * 60) * 0.004 : 0); }
  M.exitRing.material.opacity = S.core ? 0.5 + 0.4 * Math.sin(t * 4) : 0;
  M.update(t); sky.update(dt, t);
  E.projMat.uniforms.flashCol.value.setRGB(1, 0.06, 0.1);
  E.projMat.uniforms.flash.value = S.alarm && !G.over ? Math.pow(Math.max(0, Math.sin(t * 5)), 2) * 0.16 : 0;

  sfx.update({ left: S.left, total: TOTAL, elapsed: G.elapsed, over: G.over, level: !G.started ? 0 : S.alarm ? 4 : S.alert > 70 ? 3 : S.alert > 25 || S.seenBy ? 2 : 1 });
  if (G.started) updateSound();
  syncPhones(dt);
  drawBack(false);
  subUpdate(dt);
  hud.update(dt);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hudEl.textContent = `${DESKTOP ? '' : 'Preview · '}${G.started ? (G.over ? (G.won ? 'escaped' : 'caught') : `${Math.ceil(S.left)}s · alert ${Math.round(S.alert)}`) : 'not started'} · WASD move, Q/E turn, Space use, F torch, C crouch · drag to look, click to use · F1 help`;
  else hudEl.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__bd = {
  E, G, S, TW, M, ui, apps, sfx, hud, guards, host, press, net, crew, localPad, handle, snapshot,
  set paused(v) { paused = v; },
  setThief(x, z, h) { S.thief.x = x; S.thief.z = z; if (h != null) S.thief.h = h; },
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  backPNG() { return hud.back.tex.userData.canvas.toDataURL(); },
  regionIds() { return ui.regions.map((r) => r.id); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
  panelClient(px, py) { const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  backClient(dx, dy) { const m = hud.back.mesh, w = m.geometry.parameters.width, h = m.geometry.parameters.height; const v = new THREE.Vector3((dx / 400 - 0.5) * w, (0.5 - dy / (400 * 1500 / 900)) * h, 0).applyMatrix4(m.matrixWorld); return E.dirToClient(v); },
  opsClient() { return E.dirToClient(hud.ops.mesh.getWorldPosition(new THREE.Vector3())); },
};

// ---------------------------------------------------------------- Igloo Remote
connectRemote(E, { id: 'backdoor', title: 'BACKDOOR', chime: () => sfx.click(),
  state() {
    return { phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing', timer: { left: S.left, total: TOTAL, label: 'Until dawn' },
      caps: { pause: true, time: true, restart: true },
      steps: [{ name: 'Security gate', done: S.doors.d1, answer: 'Rewire puzzle on the hacker\'s phone' }, { name: 'Exec suite', done: S.doors.d2, answer: `Password ${TW.password}` }, { name: 'Server room', done: S.doors.d3, answer: `Knock ${TW.knock.join(', ')}` }, { name: 'Vault', done: S.doors.d4, answer: `${TW.vault} = ${TW.vault.toString(2).padStart(8, '0')}` }, { name: 'Take HALO', done: S.core }, { name: 'Escape', done: G.won }],
      info: [['Objective', S.objective], ['Times spotted', String(G.caught)], ['Phones', net.online ? `Room ${net.room}` : net.status]],
      actions: G.started ? [{ id: 'skip', label: 'Open the next door', confirm: true }] : [{ id: 'start', label: 'Start the heist' }] };
  },
  cmd(m) { if (m.cmd === 'pause') paused = !!m.on; else if (m.cmd === 'time') S.left = Math.max(5, S.left + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action' && m.id === 'start') host.start(); else if (m.cmd === 'action' && m.id === 'skip') host.skip(); },
});
void desk; void TILE;
