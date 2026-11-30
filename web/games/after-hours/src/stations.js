// The seven panels round the cockpit and cabin. Each is a canvas you click directly.
import * as THREE from 'three';
import { canvasTex, redraw, rr, T, fitT, wrap, UI, MONO, HAND, dirAt } from './util.js';
import * as D from './data.js';

export const DEF = {
  door: { az: 0, w: 1.8, cw: 1260, ch: 1000 },
  alarm: { az: 60, w: 1.3, cw: 900, ch: 1000 },
  locker: { az: 98, w: 1.3, cw: 900, ch: 1000 },
  canteen: { az: 136, w: 1.3, cw: 900, ch: 1000 },
  notice: { az: 176, w: 1.3, cw: 900, ch: 1000 },
  cupboard: { az: 214, w: 1.3, cw: 900, ch: 1000 },
  office: { az: 250, w: 1.3, cw: 900, ch: 1000 },
  whiteboard: { az: 286, w: 1.3, cw: 900, ch: 1000 },
  laptop: { az: 322, w: 1.3, cw: 900, ch: 1000 },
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
  const P = (id) => D.PUZZLES.find((p) => p.id === id);
  const colHex = (c) => D.RAINBOW.find((r) => r[0] === c)[1];

  // keypad + unlocked state, shared by all six locks
  function keypad(x, ui, w, h, id, top = 600) {
    const pz = P(id), solved = ST.solved[id];
    if (solved) {
      const c = colHex(pz.colour);
      rr(x, 60, top, w - 120, h - top - 36, 16, '#0c1a10', '#46ee84', 4);
      fitT(x, 'UNLOCKED', w / 2, top + 50, w - 200, 34, '#46ee84', 900, 'center', UI);
      fitT(x, `${pz.colour.toUpperCase()} KEY DIGIT`, w / 2, top + 100, w - 200, 30, c, 800, 'center', UI);
      x.fillStyle = c; x.beginPath(); x.arc(w / 2, top + 230, 100, 0, 7); x.fill();
      fitT(x, pz.digit, w / 2, top + 236, 160, 150, '#ffffff', 900, 'center', UI);
      return;
    }
    const e = ST.entry[id] || '';
    rr(x, 60, top, w - 120, 70, 10, '#05080b', ST.bad[id] > 0 ? '#ee4434' : '#4a5058', 4);
    fitT(x, ST.bad[id] > 0 ? 'WRONG' : e.length ? e : '_ '.repeat(pz.len).trim(), w / 2, top + 37, w - 200, 46, ST.bad[id] > 0 ? '#ee4434' : '#eebb34', 700, 'center', MONO);
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'ENTER'];
    keys.forEach((k, i) => {
      const c = i % 3, r = Math.floor(i / 3), bw = 250, X = 60 + c * (bw + 15), Y = top + 82 + r * 70;
      btn(x, ui, X, Y, bw, 62, k, `k_${id}_${k}`, () => host.key(id, k), { size: k.length > 1 ? 26 : 34, bg: k === 'ENTER' ? '#1c5a2c' : k === 'CLR' ? '#5a2a1c' : undefined });
    });
  }
  function note(x, X, Y, W, H, col, rot, lines, size = 26) {
    x.save(); x.translate(X + W / 2, Y + H / 2); x.rotate(rot);
    x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = 12; x.shadowOffsetY = 5; rr(x, -W / 2, -H / 2, W, H, 4, col); x.shadowColor = 'transparent';
    let y = -H / 2 + 30; for (const [t, wt, c] of lines) { y += wrap(x, t, -W / 2 + 24, y, W - 48, size, Math.round(size * 1.28), c || '#2a2620', wt || 600, UI) * Math.round(size * 1.28) + 6; }
    x.restore();
  }
  const metal = (x, w, h, top = '#9aa4ae', bot = '#6a747e') => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, bot); g.addColorStop(0.5, top); g.addColorStop(1, bot); rr(x, 0, 0, w, h, 14, g, '#3a4048', 6); };

  // ------------------------------------------------ EXIT DOOR (front): countdown, final code, hints, clock
  function drawDoor(x, ui, w, h) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a5a8a'); g.addColorStop(1, '#22385a'); rr(x, 0, 0, w, h, 14, g, '#1a2840', 8);
    rr(x, 30, 24, 300, 60, 8, '#2a8a3a'); fitT(x, 'FIRE EXIT', 180, 56, 270, 34, '#ffffff', 900, 'center', UI);
    fitT(x, 'EXIT DOOR · LOCKED', w / 2 + 60, 56, 600, 36, '#ffffff', 900, 'center', UI);
    // clock = facilitator menu
    const ccx = w - 90, ccy = 80, cr = 58, hov = ui.region(ccx - cr, ccy - cr, cr * 2, cr * 2, 'menu', () => host.menu());
    x.fillStyle = '#f8f8f4'; x.beginPath(); x.arc(ccx, ccy, cr, 0, 7); x.fill(); x.strokeStyle = hov ? '#eebb34' : '#1a1a1a'; x.lineWidth = 6; x.stroke();
    const mins = 17 * 60 + 35 + (D.TOTAL_MIN * 60 - ST.time) / 60, hA = ((mins / 60) % 12) / 12 * Math.PI * 2, mA = ((mins % 60) / 60) * Math.PI * 2;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.strokeStyle = '#1a1a1a'; x.lineWidth = 3; x.beginPath(); x.moveTo(ccx + Math.sin(a) * (cr - 6), ccy - Math.cos(a) * (cr - 6)); x.lineTo(ccx + Math.sin(a) * (cr - 14), ccy - Math.cos(a) * (cr - 14)); x.stroke(); }
    for (const [a, l, wd] of [[hA, 30, 6], [mA, 46, 4]]) { x.strokeStyle = '#1a1a1a'; x.lineWidth = wd; x.beginPath(); x.moveTo(ccx, ccy); x.lineTo(ccx + Math.sin(a) * l, ccy - Math.cos(a) * l); x.stroke(); }
    // countdown
    rr(x, 40, 110, 600, 150, 14, '#05080b', '#4a5058', 4);
    fitT(x, 'ALARM SETS IN', 340, 146, 540, 26, '#8a929c', 800, 'center', UI);
    const low = ST.time <= 300, fl = ST.flashT > 0 && Math.floor(ST.flashT * 6) % 2 === 0;
    fitT(x, mmss(ST.time), 340, 212, 540, 84, fl ? '#ee4434' : low ? '#eebb34' : '#46ee84', 800, 'center', MONO);
    // final code slots
    fitT(x, 'EXIT CODE', 340, 300, 560, 28, '#ffffff', 900, 'center', UI);
    fitT(x, 'One key digit from every lock, in rainbow order', 340, 336, 600, 22, '#c8d8f0', 600, 'center', UI);
    const e = ST.entry.exit || '';
    D.RAINBOW.forEach(([n, c], i) => { const X = 46 + i * 98; rr(x, X, 362, 88, 108, 10, '#0b0f14', c, 6); fitT(x, ST.bad.exit > 0 ? '✕' : e[i] || '', X + 44, 418, 70, 64, ST.bad.exit > 0 ? '#ee4434' : '#ffffff', 800, 'center', MONO); });
    const opened = D.PUZZLES.filter((p) => ST.solved[p.id]).length;
    fitT(x, `Locks opened: ${opened} of 6`, 340, 506, 560, 26, opened === 6 ? '#46ee84' : '#eebb34', 800, 'center', UI);
    // door keypad (right)
    const kx = 690, kw = w - kx - 40;
    rr(x, kx, 110, kw, 430, 14, '#1a2230', '#4a5a70', 3);
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'ENTER'].forEach((k, i) => {
      const c = i % 3, r = Math.floor(i / 3), bw = (kw - 60) / 3, X = kx + 15 + c * (bw + 15), Y = 128 + r * 102;
      btn(x, ui, X, Y, bw, 90, k, `k_exit_${k}`, () => host.key('exit', k), { size: k.length > 1 ? 26 : 40, bg: k === 'ENTER' ? '#1c5a2c' : k === 'CLR' ? '#5a2a1c' : undefined });
    });
    // hints
    rr(x, 40, 560, w - 80, 404, 14, '#0f1824', '#4a5a70', 3);
    fitT(x, 'ASK THE CARETAKER FOR A HINT', 70, 596, 560, 26, '#eebb34', 900, 'left', UI);
    fitT(x, `Hints used: ${ST.hintsUsed}`, w - 70, 596, 300, 22, '#8a929c', 700, 'right', UI);
    const opts = [...D.PUZZLES.map((p) => [p.id, p.place]), ['exit', 'Exit code']];
    opts.forEach(([id, l], i) => { const c = i % 4, r = Math.floor(i / 4), bw = (w - 140) / 4, X = 60 + c * (bw + 6.66), Y = 620 + r * 70; const done = id === 'exit' ? false : ST.solved[id]; btn(x, ui, X, Y, bw, 60, l, 'h_' + id, () => host.hint(id), { size: 22, disabled: done || (ST.hintLvl[id] || 0) >= 2, on: ST.hintSel === id, bg: '#24344a' }); });
    if (ST.hintSel) {
      const lvl = ST.hintLvl[ST.hintSel] || 0, list = ST.hintSel === 'exit' ? D.EXIT_HINTS : P(ST.hintSel).hints;
      let y = 790; for (let i = 0; i < lvl; i++) { y = para(x, (i ? 'Hint 2: ' : 'Hint 1: ') + list[i], 70, y, w - 140, 24, i ? '#ffd890' : '#c8e8ff', 600) + 8; }
    } else para(x, 'Choose a lock above. You get two hints for each one: the second one gives the answer away.', 70, 790, w - 140, 24, '#8a929c', 500);
  }

  // ------------------------------------------------ LOCKER (P1)
  function drawLocker(x, ui, w, h) {
    metal(x, w, h, '#8aa8c8', '#4a6a8a');
    for (let i = 0; i < 6; i++) { rr(x, w / 2 - 160, 40 + i * 22, 320, 10, 5, 'rgba(0,0,0,0.35)'); }
    rr(x, w - 120, 120, 50, 50, 8, '#d8dee4', '#2a3440', 3); fitT(x, '214', w - 95, 146, 44, 20, '#1a1a1a', 800, 'center', UI);
    note(x, 120, 200, 660, 370, '#fff27a', -0.03, [['Sam,', 800], ['Your locker code is what you paid for a pizza slice and chips at the after-school sale today.', 600], ['Type it in pence.', 800], ['Love, Mum x', 600]], 30);
    keypad(x, ui, w, h, 'locker');
  }
  // ------------------------------------------------ CANTEEN BOARD (clue for P1)
  function drawCanteen(x, ui, w, h) {
    rr(x, 0, 0, w, h, 12, '#6a4a2a', '#3a2a18', 10);
    noiseFill2(x, 24, 24, w - 48, h - 48, '#1e2a24');
    fitT(x, 'CANTEEN', w / 2, 92, w - 120, 70, '#f8f4e8', 900, 'center', UI);
    x.save(); x.translate(w / 2, 186); x.rotate(-0.03); rr(x, -380, -46, 760, 92, 8, '#e8443a'); fitT(x, 'AFTER 3 PM: 30% OFF EVERYTHING!', 0, 4, 720, 44, '#ffffff', 900, 'center', UI); x.restore();
    D.CANTEEN.forEach(([n, p], i) => { const Y = 300 + i * 92; fitT(x, n, 90, Y, 480, 46, '#f8f4e8', 700, 'left', UI); x.strokeStyle = 'rgba(248,244,232,0.3)'; x.setLineDash([6, 10]); x.lineWidth = 3; x.beginPath(); x.moveTo(90, Y + 30); x.lineTo(w - 90, Y + 30); x.stroke(); x.setLineDash([]); fitT(x, p, w - 90, Y, 220, 50, '#f2cc2a', 800, 'right', UI); });
    fitT(x, 'Breakfast club 8:00 to 8:40 am', w / 2, h - 60, w - 120, 28, '#a8c8b8', 600, 'center', UI);
  }
  function noiseFill2(x, X, Y, W, H, col) { x.fillStyle = col; x.fillRect(X, Y, W, H); for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; x.fillRect(X + Math.random() * W, Y + Math.random() * H, 3, 3); } }

  // ------------------------------------------------ NOTICEBOARD (clues for P2 and P3)
  function drawNotice(x, ui, w, h) {
    rr(x, 0, 0, w, h, 10, '#a8784a', '#6a4a2a', 14);
    x.fillStyle = '#b8885a'; for (let i = 0; i < 400; i++) x.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    fitT(x, 'NOTICEBOARD', w / 2, 50, 400, 32, '#3a2410', 900, 'center', UI);
    const pin = (px, py, c) => { x.fillStyle = c; x.beginPath(); x.arc(px, py, 10, 0, 7); x.fill(); };
    // late bus
    x.save(); x.translate(240, 300); x.rotate(-0.025); rr(x, -200, -200, 400, 400, 2, '#ffffff'); rr(x, -200, -200, 400, 66, 2, '#f08a24');
    fitT(x, 'LATE BUS', 0, -165, 360, 36, '#ffffff', 900, 'center', UI);
    wrap(x, 'The first late bus leaves at 3:40 pm.', -176, -110, 352, 27, 34, '#1a1a1a', 700, UI);
    wrap(x, 'After that, a bus leaves every 25 minutes.', -176, -30, 352, 27, 34, '#1a1a1a', 600, UI);
    wrap(x, 'There are 6 late buses in total.', -176, 50, 352, 27, 34, '#1a1a1a', 700, UI);
    wrap(x, 'Do not miss the last one!', -176, 130, 352, 22, 28, '#8a1a14', 700, UI);
    x.restore(); pin(240, 104, '#e8443a');
    // mock exam notice
    x.save(); x.translate(655, 330); x.rotate(0.03); rr(x, -205, -230, 410, 460, 2, '#f8f4e0'); rr(x, -205, -230, 410, 66, 2, '#2a4a7a');
    fitT(x, 'MOCK EXAMS', 0, -195, 360, 34, '#ffffff', 900, 'center', UI);
    fitT(x, 'TOMORROW', 0, -132, 360, 30, '#2a4a7a', 900, 'center', UI);
    wrap(x, '80 students are sitting a mock exam: either maths or English.', -180, -98, 360, 25, 32, '#1a1a1a', 600, UI);
    fitT(x, 'maths : English = 5 : 3', 0, 24, 360, 30, '#8a1a14', 800, 'center', MONO);
    wrap(x, 'Staff: always order 10% extra maths papers as spares.', -180, 66, 360, 25, 32, '#1a1a1a', 700, UI);
    x.restore(); pin(655, 104, '#3a7ae8');
    // decoys
    x.save(); x.translate(250, 720); x.rotate(0.04); rr(x, -170, -110, 340, 220, 2, '#c8f0c8'); fitT(x, 'CHESS CLUB', 0, -60, 300, 34, '#1a4a1a', 900, 'center', UI); wrap(x, 'Tuesdays, room 12. All welcome. Bring a friend!', -150, -20, 300, 24, 30, '#1a1a1a', 600, UI); x.restore(); pin(250, 616, '#3aae5a');
    x.save(); x.translate(660, 760); x.rotate(-0.05); rr(x, -190, -130, 380, 260, 2, '#ffd8e8'); fitT(x, 'LOST!', 0, -76, 300, 40, '#8a1a4a', 900, 'center', UI); wrap(x, 'Blue water bottle with stickers on it. Last seen in the sports hall at 2:15 pm.', -166, -34, 332, 23, 29, '#1a1a1a', 600, UI); x.restore(); pin(660, 636, '#9a5ad8');
  }

  // ------------------------------------------------ ALARM PANEL (P2)
  function drawAlarm(x, ui, w, h) {
    metal(x, w, h, '#e8eaec', '#b8bcc0');
    rr(x, 40, 30, w - 80, 120, 10, '#1a1e24');
    fitT(x, 'SECURITY ALARM', w / 2, 72, w - 140, 36, '#ffffff', 900, 'center', UI);
    const blink = Math.floor(ST.t * 2) % 2 === 0 && !ST.solved.alarm;
    x.fillStyle = blink ? '#ee4434' : '#4a1410'; x.beginPath(); x.arc(110, 120, 12, 0, 7); x.fill();
    fitT(x, ST.solved.alarm ? 'OVERRIDE ACCEPTED' : 'ARMING… ENTER OVERRIDE CODE', w / 2 + 20, 122, w - 220, 24, ST.solved.alarm ? '#46ee84' : '#eebb34', 700, 'center', MONO);
    note(x, 120, 190, 660, 380, '#f8f4e8', 0.02, [["Caretaker's note", 800, '#8a1a14'], ['The override code is the time the LAST late bus leaves.', 700], ['Use the 24-hour clock, 4 digits, no colon.', 600], ['(e.g. 2:05 pm would be 1405)', 500, '#5a5040']], 29);
    keypad(x, ui, w, h, 'alarm');
  }
  // ------------------------------------------------ STOCK CUPBOARD (P3)
  function drawCupboard(x, ui, w, h) {
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#8a6a42'); g.addColorStop(0.5, '#b08a5a'); g.addColorStop(1, '#8a6a42'); rr(x, 0, 0, w, h, 10, g, '#4a3420', 8);
    x.strokeStyle = 'rgba(60,40,20,0.3)'; x.lineWidth = 2; for (let i = 0; i < 18; i++) { x.beginPath(); x.moveTo(0, 20 + i * 55 + Math.sin(i) * 8); x.bezierCurveTo(w / 3, 30 + i * 55, w * 0.6, 10 + i * 55, w, 25 + i * 55); x.stroke(); }
    rr(x, 160, 40, 580, 110, 6, '#f8f8f4', '#1a1a1a', 4); fitT(x, 'EXAM STOCK', w / 2, 82, 520, 40, '#1a1a1a', 900, 'center', UI); fitT(x, 'STAFF ONLY', w / 2, 126, 520, 24, '#8a1a14', 800, 'center', UI);
    note(x, 130, 190, 640, 360, '#c8e8ff', -0.02, [['To get in:', 800], ['type the number of MATHS papers we need for tomorrow\'s mocks, spares included.', 600], ['Mr Patel', 600, '#4a4a4a']], 30);
    keypad(x, ui, w, h, 'cupboard');
  }
  // ------------------------------------------------ HEAD'S DESK (P4)
  function drawOffice(x, ui, w, h) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6a3a22'); g.addColorStop(1, '#4a2614'); rr(x, 0, 0, w, h, 10, g, '#2a1408', 8);
    fitT(x, "HEAD TEACHER'S DESK · LOCKED DRAWER", w / 2, 40, w - 80, 26, '#f0d8b8', 800, 'center', UI);
    // floor plan
    x.save(); x.translate(250, 300); x.rotate(-0.02); rr(x, -220, -230, 440, 460, 2, '#ffffff');
    fitT(x, 'NEW OFFICE CARPET', 0, -196, 400, 26, '#1a1a1a', 900, 'center', UI);
    const s = 42, ox = -168, oy = -110; // 8 m by 5 m with a 3 m by 2 m corner missing (top right)
    x.fillStyle = '#d8e8f8'; x.strokeStyle = '#1a3a6a'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(ox, oy); x.lineTo(ox + 5 * s, oy); x.lineTo(ox + 5 * s, oy + 2 * s); x.lineTo(ox + 8 * s, oy + 2 * s); x.lineTo(ox + 8 * s, oy + 5 * s); x.lineTo(ox, oy + 5 * s); x.closePath(); x.fill(); x.stroke();
    const lab = (t, X, Y) => fitT(x, t, X, Y, 90, 22, '#8a1a14', 800, 'center', UI);
    lab('8 m', ox + 4 * s, oy + 5 * s + 22); lab('5 m', ox - 26, oy + 2.5 * s); lab('3 m', ox + 6.5 * s, oy + 2 * s + 20); lab('2 m', ox + 5 * s + 26, oy + s);
    fitT(x, 'Not drawn to scale', 0, 200, 300, 18, '#6a6a6a', 600, 'center', UI);
    x.restore();
    // quote
    x.save(); x.translate(660, 300); x.rotate(0.03); rr(x, -190, -220, 380, 440, 2, '#f8f4e0');
    fitT(x, 'FLOORS R US', 0, -180, 340, 30, '#2a6a3a', 900, 'center', UI);
    fitT(x, 'Carpet quote', 0, -140, 340, 24, '#1a1a1a', 700, 'center', UI);
    wrap(x, 'Carpet: £12 for every square metre.', -166, -100, 332, 25, 32, '#1a1a1a', 700, UI);
    wrap(x, 'Fitting: £50 for the whole job.', -166, -20, 332, 25, 32, '#1a1a1a', 700, UI);
    wrap(x, 'Total to pay: ________', -166, 60, 332, 25, 32, '#1a1a1a', 700, UI);
    wrap(x, 'Drawer code = the total, in whole pounds.', -166, 130, 332, 22, 28, '#8a1a14', 800, UI);
    x.restore();
    keypad(x, ui, w, h, 'office');
  }
  // ------------------------------------------------ WHITEBOARD (P5)
  function drawBoard(x, ui, w, h) {
    rr(x, 0, 0, w, h, 8, '#c8ccd0', '#8a9098', 10); rr(x, 24, 24, w - 48, 560, 4, '#fbfcfd');
    fitT(x, "Ms Okafor's drawer code", w / 2, 76, w - 120, 40, '#1a3a8a', 700, 'center', UI);
    fitT(x, 'code = a, then b', w / 2, 140, w - 120, 38, '#1a1a1a', 700, 'center', UI);
    fitT(x, '3a + 4 = 25', w / 2, 250, w - 200, 74, '#c0201a', 700, 'center', UI);
    fitT(x, '2(b − 3) = 10', w / 2, 370, w - 200, 74, '#1a7a2a', 700, 'center', UI);
    fitT(x, 'Show your working!', w / 2, 480, w - 120, 32, '#4a4a4a', 600, 'center', UI);
    fitT(x, 'Homework: p. 47, Q1 to Q12', w / 2, 540, w - 120, 26, '#7a7a7a', 600, 'center', UI);
    keypad(x, ui, w, h, 'whiteboard');
  }
  // ------------------------------------------------ LAPTOP (P6)
  function drawLaptop(x, ui, w, h) {
    rr(x, 0, 0, w, h, 24, '#2a2e34', '#141618', 8); rr(x, 30, 30, w - 60, 550, 8, '#e8ecf0');
    rr(x, 30, 30, w - 60, 50, 8, '#1a7a3a'); fitT(x, 'mock_results_9X3.xlsx', 60, 56, 500, 22, '#ffffff', 700, 'left', UI);
    const tx = 70, cw1 = 320, rh = 44, ty = 100;
    rr(x, tx, ty, cw1 + 260, rh, 0, '#c8e0d0', '#8a9a90', 1); fitT(x, 'Student', tx + 16, ty + 23, cw1 - 20, 22, '#1a1a1a', 800, 'left', UI); fitT(x, 'Score', tx + cw1 + 130, ty + 23, 220, 22, '#1a1a1a', 800, 'center', UI);
    D.SCORES.forEach(([n, s], i) => { const Y = ty + rh * (i + 1); rr(x, tx, Y, cw1 + 260, rh, 0, i % 2 ? '#f4f6f8' : '#ffffff', '#c8ccd0', 1); fitT(x, n, tx + 16, Y + 23, cw1 - 20, 22, '#1a1a1a', 600, 'left', UI); fitT(x, String(s), tx + cw1 + 130, Y + 23, 200, 24, '#1a1a1a', 700, 'center', MONO); });
    rr(x, 60, 520, w - 120, 50, 6, '#fff4c8', '#c8a830', 2);
    fitT(x, 'Password = the median score, then the range', w / 2, 546, w - 160, 23, '#5a4a10', 800, 'center', UI);
    keypad(x, ui, w, h, 'laptop');
  }

  const DRAW = { door: drawDoor, alarm: drawAlarm, locker: drawLocker, canteen: drawCanteen, notice: drawNotice, cupboard: drawCupboard, office: drawOffice, whiteboard: drawBoard, laptop: drawLaptop };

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
    hoverLabel(dir) { const h = hit(dir); if (!h) return null; const r = h.s.at(h.p[0], h.p[1]); return r && r.fn ? r.id : null; },
    click(dir) { const h = hit(dir); if (!h) return false; h.s.click(h.p); return true; },
    update(t) {
      for (const [id, s] of Object.entries(surf)) {
        const busy = id === 'door' || id === 'alarm' || s === hovered;
        const every = s.dirtyNow ? 0 : busy ? 0.1 : 0.3;
        if (t - (s.last || 0) >= every) { s.last = t; s.dirtyNow = false; s.redraw(); s.draw(); }
      }
    },
    regions: (id) => surf[id].regions,
    pointOn(id, px, py) { const m = meshes[id], d = DEF[id]; m.updateMatrixWorld(); return new THREE.Vector3((px / d.cw - 0.5) * m.geometry.parameters.width, (0.5 - py / d.ch) * m.geometry.parameters.height, 0).applyMatrix4(m.matrixWorld); },
    png: (id) => meshes[id].material.map.image.toDataURL(),
  };
}
