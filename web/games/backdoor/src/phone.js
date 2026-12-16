// BACKDOOR: the phone page. Built into multiplayer/public/views/backdoor.js and loaded by the relay room.
// Lobby: pick a role. Hacker: the live map and the minigames. Thief: a joystick. Lookout: the map, read-only.
import { createHackpad, rrect, txt, wrapT, FONT, MONOF } from './hackpad.js';

const C = { bg: '#070a12', cyan: '#29d8ff', pink: '#ff3fa4', red: '#ff3b4f', amber: '#ffb02e', green: '#3dff9a', text: '#e8eef8', dim: '#8792a6' };
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

(function () {
  let canvas, ctx, sendFn = () => {}, me = null, room = null, cfg = null, snap = null, running = false, W = 400, H = 800, scale = 1;
  const send = (d) => sendFn(d);
  // ---------------------------------------------------------------- little sounds and buzzes
  let ac = null;
  function sound(kind) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      const f = { tick: [1200, 0.03, 0.05], good: [880, 0.25, 0.12], bad: [140, 0.3, 0.16] }[kind] || [600, 0.05, 0.05];
      o.type = kind === 'bad' ? 'sawtooth' : 'square'; o.frequency.setValueAtTime(f[0], t);
      if (kind === 'good') o.frequency.setValueAtTime(f[0] * 1.5, t + 0.1);
      g.gain.setValueAtTime(f[2], t); g.gain.exponentialRampToValueAtTime(0.0001, t + f[1]);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + f[1] + 0.02);
    } catch (e) { /* no audio */ }
  }
  const haptic = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* none */ } };
  let wake = null;
  async function keepAwake() { try { if (!wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { /* not allowed */ } }

  const pad = createHackpad({ send, haptic, sound });

  // ---------------------------------------------------------------- the thief's joystick
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, turn = { id: null, ox: 0, x: 0 };
  let lastMv = '', lastMvT = 0, tRegions = [];
  function sendMove(force) {
    const mx = stick.id == null ? 0 : stick.x, my = stick.id == null ? 0 : -stick.y, tr = turn.id == null ? 0 : turn.x;
    const key = [mx, my, tr].map((v) => Math.round(v * 20) / 20).join(',');
    const now = performance.now();
    if (!force && key === lastMv && now - lastMvT < 500) return;
    if (!force && now - lastMvT < 66) return;
    lastMv = key; lastMvT = now;
    const [a, b, c] = key.split(',').map(Number);
    send({ a: 'mv', x: a, y: b, t: c });
  }
  function drawThief(x, t) {
    tRegions = [];
    x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
    if (!snap) { txt(x, 'Connecting to the wall…', W / 2, H / 2, W - 40, 18, C.dim, 500, 'center'); return; }
    if (snap.ph === 'over') { pad.draw(x, W, H, t); return; }
    // header
    x.fillStyle = '#0e1420'; x.fillRect(0, 0, W, 54);
    txt(x, 'THIEF', 16, 20, 140, 13, C.cyan, 700); txt(x, 'BACKDOOR', 16, 38, 150, 19, C.text, 800);
    txt(x, fmt(snap.alarm ? snap.alL : snap.left), W - 16, 24, 120, 24, snap.alarm ? C.red : C.text, 700, 'right', MONOF);
    const mx0 = 170, mw = W - 300, a = Math.min(1, (snap.al || 0) / 100);
    txt(x, 'ALERT', mx0, 18, 60, 11, C.dim, 700); rrect(x, mx0, 28, mw, 12, 6, '#1a2230');
    if (a > 0.01) rrect(x, mx0, 28, Math.max(12, mw * a), 12, 6, a > 0.7 || snap.alarm ? C.red : a > 0.35 ? C.amber : C.cyan);
    // objective and prompt
    rrect(x, 12, 64, W - 24, 64, 12, '#0c121c', '#1c2636', 1);
    wrapT(x, snap.obj || '', 24, 84, W - 48, 15, 18, C.text, 500);
    // action buttons
    const by = 140, bw = (W - 36) / 3;
    const btn = (i, label, on, fn, col) => {
      const X = 12 + i * (bw + 6);
      rrect(x, X, by, bw, 74, 14, on ? col + '33' : '#121822', on ? col : '#2a3a52', 2);
      txt(x, label, X + bw / 2, by + 38, bw - 12, 18, on ? '#fff' : C.text, 800, 'center');
      tRegions.push({ X, Y: by, W: bw, H: 74, fn });
    };
    const usable = !!snap.pr;
    btn(0, 'USE', usable, () => { send({ a: 'use' }); haptic(20); }, C.green);
    btn(1, snap.cr ? 'STAND' : 'CROUCH', snap.cr, () => { send({ a: 'crouch' }); haptic(15); }, C.cyan);
    btn(2, snap.to ? 'TORCH OFF' : 'TORCH', snap.to, () => { send({ a: 'torch' }); haptic(15); }, C.amber);
    if (usable) txt(x, snap.pr, W / 2, by + 92, W - 30, 15, C.green, 700, 'center');
    // pads
    const py = by + 112, ph = H - py - 12, lw = W * 0.58;
    rrect(x, 12, py, lw - 18, ph, 18, '#0a0f18', '#1c2636', 1.5);
    rrect(x, lw, py, W - lw - 12, ph, 18, '#0a0f18', '#1c2636', 1.5);
    txt(x, 'MOVE', 12 + (lw - 18) / 2, py + 22, lw - 30, 13, C.dim, 700, 'center');
    txt(x, 'TURN', lw + (W - lw - 12) / 2, py + 22, W - lw - 30, 13, C.dim, 700, 'center');
    // stick
    const scx = stick.id != null ? stick.ox : 12 + (lw - 18) / 2, scy = stick.id != null ? stick.oy : py + ph / 2, R = 62;
    x.strokeStyle = '#2a3a52'; x.lineWidth = 3; x.beginPath(); x.arc(scx, scy, R, 0, 7); x.stroke();
    x.fillStyle = stick.id != null ? C.cyan : '#3a4a62'; x.beginPath(); x.arc(scx + stick.x * R, scy + stick.y * R, 28, 0, 7); x.fill();
    // turn slider
    const tcx = turn.id != null ? turn.ox : lw + (W - lw - 12) / 2, tcy = py + ph / 2;
    x.strokeStyle = '#2a3a52'; x.beginPath(); x.moveTo(tcx - 60, tcy); x.lineTo(tcx + 60, tcy); x.stroke();
    x.fillStyle = turn.id != null ? C.pink : '#3a4a62'; x.beginPath(); x.arc(tcx + turn.x * 60, tcy, 24, 0, 7); x.fill();
    txt(x, '◀  drag  ▶', lw + (W - lw - 12) / 2, py + ph - 24, W - lw - 30, 13, C.dim, 600, 'center');
    if (snap.alarm) { x.fillStyle = `rgba(255,40,60,${0.08 + 0.08 * Math.sin(t * 8)})`; x.fillRect(0, 0, W, H); }
    stick.area = [12, py, lw - 18, ph]; turn.area = [lw, py, W - lw - 12, ph];
  }
  const inside = (a, px, py) => a && px >= a[0] && px <= a[0] + a[2] && py >= a[1] && py <= a[1] + a[3];

  // ---------------------------------------------------------------- lobby
  let lRegions = [];
  function drawLobby(x, t) {
    lRegions = [];
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120a24'); g.addColorStop(1, C.bg); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.save(); x.globalAlpha = 0.18; x.strokeStyle = C.cyan; x.lineWidth = 1;
    for (let i = 0; i < 12; i++) { const y = ((i * 70 + t * 30) % (H + 70)) - 35; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y + 40); x.stroke(); }
    x.restore();
    txt(x, 'BACKDOOR', W / 2, 64, W - 40, 44, '#fff', 900, 'center');
    txt(x, 'Halcyon Tower · floor 40 · tonight', W / 2, 100, W - 40, 15, C.pink, 600, 'center');
    const mine = cfg && cfg.role, roles = (cfg && cfg.roles) || {};
    const card = (i, role, title, line, col) => {
      const Y = 136 + i * 132, on = mine === role, who = roles[role] || [];
      rrect(x, 16, Y, W - 32, 118, 16, on ? col + '2a' : '#0e1420e0', on ? col : '#26324a', on ? 3 : 2);
      txt(x, title, 34, Y + 34, W - 160, 26, on ? '#fff' : col, 800);
      wrapT(x, line, 34, Y + 66, W - 80, 14, 17, C.text, 500);
      txt(x, on ? 'YOU' : who.length ? who.join(', ') : 'free', W - 34, Y + 34, 120, 13, on ? col : C.dim, 700, 'right');
      lRegions.push({ X: 16, Y, W: W - 32, H: 118, fn: () => { send({ a: 'pick', role }); haptic(20); keepAwake(); } });
    };
    card(0, 'hacker', 'HACKER', 'Watch the cameras, loop them, ring phones, cut lasers and crack every lock.', C.pink);
    card(1, 'thief', 'THIEF', 'Move through the tower with your phone as a joystick (or the controller).', C.cyan);
    card(2, 'lookout', 'LOOKOUT', 'Watch the live map and warn your crew. Great for everyone else in the room.', C.amber);
    const st = mine ? (cfg.ready ? 'Ready. The heist starts from the big screen.' : 'Waiting for a hacker…') : 'Tap a role to join the crew.';
    txt(x, st, W / 2, 136 + 3 * 132 + 26, W - 40, 15, mine ? C.green : C.dim, 600, 'center');
    txt(x, 'Talk to each other. That is the whole trick.', W / 2, H - 30, W - 40, 13, C.dim, 500, 'center');
  }

  // ---------------------------------------------------------------- frame and input
  function resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1), cw = window.innerWidth, ch = window.innerHeight;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    scale = (cw / 400) * dpr; W = 400; H = (ch / cw) * 400;
  }
  const view = () => (!room || room.phase === 'lobby' || !cfg || !cfg.role ? 'lobby' : cfg.role === 'thief' ? 'thief' : 'pad');
  function frame(now) {
    if (!running) return;
    const t = now / 1000;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const v = view();
    if (v === 'lobby') drawLobby(ctx, t);
    else if (v === 'thief') { drawThief(ctx, t); sendMove(false); }
    else pad.draw(ctx, W, H, t);
    requestAnimationFrame(frame);
  }
  const toDesign = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  function down(e) {
    e.preventDefault(); keepAwake();
    const [px, py] = toDesign(e), v = view();
    if (v === 'lobby') { for (const r of lRegions) if (inside([r.X, r.Y, r.W, r.H], px, py)) r.fn(); return; }
    if (v === 'pad') { pad.tap(px, py); return; }
    for (const r of tRegions) if (inside([r.X, r.Y, r.W, r.H], px, py)) { r.fn(); return; }
    if (stick.id == null && inside(stick.area, px, py)) { stick.id = e.pointerId; stick.ox = px; stick.oy = py; stick.x = stick.y = 0; sendMove(true); }
    else if (turn.id == null && inside(turn.area, px, py)) { turn.id = e.pointerId; turn.ox = px; turn.x = 0; }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
  }
  function move(e) {
    if (view() !== 'thief') return;
    const [px, py] = toDesign(e);
    if (e.pointerId === stick.id) { let dx = (px - stick.ox) / 62, dy = (py - stick.oy) / 62; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } stick.x = dx; stick.y = dy; }
    if (e.pointerId === turn.id) turn.x = Math.max(-1, Math.min(1, (px - turn.ox) / 60));
  }
  function up(e) {
    if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; sendMove(true); }
    if (e.pointerId === turn.id) { turn.id = null; turn.x = 0; sendMove(true); }
  }

  window.igViews = window.igViews || {};
  window.igViews.backdoor = {
    show(state, player, sendData) {
      sendFn = sendData; me = player; room = state;
      if (!canvas) {
        canvas = document.createElement('canvas'); canvas.id = 'bd-canvas'; document.body.append(canvas);
        ctx = canvas.getContext('2d');
        canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
        window.addEventListener('resize', resize);
      }
      canvas.hidden = false; resize();
      if (!running) { running = true; requestAnimationFrame(frame); }
      if (!cfg) send({ a: 'hello' });
    },
    data(d) {
      if (!d || typeof d !== 'object') return;
      if (d.t === 'c') { cfg = d; pad.config(d); }
      else if (d.t === 's') { snap = d; pad.state(d); }
      else if (d.t === 'r') pad.result(d);
      else if (d.t === 'say') pad.say(d.text, d.col);
      else if (d.t === 'buzz') haptic(d.p || 200);
    },
    hide() { running = false; if (canvas) canvas.hidden = true; },
  };
  void me; void FONT;
})();
