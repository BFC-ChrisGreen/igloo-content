// Igloo games launcher: one WebView in Igloo Core Engine for every web game.
// A ring of game tiles at eye level; click one and the same WebView loads that game, carrying the
// Igloo settings in the address (mode, cube, bloom, yaw, remote...). Games opened from here get an
// "All games" button in their facilitator menu that comes back to this page.
// The game list and icons come from web/games.json and web/icons/out/, baked in at build time.
import * as THREE from 'three';
import { PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI } from './ui.js';
import { connectRemote } from './igloo-remote.js';
import { canvasTex, redraw, rr, T, fitT, wrap, UI } from './util.js';
import { onLogo, drawLogo } from './logo.js';
import { goGame } from './allgames.js';

const GAMES = window.GAMES || [];
const E = createEngine({ bloom: 0.55, bloomRadius: 0.5, bloomThreshold: 1.0 });
const ui = createUI(E.rig);
setupDesktop(E, ui, { meshes: () => [] });
const W = E.world;

// ---------------------------------------------------------------- the room: a dark dome with a lit floor ring
const R_WALL = 5.5, F = -1.6;
{
  const wallT = canvasTex(2048, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#04070d'); g.addColorStop(0.55, '#0a1424'); g.addColorStop(1, '#060a12');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 64; i++) { const X = (i / 64) * w; x.fillStyle = `rgba(90,150,220,${0.03 + (i % 4 === 0 ? 0.03 : 0)})`; x.fillRect(X, 0, 2, h); }
  });
  wallT.wrapS = THREE.RepeatWrapping;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R_WALL, R_WALL, 8, 96, 1, true), new THREE.MeshBasicMaterial({ map: wallT, side: THREE.BackSide }));
  wall.position.y = 1.2; W.add(wall);
  const floorT = canvasTex(1024, 1024, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#0d1a2c'); g.addColorStop(0.55, '#07101c'); g.addColorStop(0.62, '#1d4f7a'); g.addColorStop(0.64, '#0a1626'); g.addColorStop(1, '#03060b');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R_WALL, 96), new THREE.MeshBasicMaterial({ map: floorT }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = F; W.add(floor);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R_WALL, 64), new THREE.MeshBasicMaterial({ color: 0x03050a }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = 5.2; W.add(ceil);
  // a soft glowing ring just under the tiles
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.7, 1.2).multiplyScalar(1.4) }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -1.02; W.add(ring);
}

// ---------------------------------------------------------------- headings: front and behind, with the B&FC logo top left
// the Igloo Games logo, drawn into the headings once it has loaded
const iglooLogo = new Image();
const headingRedraws = [];
iglooLogo.onload = () => headingRedraws.forEach((f) => f());
if (window.IGLOO_LOGO) iglooLogo.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.IGLOO_LOGO);
function heading(az, withLogo) {
  const t = canvasTex(2400, 400);
  const draw = () => redraw(t, (x, w, h) => {
    if (withLogo) drawLogo(x, 20, 40, 230);
    if (iglooLogo.complete && iglooLogo.naturalWidth) { const lh = 280, lw = lh * iglooLogo.naturalWidth / iglooLogo.naturalHeight; x.drawImage(iglooLogo, w / 2 - lw / 2, 4, lw, lh); }
    else T(x, 'IGLOO GAMES', w / 2, 120, 130, '#eaf4ff', 800, 'center');
    fitT(x, 'Click a game to start it  ·  to come back, use "All games" in its facilitator menu', w / 2 + 60, 350, 1800, 46, '#a8c8e8', 600, 'center');
  });
  draw(); onLogo(draw); headingRedraws.push(draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 4.0 * 400 / 2400), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  const a = THREE.MathUtils.degToRad(az), r = 3.6;
  m.position.set(Math.sin(a) * r, 1.12, -Math.cos(a) * r); m.lookAt(0, 1.12, 0); W.add(m);
}
heading(0, true); heading(180, false);

// ---------------------------------------------------------------- the ring of game tiles
const TW = 1.24, TH = 1.62, R_TILE = 3.2, TY = -0.15, CWT = 620, CHT = 810;
const tiles = [], hit = [];
const step = 360 / Math.max(1, GAMES.length);
GAMES.forEach((g, i) => {
  const tex = canvasTex(CWT, CHT);
  const icon = new Image();
  const tile = { g, tex, icon, hover: 0, k: 0, starting: false };
  const draw = () => redraw(tex, (x, w, h) => {
    rr(x, 0, 0, w, h, 26, '#0d1724');
    if (icon.complete && icon.naturalWidth) x.drawImage(icon, 80, 22, w - 160, w - 160);
    else rr(x, 80, 22, w - 160, w - 160, 20, '#16263a');
    // the blurb: as big as it can be while fitting three lines
    let size = 34, lines = [];
    for (; size >= 22; size -= 1) {
      x.font = `500 ${size}px ${UI}`; lines = []; let line = '';
      for (const wd of g.about.split(/\s+/)) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > w - 50 && line) { lines.push(line); line = wd; } else line = t; }
      if (line) lines.push(line);
      if (lines.length <= 3) break;
    }
    const lh = size * 1.18, top = w - 116;
    x.fillStyle = '#e2edf8'; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.slice(0, 3).forEach((l, i) => x.fillText(l, w / 2, top + lh / 2 + i * lh));
    fitT(x, g.length, w / 2, h - 108, w - 80, 30, '#9fc6ec', 700, 'center');
    const hv = tile.hover > 0.5 || tile.starting;
    rr(x, 50, h - 78, w - 100, 62, 31, tile.starting ? '#2f8a4f' : hv ? '#2f74b5' : '#1b3550');
    T(x, tile.starting ? 'Starting…' : 'Click to play', w / 2, h - 46, 32, '#ffffff', 800, 'center');
    rr(x, 2, 2, w - 4, h - 4, 25, null, hv ? '#9fd0ff' : '#24405e', hv ? 6 : 3);
  });
  icon.onload = draw;
  icon.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(g.svg || '<svg xmlns="http://www.w3.org/2000/svg"/>');
  draw();
  const grp = new THREE.Group();
  const a = THREE.MathUtils.degToRad(i * step);
  grp.position.set(Math.sin(a) * R_TILE, TY, -Math.cos(a) * R_TILE); grp.lookAt(0, TY, 0); W.add(grp);
  const card = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: new THREE.Color(0.93, 0.93, 0.93) }));
  grp.add(card);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(TW + 0.08, TH + 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.8, 1.6), transparent: true, opacity: 0, depthWrite: false }));
  glow.position.z = -0.01; grp.add(glow);
  const hb = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), new THREE.MeshBasicMaterial({ visible: false }));
  hb.userData.id = g.id; grp.add(hb); hit.push(hb);
  Object.assign(tile, { grp, glow, draw, az: i * step });
  tiles.push(tile);
});
const byId = Object.fromEntries(tiles.map((t) => [t.g.id, t]));

// ---------------------------------------------------------------- picking
const ray = new THREE.Raycaster(), O = new THREE.Vector3();
const pick = (dir) => { if (!dir) return null; ray.set(O, dir.clone().normalize()); const h = ray.intersectObjects(hit, false)[0]; return h ? h.object.userData.id : null; };
let hoverId = null, leaving = false;
let actx = null;
function blip(f1, f2) { // a small click sound (there's no audio on this page otherwise)
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + 0.18);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.35);
  } catch (e) { /* no audio */ }
}
function launch(id) {
  const t = byId[id]; if (!t || leaving) return;
  leaving = true; t.starting = true; t.draw(); blip(660, 1320);
  setTimeout(() => goGame(id), 450);
}
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy), id = leaving ? null : pick(dir);
  if (id !== hoverId) { hoverId = id; if (id) blip(1200, 1250); }
  ui.pointer(dir, id ? byId[id].g.title : null);
}
let downAt = null;
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) { const id = pick(E.pointerDir(e.clientX, e.clientY)); if (id) launch(id); }
  downAt = null;
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.key === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); }
  if (e.key === 'F2' && !DESKTOP) { const q = new URLSearchParams(location.search); q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); e.preventDefault(); }
});

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const t of tiles) {
    const on = t.g.id === hoverId || t.starting ? 1 : 0, was = t.hover > 0.5;
    t.hover += (on - t.hover) * Math.min(1, dt * 10);
    if ((t.hover > 0.5) !== was) t.draw();
    const s = 1 + 0.05 * t.hover; t.grp.scale.set(s, s, s);
    t.glow.material.opacity = 0.75 * t.hover;
  }
  ui.update(dt);
  if (PREVIEW || DESKTOP) hud.textContent = `${DESKTOP ? '' : 'Preview · '}${GAMES.length} games · drag to look, click a game to start it · F1 help`;
  else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- Igloo Remote: the Surface can start a game too
connectRemote(E, { id: 'launcher', title: 'Igloo games', chime: () => blip(880, 990),
  state() { return { phase: 'intro', note: 'Pick a game', actions: GAMES.map((g) => ({ id: g.id, label: g.title })) }; },
  cmd(m) { if (m.cmd === 'action' && byId[m.id]) launch(m.id); },
});

// test hooks
window.__ln = {
  E, GAMES, tiles,
  clientOf(id) { const t = byId[id]; return E.dirToClient(new THREE.Vector3().setFromMatrixPosition(t.grp.matrixWorld)); },
  launch,
};
