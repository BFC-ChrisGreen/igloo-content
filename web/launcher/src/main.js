// Igloo games launcher: one WebView in Igloo Core Engine for every web game.
// Two staggered rings of game tiles at eye level; click one and the same WebView loads that game, carrying the
// Igloo settings in the address (mode, cube, bloom, yaw, remote...). Games opened from here get an
// "All games" button in their facilitator menu that comes back to this page.
// The game list and icons come from web/games.json and web/icons/out/, baked in at build time.
import * as THREE from 'three';
import { PREVIEW, DESKTOP, ALPHA, createEngine } from './engine.js';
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
const roomMats = []; // faded up from black by the opening animation
{
  const wallT = canvasTex(2048, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#04070d'); g.addColorStop(0.55, '#0a1424'); g.addColorStop(1, '#060a12');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 64; i++) { const X = (i / 64) * w; x.fillStyle = `rgba(90,150,220,${0.03 + (i % 4 === 0 ? 0.03 : 0)})`; x.fillRect(X, 0, 2, h); }
  });
  wallT.wrapS = THREE.RepeatWrapping;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R_WALL, R_WALL, 8, 96, 1, true), new THREE.MeshBasicMaterial({ map: wallT, side: THREE.BackSide }));
  wall.position.y = 1.2; W.add(wall); roomMats.push(wall.material);
  const floorT = canvasTex(1024, 1024, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#0d1a2c'); g.addColorStop(0.55, '#07101c'); g.addColorStop(0.62, '#1d4f7a'); g.addColorStop(0.64, '#0a1626'); g.addColorStop(1, '#03060b');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  // a ring with many rings of faces, not a circle fan: the long fan triangles made the floor hide the
  // bottom row of tiles in software rendering
  const floorG = new THREE.RingGeometry(0, R_WALL, 96, 24);
  const floor = new THREE.Mesh(floorG, new THREE.MeshBasicMaterial({ map: floorT }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = F; W.add(floor); roomMats.push(floor.material);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R_WALL, 64), new THREE.MeshBasicMaterial({ color: 0x03050a }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = 5.2; W.add(ceil); roomMats.push(ceil.material);
  // a soft glowing ring just under the tiles
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.7, 1.2).multiplyScalar(1.4) }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -1.2; W.add(ring);
  roomMats.push(ring.material);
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
  return m;
}
const headings = [heading(0, true), heading(180, false)];

// ---------------------------------------------------------------- two staggered rings of game tiles
// Compact tiles (the icon, which carries the game's name, and how long it takes) in two rings, the
// lower ring offset by half a step, so about 45 games fit within the clickable band (about +11° to
// -20° from eye level). Pointing at a tile grows it into a detail card with the blurb and "Click to
// play": top-row cards grow downwards and bottom-row cards upwards, so they stay in the band.
const TW = 0.72, TH = 0.84, R_TILE = 3.2, CWT = 600, CHT = 700, GROW = 1.55;
const ROW_Y = [0.22, -0.70]; // centres: top row 0.64 to -0.20, bottom row -0.28 to -1.12 (about -19°)
const tiles = [], hit = [];
const perRow = Math.max(1, Math.ceil(GAMES.length / 2)), step = 360 / perRow;
function tileLines(x, text, maxW, maxH, maxLines, big, small) {
  // the blurb: as big as it can be while fitting maxLines lines and maxH pixels
  let size = big, lines = [];
  for (; size >= small; size -= 1) {
    x.font = `500 ${size}px ${UI}`; lines = []; let line = '';
    for (const wd of text.split(/\s+/)) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > maxW && line) { lines.push(line); line = wd; } else line = t; }
    if (line) lines.push(line);
    if (lines.length <= maxLines && lines.length * size * 1.18 <= maxH) break;
  }
  return { size, lines: lines.slice(0, maxLines) };
}
// a soft rounded halo behind the card that the pointer is on
const glowT = canvasTex(256, 290, (x, w, h) => { x.filter = 'blur(9px)'; rr(x, 14, 14, w - 28, h - 28, 22, '#ffffff'); });
GAMES.forEach((g, i) => {
  const row = i % 2, col = Math.floor(i / 2);
  const az = ((col + row * 0.5) * step) % 360, ty = ROW_Y[row];
  const tex = canvasTex(CWT, CHT);
  const icon = new Image();
  const tile = { g, tex, icon, hover: 0, k: 0, starting: false, row, ty, detail: false };
  const draw = () => redraw(tex, (x, w, h) => {
    const hv = tile.detail || tile.starting;
    rr(x, 0, 0, w, h, 26, hv ? '#0f1b2b' : '#0d1724');
    if (!hv) {
      // compact: the icon (it has the game's name on it) and the length underneath
      const s = w - 36;
      if (icon.complete && icon.naturalWidth) x.drawImage(icon, 18, 18, s, s); else rr(x, 18, 18, s, s, 20, '#16263a');
      fitT(x, g.length, w / 2, h - 60, w - 50, 40, '#9fc6ec', 700, 'center');
    } else {
      // detail card: a smaller icon, the blurb, the length and the button
      const s = 300;
      if (icon.complete && icon.naturalWidth) x.drawImage(icon, w / 2 - s / 2, 16, s, s); else rr(x, w / 2 - s / 2, 16, s, s, 20, '#16263a');
      const { size, lines } = tileLines(x, g.about, w - 44, h - 160 - 336, 5, 40, 20), lh = size * 1.18, top = 336;
      x.fillStyle = '#e2edf8'; x.textAlign = 'center'; x.textBaseline = 'middle';
      lines.forEach((l, k) => x.fillText(l, w / 2, top + lh / 2 + k * lh));
      fitT(x, g.length, w / 2, h - 118, w - 60, 30, '#9fc6ec', 700, 'center');
      rr(x, 40, h - 86, w - 80, 66, 33, tile.starting ? '#2f8a4f' : '#2f74b5');
      T(x, tile.starting ? 'Starting…' : 'Click to play', w / 2, h - 52, 34, '#ffffff', 800, 'center');
    }
    rr(x, 2, 2, w - 4, h - 4, 25, null, hv ? '#9fd0ff' : '#24405e', hv ? 6 : 3);
  });
  icon.onload = draw;
  icon.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(g.svg || '<svg xmlns="http://www.w3.org/2000/svg"/>');
  draw();
  const grp = new THREE.Group();
  const a = THREE.MathUtils.degToRad(az);
  grp.position.set(Math.sin(a) * R_TILE, ty, -Math.cos(a) * R_TILE); grp.lookAt(0, ty, 0); W.add(grp);
  const card = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: new THREE.Color(0.93, 0.93, 0.93) }));
  grp.add(card);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(TW + 0.12, TH + 0.12), new THREE.MeshBasicMaterial({ map: glowT, color: new THREE.Color(0.4, 0.8, 1.6), transparent: true, opacity: 0, depthWrite: false }));
  glow.position.z = -0.01; grp.add(glow);
  const hb = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), new THREE.MeshBasicMaterial({ visible: false }));
  hb.userData.id = g.id; grp.add(hb); hit.push(hb);
  Object.assign(tile, { grp, card, glow, draw, az, dir: new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)) });
  tiles.push(tile);
});
const byId = Object.fromEntries(tiles.map((t) => [t.g.id, t]));

// ---------------------------------------------------------------- the opening animation
// A line of light draws itself round the room from the front, sparks rise, the logo grows in, the
// tiles drop into place spreading out from the front, and the room fades up from black (or, with
// ?alpha=1, from see-through). Any click skips it. ?intro=0 turns it off; coming back from a game
// plays a quick version; ?intro=1 always plays the full one.
let actx = null; // shared Web Audio context (the opening and the click sounds)
const INTRO_Q = new URLSearchParams(location.search).get('intro');
let seen = false; try { seen = sessionStorage.getItem('igloo-intro') === '1'; sessionStorage.setItem('igloo-intro', '1'); } catch (e) { /* no storage */ }
const FULL = 1.3; // the full opening plays 1.3x its timeline: about 4.8 s
const INTRO_SPEED = INTRO_Q === '0' ? Infinity : INTRO_Q === '1' ? FULL : seen ? 6 : FULL;
const INTRO_LEN = 6.2;
const intro = { t: 0, done: INTRO_SPEED === Infinity };
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const span = (t, a, b) => ease((t - a) / (b - a));
// the line of light: two arcs from the front, drawn round to the back with setDrawRange
const ARC_SEG = 180, ARC_R = 3.55, arcY = 0.7; // round the room just under the logo and its hint text
const arcGeo = new THREE.CylinderGeometry(ARC_R, ARC_R, 0.016, ARC_SEG, 1, true, Math.PI, Math.PI);
const arcMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.95, 1.8).multiplyScalar(1.6), side: THREE.DoubleSide, transparent: true });
const arcs = [1, -1].map((sx) => { const m = new THREE.Mesh(arcGeo, arcMat); m.scale.x = sx; m.position.y = arcY; W.add(m); return m; });
const heads = [1, -1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.6, 3.2) })); W.add(m); return m; });
// sparks: one draw call of points that rise and fade
const SPARKS = 220;
const sparkPos = new Float32Array(SPARKS * 3), sparkSeed = new Float32Array(SPARKS * 2);
for (let i = 0; i < SPARKS; i++) { sparkSeed[i * 2] = Math.random() * Math.PI * 2; sparkSeed[i * 2 + 1] = Math.random(); }
const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const dotT = canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
const sparkMat = new THREE.PointsMaterial({ map: dotT, color: new THREE.Color(0.6, 0.95, 1.6), size: 0.03, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; W.add(sparks);
// a soft flash behind each logo
const flashT = canvasTex(256, 256, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(160,220,255,1)'); g.addColorStop(1, 'rgba(160,220,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
const flashes = headings.map((hm) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.6), new THREE.MeshBasicMaterial({ map: flashT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(0.9, 0.9, 0.9), opacity: 0 })); f.position.copy(hm.position).multiplyScalar(1.03); f.quaternion.copy(hm.quaternion); W.add(f); return f; });
// tiles drop in, spreading out from the front both ways
const tileDelay = (t) => { const a = ((t.az % 360) + 360) % 360; return Math.min(a, 360 - a) / 180; };
tiles.forEach((t) => { t.card.material.transparent = true; });
headings.forEach((h) => { h.material.opacity = 0; });
// sounds: a rising chord and soft notes as the tiles land (quiet, and only if the browser allows)
function tone(f, at, dur, vol, type = 'sine') {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t0 = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  } catch (e) { /* no audio */ }
}
function introSound() {
  if (INTRO_SPEED !== FULL) return;
  const k = 1 / FULL; // keep the sounds on the faster timeline
  [220, 330, 440, 554, 659].forEach((f, i) => tone(f, (0.5 + i * 0.22) * k, (3.2 - i * 0.2) * k, 0.06, 'triangle'));
  [523, 659, 784, 1047].forEach((f, i) => tone(f, (2.0 + i * 0.09) * k, 1.4, 0.08));
  [...tiles].sort((a, b) => tileDelay(a) - tileDelay(b)).forEach((t, i) => tone(880 + i * 40, (2.8 + tileDelay(t) * 1.9) * k, 0.45, 0.05));
}
function introApply(t) {
  // order: the room darkens first, then the line of light, then the logo and text, then the tiles
  // line of light: 0.7 - 2.2 s
  const k = span(t, 0.7, 2.2), n = Math.round(ARC_SEG * k) * 6;
  arcs.forEach((a) => { a.geometry.setDrawRange(0, n); });
  const ha = Math.PI * k;
  heads.forEach((h, i) => { const s = i ? -1 : 1; h.position.set(s * Math.sin(ha) * ARC_R, arcY, -Math.cos(ha) * ARC_R); h.visible = k > 0 && k < 1; });
  arcMat.opacity = 1 - span(t, 4.4, 6.0);
  // sparks: 1.2 - 4.8 s
  const sp = span(t, 1.2, 1.8) * (1 - span(t, 3.8, 5.0));
  sparkMat.opacity = sp; sparks.visible = sp > 0.01;
  for (let i = 0; i < SPARKS; i++) {
    const a = sparkSeed[i * 2], r = sparkSeed[i * 2 + 1], life = ((t * 0.35 + r) % 1);
    const rad = R_TILE + 0.15 + r * 0.9;
    sparkPos[i * 3] = Math.sin(a) * rad; sparkPos[i * 3 + 1] = F + 0.3 + life * 4.2; sparkPos[i * 3 + 2] = -Math.cos(a) * rad;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  // logo and its text: 1.9 - 2.9 s, with a flash (only once the room is dark)
  const lg = span(t, 1.9, 2.9);
  headings.forEach((h) => { h.material.opacity = lg; h.scale.setScalar(0.8 + 0.2 * lg); });
  const fl = span(t, 1.9, 2.4) * (1 - span(t, 2.4, 3.4));
  flashes.forEach((f) => { f.material.opacity = fl; f.visible = fl > 0.01; });
  // tiles: 2.4 - 4.8 s
  for (const tl of tiles) {
    const d = 2.7 + tileDelay(tl) * 1.9, p = span(t, d, d + 0.7);
    tl.card.material.opacity = p;
    tl.introY = (1 - p) * 1.8; tl.dirty = true;
    tl.grp.visible = p > 0.001;
  }
  // room: 0 - 1.2 s, before anything else appears
  const rm = span(t, 0, 1.2);
  introRoom(rm);
  if (ALPHA) E.setSolid(rm);
}
// remember each room material's own colour so the fade multiplies it, not replaces it
roomMats.forEach((m) => { m.userData.base = m.color.clone(); });
function introRoom(rm) { roomMats.forEach((m) => m.color.copy(m.userData.base).multiplyScalar(rm)); }
function finishIntro() {
  if (intro.done) return;
  intro.done = true; intro.t = INTRO_LEN;
  introApply(INTRO_LEN);
  heads.forEach((h) => { h.visible = false; }); sparks.visible = false; arcs.forEach((a) => { a.visible = false; }); flashes.forEach((f) => { f.visible = false; });
  for (const tl of tiles) { tl.introY = 0; tl.dirty = true; tl.grp.visible = true; tl.card.material.opacity = 1; }
}
if (intro.done) { intro.done = false; finishIntro(); } else { introApply(0); introSound(); }

// ---------------------------------------------------------------- Standby: power the games off and on again
// The Standby button by the logo (click twice), or "Standby" on the Surface, fades the room to dark
// (see-through with ?alpha=1). The page stays open and linked to Igloo Remote, so the Surface shows
// a power button that wakes it with the opening animation. ?standby=1 starts in standby.
// (Igloo Core Engine's API isn't licensed here, so this replaces opening and closing ICE sessions.)
const closeT = canvasTex(640, 200);
const closeBtn = { armed: 0, hover: 0 };
function drawClose() {
  redraw(closeT, (x, w, h) => {
    const armed = performance.now() < closeBtn.armed, hv = closeBtn.hover > 0.5;
    rr(x, 6, 6, w - 12, h - 12, (h - 12) / 2, armed ? '#7a2420' : hv ? '#24466e' : '#132338', armed ? '#ff8a80' : hv ? '#9fd0ff' : '#3a5a80', 5);
    x.strokeStyle = armed ? '#ffd0cc' : '#cfe8ff'; x.lineWidth = 12; x.lineCap = 'round';
    x.beginPath(); x.arc(100, h / 2, 40, -Math.PI / 2 + 0.75, Math.PI * 1.5 - 0.75); x.stroke();
    x.beginPath(); x.moveTo(100, h / 2 - 52); x.lineTo(100, h / 2 - 6); x.stroke();
    fitT(x, armed ? 'Click again for standby' : 'Standby', 175, h / 2 + 3, w - 210, 64, '#ffffff', 800, 'left');
  });
}
drawClose();
const closeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.194), new THREE.MeshBasicMaterial({ map: closeT, transparent: true, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
{ const a = THREE.MathUtils.degToRad(27), r = 3.5; closeMesh.position.set(Math.sin(a) * r, 0.98, -Math.cos(a) * r); closeMesh.lookAt(0, 0.98, 0); }
closeMesh.renderOrder = 5; closeMesh.visible = false; closeMesh.userData.id = '__close'; W.add(closeMesh);
let remote = null; // the Igloo Remote connection (below)
const sb = { on: false, k: 1 }; // k: 1 = room showing, 0 = dark
function closeClick() {
  if (sb.on) return;
  if (performance.now() < closeBtn.armed) { closeBtn.armed = 0; goStandby(); }
  else { closeBtn.armed = performance.now() + 3000; blip(880, 660); setTimeout(drawClose, 3050); }
  drawClose();
}
function goStandby() {
  if (sb.on) return;
  finishIntro(); sb.on = true; closeBtn.armed = 0; drawClose(); hoverId = null;
  blip(660, 220);
  remote && remote.about(); // the Surface switches to its power button
}
function wake() {
  if (!sb.on) return;
  sb.on = false; sb.k = 1; E.projMat.uniforms.fade.value = 1;
  // the opening again, from the top
  intro.done = false; intro.t = 0; introApply(0); introSound();
  remote && remote.about();
}

// ---------------------------------------------------------------- picking
const ray = new THREE.Raycaster(), O = new THREE.Vector3();
const pick = (dir) => { if (!dir) return null; ray.set(O, dir.clone().normalize()); const h = ray.intersectObjects(closeMesh.visible ? [...hit, closeMesh] : hit, false)[0]; return h ? h.object.userData.id : null; };
let hoverId = null, leaving = false;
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
  finishIntro();
  leaving = true; t.starting = true; t.draw(); blip(660, 1320);
  setTimeout(() => goGame(id), 450);
}
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy), id = leaving || !intro.done || sb.on ? null : pick(dir);
  if (id !== hoverId) { hoverId = id; if (id) blip(1200, 1250); }
  ui.pointer(sb.on ? null : dir, id === '__close' ? 'Standby (power the games off)' : null); // a game's card shows its name
}
let downAt = null;
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) {
    if (sb.on) { wake(); downAt = null; return; } // a click on the dark room powers it up again
    if (!intro.done) { finishIntro(); downAt = null; return; } // a click skips the opening
    const id = pick(E.pointerDir(e.clientX, e.clientY)); if (id === '__close') closeClick(); else if (id) launch(id);
  }
  downAt = null;
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.key === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); }
  if (e.key === 'F2' && !DESKTOP) { const q = new URLSearchParams(location.search); q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); e.preventDefault(); }
});

// ---------------------------------------------------------------- loop
// On the Igloo the page only renders when something changes: the opening, a card growing or
// shrinking, the pointer moving, a redrawn texture, standby fading, a banner from the Surface.
// A still menu otherwise re-rendered six 2048 cube faces, the 8K projection and the 8K bloom 60
// times a second for nothing. It still renders once a second as a safety net. ?ondemand=0 turns
// this off (render every frame, as before). Preview and desktop always render every frame. Frames
// in between copy the last picture to the screen (E.present), because the Igloo shows black for a
// frame the page doesn't draw.
const ON_DEMAND = !PREVIEW && !DESKTOP && new URLSearchParams(location.search).get('ondemand') !== '0';
let needFrames = 2, lastRender = 0, renders = 0;
globalThis.__iglooKick = () => { needFrames = Math.max(needFrames, 2); };
for (const ev of ['pointermove', 'pointerdown', 'pointerup', 'resize']) addEventListener(ev, globalThis.__iglooKick);
const settle = (v, to, k) => { v += (to - v) * k; return Math.abs(to - v) < 0.003 ? to : v; };
const hud = document.getElementById('hud');
let last = performance.now();
function frame(now) {
  let moving = !intro.done;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!intro.done) { intro.t += dt * INTRO_SPEED; if (intro.t >= INTRO_LEN) finishIntro(); else introApply(intro.t); }
  for (const t of tiles) {
    const on = t.g.id === hoverId || t.starting ? 1 : 0;
    if (t.hover === on && !t.dirty) continue; // settled: nothing to move
    t.dirty = false; moving = true;
    t.hover = settle(t.hover, on, Math.min(1, dt * 12));
    // grow into the detail card (anchored at the outer edge so it stays in the clickable band) and
    // come forward a little so it sits over its neighbours
    const det = t.hover > 0.5 || t.starting;
    if (det !== t.detail) { t.detail = det; t.draw(); }
    const s = 1 + (GROW - 1) * t.hover; t.grp.scale.set(s, s, s);
    const r = R_TILE - 0.18 * t.hover;
    t.grp.position.set(t.dir.x * r, t.ty + (t.row ? 1 : -1) * (s - 1) * TH / 2 + (t.introY || 0), t.dir.z * r);
    t.card.renderOrder = t.glow.renderOrder = t.hover > 0.01 ? 3 : 0;
    t.glow.material.opacity = 0.75 * t.hover;
  }
  // standby: fade the whole room down to dark (see-through with ?alpha=1), or back up
  if (sb.on || sb.k < 1) {
    const k0 = sb.k;
    sb.k += ((sb.on ? 0 : 1) - sb.k) * Math.min(1, dt * 3);
    if (!sb.on && sb.k > 0.995) sb.k = 1;
    if (sb.on && sb.k < 0.002) sb.k = 0;
    if (sb.k !== k0) moving = true;
    E.projMat.uniforms.fade.value = sb.k;
    if (ALPHA) E.setSolid(Math.min(sb.k, 1));
  }
  const cv = intro.done && !sb.on && !!remote && remote.linked();
  if (cv !== closeMesh.visible) { closeMesh.visible = cv; moving = true; }
  { const on = hoverId === '__close' ? 1 : 0, was = closeBtn.hover > 0.5; if (closeBtn.hover !== on) { closeBtn.hover = settle(closeBtn.hover, on, Math.min(1, dt * 10)); moving = true; } if ((closeBtn.hover > 0.5) !== was) drawClose(); }
  ui.update(dt);
  if (PREVIEW || DESKTOP) { const ht = `${DESKTOP ? '' : 'Preview · '}${GAMES.length} games · drag to look, click a game to start it · F1 help`; if (hud.textContent !== ht) hud.textContent = ht; }
  else hud.hidden = true;
  if (!ON_DEMAND || moving || needFrames > 0 || now - lastRender > 1000) {
    E.render(); renders++; lastRender = now; if (needFrames > 0) needFrames--;
  } else E.present(); // the last picture again: the Igloo's WebView shows black for a frame the page doesn't draw
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- Igloo Remote: the Surface can start a game too
remote = connectRemote(E, { id: 'launcher', title: 'Igloo games', chime: () => blip(880, 990),
  aboutExtra: () => ({ standby: sb.on }),
  state() {
    if (sb.on) return { phase: 'paused', note: 'On standby: tap the power button to start', actions: [{ id: '__wake', label: '⏻ Power on' }] };
    return { phase: 'intro', note: 'Pick a game', actions: [...GAMES.map((g) => ({ id: g.id, label: g.title })), { id: '__standby', label: '⏻ Standby (power the games off)', confirm: true }] };
  },
  cmd(m) {
    globalThis.__iglooKick();
    if (m.cmd === 'wake' || (m.cmd === 'action' && m.id === '__wake')) wake();
    else if (m.cmd === 'standby' || (m.cmd === 'action' && m.id === '__standby')) goStandby();
    else if (m.cmd === 'action' && byId[m.id] && !sb.on) launch(m.id);
  },
});
if (new URLSearchParams(location.search).get('standby') === '1') { finishIntro(); sb.on = true; sb.k = 0; E.projMat.uniforms.fade.value = 0; if (ALPHA) E.setSolid(0); remote.about(); }

// test hooks
window.__ln = {
  E, GAMES, tiles,
  clientOf(id) { const t = byId[id]; return E.dirToClient(new THREE.Vector3().setFromMatrixPosition(t.grp.matrixWorld)); },
  get renders() { return renders; }, ON_DEMAND,
  launch, intro, finishIntro, closeMesh, closeClick, goStandby, wake, sb, get remote() { return remote; },
  clientOfClose() { return E.dirToClient(closeMesh.position.clone()); },
};
