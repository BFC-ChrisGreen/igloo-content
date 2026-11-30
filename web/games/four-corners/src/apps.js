// Four Corners: the station screens. Each app draws onto a 1600 x 1000 canvas and registers
// clickable regions. Everything works with the mouse alone.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import * as A from './art.js';
import * as D from './data.js';
import { drawLogo } from './logo.js';

const NAVY = A.NAVY, TEAL = A.TEAL, MINT = A.MINT, GOLD = A.GOLD;
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function titleBar(x, w, text, sub = '', bg = NAVY) {
  x.fillStyle = bg; x.fillRect(0, 0, w, 72);
  x.fillStyle = GOLD; x.fillRect(0, 72, w, 6);
  const sz = fitT(x, text, 32, 38, 900, 32, '#ffffff', 700);
  x.font = `700 ${sz}px ${UI}`;
  const tw = x.measureText(text).width;
  if (sub) fitT(x, sub, 32 + tw + 24, 39, w - 160 - (32 + tw + 24), 24, '#ffffffb0', 400);
}
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 10, h ? (st.hover || '#e6ecf0') : (st.bg || '#ffffff'), st.border === undefined ? '#cfd8de' : st.border, st.lw || 2);
  const fg = h ? (st.hoverFg || st.fg || '#13232f') : (st.fg || '#13232f'), sz = st.size || 26, wt = st.weight || 600, font = st.font || UI;
  if (st.wrap) {
    const n = wrap(x, label, 0, 0, W - 32, sz, sz * 1.25, null, wt, font);
    const s2 = n > (st.maxLines || 3) ? sz * 0.85 : sz, n2 = wrap(x, label, 0, 0, W - 32, s2, s2 * 1.25, null, wt, font);
    wrap(x, label, st.left ? X + 16 : X + W / 2, Y + H / 2 - (n2 - 1) * s2 * 0.625 + 1, W - 32, s2, s2 * 1.25, fg, wt, font, st.left ? 'left' : 'center');
  } else fitT(x, label, X + W / 2, Y + H / 2 + 1, W - 24, sz, fg, wt, 'center', font);
  return h;
}
const on = (col) => ({ bg: col, hover: col, fg: '#fff', hoverFg: '#fff', border: col });
const quiet = { bg: '#eef2f4', hover: '#eef2f4', fg: '#7a8790', hoverFg: '#7a8790', border: '#dde3e7' };
function tag(x, X, Y, text, bg, fg = '#fff', align = 'left', size = 20) {
  x.font = `700 ${size}px ${UI}`; const tw = x.measureText(text).width + 26, L = align === 'right' ? X - tw : align === 'center' ? X - tw / 2 : X;
  rr(x, L, Y - size * 0.85, tw, size * 1.7, size * 0.85, bg); T(x, text, L + tw / 2, Y + 1, size, fg, 700, 'center');
  return tw;
}
function card(x, X, Y, W, H, fill = '#ffffff', edge = '#d6dde3') { rr(x, X, Y, W, H, 12, fill, edge, 2); }

export const CHECKS = {
  questions: { title: 'Her questions, and the decisions behind them', where: 'The cork board on the left wall', done: 'Each question is tied to a decision, and you know which ones this pack can and can\'t answer.' },
  clean: { title: 'The data pack cleaned', where: 'The box on the café table, on your right', done: `Every fault dealt with. The week went from ${D.gbp(D.RAW.total)} to ${D.gbp(D.TOTAL)}, the real takings.` },
  model: { title: 'The sources joined up', where: 'The till, on the left of the counter', done: 'Till files appended, customers linked on loyaltyId, visits expanded, and Sites and Date tables in place.' },
  measures: { title: 'Measures written and explained', where: 'The laptop on the corner table, behind on your left', done: `Average spend ${D.gbp(D.SPEND, 2)} per transaction. Loyalty share ${D.pc(D.LOY, 1)}. Both explained in plain words.` },
  charts: { title: 'Visuals chosen and the page laid out', where: 'The TV behind you', done: 'A bar, a matrix, a card and a line, on a page laid out the way she reads it.' },
  compare: { title: 'Four corners compared', where: 'Any of the four banners in the corners', done: 'Sites and days compared, and you know what one week of sales can\'t show.' },
};
export const ORDER = ['questions', 'clean', 'model', 'measures', 'charts', 'compare'];
export const HINTS = [
  ['questions', 'Cork board', ['For each note, ask what she would DO differently if she knew the answer.', 'Check the pack for each: every till row holds one item, the reviews folder isn\'t here, and there are no staff or rent costs. Busy hours and supplier prices can be answered in full.']],
  ['clean', 'The data pack', ['Fix it if you know the right value. Remove it if it isn\'t a real sale. Flag it if you can\'t be sure.', 'Flag: the 9,999 quantity, the −2, the future-dated visits and the missing home sites. Remove: the X duplicate and the zero. Fix everything else.']],
  ['model', 'The till (model)', ['Same columns in four files means stack them. A list inside a cell needs expanding.', 'Append · loyaltyId · expand the visits · keep them as "No loyalty ID" · Sites and Date tables.']],
  ['measures', 'Measures', ['Look at what each formula divides by: items, menu prices, people or transactions?', 'Average spend divides takings after discount by COUNTROWS(Sales). Loyalty share counts the sales rows that have a loyaltyId.']],
  ['charts', 'The TV', ['Use the chart-type cards from the session. Is the question a comparison, a pattern by day and hour, one number, or change over time?', 'Bar · matrix · card · line. For the layout, follow the six annotation rules in order: title, cards, main, supporting, detail, note.']],
  ['compare', 'Four corners', ['Read each statement as the owner would. Does the pack actually measure that?', 'Profit, "weakest", "always in September" and "bought together" can\'t be told from one week of sales.']],
  ['signoff', 'Sign-off', ['Only recommend what the data supports, and say what it doesn\'t show.', 'Staff the busy hours · stop judging on the yearly total · start recording costs for each café.']],
];
globalThis.__REMOTE_HINTS = HINTS;
const VOICEMAIL = "Hi, it's me. Thanks for the report, I'm going with what you recommended. I've left you the café keys and everything we hold: my questions on the cork board, the data pack in the box on the table, the till, your laptop on the corner table, and that old dashboard on the telly that I can't make head nor tail of. I need something I can actually read by eight tomorrow morning, and I need to know what to do next. When it's done, sign it off on my laptop on the counter. If you get stuck, the hints are on this phone. Thanks, love.";

export function createGame(totalMinutes) {
  const G = {
    total: totalMinutes * 60, left: totalMinutes * 60, started: false, over: false, won: false,
    found: {}, hints: new Set(), penalties: 0, elapsed: 0, rejects: 0, listeners: {},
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
    const n = wrap(x, toast.text, 0, 0, w - 160, 26, 34, null, 600), bh = n * 34 + 36, y = h - 18 - bh;
    rr(x, 40, y, w - 80, bh, 14, toast.col);
    wrap(x, toast.text, w / 2, y + bh / 2 - (n - 1) * 17 + 1, w - 160, 26, 34, '#ffffff', 600, UI, 'center');
  };
  const withToast = (app) => { const d = app.draw; app.draw = (x, ui, w, h) => { d(x, ui, w, h); drawToast(x, w, h); }; app.live = true; return app; };
  const wrong = (msg, secs = 30) => { sfx.error(); G.penalty(secs); say(`${msg}  (−${secs} seconds)`, '#a4262c', 10); };
  const right = (msg) => { sfx.key(); say(msg, '#1e6e4a', 7); };
  const done = (k) => { G.find(k); sfx.good(); say(`Station complete: ${CHECKS[k].title}. It's ticked off on the owner's laptop.`, '#1e6e4a', 8); };
  const bg = (x, w, h) => { x.fillStyle = A.PALE; x.fillRect(0, 0, w, h); };

  // ================================================================== 1. the cork board: questions and decisions
  const S1 = { dec: {}, can: {}, active: 0, ok: false };
  const decName = Object.fromEntries(D.DECISIONS);
  const questions = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, "The owner's questions", 'cork board · what would she do with each answer?');
      wrap(x, 'Click a question\'s decision box, then the decision it drives. Then say whether this pack can answer it.', 40, 106, w - 80, 23, 30, '#33424d', 500);
      D.DECISIONS.forEach(([id, label], i) => {
        const used = Object.values(S1.dec).includes(id);
        button(x, ui, 40 + i * 255, 128, 240, 76, label, 'd' + id, () => { if (S1.ok) return; S1.dec[S1.active] = id; sfx.click(); for (let k = 1; k <= 6; k++) { const n = (S1.active + k) % 6; if (!S1.dec[n]) { S1.active = n; break; } } },
          used ? { ...quiet, size: 20, wrap: true } : { bg: '#ffffff', hover: '#e3f1f4', border: TEAL, fg: NAVY, size: 20, wrap: true });
      });
      T(x, 'Her question', 40, 236, 20, '#6b7680', 700); T(x, 'The decision it drives', 700, 236, 20, '#6b7680', 700); T(x, 'Can this pack answer it?', 1110, 236, 20, '#6b7680', 700);
      D.QUESTIONS.forEach(([q], i) => {
        const y = 256 + i * 104, act = S1.active === i && !S1.ok;
        card(x, 30, y, w - 60, 96, act ? '#fffbea' : '#ffffff', act ? GOLD : '#d6dde3');
        const n = wrap(x, q, 0, 0, 620, 23, 29, null, 600);
        wrap(x, q, 52, y + 48 - (n - 1) * 14.5, 620, 23, 29, '#13232f', 600);
        const d = S1.dec[i];
        button(x, ui, 690, y + 14, 400, 68, d ? decName[d] : 'Click here, then pick a decision above', 'slot' + i, () => { if (S1.ok) return; S1.active = i; sfx.click(); },
          d ? { bg: '#e3f1f4', hover: '#d2e8ed', border: TEAL, fg: NAVY, size: 21, wrap: true } : { bg: '#ffffff', hover: '#fff4cc', border: '#c9d2d8', fg: '#8a959d', size: 19, wrap: true });
        ['Yes', 'Partly', 'No'].forEach((lab, j) => button(x, ui, 1110 + j * 152, y + 14, 140, 68, lab, `c${i}${j}`, () => { if (S1.ok) return; S1.can[i] = j; sfx.click(); },
          S1.can[i] === j ? on([MINT, GOLD, '#b34a3c'][j]) : { size: 24 }));
      });
      if (S1.ok) tag(x, w / 2, 900, 'ALL MATCHED · TICKED OFF ON THE LAPTOP', '#1e6e4a', '#fff', 'center', 22);
      else {
        const all = D.QUESTIONS.every((_, i) => S1.dec[i] && S1.can[i] !== undefined);
        button(x, ui, w / 2 - 230, 884, 460, 68, all ? 'Check with the owner' : 'Match every question first', 'check', check1, all ? { ...on(NAVY), size: 26, weight: 800 } : { ...quiet, size: 22 });
      }
    },
  });
  function check1() {
    if (S1.ok || !D.QUESTIONS.every((_, i) => S1.dec[i] && S1.can[i] !== undefined)) return;
    const bad = D.QUESTIONS.map(([q, dec, can], i) => (S1.dec[i] !== dec ? 1 : 0) + (S1.can[i] !== can ? 1 : 0));
    const nBad = bad.reduce((a, b) => a + b, 0);
    if (!nBad) { S1.ok = true; room.redrawCork({ 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }); done('questions'); return; }
    const first = bad.findIndex((b) => b);
    wrong(`${nBad} answer${nBad > 1 ? 's are' : ' is'} not right yet. Look again at: "${D.QUESTIONS[first][0]}"`);
  }

  // ================================================================== 2. the data pack: fix, remove or flag
  const S2 = { ans: {}, tab: 'till' };
  const fixedCount = () => Object.keys(S2.ans).length;
  function readout() {
    const r = { total: D.RAW.total, tx: D.RAW.tx, sites: D.RAW.sites, items: D.RAW.items, unread: D.RAW.unread, undated: D.RAW.undated, flags: 0 };
    D.FAULTS.forEach((f, i) => { if (S2.ans[i] !== undefined) for (const [k, v] of Object.entries(f[5])) r[k] += v; });
    return r;
  }
  const shoebox = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'The data pack', 'week of 31 Aug to 6 Sep 2026 · four till files, the loyalty export, the supplier workbook');
      const TABS = [['till', 'Till exports (4 files)'], ['loyalty', 'Loyalty app (JSON)'], ['supplier', 'Supplier workbook']];
      TABS.forEach(([id, label], i) => {
        const n = D.FAULTS.filter((f) => f[0] === id).length, d = D.FAULTS.filter((f, k) => f[0] === id && S2.ans[k] !== undefined).length;
        button(x, ui, 30 + i * 330, 94, 316, 56, `${label}  ${d}/${n}`, 'tab' + id, () => { S2.tab = id; sfx.click(); }, S2.tab === id ? { ...on(NAVY), size: 22 } : { size: 22, fg: NAVY });
      });
      const rows = D.FAULTS.map((f, i) => [f, i]).filter(([f]) => f[0] === S2.tab);
      const rh = Math.min(118, 740 / rows.length);
      rows.forEach(([f, i], k) => {
        const y = 166 + k * rh, a = S2.ans[i];
        card(x, 30, y, 1080, rh - 8, a !== undefined ? '#f1f8f4' : '#ffffff', a !== undefined ? '#9fcfb5' : '#d6dde3');
        fitT(x, f[1], 50, y + rh * 0.3, 560, Math.min(24, rh * 0.28), '#13232f', 700);
        fitT(x, f[2], 50, y + rh * 0.62, 560, Math.min(19, rh * 0.23), '#5b6b76', 400, 'left', MONO);
        if (a !== undefined) { tag(x, 1090, y + (rh - 8) / 2, ['FIXED', 'REMOVED', 'FLAGGED'][a], [TEAL, '#7a5236', GOLD][a], '#fff', 'right', 20); return; }
        D.ACTIONS.forEach((lab, j) => button(x, ui, 625 + j * 158, y + (rh - 8) / 2 - 26, 150, 52, lab, `f${i}${j}`, () => act(i, j), { size: 19, fg: [TEAL, '#7a5236', '#9a6a00'][j], border: [TEAL, '#b58a6a', GOLD][j] }));
      });
      // what the owner would see
      const r = readout();
      card(x, 1130, 94, 440, 820, NAVY, NAVY);
      T(x, 'What she would see', 1160, 134, 26, '#ffffff', 700);
      T(x, 'right now, from the raw pack', 1160, 166, 19, '#a9c3d6', 400);
      const L = [['Takings this week', D.gbp(r.total, 2), r.total > D.TOTAL + 1], ['Transactions', r.tx.toLocaleString('en-GB'), r.tx !== D.TX], ['Sites on the chart', String(r.sites), r.sites !== 4], ['Different products', String(r.items), r.items > 19], ['Rows that won\'t load', String(r.unread), r.unread > 0], ['Rows with no usable date', String(r.undated), r.undated > 0], ['Rows flagged to check', String(r.flags), false]];
      L.forEach(([k, v, bad], i) => {
        const y = 196 + i * 92;
        T(x, k, 1160, y + 10, 20, '#a9c3d6', 500);
        fitT(x, v, 1160, y + 50, 380, 40, bad ? '#ffb27a' : '#ffffff', 800);
      });
      wrap(x, fixedCount() === D.FAULTS.length ? 'Clean. These are the real figures for the week.' : `${fixedCount()} of ${D.FAULTS.length} problems dealt with.`, 1160, 862, 390, 19, 25, '#cfe0ea', 500);
    },
  });
  function act(i, j) {
    if (S2.ans[i] !== undefined || G.found.clean) return;
    const f = D.FAULTS[i];
    if (Array.isArray(f[3]) ? !f[3].includes(j) : j !== f[3]) { wrong(`Not the best choice. ${f[4]}`); return; }
    S2.ans[i] = j; right(f[4]);
    if (fixedCount() === D.FAULTS.length) done('clean');
    else if (D.FAULTS.every((g, k) => g[0] !== S2.tab || S2.ans[k] !== undefined)) { const nx = ['till', 'loyalty', 'supplier'].find((t) => D.FAULTS.some((g, k) => g[0] === t && S2.ans[k] === undefined)); if (nx) S2.tab = nx; }
  }

  // ================================================================== 3. the till: modelling the sources
  const S3 = { ans: {} };
  function drawModel(x, X, Y, W, H) {
    card(x, X, Y, W, H, '#ffffff');
    T(x, 'The model', X + 24, Y + 36, 26, NAVY, 800);
    const ok = (k) => S3.ans[k] !== undefined;
    const nodes = {
      sales: [X + W / 2, Y + H * 0.5, 'Sales', ok(0) ? '3,032 rows · 4 sites' : '4 separate files'],
      cust: [X + W * 0.25, Y + H * 0.22, 'Customers', 'loyalty export'],
      visits: [X + W * 0.25, Y + H * 0.82, 'Visits', ok(2) ? 'one row per visit' : 'a list in a cell'],
      sites: [X + W * 0.76, Y + H * 0.22, 'Sites', 'Fleetwood · Cleveleys · Poulton · St Annes'],
      date: [X + W * 0.76, Y + H * 0.82, 'Date', 'calendar table'],
    };
    const link = (a, b, k, label) => {
      const [x1, y1] = nodes[a], [x2, y2] = nodes[b], isOk = ok(k);
      x.strokeStyle = isOk ? TEAL : '#d0d7dc'; x.lineWidth = isOk ? 5 : 3; x.setLineDash(isOk ? [] : [10, 8]);
      x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); x.setLineDash([]);
      if (isOk && label) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; rr(x, mx - 90, my - 16, 180, 32, 16, '#ffffff', TEAL, 2); fitT(x, label, mx, my + 1, 168, 17, NAVY, 700, 'center'); }
    };
    link('cust', 'sales', 1, '1 → many · loyaltyId'); link('visits', 'cust', 2, 'customerId'); link('sites', 'sales', 4, 'site'); link('date', 'sales', 4, 'date'); link('sites', 'visits', 4, '');
    Object.entries(nodes).forEach(([k, [cx, cy, name, sub]]) => {
      const live = k === 'sales' || (k === 'cust' && ok(1)) || (k === 'visits' && ok(2)) || ((k === 'sites' || k === 'date') && ok(4));
      rr(x, cx - 120, cy - 44, 240, 88, 10, live ? NAVY : '#eef2f4', live ? NAVY : '#cfd8de', 2);
      fitT(x, name, cx, cy - 12, 220, 26, live ? '#fff' : '#7a8790', 800, 'center');
      fitT(x, sub, cx, cy + 20, 220, 17, live ? '#cfe0ea' : '#9aa4ab', 400, 'center');
    });
    if (S3.ans[3] !== undefined) fitT(x, '2,000 sales with no loyaltyId stay in, as "No loyalty ID"', X + W / 2, Y + H - 22, W - 40, 18, '#1e6e4a', 600, 'center');
  }
  const model = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Bringing the sources together', 'the till · Power Query and the model view');
      D.JOIN_QS.forEach((q, i) => {
        const y = 94 + i * 168, a = S3.ans[i];
        card(x, 30, y, 820, 160, a !== undefined ? '#f1f8f4' : '#ffffff', a !== undefined ? '#9fcfb5' : '#d6dde3');
        wrap(x, `${i + 1}. ${q.q}`, 52, y + 34, 780, 23, 29, NAVY, 700);
        q.opts.forEach((o, j) => button(x, ui, 52 + j * 262, y + 72, 250, 76, o, `j${i}${j}`, () => answer3(i, j),
          a === j ? { ...on(TEAL), size: 19, wrap: true } : a !== undefined ? { ...quiet, size: 19, wrap: true } : { size: 19, wrap: true, fg: '#13232f' }));
      });
      drawModel(x, 870, 96, 700, 860);
    },
  });
  function answer3(i, j) {
    if (S3.ans[i] !== undefined || G.found.model) return;
    const q = D.JOIN_QS[i];
    if (j !== q.ok) { wrong(q.no[j] || 'Not quite.'); return; }
    S3.ans[i] = j; sfx.key();
    if (D.JOIN_QS.every((_, k) => S3.ans[k] !== undefined)) done('model');
  }

  // ================================================================== 4. the analyst's laptop: measures
  const S4 = { f: {}, w: {} };
  const measures = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Measures', "your laptop · DAX, the result, then say it in plain words");
      D.MEASURES.forEach((m, i) => {
        const Y = 96 + i * 440;
        card(x, 30, Y, w - 60, 428, '#ffffff');
        T(x, m.name, 56, Y + 38, 30, NAVY, 800); fitT(x, m.ask, 56 + 300, Y + 40, w - 460, 23, '#5b6b76', 500);
        m.opts.forEach(([code, val, why], j) => {
          const y = Y + 70 + j * 84, got = S4.f[i] === j;
          button(x, ui, 56, y, 1140, 74, code, `m${i}${j}`, () => pickF(i, j), got ? { ...on(NAVY), size: 19, font: MONO, wrap: true, left: true, weight: 500 } : S4.f[i] !== undefined ? { ...quiet, size: 19, font: MONO, wrap: true, left: true, weight: 500 } : { size: 19, font: MONO, wrap: true, left: true, weight: 500, fg: '#13232f' });
          rr(x, 1214, y, 316, 74, 10, '#f2f5f7', '#d6dde3', 2);
          T(x, 'gives', 1234, y + 37, 18, '#6b7680', 500);
          fitT(x, m.fmt(val), 1510, y + 38, 200, 34, got ? '#1e6e4a' : NAVY, 800, 'right');
        });
        const Yw = Y + 330;
        if (S4.f[i] === undefined) { fitT(x, 'Pick the formula that answers her question. Look at what each one divides by.', w / 2, Yw + 40, w - 140, 22, '#8a959d', 500, 'center'); return; }
        T(x, 'In plain words, for her:', 56, Yw + 8, 21, NAVY, 700);
        m.words.forEach(([t, ok], j) => button(x, ui, 56 + j * 490, Yw + 26, 474, 64, t, `w${i}${j}`, () => pickW(i, j), S4.w[i] === j ? { ...on('#1e6e4a'), size: 19, wrap: true } : S4.w[i] !== undefined ? { ...quiet, size: 19, wrap: true } : { size: 19, wrap: true }));
      });
    },
  });
  function pickF(i, j) {
    if (S4.f[i] !== undefined || G.found.measures) return;
    const m = D.MEASURES[i];
    if (j !== m.ok) { wrong(m.opts[j][2]); return; }
    S4.f[i] = j; right(`Right: ${m.fmt(m.opts[j][1])}. Now explain it in words she'd use.`);
  }
  function pickW(i, j) {
    if (S4.w[i] !== undefined || G.found.measures) return;
    if (!D.MEASURES[i].words[j][1]) { wrong("That's not what the measure counts. She'll read this literally."); return; }
    S4.w[i] = j; sfx.key();
    if (D.MEASURES.every((_, k) => S4.w[k] !== undefined)) done('measures');
  }

  // ================================================================== 5. the TV: pick the visual, lay out the page
  const S5 = { pick: {}, tab: 'pick', place: {}, sel: null, layoutOk: false };
  function icon(x, k, X, Y, W, H, col) {
    x.save(); x.fillStyle = col; x.strokeStyle = col; x.lineWidth = 4;
    const cx = X + W / 2, cy = Y + H / 2;
    if (k === 0) [0.9, 0.6, 0.75, 0.45].forEach((v, i) => x.fillRect(X + 6, Y + 4 + i * H / 4, (W - 12) * v, H / 4 - 6));
    else if (k === 1) { x.beginPath(); [[0, 0.7], [0.3, 0.45], [0.55, 0.6], [0.8, 0.25], [1, 0.15]].forEach(([a, b], i) => { const p = [X + 6 + a * (W - 12), Y + b * H]; i ? x.lineTo(...p) : x.moveTo(...p); }); x.stroke(); }
    else if (k === 2) { const r = Math.min(W, H) / 2 - 2; [[0, 2.2, col], [2.2, 4.1, '#8cc7d3'], [4.1, 6.283, '#c9e3e9']].forEach(([a, b, c]) => { x.fillStyle = c; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r, a, b); x.fill(); }); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, r * 0.45, 0, 7); x.fill(); }
    else if (k === 3) { rr(x, X + 4, Y + 6, W - 8, H - 12, 8, null, col, 3); fitT(x, '£13,518', cx, cy + 1, W - 20, H * 0.42, col, 800, 'center'); }
    else if (k === 4) { x.lineWidth = 10; x.strokeStyle = '#c9e3e9'; x.beginPath(); x.arc(cx, Y + H - 4, H * 0.75, Math.PI, 0); x.stroke(); x.strokeStyle = col; x.beginPath(); x.arc(cx, Y + H - 4, H * 0.75, Math.PI, Math.PI * 1.6); x.stroke(); }
    else if (k === 5) { for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { x.fillStyle = `rgba(19,142,166,${0.15 + ((r * 3 + c * 5) % 7) / 8})`; x.fillRect(X + 4 + c * (W - 8) / 6, Y + 4 + r * (H - 8) / 4, (W - 8) / 6 - 2, (H - 8) / 4 - 2); } }
    else if (k === 6) { rr(x, X + 4, Y + 4, W - 8, H - 8, 6, '#e3f1ee'); [[0.2, 0.3], [0.45, 0.7], [0.7, 0.35], [0.85, 0.75]].forEach(([a, b]) => { x.fillStyle = col; x.beginPath(); x.arc(X + a * W, Y + b * H, 6, 0, 7); x.fill(); }); }
    else if (k === 7) { x.fillRect(X + 4, Y + 4, (W - 8) * 0.55, H - 8); x.fillStyle = MINT; x.fillRect(X + 6 + (W - 8) * 0.55, Y + 4, (W - 8) * 0.45 - 2, (H - 8) * 0.55); x.fillStyle = '#8cc7d3'; x.fillRect(X + 6 + (W - 8) * 0.55, Y + 6 + (H - 8) * 0.55, (W - 8) * 0.45 - 2, (H - 8) * 0.45 - 2); }
    x.restore();
  }
  const SLOT_RECTS = { title: [44, 160, 852, 80], cards: [44, 252, 852, 96], main: [44, 360, 500, 270], support: [556, 360, 340, 270], detail: [44, 642, 852, 104], note: [44, 758, 852, 70] };
  const charts = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'The dashboard on the TV', 'pick the visual from the question, then lay out her page');
      const pDone = D.PICKS.every((_, i) => S5.pick[i] !== undefined);
      button(x, ui, 30, 94, 400, 54, `1. Pick the visual  ${Object.keys(S5.pick).length}/4`, 'tpick', () => { S5.tab = 'pick'; sfx.click(); }, S5.tab === 'pick' ? { ...on(NAVY), size: 22 } : { size: 22, fg: NAVY });
      button(x, ui, 444, 94, 400, 54, `2. Lay out her page${S5.layoutOk ? '  ✓' : ''}`, 'tlay', () => { S5.tab = 'layout'; sfx.click(); }, S5.tab === 'layout' ? { ...on(NAVY), size: 22 } : { size: 22, fg: NAVY });
      if (S5.tab === 'pick') {
        D.PICKS.forEach((p, i) => {
          const y = 164 + i * 200, a = S5.pick[i];
          T(x, `“${p.q}”`, 40, y + 18, 26, NAVY, 700);
          x.font = `700 26px ${UI}`; const qw = x.measureText(`“${p.q}”`).width;
          if (a !== undefined) fitT(x, '✓ ' + p.why, 40 + qw + 28, y + 19, w - 70 - qw - 28, 20, '#1e6e4a', 600);
          D.VISUALS.forEach((v, j) => {
            const X = 30 + j * 193, Y = y + 42, sel = a === j;
            const hov = ui.region(X, Y, 182, 140, `v${i}${j}`, () => pickV(i, j));
            rr(x, X, Y, 182, 140, 12, sel ? '#e3f1f4' : hov && a === undefined ? '#f3f8fa' : '#ffffff', sel ? TEAL : '#d6dde3', sel ? 4 : 2);
            icon(x, j, X + 36, Y + 14, 110, 72, a !== undefined && !sel ? '#b9c3c9' : TEAL);
            fitT(x, v, X + 91, Y + 114, 166, 21, a !== undefined && !sel ? '#9aa4ab' : '#13232f', 700, 'center');
          });
        });
        if (pDone && !S5.layoutOk) fitT(x, 'Now open "2. Lay out her page".', w / 2, 980 - 24, w - 80, 22, NAVY, 700, 'center');
      } else {
        T(x, 'Click a piece on the right, then the place it goes on her page.', 40, 176, 22, '#33424d', 500);
        rr(x, 30, 196, 880, 784, 14, '#ffffff', '#d6dde3', 2);
        Object.entries(SLOT_RECTS).forEach(([id, [X, Y, W, H]], k) => {
          const got = S5.place[id], hov = ui.region(X, Y + 60, W, H, 'slot' + id, () => placeIn(id));
          rr(x, X, Y + 60 - 10, W, H, 10, got ? '#e3f1ee' : hov && S5.sel ? '#fff4cc' : '#f6f8f9', got ? MINT : '#c9d2d8', 2);
          x.fillStyle = GOLD; x.beginPath(); x.arc(X + W - 22, Y + 60 + 12, 16, 0, 7); x.fill(); T(x, String(k + 1), X + W - 22, Y + 60 + 13, 18, '#fff', 800, 'center');
          if (got) { const piece = D.PIECES.find((p) => p[0] === got)[1]; wrap(x, piece, X + 18, Y + 60 + H / 2 - 24, W - 70, 20, 25, NAVY, 600); }
          else fitT(x, D.SLOTS[k][1], X + 18, Y + 60 + H / 2 - 10, W - 70, 19, '#8a959d', 500);
        });
        T(x, 'Pieces', 940, 176, 24, NAVY, 800);
        D.PIECES.forEach(([id, label], i) => {
          const used = Object.values(S5.place).includes(id), sel = S5.sel === id;
          button(x, ui, 930, 196 + i * 112, 640, 100, label, 'p' + id, () => { if (S5.layoutOk || used) return; S5.sel = id; sfx.click(); }, used ? { ...quiet, size: 20, wrap: true } : sel ? { bg: '#fff4cc', hover: '#fff4cc', border: GOLD, lw: 4, size: 20, wrap: true, fg: NAVY } : { size: 20, wrap: true, fg: NAVY });
        });
        if (S5.layoutOk) tag(x, 1250, 905, 'PAGE LAID OUT', '#1e6e4a', '#fff', 'center', 22);
        else {
          const all = D.SLOTS.every(([id]) => S5.place[id]);
          button(x, ui, 930, 880, 640, 76, all ? 'Show her the page' : 'Place all six pieces', 'checkL', checkLayout, all ? { ...on(NAVY), size: 26, weight: 800 } : { ...quiet, size: 22 });
          if (Object.keys(S5.place).length) button(x, ui, 1480, 132, 90, 32, 'Clear', 'clr', () => { S5.place = {}; S5.sel = null; sfx.click(); }, { size: 18 });
        }
      }
    },
  });
  function pickV(i, j) {
    if (S5.pick[i] !== undefined || G.found.charts) return;
    const p = D.PICKS[i];
    if (j !== p.ok) { wrong(p.no[j] || `A ${D.VISUALS[j].toLowerCase()} isn't the best fit for this question.`); return; }
    S5.pick[i] = j; sfx.key();
    if (D.PICKS.every((_, k) => S5.pick[k] !== undefined)) { say('All four visuals chosen. Now lay out her page.', '#1e6e4a', 6); setTimeout(() => { S5.tab = 'layout'; }, 900); }
    finish5();
  }
  function placeIn(id) {
    if (S5.layoutOk || !S5.sel) return;
    for (const k of Object.keys(S5.place)) if (S5.place[k] === S5.sel) delete S5.place[k];
    S5.place[id] = S5.sel; S5.sel = null; sfx.click();
  }
  function checkLayout() {
    if (S5.layoutOk || !D.SLOTS.every(([id]) => S5.place[id])) return;
    const bad = D.SLOTS.filter(([id]) => S5.place[id] !== id).length;
    if (bad) { wrong(`${bad} piece${bad > 1 ? 's are' : ' is'} in the wrong place. Read the numbered rules: the eye lands top left first.`); return; }
    S5.layoutOk = true; sfx.key(); room.fixTV(); finish5();
  }
  function finish5() { if (D.PICKS.every((_, k) => S5.pick[k] !== undefined) && S5.layoutOk) done('charts'); }

  // ================================================================== 6. four corners: compare the sites and the week
  const S6 = { ans: {}, tab: 'sites', focus: null };
  const compare = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Four corners', 'Fleetwood · Cleveleys · Poulton · St Annes · the cleaned week');
      [['sites', 'The four cafés'], ['hours', 'Day and hour (all four)'], ['mix', 'What sells']].forEach(([id, label], i) =>
        button(x, ui, 30 + i * 300, 92, 288, 50, label, 't' + id, () => { S6.tab = id; sfx.click(); }, S6.tab === id ? { ...on(NAVY), size: 21 } : { size: 21, fg: NAVY }));
      if (!G.found.clean) fitT(x, 'Showing the cleaned figures. (Clean the data pack too, it\'s on the café table.)', 960, 118, 610, 18, '#9a6a00', 600);
      const Y0 = 154, H0 = 252;
      if (S6.tab === 'sites') {
        D.SITES.forEach((s, i) => {
          const X = 30 + i * 388, foc = S6.focus === s.id;
          card(x, X, Y0, 376, H0, '#ffffff', foc ? s.col : '#d6dde3');
          x.fillStyle = s.col; x.fillRect(X + 2, Y0 + 2, 372, 10);
          fitT(x, s.name, X + 20, Y0 + 44, 200, 28, A.ESPRESSO, 800);
          fitT(x, D.gbp(s.rev), X + 356, Y0 + 46, 150, 30, NAVY, 800, 'right');
          [['Transactions', String(s.tx)], ['Average spend', D.gbp(s.spend, 2)], ['On the app', D.pc(s.loy)]].forEach(([k, v], j) => { T(x, k, X + 20, Y0 + 80 + j * 27, 18, '#6b7680', 500); T(x, v, X + 356, Y0 + 80 + j * 27, 19, '#13232f', 700, 'right'); });
          const mx = Math.max(...D.SITES.flatMap((q) => q.days));
          s.days.forEach((v, d) => { const bh = 78 * v / mx, bx = X + 22 + d * 49; x.fillStyle = d === 5 ? s.col : '#cfd8de'; x.fillRect(bx, Y0 + 224 - bh, 40, bh); T(x, D.DAYS[d][0], bx + 20, Y0 + 238, 15, '#6b7680', 700, 'center'); });
        });
      } else if (S6.tab === 'hours') {
        card(x, 30, Y0, w - 60, H0, '#ffffff');
        A.heatMatrix(x, 50, Y0 + 12, w - 100, H0 - 24, D.DAYHOUR, { values: true });
      } else {
        card(x, 30, Y0, 740, H0, '#ffffff');
        T(x, 'Share of takings by category', 50, Y0 + 32, 22, NAVY, 700);
        A.barChart(x, 50, Y0 + 50, 700, 190, Object.entries(D.CAT).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, v, col: k === 'Drinks' ? TEAL : '#8cc7d3' })), { fmt: (v) => D.pc(v), max: 0.4, labelW: 120, valW: 90 });
        card(x, 790, Y0, 780, H0, '#ffffff');
        T(x, 'Top earners this week', 810, Y0 + 32, 22, NAVY, 700);
        A.barChart(x, 810, Y0 + 50, 740, 190, D.TOP_ITEMS.map(([k, v]) => ({ label: k, v, col: TEAL })), { fmt: (v) => D.gbp(v), labelW: 230, valW: 100, size: 20 });
      }
      T(x, 'True, false, or can\'t tell from this data?', 40, Y0 + H0 + 28, 23, NAVY, 800);
      D.STATEMENTS.forEach(([st, ans, why], i) => {
        const y = Y0 + H0 + 46 + i * 66, a = S6.ans[i];
        card(x, 30, y, w - 60, 60, a !== undefined ? '#f1f8f4' : '#ffffff', a !== undefined ? '#9fcfb5' : '#d6dde3');
        if (a !== undefined) { fitT(x, st, 50, y + 19, 760, 20, '#13232f', 700); fitT(x, why, 50, y + 43, w - 340, 17, '#1e6e4a', 500); tag(x, w - 50, y + 30, D.VERDICTS[a].toUpperCase(), [MINT, '#b34a3c', GOLD][a], '#fff', 'right', 16); return; }
        fitT(x, st, 50, y + 31, 820, 22, '#13232f', 600);
        D.VERDICTS.forEach((v, j) => button(x, ui, 890 + j * 226, y + 7, 216, 46, v, `s${i}${j}`, () => verdict(i, j), { size: 19, fg: [A.ESPRESSO, '#9b3a2e', '#8a6100'][j], border: [MINT, '#c9776b', GOLD][j] }));
      });
    },
  });
  function verdict(i, j) {
    if (S6.ans[i] !== undefined || G.found.compare) return;
    const [, ans, why] = D.STATEMENTS[i];
    if (j !== ans) { wrong(why); return; }
    S6.ans[i] = j; sfx.key();
    if (D.STATEMENTS.every((_, k) => S6.ans[k] !== undefined)) done('compare');
  }

  // ================================================================== phone: voicemail and hints
  const S7 = { tab: 'vm', played: false };
  const phone = {
    live: true,
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Café phone', 'messages and hints', A.ESPRESSO);
      [['vm', S7.played ? 'Voicemail' : 'Voicemail (1 new)'], ['hints', 'Hints']].forEach(([id, label], i) =>
        button(x, ui, 40 + i * 330, 94, 310, 60, label, 'tab' + id, () => { S7.tab = id; sfx.click(); }, S7.tab === id ? { ...on(A.ESPRESSO), size: 24 } : { size: 24, fg: A.ESPRESSO }));
      if (S7.tab === 'vm') {
        card(x, 40, 176, w - 80, 780, '#ffffff');
        A.drawPDImage(x, 70, 200, 150);
        T(x, 'The owner, Pour Decisions  ·  18:47', 250, 250, 30, A.ESPRESSO, 700);
        button(x, ui, 250, 290, 300, 64, '▶  Play message', 'play', () => {
          S7.played = true; sfx.click();
          try { const u = new SpeechSynthesisUtterance(VOICEMAIL); u.lang = 'en-GB'; u.volume = 1; u.rate = 0.98; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* no speech available */ }
        }, { ...on(A.ORANGE), size: 26 });
        wrap(x, '"' + VOICEMAIL + '"', 80, 410, w - 180, 27, 40, '#2a2a2a');
      } else {
        HINTS.forEach(([id, name, hs], i) => {
          const cx = 40 + (i % 4) * 385, cy = 172 + Math.floor(i / 4) * 400, cw = 370, ch = 388;
          card(x, cx, cy, cw, ch, '#ffffff');
          const fin = id === 'signoff' ? G.won : G.found[id];
          fitT(x, name, cx + 20, cy + 36, fin ? cw - 120 : cw - 40, 26, A.ESPRESSO, 800);
          if (fin) tag(x, cx + cw - 16, cy + 36, 'Done', '#dff3e6', '#1e6e4a', 'right', 18);
          let y = cy + 70;
          hs.forEach((txt, k) => {
            const key = id + k;
            if (G.hints.has(key)) { y += wrap(x, `${k + 1}. ${txt}`, cx + 20, y + 14, cw - 40, 19, 25, '#2a2a2a') * 25 + 12; }
            else if (k === 0 || G.hints.has(id + (k - 1))) {
              button(x, ui, cx + 20, y, 230, 52, k ? 'Hint 2 (−30 s)' : 'Show hint 1', 'h' + key, () => { G.hints.add(key); sfx.click(); if (k) G.penalty(30); }, { bg: '#f6efe3', hover: '#efe2cc', border: '#d9c2a3', fg: A.ESPRESSO, size: 21 });
              y += 64;
            }
          });
        });
        T(x, `Hints used: ${G.hints.size}. The first hint for each is free. The second costs 30 seconds.`, w - 40, h - 22, 20, '#5b6470', 500, 'right');
      }
    },
  };

  // ================================================================== owner's laptop: checklist and sign-off
  const S8 = { tab: 'checks', pick: {}, msg: null };
  const nDone = () => ORDER.filter((k) => G.found[k]).length;
  function submit() {
    if (G.over) return;
    if (nDone() < ORDER.length) { S8.msg = [`Finish all six stations first (${nDone()} of 6 done).`, '#8a5a00']; sfx.error(); return; }
    if (D.RECS.some((_, i) => S8.pick[i] === undefined)) { S8.msg = ['Answer all three first.', '#8a5a00']; sfx.error(); return; }
    const ok = D.RECS.filter((r, i) => r.opts[S8.pick[i]][1]).length;
    if (ok === 3) { S8.msg = ['Signed off. She can read it, and she knows what to do next.', '#1e6e4a']; sfx.good(); setTimeout(() => G.win(), 900); return; }
    G.rejects++; sfx.error(); G.penalty(90);
    S8.msg = [`She isn't convinced: ${ok} of 3 ${ok === 1 ? 'is' : 'are'} backed by the data. (−90 seconds)`, '#a4262c'];
  }
  const laptop = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, "Owner's laptop", 'Pour Decisions · Fleetwood', A.ESPRESSO);
      [['checks', `Dashboard checklist (${nDone()}/6)`], ['sign', 'Recommendation and sign-off']].forEach(([id, label], i) =>
        button(x, ui, 40 + i * 420, 94, 400, 60, label, 'tab' + id, () => { S8.tab = id; sfx.click(); }, S8.tab === id ? { ...on(A.ESPRESSO), size: 23 } : { size: 23, fg: A.ESPRESSO }));
      if (S8.tab === 'checks') {
        ORDER.forEach((k, i) => {
          const c = CHECKS[k], got = G.found[k], cx = 40 + (i % 3) * 513, cy = 176 + Math.floor(i / 3) * 396, cw = 493, ch = 380;
          card(x, cx, cy, cw, ch, got ? '#ffffff' : '#eceff1', got ? '#1e6e4a' : '#d0d6da');
          tag(x, cx + 22, cy + 38, got ? '✓ DONE' : `STATION ${i + 1}`, got ? '#1e6e4a' : '#cfd5d9', got ? '#fff' : '#5b6470', 'left', 19);
          wrap(x, c.title, cx + 22, cy + 96, cw - 44, 28, 35, got ? '#13232f' : '#6b7079', 700);
          wrap(x, got ? c.done : `Where: ${c.where}.`, cx + 22, cy + 186, cw - 44, 22, 30, got ? '#2a2a2a' : '#8a8f98', 500);
        });
      } else {
        D.RECS.forEach((r, i) => {
          const Y = 172 + i * 236;
          T(x, r.q, 40, Y + 10, 28, A.ESPRESSO, 800);
          r.opts.forEach(([t], j) => button(x, ui, 40 + j * 513, Y + 36, 493, 170, t, `r${i}${j}`, () => { S8.pick[i] = j; S8.msg = null; sfx.click(); },
            S8.pick[i] === j ? { ...on(A.ESPRESSO), size: 22, wrap: true } : { size: 22, wrap: true, fg: '#13232f' }));
        });
        button(x, ui, 40, 888, 520, 80, 'Sign it off', 'submit', submit, { ...on('#1e6e4a'), size: 30, weight: 800 });
        if (S8.msg) { rr(x, 580, 888, w - 620, 80, 12, S8.msg[1]); wrap(x, S8.msg[0], 580 + (w - 620) / 2, 916, w - 660, 22, 28, '#fff', 700, UI, 'center'); }
        else wrap(x, 'Opens once all six stations are done. Every choice has to be backed by the data. A rejected sign-off costs 90 seconds.', 600, 912, w - 640, 20, 27, '#6b6f78', 500);
      }
    },
  });

  // ================================================================== intro / win / lose / facilitator menu
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      x.fillStyle = A.ESPRESSO; x.fillRect(0, 0, w, h);
      x.fillStyle = A.ORANGE; x.fillRect(0, 0, w, 12);
      A.drawPDImage(x, w / 2 - 110, 40, 220);
      drawLogo(x, 40, 40, 170);
      T(x, 'FOUR CORNERS', w / 2, 310, 92, A.CREAM, 900, 'center', A.HEAD);
      fitT(x, `Pour Decisions · Fleetwood café, after closing · data pack for ${D.WEEK}`, w / 2, 372, 1400, 28, '#d9c2a3', 400, 'center');
      wrap(x, "She's read your report and signed off your approach. Now build the dashboard from the real data pack, all four sites, and tell her what to do next. She needs it by 08:00, and she won't use anything she can't read.", w / 2, 430, 1320, 28, 40, '#f3ebdc', 400, UI, 'center');
      rr(x, 160, 540, 1280, 150, 14, '#3d2c22');
      wrap(x, 'Start with the voicemail on the phone (right wall). Six stations around the café, one per part of the job: her questions, the data pack, the till, your laptop, the TV and the four corner banners.\nTick them all off on her laptop on the counter, then sign off your recommendation.', w / 2, 580, 1200, 24, 36, '#e8dccb', 400, UI, 'center');
      rr(x, 160, 708, 1280, 64, 14, '#21392f');
      fitT(x, 'Covers all three parts of assessment two: dashboard design, building the dashboard, and analysis and recommendations.', w / 2, 741, 1220, 23, '#bfe8cf', 600, 'center');
      button(x, ui, w / 2 - 220, 808, 440, 104, `START  (${fmt(G.total)})`, 'start', () => { sfx.unlock(); sfx.good(); G.start(); }, { bg: A.ORANGE, hover: '#dd7a4f', border: null, fg: '#ffffff', hoverFg: '#ffffff', size: 44, weight: 800, r: 16 });
      T(x, 'Facilitator menu: click the wall clock (left wall, above the cork board)', w - 40, h - 34, 20, '#a8927e', 400, 'right');
    },
  };
  const again = (x, ui, w, h, col) => button(x, ui, w / 2 - 180, h - 106, 360, 80, 'Play again', 'again', () => host.restart(), { bg: col, hover: '#ffffff', border: null, fg: '#000', size: 32, weight: 800, r: 14 });
  const win = {
    draw(x, ui, w, h) {
      x.fillStyle = A.ESPRESSO; x.fillRect(0, 0, w, h);
      x.fillStyle = MINT; x.fillRect(0, 0, w, 12);
      A.drawPDImage(x, 40, 30, 130);
      T(x, 'DASHBOARD SIGNED OFF', w / 2 + 40, 84, 66, '#9fe6c4', 900, 'center', A.HEAD);
      fitT(x, `She can read it, she trusts it, and she knows what to do on Monday. ${fmt(G.left)} to spare.`, w / 2 + 40, 148, 1300, 27, A.CREAM, 500, 'center');
      [['Time taken', fmt(G.elapsed)], ['Hints used', String(G.hints.size)], ['Penalties', G.penalties ? `${Math.round(G.penalties)}s` : 'none']].forEach(([k, v], i) => {
        const cx = 330 + i * 470;
        rr(x, cx - 200, 186, 400, 90, 14, '#3d2c22');
        fitT(x, k, cx, 212, 360, 21, '#d9c2a3', 500, 'center'); T(x, v, cx, 250, 34, '#ffffff', 700, 'center');
      });
      T(x, 'What you practised', 60, 322, 28, '#9fe6c4', 800);
      let by = 360;
      D.PRACTISED.forEach((t) => { by += wrap(x, '•  ' + t, 60, by, 700, 21, 28, '#f3ebdc') * 28 + 8; });
      T(x, 'How this links to assessment two', 820, 322, 28, '#9fe6c4', 800);
      let ly = 362;
      D.LINKS.forEach(([k, v]) => { tag(x, 820, ly, k, MINT, A.ESPRESSO, 'left', 19); ly += 30; ly += wrap(x, v, 820, ly, 720, 20, 27, '#e8dccb') * 27 + 22; });
      again(x, ui, w, h, '#9fe6c4');
    },
  };
  const lose = {
    draw(x, ui, w, h) {
      x.fillStyle = '#1e1411'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c3262c'; x.fillRect(0, 0, w, 12);
      T(x, 'EIGHT O\'CLOCK', w / 2, 120, 96, '#ff7a5a', 900, 'center', A.HEAD);
      fitT(x, "The doors open, the dashboard isn't ready, and she goes back to the accountant's once-a-year figure.", w / 2, 210, 1440, 30, '#f3d6cc', 500, 'center');
      ORDER.forEach((k, i) => {
        const cx = 800 + ((i % 3) - 1) * 440, cy = 290 + Math.floor(i / 3) * 130, v = G.found[k];
        rr(x, cx - 200, cy, 400, 110, 14, v ? '#1f3328' : '#3a1a14');
        fitT(x, CHECKS[k].title, cx, cy + 40, 360, 24, '#ffffff', 600, 'center');
        T(x, v ? 'Done' : 'Not done', cx, cy + 80, 23, v ? '#9fe6c4' : '#ff9a80', 700, 'center');
      });
      wrap(x, 'Every station here is a part of the assessment. Have another go, and see how far you can get without hints.', w / 2, 600, 1240, 28, 40, '#e8d0c8', 400, UI, 'center');
      again(x, ui, w, h, '#ff9a80');
    },
  };
  const S9 = { confirm: null, view: 'progress' };
  const ANSWERS = [
    ['1. Cork board', D.QUESTIONS.map(([q, dec, can]) => `${q.split(',')[0].replace(/\?$/, '')} → ${D.DECISIONS.find((d) => d[0] === dec)[1].toLowerCase()} · ${['yes', 'partly', 'no'][can]}`).join('\n')],
    ['2. Data pack', 'Fix: site names, item capitals, the split row, missing price, £ in prices, dates, supplier names and dates. Remove: X duplicates, zero quantities. Flag: 9,999, −2, future visits, no home site.'],
    ['3. Till (model)', 'Append · loyaltyId = customerId · expand visits · keep as "No loyalty ID" · Sites and Date tables'],
    ['4. Laptop (measures)', `Third formula each time (${D.gbp(D.SPEND, 2)} and ${D.pc(D.LOY, 1)}). Words: "takings after discounts ÷ transactions", "out of every 100 sales…"`],
    ['5. TV', 'Bar · Table or matrix · Card · Line. Layout: title, cards, main, supporting, detail, note (slots 1 to 6 in order).'],
    ['6. Four corners', D.STATEMENTS.map(([, a], i) => `${i + 1} ${['T', 'F', "Can't tell"][a]}`).join(' · ')],
    ['Sign-off', 'Staff 10:00 to 13:00 and weekends · stop judging on the yearly total · start recording costs per café'],
  ];
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#14100d'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Facilitator menu', 'for the person running the session', '#2e211a');
      T(x, `Time left ${fmt(G.left)}${host.isPaused() ? '  (PAUSED)' : ''}`, 60, 130, 36, '#ffffff', 700);
      const B = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 360, 180 + Math.floor(i / 2) * 120, 340, 96, label, id, fn, { bg: '#3d2c22', hover: '#56402f', border: null, fg: '#fff', hoverFg: '#fff', size: 25, ...st });
      B(0, host.isPaused() ? 'Resume timer' : 'Pause timer', 'pause', () => host.togglePause());
      B(1, 'Add 5 minutes', 'add', () => { G.left += 300; sfx.click(); });
      B(2, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      B(3, S9.confirm === 'restart' ? 'Click again to restart' : 'Restart game', 'restart', () => { if (S9.confirm === 'restart') host.restart(); else S9.confirm = 'restart'; }, S9.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      B(4, S9.view === 'answers' ? 'Hide answers' : S9.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (S9.view === 'answers') S9.view = 'progress'; else if (S9.confirm === 'ans') { S9.view = 'answers'; S9.confirm = null; } else S9.confirm = 'ans'; });
      B(5, 'Skip this group\'s next station', 'skip', () => { const k = ORDER.find((o) => !G.found[o]); if (k) { G.find(k); sfx.click(); } });
      rr(x, 800, 100, 760, 870, 14, '#1f1814');
      let y = 140;
      if (S9.view === 'answers') {
        ANSWERS.forEach(([k, v]) => { T(x, k, 830, y, 23, '#f2c879', 700); y += 26; y += wrap(x, v, 830, y, 700, 17, 22, '#ece2d4') * 22 + 12; });
      } else {
        T(x, 'Stations', 830, y, 28, '#f2c879', 700); y += 52;
        ORDER.forEach((k) => { fitT(x, `${CHECKS[k].title}: ${G.found[k] ? 'done' : '—'}`, 830, y, 700, 24, G.found[k] ? '#9fe6c4' : '#d9c9b8'); y += 46; });
        T(x, `Hints used: ${G.hints.size}`, 830, y + 14, 24, '#d9c9b8'); T(x, `Sign-offs rejected: ${G.rejects}`, 830, y + 58, 24, '#d9c9b8');
        wrap(x, 'All figures come from the real data pack after cleaning (one week, 31 Aug to 6 Sep 2026).', 830, y + 120, 700, 20, 27, '#a8927e');
      }
    },
    onClose() { S9.confirm = null; },
  };
  return { questions, shoebox, model, measures, charts, compare, phone, laptop, intro, win, lose, menu, say, S1, S2, S3, S4, S5, S6, S8 };
}
