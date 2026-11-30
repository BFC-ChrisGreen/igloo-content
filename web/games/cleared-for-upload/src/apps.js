// Cleared for Upload: the puzzle screens. Each app draws onto a 1600 x 1000 canvas and
// registers clickable regions. Everything works with the mouse alone.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import * as A from './art.js';
import * as D from './data.js';
import { drawLogo } from './logo.js';

const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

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
    const sz = style.size || 28, n = wrap(x, label, 0, 0, W - 40, sz, sz * 1.3, null, style.weight || 600);
    wrap(x, label, X + 22, Y + H / 2 - (n - 1) * sz * 0.65 + 2, W - 40, sz, sz * 1.3, h ? (style.hoverFg || style.fg || '#111') : (style.fg || '#111'), style.weight || 600);
  } else fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, style.size || 32, h ? (style.hoverFg || style.fg || '#111') : (style.fg || '#111'), style.weight || 600, 'center');
  return h;
}
const darkBtn = (extra = {}) => ({ bg: '#2d3640', hover: '#3f4b58', fg: '#ffffff', hoverFg: '#ffffff', size: 28, ...extra });
const pick = (on, col) => (on ? { bg: col, hover: col, fg: '#fff', hoverFg: '#fff' } : { bg: '#ffffff', hover: '#eef1f5', border: '#cfd5dc', lw: 2, fg: '#1b1b1b', hoverFg: '#1b1b1b' });
function offscreen(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tag(x, X, Y, text, bg, fg, align = 'left') {
  x.font = `700 22px ${UI}`; const tw = x.measureText(text).width + 28, L = align === 'right' ? X - tw : X;
  rr(x, L, Y - 18, tw, 36, 18, bg); T(x, text, L + tw / 2, Y + 1, 22, fg, 700, 'center');
}

export const CHECKS = {
  reqs: { title: 'Requirements sorted', where: 'Raj\'s computer, on your right', text: 'Every requirement in the update is sorted into safety, security or usability, so each gets the right kind of checking.' },
  levels: { title: 'Criticality agreed', where: 'The big screen behind you', text: 'Each possible failure has a level from A to E. A failure in how the autopilot lets go would be catastrophic: level A.' },
  version: { title: 'Correct build chosen', where: 'Claire\'s computer, on your left', text: `display_v4.2.bin matches the approved change request ${D.CHANGE.id} and its checksum, ${D.APPROVED_SUM}.` },
  trace: { title: 'Traceability gap closed', where: 'The board on the left wall', text: 'REQ-04 (the autopilot letting go) had no test. A test has now been run and passed, so every requirement is covered.' },
  email: { title: 'Pressure resisted', where: 'The inbox on this laptop', text: 'You refused to load an unapproved fix from a USB stick and reported the request. Nobody can sign away the process.' },
  whys: { title: 'Lessons learned', where: 'The printer behind you', text: 'Last year\'s delay came from a missing configuration control step. Tonight you checked the checksum, which is the fix.' },
};
export const ORDER = ['reqs', 'levels', 'version', 'trace', 'email', 'whys'];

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
  const say = (text, col, secs = 8) => { toast = { text, col, until: performance.now() + secs * 1000 }; };
  const drawToast = (x, w, h) => {
    if (!toast || performance.now() > toast.until || !toast.text) return;
    const n = wrap(x, toast.text, 0, 0, w - 160, 27, 35, null, 600), bh = n * 35 + 40, y = h - 22 - bh;
    rr(x, 40, y, w - 80, bh, 14, toast.col);
    wrap(x, toast.text, w / 2, y + bh / 2 - (n - 1) * 35 / 2 + 1, w - 160, 27, 35, '#ffffff', 600, UI, 'center');
  };
  const withToast = (app) => { const d = app.draw; app.draw = (x, ui, w, h) => { d(x, ui, w, h); drawToast(x, w, h); }; app.live = true; return app; };
  const wrong = (msg, secs = 30) => { sfx.error(); G.penalty(secs); say(`${msg}  (−${secs} seconds)`, '#a4262c', 10); };
  const done = (k) => { G.find(k); sfx.good(); say(`Release check complete: ${CHECKS[k].title}. It has been ticked off on the release laptop.`, '#1e7a3a', 8); };

  // ================================================================== 1. requirements (Raj's PC)
  const S1 = { ans: {} };
  const reqs = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      titleBar(x, w, `Requirements · ${D.UPDATE}`, '#0b5c6b', '#ffffff', "Raj Mehta's PC");
      x.fillStyle = '#e7f4f6'; x.fillRect(0, 72, w, 84);
      wrap(x, 'Sort each requirement: is it about safety, security or usability (how people use the system)? A wrong answer costs 30 seconds.', 40, 100, w - 80, 25, 32, '#0b3a44', 500);
      D.REQS.forEach(([id, text, kind], i) => {
        const y = 170 + i * 102, got = S1.ans[id] !== undefined;
        x.fillStyle = i % 2 ? '#ffffff' : '#f5f8f9'; x.fillRect(30, y, w - 60, 98);
        T(x, id, 50, y + 49, 24, '#0b5c6b', 700, 'left', MONO);
        const n = wrap(x, text, 0, 0, 800, 24, 31, null, 500);
        wrap(x, text, 190, y + 49 - (n - 1) * 15.5, 800, 24, 31, '#1b1b1b', 500);
        if (got) tag(x, w - 50, y + 49, D.KINDS[kind].toUpperCase(), D.KIND_COL[kind], '#fff', 'right');
        else D.KINDS.forEach((k, j) => button(x, ui, 1030 + j * 180, y + 22, 168, 54, k, `r${i}${j}`, () => sortReq(id, kind, j), { bg: '#ffffff', border: D.KIND_COL[j], fg: D.KIND_COL[j], hover: D.KIND_COL[j], hoverFg: '#ffffff', size: 24, lw: 2 }));
      });
    },
  });
  function sortReq(id, kind, j) {
    if (G.found.reqs || S1.ans[id] !== undefined) return;
    const r = D.REQS.find((q) => q[0] === id);
    if (j !== kind) { wrong(`Not quite. ${r[3]}`); return; }
    S1.ans[id] = kind; sfx.key();
    if (D.REQS.every((q) => S1.ans[q[0]] !== undefined)) done('reqs');
  }

  // ================================================================== 2. how bad could it be? (wall screen behind)
  const S2 = { pick: {}, ok: false };
  const LCOL = ['#c3262c', '#e0632a', '#c99000', '#4f9a3a', '#5b6b78'];
  const hazard = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#0f1620'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Hazard assessment · what if the software fails?', '#16202c', '#ffffff', 'safety team screen');
      wrap(x, 'Give each failure a level from A (worst) to E. The poster above Raj\'s desk explains the levels.', 40, 106, 980, 25, 32, '#d6e4ea', 500);
      D.FAILS.forEach(([f], i) => {
        const y = 170 + i * 130;
        rr(x, 40, y, 1000, 112, 12, '#16202c', '#2c3b4b', 2);
        const n = wrap(x, f, 0, 0, 560, 26, 33, null, 600);
        wrap(x, f, 66, y + 56 - (n - 1) * 16.5, 560, 26, 33, '#ffffff', 600);
        D.LEVELS.forEach(([L], j) => {
          const on = S2.pick[i] === j;
          button(x, ui, 650 + j * 76, y + 22, 66, 68, L, `h${i}${j}`, () => { if (S2.ok) return; S2.pick[i] = j; sfx.click(); }, on ? { bg: LCOL[j], hover: LCOL[j], fg: '#fff', hoverFg: '#fff', size: 34, weight: 800 } : { bg: '#223041', hover: '#2f4157', fg: '#cfe0ea', hoverFg: '#fff', size: 32, weight: 700 });
        });
      });
      // the key
      rr(x, 1070, 100, 490, 650, 14, '#16202c', '#2c3b4b', 2);
      T(x, 'The levels', 1100, 140, 28, '#ffb020', 700);
      D.LEVELS.forEach(([L, name, what], j) => {
        const y = 190 + j * 110;
        rr(x, 1100, y, 64, 84, 8, LCOL[j]); T(x, L, 1132, y + 44, 40, '#fff', 800, 'center');
        fitT(x, name, 1180, y + 22, 360, 26, '#ffffff', 700);
        wrap(x, what, 1180, y + 52, 360, 21, 26, '#9fb4c0');
      });
      if (S2.ok) tag(x, 1070, 800, 'LEVELS AGREED', '#1e7a3a', '#fff');
      else {
        const all = D.FAILS.every((_, i) => S2.pick[i] !== undefined);
        button(x, ui, 1070, 775, 490, 96, all ? 'Check the levels' : 'Give every failure a level', 'check', checkLevels, all ? { bg: '#1e7a3a', hover: '#27a04c', fg: '#fff', hoverFg: '#fff', size: 30, weight: 800 } : { bg: '#223041', hover: '#223041', fg: '#6f8594', hoverFg: '#6f8594', size: 26 });
      }
    },
  });
  function checkLevels() {
    if (S2.ok || !D.FAILS.every((_, i) => S2.pick[i] !== undefined)) return;
    const right = D.FAILS.filter(([, c], i) => S2.pick[i] === c).length;
    if (right === D.FAILS.length) { S2.ok = true; done('levels'); return; }
    wrong(`${right} of ${D.FAILS.length} are right. Ask: could this failure hurt someone, or just annoy them?`, 60);
  }

  // ================================================================== 3. which build? (Claire's PC)
  const S3 = { tried: new Set() };
  const builds = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Software builds · display update', '#4b3a8f', '#ffffff', "Claire Dunn's PC");
      x.fillStyle = '#efecf8'; x.fillRect(0, 72, w, 84);
      wrap(x, 'Choose the build to load tonight. It must be the one on the approved change request in Claire\'s in-tray, and its checksum must match exactly. A wrong choice costs 1 minute.', 40, 100, w - 80, 24, 31, '#2b2255', 500);
      const cols = [50, 590, 820];
      ['File', 'Date', 'Checksum'].forEach((t, i) => T(x, t, cols[i], 190, 22, '#5b5870', 700));
      x.fillStyle = '#d8d4e6'; x.fillRect(30, 208, w - 60, 2);
      D.BUILDS.forEach((b, i) => {
        const y = 222 + i * 170, chosen = G.found.version && b.ok, tried = S3.tried.has(i);
        x.fillStyle = chosen ? '#e6f4ea' : tried ? '#fbeaea' : i % 2 ? '#ffffff' : '#f7f6fb'; x.fillRect(30, y, w - 60, 162);
        fitT(x, b.file, cols[0], y + 46, 520, 30, '#1b1b1b', 700, 'left', MONO);
        fitT(x, `Built by: ${b.by}`, cols[0], y + 94, 520, 23, '#555', 500);
        wrap(x, b.note, cols[0], y + 128, 700, 22, 28, '#6b6880', 500);
        T(x, b.date, cols[1], y + 46, 24, '#333');
        T(x, b.sum, cols[2], y + 46, 40, '#1b1b1b', 700, 'left', MONO);
        if (chosen) tag(x, w - 50, y + 46, 'CHOSEN FOR RELEASE', '#1e7a3a', '#fff', 'right');
        else if (tried) tag(x, w - 50, y + 46, 'NOT APPROVED', '#a4262c', '#fff', 'right');
        else if (!G.found.version) button(x, ui, w - 330, y + 18, 280, 60, 'Choose this build', 'b' + i, () => chooseBuild(i), { bg: '#ffffff', border: '#4b3a8f', fg: '#4b3a8f', hover: '#4b3a8f', hoverFg: '#ffffff', size: 24, lw: 2 });
      });
    },
  });
  function chooseBuild(i) {
    if (G.found.version || S3.tried.has(i)) return;
    const b = D.BUILDS[i];
    if (!b.ok) { S3.tried.add(i); wrong(b.why, 60); return; }
    done('version');
  }

  // ================================================================== in-tray: change requests
  const tray = {
    draw(x, ui, w, h) {
      x.fillStyle = '#3a3f46'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'In-tray: change requests', '#23272d', '#ffffff', "on Claire's desk");
      const form = (X, status, col, rows, stamp) => {
        rr(x, X + 8, 100, 720, 860, 8, 'rgba(0,0,0,0.3)');
        rr(x, X, 92, 720, 860, 8, '#fbfbf7');
        x.fillStyle = '#4b3a8f'; x.fillRect(X, 92, 720, 70);
        fitT(x, 'CHANGE REQUEST', X + 30, 128, 400, 32, '#fff', 800);
        let y = 210;
        for (const [k, v] of rows) {
          fitT(x, k, X + 30, y, 660, 21, '#777', 700); y += 32;
          y += wrap(x, v, X + 30, y, 660, 28, 36, '#1b1b1b', 600, k === 'Approved build' || k === 'Checksum' ? MONO : UI) * 36 + 18;
        }
        x.save(); x.translate(X + 500, 820); x.rotate(-0.12);
        rr(x, -170, -50, 340, 100, 10, null, col, 8);
        fitT(x, stamp, 0, 2, 300, 50, col, 900, 'center');
        x.restore();
        void status;
      };
      form(40, 'ok', '#1e7a3a', [['Number', D.CHANGE.id], ['Change', D.CHANGE.title], ['Requirement', `${D.CHANGE.reqs} (the autopilot lets go)`], ['Approved build', D.CHANGE.build], ['Checksum', D.CHANGE.sum], ['Approved by', D.CHANGE.by]], 'APPROVED');
      form(840, 'no', '#a4262c', [['Number', 'CR-121'], ['Change', 'Quick fix to the display font'], ['Raised by', 'Dan Fletcher, 26 Nov 2026, 23:40'], ['Build', 'display_v4.2-final-FINAL.bin'], ['Change Board decision', 'Rejected: raised after the release freeze, with no review and no testing.']], 'REJECTED');
    },
  };

  // ================================================================== 4. traceability board (notice board)
  const BW = 1520, BH = 860;
  let board = null, boardFixed = null, geo = null;
  const boardCanvas = () => {
    if (!board) { board = offscreen(BW, BH, (x, w, h) => { geo = A.drawTraceBoard(x, w, h); }); boardFixed = offscreen(BW, BH, (x, w, h) => A.drawTraceBoard(x, w, h, { fixed: true })); }
    return G.found.trace ? boardFixed : board;
  };
  const trace = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#4a3420'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Traceability board', '#2e2014', '#ffffff', 'left wall, beside Claire\'s desk');
      const c = boardCanvas(), X0 = 40, Y0 = 84;
      x.drawImage(c, X0, Y0, BW, BH);
      if (!G.found.trace) {
        const { colX, top, gap, cw, ch, s } = geo;
        D.TRACE.forEach(([id], i) => {
          const rx = X0 + (colX[0] - cw / 2) * s, ry = Y0 + (top + i * gap) * s;
          const hv = ui.region(rx, ry, cw * s, ch * s, 'tr' + i, () => clickTrace(id));
          if (hv) { x.strokeStyle = '#ffb020'; x.lineWidth = 6; x.strokeRect(rx - 3, ry - 3, cw * s + 6, ch * s + 6); }
        });
      }
      rr(x, 40, h - 64, w - 80, 54, 10, 'rgba(20,14,8,0.85)');
      fitT(x, G.found.trace ? 'Every requirement now links to a design and a passed test.' : 'Every requirement must link to a design AND a test. Click the requirement that was never tested.', w / 2, h - 36, w - 140, 26, '#ffe9c0', 600, 'center');
    },
  });
  function clickTrace(id) {
    if (G.found.trace) return;
    if (id === D.UNTESTED) { done('trace'); return; }
    wrong(`${id} has a string to a design and on to a test, so it was tested.`);
  }

  // ================================================================== 6. 5 Whys (printer)
  const S6 = { order: [...D.WHYS_START], pick: -1 };
  const whys = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#26292e'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Printer: incident report IR-2025-07', '#16181b', '#ffffff', 'the 5 Whys cards came out in the wrong order');
      const ok = !!G.found.whys;
      wrap(x, ok ? 'The chain now leads from the problem down to its root cause.' : 'Put the cards in order so each "Why?" answers the card above it. Click a card, then click another to swap them. The problem stays at the top.', w / 2, 104, w - 220, 25, 32, '#e6e8eb', 500, UI, 'center');
      S6.order.forEach((src, i) => {
        const y = 170 + i * 112, sel = S6.pick === i, fixed = i === 0;
        const hv = !ok && !fixed && ui.region(120, y, w - 240, 100, 'w' + i, () => pickWhy(i));
        rr(x, 126, y + 6, w - 240, 100, 10, 'rgba(0,0,0,0.35)');
        rr(x, 120 + (sel ? 14 : 0), y, w - 240, 100, 10, fixed ? '#f6e3e3' : '#f6f3ea', sel ? '#ffb020' : hv ? '#ffffff' : null, sel ? 6 : 3);
        T(x, String(i + 1), 168 + (sel ? 14 : 0), y + 50, 34, fixed ? '#a4262c' : '#8a8070', 800, 'center');
        const txt = D.WHYS[src], n = wrap(x, txt, 0, 0, w - 400, 27, 34, null, 600);
        wrap(x, txt, 214 + (sel ? 14 : 0), y + 50 - (n - 1) * 17, w - 400, 27, 34, '#1b1b1b', 600);
      });
      if (ok) { rr(x, 120, 850, w - 240, 96, 12, '#1e5a2a'); wrap(x, D.WHYS_FIX, w / 2, 885, w - 300, 25, 32, '#ffffff', 600, UI, 'center'); }
    },
  });
  function pickWhy(i) {
    if (G.found.whys || i === 0) return;
    if (S6.pick < 0) { S6.pick = i; sfx.click(); return; }
    if (S6.pick !== i) { const o = S6.order; [o[S6.pick], o[i]] = [o[i], o[S6.pick]]; sfx.key(); }
    S6.pick = -1;
    if (S6.order.every((v, k) => v === k)) done('whys');
  }

  // ================================================================== look-only views
  const view = (title, sub, c, maxW, maxH, extra) => ({
    draw(x, ui, w, h) {
      x.fillStyle = '#15181d'; x.fillRect(0, 0, w, h);
      titleBar(x, w, title, '#1f2328', '#ffffff', sub);
      const k = Math.min(maxW / c.width, maxH / c.height), dw = c.width * k, dh = c.height * k;
      x.drawImage(c, extra ? 60 : (w - dw) / 2, 72 + (h - 72 - dh) / 2, dw, dh);
      if (extra) extra(x, ui, w, h);
    },
  });
  const register = view('Clipboard: release authority', 'by the door', offscreen(1000, 1180, A.drawRegister), 760, 900, (x) => {
    rr(x, 880, 220, 660, 330, 14, '#20252c');
    wrap(x, 'Only someone authorised for the software\'s criticality level can sign off a release. The more critical the software, the fewer people can sign it.', 916, 280, 590, 29, 41, '#e8ecf0');
  });
  const poster = view('Poster: criticality levels', 'above Raj\'s desk', offscreen(600, 850, A.drawPosterTriangle), 640, 900, (x) => {
    rr(x, 780, 220, 760, 420, 14, '#20252c');
    wrap(x, 'Aircraft software is given a level from A to E, depending on how bad it would be if it failed.\n\nLevel A software, where a failure could be catastrophic, needs the most testing, the most reviews and the most senior sign-off.', 820, 280, 680, 29, 41, '#e8ecf0');
  });

  // ================================================================== desk phone: voicemail and hints
  const HINTS = [
    ['reqs', 'Requirements', ['Ask of each one: could getting it wrong hurt someone (safety), let the wrong person in (security), or confuse the person using it (usability)?', 'Safety: REQ-01, 04, 07. Security: REQ-02, 05, 08. Usability: REQ-03, 06.']],
    ['levels', 'How bad could it be?', ['Read the poster above Raj\'s desk, then ask of each failure: could it kill, injure, overload the crew, inconvenience, or just annoy?', 'Autopilot A, fire warning B, weather radar C, seatbelt sign D, films E.']],
    ['version', 'Which build?', ['The approved change request is in Claire\'s in-tray. Compare its build name and checksum with each file, character by character.', 'display_v4.2.bin, checksum 7F3A-91C2. The "final" one is 91D2, and the newest has no approval.']],
    ['trace', 'The board', ['Follow the red strings from each requirement to a design, then on to a test. One stops early.', 'REQ-04 has a design but no test. Click it.']],
    ['whys', 'The printer', ['Each card should answer "Why?" about the card above it, getting closer to the real cause.', 'Order: wrong version loaded, newest file picked, similar names and no checksum check, nothing in the process, no configuration control step.']],
    ['signoff', 'Sign-off', ['The laptop asks for the build, the highest level in the update, and who can sign. The change request says which requirement the update changes.', 'display_v4.2.bin · level A (it changes how the autopilot lets go) · Dr Amara Okafor (the clipboard by the door).']],
  ];
  globalThis.__REMOTE_HINTS = HINTS;
  const VOICEMAIL = 'Hi team, it\'s Amara Okafor, Head of Software Quality. I\'m stuck at the airport, so it\'s down to you. The flight display update has to be loaded onto the aircraft at six o\'clock this morning. Before anything goes on, all six release checks on the laptop need ticking off: requirements, criticality, the right build, traceability, and last year\'s lessons. Then complete the sign-off. And whatever anyone tells you, don\'t skip a step. Hints are on this phone if you get stuck.';
  const S7 = { tab: 'voicemail', played: false };
  const phone = {
    draw(x, ui, w, h) {
      x.fillStyle = '#eef1f5'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Desk phone', '#1d2b55', '#ffffff', "on Raj's desk");
      [['voicemail', S7.played ? 'Voicemail' : 'Voicemail (1 new)'], ['hints', 'Hints']].forEach(([id, label], i) => {
        const on = S7.tab === id;
        button(x, ui, 40 + i * 340, 92, 320, 64, label, 'tab' + id, () => { S7.tab = id; sfx.click(); }, { bg: on ? '#1d2b55' : '#dfe5ee', hover: on ? '#1d2b55' : '#cfd8e6', fg: on ? '#fff' : '#1d2b55', hoverFg: on ? '#fff' : '#1d2b55', size: 26 });
      });
      if (S7.tab === 'voicemail') {
        rr(x, 40, 180, w - 80, 780, 14, '#ffffff', '#d0d6de', 2);
        T(x, 'Dr Amara Okafor, Head of Software Quality (mobile)  ·  05:24', 80, 230, 30, '#1d2b55', 700);
        button(x, ui, w - 360, 200, 280, 64, 'Play message', 'play', () => {
          S7.played = true; sfx.click();
          try { const u = new SpeechSynthesisUtterance(VOICEMAIL); u.lang = 'en-GB'; u.volume = 1; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* no speech available */ }
        }, { bg: '#1e7a3a', hover: '#27a04c', fg: '#fff', hoverFg: '#fff', size: 26 });
        wrap(x, '"' + VOICEMAIL + '"', 80, 320, w - 200, 30, 44, '#2a2a2a');
      } else {
        HINTS.forEach(([id, name, hs], i) => {
          const cx = 40 + (i % 3) * 513, cy = 176 + Math.floor(i / 3) * 400, cw = 493, ch = 384;
          rr(x, cx, cy, cw, ch, 14, '#ffffff', '#d0d6de', 2);
          const fin = id === 'signoff' ? G.won : G.found[id];
          fitT(x, name, cx + 24, cy + 38, fin ? cw - 170 : cw - 48, 30, '#1d2b55', 700);
          if (fin) tag(x, cx + cw - 20, cy + 38, 'Done', '#dff6dd', '#107c10', 'right');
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

  // ================================================================== release laptop: checks, inbox, sign-off
  const S8 = { tab: 'checks', ver: null, lvl: null, who: null, msg: null, reply: null };
  const nDone = () => ORDER.filter((k) => G.found[k]).length;
  function replyEmail(i) {
    if (G.found.email) return;
    const o = D.EMAIL_OPTS[i];
    if (!o[1]) { S8.reply = i; wrong(o[2], 60); return; }
    S8.reply = i; done('email');
  }
  function submit() {
    if (G.over) return;
    if (nDone() < ORDER.length) { S8.msg = [`Finish all six release checks first (${nDone()} of 6 done).`, '#8a5a00']; sfx.error(); return; }
    if (!S8.ver || !S8.lvl || !S8.who) { S8.msg = ['Answer all three questions first.', '#8a5a00']; sfx.error(); return; }
    const right = (S8.ver === D.VERSION_OK) + (S8.lvl === D.LEVEL_OK) + (S8.who === D.SIGNER);
    if (right === 3) { S8.msg = ['Release signed off!', '#1e7a3a']; sfx.good(); setTimeout(() => G.win(), 900); return; }
    G.reports++; sfx.error(); G.penalty(90);
    S8.msg = [`Sign-off rejected: ${right} of 3 answers ${right === 1 ? 'is' : 'are'} right. (−90 seconds)`, '#a4262c'];
  }
  const laptop = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#f3f4f6'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Release laptop', '#1f3a5c', '#ffffff', `${D.COMPANY} · ${D.UPDATE} · aircraft ${D.AIRCRAFT}`);
      [['checks', `Release checks (${nDone()}/6)`], ['inbox', G.found.email ? 'Inbox' : 'Inbox (1 new)'], ['sign', 'Sign-off']].forEach(([id, label], i) => {
        const on = S8.tab === id;
        button(x, ui, 40 + i * 340, 92, 320, 64, label, 'tab' + id, () => { S8.tab = id; sfx.click(); }, { bg: on ? '#1f3a5c' : '#dde3ea', hover: on ? '#1f3a5c' : '#cdd6e0', fg: on ? '#fff' : '#1f3a5c', hoverFg: on ? '#fff' : '#1f3a5c', size: 26 });
      });
      if (S8.tab === 'checks') {
        ORDER.forEach((k, i) => {
          const c = CHECKS[k], got = G.found[k], cx = 40 + (i % 3) * 513, cy = 180 + Math.floor(i / 3) * 400, cw = 493, ch = 380;
          rr(x, cx, cy, cw, ch, 14, got ? '#ffffff' : '#e9eaed', got ? '#1e7a3a' : '#cfd2d8', got ? 4 : 2);
          tag(x, cx + 24, cy + 40, got ? '✓ DONE' : `CHECK ${i + 1}`, got ? '#1e7a3a' : '#cfd2d8', got ? '#fff' : '#5b6470');
          wrap(x, got ? c.title : c.title, cx + 24, cy + 96, cw - 48, 30, 36, got ? '#1b1b1b' : '#6b7079', 700);
          wrap(x, got ? c.text : `Where: ${c.where}.`, cx + 24, cy + 170, cw - 48, 23, 31, got ? '#2a2a2a' : '#8a8f98', 500);
        });
      } else if (S8.tab === 'inbox') {
        rr(x, 40, 180, w - 80, 780, 14, '#ffffff', '#d0d6de', 2);
        T(x, `From: ${D.EMAIL_FROM}`, 80, 228, 26, '#1b1b1b', 700);
        T(x, 'Subject: URGENT – just load it!!', 80, 268, 26, '#a4262c', 700);
        T(x, 'Sent 05:31', w - 80, 228, 22, '#6b7079', 400, 'right');
        x.fillStyle = '#e3e6ea'; x.fillRect(80, 296, w - 160, 2);
        wrap(x, D.EMAIL, 80, 340, w - 160, 28, 40, '#2a2a2a', 500);
        T(x, 'What do you do?', 80, 560, 28, '#1f3a5c', 700);
        D.EMAIL_OPTS.forEach(([label, ok], i) => {
          const chosen = S8.reply === i, y = 600 + i * 110;
          if (G.found.email || (chosen && !ok)) {
            rr(x, 80, y, w - 160, 92, 12, chosen ? (ok ? '#1e7a3a' : '#a4262c') : '#eef0f3');
            fitT(x, label + (chosen ? (ok ? '   ✓ Sent to Dr Okafor' : '   ✗') : ''), 110, y + 46, w - 220, 26, chosen ? '#fff' : '#9aa0a8', 600);
          } else button(x, ui, 80, y, w - 160, 92, label, 'em' + i, () => replyEmail(i), { bg: '#ffffff', hover: '#eef3f8', border: '#cfd5dc', lw: 2, size: 26, wrap: true });
        });
      } else {
        const Q = (n, text, y) => T(x, `${n}. ${text}`, 40, y, 28, '#1f3a5c', 700);
        Q(1, 'Which build goes on the aircraft?', 204);
        D.BUILDS.forEach((b, i) => button(x, ui, 40 + (i % 2) * 380, 234 + Math.floor(i / 2) * 82, 365, 70, b.file, 'v' + i, () => { S8.ver = b.file; S8.msg = null; sfx.click(); }, { ...pick(S8.ver === b.file, '#1f3a5c'), size: 22 }));
        Q(2, 'Highest criticality level in this update?', 448);
        D.LEVELS.forEach(([L], i) => button(x, ui, 40 + i * 150, 478, 136, 80, L, 'l' + i, () => { S8.lvl = L; S8.msg = null; sfx.click(); }, { ...pick(S8.lvl === L, '#1f3a5c'), size: 40, weight: 800 }));
        T(x, '3. Who can sign off the release?', 820, 204, 28, '#1f3a5c', 700);
        D.PEOPLE.forEach(([n], i) => button(x, ui, 820 + (i % 2) * 380, 234 + Math.floor(i / 2) * 82, 365, 70, n, 'p' + i, () => { S8.who = n; S8.msg = null; sfx.click(); }, { ...pick(S8.who === n, '#1f3a5c'), size: 24 }));
        button(x, ui, 820, 500, 740, 100, 'Sign off the release', 'submit', submit, { bg: '#1e7a3a', hover: '#27a04c', fg: '#fff', hoverFg: '#fff', size: 32, weight: 800 });
        wrap(x, 'The sign-off only opens once all six release checks are done. A wrong sign-off costs 90 seconds.', 820, 640, 740, 23, 31, '#6b6f78', 500);
        if (S8.msg) { rr(x, 40, 860, w - 80, 96, 12, S8.msg[1]); fitT(x, S8.msg[0], w / 2, 908, w - 140, 30, '#fff', 700, 'center'); }
      }
    },
  });

  // ================================================================== intro / win / lose / facilitator menu
  const ksbLine = D.KSBS.map((k) => k[0]).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#0b1420'; x.fillRect(0, 0, w, h);
      drawLogo(x, 40, 26, 200);
      x.fillStyle = '#2f7fd0'; x.fillRect(0, 0, w, 12);
      T(x, 'CLEARED FOR UPLOAD', w / 2 + 90, 118, 84, '#bfe0ff', 800, 'center');
      T(x, `${D.COMPANY}  ·  software quality office  ·  05:30`, w / 2 + 90, 192, 30, '#8ea3b8', 400, 'center');
      wrap(x, `You are the software quality team. ${D.UPDATE} must be loaded onto aircraft ${D.AIRCRAFT} at 06:00. Only the right, approved, safe version can go on, and someone is about to try to rush you.`, w / 2, 262, 1320, 30, 43, '#e4ecf4', 400, UI, 'center');
      rr(x, 160, 412, 1280, 200, 14, '#132233');
      wrap(x, 'Click anything that looks useful. Start with the voicemail on the desk phone at Raj\'s desk, to your right. The same phone has hints.\nTick off all six release checks on the release laptop (front right), then complete the sign-off.', w / 2, 462, 1180, 27, 42, '#cbd8e4', 400, UI, 'center');
      rr(x, 160, 640, 1280, 74, 14, '#0f2a1e');
      fitT(x, `This room helps you evidence ${ksbLine}. You'll see how at the end.`, w / 2, 677, 1220, 27, '#9fe3b5', 600, 'center');
      button(x, ui, w / 2 - 210, 790, 420, 108, `START  (${fmt(G.total)})`, 'start', () => { sfx.unlock(); sfx.good(); G.start(); }, { bg: '#1e7a3a', hover: '#27a04c', fg: '#ffffff', hoverFg: '#ffffff', size: 46, weight: 800, r: 16 });
      T(x, 'Facilitator menu: click the wall clock above Claire\'s desk', w - 40, h - 40, 22, '#6f8296', 400, 'right');
    },
  };
  function drawKsbs(x, X, Y, W, col, sz = 23) {
    let y = Y;
    D.KSBS.forEach(([code, name, why]) => {
      rr(x, X, y, 96, 46, 8, col); T(x, code, X + 48, y + 24, 26, '#06140b', 800, 'center');
      fitT(x, name, X + 114, y + 24, W - 114, 27, '#ffffff', 700);
      y += 58;
      y += wrap(x, why, X + 114, y, W - 114, sz, sz * 1.33, '#d8eadf', 400) * sz * 1.33 + 18;
    });
    return y;
  }
  const again = (x, ui, w, h, col) => button(x, ui, w / 2 - 180, h - 112, 360, 86, 'Play again', 'again', () => host.restart(), { bg: col, hover: '#ffffff', fg: '#000', size: 34, weight: 800, r: 14 });
  const win = {
    draw(x, ui, w, h) {
      x.fillStyle = '#07140b'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#2bd95a'; x.fillRect(0, 0, w, 12);
      T(x, 'CLEARED FOR UPLOAD', w / 2, 86, 76, '#4dff7f', 800, 'center');
      fitT(x, `The right build went on, safely and legally, with ${fmt(G.left)} to spare`, w / 2, 154, 1400, 30, '#d6ffe0', 500, 'center');
      [['Time taken', fmt(G.elapsed)], ['Hints used', String(G.hints.size)], ['Penalties', G.penalties ? `${Math.round(G.penalties)}s` : 'none']].forEach(([k, v], i) => {
        const cx = 330 + i * 470;
        rr(x, cx - 200, 192, 400, 96, 14, '#0f2416');
        fitT(x, k, cx, 220, 360, 22, '#8fd6a2', 500, 'center'); T(x, v, cx, 260, 36, '#ffffff', 700, 'center');
      });
      T(x, 'What you practised', 60, 336, 30, '#4dff7f', 700);
      let by = 376;
      D.PRACTISED.forEach((t) => { by += wrap(x, '•  ' + t, 60, by, 690, 22, 29, '#e8f5ec') * 29 + 8; });
      T(x, 'KSBs you evidenced', 800, 336, 30, '#4dff7f', 700);
      const ky = drawKsbs(x, 800, 366, 740, '#4dff7f', 21);
      wrap(x, D.OUTCOMES, 800, ky + 4, 740, 20, 27, '#8fd6a2', 400);
      again(x, ui, w, h, '#4dff7f');
    },
  };
  const lose = {
    draw(x, ui, w, h) {
      x.fillStyle = '#140707'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c3262c'; x.fillRect(0, 0, w, 12);
      T(x, 'FLIGHT DELAYED', w / 2, 120, 100, '#ff4040', 800, 'center');
      fitT(x, 'Six o\'clock came and went without a signed-off release, so the aircraft stayed on the ground.', w / 2, 220, 1440, 32, '#ffd6d6', 500, 'center');
      ORDER.forEach((k, i) => {
        const cx = 800 + ((i % 3) - 1) * 440, cy = 300 + Math.floor(i / 3) * 130, v = G.found[k];
        rr(x, cx - 190, cy, 380, 110, 14, v ? '#0f2416' : '#2a0f0f');
        fitT(x, CHECKS[k].title, cx, cy + 40, 340, 26, '#ffffff', 600, 'center');
        T(x, v ? 'Done' : 'Not done', cx, cy + 80, 24, v ? '#4dff7f' : '#ff8080', 700, 'center');
      });
      wrap(x, `A delay is frustrating, but it's always better than loading software you can't prove is right. Have another go, and see how this room evidences ${ksbLine}.`, w / 2, 610, 1240, 29, 41, '#e8d0d0', 400, UI, 'center');
      again(x, ui, w, h, '#ff8080');
    },
  };
  const S9 = { confirm: null, view: 'progress' };
  const ANSWERS = [
    ['1. Requirements (Raj\'s PC)', 'Safety: 01, 04, 07 · Security: 02, 05, 08 · Usability: 03, 06'],
    ['2. Levels (screen behind)', 'Films E · autopilot A · seatbelt sign D · fire warning B · weather radar C'],
    ['3. Build (Claire\'s PC)', 'display_v4.2.bin (checksum 7F3A-91C2)'],
    ['4. Board (left wall)', 'Click REQ-04: it has no test'],
    ['5. Email (laptop inbox)', 'Refuse politely and report it'],
    ['6. Printer (5 Whys)', 'Problem, wrong version, newest file, similar names, nothing in process, root cause'],
    ['Sign-off (laptop)', 'display_v4.2.bin · level A · Dr Amara Okafor'],
  ];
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
      B(3, S9.confirm === 'restart' ? 'Click again to restart' : 'Restart game', 'restart', () => { if (S9.confirm === 'restart') host.restart(); else S9.confirm = 'restart'; }, S9.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      B(4, S9.view === 'answers' ? 'Hide answers' : S9.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (S9.view === 'answers') S9.view = 'progress'; else if (S9.confirm === 'ans') { S9.view = 'answers'; S9.confirm = null; } else S9.confirm = 'ans'; });
      B(5, S9.view === 'ksbs' ? 'Hide KSBs' : 'KSBs this room evidences', 'ksb', () => { S9.view = S9.view === 'ksbs' ? 'progress' : 'ksbs'; sfx.click(); });
      rr(x, 800, 100, 760, 860, 14, '#161b21');
      let y = 150;
      if (S9.view === 'answers') {
        ANSWERS.forEach(([k, v]) => { T(x, k, 830, y, 26, '#ffc040', 700); y += 34; y += wrap(x, v, 830, y, 700, 22, 29, '#e8ecf0') * 29 + 22; });
      } else if (S9.view === 'ksbs') {
        T(x, 'KSBs this room evidences', 830, y, 28, '#ffc040', 700);
        const ky = drawKsbs(x, 830, y + 34, 700, '#ffc040', 21);
        wrap(x, D.OUTCOMES, 830, ky + 4, 700, 20, 27, '#c9d2db', 400);
      } else {
        T(x, 'Release checks', 830, y, 30, '#ffc040', 700); y += 56;
        ORDER.forEach((k) => { T(x, `${CHECKS[k].title}: ${G.found[k] ? 'done' : '—'}`, 830, y, 26, G.found[k] ? '#8fd6a2' : '#c9d2db'); y += 46; });
        T(x, `Hints used: ${G.hints.size}`, 830, y + 14, 26, '#c9d2db'); T(x, `Sign-offs rejected: ${G.reports}`, 830, y + 60, 26, '#c9d2db');
      }
    },
    onClose() { S9.confirm = null; },
  };
  return { reqs, hazard, builds, tray, trace, whys, register, poster, phone, laptop, intro, win, lose, menu, say, S6, S8 };
}
