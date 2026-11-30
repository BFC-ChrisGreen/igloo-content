// The battle map projected on the floor, plus the token state the DM panel edits.
import * as THREE from 'three';
import { canvasTex, redraw, rng } from './util.js';
import { HEROES, MONSTERS, MAPS } from './data.js';

const N = 12, FLOORY = -1.59, RADIUS = 3.15;
export function createMap(parent) {
  const tex = canvasTex(1024, 1024);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) });
  const plane = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 72), mat);
  plane.rotation.x = -Math.PI / 2; plane.position.y = FLOORY; plane.renderOrder = 5; parent.add(plane);
  const M = {
    on: false, k: 0, mapId: 'hall', heroesIn: new Set(HEROES.map((h) => h.id)), tokens: {}, sel: null, active: null, dirty: true, t: 0,
  };
  const cellPx = (size, mini) => { const half = (size / 2) * (mini ? 0.96 : 0.707 * 0.985); return { x0: size / 2 - half, s: (half * 2) / N }; };
  M.partySize = () => Math.max(2, Math.min(4, M.heroesIn.size));
  M.reset = (mapId = M.mapId) => {
    const D = MAPS[mapId], toks = [];
    HEROES.filter((h) => M.heroesIn.has(h.id)).forEach((h, i) => { const [x, y] = D.heroes[i]; toks.push({ id: h.id, hero: true, name: h.name, label: h.name[0], colour: h.colour, ink: '#fff', x, y, hp: h.hp, max: h.hp, ac: h.ac, init: h.init, cond: [] }); });
    const counts = {};
    for (const [type, x, y] of D.monsters[M.partySize()]) toks.push(monster(type, x, y, counts, mapId));
    M.tokens[mapId] = toks; M.sel = null; M.active = null; M.dirty = true;
  };
  function monster(type, x, y, counts, mapId) {
    const m = MONSTERS[type]; counts[type] = (counts[type] || 0) + 1;
    const hp = type === 'king' && MAPS[mapId].kingHp?.[M.partySize()] ? MAPS[mapId].kingHp[M.partySize()] : m.hp;
    const n = counts[type], multi = type !== 'king';
    return { id: `${type}${n}_${Math.random().toString(36).slice(2, 6)}`, type, hero: false, name: multi ? `${m.name} ${n}` : m.name, label: multi ? `${m.short}${n}` : m.short, colour: m.colour, ink: m.ink, x, y, hp, max: hp, ac: m.ac, init: m.init, cond: [], big: m.big };
  }
  M.list = () => M.tokens[M.mapId] || (M.reset(), M.tokens[M.mapId]);
  M.byId = (id) => M.list().find((t) => t.id === id);
  M.setMap = (id) => { M.mapId = id; M.list(); M.dirty = true; };
  M.occupied = (x, y) => M.list().find((t) => t.x === x && t.y === y && !t.gone);
  M.cell = (x, y) => (MAPS[M.mapId].rows[y] || '')[x] || '.';
  M.move = (id, x, y) => { const t = M.byId(id); if (!t || x < 0 || y < 0 || x >= N || y >= N || M.occupied(x, y)) return false; t.x = x; t.y = y; M.dirty = true; return true; };
  M.add = (type) => {
    const counts = {}; M.list().forEach((t) => { if (t.type === type) counts[type] = Math.max(counts[type] || 0, parseInt(t.label.replace(/\D/g, '')) || 1); });
    const near = M.byId(M.sel) || M.list().find((t) => t.id === 'wren') || { x: 6, y: 6 };
    for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = near.x + dx, y = near.y + dy;
      if (x >= 0 && y >= 0 && x < N && y < N && !M.occupied(x, y) && '.d'.includes(M.cell(x, y))) { const t = monster(type, x, y, counts, M.mapId); M.list().push(t); M.sel = t.id; M.dirty = true; return t; }
    }
    return null;
  };
  M.remove = (id) => { const L = M.list(), i = L.findIndex((t) => t.id === id); if (i >= 0) L.splice(i, 1); if (M.sel === id) M.sel = null; M.dirty = true; };

  // ---------------------------------------------------------------- drawing (floor and the DM's mini-map share it)
  const R = rng(5), noise = Array.from({ length: 400 }, () => [R(), R(), R()]);
  M.draw = (x, size, opts = {}) => {
    const { x0, s } = cellPx(size, opts.mini), D = MAPS[M.mapId], t = M.t;
    if (!opts.mini) { const g = x.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size / 2); g.addColorStop(0, '#1e1c1a'); g.addColorStop(1, 'rgba(10,10,12,0)'); x.fillStyle = g; x.fillRect(0, 0, size, size); }
    else { x.fillStyle = '#16140f'; x.fillRect(0, 0, size, size); }
    for (let y = 0; y < N; y++) for (let c = 0; c < N; c++) {
      const ch = D.rows[y][c], X = x0 + c * s, Y = x0 + y * s;
      x.fillStyle = ch === 'd' || ch === 't' || ch === 'T' ? '#5a5248' : (c + y) % 2 ? '#47423a' : '#4c463e'; x.fillRect(X, Y, s, s);
    }
    for (const [a, b, k] of noise) { x.fillStyle = `rgba(0,0,0,${k * 0.12})`; x.fillRect(x0 + a * s * N, x0 + b * s * N, s * 0.25, s * 0.25); }
    const at = (c, y) => [x0 + c * s, x0 + y * s];
    const drawn = new Set();
    for (let y = 0; y < N; y++) for (let c = 0; c < N; c++) {
      const ch = D.rows[y][c], [X, Y] = at(c, y), key = c + ',' + y;
      if (drawn.has(key)) continue;
      if (ch === 'a') { x.fillStyle = '#121010'; x.beginPath(); x.roundRect(X + s * 0.1, Y + s * 0.1, s * 0.8, s * 0.8, s * 0.2); x.fill(); x.fillStyle = '#8a8070'; x.beginPath(); x.arc(X + s / 2, Y + s / 2, s * 0.14, 0, 7); x.fill(); }
      if (ch === 'C') { const tall = D.rows[y + 1]?.[c] === 'C'; drawn.add(c + ',' + (y + 1)); x.fillStyle = '#8a8478'; x.beginPath(); x.roundRect(X + s * 0.12, Y + s * 0.08, s * 0.76, s * (tall ? 1.84 : 0.84), s * 0.12); x.fill(); x.strokeStyle = '#3a342c'; x.lineWidth = s * 0.05; x.stroke(); x.beginPath(); x.moveTo(X + s / 2, Y + s * 0.3); x.lineTo(X + s / 2, Y + s * (tall ? 1.6 : 0.7)); x.moveTo(X + s * 0.3, Y + s * 0.55); x.lineTo(X + s * 0.7, Y + s * 0.55); x.stroke(); }
      if (ch === 'A') { drawn.add((c + 1) + ',' + y); drawn.add(c + ',' + (y + 1)); drawn.add((c + 1) + ',' + (y + 1)); x.fillStyle = '#a89c88'; x.fillRect(X + s * 0.08, Y + s * 0.08, s * 1.84, s * 1.84); x.strokeStyle = '#3a342c'; x.lineWidth = s * 0.06; x.strokeRect(X + s * 0.08, Y + s * 0.08, s * 1.84, s * 1.84); x.fillStyle = '#c0b8a8'; x.beginPath(); x.arc(X + s, Y + s * 0.85, s * 0.42, 0, 7); x.fill(); x.fillStyle = '#e02030'; x.beginPath(); x.arc(X + s, Y + s * 1.35, s * 0.13, 0, 7); x.fill(); }
      if (ch === 'B') { const g = x.createRadialGradient(X + s / 2, Y + s / 2, 0, X + s / 2, Y + s / 2, s * 0.6); g.addColorStop(0, `rgba(140,255,170,${0.8 + Math.sin(t * 6 + c) * 0.15})`); g.addColorStop(1, 'rgba(60,200,100,0)'); x.fillStyle = g; x.fillRect(X - s * 0.2, Y - s * 0.2, s * 1.4, s * 1.4); x.strokeStyle = '#2a2624'; x.lineWidth = s * 0.08; x.beginPath(); x.arc(X + s / 2, Y + s / 2, s * 0.3, 0, 7); x.stroke(); }
      if (ch === 'R') { for (let i = 0; i < 4; i++) { x.fillStyle = ['#6a5a48', '#7a6a56', '#5a4c3e'][i % 3]; x.beginPath(); x.arc(X + s * (0.25 + (i % 2) * 0.5), Y + s * (0.3 + Math.floor(i / 2) * 0.4), s * (0.2 + (i % 3) * 0.04), 0, 7); x.fill(); } }
      if (ch === 'D') { x.fillStyle = y === 0 ? '#d8ccb0' : '#2a2622'; x.fillRect(X, y === 0 ? Y : Y + s * 0.6, s, s * 0.4); }
      if (ch === 'P') { x.fillStyle = '#1a181c'; x.beginPath(); x.arc(X + s / 2, Y + s / 2, s * 0.46, 0, 7); x.fill(); x.strokeStyle = '#5a5660'; x.lineWidth = s * 0.06; x.stroke(); }
      if (ch === 'G') { const tall = D.rows[y + 1]?.[c] === 'G', wide = !tall && D.rows[y][c + 1] === 'G'; if (tall) drawn.add(c + ',' + (y + 1)); if (wide) drawn.add((c + 1) + ',' + y); x.fillStyle = '#050505'; x.fillRect(X + s * 0.1, Y + s * 0.1, s * (wide ? 1.8 : 0.8), s * (tall ? 1.8 : 0.8)); x.strokeStyle = '#7a7468'; x.lineWidth = s * 0.07; x.strokeRect(X + s * 0.1, Y + s * 0.1, s * (wide ? 1.8 : 0.8), s * (tall ? 1.8 : 0.8)); }
      if (ch === 'T') { if (D.rows[y][c + 1] === 'T') drawn.add((c + 1) + ',' + y); x.fillStyle = '#222026'; x.fillRect(X + s * 0.1, Y, s * 1.8, s * 0.85); for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(X + s * (0.2 + i * 0.4), Y); x.lineTo(X + s * (0.35 + i * 0.4), Y - s * 0.0); x.lineTo(X + s * (0.27 + i * 0.4), Y + s * 0.3); x.fill(); } }
    }
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = Math.max(1, s * 0.03);
    for (let i = 0; i <= N; i++) { x.beginPath(); x.moveTo(x0 + i * s, x0); x.lineTo(x0 + i * s, x0 + N * s); x.stroke(); x.beginPath(); x.moveTo(x0, x0 + i * s); x.lineTo(x0 + N * s, x0 + i * s); x.stroke(); }
    x.strokeStyle = '#8a7a5a'; x.lineWidth = s * 0.08; x.strokeRect(x0, x0, s * N, s * N);
    // tokens
    for (const tk of M.list()) {
      if (tk.gone) continue;
      const [X, Y] = at(tk.x, tk.y), cx = X + s / 2, cy = Y + s / 2, r = s * (tk.big ? 0.5 : 0.42);
      const isActive = M.active === tk.id, isSel = M.sel === tk.id && opts.mini;
      if (isActive) { const p = 0.6 + Math.sin(t * 5) * 0.4; const g = x.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.9); g.addColorStop(0, `rgba(255,220,120,${0.8 * p})`); g.addColorStop(1, 'rgba(255,220,120,0)'); x.fillStyle = g; x.fillRect(cx - r * 2, cy - r * 2, r * 4, r * 4); }
      x.globalAlpha = tk.down ? 0.45 : 1;
      x.fillStyle = 'rgba(0,0,0,0.5)'; x.beginPath(); x.arc(cx + s * 0.04, cy + s * 0.06, r, 0, 7); x.fill();
      x.fillStyle = tk.colour; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
      x.lineWidth = s * 0.07; x.strokeStyle = tk.hero ? '#f8f0d8' : '#1a1410'; x.stroke();
      if (tk.type === 'king') { x.fillStyle = '#ffd060'; x.beginPath(); const w = r * 1.1; x.moveTo(cx - w / 2, cy - r * 0.05); for (let i = 0; i <= 4; i++) x.lineTo(cx - w / 2 + (i * w) / 4, cy - r * (i % 2 ? 0.25 : 0.65)); x.lineTo(cx + w / 2, cy - r * 0.05); x.fill(); }
      x.fillStyle = tk.ink; x.font = `800 ${Math.round(r * (tk.label.length > 1 ? 0.75 : 1.05))}px 'Segoe UI', Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(tk.label, cx, cy + (tk.type === 'king' ? r * 0.35 : r * 0.04));
      // health ring
      const f = Math.max(0, tk.hp / tk.max); x.lineWidth = s * 0.06; x.strokeStyle = f > 0.5 ? '#46c46a' : f > 0 ? '#e0a030' : '#a02020';
      x.beginPath(); x.arc(cx, cy, r + s * 0.07, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); x.stroke();
      if (tk.cond.length) { tk.cond.slice(0, 4).forEach((c, i) => { x.fillStyle = { Prone: '#c08040', Restrained: '#a04040', Paralyzed: '#4080e0', Frightened: '#c040c0', Incapacitated: '#808080', Blessed: '#f0d060', Concentrating: '#60c0f0', Bloodied: '#c02020' }[c] || '#fff'; x.beginPath(); x.arc(cx - r * 0.7 + i * r * 0.47, cy + r * 0.95, s * 0.08, 0, 7); x.fill(); }); }
      if (tk.down) { x.strokeStyle = '#e02020'; x.lineWidth = s * 0.08; x.beginPath(); x.moveTo(cx - r * 0.6, cy - r * 0.6); x.lineTo(cx + r * 0.6, cy + r * 0.6); x.moveTo(cx + r * 0.6, cy - r * 0.6); x.lineTo(cx - r * 0.6, cy + r * 0.6); x.stroke(); }
      x.globalAlpha = 1;
      if (isSel) { x.strokeStyle = '#ffffff'; x.lineWidth = s * 0.06; x.setLineDash([s * 0.12, s * 0.08]); x.beginPath(); x.arc(cx, cy, r + s * 0.16, 0, 7); x.stroke(); x.setLineDash([]); }
    }
    if (!opts.mini) { x.fillStyle = 'rgba(232,220,190,0.75)'; x.font = `700 ${Math.round(s * 0.42)}px 'Segoe UI', Arial`; x.textAlign = 'center'; x.fillText('▲ FRONT', size / 2, x0 - s * 0.5); }
  };
  M.cellAt = (px, py, size) => { const { x0, s } = cellPx(size, true); const c = Math.floor((px - x0) / s), r = Math.floor((py - x0) / s); return c >= 0 && r >= 0 && c < N && r < N ? [c, r] : null; };
  M.update = (dt, t) => {
    M.t = t;
    const target = M.on ? 1 : 0; M.k += (target - M.k) * Math.min(1, dt * 4); mat.opacity = M.k; plane.visible = M.k > 0.01;
    if (plane.visible && (M.dirty || ((M.active || MAPS[M.mapId].rows.some((r) => r.includes('B'))) && (M.lastDraw === undefined || t - M.lastDraw > 0.1)))) {
      redraw(tex, (x, w) => { x.clearRect(0, 0, w, w); M.draw(x, w); }); M.dirty = false; M.lastDraw = t;
    }
  };
  M.reset('hall'); M.reset('throne'); M.mapId = 'hall';
  return M;
}
