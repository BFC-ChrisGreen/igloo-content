// Canvas artwork shared between the 3D room and the close-up panels.
import { rng, noiseFill, rr, T, fitT, wrap, UI, HAND, MONO } from './util.js';
import * as D from './data.js';

// ---------------------------------------------------------------- paper documents (design width 1000)
function docHead(x, w, h, title, sub, col) {
  const s = w / 1000;
  x.fillStyle = '#fdfdf9'; x.fillRect(0, 0, w, h);
  x.fillStyle = col; x.fillRect(0, 0, w, 120 * s);
  fitT(x, title, 50 * s, 52 * s, 900 * s, 50 * s, '#ffffff', 700);
  fitT(x, sub, 50 * s, 96 * s, 900 * s, 26 * s, 'rgba(255,255,255,0.85)', 400);
  return s;
}
export const DOCS = [];

export function drawRegister(x, w, h) { // clipboard: who can sign off a release
  const s = docHead(x, w, h, 'RELEASE AUTHORITY', 'Who can sign off software for each level', '#1f3a5c');
  let y = 210;
  fitT(x, 'Name', 50 * s, y * s, 300 * s, 30 * s, '#555', 700); fitT(x, 'Can sign off', 560 * s, y * s, 380 * s, 30 * s, '#555', 700);
  y += 34; x.fillStyle = '#999'; x.fillRect(50 * s, y * s, 900 * s, 3 * s); y += 64;
  for (const [n, role, can] of D.PEOPLE) {
    fitT(x, n, 50 * s, y * s, 480 * s, 38 * s, '#1b1b1b', 700);
    fitT(x, role, 50 * s, (y + 40) * s, 480 * s, 28 * s, '#555', 400);
    wrap(x, can, 560 * s, (y + 2) * s, 390 * s, 30 * s, 36 * s, can.startsWith('None') ? '#a4262c' : '#1e5a2a', 600);
    y += 128; x.fillStyle = '#ddd'; x.fillRect(50 * s, (y - 46) * s, 900 * s, 2 * s);
  }
  wrap(x, 'Levels are the Design Assurance Levels, A (most critical) to E. Nobody signs off their own work.', 50 * s, (y + 10) * s, 900 * s, 28 * s, 38 * s, '#555');
}

export function drawAccess(x, w, h) { // printout: last year's incident report (cover sheet, scenery)
  const s = docHead(x, w, h, 'INCIDENT REPORT IR-2025-07', 'Root cause analysis · faulty display update', '#5a2a2a');
  wrap(x, 'Summary: a faulty display update was loaded and a flight was delayed for six hours.', 50 * s, 200 * s, 900 * s, 34 * s, 46 * s, '#1b1b1b', 600);
  wrap(x, 'The 5 Whys cards are attached. They came out of the printer in the wrong order.', 50 * s, 330 * s, 900 * s, 30 * s, 42 * s, '#444');
  for (let i = 0; i < 5; i++) { rr(x, (60 + i * 180) * s, 470 * s, 160 * s, 300 * s, 8 * s, '#f2efe4', '#c9c2ae', 2 * s); fitT(x, i ? 'WHY?' : 'PROBLEM', (140 + i * 180) * s, 520 * s, 140 * s, 26 * s, '#5a2a2a', 800, 'center'); }
}

export const LETTER_W = 1200, LETTER_H = 880;
export function drawLetter(x, w, h) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }

export function drawPosterTriangle(x, w, h) { // poster: Design Assurance Levels
  const s = w / 600;
  x.fillStyle = '#16212e'; x.fillRect(0, 0, w, h);
  fitT(x, 'HOW BAD COULD IT BE?', w / 2, 52 * s, 540 * s, 40 * s, '#ffc040', 800, 'center');
  fitT(x, 'Software criticality levels', w / 2, 96 * s, 540 * s, 24 * s, '#b9c6d3', 400, 'center');
  const cols = ['#c3262c', '#e0632a', '#e0a400', '#4f9a3a', '#5b6b78'];
  D.LEVELS.forEach(([L, name, what], i) => {
    const y = (150 + i * 128) * s;
    rr(x, 30 * s, y, 92 * s, 108 * s, 10 * s, cols[i]);
    fitT(x, L, 76 * s, y + 56 * s, 80 * s, 64 * s, '#fff', 800, 'center');
    fitT(x, name, 140 * s, y + 30 * s, 430 * s, 32 * s, '#ffffff', 800);
    wrap(x, what, 140 * s, y + 66 * s, 430 * s, 22 * s, 28 * s, '#cfd9e3');
  });
  wrap(x, 'The worse a failure could be, the more checking the software needs.', w / 2, 796 * s, 540 * s, 22 * s, 30 * s, '#ffc040', 600, UI, 'center');
}
export function drawPosterValues(x, w, h) {
  const s = w / 600;
  x.fillStyle = '#eef2f5'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#1f3a5c'; x.fillRect(0, 0, w, 150 * s);
  fitT(x, 'KESTREL AVIONICS', w / 2, 60 * s, 540 * s, 46 * s, '#ffffff', 800, 'center');
  fitT(x, 'Software for safer skies', w / 2, 112 * s, 540 * s, 26 * s, '#cfe0f0', 400, 'center');
  ['Safety', 'Integrity', 'Quality', 'Teamwork'].forEach((v, i) => {
    fitT(x, v.toUpperCase(), w / 2, (230 + i * 145) * s, 500 * s, 50 * s, '#1f3a5c', 800, 'center');
    x.fillStyle = '#c3d0dc'; x.fillRect(150 * s, (270 + i * 145) * s, 300 * s, 3 * s);
  });
}
export function drawDoorSign(x, w, h) {
  x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#1f3a5c'; x.fillRect(0, 0, w, h * 0.45);
  fitT(x, 'SOFTWARE QA', w / 2, h * 0.24, w * 0.9, h * 0.24, '#fff', 800, 'center');
  fitT(x, 'Release area: authorised staff only', w / 2, h * 0.64, w * 0.86, h * 0.12, '#333', 600, 'center');
  fitT(x, 'Please keep this door closed', w / 2, h * 0.83, w * 0.86, h * 0.1, '#555', 400, 'center');
}
export function drawSticky(x, w, h) {
  x.fillStyle = '#fbe36a'; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(0,0,0,0.06)'; x.fillRect(0, 0, w, h * 0.12);
  const lines = ['Claire, use', 'v4.2-final-FINAL,', 'it\'s the newest!!', 'trust me', '— Dan'];
  lines.forEach((l, i) => fitT(x, l, w * 0.08, h * (0.27 + i * 0.15), w * 0.84, h * 0.12, '#1d2b55', 400, 'left', HAND));
}
export function drawTraceBoard(x, w, h, opts = {}) { // requirement -> design -> test, strings between pinned cards
  const s = w / 2000;
  noiseFill(x, w, h, '#b88a55', 40, 31);
  const R = rng(8);
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '60,35,10' : '230,190,140'},0.25)`; x.fillRect(R() * w, R() * h, 3, 3); }
  const colX = [180, 1000, 1760], heads = ['REQUIREMENT', 'DESIGN', 'TEST'];
  heads.forEach((t, i) => { rr(x, (colX[i] - 190) * s, 30 * s, 380 * s, 70 * s, 8 * s, '#20252b'); fitT(x, t, colX[i] * s, 66 * s, 340 * s, 40 * s, '#ffffff', 800, 'center'); });
  const n = D.TRACE.length, top = 150, gap = (h / s - top - 40) / n, cw = 330, ch = gap - 26;
  const cy = (i) => top + i * gap + ch / 2;
  // strings first, under the cards
  x.lineWidth = 6 * s; x.strokeStyle = '#c3262c';
  D.TRACE.forEach((t, i) => {
    x.beginPath(); x.moveTo((colX[0] + cw / 2) * s, cy(i) * s); x.lineTo((colX[1] - cw / 2) * s, cy(i) * s); x.stroke();
    if (t[3]) { x.beginPath(); x.moveTo((colX[1] + cw / 2) * s, cy(i) * s); x.lineTo((colX[2] - cw / 2) * s, cy(i) * s); x.stroke(); }
  });
  const card = (cx, i, title, sub, col, hl) => {
    const X0 = (cx - cw / 2) * s, Y0 = (top + i * gap) * s;
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(X0 + 6 * s, Y0 + 8 * s, cw * s, ch * s);
    rr(x, X0, Y0, cw * s, ch * s, 4 * s, hl ? '#fff7cc' : '#fbfbf7', hl ? '#ffb020' : null, 8 * s);
    x.fillStyle = col; x.beginPath(); x.arc(cx * s, Y0 + 14 * s, 11 * s, 0, 7); x.fill();
    fitT(x, title, cx * s, Y0 + ch * 0.42 * s, (cw - 30) * s, 40 * s, '#1b1b1b', 800, 'center', MONO);
    if (sub) fitT(x, sub, cx * s, Y0 + ch * 0.74 * s, (cw - 30) * s, 28 * s, '#444', 500, 'center');
  };
  D.TRACE.forEach((t, i) => {
    card(colX[0], i, t[0], t[1], '#c3262c', opts.pick === t[0]);
    card(colX[1], i, t[2], 'design note', '#1d4fb8');
    if (t[3] || opts.fixed) card(colX[2], i, t[3] || 'TST-04', t[3] ? 'passed' : 'added tonight', '#2a9d4a');
  });
  return { colX, top, gap, cw, ch, s };
}
export function drawNotice(x, w, h) { drawTraceBoard(x, w, h); }
export function drawTV(x, w, h, t) { // rolling aviation news, scenery only
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d2340'); g.addColorStop(1, '#081426');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#b3121f'; x.fillRect(0, h * 0.72, w, h * 0.14);
  T(x, 'AVIATION NEWS', w * 0.04, h * 0.1, h * 0.07, '#ffffff', 800);
  fitT(x, 'Airline delays flights after software slip-up', w * 0.04, h * 0.3, w * 0.92, h * 0.07, '#ffffff', 700);
  wrap(x, 'Investigators say an unapproved version of the display software was loaded because two files had almost the same name.', w * 0.04, h * 0.42, w * 0.92, h * 0.045, h * 0.065, '#cfe0f5');
  const tick = 'Regulator publishes new software guidance  ·  Passenger numbers up 4%  ·  Engineers "under pressure to rush releases", survey says  ·  ';
  x.font = `700 ${h * 0.06}px ${UI}`; const tw = x.measureText(tick).width, off = (t * 60) % tw;
  x.save(); x.beginPath(); x.rect(0, h * 0.72, w, h * 0.14); x.clip();
  for (let k = -1; k < 3; k++) T(x, tick, k * tw - off, h * 0.79, h * 0.06, '#ffffff', 700);
  x.restore();
  T(x, 'LIVE', w * 0.96, h * 0.1, h * 0.06, '#ff5050', 800, 'right');
}

export function drawBinders(x, w, h) {
  const R = rng(14), cols = ['#1d4fb8', '#7a1f2b', '#2a9d4a', '#e0a400', '#4b4f57', '#7a3fa0', '#e9e9e4'];
  const labels = ['REQUIREMENTS', 'DESIGN', 'TEST REPORTS', 'CHANGE LOG', 'AUDITS', 'SAFETY CASE', 'HAZARD LOG', 'RELEASES 2025', 'CODE REVIEWS', 'TRAINING', 'STANDARDS', 'SUPPLIERS', 'MANUALS'];
  let px = 0, k = 0;
  x.fillStyle = '#2a1d12'; x.fillRect(0, 0, w, h);
  while (px < w - 20) {
    const bw = 40 + R() * 40, bh = h * (0.75 + R() * 0.22), col = cols[Math.floor(R() * cols.length)];
    x.fillStyle = col; x.fillRect(px, h - bh, bw - 3, bh);
    x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(px + 6, h - bh + 20, bw - 15, bh * 0.45);
    x.save(); x.translate(px + bw / 2 - 1, h - bh + 20 + bh * 0.225); x.rotate(-Math.PI / 2);
    fitT(x, labels[k++ % labels.length], 0, 0, bh * 0.42, Math.min(18, bw * 0.4), '#222', 700, 'center'); x.restore();
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(px + bw / 2, h - bh * 0.2, 7, 0, 7); x.fill();
    px += bw;
  }
}
export function drawPhotoFrame(x, w, h) { // holiday snap on Raj's desk, scenery
  x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f6b26b'); g.addColorStop(0.55, '#fbe3b8'); g.addColorStop(0.56, '#2e7fb8'); g.addColorStop(1, '#1d5a86');
  x.fillStyle = g; x.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
  x.fillStyle = '#ffd34d'; x.beginPath(); x.arc(w * 0.7, h * 0.45, h * 0.1, 0, 7); x.fill();
  x.fillStyle = '#3b2a1e'; [[0.3, 0.13], [0.42, 0.16], [0.52, 0.11]].forEach(([px, r]) => { x.beginPath(); x.arc(w * px, h * 0.62, h * r * 0.5, 0, 7); x.fill(); x.fillRect(w * px - h * r * 0.4, h * 0.62, h * r * 0.8, h * 0.3); });
}

export function drawCity(x, w, h) {
  const R = rng(9);
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#060b1a'); g.addColorStop(0.7, '#1a2140'); g.addColorStop(1, '#3a2a3a');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) { x.fillStyle = `rgba(255,255,255,${R() * 0.5})`; x.fillRect(R() * w, R() * h * 0.4, 2, 2); }
  for (let layer = 0; layer < 3; layer++) {
    let bx = -20;
    while (bx < w) {
      const bw = 40 + R() * 110, bh = h * (0.25 + R() * 0.45) * (1 - layer * 0.2), top = h - bh;
      const shade = 12 + layer * 8;
      x.fillStyle = `rgb(${shade},${shade + 3},${shade + 10})`; x.fillRect(bx, top, bw, bh);
      for (let wy = top + 10; wy < h - 6; wy += 14) for (let wx = bx + 6; wx < bx + bw - 8; wx += 12) {
        if (R() < 0.33 - layer * 0.08) { x.fillStyle = R() < 0.8 ? '#ffd98a' : '#bfe4ff'; x.fillRect(wx, wy, 6, 8); }
      }
      if (R() < 0.3) { x.fillStyle = '#ff3b3b'; x.fillRect(bx + bw / 2 - 2, top - 4, 4, 4); }
      bx += bw + R() * 10;
    }
  }
}
export function drawCarpet(x, w, h) {
  noiseFill(x, w, h, '#3d434b', 26, 3);
  const R = rng(4), n = 4, t = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    x.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * 0.04})`;
    x.fillRect(i * t, j * t, t, t);
    x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 1;
    const vert = (i + j) % 2 === 0;
    for (let k = 0; k < 40; k++) {
      x.beginPath();
      const o = R() * t;
      if (vert) { x.moveTo(i * t + o, j * t); x.lineTo(i * t + o, j * t + t); } else { x.moveTo(i * t, j * t + o); x.lineTo(i * t + t, j * t + o); }
      x.stroke();
    }
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2; x.strokeRect(i * t, j * t, t, t);
  }
}
export function drawCeiling(x, w, h) {
  noiseFill(x, w, h, '#e3e1dc', 14, 6);
  const R = rng(2);
  for (let i = 0; i < 900; i++) { x.fillStyle = 'rgba(0,0,0,0.07)'; x.fillRect(R() * w, R() * h, 2, 2); }
  x.strokeStyle = '#b9b6ae'; x.lineWidth = 6; x.strokeRect(0, 0, w, h);
}
export function drawWood(x, w, h) {
  noiseFill(x, w, h, '#b48c5c', 18, 8);
  const R = rng(12);
  for (let i = 0; i < 70; i++) {
    x.strokeStyle = `rgba(${R() < 0.5 ? '90,60,30' : '210,170,120'},${0.08 + R() * 0.12})`; x.lineWidth = 1 + R() * 3;
    const y0 = R() * h;
    x.beginPath(); x.moveTo(0, y0);
    for (let xx = 0; xx <= w; xx += 40) x.lineTo(xx, y0 + Math.sin(xx * 0.01 + i) * 6);
    x.stroke();
  }
}
export function drawKeyboard(x, w, h) {
  x.fillStyle = '#1b1d21'; x.fillRect(0, 0, w, h);
  const rows = 5, cols = 15, kw = w / cols, kh = h / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (r === 4 && c > 3 && c < 11) { if (c === 4) rr(x, c * kw + 2, r * kh + 2, kw * 7 - 4, kh - 4, 3, '#2e3137'); continue; }
    rr(x, c * kw + 2, r * kh + 2, kw - 4, kh - 4, 3, '#2e3137');
  }
}
export function drawSign(x, w, h, text, col) {
  x.fillStyle = '#060606'; x.fillRect(0, 0, w, h);
  for (let yy = 4; yy < h; yy += 8) for (let xx = 4; xx < w; xx += 8) { x.fillStyle = 'rgba(255,255,255,0.03)'; x.fillRect(xx, yy, 4, 4); }
  x.shadowColor = col; x.shadowBlur = 18;
  fitT(x, text, w / 2, h / 2 + 4, w * 0.92, h * 0.56, col, 700, 'center', MONO);
  x.shadowBlur = 0;
}
export function drawClock(x, w, h, date) {
  const c = w / 2;
  x.fillStyle = '#f7f7f4'; x.beginPath(); x.arc(c, c, c * 0.98, 0, 7); x.fill();
  x.strokeStyle = '#1b1b1b'; x.lineWidth = w * 0.04; x.stroke();
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, r1 = c * 0.86, r2 = i % 5 ? c * 0.82 : c * 0.74;
    x.lineWidth = i % 5 ? w * 0.006 : w * 0.02;
    x.beginPath(); x.moveTo(c + Math.sin(a) * r1, c - Math.cos(a) * r1); x.lineTo(c + Math.sin(a) * r2, c - Math.cos(a) * r2); x.stroke();
  }
  const hand = (a, len, lw, col) => { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len); x.stroke(); };
  const s = date.getSeconds(), m = date.getMinutes() + s / 60, hr = (date.getHours() % 12) + m / 60;
  hand(hr / 12 * Math.PI * 2, c * 0.5, w * 0.035, '#1b1b1b');
  hand(m / 60 * Math.PI * 2, c * 0.72, w * 0.025, '#1b1b1b');
  hand(s / 60 * Math.PI * 2, c * 0.78, w * 0.01, '#c3262c');
}
