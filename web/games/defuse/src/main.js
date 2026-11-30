import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { buildRoom, SLOTS, MW, MH } from './room.js';
import { createUI, CW, CH } from './ui.js';
import { createApps } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { createModules } from './modules.js';
import { makeBomb, DIFFICULTY, answers as __answers, MODULE_NAMES as __MN } from './bomb.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI } from './util.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [1172, 3]; // in the title bar, where this menu has room

const q = new URLSearchParams(location.search);
const level = DIFFICULTY[q.get('level')] ? q.get('level') : 'medium';
const seed = parseInt(q.get('seed'), 10) || 1 + Math.floor(Math.random() * 99999);
const bomb = makeBomb(seed, level);
const E = createEngine({ bloom: 0.6, bloomRadius: 0.45, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur) => showSubtitle(who, text, az, dur),
});
sfx.setPlaces({ ...SLOTS });

// ---------------------------------------------------------------- game state
const G = { total: (parseFloat(q.get('time')) || bomb.minutes) * 60, left: 0, elapsed: 0, strikes: 0, started: false, over: false, won: false };
G.left = G.total;
let paused = false, flash = 0, audioStatus = null;
const said = {};
const env = {
  running: () => G.started && !G.over && !paused,
  timeLeft: () => G.left,
  sound: (type, name, arg) => (name === 'morse' ? sfx.bomb('morse', SLOTS[type], arg) : sfx.bomb(name, SLOTS[type], arg)),
  strike(type) {
    if (G.over) return;
    G.strikes++; flash = 1; room.strikeShake(); sfx.buzzer(SLOTS[type]);
    if (G.strikes >= 3) { explode(); return; }
    sfx.stopVoice(); sfx.speak(G.strikes === 1 ? 'strike1' : 'strike2', { style: 'system' });
  },
  solve(type) {
    sfx.good(); 
    if (bomb.modules.every((m) => mods[m].solved)) { win(); return; }
    sfx.speak('module', { style: 'system' });
  },
};
const mods = createModules(bomb, env);
const room = buildRoom(E.world, E.renderer, bomb, mods);
const ui = createUI(E.rig);
const desk = setupDesktop(E, ui, { meshes: () => [] });

function reload(params) { const p = new URLSearchParams(location.search); for (const [k, v] of Object.entries(params)) (v == null ? p.delete(k) : p.set(k, v)); location.search = p.toString(); }
const host = {
  mods,
  start() { G.started = true; ui.close(); sfx.startMusic(); sfx.speak('armed', { style: 'system' }); },
  setLevel(k) { if (k !== level) reload({ level: k, seed: null }); },
  restart() { reload({ seed: null }); },
  togglePause() { paused = !paused; sfx.click(); },
  isPaused: () => paused,
  toggleMute() { sfx.toggleMute(); },
  isMuted: () => sfx.muted,
  audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => { showMarker(k * 45); sfx.directionPing(k * 45); }, k * 1100); setTimeout(() => showMarker(null), 8 * 1100); },
  directionPing() { showMarker(0); sfx.directionPing(0); setTimeout(() => showMarker(null), 1200); },
};
const apps = createApps(G, bomb, sfx, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }

function explode() {
  G.over = true; sfx.endGame(false); sfx.stopVoice(); sfx.boom(); room.setMood('boom'); room.setTimer(0, G.strikes, 'boom');
  flash = 1;
  setTimeout(() => ui.open(apps.lose, dirAt(0)), 3200);
}
function win() {
  G.over = G.won = true; sfx.endGame(true); sfx.win(); room.setMood('won'); room.setTimer(G.left, G.strikes, 'won');
  setTimeout(() => sfx.speak('win', { style: 'system' }), 900);
  setTimeout(() => ui.open(apps.win, dirAt(0)), 3000);
}

// ---------------------------------------------------------------- picking: modules are clicked directly on the wall
const ray = new THREE.Raycaster(), O = new THREE.Vector3();
function pick(dir) {
  if (!dir) return null;
  ray.set(O, dir.clone().normalize());
  const h = ray.intersectObjects([...room.pickables, ...room.hits], false)[0];
  if (!h) return null;
  if (h.object.userData.module) return { module: mods[h.object.userData.module], px: h.uv.x * MW, py: (1 - h.uv.y) * MH };
  return { id: h.object.userData.id, label: h.object.userData.label };
}
let hoverMod = null, downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(dir, null); return; }
  const p = pick(dir);
  const m = p && p.module ? p.module : null;
  if (hoverMod && hoverMod !== m) hoverMod.move(null);
  hoverMod = m;
  if (m) m.move(p.px, p.py);
  ui.pointer(dir, p && !p.module ? p.label : null);
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  const p = pick(dir);
  if (!p) return;
  if (p.module) { p.module.click(p.px, p.py); return; }
  if (p.id === 'facilitator') { sfx.click(); ui.open(apps.menu, dirAt(0)); }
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
let last = performance.now(), t = 0, lastSec = -1;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (env.running()) {
    G.left -= dt * (1 + 0.25 * G.strikes); G.elapsed += dt;
    if (G.left <= 0) { G.left = 0; explode(); }
    const sec = Math.ceil(G.left);
    if (sec !== lastSec) {
      lastSec = sec; room.setTimer(G.left, G.strikes, 'armed'); sfx.tick(SLOTS.timer, sec <= 30 || G.strikes > 0);
      for (const [k, s] of [['t120', 120], ['t60', 60], ['t30', 30]]) if (sec === s && !said[k] && G.total > s + 5) { said[k] = true; sfx.speak(k, { style: 'system' }); }
    }
  }
  for (const m of Object.values(mods)) {
    if (m.offline) continue;
    if (m.flashT > 0) { m.flashT = Math.max(0, m.flashT - dt * 2); m.dirty = true; }
    if (env.running() && m.tick) m.tick(dt);
    if (m.type === 'button' && env.running() && Math.ceil(G.left) !== m.shown) { m.shown = Math.ceil(G.left); m.dirty = true; }
    if (m.dirty) m.draw();
  }
  flash = Math.max(0, flash - dt * 2.5);
  E.projMat.uniforms.fade.value = 1 - flash * 0.4;
  sfx.update({ left: G.left, total: G.total, elapsed: G.elapsed, over: G.over });
  subUpdate(dt);
  room.update(dt, t);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${G.started ? (G.over ? (G.won ? 'disarmed' : 'boom') : `${Math.floor(Math.ceil(G.left) / 60)}:${String(Math.ceil(G.left) % 60).padStart(2, '0')} · strikes ${G.strikes}`) : 'not started'} · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__df = {
  E, G, bomb, mods, room, ui, apps, sfx,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOfModule(type, px, py) { const f = room.faces[type]; f.updateMatrixWorld(); return E.dirToClient(new THREE.Vector3((px / MW - 0.5) * 1.5, (0.5 - py / MH) * 1.125, 0).applyMatrix4(f.matrixWorld)); },
  regionOf(type, id) { const r = mods[type].regions.find((q2) => q2.id === id); return r ? [r.X + r.W / 2, r.Y + r.H / 2] : null; },
  clientOfHit(id) { const m = room.hits.find((h) => h.userData.id === id); m.updateMatrixWorld(); return E.dirToClient(new THREE.Vector3().setFromMatrixPosition(m.matrixWorld)); },
  regionIds() { return ui.regions.map((r) => r.id); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
  panelClient(px, py) { const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
};
void redraw; void fitT; void wrap; void rr; void UI;

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
connectRemote(E, { id: 'defuse', title: 'Defuse', chime: () => sfx.click(),
  state() {
    const ans = __answers(bomb), info = bomb.info;
    return { phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing', timer: { left: G.left, total: G.total },
      caps: { pause: true, time: true, restart: true }, note: 'Keypad # numbers are the symbol order in the manual',
      steps: bomb.modules.map((m) => ({ name: __MN[m], done: !!host.mods[m].solved, hints: [], answer: ans[m] })),
      info: [['Serial', info.serial], ['Strikes', String(G.strikes)], ['Indicators', info.indicators.map((i) => `${i.label} ${i.lit ? 'lit' : 'unlit'}`).join(', ') || 'none']],
      actions: G.started ? [] : [{ id: 'start', label: 'Start the bomb' }] };
  },
  cmd(m) { if (m.cmd === 'pause') paused = !!m.on; else if (m.cmd === 'time') G.left = Math.max(5, G.left + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action' && m.id === 'start') { sfx.unlock(); host.start(); } },
});
