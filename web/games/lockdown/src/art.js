// Canvas artwork shared between the 3D room and the close-up panels.
import { rng, noiseFill, rr, T, fitT, wrap, UI, HAND, MONO } from './util.js';

export const CODE = ['4', '8', '7'];
export const CIPHER = 'VHYHQ'; // SEVEN, Caesar shift 3

export function drawWhiteboard(x, w, h) {
  const s = w / 2000, R = rng(5);
  x.fillStyle = '#f4f6f6'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { // faint ghosting from old writing
    x.fillStyle = `rgba(120,130,140,${0.025 + R() * 0.035})`;
    x.beginPath(); x.ellipse(R() * w, R() * h, 60 * s + R() * 260 * s, 20 * s + R() * 60 * s, R() * 3, 0, 7); x.fill();
  }
  const blue = '#1d4fb8', red = '#c3262c', black = '#222831';
  T(x, 'IT TEAM — this week', 70 * s, 90 * s, 74 * s, blue, 700, 'left', HAND);
  x.strokeStyle = blue; x.lineWidth = 6 * s;
  x.beginPath(); x.moveTo(70 * s, 140 * s); x.quadraticCurveTo(400 * s, 128 * s, 760 * s, 142 * s); x.stroke();
  const todo = [['[x]', 'New firewall rules'], ['[  ]', 'Patch the file server (Tue)'], ['[  ]', 'Phishing training for EVERYONE'], ['[  ]', 'Stop Sam writing passwords', '      on sticky notes!!']];
  let y = 230;
  for (const [b, t, t2] of todo) {
    T(x, b, 80 * s, y * s, 50 * s, black, 600, 'left', HAND);
    T(x, t, 180 * s, y * s, 50 * s, black, 400, 'left', HAND);
    if (t2) { y += 62; T(x, t2.trim(), 180 * s, y * s, 50 * s, black, 400, 'left', HAND); }
    y += 86;
  }
  // network sketch
  const box = (bx, by, bw, label) => {
    x.strokeStyle = blue; x.lineWidth = 6 * s;
    x.strokeRect(bx * s, by * s, bw * s, 90 * s);
    T(x, label, (bx + bw / 2) * s, (by + 47) * s, 44 * s, blue, 600, 'center', HAND);
  };
  box(1020, 90, 260, 'Internet'); box(1020, 290, 260, 'Firewall'); box(1020, 490, 260, 'Switch');
  box(1440, 490, 330, 'Server room');
  x.strokeStyle = blue; x.lineWidth = 6 * s;
  for (const [a, b] of [[[1150, 180], [1150, 290]], [[1150, 380], [1150, 490]], [[1280, 535], [1440, 535]]]) {
    x.beginPath(); x.moveTo(a[0] * s, a[1] * s); x.lineTo(b[0] * s, b[1] * s); x.stroke();
  }
  T(x, '<- all PCs', 1300 * s, 680 * s, 40 * s, blue, 400, 'left', HAND);
  x.beginPath(); x.moveTo(1150 * s, 580 * s); x.lineTo(1150 * s, 660 * s); x.lineTo(1290 * s, 680 * s); x.stroke();
  // the clue
  x.strokeStyle = red; x.lineWidth = 8 * s;
  x.beginPath(); x.roundRect(80 * s, 740 * s, 1180 * s, 400 * s, 30 * s); x.stroke();
  T(x, 'SERVER ROOM DOOR', 120 * s, 810 * s, 60 * s, red, 700, 'left', HAND);
  T(x, '3rd digit (encrypted, obviously):', 120 * s, 890 * s, 48 * s, black, 400, 'left', HAND);
  x.letterSpacing = `${30 * s}px`;
  T(x, CIPHER, 160 * s, 1000 * s, 120 * s, red, 700, 'left', HAND);
  x.letterSpacing = '0px';
  T(x, 'Julius would use key 3  ;)', 120 * s, 1095 * s, 44 * s, black, 400, 'left', HAND);
  T(x, 'Sam — NO tailgating into', 1400 * s, 880 * s, 44 * s, black, 400, 'left', HAND);
  T(x, 'the server room please!', 1400 * s, 940 * s, 44 * s, black, 400, 'left', HAND);
  T(x, '— Alex', 1600 * s, 1010 * s, 44 * s, black, 400, 'left', HAND);
}

export function drawPhoto(x, w, h) {
  const s = w / 800;
  x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h);
  const px = 40 * s, py = 40 * s, pw = w - 80 * s, ph = h - 240 * s;
  const sky = x.createLinearGradient(0, py, 0, py + ph);
  sky.addColorStop(0, '#6fb2e8'); sky.addColorStop(1, '#cfe7f5');
  x.fillStyle = sky; x.fillRect(px, py, pw, ph);
  x.fillStyle = '#ffe9a8'; x.beginPath(); x.arc(px + pw * 0.82, py + ph * 0.18, 50 * s, 0, 7); x.fill();
  x.fillStyle = '#5c9a43'; x.fillRect(px, py + ph * 0.62, pw, ph * 0.38);
  x.fillStyle = '#4b8638'; x.beginPath(); x.ellipse(px + pw * 0.15, py + ph * 0.63, 200 * s, 50 * s, 0, 0, 7); x.fill();
  // person
  const cx = px + pw * 0.33, gy = py + ph * 0.92;
  x.fillStyle = '#2f3e5c'; rr(x, cx - 70 * s, gy - 330 * s, 140 * s, 250 * s, 60 * s, '#2f3e5c');
  x.fillStyle = '#2b2b30'; x.fillRect(cx - 55 * s, gy - 110 * s, 45 * s, 110 * s); x.fillRect(cx + 10 * s, gy - 110 * s, 45 * s, 110 * s);
  x.fillStyle = '#c99a78'; x.beginPath(); x.arc(cx, gy - 380 * s, 58 * s, 0, 7); x.fill();
  x.fillStyle = '#3a2618'; x.beginPath(); x.arc(cx, gy - 395 * s, 60 * s, Math.PI, 0); x.fill();
  // dog
  const dx = px + pw * 0.64, dy = gy - 120 * s, gold = '#d9a35a', dark = '#a8743a';
  x.fillStyle = gold;
  x.beginPath(); x.ellipse(dx, dy, 120 * s, 62 * s, 0, 0, 7); x.fill();
  for (const lx of [-80, -45, 45, 85]) x.fillRect(dx + lx * s - 12 * s, dy + 20 * s, 24 * s, 100 * s);
  x.save(); x.translate(dx + 110 * s, dy - 30 * s); x.rotate(-0.7);
  x.beginPath(); x.ellipse(0, 0, 18 * s, 60 * s, 0, 0, 7); x.fill(); x.restore();
  x.beginPath(); x.arc(dx - 125 * s, dy - 70 * s, 55 * s, 0, 7); x.fill();
  x.beginPath(); x.ellipse(dx - 175 * s, dy - 55 * s, 40 * s, 26 * s, 0, 0, 7); x.fill();
  x.fillStyle = dark; x.beginPath(); x.ellipse(dx - 100 * s, dy - 70 * s, 22 * s, 48 * s, 0.4, 0, 7); x.fill();
  x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(dx - 212 * s, dy - 62 * s, 10 * s, 0, 7); x.fill();
  x.beginPath(); x.arc(dx - 140 * s, dy - 85 * s, 8 * s, 0, 7); x.fill();
  x.fillStyle = '#c3262c'; x.fillRect(dx - 115 * s, dy - 35 * s, 50 * s, 12 * s);
  x.fillStyle = '#f2c94c'; x.beginPath(); x.arc(dx - 90 * s, dy - 14 * s, 11 * s, 0, 7); x.fill();
  // caption on the border
  T(x, 'Me & Biscuit', w / 2, h - 150 * s, 62 * s, '#1d2b55', 700, 'center', HAND);
  T(x, 'my best friend <3   (Brighton, summer 2023)', w / 2, h - 75 * s, 34 * s, '#1d2b55', 400, 'center', HAND);
}

export function drawCert(x, w, h) {
  const s = w / 1200;
  x.fillStyle = '#fbf6e9'; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#a07d2e'; x.lineWidth = 14 * s; x.strokeRect(30 * s, 30 * s, w - 60 * s, h - 60 * s);
  x.lineWidth = 4 * s; x.strokeRect(58 * s, 58 * s, w - 116 * s, h - 116 * s);
  T(x, 'NORTHGATE TECH', w / 2, 150 * s, 50 * s, '#6b5420', 700, 'center', UI);
  T(x, 'Long Service Award', w / 2, 250 * s, 84 * s, '#2a2a2a', 400, 'center', "Georgia, 'Times New Roman', serif");
  T(x, 'proudly presented to', w / 2, 340 * s, 38 * s, '#555', 400, 'center', "Georgia, serif");
  T(x, 'Sam Patel', w / 2, 440 * s, 100 * s, '#1d2b55', 400, 'center', HAND);
  T(x, 'in recognition of five years with the company', w / 2, 540 * s, 38 * s, '#444', 400, 'center', "Georgia, serif");
  T(x, '2019 – 2024', w / 2, 620 * s, 64 * s, '#2a2a2a', 700, 'center', "Georgia, serif");
  x.fillStyle = '#b8922f'; x.beginPath(); x.arc(220 * s, 700 * s, 70 * s, 0, 7); x.fill();
  T(x, '5', 220 * s, 702 * s, 80 * s, '#fbf6e9', 700, 'center', "Georgia, serif");
  x.strokeStyle = '#333'; x.lineWidth = 3 * s;
  x.beginPath(); x.moveTo(780 * s, 730 * s); x.lineTo(1080 * s, 730 * s); x.stroke();
  T(x, 'D. Hughes', 930 * s, 700 * s, 46 * s, '#1d2b55', 400, 'center', HAND);
  T(x, 'Chief Executive', 930 * s, 760 * s, 28 * s, '#555', 400, 'center', UI);
}

export function drawPosterClick(x, w, h) {
  const s = w / 600;
  x.fillStyle = '#0d2a44'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#ffb020'; x.fillRect(0, 0, w, 20 * s);
  T(x, 'THINK', w / 2, 140 * s, 96 * s, '#ffffff', 800, 'center');
  T(x, 'BEFORE YOU', w / 2, 240 * s, 64 * s, '#ffffff', 700, 'center');
  T(x, 'CLICK', w / 2, 340 * s, 110 * s, '#ffb020', 800, 'center');
  // fish hook
  x.strokeStyle = '#cfe3f2'; x.lineWidth = 14 * s; x.lineCap = 'round';
  x.beginPath(); x.moveTo(w / 2, 400 * s); x.lineTo(w / 2, 560 * s); x.arc(w / 2 - 50 * s, 560 * s, 50 * s, 0, Math.PI * 0.9); x.stroke();
  x.fillStyle = '#ffffff'; rr(x, w / 2 - 110 * s, 600 * s, 120 * s, 70 * s, 8 * s, '#ffffff');
  T(x, '@', w / 2 - 50 * s, 636 * s, 50 * s, '#0d2a44', 700, 'center');
  wrap(x, 'Check the sender. Hover before you click. If in doubt, report it.', w / 2, 760 * s, 500 * s, 30 * s, 40 * s, '#cfe3f2', 400, UI, 'center');
}

export function drawPosterLock(x, w, h) {
  const s = w / 600;
  x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#c3262c'; x.fillRect(0, 0, w, 160 * s);
  T(x, 'LOCK IT', w / 2, 70 * s, 84 * s, '#fff', 800, 'center');
  T(x, 'when you leave it', w / 2, 132 * s, 40 * s, '#fff', 400, 'center');
  rr(x, w / 2 - 110 * s, 330 * s, 220 * s, 190 * s, 20 * s, '#1d2b55');
  x.strokeStyle = '#1d2b55'; x.lineWidth = 30 * s;
  x.beginPath(); x.arc(w / 2, 330 * s, 80 * s, Math.PI, 0); x.stroke();
  x.fillStyle = '#f2f2ee'; x.beginPath(); x.arc(w / 2, 410 * s, 22 * s, 0, 7); x.fill(); x.fillRect(w / 2 - 9 * s, 410 * s, 18 * s, 60 * s);
  rr(x, w / 2 - 170 * s, 600 * s, 150 * s, 90 * s, 10 * s, '#ffffff', '#1d2b55', 4 * s);
  rr(x, w / 2 + 20 * s, 600 * s, 150 * s, 90 * s, 10 * s, '#ffffff', '#1d2b55', 4 * s);
  T(x, 'Win', w / 2 - 95 * s, 646 * s, 46 * s, '#1d2b55', 700, 'center');
  T(x, 'L', w / 2 + 95 * s, 646 * s, 54 * s, '#1d2b55', 700, 'center');
  T(x, '+', w / 2, 646 * s, 46 * s, '#1d2b55', 700, 'center');
  wrap(x, 'Never leave your screen unlocked. Never share your password.', w / 2, 770 * s, 500 * s, 30 * s, 40 * s, '#333', 400, UI, 'center');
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

// Outer ring (cream) = PLAIN letters. Inner ring (navy) = ENCRYPTED letters. Letters stay upright.
export const WHEEL = { outer: 0.47, mid: 0.355, inner: 0.24 };
export function drawCipherWheel(x, w, h, shift = 0, hover = null) {
  const c = w / 2, R1 = w * WHEEL.outer, R2 = w * WHEEL.mid, R3 = w * WHEEL.inner;
  x.clearRect(0, 0, w, h);
  x.fillStyle = '#f1e6cc'; x.beginPath(); x.arc(c, c, R1, 0, 7); x.fill();
  x.strokeStyle = '#6b5420'; x.lineWidth = w * 0.008; x.stroke();
  x.fillStyle = '#1d2f45'; x.beginPath(); x.arc(c, c, R2, 0, 7); x.fill();
  x.strokeStyle = '#c9a85c'; x.lineWidth = w * 0.006; x.stroke();
  x.fillStyle = '#f1e6cc'; x.beginPath(); x.arc(c, c, R3, 0, 7); x.fill();
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 - Math.PI / 2, a2 = a + Math.PI / 26;
    x.strokeStyle = 'rgba(107,84,32,0.45)'; x.lineWidth = w * 0.002;
    x.beginPath(); x.moveTo(c + Math.cos(a2) * R3, c + Math.sin(a2) * R3); x.lineTo(c + Math.cos(a2) * R1, c + Math.sin(a2) * R1); x.stroke();
    const hot = hover === i;
    if (hot) {
      x.fillStyle = 'rgba(255,176,32,0.35)';
      x.beginPath(); x.arc(c, c, R1, a - Math.PI / 26, a + Math.PI / 26); x.arc(c, c, R3, a + Math.PI / 26, a - Math.PI / 26, true); x.closePath(); x.fill();
    }
    const p = String.fromCharCode(65 + i), q = String.fromCharCode(65 + (i + shift) % 26);
    T(x, p, c + Math.cos(a) * (R1 + R2) / 2, c + Math.sin(a) * (R1 + R2) / 2 + w * 0.003, w * 0.052, hot ? '#c3262c' : '#1d2b55', 800, 'center');
    T(x, q, c + Math.cos(a) * (R2 + R3) / 2, c + Math.sin(a) * (R2 + R3) / 2 + w * 0.003, w * 0.05, hot ? '#ffffff' : '#ffb020', 800, 'center');
  }
  T(x, 'KEY', c, c - w * 0.07, w * 0.038, '#6b5420', 700, 'center');
  T(x, String(shift), c, c + w * 0.02, w * 0.12, '#1d2b55', 800, 'center');
  T(x, 'outer: PLAIN', c, c + w * 0.115, w * 0.024, '#1d2b55', 700, 'center');
  T(x, 'inner: CODED', c, c + w * 0.15, w * 0.024, '#b07000', 700, 'center');
}

export function drawSign(x, w, h, text, col) {
  x.fillStyle = '#060606'; x.fillRect(0, 0, w, h);
  for (let yy = 4; yy < h; yy += 8) for (let xx = 4; xx < w; xx += 8) { x.fillStyle = 'rgba(255,255,255,0.03)'; x.fillRect(xx, yy, 4, 4); }
  x.shadowColor = col; x.shadowBlur = 18;
  fitT(x, text, w / 2, h / 2 + 4, w * 0.92, h * 0.56, col, 700, 'center', MONO);
  x.shadowBlur = 0;
}

export function drawKeypadFace(x, w, h, entry, state) {
  noiseFill(x, w, h, '#8d939a', 30, 21);
  rr(x, w * 0.1, h * 0.06, w * 0.8, h * 0.17, 8, '#0c1a10');
  const col = state === 'ok' ? '#5dff8a' : state === 'bad' ? '#ff4d4d' : '#9dffb0';
  T(x, state === 'bad' ? 'DENIED' : state === 'ok' ? 'OPEN' : (entry.padEnd(3, '_').split('').join(' ')), w / 2, h * 0.145, h * 0.09, col, 700, 'center', MONO);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];
  keys.forEach((k, i) => {
    const cx = w * (0.22 + (i % 3) * 0.28), cy = h * (0.34 + Math.floor(i / 3) * 0.17);
    rr(x, cx - w * 0.11, cy - h * 0.065, w * 0.22, h * 0.13, 10, '#2d3136', '#5b6168', 3);
    T(x, k, cx, cy, h * 0.06, '#e8e8e8', 700, 'center');
  });
  x.fillStyle = state === 'ok' ? '#2bff6a' : '#ff2222';
  x.beginPath(); x.arc(w * 0.5, h * 0.95, 9, 0, 7); x.fill();
}

export function drawRackFace(x, w, h, t, R) {
  x.fillStyle = '#0b0d10'; x.fillRect(0, 0, w, h);
  const u = h / 42;
  for (let i = 0; i < 42; i++) {
    const y = i * u;
    if (i % 7 === 6) continue;
    rr(x, w * 0.06, y + 1, w * 0.88, u - 2, 2, i % 3 ? '#1b1f25' : '#22272e');
    for (let k = 0; k < 6; k++) {
      const on = R() < (k === 0 ? 0.9 : 0.45);
      x.fillStyle = on ? (k === 0 ? '#38ff7a' : (R() < 0.85 ? '#3ad1ff' : '#ffb020')) : '#10161a';
      x.fillRect(w * (0.1 + k * 0.035), y + u * 0.35, w * 0.018, u * 0.3);
    }
    x.fillStyle = 'rgba(255,255,255,0.05)';
    for (let k = 0; k < 18; k++) x.fillRect(w * (0.42 + k * 0.028), y + u * 0.2, w * 0.012, u * 0.6);
  }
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

export function drawDoorSign(x, w, h) {
  x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#1d4fb8'; x.fillRect(0, 0, w, h * 0.42);
  fitT(x, 'SERVER ROOM', w / 2, h * 0.22, w * 0.9, h * 0.24, '#fff', 800, 'center');
  fitT(x, 'Authorised personnel only', w / 2, h * 0.62, w * 0.86, h * 0.13, '#1d2b55', 600, 'center');
  fitT(x, 'Keypad entry — do not prop open', w / 2, h * 0.82, w * 0.86, h * 0.1, '#444', 400, 'center');
}

export function drawSticky(x, w, h) {
  x.fillStyle = '#fbe36a'; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(0,0,0,0.06)'; x.fillRect(0, 0, w, h * 0.12);
  wrap(x, 'IT: STOP putting passwords on sticky notes!', w * 0.09, h * 0.3, w * 0.8, h * 0.115, h * 0.15, '#1d2b55', 400, HAND);
}

export function drawRansom(x, w, h) {
  x.fillStyle = '#5a0000'; x.fillRect(0, 0, w, h);
  T(x, 'YOUR FILES ARE ENCRYPTED', w / 2, h * 0.3, h * 0.09, '#fff', 800, 'center');
  T(x, 'Pay 5 BTC to recover them', w / 2, h * 0.45, h * 0.06, '#ffd0d0', 400, 'center');
  T(x, '!!', w / 2, h * 0.7, h * 0.22, '#ffb020', 800, 'center');
}

export const ASSETS = [
  ['ALEX-PC', '10.0.4.11', 'Alex Morgan (IT)'],
  ['SAM-PC', '10.0.4.12', 'Sam Patel (IT)'],
  ['FILE-SERVER', '10.0.4.5', 'Server room'],
  ['RECEPTION-PC', '10.0.4.23', 'Lee Turner (Reception)'],
  ['PRINTER-01', '10.0.4.40', 'Main office'],
  ['CCTV-NVR', '10.0.4.60', 'Server room'],
  ['HR-LAPTOP', '10.0.4.31', 'Priya Shah (HR)'],
];
export const INFECTED = 'RECEPTION-PC';
export const C2 = '185.220.101.47';

function pin(x, px, py, col) { x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.arc(px + 4, py + 4, 13, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(px, py, 13, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,0.5)'; x.beginPath(); x.arc(px - 4, py - 4, 4, 0, 7); x.fill(); }
function paper(x, X, Y, W, H, rot, col = '#fbfbf8') {
  x.save(); x.translate(X + W / 2, Y + H / 2); x.rotate(rot);
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(-W / 2 + 6, -H / 2 + 8, W, H);
  x.fillStyle = col; x.fillRect(-W / 2, -H / 2, W, H);
  x.translate(-W / 2, -H / 2);
}
export function drawNotice(x, w, h) {
  const s = w / 1600;
  noiseFill(x, w, h, '#b58552', 40, 31);
  const R = rng(8);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(60,35,10,${R() * 0.25})`; x.fillRect(R() * w, R() * h, 3, 3); }
  x.strokeStyle = '#6b4a2a'; x.lineWidth = 30 * s; x.strokeRect(0, 0, w, h);
  x.save(); x.scale(s, s);
  // asset register
  paper(x, 60, 60, 860, 640, -0.012);
  T(x, 'IT ASSET REGISTER', 40, 60, 46, '#1d2b55', 800);
  T(x, 'Main office network · 10.0.4.0/24 · updated Oct', 40, 108, 26, '#555');
  const cols = [40, 300, 500];
  ['Hostname', 'IP address', 'User / location'].forEach((t, i) => T(x, t, cols[i], 170, 28, '#1d2b55', 700));
  x.fillStyle = '#1d2b55'; x.fillRect(40, 192, 780, 3);
  ASSETS.forEach((r, k) => { const y = 232 + k * 56; if (k % 2) { x.fillStyle = '#eef1f6'; x.fillRect(30, y - 26, 800, 52); } r.forEach((t, i) => T(x, t, cols[i], y, 28, '#222', i === 0 ? 700 : 400, 'left', i === 1 ? MONO : UI)); });
  x.restore(); pin(x, 490, 80, '#c3262c');
  // USB warning
  paper(x, 990, 70, 520, 330, 0.03, '#fff3b0');
  T(x, 'FOUND A USB STICK?', 260, 60, 38, '#a4262c', 800, 'center');
  wrap(x, 'Do NOT plug it in! Attackers leave infected sticks lying around on purpose. Hand any you find to IT Security.', 40, 130, 440, 28, 40, '#3a2f00', 500);
  x.restore(); pin(x, 1250, 86, '#1d4fb8');
  // cake friday
  paper(x, 980, 460, 300, 260, -0.06, '#ffd8e6');
  T(x, 'CAKE', 150, 70, 54, '#a3245a', 800, 'center');
  T(x, 'FRIDAY', 150, 130, 54, '#a3245a', 800, 'center');
  T(x, "Priya's turn!", 150, 200, 30, '#5a2a3a', 500, 'center', HAND);
  x.restore(); pin(x, 1130, 476, '#2a9d4a');
  // fire plan
  paper(x, 1320, 480, 220, 300, 0.05);
  x.fillStyle = '#2a9d4a'; x.fillRect(0, 0, 220, 50); T(x, 'FIRE PLAN', 110, 26, 26, '#fff', 800, 'center');
  x.strokeStyle = '#333'; x.lineWidth = 3; x.strokeRect(25, 80, 170, 170); x.strokeRect(25, 80, 80, 80);
  x.strokeStyle = '#2a9d4a'; x.lineWidth = 6; x.beginPath(); x.moveTo(140, 220); x.lineTo(140, 120); x.lineTo(195, 120); x.stroke();
  x.restore(); pin(x, 1340, 500, '#ffb020');
  // phishing poster mini
  paper(x, 90, 750, 420, 200, 0.02, '#e3f0ff');
  T(x, 'Spot the phish:', 30, 50, 32, '#0f6cbd', 800);
  T(x, 'check the sender · hover links', 30, 110, 24, '#333');
  T(x, 'Report it to IT Security', 30, 155, 24, '#333');
  x.restore(); pin(x, 300, 764, '#c3262c');
  paper(x, 580, 770, 330, 190, -0.03);
  T(x, 'Guest Wi-Fi', 30, 50, 32, '#222', 700);
  T(x, 'Northgate-Guest', 30, 105, 26, '#333', 400, 'left', MONO);
  T(x, 'Ask reception for code', 30, 150, 24, '#666');
  x.restore(); pin(x, 745, 784, '#1d4fb8');
  x.restore();
}

export function drawTV(x, w, h, t) {
  const g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#0b1a3a'); g.addColorStop(1, '#1b2f6a');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(120,170,255,0.15)'; x.lineWidth = 2;
  for (let i = 0; i < 12; i++) { x.beginPath(); x.arc(w * 0.75, h * 0.4, 30 + i * 22 + (t * 20) % 22, 0, 7); x.stroke(); }
  rr(x, w * 0.66, h * 0.22, w * 0.18, h * 0.3, 10, '#ffb020');
  x.strokeStyle = '#ffb020'; x.lineWidth = w * 0.025; x.beginPath(); x.arc(w * 0.75, h * 0.22, w * 0.055, Math.PI, 0); x.stroke();
  x.fillStyle = '#0b1a3a'; x.beginPath(); x.arc(w * 0.75, h * 0.34, w * 0.018, 0, 7); x.fill();
  x.fillStyle = '#c3262c'; x.fillRect(0, h * 0.62, w * 0.24, h * 0.1);
  T(x, 'BREAKING', w * 0.12, h * 0.672, h * 0.07, '#fff', 800, 'center');
  x.fillStyle = 'rgba(255,255,255,0.95)'; x.fillRect(0, h * 0.72, w, h * 0.13);
  T(x, 'Ransomware attack hits UK firms', w * 0.03, h * 0.787, h * 0.075, '#111', 800);
  x.fillStyle = '#c3262c'; x.fillRect(0, h * 0.86, w, h * 0.14);
  const msg = '  EXPERTS: ISOLATE INFECTED MACHINES FROM THE NETWORK IMMEDIATELY  ·  DO NOT PAY THE RANSOM  ·  INFECTED PCS OFTEN "PHONE HOME" TO ATTACKERS EVERY FEW SECONDS  ·  REPORT ATTACKS TO THE NCSC  ·';
  x.save(); x.beginPath(); x.rect(0, h * 0.86, w, h * 0.14); x.clip();
  x.font = `700 ${h * 0.07}px ${UI}`; const mw = x.measureText(msg).width, off = (t * 90) % mw;
  T(x, msg + msg, -off, h * 0.932, h * 0.07, '#fff', 700);
  x.restore();
  T(x, 'NEWS 24', w * 0.04, h * 0.1, h * 0.08, '#ffffff', 800);
  T(x, 'LIVE', w * 0.96, h * 0.1, h * 0.06, '#ff5050', 800, 'right');
}

export function drawPrintout(x, w, h) {
  const s = w / 850;
  x.fillStyle = '#fdfdfb'; x.fillRect(0, 0, w, h);
  x.save(); x.scale(s, s);
  T(x, '!!! ATTENTION !!!', 425, 110, 56, '#111', 800, 'center', MONO);
  wrap(x, 'All your files have been encrypted by LOCKBYTE. Your documents, photos and databases are no longer accessible.\n\nTo recover them, pay 5 Bitcoin within 24 hours.\nDo not contact the police. Do not turn off your computers.', 80, 220, 690, 30, 44, '#222', 400, MONO);
  x.fillStyle = '#ddd'; x.fillRect(60, 960, 730, 2);
  T(x, 'PRINTER-01  ·  Job 4471  ·  09:11', 80, 1000, 30, '#444', 400, 'left', MONO);
  T(x, 'Sent from: 10.0.4.23', 80, 1046, 30, '#444', 700, 'left', MONO);
  x.restore();
}

export function drawBinders(x, w, h) {
  const R = rng(14), cols = ['#1d4fb8', '#c3262c', '#2a9d4a', '#ffb020', '#4b4f57', '#7a3fa0', '#e9e9e4'];
  let px = 0;
  const labels = ['POLICIES', 'GDPR', 'BACKUPS', 'NETWORK', 'ISO 27001', 'INVOICES', 'TRAINING', 'HR', 'MANUALS', 'AUDIT', 'VENDORS', '2023', '2024'];
  let k = 0;
  x.fillStyle = '#2a1d12'; x.fillRect(0, 0, w, h);
  while (px < w - 20) {
    const bw = 40 + R() * 40, bh = h * (0.75 + R() * 0.22), col = cols[Math.floor(R() * cols.length)];
    x.fillStyle = col; x.fillRect(px, h - bh, bw - 3, bh);
    x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(px + 6, h - bh + 20, bw - 15, bh * 0.35);
    x.save(); x.translate(px + bw / 2 - 1, h - bh + 20 + bh * 0.175); x.rotate(-Math.PI / 2);
    T(x, labels[k++ % labels.length], 0, 0, Math.min(18, bw * 0.4), '#222', 700, 'center'); x.restore();
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(px + bw / 2, h - bh * 0.25, 7, 0, 7); x.fill();
    px += bw;
  }
}

export function drawUSB(x, w, h) {
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  T(x, 'PAYROLL 2024', w / 2, h * 0.38, h * 0.3, '#a4262c', 800, 'center');
  T(x, 'CONFIDENTIAL', w / 2, h * 0.75, h * 0.22, '#222', 700, 'center');
}
