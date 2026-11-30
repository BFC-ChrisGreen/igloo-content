import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI, CW, CH } from './ui.js';
import { createAudio } from './audio.js';
import { createApps } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createStations, DEF } from './stations.js';
import { buildRoom } from './room.js';
import { onLogo } from './logo.js';
import { makeGame, reasonLabel } from './data.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI } from './util.js';
import { homeButton } from './allgames.js';
const HOME_AT = [60, 904]; // where the All games button sits on the menu panel

const q = new URLSearchParams(location.search);
const seed = parseInt(q.get('seed'), 10) || 1 + Math.floor(Math.random() * 99999);
const GAME = makeGame(seed);
const E = createEngine({ bloom: 0.5, bloomRadius: 0.45, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur) => showSubtitle(who, text, dur),
});

// ---------------------------------------------------------------- state
const ST = {
  seed, t: 0, started: false, day: 0, shift: null, vi: -1, queueLen: 0, queueAhead: 0, lastOne: false,
  visitor: null, arrive: -1, speech: '', asked: {}, docsShown: false, zoom: null, call: null, called: false, pending: null, result: null, decided: false, shiftOver: false,
  score: { correct: 0, partial: 0, complaints: 0, policy: 0, breachTotal: 0 }, breaches: 0, totalSeen: 0, clockStr: '19:00', log: [],
};
let snapshot = null, audioStatus = null, flash = 0, sinceArrive = 0;

const room = buildRoom(); E.world.add(room.group);
const ui = createUI(E.rig);
const desk = setupDesktop(E, ui, { meshes: () => { try { return Object.values(stations.meshes); } catch (e) { return []; } } });

function judge(v, action, reason, called) {
  const T = v.truth, stop = action !== 'approve';
  if (T.action === 'approve') {
    if (!stop) return v.mustCall && !called ? { verdict: 'policy', title: 'LET IN, BUT NOT CHECKED', text: `They were genuine, but tonight you must phone the host before letting a guest or contractor in. ${T.why}` } : { verdict: 'correct', title: 'CORRECT', text: T.why };
    return { verdict: 'complaint', title: 'WRONGLY TURNED AWAY', text: `${v.name} was genuine, and has complained. ${T.why}` };
  }
  if (!stop) return T.action === 'security' ? { verdict: 'breach', title: 'SECURITY BREACH!', text: `You let an attacker in. ${T.why}` } : { verdict: 'policy', title: 'SHOULD NOT HAVE GONE IN', text: T.why };
  const ok = T.reasons.includes(reason);
  if (T.action === 'security' && action === 'deny') return { verdict: 'partial', title: 'STOPPED, BUT NOT REPORTED', text: `You kept them out, but this was an attack and security needed to know. ${T.why}` };
  if (T.action === 'deny' && action === 'security') return { verdict: 'partial', title: 'STOPPED (SECURITY NOT NEEDED)', text: `Right to stop them, but this was a mistake rather than an attack, so a polite refusal was enough. ${T.why}` };
  return ok ? { verdict: 'correct', title: 'CORRECT', text: T.why } : { verdict: 'partial', title: 'RIGHT CALL, WRONG REASON', text: `The main reason was: ${reasonLabel(T.reasons[0])}. ${T.why}` };
}
const COL = { correct: '#3ad07a', partial: '#ffc040', complaint: '#ffa040', policy: '#ff7a5a', breach: '#ff3a3a' };

function nextVisitor() {
  const s = ST.shift;
  ST.vi++;
  Object.assign(ST, { speech: '', asked: {}, docsShown: false, zoom: null, call: null, called: false, pending: null, result: null, decided: false });
  if (ST.vi >= s.visitors.length) { endShift(); return; }
  ST.visitor = s.visitors[ST.vi]; ST.arrive = 0; sinceArrive = 0;
  ST.queueAhead = s.visitors.length - ST.vi - 1; ST.lastOne = ST.queueAhead === 0;
  sfx.fx('buzzer', 0);
  stations.redrawAll();
}
function endShift() {
  ST.visitor = null; ST.arrive = -1; ST.shiftOver = true; ST.queueAhead = 0;
  sfx.fx('gate', 0);
  if (ST.breaches < 3) sfx.speak(ST.day >= GAME.shifts.length - 1 ? 's_end' : 's_shiftend', { style: 'guard', az: 125 });
  ui.open(apps.report, dirAt(0));
}
const host = {
  start() { ui.close(); sfx.unlock(); sfx.startMusic(); sfx.speak('s_intro', { style: 'guard', az: 0 }); ST.day = 0; setTimeout(() => ui.open(apps.briefing, dirAt(0)), 400); },
  beginShift() {
    ui.close(); sfx.unlock();
    snapshot = JSON.stringify({ score: ST.score, totalSeen: ST.totalSeen });
    Object.assign(ST, { started: true, shiftOver: false, shift: GAME.shifts[ST.day], vi: -1, breaches: 0, log: [], queueLen: GAME.shifts[ST.day].visitors.length });
    sfx.speak('s_shift' + (ST.day + 1), { style: 'guard', az: 125 });
    stations.redrawAll();
    setTimeout(nextVisitor, 1800);
  },
  nextShift() { if (ST.day >= GAME.shifts.length - 1) { ui.open(apps.final, dirAt(0)); sfx.endGame(true); sfx.win(); return; } ST.day++; ui.open(apps.briefing, dirAt(0)); },
  retryShift() { const s = JSON.parse(snapshot); ST.score = s.score; ST.totalSeen = s.totalSeen; ui.open(apps.briefing, dirAt(0)); },
  restart() { const p = new URLSearchParams(location.search); p.delete('seed'); location.search = p.toString(); },
  menu() { sfx.click(); ui.open(apps.menu, dirAt(295)); },
  isMuted: () => sfx.muted, toggleMute() { sfx.toggleMute(); }, audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => sfx.directionPing(k * 45), k * 1100); },
  skipVisitor() { if (!ST.visitor || ST.shiftOver) return; if (!ST.decided) { ST.log.push({ v: ST.visitor, action: ST.visitor.truth.action, reason: ST.visitor.truth.reasons[0], verdict: 'skipped' }); } ui.close(); nextVisitor(); },
  endShiftNow() { if (!ST.started || ST.shiftOver) return; ui.close(); endShift(); },
  // the window
  ask(k) {
    const v = ST.visitor; if (!v || ST.decided || ST.arrive < 1) return;
    ST.asked[k] = true; ST.speech = v.lines[k]; sfx.fx('blip', 0);
    if (k === 'id' && !ST.docsShown) { ST.docsShown = true; if (v.docs.length) sfx.fx('paper', 70); }
    stations.redrawAll();
  },
  zoom(i) { ST.zoom = i; sfx.fx('paper', 70); },
  callHost() {
    const v = ST.visitor; if (!v || !v.call || ST.call || ST.decided) return;
    ST.call = { state: 'ringing', name: v.call.name, reply: v.call.reply }; ST.called = true; sfx.fx('ring', 235);
    const mine = ST.call; setTimeout(() => { if (ST.call === mine) { mine.state = 'done'; sfx.fx('pickup', 235); stations.redrawAll(); } }, 2800);
  },
  // the desk
  pick(kind) { if (ST.decided || !ST.visitor) return; ST.pending = kind; sfx.click(); },
  decide(action, reason) {
    const v = ST.visitor; if (!v || ST.decided || ST.arrive < 1) return;
    const r = judge(v, action, reason, ST.called);
    ST.decided = true; ST.pending = null; ST.result = { ...r, col: COL[r.verdict] };
    ST.log.push({ v, action, reason, verdict: r.verdict }); ST.totalSeen++;
    if (r.verdict === 'correct') ST.score.correct++; else if (r.verdict === 'partial') ST.score.partial++; else if (r.verdict === 'complaint') ST.score.complaints++; else if (r.verdict === 'policy') ST.score.policy++;
    sfx.fx('stamp', 295);
    if (r.verdict === 'breach') { ST.breaches++; ST.score.breachTotal++; flash = 1; room.alarm(); sfx.fx('alarm'); sfx.speak('s_breach', { style: 'guard', az: 125 }); }
    else if (r.verdict === 'correct') setTimeout(() => sfx.good(), 250); else setTimeout(() => sfx.error(), 250);
    ST.speech = action === 'approve' ? 'Thanks. Have a good night.' : action === 'deny' ? (v.truth.action === 'approve' ? "What? But I'm allowed in! I'll be making a complaint." : 'Fine. I\'ll sort it out tomorrow.') : (v.truth.action === 'security' ? 'Security? There\'s no need for that… I\'ll just go.' : 'Security? For me? This is ridiculous!');
    stations.redrawAll();
  },
  next() { if (!ST.decided) return; sfx.click(); if (ST.breaches >= 3) { sfx.speak('s_fired', { style: 'guard', az: 125 }); endShift(); return; } nextVisitor(); },
};
const stations = createStations(E.rig, ST, host);
const apps = createApps(ST, GAME, sfx, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }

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

// ---------------------------------------------------------------- subtitles (above the window, and above the CCTV behind)
const subT = canvasTex(1800, 220);
const subMat = new THREE.MeshBasicMaterial({ map: subT, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
[[0, 2.4, 1.02], [180, 2.5, 0.95]].forEach(([az, d, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4 * 220 / 1800), subMat); m.renderOrder = 950; m.position.copy(dirAt(az)).multiplyScalar(d); m.position.y = y; m.lookAt(0, y, 0); E.rig.add(m); });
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
    redraw(subT, (x, w, h) => { x.clearRect(0, 0, w, h); rr(x, 0, 0, w, h, 26, 'rgba(8,10,14,0.85)'); fitT(x, cur.who, w / 2, 44, w - 80, 34, '#ffc040', 700, 'center'); const n = wrap(x, cur.line, 0, 0, w - 120, 46, 54, null, 600); wrap(x, cur.line, w / 2, 120 - (n - 1) * 27 + 12, w - 120, 46, 54, '#ffffff', 600, UI, 'center'); });
  }
  subMat.opacity += ((cur ? 1 : 0) - subMat.opacity) * Math.min(1, dt * 6);
  if (!cur && subMat.opacity < 0.02) subShown = null;
}

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now();
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; ST.t += dt;
  if (ST.visitor && ST.arrive >= 0 && ST.arrive < 1) { ST.arrive = Math.min(1, ST.arrive + dt / 0.7); if (ST.arrive >= 1) { ST.speech = ST.visitor.lines.hello; sfx.fx('blip', 0); stations.redrawAll(); } }
  if (ST.visitor) sinceArrive += dt;
  { const m = 19 * 60 + Math.max(0, ST.vi) * 24 + Math.min(20, Math.floor(sinceArrive / 6)); ST.clockStr = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  flash = Math.max(0, flash - dt * 0.6);
  E.projMat.uniforms.flashCol.value.setRGB(1, 0.05, 0.03); E.projMat.uniforms.flash.value = flash > 0 ? flash * 0.16 * (0.5 + 0.5 * Math.sin(ST.t * 14)) : 0;
  room.update(dt, ST.t);
  sfx.update({ left: 999, total: 999, elapsed: ST.t, over: false, level: !ST.started ? 0 : ST.breaches >= 2 ? 3 : ST.day >= 2 ? 2 : 1 });
  subUpdate(dt);
  stations.update(ST.t);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${ST.started ? `shift ${ST.day + 1}, visitor ${ST.vi + 1}/${ST.queueLen}` : 'not started'} · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__ad = {
  E, ST, GAME, ui, apps, sfx, stations, host, DEF,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); if (!r) return null; const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3(((r.x + r.w / 2) / CW - 0.5) * p.geometry.parameters.width, (0.5 - (r.y + r.h / 2) / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  clientOn(st, id) { const r = stations.regions(st).find((rr2) => rr2.id === id); return r ? E.dirToClient(stations.pointOn(st, r.x + r.w / 2, r.y + r.h / 2)) : null; },
  ids(st) { return stations.regions(st).map((r) => r.id); },
};

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
let __accGo = false;
const __should = (v) => (v.truth.action === 'approve' ? 'Approve' : `${v.truth.action === 'deny' ? 'Deny' : 'Call security'}: ${reasonLabel(v.truth.reasons[0])}`);
connectRemote(E, { id: 'access', title: 'Access Denied', chime: () => sfx.click(),
  state() {
    const v = ST.visitor;
    return { phase: !ST.started && !__accGo ? 'intro' : 'playing', untimed: `Night ${ST.day + 1}${ST.shift ? ' · ' + ST.clockStr : ''}`,
      caps: { restart: true },
      steps: v ? [{ name: `This visitor: ${v.name}`, done: !!ST.decided, hints: [], answer: __should(v) + (v.mustCall ? ' (must phone the host first)' : '') + '. ' + (v.truth.why || '') }] : [],
      info: [['Night', String(ST.day + 1)], ['Right calls', String(ST.score.correct)], ['Breaches', String(ST.score.breachTotal)]],
      actions: !__accGo ? [{ id: 'start', label: 'Start the night shift' }] : !ST.started || ST.shiftOver ? [{ id: 'shift', label: 'Begin the shift (skip the briefing)' }] : v && !ST.decided ? [{ id: 'skip', label: 'Skip this visitor', confirm: true }] : [] };
  },
  cmd(m) { if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action') { if (m.id === 'start') { __accGo = true; host.start(); } else if (m.id === 'shift') host.beginShift(); else if (m.id === 'skip') host.skipVisitor(); } },
});
