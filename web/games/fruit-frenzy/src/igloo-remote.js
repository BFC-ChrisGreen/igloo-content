// Igloo Remote connector: links this game to the Surface through the Igloo Remote program
// running on the same PC. It gives the Surface a trackpad for the wall, and (when the game
// supplies state()) a facilitator screen with the timer, controls, hints and answers.
// Games that supply move() also get a movement pad: {cmd:'move', x, y} (-1..1, y = forward)
// while a thumb is on the stick, and {cmd:'turn', d} (-1, 0 or 1) for the turn buttons.
//   ?remote=0      turn it off
//   ?remote=8801   use a different port (default 8800)
// The desktop versions only connect when ?remote is given.
// This game's canvas is already in screen space, with ordinary DOM controls.
const DESKTOP = /-desktop\.html$/.test(location.pathname) || new URLSearchParams(location.search).get('mode') === 'desktop';
import { fromLauncher, goHome } from './allgames.js';

export function connectRemote(E, A) {
  const q = new URLSearchParams(location.search);
  const rp = q.get('remote');
  if (rp === '0' || (DESKTOP && !rp)) return { banner: () => {}, send: () => {}, say: () => {}, about: () => {}, linked: () => false };
  const port = /^\d+$/.test(rp || '') ? rp : '8800';
  const banner = makeBanner(E);
  let ws = null, open = false, tries = 0;

  const pad = makeTrackpad();

  function about() { say({ type: 'about', id: A.id, title: A.title, ...(A.aboutExtra ? A.aboutExtra() : {}), caps: { trackpad: true, facilitator: !!A.state, move: !!A.move } }); }
  function say(o) { try { if (open && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) { /* ignore */ } }
  function connect() {
    try { ws = new WebSocket(`ws://127.0.0.1:${port}/ws?role=game`); } catch (e) { retry(); return; }
    ws.onopen = () => { open = true; tries = 0; about(); sendState(); };
    ws.onclose = () => { open = false; retry(); };
    ws.onerror = () => {};
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === 'iceclose') { A.onIce && A.onIce(m); return; } // answer to {type:'closeice'} (launcher)
      if (m.type !== 'cmd') return;
      try {
        if (m.cmd === 'about') about();
        else if (pad.handle(m)) { /* trackpad */ }
        else if ((m.cmd === 'move' || m.cmd === 'turn') && A.move) A.move(m);
        else if (m.cmd === 'say') { banner(String(m.text || '').slice(0, 220)); A.chime && A.chime(); }
        else if (m.cmd === 'action' && m.id === '__home') goHome();
        else if (A.cmd && !/^dm/.test(m.cmd)) A.cmd(m);
      } catch (e) { console.warn('remote command failed', e); }
      if (m.cmd !== 'pointer' && m.cmd !== 'dmping' && m.cmd !== 'move' && m.cmd !== 'turn') setTimeout(sendState, 60);
    };
  }
  function retry() { setTimeout(connect, Math.min(15000, 2000 + tries++ * 1500)); }
  function sendState() {
    if (!A.state) return;
    let s;
    try { s = A.state(); } catch (e) { s = { phase: 'error', note: String(e) }; }
    // opened from the launcher: the Surface can go back to the list of games
    if (fromLauncher && s && s.phase !== 'error') s = { ...s, actions: [...(s.actions || []), { id: '__home', label: '\u25C0 All games', confirm: true }] };
    say({ type: 'state', id: A.id, title: A.title, ...s });
  }
  setInterval(sendState, 1000);
  setInterval(() => { if (open) about(); }, 10000);
  connect();
  return { banner, send: sendState, say, about, linked: () => open && ws && ws.readyState === 1 };
}

// Trackpad: a pointer moved from the Surface, sent to the page as ordinary pointer events.
export function makeTrackpad() {
  // Moves are coalesced: only the latest position is sent to the game, once per frame,
  // so a slow frame never builds up a queue of old moves (that was the lag).
  let px = innerWidth / 2, py = innerHeight / 2, dirty = false;
  const cursor = document.createElement('div');
  cursor.hidden = true;
  cursor.setAttribute('aria-hidden', 'true');
  cursor.style.cssText = 'position:fixed;z-index:1001;pointer-events:none;transform:translate(-50%,-50%);width:1.15rem;height:1.15rem;border:2px solid black;box-shadow:0 0 0 1px white;border-radius:50%';
  if (new URLSearchParams(location.search).get('cursor') !== '0') document.body.append(cursor);
  document.addEventListener('pointermove', e => { if (e.isTrusted) cursor.hidden = true; });
  const emit = (type) => {
    const o = { clientX: px, clientY: py, bubbles: true, cancelable: true, pointerId: 77, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointermove' || type === 'pointerup' ? 0 : 1 };
    // Surface events must reach the actual button. A synthetic pointerdown
    // won't generate a click, and steering already fires on pointerdown.
    const target = document.elementFromPoint(px, py)?.closest('button');
    if (type === 'pointermove') {
      cursor.hidden = false;
      cursor.style.left = px + 'px';
      cursor.style.top = py + 'px';
      cursor.style.background = target && !target.disabled ? '#c4ff39' : 'white';
    }
    if (!target || target.disabled) return;
    if (type === 'click') {
      if (!target.closest('#controls')) target.click();
    } else target.dispatchEvent(new PointerEvent(type, o));
  };
  const flush = () => { if (dirty) { dirty = false; emit('pointermove'); } };
  (function loop() { flush(); requestAnimationFrame(loop); })();
  return {
    handle(m) {
      const W = innerWidth, H = innerHeight;
      if (m.cmd === 'pointerto') { px = W * (+m.fx || 0.5); py = H * (+m.fy || 0.5); dirty = true; return true; }
      if (m.cmd === 'pointer') { px = (((px + (+m.dx || 0) * W) % W) + W) % W; py = Math.min(H * 0.9, Math.max(H * 0.1, py + (+m.dy || 0) * H)); dirty = true; return true; }
      if (m.cmd === 'tap') { dirty = false; emit('pointermove'); emit('pointerdown'); emit('pointerup'); emit('click'); return true; }
      return false;
    },
  };
}

// Repeat the facilitator's message round the projected strip in Igloo mode.
function makeBanner() {
  const strip = document.createElement('div');
  const count = document.documentElement.classList.contains('igloo') ? 4 : 1;
  strip.style.cssText = 'position:fixed;inset:40% 0 auto;display:flex;justify-content:space-around;pointer-events:none;z-index:1000';
  if (count === 1) strip.style.top = '12%';
  strip.hidden = true;
  for (let i = 0; i < count; i++) {
    const panel = document.createElement('div');
    panel.style.cssText = 'max-width:' + (count === 4 ? '22vw' : '85vw') + ';border:2px solid #c4ff39;padding:.8rem 1.2rem;background:#070a10f5;color:white;border-radius:.6rem;font:bold 1.4rem/1.2 Arial;text-align:center;overflow-wrap:anywhere';
    strip.append(panel);
  }
  document.body.append(strip);
  let timeout;
  return text => {
    clearTimeout(timeout);
    strip.hidden = !text;
    for (const panel of strip.children) panel.textContent = text;
    timeout = setTimeout(() => { strip.hidden = true; }, Math.min(22000, 7000 + text.split(/\s+/).length * 450));
  };
}
