// The seven panels round the cockpit and cabin. Each is a canvas you click directly.
import * as THREE from 'three';
import { canvasTex, redraw, rr, T, fitT, wrap, UI, MONO, dirAt } from './util.js';
import * as F from './flight.js';

export const DEF = {
  pfd: { az: 0, y: -0.6, w: 2.0, cw: 1600, ch: 640 },
  pedestal: { az: 34, y: -0.3, w: 0.9, cw: 600, ch: 800 },
  radio: { az: 66, w: 1.45, cw: 900, ch: 1000 },
  bag: { az: 107, w: 1.5, cw: 900, ch: 1000 },
  breakers: { az: 150, w: 1.5, cw: 900, ch: 1000 },
  checklist: { az: 212, w: 1.5, cw: 900, ch: 1000 },
  poster: { az: 256, w: 1.25, cw: 800, ch: 1000 },
  nav: { az: 302, w: 1.5, cw: 900, ch: 1000 },
};
const BEZEL = '#23262b', EDGE = '#4a5058', SCREEN = '#05080b', GREEN = '#46ee84', CYAN = '#46d4ee', AMBER = '#eebb34', RED = '#ee4434', WHITE = '#e8eaec', DIM = '#7a828c', MAG = '#e060e0';
const PAPER = '#ece4cc', INK = '#1e1c18';

function surface(tex, drawFn) {
  let regions = [], hover = null, dirty = true;
  const s = {
    ptr: null,
    region(x, y, w, h, id, fn) { regions.push({ x, y, w, h, id, fn }); return hover === id; },
    get regions() { return regions; },
    redraw() { dirty = true; },
    draw(force) { if (!dirty && !force) return; regions = []; redraw(tex, (x, w, h) => drawFn(x, s, w, h)); dirty = false; },
    at(px, py) { for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r; } return null; },
    move(p) { s.ptr = p; const id = p ? (s.at(p[0], p[1]) || {}).id || null : null; if (id !== hover) hover = id; dirty = true; },
    click(p) { const r = s.at(p[0], p[1]); if (r && r.fn) { r.fn(p); dirty = true; s.dirtyNow = true; return true; } return false; },
  };
  return s;
}
// ---------------------------------------------------------------- drawing kit
function bezel(x, w, h, title, sub) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c3036'); g.addColorStop(1, '#17191c'); rr(x, 0, 0, w, h, 24, g, EDGE, 6);
  for (const [px, py] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) { x.fillStyle = '#101214'; x.beginPath(); x.arc(px, py, 8, 0, 7); x.fill(); x.strokeStyle = '#6a7078'; x.lineWidth = 2; x.beginPath(); x.moveTo(px - 5, py); x.lineTo(px + 5, py); x.stroke(); }
  if (title) fitT(x, title, w / 2, 56, w - 140, 42, WHITE, 800, 'center', UI);
  if (sub) fitT(x, sub, w / 2, 100, w - 120, 24, DIM, 600, 'center', UI);
}
function btn(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const dis = st.disabled, h = !dis && ui.region(X, Y, W, H, id, fn);
  const base = st.bg || '#3a3f46';
  const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, dis ? '#25282c' : h ? '#5c646e' : base); g.addColorStop(1, dis ? '#1a1c1f' : '#1c1f23');
  rr(x, X, Y, W, H, st.r ?? 12, g, dis ? '#30343a' : st.on ? '#eebb34' : h ? '#a8b0ba' : '#5a616a', st.on || h ? 4 : 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 22, st.size || 30, dis ? '#555b62' : st.fg || WHITE, 800, 'center', st.font || UI);
  return h;
}
function paper(x, X, Y, W, H) {
  x.save(); x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = 18; x.shadowOffsetY = 6; rr(x, X, Y, W, H, 6, PAPER); x.restore();
  x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 2; x.strokeRect(X + 10, Y + 10, W - 20, H - 20);
}
// paragraphs laid out from measured line counts
function para(x, text, X, y, W, size, col, weight = 500, font = UI) { const lh = Math.round(size * 1.3); return y + wrap(x, text, X, y, W, size, lh, col, weight, font) * lh; }
const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ---------------------------------------------------------------- the stations
export function createStations(rig, ST, host) {
  const surf = {}, meshes = {};
  for (const [id, d] of Object.entries(DEF)) {
    const tex = canvasTex(d.cw, d.ch), h = (d.w * d.ch) / d.cw, y = d.y || 0;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(d.w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
    mesh.renderOrder = 805; mesh.position.copy(dirAt(d.az)).multiplyScalar(2.45); mesh.position.y = y; mesh.lookAt(0, y, 0); rig.add(mesh);
    meshes[id] = mesh;
    surf[id] = surface(tex, (x, ui, w, hh) => DRAW[id](x, ui, w, hh));
  }
  const step = () => host.step();

  // ------------------------------------------------ PFD: the main display under the windscreen
  function drawPfd(x, ui, w, h) {
    bezel(x, w, h);
    // attitude indicator
    const ax = 50, ay = 50, aw = 400, ah = 400, cx = ax + aw / 2, cy = ay + ah / 2;
    x.save(); rr(x, ax, ay, aw, ah, 20, SCREEN); x.clip();
    x.translate(cx, cy); x.rotate((-ST.roll * Math.PI) / 180); x.translate(0, ST.pitch * 6);
    x.fillStyle = '#2a78c8'; x.fillRect(-500, -500, 1000, 500); x.fillStyle = '#8a5a2a'; x.fillRect(-500, 0, 1000, 500);
    x.strokeStyle = WHITE; x.lineWidth = 4; x.beginPath(); x.moveTo(-500, 0); x.lineTo(500, 0); x.stroke();
    x.lineWidth = 3; for (const p of [-20, -10, 10, 20]) { x.beginPath(); x.moveTo(-40, -p * 6); x.lineTo(40, -p * 6); x.stroke(); }
    x.restore();
    x.strokeStyle = AMBER; x.lineWidth = 8; x.beginPath(); x.moveTo(cx - 130, cy); x.lineTo(cx - 50, cy); x.lineTo(cx - 30, cy + 20); x.moveTo(cx + 130, cy); x.lineTo(cx + 50, cy); x.lineTo(cx + 30, cy + 20); x.stroke();
    x.fillStyle = AMBER; x.fillRect(cx - 6, cy - 6, 12, 12);
    rr(x, ax, ay, aw, ah, 20, null, EDGE, 4);
    fitT(x, `ATTITUDE · ROLL ${Math.abs(Math.round(ST.roll))}°`, cx, ay + ah + 30, aw, 24, Math.abs(ST.roll) > 4 ? AMBER : DIM, 700, 'center', UI);
    const lamps = [['BELTS', ST.cl.includes('belts')], ['FLAPS', ST.cl.includes('flapsfull') ? 'FULL' : ST.cl.includes('flaps1') ? '1' : ''], ['GEAR', ST.cl.includes('gear')], ['LIGHTS', ST.cl.includes('lights')]];
    lamps.forEach(([k, on], i) => { const X = 50 + i * 102; rr(x, X, 510, 94, 70, 8, on ? '#0c3a1c' : '#111', on ? GREEN : EDGE, 3); fitT(x, k, X + 47, 535, 84, 19, on ? GREEN : DIM, 800, 'center', UI); fitT(x, on === true ? 'ON' : on || 'OFF', X + 47, 562, 84, 19, on ? GREEN : '#4a5058', 800, 'center', MONO); });
    // fuel, time, flight data
    const fx = 490, fw = 560;
    rr(x, fx, 50, fw, 540, 16, SCREEN, EDGE, 4);
    const low = ST.fuel <= 300, flash = ST.flashT > 0 && Math.floor(ST.flashT * 6) % 2 === 0;
    fitT(x, 'FUEL REMAINING', fx + 30, 100, 300, 26, DIM, 700, 'left', UI);
    fitT(x, `${Math.round((Math.max(0, ST.fuel) / 60) * F.BURN)} kg`, fx + 30, 170, fw - 60, 84, flash ? RED : low ? AMBER : GREEN, 800, 'left', MONO);
    fitT(x, 'FUEL TIME LEFT', fx + 30, 250, 300, 26, DIM, 700, 'left', UI);
    fitT(x, mmss(ST.fuel), fx + 30, 316, fw - 60, 74, flash ? RED : low ? AMBER : GREEN, 800, 'left', MONO);
    x.fillStyle = EDGE; x.fillRect(fx + 20, 370, fw - 40, 2);
    const rows = [['ALTITUDE', `${Math.round(ST.altFt).toLocaleString('en-GB')} ft`], ['SPEED', `${Math.round(ST.kt)} kt`], ['HEADING', String(Math.round((ST.hdg + 360) % 360)).padStart(3, '0') + '°']];
    rows.forEach(([k, v], i) => { const Y = 410 + i * 58; fitT(x, k, fx + 30, Y, 220, 26, DIM, 700, 'left', UI); fitT(x, v, fx + fw - 30, Y, 280, 38, CYAN, 700, 'right', MONO); });
    // autopilot and its fault codes
    const apOn = ST.done.autopilot, blink = !apOn && Math.floor(ST.t * 2) % 2 === 0;
    rr(x, 1080, 50, 260, 186, 14, apOn ? '#0c3a1c' : blink ? '#4a0a06' : '#2a0806', apOn ? GREEN : RED, 4);
    fitT(x, apOn ? 'A/P ON' : 'A/P FAIL', 1210, 96, 230, 44, apOn ? GREEN : blink ? '#ffb0a0' : RED, 900, 'center', UI);
    if (!apOn) F.FAULTS.forEach((f, i) => { const fixed = !ST.popped.includes(F.AP_BREAKERS[i]); fitT(x, (fixed ? 'OK   ' : 'FAIL ') + f, 1210, 154 + i * 42, 230, 28, fixed ? GREEN : AMBER, 700, 'center', MONO); });
    else fitT(x, 'steady', 1210, 170, 230, 28, GREEN, 600, 'center', UI);
    // the clock (facilitator menu)
    const ccx = 1460, ccy = 125, cr = 68, hov = ui.region(ccx - cr, ccy - cr, cr * 2, cr * 2, 'menu', () => host.menu());
    x.fillStyle = '#0c0e10'; x.beginPath(); x.arc(ccx, ccy, cr, 0, 7); x.fill(); x.strokeStyle = hov ? AMBER : EDGE; x.lineWidth = 5; x.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.strokeStyle = WHITE; x.lineWidth = 3; x.beginPath(); x.moveTo(ccx + Math.sin(a) * (cr - 8), ccy - Math.cos(a) * (cr - 8)); x.lineTo(ccx + Math.sin(a) * (cr - 18), ccy - Math.cos(a) * (cr - 18)); x.stroke(); }
    const d = new Date(), hA = ((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2, mA = (d.getMinutes() / 60) * Math.PI * 2, sA = (d.getSeconds() / 60) * Math.PI * 2;
    for (const [a, l, wd, c] of [[hA, 34, 6, WHITE], [mA, 52, 4, WHITE], [sA, 56, 2, AMBER]]) { x.strokeStyle = c; x.lineWidth = wd; x.beginPath(); x.moveTo(ccx, ccy); x.lineTo(ccx + Math.sin(a) * l, ccy - Math.cos(a) * l); x.stroke(); }
    fitT(x, 'CLOCK', ccx, ccy + cr + 24, 140, 20, DIM, 700, 'center', UI);
    // current task + hint + latest message
    const tx = 1080, tw = 490; let y = 270;
    rr(x, tx, 252, tw, 338, 14, '#0b0f14', EDGE, 3);
    fitT(x, 'WHAT TO DO NOW', tx + 20, y + 14, tw - 40, 24, AMBER, 800, 'left', UI); y += 44;
    y = para(x, F.STEP_TEXT[ST.stepId] || '', tx + 20, y, tw - 40, 25, WHITE, 600);
    if (ST.hint) { y += 8; fitT(x, 'ATC HINT', tx + 20, y + 6, 200, 20, CYAN, 800, 'left', UI); y += 30; y = para(x, ST.hint, tx + 20, y, tw - 40, 21, CYAN, 500); }
    if (ST.msg && ST.t - ST.msg.t < 14 && y < 520) { y += 8; para(x, ST.msg.text, tx + 20, y, tw - 40, 20, ST.msg.col || AMBER, 600); }
    fitT(x, 'Wrong answers cost 30 seconds of fuel', tx + tw / 2, 572, tw - 30, 18, DIM, 600, 'center', UI);
  }

  // ------------------------------------------------ PEDESTAL: transponder and altimeter
  function drawPedestal(x, ui, w, h) {
    bezel(x, w, h);
    fitT(x, 'TRANSPONDER', w / 2, 48, w - 100, 30, WHITE, 800, 'center', UI);
    const P = ST.ped;
    for (let i = 0; i < 4; i++) {
      const X = 70 + i * 120;
      btn(x, ui, X, 74, 100, 54, '▲', 'sq_up' + i, () => host.squawkDigit(i, 1), { size: 26 });
      rr(x, X, 136, 100, 110, 10, SCREEN, EDGE, 3);
      fitT(x, String(P.sq[i]), X + 50, 194, 80, 84, AMBER, 700, 'center', MONO);
      btn(x, ui, X, 254, 100, 54, '▼', 'sq_dn' + i, () => host.squawkDigit(i, -1), { size: 26 });
    }
    btn(x, ui, 70, 324, w - 140, 66, ST.done.squawk ? 'SQUAWKING ' + F.SQUAWK_OK : 'SET CODE', 'sq_set', () => host.squawkSet(), { bg: '#1c5a2c', size: 28, disabled: ST.done.squawk });
    x.fillStyle = EDGE; x.fillRect(40, 412, w - 80, 3);
    fitT(x, 'ALTIMETER SETTING', w / 2, 452, w - 100, 30, WHITE, 800, 'center', UI);
    rr(x, 70, 478, w - 140, 104, 10, SCREEN, EDGE, 3);
    fitT(x, `${P.qnh} hPa`, w / 2, 532, w - 180, 70, CYAN, 700, 'center', MONO);
    [['−10', -10], ['−1', -1], ['+1', 1], ['+10', 10]].forEach(([l, d], i) => btn(x, ui, 70 + i * 117, 598, 107, 66, l, 'qnh' + d, () => host.qnh(d), { size: 28 }));
    btn(x, ui, 70, 684, w - 140, 72, ST.done.qnh ? 'SET: ' + F.QNH_OK : 'SET PRESSURE', 'qnh_set', () => host.qnhSet(), { bg: '#1c3a5a', size: 28, disabled: ST.done.qnh });
  }

  // ------------------------------------------------ RADIO
  function drawRadio(x, ui, w, h) {
    bezel(x, w, h, 'RADIO', 'COM 1');
    const R = ST.radio, mhz = Math.floor(R.khz / 1000), k = R.khz % 1000;
    rr(x, 80, 118, w - 160, 112, 14, SCREEN, EDGE, 4);
    fitT(x, `${mhz}.${String(k).padStart(3, '0')}`, w / 2, 178, w - 220, 84, AMBER, 700, 'center', MONO);
    fitT(x, 'MHz', w - 110, 216, 60, 20, DIM, 700, 'right', UI);
    const B = 246, bw = 175;
    btn(x, ui, 80, B, bw, 64, 'MHz ▲', 'mhzUp', () => host.tune(1000));
    btn(x, ui, 80 + bw + 15, B, bw, 64, 'MHz ▼', 'mhzDn', () => host.tune(-1000));
    btn(x, ui, w - 80 - bw * 2 - 15, B, bw, 64, 'kHz ▲', 'khzUp', () => host.tune(25));
    btn(x, ui, w - 80 - bw, B, bw, 64, 'kHz ▼', 'khzDn', () => host.tune(-25));
    btn(x, ui, 80, 324, w - 160, 74, R.tx > 0 ? 'TRANSMITTING…' : 'TRANSMIT', 'tx', () => host.transmit(), { bg: '#6a1c16', size: 36, disabled: R.tx > 0 });
    // frequency placard
    rr(x, 60, 412, w - 120, 104, 8, '#d8d2bc');
    F.FREQS.forEach(([n, f], i) => { const c = i % 3, r = Math.floor(i / 3), X = 76 + c * 258, Y = 440 + r * 46; fitT(x, n, X, Y, 140, 20, INK, 800, 'left', UI); fitT(x, f, X + 238, Y, 96, 22, '#6a1a10', 800, 'right', MONO); });
    // callsign builder
    const by = 528;
    rr(x, 60, by, w - 120, 354, 14, '#121519', EDGE, 3);
    if (ST.stepId !== 'callsign') {
      fitT(x, ST.done.callsign ? 'Callsign confirmed: ' + F.CALL_WORDS.join(' ') : 'Spoken message', w / 2, by + 40, w - 170, 26, ST.done.callsign ? GREEN : DIM, 700, 'center', UI);
      para(x, ST.done.callsign ? 'ATC knows who we are. Keep listening for instructions.' : 'When ATC asks for something, the words to send appear here.', 90, by + 90, w - 180, 26, DIM, 500);
    } else {
      fitT(x, 'SAY OUR CALLSIGN', 90, by + 30, 400, 24, AMBER, 800, 'left', UI);
      rr(x, 90, by + 48, w - 180, 54, 8, SCREEN, EDGE, 2);
      fitT(x, R.words.length ? R.words.join(' ') : '…', w / 2, by + 77, w - 210, 28, GREEN, 700, 'center', MONO);
      F.WORD_BUTTONS.forEach((wd, i) => { const c = i % 4, r = Math.floor(i / 4); btn(x, ui, 90 + c * 182, by + 114 + r * 60, 170, 52, wd, 'w_' + wd, () => host.word(wd), { size: 24, disabled: R.words.length >= 6 }); });
    }
    if (ST.stepId === 'callsign') {
      btn(x, ui, 90, 900, 240, 70, 'CLEAR', 'clear', () => host.wordClear(), { size: 26 });
      btn(x, ui, w - 90 - 300, 900, 300, 70, 'SEND', 'send', () => host.wordSend(), { bg: '#1c5a2c', size: 30, disabled: !R.words.length });
    } else {
      btn(x, ui, 90, 900, w - 180, 70, ST.hintLevel >= 2 ? 'ALL HINTS USED FOR THIS STEP' : 'ASK ATC FOR A HINT', 'hint', () => host.hint(), { size: 28, bg: '#1c3a5a', disabled: ST.hintLevel >= 2 || ST.stepId === 'landing' || ST.over });
    }
  }

  // ------------------------------------------------ FLIGHT BAG
  const TABS = [['emergency', 'EMERGENCY'], ['codes', 'CODES'], ['aircraft', 'AIRCRAFT'], ['weather', 'WEATHER'], ['landing', 'LANDING']];
  function drawBag(x, ui, w, h) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4a3020'); g.addColorStop(1, '#2a1a10'); rr(x, 0, 0, w, h, 30, g, '#1a100a', 6);
    x.setLineDash([10, 8]); rr(x, 16, 16, w - 32, h - 32, 24, null, 'rgba(255,220,180,0.3)', 3); x.setLineDash([]);
    fitT(x, "CAPTAIN'S FLIGHT BAG", w / 2, 60, w - 120, 36, '#f0dcc0', 800, 'center', UI);
    TABS.forEach(([id, label], i) => { const X = 40 + i * 166; btn(x, ui, X, 92, 156, 62, label, 'tab_' + id, () => host.bagTab(id), { on: ST.bag === id, size: 21, bg: ST.bag === id ? '#8a6a3a' : '#3a2a1c' }); });
    const X = 50, Y = 172, W = w - 100, H = h - Y - 36;
    paper(x, X, Y, W, H);
    const L = X + 36, PW = W - 72; let y = Y + 48;
    const head = (t, col = '#8a1a14') => { fitT(x, t, L, y, PW, 34, col, 900, 'left', UI); y += 48; };
    const p = (t, size = 25, col = INK, wt = 500) => { y = para(x, t, L, y, PW, size, col, wt) + 10; };
    if (ST.bag === 'emergency') {
      head('IN AN EMERGENCY');
      p('1.  Call GUARD: the frequency every aircraft and every ATC centre listens to.');
      p('2.  Press TRANSMIT and wait for air traffic control (ATC) to answer.');
      p("3.  Give our callsign: the airline's two-letter code followed by the flight number.");
      p('4.  Never say letters or numbers on their own. Use the phonetic alphabet so nothing is misheard.');
      p('5.  Set the transponder to the code ATC asks for.');
      p('6.  Do exactly what ATC tells you.', 25, INK, 700);
    } else if (ST.bag === 'codes') {
      head('TRANSPONDER CODES', INK);
      p('The transponder sends a four-digit code to radar so ATC can find us. Each digit only goes from 0 to 7.', 23, '#4a4030', 500);
      y += 6;
      F.SQUAWKS.forEach(([c, m]) => { rr(x, L, y - 26, PW, 62, 8, '#f8f2e0', '#b8ab88', 2); fitT(x, c, L + 20, y + 6, 120, 38, '#8a1a14', 900, 'left', MONO); fitT(x, m, L + 150, y + 6, PW - 170, 25, INK, 700, 'left', UI); y += 76; });
    } else if (ST.bag === 'aircraft') {
      head('KESTREL 400 · QUICK FACTS', INK);
      const rows = [['Fuel burn', `${F.BURN} kg of fuel per minute`], ['Speed when diverting', `240 knots: ${F.NM_PER_MIN} nautical miles (nm) a minute`], ['Fuel reserve', `Always land with at least ${F.RESERVE_MIN} minutes of fuel spare`], ['Runway needed (dry)', `${F.NEED_RUNWAY.toLocaleString('en-GB')} metres`], ['Runway needed (wet)', 'Add 20% to the dry figure'], ['Highest speed for flaps', '200 knots']];
      rows.forEach(([k, v]) => { fitT(x, k, L, y, PW, 22, '#6a5a40', 700, 'left', UI); y += 32; fitT(x, v, L, y, PW, 29, INK, 800, 'left', UI); y += 54; });
      p('The fuel gauge shows kilograms.', 22, '#5a4a30', 600);
    } else if (ST.bag === 'weather') {
      head('READING A WEATHER REPORT (METAR)', INK);
      rr(x, L, y - 26, PW, 52, 6, '#1e1c18'); fitT(x, 'EXAMPLE 18010KT 6000 -RA OVC008 09/07 Q1015', L + PW / 2, y + 2, PW - 30, 26, '#f0e8d0', 700, 'center', MONO); y += 78;
      const rows = [['18010KT', 'Wind FROM 180° at 10 knots'], ['6000', 'Visibility 6,000 m (9999 = 10 km or more)'], ['-RA', 'Light rain. RA rain, DZ drizzle, FG fog, + heavy, - light'], ['OVC008', 'Cloud: FEW, SCT, BKN or OVC, base in hundreds of feet (800 ft)'], ['09/07', 'Temperature / dew point in °C'], ['Q1015', 'Air pressure in hPa. Set this on the altimeter (called QNH)']];
      rows.forEach(([c, m]) => { fitT(x, c, L, y - 6, 150, 26, '#8a1a14', 800, 'left', MONO); y = para(x, m, L + 160, y - 16, PW - 160, 22, INK, 600) + 26; });
      p('Any group not listed (like rain or fog) is simply left out.', 21, '#5a4a30', 600);
    } else {
      head('LANDING: THE BASICS', INK);
      p('Aircraft land INTO the wind. It slows them down and keeps them steady.', 25, INK, 700);
      p('Wind direction is always where the wind is coming FROM, as a compass bearing.', 23, INK, 500);
      p('Runway numbers are the heading you fly when you land on them, divided by 10. Each strip of tarmac has a number at each end.', 23, INK, 500);
      p('Choose the runway whose heading is closest to the wind direction.', 25, '#8a1a14', 800);
      const cx = L + 110, cy = y + 120; x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 80, 0, 7); x.stroke();
      for (let a = 0; a < 360; a += 45) { const r = (a * Math.PI) / 180; x.beginPath(); x.moveTo(cx + Math.sin(r) * 70, cy - Math.cos(r) * 70); x.lineTo(cx + Math.sin(r) * 80, cy - Math.cos(r) * 80); x.stroke(); }
      [['N', 0, '360'], ['E', 90, '090'], ['S', 180, '180'], ['W', 270, '270']].forEach(([n, a, deg]) => { const r = (a * Math.PI) / 180; fitT(x, n, cx + Math.sin(r) * 52, cy - Math.cos(r) * 52 + 2, 40, 26, INK, 900, 'center', UI); fitT(x, deg, cx + Math.sin(r) * 106, cy - Math.cos(r) * 100 + 2, 60, 19, '#6a5a40', 700, 'center', MONO); });
      para(x, 'Example: wind from 175°. Runway 18 (180°) is the best choice.', L + 260, cy - 40, PW - 260, 23, INK, 500);
    }
  }

  // ------------------------------------------------ CIRCUIT BREAKERS
  function drawBreakers(x, ui, w, h) {
    bezel(x, w, h, 'AVIONICS BAY', 'CIRCUIT BREAKERS: a popped breaker sticks out. Click it to push it in.');
    const gx = 110, gy = 160, cw = 120, chh = 104;
    for (let c = 0; c < 6; c++) fitT(x, String(c + 1), gx + c * cw + cw / 2, gy - 16, 60, 26, WHITE, 800, 'center', UI);
    F.BREAKER_ROWS.forEach((row, r) => {
      fitT(x, row, gx - 40, gy + r * chh + chh / 2 - 6, 50, 32, WHITE, 800, 'center', UI);
      for (let c = 0; c < 6; c++) {
        const id = row + (c + 1), X = gx + c * cw, Y = gy + r * chh, popped = ST.popped.includes(id);
        const hov = ui.region(X + 10, Y + 4, cw - 20, chh - 10, 'cb_' + id, () => host.breaker(id));
        rr(x, X + 10, Y + 4, cw - 20, chh - 10, 10, hov ? '#3a4048' : '#1a1d21', hov ? AMBER : '#3a3f46', hov ? 4 : 2);
        const kx = X + cw / 2, ky = Y + 44;
        if (popped) { rr(x, kx - 20, ky - 32, 40, 40, 6, '#f0f0ec'); x.fillStyle = '#c03020'; x.fillRect(kx - 20, ky - 6, 40, 8); }
        x.fillStyle = '#0a0b0c'; x.beginPath(); x.arc(kx, popped ? ky - 32 : ky, 20, 0, 7); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.25)'; x.beginPath(); x.arc(kx - 6, (popped ? ky - 32 : ky) - 6, 6, 0, 7); x.fill();
        fitT(x, id, kx, Y + chh - 20, cw - 30, 20, popped ? AMBER : DIM, 800, 'center', UI);
      }
    });
    const wy = gy + 4 * chh + 10;
    rr(x, 60, wy, w - 120, 46, 8, '#eebb34'); x.fillStyle = '#1e1c18';
    for (let i = 0; i < 14; i++) { x.save(); x.beginPath(); x.rect(60, wy, w - 120, 46); x.clip(); x.fillRect(60 + i * 60, wy, 22, 46); x.restore(); }
    rr(x, 160, wy + 6, w - 320, 34, 6, '#eebb34');
    fitT(x, 'NEVER RESET A FUEL BREAKER IN FLIGHT', w / 2, wy + 24, w - 340, 22, '#1e1c18', 900, 'center', UI);
    const Y0 = wy + 62;
    rr(x, 60, Y0, w - 120, h - Y0 - 36, 12, '#e8e2cc');
    fitT(x, 'SYSTEM GUIDE', w / 2, Y0 + 30, 400, 26, INK, 900, 'center', UI);
    const half = Math.ceil(F.BREAKER_GUIDE.length / 2);
    F.BREAKER_GUIDE.forEach(([sys, id], i) => {
      const col = i < half ? 0 : 1, r = col ? i - half : i, X = 90 + col * 380, Y = Y0 + 66 + r * 32;
      fitT(x, sys, X, Y, 250, 22, INK, 700, 'left', MONO); fitT(x, id, X + 320, Y, 60, 22, '#8a1a14', 900, 'right', MONO);
      x.strokeStyle = 'rgba(0,0,0,0.15)'; x.lineWidth = 1; x.beginPath(); x.moveTo(X, Y + 15); x.lineTo(X + 320, Y + 15); x.stroke();
    });
  }

  // ------------------------------------------------ GALLEY: checklist cards
  function drawChecklist(x, ui, w, h) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c8ccd0'); g.addColorStop(1, '#9aa0a6'); rr(x, 0, 0, w, h, 20, g, '#6a7078', 6);
    fitT(x, 'GALLEY · LANDING CHECKLIST', w / 2, 52, w - 120, 34, INK, 900, 'center', UI);
    fitT(x, ST.done.runway ? 'Click the cards in the order they must be done' : 'ATC has not cleared us to land yet. Read the cards ready.', w / 2, 94, w - 100, 23, ST.done.runway ? '#1a5a2a' : '#4a4a4a', 700, 'center', UI);
    F.SHUFFLED.forEach((id, i) => {
      const c = F.CHECKLIST.find((q) => q.id === id), X = 60, Y = 124 + i * 116, W = w - 120, H = 106, pos = ST.cl.indexOf(id);
      const hov = ui.region(X, Y, W, H, 'card_' + id, () => host.card(id));
      x.save(); x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = 10; x.shadowOffsetY = 3; rr(x, X, Y, W, H, 10, pos >= 0 ? '#dff0d8' : '#fbf8ee', hov ? '#1c5a8a' : '#b8b0a0', hov ? 5 : 2); x.restore();
      if (hov) rr(x, X, Y, W, H, 10, null, '#1c5a8a', 5);
      const bx = X + 56, by = Y + H / 2;
      x.fillStyle = pos >= 0 ? '#1c7a3a' : '#d8d2c2'; x.beginPath(); x.arc(bx, by, 34, 0, 7); x.fill();
      fitT(x, pos >= 0 ? String(pos + 1) : '?', bx, by + 2, 50, 34, pos >= 0 ? '#fff' : '#8a8478', 900, 'center', UI);
      fitT(x, c.title, X + 112, Y + 36, W - 136, 28, INK, 900, 'left', UI);
      wrap(x, c.rule, X + 112, Y + 70, W - 136, 21, 25, '#4a4438', 500, UI);
    });
    fitT(x, 'Wrong order costs 30 seconds of fuel and the cards reset.', w / 2, h - 22, w - 80, 20, '#3a3a3a', 600, 'center', UI);
  }

  // ------------------------------------------------ PHONETIC POSTER (from the airline)
  function drawPoster(x, ui, w, h) {
    rr(x, 0, 0, w, h, 10, '#f2efe6', '#2a4a7a', 8);
    rr(x, 20, 20, w - 40, 100, 6, '#2a4a7a');
    fitT(x, 'THE PHONETIC ALPHABET', w / 2, 58, w - 80, 40, '#ffffff', 900, 'center', UI);
    fitT(x, 'How pilots and ATC say letters and numbers', w / 2, 98, w - 80, 22, '#c8d8f0', 600, 'center', UI);
    const half = 13;
    F.NATO.forEach(([l, wd], i) => {
      const col = i < half ? 0 : 1, r = col ? i - half : i, X = 50 + col * 360, Y = 156 + r * 46;
      rr(x, X, Y - 19, 44, 38, 6, '#2a4a7a'); fitT(x, l, X + 22, Y + 2, 38, 26, '#fff', 900, 'center', UI);
      fitT(x, wd, X + 62, Y + 2, 260, 28, INK, 700, 'left', UI);
    });
    fitT(x, 'NUMBERS', w / 2, 768, 300, 24, '#2a4a7a', 900, 'center', UI);
    F.DIGITS.forEach(([d, wd], i) => { const X = 46 + (i % 5) * 144, Y = 808 + Math.floor(i / 5) * 46; fitT(x, d, X + 16, Y, 30, 28, '#2a4a7a', 900, 'center', MONO); fitT(x, wd, X + 38, Y, 100, 23, INK, 700, 'left', UI); });
    // the airline's branding strip
    rr(x, 20, h - 108, w - 40, 88, 6, '#1e2c44');
    x.fillStyle = '#eebb34'; x.beginPath(); x.moveTo(70, h - 64); x.quadraticCurveTo(100, h - 98, 140, h - 74); x.quadraticCurveTo(110, h - 70, 96, h - 46); x.closePath(); x.fill();
    fitT(x, F.AIRLINE.toUpperCase(), 170, h - 74, 400, 30, '#ffffff', 900, 'left', UI);
    fitT(x, 'Airline code ' + F.AIRLINE_CODE + ' · Safe travels', 170, h - 42, 400, 21, '#c8d8f0', 600, 'left', UI);
  }

  // ------------------------------------------------ NAVIGATION: airports and weather, then the runway chart
  function drawNav(x, ui, w, h) {
    bezel(x, w, h, ST.done.airport ? 'KELVIN BAY' : 'NAVIGATION', `Flight ${F.FLIGHT_NO} · planned destination: Northgate International`);
    const tabs = [['map', ST.done.airport ? 'AIRPORT CHART' : 'DIVERSION MAP'], ['wx', 'WEATHER REPORTS']];
    tabs.forEach(([id, l], i) => btn(x, ui, 60 + i * 395, 124, 385, 56, l, 'nav_' + id, () => host.navTab(id), { on: ST.navTab === id, size: 22, bg: ST.navTab === id ? '#3a4a6a' : '#2a2e34' }));
    if (ST.navTab === 'wx') drawWeather(x, ui, w, h);
    else if (!ST.done.airport) drawAirports(x, ui, w, h); else drawChart(x, ui, w, h);
  }
  function drawWeather(x, ui, w, h) {
    F.AIRPORTS.forEach((a, i) => {
      const Y = 200 + i * 180;
      rr(x, 60, Y, w - 120, 164, 12, SCREEN, EDGE, 3);
      fitT(x, a.name.toUpperCase(), 90, Y + 40, 500, 26, CYAN, 800, 'left', UI);
      fitT(x, a.metar, w / 2, Y + 108, w - 180, 34, GREEN, 700, 'center', MONO);
    });
    fitT(x, 'How to read these: see the flight bag.', w / 2, 948, w - 120, 22, DIM, 600, 'center', UI);
  }
  function drawAirports(x, ui, w, h) {
    const mx = 60, my = 196, mw = w - 120, mh = 290;
    x.save(); rr(x, mx, my, mw, mh, 12, '#0a1a2c'); x.clip();
    x.fillStyle = '#1a3a22'; x.beginPath(); x.moveTo(mx + 120, my); x.bezierCurveTo(mx + 300, my + 100, mx + 200, my + 200, mx + 330, my + mh); x.lineTo(mx + mw, my + mh); x.lineTo(mx + mw, my); x.fill();
    x.strokeStyle = 'rgba(70,212,238,0.15)'; x.lineWidth = 1; for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(mx + i * mw / 8, my); x.lineTo(mx + i * mw / 8, my + mh); x.stroke(); }
    const me = [mx + mw * 0.12, my + mh * 0.5];
    F.AIRPORTS.forEach((a) => {
      const p = [mx + a.x * mw, my + a.y * mh];
      x.strokeStyle = 'rgba(224,96,224,0.6)'; x.setLineDash([10, 8]); x.lineWidth = 3; x.beginPath(); x.moveTo(me[0], me[1]); x.lineTo(p[0], p[1]); x.stroke(); x.setLineDash([]);
      x.strokeStyle = CYAN; x.lineWidth = 4; x.beginPath(); x.arc(p[0], p[1], 14, 0, 7); x.stroke();
      x.font = `700 21px ${UI}`; const lw = Math.min(240, x.measureText(a.name).width) / 2 + 6; fitT(x, a.name, Math.min(mx + mw - lw, Math.max(mx + lw, p[0])), p[1] - 26, 240, 21, WHITE, 700, 'center', UI);
    });
    x.fillStyle = AMBER; x.save(); x.translate(me[0], me[1]); x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(0, -22); x.lineTo(15, 16); x.lineTo(0, 9); x.lineTo(-15, 16); x.closePath(); x.fill(); x.restore();
    fitT(x, 'US', me[0], me[1] + 40, 80, 21, AMBER, 800, 'center', UI);
    x.restore(); rr(x, mx, my, mw, mh, 12, null, EDGE, 3);
    const ready = ST.done.callsign && ST.done.squawk && ST.done.autopilot;
    F.AIRPORTS.forEach((a, i) => {
      const Y = 500 + i * 118;
      rr(x, 60, Y, w - 120, 106, 12, '#121519', EDGE, 2);
      fitT(x, a.name, 90, Y + 34, 440, 30, WHITE, 800, 'left', UI);
      fitT(x, `Distance: ${a.nm} nm   ·   Runway: ${a.runway.toLocaleString('en-GB')} m`, 90, Y + 76, 470, 23, CYAN, 600, 'left', UI);
      btn(x, ui, w - 60 - 230, Y + 18, 210, 70, 'DIVERT', 'ap_' + a.id, () => host.airport(a.id), { disabled: !ready, bg: '#3a1c4a', size: 28 });
    });
    if (!ready) { rr(x, 120, 410, w - 240, 70, 12, 'rgba(60,10,8,0.92)', RED, 3); fitT(x, !ST.done.callsign ? 'Contact ATC on the radio first.' : !ST.done.squawk ? 'Set the transponder code ATC asked for first.' : 'Get the autopilot working first.', w / 2, 446, w - 290, 25, '#ffd0c8', 700, 'center', UI); }
  }
  function drawChart(x, ui, w, h) {
    const cx = w / 2, cy = 430;
    rr(x, 60, 196, w - 120, 494, 12, '#c8d8b0');
    // two runways: 09/27 east-west, 14/32 north-west to south-east
    const rwy = (ang, len, a, b) => {
      x.save(); x.translate(cx, cy); x.rotate(ang);
      rr(x, -len / 2, -30, len, 60, 4, '#3a3c40');
      x.strokeStyle = '#fff'; x.lineWidth = 4; x.setLineDash([22, 16]); x.beginPath(); x.moveTo(-len / 2 + 80, 0); x.lineTo(len / 2 - 80, 0); x.stroke(); x.setLineDash([]);
      x.save(); x.translate(-len / 2 + 40, 0); x.rotate(Math.PI / 2); fitT(x, a, 0, 2, 54, 30, '#fff', 900, 'center', UI); x.restore();
      x.save(); x.translate(len / 2 - 40, 0); x.rotate(-Math.PI / 2); fitT(x, b, 0, 2, 54, 30, '#fff', 900, 'center', UI); x.restore();
      x.restore();
    };
    rwy(0, 620, '09', '27');
    rwy((50 * Math.PI) / 180, 520, '14', '32');
    rr(x, 120, 600, 300, 76, 8, 'rgba(255,255,255,0.75)');
    fitT(x, '09/27 · 2,100 m', 270, 626, 280, 22, INK, 800, 'center', UI);
    fitT(x, '14/32 · 1,900 m', 270, 656, 280, 22, INK, 800, 'center', UI);
    const nx = 140, ny = 280; x.fillStyle = INK; x.beginPath(); x.moveTo(nx, ny - 44); x.lineTo(nx + 20, ny + 18); x.lineTo(nx, ny + 6); x.lineTo(nx - 20, ny + 18); x.closePath(); x.fill();
    fitT(x, 'N', nx, ny - 64, 40, 32, INK, 900, 'center', UI);
    const ok = ST.done.runway;
    if (ok) { rr(x, 480, 610, w - 560, 66, 10, '#0c3a1c', GREEN, 3); fitT(x, 'CLEARED · RUNWAY 32', 480 + (w - 560) / 2, 645, w - 600, 26, GREEN, 900, 'center', UI); }
    fitT(x, ST.done.qnh ? 'Which runway do we land on?' : 'Set the altimeter before choosing a runway.', w / 2, 726, w - 120, 28, ST.done.qnh ? WHITE : AMBER, 800, 'center', UI);
    F.RUNWAYS.forEach((r, i) => btn(x, ui, 70 + (i % 2) * 385, 760 + Math.floor(i / 2) * 100, 375, 88, 'RUNWAY ' + r, 'rw_' + r, () => host.runway(r), { size: 36, disabled: ok || !ST.done.qnh, on: ok && r === F.RUNWAY_OK }));
  }

  const DRAW = { pfd: drawPfd, pedestal: drawPedestal, radio: drawRadio, bag: drawBag, breakers: drawBreakers, checklist: drawChecklist, poster: drawPoster, nav: drawNav };

  // ------------------------------------------------ pointer
  const ray = new THREE.Raycaster(), O = new THREE.Vector3();
  function hit(dir) {
    if (!dir) return null;
    ray.set(O, dir.clone().normalize());
    for (const [id, mesh] of Object.entries(meshes)) {
      const hh = ray.intersectObject(mesh)[0];
      if (hh) { const d = DEF[id]; return { id, s: surf[id], p: [hh.uv.x * d.cw, (1 - hh.uv.y) * d.ch] }; }
    }
    return null;
  }
  let hovered = null;
  void step;
  return {
    meshes,
    move(dir) {
      const h = hit(dir);
      if (hovered && (!h || h.s !== hovered)) hovered.move(null);
      hovered = h ? h.s : null;
      if (h) h.s.move(h.p);
      return !!h;
    },
    touch() { for (const s of Object.values(surf)) s.dirtyNow = true; },
    which(dir) { const h = hit(dir); return h ? h.id : null; },
    hoverLabel(dir) { const h = hit(dir); if (!h) return null; const r = h.s.at(h.p[0], h.p[1]); return r && r.fn ? r.id : null; },
    click(dir) { const h = hit(dir); if (!h) return false; h.s.click(h.p); return true; },
    update(t) {
      for (const [id, s] of Object.entries(surf)) {
        const busy = id === 'pfd' || s === hovered || (id === 'radio' && ST.radio.tx > 0);
        const every = s.dirtyNow ? 0 : busy ? 0.1 : 0.3;
        if (t - (s.last || 0) >= every) { s.last = t; s.dirtyNow = false; s.redraw(); s.draw(); }
      }
    },
    regions: (id) => surf[id].regions,
    pointOn(id, px, py) { const m = meshes[id], d = DEF[id]; m.updateMatrixWorld(); return new THREE.Vector3((px / d.cw - 0.5) * m.geometry.parameters.width, (0.5 - py / d.ch) * m.geometry.parameters.height, 0).applyMatrix4(m.matrixWorld); },
    png: (id) => meshes[id].material.map.image.toDataURL(),
  };
}
