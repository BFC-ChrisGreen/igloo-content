// BACKDOOR: the hacker's pad. A live CCTV map plus four hacking minigames, drawn on a 2D canvas.
// The same code runs on the hacker's phone (src/phone.js) and on the wall panel when there are no phones.
// No three.js and no DOM: draw(ctx, W, H, t) in design pixels (400 wide), tap(x, y) in the same units.
import { MAP, MW, MH, TILE, at, DOORS, LASERS, CAMERAS, PHONES, CORE, CAM_RANGE, CAM_HALF, HACKS, PORTS, makeTower, makeRewire, rewirePower, rot, rng } from './tower.js';

export const FONT = "system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif";
export const MONOF = "Plex, Consolas, 'Courier New', monospace";
const C = { bg: '#070a12', panel: '#0e1420', line: '#1c2636', cyan: '#29d8ff', pink: '#ff3fa4', red: '#ff3b4f', amber: '#ffb02e', green: '#3dff9a', text: '#e8eef8', dim: '#8792a6' };
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function rrect(x, X, Y, W, H, r, fill, stroke, lw = 2) {
  x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath();
  if (fill) { x.fillStyle = fill; x.fill(); }
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); }
}
// text that shrinks to fit its width
export function txt(x, s, X, Y, maxW, size, col, weight = 600, align = 'left', font = FONT) {
  s = String(s); let sz = size;
  x.font = `${weight} ${sz}px ${font}`;
  while (sz > 8 && x.measureText(s).width > maxW) { sz -= 1; x.font = `${weight} ${sz}px ${font}`; }
  x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, X, Y);
  return sz;
}
export function wrapT(x, s, X, Y, maxW, size, lh, col, weight = 500, align = 'left') {
  x.font = `${weight} ${size}px ${FONT}`; x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle';
  const words = String(s).split(' '); let line = '', n = 0;
  for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { x.fillText(line, X, Y + n * lh); n++; line = w; } else line = t; }
  if (line) { x.fillText(line, X, Y + n * lh); n++; }
  return n;
}

export function createHackpad({ send, haptic = () => {}, sound = () => {} }) {
  let regions = [], cfg = null, TW = null, S = null, mode = 'map', hack = null, toast = null, flash = null, role = 'hacker';
  const region = (X, Y, W, H, fn) => regions.push({ X, Y, W, H, fn });
  const P = {};
  function say(text, col = C.cyan, secs = 2.4) { toast = { text, col, until: performance.now() + secs * 1000 }; }

  // ---------------------------------------------------------------- input from the wall
  P.config = (c) => { cfg = c; role = c.role || 'hacker'; if (!TW || TW.seed !== c.seed) { TW = makeTower(c.seed); hack = null; mode = 'map'; } };
  P.state = (s) => {
    const was = S; S = s;
    if (hack && S.dr[DOORS.findIndex((d) => d.id === hack.door)]) { mode = 'map'; hack = null; }
    if (was && !was.alarm && s.alarm) { haptic([300, 80, 300, 80, 300]); say('ALARM! Doors sealed: rewire them', C.red, 4); }
    if (was && was.ph !== 'over' && s.ph === 'over') { mode = 'map'; hack = null; }
  };
  P.result = (r) => {
    if (r.ok) { flash = { ok: true, until: performance.now() + 1400, text: 'ACCESS GRANTED' }; haptic([40, 40, 120]); sound('good'); mode = 'map'; hack = null; }
    else { flash = { ok: false, until: performance.now() + 1400, text: r.msg || 'ACCESS DENIED' }; haptic([200, 60, 200]); sound('bad'); if (hack && hack.kind === 'ports') hack.seq = []; if (hack && hack.kind === 'rewire') newRewire(); }
  };
  P.say = say;

  // ---------------------------------------------------------------- hacks
  function openHack(d) {
    const i = DOORS.indexOf(d);
    hack = { door: d.id, kind: S.alarm ? 'rewire' : d.hack, i, sel: [null, null, null], seq: [], bits: 0, tries: 0, started: performance.now() };
    if (hack.kind === 'rewire') newRewire();
    mode = 'hack'; haptic(20);
    send({ a: 'hacking', door: d.id });
  }
  function newRewire() { hack.tries++; hack.P = makeRewire(rng((cfg ? cfg.seed : 1) * 31 + hack.i * 7 + hack.tries * 101 + Math.floor(performance.now())), 4); hack.until = performance.now() + (S && S.alarm ? 30000 : 45000); hack.done = false; }
  const locked = (id) => S && S.hl && S.hl[id] > 0;

  // ---------------------------------------------------------------- drawing helpers
  function button(x, X, Y, W, H, label, fn, o = {}) {
    const dis = o.disabled;
    rrect(x, X, Y, W, H, o.r ?? 12, dis ? '#121822' : (o.bg || '#16314a'), dis ? '#1c2636' : (o.border || C.cyan), 2);
    if (o.progress != null) { x.save(); x.globalAlpha = 0.35; rrect(x, X, Y, W * o.progress, H, o.r ?? 12, o.progCol || C.cyan); x.restore(); }
    txt(x, label, X + W / 2, Y + H / 2 + 1, W - 16, o.size || 18, dis ? '#4a5568' : (o.fg || C.text), 700, 'center');
    if (!dis) region(X, Y, W, H, fn);
  }
  function header(x, W) {
    x.fillStyle = C.panel; x.fillRect(0, 0, W, 54);
    txt(x, role === 'lookout' ? 'LOOKOUT' : 'HACKER', 16, 20, 140, 13, C.pink, 700);
    txt(x, 'BACKDOOR', 16, 38, 150, 19, C.text, 800);
    if (!S) return;
    const red = S.alarm;
    txt(x, red ? fmt(S.alL) : fmt(S.left), W - 16, 22, 120, 24, red ? C.red : C.text, 700, 'right', MONOF);
    txt(x, red ? 'TO ESCAPE' : 'UNTIL DAWN', W - 16, 43, 120, 11, C.dim, 600, 'right');
    // alert meter
    const mx = 170, mw = W - 300;
    txt(x, 'ALERT', mx, 18, 60, 11, C.dim, 700);
    rrect(x, mx, 28, mw, 12, 6, '#1a2230');
    const a = Math.min(1, (S.al || 0) / 100);
    if (a > 0.01) rrect(x, mx, 28, Math.max(12, mw * a), 12, 6, a > 0.7 || red ? C.red : a > 0.35 ? C.amber : C.cyan);
  }
  // world metres to the rotated map (north is to the right, so the long floor runs down the phone)
  let M = { ox: 0, oy: 0, ts: 24 };
  const toS = (wx, wz) => [M.ox + ((MH * TILE - wz) / TILE) * M.ts, M.oy + (wx / TILE) * M.ts];
  const tileS = (tx, ty) => [M.ox + (MH - 1 - ty) * M.ts, M.oy + tx * M.ts];

  function drawMap(x, W, H, t) {
    const top = 62, foot = 128;
    M.ts = Math.floor(Math.min((W - 16) / MH, (H - top - foot) / MW));
    M.ox = Math.round((W - MH * M.ts) / 2); M.oy = top;
    const ts = M.ts;
    // floor and walls
    x.fillStyle = '#04060b'; x.fillRect(M.ox - 4, M.oy - 4, MH * ts + 8, MW * ts + 8);
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
      const c = at(tx, ty), [sx, sy] = tileS(tx, ty);
      if (c === '#') continue;
      x.fillStyle = c === 'R' ? '#1b2a44' : c === 'D' ? '#1a2230' : '#0f1724';
      x.fillRect(sx, sy, ts, ts);
      if (c === 'R') { x.fillStyle = '#2f7bff'; x.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + tx + ty * 2); x.fillRect(sx + ts * 0.2, sy + ts * 0.45, ts * 0.6, 2); x.globalAlpha = 1; }
    }
    // wall outlines
    x.strokeStyle = '#2a3a52'; x.lineWidth = 1.5; x.beginPath();
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
      if (at(tx, ty) === '#') continue;
      const [sx, sy] = tileS(tx, ty);
      if (at(tx, ty - 1) === '#') { x.moveTo(sx + ts, sy); x.lineTo(sx + ts, sy + ts); }
      if (at(tx, ty + 1) === '#') { x.moveTo(sx, sy); x.lineTo(sx, sy + ts); }
      if (at(tx - 1, ty) === '#') { x.moveTo(sx, sy); x.lineTo(sx + ts, sy); }
      if (at(tx + 1, ty) === '#') { x.moveTo(sx, sy + ts); x.lineTo(sx + ts, sy + ts); }
    }
    x.stroke();
    if (!S) return;
    // the core
    { const [sx, sy] = toS(CORE[0] * TILE + TILE * 1, CORE[1] * TILE + TILE * 1); if (!S.core) { x.fillStyle = C.red; x.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4); x.beginPath(); x.arc(sx, sy, ts * 0.32, 0, 7); x.fill(); x.globalAlpha = 1; txt(x, 'HALO', sx, sy + ts * 0.75, ts * 3, 11, C.red, 800, 'center'); } }
    // exit
    { const [sx, sy] = tileS(2, 2); x.strokeStyle = S.core ? C.green : '#2a5a40'; x.lineWidth = 2; x.strokeRect(sx + 3, sy + 3, ts - 6, ts - 6); txt(x, 'LIFT', sx + ts / 2, sy + ts / 2, ts, 10, S.core ? C.green : '#3a7a58', 800, 'center'); }
    // camera cones
    CAMERAS.forEach((cm, i) => {
      const [yaw, looped, cool] = S.cm[i], [sx, sy] = toS(cm.x, cm.z);
      const r = (CAM_RANGE / TILE) * ts, a0 = ((yaw - CAM_HALF) * Math.PI) / 180, a1 = ((yaw + CAM_HALF) * Math.PI) / 180;
      if (!looped) {
        const g = x.createRadialGradient(sx, sy, 2, sx, sy, r); g.addColorStop(0, 'rgba(255,59,79,.45)'); g.addColorStop(1, 'rgba(255,59,79,0)');
        x.fillStyle = g; x.beginPath(); x.moveTo(sx, sy); x.arc(sx, sy, r, a0, a1); x.closePath(); x.fill();
      }
      x.fillStyle = looped ? '#5a6476' : C.red; x.beginPath(); x.arc(sx, sy, 7, 0, 7); x.fill();
      x.strokeStyle = '#000'; x.lineWidth = 2; x.stroke();
      if (looped) txt(x, 'LOOP', sx, sy - 13, 60, 10, C.cyan, 800, 'center');
      else if (cool > 0) txt(x, Math.ceil(cool) + 's', sx, sy - 13, 60, 10, C.dim, 700, 'center');
      if (role === 'hacker') region(sx - 22, sy - 22, 44, 44, () => { if (looped || cool > 0) { say(looped ? 'Already looped' : 'Camera rebooting: wait ' + Math.ceil(cool) + 's', C.dim); return; } send({ a: 'loop', id: cm.id }); haptic(15); });
    });
    // lasers
    LASERS.forEach((L) => {
      const [sx, sy] = tileS(L.tx, L.ty), on = S.lz[0];
      x.strokeStyle = on ? C.red : '#3a4456'; x.lineWidth = 3;
      for (let k = 1; k <= 3; k++) { x.beginPath(); if (L.beams === 'z') { x.moveTo(sx + (k * ts) / 4, sy + 2); x.lineTo(sx + (k * ts) / 4, sy + ts - 2); } else { x.moveTo(sx + 2, sy + (k * ts) / 4); x.lineTo(sx + ts - 2, sy + (k * ts) / 4); } x.stroke(); }
      if (role === 'hacker') region(sx - 10, sy - 10, ts + 20, ts + 20, cutLasers);
    });
    // phones
    PHONES.forEach((p, i) => {
      const [sx, sy] = tileS(p.tx, p.ty), [ringing, cool] = S.pp[i], cx = sx + ts / 2, cy = sy + ts / 2;
      rrect(x, cx - 9, cy - 9, 18, 18, 5, ringing ? (Math.sin(t * 20) > 0 ? C.amber : '#5a3a10') : '#1c2636', C.amber, 1.5);
      txt(x, '☎', cx, cy + 1, 16, 12, ringing ? '#000' : C.amber, 700, 'center');
      if (cool > 0 && !ringing) txt(x, Math.ceil(cool) + 's', cx, cy - 16, 40, 10, C.dim, 700, 'center');
      if (role === 'hacker') region(cx - 22, cy - 22, 44, 44, () => { if (ringing || cool > 0) { say('That phone needs ' + Math.ceil(cool) + 's', C.dim); return; } send({ a: 'ring', id: p.id }); haptic(15); });
    });
    // doors
    DOORS.forEach((d, i) => {
      const [sx, sy] = tileS(d.tx, d.ty), open = S.dr[i], cx = sx + ts / 2, cy = sy + ts / 2;
      const col = open ? C.green : locked(d.id) ? C.dim : C.amber;
      rrect(x, sx + 1, sy + 1, ts - 2, ts - 2, 4, open ? 'rgba(61,255,154,.18)' : 'rgba(255,176,46,.2)', col, 2);
      txt(x, open ? '✓' : '🔒', cx, cy + 1, ts, 12, col, 700, 'center');
      if (!open) txt(x, d.short, cx + (d.axis === 'z' ? 0 : 0), sy + ts + 9, 110, 10, col, 800, 'center');
      if (!open && role === 'hacker') region(sx - 14, sy - 14, ts + 28, ts + 28, () => { if (locked(d.id)) { say('Terminal locked: ' + Math.ceil(S.hl[d.id]) + 's', C.dim); return; } openHack(d); });
    });
    // guards: only where a working camera can see them, otherwise a fading ghost of where they were
    S.gd.forEach(([gx, gz, gh, seen]) => {
      const [sx, sy] = toS(gx, gz);
      x.save(); x.translate(sx, sy); x.rotate((gh * Math.PI) / 180);
      x.globalAlpha = seen ? 1 : 0.28;
      x.fillStyle = 'rgba(255,176,46,.15)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, ts * 2.2, -0.6, 0.6); x.closePath(); x.fill();
      x.fillStyle = C.amber; x.beginPath(); x.moveTo(10, 0); x.lineTo(-7, 7); x.lineTo(-3, 0); x.lineTo(-7, -7); x.closePath(); x.fill();
      x.restore();
      if (!seen) txt(x, '?', sx, sy - 12, 20, 12, C.amber, 800, 'center');
    });
    // the thief
    { const [tx_, tz_, th] = S.th, [sx, sy] = toS(tx_, tz_);
      x.fillStyle = 'rgba(41,216,255,.18)'; x.beginPath(); x.arc(sx, sy, 14 + Math.sin(t * 5) * 3, 0, 7); x.fill();
      x.save(); x.translate(sx, sy); x.rotate((th * Math.PI) / 180);
      x.fillStyle = C.cyan; x.beginPath(); x.moveTo(11, 0); x.lineTo(-7, 8); x.lineTo(-3, 0); x.lineTo(-7, -8); x.closePath(); x.fill(); x.restore(); }
    // footer: objective and the lasers button
    const fy = M.oy + MW * ts + 10;
    rrect(x, 12, fy, W - 24, 44, 10, '#0c121c', '#1c2636', 1);
    wrapT(x, S.obj || '', 22, fy + (S.obj && S.obj.length > 52 ? 14 : 22), W - 44, 14, 16, C.text, 500);
    const lzOff = S.lz[1], lzCool = S.lz[2];
    if (role === 'hacker') {
      button(x, 12, fy + 52, (W - 32) / 2, 50, lzOff > 0 ? `LASERS OFF ${Math.ceil(lzOff)}s` : lzCool > 0 ? `LASERS REARMING ${Math.ceil(lzCool)}s` : 'CUT THE LASERS', cutLasers,
        { disabled: lzOff > 0 || lzCool > 0, bg: '#3a0c18', border: C.red, size: 16 });
      rrect(x, 20 + (W - 32) / 2, fy + 52, (W - 32) / 2, 50, 12, '#0c121c', '#1c2636', 1);
      wrapT(x, 'Tap a camera to loop it, a phone to ring it, a lock to hack it.', 28 + (W - 32) / 2, fy + 68, (W - 32) / 2 - 16, 12, 15, C.dim, 500);
    } else txt(x, 'Watch the map and warn your crew.', W / 2, fy + 76, W - 40, 15, C.dim, 500, 'center');
  }
  function cutLasers() { if (!S || S.lz[1] > 0 || S.lz[2] > 0) { say('Lasers are rearming', C.dim); return; } send({ a: 'lasers' }); haptic(20); }

  // ---------------------------------------------------------------- the minigames
  function hackTop(x, W, title, lesson) {
    button(x, 12, 64, 92, 38, '← MAP', () => { mode = 'map'; hack = null; send({ a: 'hacking', door: null }); }, { size: 15, bg: '#121a26', border: '#2a3a52' });
    txt(x, title, W - 16, 78, W - 130, 20, C.pink, 800, 'right');
    txt(x, (DOORS[hack.i] || {}).name || '', W - 16, 98, W - 130, 13, C.dim, 600, 'right');
    rrect(x, 12, 112, W - 24, 52, 10, '#0c121c', '#1c2636', 1);
    wrapT(x, lesson, 24, 128, W - 48, 14, 17, '#b8c4d6', 500);
  }
  function drawRewire(x, W, H, t) {
    hackTop(x, W, 'REWIRE', S.alarm ? 'Lockdown! Route the power from IN to OUT to force the door.' : HACKS.rewire.lesson + ' Tap a tile to turn it.');
    const Pz = hack.P, n = Pz.n, pw = rewirePower(Pz), size = Math.min(W - 80, H - 340), ts = size / n, ox = (W - size) / 2, oy = 186;
    const left = Math.max(0, (hack.until - performance.now()) / 1000);
    if (left <= 0 && !hack.done) { send({ a: 'fail', door: hack.door }); newRewire(); }
    rrect(x, ox - 10, oy - 10, size + 20, size + 20, 14, '#0a0f18', '#1c2636', 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const X = ox + i * ts, Y = oy + j * ts, m = Pz.grid[j][i], on = pw.on[j][i];
      rrect(x, X + 3, Y + 3, ts - 6, ts - 6, 10, on ? '#10283a' : '#121822', on ? C.cyan : '#26324a', 1.5);
      const cx = X + ts / 2, cy = Y + ts / 2;
      x.strokeStyle = on ? C.cyan : '#4a5870'; x.lineWidth = ts * 0.16; x.lineCap = 'round';
      if (on) { x.shadowColor = C.cyan; x.shadowBlur = 12; }
      x.beginPath();
      if (m & 1) { x.moveTo(cx, cy); x.lineTo(cx, Y + 3); }
      if (m & 2) { x.moveTo(cx, cy); x.lineTo(X + ts - 3, cy); }
      if (m & 4) { x.moveTo(cx, cy); x.lineTo(cx, Y + ts - 3); }
      if (m & 8) { x.moveTo(cx, cy); x.lineTo(X + 3, cy); }
      x.stroke(); x.shadowBlur = 0;
      x.fillStyle = on ? '#fff' : '#4a5870'; x.beginPath(); x.arc(cx, cy, ts * 0.1, 0, 7); x.fill();
      region(X, Y, ts, ts, () => { if (hack.done) return; Pz.grid[j][i] = rot(Pz.grid[j][i]); haptic(8); sound('tick'); if (rewirePower(Pz).solved) { hack.done = true; send({ a: 'solve', door: hack.door, answer: 'wired' }); } });
    }
    // in and out
    const inY = oy + Pz.inY * ts + ts / 2, outY = oy + Pz.outY * ts + ts / 2;
    rrect(x, 4, inY - 14, ox - 12, 28, 8, '#103a28', C.green, 2); txt(x, 'IN', (ox - 8) / 2 + 4, inY + 1, ox - 16, 12, C.green, 800, 'center');
    rrect(x, ox + size + 8, outY - 14, W - ox - size - 12, 28, 8, pw.solved ? '#103a28' : '#2a1018', pw.solved ? C.green : C.red, 2); txt(x, 'OUT', ox + size + 8 + (W - ox - size - 12) / 2, outY + 1, 40, 12, pw.solved ? C.green : C.red, 800, 'center');
    // timer
    const by = oy + size + 24;
    rrect(x, 20, by, W - 40, 12, 6, '#1a2230');
    rrect(x, 20, by, Math.max(12, (W - 40) * (left / (S.alarm ? 30 : 45))), 12, 6, left < 10 ? C.red : C.cyan);
    txt(x, left < 10 ? 'Quick! The circuit resets when time runs out.' : 'Every tile can turn. Not every tile is needed.', W / 2, by + 30, W - 40, 14, C.dim, 500, 'center');
  }
  function drawPassword(x, W) {
    hackTop(x, W, 'PASSWORD', HACKS.password.lesson + ' Your thief can find the clues.');
    const B = TW.bank, rows = [['WORD', B.words], ['NUMBER', B.nums], ['SYMBOL', B.syms]];
    let y = 182;
    rrect(x, 20, y, W - 40, 56, 12, '#05080e', C.cyan, 2);
    const guess = hack.sel.map((s) => s ?? '').join('');
    txt(x, guess || 'build the password…', W / 2, y + 29, W - 60, guess ? 26 : 17, guess ? '#fff' : C.dim, guess ? 700 : 500, 'center', guess ? MONOF : FONT);
    y += 74;
    rows.forEach(([label, list], r) => {
      txt(x, label, 22, y, 200, 12, C.dim, 700);
      y += 14;
      const per = Math.min(list.length, 3), cw = (W - 40 - (per - 1) * 8) / per;
      list.forEach((w, k) => {
        const col = k % per, row = Math.floor(k / per), X = 20 + col * (cw + 8), Y = y + row * 50, on = hack.sel[r] === w;
        rrect(x, X, Y, cw, 42, 10, on ? '#2a0f22' : '#121822', on ? C.pink : '#26324a', 2);
        txt(x, w, X + cw / 2, Y + 22, cw - 12, 18, on ? '#fff' : C.text, 700, 'center', r ? MONOF : FONT);
        region(X, Y, cw, 42, () => { hack.sel[r] = on ? null : w; haptic(8); sound('tick'); });
      });
      y += Math.ceil(list.length / per) * 50 + 8;
    });
    const ready = hack.sel.every((s) => s), lk = locked(hack.door);
    button(x, 20, y + 4, W - 40, 56, lk ? `LOCKED OUT ${Math.ceil(S.hl[hack.door])}s` : 'LOG IN', () => send({ a: 'solve', door: hack.door, answer: guess }), { disabled: !ready || lk, bg: '#2a0f22', border: C.pink, size: 22 });
    txt(x, 'A wrong guess raises the alert and locks the terminal for a moment.', W / 2, y + 80, W - 40, 13, C.dim, 500, 'center');
  }
  function drawPorts(x, W) {
    hackTop(x, W, 'PORT KNOCK', HACKS.ports.lesson + ' Your thief needs to find the order.');
    let y = 184;
    const slots = 4, sw = (W - 40 - 3 * 10) / 4;
    for (let k = 0; k < slots; k++) {
      const v = hack.seq[k], X = 20 + k * (sw + 10);
      rrect(x, X, y, sw, 50, 10, v ? '#10283a' : '#05080e', v ? C.cyan : '#26324a', 2);
      txt(x, v ? String(v) : String(k + 1), X + sw / 2, y + 26, sw - 10, v ? 22 : 16, v ? '#fff' : '#3a4a62', 700, 'center', MONOF);
    }
    y += 70;
    const cw = (W - 50) / 2, lk = locked(hack.door);
    PORTS.forEach(([n, name], k) => {
      const X = 20 + (k % 2) * (cw + 10), Y = y + Math.floor(k / 2) * 74, used = hack.seq.includes(n);
      rrect(x, X, Y, cw, 64, 12, used ? '#10283a' : '#121822', used ? C.cyan : '#26324a', 2);
      txt(x, String(n), X + 16, Y + 26, cw - 30, 26, used ? C.cyan : '#fff', 800, 'left', MONOF);
      txt(x, name, X + 16, Y + 48, cw - 30, 14, C.dim, 600);
      if (!used && !lk) region(X, Y, cw, 64, () => { hack.seq.push(n); haptic(12); sound('tick'); if (hack.seq.length === 4) send({ a: 'solve', door: hack.door, answer: hack.seq.slice() }); });
    });
    y += 4 * 74 + 6;
    button(x, 20, y, W - 40, 46, lk ? `LOCKED OUT ${Math.ceil(S.hl[hack.door])}s` : 'CLEAR', () => { hack.seq = []; }, { disabled: lk, bg: '#121a26', border: '#2a3a52', size: 17 });
  }
  function drawBinary(x, W) {
    hackTop(x, W, 'BINARY LOCK', HACKS.binary.lesson + ' Your thief can read the access value.');
    let y = 186;
    const bw = (W - 40 - 7 * 6) / 8;
    for (let k = 0; k < 8; k++) {
      const val = 128 >> k, on = !!(hack.bits & val), X = 20 + k * (bw + 6);
      txt(x, String(val), X + bw / 2, y, bw + 4, 15, C.dim, 700, 'center', MONOF);
      rrect(x, X, y + 16, bw, 110, 10, on ? '#10283a' : '#121822', on ? C.cyan : '#26324a', 2);
      rrect(x, X + 6, on ? y + 24 : y + 72, bw - 12, 46, 8, on ? C.cyan : '#3a4a62');
      txt(x, on ? '1' : '0', X + bw / 2, y + 144, bw, 24, on ? C.cyan : '#5a6a82', 800, 'center', MONOF);
      region(X, y + 10, bw, 150, () => { hack.bits ^= val; haptic(8); sound('tick'); });
    }
    y += 180;
    rrect(x, 20, y, W - 40, 60, 12, '#05080e', '#26324a', 2);
    let s = ''; for (let k = 0; k < 8; k++) s += hack.bits & (128 >> k) ? '1' : '0';
    txt(x, s, W / 2, y + 31, W - 60, 34, '#fff', 700, 'center', MONOF);
    y += 76;
    const lk = locked(hack.door);
    button(x, 20, y, W - 40, 56, lk ? `LOCKED OUT ${Math.ceil(S.hl[hack.door])}s` : 'SEND', () => send({ a: 'solve', door: hack.door, answer: hack.bits }), { disabled: lk, bg: '#10283a', border: C.cyan, size: 22 });
    txt(x, 'Add up the values of the bits that are switched on.', W / 2, y + 78, W - 40, 13, C.dim, 500, 'center');
  }

  function drawOver(x, W, H) {
    const won = S.won;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, won ? '#062418' : '#2a0610'); g.addColorStop(1, C.bg); x.fillStyle = g; x.fillRect(0, 0, W, H);
    txt(x, won ? 'CLEAN GETAWAY' : S.reason === 'dawn' ? 'OUT OF TIME' : 'CAUGHT', W / 2, 120, W - 40, 40, won ? C.green : C.red, 800, 'center');
    txt(x, won ? 'HALO is yours. Look at the big screen.' : 'Look at the big screen to see how you did.', W / 2, 166, W - 40, 16, C.text, 500, 'center');
    const lines = ['Circuits: routing power from input to output', 'Weak passwords built from personal clues', 'Port numbers: SSH 22, DNS 53, HTTPS 443…', 'Binary place values: 128 64 32 16 8 4 2 1', 'Clear, calm teamwork under pressure'];
    txt(x, 'WHAT YOU PRACTISED', 30, 230, W - 60, 14, C.pink, 800);
    lines.forEach((l, i) => { rrect(x, 24, 250 + i * 52, W - 48, 44, 10, '#0c121c', '#1c2636', 1); txt(x, l, 40, 272 + i * 52, W - 80, 15, C.text, 500); });
  }

  // ---------------------------------------------------------------- frame
  P.draw = (x, W, H, t) => {
    regions = [];
    x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
    if (!S || !TW) { txt(x, 'Connecting to the wall…', W / 2, H / 2, W - 40, 18, C.dim, 500, 'center'); return; }
    if (S.ph === 'over') { drawOver(x, W, H); return; }
    header(x, W);
    if (mode === 'hack' && hack && role === 'hacker') {
      if (hack.kind === 'rewire') drawRewire(x, W, H, t);
      else if (hack.kind === 'password') drawPassword(x, W, H);
      else if (hack.kind === 'ports') drawPorts(x, W, H);
      else drawBinary(x, W, H);
    } else drawMap(x, W, H, t);
    const now = performance.now();
    if (S.alarm) { x.fillStyle = `rgba(255,40,60,${0.08 + 0.08 * Math.sin(t * 8)})`; x.fillRect(0, 0, W, H); }
    if (flash && now < flash.until) {
      const a = Math.min(1, (flash.until - now) / 400);
      x.save(); x.globalAlpha = a; rrect(x, 30, H / 2 - 50, W - 60, 100, 18, flash.ok ? '#0a2a1a' : '#2a0a12', flash.ok ? C.green : C.red, 3);
      txt(x, flash.text, W / 2, H / 2 + 2, W - 100, 28, flash.ok ? C.green : C.red, 800, 'center'); x.restore();
    }
    if (toast && now < toast.until) { rrect(x, 20, 60, W - 40, 40, 10, '#0c121ce8', toast.col, 2); txt(x, toast.text, W / 2, 81, W - 60, 15, toast.col, 700, 'center'); }
  };
  P.tap = (px, py) => { for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (px >= r.X && px <= r.X + r.W && py >= r.Y && py <= r.Y + r.H) { r.fn(); return true; } } return false; };
  P.regions = () => regions;
  P.get = () => ({ mode, hack, S, TW });
  return P;
}
void MAP; void CORE;
