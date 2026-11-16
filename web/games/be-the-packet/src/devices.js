// The rooms you stand in (inside each device), the clickable ports/doors, faceplate drawings and the travel tunnel.
import * as THREE from 'three';
import { canvasTex, noiseFill, rng, hdr, rr, T, fitT, UI, MONO, dirAt } from './util.js';

const PI = Math.PI, FLOOR = -1.6, CEIL = 2.3;

// ---------------------------------------------------------------- textures
function pcbTex(seed, base = '#0f3d24', trace = '#c8a24a') {
  return canvasTex(1024, 512, (x, w, h) => {
    const R = rng(seed);
    noiseFill(x, w, h, base, 10, seed);
    x.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      let px = R() * w, py = R() * h; x.strokeStyle = R() > 0.7 ? trace : 'rgba(80,200,120,0.35)'; x.lineWidth = R() > 0.8 ? 5 : 2.5;
      x.beginPath(); x.moveTo(px, py);
      for (let s = 0; s < 4; s++) { if (R() > 0.5) px += (R() - 0.5) * 300; else py += (R() - 0.5) * 200; x.lineTo(px, py); }
      x.stroke(); x.fillStyle = trace; x.beginPath(); x.arc(px, py, 5, 0, 7); x.fill();
    }
    for (let i = 0; i < 9; i++) { const cw = 60 + R() * 120, ch = 40 + R() * 90, cx = R() * (w - cw), cy = R() * (h - ch); rr(x, cx, cy, cw, ch, 4, '#141618'); x.fillStyle = '#9a9a9a'; for (let p = 6; p < cw - 4; p += 10) { x.fillRect(cx + p, cy - 6, 4, 6); x.fillRect(cx + p, cy + ch, 4, 6); } fitT(x, ['NIC', 'CPU', 'RAM', 'PHY', 'ASIC', 'TPM'][Math.floor(R() * 6)], cx + cw / 2, cy + ch / 2, cw - 10, 18, '#5a5a5a', 700, 'center', MONO); }
  });
}
function chassisTex(accent) {
  return canvasTex(1024, 512, (x, w, h) => {
    noiseFill(x, w, h, '#2a2e33', 8, 4);
    x.fillStyle = '#16191c';
    for (let y = 30; y < h - 30; y += 22) for (let xx = ((y / 22) % 2) * 11 + 10; xx < w; xx += 22) { x.beginPath(); x.arc(xx, y, 6, 0, 7); x.fill(); }
    x.fillStyle = accent; x.fillRect(0, h - 26, w, 8); x.fillRect(0, 18, w, 4);
  });
}
function rackTex() {
  return canvasTex(512, 1024, (x, w, h) => {
    const R = rng(9);
    x.fillStyle = '#0b0d10'; x.fillRect(0, 0, w, h);
    for (let y = 20; y < h - 20; y += 44) {
      rr(x, 30, y, w - 60, 38, 3, R() > 0.2 ? '#1f2328' : '#121418');
      for (let i = 0; i < 6; i++) { x.fillStyle = R() > 0.5 ? '#2aff7a' : R() > 0.5 ? '#3a8aff' : '#1a3a2a'; x.fillRect(w - 120 + i * 14, y + 14, 6, 6); }
      x.fillStyle = '#2c3138'; for (let b = 0; b < 8; b++) x.fillRect(46 + b * 34, y + 6, 28, 26);
    }
    x.fillStyle = '#3a3f46'; x.fillRect(0, 0, 22, h); x.fillRect(w - 22, 0, 22, h);
  });
}

// an RJ45 socket as seen from the front; latch notch up or down
function socketTex(notchUp, glow) {
  return canvasTex(256, 220, (x, w, h) => {
    rr(x, 0, 0, w, h, 14, '#b9bec4'); rr(x, 10, 10, w - 20, h - 20, 10, '#8c9298');
    x.fillStyle = '#050607'; x.beginPath();
    const top = 28, bot = h - 28, l = 28, r = w - 28, nw = 70;
    if (notchUp) { x.moveTo(l, top + 40); x.lineTo(w / 2 - nw / 2, top + 40); x.lineTo(w / 2 - nw / 2, top); x.lineTo(w / 2 + nw / 2, top); x.lineTo(w / 2 + nw / 2, top + 40); x.lineTo(r, top + 40); x.lineTo(r, bot); x.lineTo(l, bot); }
    else { x.moveTo(l, top); x.lineTo(r, top); x.lineTo(r, bot - 40); x.lineTo(w / 2 + nw / 2, bot - 40); x.lineTo(w / 2 + nw / 2, bot); x.lineTo(w / 2 - nw / 2, bot); x.lineTo(w / 2 - nw / 2, bot - 40); x.lineTo(l, bot - 40); }
    x.closePath(); x.fill();
    x.fillStyle = '#d6b04a'; const py = notchUp ? bot - 46 : top + 6;
    for (let i = 0; i < 8; i++) x.fillRect(l + 30 + i * ((r - l - 60) / 7) - 4, py, 8, 40);
    if (glow) { x.strokeStyle = glow; x.lineWidth = 8; rr(x, 4, 4, w - 8, h - 8, 14, null, glow, 8); }
  });
}
function labelTex(text, sub, col = '#e8eef4', bg = 'rgba(0,0,0,0)') {
  return canvasTex(512, 160, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); fitT(x, text, w / 2, sub ? 58 : h / 2 + 4, w - 20, 68, col, 800, 'center', UI); if (sub) fitT(x, sub, w / 2, 124, w - 20, 38, '#9fb0bf', 600, 'center', MONO); });
}

// ---------------------------------------------------------------- faceplates (for the "next hop" screen)
function drawSocket(x, X, Y, s, up, hi) {
  rr(x, X, Y, s, s * 0.86, 3, '#aab0b6'); x.fillStyle = '#060708';
  const m = s * 0.12, nw = s * 0.3, nh = s * 0.16;
  x.fillRect(X + m, Y + m + (up ? nh : 0), s - 2 * m, s * 0.86 - 2 * m - nh);
  x.fillRect(X + s / 2 - nw / 2, up ? Y + m : Y + s * 0.86 - m - nh, nw, nh + 1);
  if (hi) { x.strokeStyle = '#ffd040'; x.lineWidth = 6; x.strokeRect(X - 6, Y - 6, s + 12, s * 0.86 + 12); }
}
export function faceplate(x, kind, name, hiPort, w, h) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a3f45'); g.addColorStop(1, '#202428');
  rr(x, 0, 0, w, h, 10, g); x.strokeStyle = '#555c64'; x.lineWidth = 3; x.strokeRect(2, 2, w - 4, h - 4);
  // rack ears
  for (const ex of [0, w - 50]) { rr(x, ex, 0, 50, h, 6, '#2e3236'); x.fillStyle = '#111'; x.beginPath(); x.arc(ex + 25, 40, 9, 0, 7); x.arc(ex + 25, h - 40, 9, 0, 7); x.fill(); }
  fitT(x, name, 80, 44, 240, 34, '#e8eef4', 800, 'left', UI);
  const led = (lx, ly, col, label) => { x.fillStyle = col; x.beginPath(); x.arc(lx, ly, 7, 0, 7); x.fill(); fitT(x, label, lx + 14, ly + 1, 70, 15, '#9aa4ae', 600, 'left', UI); };
  if (kind === 'switch') {
    ['SYST', 'RPS', 'STAT', 'DUPLX', 'SPEED'].forEach((l, i) => led(90 + (i % 2) * 90, 90 + Math.floor(i / 2) * 30, i === 1 ? '#333' : '#2aff7a', l));
    rr(x, 250, 150, 50, 30, 6, '#5a6068'); fitT(x, 'MODE', 275, 196, 60, 14, '#9aa4ae', 600, 'center', UI);
    const S = 62, x0 = 360;
    for (let i = 0; i < 24; i++) {
      const col = Math.floor(i / 2), grp = Math.floor(col / 4), X = x0 + col * (S + 10) + grp * 34, top = i % 2 === 0;
      const Y = top ? 52 : 52 + S * 0.86 + 26;
      drawSocket(x, X, Y, S, top, hiPort === `Fa0/${i + 1}`);
      x.fillStyle = Math.random() > 0.4 ? '#2aff7a' : '#1d3a28'; x.fillRect(X + S / 2 - 6, top ? Y - 14 : Y + S * 0.86 + 6, 12, 6);
      fitT(x, String(i + 1), X + S / 2, top ? Y - 26 : Y + S * 0.86 + 24, S, 15, '#c8d0d8', 600, 'center', UI);
    }
    const ux = x0 + 12 * (S + 10) + 3 * 34 + 40;
    ['Gi0/1', 'Gi0/2'].forEach((p, i) => { drawSocket(x, ux + i * (S + 22), 90, S, true, hiPort === p); fitT(x, p, ux + i * (S + 22) + S / 2, 72, S + 20, 15, '#c8d0d8', 600, 'center', UI); });
    rr(x, w - 150, 100, 70, 50, 6, '#4a8ad0'); fitT(x, 'CON', w - 115, 168, 70, 14, '#9aa4ae', 600, 'center', UI);
  } else if (kind === 'router') {
    led(90, 100, '#2aff7a', 'PWR'); led(90, 130, '#2aff7a', 'SYS'); led(180, 100, '#2aff7a', 'ACT'); led(180, 130, '#333', 'STAT');
    // NIM slot with a two-port module
    rr(x, 340, 30, 520, h - 60, 8, '#16191c', '#4a5058', 3); fitT(x, 'NIM 2-port GE', 600, 54, 300, 16, '#9aa4ae', 600, 'center', UI);
    ['Gi0/1/0', 'Gi0/1/1'].forEach((p, i) => { drawSocket(x, 430 + i * 200, 90, 90, true, hiPort === p); fitT(x, p, 475 + i * 200, 190, 160, 17, '#c8d0d8', 600, 'center', UI); });
    rr(x, 900, 30, 420, h - 60, 8, '#16191c', '#4a5058', 3);
    ['Gi0/0/0', 'Gi0/0/1'].forEach((p, i) => { drawSocket(x, 950 + i * 190, 90, 90, true, hiPort === p); fitT(x, p, 995 + i * 190, 190, 160, 17, '#c8d0d8', 600, 'center', UI); });
    for (let i = 0; i < 2; i++) { rr(x, 1380 + i * 110, 100, 80, 40, 4, '#0a0b0c', '#8a9098', 3); fitT(x, 'SFP', 1420 + i * 110, 160, 80, 14, '#9aa4ae', 600, 'center', UI); }
    rr(x, w - 300, 100, 60, 44, 6, '#4a8ad0'); fitT(x, 'CON', w - 270, 162, 60, 14, '#9aa4ae', 600, 'center', UI);
    rr(x, w - 200, 108, 50, 26, 4, '#0a0b0c', '#8a9098', 2); fitT(x, 'USB', w - 175, 162, 60, 14, '#9aa4ae', 600, 'center', UI);
  } else if (kind === 'server') {
    for (let b = 0; b < 10; b++) { rr(x, 360 + b * 120, 40, 108, h - 80, 6, '#1a1d21', '#4a5058', 2); x.fillStyle = b % 3 ? '#2aff7a' : '#3a8aff'; x.fillRect(360 + b * 120 + 14, h - 64, 10, 10); }
    led(90, 100, '#2aff7a', 'PWR'); led(90, 130, '#3a8aff', 'ID');
    drawSocket(x, w - 200, 90, 80, true, hiPort === 'eth0'); fitT(x, 'eth0', w - 160, 186, 100, 16, '#c8d0d8', 600, 'center', UI);
  } else { // laptop
    rr(x, 120, 40, w - 240, h - 80, 16, '#1c1f23', '#4a5058', 3); fitT(x, 'Ethernet port: the way out of the laptop', w / 2, h / 2, w - 400, 40, '#c8d0d8', 600, 'center', UI);
  }
}

// ---------------------------------------------------------------- station rooms
function cylinderRoom(group, r, tex, rep, floorTex, ceilCol = 0x101214, tint = 0xffffff) {
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(rep, 1);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, CEIL - FLOOR, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, color: tint }));
  wall.position.y = (CEIL + FLOOR) / 2; group.add(wall);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshBasicMaterial({ map: floorTex, color: 0xb0b0b0 }));
  floor.rotation.x = -PI / 2; floor.position.y = FLOOR; group.add(floor);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshBasicMaterial({ color: ceilCol }));
  ceil.rotation.x = PI / 2; ceil.position.y = CEIL; group.add(ceil);
}
function onRing(obj, az, r, y) { obj.position.copy(dirAt(az)).multiplyScalar(r); obj.position.y = y; obj.lookAt(0, y, 0); }
function glowRing(group, r, y, col) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 128), new THREE.MeshBasicMaterial({ color: hdr(col, 2.2) }));
  m.rotation.x = PI / 2; m.position.y = y; group.add(m); return m;
}

export function buildStations(N) {
  const S = {}, exits = [];
  const exit = (station, id, mesh, label) => { mesh.userData.exit = { station, id, label }; exits.push(mesh); };

  // laptop: inside the circuit board
  { const g = new THREE.Group(); cylinderRoom(g, 5, pcbTex(3), 4, pcbTex(5, '#0c3220'), 0x0a1a10, 0xcfe8d8);
    glowRing(g, 4.95, -1.2, 0x30ff90); glowRing(g, 4.95, 1.9, 0x30ff90);
    for (let i = 0; i < 6; i++) { const chip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.9), new THREE.MeshBasicMaterial({ color: 0x15171a })); const a = 30 + i * 60; chip.position.copy(dirAt(a)).multiplyScalar(3.6); chip.position.y = FLOOR + 0.06; chip.rotation.y = rad(a); g.add(chip); }
    S.laptop = g; }
  // switch: steel chassis with 24 + 2 ports round the room
  { const g = new THREE.Group(); cylinderRoom(g, 4.2, chassisTex('#2a9a8a'), 6, pcbTex(7, '#0d2c22'), 0x0c0e10);
    glowRing(g, 4.15, -1.0, 0x30ffd0);
    const cols = [];
    for (let c = 0; c < 13; c++) cols.push(c < 7 ? 44 + c * 17.5 : 214 + (c - 7) * 18);
    N.sw.ports.forEach((p, i) => {
      const c = Math.floor(i / 2), top = i % 2 === 0, az = cols[c], y = top ? 0.12 : -0.44;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.43), new THREE.MeshBasicMaterial({ map: socketTex(top), color: 0xd8d8d8 }));
      onRing(m, az, 4.0, y); g.add(m); exit('switch', p, m, `Port ${p}`);
      const led = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.05), new THREE.MeshBasicMaterial({ color: hdr(0x30ff70, 2) })); onRing(led, az, 3.98, top ? y + 0.3 : y - 0.3); g.add(led); m.userData.led = led;
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.14), new THREE.MeshBasicMaterial({ map: labelTex(p), transparent: true })); onRing(lab, az, 3.98, top ? y + 0.41 : y - 0.41); g.add(lab);
    });
    S.switch = g; }
  // router: four big interface portals
  { const g = new THREE.Group(); cylinderRoom(g, 4.4, chassisTex('#3a6ad0'), 6, pcbTex(11, '#0d1f2c', '#8ab0ff'), 0x0a0c12);
    glowRing(g, 4.35, -1.0, 0x5080ff);
    const az = { 'Gi0/0/0': 305, 'Gi0/0/1': 58, 'Gi0/1/0': 88, 'Gi0/1/1': 275 };
    N.r1.ifs.forEach((f) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.86), new THREE.MeshBasicMaterial({ map: socketTex(true), color: 0xd8d8d8 }));
      onRing(m, az[f.id], 4.1, -0.25); g.add(m); exit('router', f.id, m, `Interface ${f.id}`);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), new THREE.MeshBasicMaterial({ map: labelTex(f.id, f.ip), transparent: true })); onRing(lab, az[f.id], 4.08, 0.45); g.add(lab);
      if (f.id === 'Gi0/0/0') { const t = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.2), new THREE.MeshBasicMaterial({ map: labelTex('you came in here', null, '#ffc040'), transparent: true })); onRing(t, az[f.id], 4.08, -0.86); g.add(t); }
    });
    S.router = g; }
  // edge router: red accent, outside interface towards the ISP
  { const g = new THREE.Group(); cylinderRoom(g, 4.4, chassisTex('#d04030'), 6, pcbTex(13, '#2a1010', '#ff9a6a'), 0x120a0a);
    glowRing(g, 4.35, -1.0, 0xff5040); glowRing(g, 4.35, 1.8, 0xff5040);
    for (const [az, id, ip, t] of [[70, 'Gi0/0/1', N.public, 'outside: to the ISP'], [290, 'Gi0/0/0', '10.255.0.2', 'inside: you came in here']]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.86), new THREE.MeshBasicMaterial({ map: socketTex(true), color: 0xd8d8d8 })); onRing(m, az, 4.1, -0.25); g.add(m);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), new THREE.MeshBasicMaterial({ map: labelTex(id, ip), transparent: true })); onRing(lab, az, 4.08, 0.45); g.add(lab);
      const l2 = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.2), new THREE.MeshBasicMaterial({ map: labelTex(t, null, '#ffc040'), transparent: true })); onRing(l2, az, 4.08, -0.86); g.add(l2);
    }
    S.edge = g; }
  // internet: a dark void (the travel tunnel does the work)
  { const g = new THREE.Group(); const stars = new THREE.BufferGeometry(), pts = [], R = rng(21);
    for (let i = 0; i < 1500; i++) { const a = R() * PI * 2, e = (R() - 0.3) * 1.4, r = 20 + R() * 20; pts.push(Math.cos(e) * Math.sin(a) * r, Math.sin(e) * r, -Math.cos(e) * Math.cos(a) * r); }
    stars.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0x6a9aff, size: 0.12 })));
    glowRing(g, 6, FLOOR + 0.02, 0x3a6aff);
    S.internet = g; }
  // server: racks round the room and doors for each port
  { const g = new THREE.Group(); cylinderRoom(g, 4.6, rackTex(), 12, pcbTex(17, '#14161c', '#6a7aa0'), 0x08090b, 0xd0d8e8);
    glowRing(g, 4.55, -1.0, 0x8a6aff);
    const doors = [['22', 52], ['25', 80], ['53', 108], ['80', 136], ['443', 224], ['3306', 252], ['6379', 280], ['8080', 308]];
    for (const [p, az] of doors) {
      const tex = canvasTex(256, 480, (x, w, h) => { rr(x, 0, 0, w, h, 14, '#2a2f36'); rr(x, 16, 70, w - 32, h - 86, 10, '#14171b', '#5a6270', 4); x.fillStyle = '#c8a24a'; x.beginPath(); x.arc(w - 50, h / 2 + 40, 10, 0, 7); x.fill(); fitT(x, 'PORT', w / 2, 30, w - 20, 26, '#9fb0bf', 700, 'center', UI); fitT(x, p, w / 2, 54, w - 30, 40, '#ffffff', 800, 'center', MONO); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.16), new THREE.MeshBasicMaterial({ map: tex })); onRing(m, az, 4.2, -0.32); g.add(m); exit('server', p, m, `Port ${p}`);
    }
    S.server = g; }
  // home: back in the laptop, celebrating
  S.home = S.laptop;
  return { S, exits };
}
const rad = (d) => (d * PI) / 180;

// ---------------------------------------------------------------- the travel tunnel: streaks rushing past along the front-back axis
export function buildTunnel() {
  const n = 500, geo = new THREE.BoxGeometry(0.025, 0.025, 1), mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const im = new THREE.InstancedMesh(geo, mat, n), R = rng(5), data = [], M = new THREE.Matrix4(), C = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = R() * PI * 2, r = 1.8 + R() * 4.5, z = -60 + R() * 120, len = 1.5 + R() * 5;
    data.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.7, z, len, sp: 30 + R() * 50 });
    C.setHSL(0.5 + R() * 0.2, 0.9, 0.6).multiplyScalar(1.5 + R() * 1.5); im.setColorAt(i, C);
  }
  const g = new THREE.Group(); g.add(im); g.visible = false;
  return {
    group: g,
    update(dt, speed = 1) {
      data.forEach((d, i) => { d.z += d.sp * dt * speed; if (d.z > 60) d.z -= 120; M.makeScale(1, 1, d.len * (0.4 + speed)); M.setPosition(d.x, d.y, d.z); im.setMatrixAt(i, M); });
      im.instanceMatrix.needsUpdate = true;
    },
  };
}
