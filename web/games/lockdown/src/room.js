// The office: a 7.2 m x 6.4 m room with the viewer standing in the middle.
// Eye is at the origin; the floor is at y = -1.6.
//  0 deg (front, -z): server room door, keypad, countdown sign, server rack
// 90 deg (right, +x): Alex's desk - inbox PC, phone, cipher wheel
// 180 deg (back, +z): whiteboard and window
// 270 deg (left, -x): Sam's desk - locked PC, photo, certificate on the wall
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { canvasTex, redraw, noiseFill, rng, hdr } from './util.js';
import * as A from './art.js';

const T2 = (x, t, px, py, size, col) => { x.font = `800 ${size}px Arial, sans-serif`; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, px, py); };
export const F = -1.6, C = 1.2, X = 3.6, Z = 3.2;
const TOP = F + 0.74; // desk height

export function buildRoom(world, renderer) {
  const g = new THREE.Group();
  world.add(g);
  const pmrem = new THREE.PMREMGenerator(renderer);
  world.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  world.environmentIntensity = 0.3;

  const std = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = g) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const hit = [];
  const hitbox = (id, w, h, d, x, y, z, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
    m.visible = false; m.position.set(x, y, z); m.rotation.y = rotY; m.userData.id = id;
    g.add(m); m.updateMatrixWorld(); hit.push(m); return m;
  };
  const texMat = (w, h, draw, opts = {}) => {
    const t = canvasTex(w, h, draw);
    return new THREE.MeshStandardMaterial({ map: t, roughness: opts.rough ?? 0.75, metalness: 0, ...(opts.emissive ? { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: opts.emissive } : {}) });
  };
  const screenMat = (t, k = 0.88) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) });

  // ---------------- shell
  const plaster = canvasTex(512, 512, (x, w, h) => noiseFill(x, w, h, '#d6d2ca', 10, 1));
  plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping; plaster.repeat.set(3, 2);
  const accent = canvasTex(512, 512, (x, w, h) => noiseFill(x, w, h, '#33505a', 10, 2));
  accent.wrapS = accent.wrapT = THREE.RepeatWrapping; accent.repeat.set(3, 2);
  const wallMat = std(0xffffff, 0.92, 0, { map: plaster });
  const accentMat = std(0xffffff, 0.9, 0, { map: accent });
  const H = C - F;
  const wall = (w, h, mat, x, y, z, ry) => { const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z); m.rotation.y = ry; return m; };
  wall(2 * Z, H, wallMat, -X, F + H / 2, 0, Math.PI / 2);
  wall(2 * Z, H, wallMat, X, F + H / 2, 0, -Math.PI / 2);
  wall(2 * X, H, wallMat, 0, F + H / 2, Z, Math.PI);
  const DW = 0.55, DH = 2.15; // half door opening incl. frame, opening height
  wall(X - DW, H, accentMat, -(X + DW) / 2, F + H / 2, -Z, 0);
  wall(X - DW, H, accentMat, (X + DW) / 2, F + H / 2, -Z, 0);
  wall(2 * DW, H - DH, accentMat, 0, F + DH + (H - DH) / 2, -Z, 0);

  const carpet = canvasTex(1024, 1024, A.drawCarpet);
  const floorK = 1.25;
  carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.repeat.set(X, Z);
  const floor = add(new THREE.PlaneGeometry(2 * X, 2 * Z), std(new THREE.Color(floorK, floorK, floorK), 1, 0, { map: carpet }), 0, F, 0);
  floor.rotation.x = -Math.PI / 2;
  const ceilT = canvasTex(256, 256, A.drawCeiling);
  ceilT.wrapS = ceilT.wrapT = THREE.RepeatWrapping; ceilT.repeat.set(2 * X / 0.6, 2 * Z / 0.6);
  const ceil = add(new THREE.PlaneGeometry(2 * X, 2 * Z), std(0x9a9893, 1, 0, { map: ceilT }), 0, C, 0);
  ceil.rotation.x = Math.PI / 2;

  const skirt = std('#3b3f45', 0.6);
  box(2 * X, 0.09, 0.02, skirt, 0, F + 0.045, Z - 0.01);
  box(0.02, 0.09, 2 * Z, skirt, -X + 0.01, F + 0.045, 0);
  box(0.02, 0.09, 2 * Z, skirt, X - 0.01, F + 0.045, 0);
  box(X - DW, 0.09, 0.02, skirt, -(X + DW) / 2, F + 0.045, -Z + 0.01);
  box(X - DW, 0.09, 0.02, skirt, (X + DW) / 2, F + 0.045, -Z + 0.01);

  // ---------------- ceiling lights
  const panelMat = new THREE.MeshBasicMaterial({ color: hdr('#fff6e8', 1.6) });
  const lights = [];
  for (const [lx, lz] of [[-1.8, -1.5], [1.8, -1.5], [-1.8, 1.5], [1.8, 1.5]]) {
    const p = add(new THREE.PlaneGeometry(0.6, 0.6), panelMat, lx, C - 0.004, lz);
    p.rotation.x = Math.PI / 2;
    box(0.64, 0.02, 0.64, std('#dcdad4', 0.6), lx, C - 0.012, lz);
    const L = new THREE.PointLight(0xfff1df, 3.2, 0, 2);
    L.position.set(lx, C - 0.75, lz);
    g.add(L); lights.push(L);
  }
  const alarm = new THREE.PointLight(0xff2a1a, 0, 0, 2);
  alarm.position.set(0.75, C - 0.3, -Z + 0.6);
  g.add(alarm);

  // ---------------- front wall: door, keypad, sign, rack
  const frameMat = std('#5a6068', 0.5, 0.6);
  box(0.08, DH, 0.1, frameMat, -0.51, F + DH / 2, -Z + 0.03);
  box(0.08, DH, 0.1, frameMat, 0.51, F + DH / 2, -Z + 0.03);
  box(1.1, 0.08, 0.1, frameMat, 0, F + DH - 0.04, -Z + 0.03);
  const door = new THREE.Group();
  door.position.set(-0.47, F, -Z + 0.0);
  g.add(door);
  const doorMat = std('#2b3a46', 0.55, 0.35);
  box(0.94, 2.07, 0.05, doorMat, 0.47, 1.035, -0.0, door);
  const sign = add(new THREE.PlaneGeometry(0.5, 0.3), texMat(500, 300, A.drawDoorSign), 0.47, 1.6, 0.027, door);
  void sign;
  box(0.5, 0.18, 0.01, std('#9aa1aa', 0.35, 0.8), 0.47, 0.12, 0.027, door);
  const lever = new THREE.Group(); lever.position.set(0.84, 1.02, 0.05); door.add(lever);
  box(0.06, 0.06, 0.04, std('#c9ced4', 0.25, 0.9), 0, 0, 0, lever);
  box(0.14, 0.025, 0.025, std('#c9ced4', 0.25, 0.9), -0.06, 0, 0.03, lever);

  // behind the door: the server room, glimpsed when it opens
  const sr = new THREE.Group(); g.add(sr);
  const srIn = std('#0b1016', 0.9, 0, { side: THREE.BackSide });
  box(2.6, 2.4, 3.0, srIn, 0, F + 1.2, -Z - 1.52, sr);
  const srLeds = canvasTex(256, 1024, (x, w, h) => A.drawRackFace(x, w, h, 0, rng(3)));
  for (const sx of [-0.85, 0.85]) {
    const rk = box(0.6, 2.0, 2.4, std('#0d1014', 0.6, 0.3), sx, F + 1.0, -Z - 1.6, sr);
    const face = add(new THREE.PlaneGeometry(2.4, 2.0), new THREE.MeshBasicMaterial({ map: srLeds, color: new THREE.Color(1.2, 1.2, 1.2) }), sx > 0 ? sx - 0.31 : sx + 0.31, F + 1.0, -Z - 1.6, sr);
    face.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    void rk;
  }
  const srLight = new THREE.PointLight(0x3aa8ff, 2.5, 0, 2);
  srLight.position.set(0, F + 2.0, -Z - 1.5); sr.add(srLight);
  const killSwitch = box(0.18, 0.18, 0.08, new THREE.MeshBasicMaterial({ color: hdr('#ff3030', 1.6) }), 0, F + 0.95, -Z - 2.93, sr);

  const keypadT = canvasTex(320, 480, (x, w, h) => A.drawKeypadFace(x, w, h, '', ''));
  box(0.19, 0.27, 0.035, std('#6d737a', 0.4, 0.7), 0.85, F + 1.35, -Z + 0.018);
  add(new THREE.PlaneGeometry(0.17, 0.255), new THREE.MeshStandardMaterial({ map: keypadT, roughness: 0.5, emissive: 0xffffff, emissiveMap: keypadT, emissiveIntensity: 0.25 }), 0.85, F + 1.35, -Z + 0.0365);

  const signT = canvasTex(1024, 220, (x, w, h) => A.drawSign(x, w, h, 'LOCKDOWN 15:00', '#ff3030'));
  box(1.1, 0.26, 0.07, std('#151515', 0.5, 0.3), 0, F + 2.42, -Z + 0.04);
  add(new THREE.PlaneGeometry(1.04, 0.21), new THREE.MeshBasicMaterial({ map: signT, color: new THREE.Color(1.5, 1.5, 1.5) }), 0, F + 2.42, -Z + 0.076);
  const beaconMat = new THREE.MeshBasicMaterial({ color: hdr('#ff2a1a', 2.5) });
  const beacon = add(new THREE.CylinderGeometry(0.055, 0.065, 0.11, 24), beaconMat, 0.85, F + 2.5, -Z + 0.08);
  box(0.16, 0.03, 0.12, std('#222', 0.5), 0.85, F + 2.43, -Z + 0.06);

  // fire extinguisher + poster
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.52, 24), std('#c41e1e', 0.35, 0.2), -1.0, F + 0.45, -Z + 0.12);
  add(new THREE.CylinderGeometry(0.03, 0.05, 0.08, 16), std('#151515', 0.5), -1.0, F + 0.75, -Z + 0.12);
  box(0.2, 0.2, 0.01, texMat(200, 200, (x, w, h) => { x.fillStyle = '#c41e1e'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '700 30px Arial'; x.textAlign = 'center'; x.fillText('FIRE', w / 2, 80); x.fillText('EXT.', w / 2, 130); }), -1.0, F + 1.35, -Z + 0.006);
  add(new THREE.PlaneGeometry(0.62, 0.88), texMat(600, 850, A.drawPosterClick), -2.25, F + 1.55, -Z + 0.006);

  // server rack, front-right corner, angled towards the room
  const rack = new THREE.Group();
  rack.position.set(2.85, F, -2.55); rack.rotation.y = -Math.PI / 4; g.add(rack);
  box(0.64, 2.0, 0.95, std('#121418', 0.5, 0.4), 0, 1.0, 0, rack);
  const rackT = canvasTex(256, 1024, (x, w, h) => A.drawRackFace(x, w, h, 0, rng(1)));
  add(new THREE.PlaneGeometry(0.58, 1.92), new THREE.MeshBasicMaterial({ map: rackT, color: new THREE.Color(1.15, 1.15, 1.15) }), 0, 1.0, 0.476, rack);
  add(new THREE.PlaneGeometry(0.6, 1.94), new THREE.MeshStandardMaterial({ color: '#0a1218', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.35 }), 0, 1.0, 0.48, rack);
  hitbox('rack', 0.9, 2.0, 0.9, 2.85, F + 1.0, -2.55, -Math.PI / 4);

  // ---------------- desks
  const wood = canvasTex(1024, 512, A.drawWood);
  const deskMat = std(0xffffff, 0.55, 0, { map: wood });
  const legMat = std('#3a3e44', 0.4, 0.7);
  const screens = {};
  const kbT = canvasTex(512, 160, A.drawKeyboard);
  function desk(side) { // side: +1 right wall, -1 left wall
    const dx = side * (X - 0.42), grp = new THREE.Group(); g.add(grp);
    box(0.8, 0.035, 1.7, deskMat, dx, TOP - 0.0175, 0, grp);
    for (const lz of [-0.8, 0.8]) box(0.7, 0.03, 0.05, legMat, dx, F + 0.03, lz, grp), box(0.05, 0.72, 0.05, legMat, dx, F + 0.36, lz, grp);
    box(0.5, 0.6, 0.42, std('#4a4f57', 0.5, 0.4), dx + side * 0.1, F + 0.32, 0.5, grp);
    box(0.02, 0.55, 1.55, std('#4a4f57', 0.6, 0.3), dx + side * 0.38, F + 0.42, 0, grp);
    // monitor
    const mx = side * (X - 0.3), my = TOP + 0.36;
    box(0.22, 0.015, 0.2, legMat, mx, TOP + 0.008, 0, grp);
    box(0.03, 0.3, 0.05, legMat, mx + side * 0.04, TOP + 0.16, 0, grp);
    box(0.04, 0.41, 0.66, std('#111214', 0.4, 0.2), mx, my, 0, grp);
    const st = canvasTex(800, 500);
    const scr = add(new THREE.PlaneGeometry(0.62, 0.3875), screenMat(st), mx - side * 0.0205, my, 0, grp);
    scr.rotation.y = -side * Math.PI / 2;
    // keyboard + mouse
    const kb = box(0.15, 0.02, 0.44, std(0xffffff, 0.6, 0, { map: kbT }), side * (X - 0.72), TOP + 0.01, 0, grp);
    kb.material.map.rotation = 0;
    box(0.1, 0.02, 0.06, std('#1b1d21', 0.4), side * (X - 0.72), TOP + 0.01, side > 0 ? -0.34 : 0.34, grp);
    return { st, my };
  }
  const deskA = desk(1), deskB = desk(-1);
  screens.alex = deskA.st; screens.sam = deskB.st;
  hitbox('alexPC', 0.3, 0.6, 0.85, X - 0.3, deskA.my, 0);
  hitbox('samPC', 0.3, 0.6, 0.85, -X + 0.3, deskB.my, 0);

  // chairs
  function chair(x0, z0, face) {
    const c = new THREE.Group(); c.position.set(x0, F, z0); c.rotation.y = face; g.add(c);
    const fab = std('#23272d', 0.9), metal = std('#6f757c', 0.35, 0.8);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const leg = box(0.3, 0.03, 0.04, metal, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15, c); leg.rotation.y = -a; }
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.38, 12), metal, 0, 0.25, 0, c);
    box(0.5, 0.08, 0.48, fab, 0, 0.47, 0, c);
    box(0.46, 0.55, 0.06, fab, 0, 0.85, 0.24, c).rotation.x = -0.12;
  }
  chair(X - 1.25, 0.15, -Math.PI / 2 - 0.25);
  chair(-X + 1.25, -0.1, Math.PI / 2 + 0.3);

  // Alex's desk props: phone, cipher wheel, mug
  const phoneG = new THREE.Group(); phoneG.position.set(X - 0.62, TOP, 0.62); phoneG.rotation.y = -Math.PI / 2 - 0.3; g.add(phoneG);
  box(0.2, 0.06, 0.22, std('#1e2024', 0.5), 0, 0.03, 0, phoneG).rotation.x = 0.15;
  box(0.05, 0.05, 0.22, std('#1e2024', 0.5), -0.07, 0.08, 0, phoneG);
  box(0.06, 0.003, 0.05, new THREE.MeshBasicMaterial({ color: hdr('#7fd0ff', 1.3) }), 0.04, 0.066, -0.05, phoneG);
  hitbox('phone', 0.35, 0.3, 0.35, X - 0.62, TOP + 0.08, 0.62);

  const wheelT = canvasTex(512, 512, (x, w, h) => A.drawCipherWheel(x, w, h, 0));
  const wheel = new THREE.Group(); wheel.position.set(X - 0.6, TOP, -0.55); wheel.rotation.y = -Math.PI / 2 + 0.35; g.add(wheel);
  const disc = add(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 48), [std('#8a6a35', 0.6), new THREE.MeshStandardMaterial({ map: wheelT, roughness: 0.6, emissive: 0xffffff, emissiveMap: wheelT, emissiveIntensity: 0.12 }), std('#8a6a35', 0.6)], 0, 0.16, 0, wheel);
  disc.rotation.x = Math.PI / 2 - 0.35;
  box(0.04, 0.16, 0.06, std('#5d4523', 0.6), 0, 0.08, -0.06, wheel);
  hitbox('wheel', 0.35, 0.35, 0.35, X - 0.6, TOP + 0.16, -0.55);

  add(new THREE.CylinderGeometry(0.042, 0.038, 0.1, 24), std('#e8e4dc', 0.3), X - 0.62, TOP + 0.05, -0.2);

  // Sam's desk props: sticky note on monitor, photo frame, certificate
  const sticky = add(new THREE.PlaneGeometry(0.085, 0.085), texMat(256, 256, A.drawSticky), -X + 0.3 + 0.022, deskB.my - 0.17, 0.27);
  sticky.rotation.y = Math.PI / 2; sticky.rotation.z = 0.08;
  const photo = new THREE.Group(); photo.position.set(-X + 0.55, TOP, 0.62); photo.rotation.y = Math.PI / 2 + 0.2; g.add(photo);
  box(0.26, 0.21, 0.02, std('#2b1d12', 0.5), 0, 0.11, 0, photo).rotation.x = -0.15;
  const ph = add(new THREE.PlaneGeometry(0.22, 0.17), texMat(800, 620, A.drawPhoto), 0, 0.112, 0.012, photo);
  ph.rotation.x = -0.15;
  hitbox('photo', 0.35, 0.3, 0.35, -X + 0.55, TOP + 0.11, 0.62);

  const cert = add(new THREE.PlaneGeometry(0.56, 0.4), texMat(1200, 860, A.drawCert), -X + 0.018, F + 1.62, -0.75);
  cert.rotation.y = Math.PI / 2;
  box(0.02, 0.44, 0.6, std('#c9a85c', 0.35, 0.7), -X + 0.005, F + 1.62, -0.75);
  hitbox('cert', 0.1, 0.5, 0.66, -X + 0.05, F + 1.62, -0.75);

  // wall clock and poster on the right wall
  const clockT = canvasTex(256, 256, (x, w, h) => A.drawClock(x, w, h, new Date()));
  const clock = add(new THREE.CircleGeometry(0.17, 48), new THREE.MeshStandardMaterial({ map: clockT, roughness: 0.4 }), -X + 0.03, F + 2.15, 1.5);
  clock.rotation.y = Math.PI / 2;
  add(new THREE.PlaneGeometry(0.6, 0.85), texMat(600, 850, A.drawPosterLock), X - 0.006, F + 1.85, -0.0).rotation.y = -Math.PI / 2;

  // filing cabinet front-left
  const cab = new THREE.Group(); cab.position.set(-X + 0.32, F, -2.3); g.add(cab);
  box(0.6, 1.32, 0.5, std('#8c9298', 0.45, 0.6), 0, 0.66, 0, cab);
  for (let i = 0; i < 4; i++) {
    box(0.01, 0.3, 0.46, std('#7a8086', 0.4, 0.6), 0.301, 0.17 + i * 0.32, 0, cab);
    box(0.02, 0.02, 0.12, std('#d0d4d8', 0.3, 0.9), 0.315, 0.26 + i * 0.32, 0, cab);
  }

  // ---------------- back wall: whiteboard, window, radiator, plants
  const wbT = canvasTex(2000, 1200, A.drawWhiteboard);
  box(2.06, 1.26, 0.03, std('#b8bec4', 0.3, 0.8), -1.3, F + 1.55, Z - 0.015);
  const wb = add(new THREE.PlaneGeometry(2.0, 1.2), new THREE.MeshStandardMaterial({ map: wbT, roughness: 0.55, emissive: 0xffffff, emissiveMap: wbT, emissiveIntensity: 0.08 }), -1.3, F + 1.55, Z - 0.031);
  wb.rotation.y = Math.PI;
  box(1.2, 0.03, 0.07, std('#b8bec4', 0.3, 0.8), -1.3, F + 0.93, Z - 0.05);
  hitbox('whiteboard', 2.1, 1.3, 0.12, -1.3, F + 1.55, Z - 0.06);

  const cityT = canvasTex(1024, 768, A.drawCity);
  const win = add(new THREE.PlaneGeometry(1.7, 1.3), new THREE.MeshBasicMaterial({ map: cityT, color: new THREE.Color(1.05, 1.05, 1.05) }), 1.6, F + 1.6, Z - 0.005);
  win.rotation.y = Math.PI;
  const wf = std('#e9e9e6', 0.5);
  for (const [w, h, x0, y0] of [[1.82, 0.06, 1.6, F + 2.28], [1.82, 0.06, 1.6, F + 0.92], [0.06, 1.42, 0.72, F + 1.6], [0.06, 1.42, 2.48, F + 1.6], [0.04, 1.3, 1.6, F + 1.6]]) box(w, h, 0.08, wf, x0, y0, Z - 0.04);
  box(1.9, 0.04, 0.2, wf, 1.6, F + 0.89, Z - 0.09);
  const slat = new THREE.InstancedMesh(new THREE.BoxGeometry(1.72, 0.045, 0.004), std('#eceae4', 0.6), 26);
  const d = new THREE.Object3D();
  for (let i = 0; i < 26; i++) { d.position.set(1.6, F + 2.26 - i * 0.05, Z - 0.1); d.rotation.set(1.05, 0, 0); d.updateMatrix(); slat.setMatrixAt(i, d.matrix); }
  g.add(slat);
  const rad = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#efefec'; x.fillRect(0, 0, w, h); for (let i = 6; i < w; i += 14) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(i, 0, 3, h); } });
  box(1.4, 0.55, 0.1, std(0xffffff, 0.5, 0, { map: rad }), 1.6, F + 0.42, Z - 0.08);

  function plant(px, pz, s = 1) {
    const p = new THREE.Group(); p.position.set(px, F, pz); p.scale.setScalar(s); g.add(p);
    add(new THREE.CylinderGeometry(0.2, 0.15, 0.42, 24), std('#e7e3da', 0.5), 0, 0.21, 0, p);
    const leaf = std('#2f6b35', 0.7);
    const R = rng(px * 10 | 0);
    for (let i = 0; i < 22; i++) {
      const l = add(new THREE.SphereGeometry(0.12, 8, 6), leaf, (R() - 0.5) * 0.35, 0.55 + R() * 0.75, (R() - 0.5) * 0.35, p);
      l.scale.set(0.45, 1.6, 0.18); l.rotation.set((R() - 0.5) * 1.4, R() * 3, (R() - 0.5) * 1.4);
    }
  }
  plant(X - 0.38, Z - 0.38); plant(-X + 0.38, Z - 0.38, 0.9);
  add(new THREE.CylinderGeometry(0.15, 0.12, 0.35, 20, 1, true), std('#2a2d31', 0.6, 0.2, { side: THREE.DoubleSide }), X - 0.35, F + 0.175, 1.05);

  // door hitboxes
  hitbox('door', 1.0, 2.1, 0.15, 0, F + 1.05, -Z + 0.05);
  hitbox('keypad', 0.3, 0.4, 0.15, 0.85, F + 1.35, -Z + 0.06);


  // ---------------- extra detail and new puzzle props
  const white = std('#f2f2ee', 0.6), dark = std('#1e2024', 0.5), grey = std('#8c9298', 0.45, 0.5);
  // notice board above the filing cabinet (asset register for the final puzzle)
  const noticeT = canvasTex(1600, 1000, A.drawNotice);
  const nb = add(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshStandardMaterial({ map: noticeT, roughness: 0.9, emissive: 0xffffff, emissiveMap: noticeT, emissiveIntensity: 0.1 }), -X + 0.032, F + 1.85, -2.2);
  nb.rotation.y = Math.PI / 2;
  box(0.03, 0.79, 1.24, std('#6b4a2a', 0.7), -X + 0.012, F + 1.85, -2.2);
  hitbox('notice', 0.12, 0.8, 1.25, -X + 0.06, F + 1.85, -2.2);

  // wall TV on the left wall, rolling news
  const tvT = canvasTex(640, 360, (x, w, h) => A.drawTV(x, w, h, 0));
  box(0.06, 0.58, 1.0, dark, -X + 0.04, F + 1.62, 2.05);
  const tv = add(new THREE.PlaneGeometry(0.96, 0.54), new THREE.MeshBasicMaterial({ map: tvT, color: new THREE.Color(0.9, 0.9, 0.9) }), -X + 0.071, F + 1.62, 2.05);
  tv.rotation.y = Math.PI / 2;
  hitbox('tv', 0.12, 0.6, 1.05, -X + 0.08, F + 1.62, 2.05);

  // printer on a cabinet between the whiteboard and the window, with a printout
  const pc = new THREE.Group(); pc.position.set(0.2, F, Z - 0.32); g.add(pc);
  box(0.62, 0.72, 0.5, std('#d9d6cf', 0.6), 0, 0.36, 0, pc);
  box(0.52, 0.3, 0.42, std('#e9e8e4', 0.5), 0, 0.87, 0, pc);
  box(0.36, 0.02, 0.2, dark, 0, 1.03, 0.0, pc);
  box(0.12, 0.04, 0.005, new THREE.MeshBasicMaterial({ color: hdr('#3ad1ff', 1.2) }), 0.16, 0.95, -0.213, pc);
  const printT = canvasTex(850, 1100, A.drawPrintout);
  const sheet = add(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ map: printT, roughness: 0.9, emissive: 0xffffff, emissiveMap: printT, emissiveIntensity: 0.1 }), 0, 1.045, -0.12, pc);
  sheet.rotation.x = -Math.PI / 2 + 0.25; sheet.rotation.z = Math.PI;
  hitbox('printer', 0.7, 0.6, 0.6, 0.2, F + 0.95, Z - 0.32);

  // bookshelf of binders on the right wall
  const bs = new THREE.Group(); bs.position.set(X - 0.19, F, 1.9); bs.rotation.y = -Math.PI / 2; g.add(bs);
  const shelfMat = std('#6e5236', 0.6);
  box(0.95, 1.9, 0.02, shelfMat, 0, 0.95, -0.17, bs);
  box(0.02, 1.9, 0.36, shelfMat, -0.465, 0.95, 0, bs); box(0.02, 1.9, 0.36, shelfMat, 0.465, 0.95, 0, bs);
  const bindT = canvasTex(1024, 256, A.drawBinders);
  for (let i = 0; i < 5; i++) {
    box(0.93, 0.025, 0.36, shelfMat, 0, 0.02 + i * 0.44, 0, bs);
    if (i < 4) { const b = add(new THREE.PlaneGeometry(0.9, 0.36), std(0xffffff, 0.7, 0, { map: bindT }), 0, 0.22 + i * 0.44, 0.12, bs); b.material.map = bindT; }
  }
  box(0.93, 0.025, 0.36, shelfMat, 0, 1.9, 0, bs);

  // water cooler near the rack
  const wc = new THREE.Group(); wc.position.set(X - 0.3, F, -1.45); g.add(wc);
  box(0.32, 0.95, 0.32, white, 0, 0.475, 0, wc);
  add(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 24), new THREE.MeshStandardMaterial({ color: '#7fc3ff', roughness: 0.05, transparent: true, opacity: 0.55 }), 0, 1.16, 0, wc);
  box(0.06, 0.04, 0.04, std('#2a6fd1', 0.4), -0.08, 0.8, -0.17, wc); box(0.06, 0.04, 0.04, std('#c3262c', 0.4), 0.08, 0.8, -0.17, wc);

  // light switch, plug sockets and network ports
  box(0.08, 0.08, 0.012, white, -0.8, F + 1.2, -Z + 0.006);
  for (const [sx, sz, ry] of [[-X + 0.006, 0.6, Math.PI / 2], [X - 0.006, -0.6, -Math.PI / 2], [-X + 0.006, -1.5, Math.PI / 2], [-1.6, Z - 0.006, Math.PI]]) {
    const sk = box(0.15, 0.085, 0.012, white, sx, F + 0.3, sz); sk.rotation.y = ry;
  }
  // ceiling: smoke detector, Wi-Fi access point, air vents
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 24), white, -0.3, C - 0.015, 0.4);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.035, 32), white, 0.6, C - 0.018, -0.3);
  add(new THREE.CylinderGeometry(0.01, 0.01, 0.002, 8), new THREE.MeshBasicMaterial({ color: hdr('#3ad1ff', 2) }), 0.6, C - 0.036, -0.3);
  const ventT = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#d4d2cc'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a8880'; x.lineWidth = 4; for (let i = 14; i < w; i += 14) { x.beginPath(); x.moveTo(i, 10); x.lineTo(i, h - 10); x.stroke(); } });
  for (const [vx, vz] of [[0, 1.5], [0, -1.5]]) { const v = add(new THREE.PlaneGeometry(0.45, 0.45), std(0xffffff, 0.8, 0, { map: ventT }), vx, C - 0.003, vz); v.rotation.x = Math.PI / 2; }

  // desk clutter
  const paperMat = std('#f6f6f2', 0.9);
  for (const [px, pz, r] of [[X - 0.55, 0.3, 0.2], [X - 0.5, 0.35, -0.1], [-X + 0.5, -0.45, 0.3], [-X + 0.6, -0.5, -0.2]]) { const pp = box(0.21, 0.004, 0.297, paperMat, px, TOP + 0.003, pz); pp.rotation.y = r; }
  add(new THREE.CylinderGeometry(0.042, 0.038, 0.1, 24), std('#c3262c', 0.3), -X + 0.62, TOP + 0.05, -0.3);
  for (const [px, pz, c] of [[X - 0.75, 0.42, '#1d4fb8'], [-X + 0.75, -0.6, '#222']]) { const pen = add(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8), std(c, 0.4), px, TOP + 0.006, pz); pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.5; }
  const hp = new THREE.Group(); hp.position.set(X - 0.5, TOP + 0.02, 0.45); g.add(hp);
  const band = add(new THREE.TorusGeometry(0.085, 0.012, 8, 24, Math.PI), dark, 0, 0, 0, hp); band.rotation.x = -Math.PI / 2;
  for (const sx of [-0.085, 0.085]) add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 20), dark, sx, 0, 0, hp);
  // a few books on Sam's desk
  for (let i = 0; i < 3; i++) box(0.17, 0.035, 0.24, std(['#1d4fb8', '#a4262c', '#e0a400'][i], 0.6), -X + 0.42, TOP + 0.018 + i * 0.036, -0.62 + i * 0.01).rotation.y = i * 0.15;

  // the USB stick on the windowsill (baiting attack)
  const usb = new THREE.Group(); usb.position.set(1.25, F + 0.92, Z - 0.12); usb.rotation.y = 2.8; usb.scale.setScalar(1.7); g.add(usb);
  box(0.11, 0.016, 0.035, std('#1d4fb8', 0.35), 0, 0, 0, usb);
  box(0.025, 0.01, 0.022, std('#c9ced4', 0.25, 0.9), 0.066, 0, 0, usb);
  const usbT = canvasTex(256, 96, A.drawUSB);
  const lab = add(new THREE.PlaneGeometry(0.09, 0.03), new THREE.MeshStandardMaterial({ map: usbT, roughness: 0.8, emissive: 0xffffff, emissiveMap: usbT, emissiveIntensity: 0.15 }), -0.005, 0.0085, 0, usb);
  lab.rotation.x = -Math.PI / 2;
  const usbLed = box(0.01, 0.006, 0.01, new THREE.MeshBasicMaterial({ color: hdr('#ff3030', 4) }), -0.045, 0.01, 0.01, usb);
  hitbox('usb', 0.45, 0.25, 0.3, 1.25, F + 0.98, Z - 0.15);

  // clock doubles as the facilitator menu
  hitbox('clock', 0.15, 0.4, 0.4, -X + 0.05, F + 2.15, 1.5);

  // server room: kill switch console glows on the back wall
  const ksT = canvasTex(512, 320, (x, w, h) => { x.fillStyle = '#04100a'; x.fillRect(0, 0, w, h); T2(x, 'KILL SWITCH', w / 2, h * 0.35, 64, '#ff4d4d'); T2(x, 'NETWORK ISOLATION', w / 2, h * 0.65, 34, '#9dffb0'); });
  box(0.9, 0.6, 0.06, std('#15181c', 0.4, 0.5), 0, F + 1.45, -Z - 2.95, sr);
  add(new THREE.PlaneGeometry(0.82, 0.5), new THREE.MeshBasicMaterial({ map: ksT, color: new THREE.Color(1.2, 1.2, 1.2) }), 0, F + 1.45, -Z - 2.915, sr);

  // ---------------- soft contact shadows under furniture
  const shT = canvasTex(128, 128, (x, w, h) => { const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  const shMat = new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false });
  const shadow = (sx, sz, w, d, k = 1) => { const m = add(new THREE.PlaneGeometry(w, d), k === 1 ? shMat : new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false, opacity: k }), sx, F + 0.003, sz); m.rotation.x = -Math.PI / 2; };
  shadow(X - 0.42, 0, 1.3, 2.3); shadow(-X + 0.42, 0, 1.3, 2.3);
  shadow(X - 1.25, 0.15, 0.9, 0.9); shadow(-X + 1.25, -0.1, 0.9, 0.9);
  shadow(2.85, -2.55, 1.3, 1.3); shadow(-X + 0.32, -2.3, 1.0, 0.9);
  shadow(X - 0.38, Z - 0.38, 0.7, 0.7); shadow(-X + 0.38, Z - 0.38, 0.7, 0.7);
  shadow(1.6, Z - 0.1, 1.8, 0.4, 0.6); shadow(-1.0, -Z + 0.12, 0.35, 0.35);
  shadow(0.2, Z - 0.32, 0.95, 0.8); shadow(X - 0.2, 1.9, 0.6, 1.25); shadow(X - 0.3, -1.45, 0.55, 0.55);

  // ---------------- dynamic state
  let mood = 'lockdown', doorOpen = 0, rackClock = 0, clockClock = 0, tvClock = 0;
  const R = rng(77);
  const api = {
    hit, screens, signT, keypadT, wheelT,
    door, sr,
    setMood(m) { mood = m; },
    setSign(text, col) { redraw(signT, (x, w, h) => A.drawSign(x, w, h, text, col)); },
    setKeypad(entry, state) { redraw(keypadT, (x, w, h) => A.drawKeypadFace(x, w, h, entry, state)); },
    setWheel(shift) { redraw(wheelT, (x, w, h) => A.drawCipherWheel(x, w, h, shift)); },
    setUSB(v) { usb.visible = v; hit.splice(hit.findIndex((h) => h.userData.id === 'usb') >>> 0, v ? 0 : 1); },
    tvT,
    update(dt, t) {
      const ok = mood === 'won';
      const lightK = ok ? 1.15 : mood === 'lost' ? 0.25 : 0.62;
      lights.forEach((L) => { L.intensity += (3.2 * lightK - L.intensity) * Math.min(1, dt * 2); });
      panelMat.color.copy(hdr('#fff6e8', 0.3 + 1.3 * lightK));
      const pulse = Math.max(0, Math.sin(t * 4.2));
      alarm.color.set(ok ? 0x30ff70 : 0xff2a1a);
      alarm.intensity = ok ? 1.5 : mood === 'lost' ? 5 : 2.8 * pulse * pulse;
      beaconMat.color.copy(ok ? hdr('#30ff70', 2.5) : hdr('#ff2a1a', 0.4 + 2.4 * pulse));
      beacon.rotation.y += dt * 4;
      if (ok || mood === 'open') doorOpen = Math.min(1, doorOpen + dt * 0.45);
      door.rotation.y = 1.75 * (1 - Math.pow(1 - doorOpen, 3));
      lever.rotation.z = doorOpen > 0 && doorOpen < 0.2 ? -0.5 : 0;
      killSwitch.material.color.copy(ok ? hdr('#30ff70', 1.8) : hdr('#ff3030', 0.6 + pulse));
      rackClock += dt; clockClock += dt;
      if (rackClock > 0.4) { rackClock = 0; redraw(rackT, (x, w, h) => A.drawRackFace(x, w, h, t, R)); }
      tvClock += dt; if (tvClock > 0.1) { tvClock = 0; redraw(tvT, (x, w, h) => A.drawTV(x, w, h, t)); }
      usbLed.visible = Math.sin(t * 5) > 0;
      if (clockClock > 1) { clockClock = 0; redraw(clockT, (x, w, h) => A.drawClock(x, w, h, new Date())); }
    },
  };
  return api;
}
