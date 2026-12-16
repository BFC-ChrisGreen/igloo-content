// Neon Shift: everything drawn on the holograms inside the control room.
//  main   front, the city status (lobby with the QR code, shifts, incidents, results). Clickable.
//  cards  one per crew member round the room: their role, their order, their score.
//  tags   each district's name and health, out over the city.
//  ops    the facilitator badge behind the crew (opens the facilitator menu).
import * as THREE from 'three';
import { redraw, rr, fitT, wrap, T } from './util.js';
import { DISTRICTS } from './city.js';
import * as D from './data.js';

const K = 'Kanit, Impact, sans-serif', M = 'Plex, Consolas, monospace', S = "'Segoe UI', Arial, sans-serif";
const PINK = '#ff3fa4', CYAN = '#29e0ff', RED = '#ff3b6b', GOOD = '#3dff9a', AMBER = '#ffb02e';
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hk = (x, s, X, Y, maxW, size, col, align = 'left', glow = 0) => {
  x.save(); if (glow) { x.shadowColor = col; x.shadowBlur = glow; }
  const r = fitT(x, s, X, Y, maxW, size, col, 900, align, K); x.restore(); return r;
};
const mono = (x, s, X, Y, maxW, size, col, align = 'left') => fitT(x, s, X, Y, maxW, size, col, 500, align, M);
function scan(x, w, h) { x.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 4) x.fillRect(0, y, w, 1.5); }
function frame(x, w, h, col) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(16,8,38,.95)'); g.addColorStop(1, 'rgba(6,3,20,.97)');
  rr(x, 6, 6, w - 12, h - 12, 22, g, col + 'aa', 3);
}
function bar(x, X, Y, W, H, v, col, back = 'rgba(255,255,255,.1)') {
  rr(x, X, Y, W, H, H / 2, back);
  if (v > 0.005) { x.save(); x.shadowColor = col; x.shadowBlur = 14; rr(x, X, Y, Math.max(H, W * Math.min(1, v)), H, H / 2, col); x.restore(); }
}

export function createHud(city, { DESKTOP }) {
  // ---------------------------------------------------------------- the holograms
  const main = city.holo('main', 0, 2, 3.0, 1.575, 1600, 840, PINK, 4.1);
  const SLOTS = [-36, 36, -80, 80, -124, 124];
  const cards = SLOTS.map((deg, i) => city.holo('card' + i, deg, 1, 1.45, 0.83, 800, 458, CYAN, 4.25));
  // behind the crew in the Igloo; on a projector, just below the right of the main display
  const ops = DESKTOP ? city.holo('ops', 26, -13, 0.5, 0.24, 400, 194, AMBER, 3.6) : city.holo('ops', 180, -7, 0.62, 0.3, 400, 194, AMBER, 3.6);
  const tags = DISTRICTS.map((d, i) => city.holo('tag' + i, i * 60 + 30, -9.5, 1.3, 0.32, 520, 128, d.col, 4.6));
  for (const t of tags) t.g.children.forEach((c) => { if (c.type === 'Mesh' && c !== t.plane) c.visible = false; });
  let regions = [], hover = null;
  const region = (x0, y0, w, h, id, fn) => { regions.push({ x: x0, y: y0, w, h, id, fn }); return hover === id; };

  // ---------------------------------------------------------------- the main hologram
  function drawLobby(x, w, h, S0) {
    const { net, crew } = S0;
    hk(x, 'NEON SHIFT', 640, 108, 900, 150, '#fff', 'left', 40);
    hk(x, 'NIGHT CREW WANTED', 646, 186, 700, 44, PINK, 'left', 18);
    mono(x, 'Keep the city\'s lights on. 2 to 6 crew, one phone each.', 646, 238, 900, 30, '#d8d2ff');
    // the QR code (or why there isn't one)
    rr(x, 60, 70, 500, 560, 26, 'rgba(255,255,255,.06)', CYAN + '88', 2);
    if (net.online && S0.qr) {
      rr(x, 90, 96, 440, 440, 16, '#ffffff');
      x.imageSmoothingEnabled = false; x.drawImage(S0.qr, 102, 108, 416, 416); x.imageSmoothingEnabled = true;
      mono(x, 'SCAN TO JOIN', 310, 566, 440, 30, CYAN, 'center');
      hk(x, `ROOM ${net.room}`, 310, 606, 440, 40, '#fff', 'center', 16);
    } else {
      const msg = net.status === 'connecting' || net.status === 'reconnecting' ? 'Connecting to the phone server…'
        : net.error || 'Phones need the Igloo Games website (bfc-chrisgreen.github.io).';
      hk(x, 'PHONES', 310, 200, 440, 60, '#fff', 'center');
      wrap(x, msg, 310, 280, 420, 30, 40, '#d8d2ff', 500, S, 'center');
      wrap(x, 'You can still play on this screen.', 310, 470, 420, 26, 36, CYAN, 500, S, 'center');
    }
    // who's in
    mono(x, `CREW ${crew.length}/6`, 646, 300, 400, 26, CYAN);
    for (let i = 0; i < 6; i++) {
      const p = crew[i], X = 640 + (i % 2) * 460, Y = 322 + Math.floor(i / 2) * 82;
      rr(x, X, Y, 446, 70, 14, p ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.03)', p ? p.color : 'rgba(255,255,255,.12)', 2);
      if (p) { x.fillStyle = p.color; x.beginPath(); x.arc(X + 34, Y + 35, 13, 0, 7); x.fill(); hk(x, p.name.toUpperCase(), X + 62, Y + 37, 364, 34, '#fff'); }
      else mono(x, 'waiting…', X + 24, Y + 36, 400, 24, 'rgba(255,255,255,.35)');
    }
    // buttons
    const can = crew.length > 0;
    const sb = region(640, 586, 560, 96, 'start', can ? () => S0.onStart() : null);
    rr(x, 640, 586, 560, 96, 20, can ? (sb ? '#ff62b6' : PINK) : 'rgba(255,255,255,.08)', null);
    hk(x, can ? 'START THE SHIFT' : 'WAITING FOR CREW', 920, 636, 520, 46, can ? '#fff' : 'rgba(255,255,255,.4)', 'center');
    const so = region(1216, 586, 324, 96, 'solo', () => S0.onSolo());
    rr(x, 1216, 586, 324, 96, 20, so ? 'rgba(41,224,255,.25)' : 'rgba(41,224,255,.08)', CYAN, 2);
    hk(x, 'PLAY ON', 1378, 618, 280, 30, CYAN, 'center'); hk(x, 'THIS SCREEN', 1378, 654, 280, 30, CYAN, 'center');
    // how to play
    const steps = [['1', 'Scan and join'], ['2', 'Read your order'], ['3', 'Shout it! Whoever has that control hits it']];
    steps.forEach(([n, t], i) => {
      const X = 60 + i * 510;
      x.fillStyle = PINK; x.beginPath(); x.arc(X + 26, 752, 24, 0, 7); x.fill();
      hk(x, n, X + 26, 754, 40, 30, '#fff', 'center');
      fitT(x, t, X + 62, 754, 430, 28, '#eee', 600, 'left', S);
    });
  }
  function drawStatusBar(x, w, G, label, col) {
    hk(x, label, 50, 70, 900, 56, col, 'left', 20);
    hk(x, fmt(G.left), w - 50, 72, 300, 84, '#fff', 'right', 26);
    const st = G.stability, c = st >= 70 ? GOOD : st >= 40 ? AMBER : RED;
    mono(x, 'CITY POWER', 50, 140, 300, 24, '#bdb6e8');
    bar(x, 230, 128, w - 430, 26, st / 100, c);
    hk(x, st + '%', w - 50, 142, 160, 44, c, 'right', 14);
  }
  function drawDistricts(x, G, X, Y, W, H) {
    const cw = (W - 40) / 3, ch = (H - 20) / 2;
    DISTRICTS.forEach((d, i) => {
      const hp = G.health[i], cx = X + (i % 3) * (cw + 20), cy = Y + Math.floor(i / 3) * (ch + 20);
      const st = hp > 0.7 ? 'ONLINE' : hp > 0.35 ? 'FLICKERING' : 'DARK', sc = hp > 0.7 ? GOOD : hp > 0.35 ? AMBER : RED;
      rr(x, cx, cy, cw, ch, 14, 'rgba(255,255,255,.05)', d.col + '99', 2);
      hk(x, d.name.toUpperCase(), cx + 20, cy + 34, cw - 40, 32, d.col);
      bar(x, cx + 20, cy + ch - 32, cw - 40, 14, hp, sc);
      mono(x, st, cx + cw - 20, cy + 34, 200, 20, sc, 'right');
    });
  }
  function drawFeed(x, G, X, Y, W, n) {
    G.feed.slice(0, n).forEach((f, i) => {
      const a = Math.max(0.25, 1 - f.t / 8);
      x.globalAlpha = a;
      mono(x, (f.ok ? '✓ ' : '✗ ') + f.text.toUpperCase(), X, Y + i * 36, W, 24, f.ok ? f.col : RED);
      x.globalAlpha = 1;
    });
  }
  function drawCrewStrip(x, G, Y) { // projector version: everybody's order in a row under the status
    const n = G.players.length, cw = (1500 - (n - 1) * 12) / n;
    G.players.forEach((p, i) => {
      const X = 50 + i * (cw + 12);
      rr(x, X, Y, cw, 120, 14, 'rgba(255,255,255,.06)', p.color, 2);
      fitT(x, `${p.name} · ${p.role.short}`, X + 14, Y + 24, cw - 28, 20, p.color, 600, 'left', M);
      const o = p.order, txt = G.phase === 'incident' ? (G.nextStepFor(p.id)?.label || 'STAND BY') : o ? o.text : '…';
      hk(x, txt.toUpperCase(), X + 14, Y + 68, cw - 28, 30, '#fff');
      if (o && G.phase === 'shift') bar(x, X + 14, Y + 96, cw - 28, 10, o.left / o.total, p.color);
    });
  }
  function drawShift(x, w, h, G) {
    const sh = D.SHIFTS[G.shift];
    drawStatusBar(x, w, G, `${sh.name.toUpperCase()} · ${sh.sub.toUpperCase()}`, CYAN);
    drawDistricts(x, G, 50, 180, w - 100, DESKTOP ? 260 : 340);
    if (DESKTOP) drawCrewStrip(x, G, 470);
    mono(x, 'ACTIVITY', 50, DESKTOP ? 625 : 560, 300, 22, '#bdb6e8');
    drawFeed(x, G, 50, DESKTOP ? 660 : 596, w - 100, DESKTOP ? 4 : 6);
  }
  function drawBrief(x, w, h, G) {
    const sh = D.SHIFTS[G.shift];
    hk(x, sh.name.toUpperCase(), w / 2, 190, 1400, 170, '#fff', 'center', 50);
    hk(x, sh.sub.toUpperCase(), w / 2, 320, 1200, 70, PINK, 'center', 20);
    mono(x, `STARTING IN ${Math.ceil(G.left)}`, w / 2, 400, 800, 34, CYAN, 'center');
    const n = G.players.length, cw = Math.min(460, (1500 - (n - 1) * 14) / n);
    G.players.forEach((p, i) => {
      const X = w / 2 - (n * cw + (n - 1) * 14) / 2 + i * (cw + 14);
      rr(x, X, 470, cw, 150, 16, 'rgba(255,255,255,.06)', p.role.col, 3);
      hk(x, p.role.name.toUpperCase(), X + cw / 2, 520, cw - 30, 34, p.role.col, 'center', 12);
      fitT(x, p.name, X + cw / 2, 570, cw - 30, 28, '#fff', 600, 'center', S);
    });
    wrap(x, G.solo ? 'Orders appear on the wall. Find the control and hit it before the bar runs out.' : 'Orders appear on your phone. The control is usually on someone else\'s phone. Shout it!', w / 2, 690, 1400, 34, 44, '#e8e4ff', 600, S, 'center');
  }
  function drawIncident(x, w, h, G) {
    const I = G.incident, def = I.def, d = DISTRICTS[I.district];
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);
    rr(x, 20, 20, w - 40, 130, 20, `rgba(255,30,70,${0.2 + pulse * 0.25})`, RED, 3);
    hk(x, `INCIDENT · ${def.name}`, 50, 72, 1100, 64, '#fff', 'left', 30);
    mono(x, `${def.line} ${d.name}`.toUpperCase(), 52, 124, 1100, 26, '#ffd0dc');
    hk(x, fmt(G.left), w - 50, 86, 260, 96, '#fff', 'right', 26);
    mono(x, 'PRESS YOUR BIG BUTTON ONLY ON YOUR STEP', 50, 186, 1200, 26, AMBER);
    I.steps.forEach((s, i) => {
      const p = G.playerById(s.pid), now = i === I.step, Y = 214 + i * 104;
      rr(x, 50, Y, w - 100, 92, 16, now ? 'rgba(255,59,107,.28)' : s.done ? 'rgba(61,255,154,.10)' : 'rgba(255,255,255,.05)', now ? RED : s.done ? GOOD : 'rgba(255,255,255,.15)', now ? 4 : 2);
      hk(x, String(i + 1), 100, Y + 48, 60, 52, now ? '#fff' : s.done ? GOOD : '#8a84b0', 'center');
      hk(x, s.label.toUpperCase(), 160, Y + 48, 760, 46, s.done ? GOOD : '#fff', 'left', now ? 16 : 0);
      if (p) { x.fillStyle = p.color; x.beginPath(); x.arc(980, Y + 46, 14, 0, 7); x.fill(); fitT(x, `${p.name} · ${p.role.short}`, 1006, Y + 47, 420, 28, p.color, 600, 'left', M); }
      mono(x, s.done ? 'DONE' : now ? 'NOW!' : '', w - 76, Y + 47, 140, 28, s.done ? GOOD : '#fff', 'right');
    });
  }
  function drawBetween(x, w, h, G) {
    const last = G.incidents[G.incidents.length - 1];
    hk(x, last.ok ? 'INCIDENT CLEARED' : 'INCIDENT FAILED', w / 2, 170, 1400, 120, last.ok ? GOOD : RED, 'center', 40);
    mono(x, last.ok ? 'LIGHTS BACK ON · +60' : `${DISTRICTS[last.district].name.toUpperCase()} IS IN THE DARK`, w / 2, 260, 1200, 32, '#fff', 'center');
    rr(x, 120, 320, w - 240, 300, 20, 'rgba(255,255,255,.06)', CYAN + '88', 2);
    mono(x, 'WHAT JUST HAPPENED', 160, 362, 600, 24, CYAN);
    wrap(x, last.def.learn, 160, 420, w - 320, 34, 46, '#f2efff', 500, S);
    mono(x, G.shift < D.SHIFTS.length - 1 ? `NEXT SHIFT IN ${Math.ceil(G.left)}` : `END OF THE NIGHT IN ${Math.ceil(G.left)}`, w / 2, 690, 800, 30, '#bdb6e8', 'center');
  }
  function drawResults(x, w, h, G, S0) {
    const R = G.results, [, title, line] = R.rank;
    hk(x, title, w / 2, 110, 1400, 130, '#fff', 'center', 50);
    mono(x, line.toUpperCase(), w / 2, 196, 1400, 28, PINK, 'center');
    [['CITY POWER', R.stability + '%'], ['TEAM SCORE', String(R.team)], ['INCIDENTS', `${G.incidents.filter((i) => i.ok).length}/${G.incidents.length} cleared`]].forEach(([k, v], i) => {
      const X = 70 + i * 495;
      rr(x, X, 236, 470, 104, 16, 'rgba(255,255,255,.06)', CYAN + '77', 2);
      mono(x, k, X + 24, 264, 420, 20, '#bdb6e8'); hk(x, v, X + 24, 310, 420, 44, '#fff');
    });
    const sorted = [...G.players].sort((a, b) => b.score - a.score);
    sorted.forEach((p, i) => {
      const Y = 370 + i * 46;
      x.fillStyle = p.color; x.beginPath(); x.arc(88, Y + 18, 10, 0, 7); x.fill();
      fitT(x, `${p.name} · ${p.role.name}`, 110, Y + 19, 520, 24, '#fff', 600, 'left', S);
      mono(x, `${p.score} pts${i === 0 ? '  ★ MVP' : ''}`, 760, Y + 19, 240, 24, i === 0 ? AMBER : '#d8d2ff', 'right');
    });
    mono(x, 'WHAT YOUR CREW DID TONIGHT', 830, 382, 700, 22, CYAN);
    let y = 418;
    for (const inc of G.incidents) y += wrap(x, (inc.ok ? '✓ ' : '✗ ') + inc.def.learn, 830, y, 720, 19, 25, inc.ok ? '#e6fff2' : '#ffd6de', 500, S) * 25 + 10;
    const a = region(300, 720, 480, 90, 'again', () => S0.onAgain());
    rr(x, 300, 720, 480, 90, 20, a ? '#ff62b6' : PINK); hk(x, 'PLAY AGAIN', 540, 766, 440, 46, '#fff', 'center');
    const n = region(820, 720, 480, 90, 'newcrew', () => S0.onNewCrew());
    rr(x, 820, 720, 480, 90, 20, n ? 'rgba(41,224,255,.25)' : 'rgba(41,224,255,.08)', CYAN, 2); hk(x, 'NEW CREW', 1060, 766, 440, 40, CYAN, 'center');
  }
  // solo: the three crew stations on the wall, clickable
  function drawSolo(x, w, h, G, S0) {
    const inc = G.phase === 'incident';
    if (inc) { drawIncident(x, w, h, G); }
    else {
      const sh = D.SHIFTS[G.shift];
      hk(x, `${sh.name.toUpperCase()} · ${sh.sub.toUpperCase()}`, 40, 46, 900, 44, CYAN, 'left', 16);
      hk(x, fmt(G.left), w - 40, 48, 240, 56, '#fff', 'right', 18);
      const st = G.stability, c = st >= 70 ? GOOD : st >= 40 ? AMBER : RED;
      bar(x, 40, 88, w - 230, 16, st / 100, c); hk(x, st + '%', w - 40, 98, 160, 32, c, 'right');
    }
    const cw = (w - 80 - 40) / 3;
    G.players.forEach((p, k) => {
      const X = 40 + k * (cw + 20), Y0 = inc ? 744 : 124;
      if (inc) {
        const s = G.nextStepFor(p.id), hv = region(X, Y0, cw, 84, 'big' + k, () => S0.press(p.id, 'big', 1));
        rr(x, X, Y0, cw, 84, 18, s ? (hv ? '#ff5b78' : '#c8143a') : 'rgba(255,255,255,.06)', s ? RED : p.role.col, 2);
        hk(x, (s ? s.label : 'STAND BY').toUpperCase(), X + cw / 2, Y0 + 44, cw - 30, 34, '#fff', 'center');
        return;
      }
      rr(x, X, Y0, cw, h - Y0 - 20, 18, 'rgba(255,255,255,.04)', p.role.col + 'cc', 2);
      hk(x, p.role.name.toUpperCase(), X + 20, Y0 + 32, cw - 40, 30, p.role.col);
      // the order card
      const o = p.order, fl = p.flashT > 0 ? p.flash : '';
      rr(x, X + 14, Y0 + 58, cw - 28, 112, 14, fl === 'ok' ? 'rgba(61,255,154,.25)' : fl === 'miss' ? 'rgba(255,59,107,.3)' : 'rgba(10,6,30,.9)', o ? p.role.col : 'rgba(255,255,255,.15)', 2);
      mono(x, o ? 'ORDER' : 'STANDING BY', X + 30, Y0 + 80, 300, 16, p.role.col);
      if (o) { hk(x, o.text.toUpperCase(), X + 30, Y0 + 122, cw - 60, 32, '#fff'); bar(x, X + 30, Y0 + 150, cw - 60, 8, o.left / o.total, p.role.col); }
      // controls: 2 x 3
      p.controls.forEach((c, i) => {
        const bx = X + 14 + (i % 2) * ((cw - 38) / 2 + 10), by = Y0 + 184 + Math.floor(i / 2) * 156, bw = (cw - 38) / 2, bh = 144;
        const v = p.values[c.id] || 0;
        if (c.kind === 'dial') {
          rr(x, bx, by, bw, bh, 14, 'rgba(255,255,255,.05)', p.role.col + '88', 2);
          hk(x, c.label.toUpperCase(), bx + 14, by + 26, bw - 70, 20, '#fff');
          hk(x, String(v), bx + bw - 16, by + 28, 50, 30, p.role.col, 'right');
          const sw = (bw - 28 - 5 * 4) / 6;
          for (let s = 0; s <= c.max; s++) {
            const sx = bx + 14 + s * (sw + 4), on = s <= v && v > 0;
            const hv = region(sx, by + 56, sw, 74, `d${k}${c.id}${s}`, () => S0.press(p.id, c.id, s));
            rr(x, sx, by + 56, sw, 74, 8, on ? p.role.col : hv ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.07)');
            mono(x, String(s), sx + sw / 2, by + 94, sw, 20, on ? '#05060d' : '#9a94c0', 'center');
          }
          return;
        }
        const id = `b${k}${c.id}`, hv = region(bx, by, bw, bh, id, () => S0.press(p.id, c.id, c.kind === 'switch' ? (v ? 0 : 1) : 1));
        const on = c.kind === 'switch' && v;
        rr(x, bx, by, bw, bh, 14, on ? p.role.col + '55' : hv ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.06)', p.role.col + (on ? 'ff' : '88'), 2);
        wrap(x, c.label.toUpperCase(), bx + bw / 2, by + (c.kind === 'switch' ? 50 : 64), bw - 24, 22, 26, '#fff', 900, K, 'center');
        if (c.kind === 'switch') mono(x, on ? '● ON' : '○ OFF', bx + bw / 2, by + 112, bw - 20, 20, on ? '#fff' : '#9a94c0', 'center');
      });
    });
  }

  function drawMain(S0) {
    const G = S0.G;
    regions = [];
    redraw(main.tex, (x, w, h) => {
      frame(x, w, h, G.phase === 'incident' ? RED : PINK);
      if (G.phase === 'lobby') drawLobby(x, w, h, S0);
      else if (G.phase === 'results') drawResults(x, w, h, G, S0);
      else if (G.solo && (G.phase === 'shift' || G.phase === 'incident')) drawSolo(x, w, h, G, S0);
      else if (G.phase === 'brief') drawBrief(x, w, h, G);
      else if (G.phase === 'shift') drawShift(x, w, h, G);
      else if (G.phase === 'incident') drawIncident(x, w, h, G);
      else if (G.phase === 'between') drawBetween(x, w, h, G);
      if (G.paused) { x.fillStyle = 'rgba(5,2,15,.7)'; x.fillRect(0, 0, w, h); hk(x, 'PAUSED', w / 2, h / 2, 900, 140, '#fff', 'center', 40); }
      scan(x, w, h);
    });
  }

  // ---------------------------------------------------------------- crew cards
  function drawCard(i, p, G) {
    const c = cards[i];
    c.g.visible = !!p && !DESKTOP;
    if (!p || DESKTOP) return;
    c.lm.color.set(p.role.col).multiplyScalar(2.2);
    redraw(c.tex, (x, w, h) => {
      frame(x, w, h, p.role.col);
      hk(x, p.role.name.toUpperCase(), 34, 56, 560, 44, p.role.col, 'left', 14);
      fitT(x, p.name, 36, 100, 500, 26, '#fff', 600, 'left', S);
      hk(x, String(p.score), w - 34, 62, 200, 54, '#fff', 'right'); mono(x, 'PTS', w - 34, 102, 100, 18, '#bdb6e8', 'right');
      const fl = p.flashT > 0 ? p.flash : '';
      rr(x, 24, 132, w - 48, 236, 18, fl === 'ok' ? 'rgba(61,255,154,.22)' : fl === 'miss' ? 'rgba(255,59,107,.28)' : 'rgba(0,0,0,.35)', 'rgba(255,255,255,.12)', 2);
      let head = '', big = '', v = null;
      if (G.phase === 'shift') { if (p.order) { head = 'NEEDS'; big = p.order.text; v = p.order.left / p.order.total; } else { head = fl === 'ok' ? 'DONE!' : fl === 'miss' ? 'MISSED' : 'STANDING BY'; big = fl ? '' : '…'; } }
      else if (G.phase === 'incident') { const s = G.nextStepFor(p.id); head = 'INCIDENT'; big = s ? `${s.label}` : 'STAND BY'; }
      else if (G.phase === 'brief') { head = 'GET READY'; big = p.role.does; }
      else if (G.phase === 'between') { head = 'BREATHE'; big = 'NEXT SHIFT SOON'; }
      else if (G.phase === 'results') { head = 'TONIGHT'; big = `${p.did} ORDERS DONE`; }
      mono(x, head, 48, 166, 400, 20, p.role.col);
      if (G.phase === 'brief') wrap(x, big, 48, 220, w - 96, 30, 38, '#fff', 600, S);
      else { const lines = wrap(x, big.toUpperCase(), 0, 0, w - 96, 52, 56, null, 900, K); const sz = lines > 2 ? 40 : 52; wrap(x, big.toUpperCase(), 48, 230 + (lines > 1 ? 0 : 26), w - 96, sz, sz + 4, '#fff', 900, K); }
      if (v !== null) bar(x, 48, 342, w - 96, 12, v, p.role.col);
      mono(x, p.connected ? '' : 'RECONNECTING…', w - 34, h - 40, 400, 20, AMBER, 'right');
      scan(x, w, h);
    });
  }
  function drawTags(G) {
    tags.forEach((t, i) => {
      const hp = G.health[i], d = DISTRICTS[i], sc = hp > 0.7 ? GOOD : hp > 0.35 ? AMBER : RED;
      redraw(t.tex, (x, w, h) => {
        hk(x, d.name.toUpperCase(), 18, 46, 330, 44, d.col, 'left', 16);
        mono(x, `${Math.round(hp * 100)}%`, w - 18, 48, 150, 34, sc, 'right');
        bar(x, 18, 88, w - 36, 12, hp, sc);
      });
    });
  }
  function drawOps(on) {
    redraw(ops.tex, (x, w, h) => {
      rr(x, 6, 6, w - 12, h - 12, 20, on ? 'rgba(255,176,46,.25)' : 'rgba(255,176,46,.08)', AMBER, 3);
      hk(x, 'OPS', w / 2, h / 2 - 12, w - 40, 64, AMBER, 'center', 14);
      mono(x, 'facilitator', w / 2, h / 2 + 46, w - 40, 22, '#ffe2a8', 'center');
    });
  }
  drawOps(false);

  // ---------------------------------------------------------------- picking on the main hologram and the OPS badge
  const ray = new THREE.Raycaster();
  function hitPlane(h, dir) {
    if (!dir || !h.g.visible) return null;
    ray.set(new THREE.Vector3(), dir.clone().normalize());
    const r = ray.intersectObject(h.plane, false)[0];
    return r ? { x: r.uv.x * h.w, y: (1 - r.uv.y) * h.h } : null;
  }
  const at = (p) => regions.slice().reverse().find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h && r.fn);
  return {
    main, cards, ops, tags, drawMain, drawCard, drawTags, drawOps,
    // returns 'ops', a main-hologram region id, or null
    pointer(dir) {
      if (hitPlane(ops, dir)) { hover = null; return 'ops'; }
      const p = hitPlane(main, dir), r = p && at(p);
      hover = r ? r.id : null;
      return r ? r.id : null;
    },
    click(dir) {
      if (hitPlane(ops, dir)) return 'ops';
      const p = hitPlane(main, dir), r = p && at(p);
      if (r) { r.fn(); return r.id; }
      return null;
    },
    regionCentre(id) { const r = regions.find((q) => q.id === id); if (!r) return null; return main.plane.localToWorld(new THREE.Vector3((r.x + r.w / 2) / main.w * 3.0 - 1.5, 0.7875 - (r.y + r.h / 2) / main.h * 1.575, 0)); },
    regionIds: () => regions.map((r) => r.id),
    get hover() { return hover; },
  };
}
