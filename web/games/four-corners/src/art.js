// Four Corners: canvas artwork for the café and the close-up panels.
import { rng, noiseFill, rr, T, fitT, wrap, UI, HAND, MONO } from './util.js';
import * as D from './data.js';
import { PD_LOGO } from './pdlogo.js';

// ---------------------------------------------------------------- brand
export const CREAM = '#f3ebdc', ESPRESSO = '#2e211a', ORANGE = '#c8643b', LATTE = '#d9c2a3';
// session (dashboard) palette, as used on the teaching slides
export const NAVY = '#003e66', TEAL = '#138ea6', MINT = '#5ab39c', GOLD = '#d69a0f', PALE = '#f2f5f7';
export const HEAD = "'Segoe UI Black', 'Arial Black', 'Segoe UI', Arial, sans-serif";
export const SERIF = "Georgia, 'Times New Roman', serif";

export const pdImg = new Image();
let pdReady = false; const pdWait = [];
pdImg.onload = () => { pdReady = true; pdWait.splice(0).forEach((f) => f()); };
pdImg.src = PD_LOGO;
export function onPD(f) { if (pdReady) f(); else pdWait.push(f); }
// the supplied logo (bitmap), for close-up panels
export function drawPDImage(x, X, Y, W) { if (pdReady) x.drawImage(pdImg, X, Y, W, W); }

// The logo redrawn as shapes so it stays sharp on a large wall sign.
export function drawPDLogo(x, cx, cy, r, opts = {}) {
  const ink = opts.ink || ESPRESSO, bg = opts.bg === undefined ? CREAM : opts.bg;
  x.save();
  if (bg) { x.fillStyle = bg; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); }
  x.strokeStyle = ink; x.lineWidth = r * 0.012; x.beginPath(); x.arc(cx, cy, r * 0.97, 0, Math.PI * 2); x.stroke();
  // arched name
  const text = 'POUR DECISIONS', size = r * 0.165, rad = r * 0.72;
  x.font = `900 ${size}px ${HEAD}`; x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  const widths = [...text].map((c) => x.measureText(c).width + size * 0.05);
  const total = widths.reduce((a, b) => a + b, 0), span = total / rad;
  let a = -Math.PI / 2 - span / 2;
  [...text].forEach((c, i) => {
    const w = widths[i] / rad; a += w / 2;
    x.save(); x.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); x.rotate(a + Math.PI / 2); x.fillText(c, 0, 0); x.restore();
    a += w / 2;
  });
  // the drop
  const dy = cy - r * 0.02, dh = r * 0.5, dw = r * 0.36;
  x.fillStyle = ink; x.beginPath();
  x.moveTo(cx, dy - dh * 0.55);
  x.bezierCurveTo(cx + dw * 0.15, dy - dh * 0.25, cx + dw * 0.55, dy + dh * 0.02, cx + dw * 0.5, dy + dh * 0.2);
  x.arc(cx, dy + dh * 0.2, dw * 0.5, 0, Math.PI, false);
  x.bezierCurveTo(cx - dw * 0.55, dy + dh * 0.02, cx - dw * 0.15, dy - dh * 0.25, cx, dy - dh * 0.55);
  x.fill();
  x.strokeStyle = bg || CREAM; x.lineWidth = r * 0.035; x.lineCap = 'round';
  x.beginPath(); x.arc(cx + dw * 0.05, dy + dh * 0.2, dw * 0.28, Math.PI * 0.85, Math.PI * 1.45); x.stroke();
  // est. 2018
  const ey = cy + r * 0.47;
  x.strokeStyle = ORANGE; x.lineWidth = r * 0.01;
  x.beginPath(); x.moveTo(cx - r * 0.42, ey); x.lineTo(cx - r * 0.2, ey); x.moveTo(cx + r * 0.2, ey); x.lineTo(cx + r * 0.42, ey); x.stroke();
  x.font = `italic ${r * 0.09}px ${SERIF}`; x.fillStyle = ink; x.fillText('est. 2018', cx, ey);
  x.font = `700 ${r * 0.13}px ${UI}`; x.fillStyle = ORANGE;
  x.fillText('COFFEE', cx, cy + r * 0.68);
  x.restore();
}

// ---------------------------------------------------------------- room surfaces
export function drawBrick(x, w, h) {
  noiseFill(x, w, h, '#cfc3b2', 14, 3); // mortar
  const R = rng(7), bw = w / 8, bh = h / 16;
  for (let r = 0; r < 16; r++) for (let c = -1; c < 9; c++) {
    const X = c * bw + (r % 2) * bw / 2, Y = r * bh, t = R();
    x.fillStyle = `rgb(${150 + t * 40 | 0},${78 + t * 26 | 0},${58 + t * 18 | 0})`;
    x.fillRect(X + 3, Y + 3, bw - 6, bh - 6);
    x.fillStyle = `rgba(0,0,0,${R() * 0.12})`; x.fillRect(X + 3, Y + bh - 8, bw - 6, 5);
  }
  const img = x.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(img, 0, 0);
}
export function drawPlaster(x, w, h) { noiseFill(x, w, h, '#e9e0d0', 9, 4); }
export function drawFloor(x, w, h) { // oak planks
  const R = rng(9), pw = w / 6;
  for (let c = 0; c < 6; c++) {
    let y = -R() * 400;
    while (y < h) {
      const len = 300 + R() * 400, t = R();
      x.fillStyle = `rgb(${142 + t * 34 | 0},${98 + t * 26 | 0},${62 + t * 18 | 0})`;
      x.fillRect(c * pw + 1, y + 1, pw - 2, len - 2);
      for (let k = 0; k < 8; k++) { x.strokeStyle = `rgba(70,40,20,${0.05 + R() * 0.08})`; x.lineWidth = 1 + R() * 2; const gx = c * pw + 8 + R() * (pw - 16); x.beginPath(); x.moveTo(gx, y); x.lineTo(gx + (R() - 0.5) * 6, y + len); x.stroke(); }
      y += len;
    }
  }
}
export function drawWood(x, w, h, base = '#7a5236') {
  noiseFill(x, w, h, base, 16, 8);
  const R = rng(12);
  for (let i = 0; i < 70; i++) {
    x.strokeStyle = `rgba(${R() < 0.5 ? '50,30,15' : '200,150,100'},${0.06 + R() * 0.1})`; x.lineWidth = 1 + R() * 3;
    const y0 = R() * h; x.beginPath(); x.moveTo(0, y0);
    for (let xx = 0; xx <= w; xx += 40) x.lineTo(xx, y0 + Math.sin(xx * 0.01 + i) * 6);
    x.stroke();
  }
}
export function drawTiles(x, w, h) { // white metro tiles behind the bar
  x.fillStyle = '#d9d6cf'; x.fillRect(0, 0, w, h);
  const tw = w / 8, th = h / 16, R = rng(4);
  for (let r = 0; r < 16; r++) for (let c = -1; c < 9; c++) {
    const X = c * tw + (r % 2) * tw / 2, Y = r * th, k = 236 + R() * 12 | 0;
    rr(x, X + 2, Y + 2, tw - 4, th - 4, 6, `rgb(${k},${k},${k - 4})`);
  }
}

// ---------------------------------------------------------------- chalkboards
function chalk(x, w, h) {
  noiseFill(x, w, h, '#1f2622', 10, 5);
  const R = rng(3);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${0.01 + R() * 0.03})`; x.beginPath(); x.ellipse(R() * w, R() * h, 40 + R() * 120, 10 + R() * 30, R() * 3, 0, 7); x.fill(); }
}
export function drawTimerBoard(x, w, h, text, col = '#f6efe0') {
  chalk(x, w, h);
  x.strokeStyle = '#6b4a2a'; x.lineWidth = 18; x.strokeRect(9, 9, w - 18, h - 18);
  fitT(x, 'DASHBOARD DUE IN', w / 2, h * 0.27, w * 0.8, h * 0.13, '#d9c2a3', 400, 'center', HAND);
  x.shadowColor = col; x.shadowBlur = 10;
  fitT(x, text, w / 2, h * 0.64, w * 0.86, h * 0.42, col, 700, 'center', HAND);
  x.shadowBlur = 0;
}
export function drawMenuBoard(x, w, h, side) {
  chalk(x, w, h);
  x.strokeStyle = '#6b4a2a'; x.lineWidth = 16; x.strokeRect(8, 8, w - 16, h - 16);
  const L = side ? [['COFFEE', ''], ['Espresso', '2.20'], ['Americano', '2.90'], ['Filter Coffee', '2.50'], ['Flat White', '3.40'], ['Latte', '3.30'], ['Cappuccino', '3.30'], ['Hot Chocolate', '3.60'], ['Breakfast Tea', '2.40']]
    : [['FOOD & BAKES', ''], ['Bacon Bap', '4.50'], ['Sausage Bap', '4.50'], ['Toastie', '5.20'], ['Soup of the Day', '5.50'], ['Croissant', '2.80'], ['Pain au Chocolat', '3.00'], ['Cinnamon Bun', '3.20'], ['Traybake', '2.60']];
  L.forEach(([n, p], i) => {
    const y = h * (0.12 + i * 0.098);
    if (!p) { fitT(x, n, w / 2, y, w * 0.8, h * 0.075, '#f2c879', 700, 'center', HAND); return; }
    fitT(x, n, w * 0.1, y, w * 0.6, h * 0.05, '#f4efe6', 400, 'left', HAND);
    T(x, p, w * 0.9, y, h * 0.05, '#f4efe6', 400, 'right', HAND);
  });
}

// ---------------------------------------------------------------- the four corner banners (pull-up stands)
export function drawBanner(x, w, h, site) {
  const s = w / 600;
  x.fillStyle = CREAM; x.fillRect(0, 0, w, h);
  x.fillStyle = site.col; x.fillRect(0, 0, w, 250 * s);
  drawPDLogo(x, w / 2, 170 * s, 120 * s, { bg: CREAM });
  fitT(x, site.name.toUpperCase(), w / 2, 370 * s, 540 * s, 84 * s, ESPRESSO, 900, 'center', HEAD);
  fitT(x, site.opened, w / 2, 430 * s, 540 * s, 26 * s, '#6b5446', 400, 'center');
  // the shopfront
  const fy = 480 * s, fw = 480 * s, fx = (w - fw) / 2;
  rr(x, fx, fy, fw, 420 * s, 10 * s, '#efe3cf', '#b9a387', 3 * s);
  x.fillStyle = ESPRESSO; x.fillRect(fx, fy, fw, 64 * s);
  fitT(x, 'POUR DECISIONS · ' + site.name.toUpperCase(), w / 2, fy + 34 * s, fw - 30 * s, 26 * s, CREAM, 700, 'center');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? CREAM : site.col; x.fillRect(fx + i * fw / 8, fy + 64 * s, fw / 8, 40 * s); x.beginPath(); x.arc(fx + (i + 0.5) * fw / 8, fy + 104 * s, fw / 16, 0, Math.PI); x.fill(); }
  const wy = fy + 150 * s;
  rr(x, fx + 30 * s, wy, 250 * s, 230 * s, 6 * s, '#2b3a40'); rr(x, fx + 310 * s, wy, 140 * s, 250 * s, 6 * s, '#3a2a20');
  x.fillStyle = 'rgba(255,220,150,0.35)'; x.fillRect(fx + 40 * s, wy + 10 * s, 230 * s, 210 * s);
  for (let i = 0; i < 3; i++) { x.fillStyle = '#d9c2a3'; x.beginPath(); x.arc(fx + (90 + i * 65) * s, wy + 170 * s, 18 * s, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = '#e8b04a'; x.beginPath(); x.arc(fx + 430 * s, wy + 130 * s, 6 * s, 0, 7); x.fill();
  // the week at a glance
  const ty = 940 * s;
  fitT(x, 'THIS WEEK', w / 2, ty, 400 * s, 24 * s, site.col, 800, 'center');
  fitT(x, D.gbp(site.rev), w / 2, ty + 56 * s, 540 * s, 64 * s, ESPRESSO, 900, 'center', HEAD);
  fitT(x, `${site.tx} sales · ${D.gbp(site.spend, 2)} each · ${D.pc(site.loy)} on the app`, w / 2, ty + 112 * s, 540 * s, 26 * s, '#6b5446', 600, 'center');
  // takings by day, Monday to Sunday
  const by = 1130 * s, bh = 160 * s, mx = Math.max(...D.SITES.flatMap((q) => q.days));
  fitT(x, 'Takings by day', w / 2, by - 24 * s, 400 * s, 22 * s, '#6b5446', 600, 'center');
  site.days.forEach((v, i) => {
    const bw = 56 * s, X = 60 * s + i * 70 * s, hh = bh * v / mx;
    x.fillStyle = i === 5 ? site.col : '#cbb79c'; x.fillRect(X, by + bh - hh + 10 * s, bw, hh);
    T(x, D.DAYS[i][0], X + bw / 2, by + bh + 36 * s, 22 * s, '#6b5446', 700, 'center');
  });
  rr(x, 60 * s, h - 120 * s, w - 120 * s, 76 * s, 38 * s, site.col);
  fitT(x, 'Click to compare the four corners', w / 2, h - 82 * s, w - 170 * s, 26 * s, '#ffffff', 700, 'center');
}

// ---------------------------------------------------------------- the owner's cork board (scenery version)
export function drawCork(x, w, h, done = {}) {
  noiseFill(x, w, h, '#b88a58', 30, 11);
  const R = rng(21);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '90,55,25' : '230,190,140'},${R() * 0.25})`; x.fillRect(R() * w, R() * h, 3, 3); }
  x.strokeStyle = '#6b4a2a'; x.lineWidth = 26; x.strokeRect(13, 13, w - 26, h - 26);
  const cols = ['#fff3a6', '#ffd2e0', '#c9f0d8', '#cfe6ff', '#ffe0b0', '#e6d8ff'];
  rr(x, w * 0.33, 40, w * 0.34, 120, 6, '#fbf7ee');
  fitT(x, 'WHAT I NEED TO KNOW', w / 2, 82, w * 0.3, 40, ESPRESSO, 800, 'center');
  fitT(x, 'and what I\'d do about it', w / 2, 128, w * 0.3, 28, ORANGE, 400, 'center', HAND);
  D.QUESTIONS.forEach(([q], i) => {
    const c = i % 3, r = Math.floor(i / 3), X = 70 + c * (w - 140) / 3 + (R() - 0.5) * 20, Y = 200 + r * (h - 260) / 2 + (R() - 0.5) * 16;
    const nw = (w - 140) / 3 - 40, nh = (h - 260) / 2 - 40;
    x.save(); x.translate(X + nw / 2, Y + nh / 2); x.rotate((R() - 0.5) * 0.08);
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(-nw / 2 + 8, -nh / 2 + 10, nw, nh);
    x.fillStyle = cols[i]; x.fillRect(-nw / 2, -nh / 2, nw, nh);
    x.fillStyle = '#c0392b'; x.beginPath(); x.arc(0, -nh / 2 + 18, 12, 0, 7); x.fill();
    const n = wrap(x, q, 0, 0, nw - 50, 38, 48, null, 400, HAND);
    wrap(x, q, 0, -((n - 1) * 48) / 2 + 10, nw - 50, 38, 48, '#2a2a2a', 400, HAND, 'center');
    if (done[i]) { x.strokeStyle = '#1e7a3a'; x.lineWidth = 10; x.beginPath(); x.moveTo(nw / 2 - 80, nh / 2 - 60); x.lineTo(nw / 2 - 55, nh / 2 - 30); x.lineTo(nw / 2 - 15, nh / 2 - 90); x.stroke(); }
    x.restore();
  });
}

// ---------------------------------------------------------------- small props
export function drawShoeboxLabel(x, w, h) {
  x.fillStyle = '#f6f1e4'; x.fillRect(0, 0, w, h);
  fitT(x, 'DATA PACK', w / 2, h * 0.34, w * 0.9, h * 0.32, ESPRESSO, 800, 'center', HAND);
  fitT(x, 'till · loyalty · supplier', w / 2, h * 0.72, w * 0.9, h * 0.2, ORANGE, 400, 'center', HAND);
}
export function drawPrint(x, w, h, k) { // framed prints on the wall
  const cols = [['#e9dcc4', '#b5562d', '#2e211a'], ['#dfe8e4', '#3f7f8c', '#2e211a'], ['#efe2d6', '#7a5fa0', '#2e211a']][k % 3];
  x.fillStyle = cols[0]; x.fillRect(0, 0, w, h);
  x.fillStyle = cols[1]; x.beginPath(); x.arc(w / 2, h * 0.45, w * 0.28, 0, 7); x.fill();
  x.fillStyle = cols[0]; x.beginPath(); x.ellipse(w / 2, h * 0.45, w * 0.2, w * 0.12, 0, 0, 7); x.fill();
  x.fillStyle = cols[2]; x.beginPath(); x.ellipse(w / 2, h * 0.45, w * 0.16, w * 0.09, 0, 0, 7); x.fill();
  x.strokeStyle = '#f6efe0'; x.lineWidth = w * 0.02; x.beginPath(); x.moveTo(w * 0.42, h * 0.45); x.bezierCurveTo(w * 0.46, h * 0.4, w * 0.54, h * 0.5, w * 0.58, h * 0.44); x.stroke();
  fitT(x, ['FLAT WHITE', 'FYLDE COAST', 'SLOW MORNINGS'][k % 3], w / 2, h * 0.84, w * 0.8, w * 0.08, cols[2], 800, 'center', HEAD);
}
export function drawBagLabel(x, w, h, name, col) {
  x.fillStyle = col; x.fillRect(0, 0, w, h);
  drawPDLogo(x, w / 2, h * 0.36, w * 0.32, { bg: CREAM });
  fitT(x, name, w / 2, h * 0.8, w * 0.86, h * 0.1, '#fff', 800, 'center');
}
export function drawClock(x, w, h, date) {
  const c = w / 2;
  x.fillStyle = CREAM; x.beginPath(); x.arc(c, c, c * 0.98, 0, 7); x.fill();
  x.strokeStyle = ESPRESSO; x.lineWidth = w * 0.05; x.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2; x.lineWidth = w * 0.025;
    x.beginPath(); x.moveTo(c + Math.sin(a) * c * 0.84, c - Math.cos(a) * c * 0.84); x.lineTo(c + Math.sin(a) * c * 0.72, c - Math.cos(a) * c * 0.72); x.stroke();
  }
  fitT(x, 'POUR DECISIONS', c, c * 1.42, c * 0.9, w * 0.07, ORANGE, 800, 'center');
  const hand = (a, len, lw, col) => { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len); x.stroke(); };
  const s = date.getSeconds(), m = date.getMinutes() + s / 60, hr = (date.getHours() % 12) + m / 60;
  hand(hr / 12 * Math.PI * 2, c * 0.5, w * 0.04, ESPRESSO);
  hand(m / 60 * Math.PI * 2, c * 0.72, w * 0.028, ESPRESSO);
  hand(s / 60 * Math.PI * 2, c * 0.78, w * 0.012, ORANGE);
}
export function drawPOS(x, w, h) { // till screen (scenery and model app thumbnail)
  x.fillStyle = '#101820'; x.fillRect(0, 0, w, h);
  x.fillStyle = TEAL; x.fillRect(0, 0, w, h * 0.14);
  fitT(x, 'EPOS · Fleetwood', 20, h * 0.07, w * 0.7, h * 0.08, '#fff', 700);
  const items = ['Flat White', 'Latte', 'Croissant', 'Bacon Bap', 'Toastie', 'Soup', 'Espresso', 'Beans 250g', 'Cup'];
  items.forEach((it, i) => { const c = i % 3, r = Math.floor(i / 3); rr(x, 16 + c * (w - 20) / 3, h * 0.2 + r * h * 0.26, (w - 20) / 3 - 12, h * 0.22, 8, ['#2a6f7c', '#7a5236', '#5f8a3a'][r]); fitT(x, it, 16 + c * (w - 20) / 3 + ((w - 20) / 3 - 12) / 2, h * 0.31 + r * h * 0.26, (w - 20) / 3 - 24, h * 0.07, '#fff', 600, 'center'); });
}
export function drawTV(x, w, h, fixed) { // the old dashboard on the TV behind (scenery)
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
  x.fillStyle = NAVY; x.fillRect(0, 0, w, h * 0.13);
  fitT(x, fixed ? 'Where is the money going?' : 'Report1 (2)', 24, h * 0.065, w * 0.6, h * 0.07, '#fff', 700);
  if (!fixed) {
    const R = rng(2), cols = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4'];
    let a = 0; for (let i = 0; i < 6; i++) { const da = (0.6 + R()) * 1.1; x.fillStyle = cols[i]; x.beginPath(); x.moveTo(w * 0.25, h * 0.55); x.arc(w * 0.25, h * 0.55, h * 0.3, a, a + da); x.fill(); a += da; }
    for (let i = 0; i < 7; i++) { x.fillStyle = cols[i % 6]; const bh = (0.2 + R() * 0.5) * h; x.fillRect(w * 0.55 + i * w * 0.055, h * 0.88 - bh, w * 0.04, bh); }
    fitT(x, 'SUM of qty*unitPrice by site', w * 0.55, h * 0.2, w * 0.42, h * 0.05, '#555', 400);
  } else {
    D.BY_REV.forEach((s, i) => { x.fillStyle = TEAL; x.fillRect(w * 0.2, h * (0.25 + i * 0.15), w * 0.35 * s.rev / D.BY_REV[0].rev, h * 0.09); fitT(x, s.name, w * 0.04, h * (0.295 + i * 0.15), w * 0.15, h * 0.05, '#333', 600); });
    x.strokeStyle = MINT; x.lineWidth = 6; x.beginPath();
    D.DAYS.forEach((_, i) => { const v = D.SITES.reduce((a, s) => a + s.days[i], 0), X = w * (0.62 + i * 0.055), Y = h * (0.85 - v / 2600 * 0.6); i ? x.lineTo(X, Y) : x.moveTo(X, Y); });
    x.stroke();
  }
}

// ---------------------------------------------------------------- chart helpers for the panels
export function barChart(x, X, Y, W, H, items, o = {}) { // horizontal bars
  const max = o.max || Math.max(...items.map((i) => i.v)), n = items.length, bh = H / n;
  const lw = o.labelW ?? 170;
  items.forEach((it, i) => {
    const y = Y + i * bh;
    fitT(x, it.label, X, y + bh / 2, lw - 12, o.size || 24, o.labelCol || '#333', 600);
    const bw = (W - lw - (o.valW ?? 120)) * Math.max(0, it.v) / max;
    x.fillStyle = it.col || TEAL; x.fillRect(X + lw, y + bh * 0.18, bw, bh * 0.64);
    if (o.fmt) fitT(x, o.fmt(it.v), X + lw + bw + 10, y + bh / 2, (o.valW ?? 120) - 12, o.size || 22, o.valCol || '#333', 700);
  });
}
export function lineChart(x, X, Y, W, H, series, labels, o = {}) {
  const all = series.flatMap((s) => s.vals.filter((v) => v != null));
  const max = o.max ?? Math.max(...all) * 1.08, min = o.min ?? 0;
  x.strokeStyle = '#d6dde3'; x.lineWidth = 2;
  for (let k = 0; k <= 4; k++) { const yy = Y + H - (H * k) / 4; x.beginPath(); x.moveTo(X, yy); x.lineTo(X + W, yy); x.stroke(); if (o.fmt) T(x, o.fmt(min + (max - min) * k / 4), X - 10, yy, 18, '#6b7680', 400, 'right'); }
  const px = (i) => X + (labels.length === 1 ? W / 2 : (W * i) / (labels.length - 1)), py = (v) => Y + H - (H * (v - min)) / (max - min);
  labels.forEach((l, i) => { if (!o.every || i % o.every === 0) T(x, l, px(i), Y + H + 24, 18, '#6b7680', 400, 'center'); });
  series.forEach((s) => {
    x.strokeStyle = s.col; x.lineWidth = s.lw || 5; x.lineJoin = 'round'; x.beginPath();
    let pen = false;
    s.vals.forEach((v, i) => { if (v == null) { pen = false; return; } const p = [px(i), py(v)]; pen ? x.lineTo(...p) : x.moveTo(...p); pen = true; });
    x.stroke();
    if (s.dots) s.vals.forEach((v, i) => { if (v == null) return; x.fillStyle = s.col; x.beginPath(); x.arc(px(i), py(v), 7, 0, 7); x.fill(); });
  });
}
// day-by-hour heat matrix
export function heatMatrix(x, X, Y, W, H, m, o = {}) {
  const rows = m.length, cols = m[0].length, lw = 70, th = 30, cw = (W - lw) / cols, ch = (H - th) / rows;
  const max = Math.max(...m.flat());
  D.HOURS.forEach((hr, c) => T(x, String(hr).padStart(2, '0'), X + lw + c * cw + cw / 2, Y + th / 2, 18, '#6b7680', 600, 'center'));
  m.forEach((row, r) => {
    T(x, D.DAYS[r], X, Y + th + r * ch + ch / 2, 20, '#333', 700);
    row.forEach((v, c) => {
      const k = v / max;
      x.fillStyle = `rgba(19,142,166,${0.08 + 0.92 * k})`;
      x.fillRect(X + lw + c * cw + 2, Y + th + r * ch + 2, cw - 4, ch - 4);
      if (o.values) T(x, String(v), X + lw + c * cw + cw / 2, Y + th + r * ch + ch / 2 + 1, Math.min(18, ch * 0.5), k > 0.55 ? '#fff' : '#334', 600, 'center');
    });
  });
}
void MONO; void PALE; void GOLD; void LATTE;
