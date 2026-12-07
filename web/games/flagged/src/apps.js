// Flagged: the station screens. Each app draws onto a 1600 x 1000 canvas and registers clickable
// regions. Everything works with the mouse alone.
//
// Part 1 (the working group): five stations, each one piece of the working group's notes.
// Part 2 (the case): signing off the notes opens Daria's case, worked through step by step.
import { rr, T, fitT, wrap, UI } from './util.js';
import * as A from './art.js';
import * as D from './data.js';
import { drawLogo } from './logo.js';

const NAVY = A.NAVY, TEAL = A.TEAL, MINT = A.MINT, GOLD = A.GOLD;
const RED = '#a4262c', GREEN = '#1e6e4a';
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

export const CHECKS = {
  risk: { title: 'Ethical risk map', where: 'The whiteboard, in front of you', done: 'Seven uses of AI, each with its main risk and a way to reduce it.' },
  policy: { title: 'Policy and practice', where: 'The policy folder on the desk, front right', done: 'Each clause traced to its source, and the gaps between policy and practice found.' },
  assess: { title: 'Assessment redesign', where: 'The desk on the left, by the windows', done: 'The marketing plan critiqued and redesigned, with its AI level stated.' },
  cards: { title: 'When to use AI', where: 'The notice board behind you', done: 'Eight decisions, each justified by a principle.' },
  swot: { title: 'SWOT', where: 'The flipchart, behind on the right', done: 'Strengths, weaknesses, opportunities and threats for AI at Northshore.' },
};
export const ORDER = ['risk', 'policy', 'assess', 'cards', 'swot'];
export const HINTS = [
  ['risk', 'Risk map', ['Ask what could go wrong first, and for whom. Several uses have more than one fair answer.', 'Feedback: oversight · chatbot: oversight · pasting work: privacy · detector and predictor: bias · images: environment · paid tool: equity.']],
  ['policy', 'Policy folder', ['Data and learners\' work: DfE. Detectors: Jisc. Qualifications: JCQ. Human-centred: UNESCO. Redesign: QAA. Five levels: the AI Assessment Scale.', 'Gaps: approved tool = followed · pasting work and half the briefs = practice gaps · translation and employer statements = policy gaps.']],
  ['assess', 'The assessment', ['A weakness is something that makes AI misuse easy or unclear. A word count isn\'t one.', 'Weak: final report only, generic task, unsupervised, nothing about AI. Redesign: level 2 or 3, local business + process log + one section in class + declaration.']],
  ['cards', 'Notice board', ['Ask: is a person\'s judgement, a person\'s data, or a learner\'s thinking at stake? If not, it\'s probably low risk.', 'Grades, safeguarding, named marks, reflective journals: don\'t. First-pass feedback: with checks. Quizzes, accessible versions, summaries: use (checks fine).']],
  ['swot', 'Flipchart', ['Strengths and weaknesses are inside the college. Opportunities and threats come from outside.', 'S: confident staff, the approved tool · W: briefs, inconsistent use · O: sector guidance, employers · T: detector-beating tools, fast change.']],
  ['case', 'Daria\'s case', ['A score is never evidence. Start with real evidence, then talk to her, fairly.', 'Score proves nothing · look at the evidence · mostly her own work · invite her to talk · no misconduct, rewrite in class · explain with evidence · scores never decide, briefs state AI level, teach acknowledgement.']],
];
globalThis.__REMOTE_HINTS = HINTS;
const VOICEMAIL = "Hi all, it's Jo. Thanks for staying late for the AI working group. The academic standards committee meets in the morning, and they want our notes on how this college handles AI. Five things, and they're all round the staff room: the risk map on the whiteboard, the draft policy in the folder on the desk, an assessment that needs critiquing on the desk by the windows, the decision cards on the notice board, and a SWOT on the flipchart. Write it all up on the laptop on my desk and sign it off. Oh, and one more thing. A learner's work has been flagged by the AI detector, and Mark wants it settled before the committee. I'll leave the case file on my desk once your notes are signed off. Hints are on this phone. Thanks, everyone.";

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
  const done = (k) => { G.find(k); sfx.good(); say(`Done: ${CHECKS[k].title}. It's in the working group's notes on Jo's laptop.`, GREEN, 8); };
  const bg = (x, w, h) => { x.fillStyle = A.PALE; x.fillRect(0, 0, w, h); };
  const riskName = (id) => D.RISKS.find((r) => r.id === id).name;

  // ================================================================== 1. whiteboard: the ethical risk map
  const S1 = { tab: 'risk', risk: {}, mit: {} };
  const risk = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Ethical risk map', 'the whiteboard · seven uses of AI at Northshore');
      tabs(x, ui, [['risk', `1. Main risk  ${Object.keys(S1.risk).length}/7`], ['mit', `2. What we do about it  ${Object.keys(S1.mit).length}/7`]], S1.tab, (id) => { S1.tab = id; sfx.click(); });
      const rh = 116;
      D.USES.forEach(([name, what, ok, opts, ans, why], i) => {
        const Y = 162 + i * rh, rk = S1.risk[i], mt = S1.mit[i];
        const fin = S1.tab === 'risk' ? rk : mt !== undefined;
        card(x, 30, Y, w - 60, rh - 8, fin ? '#f1f8f4' : '#ffffff', fin ? '#9fcfb5' : '#d6dde3');
        fitT(x, name, 50, Y + 28, 400, 22, NAVY, 800);
        wrap(x, what, 50, Y + 56, 400, 16, 20, '#33424d', 500);
        if (S1.tab === 'risk') {
          D.RISKS.forEach((r, j) => button(x, ui, 470 + j * 156, Y + 22, 148, 62, r.name, `r${i}${j}`, () => pickRisk(i, r.id),
            rk === r.id ? { ...on(r.col), size: 17, wrap: true } : rk ? { ...quiet, size: 17, wrap: true } : { size: 17, wrap: true, fg: r.col, border: r.col }));
        } else {
          if (!rk) { fitT(x, 'Pick its main risk first (tab 1).', 470, Y + 54, 1000, 19, '#8a959d', 500); return; }
          tag(x, 470, Y + 18, riskName(rk), D.RISKS.find((r) => r.id === rk).col, '#fff', 'left', 14);
          opts.forEach((o, j) => button(x, ui, 470 + j * 360, Y + 36, 350, 64, o, `m${i}${j}`, () => pickMit(i, j),
            mt === j ? { ...on(GREEN), size: 16, wrap: true } : mt !== undefined ? { ...quiet, size: 16, wrap: true } : { size: 16, wrap: true }));
        }
      });
    },
  });
  function pickRisk(i, id) {
    if (S1.risk[i] || G.found.risk) return;
    const [name, , ok] = D.USES[i];
    if (!ok.includes(id)) { wrong(`${riskName(id)} isn't the main risk for "${name}". Ask what could go wrong first, and for whom.`); return; }
    S1.risk[i] = id; sfx.key(); room.redrawBoard({ ...S1.risk });
    if (D.USES.every((_, k) => S1.risk[k])) { say('Every risk is on the board. Now: what do we do about each one?', GREEN, 6); setTimeout(() => { S1.tab = 'mit'; }, 900); }
  }
  function pickMit(i, j) {
    if (S1.mit[i] !== undefined || G.found.risk) return;
    const [, , , , ans, why] = D.USES[i];
    if (j !== ans) { wrong(`That doesn't reduce the risk. ${why}`); return; }
    S1.mit[i] = j; right(why);
    if (D.USES.every((_, k) => S1.mit[k] !== undefined)) done('risk');
  }

  // ================================================================== 2. policy folder: sources and gaps
  const S2 = { tab: 'src', src: {}, gap: {} };
  const policy = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Policy and practice', 'the policy folder · Northshore\'s draft AI policy');
      tabs(x, ui, [['src', `1. Where it comes from  ${Object.keys(S2.src).length}/6`], ['gap', `2. Policy and practice  ${Object.keys(S2.gap).length}/5`]], S2.tab, (id) => { S2.tab = id; sfx.click(); });
      if (S2.tab === 'src') {
        fitT(x, 'Which sector guidance is each clause of the draft policy built on?', 40, 176, w - 80, 21, '#33424d', 600);
        D.CLAUSES.forEach(([k, text, ans], i) => {
          const Y = 196 + i * 128, a = S2.src[i];
          card(x, 30, Y, w - 60, 118, a ? '#f1f8f4' : '#ffffff', a ? '#9fcfb5' : '#d6dde3');
          tag(x, 50, Y + 30, `Clause ${k}`, NAVY, '#fff', 'left', 15);
          wrap(x, text, 50, Y + 64, 560, 18, 23, '#13232f', 600);
          D.SOURCE_IDS.forEach((s, j) => button(x, ui, 640 + j * 152, Y + 30, 144, 58, s === 'AIAS' ? 'AI Assessment Scale' : s, `s${i}${j}`, () => pickSrc(i, s),
            a === s ? { ...on(TEAL), size: 18, wrap: true } : a ? { ...quiet, size: 18, wrap: true } : { size: 18, wrap: true, fg: NAVY }));
        });
      } else {
        fitT(x, 'What staff and learners told the working group they are doing. Where is the gap?', 40, 176, w - 80, 21, '#33424d', 600);
        D.PRACTICE.forEach(([text, ans, why], i) => {
          const Y = 196 + i * 152, a = S2.gap[i];
          card(x, 30, Y, w - 60, 142, a !== undefined ? '#f1f8f4' : '#ffffff', a !== undefined ? '#9fcfb5' : '#d6dde3');
          wrap(x, `"${text}"`, 50, Y + 34, 560, 20, 26, '#13232f', 600);
          if (a !== undefined) wrap(x, '✓ ' + why, 50, Y + 100, 560, 15, 19, GREEN, 500);
          D.GAP_TYPES.forEach((g, j) => button(x, ui, 640 + j * 306, Y + 32, 296, 78, g, `g${i}${j}`, () => pickGap(i, j),
            a === j ? { ...on([GREEN, GOLD, '#b8322b'][j]), size: 19, wrap: true } : a !== undefined ? { ...quiet, size: 19, wrap: true } : { size: 19, wrap: true, fg: [GREEN, '#8a5a00', '#9b3a2e'][j], border: [MINT, GOLD, '#c9776b'][j] }));
        });
      }
    },
  });
  function pickSrc(i, s) {
    if (S2.src[i] || G.found.policy) return;
    const [k, , ans] = D.CLAUSES[i];
    if (s !== ans) { wrong(`Clause ${k} doesn't come from ${s === 'AIAS' ? 'the AI Assessment Scale' : s}. Think about who would say that.`); return; }
    S2.src[i] = s; right(D.SOURCES[s]);
    if (D.CLAUSES.every((_, j) => S2.src[j])) setTimeout(() => { if (Object.keys(S2.gap).length < D.PRACTICE.length) S2.tab = 'gap'; }, 1200);
    finish2();
  }
  function pickGap(i, j) {
    if (S2.gap[i] !== undefined || G.found.policy) return;
    const [, ans, why] = D.PRACTICE[i];
    if (j !== ans) { wrong(`Look again: does the policy cover it, and is it being followed? ${j === 2 ? 'There is a clause about this.' : ''}`.trim()); return; }
    S2.gap[i] = j; sfx.key(); finish2();
  }
  function finish2() { if (D.CLAUSES.every((_, j) => S2.src[j]) && D.PRACTICE.every((_, j) => S2.gap[j] !== undefined)) done('policy'); }

  // ================================================================== 3. the desk: integrity by design
  const S3 = { tab: 'weak', weak: {}, weakOk: false, level: null, adj: new Set(), ok: false };
  function rules3() {
    const pts = [...S3.adj].reduce((a, id) => a + D.ADJUST.find((q) => q[0] === id)[3], 0);
    const hrs = [...S3.adj].reduce((a, id) => a + D.ADJUST.find((q) => q[0] === id)[2], 0);
    return {
      level: S3.level !== null && ['2', '3', '4'].includes(S3.level),
      resilient: pts >= D.RESILIENCE,
      time: hrs <= D.HOURS,
      declare: S3.adj.has('declare'),
      nodetect: !S3.adj.has('detector') && !S3.adj.has('ban'),
      pts, hrs,
    };
  }
  const assess = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Assessment redesign', 'the desk by the windows · a live brief to critique');
      card(x, 30, 92, w - 60, 108, '#ffffff', '#c9d2d8');
      fitT(x, `${D.BRIEF.title} · ${D.BRIEF.course}`, 50, 120, w - 100, 22, NAVY, 800);
      wrap(x, D.BRIEF.task, 50, 150, w - 100, 18, 23, '#13232f', 500);
      fitT(x, D.BRIEF.ai, 50, 186, w - 100, 18, '#b8322b', 700);
      [['weak', `1. Critique it${S3.weakOk ? '  ✓' : ''}`], ['redesign', `2. Redesign it${S3.ok ? '  ✓' : ''}`]].forEach(([id, label], i) =>
        button(x, ui, 30 + i * 390, 212, 376, 50, label, 'tab' + id, () => { S3.tab = id; sfx.click(); }, S3.tab === id ? { ...on(NAVY), size: 21 } : { size: 21, fg: NAVY }));
      if (S3.tab === 'weak') {
        fitT(x, 'Which of these make the brief weak in an AI-enabled world?', 40, 290, w - 80, 21, '#33424d', 600);
        D.WEAK.forEach(([t, isW, why], i) => {
          const Y = 308 + i * 92, a = S3.weak[i];
          card(x, 30, Y, w - 60, 84, S3.weakOk ? '#f1f8f4' : '#ffffff', S3.weakOk ? '#9fcfb5' : '#d6dde3');
          wrap(x, S3.weakOk ? `${t}  ✓ ${why}` : t, 50, Y + 30, 900, 18, 23, '#13232f', 600);
          [['Weakness', true], ['Not a weakness', false]].forEach(([lab, v], j) => button(x, ui, 1000 + j * 280, Y + 14, 268, 56, lab, `w${i}${j}`, () => { if (S3.weakOk) return; S3.weak[i] = v; sfx.click(); },
            a === v ? { ...on(v ? '#b8322b' : GREEN), size: 20 } : S3.weakOk ? { ...quiet, size: 20 } : { size: 20 }));
        });
        if (!S3.weakOk) {
          const all = D.WEAK.every((_, i) => S3.weak[i] !== undefined);
          button(x, ui, w / 2 - 230, 872, 460, 64, all ? 'Check the critique' : 'Decide every line first', 'checkW', checkWeak, all ? { ...on(NAVY), size: 25, weight: 800 } : { ...quiet, size: 22 });
        }
        return;
      }
      // redesign
      const R = rules3();
      T(x, 'AI level for the new brief', 40, 292, 21, NAVY, 800);
      D.AIAS.forEach(([n, name, d], i) => button(x, ui, 30 + i * 214, 308, 204, 86, `${n}. ${name}`, `l${i}`, () => { if (S3.ok) return; S3.level = n; sfx.click(); },
        S3.level === n ? { ...on(TEAL), size: 19 } : S3.ok ? { ...quiet, size: 19 } : { size: 19, fg: NAVY }));
      if (S3.level) wrap(x, D.AIAS[+S3.level - 1][2], 40, 418, 1040, 17, 22, '#33424d', 500);
      T(x, 'Changes to the assessment (staff time for a group of 20)', 40, 466, 21, NAVY, 800);
      D.ADJUST.forEach(([id, label, hrs, pts], i) => {
        const X = 30 + (i % 2) * 532, Y = 482 + Math.floor(i / 2) * 104, sel = S3.adj.has(id);
        const hov = ui.region(X, Y, 520, 94, 'a' + id, () => { if (S3.ok) return; if (sel) S3.adj.delete(id); else S3.adj.add(id); sfx.click(); });
        rr(x, X, Y, 520, 94, 10, sel ? '#e3f1f4' : hov && !S3.ok ? '#f3f8fa' : '#ffffff', sel ? TEAL : '#d6dde3', sel ? 4 : 2);
        wrap(x, label, X + 18, Y + 32, 380, 18, 22, '#13232f', 600);
        T(x, `${hrs} h`, X + 500, Y + 30, 18, NAVY, 700, 'right');
        T(x, `+${pts}`, X + 500, Y + 64, 18, pts ? GREEN : '#8a959d', 700, 'right');
      });
      // checklist
      card(x, 1100, 292, 470, 690, NAVY, NAVY);
      T(x, 'Is it resilient?', 1124, 330, 26, '#ffffff', 800);
      const L = [
        ['level', S3.level === '1' ? 'Level 1 can\'t be checked on take-home work' : S3.level === '5' ? 'Level 5 is for when AI use is what\'s assessed' : 'A suitable AI level is stated'],
        ['resilient', `Resilience ${R.pts} of ${D.RESILIENCE} needed`],
        ['time', `Staff time ${R.hrs} of ${D.HOURS} hours`],
        ['declare', 'Learners declare their AI use'],
        ['nodetect', 'Doesn\'t rely on detectors or bans'],
      ];
      L.forEach(([k, label], i) => {
        const Y = 366 + i * 86, okk = R[k];
        x.fillStyle = okk ? MINT : '#5c7387'; x.beginPath(); x.arc(1142, Y + 22, 18, 0, 7); x.fill();
        T(x, okk ? '✓' : '✗', 1142, Y + 23, 22, '#fff', 800, 'center');
        wrap(x, label, 1174, Y + 14, 380, 19, 24, okk ? '#ffffff' : '#c9d6e0', 600);
      });
      if (S3.ok) tag(x, 1335, 920, 'REDESIGNED', GREEN, '#fff', 'center', 22);
      else {
        const all = R.level && R.resilient && R.time && R.declare && R.nodetect;
        button(x, ui, 1120, 884, 430, 72, all ? 'Use this redesign' : 'Tick every rule first', 'lock', lock3, all ? { ...on(MINT), size: 25, weight: 800 } : { bg: '#284b5c', hover: '#284b5c', border: null, fg: '#a9c3d6', hoverFg: '#a9c3d6', size: 21 });
      }
    },
  });
  function checkWeak() {
    if (S3.weakOk || !D.WEAK.every((_, i) => S3.weak[i] !== undefined)) return;
    const bad = D.WEAK.map(([, v], i) => S3.weak[i] !== v), n = bad.filter(Boolean).length;
    if (n) { const f = bad.findIndex(Boolean); wrong(`${n} not right yet. Look again at: "${D.WEAK[f][0]}"`); return; }
    S3.weakOk = true; right('Four real weaknesses: no process evidence, a generic task, unsupervised, and silent about AI. Now redesign it.');
    setTimeout(() => { S3.tab = 'redesign'; }, 1400);
  }
  function lock3() {
    const R = rules3();
    if (S3.ok || !(R.level && R.resilient && R.time && R.declare && R.nodetect)) return;
    if (!S3.weakOk) { say('Critique the brief first (tab 1): a redesign should answer the weaknesses you found.', '#8a5a00', 7); return; }
    S3.ok = true; done('assess');
  }

  // ================================================================== 4. notice board: should AI be used here?
  const S4 = { dec: {}, pr: {}, ok: false };
  const SHORT = { low: 'Low risk, saves time', judgement: 'Needs human judgement', data: 'Personal data at risk', learning: 'Learner must think' };
  const cards = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Should AI be used here?', 'the notice board · decide, then justify');
      fitT(x, 'For each card: the decision, and the principle that justifies it. Some cards have more than one defensible answer.', 40, 104, w - 80, 20, '#33424d', 600);
      T(x, 'Decision', 520, 136, 18, NAVY, 800); T(x, 'Because...', 1010, 136, 18, NAVY, 800);
      D.CARDS.forEach(([q], i) => {
        const Y = 150 + i * 92, d = S4.dec[i], p = S4.pr[i];
        card(x, 30, Y, w - 60, 84, S4.ok ? '#f1f8f4' : '#ffffff', S4.ok ? '#9fcfb5' : '#d6dde3');
        wrap(x, q, 46, Y + 30, 450, 17, 21, '#13232f', 600);
        D.DECISIONS.forEach((t, j) => button(x, ui, 510 + j * 160, Y + 12, 152, 60, t, `d${i}${j}`, () => { if (S4.ok) return; S4.dec[i] = j; sfx.click(); },
          d === j ? { ...on(['#2f7a4e', '#c98a12', '#b8322b'][j]), size: 16, wrap: true } : S4.ok ? { ...quiet, size: 16, wrap: true } : { size: 16, wrap: true, fg: ['#2f7a4e', '#8a5a00', '#9b3a2e'][j] }));
        D.PRINCIPLES.forEach(([id], j) => button(x, ui, 1000 + j * 140, Y + 12, 132, 60, SHORT[id], `p${i}${j}`, () => { if (S4.ok) return; S4.pr[i] = id; sfx.click(); },
          p === id ? { ...on(TEAL), size: 15, wrap: true } : S4.ok ? { ...quiet, size: 15, wrap: true } : { size: 15, wrap: true, fg: NAVY }));
      });
      if (S4.ok) tag(x, w / 2, 914, 'ALL JUSTIFIED · IN THE NOTES', GREEN, '#fff', 'center', 22);
      else {
        const all = D.CARDS.every((_, i) => S4.dec[i] !== undefined && S4.pr[i]);
        button(x, ui, w / 2 - 230, 894, 460, 62, all ? 'Check the decisions' : 'Decide and justify every card', 'check', check4, all ? { ...on(NAVY), size: 25, weight: 800 } : { ...quiet, size: 21 });
      }
    },
  });
  function check4() {
    if (S4.ok || !D.CARDS.every((_, i) => S4.dec[i] !== undefined && S4.pr[i])) return;
    const bad = D.CARDS.map(([, decs, prs], i) => !decs.includes(S4.dec[i]) || !prs.includes(S4.pr[i]));
    const n = bad.filter(Boolean).length;
    if (n) {
      const f = bad.findIndex(Boolean), [q, decs] = D.CARDS[f];
      wrong(`${n} not defensible yet. Start with "${q}": ${decs.includes(S4.dec[f]) ? 'the decision works, but the reason doesn\'t fit it.' : 'look again at the decision.'}`);
      return;
    }
    S4.ok = true; room.redrawNotice({ ...S4.dec }); done('cards');
  }

  // ================================================================== 5. flipchart: SWOT
  const S5 = { ans: {} };
  const swot = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'SWOT', 'the flipchart · AI at Northshore College');
      D.SWOT.forEach((q, i) => { const X = 30 + i * 386; rr(x, X, 92, 376, 70, 10, q.col); fitT(x, `${q.id}: ${q.name}`, X + 18, 116, 340, 22, '#fff', 800); fitT(x, q.hint, X + 18, 145, 340, 16, '#ffffffd8', 500); });
      D.SWOT_ITEMS.forEach(([t, k], i) => {
        const Y = 178 + i * 98, a = S5.ans[i];
        card(x, 30, Y, w - 60, 90, a ? '#f1f8f4' : '#ffffff', a ? '#9fcfb5' : '#d6dde3');
        wrap(x, t, 50, Y + 38, 760, 21, 26, '#13232f', 600);
        D.SWOT.forEach((q, j) => button(x, ui, 840 + j * 182, Y + 16, 172, 58, q.name, `x${i}${j}`, () => pickSwot(i, q.id),
          a === q.id ? { ...on(q.col), size: 19 } : a ? { ...quiet, size: 19 } : { size: 19, fg: q.col, border: q.col }));
      });
    },
  });
  function pickSwot(i, id) {
    if (S5.ans[i] || G.found.swot) return;
    const [t, k] = D.SWOT_ITEMS[i];
    if (id !== k) { const inside = 'SW'.includes(k); wrong(`"${t}" is ${inside ? 'inside the college' : 'outside the college'}, and it ${'SO'.includes(k) ? 'helps' : 'holds us back or puts us at risk'}.`); return; }
    S5.ans[i] = id; sfx.key(); room.redrawFlip({ ...S5.ans });
    if (D.SWOT_ITEMS.every((_, j) => S5.ans[j])) done('swot');
  }

  // ================================================================== phone: voicemail and hints
  const S7 = { tab: 'vm', played: false };
  const phone = {
    live: true,
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Staff room phone', 'messages and hints', A.TEALD);
      [['vm', S7.played ? 'Voicemail' : 'Voicemail (1 new)'], ['hints', 'Hints']].forEach(([id, label], i) =>
        button(x, ui, 40 + i * 330, 94, 310, 60, label, 'tab' + id, () => { S7.tab = id; sfx.click(); }, S7.tab === id ? { ...on(A.TEALD), size: 24 } : { size: 24, fg: A.TEALD }));
      if (S7.tab === 'vm') {
        card(x, 40, 176, w - 80, 790, '#ffffff');
        A.drawCollegeLogo(x, 70, 200, 300);
        T(x, 'Jo, Head of Quality  ·  Thursday 17:40', 420, 236, 28, A.TEALD, 700);
        button(x, ui, 420, 270, 300, 64, '▶  Play message', 'play', () => { S7.played = true; sfx.click(); sfx.stopVoice(); sfx.speak('voicemail', { always: true }); }, { ...on(A.CORAL), size: 26 });
        wrap(x, '"' + VOICEMAIL + '"', 80, 400, w - 180, 23, 33, '#2a2a2a');
      } else {
        HINTS.forEach(([id, name, hs], i) => {
          const cx = 40 + (i % 3) * 513, cy = 172 + Math.floor(i / 3) * 400, cw = 493, ch = 388;
          card(x, cx, cy, cw, ch, '#ffffff');
          const fin = id === 'case' ? G.won : G.found[id];
          fitT(x, name, cx + 20, cy + 36, fin ? cw - 120 : cw - 40, 26, A.TEALD, 800);
          if (fin) tag(x, cx + cw - 16, cy + 36, 'Done', '#dff3e6', GREEN, 'right', 18);
          let y = cy + 70;
          hs.forEach((txt, k) => {
            const key = id + k;
            if (G.hints.has(key)) { y += wrap(x, `${k + 1}. ${txt}`, cx + 20, y + 14, cw - 40, 18, 24, '#2a2a2a') * 24 + 12; }
            else if (k === 0 || G.hints.has(id + (k - 1))) {
              button(x, ui, cx + 20, y, 230, 52, k ? 'Hint 2 (−30 s)' : 'Show hint 1', 'h' + key, () => { G.hints.add(key); sfx.click(); if (k) G.penalty(30); }, { bg: '#eaf3f4', hover: '#d7eaec', border: '#a9cdd2', fg: A.TEALD, size: 21 });
              y += 64;
            }
          });
        });
        T(x, `Hints used: ${G.hints.size}. The first hint for each is free. The second costs 30 seconds.`, w - 40, h - 22, 20, '#5b6470', 500, 'right');
      }
    },
  };

  // ================================================================== the working group's notes (summary of the group's own answers)
  const notesOf = {
    risk: () => D.USES.map(([n, , , opts], i) => `${n}: ${S1.risk[i] ? riskName(S1.risk[i]).toLowerCase() : '?'}. ${S1.mit[i] !== undefined ? opts[S1.mit[i]] : ''}`),
    policy: () => [...D.CLAUSES.map(([k, t, s]) => `Clause ${k} (${s === 'AIAS' ? 'AI Assessment Scale' : s}): ${t}`), ...D.PRACTICE.map(([t, a]) => `${D.GAP_TYPES[a].split(' (')[0]}${a ? ` (${a === 1 ? 'practice gap' : 'policy gap'})` : ''}: ${t}`)],
    assess: () => [`AI level: ${S3.level ? `${S3.level}, ${D.AIAS[+S3.level - 1][1]}` : '?'}`, ...[...S3.adj].map((id) => D.ADJUST.find((q) => q[0] === id)[1]), `Weaknesses fixed: ${D.WEAK.filter((q) => q[1]).map((q) => q[0].split(',')[0].toLowerCase()).join('; ')}`],
    cards: () => D.CARDS.map(([q], i) => `${q}: ${S4.dec[i] !== undefined ? D.DECISIONS[S4.dec[i]].toLowerCase() : '?'}, because ${S4.pr[i] ? D.PRINCIPLES.find((p) => p[0] === S4.pr[i])[1].toLowerCase() : '?'}`),
    swot: () => D.SWOT.map((q) => `${q.name}: ${D.SWOT_ITEMS.filter((it) => it[1] === q.id).map((it) => it[0]).join('; ')}`),
  };
  function drawNotes(x, X, Y, W, H) {
    const parts = D.NOTE_PARTS, ch = H / parts.length;
    parts.forEach(([k, name, about], i) => {
      const by = Y + i * ch, bh = ch - 10, isDone = G.found[k];
      rr(x, X, by, W, bh, 10, isDone ? '#ffffff' : '#eceff1', isDone ? GREEN : '#d0d6da', 2);
      tag(x, X + 14, by + 26, isDone ? '✓' : String(i + 1), isDone ? GREEN : '#cfd5d9', isDone ? '#fff' : '#5b6470', 'left', 16);
      fitT(x, name, X + 62, by + 27, 360, 22, isDone ? '#13232f' : '#6b7079', 800);
      x.save(); x.beginPath(); x.rect(X, by, W, bh - 6); x.clip();
      if (!isDone) wrap(x, `${about}. Where: ${CHECKS[k].where.toLowerCase()}.`, X + 24, by + 58, W - 48, 16, 21, '#8a8f98', 500);
      else { let ly = by + 56; for (const l of notesOf[k]()) ly += wrap(x, '• ' + l, X + 24, ly, W - 48, 14, 18, '#2a2a2a', 500) * 18; }
      x.restore();
    });
  }
  const nDone = () => ORDER.filter((k) => G.found[k]).length;
  const S8 = { msg: null };
  const notes = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'The working group\'s notes', 'Jo\'s laptop · for the academic standards committee', A.TEALD);
      drawNotes(x, 30, 92, w - 60, 770);
      button(x, ui, 30, 880, 520, 84, G.phase === 'group' ? 'Sign off the notes' : 'Signed off', 'submit', signOff, G.phase === 'group' ? { ...on(GREEN), size: 30, weight: 800 } : { ...quiet, size: 26 });
      if (S8.msg) { rr(x, 570, 880, w - 600, 84, 12, S8.msg[1]); wrap(x, S8.msg[0], 570 + (w - 600) / 2, 912, w - 640, 21, 27, '#fff', 700, UI, 'center'); }
      else wrap(x, `${nDone()} of 5 parts done. Signing off opens the case file: the learner whose work was flagged.`, 590, 912, w - 640, 20, 27, '#5b6470', 500);
    },
  });
  function signOff() {
    if (G.phase !== 'group' || G.over) return;
    if (nDone() < ORDER.length) { S8.msg = [`Finish all five parts first (${nDone()} of 5 done).`, '#8a5a00']; sfx.error(); return; }
    S8.msg = ['Signed off. Now, the flagged learner...', GREEN]; sfx.good();
    setTimeout(() => G.openCase(), 1400);
  }

  // ================================================================== the case: Daria's flagged draft
  const S9 = { answered: false, outcome: null, tries: 0 };
  function answer(j) {
    const st = D.CASE[G.step];
    if (!st || S9.answered || G.over) return;
    const [text, ok, why] = st.opts[j];
    if (!ok) { S9.tries++; G.mistakes.push([st.q, why]); wrong(why, 30); return; }
    S9.answered = true; S9.outcome = why; sfx.good();
    G.log.push({ at: st.at, who: st.who, q: st.q, a: text, why, first: S9.tries === 0 });
    if (G.step === D.CASE.length - 1) setTimeout(() => G.win(), 2600);
  }
  function next() {
    if (!S9.answered || G.over) return;
    G.step++; S9.answered = false; S9.outcome = null; S9.tries = 0; sfx.click();
    G.emit('step', G.step);
  }
  // the evidence beside each step
  function exhibit(x, X, Y, W, H, kind) {
    rr(x, X, Y, W, H, 12, '#ffffff', '#c9d2d8', 2);
    const head = (t, col = NAVY) => { rr(x, X, Y, W, 54, 12, col); x.fillStyle = col; x.fillRect(X, Y + 30, W, 24); fitT(x, t, X + 20, Y + 28, W - 40, 21, '#fff', 800); };
    const lines = (arr, y0, size = 17) => { let y = y0; arr.forEach(([t, col = '#22303a', wt = 500]) => { y += wrap(x, t, X + 22, y, W - 44, size, size * 1.3, col, wt) * size * 1.3 + 8; }); return y; };
    if (kind === 'detector') {
      head('AI detection report', '#6b2b33');
      fitT(x, '87%', X + W / 2, Y + 150, W - 40, 110, '#b8322b', 900, 'center', A.HEAD);
      fitT(x, 'likely AI-generated', X + W / 2, Y + 220, W - 40, 22, '#6b2b33', 700, 'center');
      lines([['Learner: Daria · Unit 4 draft'], ['Small print: "This score should not be used as the sole basis for adverse actions against a student."', '#6b7680'], ['Detectors judge how predictable the writing is. Writers working in a second language often write more predictably.', '#33424d', 600]], Y + 270);
    } else if (kind === 'record') {
      head('Learner record');
      lines([['Daria · Level 3 Business, year 2', NAVY, 800], ['English: second language (Polish)'], ['Attendance: 98%'], ['Previous grades: Merit, Merit, Distinction, Merit'], ['Support: none requested'], ['This submission: a draft, before the authentication declaration', '#8a5a00', 700]], Y + 80);
    } else if (kind === 'drafts') {
      head('Draft history');
      const rows = [['Week 1', 'Notes and a mind map'], ['Week 1', 'Draft 1: intro and research'], ['Week 2', 'Draft 2: the plan'], ['Week 2', 'Draft 3: evaluation added']];
      rows.forEach(([a, b], i) => { const yy = Y + 80 + i * 56; rr(x, X + 20, yy, W - 40, 46, 8, '#f2f5f7'); T(x, a, X + 34, yy + 24, 16, NAVY, 800); fitT(x, b, X + 120, yy + 24, W - 160, 16, '#22303a', 500); });
      lines([['The evaluation section reads more fluently than the rest, and than her earlier work.', '#8a5a00', 700]], Y + 330);
    } else if (kind === 'meeting') {
      head('Conversation notes', '#2f6f7c');
      lines([['With: Daria, Jo, and Daria\'s study coach', NAVY, 700], ['Framed as: "Talk us through how you built your plan."'], ['Daria explained her research and plan clearly and in detail.'], ['Asked about the evaluation, she said she used a translation app and an AI grammar checker.'], ['The brief didn\'t say what AI use was allowed.', '#8a5a00', 700]], Y + 80);
    } else if (kind === 'email') {
      head('Email from Mark', '#5b6470');
      lines([['Subject: Detector', NAVY, 800], ['"We pay for that detector. Why on earth aren\'t we trusting it? The committee will want to know."'], ['Your draft policy, clause B: "An AI detection score is never, on its own, evidence of misconduct."', TEAL, 700]], Y + 80);
    } else {
      head('Committee agenda', A.TEALD);
      lines([['Item 3: AI and academic integrity', NAVY, 800], ['• The working group\'s notes'], ['• Case review: flagged draft, Unit 4'], ['• Recommendations for next term']], Y + 80);
    }
  }
  const caseApp = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#10222a'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'The case file', 'Daria\'s flagged draft · Friday morning, before the committee', '#6b2b33');
      const st = D.CASE[Math.min(G.step, D.CASE.length - 1)];
      D.CASE.forEach((q, i) => {
        const X = 30 + i * 146, past = i < G.step || (i === G.step && S9.answered), cur = i === G.step;
        rr(x, X, 92, 136, 52, 10, past ? '#1f5a3c' : cur ? '#6b2b33' : '#1d3038', cur ? '#ff9a80' : null, 2);
        fitT(x, q.at, X + 68, 119, 120, 20, past || cur ? '#ffffff' : '#6d8094', 700, 'center');
      });
      fitT(x, `Step ${Math.min(G.step + 1, D.CASE.length)} of ${D.CASE.length}`, 1070, 119, 160, 20, '#a9b8c6', 600);
      card(x, 30, 162, 1010, 230, '#16262e', '#2c4652');
      x.fillStyle = A.CORAL; x.beginPath(); x.arc(92, 226, 40, 0, 7); x.fill();
      T(x, st.who[0], 92, 228, 34, '#fff', 800, 'center');
      fitT(x, `${st.who} · ${st.role}`, 150, 210, 700, 26, '#ffffff', 800);
      T(x, st.at, 1016, 210, 22, '#ff9a80', 700, 'right');
      wrap(x, `"${st.say}"`, 150, 250, 860, 21, 28, '#dfe8ef', 500);
      wrap(x, st.q, 40, 432, 1000, 25, 30, '#ffffff', 800);
      const oh = Math.min(118, (390 - 14 * (st.opts.length - 1)) / st.opts.length);
      st.opts.forEach(([text, ok], j) => {
        const Y = 470 + j * (oh + 14);
        button(x, ui, 30, Y, 1010, oh, text, `a${j}`, () => answer(j), S9.answered ? (ok ? { ...on(GREEN), size: 20, wrap: true } : { bg: '#1d3038', hover: '#1d3038', border: null, fg: '#6d8094', hoverFg: '#6d8094', size: 20, wrap: true })
          : { bg: '#ffffff', hover: '#fff4cc', size: 20, wrap: true, fg: '#13232f' });
      });
      if (S9.answered) {
        const n = wrap(x, S9.outcome, 0, 0, 760, 19, 25, null, 600), bh = Math.max(92, n * 25 + 30);
        rr(x, 30, 984 - bh - 6, 1010, bh, 12, '#1f5a3c');
        wrap(x, S9.outcome, 50, 984 - bh + 20, 760, 19, 25, '#eaf7ef', 600);
        if (G.step < D.CASE.length - 1) button(x, ui, 830, 984 - bh + 8, 190, bh - 22, 'Next ▶', 'next', next, { bg: '#ffffff', hover: '#d9f2e3', border: null, fg: GREEN, size: 26, weight: 800 });
        else fitT(x, 'To the committee', 925, 984 - bh / 2 - 6, 190, 21, '#9fe6c4', 800, 'center');
      }
      exhibit(x, 1060, 162, 510, 820, st.exhibit);
    },
  });

  // ================================================================== intro / end screens / facilitator menu
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#10242c'; x.fillRect(0, 0, w, h);
      x.fillStyle = A.CORAL; x.fillRect(0, 0, w, 12);
      drawLogo(x, 40, 40, 170);
      A.drawCollegeLogo(x, w / 2 - 190, 50, 380, true);
      T(x, 'FLAGGED', w / 2, 270, 104, '#ffffff', 900, 'center', A.HEAD);
      fitT(x, `${D.COLLEGE} · the staff workroom · ${D.EVENING}, the night before the academic standards committee`, w / 2, 336, 1400, 26, '#a9cdd2', 400, 'center');
      wrap(x, "You're the college's AI working group. Before the committee meets, map the ethical risks, check the policy against practice, fix an assessment, decide when AI should and shouldn't be used, and write a SWOT. Then a learner's work is flagged by the AI detector, and you have to decide what happens to her.", w / 2, 390, 1320, 26, 36, '#eef4f5', 400, UI, 'center');
      rr(x, 160, 520, 1280, 160, 14, '#1c3a44');
      wrap(x, 'Part 1, the working group: start with the voicemail on the phone (right wall). Five stations round the staff room: the whiteboard, the policy folder, the assessment on the desk by the windows, the notice board and the flipchart. Then sign off your notes on Jo\'s laptop (front left).\nPart 2, the case: Daria\'s flagged draft, step by step.', w / 2, 556, 1200, 21, 31, '#d6e5e8', 400, UI, 'center');
      rr(x, 160, 696, 1280, 64, 14, '#21392f');
      fitT(x, 'Ethics, integrity, policy and professional judgement: for FE and HE teaching staff', w / 2, 729, 1220, 23, '#bfe8cf', 600, 'center');
      button(x, ui, w / 2 - 220, 790, 440, 104, `START  (${fmt(G.total)})`, 'start', () => { sfx.unlock(); sfx.good(); G.start(); }, { bg: A.CORAL, hover: '#f07a30', border: null, fg: '#ffffff', hoverFg: '#ffffff', size: 44, weight: 800, r: 16 });
      T(x, 'Facilitator menu: click the wall clock (left wall, by the windows)', w - 40, h - 34, 20, '#8fa8ae', 400, 'right');
    },
  };
  const again = (x, ui, w, h, col, X) => button(x, ui, X, h - 100, 300, 76, 'Play again', 'again', () => host.restart(), { bg: col, hover: '#ffffff', border: null, fg: '#000', size: 28, weight: 800, r: 14 });
  const SW = { tab: 'debrief', problem: null };
  const win = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#10242c'; x.fillRect(0, 0, w, h);
      x.fillStyle = MINT; x.fillRect(0, 0, w, 12);
      T(x, 'READY FOR THE COMMITTEE', w / 2, 72, 54, '#9fe6c4', 900, 'center', A.HEAD);
      fitT(x, 'Daria\'s case was decided on evidence, not a score, and the college knows what to change.', w / 2, 124, 1300, 23, '#eef4f5', 500, 'center');
      [['debrief', 'Debrief'], ['debate', 'The Teams debate'], ['research', 'Your action research']].forEach(([id, label], i) =>
        button(x, ui, 160 + i * 430, 152, 420, 56, label, 'w' + id, () => { SW.tab = id; sfx.click(); }, SW.tab === id ? { ...on(TEAL), size: 23 } : { bg: '#1c3a44', hover: '#24505c', border: null, fg: '#d6e5e8', hoverFg: '#fff', size: 23 }));
      if (SW.tab === 'debrief') {
        const first = G.log.filter((l) => l.first).length;
        [['Time taken', fmt(G.elapsed)], ['Case steps right first time', `${first} of ${D.CASE.length}`], ['Hints used', String(G.hints.size)]].forEach(([k, v], i) => {
          const cx = 330 + i * 470;
          rr(x, cx - 200, 228, 400, 80, 14, '#1c3a44');
          fitT(x, k, cx, 252, 360, 19, '#a9cdd2', 500, 'center'); T(x, v, cx, 286, 30, '#ffffff', 700, 'center');
        });
        T(x, 'What you practised', 60, 346, 25, '#9fe6c4', 800);
        let by = 380;
        D.PRACTISED.forEach((t) => { by += wrap(x, '•  ' + t, 60, by, 700, 17, 23, '#e6efe9') * 23 + 7; });
        T(x, G.mistakes.length ? 'Judgement calls to talk about' : 'Judgement calls', 820, 346, 25, '#ffcf9a', 800);
        let my = 380;
        if (!G.mistakes.length) wrap(x, 'Every case decision was right first time. In the debate, argue the side you disagree with.', 820, my, 720, 17, 23, '#f3dcc4');
        G.mistakes.slice(0, 4).forEach(([q, why]) => { my += wrap(x, `${q} ${why}`, 820, my, 720, 16, 21, '#f3dcc4') * 21 + 10; });
      } else if (SW.tab === 'debate') {
        T(x, 'The motion', 60, 250, 22, '#a9cdd2', 700);
        wrap(x, `"${D.MOTION}"`, 60, 290, w - 120, 34, 42, '#ffffff', 800);
        const col = (X, title, colr, items) => { T(x, title, X, 370, 24, colr, 800); let y = 404; items.forEach((t) => { y += wrap(x, '•  ' + t, X, y, 680, 18, 24, '#e6efe9') * 24 + 10; }); };
        col(60, 'For', '#9fe6c4', D.FOR); col(820, 'Against', '#ffcf9a', D.AGAINST);
        wrap(x, 'Take a side in the Teams chat, give one reason, and answer one person who disagrees with you.', w / 2, 800, 1300, 20, 27, '#a9cdd2', 600, UI, 'center');
      } else {
        T(x, 'The practice-based problem you could carry into your action research', 60, 250, 23, '#ffffff', 800);
        wrap(x, 'Pick the one closest to your own setting. It goes on your printed notes for your reflective record.', 60, 284, w - 120, 18, 24, '#a9cdd2', 500);
        D.PROBLEMS.forEach((p, i) => {
          const X = 60 + (i % 2) * 750, Y = 320 + Math.floor(i / 2) * 120;
          button(x, ui, X, Y, 730, 104, p, 'pr' + i, () => { SW.problem = i; sfx.click(); }, SW.problem === i ? { ...on(A.CORAL), size: 22, wrap: true } : { bg: '#1c3a44', hover: '#24505c', border: '#2f5a66', fg: '#eef4f5', hoverFg: '#fff', size: 22, wrap: true });
        });
        wrap(x, 'Or write your own on the printout. Next: gather examples of how AI is actually used in your setting.', 60, 712, w - 120, 18, 24, '#a9cdd2', 500);
      }
      button(x, ui, w / 2 + 40, h - 100, 400, 76, 'Print our notes', 'print', () => host.printNotes(printParts()), { bg: '#ffffff', hover: '#d9f2e3', border: null, fg: GREEN, size: 28, weight: 800, r: 14 });
      again(x, ui, w, h, '#9fe6c4', w / 2 - 340);
    },
  };
  const lose = {
    draw(x, ui, w, h) {
      x.fillStyle = '#1e1411'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c3262c'; x.fillRect(0, 0, w, 12);
      const inCase = G.phase === 'case';
      T(x, 'THE COMMITTEE IS SITTING', w / 2, 120, 76, '#ff7a5a', 900, 'center', A.HEAD);
      fitT(x, inCase ? 'Daria\'s case wasn\'t settled in time, so the detector score went to the committee on its own.' : 'The working group\'s notes weren\'t ready, and Daria\'s case went in with nothing but a score.', w / 2, 200, 1440, 27, '#f3d6cc', 500, 'center');
      ORDER.forEach((k, i) => {
        const cx = 800 + ((i % 3) - 1) * 440, cy = 270 + Math.floor(i / 3) * 130, v = G.found[k];
        rr(x, cx - 200, cy, 400, 110, 14, v ? '#1f3328' : '#3a1a14');
        fitT(x, CHECKS[k].title, cx, cy + 40, 360, 24, '#ffffff', 600, 'center');
        T(x, v ? 'Done' : 'Not done', cx, cy + 80, 23, v ? '#9fe6c4' : '#ff9a80', 700, 'center');
      });
      rr(x, 1040, 400, 400, 110, 14, inCase ? '#1f3328' : '#3a1a14');
      fitT(x, 'Daria\'s case', 1240, 440, 360, 24, '#ffffff', 600, 'center');
      T(x, inCase ? `${G.log.length} of ${D.CASE.length} steps` : 'Not reached', 1240, 480, 23, inCase ? '#ffcf9a' : '#ff9a80', 700, 'center');
      wrap(x, 'Every part of this is a judgement call that needs time and evidence. Have another go.', w / 2, 600, 1240, 27, 38, '#e8d0c8', 400, UI, 'center');
      again(x, ui, w, h, '#ff9a80', w / 2 - 150);
    },
  };
  function printParts() {
    const parts = D.NOTE_PARTS.map(([k, name]) => ({ name, lines: G.found[k] ? notesOf[k]() : ['(not completed)'] }));
    parts.push({ name: 'Daria\'s case', lines: G.log.length ? G.log.map((l) => `${l.q} ${l.a}`) : ['(not reached)'] });
    parts.push({ name: 'The Teams debate', lines: [`Motion: "${D.MOTION}"`, ...D.FOR.map((t) => 'For: ' + t), ...D.AGAINST.map((t) => 'Against: ' + t)] });
    parts.push({ name: 'My action research problem', lines: [SW.problem !== null ? D.PROBLEMS[SW.problem] : '(write it here)', 'My setting: ____________________________', 'Evidence I will gather: ____________________________'] });
    return parts;
  }
  const SM = { confirm: null, view: 'progress' };
  const ANSWERS = [
    ['1. Whiteboard', 'Feedback: oversight/bias, tutor owns it · chatbot: oversight/privacy, routes to people · pasting work: privacy/IP, approved tool, no names · detector: bias/transparency, a reason to look · predictor: bias/transparency, open and tested · images: environment/IP, use with care · paid tool: equity, licence for all'],
    ['2. Policy folder', 'A DfE · B Jisc · C JCQ · D UNESCO · E QAA · F AI Assessment Scale. Gaps: followed · practice · practice · policy · policy'],
    ['3. Assessment', 'Weak: final report only, generic, unsupervised, silent on AI. Redesign: level 2, 3 or 4; e.g. local business + process log + section in class + declaration'],
    ['4. Notice board', 'Quiz: use · grade: don\'t (judgement) · safeguarding: don\'t (judgement) · first-pass feedback: with checks (judgement) · named marks: don\'t (data) · journal: don\'t (learning) · accessible versions: use · summary: use'],
    ['5. Flipchart', 'S: confident staff, approved tool · W: briefs, inconsistency · O: sector guidance, employers · T: detector-beating tools, fast change'],
    ['The case', 'Score proves nothing · look at evidence · mostly hers · invite to talk · no misconduct, rewrite in class · explain with evidence · scores never decide, AI level on every brief, teach acknowledgement'],
  ];
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#0d1b20'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Facilitator menu', 'for the person running the session', '#1c3a44');
      T(x, `Time left ${fmt(G.left)}${host.isPaused() ? '  (PAUSED)' : ''}`, 60, 130, 36, '#ffffff', 700);
      const B = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 360, 180 + Math.floor(i / 2) * 120, 340, 96, label, id, fn, { bg: '#1c3a44', hover: '#24505c', border: null, fg: '#fff', hoverFg: '#fff', size: 25, ...st });
      B(0, host.isPaused() ? 'Resume timer' : 'Pause timer', 'pause', () => host.togglePause());
      B(1, 'Add 5 minutes', 'add', () => { G.left += 300; sfx.click(); });
      B(2, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      B(3, SM.confirm === 'restart' ? 'Click again to restart' : 'Restart game', 'restart', () => { if (SM.confirm === 'restart') host.restart(); else SM.confirm = 'restart'; }, SM.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      B(4, SM.view === 'answers' ? 'Hide answers' : SM.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (SM.view === 'answers') SM.view = 'progress'; else if (SM.confirm === 'ans') { SM.view = 'answers'; SM.confirm = null; } else SM.confirm = 'ans'; });
      B(5, G.phase === 'group' ? 'Skip the next station' : 'Skip this case step', 'skip', () => skipNext());
      rr(x, 800, 100, 760, 870, 14, '#14262d');
      let y = 140;
      if (SM.view === 'answers') {
        ANSWERS.forEach(([k, v]) => { T(x, k, 830, y, 21, '#f2c879', 700); y += 22; y += wrap(x, v, 830, y, 700, 15, 19, '#ece2d4') * 19 + 12; });
      } else {
        T(x, 'Part 1: the working group', 830, y, 27, '#f2c879', 700); y += 48;
        ORDER.forEach((k) => { fitT(x, `${CHECKS[k].title}: ${G.found[k] ? 'done' : '—'}`, 830, y, 700, 23, G.found[k] ? '#9fe6c4' : '#d9c9b8'); y += 42; });
        y += 20; T(x, 'Part 2: the case', 830, y, 27, '#f2c879', 700); y += 46;
        fitT(x, G.phase === 'case' ? `Step ${Math.min(G.step + 1, D.CASE.length)} of ${D.CASE.length}, ${G.mistakes.length} wrong choice${G.mistakes.length === 1 ? '' : 's'}` : 'Opens when the notes are signed off', 830, y, 700, 23, '#d9c9b8'); y += 50;
        T(x, `Hints used: ${G.hints.size}`, 830, y, 23, '#d9c9b8');
        wrap(x, 'Tip: pause after each station and ask the group to connect it to their own setting.', 830, y + 60, 700, 20, 27, '#8fa8ae');
      }
    },
    onClose() { SM.confirm = null; },
  };
  function skipNext() {
    sfx.click();
    if (G.phase === 'case') { const st = D.CASE[G.step]; if (!st) return; if (!S9.answered) { S9.tries = 1; answer(st.opts.findIndex((o) => o[1])); } else next(); return; }
    const k = ORDER.find((o) => !G.found[o]);
    if (!k) return;
    if (k === 'risk') { D.USES.forEach((u, i) => { S1.risk[i] = u[2][0]; S1.mit[i] = u[4]; }); room.redrawBoard({ ...S1.risk }); }
    if (k === 'policy') { D.CLAUSES.forEach((c, i) => { S2.src[i] = c[2]; }); D.PRACTICE.forEach((p, i) => { S2.gap[i] = p[1]; }); }
    if (k === 'assess') { D.WEAK.forEach((q, i) => { S3.weak[i] = q[1]; }); S3.weakOk = true; S3.level = '3'; S3.adj = new Set(['local', 'process', 'draft', 'declare']); S3.ok = true; }
    if (k === 'cards') { D.CARDS.forEach((c, i) => { S4.dec[i] = c[1][0]; S4.pr[i] = c[2][0]; }); S4.ok = true; room.redrawNotice({ ...S4.dec }); }
    if (k === 'swot') { D.SWOT_ITEMS.forEach((it, i) => { S5.ans[i] = it[1]; }); room.redrawFlip({ ...S5.ans }); }
    G.find(k);
  }
  return { risk, policy, assess, cards, swot, phone, notes, caseApp, intro, win, lose, menu, say, answer, next, skipNext, S1, S2, S3, S4, S5, S7, S8, S9, SW };
}
