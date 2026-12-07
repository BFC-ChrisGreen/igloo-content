// Rainy Day: the station screens. Each app draws onto a 1600 x 1000 canvas and registers
// clickable regions. Everything works with the mouse alone.
//
// Part 1 (the plan): five stations, each one part of the plan, collected in the plan binder.
// Part 2 (the storm): signing off the plan starts the storm, and the incident log on the owner's
// laptop walks the group through the night using THEIR plan (their backups, their standby site).
import { rr, T, fitT, wrap, UI } from './util.js';
import * as A from './art.js';
import * as D from './data.js';
import { drawLogo } from './logo.js';

const NAVY = A.NAVY, TEAL = A.TEAL, MINT = A.MINT, GOLD = A.GOLD;
const RED = '#a4262c', GREEN = '#1e6e4a';
const TIER_COL = ['#b8322b', '#c98a12', '#3f7f8c'];
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ago = (min) => (min >= 10080 ? 'a week' : min >= 1440 ? 'a day' : min >= 60 ? 'an hour' : `${min} minutes`);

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
    let s2 = sz, n2 = wrap(x, label, 0, 0, W - 32, s2, s2 * 1.25, null, wt, font);
    const maxL = st.maxLines || Math.max(1, Math.floor((H - 12) / (sz * 1.25)));
    while (n2 > maxL && s2 > 13) { s2 -= 1; n2 = wrap(x, label, 0, 0, W - 32, s2, s2 * 1.25, null, wt, font); }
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
// a short teaching note at the top of a station
function brief(x, X, Y, W, text, col = '#e8f2f6', edge = '#b8d6e0') {
  const n = wrap(x, text, 0, 0, W - 40, 21, 28, null, 500);
  rr(x, X, Y, W, n * 28 + 24, 10, col, edge, 2);
  wrap(x, text, X + 20, Y + 26, W - 40, 21, 28, '#20323e', 500);
  return n * 28 + 24;
}

export const CHECKS = {
  bia: { title: 'Business impact analysis', where: 'The cork board, behind on your left', done: 'Every activity ranked, with a maximum tolerable downtime (MTD).' },
  targets: { title: 'Recovery targets (RTO and RPO)', where: 'The till, on the left of the counter', done: 'An RTO and an RPO for each system, each one inside the MTD.' },
  backups: { title: 'Backup strategy', where: 'The backup box on the café table, on your right', done: '3-2-1 plus an offline copy, inside the budget and meeting the till\'s RPO.' },
  site: { title: 'Recovery site', where: 'Any of the four café banners in the corners', done: 'Poulton is the standby, with hot, warm and cold standby matched to each RTO.' },
  people: { title: 'Roles and communication', where: 'The staff laptop on the corner table, on your left', done: 'Roles given out, a contact list that works offline, and a customer message template.' },
};
export const ORDER = ['bia', 'targets', 'backups', 'site', 'people'];
export const HINTS = [
  ['bia', 'Impact analysis', ['Ask of each card: does losing it stop us trading, or break the law? Then it\'s critical. Could we cope for a day?', 'Critical: payments and food safety records. Important: click-and-collect and supplier orders. Can wait: payroll and the loyalty app.']],
  ['targets', 'RTO and RPO', ['RTO: how fast it must be back (inside the MTD). RPO: how much recent data you could lose. Pick the slowest one that still works.', 'Tills 1 hour / 15 min · Website 12 hours / 24 hours · Payroll 3 days / 1 week · Loyalty 3 days / 24 hours.']],
  ['backups', 'Backups', ['Watch the checklist on the right: each choice ticks rules off. Only one option can copy every 15 minutes.', 'One working plan: NAS under the counter + cloud every 15 minutes + USB drive taken home (£38 a month).']],
  ['site', 'Recovery site', ['A standby site must not share the same risk. Which café is away from the sea?', 'Poulton. Tills hot, office work warm, payroll and loyalty cold.']],
  ['people', 'People', ['Read what each person does day to day. The contact list has to work when the computers don\'t.', 'Owner leads, Dan safety, Priya comms, Coastline IT recovery · printed and on phones · the template with the gaps.']],
  ['storm', 'The storm night', ['Use your plan: safety first, then the most critical thing, then the right copy of the data.', 'Stay out of the water · card payments first · the newest copy that wasn\'t in the café · isolate the laptop · the offline copy · Poulton · the honest message.']],
];
globalThis.__REMOTE_HINTS = HINTS;
const VOICEMAIL = "Hi, it's me. There's an amber warning for the coast tonight: high winds, and a storm surge at high tide. And it's just hit me: we've got no plan for if things go wrong. If Fleetwood floods, we lose the till server, the office, everything. Can you write us a disaster recovery plan before the storm arrives? Everything you need is round the café: what we can't do without on the cork board, the till, the backup box on the table, the four café banners, and the staff laptop in the corner. Put it all in the plan binder on my laptop, and sign it off. If the storm does hit tonight, we'll be using it for real. Hints are on this phone.";

export function createGame(totalMinutes) {
  const G = {
    total: totalMinutes * 60, left: totalMinutes * 60, started: false, over: false, won: false,
    found: {}, hints: new Set(), penalties: 0, elapsed: 0, listeners: {},
    phase: 'plan', inject: 0, log: [], mistakes: [],
    on(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
    emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); },
    start() { if (!this.started) { this.started = true; this.emit('start'); } },
    penalty(s) { if (this.over) return; this.left -= s; this.penalties += s; this.emit('penalty', s); },
    find(k) { if (this.found[k] || this.over) return; this.found[k] = true; this.emit('find', k); },
    storm() { if (this.phase !== 'plan' || this.over) return; this.phase = 'storm'; this.emit('storm'); },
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
    const n = wrap(x, toast.text, 0, 0, w - 160, 25, 33, null, 600), bh = n * 33 + 34, y = h - 18 - bh;
    rr(x, 40, y, w - 80, bh, 14, toast.col);
    wrap(x, toast.text, w / 2, y + bh / 2 - (n - 1) * 16.5 + 1, w - 160, 25, 33, '#ffffff', 600, UI, 'center');
  };
  const withToast = (app) => { const d = app.draw; app.draw = (x, ui, w, h) => { d(x, ui, w, h); drawToast(x, w, h); }; app.live = true; return app; };
  const wrong = (msg, secs = 30) => { sfx.error(); G.penalty(secs); say(`${msg}  (−${secs} seconds)`, RED, 10); };
  const right = (msg) => { sfx.key(); say(msg, GREEN, 7); };
  const done = (k) => { G.find(k); sfx.good(); say(`Done: ${CHECKS[k].title}. It's in the plan binder on the owner's laptop.`, GREEN, 8); };
  const bg = (x, w, h) => { x.fillStyle = A.PALE; x.fillRect(0, 0, w, h); };
  const lockedMsg = (x, w, text) => { card(x, 200, 380, w - 400, 200, '#fff8e6', GOLD); wrap(x, text, w / 2, 450, w - 480, 26, 36, '#5a4300', 600, UI, 'center'); };

  // ================================================================== 1. cork board: business impact analysis
  const S1 = { tier: {}, ok: false };
  const bia = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Business impact analysis', 'cork board · what can we not do without, and for how long?');
      brief(x, 30, 92, w - 60, 'A business impact analysis (BIA) ranks what the business does by how much it hurts to lose it. The result for each activity is its maximum tolerable downtime (MTD): the longest it can stop before the damage is serious.');
      D.TIERS.forEach((t, i) => {
        const X = 30 + i * 520;
        rr(x, X, 186, 505, 74, 10, TIER_COL[i]);
        fitT(x, `${t.name}: MTD ${t.mtd}`, X + 20, 210, 465, 24, '#fff', 800);
        fitT(x, t.rule, X + 20, 242, 465, 18, '#ffffffd8', 500);
      });
      D.ACTIVITIES.forEach(([name, facts, ans, why], i) => {
        const X = 30 + (i % 2) * 778, Y = 276 + Math.floor(i / 2) * 202, a = S1.tier[i];
        card(x, X, Y, 762, 190, S1.ok ? '#f1f8f4' : '#ffffff', S1.ok ? '#9fcfb5' : '#d6dde3');
        fitT(x, name, X + 20, Y + 30, 720, 25, NAVY, 800);
        wrap(x, S1.ok ? '✓ ' + why : facts, X + 20, Y + 60, 720, 19, 25, S1.ok ? GREEN : '#33424d', 500);
        D.TIERS.forEach((t, j) => button(x, ui, X + 20 + j * 244, Y + 124, 232, 52, `${t.name} · ${t.mtd}`, `t${i}${j}`, () => { if (S1.ok) return; S1.tier[i] = j; sfx.click(); },
          a === j ? { ...on(TIER_COL[j]), size: 19 } : S1.ok ? { ...quiet, size: 19 } : { size: 19, fg: TIER_COL[j], border: TIER_COL[j] }));
      });
      if (S1.ok) tag(x, w / 2, 930, 'RANKED · IN THE PLAN BINDER', GREEN, '#fff', 'center', 22);
      else {
        const all = D.ACTIVITIES.every((_, i) => S1.tier[i] !== undefined);
        button(x, ui, w / 2 - 230, 896, 460, 68, all ? 'Check the ranking' : 'Rank every activity first', 'check', check1, all ? { ...on(NAVY), size: 26, weight: 800 } : { ...quiet, size: 22 });
      }
    },
  });
  function check1() {
    if (S1.ok || !D.ACTIVITIES.every((_, i) => S1.tier[i] !== undefined)) return;
    const bad = D.ACTIVITIES.map(([, , ans], i) => S1.tier[i] !== ans);
    const n = bad.filter(Boolean).length;
    if (!n) { S1.ok = true; room.redrawCork(Object.fromEntries(D.ACTIVITIES.map((a, i) => [i, a[2]]))); done('bia'); return; }
    const f = bad.findIndex(Boolean);
    wrong(`${n} ${n > 1 ? 'are' : 'is'} not right yet. Look again at "${D.ACTIVITIES[f][0]}": ${D.TIERS.map((t) => t.name.toLowerCase()).join(', ')}?`);
  }

  // ================================================================== 2. till: recovery targets (RTO and RPO)
  const S2 = { rto: {}, rpo: {}, ok: false };
  const targets = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Recovery targets', 'the till · how fast, and how much data could we lose?');
      if (!G.found.bia) { lockedMsg(x, w, 'These targets come from the impact analysis. Rank the activities on the cork board first (behind you, on the left), then come back.'); return; }
      card(x, 30, 92, 765, 112, '#e8f2f6', '#b8d6e0');
      fitT(x, 'RTO · recovery time objective', 50, 122, 725, 23, NAVY, 800);
      wrap(x, 'How quickly the system must be working again. It has to be shorter than the MTD.', 50, 154, 725, 19, 25, '#20323e', 500);
      card(x, 805, 92, 765, 112, '#eef6ec', '#bcd8b4');
      fitT(x, 'RPO · recovery point objective', 825, 122, 725, 23, '#2f5a26', 800);
      wrap(x, 'How much recent data you could lose, measured back in time. It decides how often you back up.', 825, 154, 725, 19, 25, '#20323e', 500);
      fitT(x, 'Pick the slowest, cheapest target that still meets the need: faster costs more.', w / 2, 226, w - 80, 21, '#8a5a00', 700, 'center');
      D.SYSTEMS.forEach(([name, covers, facts, mtd, , , whyT, whyP], i) => {
        const Y = 246 + i * 160;
        card(x, 30, Y, w - 60, 150, S2.ok ? '#f1f8f4' : '#ffffff', S2.ok ? '#9fcfb5' : '#d6dde3');
        fitT(x, name, 50, Y + 28, 330, 24, NAVY, 800); fitT(x, covers, 50, Y + 54, 330, 17, '#6b7680', 500);
        tag(x, 50, Y + 92, `MTD ${mtd}`, TIER_COL[mtd === '4 hours' ? 0 : mtd === '1 day' ? 1 : 2], '#fff', 'left', 16);
        wrap(x, facts, 196, Y + 82, 384, 15, 19, '#33424d', 500);
        T(x, 'RTO', 600, Y + 36, 18, NAVY, 800); T(x, 'RPO', 600, Y + 104, 18, '#2f5a26', 800);
        D.RTO_OPTS.forEach((o, j) => button(x, ui, 660 + j * 300, Y + 12, 288, 52, o, `rt${i}${j}`, () => { if (S2.ok) return; S2.rto[i] = j; sfx.click(); }, S2.rto[i] === j ? { ...on(NAVY), size: 21 } : S2.ok ? { ...quiet, size: 21 } : { size: 21, fg: NAVY }));
        D.RPO_OPTS.forEach((o, j) => button(x, ui, 660 + j * 300, Y + 80, 288, 52, o, `rp${i}${j}`, () => { if (S2.ok) return; S2.rpo[i] = j; sfx.click(); }, S2.rpo[i] === j ? { ...on('#2f5a26'), size: 21 } : S2.ok ? { ...quiet, size: 21 } : { size: 21, fg: '#2f5a26' }));
      });
      if (S2.ok) tag(x, w / 2, 918, 'TARGETS SET · IN THE PLAN BINDER', GREEN, '#fff', 'center', 22);
      else {
        const all = D.SYSTEMS.every((_, i) => S2.rto[i] !== undefined && S2.rpo[i] !== undefined);
        button(x, ui, w / 2 - 230, 890, 460, 64, all ? 'Check the targets' : 'Set every RTO and RPO first', 'check', check2, all ? { ...on(NAVY), size: 26, weight: 800 } : { ...quiet, size: 22 });
      }
    },
  });
  function check2() {
    if (S2.ok || !D.SYSTEMS.every((_, i) => S2.rto[i] !== undefined && S2.rpo[i] !== undefined)) return;
    const probs = [];
    D.SYSTEMS.forEach(([name, , , , rt, rp], i) => {
      if (S2.rto[i] !== rt) probs.push(`${name} RTO`);
      if (S2.rpo[i] !== rp) probs.push(`${name} RPO`);
    });
    if (!probs.length) { S2.ok = true; done('targets'); return; }
    const i = D.SYSTEMS.findIndex((s) => probs[0].startsWith(s[0])), s = D.SYSTEMS[i];
    const rtoBad = probs[0].endsWith('RTO');
    let msg = `${probs.length} not right yet. Start with the ${probs[0]}: `;
    if (rtoBad) msg += S2.rto[i] > s[4] ? `that's longer than its MTD allows (${s[3]}).` : `that works, but it's faster and dearer than its ${s[3]} MTD needs.`;
    else msg += S2.rpo[i] > s[5] ? "that would lose more data than the business can rebuild." : 'that backs up more often than needed. Read what can be rebuilt.';
    wrong(msg);
  }

  // ================================================================== 3. backup box: the backup strategy
  const S3 = { sel: { onsite: 'none', offsite: 'none', offline: 'none' }, ok: false };
  const chosen = () => D.COPY_SLOTS.map((sl) => sl.opts.find((o) => o.id === S3.sel[sl.id])).filter((o) => o.id !== 'none');
  function rules() {
    const c = chosen();
    return {
      three: 1 + c.length >= 3,
      two: c.some((o) => o.media === 'cloud'),
      one: c.some((o) => o.offsite),
      offline: c.some((o) => o.offline),
      rpo: c.some((o) => o.every <= D.TILL_RPO_MIN),
      budget: c.reduce((a, o) => a + o.cost, 0) <= D.BUDGET,
    };
  }
  const cost = () => chosen().reduce((a, o) => a + o.cost, 0);
  const backups = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Backup strategy', 'the backup box · quotes from Coastline IT');
      card(x, 30, 92, 1060, 66, '#eef2f4', '#d6dde3');
      fitT(x, 'Copy 1 is the live data: the till server under the Fleetwood counter and the office PC. Choose the other copies.', 50, 126, 1020, 21, '#33424d', 600);
      D.COPY_SLOTS.forEach((sl, si) => {
        const Y = 174 + si * 250;
        fitT(x, sl.name, 40, Y + 18, 1040, 24, NAVY, 800);
        sl.opts.forEach((o, j) => {
          const X = 30 + j * 356, sel = S3.sel[sl.id] === o.id;
          const hov = ui.region(X, Y + 38, 344, 196, `o${si}${j}`, () => { if (S3.ok) return; S3.sel[sl.id] = o.id; sfx.click(); });
          rr(x, X, Y + 38, 344, 196, 12, sel ? (o.id === 'none' ? '#f4f0ea' : '#e3f1f4') : hov && !S3.ok ? '#f3f8fa' : '#ffffff', sel ? (o.id === 'none' ? '#b9a98f' : TEAL) : '#d6dde3', sel ? 4 : 2);
          const n = wrap(x, o.label, 0, 0, 304, 21, 27, null, 700);
          wrap(x, o.label, X + 20, Y + 70, 304, 21, 27, o.id === 'none' ? '#7a6f60' : '#13232f', 700);
          if (o.detail) wrap(x, o.detail, X + 20, Y + 76 + n * 27, 304, 17, 22, '#5b6b76', 500);
          if (o.id !== 'none') { const ct = o.cost ? `£${o.cost} a month` : 'No monthly cost'; tag(x, X + 20, Y + 210, ct, sel ? TEAL : '#dfe6ea', sel ? '#fff' : '#33424d', 'left', 16); }
        });
      });
      // the live checklist
      const R = rules();
      card(x, 1110, 92, 460, 880, NAVY, NAVY);
      T(x, 'The 3-2-1 checklist', 1134, 130, 26, '#ffffff', 800);
      T(x, '(plus one copy offline)', 1134, 160, 18, '#a9c3d6', 500);
      D.RULES.forEach(([k, label], i) => {
        const Y = 196 + i * 92, okk = R[k];
        x.fillStyle = okk ? MINT : '#5c7387'; x.beginPath(); x.arc(1152, Y + 22, 18, 0, 7); x.fill();
        T(x, okk ? '✓' : '✗', 1152, Y + 23, 22, '#fff', 800, 'center');
        wrap(x, label, 1184, Y + 14, 360, 19, 25, okk ? '#ffffff' : '#c9d6e0', 600);
      });
      const c = cost();
      T(x, 'Cost', 1134, 772, 20, '#a9c3d6', 600);
      fitT(x, `£${c} a month`, 1134, 810, 400, 38, c > D.BUDGET ? '#ffb27a' : '#ffffff', 800);
      T(x, `Budget: £${D.BUDGET} a month`, 1134, 846, 18, '#a9c3d6', 500);
      if (S3.ok) tag(x, 1340, 920, 'LOCKED IN', GREEN, '#fff', 'center', 22);
      else {
        const all = Object.values(R).every(Boolean);
        button(x, ui, 1130, 880, 420, 72, all ? 'Lock in this plan' : 'Tick every rule first', 'lock', lock3, all ? { ...on(MINT), size: 26, weight: 800 } : { bg: '#284b66', hover: '#284b66', border: null, fg: '#a9c3d6', hoverFg: '#a9c3d6', size: 21 });
      }
    },
  });
  function lock3() {
    if (S3.ok || !Object.values(rules()).every(Boolean)) return;
    S3.ok = true; done('backups');
  }

  // ================================================================== 4. banners: the recovery site
  const S4 = { site: null, type: {}, focus: null };
  const site = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Recovery site', 'the four cafés · if Fleetwood can\'t open, where does its work go?');
      brief(x, 30, 92, w - 60, 'A standby site is where the work goes when the main site is lost. It must not share the same risk: a standby that floods in the same storm is no standby at all.');
      T(x, '1. Which café is the standby for Fleetwood?', 40, 192, 24, NAVY, 800);
      D.SITES.forEach((s, i) => {
        const X = 30 + i * 388, Y = 210, picked = S4.site === s.id, foc = S4.focus === s.id;
        card(x, X, Y, 376, 300, picked ? '#eef7f1' : '#ffffff', picked ? GREEN : foc ? s.col : '#d6dde3');
        x.fillStyle = s.col; x.fillRect(X + 2, Y + 2, 372, 10);
        fitT(x, s.name, X + 20, Y + 46, 200, 28, A.ESPRESSO, 800);
        tag(x, X + 356, Y + 46, `Flood risk ${s.flood.toLowerCase()}`, s.flood === 'High' ? '#b8322b' : '#2f7a4e', '#fff', 'right', 15);
        wrap(x, s.where, X + 20, Y + 86, 336, 17, 22, '#33424d', 600);
        wrap(x, 'Spare: ' + s.spare, X + 20, Y + 150, 336, 17, 22, '#5b6b76', 500);
        if (S4.site) { if (picked) tag(x, X + 188, Y + 268, '✓ STANDBY', GREEN, '#fff', 'center', 18); return; }
        button(x, ui, X + 20, Y + 236, 336, 50, s.id === 'Fleetwood' ? 'Fleetwood (the main site)' : `Use ${s.name}`, 'site' + i, () => pickSite(s.id), { size: 20, fg: A.ESPRESSO, border: s.col });
      });
      T(x, '2. How ready does each standby need to be?', 40, 548, 24, NAVY, 800);
      D.SITE_TYPES.forEach((t, j) => {
        const X = 30 + j * 520;
        rr(x, X, 566, 505, 86, 10, ['#7a1f24', '#8a5a00', '#28546b'][j]);
        fitT(x, `${t.name} · ${t.cost.toLowerCase()}`, X + 18, 592, 470, 22, '#fff', 800);
        wrap(x, t.detail, X + 18, 622, 470, 16, 21, '#ffffffd8', 500);
      });
      D.STANDBYS.forEach(([what, how, rto, ans], i) => {
        const Y = 666 + i * 102, a = S4.type[i];
        card(x, 30, Y, w - 60, 94, a ? '#f1f8f4' : '#ffffff', a ? '#9fcfb5' : '#d6dde3');
        fitT(x, what, 50, Y + 30, 560, 22, NAVY, 800);
        fitT(x, how, 50, Y + 62, 560, 17, '#5b6b76', 500);
        tag(x, 700, Y + 47, rto, NAVY, '#fff', 'center', 17);
        D.SITE_TYPES.forEach((t, j) => button(x, ui, 800 + j * 255, Y + 18, 243, 58, t.name, `ty${i}${j}`, () => pickType(i, t.id),
          a === t.id ? { ...on(['#7a1f24', '#8a5a00', '#28546b'][j]), size: 20 } : a ? { ...quiet, size: 20 } : { size: 20, fg: ['#7a1f24', '#8a5a00', '#28546b'][j] }));
      });
    },
  });
  function pickSite(id) {
    if (S4.site || G.found.site) return;
    if (id !== D.STANDBY) { wrong(D.STANDBY_WHY[id]); return; }
    S4.site = id; right(D.STANDBY_WHY[id]); finish4();
  }
  function pickType(i, t) {
    if (S4.type[i] || G.found.site) return;
    const [, , rto, ans] = D.STANDBYS[i];
    if (t !== ans) {
      const want = { hot: 'minutes', warm: 'a few hours', cold: '2 or 3 days' }, k = { hot: 0, warm: 1, cold: 2 };
      wrong(k[t] > k[ans] ? `${D.SITE_TYPES.find((s) => s.id === t).name} takes ${want[t]}: too slow for an ${rto}.` : `That would work, but it costs more than an ${rto} needs. Pick the cheapest one that's fast enough.`);
      return;
    }
    S4.type[i] = t; sfx.key(); finish4();
  }
  function finish4() { if (S4.site && D.STANDBYS.every((_, i) => S4.type[i])) done('site'); }

  // ================================================================== 5. staff laptop: roles and communication
  const S5 = { tab: 'roles', who: {}, rolesOk: false, contacts: null, message: null };
  const people = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, 'Roles and communication', 'the staff laptop · who does what, and how we tell people');
      [['roles', `1. Roles${S5.rolesOk ? '  ✓' : ''}`], ['contacts', `2. Contact list${S5.contacts !== null ? '  ✓' : ''}`], ['message', `3. Customer message${S5.message !== null ? '  ✓' : ''}`]].forEach(([id, label], i) =>
        button(x, ui, 30 + i * 400, 92, 384, 56, label, 'tab' + id, () => { S5.tab = id; sfx.click(); }, S5.tab === id ? { ...on(NAVY), size: 22 } : { size: 22, fg: NAVY }));
      if (S5.tab === 'roles') {
        D.PEOPLE.forEach((p, i) => {
          const X = 30 + i * 388;
          card(x, X, 166, 376, 120, '#ffffff');
          fitT(x, p.name, X + 20, 200, 336, 25, NAVY, 800);
          wrap(x, p.about, X + 20, 232, 336, 17, 22, '#33424d', 500);
        });
        D.ROLES.forEach(([role, what, ans], i) => {
          const Y = 304 + i * 132, a = S5.who[i];
          card(x, 30, Y, w - 60, 120, S5.rolesOk ? '#f1f8f4' : '#ffffff', S5.rolesOk ? '#9fcfb5' : '#d6dde3');
          fitT(x, role, 50, Y + 36, 440, 25, NAVY, 800);
          wrap(x, what, 50, Y + 72, 460, 18, 23, '#33424d', 500);
          D.PEOPLE.forEach((p, j) => button(x, ui, 540 + j * 254, Y + 30, 242, 60, p.name, `w${i}${j}`, () => { if (S5.rolesOk) return; S5.who[i] = p.id; sfx.click(); },
            a === p.id ? { ...on(TEAL), size: 21 } : S5.rolesOk ? { ...quiet, size: 21 } : { size: 21, fg: NAVY }));
        });
        if (!S5.rolesOk) {
          const all = D.ROLES.every((_, i) => S5.who[i]);
          button(x, ui, w / 2 - 230, 840, 460, 64, all ? 'Check the roles' : 'Give every role to someone', 'checkR', checkRoles, all ? { ...on(NAVY), size: 25, weight: 800 } : { ...quiet, size: 22 });
        }
      } else {
        const isC = S5.tab === 'contacts', list = isC ? D.CONTACTS : D.MESSAGES, got = isC ? S5.contacts : S5.message;
        const q = isC ? 'Where is the contact list kept?' : 'Which message template goes in the plan?';
        const why = isC ? 'Phone numbers for staff, Coastline IT, the insurer, the landlord and the suppliers.' : 'The template is filled in on the day, so nobody has to write a message under pressure.';
        T(x, q, 40, 192, 28, NAVY, 800);
        wrap(x, why, 40, 226, w - 80, 20, 26, '#33424d', 500);
        list.forEach(([text, ok, expl], j) => {
          const Y = 280 + j * 200, picked = got === j;
          button(x, ui, 30, Y, w - 60, 180, text, `m${j}`, () => pickComm(isC, j), picked ? { ...on(GREEN), size: 24, wrap: true } : got !== null ? { ...quiet, size: 24, wrap: true } : { size: 24, wrap: true, fg: '#13232f' });
        });
      }
    },
  });
  function checkRoles() {
    if (S5.rolesOk || !D.ROLES.every((_, i) => S5.who[i])) return;
    const bad = D.ROLES.filter(([, , ans], i) => S5.who[i] !== ans);
    if (bad.length) { wrong(`${bad.length} ${bad.length > 1 ? 'roles are' : 'role is'} with the wrong person. Start with "${bad[0][0]}": who does that day to day?`); return; }
    S5.rolesOk = true; right('Roles agreed. Now the contact list.'); setTimeout(() => { if (S5.contacts === null) S5.tab = 'contacts'; }, 900); finish5();
  }
  function pickComm(isC, j) {
    const list = isC ? D.CONTACTS : D.MESSAGES;
    if ((isC ? S5.contacts : S5.message) !== null || G.found.people) return;
    if (!list[j][1]) { wrong(list[j][2]); return; }
    if (isC) S5.contacts = j; else S5.message = j;
    right(list[j][2]);
    setTimeout(() => { if (isC && S5.message === null) S5.tab = 'message'; else if (!S5.rolesOk) S5.tab = 'roles'; }, 1200);
    finish5();
  }
  function finish5() { if (S5.rolesOk && S5.contacts !== null && S5.message !== null) done('people'); }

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
        T(x, 'The owner, Pour Decisions  ·  Friday 17:52', 250, 250, 30, A.ESPRESSO, 700);
        button(x, ui, 250, 290, 300, 64, '▶  Play message', 'play', () => { S7.played = true; sfx.click(); sfx.stopVoice(); sfx.speak('voicemail', { always: true }); }, { ...on(A.ORANGE), size: 26 });
        wrap(x, '"' + VOICEMAIL + '"', 80, 410, w - 180, 25, 36, '#2a2a2a');
      } else {
        HINTS.forEach(([id, name, hs], i) => {
          const cx = 40 + (i % 3) * 513, cy = 172 + Math.floor(i / 3) * 400, cw = 493, ch = 388;
          card(x, cx, cy, cw, ch, '#ffffff');
          const fin = id === 'storm' ? G.won : G.found[id];
          fitT(x, name, cx + 20, cy + 36, fin ? cw - 120 : cw - 40, 26, A.ESPRESSO, 800);
          if (fin) tag(x, cx + cw - 16, cy + 36, 'Done', '#dff3e6', GREEN, 'right', 18);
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

  // ================================================================== the plan: a summary of the group's own choices
  const plan = {
    bia: () => D.ACTIVITIES.map(([n, , t]) => `${n}: ${D.TIERS[t].name.toLowerCase()} (MTD ${D.TIERS[t].mtd})`),
    targets: () => D.SYSTEMS.map(([n, , , , rt, rp]) => `${n}: RTO ${D.RTO_OPTS[rt]}, RPO ${D.RPO_OPTS[rp]}`),
    backups: () => ['Copy 1: the live data (till server and office PC)', ...chosen().map((o, i) => `Copy ${i + 2}: ${o.label}${o.cost ? ` (£${o.cost} a month)` : ''}`), `Total: £${cost()} a month`],
    site: () => [`Standby site: ${S4.site || D.STANDBY} (inland, low flood risk)`, ...D.STANDBYS.map(([w, how, rto, t]) => `${w}: ${D.SITE_TYPES.find((s) => s.id === t).name.toLowerCase()} (${rto})`)],
    people: () => [...D.ROLES.map(([r, , p]) => `${r}: ${D.PEOPLE.find((q) => q.id === p).name}`), 'Contact list: printed in the plan, and on every manager\'s phone', `Customer message: ${D.MESSAGES[1][0]}`],
    testing: () => [D.TESTING[1][0]],
  };
  // the same plan, condensed for the panel beside the incident log
  const short = {
    bia: () => ['Critical (4 h): payments, food safety', 'Important (1 day): online and supplier orders', 'Can wait (1 week): payroll, loyalty app'],
    targets: () => D.SYSTEMS.map(([n, , , , rt, rp]) => `${n}: RTO ${D.RTO_OPTS[rt]} · RPO ${D.RPO_OPTS[rp]}`),
    backups: () => chosen().map((o) => o.label),
    site: () => [`Standby: ${S4.site || D.STANDBY}`, 'Tills hot · office warm · payroll and loyalty cold'],
    people: () => ['Lead: the owner · safety: Dan', 'Comms: Priya · recovery: Coastline IT', 'Contacts printed and on phones'],
    testing: () => ['Monthly test restore · tabletop every 6 months'],
  };
  // the plan's six parts: a 2 x 3 grid in the binder, or one column beside the incident log
  function drawPlanSections(x, X, Y, W, H, compact) {
    const parts = D.PLAN_PARTS, cols = compact ? 1 : 2, rows = parts.length / cols, cw = (W - (cols - 1) * 16) / cols, ch = H / rows;
    parts.forEach(([k, name, about], i) => {
      const bx = X + (i % cols) * (cw + 16), by = Y + Math.floor(i / cols) * ch, bh = ch - 10;
      const isDone = k === 'testing' ? S8.test !== null : G.found[k];
      rr(x, bx, by, cw, bh, 10, isDone ? '#ffffff' : '#eceff1', isDone ? GREEN : '#d0d6da', 2);
      tag(x, bx + 14, by + 25, isDone ? '✓' : String(i + 1), isDone ? GREEN : '#cfd5d9', isDone ? '#fff' : '#5b6470', 'left', 16);
      fitT(x, name, bx + 62, by + 26, cw - 80, compact ? 19 : 23, isDone ? '#13232f' : '#6b7079', 800);
      const lines = isDone ? (compact ? short : plan)[k]() : [k === 'testing' ? 'Choose it on the "Testing and sign-off" tab.' : `${about}. Where: ${CHECKS[k].where.toLowerCase()}.`];
      const fs = compact ? 14 : 17, lh = Math.round(fs * 1.3);
      x.save(); x.beginPath(); x.rect(bx, by, cw, bh - 6); x.clip();
      let ly = by + 52 + (compact ? -4 : 0);
      for (const l of lines) ly += wrap(x, (isDone ? '• ' : '') + l, bx + 20, ly, cw - 40, fs, lh, isDone ? '#2a2a2a' : '#8a8f98', 500) * lh;
      x.restore();
    });
  }

  // ================================================================== owner's laptop: the plan binder and sign-off
  const S8 = { tab: 'plan', test: null, msg: null };
  const nDone = () => ORDER.filter((k) => G.found[k]).length;
  function signOff() {
    if (G.phase !== 'plan' || G.over) return;
    if (nDone() < ORDER.length) { S8.msg = [`Finish all five stations first (${nDone()} of 5 done).`, '#8a5a00']; sfx.error(); return; }
    if (S8.test === null) { S8.msg = ['Choose how the plan will be tested first.', '#8a5a00']; sfx.error(); return; }
    S8.msg = ['Signed off. The plan is in the binder. Now let\'s hope you never need it...', GREEN]; sfx.good();
    setTimeout(() => G.storm(), 1600);
  }
  const binder = withToast({
    draw(x, ui, w, h) {
      bg(x, w, h);
      titleBar(x, w, "The plan binder", 'Pour Decisions · disaster recovery and business continuity plan', A.ESPRESSO);
      [['plan', `Our plan (${nDone() + (S8.test !== null ? 1 : 0)}/6 parts)`], ['sign', 'Testing and sign-off']].forEach(([id, label], i) =>
        button(x, ui, 40 + i * 420, 94, 400, 60, label, 'tab' + id, () => { S8.tab = id; sfx.click(); }, S8.tab === id ? { ...on(A.ESPRESSO), size: 23 } : { size: 23, fg: A.ESPRESSO }));
      if (S8.tab === 'plan') { drawPlanSections(x, 40, 172, w - 80, 800, false); return; }
      T(x, 'How will you keep the plan working?', 40, 196, 28, A.ESPRESSO, 800);
      D.TESTING.forEach(([t, ok, why], j) => {
        const picked = S8.test === j;
        button(x, ui, 40, 222 + j * 140, w - 80, 124, t, `test${j}`, () => pickTest(j), picked ? { ...on(GREEN), size: 23, wrap: true } : S8.test !== null ? { ...quiet, size: 23, wrap: true } : { size: 23, wrap: true, fg: '#13232f' });
      });
      card(x, 40, 660, w - 80, 190, '#fff8e6', '#e8cf8f');
      T(x, 'Signing off', 64, 696, 24, '#5a4300', 800);
      wrap(x, 'When all five stations are done and the testing is chosen, sign the plan off. The storm is due at high tide tonight: signing off moves the clock on to the storm, and you\'ll be using your plan for real, with the choices you made.', 64, 730, w - 128, 20, 27, '#5a4300', 500);
      button(x, ui, 40, 872, 520, 88, G.phase === 'plan' ? 'Sign off the plan' : 'Signed off', 'submit', signOff, G.phase === 'plan' ? { ...on(GREEN), size: 30, weight: 800 } : { ...quiet, size: 26 });
      if (S8.msg) { rr(x, 580, 872, w - 620, 88, 12, S8.msg[1]); wrap(x, S8.msg[0], 580 + (w - 620) / 2, 904, w - 660, 22, 28, '#fff', 700, UI, 'center'); }
    },
  });
  function pickTest(j) {
    if (S8.test !== null || G.phase !== 'plan') return;
    if (!D.TESTING[j][1]) { wrong(D.TESTING[j][2]); return; }
    S8.test = j; right(D.TESTING[j][2]); S8.msg = null;
  }

  // ================================================================== the storm: the incident log, using the group's plan
  const S9 = { answered: false, outcome: null, tries: 0 };
  // what each restore option is, built from the group's own backup choices
  function restoreOpts(kind) {
    const copies = chosen();
    const survives = (o) => (kind === 'flood' ? o.offsite : o.offline);
    const alive = copies.filter(survives), best = Math.min(...alive.map((o) => o.every));
    return copies.map((o) => {
      if (!survives(o)) {
        const why = kind === 'flood' ? (o.id === 'usb' ? 'That USB drive was plugged into the office PC in the Fleetwood café: it is under water.' : 'The NAS box was under the counter: it is under water.')
          : o.id === 'cloudN' ? 'The cloud copy was connected, so it synced the encrypted files and overwrote the good ones.' : o.id === 'cloud15' ? 'The ransomware used the saved password to delete its old versions: only encrypted files are left.' : 'It was connected to the network, so it was encrypted too (and it was in the flooded café anyway).';
        return [o.label, false, why];
      }
      if (o.every > best) return [o.label, false, `It survived, but it's up to ${ago(o.every)} old. A newer copy survived too, so you'd lose more data than you need to.`];
      const lost = ago(o.every);
      return [o.label, true, kind === 'flood'
        ? `Restored from the cloud. Sales records lost: up to ${lost}, inside your 15-minute RPO. The café was shut at 23:40, so nothing real was lost.`
        : `Clean files restored from the offline copy. Up to ${lost} of office work to redo${o.every >= 10080 ? ': the payroll hours are typed in again from the paper timesheets, as your RPO allowed' : ': a morning of office work'}.`];
    });
  }
  function siteOpts() {
    return [
      [`${D.STANDBY}, the standby site in the plan`, true, `Fleetwood's office work moves to the laptops in Poulton's back room (warm standby), and click-and-collect orders are picked up there. Inland, so the storm didn't touch it.`],
      ['Cleveleys: it\'s closer', false, 'Cleveleys is on the same coast road: the promenade flooded too, and it is closed today. That is why your plan chose an inland standby.'],
      ['Keep everything shut until Fleetwood reopens', false, 'A week with no click-and-collect and no supplier orders is longer than the 1-day MTD in your impact analysis.'],
    ];
  }
  const injectOpts = (inj) => (inj.restore ? restoreOpts(inj.restore) : inj.site ? siteOpts() : inj.opts);
  function answer(j) {
    const inj = D.INJECTS[G.inject];
    if (!inj || S9.answered || G.over) return;
    const [text, ok, why] = injectOpts(inj)[j];
    if (!ok) { S9.tries++; G.mistakes.push([inj.at, why]); wrong(why, 30); return; }
    S9.answered = true; S9.outcome = why; sfx.good();
    G.log.push({ at: inj.at, who: inj.who, q: inj.q, a: text, why, first: S9.tries === 0 });
    if (G.inject === D.INJECTS.length - 1) setTimeout(() => G.win(), 2400);
  }
  function next() {
    if (!S9.answered || G.over) return;
    G.inject++; S9.answered = false; S9.outcome = null; S9.tries = 0; sfx.click();
    G.emit('inject', G.inject);
  }
  const incident = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#0f1a24'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Incident log', 'the storm night · using your plan', '#7a1f24');
      const inj = D.INJECTS[Math.min(G.inject, D.INJECTS.length - 1)];
      // timeline
      D.INJECTS.forEach((q, i) => {
        const X = 30 + i * 146, past = i < G.inject || (i === G.inject && S9.answered), cur = i === G.inject;
        rr(x, X, 92, 136, 54, 10, past ? '#1f5a3c' : cur ? '#7a1f24' : '#1d2b38', cur ? '#ff9a80' : null, 2);
        fitT(x, q.at.replace('Sat ', ''), X + 68, 120, 120, 20, past || cur ? '#ffffff' : '#6d8094', 700, 'center');
      });
      fitT(x, `Step ${Math.min(G.inject + 1, D.INJECTS.length)} of ${D.INJECTS.length}`, 1070, 120, 160, 20, '#a9b8c6', 600);
      // the message
      card(x, 30, 166, 1010, 236, '#16242f', '#2c4256');
      x.fillStyle = '#c8643b'; x.beginPath(); x.arc(92, 230, 40, 0, 7); x.fill();
      T(x, inj.who === 'Coastline IT' ? 'IT' : inj.who[0], 92, 232, 34, '#fff', 800, 'center');
      fitT(x, `${inj.who} · ${inj.role}`, 150, 214, 700, 26, '#ffffff', 800);
      T(x, inj.at, 1016, 214, 22, '#ff9a80', 700, 'right');
      wrap(x, `"${inj.say}"`, 150, 254, 860, 21, 28, '#dfe8ef', 500);
      T(x, inj.q, 40, 438, 27, '#ffffff', 800);
      const opts = injectOpts(inj);
      const oh = Math.min(118, (400 - 14 * (opts.length - 1)) / opts.length);
      opts.forEach(([text, ok], j) => {
        const Y = 462 + j * (oh + 14);
        button(x, ui, 30, Y, 1010, oh, text, `a${j}`, () => answer(j), S9.answered ? (ok ? { ...on(GREEN), size: 21, wrap: true } : { bg: '#1d2b38', hover: '#1d2b38', border: null, fg: '#6d8094', hoverFg: '#6d8094', size: 21, wrap: true })
          : { bg: '#ffffff', hover: '#fff4cc', size: 21, wrap: true, fg: '#13232f' });
      });
      if (S9.answered) {
        const n = wrap(x, S9.outcome, 0, 0, 760, 20, 26, null, 600), bh = Math.max(96, n * 26 + 30);
        rr(x, 30, 980 - bh - 10, 1010, bh, 12, '#1f5a3c');
        wrap(x, S9.outcome, 50, 980 - bh + 18, 760, 20, 26, '#eaf7ef', 600);
        if (G.inject < D.INJECTS.length - 1) button(x, ui, 830, 980 - bh + 6, 190, bh - 22, 'Next ▶', 'next', next, { bg: '#ffffff', hover: '#d9f2e3', border: null, fg: GREEN, size: 26, weight: 800 });
        else fitT(x, 'Back in business', 925, 980 - bh / 2 - 10, 190, 22, '#9fe6c4', 800, 'center');
      }
      // your plan, for reference
      rr(x, 1060, 166, 510, 814, 12, '#f2f5f7');
      T(x, 'Your plan', 1080, 196, 24, A.ESPRESSO, 800);
      drawPlanSections(x, 1072, 214, 486, 756, true);
    },
  });

  // ================================================================== intro / win / lose / facilitator menu
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#18222c'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#d6820f'; x.fillRect(0, 0, w, 12);
      A.drawPDImage(x, w / 2 - 100, 36, 200);
      drawLogo(x, 40, 40, 170);
      T(x, 'RAINY DAY', w / 2, 300, 96, A.CREAM, 900, 'center', A.HEAD);
      fitT(x, `Pour Decisions · Fleetwood café · ${D.NIGHT}, an amber weather warning`, w / 2, 362, 1400, 28, '#d9c2a3', 400, 'center');
      wrap(x, "A storm is due at high tide tonight, and the business has no plan for when things go wrong. Write its first disaster recovery and business continuity plan before the storm arrives. Then the storm comes, and you find out whether your plan works.", w / 2, 420, 1320, 27, 38, '#f3ebdc', 400, UI, 'center');
      rr(x, 160, 530, 1280, 160, 14, '#24323e');
      wrap(x, 'Part 1, the plan: start with the voicemail on the phone (right wall). Five stations round the café each make one part of the plan: the cork board, the till, the backup box, the café banners and the staff laptop. Then choose the testing and sign it off in the binder on the counter.\nPart 2, the storm: the incident log takes you through the night, using your plan.', w / 2, 568, 1200, 22, 32, '#dbe4ec', 400, UI, 'center');
      rr(x, 160, 706, 1280, 64, 14, '#21392f');
      fitT(x, 'Explores disaster recovery and business continuity: why it matters, what goes in a plan, and writing one.', w / 2, 739, 1220, 23, '#bfe8cf', 600, 'center');
      button(x, ui, w / 2 - 220, 800, 440, 104, `START  (${fmt(G.total)})`, 'start', () => { sfx.unlock(); sfx.good(); G.start(); }, { bg: A.ORANGE, hover: '#dd7a4f', border: null, fg: '#ffffff', hoverFg: '#ffffff', size: 44, weight: 800, r: 16 });
      T(x, 'Facilitator menu: click the wall clock (above the cork board)', w - 40, h - 34, 20, '#8fa0ae', 400, 'right');
    },
  };
  const again = (x, ui, w, h, col, X = w / 2 - 180) => button(x, ui, X, h - 106, 360, 80, 'Play again', 'again', () => host.restart(), { bg: col, hover: '#ffffff', border: null, fg: '#000', size: 32, weight: 800, r: 14 });
  const win = {
    draw(x, ui, w, h) {
      x.fillStyle = '#122019'; x.fillRect(0, 0, w, h);
      x.fillStyle = MINT; x.fillRect(0, 0, w, 12);
      A.drawPDImage(x, 40, 30, 120);
      T(x, 'BACK IN BUSINESS', w / 2 + 40, 80, 64, '#9fe6c4', 900, 'center', A.HEAD);
      fitT(x, 'Three cafés traded all Saturday, Fleetwood\'s work moved to Poulton, and no ransom was paid.', w / 2 + 40, 140, 1300, 25, A.CREAM, 500, 'center');
      const first = G.log.filter((l) => l.first).length;
      [['Time taken', fmt(G.elapsed)], ['Right first time', `${first} of ${D.INJECTS.length}`], ['Hints used', String(G.hints.size)]].forEach(([k, v], i) => {
        const cx = 330 + i * 470;
        rr(x, cx - 200, 176, 400, 86, 14, '#1f3328');
        fitT(x, k, cx, 202, 360, 20, '#bfe8cf', 500, 'center'); T(x, v, cx, 238, 32, '#ffffff', 700, 'center');
      });
      T(x, 'How the plan held up', 60, 304, 27, '#9fe6c4', 800);
      const flood = restoreOpts('flood').find((o) => o[1]), off = restoreOpts('ransom').find((o) => o[1]);
      const res = [
        ['Card payments', 'Back on 4G and the cloud till by 07:10: 40 minutes, inside the 1-hour RTO.'],
        ['Sales records', flood ? `Restored from "${flood[0]}": inside the 15-minute RPO.` : 'Restored from the cloud.'],
        ['Office files', off ? `Restored from "${off[0]}", the copy ransomware couldn't reach.` : 'Restored from the offline copy.'],
        ['Ransom paid', '£0. The laptop was isolated, cleaned and restored.'],
        ['Fleetwood\'s work', 'Moved to Poulton, the inland standby, the same morning.'],
      ];
      let ry = 330;
      res.forEach(([k, v]) => { tag(x, 60, ry + 14, k, MINT, '#0d2017', 'left', 17); ry += 34; ry += wrap(x, v, 60, ry + 8, 700, 18, 24, '#e6efe9') * 24 + 10; });
      T(x, 'What you practised', 820, 304, 27, '#9fe6c4', 800);
      let by = 340;
      D.PRACTISED.forEach((t) => { by += wrap(x, '•  ' + t, 820, by, 720, 18, 24, '#e6efe9') * 24 + 8; });
      if (G.mistakes.length) {
        T(x, 'Lessons for the real thing', 820, by + 24, 22, '#ffcf9a', 800);
        by += 50;
        G.mistakes.slice(0, 3).forEach(([at, why]) => { by += wrap(x, `${at}: ${why}`, 820, by, 720, 16, 21, '#f3dcc4') * 21 + 6; });
      }
      button(x, ui, w / 2 + 20, h - 106, 420, 80, 'Print our plan', 'print', () => host.printPlan(planText()), { bg: '#ffffff', hover: '#d9f2e3', border: null, fg: GREEN, size: 30, weight: 800, r: 14 });
      again(x, ui, w, h, '#9fe6c4', w / 2 - 400);
    },
  };
  const lose = {
    draw(x, ui, w, h) {
      x.fillStyle = '#1e1411'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c3262c'; x.fillRect(0, 0, w, 12);
      const stormed = G.phase === 'storm';
      T(x, stormed ? 'STILL DOWN' : 'THE STORM ARRIVED', w / 2, 120, 90, '#ff7a5a', 900, 'center', A.HEAD);
      fitT(x, stormed ? 'Time ran out before the business was back on its feet.' : 'High tide came, and the business still had no plan: nobody knew what to do first.', w / 2, 210, 1440, 30, '#f3d6cc', 500, 'center');
      ORDER.forEach((k, i) => {
        const cx = 800 + ((i % 3) - 1) * 440, cy = 290 + Math.floor(i / 3) * 130, v = G.found[k];
        rr(x, cx - 200, cy, 400, 110, 14, v ? '#1f3328' : '#3a1a14');
        fitT(x, CHECKS[k].title, cx, cy + 40, 360, 24, '#ffffff', 600, 'center');
        T(x, v ? 'Done' : 'Not done', cx, cy + 80, 23, v ? '#9fe6c4' : '#ff9a80', 700, 'center');
      });
      const cx = 800 + 440, cy = 420;
      rr(x, cx - 200, cy, 400, 110, 14, stormed ? '#1f3328' : '#3a1a14');
      fitT(x, 'The storm night', cx, cy + 40, 360, 24, '#ffffff', 600, 'center');
      T(x, stormed ? `${G.log.length} of ${D.INJECTS.length} steps` : 'Not reached', cx, cy + 80, 23, stormed ? '#ffcf9a' : '#ff9a80', 700, 'center');
      wrap(x, 'Every part of the plan matters when it goes wrong. Have another go, and see how far you get without hints.', w / 2, 620, 1240, 28, 40, '#e8d0c8', 400, UI, 'center');
      again(x, ui, w, h, '#ff9a80');
    },
  };
  // a printable copy of the group's plan
  function planText() {
    return D.PLAN_PARTS.map(([k, name]) => ({ name, lines: G.found[k] || k === 'testing' ? plan[k]() : ['(not completed)'] }));
  }
  const SM = { confirm: null, view: 'progress' };
  const ANSWERS = [
    ['1. Cork board (BIA)', D.ACTIVITIES.map(([n, , t]) => `${n}: ${D.TIERS[t].name}`).join(' · ')],
    ['2. Till (RTO / RPO)', D.SYSTEMS.map(([n, , , , rt, rp]) => `${n}: ${D.RTO_OPTS[rt]} / ${D.RPO_OPTS[rp]}`).join(' · ')],
    ['3. Backup box', 'Must include the 15-minute cloud backup and an offline copy, with 3+ copies, under £60. e.g. NAS + cloud 15 min + USB taken home (£38).'],
    ['4. Banners (recovery site)', 'Poulton · tills hot · office work warm · payroll and loyalty cold'],
    ['5. Staff laptop', 'Owner incident lead · Dan site safety · Priya comms · Coastline IT recovery · printed + on phones · the template with gaps'],
    ['Binder', 'Monthly test restore, six-monthly tabletop, review after changes'],
    ['The storm', 'Stay out, call the owner · card payments · cloud 15-min copy · isolate the laptop · the offline copy · Poulton · the honest Facebook post'],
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
      B(3, SM.confirm === 'restart' ? 'Click again to restart' : 'Restart game', 'restart', () => { if (SM.confirm === 'restart') host.restart(); else SM.confirm = 'restart'; }, SM.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      B(4, SM.view === 'answers' ? 'Hide answers' : SM.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (SM.view === 'answers') SM.view = 'progress'; else if (SM.confirm === 'ans') { SM.view = 'answers'; SM.confirm = null; } else SM.confirm = 'ans'; });
      B(5, G.phase === 'plan' ? 'Skip the next station' : 'Skip to the next step', 'skip', () => skipNext());
      rr(x, 800, 100, 760, 870, 14, '#1f1814');
      let y = 140;
      if (SM.view === 'answers') {
        ANSWERS.forEach(([k, v]) => { T(x, k, 830, y, 22, '#f2c879', 700); y += 24; y += wrap(x, v, 830, y, 700, 16, 21, '#ece2d4') * 21 + 12; });
      } else {
        T(x, 'Part 1: the plan', 830, y, 28, '#f2c879', 700); y += 50;
        ORDER.forEach((k) => { fitT(x, `${CHECKS[k].title}: ${G.found[k] ? 'done' : '—'}`, 830, y, 700, 23, G.found[k] ? '#9fe6c4' : '#d9c9b8'); y += 42; });
        fitT(x, `Testing chosen: ${S8.test !== null ? 'yes' : '—'}`, 830, y, 700, 23, S8.test !== null ? '#9fe6c4' : '#d9c9b8'); y += 60;
        T(x, 'Part 2: the storm', 830, y, 28, '#f2c879', 700); y += 46;
        fitT(x, G.phase === 'storm' ? `Step ${Math.min(G.inject + 1, D.INJECTS.length)} of ${D.INJECTS.length}, ${G.mistakes.length} wrong choice${G.mistakes.length === 1 ? '' : 's'}` : 'Starts when the plan is signed off', 830, y, 700, 23, '#d9c9b8'); y += 50;
        T(x, `Hints used: ${G.hints.size}`, 830, y, 23, '#d9c9b8');
        wrap(x, 'Tip: pause the timer after each station to talk it through with the class.', 830, y + 60, 700, 20, 27, '#a8927e');
      }
    },
    onClose() { SM.confirm = null; },
  };
  // the facilitator's skip: completes the next station with the right answers, or the current storm step
  function skipNext() {
    sfx.click();
    if (G.phase === 'storm') { const inj = D.INJECTS[G.inject]; if (!inj) return; if (!S9.answered) { const j = injectOpts(inj).findIndex((o) => o[1]); S9.tries = 1; answer(j); } else next(); return; }
    const k = ORDER.find((o) => !G.found[o]);
    if (!k) { if (S8.test === null) S8.test = 1; return; }
    if (k === 'bia') { D.ACTIVITIES.forEach((a, i) => { S1.tier[i] = a[2]; }); S1.ok = true; room.redrawCork(Object.fromEntries(D.ACTIVITIES.map((a, i) => [i, a[2]]))); }
    if (k === 'targets') { D.SYSTEMS.forEach((s, i) => { S2.rto[i] = s[4]; S2.rpo[i] = s[5]; }); S2.ok = true; }
    if (k === 'backups') { S3.sel = { onsite: 'nas', offsite: 'cloud15', offline: 'home' }; S3.ok = true; }
    if (k === 'site') { S4.site = D.STANDBY; D.STANDBYS.forEach((s, i) => { S4.type[i] = s[3]; }); }
    if (k === 'people') { D.ROLES.forEach((r, i) => { S5.who[i] = r[2]; }); S5.rolesOk = true; S5.contacts = 1; S5.message = 1; }
    G.find(k);
  }
  return { bia, targets, backups, site, people, phone, binder, incident, intro, win, lose, menu, say, answer, next, skipNext, injectOpts, S1, S2, S3, S4, S5, S7, S8, S9 };
}
