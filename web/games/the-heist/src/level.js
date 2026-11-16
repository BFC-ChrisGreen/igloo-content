// The museum, built procedurally: floors, walls, art, doors, lasers, cameras, phones, guards, the sapphire.
import * as THREE from 'three';
import { MAP, MW, MH, at, tc, TILE, WALL_H, areaAt, DOORS, LASERS, CAMERAS, PHONES, PLINTHS, SCULPTURES, JEWEL, DESK, READABLES } from './heist.js';
import { canvasTex, noiseFill, rng, hdr, rr, T, fitT, wrap, UI, HAND } from './util.js';

const PI = Math.PI;
// position on the wall face of a floor tile; the object's local +z faces into the room
export function wallPlace(tx, ty, side, off = 0.02) {
  if (side === 'N') return { x: tc(tx), z: ty * TILE + off, ry: 0 };
  if (side === 'S') return { x: tc(tx), z: ty * TILE + TILE - off, ry: PI };
  if (side === 'W') return { x: tx * TILE + off, z: tc(ty), ry: PI / 2 };
  return { x: tx * TILE + TILE - off, z: tc(ty), ry: -PI / 2 };
}
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...o });

// ---------------------------------------------------------------- textures
function floorTex(kind) {
  return canvasTex(512, 512, (x, w, h) => {
    const R = rng(kind.length * 77);
    if (kind === 'lobby') {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        x.fillStyle = (i + j) % 2 ? '#c9c2b4' : '#ece6da'; x.fillRect(i * 256, j * 256, 256, 256);
        x.strokeStyle = (i + j) % 2 ? 'rgba(90,80,70,0.25)' : 'rgba(120,110,100,0.18)'; x.lineWidth = 1.5;
        for (let v = 0; v < 3; v++) { x.beginPath(); let px = i * 256 + R() * 256, py = j * 256; x.moveTo(px, py); for (let s = 0; s < 12; s++) { px += (R() - 0.5) * 50; py += 22; x.lineTo(px, py); } x.stroke(); }
      }
      x.strokeStyle = '#8c8578'; x.lineWidth = 3; x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(256, 0); x.lineTo(256, h); x.moveTo(0, 256); x.lineTo(w, 256); x.stroke();
    } else if (kind === 'gallery') {
      for (let r = 0; r < 16; r++) for (let c = 0; c < 4; c++) {
        const off = (r % 2) * 64, l = 40 + R() * 14;
        x.fillStyle = `hsl(28, 45%, ${l}%)`; x.fillRect(c * 128 + off - 128 * (off && c === 3 ? 0 : 0), r * 32, 128, 32);
        x.fillStyle = `hsl(28, 45%, ${l}%)`; if (off && c === 0) x.fillRect(-64, r * 32, 128, 32);
        x.strokeStyle = 'rgba(40,20,8,0.6)'; x.lineWidth = 2; x.strokeRect(c * 128 + off, r * 32, 128, 32);
        for (let g = 0; g < 4; g++) { x.strokeStyle = 'rgba(60,30,10,0.15)'; x.beginPath(); const yy = r * 32 + 4 + R() * 24; x.moveTo(c * 128 + off, yy); x.lineTo(c * 128 + off + 128, yy + (R() - 0.5) * 4); x.stroke(); }
      }
    } else if (kind === 'hall') {
      noiseFill(x, w, h, '#a49c8e', 26, 5);
      x.strokeStyle = '#6e675c'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4); x.beginPath(); x.moveTo(0, 256); x.lineTo(w, 256); x.moveTo(256, 256); x.lineTo(256, h); x.moveTo(170, 0); x.lineTo(170, 256); x.stroke();
    } else if (kind === 'vault') {
      noiseFill(x, w, h, '#1d222c', 16, 9);
      x.strokeStyle = '#2e3646'; x.lineWidth = 3; x.strokeRect(1, 1, w - 2, h - 2);
      x.strokeStyle = '#8a7340'; x.lineWidth = 2; x.strokeRect(40, 40, w - 80, h - 80);
    } else if (kind === 'door') {
      noiseFill(x, w, h, '#5a6068', 30, 3);
      x.strokeStyle = '#3a3e44'; x.lineWidth = 3; for (let i = 0; i < w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, h); x.stroke(); }
    } else { // corridor lino
      noiseFill(x, w, h, '#6d7378', 22, 2);
      x.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 400; i++) x.fillRect(R() * w, R() * h, 3, 3);
      x.strokeStyle = '#4c5156'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2);
    }
  });
}
function wallTex() {
  const t = canvasTex(256, 460, (x, w, h) => {
    noiseFill(x, w, h, '#e6e6e6', 12, 4);
    const m = (y) => h - (y / WALL_H) * h;
    x.fillStyle = '#ffffff'; x.fillRect(0, m(3.45), w, m(3.3) - m(3.45));
    x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(0, m(3.3), w, 3);
    x.fillStyle = '#f4f4f4'; x.fillRect(0, m(1.02), w, m(0.95) - m(1.02)); x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(0, m(0.95), w, 2);
    x.fillStyle = '#262626'; x.fillRect(0, m(0.16), w, h - m(0.16));
  });
  return t;
}
function ceilTex() {
  return canvasTex(256, 256, (x, w, h) => {
    noiseFill(x, w, h, '#2b2d30', 10, 8);
    x.strokeStyle = '#1b1c1e'; x.lineWidth = 4; x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
  });
}
function paintingTex(i) {
  return canvasTex(400, 300, (x, w, h) => {
    const R = rng(31 + i * 17);
    if (i % 4 === 0) { // landscape
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f2c27a'); g.addColorStop(0.6, '#e4875a'); g.addColorStop(1, '#6a3b3a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff3c8'; x.beginPath(); x.arc(w * (0.3 + R() * 0.4), h * 0.42, 26, 0, 7); x.fill();
      ['#5a4a58', '#3c3342', '#252028'].forEach((c, k) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let s = 0; s <= 20; s++) x.lineTo((s / 20) * w, h * (0.55 + k * 0.12) + Math.sin(s * 0.7 + k * 2 + R() * 0.3) * 18); x.lineTo(w, h); x.fill(); });
    } else if (i % 4 === 1) { // colour field
      x.fillStyle = '#5a1e22'; x.fillRect(0, 0, w, h);
      x.filter = 'blur(6px)'; x.fillStyle = '#c8462e'; x.fillRect(30, 26, w - 60, h * 0.45); x.fillStyle = '#e8a23a'; x.fillRect(30, h * 0.58, w - 60, h * 0.32); x.filter = 'none';
    } else if (i % 4 === 2) { // portrait
      const g = x.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#5b5040'); g.addColorStop(1, '#151210'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#1a1612'; x.beginPath(); x.ellipse(w / 2, h * 1.02, 120, 110, 0, 0, 7); x.fill();
      x.fillStyle = '#c99a78'; x.beginPath(); x.ellipse(w / 2, h * 0.42, 52, 66, 0, 0, 7); x.fill();
      x.fillStyle = '#2a1e16'; x.beginPath(); x.ellipse(w / 2, h * 0.3, 58, 40, 0, PI, 2 * PI); x.fill();
    } else { // seascape
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9fb8c8'); g.addColorStop(0.5, '#dfe6e8'); g.addColorStop(0.52, '#3d6478'); g.addColorStop(1, '#1d3442'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#f4f0e8'; x.beginPath(); x.moveTo(w * 0.55, h * 0.5); x.lineTo(w * 0.62, h * 0.22); x.lineTo(w * 0.64, h * 0.5); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.35)'; for (let k = 0; k < 30; k++) { x.beginPath(); const yy = h * 0.55 + R() * h * 0.4; x.moveTo(R() * w, yy); x.lineTo(R() * w, yy); x.stroke(); }
    }
    for (let k = 0; k < 2500; k++) { x.fillStyle = `rgba(${R() > 0.5 ? 255 : 0},${R() > 0.5 ? 255 : 0},0,0.04)`; x.fillRect(R() * w, R() * h, 2, 2); }
  });
}
function blobTex() {
  return canvasTex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
}
function glowTex() {
  return canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
}

// a readable sign as a canvas (noticeboard, note, plaques) - drawn the same way the HUD shows them
function noticeboardTex(H) {
  return canvasTex(1024, 700, (x, w, h) => {
    noiseFill(x, w, h, '#a87a4a', 30, 12);
    x.strokeStyle = '#4a3218'; x.lineWidth = 26; x.strokeRect(13, 13, w - 26, h - 26);
    const card = (X, Y, W, Hh, bg, rot, draw) => { x.save(); x.translate(X + W / 2, Y + Hh / 2); x.rotate(rot); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(-W / 2 + 6, -Hh / 2 + 8, W, Hh); x.fillStyle = bg; x.fillRect(-W / 2, -Hh / 2, W, Hh); x.translate(-W / 2, -Hh / 2); draw(W, Hh); x.restore(); x.fillStyle = '#c4302b'; x.beginPath(); x.arc(X + W / 2, Y + 14, 9, 0, 7); x.fill(); };
    card(60, 60, 520, 400, '#fbfaf4', -0.02, (W) => {
      T(x, 'NIGHT STAFF', W / 2, 60, 52, '#b3201c', 900, 'center', UI);
      wrap(x, 'The gallery door code has changed. The new code is', 30, 130, W - 60, 34, 44, '#222', 500, UI);
      T(x, H.codes.d1, W / 2, 280, 96, '#111', 800, 'center', UI);
      fitT(x, 'Do not write it down anywhere else!', W / 2, 360, W - 50, 28, '#444', 600, 'center', UI);
    });
    card(640, 70, 320, 220, '#ffe98a', 0.04, (W) => { T(x, 'FIRE DRILL', W / 2, 50, 38, '#222', 800, 'center', UI); wrap(x, 'Thursday at 2pm. Meet in the car park.', 24, 110, W - 48, 28, 36, '#333', 500, UI); });
    card(660, 340, 300, 250, '#cfe7ff', -0.05, (W) => { T(x, 'LOST', W / 2, 50, 40, '#123', 800, 'center', UI); wrap(x, 'One blue umbrella. Please hand in at the front desk.', 22, 110, W - 44, 27, 34, '#234', 500, UI); });
    card(120, 500, 380, 150, '#ffffff', 0.03, (W) => { T(x, 'CAFÉ CLOSED', W / 2, 48, 36, '#333', 800, 'center', UI); fitT(x, 'for deep cleaning this week', W / 2, 104, W - 40, 26, '#555', 500, 'center', UI); });
  });
}
function noteTex(H) {
  return canvasTex(700, 500, (x, w, h) => {
    x.fillStyle = '#fbf6dc'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(80,120,200,0.35)'; x.lineWidth = 2; for (let y = 70; y < h; y += 44) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
    x.strokeStyle = 'rgba(220,60,60,0.4)'; x.beginPath(); x.moveTo(60, 0); x.lineTo(60, h); x.stroke();
    const lines = ['Mike,', 'the vault door code is now the YEAR', 'on the plaque under the TALL', 'sculpture in the sculpture hall.', `Case sensor service PIN: ${H.codes.pin}`, 'Only switch it off for cleaning!', '                       Sandra'];
    lines.forEach((l, i) => fitT(x, l, 76, 56 + i * 44 + 14, w - 96, 34, '#1d2a6a', 600, 'left', HAND));
  });
}
function plaqueTex(title, sub, year) {
  return canvasTex(600, 300, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c9a45a'); g.addColorStop(0.5, '#f0d690'); g.addColorStop(1, '#a8823c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#6e5420'; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28);
    fitT(x, title, w / 2, 80, w - 80, 56, '#2a1e08', 800, 'center', 'Georgia, serif');
    fitT(x, sub, w / 2, 150, w - 80, 32, '#3a2a10', 500, 'center', 'Georgia, serif');
    fitT(x, `Gifted to the museum in ${year}`, w / 2, 215, w - 80, 34, '#2a1e08', 600, 'center', 'Georgia, serif');
  });
}
function signTex(text, bg, fg) { return canvasTex(512, 160, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); fitT(x, text, w / 2, h / 2 + 4, w - 40, 96, fg, 800, 'center', UI); }); }

// ---------------------------------------------------------------- figures
function figure(kind) {
  const g = new THREE.Group();
  const isGuard = kind === 'guard';
  const cloth = std({ color: isGuard ? 0x1d2a44 : 0x141414, roughness: 0.85 });
  const skin = std({ color: 0xc89a7c });
  const legs = [];
  for (const sx of [-0.11, 0.11]) {
    const hip = new THREE.Group(); hip.position.set(sx, 0.92, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.9, 0.2), std({ color: isGuard ? 0x15192a : 0x0e0e0e, roughness: 0.9 })); leg.position.y = -0.45; hip.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.3), std({ color: 0x050505 })); shoe.position.set(0, -0.88, -0.04); hip.add(shoe);
    g.add(hip); legs.push(hip);
  }
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.26), cloth); torso.position.y = 1.23; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), skin); head.position.y = 1.68; g.add(head);
  if (isGuard) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.09, 16), cloth); cap.position.y = 1.78; g.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.14), std({ color: 0x0a0d16 })); brim.position.set(0, 1.74, -0.15); g.add(brim);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.01), std({ color: 0xd8c060, metalness: 0.8, roughness: 0.3 })); badge.position.set(-0.12, 1.36, -0.135); g.add(badge);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.05, 0.27), std({ color: 0xc8d040, emissive: 0x303000 })); strip.position.y = 1.08; g.add(strip);
  } else {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12, 0, PI * 2, 0, PI * 0.6), cloth); hood.position.y = 1.7; g.add(hood);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.16), std({ color: 0x222a20 })); bag.position.set(0, 1.2, 0.2); g.add(bag);
  }
  const arms = [];
  for (const sx of [-0.3, 0.3]) {
    const sh = new THREE.Group(); sh.position.set(sx, 1.5, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.14), cloth); arm.position.y = -0.3; sh.add(arm);
    g.add(sh); arms.push(sh);
  }
  if (isGuard) { arms[1].rotation.x = 1.2; const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 10), std({ color: 0x222222, metalness: 0.6 })); torch.rotation.x = PI / 2; torch.position.set(0, -0.62, -0.06); arms[1].add(torch); }
  g.userData = { legs, arms };
  return g;
}
export function animateFigure(g, phase, moving) {
  const s = moving ? Math.sin(phase) * 0.5 : 0;
  g.userData.legs[0].rotation.x = s; g.userData.legs[1].rotation.x = -s;
  g.userData.arms[0].rotation.x = -s * 0.7;
}

// ---------------------------------------------------------------- build
export function buildMuseum(H) {
  const root = new THREE.Group();
  const add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };
  const R = rng(H.seed);
  const blob = blobTex(), glow = glowTex();
  const shadow = (x, z, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(x, 0.012, z); root.add(m); };
  const glowSprite = (col, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(size, size, 1); return s; };

  // floors, per area texture
  const kinds = { lobby: 'lobby', gallery: 'gallery', corridor: 'corridor', hall: 'hall', vault: 'vault', door: 'door' };
  const tiles = {}; for (const k in kinds) tiles[k] = [];
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const c = at(tx, ty); if (c === '#') continue;
    const a = c === '1' || c === '2' ? null : areaAt(tx, ty);
    tiles[a ? a.id : 'door'].push([tx, ty]);
  }
  const fg = new THREE.PlaneGeometry(TILE, TILE); fg.rotateX(-PI / 2);
  for (const [k, list] of Object.entries(tiles)) {
    if (!list.length) continue;
    const mat = std({ map: floorTex(k), roughness: k === 'gallery' ? 0.55 : k === 'corridor' ? 0.8 : 0.35, metalness: k === 'vault' ? 0.2 : 0 });
    const im = new THREE.InstancedMesh(fg, mat, list.length), M = new THREE.Matrix4();
    list.forEach(([tx, ty], i) => { M.makeTranslation(tc(tx), 0, tc(ty)); im.setMatrixAt(i, M); });
    root.add(im);
  }
  // walls: one face per floor-tile side that touches solid wall, tinted by area
  const faces = [];
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const c = at(tx, ty); if (c === '#') continue;
    const a = c === '1' || c === '2' ? null : areaAt(tx, ty);
    for (const [side, ox, oy] of [['N', 0, -1], ['S', 0, 1], ['W', -1, 0], ['E', 1, 0]]) if (at(tx + ox, ty + oy) === '#') faces.push({ ...wallPlace(tx, ty, side, 0), col: a ? a.wall : '#6a6f75' });
  }
  const wg = new THREE.PlaneGeometry(TILE, WALL_H); wg.translate(0, WALL_H / 2, 0);
  const walls = new THREE.InstancedMesh(wg, std({ map: wallTex(), roughness: 0.92 }), faces.length);
  { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
    faces.forEach((f, i) => { Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.ry); M.compose(new THREE.Vector3(f.x, 0, f.z), Q, S); walls.setMatrixAt(i, M); walls.setColorAt(i, C.set(f.col)); }); }
  root.add(walls);
  // ceiling
  const ct = ceilTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(MW, MH);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(MW * TILE, MH * TILE), std({ map: ct, roughness: 0.95 }));
  ceil.rotation.x = PI / 2; ceil.position.set((MW * TILE) / 2, WALL_H, (MH * TILE) / 2); root.add(ceil);

  // lights: dim night lighting, one per area
  root.add(new THREE.HemisphereLight(0x8e9ab8, 0x2a2622, 0.75));
  const lamp = (x, z, col, k) => {
    const l = new THREE.PointLight(col, k, 0, 2); l.position.set(x, WALL_H - 0.75, z); root.add(l);
    const fix = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), new THREE.MeshBasicMaterial({ color: hdr(col, 0.9) })); fix.rotation.x = PI / 2; fix.position.set(x, WALL_H - 0.01, z); root.add(fix);
  };
  lamp(tc(2.5), tc(2), 0xffe2b8, 14); lamp(tc(8.5), tc(3), 0xffd2a0, 18); lamp(tc(14.5), tc(3), 0xc8e0ff, 10); lamp(tc(17), tc(6.5), 0xc8e0ff, 10);
  lamp(tc(15), tc(10.5), 0xb8e4e0, 20); lamp(tc(8), tc(10.5), 0x9fb8ff, 9);

  // lobby: entrance doors, exit sign, rug, noticeboard, front desk
  for (const tx of [2, 3]) {
    const p = wallPlace(tx, 1, 'N', 0.03);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.5), std({ color: 0x1a2a34, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.85 })); add(door, p.x, 1.25, p.z, p.ry);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.06), std({ color: 0x777777, metalness: 0.8, roughness: 0.3 })); add(frame, p.x, 2.52, p.z, p.ry);
  }
  { const p = wallPlace(2, 1, 'N', 0.05); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28), new THREE.MeshBasicMaterial({ map: signTex('EXIT', '#0b7a3a', '#e8ffe8'), color: hdr(0xffffff, 1.4) })); add(s, p.x + 1, 2.95, p.z, p.ry); const g2 = glowSprite(0x20ff70, 1.6); g2.material.opacity = 0.35; add(g2, p.x + 1, 2.95, p.z + 0.2); }
  { const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2), std({ map: canvasTex(920, 640, (x, w, h) => { x.fillStyle = '#5c1418'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a45a'; x.lineWidth = 14; x.strokeRect(30, 30, w - 60, h - 60); x.lineWidth = 3; x.strokeRect(54, 54, w - 108, h - 108); fitT(x, 'THE KESSLER MUSEUM', w / 2, h / 2 - 30, w - 160, 70, '#e6c878', 700, 'center', 'Georgia, serif'); fitT(x, 'EST. 1872', w / 2, h / 2 + 50, w - 200, 40, '#c9a45a', 500, 'center', 'Georgia, serif'); }), roughness: 1 }));
    rug.rotation.x = -PI / 2; rug.position.set(tc(2.5), 0.01, tc(2.2)); root.add(rug); }
  const readables = [];
  { const p = wallPlace(1, 2, 'W', 0.04); const b = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.957), std({ map: noticeboardTex(H), roughness: 0.9 })); add(b, p.x, 1.55, p.z, p.ry);
    readables.push({ id: 'notice', x: p.x + 0.7, z: p.z, label: 'Read the noticeboard' }); }
  { const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 0.7), std({ color: 0x3a2a1c, roughness: 0.5 })); add(desk, tc(3.6), 0.525, tc(3) - 0.3); shadow(tc(3.6), tc(3) - 0.3, 2.4);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.04, 0.8), std({ color: 0x9a8a70, roughness: 0.3 })); add(top, tc(3.6), 1.07, tc(3) - 0.3); }

  // gallery: paintings, plinths with vases, the desk with the note, velvet bench
  const paint = (tx, ty, side, i, w = 1.5, h = 1.1) => {
    const p = wallPlace(tx, ty, side, 0.06), g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.08), std({ color: 0xb08a3a, metalness: 0.7, roughness: 0.35 }));
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: paintingTex(i), roughness: 0.6 })); pic.position.z = 0.045;
    g.add(frame, pic); add(g, p.x, 1.65, p.z, p.ry);
    const spot = glowSprite(0xffe0b0, 1.2); spot.material.opacity = 0.18; spot.position.set(p.x, 2.5, p.z); spot.position.add(new THREE.Vector3(Math.sin(p.ry) * 0.2, 0, Math.cos(p.ry) * 0.2)); root.add(spot);
  };
  paint(7, 1, 'N', 0); paint(11, 1, 'N', 1, 1.2, 1.4); paint(6, 3, 'W', 2, 1.0, 1.3); paint(6, 4, 'W', 3); paint(11, 2, 'E', 4); paint(11, 4, 'E', 5, 1.2, 1.4); paint(9, 5, 'S', 6, 1.8, 1.1);
  paint(13, 3, 'N', 7, 1.0, 0.8); paint(15, 3, 'S', 8, 1.0, 0.8); paint(17, 5, 'E', 9, 0.8, 1.0); paint(13, 9, 'N', 10, 2.2, 1.4); paint(16, 9, 'N', 11, 1.5, 1.1);
  const vaseMat = [std({ color: 0x2a5a8a, roughness: 0.25 }), std({ color: 0xb04a2a, roughness: 0.3 })];
  PLINTHS.forEach(([tx, ty], i) => {
    const x = tc(tx), z = tc(ty);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.0, 0.75), std({ color: 0xe8e4dc, roughness: 0.6 })), x, 0.5, z); shadow(x, z, 1.5);
    const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push(new THREE.Vector2(0.06 + Math.sin(t * PI) * 0.2 + (t > 0.85 ? (t - 0.85) * 0.6 : 0), t * 0.6)); }
    add(new THREE.Mesh(new THREE.LatheGeometry(pts, 24), vaseMat[i]), x, 1.0, z);
  });
  { const x = tc(DESK[0]), z = tc(DESK[1]) + 0.45;
    add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.75), std({ color: 0x5a3a22, roughness: 0.4 })), x, 0.76, z); shadow(x, z, 2);
    for (const [ox, oz] of [[-0.68, -0.32], [0.68, -0.32], [-0.68, 0.32], [0.68, 0.32]]) add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.05), std({ color: 0x3a2414 })), x + ox, 0.37, z + oz);
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), std({ map: noteTex(H), roughness: 0.9 })); note.rotation.x = -PI / 2; note.rotation.z = 0.12; note.position.set(x - 0.15, 0.79, z - 0.05); root.add(note);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.04, 16), std({ color: 0x222222 })), x + 0.5, 0.8, z + 0.1);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 8), std({ color: 0x333333 })), x + 0.5, 1.0, z + 0.1);
    const shade = add(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 16, 1, true), std({ color: 0x1c4a2a, side: THREE.DoubleSide })), x + 0.45, 1.2, z + 0.05); shade.rotation.z = 0.5;
    const bulb = glowSprite(0xffd28a, 0.9); bulb.material.opacity = 0.7; bulb.position.set(x + 0.42, 1.12, z + 0.05); root.add(bulb);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })); pool.rotation.x = -PI / 2; pool.position.set(x - 0.05, 0.79, z); root.add(pool);
    readables.push({ id: 'desk', x, z: z - 0.6, label: 'Read the note on the desk' }); }
  { const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.6), std({ color: 0x5a1a22, roughness: 0.9 })); add(bench, tc(8.5), 0.225, tc(3.5)); shadow(tc(8.5), tc(3.5), 2.6); }

  // sculpture hall
  SCULPTURES.forEach((s) => {
    const x = tc(s.tx), z = tc(s.ty);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 1.1), std({ color: 0x3a3e44, roughness: 0.4 })), x, 0.3, z); shadow(x, z, 2.2);
    if (s.kind === 'obelisk') add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.38, 2.6, 4), std({ color: 0x8a5a2a, metalness: 0.9, roughness: 0.35 })), x, 1.9, z, PI / 4);
    else add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 24), std({ color: 0xc8ccd0, metalness: 1, roughness: 0.12 })), x, 1.05, z);
    // plaque on a small lectern in front (south side)
    const px = x, pz = z + 1.0;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), std({ color: 0x222222, metalness: 0.5 })), px, 0.45, pz);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), std({ map: s.kind === 'obelisk' ? plaqueTex('OBELISK No. 4', 'Cast bronze', H.codes.d2) : plaqueTex('THE ORB', 'Polished steel', H.orbYear), metalness: 0.5, roughness: 0.35 }));
    pl.position.set(px, 0.95, pz + 0.04); pl.rotation.x = -0.6; root.add(pl);
    readables.push({ id: s.kind, x: px, z: pz + 0.5, label: 'Read the plaque' });
  });
  for (const [x, z] of [[tc(13.5), tc(9) - 0.5], [tc(16.5), tc(12) + 0.5]]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.5, 20), std({ color: 0x3a3a34 })), x, 0.25, z); add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), std({ color: 0x2a4a2a, roughness: 1 })), x, 0.85, z); }

  // the vault: sapphire in a case, two other cases, velvet ropes
  const jx = tc(JEWEL[0]), jz = tc(JEWEL[1]);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.9), std({ color: 0x1a1410, roughness: 0.4 })), jx, 0.5, jz); shadow(jx, jz, 2);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.95), std({ color: 0xb08a3a, metalness: 0.8, roughness: 0.3 })), jx, 1.02, jz);
  const glass = add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), std({ color: 0xaaccff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false })), jx, 1.34, jz);
  const gem = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), std({ color: 0x1840ff, emissive: hdr(0x2050ff, 1.8), roughness: 0.1, metalness: 0.3, flatShading: true })), jx, 1.24, jz);
  gem.scale.set(1, 1.3, 1);
  const gemGlow = glowSprite(0x4070ff, 0.9); gemGlow.material.opacity = 0.55; gemGlow.position.set(jx, 1.24, jz); root.add(gemGlow);
  const cushion = add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.4), std({ color: 0x6a0a1a, roughness: 1 })), jx, 1.08, jz);
  const sensorLed = add(new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: hdr(0xff2020, 3) })), jx + 0.38, 0.92, jz + 0.46);
  const jspot = new THREE.SpotLight(0xd8e4ff, 40, 8, 0.3, 0.5, 2); jspot.position.set(jx, WALL_H - 0.1, jz); jspot.target.position.set(jx, 1, jz); root.add(jspot, jspot.target);
  for (const [cx, cz, col] of [[tc(6) + 0.2, tc(12), 0xd8b040], [tc(10) - 0.2, tc(12), 0xe0e0e8]]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.95, 0.8), std({ color: 0x1a1410 })), cx, 0.475, cz); shadow(cx, cz, 1.6);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.65), std({ color: 0xaaccff, roughness: 0.05, transparent: true, opacity: 0.14, depthWrite: false })), cx, 1.2, cz);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 24), std({ color: col, metalness: 1, roughness: 0.25 })), cx, 1.1, cz).rotation.x = 1.2;
  }
  const rope = std({ color: 0x8a1020, roughness: 1 }), brass = std({ color: 0xc8a050, metalness: 0.9, roughness: 0.3 });
  const posts = [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]];
  posts.forEach(([ox, oz], i) => {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 10), brass), jx + ox, 0.475, jz + oz);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 16), brass), jx + ox, 0.015, jz + oz);
    if (i === 3) return; // gap on the south side to step through
    const [nx, nz] = posts[(i + 1) % 4], len = Math.hypot(nx - ox, nz - oz);
    const r = add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 8), rope), jx + (ox + nx) / 2, 0.82, jz + (oz + nz) / 2); r.rotation.z = PI / 2; r.rotation.y = Math.atan2(-(nz - oz), nx - ox);
  });

  // doors: steel shutters that roll up into the ceiling, keypads on the approach side
  const doors = {};
  const shutterTex = (label) => canvasTex(512, 900, (x, w, h) => {
    noiseFill(x, w, h, '#7a8088', 24, 6);
    for (let y = 0; y < h; y += 30) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, y, w, 4); x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(0, y + 4, w, 2); }
    rr(x, 60, 300, w - 120, 150, 10, '#c8b020'); fitT(x, label, w / 2, 378, w - 160, 70, '#111', 900, 'center', UI);
    fitT(x, 'AUTHORISED STAFF ONLY', w / 2, 520, w - 80, 34, '#111', 700, 'center', UI);
  });
  DOORS.forEach((d) => {
    const x = tc(d.tx), z = tc(d.ty);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.14, WALL_H, TILE), std({ map: shutterTex(d.short), metalness: 0.6, roughness: 0.45 }));
    panel.position.set(x, WALL_H / 2, z); root.add(panel);
    const kp = d.id === 'd1' ? wallPlace(4, 1, 'E', 0.04) : wallPlace(12, 9, 'W', 0.04);
    const pad = new THREE.Group();
    pad.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.05), std({ color: 0x1c1c1e, metalness: 0.4 })));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ color: hdr(0xff3020, 1.6) })); scr.position.set(0, 0.08, 0.027); pad.add(scr);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.01), std({ color: 0x8a8a8a })); b.position.set((c - 1) * 0.055, 0.02 - r * 0.042, 0.03); pad.add(b); }
    const dz = d.id === 'd1' ? 0.75 : 0.75; // nudge towards the doorway
    add(pad, kp.x, 1.35, kp.z + dz, kp.ry);
    doors[d.id] = { panel, scr, open: 0 };
  });

  // lasers: emitters on both walls and four beams
  const lasers = {};
  LASERS.forEach((L) => {
    const g = new THREE.Group(), cx = tc(L.tx), cz = tc(L.ty);
    const beamMat = new THREE.MeshBasicMaterial({ color: hdr(0xff1010, 3.2) });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const y of [0.3, 0.72, 1.14, 1.56]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, TILE, 6), beamMat), gl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, TILE, 8, 1, true), glowMat);
      for (const m of [b, gl]) { m.position.y = y; if (L.beams === 'z') m.rotation.x = PI / 2; else m.rotation.z = PI / 2; g.add(m); }
    }
    for (const s of [-1, 1]) {
      const em = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), std({ color: 0x222428, metalness: 0.6, roughness: 0.4 }));
      if (L.beams === 'z') em.position.set(0, 0.95, s * (TILE / 2 - 0.06)); else em.position.set(s * (TILE / 2 - 0.06), 0.95, 0);
      g.add(em);
    }
    g.position.set(cx, 0, cz); root.add(g);
    lasers[L.id] = { group: g, beamMat, glowMat, beams: g.children.filter((c) => c.geometry.type === 'CylinderGeometry') };
  });

  // cameras: wall-mounted, sweeping; each carries a CCTV camera
  const cams = {};
  CAMERAS.forEach((c) => {
    const base = new THREE.Group(); base.position.set(c.x, 3.2, c.z); root.add(base);
    const head = new THREE.Group(); head.rotation.order = 'YXZ'; base.add(head);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.38), std({ color: 0xe8e8e8, roughness: 0.5 })); body.position.z = -0.1; head.add(body);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.42), std({ color: 0xcfcfcf })); hood.position.set(0, 0.085, -0.12); head.add(hood);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), std({ color: 0x050505, roughness: 0.1 })); lens.rotation.x = PI / 2; lens.position.z = -0.3; head.add(lens);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), new THREE.MeshBasicMaterial({ color: hdr(0xff2020, 3) })); led.position.set(0.05, -0.04, -0.29); head.add(led);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), std({ color: 0x888888 })); arm.position.y = 0.2; base.add(arm);
    const cam = new THREE.PerspectiveCamera(64, 16 / 9, 0.1, 60); cam.position.z = -0.32; head.add(cam);
    cams[c.id] = { base, head, led, cam };
  });

  // phones
  const phones = {};
  PHONES.forEach((p) => {
    const w = wallPlace(p.tx, p.ty, p.side, 0.05), g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.07), std({ color: 0xd8d2c0, roughness: 0.5 })));
    const hs = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.2, 4, 8), std({ color: 0xc8c2b0 })); hs.position.set(-0.07, 0, 0.06); g.add(hs);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0x331010 })); light.position.set(0.06, 0.1, 0.04); g.add(light);
    add(g, w.x, 1.5, w.z, w.ry);
    phones[p.id] = { group: g, light, handset: hs, x: w.x + Math.sin(w.ry) * 0.6, z: w.z + Math.cos(w.ry) * 0.6 };
  });

  // guards and the thief (the thief is only drawn in CCTV views)
  const guardMeshes = [0, 1].map(() => {
    const g = figure('guard');
    const torch = new THREE.SpotLight(0xfff2d8, 36, 14, 0.42, 0.45, 1.6); torch.position.set(0.3, 1.32, -0.35); torch.target.position.set(0.3, 0.2, -6); g.add(torch, torch.target);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.geometry.translate(0, -3, 0); cone.rotation.x = PI / 2 - 0.19; cone.position.set(0.3, 1.32, -0.35); g.add(cone);
    const lens = glowSprite(0xfff2d8, 0.35); lens.position.set(0.3, 1.32, -0.42); g.add(lens);
    root.add(g);
    return g;
  });
  const thief = figure('thief'); thief.visible = false; root.add(thief);
  const torch = new THREE.SpotLight(0xfff4e0, 0, 16, 0.5, 0.5, 1.5); root.add(torch, torch.target);

  // floor arrows by checkpoints? no: keep the floor clean. A soft safe-zone ring at the exit instead.
  const exitRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.85, 48), new THREE.MeshBasicMaterial({ color: hdr(0x30ff80, 1.2), transparent: true, opacity: 0, depthWrite: false }));
  exitRing.rotation.x = -PI / 2; exitRing.position.set(tc(2), 0.02, tc(2)); root.add(exitRing);

  void R; void cushion;
  return { root, doors, lasers, cams, phones, guardMeshes, thief, torch, glass, gem, gemGlow, sensorLed, jspot, exitRing, readables, READ: READABLES(H) };
}
