// Canvas artwork for Blackwood Hall's drawing room.
import { rng, noiseFill, rr, T, fitT, wrap, UI, HAND } from './util.js';

export const SERIF = "'Georgia', 'Times New Roman', serif";

export function drawWallpaper(x, w, h) { // dark green damask
  noiseFill(x, w, h, '#1e3328', 8, 3);
  const motif = (cx, cy, s) => {
    x.save(); x.translate(cx, cy); x.scale(s, s);
    x.fillStyle = 'rgba(160,140,80,0.22)'; x.strokeStyle = 'rgba(190,165,95,0.28)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(0, -70);
    x.bezierCurveTo(40, -40, 45, 0, 0, 70); x.bezierCurveTo(-45, 0, -40, -40, 0, -70); x.fill();
    for (const sgn of [-1, 1]) {
      x.beginPath(); x.moveTo(0, -20); x.bezierCurveTo(sgn * 60, -60, sgn * 80, 10, sgn * 30, 40); x.stroke();
      x.beginPath(); x.arc(sgn * 52, -38, 9, 0, 7); x.fill();
      x.beginPath(); x.moveTo(0, 30); x.bezierCurveTo(sgn * 50, 40, sgn * 55, 80, sgn * 20, 95); x.stroke();
    }
    x.beginPath(); x.arc(0, -86, 7, 0, 7); x.fill();
    x.restore();
  };
  for (let yy = 0; yy < h + 200; yy += 200) for (let xx = 0; xx < w + 160; xx += 160) motif(xx + ((yy / 200) % 2) * 80, yy, 0.9);
}
export function drawPanelling(x, w, h) { // dark oak wainscot
  noiseFill(x, w, h, '#2b1a10', 14, 5);
  const R = rng(4);
  for (let i = 0; i < 400; i++) { x.strokeStyle = `rgba(${R() < 0.5 ? '15,8,4' : '70,45,28'},0.35)`; x.lineWidth = 1 + R() * 2; const yy = R() * h; x.beginPath(); x.moveTo(0, yy); x.bezierCurveTo(w / 3, yy + (R() - 0.5) * 20, (2 * w) / 3, yy + (R() - 0.5) * 20, w, yy + (R() - 0.5) * 10); x.stroke(); }
  const pw = w / 4;
  for (let i = 0; i < 4; i++) {
    const px = i * pw + 22, py = h * 0.14, ww = pw - 44, hh = h * 0.72;
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 8; x.strokeRect(px, py, ww, hh);
    x.strokeStyle = 'rgba(120,80,50,0.35)'; x.lineWidth = 3; x.strokeRect(px + 6, py + 6, ww - 12, hh - 12);
  }
  x.fillStyle = '#1a0f08'; x.fillRect(0, 0, w, h * 0.06);
}
export function drawBoards(x, w, h) {
  x.fillStyle = '#2a1a0e'; x.fillRect(0, 0, w, h);
  const R = rng(9), bw = w / 8;
  for (let i = 0; i < 8; i++) {
    const c = 30 + R() * 16;
    x.fillStyle = `rgb(${c + 14},${c},${c * 0.55})`; x.fillRect(i * bw + 2, 0, bw - 4, h);
    for (let k = 0; k < 40; k++) { x.strokeStyle = `rgba(0,0,0,${0.08 + R() * 0.12})`; x.lineWidth = 1; const xx = i * bw + R() * bw; x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx + (R() - 0.5) * 6, h); x.stroke(); }
    const cut = R() * h; x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(i * bw, cut, bw, 3);
  }
}
export function drawRug(x, w, h) { // faded Persian rug
  x.fillStyle = '#4a1212'; x.fillRect(0, 0, w, h);
  const band = (m, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.strokeRect(m, m, w - 2 * m, h - 2 * m); };
  band(20, '#c8a24a', 14); band(60, '#1d2d4a', 40); band(105, '#c8a24a', 8);
  const R = rng(12);
  for (let i = 0; i < 120; i++) { const a = R() * Math.PI * 2; x.fillStyle = ['#c8a24a', '#1d2d4a', '#7a2020', '#e0d0a0'][i % 4]; x.save(); x.translate(w / 2 + Math.cos(a) * (60 + R() * 200), h / 2 + Math.sin(a) * (40 + R() * 120)); x.rotate(a); x.fillRect(-12, -4, 24, 8); x.restore(); }
  x.fillStyle = '#c8a24a'; x.beginPath(); x.ellipse(w / 2, h / 2, 110, 70, 0, 0, 7); x.fill();
  x.fillStyle = '#1d2d4a'; x.beginPath(); x.ellipse(w / 2, h / 2, 80, 48, 0, 0, 7); x.fill();
  const id = x.getImageData(0, 0, w, h), d = id.data; // wear
  for (let i = 0; i < d.length; i += 4) { const k = 0.75 + R() * 0.25; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  x.putImageData(id, 0, 0);
}
export function drawCeiling(x, w, h) {
  noiseFill(x, w, h, '#4a4640', 10, 6);
  const R = rng(3);
  x.strokeStyle = 'rgba(20,18,15,0.5)'; x.lineWidth = 2;
  for (let i = 0; i < 6; i++) { let px = R() * w, py = R() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 8; k++) { px += (R() - 0.5) * 80; py += (R() - 0.5) * 80; x.lineTo(px, py); } x.stroke(); }
  for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(40,35,25,${0.1 + R() * 0.15})`; x.beginPath(); x.arc(R() * w, R() * h, 10 + R() * 60, 0, 7); x.fill(); }
}
export function drawBooks(x, w, h) {
  x.fillStyle = '#120a05'; x.fillRect(0, 0, w, h);
  const R = rng(21), cols = ['#5a1a14', '#1e3a28', '#2a2238', '#4a3418', '#3a1010', '#18283a', '#5a4a30'];
  let px = 4;
  while (px < w - 10) {
    const bw = 16 + R() * 26, bh = h * (0.72 + R() * 0.26), col = cols[Math.floor(R() * cols.length)];
    x.fillStyle = col; x.fillRect(px, h - bh, bw - 2, bh);
    x.fillStyle = 'rgba(210,175,90,0.75)';
    for (const f of [0.12, 0.18, 0.8, 0.86]) x.fillRect(px + 2, h - bh + bh * f, bw - 6, 3);
    x.fillStyle = 'rgba(210,175,90,0.4)'; x.fillRect(px + bw * 0.3, h - bh * 0.62, bw * 0.3, bh * 0.22);
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(px + bw - 6, h - bh, 4, bh);
    px += bw + (R() < 0.06 ? 20 : 0);
  }
}
export function drawNight(x, w, h, t = 0) { // moonlit storm sky with rain
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#05070d'); g.addColorStop(0.6, '#0d1424'); g.addColorStop(1, '#111a26');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const mg = x.createRadialGradient(w * 0.68, h * 0.24, 0, w * 0.68, h * 0.24, h * 0.3); mg.addColorStop(0, 'rgba(220,230,255,0.9)'); mg.addColorStop(0.15, 'rgba(200,215,240,0.7)'); mg.addColorStop(0.16, 'rgba(120,140,190,0.25)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = mg; x.fillRect(0, 0, w, h);
  const R = rng(5);
  for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(30,38,55,${0.5 + R() * 0.4})`; x.beginPath(); x.ellipse(((R() * w + t * 8) % (w + 200)) - 100, R() * h * 0.5, 80 + R() * 160, 20 + R() * 30, 0, 0, 7); x.fill(); }
  x.fillStyle = '#05060a'; // trees and hills
  x.beginPath(); x.moveTo(0, h); x.lineTo(0, h * 0.78); for (let i = 0; i <= 20; i++) x.lineTo((w * i) / 20, h * (0.74 + R() * 0.08)); x.lineTo(w, h); x.fill();
  for (let i = 0; i < 9; i++) { const tx = R() * w, th = h * (0.15 + R() * 0.15); x.beginPath(); x.moveTo(tx, h * 0.78 - th); x.lineTo(tx - 22, h * 0.8); x.lineTo(tx + 22, h * 0.8); x.fill(); }
  x.strokeStyle = 'rgba(170,190,220,0.18)'; x.lineWidth = 1.5;
  for (let i = 0; i < 160; i++) { const rx = R() * w, ry = (R() * h + t * 900) % h; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - 6, ry + 26); x.stroke(); }
}
export function drawClockFace(x, w, h, minutesToMidnight = 15) {
  x.fillStyle = '#e9dfc6'; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 4, 0, 7); x.fill();
  x.strokeStyle = '#2a1a0e'; x.lineWidth = 10; x.stroke();
  x.save(); x.translate(w / 2, h / 2);
  const nums = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  nums.forEach((n, i) => { const a = (i / 12) * Math.PI * 2; T(x, n, Math.sin(a) * w * 0.36, -Math.cos(a) * w * 0.36 + 2, w * 0.08, '#1b120a', 700, 'center', SERIF); });
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; x.fillStyle = '#2a1a0e'; x.fillRect(Math.sin(a) * w * 0.44 - 1.5, -Math.cos(a) * w * 0.44 - 1.5, 3, 3); }
  const m = 60 - minutesToMidnight, hr = 11 + m / 60;
  const hand = (a, len, wd) => { x.save(); x.rotate(a); x.fillStyle = '#120a05'; x.beginPath(); x.moveTo(-wd, 10); x.lineTo(0, -len); x.lineTo(wd, 10); x.fill(); x.restore(); };
  hand((hr / 12) * Math.PI * 2, w * 0.24, 7); hand((m / 60) * Math.PI * 2, w * 0.36, 5);
  x.fillStyle = '#8a6a2a'; x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill();
  x.restore();
}
export function drawEleanor(x, w, h) { // oil portrait of Lady Eleanor Blackwood
  const g = x.createRadialGradient(w / 2, h * 0.4, 20, w / 2, h * 0.45, h * 0.7); g.addColorStop(0, '#6a5838'); g.addColorStop(1, '#1e160e');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const cx = w / 2;
  x.fillStyle = '#2e1a2a'; x.beginPath(); x.moveTo(cx - w * 0.36, h); x.bezierCurveTo(cx - w * 0.34, h * 0.68, cx - w * 0.2, h * 0.6, cx, h * 0.6); x.bezierCurveTo(cx + w * 0.2, h * 0.6, cx + w * 0.34, h * 0.68, cx + w * 0.36, h); x.fill(); // dress
  x.fillStyle = '#1d1512'; x.fillRect(cx - w * 0.06, h * 0.5, w * 0.12, h * 0.12); // high collar
  const skin = x.createRadialGradient(cx - 10, h * 0.36, 5, cx, h * 0.38, w * 0.16); skin.addColorStop(0, '#d9b99a'); skin.addColorStop(1, '#8a6a52');
  x.fillStyle = '#c4a184'; x.fillRect(cx - w * 0.045, h * 0.44, w * 0.09, h * 0.08); // neck
  x.fillStyle = skin; x.beginPath(); x.ellipse(cx, h * 0.37, w * 0.11, h * 0.1, 0, 0, 7); x.fill(); // face
  x.fillStyle = '#2a1a10'; x.beginPath(); x.ellipse(cx, h * 0.29, w * 0.13, h * 0.065, 0, Math.PI, 0); x.fill(); // hair
  x.beginPath(); x.arc(cx, h * 0.22, w * 0.07, 0, 7); x.fill(); // bun
  x.beginPath(); x.ellipse(cx - w * 0.11, h * 0.34, w * 0.03, h * 0.06, 0.2, 0, 7); x.fill(); x.beginPath(); x.ellipse(cx + w * 0.11, h * 0.34, w * 0.03, h * 0.06, -0.2, 0, 7); x.fill();
  x.fillStyle = '#20140e'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + s * w * 0.04, h * 0.36, w * 0.016, h * 0.008, 0, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(90,40,35,0.8)'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 12, h * 0.42); x.quadraticCurveTo(cx, h * 0.425, cx + 12, h * 0.42); x.stroke();
  x.fillStyle = '#d8c9a8'; x.beginPath(); x.ellipse(cx, h * 0.6, w * 0.03, h * 0.022, 0, 0, 7); x.fill(); // cameo
  const R = rng(2); for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '120,100,60'},0.06)`; x.fillRect(R() * w, R() * h, 3, 2); } // craquelure
  T(x, 'Eleanor Blackwood · 1868–1893', w / 2, h * 0.95, w * 0.045, 'rgba(210,180,110,0.75)', 600, 'center', SERIF);
}
export function drawLord(x, w, h) { // stern gentleman, eyes are separate meshes
  const g = x.createRadialGradient(w / 2, h * 0.4, 20, w / 2, h * 0.45, h * 0.7); g.addColorStop(0, '#5a5040'); g.addColorStop(1, '#16120e');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const cx = w / 2;
  x.fillStyle = '#0e0c0b'; x.beginPath(); x.moveTo(cx - w * 0.4, h); x.bezierCurveTo(cx - w * 0.38, h * 0.62, cx - w * 0.2, h * 0.56, cx, h * 0.56); x.bezierCurveTo(cx + w * 0.2, h * 0.56, cx + w * 0.38, h * 0.62, cx + w * 0.4, h); x.fill();
  x.fillStyle = '#e6e0d0'; x.beginPath(); x.moveTo(cx - 30, h * 0.56); x.lineTo(cx, h * 0.68); x.lineTo(cx + 30, h * 0.56); x.fill();
  const skin = x.createRadialGradient(cx - 10, h * 0.34, 5, cx, h * 0.36, w * 0.17); skin.addColorStop(0, '#cfa98c'); skin.addColorStop(1, '#7a5a44');
  x.fillStyle = skin; x.beginPath(); x.ellipse(cx, h * 0.36, w * 0.12, h * 0.12, 0, 0, 7); x.fill();
  x.fillStyle = '#5a5248'; x.beginPath(); x.ellipse(cx, h * 0.47, w * 0.1, h * 0.06, 0, 0, Math.PI); x.fill(); // whiskers
  x.fillStyle = '#3a342c'; x.beginPath(); x.ellipse(cx, h * 0.25, w * 0.12, h * 0.05, 0, Math.PI, 0); x.fill();
  for (const s of [-1, 1]) { x.fillStyle = '#e8e2d2'; x.beginPath(); x.ellipse(cx + s * w * 0.045, h * 0.34, w * 0.022, h * 0.012, 0, 0, 7); x.fill(); }
  x.fillStyle = '#3a342c'; for (const s of [-1, 1]) x.fillRect(cx + s * w * 0.045 - 16, h * 0.315, 32, 5);
  const R = rng(7); for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '120,100,60'},0.06)`; x.fillRect(R() * w, R() * h, 3, 2); }
  T(x, 'Lord Edmund Blackwood', w / 2, h * 0.95, w * 0.05, 'rgba(210,180,110,0.75)', 600, 'center', SERIF);
}
export function drawSea(x, w, h) { // stormy seascape
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a2026'); g.addColorStop(0.5, '#3a4038'); g.addColorStop(0.55, '#1a2a2a'); g.addColorStop(1, '#0a1414');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const R = rng(17);
  for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(200,210,200,${0.05 + R() * 0.15})`; x.lineWidth = 2 + R() * 3; const yy = h * (0.55 + R() * 0.4); x.beginPath(); x.moveTo(R() * w, yy); x.quadraticCurveTo(R() * w, yy - 20, R() * w, yy); x.stroke(); }
  x.fillStyle = '#0a0a0a'; x.beginPath(); x.moveTo(w * 0.62, h * 0.55); x.lineTo(w * 0.7, h * 0.3); x.lineTo(w * 0.72, h * 0.55); x.fill(); x.fillRect(w * 0.6, h * 0.55, w * 0.16, 10);
}
export function drawCuriosities(x, w, h) { // glass cabinet contents
  x.fillStyle = '#100a06'; x.fillRect(0, 0, w, h);
  for (let s = 0; s < 3; s++) { x.fillStyle = '#2a1a0e'; x.fillRect(0, (h / 3) * (s + 1) - 10, w, 10); }
  const R = rng(31);
  const jar = (cx, by, jw, jh, col) => { x.fillStyle = col; x.fillRect(cx - jw / 2, by - jh, jw, jh); x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(cx - jw / 2 + 4, by - jh + 4, 6, jh - 8); x.fillStyle = '#3a2a18'; x.fillRect(cx - jw / 2 - 2, by - jh - 8, jw + 4, 8); };
  const skull = (cx, by) => { x.fillStyle = '#c9bfa6'; x.beginPath(); x.arc(cx, by - 40, 26, Math.PI, 0); x.fill(); x.fillRect(cx - 22, by - 42, 44, 26); x.fillStyle = '#100a06'; x.beginPath(); x.arc(cx - 10, by - 34, 7, 0, 7); x.arc(cx + 10, by - 34, 7, 0, 7); x.fill(); };
  for (let s = 0; s < 3; s++) {
    const by = (h / 3) * (s + 1) - 10;
    let px = 30;
    while (px < w - 40) { const k = R(); if (k < 0.5) jar(px, by, 40 + R() * 30, 60 + R() * 70, `rgba(${80 + R() * 80},${90 + R() * 70},${40 + R() * 40},0.6)`); else if (k < 0.7) skull(px + 20, by); else { x.fillStyle = '#5a4a3a'; x.beginPath(); x.ellipse(px + 20, by - 30, 26, 18, 0, 0, 7); x.fill(); x.beginPath(); x.arc(px + 40, by - 52, 11, 0, 7); x.fill(); } px += 70 + R() * 40; }
  }
}
export function drawSheet(x, w, h) { // the unfinished song on the piano's music stand
  x.fillStyle = '#e8dcc0'; x.fillRect(0, 0, w, h);
  fitT(x, "Eleanor's Song", w / 2, 60, w * 0.8, 46, '#2a1a10', 400, 'center', HAND);
  T(x, '(unfinished)', w / 2, 104, 24, '#5a4a30', 400, 'center', HAND);
  for (let st = 0; st < 2; st++) {
    const y0 = 170 + st * 105;
    x.strokeStyle = '#3a2a18'; x.lineWidth = 2;
    for (let l = 0; l < 5; l++) { x.beginPath(); x.moveTo(40, y0 + l * 16); x.lineTo(w - 40, y0 + l * 16); x.stroke(); }
    T(x, '𝄞', 60, y0 + 34, 76, '#3a2a18', 400, 'center', SERIF);
  }
  ['I', 'II', 'III', 'IV'].forEach((n, i) => { const nx = 150 + i * 90; x.strokeStyle = '#3a2a18'; x.lineWidth = 3; x.beginPath(); x.ellipse(nx, 170 + 40, 13, 9, -0.4, 0, 7); x.stroke(); T(x, '?', nx, 170 + 40, 22, '#7a1010', 700, 'center', SERIF); T(x, n, nx, 150, 20, '#7a1010', 700, 'center', SERIF); });
  wrap(x, 'Four notes. She sings them to whoever is brave enough to look.', w / 2, h - 46, w - 100, 24, 30, '#5a2a10', 400, HAND, 'center');
}
export function drawGhost(x, w, h) { // a soft, veiled woman fading into mist
  x.clearRect(0, 0, w, h);
  const cx = w / 2;
  x.filter = 'blur(10px)';
  const body = x.createLinearGradient(0, h * 0.18, 0, h);
  body.addColorStop(0, 'rgba(215,235,255,0.7)'); body.addColorStop(0.55, 'rgba(170,205,245,0.4)'); body.addColorStop(1, 'rgba(130,175,235,0)');
  x.fillStyle = body;
  x.beginPath(); x.moveTo(cx - w * 0.1, h * 0.24);
  x.bezierCurveTo(cx - w * 0.3, h * 0.42, cx - w * 0.38, h * 0.75, cx - w * 0.22, h * 0.98);
  x.quadraticCurveTo(cx, h * 0.9, cx + w * 0.22, h * 0.98);
  x.bezierCurveTo(cx + w * 0.38, h * 0.75, cx + w * 0.3, h * 0.42, cx + w * 0.1, h * 0.24); x.fill();
  // long veil falling from the head over the shoulders
  x.fillStyle = 'rgba(200,225,255,0.28)';
  x.beginPath(); x.moveTo(cx, h * 0.07); x.bezierCurveTo(cx - w * 0.3, h * 0.12, cx - w * 0.36, h * 0.4, cx - w * 0.3, h * 0.62); x.lineTo(cx + w * 0.3, h * 0.62); x.bezierCurveTo(cx + w * 0.36, h * 0.4, cx + w * 0.3, h * 0.12, cx, h * 0.07); x.fill();
  x.filter = 'blur(4px)';
  const head = x.createRadialGradient(cx, h * 0.17, 4, cx, h * 0.17, w * 0.13);
  head.addColorStop(0, 'rgba(245,250,255,0.95)'); head.addColorStop(0.75, 'rgba(205,230,255,0.6)'); head.addColorStop(1, 'rgba(180,215,255,0)');
  x.fillStyle = head; x.beginPath(); x.ellipse(cx, h * 0.17, w * 0.1, h * 0.068, 0, 0, 7); x.fill();
  x.fillStyle = 'rgba(200,228,255,0.5)'; // hair swept up
  x.beginPath(); x.ellipse(cx, h * 0.12, w * 0.11, h * 0.035, 0, Math.PI, 0); x.fill();
  x.filter = 'blur(3px)';
  x.fillStyle = 'rgba(20,35,70,0.55)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + s * w * 0.035, h * 0.168, w * 0.018, h * 0.007, 0, 0, 7); x.fill(); }
  x.filter = 'blur(8px)';
  x.fillStyle = 'rgba(200,230,255,0.45)'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * w * 0.11, h * 0.27); x.quadraticCurveTo(cx + s * w * 0.26, h * 0.4, cx + s * w * 0.12, h * 0.52); x.lineTo(cx + s * w * 0.08, h * 0.5); x.quadraticCurveTo(cx + s * w * 0.18, h * 0.4, cx + s * w * 0.07, h * 0.3); x.fill(); }
  // trailing wisps
  x.filter = 'blur(12px)';
  for (let i = 0; i < 6; i++) { x.strokeStyle = `rgba(190,220,255,${0.12 + i * 0.02})`; x.lineWidth = 18; x.beginPath(); x.moveTo(cx + (i - 2.5) * w * 0.07, h * 0.75); x.bezierCurveTo(cx + (i - 2.5) * w * 0.1, h * 0.85, cx + (i - 2.5) * w * 0.05, h * 0.92, cx + (i - 2.5) * w * 0.12, h); x.stroke(); }
  x.filter = 'none';
}
export function drawNote(x, w, h, numeral, letter) { // glowing writing left on the wall
  x.clearRect(0, 0, w, h);
  x.shadowColor = 'rgba(150,210,255,1)'; x.shadowBlur = 30;
  T(x, numeral, w / 2, h * 0.28, h * 0.22, 'rgba(200,235,255,0.95)', 400, 'center', HAND);
  T(x, letter, w / 2, h * 0.66, h * 0.5, 'rgba(220,245,255,1)', 400, 'center', HAND);
  x.shadowBlur = 0;
}
export function drawPianoKeys(x, w, h) {
  x.fillStyle = '#e9e2d0'; x.fillRect(0, 0, w, h);
  const n = 36, kw = w / n;
  for (let i = 0; i <= n; i++) { x.fillStyle = '#5a5040'; x.fillRect(i * kw - 1, 0, 2, h); }
  for (let i = 0; i < n; i++) { if ([0, 1, 3, 4, 5].includes(i % 7)) { x.fillStyle = '#111'; x.fillRect((i + 0.68) * kw, 0, kw * 0.64, h * 0.62); } }
}
void rr; void UI;
