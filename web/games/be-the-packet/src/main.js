import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI, CW, CH } from './ui.js';
import { createAudio } from './audio.js';
import { createApps } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createPanels } from './panels.js';
import { buildStations, buildTunnel } from './devices.js';
import { makeNet, screens, questions, STATIONS, TRACE } from './net.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI } from './util.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [60, 904]; // where the All games button sits on the menu panel

const q = new URLSearchParams(location.search);
const seed = parseInt(q.get('seed'), 10) || 1 + Math.floor(Math.random() * 99999);
const N = makeNet(seed), SCR = screens(N), Q = questions(N);
const E = createEngine({ bloom: 0.6, bloomRadius: 0.5, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur, bark) => showSubtitle(who, text, dur, bark),
});

// ---------------------------------------------------------------- state
const G = { mode: 'intro', si: 0, qi: 0, q: null, fb: null, wrong: new Set(), P: {}, view: 'request', guided: q.get('challenge') !== '1', delay: 0, mistakes: 0, dnsDone: false, t: 0, arrived: 0 };
const ARRIVE_DELAY = { switch: 0.1, router: 0.2, edge: 0.3, internet: 3, server: 12, home: 16 };
let audioStatus = null;

const { S: ROOMS, exits } = buildStations(N);
for (const g of Object.values(ROOMS)) { g.visible = false; E.world.add(g); }
const tunnel = buildTunnel(); E.world.add(tunnel.group);
const ui = createUI(E.rig);
const desk = setupDesktop(E, ui, { meshes: () => [] });

const host = {
  start() { if (G.mode !== 'intro') return; ui.close(); sfx.unlock(); sfx.startMusic(); arrive('laptop', true); sfx.speak('n_intro', { style: 'system' }); sfx.speak('sam_1', { style: 'guard', az: 75 }); sfx.speak('n_laptop', { style: 'system' }); },
  setGuided(v) { G.guided = v; sfx.click(); panels.redrawAll(); },
  questionCount: () => Q.total,
  choose(o) {
    if (G.fb || !G.q) return;
    if (o.ok) correct(G.q.why); else wrongAnswer(o.label, o.why);
  },
  cont() { if (!G.fb) return; if (G.fb.ok) next(); else { G.fb = null; sfx.click(); } },
  send() { if (!G.q || G.q.kind !== 'send') return; sfx.fx('send'); next(); },
  dns() { if (G.dnsDone) return; G.dnsDone = true; sfx.fx('dns'); panels.redrawAll(); },
  traceLines() { const all = TRACE(N); return all.slice(0, Math.min(all.length, 1 + Math.floor((G.t - G.arrived) / 0.6))); },
  menu() { sfx.click(); ui.open(apps.menu, dirAt(0)); },
  restart() { const p = new URLSearchParams(location.search); p.delete('seed'); if (!G.guided) p.set('challenge', '1'); else p.delete('challenge'); location.search = p.toString(); },
  skipQuestion() { skip(); },
  skipDevice() { const s = G.q ? G.q.station : null; let guard = 40; while (G.mode === 'station' && G.q && G.q.station === s && guard--) skip(); },
  isMuted: () => sfx.muted,
  toggleMute() { sfx.toggleMute(); },
  audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => { showMarker(k * 45); sfx.directionPing(k * 45); }, k * 1100); setTimeout(() => showMarker(null), 8 * 1100); },
};
const panels = createPanels(E.rig, G, N, SCR, host);
const apps = createApps(G, N, Q, sfx, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }

// ---------------------------------------------------------------- questions
function setQuestion(i) {
  G.qi = i; G.q = Q[i] || null; G.fb = null; G.wrong = new Set();
  if (G.q) G.view = (G.q.field || '').startsWith('reply') || (G.q.station === 'server' && G.q.kind === 'send') ? 'reply' : 'request';
  panels.redrawAll();
}
function apply(setObj) { if (setObj) Object.assign(G.P, setObj); }
function correct(why) { apply(G.q.set); G.fb = { ok: true, why }; sfx.good(); panels.redrawAll(); }
function wrongAnswer(label, why) {
  G.wrong.add(label); G.mistakes++; G.delay += 40; G.fb = { ok: false, why };
  sfx.error(); flash = 1; panels.redrawAll();
  if (G.t - lastDrop > 25) { lastDrop = G.t; sfx.speak('n_drop', { style: 'system' }); }
}
let flash = 0, lastDrop = -99;
function next() {
  const prev = G.q;
  const n = G.qi + 1;
  if (n >= Q.length) { travel('home'); return; }
  if (Q[n].station !== prev.station) { G.qi = n - 1; G.q = null; G.fb = null; travel(Q[n].station, n); return; }
  setQuestion(n);
}
function skip() {
  const qq = G.q; if (!qq || G.mode !== 'station') return;
  if (G.fb && G.fb.ok) { next(); return; }
  G.fb = null;
  if (qq.dns) G.dnsDone = true;
  if (qq.kind === 'choice') { correct(qq.why); next(); } else if (qq.kind === 'exit') { correct(qq.why); next(); } else next();
}
function onExit(ex) {
  const qq = G.q;
  if (G.mode !== 'station' || !qq || G.fb || qq.kind !== 'exit' || ex.station !== STATIONS[G.si].id) return false;
  if (ex.id === qq.answer) correct(qq.why); else wrongAnswer(ex.id, qq.wrong(ex.id));
  return true;
}

// ---------------------------------------------------------------- moving between devices
let tr = null;
function travelInfo(id) {
  if (id === 'switch') return { head: 'NEXT HOP', title: 'LIB-SW1', sub: '24-port access switch in the library', kind: 'switch', port: N.sw.lapPort, foot: `In through port ${N.sw.lapPort}` };
  if (id === 'router') return { head: 'NEXT HOP', title: 'CAMPUS-R1', sub: 'Branch router', kind: 'router', port: 'Gi0/0/0', foot: `Out of LIB-SW1 ${N.sw.gwPort}, in through CAMPUS-R1 Gi0/0/0` };
  if (id === 'edge') return { head: 'NEXT HOP', title: 'EDGE-R1', sub: 'Edge router: access list and NAT', kind: 'router', port: 'Gi0/0/0', foot: 'Out of CAMPUS-R1 Gi0/0/1, in through EDGE-R1 Gi0/0/0' };
  if (id === 'internet') return { head: 'LEAVING CAMPUS', title: 'The internet', sub: 'Your ISP, then the hosting company: router after router', foot: `Source address now ${N.public}` };
  if (id === 'server') return { head: 'ARRIVING', title: 'portal.northgate.ac.uk', sub: `Web server, ${N.server.ip}`, kind: 'server', port: 'eth0', foot: 'In through eth0' };
  return { head: 'THE REPLY', title: "Back to Sam's laptop", sub: `EDGE-R1 turns ${N.public}:${N.natPort} back into ${N.laptop.ip}:${N.sport}`, foot: 'Same journey, in reverse' };
}
function travel(to, qn) {
  G.mode = 'travel';
  tr = { to, qn, t: 0, dur: to === 'internet' ? 6 : to === 'home' ? 6 : 3.6, swapped: false };
  sfx.fx('whoosh');
}
function arrive(id, first) {
  for (const g of Object.values(ROOMS)) g.visible = false;
  (ROOMS[id] || ROOMS.laptop).visible = true;
  G.arrived = G.t;
  if (!first) G.delay += ARRIVE_DELAY[id] || 0;
  if (id === 'home') {
    G.mode = 'final'; G.si = STATIONS.length; G.q = null;
    panels.showStation('home');
    sfx.endGame(true); sfx.win();
    sfx.speak('n_reply', { style: 'system' }); sfx.speak('sam_2', { style: 'guard', az: 180 });
    return;
  }
  G.mode = 'station'; G.si = STATIONS.findIndex((s) => s.id === id);
  panels.showStation(id);
  if (!first) { sfx.fx('arrive'); sfx.speak(STATIONS[G.si].voice, { style: 'system' }); }
  setQuestion(tr && tr.qn != null ? tr.qn : G.qi);
}
function travelUpdate(dt) {
  if (!tr) return;
  tr.t += dt;
  const fadeT = 0.35;
  if (!tr.swapped) {
    if (tr.t < fadeT) E.projMat.uniforms.fade.value = 1 - tr.t / fadeT;
    else {
      tr.swapped = true;
      for (const g of Object.values(ROOMS)) g.visible = false;
      panels.showStation('none'); panels.pk.mesh.visible = false;
      tunnel.group.visible = true; panels.showTravel(travelInfo(tr.to));
    }
  } else if (tr.t < tr.dur) {
    E.projMat.uniforms.fade.value = Math.min(1, (tr.t - fadeT) / fadeT, (tr.dur - tr.t) / fadeT);
  } else {
    tunnel.group.visible = false; panels.showTravel(null); panels.pk.mesh.visible = true;
    const to = tr.to; arrive(to); tr = null; fadeIn = 0;
  }
}
let fadeIn = 1;

// ---------------------------------------------------------------- pointer
const ray = new THREE.Raycaster(), O = new THREE.Vector3();
function exitAt(dir) {
  if (!dir || G.mode !== 'station') return null;
  ray.set(O, dir.clone().normalize());
  const vis = exits.filter((m) => m.parent.visible);
  const h = ray.intersectObjects(vis)[0];
  return h ? h.object : null;
}
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(dir, null); return; }
  const onPanel = panels.move(dir);
  const ex = onPanel ? null : exitAt(dir);
  ui.pointer(dir, ex ? ex.userData.exit.label : null);
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  if (G.mode === 'travel') return;
  if (panels.click(dir)) return;
  const ex = exitAt(dir);
  if (ex) { if (!onExit(ex.userData.exit)) sfx.click(); }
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

// ---------------------------------------------------------------- subtitles (front above the packet, back above the screens) and the test marker
const subT = canvasTex(1800, 220);
const subMat = new THREE.MeshBasicMaterial({ map: subT, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
const subs = [[0, 2.5, 1.0], [180, 2.6, 0.98]].map(([az, d, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4 * 220 / 1800), subMat); m.renderOrder = 950; m.position.copy(dirAt(az)).multiplyScalar(d); m.position.y = y; m.lookAt(0, y, 0); E.rig.add(m); return m; });
let subQueue = [], subUntil = 0, subShown = null;
function drawSub(who, line) {
  redraw(subT, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    rr(x, 0, 0, w, h, 26, 'rgba(8,10,14,0.82)');
    if (who) fitT(x, who, w / 2, 44, w - 80, 34, who === 'Sam' ? '#7fd0ff' : '#ffc040', 700, 'center');
    const n = wrap(x, line, 0, 0, w - 120, 46, 54, null, 600);
    wrap(x, line, w / 2, (who ? 120 : 110) - (n - 1) * 27 + 12, w - 120, 46, 54, '#ffffff', 600, UI, 'center');
  });
}
function showSubtitle(who, text, dur) {
  if (who === null) { subQueue = []; subUntil = 0; return; }
  const parts = text.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  for (const p of parts) { const last = chunks[chunks.length - 1]; if (last && (last + ' ' + p).length < 90) chunks[chunks.length - 1] = last + ' ' + p; else chunks.push(p); }
  const total = chunks.reduce((a, c) => a + c.length, 0), now = performance.now();
  let t = now;
  subQueue = chunks.map((c) => { const d = (c.length / total) * dur * 1000; const e = { who, line: c, from: t, to: t + d }; t += d; return e; });
  subUntil = t + 600;
}
function subUpdate(dt) {
  const now = performance.now(), cur = subQueue.find((e) => now >= e.from && now < e.to) || (now < subUntil ? subQueue[subQueue.length - 1] : null);
  if (cur && cur !== subShown) { subShown = cur; drawSub(cur.who, cur.line); }
  subMat.opacity += ((cur ? 1 : 0) - subMat.opacity) * Math.min(1, dt * 6);
  if (!cur && subMat.opacity < 0.02) subShown = null;
}
void subs;
const marker = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.4), depthTest: false }));
marker.renderOrder = 960; marker.visible = false; E.rig.add(marker);
function showMarker(az) { if (az == null) { marker.visible = false; return; } marker.visible = true; marker.position.copy(dirAt(az)).multiplyScalar(2.6); marker.position.y = -0.5; }

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now();
ROOMS.laptop.visible = true;
panels.showStation('laptop'); setQuestion(0);
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; G.t += dt;
  travelUpdate(dt);
  if (!tr) { fadeIn = Math.min(1, fadeIn + dt / 0.4); E.projMat.uniforms.fade.value = fadeIn; }
  tunnel.update(dt, tr ? 1 : 0);
  // port LEDs flicker like real traffic; the right port blinks fast once chosen
  for (const m of exits) if (m.userData.led && m.parent.visible) m.userData.led.material.color.setRGB(0.2, Math.random() > 0.15 ? 2.2 : 0.25, 0.5);
  flash = Math.max(0, flash - dt * 2.5);
  E.projMat.uniforms.flashCol.value.setRGB(1, 0.08, 0.05); E.projMat.uniforms.flash.value = flash * 0.14;
  sfx.update({ left: 999, total: 999, elapsed: G.t, over: G.mode === 'final', level: G.mode === 'intro' ? 0 : Math.min(3, 1 + Math.floor(G.si / 2)) });
  subUpdate(dt);
  panels.update();
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${G.mode} · ${STATIONS[G.si] ? STATIONS[G.si].title : 'done'} · delay ${Math.round(G.delay)} ms · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__bp = {
  E, G, N, Q, ui, apps, sfx, panels, host, exits,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); if (!r) return null; const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3(((r.x + r.w / 2) / CW - 0.5) * p.geometry.parameters.width, (0.5 - (r.y + r.h / 2) / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  clientOn(which, id) { const r = panels.regions(which).find((rr2) => rr2.id === id); return r ? E.dirToClient(panels.pointOn(which, r.x + r.w / 2, r.y + r.h / 2)) : null; },
  ids(which) { return panels.regions(which).map((r) => r.id); },
  clientOfExit(id) { const m = exits.find((e) => e.userData.exit.id === id && e.parent.visible); if (!m) return null; const v = new THREE.Vector3(); m.getWorldPosition(v); return E.dirToClient(v); },
};

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
const __ansFor = (sid) => Q.filter((q) => q.station === sid && q.kind !== 'send').map((q) => (q.kind === 'exit' ? `Click ${q.answer}` : (q.options.find((o) => o.ok) || {}).label)).join(' · ');
connectRemote(E, { id: 'packet', title: 'Packet', chime: () => sfx.click(),
  state() {
    return { phase: G.mode === 'intro' ? 'intro' : G.mode === 'final' ? 'won' : 'playing', untimed: 'Not timed: go at the room\'s pace',
      caps: { restart: true }, note: G.guided ? 'guided' : 'challenge',
      steps: STATIONS.map((s, i) => ({ name: s.title, done: G.mode === 'final' || i < G.si, hints: [], answer: __ansFor(s.id) })),
      info: [['Wrong answers', String(G.mistakes)]],
      actions: G.mode === 'intro' ? [{ id: 'start', label: 'Send the request' }] : G.mode === 'station' ? [{ id: 'skipq', label: 'Skip this question', confirm: true }, { id: 'skipd', label: 'Skip this device', confirm: true }] : [] };
  },
  cmd(m) { if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action') { if (m.id === 'start') { sfx.unlock(); host.start(); } else if (m.id === 'skipq') host.skipQuestion(); else if (m.id === 'skipd') host.skipDevice(); } },
});
