// Flagged: canvas artwork for the Northshore College staff workroom and the close-up panels.
import { rng, noiseFill, rr, T, fitT, wrap, UI, HAND, MONO } from './util.js';
import * as D from './data.js';

// ---------------------------------------------------------------- palette (a fictional college: deep teal and coral)
export const TEALD = '#0f4c5c', CORAL = '#e36414', SAND = '#f4efe6', INK = '#1d2b33';
export const NAVY = '#0f4c5c', TEAL = '#1b8a9e', MINT = '#4fb39a', GOLD = '#d69a0f', PALE = '#f2f5f7';
export const HEAD = "'Segoe UI Black', 'Arial Black', 'Segoe UI', Arial, sans-serif";

// The Northshore College logo: a wave in a circle and the name. Fictional.
export function drawCollegeLogo(x, X, Y, W, light = false) {
  const r = W * 0.18, cx = X + r, cy = Y + r;
  x.save();
  x.fillStyle = light ? '#ffffff' : TEALD; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  x.strokeStyle = light ? TEALD : '#ffffff'; x.lineWidth = r * 0.16; x.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    x.beginPath(); const yy = cy - r * 0.1 + k * r * 0.38;
    x.moveTo(cx - r * 0.62, yy); x.bezierCurveTo(cx - r * 0.3, yy - r * 0.42, cx, yy + r * 0.3, cx + r * 0.62, yy - r * 0.2); x.stroke();
  }
  x.fillStyle = CORAL; x.beginPath(); x.arc(cx + r * 0.36, cy - r * 0.46, r * 0.14, 0, 7); x.fill();
  fitT(x, 'NORTHSHORE', X + 2 * r + W * 0.05, cy - r * 0.12, W - 2 * r - W * 0.05, r * 0.62, light ? '#ffffff' : TEALD, 900, 'left', HEAD);
  fitT(x, 'COLLEGE', X + 2 * r + W * 0.05, cy + r * 0.5, W - 2 * r - W * 0.05, r * 0.44, CORAL, 800, 'left');
  x.restore();
}

// ---------------------------------------------------------------- room surfaces
export function drawWall(x, w, h) { noiseFill(x, w, h, '#dfe6e6', 7, 3); }
export function drawAccentWall(x, w, h) { noiseFill(x, w, h, '#2f6f7c', 8, 4); }
export function drawCarpet(x, w, h) { // carpet tiles, quarter-turned
  const R = rng(5), n = 4, s = w / n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const t = R(), base = [52 + t * 10, 60 + t * 10, 68 + t * 12];
    x.fillStyle = `rgb(${base.map((v) => v | 0).join(',')})`; x.fillRect(c * s, r * s, s, s);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${R() * 0.07})`; const hor = (r + c) % 2; x.fillRect(c * s + R() * s, r * s + R() * s, hor ? 6 : 1.5, hor ? 1.5 : 6); }
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2; x.strokeRect(c * s, r * s, s, s);
  }
}
export function drawCeiling(x, w, h) { // suspended ceiling tiles
  noiseFill(x, w, h, '#eceeee', 6, 2);
  x.strokeStyle = '#b8bfc2'; x.lineWidth = 6;
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, h); x.stroke(); x.beginPath(); x.moveTo(0, i * h / 4); x.lineTo(w, i * h / 4); x.stroke(); }
}
export function drawWood(x, w, h, base = '#b88b5a') {
  noiseFill(x, w, h, base, 14, 6);
  const R = rng(12);
  for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(${R() < 0.5 ? '60,35,15' : '220,180,130'},${0.05 + R() * 0.08})`; x.lineWidth = 1 + R() * 3; const y0 = R() * h; x.beginPath(); x.moveTo(0, y0); for (let xx = 0; xx <= w; xx += 40) x.lineTo(xx, y0 + Math.sin(xx * 0.01 + i) * 5); x.stroke(); }
}
export function drawWindow(x, w, h) { // the campus at night through the window
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1526'); g.addColorStop(0.65, '#1b2a44'); g.addColorStop(1, '#2a3346');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const R = rng(17);
  for (let i = 0; i < 9; i++) { // other buildings
    const bx = i * w / 9 + R() * 20, bw = w / 9 - 10, bh = h * (0.25 + R() * 0.3);
    x.fillStyle = '#121b2b'; x.fillRect(bx, h - bh, bw, bh);
    for (let k = 0; k < 18; k++) if (R() < 0.45) { x.fillStyle = R() < 0.8 ? 'rgba(255,214,140,0.85)' : 'rgba(170,210,255,0.8)'; x.fillRect(bx + 6 + (k % 3) * (bw - 12) / 3, h - bh + 10 + Math.floor(k / 3) * 22, (bw - 12) / 3 - 6, 12); }
  }
  for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(255,220,160,0.9)'; x.beginPath(); x.arc(w * (0.1 + i * 0.27), h * 0.86, 4, 0, 7); x.fill(); x.fillStyle = 'rgba(255,220,160,0.12)'; x.beginPath(); x.arc(w * (0.1 + i * 0.27), h * 0.86, 40, 0, 7); x.fill(); }
  // frame bars
  x.fillStyle = '#c8ced2'; x.fillRect(w / 2 - 6, 0, 12, h); x.fillRect(0, h * 0.42, w, 10);
}
export function drawPoster(x, w, h, k) {
  const P = [
    ['#0f4c5c', '#ffffff', 'BE CURIOUS', 'Learning together at Northshore'],
    ['#e36414', '#ffffff', 'YOUR WORK, YOUR WORDS', 'Ask before you use AI on an assignment'],
    ['#f4efe6', '#0f4c5c', 'DATA PROTECTION', 'Think before you paste'],
  ][k % 3];
  x.fillStyle = P[0]; x.fillRect(0, 0, w, h);
  drawCollegeLogo(x, w * 0.1, h * 0.06, w * 0.8, P[0] !== '#f4efe6');
  wrap(x, P[2], w / 2, h * 0.5, w * 0.84, w * 0.11, w * 0.125, P[1], 900, HEAD, 'center');
  wrap(x, P[3], w / 2, h * 0.82, w * 0.8, w * 0.055, w * 0.07, P[1], 500, UI, 'center');
}

// ---------------------------------------------------------------- the timer screen on the front wall
export function drawTimerScreen(x, w, h, text, col = '#ffffff', label = 'COMMITTEE MEETS IN') {
  x.fillStyle = '#0d1a20'; x.fillRect(0, 0, w, h);
  x.fillStyle = TEALD; x.fillRect(0, 0, w, h * 0.26);
  fitT(x, label, w / 2, h * 0.14, w * 0.9, h * 0.13, '#ffffff', 700, 'center');
  x.shadowColor = col; x.shadowBlur = 12;
  fitT(x, text, w / 2, h * 0.64, w * 0.86, h * 0.48, col, 800, 'center', MONO);
  x.shadowBlur = 0;
}

// ---------------------------------------------------------------- the whiteboard: the ethical risk map
export function drawWhiteboard(x, w, h, placed = {}) {
  x.fillStyle = '#fbfcfc'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(120,140,150,${0.02 + Math.random() * 0.03})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 80 + Math.random() * 200, 10 + Math.random() * 30, Math.random(), 0, 7); x.fill(); }
  x.strokeStyle = '#aab3b8'; x.lineWidth = 18; x.strokeRect(9, 9, w - 18, h - 18);
  fitT(x, 'ETHICAL RISK MAP', 60, 76, w * 0.5, 54, '#1d4fa0', 400, 'left', HAND);
  fitT(x, 'AI at Northshore: what could go wrong, and what we do about it', 60, 128, w * 0.6, 30, '#33424d', 400, 'left', HAND);
  // the risk columns
  const cols = D.RISKS, cw = (w - 120) / cols.length;
  cols.forEach((r, i) => {
    const X = 60 + i * cw;
    x.strokeStyle = r.col; x.lineWidth = 4; x.strokeRect(X + 6, 170, cw - 12, h - 220);
    wrap(x, r.name, X + cw / 2, 206, cw - 24, 26, 30, r.col, 400, HAND, 'center');
    let y = 280;
    D.USES.forEach(([name], u) => {
      if (placed[u] !== r.id) return;
      x.save(); x.translate(X + cw / 2, y + 50); x.rotate(((u * 37) % 7 - 3) * 0.01);
      x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(-cw / 2 + 18, -44, cw - 30, 96);
      x.fillStyle = ['#fff3a6', '#ffd2e0', '#c9f0d8', '#cfe6ff', '#ffe0b0', '#e6d8ff', '#d8f3ff'][u]; x.fillRect(-cw / 2 + 14, -48, cw - 30, 96);
      wrap(x, name, 0, -12, cw - 50, 24, 27, '#2a2a2a', 400, HAND, 'center');
      x.restore();
      y += 112;
    });
  });
}

// ---------------------------------------------------------------- the notice board: decision cards
export function drawNotice(x, w, h, done = {}) {
  noiseFill(x, w, h, '#b88a58', 30, 11);
  const R = rng(23);
  for (let i = 0; i < 2000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '90,55,25' : '230,190,140'},${R() * 0.25})`; x.fillRect(R() * w, R() * h, 3, 3); }
  x.strokeStyle = '#5a5f63'; x.lineWidth = 24; x.strokeRect(12, 12, w - 24, h - 24);
  rr(x, w * 0.24, 36, w * 0.52, 110, 6, '#fbf7ee');
  fitT(x, 'SHOULD AI BE USED HERE?', w / 2, 78, w * 0.48, 40, TEALD, 800, 'center');
  fitT(x, 'decide, and say why', w / 2, 122, w * 0.3, 28, CORAL, 400, 'center', HAND);
  D.CARDS.forEach(([q], i) => {
    const nc = D.CARDS.length <= 4 ? 2 : 4, c = i % nc, r = Math.floor(i / nc), cw = (w - 120) / nc, chh = (h - 220) / 2;
    const X = 60 + c * cw + (R() - 0.5) * 14, Y = 180 + r * chh + (R() - 0.5) * 12;
    x.save(); x.translate(X + cw / 2, Y + chh / 2); x.rotate((R() - 0.5) * 0.07);
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(-cw / 2 + 22, -chh / 2 + 22, cw - 30, chh - 30);
    x.fillStyle = '#ffffff'; x.fillRect(-cw / 2 + 15, -chh / 2 + 15, cw - 30, chh - 30);
    x.fillStyle = '#d64545'; x.fillRect(-cw / 2 + 15, -chh / 2 + 15, cw - 30, 10);
    x.fillStyle = '#c0392b'; x.beginPath(); x.arc(0, -chh / 2 + 32, 10, 0, 7); x.fill();
    const n = wrap(x, q, 0, 0, cw - 70, 30, 36, null, 400, HAND);
    wrap(x, q, 0, -((n - 1) * 36) / 2 - (done[i] !== undefined ? 20 : 0), cw - 70, 30, 36, '#2a2a2a', 400, HAND, 'center');
    if (done[i] !== undefined) { const d = done[i]; rr(x, -cw / 2 + 40, chh / 2 - 74, cw - 80, 42, 21, ['#2f7a4e', '#c98a12', '#b8322b'][d]); fitT(x, ['USE IT', 'WITH CHECKS', "DON'T"][d], 0, chh / 2 - 52, cw - 110, 24, '#ffffff', 800, 'center'); }
    x.restore();
  });
}

// ---------------------------------------------------------------- the flipchart: SWOT
export function drawFlipchart(x, w, h, placed = {}) {
  x.fillStyle = '#fdfdfb'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#d0d4d6'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(w * (0.1 + i * 0.1), 14, 8, 0, 7); x.fill(); }
  fitT(x, 'SWOT: AI at Northshore', w / 2, 80, w * 0.86, 56, TEALD, 400, 'center', HAND);
  const qw = (w - 80) / 2, qh = (h - 160) / 2;
  D.SWOT.forEach((q, i) => {
    const X = 40 + (i % 2) * qw, Y = 130 + Math.floor(i / 2) * qh;
    x.strokeStyle = q.col; x.lineWidth = 5; x.strokeRect(X + 8, Y + 8, qw - 16, qh - 16);
    fitT(x, q.name, X + 30, Y + 52, qw - 60, 42, q.col, 400, 'left', HAND);
    let y = Y + 100;
    D.SWOT_ITEMS.forEach(([t, k], j) => { if (placed[j] !== k || k !== q.id) return; y += wrap(x, '• ' + t, X + 30, y, qw - 60, 24, 28, '#2a2a2a', 400, HAND) * 28 + 6; });
  });
}

// ---------------------------------------------------------------- small props
export function drawFolderSpine(x, w, h, label, col) {
  x.fillStyle = col; x.fillRect(0, 0, w, h);
  x.fillStyle = '#ffffff'; x.fillRect(w * 0.1, h * 0.2, w * 0.8, h * 0.45);
  wrap(x, label, w / 2, h * 0.3, w * 0.72, w * 0.16, w * 0.19, '#1d2b33', 800, UI, 'center');
}
export function drawBriefSheet(x, w, h) {
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
  drawCollegeLogo(x, w * 0.08, h * 0.04, w * 0.5);
  fitT(x, D.BRIEF.title, w * 0.08, h * 0.24, w * 0.84, h * 0.06, '#1d2b33', 800);
  for (let i = 0; i < 14; i++) { x.fillStyle = '#c9d0d4'; x.fillRect(w * 0.08, h * (0.32 + i * 0.045), w * (0.5 + ((i * 37) % 30) / 100), h * 0.012); }
  x.strokeStyle = '#d64545'; x.lineWidth = w * 0.012; x.beginPath(); x.ellipse(w * 0.7, h * 0.86, w * 0.2, h * 0.06, -0.1, 0, 7); x.stroke();
  fitT(x, 'AI??', w * 0.7, h * 0.865, w * 0.3, h * 0.05, '#d64545', 400, 'center', HAND);
}
export function drawClock(x, w, h, date) {
  const c = w / 2;
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(c, c, c * 0.98, 0, 7); x.fill();
  x.strokeStyle = '#2b3236'; x.lineWidth = w * 0.05; x.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2; x.lineWidth = w * 0.025;
    x.beginPath(); x.moveTo(c + Math.sin(a) * c * 0.84, c - Math.cos(a) * c * 0.84); x.lineTo(c + Math.sin(a) * c * 0.72, c - Math.cos(a) * c * 0.72); x.stroke();
  }
  fitT(x, 'NORTHSHORE', c, c * 1.42, c * 0.9, w * 0.07, TEALD, 800, 'center');
  const hand = (a, len, lw, col) => { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len); x.stroke(); };
  const s = date.getSeconds(), m = date.getMinutes() + s / 60, hr = (date.getHours() % 12) + m / 60;
  hand(hr / 12 * Math.PI * 2, c * 0.5, w * 0.04, '#2b3236');
  hand(m / 60 * Math.PI * 2, c * 0.72, w * 0.028, '#2b3236');
  hand(s / 60 * Math.PI * 2, c * 0.78, w * 0.012, CORAL);
}
export function drawLaptopIdle(x, w, h, title) {
  x.fillStyle = '#0f2a33'; x.fillRect(0, 0, w, h);
  x.fillStyle = TEALD; x.fillRect(0, 0, w, h * 0.16);
  fitT(x, title, 20, h * 0.08, w - 40, h * 0.08, '#ffffff', 700);
  for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(20, h * (0.24 + i * 0.11), w * (0.5 + ((i * 29) % 40) / 100), h * 0.05); }
}
