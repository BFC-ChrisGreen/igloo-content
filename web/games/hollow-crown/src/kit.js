// Procedural building blocks for the crypt: stone textures, props and undead figures.
import * as THREE from 'three';
import { canvasTex, rng, hdr } from './util.js';

export const PI = Math.PI, FLOOR = -1.6;
export const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });

// ---------------------------------------------------------------- textures
function speckle(x, w, h, R, n, a, light) { for (let i = 0; i < n; i++) { x.fillStyle = light ? `rgba(255,255,255,${R() * a})` : `rgba(0,0,0,${R() * a})`; const s = 1 + R() * 3; x.fillRect(R() * w, R() * h, s, s); } }
export function stoneTex(seed = 1, base = [92, 88, 80], { bw = 128, bh = 64, moss = 0.25, crack = 6 } = {}) {
  return canvasTex(512, 512, (x, w, h) => {
    const R = rng(seed);
    x.fillStyle = `rgb(${base.map((c) => c * 0.55).join(',')})`; x.fillRect(0, 0, w, h);
    for (let r = 0; r * bh < h; r++) for (let c = -1; c * bw < w; c++) {
      const X = c * bw + (r % 2 ? bw / 2 : 0) + 3, Y = r * bh + 3, k = 0.82 + R() * 0.3;
      const g = x.createLinearGradient(X, Y, X, Y + bh);
      g.addColorStop(0, `rgb(${base.map((v) => Math.min(255, v * k * 1.12)).join(',')})`); g.addColorStop(1, `rgb(${base.map((v) => v * k * 0.82).join(',')})`);
      x.fillStyle = g; x.beginPath(); x.roundRect(X, Y, bw - 6, bh - 6, 6); x.fill();
    }
    speckle(x, w, h, R, 9000, 0.12, false); speckle(x, w, h, R, 5000, 0.07, true);
    x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 1.5;
    for (let i = 0; i < crack; i++) { let px = R() * w, py = R() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (R() - 0.5) * 40; py += R() * 22; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < 40 * moss; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, 'rgba(60,80,40,0.35)'); g.addColorStop(1, 'rgba(60,80,40,0)'); x.save(); x.translate(R() * w, R() * h); x.scale(1 + R() * 2, 0.6 + R()); x.fillStyle = g; x.fillRect(-30, -30, 60, 60); x.restore(); }
  });
}
export function flagTex(seed = 3) {
  return canvasTex(512, 512, (x, w, h) => {
    const R = rng(seed); x.fillStyle = '#1e1c19'; x.fillRect(0, 0, w, h);
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = 0.75 + R() * 0.35; x.fillStyle = `rgb(${82 * k},${78 * k},${70 * k})`; x.beginPath(); x.roundRect(i * s + 4, j * s + 4, s - 8, s - 8, 8); x.fill(); }
    speckle(x, w, h, R, 9000, 0.15, false); speckle(x, w, h, R, 3000, 0.06, true);
    x.strokeStyle = 'rgba(0,0,0,0.4)'; for (let i = 0; i < 8; i++) { let px = R() * w, py = R() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (R() - 0.5) * 50; py += (R() - 0.5) * 50; x.lineTo(px, py); } x.stroke(); }
  });
}
export function facesTex() {
  return canvasTex(512, 512, (x, w, h) => {
    const R = rng(9); x.fillStyle = '#4a463e'; x.fillRect(0, 0, w, h); speckle(x, w, h, R, 8000, 0.14, false);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const cx = c * 128 + 64 + (r % 2 ? 32 : 0), cy = r * 128 + 64;
      const g = x.createRadialGradient(cx - 10, cy - 14, 4, cx, cy, 50); g.addColorStop(0, '#8a8478'); g.addColorStop(1, '#3a362e');
      x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, 36, 46, 0, 0, 7); x.fill();
      x.fillStyle = '#121010'; x.beginPath(); x.ellipse(cx - 13, cy - 8, 7, 9, 0, 0, 7); x.ellipse(cx + 13, cy - 8, 7, 9, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(cx, cy + 22, 9 + R() * 6, 5 + R() * 8, 0, 0, 7); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy - 4); x.lineTo(cx - 3, cy + 10); x.stroke();
    }
  });
}
function grassTex() {
  return canvasTex(512, 512, (x, w, h) => {
    const R = rng(21); x.fillStyle = '#3a4a28'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const k = R(); x.strokeStyle = `rgba(${90 + k * 80},${110 + k * 70},${50 + k * 30},0.45)`; x.lineWidth = 1; const px = R() * w, py = R() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - 0.5) * 6, py - 4 - R() * 8); x.stroke(); }
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(120,100,60,${R() * 0.25})`; x.beginPath(); x.arc(R() * w, R() * h, 6 + R() * 20, 0, 7); x.fill(); }
  });
}
export const glowTex = canvasTex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
export const flameTex = canvasTex(64, 128, (x, w, h) => { const g = x.createRadialGradient(32, 92, 2, 32, 80, 60); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(32, 4); x.quadraticCurveTo(60, 70, 52, 100); x.quadraticCurveTo(32, 126, 12, 100); x.quadraticCurveTo(4, 70, 32, 4); x.fill(); });
export const smokeTex = canvasTex(128, 128, (x, w, h) => { const R = rng(5); for (let i = 0; i < 14; i++) { const cx = 30 + R() * 68, cy = 30 + R() * 68, r = 14 + R() * 26; const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); } });

// ---------------------------------------------------------------- flames and lights
// green ghost-fire or warm candle flames: an additive sprite plus a glow. ignite(k) fades them in.
export const GREEN = 0x60ff90, WARM = 0xffa850;
export function flame(col, size = 0.12, lit = 1) {
  const g = new THREE.Group();
  const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: hdr(col, 3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  f.scale.set(size, size * 2, 1); f.position.y = size * 0.8; g.add(f);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: hdr(col, 0.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.setScalar(size * 6); glow.position.y = size; g.add(glow);
  g.userData = { f, glow, size, lit, seed: Math.random() * 100, col };
  return g;
}
export function updateFlame(fl, t) {
  const u = fl.userData, k = u.lit, fl1 = 0.85 + Math.sin(t * 13 + u.seed) * 0.08 + Math.sin(t * 29 + u.seed * 2) * 0.06;
  fl.visible = k > 0.01;
  u.f.scale.set(u.size * k * fl1, u.size * 2 * k * (0.9 + 0.2 * fl1), 1);
  u.glow.material.opacity = k * (0.7 + 0.3 * fl1);
}
export function candles(n, col, R) {
  const g = new THREE.Group(), wax = std({ color: 0xd8ceb0, roughness: 0.6 }), flames = [];
  for (let i = 0; i < n; i++) {
    const hgt = 0.08 + R() * 0.22, c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, hgt, 8), wax);
    const a = R() * PI * 2, r = R() * 0.18; c.position.set(Math.cos(a) * r, hgt / 2, Math.sin(a) * r); g.add(c);
    const f = flame(col, 0.05 + R() * 0.03); f.position.set(c.position.x, hgt, c.position.z); g.add(f); flames.push(f);
  }
  g.userData.flames = flames;
  return g;
}

// ---------------------------------------------------------------- props
export function coffin(mat, lidMat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 2.1), mat); base.position.y = 0.375; g.add(base);
  const lid = new THREE.Group(); const lm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 2.2), lidMat); lid.add(lm);
  const effigy = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.5, 8), lidMat); effigy.rotation.x = PI / 2; effigy.position.y = 0.12; lid.add(effigy);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lidMat); head.position.set(0, 0.16, -0.82); lid.add(head);
  lid.position.y = 0.83; g.add(lid);
  g.userData.lid = lid;
  return g;
}
export function pillar(mat, h, r = 0.45) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 14), mat); shaft.position.y = h / 2; g.add(shaft);
  for (const y of [0.15, h - 0.15]) { const b = new THREE.Mesh(new THREE.BoxGeometry(r * 2.7, 0.3, r * 2.7), mat); b.position.y = y; g.add(b); }
  return g;
}
export function brazier(col) {
  const g = new THREE.Group(), iron = std({ color: 0x2a2624, metalness: 0.6, roughness: 0.5 });
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.0, 8), iron); leg.position.y = 0.5; g.add(leg);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.18, 0.3, 14, 1, true), iron); bowl.material.side = THREE.DoubleSide; bowl.position.y = 1.12; g.add(bowl);
  const coals = new THREE.Mesh(new THREE.CircleGeometry(0.38, 14), new THREE.MeshBasicMaterial({ color: hdr(col, 0.6) })); coals.rotation.x = -PI / 2; coals.position.y = 1.2; g.add(coals);
  const fl = [];
  for (let i = 0; i < 4; i++) { const f = flame(col, 0.28 + Math.random() * 0.12); f.position.set((Math.random() - 0.5) * 0.4, 1.18, (Math.random() - 0.5) * 0.4); g.add(f); fl.push(f); }
  const light = new THREE.PointLight(col, 0, 14, 1.4); light.position.y = 1.7; g.add(light);
  g.userData = { flames: fl, light, coals };
  return g;
}

// ---------------------------------------------------------------- undead figures
// a figure stands on its feet at the group origin, facing +z. Pivots: hips, shoulders. pose(): rise 0 = lying on its back, 1 = standing.
const bone = std({ color: 0xd8ccae, roughness: 0.75, emissive: 0x1c2018 }), dark = std({ color: 0x1a1612 });
const eyeMat = (col) => new THREE.SpriteMaterial({ map: glowTex, color: hdr(col, 2.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const limb = (len, r, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, len, 6), mat); m.position.y = -len / 2; return m; };
export function figure(kind = 'skeleton') {
  const k = { skeleton: { mat: bone, w: 1, eye: GREEN }, zombie: { mat: std({ color: 0x6a7258, roughness: 0.95, emissive: 0x101408 }), w: 1.25, eye: 0xc8ff60 }, ghoul: { mat: std({ color: 0x5a4a62, roughness: 0.9, emissive: 0x140c18 }), w: 1.05, eye: 0xff5050 }, king: { mat: std({ color: 0x4a4640, metalness: 0.6, roughness: 0.45, emissive: 0x0c140e }), w: 1.35, eye: GREEN } }[kind];
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const M = k.mat, W = k.w;
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32 * W, 0.14, 0.18), M); pelvis.position.y = 0.95; body.add(pelvis);
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * W, 0.04 * W, 0.42, 6), M); spine.position.y = 1.2; body.add(spine);
  let chest;
  if (kind === 'skeleton') {
    chest = new THREE.Group(); chest.position.y = 1.36;
    for (let i = 0; i < 5; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(0.15 - i * 0.012, 0.016, 5, 12, PI * 1.6), M); rib.rotation.set(PI / 2, 0, PI * 0.7); rib.position.y = 0.12 - i * 0.07; chest.add(rib); }
  } else { chest = new THREE.Mesh(new THREE.BoxGeometry(0.42 * W, 0.46, 0.26 * W), M); chest.position.y = 1.33; }
  body.add(chest);
  const head = new THREE.Group(); head.position.y = 1.7; body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.12 * (kind === 'king' ? 1.1 : 1), 12, 10), kind === 'king' ? bone : M); skull.scale.set(1, 1.1, 1.05); head.add(skull);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.1), kind === 'king' ? bone : M); jaw.position.set(0, -0.11, 0.04); head.add(jaw);
  const eyes = [];
  for (const sx of [-0.045, 0.045]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), dark); s.position.set(sx, 0.01, 0.1); head.add(s); const e = new THREE.Sprite(eyeMat(k.eye)); e.scale.setScalar(0.09); e.position.set(sx, 0.01, 0.13); head.add(e); eyes.push(e); }
  const arms = [], legs = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.22 * W, 1.52, 0); body.add(sh);
    const up = limb(0.32, 0.03 * W, M); sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.32; sh.add(el); el.add(limb(0.3, 0.026 * W, M));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045 * W, 6, 5), M); hand.position.y = -0.32; el.add(hand);
    sh.rotation.z = sx * 0.12; arms.push({ sh, el, hand });
    const hip = new THREE.Group(); hip.position.set(sx * 0.1 * W, 0.92, 0); body.add(hip);
    hip.add(limb(0.45, 0.04 * W, M)); const kn = new THREE.Group(); kn.position.y = -0.45; hip.add(kn); kn.add(limb(0.45, 0.034 * W, M));
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.18), M); foot.position.set(0, -0.46, 0.05); kn.add(foot);
    legs.push({ hip, kn });
  }
  const extras = {};
  if (kind === 'king') {
    const gold = std({ color: 0x8a6a22, metalness: 0.8, roughness: 0.35 });
    const crown = new THREE.Group(); crown.position.y = 0.11; head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.135, 0.07, 14, 1, true), gold); band.material.side = THREE.DoubleSide; crown.add(band);
    for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 4), gold); const a = (i / 6) * PI * 2; sp.position.set(Math.sin(a) * 0.13, 0.07, Math.cos(a) * 0.13); crown.add(sp); }
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M); p.scale.set(1, 0.7, 1); p.position.set(sx * 0.27, 1.55, 0); body.add(p); }
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.3, 1, 6), std({ color: 0x3a0a0a, side: THREE.DoubleSide, roughness: 1 })); cape.position.set(0, 1.0, -0.18); body.add(cape);
    const sword = new THREE.Group(); const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.012), std({ color: 0x8a9098, metalness: 0.9, roughness: 0.3 })); blade.position.y = -0.55; sword.add(blade);
    const runes = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.8, 0.014), new THREE.MeshBasicMaterial({ color: hdr(GREEN, 1.4) })); runes.position.y = -0.55; sword.add(runes);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.05), gold); sword.add(guard);
    sword.position.y = -0.33; sword.rotation.x = PI; arms[1].el.add(sword);
    extras.crown = crown; extras.sword = sword; extras.cape = cape;
  }
  const fig = { root, body, head, arms, legs, eyes, kind, extras, rise: 1, eyeK: 1 };
  fig.pose = (rise, t = 0, opts = {}) => {
    fig.rise = rise;
    // lying on the back (body rotated -90 deg about x around the feet), sitting up, then standing
    const lie = 1 - THREE.MathUtils.smoothstep(rise, 0, 0.6), stand = THREE.MathUtils.smoothstep(rise, 0.35, 1);
    body.rotation.x = -lie * PI / 2; body.position.y = -lie * 0.0;
    for (const l of legs) { l.hip.rotation.x = -(1 - stand) * 0.9 * (1 - lie); l.kn.rotation.x = (1 - stand) * 1.6 * (1 - lie); }
    body.position.y = -(1 - stand) * (1 - lie) * 0.35;
    const sway = opts.sway ?? (rise > 0.9 ? 1 : 0);
    head.rotation.z = Math.sin(t * 1.3 + root.id) * 0.06 * sway; head.rotation.x = (opts.look ?? 0);
    arms.forEach((a, i) => { a.sh.rotation.x = (opts.reach ?? 0) * -1.2 + Math.sin(t * 1.7 + i * 2 + root.id) * 0.08 * sway; a.el.rotation.x = -(opts.bend ?? 0.2); });
    for (const e of eyes) e.material.opacity = fig.eyeK;
  };
  fig.sit = (k) => { // seated on a throne (king): thighs forward, body lowered
    for (const l of legs) { l.hip.rotation.x = -k * PI / 2; l.kn.rotation.x = k * PI / 2; }
    body.position.y = -k * 0.45;
  };
  fig.pose(1);
  return fig;
}

export function moorGround() {
  const t = grassTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40);
  const g = new THREE.Group(), mat = std({ map: t, roughness: 1 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(500, 500, 1, 1), mat); m.rotation.x = -PI / 2; m.position.y = FLOOR; g.add(m);
  // rolling hills: flattened domes out on the horizon
  const R = rng(8), hm = std({ color: 0x3a4a2a, roughness: 1 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2 + R() * 0.3, d = 120 + R() * 120, r = 40 + R() * 50; const h = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 8, 0, PI * 2, 0, PI / 2), hm); h.scale.y = 0.12 + R() * 0.12; h.position.set(Math.sin(a) * d, FLOOR - 1, -Math.cos(a) * d); g.add(h); }
  return g;
}
