import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { createUI, CW, CH } from './ui.js';
import { createAudio } from './audio.js';
import { createApps } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createStations, DEF } from './stations.js';
import { buildAircraft } from './aircraft.js';
import { onLogo } from './logo.js';
import * as F from './flight.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI } from './util.js';
import { homeButton } from './allgames.js';
const HOME_AT = [60, 904]; // where the All games button sits on the menu panel

const q = new URLSearchParams(location.search);
const E = createEngine({ bloom: 0.5, bloomRadius: 0.5, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
E.world.fog = new THREE.Fog(0xbcd0e2, 140, 560);
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur) => showSubtitle(who, text, dur),
});
const RADIO_AZ = 62, CREW_AZ = 200;

// ---------------------------------------------------------------- state
const ST = {
  started: false, paused: false, over: false, t: 0,
  fuel: F.TOTAL_MIN * 60, fuelAtLand: 0, mistakes: 0, hintsUsed: 0, flashT: 0,
  done: { radio: false, callsign: false, squawk: false, autopilot: false, airport: false, qnh: false, runway: false, checklist: false },
  stepId: 'radio', hint: null, hintLevel: 0, msg: null,
  radio: { khz: 124350, tx: 0, words: [] },
  ped: { sq: [2, 0, 0, 0], qnh: 1013 }, navTab: 'map', bag: 'emergency', popped: [...F.POPPED], cl: [],
  roll: 0, pitch: 0, hdg: 90, altFt: 9000, kt: 280, lowWarned: false, landing: null,
};
const air = buildAircraft(); E.world.add(air.group);
const ui = createUI(E.rig);
if (DESKTOP) { const open0 = ui.open.bind(ui); ui.open = (app, dir) => { if (dir) E.zoomTo(new THREE.Vector3(dir.x, 0, dir.z), 2.5, 1.6, 2, 'ui'); return open0(app, dir); }; const close0 = ui.close.bind(ui); ui.close = () => { E.unzoom(); return close0(); }; }
let audioStatus = null;

function say(id, az = RADIO_AZ, style = 'radio') { sfx.speak(id, { style, az }); }
function msg(text, col) { ST.msg = { text, col, t: ST.t }; }
function updateStep() {
  const prev = ST.stepId;
  ST.stepId = F.STEPS.find((s) => s === 'landing' || !ST.done[s]);
  if (ST.stepId !== prev) { ST.hint = null; ST.hintLevel = 0; }
}
function penalty(text) {
  ST.fuel -= 30; ST.mistakes++; ST.flashT = 1.5;
  sfx.error(); msg(text, '#ee6a50');
  say('atc_wrong');
}
function complete(k) { ST.done[k] = true; sfx.good(); updateStep(); stations.touch(); }

const host = {
  step: () => ST.stepId,
  start() {
    if (ST.started) return; ST.started = true; ui.close(); sfx.unlock(); sfx.startMusic();
    sfx.fx('chime', CREW_AZ); setTimeout(() => say('cc_intro', CREW_AZ, 'pa'), 400);
    setTimeout(() => sfx.fx('apWarn'), 300);
  },
  restart() { location.reload(); },
  menu() { sfx.click(); ui.open(apps.menu, dirAt(0)); },
  togglePause() { ST.paused = !ST.paused; sfx.click(); },
  addTime(s) { ST.fuel += s; sfx.click(); },
  skipStep() { ui.close(); skip(); },
  isMuted: () => sfx.muted, toggleMute() { sfx.toggleMute(); }, audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  // radio
  tune(d) {
    const R = ST.radio; let k = R.khz + d;
    if (k >= 137000) k -= 19000; if (k < 118000) k += 19000;
    R.khz = k; sfx.fx('dial', RADIO_AZ);
  },
  transmit() {
    const R = ST.radio; if (R.tx > 0 || ST.over) return;
    R.tx = 1.4; sfx.fx('squelch', RADIO_AZ);
    if (R.khz === F.GUARD_KHZ) {
      if (!ST.done.radio) { setTimeout(() => { complete('radio'); say('atc_callsign'); }, 900); }
      else setTimeout(() => sfx.fx('squelch', RADIO_AZ), 900);
    } else setTimeout(() => { sfx.fx('staticBurst', RADIO_AZ); msg('Only static on that frequency. Nobody is answering.'); }, 900);
  },
  word(w) { const R = ST.radio; if (R.words.length < 6) { R.words.push(w); sfx.key(); } },
  wordClear() { ST.radio.words = []; sfx.click(); },
  wordSend() {
    const R = ST.radio; if (!R.words.length) return;
    sfx.fx('squelch', RADIO_AZ);
    if (R.words.join(' ') === F.CALL_WORDS.join(' ')) {
      complete('callsign');
      setTimeout(() => say('atc_squawk'), 800);
    } else { R.words = []; penalty('ATC: "Say again your callsign." Check the flight bag and the poster.'); }
  },
  hint() {
    if (ST.hintLevel >= 2 || !F.HINTS[ST.stepId]) return;
    ST.hint = F.HINTS[ST.stepId][ST.hintLevel]; ST.hintLevel++; ST.hintsUsed++;
    sfx.fx('squelch', RADIO_AZ); msg('ATC hint is on the main display.', '#46d4ee');
  },
  bagTab(id) { ST.bag = id; sfx.fx('card', 107); },
  navTab(id) { ST.navTab = id; sfx.click(); },
  squawkDigit(i, d) { if (ST.done.squawk) return; ST.ped.sq[i] = (ST.ped.sq[i] + d + 8) % 8; sfx.fx('dial', 34); },
  squawkSet() {
    if (ST.done.squawk) return;
    const code = ST.ped.sq.join('');
    if (!ST.done.callsign) { sfx.click(); msg('ATC has not asked us for a code yet.'); return; }
    if (code === F.SQUAWK_OK) { complete('squawk'); msg('Squawking 7700: ATC can see us on radar.', '#46ee84'); setTimeout(() => say(ST.done.autopilot ? 'atc_ap' : 'atc_mayday'), 800); }
    else { const s = F.SQUAWKS.find((q) => q[0] === code); penalty(`Code ${code}${s ? ' means "' + s[1].toLowerCase() + '"' : ' is not a code we were given'}. Check the flight bag.`); }
  },
  qnh(d) { if (ST.done.qnh) return; ST.ped.qnh = Math.max(950, Math.min(1050, ST.ped.qnh + d)); sfx.fx('dial', 34); },
  qnhSet() {
    if (ST.done.qnh) return;
    if (!ST.done.airport) { sfx.click(); msg('ATC has not told us where we are landing yet.'); return; }
    if (ST.ped.qnh === F.QNH_OK) { complete('qnh'); msg('Altimeter set to Kelvin Bay pressure: 1008 hPa.', '#46ee84'); setTimeout(() => say('atc_qnh_ok'), 700); }
    else penalty(`Altimeter set to ${ST.ped.qnh} hPa. That is not Kelvin Bay's pressure. Check its weather report.`);
  },
  breaker(id) {
    if (!ST.popped.includes(id)) { sfx.click(); return; }
    if (F.NEVER_RESET.includes(id)) { sfx.fx('breaker', 150); setTimeout(() => sfx.fx('breaker', 150), 250); penalty('B5 is FUEL XFR. Never reset a fuel breaker in flight! It popped straight back out.'); return; }
    ST.popped = ST.popped.filter((b) => b !== id); sfx.fx('breaker', 150);
    if (F.AP_BREAKERS.includes(id)) {
      if (F.AP_BREAKERS.every((b) => !ST.popped.includes(b))) {
        sfx.fx('apOn'); complete('autopilot'); msg('Autopilot engaged. The aircraft is steady.', '#46ee84');
        if (ST.done.squawk) setTimeout(() => say('atc_ap'), 900);
      } else msg('One fault cleared. The autopilot still needs the other.', '#eebb34');
    } else if (id === 'A2') { air.setCabinLights(true); msg('Cabin lights back on. Nice, but not the problem.', '#eebb34'); }
    else msg('Galley oven back on. Not much use right now!', '#eebb34');
  },
  airport(id) {
    if (!(ST.done.callsign && ST.done.squawk && ST.done.autopilot) || ST.done.airport) return;
    const a = F.AIRPORTS.find((p) => p.id === id);
    if (a.ok) { complete('airport'); ST.navTab = 'map'; ST.turn = { t: 0, from: ST.hdg, to: 150 }; msg(a.why, '#46ee84'); setTimeout(() => say('atc_airport_ok'), 600); }
    else penalty(a.why);
  },
  runway(n) {
    if (!ST.done.qnh || ST.done.runway) return;
    if (n === F.RUNWAY_OK) { complete('runway'); ST.turn = { t: 0, from: ST.hdg, to: 320 }; msg('Runway 32: heading 320°, straight into the wind from 310°.', '#46ee84'); setTimeout(() => say('atc_runway_ok'), 600); }
    else penalty(F.RUNWAY_WHY[n]);
  },
  card(id) {
    if (!ST.done.runway) { sfx.click(); msg('Not yet: ATC has not cleared us to land.'); return; }
    if (ST.done.checklist || ST.cl.includes(id)) return;
    const want = F.CHECKLIST[ST.cl.length].id;
    if (id !== want) { ST.cl = []; air.setSigns(false); air.setCabinLights(false); penalty(`Wrong order: "${F.CHECKLIST.find((c) => c.id === id).title}" can't be done yet. The cards have reset.`); return; }
    ST.cl.push(id); sfx.fx('card', 212);
    if (id === 'lights') air.setLandingLights && air.setLandingLights(true);
    if (id === 'belts') { air.setSigns(true); sfx.fx('chime', CREW_AZ); }
    if (id === 'gear') sfx.fx('gear');
    if (ST.cl.length === F.CHECKLIST.length) { complete('checklist'); beginLanding(); }
  },
};
const stations = createStations(E.rig, ST, host);
const apps = createApps(ST, sfx, host);
// opened from the launcher: an 'All games' button at the bottom left of the facilitator menu
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, ui, w, h) { d0.call(this, x, ui, w, h); homeButton(x, ui, HOME_AT[0], HOME_AT[1]); }; }

function skip() {
  const s = ST.stepId;
  if (s === 'radio') { ST.radio.khz = 121500; complete('radio'); }
  else if (s === 'callsign') { ST.radio.words = [...F.CALL_WORDS]; complete('callsign'); }
  else if (s === 'squawk') { ST.ped.sq = [7, 7, 0, 0]; complete('squawk'); }
  else if (s === 'autopilot') { ST.popped = ST.popped.filter((b) => !F.AP_BREAKERS.includes(b)); complete('autopilot'); }
  else if (s === 'airport') { complete('airport'); }
  else if (s === 'qnh') { ST.ped.qnh = F.QNH_OK; complete('qnh'); }
  else if (s === 'runway') { complete('runway'); }
  else if (s === 'checklist') { ST.cl = F.CHECKLIST.map((c) => c.id); air.setSigns(true); complete('checklist'); beginLanding(); }
}

// ---------------------------------------------------------------- landing and running out
function beginLanding() {
  ST.fuelAtLand = ST.fuel;
  ST.landing = { t: 0, phase: 'approach', dist: 1400 };
  air.showRunway(true);
  setTimeout(() => say('atc_checklist_ok'), 700);
  sfx.engine(0.7);
}
function landingUpdate(dt) {
  const L = ST.landing; if (!L) return;
  L.t += dt;
  const st = air.st;
  if (L.phase === 'approach' || L.phase === 'roll') {
    const v = L.phase === 'approach' ? 70 : Math.max(0, 70 - (L.t - L.tdT) * 9);
    L.dist -= v * dt;
    st.speed = v * 0.6; st.runwayDist = L.dist;
    const glide = Math.max(0, L.dist) * 0.07;
    st.alt = 3 + glide;
    ST.altFt = Math.max(0, glide * 35); ST.kt = 130 * (v / 70);
    // nose down a little so the runway sits in the windscreen
    const e = (-Math.atan2(st.alt - 0.5, Math.max(L.dist, 90)) * 180) / Math.PI;
    const want = L.phase === 'approach' ? -(1 - e) : -4;
    st.pitch += (want - st.pitch) * Math.min(1, dt * 2);
    if (L.phase === 'approach' && L.dist <= 0) { L.phase = 'roll'; L.tdT = L.t; sfx.fx('touchdown'); st.shake = 1; ST.shake = 1; setTimeout(() => sfx.fx('reverse'), 600); }
    if (L.phase === 'roll' && v === 0) { L.phase = 'stopped'; L.stopT = L.t; sfx.engine(0.25); sfx.fx('cheer'); say('atc_win'); setTimeout(() => say('cc_win', CREW_AZ, 'pa'), 400); setTimeout(win, 9000); }
  }
}
function win() { ST.over = true; sfx.endGame(true); sfx.win(); ui.open(apps.win, dirAt(0)); }
function outOfFuel() {
  if (ST.over || ST.landing) return;
  ST.over = true; ST.ditch = { t: 0 };
  sfx.engine(0); say('cc_lose', CREW_AZ, 'pa'); sfx.endGame(false);
}
function ditchUpdate(dt) {
  const D = ST.ditch; if (!D) return;
  D.t += dt;
  const st = air.st;
  st.alt = Math.max(3, 120 - D.t * 9); st.pitch = -4; st.speed = 40;
  ST.altFt = Math.max(0, (st.alt - 3) * 35); ST.kt = 140;
  if (st.alt <= 3 && !D.bumped) { D.bumped = true; sfx.fx('touchdown'); st.shake = 2; setTimeout(() => { st.speed = 0; ui.open(apps.lose, dirAt(0)); }, 3000); }
}

// ---------------------------------------------------------------- flight motion
function flight(dt) {
  const st = air.st;
  if (!ST.landing && !ST.ditch) {
    if (!ST.done.autopilot) { ST.roll = Math.sin(ST.t * 0.45) * 7 + Math.sin(ST.t * 1.3) * 2.5; ST.pitch = Math.sin(ST.t * 0.3) * 2; }
    else { ST.roll *= Math.pow(0.3, dt); ST.pitch *= Math.pow(0.3, dt); }
    if (ST.turn) { const T2 = ST.turn; T2.t += dt; const k = Math.min(1, T2.t / 8), d = ((((T2.to - T2.from) % 360) + 540) % 360) - 180; ST.hdg = T2.from + d * (k * k * (3 - 2 * k)); ST.roll = Math.sin(k * Math.PI) * 18 * Math.sign(d); if (k >= 1) ST.turn = null; }
    if (ST.done.airport) { ST.altFt += (3000 - ST.altFt) * Math.min(1, dt * 0.05); ST.kt += (200 - ST.kt) * Math.min(1, dt * 0.05); }
    if (ST.cl.includes('speed')) ST.kt += (180 - ST.kt) * Math.min(1, dt * 0.4);
    st.alt = 30 + ST.altFt / 80; st.speed = 60;
  } else if (ST.landing) { ST.roll *= Math.pow(0.2, dt); }
  st.roll = ST.roll; st.pitch = ST.landing || ST.ditch ? st.pitch : ST.pitch; st.yaw = 0;
  st.shake = Math.max(0, st.shake - dt * 1.2);
}

// ---------------------------------------------------------------- pointer
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(DESKTOP ? null : dir, null); if (DESKTOP) E.renderer.domElement.style.cursor = ui.hover ? 'pointer' : 'default'; return; }
  stations.move(dir);
  const id = dir && stations.hoverLabel(dir);
  ui.pointer(DESKTOP ? null : dir, id === 'menu' ? 'Facilitator menu' : null);
  if (DESKTOP) E.renderer.domElement.style.cursor = id ? 'pointer' : 'default';
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy);
  if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  if (!ST.started) return;
  if (DESKTOP) {
    // point-and-click: the first click on a panel turns and zooms onto it
    const sid = stations.which(dir);
    if (sid && E.pView.zoomed !== sid) {
      const d = DEF[sid], a = (d.az * Math.PI) / 180, h = (d.w * d.ch) / d.cw;
      E.zoomTo(new THREE.Vector3(Math.sin(a) * 2.45, d.y || 0, -Math.cos(a) * 2.45), d.w, h, 2.45, sid); sfx.click(); return;
    }
  }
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
[[0, 2.5, 0.95], [180, 2.5, 0.95]].forEach(([az, d, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4 * 220 / 1800), subMat); m.renderOrder = 950; m.position.copy(dirAt(az)).multiplyScalar(d); m.position.y = y; m.lookAt(0, y, 0); E.rig.add(m); });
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
    redraw(subT, (x, w, h) => { x.clearRect(0, 0, w, h); rr(x, 0, 0, w, h, 26, 'rgba(6,10,14,0.85)'); fitT(x, cur.who, w / 2, 44, w - 80, 34, cur.who === 'Cabin crew' ? '#f0a0c0' : '#46d4ee', 700, 'center'); const n = wrap(x, cur.line, 0, 0, w - 120, 46, 54, null, 600); wrap(x, cur.line, w / 2, 120 - (n - 1) * 27 + 12, w - 120, 46, 54, '#ffffff', 600, UI, 'center'); });
  }
  subMat.opacity += ((cur ? 1 : 0) - subMat.opacity) * Math.min(1, dt * 6);
  if (!cur && subMat.opacity < 0.02) subShown = null;
}

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now(), gt = 0;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
air.setSigns(false); air.setCabinLights(false);
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; gt += dt;
  ST.t += dt;
  if (ST.started && !ST.paused) {
    if (!ST.over && !ST.landing) {
      ST.fuel -= dt;
      if (ST.fuel <= 300 && !ST.lowWarned) { ST.lowWarned = true; say('cc_lowfuel', CREW_AZ, 'pa'); }
      if (ST.fuel <= 0) { ST.fuel = 0; outOfFuel(); }
    }
    landingUpdate(dt); ditchUpdate(dt);
  }
  ST.radio.tx = Math.max(0, ST.radio.tx - dt); ST.flashT = Math.max(0, ST.flashT - dt);
  flight(dt);
  air.update(dt, gt);
  const shake = air.st.shake;
  E.world.position.set((Math.random() - 0.5) * 0.04 * shake, (Math.random() - 0.5) * 0.05 * shake, 0);
  sfx.update({ left: ST.landing ? 999 : ST.fuel, total: F.TOTAL_MIN * 60, elapsed: gt, over: ST.over || !!ST.landing, level: !ST.started ? 0 : null });
  subUpdate(dt);
  stations.update(gt);
  ui.update(dt);
  E.pView.blockKeys = !!ui.app;
  if (DESKTOP) hud.textContent = `${ST.started ? (ST.over ? 'Game over' : `Fuel ${Math.floor(Math.max(0, ST.fuel) / 60)}:${String(Math.ceil(Math.max(0, ST.fuel)) % 60).padStart(2, '0')}`) : 'Not started'}${ST.paused ? ' · paused' : ''} · click a panel to zoom in · drag or A/D to look around · F1 help`;
  else if (PREVIEW) hud.textContent = `Preview · ${ST.stepId} · fuel ${Math.ceil(ST.fuel)} s · drag to look, click to use · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__md = {
  E, ST, F, ui, apps, sfx, stations, host, air, DEF,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); if (!r) return null; const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3(((r.x + r.w / 2) / CW - 0.5) * p.geometry.parameters.width, (0.5 - (r.y + r.h / 2) / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  clientOn(st, id) { const r = stations.regions(st).find((rr2) => rr2.id === id); return r ? E.dirToClient(stations.pointOn(st, r.x + r.w / 2, r.y + r.h / 2)) : null; },
  ids(st) { return stations.regions(st).map((r) => r.id); },
};

// ---------------------------------------------------------------- Igloo Remote: trackpad and facilitator screen on the Surface
const __MN = { radio: 'Radio', callsign: 'Callsign', squawk: 'Transponder', autopilot: 'Autopilot', airport: 'Airport', qnh: 'Altimeter', runway: 'Runway', checklist: 'Landing checklist' };
const __MA = { radio: 'GUARD = 121.500, TRANSMIT', callsign: F.CALL_WORDS.join(' '), squawk: '7700, SET CODE', autopilot: 'Push in C3 and D1 (not B5: fuel)', airport: 'Kelvin Bay (36 nm = 9 min, dry, 2,100 m)', qnh: '1008, SET PRESSURE', runway: '32 (wind from 310°)', checklist: 'Belts, speed, flaps 1, gear, flaps full, lights, line up' };
connectRemote(E, { id: 'mayday', title: 'MAYDAY', chime: () => sfx.click(),
  state() {
    return { phase: !ST.started ? 'intro' : ST.over ? (ST.ditch ? 'lost' : 'won') : ST.paused ? 'paused' : 'playing', timer: { left: ST.fuel, total: F.TOTAL_MIN * 60, label: 'Fuel left' },
      caps: { pause: true, time: true, restart: true },
      steps: Object.keys(__MN).map((s) => ({ name: __MN[s], done: !!ST.done[s], hints: F.HINTS[s] || [], answer: __MA[s] })).concat([{ name: 'Land', done: ST.over && !ST.ditch }]),
      info: [['Wrong answers', String(ST.mistakes)], ['Hints used in the game', String(ST.hintsUsed)]],
      actions: !ST.started ? [{ id: 'start', label: 'Start' }] : ST.over ? [] : [{ id: 'skip', label: 'Skip this step', confirm: true }] };
  },
  cmd(m) { if (m.cmd === 'pause') ST.paused = !!m.on; else if (m.cmd === 'time') ST.fuel = Math.max(5, ST.fuel + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action') { if (m.id === 'start') host.start(); else if (m.id === 'skip') host.skipStep(); } },
});
