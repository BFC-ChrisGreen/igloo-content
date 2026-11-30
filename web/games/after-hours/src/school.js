// The school round the players: painted block walls, display boards, high windows at dusk, lino floor, ceiling tiles.
import * as THREE from 'three';
import { canvasTex, noiseFill, rng, hdr } from './util.js';

const PI = Math.PI, R = 3.2, FLOOR = -1.6, CEIL = 1.7;
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });

function wallTex() {
  return canvasTex(1024, 1024, (x, w, h) => {
    // y: 0 = ceiling, h = floor. Cream painted blocks above, blue dado below, skirting at the bottom.
    noiseFill(x, w, h, '#e8e0cc', 8, 3);
    x.strokeStyle = 'rgba(120,100,70,0.22)'; x.lineWidth = 3;
    const bh = 64, bw = 128;
    for (let r = 0; r * bh < h; r++) { x.beginPath(); x.moveTo(0, r * bh); x.lineTo(w, r * bh); x.stroke(); for (let c = 0; c <= w / bw; c++) { const xx = c * bw + (r % 2 ? bw / 2 : 0); x.beginPath(); x.moveTo(xx, r * bh); x.lineTo(xx, r * bh + bh); x.stroke(); } }
    const dado = h * 0.72;
    x.fillStyle = 'rgba(40,80,140,0.88)'; x.fillRect(0, dado, w, h - dado);
    x.fillStyle = '#6a7a8a'; x.fillRect(0, dado - 10, w, 14);
    x.fillStyle = '#2a2e34'; x.fillRect(0, h - 40, w, 40);
  });
}
function windowTex() {
  return canvasTex(512, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a2a5a'); g.addColorStop(0.6, '#a85a5a'); g.addColorStop(1, '#f0a050'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const Rn = rng(4); x.fillStyle = '#141820';
    for (let i = 0; i < 9; i++) { const tx = Rn() * w, th = 40 + Rn() * 70; x.beginPath(); x.ellipse(tx, h, 40 + Rn() * 40, th, 0, PI, 0); x.fill(); }
    x.fillStyle = '#f8f0e0'; x.fillRect(0, 0, w, 10); x.fillRect(0, h - 10, w, 10); x.fillRect(0, 0, 10, h); x.fillRect(w - 10, 0, 10, h);
    for (const f of [1 / 3, 2 / 3]) x.fillRect(w * f - 5, 0, 10, h);
  });
}
function linoTex() {
  return canvasTex(512, 512, (x, w, h) => {
    const Rn = rng(8), n = 8, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) % 2 ? '#8a9690' : '#b8c0b8'; x.fillRect(i * s, j * s, s, s); }
    for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(${Rn() > 0.5 ? '255,255,255' : '0,0,0'},0.08)`; x.fillRect(Rn() * w, Rn() * h, 2, 2); }
    x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 2; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, h); x.stroke(); x.beginPath(); x.moveTo(0, i * s); x.lineTo(w, i * s); x.stroke(); }
  });
}
function ceilTex() {
  return canvasTex(512, 512, (x, w, h) => {
    noiseFill(x, w, h, '#ecebe6', 10, 2);
    x.strokeStyle = '#b8b8b0'; x.lineWidth = 6; const s = w / 4; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, h); x.stroke(); x.beginPath(); x.moveTo(0, i * s); x.lineTo(w, i * s); x.stroke(); }
  });
}

export function buildSchool() {
  const g = new THREE.Group();
  const wt = wallTex(); wt.wrapS = THREE.RepeatWrapping; wt.repeat.set(10, 1);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, CEIL - FLOOR, 96, 1, true), std({ map: wt, side: THREE.BackSide }));
  wall.position.y = (CEIL + FLOOR) / 2; g.add(wall);
  // high windows: dusk outside
  const wm = new THREE.MeshBasicMaterial({ map: windowTex(), color: new THREE.Color(0.9, 0.9, 0.9) });
  for (let i = 0; i < 12; i++) {
    const az = (i * 30 + 15) * PI / 180, win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), wm);
    win.position.set(Math.sin(az) * (R - 0.02), 1.2, -Math.cos(az) * (R - 0.02)); win.lookAt(0, 1.2, 0); g.add(win);
  }
  const floorT = linoTex(); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 64), std({ map: floorT, roughness: 0.5 })); floor.rotation.x = -PI / 2; floor.position.y = FLOOR; g.add(floor);
  const ct = ceilTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(3, 3);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 64), std({ map: ct, side: THREE.DoubleSide })); ceil.rotation.x = PI / 2; ceil.position.y = CEIL; g.add(ceil);
  // fluorescent light panels (one flickers)
  const lights = [];
  for (const [lx, lz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ color: hdr(0xf4f6ff, 1.15) }));
    m.rotation.x = PI / 2; m.position.set(lx, CEIL - 0.01, lz); g.add(m); lights.push(m);
  }
  g.add(new THREE.HemisphereLight(0xf4f2ec, 0x6a6a64, 1.2));
  const pl = new THREE.PointLight(0xf4f6ff, 4, 0, 1.3); pl.position.set(0, 0.9, 0); g.add(pl);
  let flick = 0;
  return {
    group: g,
    update(dt, t, alarm) {
      flick -= dt;
      if (flick < 0) flick = Math.random() < 0.3 ? 0.06 : 2 + Math.random() * 4;
      const on = flick > 0.1 || Math.random() > 0.5;
      lights[2].material.color.copy(hdr(0xf4f6ff, on ? 1.15 : 0.4));
      const red = alarm ? (Math.sin(t * 10) > 0 ? 1 : 0.3) : 0;
      pl.color.setRGB(1, 1 - red * 0.7, 1 - red * 0.7);
    },
  };
}
