// BACKDOOR: the 40th floor of Halcyon Tower, built procedurally. Dark glass, neon trim, windows onto the city.
import * as THREE from 'three';
import { MAP, MW, MH, at, tc, TILE, WALL_H, areaAt, DOORS, LASERS, CAMERAS, PHONES, CORE, READABLES, knockText } from './tower.js';
import { canvasTex, noiseFill, rng, hdr, rr, T, fitT, wrap, UI, HAND, MONO } from './util.js';

const PI = Math.PI;
export function wallPlace(tx, ty, side, off = 0.02) {
  if (side === 'N') return { x: tc(tx), z: ty * TILE + off, ry: 0 };
  if (side === 'S') return { x: tc(tx), z: ty * TILE + TILE - off, ry: PI };
  if (side === 'W') return { x: tx * TILE + off, z: tc(ty), ry: PI / 2 };
  return { x: tx * TILE + TILE - off, z: tc(ty), ry: -PI / 2 };
}
const at3 = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.1, ...o });
const AREA_COL = { lobby: 0xffc46a, office: 0x29d8ff, corridor: 0xff3fa4, exec: 0xb07bff, servers: 0x2f7bff, vault: 0xff3b4f };

// ---------------------------------------------------------------- textures
function floorTex(kind) {
  return canvasTex(512, 512, (x, w, h) => {
    const R = rng(kind.length * 91);
    if (kind === 'office') { // carpet tiles
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        noiseFill(x, 128, 128, (i + j) % 2 ? '#1d2430' : '#212a36', 14, i * 4 + j); x.drawImage(x.canvas, 0, 0, 128, 128, i * 128, j * 128, 128, 128);
      }
      x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, h); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); }
    } else if (kind === 'servers') { // raised floor, perforated
      x.fillStyle = '#2a3038'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        rr(x, i * 256 + 4, j * 256 + 4, 248, 248, 6, '#3a424c');
        if ((i + j) % 2 === 0) { x.fillStyle = '#1a1e24'; for (let a = 0; a < 14; a++) for (let b = 0; b < 14; b++) { x.beginPath(); x.arc(i * 256 + 24 + a * 16, j * 256 + 24 + b * 16, 4, 0, 7); x.fill(); } }
      }
    } else if (kind === 'vault') {
      x.fillStyle = '#07080c'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(255,60,80,.35)'; x.lineWidth = 2; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); }
    } else if (kind === 'door') {
      noiseFill(x, w, h, '#20242a', 10, 4);
    } else { // polished concrete, faintly veined
      noiseFill(x, w, h, kind === 'exec' ? '#2a2630' : '#24272c', 16, kind.length);
      x.strokeStyle = 'rgba(255,255,255,0.04)'; x.lineWidth = 1.5;
      for (let v = 0; v < 6; v++) { x.beginPath(); let px = R() * w, py = 0; x.moveTo(px, py); for (let s = 0; s < 16; s++) { px += (R() - 0.5) * 40; py += 34; x.lineTo(px, py); } x.stroke(); }
      x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 3; x.strokeRect(0, 0, w, h);
    }
  });
}
function wallTex() {
  return canvasTex(256, 460, (x, w, h) => {
    noiseFill(x, w, h, '#3a3e46', 10, 3);
    const m = (y) => h - (y / WALL_H) * h;
    // panel seams
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, 3, h); x.fillRect(0, m(1.2), w, 3); x.fillRect(0, m(2.6), w, 3);
    x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(3, 0, 2, h);
    x.fillStyle = '#101216'; x.fillRect(0, m(0.12), w, h - m(0.12));
  });
}
function ceilTex() {
  return canvasTex(256, 256, (x, w, h) => {
    noiseFill(x, w, h, '#16181c', 8, 8);
    x.strokeStyle = '#0c0d10'; x.lineWidth = 4; x.strokeRect(0, 0, w, h);
  });
}
function blobTex() { return canvasTex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }); }
function glowTex() { return canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }); }

function screenTex(kind, R) {
  return canvasTex(320, 200, (x, w, h) => {
    x.fillStyle = '#060a10'; x.fillRect(0, 0, w, h);
    if (kind === 0) { // code
      for (let i = 0; i < 12; i++) { x.fillStyle = ['#29d8ff', '#ff3fa4', '#8fe36a', '#c8d0da'][Math.floor(R() * 4)]; x.globalAlpha = 0.8; x.fillRect(14 + R() * 30, 12 + i * 15, 40 + R() * 180, 7); }
    } else if (kind === 1) { // chart
      x.strokeStyle = '#29d8ff'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 10; i++) x.lineTo(20 + i * 28, 160 - R() * 110); x.stroke();
      x.fillStyle = 'rgba(41,216,255,.15)'; x.fillRect(20, 160, 280, 4);
    } else { // logo screensaver
      x.globalAlpha = 0.9; fitT(x, 'HALCYON', w / 2, h / 2, w - 60, 40, '#b07bff', 800, 'center', UI);
    }
    x.globalAlpha = 1;
  });
}
function sign(text, col, w = 1024, h = 180) {
  return canvasTex(w, h, (x) => { x.clearRect(0, 0, w, h); fitT(x, text, w / 2, h / 2 + 6, w - 60, h * 0.62, col, 800, 'center', UI); });
}
function noteTex(title, lines, bg, fg, font = HAND) {
  return canvasTex(600, 520, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    fitT(x, title, w / 2, 70, w - 60, 46, fg, 800, 'center', font);
    lines.forEach((l, i) => fitT(x, l, w / 2, 160 + i * 74, w - 60, 46, fg, 600, 'center', font));
  });
}

// ---------------------------------------------------------------- figures
function figure() {
  const g = new THREE.Group();
  const cloth = std({ color: 0x16181e, roughness: 0.85 }), skin = std({ color: 0xc89a7c });
  const legs = [];
  for (const sx of [-0.11, 0.11]) {
    const hip = new THREE.Group(); hip.position.set(sx, 0.92, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.9, 0.2), std({ color: 0x0e1014, roughness: 0.9 })); leg.position.y = -0.45; hip.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.3), std({ color: 0x050505 })); shoe.position.set(0, -0.88, -0.04); hip.add(shoe);
    g.add(hip); legs.push(hip);
  }
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.26), cloth); torso.position.y = 1.23; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), skin); head.position.y = 1.68; g.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.09, 16), cloth); cap.position.y = 1.78; g.add(cap);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.05), new THREE.MeshBasicMaterial({ color: hdr(0xff3b4f, 2.2) })); visor.position.set(0, 1.7, -0.12); g.add(visor);
  // reflective strips that glow in torchlight
  for (const y of [1.06, 1.42]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.04, 0.27), new THREE.MeshBasicMaterial({ color: hdr(0xffd04a, 1.3) })); s.position.y = y; g.add(s); }
  const arms = [];
  for (const sx of [-0.3, 0.3]) {
    const sh = new THREE.Group(); sh.position.set(sx, 1.5, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.14), cloth); arm.position.y = -0.3; sh.add(arm);
    g.add(sh); arms.push(sh);
  }
  arms[1].rotation.x = 1.2;
  const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 10), std({ color: 0x222222, metalness: 0.6 })); torch.rotation.x = PI / 2; torch.position.set(0, -0.62, -0.06); arms[1].add(torch);
  g.userData = { legs, arms };
  return g;
}
export function animateFigure(g, phase, moving) {
  const s = moving ? Math.sin(phase) * 0.5 : 0;
  g.userData.legs[0].rotation.x = s; g.userData.legs[1].rotation.x = -s;
  g.userData.arms[0].rotation.x = -s * 0.7;
}

// ---------------------------------------------------------------- build
export function buildTower(TW) {
  const root = new THREE.Group();
  const add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };
  const R = rng(TW.seed + 5);
  const blob = blobTex(), glow = glowTex();
  const shadow = (x, z, s, o = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(x, 0.012, z); root.add(m); };
  const glowSprite = (col, size, op = 0.5) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(size, size, 1); return s; };
  const neon = (col, k = 2.4) => new THREE.MeshBasicMaterial({ color: hdr(col, k) });
  const isDoor = (c) => '1234'.includes(c);

  // floors
  const groups = {};
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const c = at(tx, ty); if (c === '#') continue;
    const a = isDoor(c) ? null : areaAt(tx, ty);
    const k = a ? (a.id === 'lobby' || a.id === 'corridor' ? 'concrete' : a.id) : 'door';
    (groups[k] = groups[k] || []).push([tx, ty]);
  }
  const fg = new THREE.PlaneGeometry(TILE, TILE); fg.rotateX(-PI / 2);
  for (const [k, list] of Object.entries(groups)) {
    const mat = std({ map: floorTex(k), roughness: k === 'office' ? 0.95 : k === 'servers' ? 0.6 : 0.28, metalness: k === 'office' ? 0 : 0.25 });
    const im = new THREE.InstancedMesh(fg, mat, list.length), Mx = new THREE.Matrix4();
    list.forEach(([tx, ty], i) => { Mx.makeTranslation(tc(tx), 0, tc(ty)); im.setMatrixAt(i, Mx); });
    root.add(im);
  }

  // walls: interior faces are dark panels with a neon trim line; faces on the outside of the building are glass
  const exterior = (tx, ty, ox, oy) => { for (let x = tx + ox, y = ty + oy; x >= 0 && y >= 0 && x < MW && y < MH; x += ox, y += oy) if (at(x, y) !== '#') return false; return true; };
  const faces = [], windows = [], trims = [];
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const c = at(tx, ty); if (c === '#' || c === 'R' || c === 'D') continue;
    const a = isDoor(c) ? null : areaAt(tx, ty);
    for (const [side, ox, oy] of [['N', 0, -1], ['S', 0, 1], ['W', -1, 0], ['E', 1, 0]]) {
      if (at(tx + ox, ty + oy) !== '#') continue;
      const p = wallPlace(tx, ty, side, 0);
      if (a && exterior(tx, ty, ox, oy)) windows.push({ ...p, a });
      else { faces.push(p); if (a) trims.push({ ...p, col: AREA_COL[a.id] }); }
    }
  }
  const wg = new THREE.PlaneGeometry(TILE, WALL_H); wg.translate(0, WALL_H / 2, 0);
  const walls = new THREE.InstancedMesh(wg, std({ map: wallTex(), roughness: 0.55, metalness: 0.2 }), faces.length);
  const place = (im, list, y = 0, tweak) => { const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), C = new THREE.Color(); list.forEach((f, i) => { Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.ry); Mx.compose(new THREE.Vector3(f.x, y, f.z), Q, S); im.setMatrixAt(i, Mx); if (tweak) im.setColorAt(i, C.set(tweak(f))); }); root.add(im); };
  place(walls, faces);
  // neon trim: a thin glowing line at skirting height and one under the ceiling
  for (const y of [0.16, WALL_H - 0.22]) {
    const tg = new THREE.PlaneGeometry(TILE, 0.035); tg.translate(0, 0, 0.012);
    const im = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ color: 0xffffff }), trims.length);
    place(im, trims, y, (f) => new THREE.Color(f.col).multiplyScalar(y < 1 ? 1.7 : 2.6));
  }
  // windows: dark frame, mullions, a faint glass sheen and a sill; the city shows through
  const wfr = std({ color: 0x0b0d10, roughness: 0.4, metalness: 0.7 });
  const sheen = new THREE.MeshBasicMaterial({ color: 0x9fb4ff, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide });
  const frameG = new THREE.BoxGeometry(TILE + 0.02, 0.14, 0.16), postG = new THREE.BoxGeometry(0.07, WALL_H, 0.12), sillG = new THREE.BoxGeometry(TILE, 0.32, 0.3);
  for (const wv of windows) {
    const g = new THREE.Group();
    g.add(at3(new THREE.Mesh(sillG, wfr), 0, 0.16, -0.05));
    g.add(at3(new THREE.Mesh(frameG, wfr), 0, WALL_H - 0.07, 0));
    g.add(at3(new THREE.Mesh(postG, wfr), -TILE / 2, WALL_H / 2, 0));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(TILE, WALL_H - 0.46), sheen); pane.position.y = 0.32 + (WALL_H - 0.46) / 2; pane.position.z = -0.06; g.add(pane);
    const lip = new THREE.Mesh(new THREE.PlaneGeometry(TILE, 0.025), neon(AREA_COL[wv.a.id], 1.4)); lip.position.set(0, 0.325, 0.11); lip.rotation.x = -PI / 2; g.add(lip);
    add(g, wv.x, 0, wv.z, wv.ry);
  }
  // ceiling with long light panels
  const ct = ceilTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(MW, MH);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(MW * TILE, MH * TILE), std({ map: ct, roughness: 0.95 }));
  ceil.rotation.x = PI / 2; ceil.position.set((MW * TILE) / 2, WALL_H, (MH * TILE) / 2); root.add(ceil);

  // lights
  root.add(new THREE.HemisphereLight(0x6070b0, 0x100c18, 0.9));
  const lamp = (tx, ty, col, k, panel = true) => {
    const x = tc(tx), z = tc(ty);
    const l = new THREE.PointLight(col, k, 0, 2); l.position.set(x, WALL_H - 0.8, z); root.add(l);
    if (panel) { const fix = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.12), new THREE.MeshBasicMaterial({ color: hdr(col, 1.6) })); fix.rotation.x = PI / 2; fix.position.set(x, WALL_H - 0.01, z); root.add(fix); }
  };
  lamp(2, 2, 0xffd9a0, 3.5); lamp(7, 3, 0xbfe8ff, 12); lamp(11.5, 3, 0xbfe8ff, 12); lamp(12, 7, 0xff6ab8, 9);
  lamp(18, 8, 0xd4b8ff, 16); lamp(10.5, 12.5, 0x6aa0ff, 14); lamp(16.5, 12.5, 0x6aa0ff, 14); lamp(3.5, 12.5, 0xff5060, 12);

  const readables = [];
  const READ = READABLES(TW);

  // ------------------------------------------------ lift lobby: lifts, logo, plants
  for (const tx of [1, 3]) {
    const p = wallPlace(tx, 3, 'S', 0.03), g = new THREE.Group();
    g.add(at3(new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.06), std({ color: 0x8a8f98, metalness: 0.9, roughness: 0.25 })), 0, 1.3, 0));
    g.add(at3(new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.5, 0.07), std({ color: 0x222222 })), 0, 1.3, 0.01));
    const ind = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshBasicMaterial({ map: sign('▼ 40', '#ffcf80', 256, 80), transparent: true, color: hdr(0xffffff, 1.3) })); ind.position.set(0, 2.85, 0.04); g.add(ind);
    add(g, p.x, 0, p.z, p.ry);
  }
  { const p = wallPlace(3, 1, 'E', 0.04); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.3), new THREE.MeshBasicMaterial({ map: sign('HALCYON', '#ffd9a0'), transparent: true, color: hdr(0xffffff, 1.8) })); add(s, p.x, 2.7, p.z, p.ry); }
  { const p = wallPlace(3, 3, 'E', 0.04); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.22), new THREE.MeshBasicMaterial({ map: sign('DYNAMICS · FLOOR 40', '#ffd9a0'), transparent: true, color: hdr(0xffffff, 1.2) })); add(s, p.x, 2.7, p.z, p.ry); }
  const plant = (x, z) => { add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.55, 20), std({ color: 0x15171b, metalness: 0.5, roughness: 0.3 })), x, 0.275, z); for (let k = 0; k < 7; k++) { const l = add(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.9, 5), std({ color: 0x1f5a34, roughness: 0.8 })), x + (R() - 0.5) * 0.25, 0.9, z + (R() - 0.5) * 0.25); l.rotation.z = (R() - 0.5) * 0.9; l.rotation.x = (R() - 0.5) * 0.9; } shadow(x, z, 1.1); };
  plant(tc(1) - 0.5, tc(1) - 0.5); plant(tc(3) + 0.5, tc(1) - 0.5);

  // ------------------------------------------------ open office: desks with screens, the clues
  const deskMat = std({ color: 0xd8d6d0, roughness: 0.4 }), legMat = std({ color: 0x15171b, metalness: 0.6, roughness: 0.4 });
  const chairMat = std({ color: 0x23262c, roughness: 0.8 });
  const screens = [];
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (at(tx, ty) === 'D') {
    const x = tc(tx), z = tc(ty);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 1.5), deskMat), x, 0.74, z); shadow(x, z, 2.4, 0.8);
    for (const [ox, oz] of [[-0.88, -0.66], [0.88, -0.66], [-0.88, 0.66], [0.88, 0.66]]) add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), legMat), x + ox, 0.36, z + oz);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.38, 0.03), std({ color: 0x2a3a48, roughness: 0.9 })), x, 0.95, z); // privacy screen down the middle
    for (const sz of [-1, 1]) {
      const mon = new THREE.Group();
      mon.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.03), std({ color: 0x0c0d10, metalness: 0.5 })));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.34), new THREE.MeshBasicMaterial({ map: screenTex(Math.floor(R() * 3), R), color: hdr(0xffffff, 1.05) })); scr.position.z = 0.017; mon.add(scr); screens.push(scr);
      mon.add(at3(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), legMat), 0, -0.28, -0.03));
      add(mon, x + (R() - 0.5) * 0.5, 1.07, z + sz * 0.42, sz > 0 ? 0 : PI);
      const ch = add(new THREE.Group(), x + (R() - 0.5) * 0.6, 0, z + sz * 1.15, (R() - 0.5) * 0.6 + (sz > 0 ? 0 : PI));
      ch.add(at3(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.48), chairMat), 0, 0.48, 0));
      ch.add(at3(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.6, 0.06), chairMat), 0, 0.82, 0.24));
      ch.add(at3(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 8), legMat), 0, 0.22, 0));
    }
  }
  // the PA's desk photo (desk at 7,2)
  { const x = tc(7) - 0.35, z = tc(2) + 0.25;
    const fr = add(new THREE.Group(), x, 0.86, z, 0.3);
    fr.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.02), std({ color: 0xc8a050, metalness: 0.8, roughness: 0.3 })));
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.16), new THREE.MeshBasicMaterial({ map: canvasTex(220, 160, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7ec8f0'); g.addColorStop(0.6, '#f0d8a0'); g.addColorStop(1, '#d8b878'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#6a4a30'; c.beginPath(); c.ellipse(140, 118, 38, 24, 0, 0, 7); c.fill(); c.beginPath(); c.arc(170, 96, 16, 0, 7); c.fill(); c.fillStyle = '#3a2a22'; c.beginPath(); c.ellipse(76, 90, 20, 50, 0, 0, 7); c.fill(); c.fillStyle = '#e0b090'; c.beginPath(); c.arc(76, 40, 16, 0, 7); c.fill(); fitT(c, TW.dog, w / 2, 150, w - 20, 16, '#fff', 800, 'center', HAND); }) }));
    pic.position.z = 0.012; fr.add(pic);
    const gl = glowSprite(0xffe0a0, 0.6, 0.35); gl.position.set(x, 0.9, z); root.add(gl);
    readables.push({ id: 'photo', x: tc(7), z: tc(2) + 1.2, label: 'Look at the photo' });
  }
  // the founding plaque by the office windows (north wall at x=12)
  { const x = tc(12), z = tc(1) - 0.55;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), legMat), x, 0.575, z);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.34), new THREE.MeshBasicMaterial({ map: canvasTex(600, 340, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2a2f38'); g.addColorStop(1, '#14171c'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#c8a050'; c.lineWidth = 6; c.strokeRect(12, 12, w - 24, h - 24); fitT(c, 'HALCYON DYNAMICS', w / 2, 90, w - 80, 50, '#e8d098', 800, 'center', UI); fitT(c, `Founded in ${TW.year}`, w / 2, 180, w - 80, 56, '#ffffff', 700, 'center', UI); fitT(c, 'by Dana Reyes', w / 2, 260, w - 80, 36, '#a8b0bc', 500, 'center', UI); }), color: hdr(0xffffff, 0.95) }));
    pl.position.set(x, 1.2, z + 0.06); pl.rotation.x = -0.45; root.add(pl);
    readables.push({ id: 'plaque', x, z: z + 0.9, label: 'Read the plaque' });
  }
  // the printer with the sticky note (east side of the office)
  { const x = tc(13) + 0.35, z = tc(3);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.8), std({ color: 0xe8e8ea, roughness: 0.5 })), x, 0.5, z); shadow(x, z, 1.4);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.5), std({ color: 0x30343a })), x, 1.03, z);
    const led = add(new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.05), neon(0x30ff90, 2)), x - 0.36, 0.86, z); led.rotation.y = -PI / 2;
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.2), new THREE.MeshBasicMaterial({ map: noteTex('IT DESK', ['Stop ending', `passwords with "${TW.sym}"`, 'Dana!!'], '#ffe45a', '#1c2a8a'), color: hdr(0xffffff, 0.95) }));
    note.position.set(x - 0.352, 0.75, z + 0.12); note.rotation.y = -PI / 2; note.rotation.z = 0.08; root.add(note);
    readables.push({ id: 'sticky', x: x - 1.1, z, label: 'Read the sticky note' });
  }

  // ------------------------------------------------ exec suite: desk, sofa, whiteboard
  { const x = tc(18.5), z = tc(8) + 0.2;
    add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.1), std({ color: 0x1a1214, roughness: 0.2, metalness: 0.3 })), x, 0.76, z); shadow(x, z, 3.2);
    add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 0.9), std({ color: 0x120c10, roughness: 0.5 })), x, 0.36, z);
    const mon = add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.5), new THREE.MeshBasicMaterial({ map: screenTex(1, R), color: hdr(0xffffff, 1.1) })), x, 1.12, z - 0.35); mon.rotation.y = PI;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.1, 0.62), chairMat), x, 0.55, z + 0.95);
    add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.85), std({ color: 0x3a1f4a, roughness: 0.9 })), tc(17), 0.225, tc(9) + 0.45);
    add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.2), std({ color: 0x3a1f4a, roughness: 0.9 })), tc(17), 0.55, tc(9) + 0.85);
    // HALO poster on the south wall
    const p = wallPlace(19, 9, 'S', 0.04);
    add(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), new THREE.MeshBasicMaterial({ map: canvasTex(480, 640, (c, w, h) => { c.fillStyle = '#0a0612'; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, 190); g.addColorStop(0, '#fff'); g.addColorStop(0.2, '#ff5a80'); g.addColorStop(1, 'rgba(255,40,80,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#ff9ab0'; c.lineWidth = 4; for (const r of [90, 130]) { c.beginPath(); c.ellipse(w / 2, h * 0.42, r, r * 0.3, -0.3, 0, 7); c.stroke(); } fitT(c, 'PROJECT HALO', w / 2, h * 0.8, w - 60, 52, '#fff', 900, 'center', UI); fitT(c, 'The mind behind the city.', w / 2, h * 0.88, w - 60, 26, '#ffb8c8', 500, 'center', UI); }), color: hdr(0xffffff, 1.1) })), p.x, 1.7, p.z, p.ry);
  }
  { const p = wallPlace(16, 8, 'W', 0.05);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshBasicMaterial({ map: canvasTex(900, 550, (c, w, h) => { c.fillStyle = '#f4f6f8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#9aa2ac'; c.lineWidth = 14; c.strokeRect(0, 0, w, h); fitT(c, 'SERVER ROOM DOOR: knock in order', w / 2, 80, w - 80, 44, '#1c2a8a', 700, 'center', HAND); const ks = knockText(TW); ks.forEach((k, i) => { fitT(c, `${i + 1}.  ${k}`, 140, 180 + i * 80, w - 200, 58, i % 2 ? '#b01c2a' : '#1c2a8a', 800, 'left', HAND); }); fitT(c, 'NOT for the night shift!  D.R.', w / 2, h - 34, w - 80, 30, '#555', 600, 'center', HAND); }), color: hdr(0xffffff, 0.92) }));
    add(board, p.x, 1.6, p.z + 0.5, p.ry);
    readables.push({ id: 'board', x: p.x + 1.0, z: p.z + 0.5, label: 'Read the whiteboard' }); }

  // ------------------------------------------------ server room: racks with blinking lights
  const rackMat = std({ color: 0x101216, roughness: 0.35, metalness: 0.7 });
  const ledPos = [];
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (at(tx, ty) === 'R') {
    const x = tc(tx), z = tc(ty);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.3, 1.9), rackMat), x, 1.15, z); shadow(x, z, 2.6);
    for (const sx of [-1, 1]) for (let k = 0; k < 9; k++) for (let j = 0; j < 3; j++) ledPos.push([x + sx * 0.86, 0.35 + k * 0.2, z - 0.6 + j * 0.6 + (R() - 0.5) * 0.2, sx]);
    const strip = add(new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.03, 1.92), neon(0x2f7bff, 2.2)), x, 2.31, z);
    void strip;
  }
  const leds = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.025), new THREE.MeshBasicMaterial({ color: 0xffffff }), ledPos.length);
  { const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
    ledPos.forEach(([x, y, z, sx], i) => { Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sx > 0 ? PI / 2 : -PI / 2); Mx.compose(new THREE.Vector3(x + sx * 0.005, y, z), Q, S); leds.setMatrixAt(i, Mx); leds.setColorAt(i, new THREE.Color(0, 0, 0)); }); }
  root.add(leds);
  const ledCols = [new THREE.Color(0.2, 2.6, 0.6), new THREE.Color(0.3, 1.2, 3), new THREE.Color(3, 1.4, 0.2)];
  function blink(t) {
    const C = new THREE.Color();
    for (let i = 0; i < ledPos.length; i++) {
      const on = Math.sin(t * (3 + (i % 7)) + i * 1.7) > -0.2;
      leds.setColorAt(i, on ? ledCols[i % 3] : C.setRGB(0.02, 0.02, 0.02));
    }
    leds.instanceColor.needsUpdate = true;
  }
  // the vault door panel, on the server-room side
  { const p = wallPlace(8, 11, 'W', 0.04);
    const pn = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), new THREE.MeshBasicMaterial({ map: canvasTex(560, 400, (c, w, h) => { c.fillStyle = '#060a12'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ff3b4f'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); fitT(c, 'HALO VAULT', w / 2, 70, w - 60, 44, '#ff8a9a', 800, 'center', UI); fitT(c, 'ACCESS VALUE', w / 2, 150, w - 60, 30, '#a8b0bc', 600, 'center', UI); fitT(c, String(TW.vault), w / 2, 250, w - 60, 120, '#ffffff', 800, 'center', MONO); fitT(c, 'enter in binary', w / 2, 345, w - 60, 28, '#a8b0bc', 500, 'center', UI); }), color: hdr(0xffffff, 1.05) }));
    add(pn, p.x, 1.5, p.z, p.ry);
    readables.push({ id: 'vaultpanel', x: p.x + 0.9, z: p.z, label: 'Read the vault panel' }); }

  // ------------------------------------------------ the vault: HALO in a glass column
  const cx = tc(CORE[0]) + 1, cz = tc(CORE[1]) + 1;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.9, 40), std({ color: 0x0c0d12, metalness: 0.8, roughness: 0.25 })), cx, 0.45, cz); shadow(cx, cz, 2.6);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.02, 8, 48), neon(0xff3b4f, 2.6)), cx, 0.9, cz).rotation.x = PI / 2;
  const column = add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 40, 1, true), std({ color: 0xff8aa0, transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide })), cx, 2.0, cz);
  const core = new THREE.Group(); core.position.set(cx, 1.55, cz); root.add(core);
  core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: hdr(0xffffff, 3) })));
  const rings = [0, 1, 2].map((i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.32 + i * 0.07, 0.012, 8, 64), neon(i === 1 ? 0x29d8ff : 0xff3b4f, 3)); core.add(r); return r; });
  const coreGlow = glowSprite(0xff4a6a, 2.2, 0.6); core.add(coreGlow);
  const coreLight = new THREE.PointLight(0xff4060, 14, 9, 2); coreLight.position.set(cx, 1.6, cz); root.add(coreLight);
  const beamUp = add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, WALL_H - 0.9, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3050, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), cx, 0.9 + (WALL_H - 0.9) / 2, cz);

  // ------------------------------------------------ doors: slabs that slide up into the ceiling, with a status strip
  const doors = {};
  const slabTex = (label) => canvasTex(512, 900, (x, w, h) => {
    noiseFill(x, w, h, '#1c1f25', 10, 6);
    x.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < h; y += 90) x.fillRect(0, y, w, 3);
    rr(x, 50, 330, w - 100, 120, 12, 'rgba(0,0,0,.5)'); fitT(x, label, w / 2, 393, w - 140, 64, '#e8eef6', 800, 'center', UI);
    fitT(x, 'HALCYON SECURE AREA', w / 2, 500, w - 80, 30, '#8a94a2', 700, 'center', UI);
  });
  DOORS.forEach((d) => {
    const x = tc(d.tx), z = tc(d.ty), alongX = d.axis === 'x';
    const geo = alongX ? new THREE.BoxGeometry(0.16, WALL_H, TILE) : new THREE.BoxGeometry(TILE, WALL_H, 0.16);
    const panel = new THREE.Mesh(geo, std({ map: slabTex(d.short), metalness: 0.6, roughness: 0.35 }));
    panel.position.set(x, WALL_H / 2, z); root.add(panel);
    const sGeo = alongX ? new THREE.BoxGeometry(0.18, 0.06, TILE - 0.2) : new THREE.BoxGeometry(TILE - 0.2, 0.06, 0.18);
    const scr = new THREE.Mesh(sGeo, new THREE.MeshBasicMaterial({ color: hdr(0xff3020, 2.4) })); scr.position.y = -WALL_H / 2 + 1.0; panel.add(scr);
    const scr2 = scr.clone(); scr2.position.y = WALL_H / 2 - 0.25; panel.add(scr2);
    doors[d.id] = { panel, scr, scr2, open: 0 };
  });

  // ------------------------------------------------ lasers
  const lasers = {};
  LASERS.forEach((L) => {
    const g = new THREE.Group(), lx = tc(L.tx), lz = tc(L.ty);
    const beamMat = new THREE.MeshBasicMaterial({ color: hdr(0xff1030, 3.4) });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    const beams = [];
    for (const y of [0.25, 0.6, 0.95, 1.3, 1.65]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, TILE, 6), beamMat), gl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, TILE, 8, 1, true), glowMat);
      for (const m of [b, gl]) { m.position.y = y; if (L.beams === 'z') m.rotation.x = PI / 2; else m.rotation.z = PI / 2; g.add(m); beams.push(m); }
    }
    for (const s of [-1, 1]) {
      const em = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.12), std({ color: 0x15171b, metalness: 0.7, roughness: 0.3 }));
      if (L.beams === 'z') em.position.set(0, 0.95, s * (TILE / 2 - 0.06)); else em.position.set(s * (TILE / 2 - 0.06), 0.95, 0);
      g.add(em);
    }
    g.position.set(lx, 0, lz); root.add(g);
    lasers[L.id] = { group: g, beams };
  });

  // ------------------------------------------------ cameras
  const cams = {};
  CAMERAS.forEach((c) => {
    const base = new THREE.Group(); base.position.set(c.x, 3.2, c.z); root.add(base);
    const head = new THREE.Group(); head.rotation.order = 'YXZ'; base.add(head);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.38), std({ color: 0x1a1c20, roughness: 0.3, metalness: 0.6 })); body.position.z = -0.1; head.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), std({ color: 0x050505, roughness: 0.1 })); lens.rotation.x = PI / 2; lens.position.z = -0.3; head.add(lens);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: hdr(0xff2020, 3) })); led.position.set(0.05, -0.04, -0.29); head.add(led);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.006, 6, 20), new THREE.MeshBasicMaterial({ color: hdr(0x29d8ff, 2) })); ring.position.z = -0.31; head.add(ring);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), std({ color: 0x333333 })); arm.position.y = 0.2; base.add(arm);
    // a faint cone so the thief can see where it's looking
    const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.tan((22 * PI) / 180) * 7, 7, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3048, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.geometry.translate(0, -3.5, 0); cone.rotation.x = -PI / 2; cone.position.z = -0.3; head.add(cone);
    cams[c.id] = { base, head, led, ring, cone };
  });

  // ------------------------------------------------ phones
  const phones = {};
  PHONES.forEach((p) => {
    const w = wallPlace(p.tx, p.ty, p.side, 0.05), g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.07), std({ color: 0x1c1e22, roughness: 0.4 })));
    const hs = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.2, 4, 8), std({ color: 0x2a2c30 })); hs.position.set(-0.07, 0, 0.06); g.add(hs);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0x331010 })); light.position.set(0.06, 0.1, 0.04); g.add(light);
    add(g, w.x, 1.4, w.z, w.ry);
    phones[p.id] = { group: g, light, handset: hs, x: w.x + Math.sin(w.ry) * 0.6, z: w.z + Math.cos(w.ry) * 0.6 };
  });

  // ------------------------------------------------ guards
  const guardMeshes = [0, 1].map(() => {
    const g = figure();
    const torch = new THREE.SpotLight(0xfff2d8, 30, 13, 0.42, 0.45, 1.6); torch.position.set(0.3, 1.32, -0.35); torch.target.position.set(0.3, 0.2, -6); g.add(torch, torch.target);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.geometry.translate(0, -3, 0); cone.rotation.x = PI / 2 - 0.19; cone.position.set(0.3, 1.32, -0.35); g.add(cone);
    const lens = glowSprite(0xfff2d8, 0.35, 0.8); lens.position.set(0.3, 1.32, -0.42); g.add(lens);
    root.add(g);
    return g;
  });
  const torch = new THREE.SpotLight(0xfff4e0, 0, 16, 0.5, 0.5, 1.5); root.add(torch, torch.target);
  const exitRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.85, 48), new THREE.MeshBasicMaterial({ color: hdr(0x30ff80, 1.2), transparent: true, opacity: 0, depthWrite: false }));
  exitRing.rotation.x = -PI / 2; exitRing.position.set(tc(2), 0.02, tc(2)); root.add(exitRing);

  function update(t) {
    blink(t);
    core.rotation.y = t * 0.5;
    rings.forEach((r, i) => { r.rotation.x = t * (0.7 + i * 0.3) + i; r.rotation.y = t * (0.4 + i * 0.2); });
    core.position.y = 1.55 + Math.sin(t * 1.3) * 0.05;
    coreGlow.material.opacity = 0.5 + Math.sin(t * 2.4) * 0.12;
  }
  void column; void beamUp; void screens;
  return { root, doors, lasers, cams, phones, guardMeshes, torch, core, coreLight, exitRing, readables, READ, update };
}
