// CONTINUE?: the big screens fixed in the room. Front: the main show screen (questions, reveals, leaderboards).
// Left: the leaderboard. Right: round, timer and how to join. Above the main screen: MAXX's captions.
import * as THREE from 'three';
import { DESKTOP } from './engine.js';
import { canvasTex, redraw, rr, fitT, wrap, dirAt } from './util.js';
import { COLOURS, SHAPES } from './show.js';

export const SANS = "system-ui, 'Segoe UI', Roboto, sans-serif";
export const KAN = 'Kanit, ' + SANS, MONO = "Plex, Consolas, monospace";
const IT = 'italic 900';
const PINK = '#ff5ab4', CYAN = '#29d8ff', GOLD = '#ffd23a', GREEN = '#3ddc84', RED = '#ff3b6b', INK = '#f4eeff', DIM = '#b8a8e0';
const fmtN = (n) => Math.round(n).toLocaleString('en-GB');

function plane(rig, w, h, tw, th, order, az, dist, y) {
  const tex = canvasTex(tw, th);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
  mesh.renderOrder = order; rig.add(mesh);
  mesh.position.copy(dirAt(az)).multiplyScalar(dist); mesh.position.y = y; mesh.lookAt(0, y, 0);
  return { tex, mesh, w: tw, h: th };
}
// glossy show-screen frame
export function bezel(x, w, h, col = PINK, glitch = 0) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(26,10,52,0.95)'); g.addColorStop(1, 'rgba(8,4,18,0.95)');
  rr(x, 0, 0, w, h, 34, g, col, 6);
  rr(x, 12, 12, w - 24, h - 24, 26, null, 'rgba(255,255,255,0.08)', 2);
  if (glitch > 0.05) { x.save(); x.globalAlpha = Math.min(0.5, glitch * 0.6); for (let i = 0; i < 8 * glitch; i++) { const y = Math.random() * h; x.fillStyle = Math.random() < 0.5 ? '#ff0050' : '#00e0ff'; x.fillRect(0, y, w, 2 + Math.random() * 6); } x.restore(); }
}
export function neonTitle(x, text, X, Y, maxW, size, col = PINK) {
  x.save(); x.shadowColor = col; x.shadowBlur = size * 0.4; fitT(x, text, X, Y, maxW, size, '#ffffff', IT, 'center', KAN); x.restore();
  x.save(); x.globalAlpha = 0.9; x.shadowColor = col; x.shadowBlur = 4; fitT(x, text, X, Y, maxW, size, '#ffffff', IT, 'center', KAN); x.restore();
}

export function createScreens(rig) {
  const main = plane(rig, 2.75, 2.75 * 1080 / 1920, 1920, 1080, 830, 0, 2.45, -0.02);
  const left = plane(rig, 1.05, 1.05 * 1300 / 900, 900, 1300, 830, DESKTOP ? -48 : -70, 2.4, -0.02);
  const right = plane(rig, 1.05, 1.05 * 1300 / 900, 900, 1300, 830, DESKTOP ? 48 : 70, 2.4, -0.02);
  const cap = plane(rig, 2.5, 2.5 * 180 / 1800, 1800, 180, 840, 0, 2.4, 0.93);
  const opsAz = DESKTOP ? 30 : 150;
  const ops = plane(rig, 0.34, 0.15, 340, 150, 831, opsAz, 2.3, DESKTOP ? -0.62 : -0.45);
  redraw(ops.tex, (x, w, h) => { rr(x, 4, 4, w - 8, h - 8, 22, 'rgba(20,8,40,0.95)', PINK, 5); fitT(x, 'OPS', w / 2, h / 2 + 3, w - 40, 64, PINK, IT, 'center', KAN); });
  cap.mesh.material.opacity = 0;
  let capUntil = 0, capText = '';
  function caption(text, secs) {
    capText = text; capUntil = performance.now() + secs * 1000 + 500;
    redraw(cap.tex, (x, w, h) => {
      x.clearRect(0, 0, w, h); rr(x, 0, 0, w, h, 26, 'rgba(10,4,22,0.85)', PINK, 3);
      fitT(x, 'MAXX', 110, h / 2 + 2, 160, 40, PINK, IT, 'center', KAN);
      const n = wrap(x, text, 0, 0, w - 300, 38, 46, null, 600, SANS);
      wrap(x, text, 230, h / 2 - (n - 1) * 23 + 2, w - 300, 38, 46, INK, 600, SANS);
    });
  }
  const ray = new THREE.Raycaster(), O = new THREE.Vector3();
  const hitUV = (m, dir) => { if (!dir) return null; ray.set(O, dir.clone().normalize()); const r = ray.intersectObject(m)[0]; return r ? r.uv : null; };
  let regions = [];
  return {
    main, left, right, ops,
    caption, get capText() { return capText; },
    region(X, Y, W, H, id, fn) { regions.push({ X, Y, W, H, id, fn }); },
    beginMain() { regions = []; },
    mainHit(dir) { const uv = hitUV(main.mesh, dir); if (!uv) return null; const px = uv.x * main.w, py = (1 - uv.y) * main.h; for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (px >= r.X && px <= r.X + r.W && py >= r.Y && py <= r.Y + r.H) return r; } return null; },
    regionClient(id, E) { const r = regions.find((q) => q.id === id); if (!r) return null; const m = main.mesh; const v = new THREE.Vector3(((r.X + r.W / 2) / main.w - 0.5) * m.geometry.parameters.width, (0.5 - (r.Y + r.H / 2) / main.h) * m.geometry.parameters.height, 0).applyMatrix4(m.matrixWorld); return E.dirToClient(v); },
    regionIds: () => regions.map((r) => r.id),
    opsHit: (dir) => !!hitUV(ops.mesh, dir),
    update(dt) { cap.mesh.material.opacity += ((performance.now() < capUntil ? 1 : 0) - cap.mesh.material.opacity) * Math.min(1, dt * 7); },
  };
}

// ---------------------------------------------------------------- drawing helpers used by main.js
export function optionTile(x, X, Y, W, H, i, text, st = {}) {
  const c = COLOURS[i], dim = st.dim;
  x.save(); if (dim) x.globalAlpha = 0.28;
  const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, c); g.addColorStop(1, shade(c, -0.35));
  rr(x, X, Y, W, H, 22, g, st.correct ? '#ffffff' : null, st.correct ? 8 : 0);
  if (st.correct) { x.shadowColor = '#fff'; x.shadowBlur = 30; rr(x, X, Y, W, H, 22, null, '#ffffff', 6); x.shadowBlur = 0; }
  rr(x, X + 16, Y + H / 2 - 40, 80, 80, 40, 'rgba(0,0,0,0.25)');
  fitT(x, SHAPES[i], X + 56, Y + H / 2 + 4, 70, 50, '#fff', 900, 'center', SANS);
  x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 8;
  fitT(x, text, X + 120, Y + H / 2 + 3, W - (st.count != null ? 250 : 150), 48, '#fff', 800, 'left', SANS);
  x.shadowBlur = 0;
  if (st.count != null) { rr(x, X + W - 120, Y + H / 2 - 32, 100, 64, 20, 'rgba(0,0,0,.3)'); fitT(x, String(st.count), X + W - 70, Y + H / 2 + 3, 90, 44, '#fff', IT, 'center', KAN); }
  if (st.ghosts) fitT(x, '👻'.repeat(Math.min(3, st.ghosts)) + (st.ghosts > 3 ? ` ${st.ghosts}` : ''), X + W - 30, Y + 30, 200, 32, '#fff', 700, 'right', SANS);
  x.restore();
}
export function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; }
export function timerRing(x, cx, cy, r, frac, secs) {
  x.lineWidth = r * 0.18; x.strokeStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
  const col = secs <= 5 ? RED : frac < 0.5 ? GOLD : CYAN;
  x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 20; x.lineCap = 'round';
  x.beginPath(); x.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.0001, frac)); x.stroke(); x.shadowBlur = 0;
  fitT(x, String(Math.ceil(secs)), cx, cy + 4, r * 1.5, r * 0.95, '#fff', IT, 'center', KAN);
}
export { PINK, CYAN, GOLD, GREEN, RED, INK, DIM, IT, fmtN };
