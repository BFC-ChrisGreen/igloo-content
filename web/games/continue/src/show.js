// CONTINUE?: the show's running order, rules and scoring. No three.js, no DOM: main.js draws it and plays the sound.
// Segments run one after another; each has phases (title, ask, reveal…) driven by tick(dt).
import { QUESTIONS } from './questions.js';
import * as QA from './qbank/a.js';
import * as QB from './qbank/b.js';
import * as QC from './qbank/c.js';

function shuffle(a, R = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// every question we have, by round (the spares go wherever their difficulty fits)
export function questionPools() {
  const spare = QUESTIONS.spare || [];
  return {
    r1: [...QUESTIONS.r1, ...(QA.r1 || []), ...spare.filter((q) => q.diff <= 2)],
    r2: [...QUESTIONS.r2, ...(QA.r2 || [])],
    r3: [...QUESTIONS.r3, ...(QB.r3 || [])],
    r4: [...QUESTIONS.r4, ...(QB.r4 || []), ...spare.filter((q) => q.diff >= 3)],
    r5: [...QUESTIONS.r5, ...(QC.r5 || [])],
    final: [...QUESTIONS.final, ...(QC.final || [])],
  };
}
// pick n at random, preferring questions this machine hasn't asked recently
const RECENT = 'continue:recent';
function recent() { try { return new Set(JSON.parse(localStorage.getItem(RECENT) || '[]')); } catch (e) { return new Set(); } }
function remember(ids) { try { const old = JSON.parse(localStorage.getItem(RECENT) || '[]'); localStorage.setItem(RECENT, JSON.stringify([...ids, ...old].slice(0, 400))); } catch (e) { /* storage blocked */ } }
function choose(pool, n, used) {
  const fresh = shuffle(pool.filter((q) => !used.has(q.id))), stale = shuffle(pool.filter((q) => used.has(q.id)));
  return [...fresh, ...stale].slice(0, n);
}
// a copy of a question with its options in a new order (the answer index follows)
function remix(q) {
  if (q.type !== 'mc' && q.type !== 'clues') return q;
  const order = shuffle([0, 1, 2, 3]);
  return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
}

export const COLOURS = ['#ff3b6b', '#29b6ff', '#ffc22e', '#3ddc84']; // option A–D
export const SHAPES = ['▲', '◆', '●', '■'];
export const PLAYER_COLS = ['#ff5ab4', '#29d8ff', '#ffd23a', '#5dff9a', '#b07bff', '#ff8a3a', '#40e0d0', '#ff4f4f', '#9ad0ff', '#d4ff4a', '#ff9ad8', '#7aa0ff'];

// what MAXX says. {n} = a player's name, {s} = a score
export const LINES = {
  intro: ["Gooood evening, Igloo! Welcome to CONTINUE?, the only game show that runs on pure gamer knowledge!", "I'm your host, MAXX. Phones out, thumbs ready. Nothing can possibly go wrong tonight."],
  r1: ["Round one: the Tutorial. Gentle questions. Hold your phone, press the answer. Faster answers score more."],
  t1: ["Ooh, a little patch just dropped. Patch one point zero one: wrong answers now COST you points.", "Oh, and I've shuffled the buttons on your phones. Read carefully, speedrunners!"],
  r2: ["Round two: Speedrun! Clues appear one at a time. Lock in early for big points. Lock in wrong and you lose some."],
  t2: ["Hmm. Hmm hmm. Something's wrong with the save file.", "The top of the leaderboard and the bottom... have SWAPPED. Don't look at me. I'm only the host."],
  r3: ["Round three: the Loading Screen. Put games in order, and guess the numbers. Closest wins."],
  t3: ["Do you hear that? That's the sound of me... upgrading.", "You've all been answering so well. Too well. The host has entered the game."],
  r4: ["Round four: BOSS FIGHT. I am the boss. Every right answer damages me. Every wrong answer heals me.", "Work together, or lose ten percent of everything. Ha. Ha. Ha."],
  p2: ["Phase two! Now you'll see the answers for... less time."],
  bossDown: ["No. NO. Critical hit! You beat me. Take your loot.", "...Respawning."],
  bossWin: ["The boss wins! Everyone loses ten percent. I love this job."],
  r5: ["Round five: Permadeath. Before each question, bet your points. Right doubles your bet. Wrong loses it.", "Drop to zero and you're a ghost. Ghosts can haunt the answers. Ghosts can lie."],
  oneLife: ["Last question of the round. One life. Get it wrong and you're a ghost. No matter your score."],
  final: ["The final! New Game Plus! Our top three step up.", "Everyone else, you are the chat. Before each question, curse a finalist. Cursed players get less time."],
  crash: ["What... is happening... to my... sh-sh-show..."],
  cont: ["CONTINUE? Everybody, tap CONTINUE on your phone to save the show! FAST!"],
  saved: ["You... saved it. Fine. FINE. Let's crown a winner."],
  lost: ["Game over. Just kidding. You can't get rid of me that easily. Let's crown a winner."],
  win: ["And the champion of CONTINUE? is... {n}!", "Thanks for playing. Same time next week. I'll be waiting. I'm always waiting."],
  right: ["Nailed it!", "Correct! The crowd goes wild!", "Yes! Big brain energy.", "Absolutely right."],
  wrong: ["Ooh, nobody got that.", "Not even close!", "Tough one."],
  allRight: ["Everyone got it! Too easy? I'll fix that."],
};


export function createShow(opts) {
  const short = !!opts.short;
  const used = recent(), picked = [];
  const take = (arr, n) => { const out = choose(arr, short ? Math.max(2, Math.ceil(n / 2)) : n, used).map(remix); for (const q of out) { used.add(q.id); picked.push(q.id); } return out; };
  // the running order
  const R = questionPools();
  const SEG = [
    { id: 'intro', kind: 'talk', lines: 'intro', title: 'CONTINUE?', sub: 'The show that won\'t let you quit', mood: 'lobby', corrupt: 0 },
    { id: 'r1', kind: 'round', name: 'ROUND 1', title: 'TUTORIAL', sub: 'Easy does it. Faster answers score more.', lines: 'r1', qs: take(R.r1, 7), time: 15, corrupt: 0 },
    { id: 't1', kind: 'twist', title: 'PATCH 1.01', sub: 'Wrong answers now cost points. Your buttons are shuffled.', lines: 't1', corrupt: 0.12, effect: 'patch' },
    { id: 'r2', kind: 'round', name: 'ROUND 2', title: 'SPEEDRUN', sub: 'Clues appear one by one. Lock in early for more points.', lines: 'r2', qs: take(R.r2, 6), time: 18, corrupt: 0.18 },
    { id: 't2', kind: 'twist', title: 'SAVE CORRUPTED', sub: 'The top and bottom of the leaderboard have swapped.', lines: 't2', corrupt: 0.3, effect: 'swap' },
    { id: 'r3', kind: 'round', name: 'ROUND 3', title: 'LOADING SCREEN', sub: 'Put them in order. Guess the numbers. Closest wins.', lines: 'r3', qs: interleave([...take(R.r3.filter((q) => q.type === 'order'), 3), ...take(R.r3.filter((q) => q.type === 'number'), 3)]), time: 25, corrupt: 0.35 },
    { id: 't3', kind: 'twist', title: 'THE HOST HAS ENTERED THE GAME', sub: 'Boss fight incoming.', lines: 't3', corrupt: 0.55, effect: 'boss' },
    { id: 'r4', kind: 'round', name: 'ROUND 4', title: 'BOSS FIGHT', sub: 'Everyone vs MAXX. Right answers hurt him. Wrong answers heal him.', lines: 'r4', qs: take(R.r4, 7), time: 15, boss: true, corrupt: 0.6 },
    { id: 'r5', kind: 'round', name: 'ROUND 5', title: 'PERMADEATH', sub: 'Bet before every question. Hit zero and you become a ghost.', lines: 'r5', qs: take(R.r5, 5), time: 18, wager: true, corrupt: 0.72 },
    { id: 'final', kind: 'round', name: 'FINAL', title: 'NEW GAME+', sub: 'The top three play. Everyone else curses them.', lines: 'final', qs: take(R.final, 4), time: 16, final: true, corrupt: 0.88 },
    { id: 'crash', kind: 'continue', title: 'CONTINUE?', lines: 'crash', corrupt: 1 },
    { id: 'end', kind: 'end' },
  ];
  function interleave(r3) { const o = r3.filter((q) => q.type === 'order'), n = r3.filter((q) => q.type === 'number'), out = []; for (let i = 0; i < Math.max(o.length, n.length); i++) { if (o[i]) out.push(o[i]); if (n[i]) out.push(n[i]); } return out; }

  remember(picked);
  const players = new Map();
  const S = { seg: -1, phase: 'lobby', t: 0, dur: 0, qi: 0, q: null, ends: 0, patched: false, shuffled: false, boss: null, wrongCost: 0, mash: 0, mashGoal: 0, reveal: null, finalists: [], curses: {}, haunts: {}, phase2: false, history: [], paused: false };
  const ev = opts.on || (() => {});
  const seg = () => SEG[S.seg] || null;
  const list = () => [...players.values()];
  const active = () => list().filter((p) => p.connected !== false);
  const canAnswer = (p) => { const s = seg(); if (s && s.final) return S.finalists.includes(p.id); if (s && s.wager) return !p.ghost; return true; };

  function addPlayer(id, name) {
    if (players.has(id)) { players.get(id).connected = true; players.get(id).name = name || players.get(id).name; return players.get(id); }
    const p = { id, name: name || 'Player', col: PLAYER_COLS[players.size % PLAYER_COLS.length], score: 0, ghost: false, answer: null, at: 0, last: 0, streak: 0, wager: null, perm: [0, 1, 2, 3], correct: 0, connected: true };
    players.set(id, p); ev('join', p); return p;
  }
  function setPhase(phase, dur) { S.phase = phase; S.t = 0; S.dur = dur; ev('phase', phase); }
  function startSeg(i) {
    S.seg = i; const s = seg(); if (!s) return;
    S.qi = 0; S.phase2 = false;
    ev('seg', s);
    if (s.kind === 'talk') setPhase('talk', 0);
    else if (s.kind === 'round') { if (s.boss) S.boss = { hp: 100, max: 100 }; if (s.final) pickFinalists(); setPhase('title', 0); }
    else if (s.kind === 'twist') { applyTwist(s.effect); setPhase('twist', 0); }
    else if (s.kind === 'continue') { S.mash = 0; S.mashGoal = Math.max(30, active().length * 12); setPhase('crash', 0); }
    else if (s.kind === 'end') setPhase('end', 0);
  }
  function applyTwist(effect) {
    if (effect === 'patch') { S.wrongCost = 250; S.shuffled = true; for (const p of players.values()) p.perm = shuffle([0, 1, 2, 3]); }
    if (effect === 'swap') {
      const ranked = rank();
      if (ranked.length >= 3) { const a = ranked[0], b = ranked[ranked.length - 1]; const t = a.score; a.score = b.score; b.score = t; S.swapped = [a.id, b.id]; } else S.swapped = null;
    }
  }
  function pickFinalists() { S.finalists = rank().filter((p) => p.connected !== false).slice(0, 3).map((p) => p.id); for (const p of players.values()) p.ghost = false; }
  const rank = () => list().sort((a, b) => b.score - a.score);

  // ---------------------------------------------------------------- questions
  function nextQuestion() {
    const s = seg();
    if (S.qi >= s.qs.length) { endRound(); return; }
    S.q = s.qs[S.qi];
    for (const p of players.values()) { p.answer = null; p.at = 0; p.last = 0; p.wager = null; }
    S.curses = {}; S.haunts = {}; S.reveal = null;
    if (S.shuffled) for (const p of players.values()) p.perm = shuffle([0, 1, 2, 3]);
    if (s.wager) { setPhase('wager', 9); return; }
    if (s.final) { setPhase('curse', 9); return; }
    ask();
  }
  function ask() {
    const s = seg(), q = S.q;
    let time = q.type === 'order' || q.type === 'number' ? Math.max(s.time, 22) : s.time;
    if (s.boss && S.phase2) time = 11;
    setPhase('ask', time);
    S.ends = time;
    S.oneLife = s.wager && S.qi === s.qs.length - 1;
  }
  function answer(id, v) {
    const p = players.get(id), s = seg();
    if (!p || S.phase !== 'ask' || p.answer != null || !canAnswer(p)) return false;
    if (s.final && S.t > S.dur - curseCut(id)) return false; // cursed finalists run out of time sooner
    const q = S.q;
    if (q.type === 'mc' || q.type === 'clues') { if (!(v >= 0 && v <= 3)) return false; }
    else if (q.type === 'order') { if (!Array.isArray(v) || v.length !== 4 || new Set(v).size !== 4 || v.some((k) => !(k >= 0 && k <= 3))) return false; }
    else if (q.type === 'number') { v = Number(v); if (!isFinite(v)) return false; }
    p.answer = v; p.at = S.t;
    ev('answered', p);
    const need = active().filter(canAnswer).length;
    if (active().filter((pp) => canAnswer(pp) && pp.answer != null).length >= need && need > 0) S.t = Math.max(S.t, S.dur - 1.2);
    return true;
  }
  const curseCut = (id) => (S.curses[id] || 0) * 3;
  function wager(id, frac) { const p = players.get(id); if (!p || S.phase !== 'wager' || p.ghost) return; p.wager = Math.max(0, Math.min(1, frac)); ev('answered', p); }
  function haunt(id, v) { const p = players.get(id); if (!p || S.phase !== 'ask' || !p.ghost || !(v >= 0 && v <= 3)) return; if (p.haunt != null) return; p.haunt = v; S.haunts[v] = (S.haunts[v] || 0) + 1; ev('haunt', v); }
  function curse(id, target) { const p = players.get(id); if (!p || S.phase !== 'curse' || S.finalists.includes(id) || p.cursed || !S.finalists.includes(target)) return; p.cursed = target; S.curses[target] = (S.curses[target] || 0) + 1; ev('curse', target); }
  function mash(id) { if (S.phase !== 'continue') return; const p = players.get(id); if (!p) return; S.mash = Math.min(S.mashGoal, S.mash + 1); p.mashes = (p.mashes || 0) + 1; }

  function score() {
    const s = seg(), q = S.q, dm = 1 + 0.25 * ((q.diff || 1) - 1), res = { right: [], wrong: [], none: [], counts: [0, 0, 0, 0], deltas: {} };
    let best = null;
    if (q.type === 'number') { for (const p of players.values()) if (p.answer != null) { const d = Math.abs(p.answer - q.answer); if (best == null || d < best) best = d; } }
    for (const p of players.values()) {
      if (!canAnswer(p) && !(s.wager && p.ghost)) continue;
      let pts = 0, ok = false;
      const frac = p.answer != null ? Math.max(0, 1 - p.at / S.dur) : 0;
      if (p.answer == null) { res.none.push(p.id); }
      else if (q.type === 'mc' || q.type === 'clues') {
        res.counts[p.answer]++;
        ok = p.answer === q.answer;
        if (q.type === 'clues') { const stage = clueStage(p.at); pts = ok ? [1000, 700, 400][stage] : -S.wrongCost; }
        else pts = ok ? Math.round((500 + 500 * frac) * dm) : -S.wrongCost;
      } else if (q.type === 'order') {
        const right = sortedIdx(q); let n = 0; for (let k = 0; k < 4; k++) if (p.answer[k] === right[k]) n++;
        ok = n === 4; pts = n * 250 + (ok ? 250 : 0);
      } else if (q.type === 'number') {
        const d = Math.abs(p.answer - q.answer), span = Math.max(1, (q.max - q.min));
        ok = d === best; pts = ok ? 1000 : Math.max(0, Math.round(600 * (1 - d / (span * 0.25))));
      }
      if (s.wager) { const stake = Math.round(Math.max(0, p.score) * (p.wager ?? 0.25)); pts = ok ? stake : -stake; if (S.oneLife && !ok) p.ghost = true; }
      if (s.final) pts = ok ? Math.round(pts * 2) : pts;
      p.score += pts; res.deltas[p.id] = pts;
      if (ok) { p.correct++; p.streak++; res.right.push(p.id); } else { p.streak = 0; if (p.answer != null) res.wrong.push(p.id); }
      if (s.wager && p.score <= 0 && !p.ghost) { p.ghost = true; p.score = 0; }
    }
    if (s.boss) {
      const n = Math.max(1, active().length), dmgEach = 100 / (n * s.qs.length) * 1.9;
      const dmg = res.right.reduce((a, id) => a + dmgEach * (1 + Math.max(0, 1 - (players.get(id).at / S.dur))) / 1.5, 0), heal = res.wrong.length * dmgEach * 0.35;
      S.boss.hp = Math.max(0, Math.min(S.boss.max, S.boss.hp - dmg + heal)); res.boss = { dmg, heal };
    }
    S.reveal = res; S.history.push({ q, res });
    return res;
  }
  const sortedIdx = (q) => q.items.map((it, i) => [it.v, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const clueStage = (t) => (t < S.dur / 3 ? 0 : t < (2 * S.dur) / 3 ? 1 : 2);
  function endRound() {
    const s = seg();
    if (s.boss) { S.bossResult = S.boss.hp <= 0 ? 'down' : 'win'; if (S.bossResult === 'down') for (const p of players.values()) p.score += 1000; else for (const p of players.values()) p.score = Math.round(p.score * 0.9); setPhase('bossend', 0); return; }
    setPhase('board', 7);
  }

  // ---------------------------------------------------------------- the clock
  function tick(dt) {
    if (S.paused || S.phase === 'lobby' || S.phase === 'end') return;
    S.t += dt;
    const s = seg();
    if (S.phase === 'ask' && s.boss && !S.phase2 && S.qi === Math.floor(s.qs.length / 2) && S.t < 0.05) { /* handled on entry */ }
    if (S.dur > 0 && S.t >= S.dur) advance();
  }
  // talk / title / twist phases wait for main.js to call done() when MAXX finishes talking
  function advance() {
    const s = seg();
    switch (S.phase) {
      case 'talk': case 'twist': startSeg(S.seg + 1); break;
      case 'title': nextQuestion(); break;
      case 'wager': for (const p of players.values()) if (!p.ghost && p.wager == null) p.wager = 0.25; ask(); break;
      case 'curse': ask(); break;
      case 'ask': score(); setPhase('reveal', S.q.type === 'order' || S.q.type === 'number' ? 8 : 7); break;
      case 'reveal':
        S.qi++;
        if (s.boss && !S.phase2 && S.qi === Math.floor(s.qs.length / 2) && S.qi < s.qs.length) { S.phase2 = true; setPhase('phase2', 0); break; }
        nextQuestion(); break;
      case 'phase2': nextQuestion(); break;
      case 'bossend': setPhase('board', 7); break;
      case 'board': startSeg(S.seg + 1); break;
      case 'crash': setPhase('continue', 12); break;
      case 'continue': S.saved = S.mash >= S.mashGoal; setPhase('saved', 0); break;
      case 'saved': startSeg(S.seg + 1); break;
      default: break;
    }
  }
  function skipQuestion() { if (S.phase === 'ask') S.t = S.dur; else advance(); }
  function skipRound() { const s = seg(); if (s && s.kind === 'round') { S.qi = s.qs.length; if (S.phase === 'ask') { score(); } setPhase('board', 4); } else advance(); }
  return {
    S, SEG, players, seg, list, active, rank, canAnswer, addPlayer, startSeg, answer, wager, haunt, curse, mash, tick, advance, skipQuestion, skipRound,
    sortedIdx, clueStage, start() { startSeg(0); },
    timeLeft: () => Math.max(0, S.dur - S.t),
  };
}
