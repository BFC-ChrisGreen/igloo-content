// Final Draft: the station screens. Each app draws onto a 1600 x 1000 canvas and registers clickable
// regions. Everything works with the mouse alone.
//
// Part 1 (the night before the draft): six stations, each one part of Ellie's dissertation, then the submission.
// Part 2 (the poster event): the external examiner's questions.
import { rr, T, fitT, wrap, UI } from './util.js';
import * as A from './art.js';
import * as D from './data.js';
import { drawLogo } from './logo.js';

const NAVY = A.NAVY, TEAL = A.TEAL, MINT = A.MINT, GOLD = A.GOLD;
const RED = '#a4262c', GREEN = '#1e6e4a', INDIGO = '#33406a';
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function titleBar(x, w, text, sub = '', bg = NAVY) {
  x.fillStyle = bg; x.fillRect(0, 0, w, 72);
  x.fillStyle = A.CORAL; x.fillRect(0, 72, w, 6);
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
    let s2 = sz, n2 = wrap(x, label, 0, 0, W - 28, s2, s2 * 1.22, null, wt, font);
    const maxL = st.maxLines || Math.max(1, Math.floor((H - 10) / (sz * 1.22)));
    while (n2 > maxL && s2 > 12) { s2 -= 1; n2 = wrap(x, label, 0, 0, W - 28, s2, s2 * 1.22, null, wt, font); }
    wrap(x, label, st.left ? X + 14 : X + W / 2, Y + H / 2 - (n2 - 1) * s2 * 0.61 + 1, W - 28, s2, s2 * 1.22, fg, wt, font, st.left ? 'left' : 'center');
  } else fitT(x, label, X + W / 2, Y + H / 2 + 1, W - 20, sz, fg, wt, 'center', font);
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
function brief(x, X, Y, W, text, col = '#e6f2f3', edge = '#b3d4d8') {
  const n = wrap(x, text, 0, 0, W - 40, 20, 27, null, 500);
  rr(x, X, Y, W, n * 27 + 22, 10, col, edge, 2);
  wrap(x, text, X + 20, Y + 25, W - 40, 20, 27, '#1d2b33', 500);
  return n * 27 + 22;
}
const tabs = (x, ui, list, cur, set, Y = 92, col = NAVY) => list.forEach(([id, label], i) =>
  button(x, ui, 30 + i * 390, Y, 376, 54, label, 'tab' + id, () => set(id), cur === id ? { ...on(col), size: 21 } : { size: 21, fg: col }));

// a paragraph shrunk until it fits its box, centred vertically
function fitWrap(x, text, X, Y, W, H, size, col, wt = 500, align = 'left') {
  let s = size, n = wrap(x, text, 0, 0, W, s, s * 1.25, null, wt);
  while (n * s * 1.25 > H && s > 11) { s -= 1; n = wrap(x, text, 0, 0, W, s, s * 1.25, null, wt); }
  wrap(x, text, align === 'center' ? X + W / 2 : X, Y + H / 2 - (n - 1) * s * 0.625 + 1, W, s, s * 1.25, col, wt, UI, align);
}

export const CHECKS = {
  ethics: { title: 'Proposal and ethics', where: 'The ethics form, on the desk with the folders' },
  plan: { title: 'Aims, objectives and plan', where: 'The whiteboard, in front' },
  lit: { title: 'Literature review', where: 'The notice board, behind' },
  method: { title: 'Methodology', where: 'The laptop on the desk by the windows' },
  pilot: { title: 'Pilot study', where: 'The flipchart, behind on the right' },
  write: { title: 'Results to reflection', where: 'The printed chapters, by the printer' },
};
export const ORDER = ['ethics', 'plan', 'lit', 'method', 'pilot', 'write'];
export const HINTS = [
  ['ethics', 'Ethics form', ['Four rules: do no harm (including embarrassment), consent (parents for under-18s), the right to withdraw at any time, and anonymous, securely stored data.', 'Volunteers, in the app · adults only · withdraw any time · codes and college storage · grouped results · add a risk assessment.']],
  ['plan', 'Whiteboard', ['One aim (the purpose), then objectives that are specific, measurable and dated. The deadlines are in the brief.', 'Aim: "To find out whether..." · objectives: build, compare, review · vague: "completely safe", "learn a lot". Order: proposal, ethics fixes, lit review, methodology, chapters 3-5, results, formative, final.']],
  ['lit', 'Notice board', ['Ask: who wrote it, has anyone checked it, and could they be biased? Old isn\'t bad: classic papers count.', 'Strong: journal, 2006 classic, NCSC · with care: vendor white paper, preprint · don\'t rely: anonymous blog, Wikipedia. The critical paragraph is the one comparing two studies.']],
  ['method', 'Methodology', ['The problem domain is about a page: the need, the question and the scope. Match the analysis to the kind of data.', 'Keep the first three, move the rest · paired · two-group · medians · themes · analysis, design, implementation, testing in order.']],
  ['pilot', 'Flipchart', ['The pilot is there to find problems before the real study: bias, practice effects, leading questions, length, data, bugs.', 'Every department · two matched email sets · neutral question · 15 minutes · college survey tool · fix the phone layout.']],
  ['write', 'Printed chapters', ['Results: what you found. Discussion: what it means. Conclusion: did it answer the question. Recommendations: future work. Reflection: "I".', 'Table and figure: results · Lee and Patel, three lower scores: discussion · "not conclusive": conclusion · six months, text messages: recommendations · "I underestimated": reflection · "brilliant", "new result": cut it.']],
  ['submit', 'Submitting', ['This brief allows AI for limited support only: spelling and grammar, planning, ideas for research. A declaration names the tool, the purpose and how the output was checked.', 'Allowed: the first three · declaration: the Copilot one · hand in: the Word document, the zipped folder or link, the poster.']],
  ['viva', 'Poster event', ['The best answers are honest about limitations and link back to the literature and the design.', 'Control group · volunteers, one college · literature on short practice · consent and realism · live demo · recruit earlier.']],
];
globalThis.__REMOTE_HINTS = HINTS;
const VOICEMAIL = "Hi, it's Ellie. I'm so sorry, I didn't know who else to call. My laptop crashed tonight and my dissertation file's corrupted. The full draft has to be on Canvas by ten tomorrow morning. Everything I've got is round the project room, and Dr Kerr has been through all of it in red pen. My ethics form's on the desk with the folders. My plan's on the whiteboard. My sources are on the notice board, my methodology's on the laptop by the windows, the pilot study's on the flipchart, and my chapters are printed out by the printer. Can you fix each part, and put it back together on my laptop on my desk? Then check the A I declaration before you submit it. Hints are on this phone. Thank you so much.";

export function createGame(totalMinutes) {
  const G = {
    total: totalMinutes * 60, left: totalMinutes * 60, started: false, over: false, won: false,
    found: {}, hints: new Set(), penalties: 0, elapsed: 0, listeners: {},
    phase: 'group', step: 0, log: [], mistakes: [],
    on(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
    emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); },
    start() { if (!this.started) { this.started = true; this.emit('start'); } },
    penalty(s) { if (this.over) return; this.left -= s; this.penalties += s; this.emit('penalty', s); },
    find(k) { if (this.found[k] || this.over) return; this.found[k] = true; this.emit('find', k); },
    openCase() { if (this.phase !== 'group' || this.over) return; this.phase = 'case'; this.emit('case'); },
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
    const n = wrap(x, toast.text, 0, 0, w - 160, 24, 32, null, 600), bh = n * 32 + 32, y = h - 16 - bh;
    rr(x, 40, y, w - 80, bh, 14, toast.col);
    wrap(x, toast.text, w / 2, y + bh / 2 - (n - 1) * 16 + 1, w - 160, 24, 32, '#ffffff', 600, UI, 'center');
  };
  // any click clears the banner, so it never hides a button for long
  const withToast = (app) => {
    const d = app.draw;
    app.draw = (x, ui, w, h) => {
      const u = Object.create(ui); u.region = (X, Y, W, H, id, fn) => ui.region(X, Y, W, H, id, fn && ((...a) => { toast = null; return fn(...a); }));
      d(x, u, w, h); drawToast(x, w, h);
    };
    app.live = true; return app;
  };
  const wrong = (msg, secs = 30) => { sfx.error(); G.penalty(secs); say(`${msg}  (−${secs} seconds)`, RED, 10); };
  const right = (msg) => { sfx.key(); say(msg, GREEN, 7); };
  const done = (k) => { G.find(k); sfx.good(); say(`Done: ${CHECKS[k].title}. It's back in Ellie's dissertation, on her laptop.`, GREEN, 8); };
  const bg = (x, w, h) => { x.fillStyle = A.PALE; x.fillRect(0, 0, w, h); };
  const all = (arr, st) => arr.every((_, i) => st[i] !== undefined);

  // rows of choices: each row is a statement on the left and option buttons on the right
  function rows(x, ui, w, { id, y0, rh, items, st, text, labels, cols, pick, tw = 600, fs = 20, bs = 17, sub }) {
    items.forEach((it, i) => {
      const Y = y0 + i * rh, a = st[i], fin = a !== undefined;
      card(x, 30, Y, w - 60, rh - 8, fin ? '#f1f8f4' : '#ffffff', fin ? '#9fcfb5' : '#d6dde3');
      const s = sub && sub(it, i);
      if (s) { tag(x, 48, Y + 22, s[0], s[1], '#fff', 'left', 13); fitWrap(x, text(it, i), 48, Y + 36, tw, rh - 52, fs, '#13232f', 600); }
      else fitWrap(x, text(it, i), 48, Y + 6, tw, rh - 20, fs, '#13232f', 600);
      const L = labels(it, i), bx = 48 + tw + 20, bw = (w - 30 - bx - 14 - (L.length - 1) * 10) / L.length;
      L.forEach((lab, j) => {
        const c = cols ? cols[j % cols.length] : NAVY;
        button(x, ui, bx + j * (bw + 10), Y + 9, bw, rh - 26, lab, `${id}${i}_${j}`, () => pick(i, j),
          a === j ? { ...on(c === NAVY ? GREEN : c), size: bs, wrap: true } : fin ? { ...quiet, size: bs, wrap: true } : { size: bs, wrap: true, fg: c, border: cols ? c : '#cfd8de' });
      });
    });
  }

  // ================================================================== 1. ethics form
  const S1 = { st: {} };
  const ethics = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Proposal and ethics', 'Ellie\'s ethics form · six things Dr Kerr circled in red', INDIGO);
      fitT(x, 'For each line Ellie wrote, choose the fix that makes the study ethical. Deadline: 16 October, amendments by 30 October.', 40, 104, w - 80, 20, '#33424d', 600);
      rows(x, ui, w, { id: 'e', y0: 124, rh: 143, items: D.ETHICS, st: S1.st, text: (e) => `"${e[0]}"`, labels: (e) => e[2], sub: (e) => [e[1].toUpperCase(), '#b8322b'], tw: 470, fs: 19, bs: 16,
        pick(i, j) {
          if (S1.st[i] !== undefined || G.found.ethics) return;
          const [, rule, , ans, why] = D.ETHICS[i];
          if (j !== ans) { wrong(`That doesn't fix it. Think about ${rule.toLowerCase()}.`); return; }
          S1.st[i] = j; right(why);
          if (all(D.ETHICS, S1.st)) done('ethics');
        } });
    },
  });

  // ================================================================== 2. whiteboard: aims, objectives and the year's plan
  const S2 = { tab: 'aims', aim: {}, k: 0 };
  const plan = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Aims, objectives and plan', 'the whiteboard · planning with her supervisor', INDIGO);
      tabs(x, ui, [['aims', `1. Aim or objective?  ${Object.keys(S2.aim).length}/6`], ['ms', `2. The year's deadlines  ${S2.k}/8`]], S2.tab, (id) => { S2.tab = id; sfx.click(); }, 92, INDIGO);
      if (S2.tab === 'aims') {
        rows(x, ui, w, { id: 'o', y0: 168, rh: 132, items: D.AIMS, st: S2.aim, text: (a) => a[0], labels: () => D.AIM_TYPES, cols: [INDIGO, '#2f7a4e', '#9b3a2e'], tw: 640, fs: 21, bs: 18,
          pick(i, j) {
            if (S2.aim[i] !== undefined || G.found.plan) return;
            if (j !== D.AIMS[i][1]) { wrong('Look again: the overall purpose, a specific measurable step, or something nobody could plan or measure?'); return; }
            S2.aim[i] = j; right(D.AIMS[i][2]);
            if (all(D.AIMS, S2.aim) && S2.k < 8) setTimeout(() => { S2.tab = 'ms'; }, 1200);
            finish2();
          } });
        return;
      }
      fitT(x, 'Click the stages in the order they\'re due. Each one goes on the whiteboard with its date.', 40, 176, w - 80, 21, '#33424d', 600);
      // the timeline so far
      const tx = 40, tw2 = w - 80, step = tw2 / 8;
      x.fillStyle = '#c3cbd0'; x.fillRect(tx, 262, tw2, 6);
      D.MILESTONES.forEach(([what, date], i) => {
        const X = tx + i * step + step / 2, ok = i < S2.k;
        x.fillStyle = ok ? (i === 6 ? A.CORAL : INDIGO) : '#c3cbd0'; x.beginPath(); x.arc(X, 265, 14, 0, 7); x.fill();
        if (ok) { fitT(x, date, X, 232, step - 10, 18, i === 6 ? A.CORAL : INDIGO, 800, 'center'); fitWrap(x, what, X - step / 2 + 6, 290, step - 12, 74, 15, '#22303a', 600, 'center'); }
      });
      D.MILESTONE_SHUFFLE.forEach((m, n) => {
        const X = 30 + (n % 2) * 775, Y = 392 + Math.floor(n / 2) * 140, placed = m < S2.k;
        button(x, ui, X, Y, 765, 124, D.MILESTONES[m][0], 'ms' + m, () => pickMs(m), placed ? { ...quiet, size: 24 } : { size: 24, fg: INDIGO, border: '#b8c0d8' });
        if (placed) tag(x, X + 750, Y + 26, D.MILESTONES[m][1], INDIGO, '#fff', 'right', 15);
      });
    },
  });
  function pickMs(m) {
    if (m < S2.k || G.found.plan) return;
    if (m !== S2.k) { wrong(`Not yet: "${D.MILESTONES[m][0]}" is due later. What comes before it?`); return; }
    S2.k++; sfx.key(); room.redrawBoard(S2.k);
    if (S2.k === 7) say('19 March: tonight. The full formative draft goes on Canvas, and Dr Kerr\'s feedback comes before the final version.', GREEN, 7);
    finish2();
  }
  function finish2() { if (all(D.AIMS, S2.aim) && S2.k === 8) done('plan'); }

  // ================================================================== 3. notice board: the literature
  const S3 = { tab: 'src', src: {}, crit: null };
  const lit = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Literature review', 'the notice board · reliable sources, read critically', INDIGO);
      tabs(x, ui, [['src', `1. Can she trust it?  ${Object.keys(S3.src).length}/7`], ['crit', `2. Writing critically${S3.crit !== null ? '  ✓' : ''}`]], S3.tab, (id) => { S3.tab = id; sfx.click(); }, 92, INDIGO);
      if (S3.tab === 'src') {
        rows(x, ui, w, { id: 's', y0: 160, rh: 118, items: D.SOURCES, st: S3.src, text: (s) => s[0], labels: () => D.SOURCE_TYPES, cols: ['#2f7a4e', '#a26b00', '#9b3a2e'], tw: 700, fs: 21, bs: 19,
          pick(i, j) {
            if (S3.src[i] !== undefined || G.found.lit) return;
            if (j !== D.SOURCES[i][1]) { wrong('Ask: who wrote it, has anyone checked it, and could they be biased?'); return; }
            S3.src[i] = j; right(D.SOURCES[i][2]); room.redrawNotice({ ...S3.src });
            if (all(D.SOURCES, S3.src) && S3.crit === null) setTimeout(() => { S3.tab = 'crit'; }, 1200);
            finish3();
          } });
        return;
      }
      fitT(x, 'Three versions of the same paragraph. Which one belongs in Ellie\'s literature review?', 40, 176, w - 80, 21, '#33424d', 600);
      D.CRITIQUE.forEach(([t, ok, why], i) => {
        const Y = 200 + i * 236, pickd = S3.crit === i;
        const hov = ui.region(30, Y, w - 60, 220, 'c' + i, () => pickCrit(i));
        rr(x, 30, Y, w - 60, 220, 12, pickd ? '#e7f4ea' : hov && S3.crit === null ? '#f5f7fb' : '#ffffff', pickd ? GREEN : '#d6dde3', pickd ? 4 : 2);
        tag(x, 52, Y + 30, `Version ${'ABC'[i]}`, INDIGO, '#fff', 'left', 15);
        fitWrap(x, t, 52, Y + 52, w - 120, pickd ? 120 : 150, 23, '#13232f', 500);
        if (pickd) wrap(x, '✓ ' + why, 52, Y + 194, w - 120, 18, 22, GREEN, 700);
      });
    },
  });
  function pickCrit(i) {
    if (S3.crit !== null || G.found.lit) return;
    if (!D.CRITIQUE[i][1]) { wrong(D.CRITIQUE[i][2]); return; }
    S3.crit = i; sfx.key(); finish3();
  }
  function finish3() { if (all(D.SOURCES, S3.src) && S3.crit !== null) done('lit'); }

  // ================================================================== 4. methodology
  const S4 = { tab: 'dom', dom: {}, data: {}, sdlc: {} };
  const method = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Methodology', 'the laptop by the windows · Chapter 2', INDIGO);
      tabs(x, ui, [['dom', `1. Problem domain  ${Object.keys(S4.dom).length}/6`], ['data', `2. Analysis  ${Object.keys(S4.data).length}/4`], ['sdlc', `3. The lifecycle  ${Object.keys(S4.sdlc).length}/4`]], S4.tab, (id) => { S4.tab = id; sfx.click(); }, 92, INDIGO);
      if (S4.tab === 'dom') {
        fitT(x, 'Her problem domain runs to three pages. It should be about one. What stays?', 40, 176, w - 80, 21, '#33424d', 600);
        rows(x, ui, w, { id: 'd', y0: 196, rh: 132, items: D.DOMAIN, st: S4.dom, text: (d, i) => d[0] + (S4.dom[i] === 1 ? `  → ${d[2]}` : ''), labels: () => ['Keep it in the problem domain', 'Move it elsewhere'], cols: ['#2f7a4e', '#a26b00'], tw: 800, fs: 21, bs: 19,
          pick(i, j) {
            if (S4.dom[i] !== undefined || G.found.method) return;
            const [, keep, where, why] = D.DOMAIN[i];
            if ((j === 0) !== keep) { wrong(keep ? `That one stays: ${why.toLowerCase()}` : `That belongs in the ${where.toLowerCase()}.`); return; }
            S4.dom[i] = j; right(why); finish4();
          } });
      } else if (S4.tab === 'data') {
        fitT(x, 'Ellie collects four kinds of data. How should each be analysed?', 40, 176, w - 80, 21, '#33424d', 600);
        rows(x, ui, w, { id: 'a', y0: 196, rh: 190, items: D.DATA, st: S4.data, text: (d) => d[0], labels: () => D.ANALYSIS, cols: [INDIGO, '#1f6fa8', '#7a5fa0', '#a26b00'], tw: 420, fs: 23, bs: 19,
          pick(i, j) {
            if (S4.data[i] !== undefined || G.found.method) return;
            if (j !== D.DATA[i][1]) { wrong('Think about the kind of data: the same people twice, two separate groups, ratings, or words?'); return; }
            S4.data[i] = j; right(D.DATA[i][2]); finish4();
          } });
      } else {
        fitT(x, 'The brief asks for evidence of each stage of the development lifecycle. Which stage is each piece of evidence from?', 40, 176, w - 80, 21, '#33424d', 600);
        rows(x, ui, w, { id: 'l', y0: 196, rh: 190, items: D.EVIDENCE, st: S4.sdlc, text: (d) => d[0], labels: () => D.SDLC, cols: [INDIGO, '#1f6fa8', '#7a5fa0', '#2f7a4e'], tw: 520, fs: 23, bs: 21,
          pick(i, j) {
            if (S4.sdlc[i] !== undefined || G.found.method) return;
            if (j !== D.EVIDENCE[i][1]) { wrong('Which stage produces that: working out what\'s needed, planning it, building it, or checking it?'); return; }
            S4.sdlc[i] = j; sfx.key(); finish4();
          } });
      }
    },
  });
  function finish4() {
    const d = all(D.DOMAIN, S4.dom), a = all(D.DATA, S4.data), l = all(D.EVIDENCE, S4.sdlc);
    if (d && a && l) { done('method'); return; }
    const nextTab = !d ? 'dom' : !a ? 'data' : 'sdlc';
    if (nextTab !== S4.tab && ((S4.tab === 'dom' && d) || (S4.tab === 'data' && a) || (S4.tab === 'sdlc' && l))) setTimeout(() => { S4.tab = nextTab; }, 1200);
  }

  // ================================================================== 5. flipchart: the pilot study
  const S5 = { st: {} };
  const pilot = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Pilot study', 'the flipchart · Chapters 3 to 5', INDIGO);
      fitT(x, 'Ellie piloted her test and app with five colleagues. Choose the amendment for each problem before the real study.', 40, 104, w - 80, 20, '#33424d', 600);
      rows(x, ui, w, { id: 'p', y0: 124, rh: 143, items: D.PILOT, st: S5.st, text: (p) => p[0], labels: (p) => p[1], tw: 470, fs: 20, bs: 16,
        pick(i, j) {
          if (S5.st[i] !== undefined || G.found.pilot) return;
          const [, , ans, why] = D.PILOT[i];
          if (j !== ans) { wrong(`That doesn't solve it. ${why}`); return; }
          S5.st[i] = j; right(why); room.redrawFlip({ ...Object.fromEntries(Object.keys(S5.st).map((k) => [k, true])) });
          if (all(D.PILOT, S5.st)) done('pilot');
        } });
    },
  });

  // ================================================================== 6. the printer: which chapter?
  const S6 = { st: {} };
  const CH = D.CHAPTERS;
  const write = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Results to reflection', 'the printed chapters · which chapter does each paragraph belong in?', INDIGO);
      rows(x, ui, w, { id: 'w', y0: 90, rh: 90, items: D.PARAS, st: S6.st, text: (p) => p[0], labels: () => CH.map((c) => c.name), cols: CH.map((c) => c.col), tw: 600, fs: 18, bs: 15,
        pick(i, j) {
          if (S6.st[i] !== undefined || G.found.write) return;
          const ans = CH.findIndex((c) => c.id === D.PARAS[i][1]);
          if (j !== ans) { wrong(`Look again. ${CH[j].name} is for: ${CH[j].rule.charAt(0).toLowerCase() + CH[j].rule.slice(1)}`); return; }
          S6.st[i] = j; right(D.PARAS[i][2]);
          if (all(D.PARAS, S6.st)) done('write');
        } });
    },
  });

  // ================================================================== phone: voicemail and hints
  const S7 = { tab: 'vm', played: false };
  const phone = {
    live: true,
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Project room phone', 'messages and hints', INDIGO);
      [['vm', S7.played ? 'Voicemail' : 'Voicemail (1 new)'], ['hints', 'Hints']].forEach(([id, label], i) =>
        button(x, ui, 40 + i * 330, 94, 310, 60, label, 'tab' + id, () => { S7.tab = id; sfx.click(); }, S7.tab === id ? { ...on(INDIGO), size: 24 } : { size: 24, fg: INDIGO }));
      if (S7.tab === 'vm') {
        card(x, 40, 176, w - 80, 790, '#ffffff');
        A.drawCollegeLogo(x, 70, 200, 300);
        T(x, 'Ellie (mobile)  ·  Thursday 21:40', 420, 236, 28, INDIGO, 700);
        button(x, ui, 420, 270, 300, 64, '▶  Play message', 'play', () => { S7.played = true; sfx.click(); sfx.stopVoice(); sfx.speak('voicemail', { always: true }); }, { ...on(A.CORAL), size: 26 });
        wrap(x, '"' + VOICEMAIL.replace('A I', 'AI') + '"', 80, 400, w - 180, 23, 33, '#2a2a2a');
      } else {
        HINTS.forEach(([id, name, hs], i) => {
          const cx = 30 + (i % 4) * 390, cy = 168 + Math.floor(i / 4) * 404, cw = 380, ch = 396;
          card(x, cx, cy, cw, ch, '#ffffff');
          const fin = id === 'viva' ? G.won : id === 'submit' ? G.phase === 'case' : G.found[id];
          fitT(x, name, cx + 18, cy + 34, fin ? cw - 110 : cw - 36, 24, INDIGO, 800);
          if (fin) tag(x, cx + cw - 14, cy + 34, 'Done', '#dff3e6', GREEN, 'right', 16);
          let y = cy + 64;
          hs.forEach((txt, k) => {
            const key = id + k;
            if (G.hints.has(key)) { y += wrap(x, `${k + 1}. ${txt}`, cx + 18, y + 12, cw - 36, 15, 20, '#2a2a2a') * 20 + 10; }
            else if (k === 0 || G.hints.has(id + (k - 1))) {
              button(x, ui, cx + 18, y, 210, 50, k ? 'Hint 2 (−30 s)' : 'Show hint 1', 'h' + key, () => { G.hints.add(key); sfx.click(); if (k) G.penalty(30); }, { bg: '#eceef6', hover: '#dde1f0', border: '#b8c0d8', fg: INDIGO, size: 19 });
              y += 62;
            }
          });
        });
        T(x, `Hints used: ${G.hints.size}. The first hint for each is free. The second costs 30 seconds.`, w - 40, h - 14, 18, '#5b6470', 500, 'right');
      }
    },
  };

  // ================================================================== Ellie's laptop: the dissertation, AI use, submitting
  const pickedOpt = (rowsArr, st, k) => rowsArr.map((r, i) => (st[i] !== undefined ? r[k][st[i]] : null));
  const notesOf = {
    ethics: () => D.ETHICS.map((e, i) => `${e[1]}: ${S1.st[i] !== undefined ? e[2][S1.st[i]] : '?'}`),
    plan: () => [`Aim: ${D.AIMS[0][0]}`, ...D.AIMS.filter((a) => a[1] === 1).map((a) => 'Objective: ' + a[0]), ...D.MILESTONES.slice(0, S2.k).map(([m, d]) => `${d}: ${m}`)],
    lit: () => [...D.SOURCES.map((s, i) => `${D.SOURCE_TYPES[S3.src[i] ?? s[1]]}: ${s[0]}`), 'Written critically: compare sources, question methods, draw reasoned conclusions.'],
    method: () => [...D.DOMAIN.filter((d) => d[1]).map((d) => d[0]), ...D.DATA.map((d) => `${d[0]}: ${D.ANALYSIS[d[1]]}`), ...D.EVIDENCE.map((e) => `${D.SDLC[e[1]]}: ${e[0]}`)],
    pilot: () => pickedOpt(D.PILOT, S5.st, 1).map((a, i) => `${D.PILOT[i][0]} → ${a ?? '?'}`),
    write: () => CH.filter((c) => c.id !== 'cut').map((c) => `${c.name}: ${D.PARAS.filter((p) => p[1] === c.id).map((p) => p[0]).join(' ')}`),
  };
  function drawDiss(x, X, Y, W, H) {
    const parts = D.NOTE_PARTS, ch = H / parts.length;
    parts.forEach(([k, name, about], i) => {
      const by = Y + i * ch, bh = ch - 8, isDone = G.found[k];
      rr(x, X, by, W, bh, 10, isDone ? '#ffffff' : '#eceff1', isDone ? GREEN : '#d0d6da', 2);
      tag(x, X + 14, by + 24, isDone ? '✓' : String(i + 1), isDone ? GREEN : '#cfd5d9', isDone ? '#fff' : '#5b6470', 'left', 15);
      fitT(x, name, X + 58, by + 25, W - 80, 21, isDone ? '#13232f' : '#6b7079', 800);
      x.save(); x.beginPath(); x.rect(X, by, W, bh - 4); x.clip();
      if (!isDone) wrap(x, `${about}. Where: ${CHECKS[k].where.toLowerCase()}.`, X + 24, by + 54, W - 48, 16, 21, '#8a8f98', 500);
      else { let ly = by + 52; for (const l of notesOf[k]()) ly += wrap(x, '• ' + l, X + 24, ly, W - 48, 13, 16, '#2a2a2a', 500) * 16; }
      x.restore();
    });
  }
  const nDone = () => ORDER.filter((k) => G.found[k]).length;
  const S8 = { tab: 'diss', ai: {}, decl: null, deliv: new Set(), msg: null };
  const aiDone = () => all(D.AI_USES, S8.ai) && S8.decl !== null;
  const notes = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Ellie\'s dissertation', 'her laptop · full formative draft, due on Canvas at 10am tomorrow', INDIGO);
      tabs(x, ui, [['diss', `1. The dissertation  ${nDone()}/6`], ['ai', `2. AI use${aiDone() ? '  ✓' : ''}`], ['sub', '3. Submit']], S8.tab, (id) => { S8.tab = id; S8.msg = null; sfx.click(); }, 90, INDIGO);
      if (S8.tab === 'diss') { drawDiss(x, 30, 160, w - 60, 820); return; }
      if (S8.tab === 'ai') {
        card(x, 30, 158, w - 60, 66, '#eef0f8', '#c9cfe4');
        fitWrap(x, 'This brief: "AI use is permitted for limited support only": spelling, grammar and clarity, planning or structuring, and ideas or prompts for her own research. All use must be declared.', 48, 162, w - 96, 58, 18, INDIGO, 600);
        D.AI_USES.forEach(([t], i) => {
          const X = 30 + (i % 2) * 775, Y = 236 + Math.floor(i / 2) * 84, a = S8.ai[i];
          card(x, X, Y, 765, 76, a !== undefined ? '#f1f8f4' : '#ffffff', a !== undefined ? '#9fcfb5' : '#d6dde3');
          fitWrap(x, t, X + 16, Y + 4, 395, 68, 18, '#13232f', 600);
          [['Allowed', true], ['Not allowed', false]].forEach(([lab, v], j) => button(x, ui, X + 425 + j * 168, Y + 10, 160, 56, lab, `ai${i}_${j}`, () => pickAi(i, v),
            a === v ? { ...on(v ? '#2f7a4e' : '#b8322b'), size: 18 } : a !== undefined ? { ...quiet, size: 18 } : { size: 18, fg: v ? '#2f7a4e' : '#9b3a2e' }));
        });
        fitT(x, 'Which declaration should Ellie write?', 40, 588, w - 80, 21, INDIGO, 800);
        D.DECLARATIONS.forEach(([t], i) => {
          const Y = 606 + i * 126, p = S8.decl === i;
          button(x, ui, 30, Y, w - 60, 116, t, 'decl' + i, () => pickDecl(i), p ? { ...on(GREEN), size: 19, wrap: true, left: true } : S8.decl !== null ? { ...quiet, size: 19, wrap: true, left: true } : { size: 19, wrap: true, left: true });
        });
        return;
      }
      // submit
      fitT(x, 'In April, what does Ellie hand in on Canvas? Pick every one that\'s needed.', 40, 180, w - 80, 21, INDIGO, 800);
      D.DELIVERABLES.forEach(([t], i) => {
        const X = 30 + (i % 2) * 775, Y = 200 + Math.floor(i / 2) * 104, sel = S8.deliv.has(i);
        const hov = ui.region(X, Y, 765, 92, 'dv' + i, () => { if (G.phase !== 'group') return; if (sel) S8.deliv.delete(i); else S8.deliv.add(i); sfx.click(); S8.msg = null; });
        rr(x, X, Y, 765, 92, 10, sel ? '#e8ebf6' : hov ? '#f5f7fb' : '#ffffff', sel ? INDIGO : '#d6dde3', sel ? 4 : 2);
        rr(x, X + 20, Y + 28, 36, 36, 6, sel ? INDIGO : '#ffffff', INDIGO, 3); if (sel) T(x, '✓', X + 38, Y + 47, 26, '#fff', 800, 'center');
        fitWrap(x, t, X + 74, Y + 6, 670, 80, 20, '#13232f', 600);
      });
      const chk = [[`All six parts rebuilt (${nDone()} of 6)`, nDone() === 6], ['AI use checked and declared', aiDone()], ['What goes on Canvas', null]];
      chk.forEach(([t, ok], i) => { const Y = 540 + i * 56; x.fillStyle = ok ? MINT : ok === false ? '#c3cbd0' : '#c3cbd0'; x.beginPath(); x.arc(56, Y, 16, 0, 7); x.fill(); if (ok) T(x, '✓', 56, Y + 1, 20, '#fff', 800, 'center'); fitT(x, t, 86, Y + 1, 700, 21, '#13232f', 600); });
      button(x, ui, 30, 720, 620, 100, G.phase === 'group' ? 'Submit the formative draft' : 'Submitted', 'submit', submit, G.phase === 'group' ? { ...on(GREEN), size: 32, weight: 800 } : { ...quiet, size: 28 });
      if (S8.msg) { rr(x, 670, 720, w - 700, 100, 12, S8.msg[1]); fitWrap(x, S8.msg[0], 690, 724, w - 740, 92, 21, '#fff', 700, 'center'); }
      else fitWrap(x, 'Submitting tonight\'s draft moves on to the poster event in April, with the external examiner.', 690, 724, w - 740, 92, 20, '#5b6470', 500);
    },
  });
  function pickAi(i, v) {
    if (S8.ai[i] !== undefined || G.phase !== 'group') return;
    const [, ok, why] = D.AI_USES[i];
    if (v !== ok) { wrong(why); return; }
    S8.ai[i] = v; right(why);
  }
  function pickDecl(i) {
    if (S8.decl !== null || G.phase !== 'group') return;
    const [, ok, why] = D.DECLARATIONS[i];
    if (!ok) { wrong(why); return; }
    S8.decl = i; right(why);
  }
  function submit() {
    if (G.phase !== 'group' || G.over) return;
    if (nDone() < ORDER.length) { S8.msg = [`Rebuild all six parts first (${nDone()} of 6 done).`, '#8a5a00']; sfx.error(); return; }
    if (!aiDone()) { S8.msg = ['Check the AI use and choose the declaration first (tab 2).', '#8a5a00']; sfx.error(); return; }
    const want = D.DELIVERABLES.map((d, i) => d[1] ? i : -1).filter((i) => i >= 0);
    const ok = want.every((i) => S8.deliv.has(i)) && S8.deliv.size === want.length;
    if (!ok) { S8.msg = ['Not quite: one Word document in the house style, the artefact, and the poster. Nothing with names in it.', RED]; wrong('Check what goes on Canvas.'); return; }
    S8.msg = ['Submitted at 09:12. Now, the poster event...', GREEN]; sfx.good();
    setTimeout(() => G.openCase(), 1400);
  }

  // ================================================================== part 2: the poster event
  const S9 = { answered: false, outcome: null, tries: 0 };
  function answer(j) {
    const st = D.VIVA[G.step];
    if (!st || S9.answered || G.over) return;
    const [text, ok, why] = st.opts[j];
    if (!ok) { S9.tries++; G.mistakes.push([st.say, why]); wrong(why, 30); return; }
    S9.answered = true; S9.outcome = why; sfx.good();
    G.log.push({ at: st.at, who: st.who, q: st.say, a: text, why, first: S9.tries === 0 });
    if (G.step === D.VIVA.length - 1) setTimeout(() => G.win(), 2600);
  }
  function next() {
    if (!S9.answered || G.over) return;
    G.step++; S9.answered = false; S9.outcome = null; S9.tries = 0; sfx.click();
    G.emit('step', G.step);
  }
  const caseApp = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#141a2e'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'The poster event', 'after the final submission · April 2027', INDIGO);
      const st = D.VIVA[Math.min(G.step, D.VIVA.length - 1)];
      D.VIVA.forEach((q, i) => {
        const X = 30 + i * 143, past = i < G.step || (i === G.step && S9.answered), cur = i === G.step;
        rr(x, X, 92, 133, 52, 10, past ? '#1f5a3c' : cur ? INDIGO : '#232a42', cur ? '#ffb48a' : null, 2);
        fitT(x, q.at, X + 66, 119, 110, 20, past || cur ? '#ffffff' : '#7b86a8', 700, 'center');
      });
      fitT(x, `Question ${Math.min(G.step + 1, D.VIVA.length)} of ${D.VIVA.length}`, 1040, 119, 120, 20, '#b4bdd8', 600, 'right');
      card(x, 30, 162, 1010, 230, '#1c233a', '#323c5e');
      x.fillStyle = st.who.startsWith('Dr') ? TEAL : A.CORAL; x.beginPath(); x.arc(92, 226, 40, 0, 7); x.fill();
      T(x, st.who.split(' ').pop()[0], 92, 228, 34, '#fff', 800, 'center');
      fitT(x, `${st.who} · ${st.role}`, 150, 210, 860, 26, '#ffffff', 800);
      wrap(x, `"${st.say}"`, 150, 254, 860, 23, 30, '#dfe4f2', 500);
      wrap(x, st.q, 40, 432, 1000, 25, 30, '#ffffff', 800);
      const oh = Math.min(118, (390 - 14 * (st.opts.length - 1)) / st.opts.length);
      st.opts.forEach(([text, ok], j) => {
        const Y = 470 + j * (oh + 14);
        button(x, ui, 30, Y, 1010, oh, text, `a${j}`, () => answer(j), S9.answered ? (ok ? { ...on(GREEN), size: 20, wrap: true } : { bg: '#232a42', hover: '#232a42', border: null, fg: '#7b86a8', hoverFg: '#7b86a8', size: 20, wrap: true })
          : { bg: '#ffffff', hover: '#fff4cc', size: 20, wrap: true, fg: '#13232f' });
      });
      if (S9.answered) {
        const n = wrap(x, S9.outcome, 0, 0, 760, 19, 25, null, 600), bh = Math.max(92, n * 25 + 30);
        rr(x, 30, 984 - bh - 6, 1010, bh, 12, '#1f5a3c');
        wrap(x, S9.outcome, 50, 984 - bh + 20, 760, 19, 25, '#eaf7ef', 600);
        if (G.step < D.VIVA.length - 1) button(x, ui, 830, 984 - bh + 8, 190, bh - 22, 'Next ▶', 'next', next, { bg: '#ffffff', hover: '#d9f2e3', border: null, fg: GREEN, size: 26, weight: 800 });
        else fitT(x, 'Thank you!', 925, 984 - bh / 2 - 6, 190, 22, '#9fe6c4', 800, 'center');
      }
      A.drawEllieposter(x, 1060, 162, 510, 820, st.exhibit);
    },
  });

  // ================================================================== intro / end screens / facilitator menu
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#141a2e'; x.fillRect(0, 0, w, h);
      x.fillStyle = A.CORAL; x.fillRect(0, 0, w, 12);
      drawLogo(x, 40, 40, 170);
      A.drawCollegeLogo(x, w / 2 - 190, 50, 380, true);
      T(x, 'FINAL DRAFT', w / 2, 270, 104, '#ffffff', 900, 'center', A.HEAD);
      fitT(x, `${D.COLLEGE} · Ellie's project room · ${D.EVENING}, the night before her full draft is due`, w / 2, 336, 1400, 26, '#b4bdd8', 400, 'center');
      wrap(x, "Ellie's laptop has crashed and her dissertation file is gone. Everything she has is round the project room, covered in her supervisor's red pen. Rebuild it stage by stage, from the ethics form to the critical reflection, and submit it before ten. Then stand beside her at the poster event.", w / 2, 390, 1320, 26, 36, '#eef0f8', 400, UI, 'center');
      rr(x, 160, 520, 1280, 160, 14, '#232c4a');
      wrap(x, 'Part 1, the draft: start with the voicemail on the phone (by the ethics desk). Six stations: the ethics form, the whiteboard, the notice board, the methodology laptop by the windows, the flipchart and the printed chapters. Then check the AI use and submit on Ellie\'s laptop (front left).\nPart 2, the poster event: the external examiner\'s questions.', w / 2, 556, 1200, 21, 31, '#d8ddef', 400, UI, 'center');
      rr(x, 160, 696, 1280, 64, 14, '#21392f');
      fitT(x, 'Level 6 dissertation: the whole process, from proposal to poster', w / 2, 729, 1220, 23, '#bfe8cf', 600, 'center');
      button(x, ui, w / 2 - 220, 790, 440, 104, `START  (${fmt(G.total)})`, 'start', () => { sfx.unlock(); sfx.good(); G.start(); }, { bg: A.CORAL, hover: '#f07a30', border: null, fg: '#ffffff', hoverFg: '#ffffff', size: 44, weight: 800, r: 16 });
      T(x, 'Facilitator menu: click the wall clock (by the windows)', w - 40, h - 34, 20, '#8f98b8', 400, 'right');
    },
  };
  const again = (x, ui, w, h, col, X) => button(x, ui, X, h - 100, 300, 76, 'Play again', 'again', () => host.restart(), { bg: col, hover: '#ffffff', border: null, fg: '#000', size: 28, weight: 800, r: 14 });
  const SW = { tab: 'debrief' };
  const win = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#141a2e'; x.fillRect(0, 0, w, h);
      x.fillStyle = MINT; x.fillRect(0, 0, w, 12);
      T(x, 'SUBMITTED AND DEFENDED', w / 2, 72, 54, '#9fe6c4', 900, 'center', A.HEAD);
      fitT(x, 'Ellie\'s dissertation was rebuilt, submitted on time, and stood up to the external examiner.', w / 2, 124, 1300, 23, '#eef0f8', 500, 'center');
      [['debrief', 'Debrief'], ['year', 'Your year']].forEach(([id, label], i) =>
        button(x, ui, 380 + i * 430, 152, 420, 56, label, 'w' + id, () => { SW.tab = id; sfx.click(); }, SW.tab === id ? { ...on(TEAL), size: 23 } : { bg: '#232c4a', hover: '#2d3860', border: null, fg: '#d8ddef', hoverFg: '#fff', size: 23 }));
      if (SW.tab === 'debrief') {
        const first = G.log.filter((l) => l.first).length;
        [['Time taken', fmt(G.elapsed)], ['Examiner questions right first time', `${first} of ${D.VIVA.length}`], ['Hints used', String(G.hints.size)]].forEach(([k, v], i) => {
          const cx = 330 + i * 470;
          rr(x, cx - 200, 228, 400, 80, 14, '#232c4a');
          fitT(x, k, cx, 252, 360, 19, '#b4bdd8', 500, 'center'); T(x, v, cx, 286, 30, '#ffffff', 700, 'center');
        });
        T(x, 'What you practised', 60, 346, 25, '#9fe6c4', 800);
        let by = 380;
        D.PRACTISED.forEach((t) => { by += wrap(x, '•  ' + t, 60, by, 700, 16, 21, '#e6efe9') * 21 + 6; });
        T(x, G.mistakes.length ? 'Answers to talk about' : 'At the poster event', 820, 346, 25, '#ffcf9a', 800);
        let my = 380;
        if (!G.mistakes.length) wrap(x, 'Every examiner question was answered well first time. Now: which question would you dread about your own project?', 820, my, 720, 17, 23, '#f3dcc4');
        G.mistakes.slice(0, 4).forEach(([q, why]) => { my += wrap(x, `"${q}" ${why}`, 820, my, 720, 16, 21, '#f3dcc4') * 21 + 10; });
      } else {
        T(x, 'Your dissertation year (2026/27)', 60, 250, 24, '#ffffff', 800);
        D.MILESTONES.forEach(([m, d], i) => {
          const Y = 280 + i * 62, now = i === 6;
          rr(x, 60, Y, 1480, 54, 10, now ? '#3a2a22' : '#232c4a');
          fitT(x, d, 84, Y + 28, 200, 21, now ? '#ffb48a' : '#9fe6c4', 800);
          fitT(x, m, 300, Y + 28, 1200, 21, '#eef0f8', 600);
        });
        wrap(x, 'Print your checklist: the deadlines, the ethics rules, what goes in each chapter, and a model AI declaration.', 60, 806, 1480, 18, 24, '#b4bdd8', 500);
      }
      button(x, ui, w / 2 + 40, h - 100, 440, 76, 'Print my checklist', 'print', () => host.printNotes(printParts()), { bg: '#ffffff', hover: '#d9f2e3', border: null, fg: GREEN, size: 28, weight: 800, r: 14 });
      again(x, ui, w, h, '#9fe6c4', w / 2 - 340);
    },
  };
  const lose = {
    draw(x, ui, w, h) {
      x.fillStyle = '#1e1411'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c3262c'; x.fillRect(0, 0, w, 12);
      const inCase = G.phase === 'case';
      T(x, inCase ? 'OUT OF TIME' : '10:00. CANVAS HAS CLOSED', w / 2, 120, 70, '#ff7a5a', 900, 'center', A.HEAD);
      fitT(x, inCase ? 'The poster event ended before Ellie had answered every question.' : 'The draft didn\'t go in, so Ellie misses her supervisor\'s feedback before the final submission.', w / 2, 200, 1440, 27, '#f3d6cc', 500, 'center');
      ORDER.forEach((k, i) => {
        const cx = 800 + ((i % 3) - 1) * 440, cy = 270 + Math.floor(i / 3) * 130, v = G.found[k];
        rr(x, cx - 200, cy, 400, 110, 14, v ? '#1f3328' : '#3a1a14');
        fitT(x, CHECKS[k].title, cx, cy + 40, 360, 24, '#ffffff', 600, 'center');
        T(x, v ? 'Done' : 'Not done', cx, cy + 80, 23, v ? '#9fe6c4' : '#ff9a80', 700, 'center');
      });
      rr(x, 600, 540, 400, 110, 14, inCase ? '#1f3328' : '#3a1a14');
      fitT(x, 'The poster event', 800, 580, 360, 24, '#ffffff', 600, 'center');
      T(x, inCase ? `${G.log.length} of ${D.VIVA.length} questions` : 'Not reached', 800, 620, 23, inCase ? '#ffcf9a' : '#ff9a80', 700, 'center');
      wrap(x, 'Every stage of a dissertation takes longer than you think. That\'s why the milestones are there. Have another go.', w / 2, 720, 1240, 25, 36, '#e8d0c8', 400, UI, 'center');
      again(x, ui, w, h, '#ff9a80', w / 2 - 150);
    },
  };
  function printParts() {
    const parts = [];
    parts.push({ name: 'My deadlines', lines: D.MILESTONES.map(([m, d]) => `${d}: ${m}`) });
    parts.push({ name: 'Ethics: before I submit my proposal', lines: ['Do no harm, including stress and embarrassment, with a short risk assessment', 'Consent from every participant (parental consent for under-18s)', 'The right to withdraw at any time, without a reason', 'Anonymous or coded data, stored and transferred securely on college systems'] });
    parts.push({ name: 'My aim and objectives', lines: ['Aim: ____________________________', 'Objective 1 (by ____): ____________________________', 'Objective 2 (by ____): ____________________________', 'Objective 3 (by ____): ____________________________'] });
    parts.push({ name: 'What goes where', lines: [`Problem domain: the need, the question and the scope, in about a page`, ...CH.filter((c) => c.id !== 'cut').map((c) => `${c.name}: ${c.rule}`)] });
    parts.push({ name: 'AI on this brief: limited support only', lines: ['Allowed: spelling, grammar and clarity; planning and structure; ideas or prompts for my own research', 'Not allowed: AI-written text, code, images, calculations or data; AI doing anything that is assessed', 'Declare the tool, the purpose, and how I evaluated and used the output', `Model: "${D.DECLARATIONS[1][0]}"`] });
    parts.push({ name: 'On Canvas in April', lines: D.DELIVERABLES.filter((d) => d[1]).map((d) => d[0]) });
    parts.push({ name: 'Ellie\'s dissertation (what the group rebuilt)', lines: D.NOTE_PARTS.flatMap(([k, name]) => (G.found[k] ? [name.toUpperCase(), ...notesOf[k]()] : [`${name}: not completed`])) });
    return parts;
  }
  const SM = { confirm: null, view: 'progress' };
  const ANSWERS = [
    ['1. Ethics form', 'Volunteers, phishing inside the app · adults only · withdraw any time · codes and college storage · grouped results only · add a risk assessment'],
    ['2. Whiteboard', 'Aim: "To find out whether..." · objectives: build, compare, review · vague: safe, learn a lot. Order: proposal, ethics, lit review, methodology, ch 3-5, results, formative, final'],
    ['3. Notice board', 'Strong: journal, 2006 classic, NCSC · care: vendor, preprint · don\'t: blog, Wikipedia · critical paragraph: B'],
    ['4. Methodology', 'Keep: need, question, scope · move: history (lit), React (ch 4), 62% (pilot) · paired, two-group, medians, themes · analysis, design, implementation, testing'],
    ['5. Flipchart', 'Every department · matched sets · neutral question · 15 minutes · college survey tool · fix the phone layout'],
    ['6. Printer', 'Results: 58-79%, Figure 6.3 · discussion: Lee and Patel, three lower · conclusion: not conclusive · recommendations: six months, texts · reflection: ethics took longer · cut: brilliant, new result'],
    ['Submit', 'Allowed: spelling, structure, search terms · declaration: the Copilot one · Canvas: Word doc, zipped folder or link, poster'],
    ['Poster', 'Control group · volunteers at one college · literature on short practice · consent and realism · live demo · recruit earlier'],
  ];
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#0f1424'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Facilitator menu', 'for the person running the session', '#232c4a');
      T(x, `Time left ${fmt(G.left)}${host.isPaused() ? '  (PAUSED)' : ''}`, 60, 130, 36, '#ffffff', 700);
      const B = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 360, 180 + Math.floor(i / 2) * 120, 340, 96, label, id, fn, { bg: '#232c4a', hover: '#2d3860', border: null, fg: '#fff', hoverFg: '#fff', size: 25, ...st });
      B(0, host.isPaused() ? 'Resume timer' : 'Pause timer', 'pause', () => host.togglePause());
      B(1, 'Add 5 minutes', 'add', () => { G.left += 300; sfx.click(); });
      B(2, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      B(3, SM.confirm === 'restart' ? 'Click again to restart' : 'Restart game', 'restart', () => { if (SM.confirm === 'restart') host.restart(); else SM.confirm = 'restart'; }, SM.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      B(4, SM.view === 'answers' ? 'Hide answers' : SM.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (SM.view === 'answers') SM.view = 'progress'; else if (SM.confirm === 'ans') { SM.view = 'answers'; SM.confirm = null; } else SM.confirm = 'ans'; });
      B(5, G.phase === 'group' ? 'Skip the next station' : 'Skip this question', 'skip', () => skipNext());
      rr(x, 800, 100, 760, 870, 14, '#161e36');
      let y = 136;
      if (SM.view === 'answers') {
        ANSWERS.forEach(([k, v]) => { T(x, k, 830, y, 20, '#f2c879', 700); y += 20; y += wrap(x, v, 830, y, 700, 14, 18, '#ece2d4') * 18 + 10; });
      } else {
        T(x, 'Part 1: the draft', 830, y, 27, '#f2c879', 700); y += 46;
        ORDER.forEach((k) => { fitT(x, `${CHECKS[k].title}: ${G.found[k] ? 'done' : '—'}`, 830, y, 700, 23, G.found[k] ? '#9fe6c4' : '#d9c9b8'); y += 40; });
        fitT(x, `AI use and submission: ${G.phase === 'case' ? 'done' : '—'}`, 830, y, 700, 23, G.phase === 'case' ? '#9fe6c4' : '#d9c9b8'); y += 60;
        T(x, 'Part 2: the poster event', 830, y, 27, '#f2c879', 700); y += 46;
        fitT(x, G.phase === 'case' ? `Question ${Math.min(G.step + 1, D.VIVA.length)} of ${D.VIVA.length}, ${G.mistakes.length} weaker answer${G.mistakes.length === 1 ? '' : 's'}` : 'Opens when the draft is submitted', 830, y, 700, 23, '#d9c9b8'); y += 50;
        T(x, `Hints used: ${G.hints.size}`, 830, y, 23, '#d9c9b8');
        wrap(x, 'Tip: pause after each station and ask: where is your own dissertation up to on this?', 830, y + 56, 700, 20, 27, '#8f98b8');
      }
    },
    onClose() { SM.confirm = null; },
  };
  function skipNext() {
    sfx.click();
    if (G.phase === 'case') { const st = D.VIVA[G.step]; if (!st) return; if (!S9.answered) { S9.tries = 1; answer(st.opts.findIndex((o) => o[1])); } else next(); return; }
    const k = ORDER.find((o) => !G.found[o]);
    if (!k) { D.AI_USES.forEach((u, i) => { S8.ai[i] = u[1]; }); S8.decl = 1; S8.deliv = new Set([0, 1, 2]); return; }
    if (k === 'ethics') D.ETHICS.forEach((e, i) => { S1.st[i] = e[3]; });
    if (k === 'plan') { D.AIMS.forEach((a, i) => { S2.aim[i] = a[1]; }); S2.k = 8; room.redrawBoard(8); }
    if (k === 'lit') { D.SOURCES.forEach((s, i) => { S3.src[i] = s[1]; }); S3.crit = 1; room.redrawNotice({ ...S3.src }); }
    if (k === 'method') { D.DOMAIN.forEach((d, i) => { S4.dom[i] = d[1] ? 0 : 1; }); D.DATA.forEach((d, i) => { S4.data[i] = d[1]; }); D.EVIDENCE.forEach((e, i) => { S4.sdlc[i] = e[1]; }); }
    if (k === 'pilot') { D.PILOT.forEach((p, i) => { S5.st[i] = p[2]; }); room.redrawFlip(Object.fromEntries(D.PILOT.map((_, i) => [i, true]))); }
    if (k === 'write') D.PARAS.forEach((p, i) => { S6.st[i] = CH.findIndex((c) => c.id === p[1]); });
    G.find(k);
  }
  return { ethics, plan, lit, method, pilot, write, phone, notes, caseApp, intro, win, lose, menu, say, answer, next, skipNext, S1, S2, S3, S4, S5, S6, S7, S8, S9, SW };
}
