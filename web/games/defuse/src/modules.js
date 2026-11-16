// The bomb's six modules. Each one draws itself onto a 1024 x 768 canvas mounted on the wall,
// and is clicked directly in the room (the click's position on the panel comes from the raycast's UV).
import { canvasTex, redraw, rr, T, fitT, wrap, UI, MONO } from './util.js';
import { glyph } from './glyphs.js';
import * as B from './bomb.js';

export const MW = 1024, MH = 768;
const WIRE_COL = { red: '#d42a2a', blue: '#2f62e0', yellow: '#f2c230', white: '#f0f0ec', black: '#141414' };
const LAMP_COL = { red: ['#5a1010', '#ff3a3a'], blue: ['#0e1e5a', '#3a7aff'], green: ['#0e4a1a', '#3aff6a'], yellow: ['#5a4a0e', '#ffd83a'] };
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function face(x, title, solved, offline) {
  const g = x.createLinearGradient(0, 0, 0, MH); g.addColorStop(0, '#454b52'); g.addColorStop(1, '#30353b');
  x.fillStyle = g; x.fillRect(0, 0, MW, MH);
  x.fillStyle = '#1c2024'; x.fillRect(0, 0, MW, 86);
  for (let i = 0; i < MW; i += 60) { x.fillStyle = i % 120 ? '#f2c230' : '#151515'; x.beginPath(); x.moveTo(i, 86); x.lineTo(i + 60, 86); x.lineTo(i + 40, 100); x.lineTo(i - 20, 100); x.fill(); }
  fitT(x, title, 40, 46, 640, 46, '#e8ecef', 800, 'left', UI);
  const led = offline ? '#2a2e33' : solved ? '#3aff6a' : '#ff3030';
  x.fillStyle = '#0c0e10'; x.beginPath(); x.arc(MW - 60, 44, 26, 0, 7); x.fill();
  x.fillStyle = led; x.beginPath(); x.arc(MW - 60, 44, 18, 0, 7); x.fill();
  for (const [bx, by] of [[22, 120], [MW - 22, 120], [22, MH - 22], [MW - 22, MH - 22]]) { x.fillStyle = '#20252a'; x.beginPath(); x.arc(bx, by, 10, 0, 7); x.fill(); }
}
function stamp(x) {
  x.fillStyle = 'rgba(20,90,40,0.55)'; x.fillRect(0, 100, MW, MH - 100);
  x.save(); x.translate(MW / 2, MH / 2 + 40); x.rotate(-0.12);
  rr(x, -300, -80, 600, 160, 18, null, '#3aff6a', 10);
  fitT(x, 'DISARMED', 0, 4, 540, 110, '#3aff6a', 900, 'center', UI);
  x.restore();
}
function key(x, ui, X, Y, W, H, id, fn, draw, st = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X + 6, Y + 8, W, H, 18, 'rgba(0,0,0,0.45)');
  rr(x, X, Y, W, H, 18, st.flash || (h ? '#e8e6de' : '#d4d2c8'), '#1c1c1c', 4);
  draw && draw(X + W / 2, Y + H / 2, h);
  return h;
}

export function createModules(bomb, env) {
  // env: { strike(type, msg), solve(type), sound(type, name, arg), timeLeft(), running() }
  const mods = {};
  const make = (type, title, impl) => {
    const tex = canvasTex(MW, MH);
    const m = { type, title, tex, solved: false, offline: !bomb.modules.includes(type), regions: [], hover: null, dirty: true, flashT: 0, ...impl };
    const ui = { region(X, Y, W, H, id, fn) { m.regions.push({ X, Y, W, H, id, fn }); return m.hover === id; } };
    m.draw = () => {
      m.regions = [];
      redraw(tex, (x) => {
        face(x, title, m.solved, m.offline);
        if (m.offline) { fitT(x, 'MODULE OFFLINE', MW / 2, MH / 2 + 40, 700, 64, '#6a7078', 700, 'center', UI); return; }
        m.paint(x, ui);
        if (m.solved) stamp(x);
        if (m.flashT > 0) { x.fillStyle = `rgba(255,30,30,${m.flashT * 0.5})`; x.fillRect(0, 0, MW, MH); }
      });
      m.dirty = false;
    };
    m.click = (px, py) => { if (m.offline || m.solved || !env.running()) return false; const r = m.regions.find((q) => px >= q.X && px <= q.X + q.W && py >= q.Y && py <= q.Y + q.H); if (r) { r.fn(); m.dirty = true; return true; } return false; };
    m.move = (px, py) => { const r = px == null ? null : m.regions.find((q) => px >= q.X && px <= q.X + q.W && py >= q.Y && py <= q.Y + q.H); const id = r ? r.id : null; if (id !== m.hover) { m.hover = id; m.dirty = true; } return !!r; };
    m.strike = (msg) => { m.flashT = 1; env.strike(type, msg); };
    m.done = () => { m.solved = true; m.dirty = true; env.solve(type); };
    mods[type] = m;
    return m;
  };

  // ---------------------------------------------------------------- WIRES
  const W = bomb.wires;
  make('wires', 'WIRES', {
    cut: [],
    paint(x, ui) {
      const n = W.colours.length, top = 190, bot = 680, step = (bot - top) / (n - 1);
      x.fillStyle = '#23272c'; x.fillRect(90, 150, 70, 560); x.fillRect(MW - 160, 150, 70, 560);
      W.colours.forEach((c, i) => {
        const y = top + i * step, cut = this.cut.includes(i);
        const hv = ui.region(170, y - 34, MW - 340, 68, 'w' + i, () => this.cutWire(i));
        T(x, String(i + 1), 60, y + 2, 34, '#c8ced4', 700, 'center', UI);
        for (const tx of [125, MW - 125]) { x.fillStyle = '#b8a060'; x.beginPath(); x.arc(tx, y, 16, 0, 7); x.fill(); }
        x.lineCap = 'round';
        const seg = (a, b) => { x.beginPath(); x.moveTo(a, y); x.bezierCurveTo(a + (b - a) * 0.33, y + 26, a + (b - a) * 0.66, y + 26, b, y + (cut ? 10 : 0)); x.stroke(); };
        for (const [lw, col] of [[hv && !cut ? 34 : 26, hv && !cut ? '#ffffff' : '#0a0a0a'], [18, WIRE_COL[c]]]) {
          x.strokeStyle = col; x.lineWidth = lw;
          if (cut) { seg(130, MW / 2 - 40); seg(MW - 130, MW / 2 + 40); } else seg(130, MW - 130);
        }
      });
    },
    cutWire(i) {
      if (this.cut.includes(i)) return;
      this.cut.push(i); env.sound('wires', 'snip');
      if (i === W.cut) this.done(); else this.strike('Wrong wire!');
    },
  });

  // ---------------------------------------------------------------- THE BUTTON
  const Bt = bomb.button;
  make('button', 'THE BUTTON', {
    down: 0,
    paint(x, ui) {
      const cx = 360, cy = 440, r = 230, hv = ui.region(cx - r, cy - r, 2 * r, 2 * r, 'press', () => this.press());
      x.fillStyle = '#16181b'; x.beginPath(); x.arc(cx, cy + 16, r + 26, 0, 7); x.fill();
      const base = { red: '#c42020', blue: '#2450c8', yellow: '#e6b81e', white: '#e8e8e2' }[Bt.colour];
      const g = x.createRadialGradient(cx - 60, cy - 70, 20, cx, cy, r); g.addColorStop(0, '#ffffff55'); g.addColorStop(0.25, base); g.addColorStop(1, base);
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy + (this.down > 0 ? 10 : 0), r, 0, 7); x.fill();
      if (hv) { x.strokeStyle = '#ffffff'; x.lineWidth = 8; x.stroke(); }
      fitT(x, Bt.label, cx, cy + 6 + (this.down > 0 ? 10 : 0), r * 1.5, 110, Bt.colour === 'white' || Bt.colour === 'yellow' ? '#1a1a1a' : '#ffffff', 900, 'center', UI);
      rr(x, 660, 300, 300, 150, 14, '#0c1410', '#2a3a2a', 4);
      T(x, 'TIMER', 810, 270, 26, '#c8ced4', 700, 'center', UI);
      fitT(x, fmt(env.timeLeft()), 810, 380, 260, 96, '#ff4040', 700, 'center', MONO);
      wrap(x, 'Press the button once. When you press it can matter.', 810, 520, 300, 26, 34, '#c8ced4', 500, UI, 'center');
    },
    press() {
      this.down = 0.25; env.sound('button', 'clunk');
      const s = Math.ceil(env.timeLeft());
      if (Bt.any || Bt.when(s)) this.done(); else this.strike('Wrong moment!');
    },
    tick(dt) { if (this.down > 0) { this.down -= dt; this.dirty = true; } },
    live: true,
  });

  // ---------------------------------------------------------------- KEYPAD
  const K = bomb.keypad;
  make('keypad', 'KEYPAD', {
    done_: [], bad: -1, badT: 0,
    paint(x, ui) {
      wrap(x, 'Press all four symbols in the right order.', MW / 2, 140, 900, 28, 34, '#c8ced4', 500, UI, 'center');
      K.keys.forEach((g, i) => {
        const X = 180 + (i % 2) * 360, Y = 190 + Math.floor(i / 2) * 290, ok = this.done_.includes(g);
        key(x, ui, X, Y, 300, 260, 'k' + i, () => this.press(g, i), (cx, cy) => {
          glyph(x, g, cx, cy + 10, 170, '#151515');
          x.fillStyle = ok ? '#3aff6a' : this.bad === i && this.badT > 0 ? '#ff3030' : '#3a3e44';
          x.beginPath(); x.arc(cx, cy - 104, 12, 0, 7); x.fill();
        }, { flash: this.bad === i && this.badT > 0 ? '#f0b0b0' : null });
      });
    },
    press(g, i) {
      if (this.done_.includes(g)) return;
      env.sound('keypad', 'key');
      if (g === K.order[this.done_.length]) { this.done_.push(g); if (this.done_.length === 4) this.done(); }
      else { this.bad = i; this.badT = 0.8; this.strike('Wrong symbol!'); }
    },
    tick(dt) { if (this.badT > 0) { this.badT -= dt; this.dirty = true; } },
    live: true,
  });

  // ---------------------------------------------------------------- SIGNAL LAMPS
  const Lm = bomb.lamps, POS = { red: [512, 230], blue: [712, 430], green: [512, 630], yellow: [312, 430] };
  make('lamps', 'SIGNAL LAMPS', {
    stage: 1, input: [], t: 0, quiet: 1.5, lit: null, pressLit: null, pressT: 0,
    paint(x, ui) {
      for (const c of B.LAMP_COLOURS) {
        const [cx, cy] = POS[c], on = this.lit === c || (this.pressLit === c && this.pressT > 0);
        const hv = ui.region(cx - 100, cy - 100, 200, 200, 'l' + c, () => this.press(c));
        x.fillStyle = '#121416'; x.beginPath(); x.arc(cx, cy, 108, 0, 7); x.fill();
        const [dim, bright] = LAMP_COL[c];
        const g = x.createRadialGradient(cx - 25, cy - 25, 10, cx, cy, 96); g.addColorStop(0, on ? '#ffffff' : bright + '88'); g.addColorStop(0.35, on ? bright : dim); g.addColorStop(1, on ? bright : dim);
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 96, 0, 7); x.fill();
        if (hv) { x.strokeStyle = '#ffffff'; x.lineWidth = 6; x.stroke(); }
      }
      for (let i = 0; i < Lm.seq.length; i++) { x.fillStyle = i < this.stage - 1 || this.solved ? '#3aff6a' : i === this.stage - 1 ? '#ffd83a' : '#3a3e44'; x.beginPath(); x.arc(MW - 70, 200 + i * 60, 16, 0, 7); x.fill(); }
      T(x, 'STAGE', MW - 70, 160, 22, '#c8ced4', 700, 'center', UI);
    },
    press(c) {
      this.pressLit = c; this.pressT = 0.3; this.quiet = 4; env.sound('lamps', 'lamp', c);
      const want = Lm.map[Lm.seq[this.input.length]];
      if (c !== want) { this.input = []; this.quiet = 2.5; this.strike('Wrong lamp!'); return; }
      this.input.push(c);
      if (this.input.length === this.stage) {
        this.input = []; this.stage++; this.quiet = 1.5; this.t = 0;
        if (this.stage > Lm.seq.length) this.done();
      }
    },
    tick(dt) {
      if (this.pressT > 0) { this.pressT -= dt; this.dirty = true; }
      if (this.solved) { if (this.lit) { this.lit = null; this.dirty = true; } return; }
      if (this.quiet > 0) { this.quiet -= dt; if (this.lit) { this.lit = null; this.dirty = true; } if (this.quiet <= 0) this.t = 0; return; }
      // flash the first `stage` colours: 0.55 s on, 0.3 s off, then a pause
      this.t += dt;
      const per = 0.85, len = this.stage * per + 2.2, k = this.t % len, i = Math.floor(k / per);
      const now = i < this.stage && k - i * per < 0.55 ? Lm.seq[i] : null;
      if (now !== this.lit) { this.lit = now; this.dirty = true; if (now) env.sound('lamps', 'lamp', now); }
    },
    live: true,
  });

  // ---------------------------------------------------------------- RADIO (Morse)
  const Rd = bomb.radio, DOT = 0.28;
  const timeline = []; // [on?, seconds]
  [...Rd.word].forEach((ch, li) => { [...B.MORSE[ch]].forEach((s, si) => { if (si) timeline.push([false, DOT]); timeline.push([true, s === '.' ? DOT : DOT * 3]); }); timeline.push([false, li === Rd.word.length - 1 ? DOT * 10 : DOT * 3]); });
  const cycle = timeline.reduce((a, [, d]) => a + d, 0);
  make('radio', 'RADIO', {
    ch: Rd.start, t: 0, on: false,
    paint(x, ui) {
      const cx = 250, cy = 400;
      x.fillStyle = '#121416'; x.beginPath(); x.arc(cx, cy, 150, 0, 7); x.fill();
      const g = x.createRadialGradient(cx - 30, cy - 30, 10, cx, cy, 130); g.addColorStop(0, this.on ? '#ffffff' : '#7a5a20'); g.addColorStop(0.4, this.on ? '#ffb020' : '#4a3410'); g.addColorStop(1, this.on ? '#ff8a00' : '#2a1e08');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 130, 0, 7); x.fill();
      T(x, 'MORSE', cx, cy + 200, 30, '#c8ced4', 700, 'center', UI);
      rr(x, 540, 170, 420, 180, 14, '#0c1410', '#2a3a2a', 4);
      T(x, 'CHANNEL', 750, 140, 26, '#c8ced4', 700, 'center', UI);
      fitT(x, String(this.ch), 750, 266, 360, 130, '#3aff8a', 700, 'center', MONO);
      key(x, ui, 540, 380, 200, 130, 'down', () => { this.ch = Math.max(B.RADIO_MIN, this.ch - 1); env.sound('radio', 'key'); }, (a, b) => T(x, '◀', a, b + 4, 70, '#151515', 700, 'center', UI));
      key(x, ui, 760, 380, 200, 130, 'up', () => { this.ch = Math.min(B.RADIO_MAX, this.ch + 1); env.sound('radio', 'key'); }, (a, b) => T(x, '▶', a, b + 4, 70, '#151515', 700, 'center', UI));
      key(x, ui, 540, 540, 420, 150, 'send', () => this.send(), (a, b) => T(x, 'SEND', a, b + 4, 64, '#151515', 900, 'center', UI));
    },
    send() { env.sound('radio', 'key'); if (this.ch === Rd.channel) this.done(); else this.strike('Wrong channel!'); },
    tick(dt) {
      if (this.solved) { if (this.on) { this.on = false; env.sound('radio', 'morse', false); this.dirty = true; } return; }
      this.t = (this.t + dt) % cycle;
      let acc = 0, on = false;
      for (const [o, d] of timeline) { if (this.t < acc + d) { on = o; break; } acc += d; }
      if (on !== this.on) { this.on = on; this.dirty = true; env.sound('radio', 'morse', on); }
    },
    live: true,
  });

  // ---------------------------------------------------------------- MAZE
  const Mz = bomb.maze, maze = B.MAZES[Mz.index], CELL = 112, GX = 70, GY = 130;
  make('maze', 'MAZE', {
    pos: [...Mz.start],
    paint(x, ui) {
      rr(x, GX - 20, GY - 20, CELL * 5 + 40, CELL * 5 + 40, 14, '#1a1e22');
      for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 5; xx++) {
        const cx = GX + xx * CELL + CELL / 2, cy = GY + yy * CELL + CELL / 2;
        x.fillStyle = '#5a6068'; x.beginPath(); x.arc(cx, cy, 7, 0, 7); x.fill();
        if (maze.rings.some(([a, b]) => a === xx && b === yy)) { x.strokeStyle = '#3aff6a'; x.lineWidth = 8; x.beginPath(); x.arc(cx, cy, 34, 0, 7); x.stroke(); }
        if (Mz.goal[0] === xx && Mz.goal[1] === yy) { x.fillStyle = '#ff3a3a'; x.beginPath(); x.moveTo(cx, cy - 30); x.lineTo(cx + 28, cy + 22); x.lineTo(cx - 28, cy + 22); x.closePath(); x.fill(); }
        if (this.pos[0] === xx && this.pos[1] === yy) { x.fillStyle = '#ffffff'; x.fillRect(cx - 22, cy - 22, 44, 44); }
      }
      const arrow = (X, Y, id, dx, dy, ch) => key(x, ui, X, Y, 130, 120, id, () => this.step(dx, dy), (a, b) => T(x, ch, a, b + 4, 64, '#151515', 700, 'center', UI));
      arrow(780, 200, 'up', 0, -1, '▲'); arrow(640, 340, 'left', -1, 0, '◀'); arrow(920 - 60, 340, 'right', 1, 0, '▶'); arrow(780, 480, 'down', 0, 1, '▼');
      wrap(x, 'Walls are invisible. Hitting one is a strike.', 800, 680, 340, 24, 30, '#c8ced4', 500, UI, 'center');
    },
    step(dx, dy) {
      env.sound('maze', 'key');
      if (!B.canMove(maze, this.pos[0], this.pos[1], dx, dy)) { this.strike('You hit a wall!'); return; }
      this.pos = [this.pos[0] + dx, this.pos[1] + dy];
      if (this.pos[0] === Mz.goal[0] && this.pos[1] === Mz.goal[1]) this.done();
    },
  });

  for (const m of Object.values(mods)) m.draw();
  return mods;
}

// ---------------------------------------------------------------- the rest of the device
export function drawTimer(x, w, h, secs, strikes, level, state) {
  x.fillStyle = '#0a0c0e'; x.fillRect(0, 0, w, h);
  rr(x, 30, 30, w - 60, h * 0.62, 18, '#120606', '#2a1010', 6);
  const col = state === 'won' ? '#3aff6a' : '#ff2a2a';
  x.fillStyle = 'rgba(255,40,40,0.06)'; x.font = `700 ${h * 0.5}px ${MONO}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('8:88', w / 2, h * 0.36);
  fitT(x, state === 'won' ? 'SAFE' : state === 'boom' ? '0:00' : fmt(secs), w / 2, h * 0.36, w - 120, h * 0.5, col, 700, 'center', MONO);
  for (let i = 0; i < 3; i++) { const cx = w / 2 - 120 + i * 120, cy = h * 0.82; x.fillStyle = '#1a1c1e'; x.beginPath(); x.arc(cx, cy, 34, 0, 7); x.fill(); x.fillStyle = i < strikes ? '#ff2a2a' : '#3a1414'; x.beginPath(); x.arc(cx, cy, 26, 0, 7); x.fill(); }
  T(x, 'STRIKES', 80, h * 0.82, 28, '#8a9098', 700, 'left', UI);
  fitT(x, level.toUpperCase(), w - 80, h * 0.82, 200, 28, '#8a9098', 700, 'right', UI);
}
export function drawSerial(x, w, h, serial) {
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c8ccd0'); g.addColorStop(1, '#8a9096');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#5a6066'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20);
  T(x, 'SERIAL Nº', w / 2, h * 0.24, h * 0.14, '#2a2e33', 800, 'center', UI);
  fitT(x, serial, w / 2, h * 0.62, w - 80, h * 0.42, '#121416', 700, 'center', MONO);
  for (const [bx, by] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30]]) { x.fillStyle = '#5a6066'; x.beginPath(); x.arc(bx, by, 9, 0, 7); x.fill(); }
}
export function drawBatteries(x, w, h, n) {
  x.fillStyle = '#1a1c1e'; x.fillRect(0, 0, w, h);
  T(x, 'POWER CELLS', w / 2, 34, 30, '#c8ced4', 800, 'center', UI);
  for (let i = 0; i < 4; i++) {
    const bx = 30 + i * ((w - 60) / 4), bw = (w - 60) / 4 - 20, by = 70, bh = h - 100;
    rr(x, bx, by, bw, bh, 10, '#0c0d0e', '#3a3e44', 3);
    if (i < n) { rr(x, bx + 10, by + 22, bw - 20, bh - 34, 8, '#2a2a2a'); x.fillStyle = '#d4a020'; x.fillRect(bx + 10, by + 22, bw - 20, (bh - 34) * 0.35); x.fillStyle = '#b8bcc0'; x.fillRect(bx + bw / 2 - 12, by + 8, 24, 14); fitT(x, 'AA', bx + bw / 2, by + bh * 0.68, bw - 24, 26, '#e8e8e8', 800, 'center', UI); }
  }
}
export function drawIndicator(x, w, h, label, lit) {
  x.fillStyle = '#1a1c1e'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#0a0b0c'; x.beginPath(); x.arc(w * 0.25, h / 2, h * 0.32, 0, 7); x.fill();
  x.fillStyle = lit ? '#ffffff' : '#2a2e33'; x.beginPath(); x.arc(w * 0.25, h / 2, h * 0.24, 0, 7); x.fill();
  fitT(x, label, w * 0.66, h / 2 + 4, w * 0.56, h * 0.5, '#e8ecef', 800, 'center', MONO);
}
