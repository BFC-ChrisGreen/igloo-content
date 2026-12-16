// NEON SHIFT: a party game for 2 to 6 players. The night crew of a control room high above a
// cyberpunk city; each phone is a role's workstation. Orders go to everyone, controls belong to
// someone else, so the crew has to shout. Three shifts, three incidents, about ten minutes.
import * as THREE from 'three';
import { PREVIEW, DESKTOP, CFG, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI, CW, CH } from './ui.js';
import { buildCity, DISTRICTS } from './city.js';
import { createHud } from './hud.js';
import { createGame } from './game.js';
import { createNet } from './net.js';
import { createAudio } from './audio.js';
import { createSubs } from './subs.js';
import { connectRemote } from './igloo-remote.js';
import { homeButton } from './allgames.js';
import { rr, fitT, T } from './util.js';
import * as D from './data.js';

const q = new URLSearchParams(location.search);
const E = createEngine({ bloom: 0.75, bloomRadius: 0.5, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const city = buildCity(E.world);
const ui = createUI(E.rig);
const desk = setupDesktop(E, ui, { meshes: () => [] });
const subs = createSubs(E.rig);
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, secs) => subs.show(who, text, secs),
});
const G = createGame();
const hud = createHud(city, { DESKTOP });
const showCursor = q.get('cursor') !== '0';
const cardAz = (pid) => { const i = G.players.findIndex((p) => p.id === pid); return [-36, 36, -80, 80, -124, 124][i] ?? 0; };
const S0 = { G, net: null, crew: [], qr: null };

// ---------------------------------------------------------------- phones
let qrFor = '';
const net = createNet({
  onRoster(list) {
    const before = S0.crew.length;
    S0.crew = list.filter((p) => p.connected).slice(0, 6);
    if (S0.crew.length > before && G.phase === 'lobby') sfx.join(0);
    for (const p of G.players) G.setConnected(p.id, !!list.find((r) => r.id === p.id && r.connected));
  },
  onInput(id, control, value) { G.input(id, control, value); },
  onStatus(N) {
    if (N.qrUrl && N.qrUrl !== qrFor) {
      qrFor = N.qrUrl;
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => { S0.qr = img; };
      img.src = N.qrUrl;
    }
  },
});
S0.net = net;
S0.onStart = () => { if (!S0.crew.length) return; sfx.unlock(); sfx.click(); G.begin(S0.crew.map((p) => ({ id: p.id, name: p.name, color: p.color }))); net.start(); sfx.speak('intro', { now: true }); };
S0.onSolo = () => { sfx.unlock(); sfx.click(); G.begin(null); sfx.speak('intro_solo', { now: true }); };
S0.onAgain = () => {
  sfx.click();
  if (G.solo) return S0.onSolo();
  const crew = G.players.filter((p) => p.connected).map((p) => ({ id: p.id, name: p.name, color: p.color }));
  if (!crew.length) return S0.onNewCrew();
  net.lobby(); setTimeout(() => { G.begin(crew); net.start(); }, 300);
};
S0.onNewCrew = () => { sfx.click(); net.lobby(); G.toLobby(); };
S0.press = (pid, control, value) => { sfx.unlock(); sfx.press(0); G.input(pid, control, value); };

// what each phone shows: its role, its controls (or the big incident button) and its order card
function phoneView(p) {
  const v = { role: p.role.name, theme: p.role.col, score: p.score, values: p.values, alert: '', hint: '', controls: p.controls, card: null };
  const sh = D.SHIFTS[G.shift];
  if (G.phase === 'brief') { v.card = { text: `Get ready · ${sh.name}`, secs: 7, serial: 900000 + G.shift, kind: 'info' }; v.hint = `You're the ${p.role.name}: you ${p.role.does}.`; }
  else if (G.phase === 'shift') {
    if (p.order) v.card = { text: p.order.text, secs: Math.round(p.order.total), serial: p.order.serial, kind: 'order' };
    v.hint = 'Shout your order! If it\'s on your screen, hit it yourself.';
    v.alert = G.stability < 35 ? 'danger' : G.stability < 60 ? 'warn' : '';
  } else if (G.phase === 'incident') {
    const I = G.incident, s = G.nextStepFor(p.id), idx = s ? I.steps.indexOf(s) : -1;
    v.controls = [{ id: 'big', label: s ? s.label : 'Cheer the Crew', kind: 'big' }];
    v.card = { text: `${I.def.name} · ${DISTRICTS[I.district].name}`, secs: Math.round(D.INCIDENT_SECS), serial: 800000 + G.shift, kind: 'incident' };
    v.alert = 'danger';
    v.hint = s ? (idx === I.step ? 'It\'s your step: press it NOW!' : `You're step ${idx + 1} of ${I.steps.length}. Wait for your turn.`) : 'No step for you: cheer your crew on!';
  } else if (G.phase === 'between') {
    const last = G.incidents[G.incidents.length - 1];
    v.card = { text: last.ok ? 'Incident cleared!' : 'Incident failed', secs: 0, serial: 700000 + G.shift, kind: last.ok ? 'info' : 'incident' };
    v.hint = 'Look up at the wall: what just happened?';
  } else if (G.phase === 'results') {
    v.card = { text: G.results.rank[1], secs: 0, serial: 600000, kind: 'info' };
    v.hint = `You did ${p.did} orders tonight. Look up at the wall.`;
  }
  return v;
}
let lastPhase = 'lobby';
function syncPhones() {
  if (G.solo || !net.online) return;
  if (G.phase === 'results' && lastPhase !== 'results') net.finish();
  lastPhase = G.phase;
  if (G.phase === 'lobby') return;
  for (const p of G.players) net.player(p.id, phoneView(p));
  const sh = D.SHIFTS[G.shift];
  net.statusLine(G.phase === 'results' ? `END OF THE NIGHT · CITY ${G.stability}%` : G.phase === 'incident' ? `INCIDENT · ${G.incident.def.name}` : `${sh.name} · ${sh.sub} · CITY ${G.stability}%`);
}

// ---------------------------------------------------------------- game events: sound, voice and the city
G.on('brief', (sh) => { sfx.setIntensity(1); setTimeout(() => sfx.speak('shift' + (G.shift + 1)), G.shift === 0 ? 9000 : 300); });
G.on('shift', () => { sfx.setIntensity(2 + G.shift * 0.6); });
G.on('order', (p) => sfx.order(cardAz(p.id)));
G.on('hit', (p, doer) => sfx.hit(cardAz(doer.id)));
G.on('miss', (p, o) => { sfx.miss(city.districtAz(o.district)); flash = 0.6; });
G.on('press', (p) => sfx.press(cardAz(p.id)));
G.on('incident', (I) => { sfx.setIntensity(4); sfx.alarm(city.districtAz(I.district)); sfx.power(false, city.districtAz(I.district)); sfx.speak(I.def.voice, { now: true }); flash = 1; });
G.on('step', (I, p) => sfx.step(cardAz(p.id)));
G.on('early', () => sfx.early());
G.on('cheer', (p) => sfx.cheer(cardAz(p.id)));
G.on('incidentEnd', (I) => {
  sfx.setIntensity(1.2);
  if (I.ok) { sfx.cleared(); sfx.power(true, city.districtAz(I.district)); sfx.speak('cleared', { now: true }); }
  else { sfx.failed(city.districtAz(I.district)); sfx.speak('failed', { now: true }); }
});
G.on('results', (R) => {
  sfx.setIntensity(0.6); sfx.fanfare();
  const k = { 'NEON LEGENDS': 'r_legend', 'CITY SAVERS': 'r_savers', 'JUST ABOUT': 'r_just', 'LIGHTS OUT': 'r_out' }[R.rank[1]];
  setTimeout(() => sfx.speak(k, { now: true }), 1200);
});
G.on('lobby', () => { sfx.setIntensity(0.5); for (let i = 0; i < 6; i++) city.setHealth(i, 1); });
city.onEvent((e) => { if (e === 'bolt') setTimeout(() => sfx.thunder(), 400); });

// ---------------------------------------------------------------- the facilitator menu (behind the OPS badge)
const SM = { confirm: null };
const menu = {
  live: true,
  draw(x, u, w, h) {
    x.fillStyle = '#0c0718'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffb02e'; x.fillRect(0, 0, w, 8);
    fitT(x, 'OPS · facilitator', 50, 62, 900, 44, '#ffb02e', 900, 'left', 'Kanit, Impact, sans-serif');
    const phase = { lobby: 'Lobby', brief: 'Briefing', shift: `Shift ${G.shift + 1}`, incident: 'Incident', between: 'Between shifts', results: 'Results' }[G.phase];
    T(x, `${phase}${G.paused ? ' · PAUSED' : ''}${G.phase !== 'lobby' && G.phase !== 'results' ? ` · ${Math.ceil(G.left)} s left` : ''}`, 50, 120, 30, '#fff', 600);
    T(x, net.online ? `Phones: room ${net.room} · ${S0.crew.length} connected` : `Phones: ${net.error || net.status}`, 50, 164, 24, '#bdb6e8', 500);
    const B = (i, label, id, fn, col = '#2a1f4a') => {
      const X = 50 + (i % 3) * 510, Y = 220 + Math.floor(i / 3) * 140;
      const hv = u.region(X, Y, 490, 120, id, fn);
      rr(x, X, Y, 490, 120, 18, hv ? '#3d2d6b' : col, '#ffffff22', 2);
      fitT(x, label, X + 245, Y + 62, 450, 34, '#fff', 700, 'center');
    };
    const inGame = G.phase !== 'lobby' && G.phase !== 'results';
    B(0, G.paused ? 'Resume' : 'Pause', 'pause', () => { if (!inGame) return; G.paused = !G.paused; if (!G.solo) net.pause(); sfx.click(); });
    B(1, 'Skip ahead', 'skip', () => { if (inGame) { G.skip(); sfx.click(); } });
    B(2, 'Add 30 seconds', 'add', () => { if (inGame) { G.left += 30; sfx.click(); } });
    B(3, sfx.muted ? 'Sound: OFF' : 'Sound: ON', 'mute', () => sfx.toggleMute());
    B(4, SM.confirm === 'end' ? 'Click again to end' : 'End the night now', 'end', () => { if (!inGame) return; if (SM.confirm === 'end') { SM.confirm = null; G.endNow(); ui.close(); } else SM.confirm = 'end'; }, SM.confirm === 'end' ? '#7a1f3a' : undefined);
    B(5, SM.confirm === 'lobby' ? 'Click again for lobby' : 'Back to the lobby', 'lobby', () => { if (SM.confirm === 'lobby') { SM.confirm = null; S0.onNewCrew(); ui.close(); } else SM.confirm = 'lobby'; }, SM.confirm === 'lobby' ? '#7a1f3a' : undefined);
    rr(x, 50, 520, w - 100, 380, 18, '#160f2a');
    T(x, 'How it plays', 80, 560, 28, '#ffb02e', 700);
    const tips = ['Orders appear on every phone. The control named is usually on another player\'s phone: they have to shout.',
      'A miss darkens a district. Each shift ends with an incident: big buttons, pressed in the order on the wall.',
      'No phones? "Play on this screen" runs three crew stations on the main hologram, all clickable.',
      'Afterwards, ask: which job did each role do? Why does the incident order matter?'];
    tips.forEach((t, i) => fitT(x, '• ' + t, 80, 616 + i * 62, w - 160, 24, '#e8e4ff', 500));
    homeButton(x, u, w - 360, 936);
  },
  onClose() { SM.confirm = null; },
};

// ---------------------------------------------------------------- pointer
let downAt = null, flash = 0;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(showCursor ? dir : null, null); return; }
  const h = hud.pointer(dir);
  ui.pointer(showCursor || h ? dir : null, h === 'ops' ? 'Facilitator menu' : null);
  desk.hover(!!h);
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  const r = hud.click(dir);
  if (r === 'ops') { sfx.click(); ui.open(menu, new THREE.Vector3(0, 0, 1)); }
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY); downAt = null; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.key === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); }
  if (e.key === 'F2' && !DESKTOP) { q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); e.preventDefault(); }
  if (e.key === 'F3' && PREVIEW) { E.pView.outside = !E.pView.outside; e.preventDefault(); }
  if (e.key === 'F7') { sfx.toggleMute(); e.preventDefault(); }
  if (e.key === 'Escape' && ui.app) ui.close();
});

// ---------------------------------------------------------------- loop
const hudEl = document.getElementById('hud');
let last = performance.now(), t = 0, mainT = 0, cardT = 0, tagT = 0, syncT = 0, lastSec = -1;
if (DESKTOP) setTimeout(() => E.zoomTo(new THREE.Vector3(0, 0.1, -4.1), 4.4, 2.5, 4.1, 'main'), 50);
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  step(dt);
  if (!window.__manual) requestAnimationFrame(frame);
}
function step(dt) {
  G.tick(dt);
  for (let i = 0; i < 6; i++) city.setHealth(i, G.health[i]);
  if (['shift', 'incident'].includes(G.phase) && !G.paused) {
    const sec = Math.ceil(G.left);
    if (sec !== lastSec) { lastSec = sec; if (sec <= 5) sfx.tick(); }
  }
  city.update(dt, t);
  if ((mainT += dt) > 0.1) { mainT = 0; hud.drawMain(S0); }
  if ((cardT += dt) > 0.15) { cardT = 0; for (let i = 0; i < 6; i++) hud.drawCard(i, G.players[i], G); }
  if ((tagT += dt) > 0.5) { tagT = 0; hud.drawTags(G); }
  if ((syncT += dt) > 0.2) { syncT = 0; syncPhones(); }
  flash = Math.max(0, flash - dt * 2);
  E.projMat.uniforms.fade.value = 1 - flash * 0.25;
  ui.update(dt);
  subs.update(dt);
  sfx.update({ failing: G.health.map((h, i) => (h < 0.5 ? i : -1)).filter((i) => i >= 0) });
  if (PREVIEW || DESKTOP) hudEl.textContent = `${DESKTOP ? '' : 'Preview · '}${G.phase}${G.phase !== 'lobby' ? ` · city ${G.stability}%` : ''}${net.online ? ` · room ${net.room}` : ''}`;
  else hudEl.hidden = true;
  E.render();
}
requestAnimationFrame(frame);
sfx.setIntensity(0.5);

// ---------------------------------------------------------------- test hooks
window.__ns = {
  E, G, net, hud, city, ui, sfx, S0, D,
  step(n, dt = 0.05) { for (let i = 0; i < n; i++) { t += dt; step(dt); } },
  clientOfRegion(id) { const v = hud.regionCentre(id); return v ? E.dirToClient(v) : null; },
  clientOfOps() { return E.dirToClient(hud.ops.plane.getWorldPosition(new THREE.Vector3())); },
  regionIds: () => hud.regionIds(),
  mainPNG: () => hud.main.tex.userData.canvas.toDataURL(),
  cardPNG: (i) => hud.cards[i].tex.userData.canvas.toDataURL(),
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  panelClient(px, py) {
    const p = E.rig.children.find((c) => c.renderOrder === 901);
    const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld);
    return E.dirToClient(v);
  },
  uiRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
};

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
connectRemote(E, { id: 'neonshift', title: 'Neon Shift', chime: () => sfx.click(),
  state() {
    const inGame = G.phase !== 'lobby' && G.phase !== 'results';
    return { phase: G.phase === 'lobby' ? 'intro' : G.phase === 'results' ? 'won' : G.paused ? 'paused' : 'playing',
      timer: inGame ? { left: G.left, total: G.phase === 'shift' ? D.SHIFTS[G.shift].secs : G.phase === 'incident' ? D.INCIDENT_SECS : 10, label: G.phase } : null,
      caps: { pause: inGame, time: inGame, restart: true },
      steps: D.SHIFTS.map((s, i) => ({ name: `${s.name}: ${s.sub}`, done: G.phase === 'results' || i < G.shift || (i === G.shift && G.phase === 'between'), hints: [], answer: (G.plan && G.plan[i] && G.plan[i].name) || '' })),
      info: [['Phones', net.online ? `room ${net.room}, ${S0.crew.length} connected` : net.error || net.status], ['City power', G.stability + '%'], ['Team score', String(G.team)]],
      actions: G.phase === 'lobby' ? [{ id: 'start', label: 'Start the shift' }, { id: 'solo', label: 'Play on this screen' }] : inGame ? [{ id: 'skip', label: 'Skip ahead', confirm: true }] : [{ id: 'again', label: 'Play again' }] };
  },
  cmd(m) {
    if (m.cmd === 'pause') { if (G.paused !== !!m.on) { G.paused = !!m.on; if (!G.solo) net.pause(); } }
    else if (m.cmd === 'time') G.left = Math.max(3, G.left + (+m.sec || 0));
    else if (m.cmd === 'restart') S0.onNewCrew();
    else if (m.cmd === 'action') ({ start: S0.onStart, solo: S0.onSolo, skip: () => G.skip(), again: S0.onAgain }[m.id] || (() => {}))();
  },
});
