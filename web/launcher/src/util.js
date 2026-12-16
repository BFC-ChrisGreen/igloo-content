import * as THREE from 'three';

export const UI = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
export const HAND = "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', 'Comic Neue', cursive";
export const MONO = "Consolas, 'Cascadia Mono', 'Courier New', monospace";

export const rng = (s) => () => {
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const hdr = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

// on-demand rendering: anything that changes what's on screen asks for a new frame (see main.js)
export function kick() { if (globalThis.__iglooKick) globalThis.__iglooKick(); }
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.canvas = c;
  t.userData.ctx = c.getContext('2d');
  if (draw) draw(t.userData.ctx, w, h);
  t.needsUpdate = true;
  kick();
  return t;
}
export function redraw(t, draw) {
  const c = t.userData.canvas, x = t.userData.ctx;
  x.save(); x.clearRect(0, 0, c.width, c.height);
  draw(x, c.width, c.height);
  x.restore();
  t.needsUpdate = true;
  kick();
}

// Per-pixel noise texture (plaster, carpet, metal).
export function noiseFill(x, w, h, base, amp, seed = 1) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  const img = x.getImageData(0, 0, w, h), d = img.data, R = rng(seed);
  for (let i = 0; i < d.length; i += 4) {
    const n = (R() - 0.5) * amp;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  x.putImageData(img, 0, 0);
}

export function rr(x, X, Y, W, H, r, fill, stroke, lw = 2) {
  x.beginPath();
  x.roundRect(X, Y, W, H, r);
  if (fill) { x.fillStyle = fill; x.fill(); }
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); }
}
export function T(x, s, X, Y, size, col = '#fff', weight = 400, align = 'left', font = UI) {
  x.font = `${weight} ${size}px ${font}`;
  x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle';
  x.fillText(s, X, Y);
}
// Like T, but shrinks the font until the text fits in maxW.
export function fitT(x, s, X, Y, maxW, size, col = '#fff', weight = 400, align = 'left', font = UI) {
  let sz = size;
  x.font = `${weight} ${sz}px ${font}`;
  while (sz > 8 && x.measureText(s).width > maxW) { sz -= 1; x.font = `${weight} ${sz}px ${font}`; }
  T(x, s, X, Y, sz, col, weight, align, font);
  return sz;
}
export function wrap(x, text, X, Y, maxW, size, lh, col = '#000', weight = 400, font = UI, align = 'left') {
  x.font = `${weight} ${size}px ${font}`;
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(' ')) {
      const t = line ? line + ' ' + w : w;
      if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  if (col !== null) out.forEach((l, i) => T(x, l, X, Y + i * lh, size, col, weight, align, font));
  return out.length;
}

// Places an object on a ring around the viewer, facing the centre (0 deg = -z, clockwise from above).
export function dirAt(deg, elev = 0) {
  const a = deg * Math.PI / 180, e = elev * Math.PI / 180;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}
