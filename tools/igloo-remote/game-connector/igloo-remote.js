// Igloo Remote connector: links this game to the Surface through the Igloo Remote program
// running on the same PC. It gives the Surface a trackpad for the wall, and (when the game
// supplies state()) a facilitator screen with the timer, controls, hints and answers.
// Games that supply move() also get a movement pad: {cmd:'move', x, y} (-1..1, y = forward)
// while a thumb is on the stick, and {cmd:'turn', d} (-1, 0 or 1) for the turn buttons.
//   ?remote=0      turn it off
//   ?remote=8801   use a different port (default 8800)
// The desktop versions only connect when ?remote is given.
import * as THREE from 'three';
import { DESKTOP } from './engine.js';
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
  const emit = (type) => {
    const o = { clientX: px, clientY: py, bubbles: true, cancelable: true, pointerId: 77, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointermove' || type === 'pointerup' ? 0 : 1 };
    window.dispatchEvent(new PointerEvent(type, o));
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

// A message on the wall, repeated four times round the circle so everyone sees it.
function makeBanner(E) {
  const W = 2048, H = 340;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
  const group = new THREE.Group(); group.visible = false;
  const geo = new THREE.PlaneGeometry(3.6, 3.6 * H / W);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2, m = new THREE.Mesh(geo, mat);
    m.position.set(Math.sin(a) * 3.1, 0.78, -Math.cos(a) * 3.1);
    m.lookAt(0, 0.78, 0); m.renderOrder = 999; group.add(m);
  }
  E.rig.add(group);
  let until = 0, start = 0;
  function draw(text) {
    x.clearRect(0, 0, W, H);
    x.fillStyle = 'rgba(14,20,32,0.94)'; x.strokeStyle = '#f0b840'; x.lineWidth = 8;
    x.beginPath(); x.roundRect(8, 8, W - 16, H - 16, 34); x.fill(); x.stroke();
    x.fillStyle = '#f0b840'; x.font = '600 40px "Segoe UI", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('MESSAGE FROM YOUR FACILITATOR', W / 2, 62);
    let size = 84, lines = [];
    for (; size >= 36; size -= 4) {
      x.font = `700 ${size}px "Segoe UI", Arial, sans-serif`;
      lines = []; let line = '';
      for (const w of text.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > W - 140 && line) { lines.push(line); line = w; } else line = t; }
      if (line) lines.push(line);
      if (lines.length * size * 1.12 <= H - 130 && lines.every((l) => x.measureText(l).width <= W - 140)) break;
    }
    const lh = size * 1.12, y0 = 110 + (H - 130 - lines.length * lh) / 2 + lh / 2;
    x.fillStyle = '#ffffff';
    lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh));
    tex.needsUpdate = true;
  }
  (function tick() {
    const now = performance.now();
    if (group.visible) {
      mat.opacity = Math.min(1, (now - start) / 400, Math.max(0, (until - now) / 600)); if (now > until) group.visible = false;
      if (globalThis.__iglooKick) globalThis.__iglooKick(); // pages that only render on change (the launcher)
    }
    requestAnimationFrame(tick);
  })();
  return (text) => {
    if (!text) { until = 0; return; }
    draw(text); start = performance.now();
    until = start + Math.min(22000, 7000 + text.split(/\s+/).length * 450);
    group.visible = true;
  };
}
