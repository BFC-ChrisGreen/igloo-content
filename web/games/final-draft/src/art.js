// Final Draft: canvas artwork for Ellie's project room at Northshore College and the close-up panels.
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
export function drawAccentWall(x, w, h) { noiseFill(x, w, h, '#33406a', 8, 4); }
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
    ['#0f4c5c', '#ffffff', 'POSTER EVENT', 'Final-year projects · after 26 April'],
    ['#e36414', '#ffffff', 'YOUR WORK, YOUR WORDS', 'Declare any AI use, every time'],
    ['#f4efe6', '#0f4c5c', 'BACK IT UP', 'Two copies. One not on your laptop.'],
  ][k % 3];
  x.fillStyle = P[0]; x.fillRect(0, 0, w, h);
  drawCollegeLogo(x, w * 0.1, h * 0.06, w * 0.8, P[0] !== '#f4efe6');
  wrap(x, P[2], w / 2, h * 0.5, w * 0.84, w * 0.11, w * 0.125, P[1], 900, HEAD, 'center');
  wrap(x, P[3], w / 2, h * 0.82, w * 0.8, w * 0.055, w * 0.07, P[1], 500, UI, 'center');
}

// ---------------------------------------------------------------- the timer screen on the front wall
export function drawTimerScreen(x, w, h, text, col = '#ffffff', label = 'DRAFT DUE IN') {
  x.fillStyle = '#0d1a20'; x.fillRect(0, 0, w, h);
  x.fillStyle = TEALD; x.fillRect(0, 0, w, h * 0.26);
  fitT(x, label, w / 2, h * 0.14, w * 0.9, h * 0.13, '#ffffff', 700, 'center');
  x.shadowColor = col; x.shadowBlur = 12;
  fitT(x, text, w / 2, h * 0.64, w * 0.86, h * 0.48, col, 800, 'center', MONO);
  x.shadowBlur = 0;
}

// ---------------------------------------------------------------- the whiteboard: Ellie's dissertation timeline
// k: how many milestones are in place (in date order)
const markerBg = (x, w, h) => {
  x.fillStyle = '#fbfcfc'; x.fillRect(0, 0, w, h);
  const R = rng(9);
  for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(120,140,150,${0.02 + R() * 0.03})`; x.beginPath(); x.ellipse(R() * w, R() * h, 80 + R() * 200, 10 + R() * 30, R(), 0, 7); x.fill(); }
  x.strokeStyle = '#aab3b8'; x.lineWidth = 18; x.strokeRect(9, 9, w - 18, h - 18);
};
export function drawWhiteboard(x, w, h, k = 0) {
  markerBg(x, w, h);
  fitT(x, 'MY DISSERTATION YEAR', 60, 76, w * 0.5, 54, '#1d4fa0', 400, 'left', HAND);
  wrap(x, D.PROJECT, 60, 124, w * 0.62, 26, 30, '#33424d', 400, HAND);
  const n = D.MILESTONES.length, y0 = h * 0.58, x0 = 110, x1 = w - 110, step = (x1 - x0) / (n - 1);
  x.strokeStyle = '#1d2b33'; x.lineWidth = 6; x.beginPath(); x.moveTo(x0 - 40, y0); x.lineTo(x1 + 40, y0); x.stroke();
  x.beginPath(); x.moveTo(x1 + 40, y0); x.lineTo(x1 + 10, y0 - 20); x.moveTo(x1 + 40, y0); x.lineTo(x1 + 10, y0 + 20); x.stroke();
  D.MILESTONES.forEach(([what, date], i) => {
    const X = x0 + i * step, up = i % 2 === 0, now = i === 6;
    x.fillStyle = i < k ? (now ? CORAL : '#1d4fa0') : '#c3cbd0'; x.beginPath(); x.arc(X, y0, 16, 0, 7); x.fill();
    if (i >= k) { fitT(x, '?', X, up ? y0 - 70 : y0 + 74, step - 20, 40, '#b0b8bd', 400, 'center', HAND); return; }
    fitT(x, date, X, up ? y0 - 44 : y0 + 50, step - 10, 30, now ? CORAL : '#b8322b', 400, 'center', HAND);
    const ty = up ? y0 - 190 : y0 + 86;
    x.save(); x.translate(X, ty + 60); x.rotate(((i * 37) % 7 - 3) * 0.012);
    x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(-step / 2 + 14, -56, step - 20, 114);
    x.fillStyle = now ? '#ffd2b8' : ['#fff3a6', '#c9f0d8', '#cfe6ff', '#e6d8ff'][i % 4]; x.fillRect(-step / 2 + 10, -60, step - 20, 114);
    const nn = wrap(x, what, 0, 0, step - 44, 25, 28, null, 400, HAND);
    wrap(x, what, 0, -((nn - 1) * 28) / 2 - 2, step - 44, 25, 28, '#2a2a2a', 400, HAND, 'center');
    x.restore();
  });
  if (k >= 7) { x.strokeStyle = CORAL; x.lineWidth = 5; x.beginPath(); x.ellipse(x0 + 6 * step, y0, 60, 40, 0, 0, 7); x.stroke(); fitT(x, 'TONIGHT!', x0 + 6 * step + 10, y0 + 260, 200, 34, CORAL, 400, 'center', HAND); }
}

// ---------------------------------------------------------------- the notice board: the literature
// done: source index -> type index
export function drawNotice(x, w, h, done = {}) {
  noiseFill(x, w, h, '#b88a58', 30, 11);
  const R = rng(23);
  for (let i = 0; i < 2000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '90,55,25' : '230,190,140'},${R() * 0.25})`; x.fillRect(R() * w, R() * h, 3, 3); }
  x.strokeStyle = '#5a5f63'; x.lineWidth = 24; x.strokeRect(12, 12, w - 24, h - 24);
  rr(x, w * 0.26, 36, w * 0.48, 100, 6, '#fbf7ee');
  fitT(x, 'LITERATURE REVIEW: SOURCES', w / 2, 76, w * 0.44, 38, TEALD, 800, 'center');
  fitT(x, 'which can I trust?', w / 2, 114, w * 0.3, 26, CORAL, 400, 'center', HAND);
  const cols = 4, cw = (w - 120) / cols, chh = (h - 200) / 2;
  D.SOURCES.forEach(([t], i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const X = 60 + c * cw + (r ? cw / 2 : 0) + (R() - 0.5) * 14, Y = 170 + r * chh + (R() - 0.5) * 12;
    x.save(); x.translate(X + cw / 2, Y + chh / 2); x.rotate((R() - 0.5) * 0.07);
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(-cw / 2 + 22, -chh / 2 + 22, cw - 30, chh - 30);
    x.fillStyle = '#ffffff'; x.fillRect(-cw / 2 + 15, -chh / 2 + 15, cw - 30, chh - 30);
    for (let l = 0; l < 3; l++) { x.fillStyle = '#d9dee1'; x.fillRect(-cw / 2 + 40, chh / 2 - 100 + l * 16, (cw - 80) * (0.9 - l * 0.2), 6); }
    x.fillStyle = '#c0392b'; x.beginPath(); x.arc(0, -chh / 2 + 32, 10, 0, 7); x.fill();
    const n = wrap(x, t, 0, 0, cw - 70, 24, 29, null, 400, HAND);
    wrap(x, t, 0, -chh / 2 + 80, cw - 70, 24, 29, '#2a2a2a', 400, HAND, 'center');
    if (done[i] !== undefined) { const d = done[i]; rr(x, -cw / 2 + 36, chh / 2 - 64, cw - 72, 40, 20, ['#2f7a4e', '#c98a12', '#b8322b'][d]); fitT(x, ['STRONG', 'WITH CARE', "DON'T RELY"][d], 0, chh / 2 - 43, cw - 100, 22, '#ffffff', 800, 'center'); }
    x.restore();
  });
}

// ---------------------------------------------------------------- the flipchart: the pilot study
// fixed: pilot finding index -> true
export function drawFlipchart(x, w, h, fixed = {}) {
  x.fillStyle = '#fdfdfb'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#d0d4d6'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(w * (0.1 + i * 0.1), 14, 8, 0, 7); x.fill(); }
  fitT(x, 'PILOT STUDY: what went wrong', w / 2, 78, w * 0.88, 50, TEALD, 400, 'center', HAND);
  fitT(x, '5 people · 1 afternoon', w / 2, 126, w * 0.6, 30, '#6b7680', 400, 'center', HAND);
  let y = 190;
  D.PILOT.forEach(([t], i) => {
    const ok = fixed[i];
    const n = wrap(x, t, 90, y, w - 140, 26, 31, ok ? '#8a959d' : '#2a2a2a', 400, HAND);
    x.fillStyle = ok ? '#2f7a4e' : '#b8322b';
    fitT(x, ok ? '✓' : '✗', 50, y + 4, 40, 40, x.fillStyle, 400, 'center', HAND);
    if (ok) { x.strokeStyle = 'rgba(47,122,78,0.6)'; x.lineWidth = 3; for (let l = 0; l < n; l++) { x.beginPath(); x.moveTo(90, y - 8 + l * 31); x.lineTo(w - 60, y - 8 + l * 31); x.stroke(); } }
    y += n * 31 + 34;
  });
}

// Ellie's poster for the poster event. hl: the section the examiner is asking about
export function drawEllieposter(x, X, Y, W, H, hl = '') {
  rr(x, X, Y, W, H, 8, '#ffffff', '#c9d2d8', 2);
  x.fillStyle = '#33406a'; x.fillRect(X, Y, W, H * 0.13);
  fitT(x, 'CatchIt: can a game teach staff to spot phishing?', X + W / 2, Y + H * 0.05, W - 30, H * 0.04, '#ffffff', 800, 'center');
  fitT(x, 'Ellie · BSc (Hons) Computer Science and Digital Technologies', X + W / 2, Y + H * 0.1, W - 30, H * 0.022, '#d6dcf0', 500, 'center');
  const S = [['lit', 'Literature', 0, 0], ['ethics', 'Ethics', 1, 0], ['sample', 'Method and sample', 0, 1], ['results', 'Results', 1, 1], ['demo', 'The app', 0, 2], ['reflect', 'Reflection', 1, 2]];
  const cw = (W - 30) / 2, ch = (H * 0.87 - 40) / 3;
  S.forEach(([id, name, c, r]) => {
    const sx = X + 10 + c * (cw + 10), sy = Y + H * 0.13 + 10 + r * (ch + 10), on = id === hl;
    rr(x, sx, sy, cw, ch, 6, on ? '#fff1e6' : '#f4f6f8', on ? CORAL : null, on ? 4 : 0);
    fitT(x, name, sx + 10, sy + 18, cw - 20, 15, on ? CORAL : '#33406a', 800);
    if (id === 'results') { [[0.58, 0.79], [0.6, 0.66]].forEach(([a, b], k) => { const bx = sx + 20 + k * (cw / 2 - 6); x.fillStyle = '#c3cbd0'; x.fillRect(bx, sy + ch - 10 - a * (ch - 40), 18, a * (ch - 40)); x.fillStyle = k ? '#8a959d' : '#33406a'; x.fillRect(bx + 22, sy + ch - 10 - b * (ch - 40), 18, b * (ch - 40)); }); fitT(x, 'app · slides', sx + cw - 10, sy + 18, cw / 2, 12, '#5e6872', 500, 'right'); }
    else if (id === 'demo') { rr(x, sx + 14, sy + 30, cw - 28, ch - 40, 6, '#1d2b33'); rr(x, sx + 24, sy + 40, (cw - 48) * 0.55, ch - 60, 4, '#ffffff'); fitT(x, 'Phish or fine?', sx + 30, sy + 52, (cw - 48) * 0.5, 11, '#1d2b33', 700); }
    else for (let l = 0; l < 4; l++) { x.fillStyle = '#d3d9de'; x.fillRect(sx + 12, sy + 34 + l * 12, (cw - 24) * (0.9 - (l % 3) * 0.15), 5); }
  });
}

// ---------------------------------------------------------------- small props
export function drawFolderSpine(x, w, h, label, col) {
  x.fillStyle = col; x.fillRect(0, 0, w, h);
  x.fillStyle = '#ffffff'; x.fillRect(w * 0.1, h * 0.2, w * 0.8, h * 0.45);
  wrap(x, label, w / 2, h * 0.3, w * 0.72, w * 0.16, w * 0.19, '#1d2b33', 800, UI, 'center');
}
export function drawBriefSheet(x, w, h) { // Ellie's ethics form, with her supervisor's red pen
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
  drawCollegeLogo(x, w * 0.08, h * 0.04, w * 0.5);
  fitT(x, 'Ethical approval form', w * 0.08, h * 0.22, w * 0.84, h * 0.055, '#1d2b33', 800);
  for (let i = 0; i < 14; i++) { x.fillStyle = '#c9d0d4'; x.fillRect(w * 0.08, h * (0.3 + i * 0.045), w * (0.5 + ((i * 37) % 30) / 100), h * 0.012); }
  x.strokeStyle = '#d64545'; x.lineWidth = w * 0.012;
  for (const [cx, cy] of [[0.62, 0.36], [0.5, 0.58], [0.66, 0.78]]) { x.beginPath(); x.ellipse(w * cx, h * cy, w * 0.22, h * 0.04, -0.1, 0, 7); x.stroke(); }
  fitT(x, 'Not ethical yet! N.K.', w * 0.56, h * 0.93, w * 0.7, h * 0.045, '#d64545', 400, 'center', HAND);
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
