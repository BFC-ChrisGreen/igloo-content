// RAINY DAY: Pour Decisions writes its disaster recovery plan, then a storm night tests it.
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
  // a printable copy of the group's plan, in a new window (Save as PDF from the print dialogue)
  printPlan(parts) {
    const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Pour Decisions: disaster recovery plan</title>
<style>body{font:15px/1.45 'Segoe UI',Arial,sans-serif;color:#222;max-width:760px;margin:30px auto;padding:0 20px}h1{font-size:26px;margin:0 0 4px;color:#2e211a}h2{font-size:18px;margin:22px 0 6px;color:#003e66;border-bottom:2px solid #d69a0f;padding-bottom:3px}p.m{color:#666;margin:0 0 10px}ul{margin:4px 0 0 18px;padding:0}li{margin:3px 0}.sig{margin-top:30px;display:flex;gap:40px}.sig div{flex:1;border-top:1px solid #999;padding-top:4px;color:#666}@media print{button{display:none}}</style></head><body>
<button onclick="print()" style="float:right;padding:8px 16px;font-size:15px">Print or save as PDF</button>
<h1>Pour Decisions: disaster recovery and business continuity plan</h1><p class="m">Fleetwood · Poulton · St Annes · Cleveleys · written ${new Date().toLocaleDateString('en-GB')}</p>
${parts.map((p, i) => `<h2>${i + 1}. ${esc(p.name)}</h2><ul>${p.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`).join('')}
<div class="sig"><div>Written by</div><div>Signed off by (incident lead)</div><div>Review date</div></div></body></html>`;
    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
    else apps.say('Your browser blocked the new window. Allow pop-ups for this page, then try again.', '#8a5a00', 8);
  },
};
const apps = createApps(G, sfx, room, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }
const OBJECTS = {
  bia: ['Cork board: impact analysis', () => apps.bia],
  till: ['The till: recovery targets', () => apps.targets],
  backups: ['The backup box', () => apps.backups],
  people: ['Staff laptop: roles and contacts', () => apps.people],
  binder: [() => (G.phase === 'storm' ? "Owner's laptop: the incident log" : "Owner's laptop: the plan binder"), () => (G.phase === 'storm' ? apps.incident : apps.binder)],
  phone: ['Café phone (voicemail and hints)', () => apps.phone],
  clock: ['Wall clock', () => apps.menu],
};
for (const s of D.SITES) OBJECTS['site:' + s.id] = [`${s.name}: the recovery site`, () => { apps.S4.focus = s.id; return apps.site; }];
const label = (id) => { const l = OBJECTS[id][0]; return typeof l === 'function' ? l() : l; };
{ const az = {}; for (const h of room.hit) { const c = new THREE.Vector3().setFromMatrixPosition(h.matrixWorld); az[h.userData.id] = ((Math.atan2(c.x, -c.z) * 180) / Math.PI + 360) % 360; } sfx.setPlaces(az); }
const centre = (m) => new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);
const objectOf = (id) => room.hit.find((h) => h.userData.id === id);

// ---------------------------------------------------------------- picking and pointer events
const ray = new THREE.Raycaster(), O = new THREE.Vector3();
function pick(dir) {
  if (!dir) return null;
  ray.set(O, dir.clone().normalize());
  const h = ray.intersectObjects(room.hit, false)[0];
  return h ? h.object : null;
}
// in the storm, only the incident log, the phone and the clock are in use
const canUse = (id) => !!OBJECTS[id] && (id === 'clock' || (G.started && !G.over && (G.phase === 'plan' || ['binder', 'phone'].includes(id))));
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
const STAMP = { bia: 'bia', targets: 'till', backups: 'backups', people: 'people' };
G.on('find', (k) => {
  sfx.stamp(STAMP[k] || 'site:Poulton');
  const n = ORDER.filter((o) => G.found[o]).length;
  setTimeout(() => sfx.speak(n === ORDER.length ? 'all' : 'st_' + k, { light: true }), 900);
});
// she checks in as time runs down (only during the plan, and only for times the game passes through)
const CHECKINS = [[600, 't10'], [300, 't5']].filter(([s]) => s < G.total - 30);
// the storm: the clock jumps to the night, the lights go, the water comes in, and the injects begin
G.on('storm', () => {
  ui.close();
  room.setStorm(true); room.setTV('storm'); room.setTimerLabel('RECOVERY TIME LEFT');
  sfx.storm(true); sfx.stopVoice();
  flash = 1.4;
  setTimeout(() => sfx.speak('storm', { light: true }), 1200);
  setTimeout(() => { ui.open(apps.incident, centre(objectOf('binder'))); playInject(0); }, 7000);
});
function playInject(i) {
  const inj = D.INJECTS[i];
  if (inj) sfx.speak(inj.voice, { ring: true, az: inj.who === 'Dan' || inj.who === 'Coastline IT' ? sfx.place('phone') : sfx.place('binder') });
}
G.on('inject', (i) => playInject(i));
G.on('win', () => {
  sfx.endGame(true); setTimeout(() => sfx.speak('win', { ring: true }), 2600);
  sfx.win(); room.setMood('won'); room.setStorm(false); room.setTV('clear'); sfx.storm(false);
  room.setTimerLabel('BACK IN BUSINESS'); room.setSign('OPEN', '#9fe6c4');
  setTimeout(() => ui.open(apps.win, dirAt(0)), 3000);
});
G.on('lose', () => { sfx.stopVoice(); sfx.endGame(false); setTimeout(() => sfx.speak('lose', { ring: true }), 1800); sfx.lose(); room.setMood('lost'); room.setSign("TIME'S UP", '#ff7a5a'); ui.open(apps.lose, dirAt(0)); });

const stub = { region: () => false, get hover() { return null; }, dirty() {} };
const drawScreen = (t, app) => redraw(t, (x, w, h) => { x.scale(w / CW, h / CH); app.draw(x, stub, CW, CH); });
const drawScreens = () => { drawScreen(room.screens.laptop, G.phase === 'storm' ? apps.incident : apps.binder); drawScreen(room.screens.people, apps.people); };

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
      if (G.phase === 'plan') while (CHECKINS.length && sec <= CHECKINS[0][0]) sfx.speak(CHECKINS.shift()[1], { ring: true });
    }
  }
  flash = Math.max(0, flash - dt * 2.5);
  E.projMat.uniforms.fade.value = 1 - Math.min(1, flash) * 0.3;
  screenT += dt;
  if (screenT > 0.5) { screenT = 0; drawScreens(); }
  room.update(dt, t);
  ui.update(dt);
  subs.update(dt);
  sfx.update({ left: G.left, started: G.started && !G.over, paused });
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${G.started ? (G.over ? (G.won ? 'back in business' : "time's up") : `${G.phase === 'storm' ? 'storm · ' : ''}${Math.floor(Math.ceil(G.left) / 60)}:${String(Math.ceil(G.left) % 60).padStart(2, '0')} left`) : 'not started'}${paused ? ' · paused' : ''} · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hooks
window.__rd = {
  A, D, E, G, ui, apps, room, host, sfx, subs,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOf(id) { return E.dirToClient(centre(objectOf(id))); },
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
  bia: D.ACTIVITIES.map(([n, , t]) => `${n}: ${D.TIERS[t].name}`).join(' · '),
  targets: D.SYSTEMS.map(([n, , , , rt, rp]) => `${n} ${D.RTO_OPTS[rt]} / ${D.RPO_OPTS[rp]}`).join(' · '),
  backups: 'Needs cloud every 15 min + an offline copy, 3+ copies, ≤ £60 (e.g. NAS + cloud 15 + USB home)',
  site: 'Poulton · tills hot · office warm · payroll and loyalty cold',
  people: 'Owner lead · Dan safety · Priya comms · Coastline IT recovery · printed + phones · template with gaps',
  storm: 'Stay out · card payments · cloud 15-min copy · isolate laptop · offline copy · Poulton · honest post',
};
connectRemote(E, { id: 'rainyday', title: 'Rainy Day', chime: () => sfx.click(),
  state() {
    const H = Object.fromEntries(HINTS.map(([id, , hs]) => [id, hs]));
    return { phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing', timer: { left: G.left, total: G.total, label: G.phase === 'storm' ? 'Recovery time left' : 'Storm due in' },
      caps: { pause: true, time: true, restart: true },
      steps: [...ORDER.map((k) => ({ name: CHECKS[k].title, done: !!G.found[k], hints: H[k], answer: __ANS[k] })), { name: 'The storm night', done: G.won, hints: H.storm, answer: __ANS.storm }],
      info: [['Part', G.phase === 'storm' ? `The storm: step ${Math.min(G.inject + 1, D.INJECTS.length)} of ${D.INJECTS.length}` : 'Writing the plan'], ['Hints used in the game', String(G.hints.size)], ['Penalties', G.penalties ? Math.round(G.penalties) + ' s' : 'none']],
      actions: G.started ? (G.over ? [] : [{ id: 'skip', label: G.phase === 'storm' ? 'Skip this storm step' : 'Skip the next station', confirm: true }]) : [{ id: 'start', label: 'Start the game' }] };
  },
  cmd(m) {
    if (m.cmd === 'pause') paused = !!m.on; else if (m.cmd === 'time') G.left = Math.max(5, G.left + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart();
    else if (m.cmd === 'action' && m.id === 'start') { sfx.unlock(); sfx.good(); G.start(); }
    else if (m.cmd === 'action' && m.id === 'skip') apps.skipNext();
  },
});
