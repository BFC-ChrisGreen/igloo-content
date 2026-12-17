// CONTINUE?: a gaming game show for the Igloo that slowly goes wrong. Players answer on their phones;
// MAXX, the AI host, glitches round by round until he is the final boss. No phones? The room plays as one team.
import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI, CW, CH } from './ui.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { buildStudio } from './studio.js';
import { createShow, LINES, COLOURS, SHAPES } from './show.js';
import { createScreens, bezel, neonTitle, optionTile, timerRing, PINK, CYAN, GOLD, GREEN, RED, INK, DIM, IT, fmtN, SANS, KAN, MONO } from './screens.js';
import { createNet } from './net.js';
import { dirAt, rr, fitT, wrap } from './util.js';
import { drawLogo, onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [1172, 3];

const q = new URLSearchParams(location.search);
const FAST = +q.get('fast') || 0; // testing: speeds the clock up and shortens MAXX's lines
const E = createEngine({ bloom: 0.75, bloomRadius: 0.55, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const screens = createScreens(E.rig);
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: (who, text, az, dur) => screens.caption(text, dur || 3),
});
const studio = buildStudio();
E.world.add(studio.root);
const ui = createUI(E.rig);
setupDesktop(E, ui, { meshes: () => [], blockKeys: () => false });

// ---------------------------------------------------------------- the show
let team = q.get('team') === '1';
const show = createShow({ short: q.get('short') === '1', on: onShowEvent });
const S = show.S;
let started = false, waves = [], twistT = 0, revealT = 0;

// MAXX talks one line after another, then the show moves on
let talkQ = [], talking = null, talkUntil = 0, talkDone = null;
function say(lines, then, mood = 'happy') {
  const arr = (Array.isArray(lines) ? lines : [lines]).map((l) => l.replace('{n}', winnerName()));
  talkQ = arr.map((l) => ({ text: l, mood })); talkDone = then || null; nextLine();
}
function nextLine() {
  const l = talkQ.shift();
  if (!l) { talking = null; studio.host.talk(false); const f = talkDone; talkDone = null; if (f) setTimeout(f, FAST ? 50 : 500); return; }
  talking = l; studio.host.talk(true);
  const dur = (sfx.hostSay ? sfx.hostSay(l.text, l.mood) : 0) || Math.max(2.2, l.text.length / 14);
  if (!sfx.hostSay) screens.caption(l.text, dur);
  talkUntil = performance.now() + (FAST ? 300 : dur * 1000 + 250);
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const winnerName = () => (show.rank()[0] || { name: 'nobody' }).name;
const hostMood = () => (S.seg >= 6 ? (S.seg >= 9 ? 'evil' : 'glitch') : 'happy');

function onShowEvent(kind, a) {
  if (kind === 'join') { sfx.sting && sfx.sting('join'); waves.push({ id: a.id, t: performance.now() }); pushAll(); }
  if (kind === 'answered') { pushTo(a.id); }
  if (kind === 'seg') {
    const s = a;
    studio.setCorruption(s.corrupt || 0); if (sfx.setCorruption) sfx.setCorruption(s.corrupt || 0);
    if (s.kind === 'talk') { studio.setMood('lobby'); music('lobby'); studio.setScreens('CONTINUE?', 'LIVE'); say(LINES[s.lines], () => show.advance(), 'happy'); }
    if (s.kind === 'round') { studio.setMood(s.boss ? 'boss' : s.final ? 'final' : 'question'); studio.setScreens(s.name, s.title); sting('roundStart'); music(s.boss ? 'boss' : s.final ? 'final' : 'question'); say(LINES[s.lines], () => show.advance(), hostMood()); }
    if (s.kind === 'twist') {
      twistT = performance.now(); studio.setMood('twist'); studio.host.setFace(s.effect === 'boss' ? 'evil' : 'smug'); sting('twist'); sting('glitch'); studio.flash('#b07bff'); sfx.crowd && sfx.crowd('gasp', 1); studio.gasp();
      studio.setScreens('!!', s.title);
      say(LINES[s.lines], () => { studio.host.setFace(s.effect === 'boss' ? 'angry' : 'happy'); show.advance(); }, s.effect === 'boss' ? 'evil' : 'glitch');
    }
    if (s.kind === 'continue') { studio.setMood('final'); studio.host.setFace('glitch'); music('none'); sting('glitch'); say(LINES.crash, () => show.advance(), 'glitch'); }
    if (s.kind === 'end') { studio.setCorruption(S.saved ? 0 : 0.45); if (sfx.setCorruption) sfx.setCorruption(S.saved ? 0 : 0.45); music('results'); studio.setMood('results'); studio.confetti(); studio.cheer(1); sfx.crowd && sfx.crowd('cheer', 1); sting('fanfare'); studio.host.setFace('happy'); say(LINES.win, null, 'happy'); }
    pushAll();
  }
  if (kind === 'phase') {
    const s = show.seg(), ph = a;
    if (ph === 'ask') { sting('reveal'); studio.setMood(s && s.boss ? 'boss' : 'question'); music(s && s.kind === 'round' && s.id === 'r2' ? 'speed' : s && s.boss ? 'boss' : s && s.final ? 'final' : 'question'); lastTick = 99; }
    if (ph === 'reveal') onReveal();
    if (ph === 'board') { studio.setMood('results'); music('lobby'); studio.cheer(0.5); }
    if (ph === 'wager') { studio.setMood('tension'); sting('coin'); }
    if (ph === 'curse') { studio.setMood('tension'); }
    if (ph === 'phase2') { sting('bossRoar'); studio.flash('#ff3b4f'); studio.host.setFace('angry'); say(LINES.p2, () => show.advance(), 'evil'); }
    if (ph === 'bossend') { const down = S.bossResult === 'down'; if (down) { sting('damage'); studio.confetti(); studio.cheer(1); sfx.crowd && sfx.crowd('cheer', 1); studio.host.setFace('shock'); } else { sting('bossRoar'); studio.boo(); sfx.crowd && sfx.crowd('boo', 1); studio.host.setFace('evil'); } say(LINES[down ? 'bossDown' : 'bossWin'], () => show.advance(), down ? 'glitch' : 'evil'); }
    if (ph === 'continue') { music('none'); studio.setScreens('CONTINUE?', ''); lastTick = 99; say(LINES.cont, null, 'glitch'); }
    if (ph === 'saved') { const ok = S.saved; studio.setCorruption(ok ? 0.15 : 0.9); if (sfx.setCorruption) sfx.setCorruption(ok ? 0.15 : 0.9); if (ok) { studio.confetti(); studio.cheer(1); sting('levelup'); } else sting('eliminate'); studio.host.setFace(ok ? 'shock' : 'evil'); say(LINES[ok ? 'saved' : 'lost'], () => show.advance(), ok ? 'happy' : 'evil'); }
    pushAll();
  }
  if (kind === 'curse' || kind === 'haunt') { sting('glitch'); }
}
function onReveal() {
  revealT = performance.now();
  const r = S.reveal, n = show.active().filter(show.canAnswer).length || 1;
  if (!r) return;
  if (r.right.length) { sting('correct'); studio.flash('#3ddc84'); studio.cheer(Math.min(1, 0.4 + r.right.length / n)); sfx.crowd && sfx.crowd(r.right.length === n ? 'cheer' : 'applause', 0.8); }
  else { sting('wrong'); studio.flash('#ff3b4f'); studio.boo(); sfx.crowd && sfx.crowd('boo', 0.7); }
  if (r.boss && r.boss.dmg > 0) setTimeout(() => sting('damage'), 600);
  const line = r.right.length === n && n > 1 ? pick(LINES.allRight) : r.right.length ? pick(LINES.right) : pick(LINES.wrong);
  if (!talking && Math.random() < 0.6) say([line], null, hostMood());
}
const music = (m) => { if (sfx.music) sfx.music(m); };
const sting = (m) => { if (sfx.sting) sfx.sting(m); };
let lastTick = 99;

// ---------------------------------------------------------------- phones
let qrImg = null, qrFor = '';
const net = createNet({
  onStatus(N) {
    if (N.qrUrl && N.qrUrl !== qrFor) { qrFor = N.qrUrl; const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { qrImg = im; }; im.src = N.qrUrl; }
    if (N.online && !started) net.lobby();
  },
  onRoster(list) {
    for (const p of list) { const sp = show.players.get(p.id); if (sp) sp.connected = p.connected; }
  },
  onData(id, d) { handle(id, d); },
});
function handle(id, d) {
  const r = net.roster.find((p) => p.id === id);
  if (d.a === 'hello') { const p = show.addPlayer(id, r ? r.name : 'Player'); p.connected = true; pushTo(id); return; }
  if (!show.players.has(id)) { if (!r) return; show.addPlayer(id, r.name); }
  if (d.a === 'wave') { waves.push({ id, t: performance.now() }); studio.cheer(0.25); return; }
  if (d.a === 'ans') { if (d.q === (S.q && S.q.id)) show.answer(id, d.v); return; }
  if (d.a === 'wager') { show.wager(id, +d.v); return; }
  if (d.a === 'haunt') { show.haunt(id, +d.v); pushTo(id); return; }
  if (d.a === 'curse') { show.curse(id, String(d.v)); pushTo(id); return; }
  if (d.a === 'mash') { show.mash(id); return; }
}
const rankOf = (id) => show.rank().findIndex((p) => p.id === id) + 1;
function phoneView(p) {
  const s = show.seg(), base = { t: 'v', name: p.name, col: p.col, score: p.score, rank: started ? rankOf(p.id) : 0, ghost: p.ghost, boss: !!(s && s.boss), corrupt: s ? s.corrupt || 0 : 0 };
  const left = show.timeLeft(), qq = S.q;
  if (!started || S.phase === 'lobby') return { ...base, v: 'lobby' };
  switch (S.phase) {
    case 'ask': {
      if (s.final && !S.finalists.includes(p.id)) return { ...base, v: 'wait', title: 'YOU ARE THE CHAT', msg: 'Watch the finalists sweat.' };
      if (s.wager && p.ghost) {
        if (qq.type !== 'mc') return { ...base, v: 'wait', title: '👻 GHOST', msg: 'Watch from beyond.' };
        return { ...base, v: 'haunt', qid: qq.id, q: qq.q, opts: [0, 1, 2, 3].map((i) => ({ i, text: qq.options[i] })), ends: left, answered: p.haunt ?? null };
      }
      const myLeft = s.final ? Math.max(0, left - (S.curses[p.id] || 0) * 3) : left;
      if (qq.type === 'mc' || qq.type === 'clues') {
        const hidden = s.boss && S.phase2 && S.t < 4;
        return { ...base, v: 'mc', qid: qq.id, q: qq.type === 'mc' ? qq.q : null, clue: qq.type === 'clues' ? qq.clues[show.clueStage(S.t)] : null, opts: hidden ? [] : p.perm.map((i) => ({ i, text: qq.options[i] })), ends: myLeft, answered: p.answer };
      }
      if (qq.type === 'order') return { ...base, v: 'order', qid: qq.id, q: qq.q, items: qq.items.map((it) => it.label), hint: qq.q.toLowerCase(), ends: myLeft, answered: p.answer != null };
      return { ...base, v: 'number', qid: qq.id, q: qq.q, min: qq.min, max: qq.max, unit: qq.unit || '', ends: myLeft, answered: p.answer };
    }
    case 'reveal': {
      const r = S.reveal, d = r ? r.deltas[p.id] : undefined;
      if (d === undefined) return { ...base, v: 'wait', title: p.ghost ? '👻' : 'LOOK UP!', msg: s.final ? 'Did your curse work?' : 'Eyes on the big screen' };
      return { ...base, v: 'result', ok: r.right.includes(p.id), none: r.none.includes(p.id), delta: d, badText: d > 0 ? 'SO CLOSE!' : qq.type === 'number' ? 'NOT CLOSEST' : 'WRONG', right: rightText(qq), extra: p.ghost && s.wager ? 'You are a ghost now. Next question, haunt the living.' : qq.fact };
    }
    case 'wager': return p.ghost ? { ...base, v: 'wait', title: '👻 GHOST', msg: 'The living are betting. You\'ll haunt the next question.' } : { ...base, v: 'wager', ends: left, chosen: p.wager, oneLife: s.wager && S.qi === s.qs.length - 1 };
    case 'curse': return S.finalists.includes(p.id) ? { ...base, v: 'wait', title: 'FINALIST', msg: 'The chat is cursing someone. Get ready.' } : { ...base, v: 'curse', ends: left, finalists: S.finalists.map((id) => { const f = show.players.get(id); return { id, name: f.name, col: f.col }; }), chosen: p.cursed || null };
    case 'continue': return { ...base, v: 'continue', fill: S.mash / S.mashGoal };
    case 'end': { const rk = rankOf(p.id); return { ...base, v: 'end', rank: rk, winner: rk === 1 }; }
    default: {
      const titles = { talk: ['LOOK UP!', 'MAXX is talking'], title: [s ? s.title : '', s ? s.sub : ''], twist: ['⚠ TWIST ⚠', s ? s.sub : ''], board: ['LEADERBOARD', `You are #${rankOf(p.id)}`], phase2: ['PHASE 2', 'Answers will hide for a moment'], bossend: [S.bossResult === 'down' ? 'BOSS DOWN!' : 'THE BOSS WINS', ''], crash: ['ERR0R', 'S-s-stand by…'], saved: [S.saved ? 'SAVED!' : 'GAME OVER?', ''] }[S.phase] || ['LOOK UP!', ''];
      return { ...base, v: 'wait', title: titles[0], msg: titles[1] };
    }
  }
}
function rightText(qq) {
  if (!qq) return '';
  if (qq.type === 'mc' || qq.type === 'clues') return qq.options[qq.answer];
  if (qq.type === 'order') return show.sortedIdx(qq).map((i) => qq.items[i].label).join(' → ');
  return fmtN(qq.answer) + (qq.unit ? ' ' + qq.unit : '');
}
const lastSent = new Map();
function pushTo(id) {
  const p = show.players.get(id); if (!p || !net.online) return;
  const v = phoneView(p), key = JSON.stringify({ ...v, ends: undefined, score: v.score });
  if (lastSent.get(id) === key) return;
  lastSent.set(id, key); net.to(id, v);
}
function pushAll() { for (const id of show.players.keys()) pushTo(id); }
let mashT = 0;

// ---------------------------------------------------------------- the main screen
function drawMain(x, w, h, t) {
  screens.beginMain();
  const s = show.seg(), glitch = s ? (s.corrupt || 0) : 0;
  bezel(x, w, h, s && s.boss ? RED : PINK, glitch * (0.3 + 0.7 * Math.random()));
  if (!started) return drawLobby(x, w, h, t);
  switch (S.phase) {
    case 'talk': drawLogoCard(x, w, h, t); break;
    case 'title': drawTitleCard(x, w, h, s.name, s.title, s.sub, s.boss ? RED : s.final ? GOLD : PINK); break;
    case 'twist': drawTwist(x, w, h, t, s.title, s.sub); break;
    case 'phase2': drawTwist(x, w, h, t, 'PHASE 2', 'Answers hide for the first few seconds. Less time.'); break;
    case 'wager': drawWager(x, w, h); break;
    case 'curse': drawCurse(x, w, h); break;
    case 'ask': drawAsk(x, w, h, t, false); break;
    case 'reveal': drawAsk(x, w, h, t, true); break;
    case 'board': drawBoard(x, w, h); break;
    case 'bossend': drawTitleCard(x, w, h, 'BOSS FIGHT', S.bossResult === 'down' ? 'BOSS DOWN!' : 'THE BOSS WINS', S.bossResult === 'down' ? 'Everyone gets +1,000 loot.' : 'Everyone loses 10% of their points.', S.bossResult === 'down' ? GREEN : RED); break;
    case 'crash': drawTwist(x, w, h, t, 'ERR0R', 'FATAL EXCEPTION IN HOST.EXE'); break;
    case 'continue': drawContinue(x, w, h, t); break;
    case 'saved': drawTitleCard(x, w, h, '', S.saved ? 'SHOW SAVED!' : 'GAME OVER', S.saved ? 'You mashed CONTINUE hard enough.' : '…or is it?', S.saved ? GREEN : RED); break;
    case 'end': drawEnd(x, w, h); break;
    default: drawLogoCard(x, w, h, t);
  }
}
function drawLobby(x, w, h, t) {
  drawLogo(x, 40, 34, 170);
  neonTitle(x, 'CONTINUE?', w / 2, 140, 1000, 150, PINK);
  fitT(x, 'THE GAMING GAME SHOW THAT WON\'T LET YOU QUIT', w / 2, 236, 1200, 34, CYAN, 800, 'center', SANS);
  // join
  rr(x, 70, 290, 520, 680, 28, 'rgba(0,0,0,.35)', CYAN, 3);
  fitT(x, 'JOIN ON YOUR PHONE', 330, 330, 460, 34, CYAN, IT, 'center', KAN);
  if (net.online && qrImg) {
    rr(x, 130, 360, 400, 400, 18, '#fff'); x.imageSmoothingEnabled = false; x.drawImage(qrImg, 140, 370, 380, 380); x.imageSmoothingEnabled = true;
    fitT(x, `ROOM ${net.room}`, 330, 810, 460, 54, '#fff', IT, 'center', KAN);
    fitT(x, 'Scan, type your name, join', 330, 862, 460, 26, DIM, 500, 'center', SANS);
  } else {
    const msg = net.status === 'off' ? (net.error || 'Phones need the Igloo Games website') : net.status === 'old' ? net.error : 'Connecting to the phone server…';
    wrap(x, msg, 330, 470, 440, 32, 42, INK, 600, SANS, 'center');
    wrap(x, 'No phones? Play as one studio team, choosing answers on this screen.', 330, 640, 440, 26, 36, DIM, 500, SANS, 'center');
  }
  // players
  rr(x, 630, 290, 1220, 520, 28, 'rgba(0,0,0,.35)', PINK, 3);
  const ps = show.list();
  fitT(x, ps.length ? `CONTESTANTS · ${ps.length}` : 'WAITING FOR CONTESTANTS…', 1240, 330, 1100, 34, PINK, IT, 'center', KAN);
  const cols = ps.length > 24 ? 4 : 3, cw = 1160 / cols;
  ps.slice(0, 40).forEach((p, i) => {
    const wv = waves.find((wq) => wq.id === p.id && performance.now() - wq.t < 900);
    const bounce = wv ? Math.sin((performance.now() - wv.t) / 900 * Math.PI) * 16 : 0;
    const X = 660 + (i % cols) * cw, Y = 370 + Math.floor(i / cols) * 62 - bounce;
    rr(x, X, Y, cw - 16, 52, 26, 'rgba(255,255,255,.08)', p.col, 3);
    x.fillStyle = p.col; x.beginPath(); x.arc(X + 28, Y + 26, 12, 0, 7); x.fill();
    fitT(x, p.name + (wv ? ' 👋' : ''), X + 50, Y + 28, cw - 80, 28, '#fff', 700, 'left', SANS);
  });
  const can = ps.length > 0 || team;
  const hv = (id) => hover === id;
  screens.region(630, 840, 600, 130, 'start', () => startShow());
  rr(x, 630, 840, 600, 130, 30, can ? (hv('start') ? '#ff7ac8' : PINK) : '#3a2a4a', '#fff', can ? 4 : 0);
  fitT(x, can ? 'START THE SHOW' : 'WAITING FOR PLAYERS', 930, 908, 540, 54, can ? '#fff' : '#8a7aa0', IT, 'center', KAN);
  screens.region(1250, 840, 600, 130, 'team', () => { team = !team; if (team) show.addPlayer('team', 'Studio team'); else show.players.delete('team'); sfx.click(); });
  rr(x, 1250, 840, 600, 130, 30, team ? '#1a4a5a' : hv('team') ? '#2a2040' : 'rgba(0,0,0,.3)', CYAN, 3);
  fitT(x, team ? 'STUDIO TEAM: ON' : 'No phones? Studio team', 1550, 892, 540, 38, '#fff', 800, 'center', SANS);
  fitT(x, 'the room answers on this screen', 1550, 938, 540, 22, DIM, 500, 'center', SANS);
  fitT(x, 'Facilitator menu: the small OPS button behind you', w / 2, 1030, 1200, 22, '#8a7aa0', 500, 'center', SANS);
}
function drawLogoCard(x, w, h, t) { neonTitle(x, 'CONTINUE?', w / 2, h / 2 - 40, 1500, 230 + Math.sin(t * 3) * 6, PINK); fitT(x, 'LIVE FROM THE IGLOO', w / 2, h / 2 + 140, 1000, 46, CYAN, IT, 'center', KAN); }
function drawTitleCard(x, w, h, small, big, sub, col) {
  if (small) fitT(x, small, w / 2, 260, 1000, 70, col, IT, 'center', KAN);
  neonTitle(x, big, w / 2, 460, 1700, 200, col);
  if (sub) wrap(x, sub, w / 2, 660, 1500, 44, 56, INK, 600, SANS, 'center');
}
function drawTwist(x, w, h, t, title, sub) {
  const age = (performance.now() - twistT) / 1000;
  x.save(); x.fillStyle = `rgba(255,0,60,${0.08 + 0.08 * Math.sin(t * 20)})`; x.fillRect(20, 20, w - 40, h - 40); x.restore();
  fitT(x, '⚠  TWIST  ⚠', w / 2, 200, 900, 70, RED, IT, 'center', KAN);
  for (let k = 0; k < 3; k++) { x.save(); x.globalAlpha = k ? 0.5 : 1; x.globalCompositeOperation = k ? 'lighter' : 'source-over'; const dx = k ? (Math.random() - 0.5) * 30 * Math.max(0.2, 1 - age / 3) : 0; fitT(x, title, w / 2 + dx, 450, 1700, 170, k === 1 ? '#ff0050' : k === 2 ? '#00e0ff' : '#fff', IT, 'center', KAN); x.restore(); }
  wrap(x, sub, w / 2, 660, 1500, 46, 58, INK, 600, SANS, 'center');
  if (S.swapped && title === 'SAVE CORRUPTED') { const a = show.players.get(S.swapped[0]), b = show.players.get(S.swapped[1]); if (a && b) fitT(x, `${a.name}  ⇄  ${b.name}`, w / 2, 860, 1500, 64, GOLD, IT, 'center', KAN); }
}
function drawAsk(x, w, h, t, reveal) {
  const s = show.seg(), qq = S.q; if (!qq) return;
  const left = show.timeLeft(), r = S.reveal;
  fitT(x, `${s.name} · ${s.title} · ${S.qi + 1}/${s.qs.length}`, 60, 60, 900, 30, s.boss ? RED : PINK, IT, 'left', KAN);
  if (qq.game && qq.type !== 'clues') fitT(x, qq.game.toUpperCase(), w - 60, 60, 600, 28, CYAN, 800, 'right', SANS);
  if (!reveal) timerRing(x, w - 120, 190, 70, left / S.dur, left);
  const answered = show.active().filter((p) => show.canAnswer(p) && p.answer != null).length, can = show.active().filter(show.canAnswer).length;
  if (!reveal) fitT(x, `${answered} / ${can} locked in`, w - 120, 300, 220, 24, DIM, 600, 'center', SANS);
  if (qq.type === 'clues') {
    const st = reveal ? 2 : show.clueStage(S.t);
    qq.clues.forEach((c, i) => { const on = i <= st, Y = 110 + i * 92; rr(x, 70, Y, w - 330, 80, 20, on ? 'rgba(176,123,255,.22)' : 'rgba(255,255,255,.04)', on ? '#b07bff' : '#3a2a5a', 3); fitT(x, on ? c : `CLUE ${i + 1} · ${[1000, 700, 400][i]} pts`, 100, Y + 42, w - 400, on ? 40 : 30, on ? '#fff' : '#6a5a8a', on ? 700 : 600, 'left', SANS); });
  } else {
    const n = wrap(x, qq.q, 0, 0, w - 400, 60, 72, null, 800, SANS);
    wrap(x, qq.q, 80, 200 - (n - 1) * 36, w - 400, 60, 72, '#fff', 800, SANS);
  }
  const top = 430;
  if (qq.type === 'mc' || qq.type === 'clues') {
    const hidden = !reveal && s.boss && S.phase2 && S.t < 4;
    const W2 = (w - 180) / 2, H2 = 250;
    for (let i = 0; i < 4; i++) {
      const X = 70 + (i % 2) * (W2 + 40), Y = top + Math.floor(i / 2) * (H2 + 30);
      if (hidden) { rr(x, X, Y, W2, H2, 22, 'rgba(255,255,255,.06)', '#5a2a3a', 3); fitT(x, 'LOADING…', X + W2 / 2, Y + H2 / 2, W2 - 40, 48, '#8a5a6a', IT, 'center', KAN); continue; }
      const ghosts = !reveal && s.wager ? S.haunts[i] : 0;
      optionTile(x, X, Y, W2, H2, i, qq.options[i], { dim: reveal && i !== qq.answer, correct: reveal && i === qq.answer, count: reveal && r ? r.counts[i] : null, ghosts });
      if (team && !reveal && show.players.get('team') && show.players.get('team').answer == null) screens.region(X, Y, W2, H2, 'opt' + i, () => show.answer('team', i));
    }
  } else if (qq.type === 'order') {
    const order = reveal ? show.sortedIdx(qq) : [0, 1, 2, 3], W4 = (w - 200) / 4;
    const tp = show.players.get('team');
    order.forEach((idx, k) => {
      const it = qq.items[idx], X = 70 + k * (W4 + 20), Y = top + 60;
      const tsel = team && tp && tp.tmpOrder ? tp.tmpOrder.indexOf(idx) : -1;
      rr(x, X, Y, W4, 360, 24, reveal ? 'rgba(61,220,132,.18)' : tsel >= 0 ? 'rgba(41,216,255,.25)' : 'rgba(255,255,255,.07)', reveal ? GREEN : tsel >= 0 ? CYAN : '#5a4a8a', 4);
      if (reveal) fitT(x, String(k + 1), X + W4 / 2, Y + 70, W4, 80, GREEN, IT, 'center', KAN);
      else if (tsel >= 0) fitT(x, String(tsel + 1), X + W4 / 2, Y + 70, W4, 80, CYAN, IT, 'center', KAN);
      fitT(x, it.label, X + W4 / 2, Y + 190, W4 - 30, 42, '#fff', 800, 'center', SANS);
      if (reveal) fitT(x, String(it.v), X + W4 / 2, Y + 280, W4 - 30, 54, GOLD, IT, 'center', KAN);
      if (team && !reveal && tp && tp.answer == null) screens.region(X, Y, W4, 360, 'ord' + idx, () => { tp.tmpOrder = tp.tmpOrder || []; if (!tp.tmpOrder.includes(idx)) tp.tmpOrder.push(idx); if (tp.tmpOrder.length === 4) { show.answer('team', tp.tmpOrder); tp.tmpOrder = null; } });
    });
    fitT(x, reveal ? 'The right order' : team ? 'Click them in order, first to last' : 'Tap them in order on your phone', w / 2, top + 30, 1200, 30, DIM, 600, 'center', SANS);
  } else {
    fitT(x, `Between ${fmtN(qq.min)} and ${fmtN(qq.max)}${qq.unit ? ' ' + qq.unit : ''}`, w / 2, top + 30, 1400, 36, DIM, 600, 'center', SANS);
    if (reveal) { neonTitle(x, fmtN(qq.answer) + (qq.unit ? ' ' + qq.unit : ''), w / 2, top + 230, 1400, 170, GOLD); const best = show.list().filter((p) => r && r.right.includes(p.id)).map((p) => p.name); fitT(x, best.length ? `Closest: ${best.slice(0, 4).join(', ')}` : 'Nobody guessed', w / 2, top + 400, 1500, 40, GREEN, 700, 'center', SANS); }
    else if (team) drawKeypad(x, w, top);
    else neonTitle(x, '?', w / 2, top + 250, 400, 260, CYAN);
  }
  if (reveal && qq.fact) { rr(x, 70, h - 120, w - 140, 76, 20, 'rgba(0,0,0,.4)'); fitT(x, qq.fact, w / 2, h - 80, w - 200, 32, INK, 500, 'center', SANS); }
  if (s.final && !reveal) { const fs = S.finalists.map((id) => show.players.get(id)).filter(Boolean); fitT(x, fs.map((f) => `${f.name}${S.curses[f.id] ? ' 😈'.repeat(Math.min(3, S.curses[f.id])) : ''}${f.answer != null ? ' ✔' : ''}`).join('     '), w / 2, h - 60, w - 200, 34, GOLD, 800, 'center', SANS); }
  if (s.boss) drawBossBar(x, w, reveal);
}
let keyBuf = '';
function drawKeypad(x, w, top) {
  const tp = show.players.get('team'); if (!tp || tp.answer != null) { neonTitle(x, tp && tp.answer != null ? fmtN(tp.answer) : '?', w / 2, top + 250, 600, 200, CYAN); return; }
  rr(x, w / 2 - 300, top + 60, 600, 100, 20, 'rgba(0,0,0,.4)', CYAN, 3); fitT(x, keyBuf || '?', w / 2, top + 112, 560, 70, GOLD, IT, 'center', KAN);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'];
  keys.forEach((k, i) => { const X = w / 2 - 330 + (i % 6) * 112, Y = top + 190 + Math.floor(i / 6) * 110; rr(x, X, Y, 100, 96, 18, k === 'OK' ? GREEN : '#2a1e4a'); fitT(x, k, X + 50, Y + 50, 90, 44, '#fff', 800, 'center', SANS); screens.region(X, Y, 100, 96, 'key' + k, () => { if (k === '⌫') keyBuf = keyBuf.slice(0, -1); else if (k === 'OK') { if (keyBuf) { show.answer('team', +keyBuf); keyBuf = ''; } } else if (keyBuf.length < 8) keyBuf += k; sfx.click(); }); });
}
function drawBossBar(x, w, reveal) {
  const b = S.boss; if (!b) return;
  const X = 70, Y = 360, W = w - 400;
  fitT(x, 'MAXX.EXE', X, Y - 16, 400, 28, RED, IT, 'left', KAN);
  rr(x, X + 220, Y - 34, W - 220, 36, 18, 'rgba(255,255,255,.1)');
  const f = b.hp / b.max; if (f > 0.005) { x.save(); x.shadowColor = RED; x.shadowBlur = 18; rr(x, X + 220, Y - 34, Math.max(36, (W - 220) * f), 36, 18, RED); x.restore(); }
  if (reveal && S.reveal && S.reveal.boss) fitT(x, `-${Math.round(S.reveal.boss.dmg)}  +${Math.round(S.reveal.boss.heal)}`, X + W, Y - 16, 300, 26, '#fff', 800, 'right', SANS);
}
function drawWager(x, w, h) {
  const s = show.seg(), oneLife = S.qi === s.qs.length - 1;
  neonTitle(x, 'PLACE YOUR BETS', w / 2, 190, 1500, 130, GOLD);
  fitT(x, oneLife ? 'ONE LIFE: get this one wrong and you become a ghost' : `Next question is about ${S.q.game}`, w / 2, 330, 1500, 46, oneLife ? RED : CYAN, 800, 'center', SANS);
  timerRing(x, w / 2, 520, 90, show.timeLeft() / S.dur, show.timeLeft());
  const living = show.list().filter((p) => !p.ghost), ghosts = show.list().filter((p) => p.ghost);
  fitT(x, `${living.filter((p) => p.wager != null).length} / ${living.length} bets placed`, w / 2, 680, 1000, 36, INK, 700, 'center', SANS);
  const allIn = living.filter((p) => p.wager === 1).map((p) => p.name);
  if (allIn.length) fitT(x, `ALL IN: ${allIn.join(', ')}`, w / 2, 760, 1600, 44, RED, IT, 'center', KAN);
  if (ghosts.length) fitT(x, `👻 ${ghosts.length} ghost${ghosts.length > 1 ? 's' : ''} will haunt the answers. Ghosts can lie.`, w / 2, 860, 1600, 34, '#9ab0ff', 600, 'center', SANS);
  if (team) [[0, 'SAFE'], [0.25, '25%'], [0.5, '50%'], [1, 'ALL IN']].forEach(([f, l], i) => { const X = w / 2 - 560 + i * 285, Y = 930; rr(x, X, Y, 260, 100, 20, show.players.get('team').wager === f ? GOLD : '#2a1e4a'); fitT(x, l, X + 130, Y + 52, 230, 40, '#fff', IT, 'center', KAN); screens.region(X, Y, 260, 100, 'wag' + i, () => show.wager('team', f)); });
}
function drawCurse(x, w, h) {
  neonTitle(x, 'THE CHAT CURSES…', w / 2, 180, 1500, 110, PINK);
  fitT(x, 'Everyone who isn\'t a finalist: curse one on your phone. Cursed finalists get less time.', w / 2, 300, 1600, 34, INK, 600, 'center', SANS);
  const fs = S.finalists.map((id) => show.players.get(id)).filter(Boolean), W3 = 480;
  fs.forEach((f, i) => { const X = w / 2 - (fs.length * (W3 + 30)) / 2 + i * (W3 + 30), Y = 400; rr(x, X, Y, W3, 420, 30, 'rgba(0,0,0,.4)', f.col, 5); fitT(x, f.name, X + W3 / 2, Y + 90, W3 - 40, 60, '#fff', IT, 'center', KAN); fitT(x, fmtN(f.score), X + W3 / 2, Y + 180, W3 - 40, 50, GOLD, IT, 'center', KAN); fitT(x, S.curses[f.id] ? '😈'.repeat(Math.min(6, S.curses[f.id])) : 'no curses… yet', X + W3 / 2, Y + 320, W3 - 40, S.curses[f.id] ? 60 : 30, DIM, 600, 'center', SANS); });
  timerRing(x, w / 2, 940, 60, show.timeLeft() / S.dur, show.timeLeft());
}
function drawBoard(x, w, h) {
  neonTitle(x, 'LEADERBOARD', w / 2, 130, 1200, 110, CYAN);
  const rk = show.rank().slice(0, 8);
  rk.forEach((p, i) => { const Y = 230 + i * 100; rr(x, 300, Y, w - 600, 84, 24, i === 0 ? 'rgba(255,210,58,.2)' : 'rgba(255,255,255,.06)', i === 0 ? GOLD : p.col, 3); fitT(x, `#${i + 1}`, 380, Y + 44, 120, 46, i === 0 ? GOLD : '#fff', IT, 'center', KAN); fitT(x, p.name + (p.ghost ? ' 👻' : ''), 470, Y + 44, 800, 42, '#fff', 800, 'left', SANS); fitT(x, fmtN(p.score), w - 340, Y + 44, 400, 46, GOLD, IT, 'right', KAN); });
}
function drawContinue(x, w, h, t) {
  const left = show.timeLeft();
  x.fillStyle = '#000'; rr(x, 20, 20, w - 40, h - 40, 26, '#05010a');
  neonTitle(x, 'CONTINUE?', w / 2, 260, 1400, 200, Math.floor(t * 4) % 2 ? RED : PINK);
  neonTitle(x, String(Math.ceil(left)), w / 2, 560, 600, 300, GOLD);
  const f = S.mash / S.mashGoal;
  rr(x, 200, 800, w - 400, 70, 35, 'rgba(255,255,255,.1)'); if (f > 0.01) { x.save(); x.shadowColor = GOLD; x.shadowBlur = 24; rr(x, 200, 800, Math.max(70, (w - 400) * f), 70, 35, GOLD); x.restore(); }
  fitT(x, team ? 'CLICK CONTINUE AS FAST AS YOU CAN!' : 'EVERYONE: TAP CONTINUE ON YOUR PHONE!', w / 2, 950, 1600, 50, '#fff', IT, 'center', KAN);
  if (team) screens.region(200, 780, w - 400, 120, 'mash', () => { show.mash('team'); sting('continueTick'); });
}
function drawEnd(x, w, h) {
  const rk = show.rank();
  neonTitle(x, 'CHAMPION', w / 2, 120, 1000, 100, GOLD);
  const pod = [[1, 0, 360], [0, 0, 260], [2, 0, 430]]; // order: 2nd, 1st, 3rd
  [1, 0, 2].forEach((r, k) => { const p = rk[r]; if (!p) return; const X = 360 + k * 420, top = [380, 250, 450][k]; rr(x, X, top, 380, 640 - top + 200, 24, ['rgba(200,200,220,.2)', 'rgba(255,210,58,.28)', 'rgba(205,127,50,.25)'][k], [ '#c8c8dc', GOLD, '#cd7f32'][k], 4); fitT(x, ['2ND', '1ST', '3RD'][k], X + 190, top + 60, 340, 56, '#fff', IT, 'center', KAN); fitT(x, p.name, X + 190, top + 140, 340, 48, '#fff', 800, 'center', SANS); fitT(x, fmtN(p.score), X + 190, top + 210, 340, 46, GOLD, IT, 'center', KAN); });
  void pod;
  screens.region(w / 2 - 260, 920, 520, 110, 'again', () => restart());
  rr(x, w / 2 - 260, 920, 520, 110, 30, hover === 'again' ? '#ff7ac8' : PINK); fitT(x, 'PLAY AGAIN', w / 2, 978, 480, 50, '#fff', IT, 'center', KAN);
}
// ---------------------------------------------------------------- side screens
function drawLeft(x, w, h) {
  bezel(x, w, h, CYAN);
  fitT(x, 'LEADERBOARD', w / 2, 80, w - 80, 60, CYAN, IT, 'center', KAN);
  const rk = show.rank();
  rk.slice(0, 11).forEach((p, i) => { const Y = 150 + i * 98; rr(x, 40, Y, w - 80, 84, 20, i === 0 ? 'rgba(255,210,58,.18)' : 'rgba(255,255,255,.05)', p.col, 3); fitT(x, String(i + 1), 90, Y + 44, 70, 44, i === 0 ? GOLD : '#fff', IT, 'center', KAN); fitT(x, p.name + (p.ghost ? ' 👻' : '') + (S.finalists.includes(p.id) && show.seg() && show.seg().final ? ' ★' : ''), 140, Y + 44, 440, 36, '#fff', 700, 'left', SANS); fitT(x, fmtN(p.score), w - 70, Y + 44, 260, 40, GOLD, IT, 'right', KAN); });
  if (!rk.length) fitT(x, 'Nobody yet', w / 2, 300, w - 80, 40, DIM, 600, 'center', SANS);
  if (rk.length > 11) fitT(x, `+${rk.length - 11} more`, w / 2, h - 50, w - 80, 30, DIM, 600, 'center', SANS);
}
function drawRight(x, w, h) {
  const s = show.seg();
  bezel(x, w, h, s && s.boss ? RED : PINK);
  if (started && s && s.kind === 'round') {
    fitT(x, s.name, w / 2, 90, w - 80, 50, PINK, IT, 'center', KAN);
    fitT(x, s.title, w / 2, 170, w - 80, 76, '#fff', IT, 'center', KAN);
    wrap(x, s.sub, w / 2, 260, w - 100, 30, 40, DIM, 500, SANS, 'center');
    if (S.phase === 'ask') timerRing(x, w / 2, 560, 150, show.timeLeft() / S.dur, show.timeLeft());
    if (s.boss && S.boss) { fitT(x, 'BOSS HP', w / 2, 790, w - 80, 40, RED, IT, 'center', KAN); rr(x, 80, 830, w - 160, 50, 25, 'rgba(255,255,255,.1)'); const f = S.boss.hp / S.boss.max; if (f > 0.01) rr(x, 80, 830, Math.max(50, (w - 160) * f), 50, 25, RED); }
    if (s.wager) { const g = show.list().filter((p) => p.ghost).length; fitT(x, `${g} 👻 ghost${g === 1 ? '' : 's'}`, w / 2, 820, w - 80, 44, '#9ab0ff', 700, 'center', SANS); }
  } else {
    fitT(x, 'CONTINUE?', w / 2, 110, w - 80, 80, PINK, IT, 'center', KAN);
    fitT(x, 'gaming knowledge game show', w / 2, 180, w - 80, 30, DIM, 600, 'center', SANS);
  }
  // join at any time
  if (net.online && qrImg) { rr(x, w / 2 - 170, 920, 340, 340, 14, '#fff'); x.imageSmoothingEnabled = false; x.drawImage(qrImg, w / 2 - 160, 930, 320, 320); x.imageSmoothingEnabled = true; fitT(x, `Late? Join room ${net.room}`, w / 2, 890, w - 80, 30, INK, 700, 'center', SANS); }
}

// ---------------------------------------------------------------- start, restart, facilitator
function startShow() {
  if (started) return;
  if (!show.list().length && !team) return;
  if (team && !show.players.has('team')) show.addPlayer('team', 'Studio team');
  started = true; sfx.unlock(); sting('start'); studio.confetti(); studio.cheer(1); sfx.crowd && sfx.crowd('applause', 1);
  net.start(); show.start();
}
function restart() { location.reload(); }
let paused = false, audioStatus = null;
const M = { confirm: null, answers: false };
const menu = {
  live: true,
  draw(x, u, w, h) {
    x.fillStyle = '#120820'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#24103a'; x.fillRect(0, 0, w, 72); fitT(x, 'Facilitator menu', 32, 37, 600, 32, PINK, 700, 'left', SANS);
    const s = show.seg();
    fitT(x, `${s ? s.title : 'Lobby'} · ${S.phase}${paused ? ' · PAUSED' : ''} · ${show.list().length} players`, 60, 120, 700, 28, '#fff', 700, 'left', SANS);
    const B = (i, label, id, fn, st = {}) => { const X = 60 + (i % 2) * 380, Y = 160 + Math.floor(i / 2) * 100, hv = u.region(X, Y, 350, 84, id, fn); rr(x, X, Y, 350, 84, 14, st.bg || (hv ? '#4a2a6a' : '#2e1a48'), PINK, 2); fitT(x, label, X + 175, Y + 44, 320, 25, '#fff', 700, 'center', SANS); };
    B(0, paused ? 'Resume' : 'Pause', 'pause', () => { paused = !paused; S.paused = paused; sfx.click(); });
    B(1, 'Add 10 seconds', 'add', () => { if (S.dur) S.t = Math.max(0, S.t - 10); sfx.click(); });
    B(2, 'Skip this question', 'skipq', () => { show.skipQuestion(); sfx.click(); });
    B(3, 'Skip this round', 'skipr', () => { show.skipRound(); sfx.click(); });
    B(4, M.confirm === 'restart' ? 'Click again to restart' : 'Restart the show', 'restart', () => { if (M.confirm === 'restart') restart(); else M.confirm = 'restart'; }, M.confirm === 'restart' ? { bg: '#8a2b2b' } : {});
    B(5, M.answers ? 'Hide the answer' : M.confirm === 'ans' ? 'Click again to show' : 'Show the answer', 'ans', () => { if (M.answers) M.answers = false; else if (M.confirm === 'ans') { M.answers = true; M.confirm = null; } else M.confirm = 'ans'; });
    B(6, sfx.muted ? 'Sound: OFF' : 'Sound: ON', 'mute', () => sfx.toggleMute());
    B(7, audioStatus || 'Speaker test', 'spk', () => { sfx.unlock(); sfx.speakerTest((l) => { audioStatus = l ? 'Playing: ' + l : null; }); });
    B(8, `Music: ${sfx.levelPct('music')}%`, 'vm', () => { sfx.cycleLevel('music'); sfx.click(); });
    B(9, `Effects: ${sfx.levelPct('fx')}%`, 'vf', () => { sfx.cycleLevel('fx'); sfx.click(); });
    rr(x, 820, 100, 740, 860, 14, '#1a0c2c');
    let y = 150;
    fitT(x, 'Phones', 850, y, 300, 30, PINK, 700, 'left', SANS); y += 46;
    fitT(x, net.online ? `Room ${net.room} · ${net.roster.filter((p) => p.connected).length} connected` : (net.error || net.status), 850, y, 680, 24, net.online ? '#9fffc0' : '#ffb0a8', 500, 'left', SANS); y += 60;
    if (M.answers && S.q) { fitT(x, 'Answer', 850, y, 300, 30, PINK, 700, 'left', SANS); y += 50; y += wrap(x, rightText(S.q), 850, y, 690, 34, 44, GOLD, 800, SANS) * 44 + 20; if (S.q.fact) wrap(x, S.q.fact, 850, y, 690, 22, 30, DIM, 500, SANS); }
    else { fitT(x, 'Running order', 850, y, 300, 30, PINK, 700, 'left', SANS); y += 46; show.SEG.forEach((sg, i) => { if (sg.kind === 'end') return; fitT(x, `${i === S.seg ? '▶ ' : i < S.seg ? '✔ ' : '   '}${sg.title || sg.id}`, 850, y, 680, 24, i === S.seg ? '#fff' : DIM, i === S.seg ? 800 : 500, 'left', SANS); y += 38; }); }
  },
  onClose() { M.confirm = null; },
};
{ const d0 = menu.draw; menu.draw = function (x, u, w, h) { d0.call(this, x, u, w, h); homeButton(x, u, HOME_AT[0], HOME_AT[1]); }; }

// ---------------------------------------------------------------- pointer
let hover = null, downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(dir, null); return; }
  const r = screens.mainHit(dir); hover = r ? r.id : null;
  ui.pointer(dir, screens.opsHit(dir) ? 'Facilitator menu' : null);
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy); if (!dir) return;
  if (ui.app) { if (!ui.click(dir)) ui.close(); return; }
  if (screens.opsHit(dir)) { sfx.click(); ui.open(menu, dirAt(180)); return; }
  const r = screens.mainHit(dir); if (r) { sfx.click(); r.fn(); }
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY); downAt = null; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.key === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); } if (e.key === 'F2' && !DESKTOP) { q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); } });

// ---------------------------------------------------------------- loop
const hudEl = document.getElementById('hud');
let last = performance.now(), t = 0, sideT = 0, pushT = 0, mainT = 0;
onLogo(() => {});
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (talking && performance.now() > talkUntil) nextLine();
  if (started && !paused) {
    show.tick(dt * (FAST || 1));
    if (S.phase === 'ask' || S.phase === 'wager' || S.phase === 'curse' || S.phase === 'continue') {
      const left = Math.ceil(show.timeLeft());
      if (left !== lastTick && left <= 5 && left > 0) { lastTick = left; sting(S.phase === 'continue' ? 'continueTick' : left <= 3 ? 'lastsec' : 'countdown'); }
    }
    if (S.phase === 'continue') { if (S.mash >= S.mashGoal) show.advance(); mashT -= dt; if (mashT <= 0) { mashT = 0.25; for (const id of show.players.keys()) net.to(id, { t: 'mash', fill: S.mash / S.mashGoal }); } }
  }
  // the screens
  mainT -= dt; if (mainT <= 0) { mainT = 1 / 24; const c = screens.main.tex.image, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); drawMain(x, c.width, c.height, t); screens.main.tex.needsUpdate = true; }
  sideT -= dt; if (sideT <= 0) { sideT = 0.25; for (const [p, fn] of [[screens.left, drawLeft], [screens.right, drawRight]]) { const c = p.tex.image, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); fn(x, c.width, c.height); p.tex.needsUpdate = true; } }
  pushT -= dt; if (pushT <= 0) { pushT = 0.5; pushAll(); }
  studio.update(dt, t); screens.update(dt); ui.update(dt);
  if (PREVIEW || DESKTOP) hudEl.textContent = `${started ? `${show.seg() ? show.seg().title : ''} · ${S.phase}` : 'lobby'} · ${show.list().length} players · click the main screen · F1 help`;
  else hudEl.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
studio.setMood('lobby'); studio.setScreens('CONTINUE?', 'LIVE');
addEventListener('pointerdown', () => { if (!started) music('lobby'); }, { once: true });

window.__cq = {
  E, S, show, net, screens, studio, sfx, ui, menu, handle, phoneView, startShow,
  set paused(v) { paused = v; S.paused = v; },
  addFake(id, name) { show.addPlayer(id, name); },
  clientOfRegion(id) { return screens.regionClient(id, E); },
  regionIds: () => screens.regionIds(),
  opsClient() { return E.dirToClient(screens.ops.mesh.getWorldPosition(new THREE.Vector3())); },
  panelClient(px, py) { const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  menuClient(id) { const r = ui.regions.find((rr2) => rr2.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
  mainPNG: () => screens.main.tex.image.toDataURL(),
};
connectRemote(E, { id: 'continue', title: 'CONTINUE?', chime: () => sfx.click(),
  state() {
    const s = show.seg();
    return { phase: !started ? 'intro' : S.phase === 'end' ? 'won' : paused ? 'paused' : 'playing', timer: S.dur ? { left: show.timeLeft(), total: S.dur, label: s ? s.title : '' } : null,
      caps: { pause: true, restart: true },
      steps: show.SEG.filter((sg) => sg.kind !== 'end').map((sg, i) => ({ name: sg.title || sg.id, done: i < S.seg })),
      info: [['Players', String(show.list().length)], ['Answer', S.q ? rightText(S.q) : '–']],
      actions: started ? [{ id: 'skipq', label: 'Skip question' }, { id: 'skipr', label: 'Skip round', confirm: true }] : [{ id: 'start', label: 'Start the show' }] };
  },
  cmd(m) { if (m.cmd === 'pause') { paused = !!m.on; S.paused = paused; } else if (m.cmd === 'restart') restart(); else if (m.cmd === 'action') { if (m.id === 'start') startShow(); if (m.id === 'skipq') show.skipQuestion(); if (m.id === 'skipr') show.skipRound(); } },
});
void CW; void CH; void COLOURS; void SHAPES; void MONO;
