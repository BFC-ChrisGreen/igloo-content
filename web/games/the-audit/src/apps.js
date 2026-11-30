// The puzzle screens. Each app draws onto a 1600 x 1000 canvas and registers clickable regions.
// Everything works with the mouse alone.
import { rr, T, fitT, wrap, UI, HAND, MONO } from './util.js';
import * as A from './art.js';
import * as D from './data.js';
import { drawLogo } from './logo.js';

const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const money = (n) => D.gbp(n, n % 1 !== 0);

function titleBar(x, w, text, bg = '#1f2328', fg = '#ffffff', sub = '') {
  x.fillStyle = bg; x.fillRect(0, 0, w, 72);
  const sz = fitT(x, text, 32, 37, 900, 32, fg, 600);
  x.font = `600 ${sz}px ${UI}`;
  if (sub) fitT(x, sub, 32 + x.measureText(text).width + 24, 38, w - 160 - (32 + x.measureText(text).width + 24), 26, fg + 'b0', 400);
}
function button(x, ui, X, Y, W, H, label, id, fn, style = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, style.r ?? 10, h ? (style.hover || '#e6e6e6') : (style.bg || '#f5f5f5'), style.border || null, style.lw || 3);
  if (style.wrap) {
    const n = wrap(x, label, 0, 0, W - 40, style.size || 28, (style.size || 28) * 1.3, null, style.weight || 600);
    wrap(x, label, X + 22, Y + H / 2 - (n - 1) * (style.size || 28) * 0.65 + 2, W - 40, style.size || 28, (style.size || 28) * 1.3, h ? (style.hoverFg || style.fg || '#111') : (style.fg || '#111'), style.weight || 600);
  } else fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, style.size || 32, h ? (style.hoverFg || style.fg || '#111') : (style.fg || '#111'), style.weight || 600, 'center');
  return h;
}
const darkBtn = (extra = {}) => ({ bg: '#2d3640', hover: '#3f4b58', fg: '#ffffff', hoverFg: '#ffffff', size: 28, ...extra });
function offscreen(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tag(x, X, Y, text, bg, fg, align = 'left') {
  x.font = `700 22px ${UI}`; const tw = x.measureText(text).width + 28, L = align === 'right' ? X - tw : X;
  rr(x, L, Y - 18, tw, 36, 18, bg); T(x, text, L + tw / 2, Y + 1, 22, fg, 700, 'center');
}

export const FIND = {
  payroll: { title: 'Ghost employee', amount: 14800, text: 'Daniel Marsh isn\'t on the fire roll, isn\'t a new starter, and HR has no file for him. He has been paid £1,850 a month since March (8 payments) into account 20-45-77 ••••8442.' },
  payments: { title: 'Fake supplier', amount: D.APEX_TOTAL, text: 'Apex Facility Services isn\'t an approved supplier, and its three invoices quote purchase orders that belong to other suppliers, with no goods received. £7,950 + £8,400 + £7,500, all paid into account 20-45-77 ••••8442.' },
  expenses: { title: 'Split expense claims', amount: D.SPLIT_TOTAL, text: 'Card ••••0917 has 15 claims between £400 and £499, just under the £500 approval limit, and none has a receipt. The clipboard by the door shows whose card it is.' },
  letter: { title: 'Shredded bank letter', amount: null, text: 'Northbank letter to Ms J Barker: she opened account 20-45-77 ••••8442 for "Apex Facility Services" in March 2026, the month Daniel Marsh was first paid.' },
};
const ORDER = ['payroll', 'payments', 'expenses', 'letter'];

export function createGame(totalMinutes) {
  const G = {
    total: totalMinutes * 60, left: totalMinutes * 60, started: false, over: false, won: false,
    found: {}, hints: new Set(), penalties: 0, elapsed: 0, reports: 0, listeners: {},
    on(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
    emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); },
    start() { if (!this.started) { this.started = true; this.emit('start'); } },
    penalty(s) { if (this.over) return; this.left -= s; this.penalties += s; this.emit('penalty', s); },
    find(k) { if (this.found[k] || this.over) return; this.found[k] = true; this.emit('find', k); },
    win() { if (this.over) return; this.over = this.won = true; this.emit('win'); },
    tick(dt) {
      if (!this.started || this.over) return;
      this.left -= dt; this.elapsed += dt;
      if (this.left <= 0) { this.left = 0; this.over = true; this.emit('lose'); }
    },
  };
  return G;
}

export function createApps(G, sfx, room, host) {
  let toast = null;
  const say = (text, col, secs = 7) => { toast = { text, col, until: performance.now() + secs * 1000 }; };
  const drawToast = (x, w, h, top) => {
    if (!toast || performance.now() > toast.until || !toast.text) return;
    const sz = top ? 24 : 28, lh = top ? 30 : 36;
    const n = wrap(x, toast.text, 0, 0, w - 160, sz, lh, null, 600), bh = n * lh + (top ? 26 : 44), y = top ? 78 : h - 24 - bh;
    rr(x, 40, y, w - 80, bh, 14, toast.col);
    wrap(x, toast.text, w / 2, y + bh / 2 - (n - 1) * lh / 2 + 1, w - 160, sz, lh, '#ffffff', 600, UI, 'center');
  };
  const withToast = (app, top = false) => { const d = app.draw; app.draw = (x, ui, w, h) => { d(x, ui, w, h); drawToast(x, w, h, top); }; app.live = true; return app; };
  const wrong = (msg) => { sfx.error(); G.penalty(60); say(msg + '  (−1 minute)', '#a4262c', 9); };
  const found = (k) => { G.find(k); say(`Evidence found: ${FIND[k].title}. It's been logged on the audit laptop.`, '#1e7a3a', 8); };

  // ================================================================== payroll (Raj's PC)
  const S1 = { queried: new Set() };
  const payroll = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'PayFlow Payroll · October 2026 pay run', '#0b5c6b', '#ffffff', "Raj Mehta's PC");
      x.fillStyle = '#e7f4f6'; x.fillRect(0, 72, w, 96);
      wrap(x, 'Audit check: everyone paid must be a real employee. Raise a query on anyone who shouldn\'t be on the payroll. Each wrong query costs 1 minute.', 40, 104, w - 80, 26, 34, '#0b3a44', 500);
      const cols = [40, 150, 450, 950, 1000, 1390];
      ['No.', 'Name', 'Job title', 'Monthly pay', 'Paid into (sort code, account)', ''].forEach((t, i) => T(x, t, cols[i], 196, 22, '#5b6b70', 700, i === 3 ? 'right' : 'left'));
      x.fillStyle = '#cfd8dc'; x.fillRect(30, 214, w - 60, 2);
      D.PAYROLL.forEach(([no, name, job, pay, bank], i) => {
        const y = 244 + i * 53, q = S1.queried.has(name), ghost = q && name === D.GHOST;
        x.fillStyle = ghost ? '#fde7e9' : i % 2 ? '#ffffff' : '#f6f9fa'; x.fillRect(30, y - 26, w - 60, 53);
        T(x, no, cols[0], y, 24, '#333', 400, 'left', MONO);
        fitT(x, name, cols[1], y, 280, 26, '#1b1b1b', 600);
        fitT(x, job, cols[2], y, 360, 24, '#333');
        T(x, money(pay), cols[3], y, 24, '#1b1b1b', 500, 'right', MONO);
        T(x, bank, cols[4], y, 23, '#333', 400, 'left', MONO);
        if (ghost) tag(x, w - 36, y, 'GHOST EMPLOYEE', '#a4262c', '#fff', 'right');
        else if (q) tag(x, cols[5] + 10, y, 'Genuine', '#dfe5e8', '#3b4a50');
        else if (!G.found.payroll) button(x, ui, cols[5], y - 21, 170, 42, 'Query', 'q' + i, () => query(name), { bg: '#ffffff', border: '#0b5c6b', fg: '#0b5c6b', hover: '#0b5c6b', hoverFg: '#ffffff', size: 22, lw: 2 });
      });
    },
  }, true);
  function query(name) {
    if (G.found.payroll || S1.queried.has(name)) return;
    S1.queried.add(name);
    if (name === D.GHOST) { sfx.good(); found('payroll'); return; }
    wrong(D.PAYROLL_WHY[name] || `${name} is on the fire warden roll: a real employee who works here.`);
  }

  // ================================================================== accounts payable (Claire's PC)
  const S2 = { flagged: new Set() };
  const ap = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Accounts payable · payments over £2,500, Sep to Oct', '#4b3a8f', '#ffffff', "Claire Dunn's PC");
      x.fillStyle = '#efecf8'; x.fillRect(0, 72, w, 96);
      wrap(x, 'Audit check: every payment must pass the three-way match (invoice = purchase order = goods received note). Flag every payment that fails. Each wrong flag costs 1 minute.', 40, 104, w - 80, 26, 34, '#2b2255', 500);
      const cols = [40, 390, 540, 650, 1000, 1030, 1390];
      ['Supplier', 'Invoice', 'Date', 'PO ref', 'Amount', 'Paid into', ''].forEach((t, i) => T(x, t, cols[i], 210, 22, '#5b5870', 700, i === 4 ? 'right' : 'left'));
      x.fillStyle = '#d8d4e6'; x.fillRect(30, 230, w - 60, 2);
      D.INVOICES.forEach(([sup, inv, date, po, amt, bank, fake], i) => {
        const y = 278 + i * 84, f = S2.flagged.has(i);
        x.fillStyle = f && fake ? '#fde7e9' : i % 2 ? '#ffffff' : '#f7f6fb'; x.fillRect(30, y - 40, w - 60, 82);
        fitT(x, sup, cols[0], y, 330, 26, '#1b1b1b', 600);
        T(x, inv, cols[1], y, 23, '#333', 400, 'left', MONO);
        T(x, date, cols[2], y, 23, '#333');
        fitT(x, po, cols[3], y, 170, 23, '#333', 400, 'left', MONO);
        T(x, money(amt), cols[4], y, 24, '#1b1b1b', 500, 'right', MONO);
        T(x, bank, cols[5], y, 23, '#333', 400, 'left', MONO);
        if (f) tag(x, cols[6] + 10, y, fake ? 'FLAGGED' : 'Passes', fake ? '#a4262c' : '#dfe5e8', fake ? '#fff' : '#3b4a50');
        else if (!G.found.payments) button(x, ui, cols[6], y - 22, 170, 44, 'Flag', 'f' + i, () => flag(i), { bg: '#ffffff', border: '#4b3a8f', fg: '#4b3a8f', hover: '#4b3a8f', hoverFg: '#ffffff', size: 22, lw: 2 });
      });
      T(x, 'The purchase orders and goods received notes are in the in-tray on this desk.', 40, h - 40, 22, '#6b6880', 400);
    },
  }, true);
  function flag(i) {
    if (G.found.payments || S2.flagged.has(i)) return;
    S2.flagged.add(i);
    const inv = D.INVOICES[i];
    if (!inv[6]) { wrong(inv[7]); return; }
    if (D.INVOICES.every((v, k) => !v[6] || S2.flagged.has(k))) { sfx.good(); found('payments'); return; }
    sfx.good(); say('Flagged: ' + inv[7] + ' Are there any more?', '#1e7a3a', 9);
  }

  // ================================================================== in-tray (purchase orders and goods received notes)
  const tray = {
    draw(x, ui, w, h) {
      x.fillStyle = '#3a3f46'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'In-tray', '#23272d', '#ffffff', 'purchase orders and goods received notes, on Claire\'s desk');
      const card = (cx, cy, head, col, lines) => {
        rr(x, cx + 6, cy + 8, 286, 420, 6, 'rgba(0,0,0,0.3)');
        rr(x, cx, cy, 286, 420, 6, '#fbfbf7');
        x.fillStyle = col; x.fillRect(cx, cy, 286, 50);
        fitT(x, head, cx + 143, cy + 26, 260, 22, '#fff', 700, 'center');
        let y = cy + 84;
        for (const [k, v, big] of lines) {
          if (big) { fitT(x, v, cx + 18, y, 250, 32, '#1b1b1b', 700); y += 50; continue; }
          fitT(x, k, cx + 18, y, 250, 17, '#777', 600); y += 25;
          y += (wrap(x, v, cx + 18, y, 252, 22, 26, '#1b1b1b', 500) - 1) * 26 + 40;
        }
      };
      D.POS.forEach(([no, sup, goods, amt, raised, appr], i) => card(40 + i * 306, 92, 'PURCHASE ORDER', '#4b3a8f', [[null, no, true], ['Supplier', sup], ['Goods', goods], ['Amount', amt], ['Approved by', appr]]));
      D.GRNS.forEach(([no, po, sup, goods, by, date], i) => card(40 + i * 306, 540, 'GOODS RECEIVED NOTE', '#2a7d4f', [[null, no, true], ['For', po], ['Supplier', sup], ['Received', goods], ['Signed', `${by}, ${date}`]]));
    },
  };

  // ================================================================== notice board
  const docCanvases = A.DOCS.map((d) => offscreen(1000, d.h, d.draw));
  const S3 = { sel: 0 };
  const notice = {
    draw(x, ui, w, h) {
      x.fillStyle = '#8a6a44'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Notice board', '#4a3420', '#ffffff', 'above the filing cabinet');
      const c = docCanvases[S3.sel], dh = 900, dw = c.width * dh / c.height;
      rr(x, 46, 92, dw, dh, 0, 'rgba(0,0,0,0.3)');
      x.drawImage(c, 36, 84, dw, dh);
      const bx = 36 + dw + 50, bw = w - bx - 40;
      A.DOCS.forEach((d, i) => button(x, ui, bx, 110 + i * 130, bw, 110, d.title, 'doc' + i, () => { S3.sel = i; sfx.click(); }, i === S3.sel ? { bg: '#fbfbf7', hover: '#fbfbf7', size: 34, weight: 700, border: '#ffc040', lw: 6 } : { bg: '#d9c8a8', hover: '#efe3cc', size: 32 }));
      fitT(x, 'Click a document to read it', bx + bw / 2, 110 + 5 * 130 + 40, bw, 26, '#f3e6cc', 500, 'center');
    },
  };

  // ================================================================== expenses dashboard (wall screen behind)
  const S4 = { sel: 0, flagged: new Set() };
  const dashboard = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#0f1620'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Expenses analytics · company cards, January to October 2026', '#16202c', '#ffffff', 'internal audit tool');
      D.CARDS.forEach((c, i) => {
        const on = i === S4.sel, fl = S4.flagged.has(c.card);
        button(x, ui, 40 + i * 306, 92, 290, 64, `Card ${c.card}`, 'card' + i, () => { S4.sel = i; sfx.click(); }, { bg: on ? '#3ad1ff' : fl ? (c.card === D.BAD_CARD ? '#5b1e1e' : '#2a3038') : '#1f2a36', hover: on ? '#3ad1ff' : '#2c3b4b', fg: on ? '#06121c' : '#e6f1f8', hoverFg: on ? '#06121c' : '#ffffff', size: 28, weight: 700 });
      });
      const c = D.CARDS[S4.sel], n = c.list.length;
      // chart
      const cx0 = 110, cy0 = 720, cw = 760, ch = 480, max = 0.5;
      T(x, 'First digit of each claim', 60, 200, 26, '#9fb4c0', 700);
      x.strokeStyle = '#2c3b4b'; x.lineWidth = 2;
      for (let p = 0; p <= 5; p++) { const y = cy0 - ch * p / 5; x.beginPath(); x.moveTo(cx0, y); x.lineTo(cx0 + cw, y); x.stroke(); T(x, `${p * 10}%`, cx0 - 14, y, 20, '#6f8594', 400, 'right'); }
      const bw = cw / 9;
      for (let d = 1; d <= 9; d++) {
        const v = c.digits[d] / n, bx = cx0 + (d - 1) * bw;
        rr(x, bx + 14, cy0 - ch * Math.min(v, max) / max, bw - 28, ch * Math.min(v, max) / max, 4, '#3ad1ff');
        T(x, String(d), bx + bw / 2, cy0 + 26, 26, '#e6f1f8', 700, 'center');
      }
      x.strokeStyle = '#ffb020'; x.lineWidth = 4; x.beginPath();
      for (let d = 1; d <= 9; d++) { const px = cx0 + (d - 0.5) * bw, py = cy0 - ch * D.BENFORD[d] / max; d === 1 ? x.moveTo(px, py) : x.lineTo(px, py); }
      x.stroke();
      for (let d = 1; d <= 9; d++) { x.fillStyle = '#ffb020'; x.beginPath(); x.arc(cx0 + (d - 0.5) * bw, cy0 - ch * D.BENFORD[d] / max, 9, 0, 7); x.fill(); }
      rr(x, 600, 196, 26, 26, 4, '#3ad1ff'); T(x, 'this card', 636, 210, 22, '#cfe0ea');
      x.fillStyle = '#ffb020'; x.beginPath(); x.arc(760, 209, 9, 0, 7); x.fill(); T(x, "Benford's law", 778, 210, 22, '#cfe0ea');
      rr(x, 40, 790, 860, 190, 12, '#16202c', '#2c3b4b', 2);
      wrap(x, "Benford's law: in real money data, about 30% of amounts start with 1 and fewer than 5% start with 9 (the amber dots). Made-up numbers rarely follow this pattern.", 66, 830, 810, 25, 34, '#d6e4ea');
      // stats
      const X0 = 940;
      const stat = (k, v, y, col = '#ffffff') => { T(x, k, X0, y, 24, '#9fb4c0', 500); T(x, v, w - 40, y, 28, col, 700, 'right', MONO); };
      stat('Claims', String(n), 210); stat('Total spent', D.gbp(c.total), 256);
      stat('Claims of £500 or more (need FD approval)', String(c.list.filter((k) => k.amt >= 500).length), 302);
      stat('Claims over £25 with no receipt', String(c.list.filter((k) => k.note === 'no receipt').length), 348, c.list.some((k) => k.note === 'no receipt') ? '#ff8a8a' : '#ffffff');
      T(x, 'Largest claims', X0, 410, 26, '#3ad1ff', 700);
      [...c.list].sort((a, b) => b.amt - a.amt).slice(0, 6).forEach((k, i) => {
        const y = 456 + i * 52;
        x.fillStyle = i % 2 ? '#121b26' : '#16202c'; x.fillRect(X0 - 10, y - 25, w - X0 - 30, 50);
        T(x, k.date, X0, y, 21, '#9fb4c0', 400, 'left', MONO);
        fitT(x, k.what, X0 + 98, y, 196, 21, '#e6f1f8', 500);
        T(x, D.gbp(k.amt), X0 + 420, y, 22, '#ffffff', 600, 'right', MONO);
        fitT(x, k.note, X0 + 434, y, w - X0 - 474, 20, k.note === 'no receipt' ? '#ff8a8a' : '#8fd6a2', 500);
      });
      const fl = S4.flagged.has(c.card);
      if (fl) tag(x, X0, 865, c.card === D.BAD_CARD ? 'FLAGGED FOR INVESTIGATION' : 'Checked: nothing wrong', c.card === D.BAD_CARD ? '#a4262c' : '#2a3038', '#fff', 'left');
      else if (!G.found.expenses) button(x, ui, X0, 820, w - X0 - 40, 90, 'Flag this card for investigation', 'flag', () => flagCard(c.card), { bg: '#5b1e1e', hover: '#8a2b2b', fg: '#fff', hoverFg: '#fff', size: 28, weight: 700 });
    },
  });
  function flagCard(card) {
    if (G.found.expenses || S4.flagged.has(card)) return;
    S4.flagged.add(card);
    if (card === D.BAD_CARD) { sfx.good(); found('expenses'); return; }
    wrong(D.CARD_WHY[card]);
  }

  // ================================================================== shredder bin (put the letter back together)
  const letter = offscreen(A.LETTER_W, A.LETTER_H, A.drawLetter);
  const S5 = { order: [...D.SHRED_START], pick: -1 };
  const NS = S5.order.length, SW = A.LETTER_W / NS;
  const shredder = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#26292e'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Shredder bin', '#16181b', '#ffffff', 'by the printer · confidential waste');
      const done = !!G.found.letter, k = 0.82, sw = SW * k, sh = A.LETTER_H * k, gap = done ? 0 : 14;
      const x0 = (w - (NS * sw + (NS - 1) * gap)) / 2, y0 = 170;
      wrap(x, done ? 'The letter is back together.' : 'Someone shredded a letter tonight, but the bin hasn\'t been emptied yet. Put the strips back in order: click a strip, then click another strip to swap them.', w / 2, 104, w - 200, 26, 34, '#e6e8eb', 500, UI, 'center');
      S5.order.forEach((src, i) => {
        const sx = x0 + i * (sw + gap), lift = S5.pick === i ? -18 : 0;
        const hv = !done && ui.region(sx, y0, sw, sh, 's' + i, () => pickStrip(i));
        x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(sx + 5, y0 + 7 + lift, sw, sh);
        x.drawImage(letter, src * SW, 0, SW, A.LETTER_H, sx, y0 + lift, sw, sh);
        if (S5.pick === i) { x.strokeStyle = '#ffb020'; x.lineWidth = 6; x.strokeRect(sx - 3, y0 + lift - 3, sw + 6, sh + 6); }
        else if (hv) { x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 3; x.strokeRect(sx - 2, y0 - 2, sw + 4, sh + 4); }
      });
      if (!done) T(x, S5.pick >= 0 ? 'Now click the strip to swap it with' : 'Click a strip to pick it up', w / 2, h - 50, 26, '#ffb020', 600, 'center');
    },
  });
  function pickStrip(i) {
    if (G.found.letter) return;
    if (S5.pick < 0) { S5.pick = i; sfx.click(); return; }
    if (S5.pick !== i) { const o = S5.order; [o[S5.pick], o[i]] = [o[i], o[S5.pick]]; sfx.key(); }
    S5.pick = -1;
    if (S5.order.every((v, k) => v === k)) { sfx.good(); found('letter'); }
  }

  // ================================================================== look-only views
  const view = (title, sub, c, maxW = 1520, maxH = 900, extra) => ({
    draw(x, ui, w, h) {
      x.fillStyle = '#15181d'; x.fillRect(0, 0, w, h);
      titleBar(x, w, title, '#1f2328', '#ffffff', sub);
      const k = Math.min(maxW / c.width, maxH / c.height), dw = c.width * k, dh = c.height * k;
      x.drawImage(c, extra ? 60 : (w - dw) / 2, 72 + (h - 72 - dh) / 2, dw, dh);
      if (extra) extra(x, ui, w, h);
    },
  });
  const register = view('Corporate card register', 'clipboard by the door', offscreen(1000, 1300, A.drawRegister), 700, 900, (x, ui, w) => {
    rr(x, 820, 200, 720, 300, 14, '#20252c');
    wrap(x, 'Every company card is issued to one named person, so every claim on a card can be traced back to the cardholder.', 860, 260, 640, 30, 42, '#e8ecf0');
    void ui; void w;
  });
  const printer = view('Printer', 'a report left in the output tray', offscreen(1000, 920, A.drawAccess), 1520, 900);
  const triangle = view('Poster', 'above Raj\'s desk', offscreen(600, 850, A.drawPosterTriangle), 640, 900, (x) => {
    rr(x, 780, 200, 760, 520, 14, '#20252c');
    wrap(x, 'Criminologist Donald Cressey found that people who commit workplace fraud usually have all three:\n\nPressure (a money problem they can\'t share), opportunity (a weak control they can exploit) and rationalisation (a story that makes it feel OK).\n\nAuditors can\'t remove pressure, but good controls remove the opportunity.', 820, 260, 680, 28, 40, '#e8ecf0');
  });

  // ================================================================== desk phone: voicemail and hints
  const HINTS = [
    ['payroll', 'The payroll', ['Is everyone on the payroll a real person who works here? The notice board on the left lists everyone in the building.', 'Compare the payroll with the fire warden roll. Two names are missing. Read the HR news: one of them has a good reason.']],
    ['payments', 'Supplier payments', ['Every payment should match a purchase order and a goods received note. They\'re in Claire\'s in-tray, and the rules are on the notice board.', 'Check each PO number in the in-tray: same supplier and amount? Check the approved supplier list too. Gas paid by direct debit needs no PO.']],
    ['expenses', 'Expense cards', ['The big screen behind you analyses each company card. Read the Benford\'s law box, then compare each card\'s bars with the amber dots.', 'One card has far too many amounts starting with 4, all just under the £500 limit, with no receipts. The clipboard by the door says whose it is.']],
    ['letter', 'Anything thrown away?', ['Check the shredder bin by the printer. Someone has been tidying up.', 'Click a strip, then another to swap them. Line up the coloured band across the top, then the words cut between strips.']],
    ['money', 'Follow the money', ['Where did the ghost employee\'s pay and the fake supplier\'s money end up? Compare the "Paid into" columns.', 'Both went into account ••••8442. The shredded letter says who opened that account.']],
    ['report', 'The final report', ['Add up the money in your evidence log with the laptop\'s calculator.', 'For the control that failed, read the system access review on the printer behind you. Who can do everything?']],
  ];
  globalThis.__REMOTE_HINTS = HINTS;
  const VOICEMAIL = "Hi, it's Sarah Okafor from Calder and Webb. Sorry to leave you with this so late. A whistleblower at Hartley and Finch says money is going missing from the finance team, and the board signs off the accounts at nine tomorrow morning. Security locks the building at midnight, so you've got half an hour. Check the payroll, the supplier payments and the company expense cards. Then follow the money: where is it going, and who's behind it? Everything you find gets logged on the audit laptop. When you're sure, file the report: who did it, how much they took, and which control failed. Hints are on this phone if you need them. Good luck.";
  const S6 = { tab: 'voicemail', played: false };
  const phone = {
    draw(x, ui, w, h) {
      x.fillStyle = '#eef1f5'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Desk phone', '#1d2b55', '#ffffff', "on Raj's desk");
      [['voicemail', S6.played ? 'Voicemail' : 'Voicemail (1 new)'], ['hints', 'Hints']].forEach(([id, label], i) => {
        const on = S6.tab === id;
        button(x, ui, 40 + i * 340, 92, 320, 64, label, 'tab' + id, () => { S6.tab = id; sfx.click(); }, { bg: on ? '#1d2b55' : '#dfe5ee', hover: on ? '#1d2b55' : '#cfd8e6', fg: on ? '#fff' : '#1d2b55', hoverFg: on ? '#fff' : '#1d2b55', size: 26 });
      });
      if (S6.tab === 'voicemail') {
        rr(x, 40, 180, w - 80, 780, 14, '#ffffff', '#d0d6de', 2);
        T(x, 'Sarah Okafor, audit partner (mobile)  ·  23:24', 80, 230, 30, '#1d2b55', 700);
        button(x, ui, w - 360, 200, 280, 64, 'Play message', 'play', () => {
          S6.played = true; sfx.click();
          try { const u = new SpeechSynthesisUtterance(VOICEMAIL); u.lang = 'en-GB'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* no speech available */ }
        }, { bg: '#1e7a3a', hover: '#27a04c', fg: '#fff', hoverFg: '#fff', size: 26 });
        wrap(x, '"' + VOICEMAIL + '"', 80, 320, w - 200, 30, 44, '#2a2a2a');
      } else {
        HINTS.forEach(([id, name, hs], i) => {
          const cx = 40 + (i % 3) * 513, cy = 176 + Math.floor(i / 3) * 400, cw = 493, ch = 384;
          rr(x, cx, cy, cw, ch, 14, '#ffffff', '#d0d6de', 2);
          const done = G.found[id] || (id === 'money' && G.found.letter) || (id === 'report' && G.won);
          fitT(x, name, cx + 24, cy + 38, done ? cw - 170 : cw - 48, 30, '#1d2b55', 700);
          if (done) tag(x, cx + cw - 20, cy + 38, 'Done', '#dff6dd', '#107c10', 'right');
          let y = cy + 74;
          hs.forEach((txt, k) => {
            const key = id + k;
            if (G.hints.has(key)) { y += wrap(x, `${k + 1}. ${txt}`, cx + 24, y + 16, cw - 48, 22, 29, '#2a2a2a') * 29 + 14; }
            else if (k === 0 || G.hints.has(id + (k - 1))) {
              button(x, ui, cx + 24, y, 260, 56, k ? 'Hint 2 (−30 s)' : 'Show hint 1', 'h' + key, () => { G.hints.add(key); sfx.click(); if (k) G.penalty(30); }, { bg: '#e8eef7', hover: '#d0dcf0', fg: '#1d2b55', size: 24 });
              y += 70;
            }
          });
        });
        T(x, `Hints used: ${G.hints.size}. The first hint for each is free; the second costs 30 seconds.`, w - 40, h - 26, 22, '#5b6470', 500, 'right');
      }
    },
  };

  // ================================================================== audit laptop: evidence log, calculator, report
  const S7 = { tab: 'log', calc: '0', acc: null, op: null, fresh: true, who: null, total: '', ctrl: null, msg: null };
  const calcPress = (k) => {
    sfx.key();
    const cur = parseFloat(S7.calc);
    const apply = () => { if (S7.op === null || S7.acc === null) return cur; const a = S7.acc; return S7.op === '+' ? a + cur : S7.op === '−' ? a - cur : S7.op === '×' ? a * cur : cur === 0 ? NaN : a / cur; };
    const show = (v) => { S7.calc = Number.isFinite(v) ? String(Math.round(v * 100) / 100) : 'Error'; };
    if (/^[0-9]$/.test(k)) { S7.calc = S7.fresh || S7.calc === '0' || S7.calc === 'Error' ? k : (S7.calc.length < 12 ? S7.calc + k : S7.calc); S7.fresh = false; }
    else if (k === '.') { if (S7.fresh) { S7.calc = '0.'; S7.fresh = false; } else if (!S7.calc.includes('.')) S7.calc += '.'; }
    else if (k === 'C') { S7.calc = '0'; S7.acc = null; S7.op = null; S7.fresh = true; }
    else if (k === '=') { if (S7.op) { show(apply()); S7.acc = null; S7.op = null; S7.fresh = true; } }
    else { if (S7.op && !S7.fresh) show(apply()); S7.acc = parseFloat(S7.calc); S7.op = k; S7.fresh = true; }
  };
  const totalPress = (k) => { sfx.key(); if (k === 'Del') S7.total = S7.total.slice(0, -1); else if (k === 'Clear') S7.total = ''; else if (S7.total.length < 7) S7.total = (S7.total + k).replace(/^0+/, ''); S7.msg = null; };
  function submit() {
    if (G.over) return;
    if (!S7.who || !S7.total || S7.ctrl === null) { S7.msg = ['Answer all three questions first.', '#8a5a00']; sfx.error(); return; }
    const right = (S7.who === D.CULPRIT) + (+S7.total === D.TOTAL) + (S7.ctrl === D.CONTROL_OK);
    if (right === 3) { S7.msg = ['Report accepted!', '#1e7a3a']; sfx.good(); setTimeout(() => G.win(), 900); return; }
    G.reports++; sfx.error(); G.penalty(90);
    S7.msg = [`Sent back by the audit partner: ${right} of 3 answers ${right === 1 ? 'is' : 'are'} right. (−90 seconds)`, '#a4262c'];
  }
  const laptop = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#f3f4f6'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Audit laptop', '#7a1f2b', '#ffffff', 'Calder & Webb LLP · Hartley & Finch year-end audit');
      const nFound = ORDER.filter((k) => G.found[k]).length;
      [['log', `Evidence log (${nFound}/4)`], ['calc', 'Calculator'], ['report', 'Final report']].forEach(([id, label], i) => {
        const on = S7.tab === id;
        button(x, ui, 40 + i * 340, 92, 320, 64, label, 'tab' + id, () => { S7.tab = id; sfx.click(); }, { bg: on ? '#7a1f2b' : '#e4dfe0', hover: on ? '#7a1f2b' : '#d6cdcf', fg: on ? '#fff' : '#7a1f2b', hoverFg: on ? '#fff' : '#7a1f2b', size: 26 });
      });
      if (S7.tab === 'log') {
        ORDER.forEach((k, i) => {
          const f = FIND[k], got = G.found[k], cx = 40 + (i % 2) * 780, cy = 180 + Math.floor(i / 2) * 400, cw = 740, ch = 380;
          rr(x, cx, cy, cw, ch, 14, got ? '#ffffff' : '#e9eaed', got ? '#1e7a3a' : '#cfd2d8', got ? 4 : 2);
          fitT(x, got ? f.title : `Evidence ${i + 1}`, cx + 28, cy + 44, cw - 260, 34, got ? '#1b1b1b' : '#8a8f98', 700);
          tag(x, cx + cw - 24, cy + 44, got ? 'FOUND' : 'Not found yet', got ? '#1e7a3a' : '#cfd2d8', got ? '#fff' : '#5b6470', 'right');
          if (got) {
            wrap(x, f.text, cx + 28, cy + 104, cw - 56, 25, 34, '#2a2a2a');
            if (f.amount) { T(x, 'Money lost', cx + 28, cy + ch - 46, 24, '#7a1f2b', 600); T(x, D.gbp(f.amount, false), cx + cw - 28, cy + ch - 46, 40, '#7a1f2b', 800, 'right', MONO); }
          } else wrap(x, ['Check the payroll on Raj\'s PC.', 'Check the supplier payments on Claire\'s PC.', 'Check the expenses screen behind you.', 'Has anything been thrown away?'][i], cx + 28, cy + 110, cw - 56, 25, 34, '#8a8f98');
        });
      } else if (S7.tab === 'calc') {
        rr(x, 420, 180, 760, 120, 12, '#1b1f24');
        fitT(x, S7.calc, 1150, 244, 700, 72, '#9dffb0', 600, 'right', MONO);
        if (S7.op) T(x, `${S7.acc} ${S7.op}`, 450, 206, 24, '#6f8a7a', 400, 'left', MONO);
        const keys = [['7', '8', '9', '÷'], ['4', '5', '6', '×'], ['1', '2', '3', '−'], ['C', '0', '.', '+']];
        keys.forEach((row, r) => row.forEach((k, c) => button(x, ui, 420 + c * 194, 320 + r * 118, 178, 104, k, 'c' + r + c, () => calcPress(k), /[0-9.]/.test(k) ? { bg: '#ffffff', hover: '#e8eaee', size: 44, weight: 700, border: '#cfd2d8', lw: 2 } : k === 'C' ? { bg: '#f3d6d9', hover: '#ecbcc1', fg: '#7a1f2b', size: 40, weight: 700 } : { bg: '#e4dfe0', hover: '#d6cdcf', fg: '#7a1f2b', size: 44, weight: 700 })));
        button(x, ui, 420, 794, 566, 104, '=', 'ceq', () => calcPress('='), { bg: '#7a1f2b', hover: '#9a2a38', fg: '#fff', hoverFg: '#fff', size: 48, weight: 700 });
        button(x, ui, 1002, 794, 178, 104, 'Use in report', 'cuse', () => { const v = Math.round(parseFloat(S7.calc)); if (v > 0) { S7.total = String(v).slice(0, 7); S7.tab = 'report'; sfx.click(); } }, { bg: '#1d2b55', hover: '#2c3f7a', fg: '#fff', hoverFg: '#fff', size: 24, weight: 700 });
      } else {
        T(x, '1. Who is behind the fraud?', 40, 200, 30, '#7a1f2b', 700);
        D.SUSPECTS.forEach((s, i) => { const on = S7.who === s; button(x, ui, 40 + (i % 3) * 245, 232 + Math.floor(i / 3) * 84, 230, 70, s, 'who' + i, () => { S7.who = s; S7.msg = null; sfx.click(); }, on ? { bg: '#7a1f2b', hover: '#7a1f2b', fg: '#fff', hoverFg: '#fff', size: 26 } : { bg: '#ffffff', hover: '#f0e6e8', border: '#cfd2d8', lw: 2, size: 26 }); });
        T(x, '2. How much money was lost in total?', 40, 438, 30, '#7a1f2b', 700);
        rr(x, 40, 470, 715, 84, 10, '#ffffff', '#cfd2d8', 2);
        T(x, S7.total ? '£' + Number(S7.total).toLocaleString('en-GB') : '£ —', 70, 513, 46, S7.total ? '#1b1b1b' : '#9aa0a8', 700, 'left', MONO);
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Del', 'Clear'].forEach((k, i) => button(x, ui, 40 + (i % 6) * 120, 572 + Math.floor(i / 6) * 84, 110, 72, k, 't' + k, () => totalPress(k), { bg: '#ffffff', hover: '#e8eaee', border: '#cfd2d8', lw: 2, size: k.length > 1 ? 24 : 34, weight: 700 }));
        T(x, '3. Which control failure made the fraud possible?', 820, 200, 30, '#7a1f2b', 700);
        D.CONTROLS.forEach((c, i) => { const on = S7.ctrl === i; button(x, ui, 820, 232 + i * 124, 740, 110, c, 'ctl' + i, () => { S7.ctrl = i; S7.msg = null; sfx.click(); }, on ? { bg: '#7a1f2b', hover: '#7a1f2b', fg: '#fff', hoverFg: '#fff', size: 26, wrap: true } : { bg: '#ffffff', hover: '#f0e6e8', border: '#cfd2d8', lw: 2, size: 26, wrap: true }); });
        button(x, ui, 820, 760, 740, 100, 'Send the report to the audit partner', 'submit', submit, { bg: '#1e7a3a', hover: '#27a04c', fg: '#fff', hoverFg: '#fff', size: 30, weight: 800 });
        if (S7.msg) { rr(x, 40, 880, w - 80, 90, 12, S7.msg[1]); fitT(x, S7.msg[0], w / 2, 926, w - 140, 30, '#fff', 700, 'center'); }
        else T(x, 'A wrong report costs 90 seconds.', 820 + 370, 890, 24, '#6b6f78', 500, 'center');
      }
    },
  };

  // ================================================================== intro / win / lose / facilitator menu
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#100c0d'; x.fillRect(0, 0, w, h);
      drawLogo(x, 40, 26, 200);
      x.fillStyle = '#7a1f2b'; x.fillRect(0, 0, w, 12);
      T(x, 'THE AUDIT', w / 2, 110, 110, '#f2d6a0', 800, 'center');
      T(x, `${D.COMPANY}  ·  finance office  ·  23:30`, w / 2, 195, 30, '#a99a90', 400, 'center');
      wrap(x, 'You are the external audit team. A whistleblower says money is going missing from the finance department, and the board signs off the accounts at 9 tomorrow morning. Security locks the building at midnight.', w / 2, 270, 1300, 31, 44, '#ece4dc', 400, UI, 'center');
      rr(x, 160, 440, 1280, 290, 14, '#1c1517');
      wrap(x, 'Click anything that looks useful.\nStart with the voicemail on the desk phone at Raj\'s desk, to your right. The same phone has hints.\nEverything you find is logged on the audit laptop (front right). Then file your report: who did it, how much they took, and which control failed.', w / 2, 495, 1180, 28, 46, '#d6ccc4', 400, UI, 'center');
      button(x, ui, w / 2 - 210, 780, 420, 110, `START  (${fmt(G.total)})`, 'start', () => { sfx.unlock(); sfx.good(); G.start(); }, { bg: '#1e7a3a', hover: '#27a04c', fg: '#ffffff', hoverFg: '#ffffff', size: 46, weight: 800, r: 16 });
      T(x, 'Facilitator menu: click the wall clock above Claire\'s desk', w - 40, h - 54, 22, '#8a7f78', 400, 'right');
    },
  };
  const again = (x, ui, w, h, col) => button(x, ui, w / 2 - 180, h - 120, 360, 90, 'Play again', 'again', () => host.restart(), { bg: col, hover: '#ffffff', fg: '#000', size: 34, weight: 800, r: 14 });
  const win = {
    draw(x, ui, w, h) {
      x.fillStyle = '#07140b'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#2bd95a'; x.fillRect(0, 0, w, 12);
      T(x, 'FRAUD UNCOVERED', w / 2, 105, 88, '#4dff7f', 800, 'center');
      fitT(x, `Jo Barker's £45,000 scheme exposed, with ${fmt(G.left)} to spare`, w / 2, 185, 1400, 36, '#d6ffe0', 500, 'center');
      [['Time taken', fmt(G.elapsed)], ['Hints used', String(G.hints.size)], ['Penalties', G.penalties ? `${Math.round(G.penalties)}s` : 'none'], ['Reports sent back', String(G.reports)]].forEach(([k, v], i) => {
        const cx = 230 + i * 380;
        rr(x, cx - 170, 240, 340, 140, 14, '#0f2416');
        fitT(x, k, cx, 282, 300, 26, '#8fd6a2', 500, 'center'); T(x, v, cx, 340, 44, '#ffffff', 700, 'center');
      });
      T(x, 'What you practised', 120, 440, 34, '#4dff7f', 700);
      let by = 492;
      ['Payroll controls: check the payroll against real people (HR files, the fire roll) to catch ghost employees.',
        'Three-way match: only pay an invoice that matches a purchase order and a goods received note, from an approved supplier.',
        'Benford\'s law: made-up numbers rarely follow the natural first-digit pattern. Watch for claims just under approval limits.',
        'Follow the money: one bank account behind different payees is a major red flag.',
        'Segregation of duties: no one person should be able to set up suppliers, change the payroll and approve payments.']
        .forEach((t) => { by += wrap(x, '•  ' + t, 120, by, 1360, 26, 34, '#e8f5ec') * 34 + 10; });
      again(x, ui, w, h, '#4dff7f');
    },
  };
  const lose = {
    draw(x, ui, w, h) {
      x.fillStyle = '#140707'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c3262c'; x.fillRect(0, 0, w, 12);
      T(x, 'BUILDING LOCKED', w / 2, 130, 110, '#ff4040', 800, 'center');
      fitT(x, 'Security locked up before your report was filed. By morning, the shredder bin had been emptied.', w / 2, 240, 1440, 34, '#ffd6d6', 500, 'center');
      ORDER.forEach((k, i) => {
        const cx = 230 + i * 380, v = G.found[k];
        rr(x, cx - 170, 310, 340, 120, 14, v ? '#0f2416' : '#2a0f0f');
        fitT(x, FIND[k].title, cx, 350, 300, 28, '#ffffff', 600, 'center');
        T(x, v ? 'Found' : 'Not found', cx, 395, 26, v ? '#4dff7f' : '#ff8080', 700, 'center');
      });
      wrap(x, 'Real fraud investigations are slow and careful, but evidence disappears fast. Have another go!', w / 2, 520, 1200, 32, 44, '#e8d0d0', 400, UI, 'center');
      again(x, ui, w, h, '#ff8080');
    },
  };
  const S8 = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#101418'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Facilitator menu', '#1f2328', '#ffc040', 'for the person running the session');
      T(x, `Time left ${fmt(G.left)}${host.isPaused() ? '  (PAUSED)' : ''}`, 60, 130, 36, '#ffffff', 700);
      const B = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 360, 180 + Math.floor(i / 2) * 120, 340, 96, label, id, fn, darkBtn({ size: 26, ...st }));
      B(0, host.isPaused() ? 'Resume timer' : 'Pause timer', 'pause', () => host.togglePause());
      B(1, 'Add 5 minutes', 'add', () => { G.left += 300; sfx.click(); });
      B(2, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      B(3, S8.confirm === 'restart' ? 'Click again to restart' : 'Restart game', 'restart', () => { if (S8.confirm === 'restart') host.restart(); else S8.confirm = 'restart'; }, S8.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      B(4, S8.answers ? 'Hide answers' : S8.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (S8.answers) S8.answers = false; else if (S8.confirm === 'ans') { S8.answers = true; S8.confirm = null; } else S8.confirm = 'ans'; });
      rr(x, 800, 100, 760, 860, 14, '#161b21');
      if (S8.answers) {
        const ans = [['Payroll (Raj\'s PC)', 'Query Daniel Marsh: £14,800. Helen Price is genuine (maternity leave).'], ['Payments (Claire\'s PC)', 'Flag the 3 Apex invoices: £23,850. Northern Gas is fine (direct debit).'], ['Expenses (screen behind)', 'Flag card ••••0917 (Jo Barker): £6,350. Tom\'s £2,400 is genuine.'], ['Shredder', 'Swap strips until the colour band runs teal → blue → purple.'], ['Final report', 'Jo Barker · £45,000 · "One person could set up suppliers, change the payroll and approve payments"']];
        let y = 150;
        ans.forEach(([k, v]) => { T(x, k, 830, y, 28, '#ffc040', 700); y += 40; y += wrap(x, v, 830, y, 700, 24, 32, '#e8ecf0') * 32 + 30; });
      } else {
        let y = 150;
        T(x, 'Progress', 830, y, 30, '#ffc040', 700); y += 60;
        ORDER.forEach((k) => { T(x, `${FIND[k].title}: ${G.found[k] ? 'found' : '—'}`, 830, y, 28, G.found[k] ? '#8fd6a2' : '#c9d2db'); y += 50; });
        T(x, `Hints used: ${G.hints.size}`, 830, y + 10, 28, '#c9d2db'); T(x, `Reports sent back: ${G.reports}`, 830, y + 60, 28, '#c9d2db');
      }
    },
    onClose() { S8.confirm = null; },
  };
  return { payroll, ap, tray, notice, dashboard, shredder, register, printer, triangle, phone, laptop, intro, win, lose, menu, say, S5, S7 };
}
void HAND;
