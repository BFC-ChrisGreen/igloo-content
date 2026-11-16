// The seven instruments round the turret wall. Each is a canvas you click directly, drawn in brass and enamel.
import * as THREE from 'three';
import { canvasTex, redraw, rr, T, fitT, wrap, UI, MONO, dirAt } from './util.js';
import * as B from './bw.js';

export const DEF = {
  map: { az: 0, w: 2.7, cw: 1600, ch: 1000 },
  tele: { az: 52, w: 1.5, cw: 900, ch: 1000 },
  comp: { az: 92, w: 1.4, cw: 900, ch: 1000 },
  trav: { az: 130, w: 1.3, cw: 900, ch: 1000 },
  load: { az: 230, w: 1.4, cw: 900, ch: 1000 },
  elev: { az: 270, w: 1.3, cw: 900, ch: 1000 },
  fire: { az: 310, w: 1.3, cw: 900, ch: 1000 },
};
const ENAMEL = '#26291f', BRASS = '#b08a3a', CREAM = '#e8dcbc', INK = '#1d1a12', RED = '#c0302a', DIM = '#8a8f78';

function surface(tex, drawFn) {
  let regions = [], hover = null, dirty = true;
  const s = {
    ptr: null,
    region(x, y, w, h, id, fn) { regions.push({ x, y, w, h, id, fn }); return hover === id; },
    get regions() { return regions; },
    redraw() { dirty = true; },
    draw(force) { if (!dirty && !force) return; regions = []; redraw(tex, (x, w, h) => drawFn(x, s, w, h)); dirty = false; },
    at(px, py) { for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r; } return null; },
    move(p) { s.ptr = p; const id = p ? (s.at(p[0], p[1]) || {}).id || null : null; if (id !== hover) hover = id; dirty = true; },
    click(p) { const r = s.at(p[0], p[1]); if (r && r.fn) { r.fn(p); dirty = true; s.dirtyNow = true; return true; } return false; },
  };
  return s;
}
// ---------------------------------------------------------------- drawing kit
function plate(x, w, h, title, sub) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#30342a'); g.addColorStop(1, '#1c1f17'); rr(x, 0, 0, w, h, 26, g);
  x.strokeStyle = BRASS; x.lineWidth = 10; rr(x, 5, 5, w - 10, h - 10, 22, null, BRASS, 10);
  for (const [px, py] of [[28, 28], [w - 28, 28], [28, h - 28], [w - 28, h - 28]]) { x.fillStyle = '#6a5a2a'; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); x.fillStyle = '#d8b868'; x.beginPath(); x.arc(px - 2, py - 2, 4, 0, 7); x.fill(); }
  rr(x, w / 2 - 300, 22, 600, 58, 10, '#141610', BRASS, 3);
  fitT(x, title, w / 2, 52, 560, 34, CREAM, 800, 'center', UI);
  if (sub) fitT(x, sub, w / 2, 102, w - 120, 22, DIM, 600, 'center', UI);
}
function btn(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const dis = st.disabled, h = !dis && ui.region(X, Y, W, H, id, fn);
  const base = st.on ? (st.onBg || '#6a4a14') : st.bg || '#3a3f32';
  const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, dis ? '#2a2d24' : h ? '#6a705a' : base); g.addColorStop(1, dis ? '#1e2019' : '#1e2119');
  rr(x, X, Y, W, H, st.r ?? 12, g, dis ? '#3a3d32' : st.on ? '#ffc040' : BRASS, st.on ? 5 : 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 20, st.size || 30, dis ? '#5d6254' : st.fg || CREAM, 800, 'center', st.font || UI);
  return h;
}
function lamp(x, X, Y, on, col, label, w = 380) {
  const c = on ? col : '#2a2a22';
  x.fillStyle = '#0c0d0a'; x.beginPath(); x.arc(X, Y, 26, 0, 7); x.fill();
  const g = x.createRadialGradient(X - 6, Y - 6, 2, X, Y, 22); g.addColorStop(0, on ? '#ffffff' : '#4a4a40'); g.addColorStop(0.35, c); g.addColorStop(1, on ? c : '#151510');
  x.fillStyle = g; x.beginPath(); x.arc(X, Y, 20, 0, 7); x.fill();
  x.strokeStyle = BRASS; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, 26, 0, 7); x.stroke();
  fitT(x, label, X + 42, Y + 2, w, 26, on ? CREAM : DIM, 700, 'left', UI);
}
// a number wheel: up, digit window, down
function wheel(x, ui, X, Y, W, val, id, up, down, H = 86) {
  btn(x, ui, X, Y, W, 54, '▲', id + 'u', up, { size: 26, r: 10 });
  rr(x, X, Y + 60, W, H, 8, '#0c0d0a', BRASS, 3);
  const g = x.createLinearGradient(0, Y + 60, 0, Y + 60 + H); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); rr(x, X + 3, Y + 63, W - 6, H - 6, 6, g);
  fitT(x, String(val), X + W / 2, Y + 60 + H / 2 + 3, W - 10, H * 0.72, CREAM, 700, 'center', MONO);
  btn(x, ui, X, Y + 66 + H, W, 54, '▼', id + 'd', down, { size: 26, r: 10 });
}
function lever(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const dis = st.disabled, h = !dis && ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, 16, '#14160f', dis ? '#3a3d32' : h ? '#ffc040' : BRASS, 4);
  rr(x, X + 30, Y + H / 2 - 8, W - 60, 16, 8, '#050604');
  const kx = st.down ? X + W - 70 : X + 70;
  x.fillStyle = dis ? '#4a3a30' : st.col || RED; x.beginPath(); x.arc(kx, Y + H / 2, H * 0.32, 0, 7); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.arc(kx - 8, Y + H / 2 - 8, H * 0.1, 0, 7); x.fill();
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 260, 30, dis ? '#5d6254' : CREAM, 800, 'center', UI);
  return h;
}
const cycle = (v, d, n) => (v + d + n) % n;

// ---------------------------------------------------------------- the stations
export function createStations(rig, ST, host) {
  const surf = {}, meshes = {};
  for (const [id, d] of Object.entries(DEF)) {
    const tex = canvasTex(d.cw, d.ch), h = (d.w * d.ch) / d.cw;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(d.w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
    mesh.renderOrder = 805; mesh.position.copy(dirAt(d.az)).multiplyScalar(2.45); mesh.lookAt(0, 0, 0); rig.add(mesh);
    meshes[id] = mesh;
    surf[id] = surface(tex, (x, ui, w, hh) => DRAW[id](x, ui, w, hh));
  }

  // ------------------------------------------------ MAP TABLE
  const MX = 30, MY = 30, KM = 94;
  const toPx = (p) => [MX + p.x * KM, MY + (B.MAP_KM - p.y) * KM];
  const toKm = (px, py) => ({ x: (px - MX) / KM, y: B.MAP_KM - (py - MY) / KM });
  const lineEnd = (L) => { const p = B.POSTS[L.post], a = (L.brg * Math.PI) / 180; return { x: p.x + Math.sin(a) * 20, y: p.y + Math.cos(a) * 20 }; };
  function crossing() {
    const L = ST.map.lines; if (L.length < 2) return null;
    const a = B.POSTS[L[L.length - 2].post], b = B.POSTS[L[L.length - 1].post];
    const ra = (L[L.length - 2].brg * Math.PI) / 180, rb = (L[L.length - 1].brg * Math.PI) / 180;
    const dax = Math.sin(ra), day = Math.cos(ra), dbx = Math.sin(rb), dby = Math.cos(rb), den = dax * dby - day * dbx;
    if (Math.abs(den) < 1e-6) return null;
    const t = ((b.x - a.x) * dby - (b.y - a.y) * dbx) / den;
    if (t < 0) return null;
    const p = { x: a.x + dax * t, y: a.y + day * t };
    return p.x > 0 && p.x < 10 && p.y > 0 && p.y < 10 ? p : null;
  }
  function snap(p) {
    const cands = [{ ...B.NEST, label: 'BULWARK' }, ...Object.values(B.POSTS).map((q) => ({ ...q, label: q.name })), ...ST.map.pins.map((q, i) => ({ ...q, label: 'pin ' + (i + 1) })), ...Object.entries(B.CROSSINGS).map(([k, q]) => ({ ...q, label: k }))];
    const c = crossing(); if (c) cands.push({ ...c, label: 'line crossing' });
    let best = null, bd = 0.14;
    for (const q of cands) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = q; } }
    return best ? { x: best.x, y: best.y, label: best.label } : { ...p, label: null };
  }
  function drawMap(x, ui) {
    const S = 10 * KM;
    rr(x, MX - 8, MY - 8, S + 16, S + 16, 6, '#6a4a1a');
    x.fillStyle = '#e9dfc2'; x.fillRect(MX, MY, S, S);
    x.save(); x.beginPath(); x.rect(MX, MY, S, S); x.clip();
    const P = (q) => toPx({ x: q[0], y: q[1] });
    // hills, forests
    for (const [hx, hy, hr] of B.FEATURES.hills) { const [cx, cy] = P([hx, hy]); for (let k = 1; k <= 4; k++) { x.strokeStyle = `rgba(140,90,40,${0.25 + k * 0.08})`; x.lineWidth = 2; x.beginPath(); x.ellipse(cx, cy, hr * KM * (1.1 - k * 0.22), hr * KM * (0.8 - k * 0.16), 0.4, 0, 7); x.stroke(); } }
    for (const [fx, fy, fr] of B.FEATURES.forests) { const [cx, cy] = P([fx, fy]); x.fillStyle = 'rgba(80,130,60,0.45)'; for (let k = 0; k < 9; k++) { const a = k * 0.7; x.beginPath(); x.arc(cx + Math.cos(a * 3) * fr * KM * 0.5, cy + Math.sin(a * 2) * fr * KM * 0.4, fr * KM * 0.45, 0, 7); x.fill(); } }
    // river, roads, rail
    const poly = (pts, col, w, dash) => { x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash || []); x.lineJoin = 'round'; x.beginPath(); pts.forEach((q, i) => { const [a, b] = P(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); x.setLineDash([]); };
    poly(B.FEATURES.river, '#5a8ac8', 12); poly(B.FEATURES.river, '#8ab8e8', 5);
    for (const r of B.FEATURES.roads) poly(r, '#a88a5a', 6);
    poly(B.FEATURES.rail, '#222', 5);
    { const pts = B.FEATURES.rail.map(P); for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b), nx = -(d - b) / L, ny = (c - a) / L; for (let s = 0; s < L; s += 14) { const px = a + ((c - a) * s) / L, py = b + ((d - b) * s) / L; x.strokeStyle = '#222'; x.lineWidth = 2; x.beginPath(); x.moveTo(px - nx * 7, py - ny * 7); x.lineTo(px + nx * 7, py + ny * 7); x.stroke(); } } }
    // grid
    for (let k = 0; k <= 10; k++) { x.strokeStyle = k % 5 ? 'rgba(60,40,20,0.22)' : 'rgba(60,40,20,0.4)'; x.lineWidth = k % 5 ? 1.5 : 2.5; x.beginPath(); x.moveTo(MX + k * KM, MY); x.lineTo(MX + k * KM, MY + S); x.moveTo(MX, MY + k * KM); x.lineTo(MX + S, MY + k * KM); x.stroke(); }
    for (let k = 0; k < 10; k++) { fitT(x, String(k).padStart(2, '0'), MX + k * KM + 4, MY + S - 12, 40, 18, '#6a4a1a', 700, 'left', MONO); fitT(x, String(k).padStart(2, '0'), MX + 4, MY + (10 - k) * KM - 12, 40, 18, '#6a4a1a', 700, 'left', MONO); }
    // villages, crossings
    for (const [n, vx, vy] of B.FEATURES.villages) { const [cx, cy] = P([vx, vy]); x.fillStyle = '#5a5048'; for (let k = 0; k < 6; k++) x.fillRect(cx - 14 + (k % 3) * 10, cy - 10 + Math.floor(k / 3) * 10, 8, 8); fitT(x, n, cx, cy + 26, 160, 18, '#3a3028', 800, 'center', UI); }
    for (const [k, q] of Object.entries(B.CROSSINGS)) { const [cx, cy] = toPx(q); x.fillStyle = '#fff'; x.strokeStyle = '#222'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 9, 0, 7); x.fill(); x.stroke(); fitT(x, k, cx + 12, cy - 16, 60, 20, '#222', 800, 'left', UI); }
    // posts and BULWARK
    for (const q of Object.values(B.POSTS)) { const [cx, cy] = toPx(q); x.fillStyle = '#1e4a8a'; x.beginPath(); x.moveTo(cx, cy - 14); x.lineTo(cx + 12, cy + 9); x.lineTo(cx - 12, cy + 9); x.closePath(); x.fill(); const nearR = cx > MX + 10 * KM - 90; fitT(x, q.name, nearR ? cx + 14 : cx, cy + 28, 160, 18, '#1e4a8a', 800, nearR ? 'right' : 'center', UI); }
    { const [cx, cy] = toPx(B.NEST); x.strokeStyle = '#8a1a10'; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, 13, 0, 7); x.moveTo(cx - 20, cy); x.lineTo(cx + 20, cy); x.moveTo(cx, cy - 20); x.lineTo(cx, cy + 20); x.stroke(); fitT(x, 'BULWARK', cx + 18, cy + 26, 140, 20, '#8a1a10', 900, 'left', UI);
      const a = ((ST.trav.bearing - 90) * Math.PI) / 180; x.strokeStyle = 'rgba(138,26,16,0.6)'; x.lineWidth = 3; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 160, cy + Math.sin(a) * 160); x.stroke(); x.setLineDash([]); }
    // destroyed targets, recon reveal
    for (const d of ST.map.destroyed) { const [cx, cy] = toPx(d); x.strokeStyle = '#111'; x.lineWidth = 6; x.beginPath(); x.moveTo(cx - 14, cy - 14); x.lineTo(cx + 14, cy + 14); x.moveTo(cx + 14, cy - 14); x.lineTo(cx - 14, cy + 14); x.stroke(); fitT(x, d.name, cx, cy - 22, 160, 16, '#111', 700, 'center', UI); }
    if (ST.map.recon) { const [cx, cy] = toPx(ST.map.recon); x.strokeStyle = '#b03030'; x.lineWidth = 3; x.setLineDash([8, 6]); x.beginPath(); x.arc(cx, cy, 34, 0, 7); x.stroke(); x.setLineDash([]); fitT(x, 'RECON', cx, cy - 44, 100, 18, '#b03030', 800, 'center', UI); }
    // bearing lines
    ST.map.lines.forEach((L) => { const [a, b] = toPx(B.POSTS[L.post]), [c, d] = toPx(lineEnd(L)); x.strokeStyle = '#1e4a8a'; x.lineWidth = 3; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); });
    if (ST.map.tool === 'line') { const L = { post: ST.map.linePost, brg: ST.map.lineBrg }, [a, b] = toPx(B.POSTS[L.post]), [c, d] = toPx(lineEnd(L)); x.strokeStyle = 'rgba(30,74,138,0.55)'; x.lineWidth = 3; x.setLineDash([10, 8]); x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); x.setLineDash([]); }
    const cr = crossing(); if (cr) { const [cx, cy] = toPx(cr); x.strokeStyle = '#1e4a8a'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 12, 0, 7); x.stroke(); }
    // splashes
    ST.map.splashes.forEach((s, i) => { const [cx, cy] = toPx(s); x.strokeStyle = '#c0302a'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 10, 0, 7); x.stroke(); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; x.beginPath(); x.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12); x.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18); x.stroke(); } fitT(x, String(i + 1), cx + 16, cy - 14, 30, 18, '#c0302a', 800, 'left', UI); });
    // pins
    ST.map.pins.forEach((q, i) => { const [cx, cy] = toPx(q); x.fillStyle = '#d02020'; x.beginPath(); x.arc(cx, cy - 20, 10, 0, 7); x.fill(); x.strokeStyle = '#600'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx, cy - 10); x.lineTo(cx, cy); x.stroke(); fitT(x, 'P' + (i + 1), cx + 12, cy - 22, 40, 18, '#600', 800, 'left', UI); });
    // measuring line
    const m = ST.map;
    if (m.a) { const [a, b] = toPx(m.a); const end = m.b || (m.hover && snap(m.hover)); x.fillStyle = '#0a5a2a'; x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); if (end) { const [c, d] = toPx(end); x.strokeStyle = '#0a5a2a'; x.lineWidth = 4; x.setLineDash(m.b ? [] : [8, 6]); x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(c, d, 7, 0, 7); x.fill(); } }
    // pointer crosshair
    if (m.hover) { const [hx, hy] = toPx(m.hover); x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(hx, MY); x.lineTo(hx, MY + S); x.moveTo(MX, hy); x.lineTo(MX + S, hy); x.stroke(); }
    x.restore();
    ui.region(MX, MY, S, S, 'map', (p) => host.mapClick(toKm(p[0], p[1])));
  }
  function drawMapSide(x, ui, w) {
    const X = 1000, W = w - X - 30, m = ST.map;
    rr(x, X, 30, W, 940, 18, '#1c1f17', BRASS, 4);
    fitT(x, 'MAP TABLE', X + W / 2, 70, W - 40, 34, CREAM, 800, 'center', UI);
    fitT(x, m.hover ? `Pointer: grid ${B.gridRef(m.hover)}` : 'Point at the map to read a grid reference', X + W / 2, 112, W - 40, 24, '#c8b888', 600, 'center', MONO);
    [['measure', 'MEASURE'], ['line', 'BEARING LINE'], ['pin', 'PIN']].forEach(([k, l], i) => btn(x, ui, X + 16 + i * ((W - 32) / 3), 140, (W - 32) / 3 - 10, 66, l, 'tool' + k, () => host.mapTool(k), { on: m.tool === k, size: 24 }));
    const Y = 230;
    if (m.tool === 'measure') {
      wrap(x, 'Click a start point, then an end point. Points snap to BULWARK, the posts, crossings, pins and where two bearing lines cross.', X + 24, Y + 10, W - 48, 22, 30, '#c8c0a8', 500, UI);
      if (m.a && m.b) {
        const brg = B.bearingTo(m.a, m.b), d = B.distKm(m.a, m.b) * 1000;
        fitT(x, `From ${m.a.label || 'grid ' + B.gridRef(m.a)}`, X + 24, Y + 130, W - 48, 24, '#c8b888', 700, 'left', UI);
        fitT(x, `to ${m.b.label || 'grid ' + B.gridRef(m.b)}`, X + 24, Y + 164, W - 48, 24, '#c8b888', 700, 'left', UI);
        rr(x, X + 20, Y + 200, W - 40, 230, 14, '#0c0d0a', BRASS, 3);
        fitT(x, 'BEARING', X + 44, Y + 240, 200, 24, DIM, 800, 'left', UI); fitT(x, B.fmtBrg(brg), X + W - 44, Y + 248, 300, 56, '#ffd070', 700, 'right', MONO);
        fitT(x, 'RANGE', X + 44, Y + 340, 200, 24, DIM, 800, 'left', UI); fitT(x, `${(Math.round(d / 10) * 10).toLocaleString('en-GB')} m`, X + W - 44, Y + 350, 340, 56, '#ffd070', 700, 'right', MONO);
        fitT(x, 'Read these out to the computer and traverse crews.', X + W / 2, Y + 470, W - 40, 22, '#c8c0a8', 500, 'center', UI);
      } else if (m.a) fitT(x, 'Now click the end point.', X + W / 2, Y + 170, W - 40, 28, '#ffd070', 700, 'center', UI);
    } else if (m.tool === 'line') {
      wrap(x, 'Choose a spotter post and the bearing it reported, then draw the line.', X + 24, Y + 10, W - 48, 22, 30, '#c8c0a8', 500, UI);
      ['ALDER', 'BRAMBLE'].forEach((k, i) => btn(x, ui, X + 20 + i * ((W - 40) / 2), Y + 80, (W - 40) / 2 - 10, 62, 'Post ' + k, 'post' + k, () => host.linePost(k), { on: m.linePost === k, size: 24 }));
      rr(x, X + 20, Y + 160, W - 40, 100, 12, '#0c0d0a', BRASS, 3);
      fitT(x, B.fmtBrg(m.lineBrg), X + W / 2, Y + 214, W - 80, 64, '#ffd070', 700, 'center', MONO);
      [[-10, '−10'], [-1, '−1'], [-0.5, '−½'], [0.5, '+½'], [1, '+1'], [10, '+10']].forEach(([d, l], i) => btn(x, ui, X + 20 + i * ((W - 40) / 6), Y + 276, (W - 40) / 6 - 6, 60, l, 'lb' + i, () => host.lineBrg(d), { size: 24 }));
      btn(x, ui, X + 20, Y + 352, W - 40, 70, 'DRAW THIS LINE', 'linedraw', () => host.lineDraw(), { size: 28, bg: '#1e3a5a' });
      m.lines.forEach((L, i) => { const Y2 = Y + 446 + i * 52; fitT(x, `${L.post} ${B.fmtBrg(L.brg)}`, X + 30, Y2 + 22, W - 140, 24, '#9ab8e8', 700, 'left', MONO); btn(x, ui, X + W - 100, Y2, 80, 44, '✕', 'ldel' + i, () => host.lineDel(i), { size: 22 }); });
    } else {
      wrap(x, 'Click the map to drop a pin, or set a 6-figure grid reference (eastings, then northings).', X + 24, Y + 10, W - 48, 22, 30, '#c8c0a8', 500, UI);
      const ww = (W - 80) / 6;
      m.grid.forEach((v, i) => wheel(x, ui, X + 20 + i * ww + (i >= 3 ? 40 : 0), Y + 90, ww - 10, v, 'g' + i, () => host.gridDigit(i, 1), () => host.gridDigit(i, -1), 72));
      fitT(x, 'E', X + 20 + 1.5 * ww - 5, Y + 76, 40, 20, DIM, 800, 'center', UI); fitT(x, 'N', X + 60 + 4.5 * ww - 5, Y + 76, 40, 20, DIM, 800, 'center', UI);
      btn(x, ui, X + 20, Y + 360, W - 40, 66, `PIN GRID ${m.grid.slice(0, 3).join('')} ${m.grid.slice(3).join('')}`, 'pingrid', () => host.pinGrid(), { size: 26, font: MONO });
      btn(x, ui, X + 20, Y + 440, W - 40, 66, 'PIN WHERE THE LINES CROSS', 'pincross', () => host.pinCross(), { size: 24, disabled: !crossing() });
    }
    btn(x, ui, X + 20, 880, W - 40, 66, 'CLEAR PINS AND LINES', 'clear', () => host.mapClear(), { size: 24, bg: '#3a2420' });
  }

  // ------------------------------------------------ TELEPRINTER
  function drawTele(x, ui, w, h) {
    plate(x, w, h, 'TELEPRINTER', ST.missionTitle ? `${ST.missionTitle}` : 'signals from Command and the spotters');
    rr(x, 40, 120, w - 80, 690, 8, '#f2ead2');
    for (let y = 150; y < 800; y += 40) { x.fillStyle = 'rgba(160,140,100,0.12)'; x.fillRect(40, y, w - 80, 2); }
    // lay out lines from the bottom up
    x.font = `600 26px ${MONO}`;
    const rows = [];
    for (const L of ST.tele) {
      const text = L.text.slice(0, Math.floor(L.shown)), words = text.split(' ');
      let line = ''; const out = [];
      for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > w - 140 && line) { out.push(line); line = wd; } else line = t; }
      out.push(line);
      out.forEach((t, i) => rows.push({ t, kind: L.kind, first: i === 0 }));
      rows.push({ t: '', kind: 'gap' });
    }
    const vis = rows.slice(-16);
    vis.forEach((r, i) => { if (!r.t) return; x.fillStyle = r.kind === 'alert' ? '#a01810' : r.kind === 'order' ? '#101010' : r.kind === 'good' ? '#1a5a1a' : '#3a3428'; x.font = `${r.kind === 'order' ? 800 : 600} 26px ${MONO}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(r.t, 70, 150 + i * 40); });
    btn(x, ui, 40, 830, w - 80, 70, ST.reconUsed ? 'Recon flight already used' : 'REQUEST RECON FLIGHT (costs a medal)', 'recon', () => host.recon(), { disabled: ST.reconUsed || !ST.active, size: 24 });
    btn(x, ui, w - 230, 920, 190, 50, 'Facilitator', 'menu', () => host.menu(), { size: 20, bg: '#24261f', fg: DIM });
    fitT(x, ST.medalsLine || '', 50, 946, w - 300, 22, '#c8b888', 700, 'left', UI);
  }

  // ------------------------------------------------ BALLISTIC COMPUTER
  function drawComp(x, ui, w, h) {
    const c = ST.comp;
    plate(x, w, h, 'BALLISTIC COMPUTER', 'set the range, crank the handle, read the ticket');
    fitT(x, 'RANGE TO TARGET', w / 2, 160, 500, 26, DIM, 800, 'center', UI);
    c.d.forEach((v, i) => wheel(x, ui, 150 + i * 150, 190, 130, v, 'r' + i, () => host.compDigit(i, 1), () => host.compDigit(i, -1), 100));
    rr(x, 600, 250, 130, 100, 8, '#0c0d0a', '#3a3d32', 3); fitT(x, '0', 665, 303, 120, 72, '#6a6a5a', 700, 'center', MONO);
    fitT(x, 'm', 770, 303, 60, 40, CREAM, 800, 'left', UI);
    lever(x, ui, 60, 440, w - 120, 96, c.cranking > 0 ? 'CALCULATING…' : 'CRANK THE HANDLE', 'crank', () => host.crank(), { down: c.cranking > 0, disabled: c.cranking > 0, col: BRASS });
    const tk = c.ticket;
    if (tk) {
      x.save(); x.translate(w / 2, 750); x.rotate(-0.015);
      rr(x, -330, -180, 660, 360, 6, '#f4ecd4'); x.strokeStyle = '#c0a878'; x.lineWidth = 2; x.setLineDash([6, 6]); x.strokeRect(-318, -168, 636, 336); x.setLineDash([]);
      fitT(x, `FIRING TICKET No. ${tk.no}`, 0, -138, 600, 26, '#6a1a10', 800, 'center', MONO);
      if (tk.bad) { fitT(x, `RANGE ${tk.range.toLocaleString('en-GB')} m`, 0, -70, 600, 34, INK, 700, 'center', MONO); fitT(x, 'OUT OF RANGE', 0, 20, 600, 60, '#a01810', 900, 'center', MONO); }
      else {
        [['RANGE', `${tk.range.toLocaleString('en-GB')} m`], ['ELEVATION', `${tk.elev.toFixed(1)}°`], ['CHARGES', `${tk.charges}`], ['FLIGHT TIME', `${tk.flight.toFixed(1)} s`]].forEach(([k, v], i) => {
          fitT(x, k, -290, -78 + i * 70, 260, 28, '#6a5a3a', 700, 'left', MONO); fitT(x, v, 290, -78 + i * 70, 320, 44, INK, 800, 'right', MONO);
        });
      }
      x.restore();
    } else fitT(x, 'No ticket yet', w / 2, 750, 500, 30, DIM, 600, 'center', UI);
  }

  // ------------------------------------------------ TRAVERSE
  function drawTrav(x, ui, w, h) {
    const t = ST.trav, cx = w / 2, cy = 372, r = 222;
    plate(x, w, h, 'TRAVERSE', 'turn the whole turret');
    x.fillStyle = CREAM; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = BRASS; x.lineWidth = 14; x.beginPath(); x.arc(cx, cy, r + 7, 0, 7); x.stroke();
    for (let d = 0; d < 360; d += 5) { const a = ((d - 90) * Math.PI) / 180, L = d % 30 === 0 ? 30 : d % 10 === 0 ? 20 : 10; x.strokeStyle = INK; x.lineWidth = d % 30 === 0 ? 4 : 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * (r - L), cy + Math.sin(a) * (r - L)); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.stroke(); if (d % 30 === 0) fitT(x, String(d), cx + Math.cos(a) * (r - 56), cy + Math.sin(a) * (r - 56), 70, 26, INK, 800, 'center', UI); }
    const needle = (deg, col, len, wdt) => { const a = ((deg - 90) * Math.PI) / 180; x.strokeStyle = col; x.lineWidth = wdt; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - Math.cos(a) * 30, cy - Math.sin(a) * 30); x.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); x.stroke(); };
    needle(t.orderVal, RED, r - 24, 5); needle(t.bearing, '#2a2418', r - 40, 12);
    x.fillStyle = BRASS; x.beginPath(); x.arc(cx, cy, 20, 0, 7); x.fill();
    fitT(x, `GUN ${B.fmtBrg(t.bearing)}`, w / 2, 646, w - 100, 40, t.moving ? '#ffd070' : CREAM, 800, 'center', MONO);
    fitT(x, 'ORDER', 100, 760, 140, 24, '#e07060', 800, 'left', UI);
    const vals = [t.order[0], t.order[1], t.order[2], t.order[3] ? '5' : '0'];
    vals.forEach((v, i) => wheel(x, ui, 250 + i * 120 + (i === 3 ? 30 : 0), 690, 104, v, 'b' + i, () => host.travDigit(i, 1), () => host.travDigit(i, -1), 60));
    fitT(x, '.', 250 + 3 * 120 + 14, 785, 30, 50, CREAM, 800, 'center', MONO);
    lever(x, ui, 60, 896, w - 120, 80, t.moving ? 'TRAVERSING…' : 'ENGAGE TRAVERSE', 'travgo', () => host.travGo(), { down: t.moving, disabled: t.moving });
  }
  // ------------------------------------------------ LOADING
  function drawLoad(x, ui, w, h) {
    const L = ST.load;
    plate(x, w, h, 'BREECH AND MAGAZINE', 'high explosive shells and powder charges');
    // side view of the breech
    rr(x, 60, 130, w - 120, 270, 14, '#14160f', BRASS, 3);
    rr(x, 90, 210, 420, 110, 10, '#4a4e44'); fitT(x, 'BARREL', 300, 265, 200, 22, '#8a8f78', 800, 'center', UI);
    const open = L.breech === 'open';
    x.save(); x.translate(520, 265); x.rotate(open ? -1.1 : 0); rr(x, 0, -70, 34, 140, 6, open ? '#8a7a4a' : '#6a6e64'); x.restore();
    // chamber contents
    if (L.shell === 'rammed') { rr(x, 360, 236, 150, 58, 10, '#8a8f72'); x.fillStyle = '#c8b020'; x.beginPath(); x.moveTo(360, 236); x.lineTo(320, 265); x.lineTo(360, 294); x.fill(); }
    for (let i = 0; i < L.charges; i++) rr(x, 365 + i * 24 - (L.shell === 'rammed' ? -0 : 0), 300, 20, 14, 3, '#d8c890');
    if (L.shell === 'hoisted') { rr(x, 600, 236, 150, 58, 10, '#8a8f72'); x.fillStyle = '#c8b020'; x.beginPath(); x.moveTo(600, 236); x.lineTo(560, 265); x.lineTo(600, 294); x.fill(); fitT(x, 'on the tray', 675, 330, 200, 20, '#c8b888', 700, 'center', UI); }
    if (L.shell === 'hoisting') { const k = 1 - Math.max(0, L.hoistT) / 2; rr(x, 600, 140 + 96 * k, 150, 58, 10, '#8a8f72'); fitT(x, 'hoisting…', 675, 370, 200, 22, '#ffd070', 700, 'center', UI); }
    fitT(x, open ? 'BREECH OPEN' : 'BREECH CLOSED', w - 90, 160, 300, 24, open ? '#ffd070' : CREAM, 800, 'right', UI);
    fitT(x, `${L.charges} charge${L.charges === 1 ? '' : 's'}`, 90, 370, 300, 26, '#d8c890', 800, 'left', UI);
    // the drill, top to bottom
    const row = (n, Y, label, id, fn, dis, done) => { lamp(x, 92, Y + 36, done, '#3ad07a', '', 0); fitT(x, String(n), 92, Y + 37, 30, 22, done ? '#0a1a0a' : DIM, 900, 'center', UI); btn(x, ui, 140, Y, w - 200, 72, label, id, fn, { disabled: dis, size: 28 }); };
    row(1, 430, open ? 'CLOSE BREECH' : 'OPEN BREECH', 'breech', () => host.breech(), L.busy, open);
    row(2, 520, 'HOIST A SHELL', 'hoist', () => host.hoist(), !open || L.shell !== 'none' || L.busy, L.shell !== 'none');
    row(3, 610, 'RAM THE SHELL HOME', 'ram', () => host.ram(), !open || L.shell !== 'hoisted' || L.busy, L.shell === 'rammed');
    lamp(x, 92, 736, L.charges > 0, '#3ad07a', '', 0); fitT(x, '4', 92, 737, 30, 22, L.charges ? '#0a1a0a' : DIM, 900, 'center', UI);
    const cd = !open || L.shell !== 'rammed' || L.busy;
    btn(x, ui, 140, 700, 150, 72, '−', 'chm', () => host.charge(-1), { disabled: cd || L.charges === 0, size: 40 });
    rr(x, 300, 700, w - 510, 72, 10, '#0c0d0a', BRASS, 3); fitT(x, `POWDER CHARGES: ${L.charges}`, 300 + (w - 510) / 2, 738, w - 530, 28, '#d8c890', 800, 'center', UI);
    btn(x, ui, w - 200, 700, 140, 72, '+', 'chp', () => host.charge(1), { disabled: cd || L.charges >= B.MAX_CHARGES, size: 40 });
    fitT(x, '5', 92, 827, 30, 22, DIM, 900, 'center', UI);
    wrap(x, 'Then close the breech (button 1).', 140, 812, w - 200, 24, 30, '#c8c0a8', 600, UI);
    const ready = !open && L.shell === 'rammed' && L.charges > 0;
    rr(x, 60, 870, w - 120, 90, 14, ready ? 'rgba(40,120,60,0.35)' : 'rgba(0,0,0,0.3)', ready ? '#3ad07a' : '#3a3d32', 3);
    fitT(x, ready ? `LOADED: HE shell, ${L.charges} charge${L.charges === 1 ? '' : 's'}` : L.shell === 'rammed' && !open ? 'No charges: the shell will not fire' : 'NOT LOADED', w / 2, 917, w - 160, 30, ready ? '#9fffc0' : '#c8c0a8', 800, 'center', UI);
  }
  // ------------------------------------------------ ELEVATION
  function drawElev(x, ui, w, h) {
    const e = ST.elev, cx = 520, cy = 600, r = 380;
    plate(x, w, h, 'ELEVATION', 'raise the barrel');
    x.fillStyle = CREAM; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r, Math.PI, Math.PI * 1.5); x.closePath(); x.fill();
    x.strokeStyle = BRASS; x.lineWidth = 10; x.beginPath(); x.arc(cx, cy, r + 5, Math.PI, Math.PI * 1.5); x.stroke();
    for (let d = 0; d <= 45; d += 1) { const a = Math.PI + (d * 2 * Math.PI) / 180, L = d % 5 === 0 ? 34 : 14; x.strokeStyle = INK; x.lineWidth = d % 5 === 0 ? 4 : 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * (r - L), cy + Math.sin(a) * (r - L)); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.stroke(); if (d % 5 === 0) fitT(x, String(d), cx + Math.cos(a) * (r - 64), cy + Math.sin(a) * (r - 64), 60, 26, INK, 800, 'center', UI); }
    const needle = (deg, col, len, wdt) => { const a = Math.PI + (deg * 2 * Math.PI) / 180; x.strokeStyle = col; x.lineWidth = wdt; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); x.stroke(); };
    needle(e.orderVal, RED, r - 20, 5); needle(e.elev, '#2a2418', r - 36, 12);
    x.fillStyle = BRASS; x.beginPath(); x.arc(cx, cy, 22, 0, 7); x.fill();
    fitT(x, `BARREL ${e.elev.toFixed(1)}°`, 700, 520, 340, 40, e.moving ? '#ffd070' : CREAM, 800, 'center', MONO);
    fitT(x, 'ORDER', 100, 715, 140, 24, '#e07060', 800, 'left', UI);
    [e.order[0], e.order[1], e.order[2]].forEach((v, i) => wheel(x, ui, 260 + i * 140 + (i === 2 ? 40 : 0), 640, 120, v, 'e' + i, () => host.elevDigit(i, 1), () => host.elevDigit(i, -1), 70));
    fitT(x, '.', 260 + 2 * 140 + 20, 745, 30, 50, CREAM, 800, 'center', MONO); fitT(x, '°', 260 + 3 * 140 + 50, 740, 40, 44, CREAM, 800, 'left', UI);
    lever(x, ui, 60, 896, w - 120, 80, e.moving ? 'ELEVATING…' : 'SET ELEVATION', 'elevgo', () => host.elevGo(), { down: e.moving, disabled: e.moving });
  }
  // ------------------------------------------------ FIRE CONTROL
  function drawFire(x, ui, w, h) {
    const F = ST.fire, L = ST.load;
    plate(x, w, h, 'FIRE CONTROL', ST.missionTitle || '');
    rr(x, 120, 130, w - 240, 120, 14, '#0a0806', BRASS, 4);
    fitT(x, B.clockStr(ST.clock), w / 2, 192, w - 280, 84, '#ff9a40', 700, 'center', MONO);
    const loaded = L.breech === 'closed' && L.shell === 'rammed' && L.charges > 0, still = !ST.trav.moving && !ST.elev.moving;
    lamp(x, 100, 300, loaded, '#3ad07a', 'GUN LOADED, BREECH CLOSED');
    lamp(x, 100, 360, still, '#3ad07a', 'TURRET STEADY');
    lamp(x, 100, 420, Math.abs(ST.trav.bearing - ST.trav.orderVal) < 0.01 && Math.abs(ST.elev.elev - ST.elev.orderVal) < 0.01, '#ffd070', 'ON ORDERED BEARING AND ELEVATION');
    btn(x, ui, 60, 470, (w - 140) / 2, 110, F.circuit ? 'FIRING CIRCUIT: ON' : 'FIRING CIRCUIT: OFF', 'circuit', () => host.circuit(), { on: F.circuit, size: 26 });
    btn(x, ui, 80 + (w - 140) / 2, 470, (w - 140) / 2, 110, F.safety ? 'SAFETY: ON' : 'SAFETY: OFF', 'safety', () => host.safety(), { on: !F.safety, size: 26 });
    const can = loaded && still && F.circuit && !F.safety && !ST.inFlight && ST.active;
    lever(x, ui, 60, 620, w - 120, 150, 'FIRE', 'fire', () => host.fire(), { disabled: !can, col: '#d02020' });
    let msg = '';
    if (ST.inFlight) msg = `Shell in flight… ${Math.max(0, ST.inFlight.left).toFixed(1)} s`;
    else if (!ST.active) msg = 'Waiting for orders';
    else if (!loaded) msg = 'Load the gun first (breech and magazine)';
    else if (!still) msg = 'Wait for the turret to stop moving';
    else if (!F.circuit) msg = 'Switch the firing circuit on';
    else if (F.safety) msg = 'Take the safety off';
    else msg = 'Ready. Fire when the crew agrees.';
    fitT(x, msg, w / 2, 820, w - 100, 30, ST.inFlight ? '#ffd070' : '#c8c0a8', 700, 'center', UI);
    fitT(x, `Shots this mission: ${ST.shots}`, w / 2, 880, w - 100, 24, DIM, 700, 'center', UI);
  }

  const DRAW = { map: (x, ui, w) => { x.fillStyle = '#1c1f17'; x.fillRect(0, 0, w, 1000); rr(x, 0, 0, w, 1000, 26, '#2a2d22'); drawMap(x, ui); drawMapSide(x, ui, w); }, tele: drawTele, comp: drawComp, trav: drawTrav, load: drawLoad, elev: drawElev, fire: drawFire };

  // ------------------------------------------------ pointer
  const ray = new THREE.Raycaster(), O = new THREE.Vector3();
  function hit(dir) {
    if (!dir) return null;
    ray.set(O, dir.clone().normalize());
    for (const [id, mesh] of Object.entries(meshes)) {
      const hh = ray.intersectObject(mesh)[0];
      if (hh) { const d = DEF[id]; return { id, s: surf[id], p: [hh.uv.x * d.cw, (1 - hh.uv.y) * d.ch] }; }
    }
    return null;
  }
  let hovered = null;
  return {
    meshes,
    move(dir) {
      const h = hit(dir);
      if (hovered && (!h || h.s !== hovered)) { hovered.move(null); if (hovered === surf.map) ST.map.hover = null; }
      hovered = h ? h.s : null;
      if (h) { h.s.move(h.p); if (h.id === 'map') { const [px, py] = h.p; ST.map.hover = px >= MX && px <= MX + 940 && py >= MY && py <= MY + 940 ? toKm(px, py) : null; } }
      return !!h;
    },
    click(dir) { const h = hit(dir); if (!h) return false; h.s.click(h.p); return true; },
    snap, crossing,
    // redraw each instrument only as often as it needs: straight away after a click, quickly while
    // something on it is moving or being pointed at, otherwise a few times a second
    update(t) {
      for (const [id, s] of Object.entries(surf)) {
        const busy = (id === 'trav' && ST.trav.moving) || (id === 'elev' && ST.elev.moving) || (id === 'comp' && ST.comp.cranking > 0) || (id === 'load' && ST.load.busy) || (id === 'tele' && ST.tele.some((l) => l.shown < l.text.length)) || (id === 'fire' && ST.inFlight) || s === hovered;
        const every = s.dirtyNow ? 0 : busy ? 0.07 : 0.25;
        if (t - (s.last || 0) >= every) { s.last = t; s.dirtyNow = false; s.redraw(); s.draw(); }
      }
    },
    // test helpers
    regions: (id) => surf[id].regions,
    pointOn(id, px, py) { const m = meshes[id], d = DEF[id]; m.updateMatrixWorld(); return new THREE.Vector3((px / d.cw - 0.5) * m.geometry.parameters.width, (0.5 - py / d.ch) * m.geometry.parameters.height, 0).applyMatrix4(m.matrixWorld); },
    mapPoint(p) { const [px, py] = toPx(p); return this.pointOn('map', px, py); },
    png: (id) => meshes[id].material.map.image.toDataURL(),
    cycle,
  };
}
