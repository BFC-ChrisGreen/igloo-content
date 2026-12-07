// Final Draft: Ellie's project room at Northshore College, the night before her formative draft is due.
// 7.2 m x 6.4 m, the group stands in the middle. Eye at the origin, floor at y = -1.6.
// Angles run clockwise from the front (0 = -z).
//    0 deg  front: the whiteboard (her dissertation year), the countdown screen beside it
//  ~60 deg  right, front: a desk with her ethics form
// ~104 deg  right wall: the phone (voicemail and hints)
// ~135 deg  right, behind: the flipchart (the pilot study)
//  180 deg  behind: the notice board (literature sources), the door
// ~225 deg  behind, left: the printer (printed chapter pages)
// ~250 deg  left: a desk with her methodology on a laptop; the windows; the wall clock
// ~315 deg  left, front: Ellie's desk and laptop (the dissertation, then the poster event)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { canvasTex, redraw, rng, hdr, fitT } from './util.js';
import * as A from './art.js';

export const F = -1.6, C = 1.05, X = 3.6, Z = 3.2;
const DESK = F + 0.74;

export function buildRoom(world, renderer) {
  const g = new THREE.Group();
  world.add(g);
  const pmrem = new THREE.PMREMGenerator(renderer);
  world.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  world.environmentIntensity = 0.3;

  const std = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = g) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const cyl = (rt, rb, h, mat, x, y, z, seg = 24, parent = g) => add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);
  const plane = (w, h, mat, x, y, z, ry = 0, parent = g) => { const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z, parent); m.rotation.y = ry; return m; };
  const hit = [];
  const hitbox = (id, w, h, d, x, y, z, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
    m.visible = false; m.position.set(x, y, z); m.rotation.y = rotY; m.userData.id = id;
    g.add(m); m.updateMatrixWorld(); hit.push(m); return m;
  };
  const texMat = (w, h, draw, emissive = 0.15) => { const t = canvasTex(w, h, draw); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: emissive }); };
  const glowMat = (t, k = 0.92) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) });
  const woodT = canvasTex(1024, 512, (x, w, h) => A.drawWood(x, w, h)); const wood = std(0xffffff, 0.55, 0, { map: woodT });
  const grey = std('#7d878d', 0.5, 0.5), dark = std('#2b3236', 0.5, 0.4), white = std('#f2f3f3', 0.5);

  // ---------------- shell
  const H = C - F;
  const wallT = canvasTex(512, 512, A.drawWall); wallT.wrapS = wallT.wrapT = THREE.RepeatWrapping; wallT.repeat.set(3, 2);
  const wall = std(0xffffff, 0.95, 0, { map: wallT });
  const accT = canvasTex(512, 512, A.drawAccentWall); const accent = std(0xffffff, 0.95, 0, { map: accT });
  plane(2 * X, H, accent, 0, F + H / 2, -Z, 0); // front: teal feature wall
  plane(2 * Z, H, wall, -X, F + H / 2, 0, Math.PI / 2);
  plane(2 * Z, H, wall, X, F + H / 2, 0, -Math.PI / 2);
  plane(2 * X, H, wall, 0, F + H / 2, Z, Math.PI);
  for (const [px, pz, ry, len] of [[0, -Z + 0.01, 0, 2 * X], [0, Z - 0.01, Math.PI, 2 * X], [-X + 0.01, 0, Math.PI / 2, 2 * Z], [X - 0.01, 0, -Math.PI / 2, 2 * Z]]) plane(len, 0.1, std('#2b3236', 0.6), px, F + 0.05, pz, ry); // skirting
  const carT = canvasTex(1024, 1024, A.drawCarpet); carT.wrapS = carT.wrapT = THREE.RepeatWrapping; carT.repeat.set(3.6, 3.2);
  add(new THREE.PlaneGeometry(2 * X, 2 * Z), std(0xffffff, 0.95, 0, { map: carT }), 0, F, 0).rotation.x = -Math.PI / 2;
  const ceilT = canvasTex(512, 512, A.drawCeiling); ceilT.wrapS = ceilT.wrapT = THREE.RepeatWrapping; ceilT.repeat.set(6, 5);
  add(new THREE.PlaneGeometry(2 * X, 2 * Z), std(0xffffff, 0.9, 0, { map: ceilT }), 0, C, 0).rotation.x = Math.PI / 2;

  // ---------------- LED ceiling panels and the lights
  const panelMat = new THREE.MeshBasicMaterial({ color: hdr('#f4f7ff', 1.6) });
  const lights = [];
  for (const [px, pz] of [[-1.8, -1.6], [1.8, -1.6], [-1.8, 1.6], [1.8, 1.6], [0, 0]]) {
    add(new THREE.PlaneGeometry(0.6, 0.6), panelMat, px, C - 0.005, pz).rotation.x = Math.PI / 2;
    const L = new THREE.PointLight(0xf2f4ff, 2.1, 0, 2); L.position.set(px, C - 0.45, pz); g.add(L); lights.push(L);
  }

  // ---------------- front: the whiteboard, the countdown screen, the logo
  box(2.9, 1.34, 0.04, grey, 0, F + 1.55, -Z + 0.02);
  const wbT = canvasTex(2048, 940, (x, w, h) => A.drawWhiteboard(x, w, h, 0));
  plane(2.8, 1.26, new THREE.MeshStandardMaterial({ map: wbT, roughness: 0.65, emissive: 0xffffff, emissiveMap: wbT, emissiveIntensity: 0.1 }), 0, F + 1.55, -Z + 0.045);
  box(2.8, 0.04, 0.08, grey, 0, F + 0.9, -Z + 0.06); // marker tray
  for (let i = 0; i < 4; i++) cyl(0.012, 0.012, 0.12, std(['#1d4fa0', '#b8322b', '#2f7a4e', '#111'][i], 0.4), -0.3 + i * 0.1, F + 0.93, -Z + 0.07, 8).rotation.z = Math.PI / 2;
  hitbox('plan', 2.9, 1.4, 0.2, 0, F + 1.55, -Z + 0.1);
  const timerT = canvasTex(1024, 420, (x, w, h) => A.drawTimerScreen(x, w, h, '45:00'));
  box(1.04, 0.46, 0.05, dark, 2.25, F + 2.05, -Z + 0.03);
  plane(0.98, 0.4, glowMat(timerT, 0.95), 2.25, F + 2.05, -Z + 0.06);
  let timerLabel = 'DRAFT DUE IN';
  const logoT = canvasTex(1024, 300, (x, w, h) => { x.clearRect(0, 0, w, h); A.drawCollegeLogo(x, 20, 10, w - 40, true); });
  plane(1.1, 0.32, new THREE.MeshBasicMaterial({ map: logoT, transparent: true, color: new THREE.Color(0.92, 0.92, 0.92) }), -2.2, F + 2.1, -Z + 0.02);

  // ---------------- furniture helpers
  function desk(x0, z0, w = 1.4, d = 0.7, rot = 0) {
    const dg = new THREE.Group(); dg.position.set(x0, F, z0); dg.rotation.y = rot; g.add(dg);
    box(w, 0.04, d, wood, 0, 0.74, 0, dg);
    for (const sx of [-1, 1]) box(0.04, 0.72, d - 0.06, grey, sx * (w / 2 - 0.05), 0.36, 0, dg);
    box(w - 0.1, 0.3, 0.02, grey, 0, 0.55, -d / 2 + 0.04, dg); // modesty panel
    return dg;
  }
  function chair(x0, z0, face) {
    const c = new THREE.Group(); c.position.set(x0, F, z0); c.rotation.y = face; g.add(c);
    box(0.46, 0.07, 0.44, std('#24545f', 0.8), 0, 0.47, 0, c);
    box(0.44, 0.5, 0.06, std('#24545f', 0.8), 0, 0.78, 0.2, c);
    cyl(0.03, 0.03, 0.4, dark, 0, 0.25, 0, 8, c);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; box(0.3, 0.025, 0.04, dark, Math.sin(a) * 0.14, 0.05, Math.cos(a) * 0.14, c).rotation.y = a; }
    return c;
  }
  function laptop(parent, x0, z0, rot, tex) {
    const l = new THREE.Group(); l.position.set(x0, 0.76, z0); l.rotation.y = rot; parent.add(l);
    box(0.4, 0.016, 0.28, std('#b8bcc2', 0.3, 0.8), 0, 0.008, 0, l);
    const lid = new THREE.Group(); lid.position.set(0, 0.016, -0.135); lid.rotation.x = -0.28; l.add(lid);
    box(0.4, 0.27, 0.01, std('#b8bcc2', 0.3, 0.8), 0, 0.135, 0, lid);
    add(new THREE.PlaneGeometry(0.37, 0.231), glowMat(tex, 1.0), 0, 0.135, 0.006, lid);
    return l;
  }
  const papers = (parent, x0, z0, n, R) => { for (let i = 0; i < n; i++) { const p = box(0.21, 0.003, 0.297, std(i % 3 ? '#f6f6f2' : '#fff7d0', 0.9), x0 + (R() - 0.5) * 0.1, 0.762 + i * 0.003, z0 + (R() - 0.5) * 0.08, parent); p.rotation.y = (R() - 0.5) * 0.6; } };
  const R = rng(4);

  // ---------------- right, front: the policy desk
  const pd = desk(2.75, -1.45, 1.4, 0.7, -Math.PI / 2);
  const folderCols = ['#0f4c5c', '#e36414', '#2f6f7c', '#7a5fa0', '#3f7f8c'];
  for (let i = 0; i < 5; i++) {
    const f = box(0.06, 0.3, 0.24, std(folderCols[i], 0.6), -0.45 + i * 0.075, 0.91, -0.15, pd);
    f.rotation.z = i === 4 ? 0.2 : 0;
  }
  const open = box(0.42, 0.02, 0.3, std('#ffffff', 0.9), 0.15, 0.77, 0.05, pd); open.rotation.y = 0.2;
  plane(0.2, 0.28, texMat(400, 560, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); A.drawCollegeLogo(x, 30, 20, 260); fitT(x, 'Ethical approval form', 30, 160, w - 60, 34, '#1d2b33', 800); fitT(x, 'Ellie · v2', 30, 200, w - 60, 24, '#e36414', 700); for (let i = 0; i < 14; i++) { x.fillStyle = '#c9d0d4'; x.fillRect(30, 240 + i * 20, w * 0.5 + ((i * 41) % 120), 6); } }, 0.2), 0.07, 0.781, 0.05, 0, pd).rotation.x = -Math.PI / 2;
  chair(2.0, -1.45, -Math.PI / 2);
  hitbox('ethics', 0.8, 0.5, 1.4, 2.75, DESK + 0.15, -1.45);
  plane(0.5, 0.11, texMat(500, 110, (x, w, h) => { x.fillStyle = A.SAND; x.fillRect(0, 0, w, h); fitT(x, 'Ethics form', w / 2, h / 2 + 2, w * 0.9, 48, A.TEALD, 800, 'center'); }, 0.25), X - 0.008, F + 1.25, -1.45, -Math.PI / 2);

  // ---------------- right wall: the phone
  const ph = new THREE.Group(); ph.position.set(X - 0.03, F + 1.45, 0.95); ph.rotation.y = -Math.PI / 2; g.add(ph);
  box(0.2, 0.28, 0.05, std('#e8e9ea', 0.4), 0, 0, 0, ph);
  box(0.06, 0.24, 0.05, dark, -0.06, 0.0, 0.045, ph);
  const phoneLed = box(0.03, 0.03, 0.01, new THREE.MeshBasicMaterial({ color: hdr('#ff5040', 2.5) }), 0.06, 0.1, 0.03, ph);
  for (let i = 0; i < 9; i++) box(0.025, 0.02, 0.01, dark, 0.03 + (i % 3) * 0.035, 0.03 - Math.floor(i / 3) * 0.035, 0.03, ph);
  hitbox('phone', 0.15, 0.4, 0.35, X - 0.08, F + 1.45, 0.95);
  plane(0.42, 0.12, texMat(420, 120, (x, w, h) => { x.fillStyle = A.SAND; x.fillRect(0, 0, w, h); fitT(x, 'Messages & hints', w / 2, h / 2 + 2, w * 0.9, 48, A.TEALD, 800, 'center'); }, 0.25), X - 0.008, F + 1.72, 0.95, -Math.PI / 2);
  plane(0.5, 0.7, texMat(500, 700, (x, w, h) => A.drawPoster(x, w, h, 1), 0.2), X - 0.01, F + 1.75, 2.0, -Math.PI / 2);

  // ---------------- right, behind: the flipchart
  const fc = new THREE.Group(); fc.position.set(2.45, F, 2.3); fc.lookAt(0, F, 0); g.add(fc);
  for (const [lx, lz, rx] of [[-0.32, 0.1, 0.05], [0.32, 0.1, 0.05], [0, -0.3, -0.2]]) { const leg = cyl(0.015, 0.015, 1.9, grey, lx, 0.92, lz, 8, fc); leg.rotation.x = rx; }
  box(0.8, 1.0, 0.03, white, 0, 1.45, 0.06, fc);
  const fcT = canvasTex(900, 1100, (x, w, h) => A.drawFlipchart(x, w, h, {}));
  plane(0.76, 0.96, new THREE.MeshStandardMaterial({ map: fcT, roughness: 0.85, emissive: 0xffffff, emissiveMap: fcT, emissiveIntensity: 0.15 }), 0, 1.45, 0.08, 0, fc);
  fc.updateMatrixWorld();
  { const c = new THREE.Vector3(0, 1.45, 0.1).applyMatrix4(fc.matrixWorld); hitbox('pilot', 0.9, 1.1, 0.25, c.x, c.y, c.z, Math.atan2(-c.x, -c.z)); }

  // ---------------- behind: the notice board, the door
  box(1.76, 1.14, 0.04, grey, -0.4, F + 1.6, Z - 0.02);
  const nbT = canvasTex(1600, 1040, (x, w, h) => A.drawNotice(x, w, h, {}));
  plane(1.7, 1.08, new THREE.MeshStandardMaterial({ map: nbT, roughness: 0.9, emissive: 0xffffff, emissiveMap: nbT, emissiveIntensity: 0.15 }), -0.4, F + 1.6, Z - 0.045, Math.PI);
  hitbox('lit', 1.8, 1.2, 0.2, -0.4, F + 1.6, Z - 0.1);
  box(0.95, 2.1, 0.06, std('#8a6a4a', 0.6), 1.6, F + 1.05, Z - 0.03); // door
  box(0.2, 0.6, 0.065, new THREE.MeshStandardMaterial({ color: '#9fb5c4', roughness: 0.1, metalness: 0.3 }), 1.85, F + 1.5, Z - 0.035);
  cyl(0.015, 0.015, 0.14, std('#c8ced2', 0.2, 1), 1.25, F + 1.0, Z - 0.075, 8).rotation.z = Math.PI / 2;
  plane(0.42, 0.13, new THREE.MeshBasicMaterial({ map: canvasTex(380, 120, (x, w, h) => { x.fillStyle = '#1f9a49'; x.fillRect(0, 0, w, h); fitT(x, 'FIRE EXIT', w / 2, h / 2 + 2, w * 0.8, 70, '#ffffff', 800, 'center'); }), color: new THREE.Color(1.4, 1.4, 1.4) }), 1.6, F + 2.3, Z - 0.02, Math.PI);

  // ---------------- behind, left: the counter and the printer (printed chapters)
  box(1.3, 0.9, 0.6, std('#e9ecec', 0.6), -2.6, F + 0.45, 2.85);
  box(1.34, 0.04, 0.64, std('#3a4247', 0.4), -2.6, F + 0.92, 2.85);
  box(0.5, 0.26, 0.42, std('#dfe2e4', 0.5), -2.45, F + 1.07, 2.85); // the printer
  box(0.5, 0.05, 0.3, std('#3a4247', 0.5), -2.45, F + 1.225, 2.9);
  box(0.36, 0.02, 0.18, std('#5e6872', 0.5), -2.45, F + 1.0, 2.6);
  const pg = box(0.21, 0.03, 0.29, std('#ffffff', 0.9), -2.45, F + 1.02, 2.62); pg.rotation.y = 0.05;
  for (let i = 0; i < 3; i++) { const p = box(0.21, 0.004, 0.297, std('#f6f6f2', 0.9), -3.0 + i * 0.02, F + 0.945 + i * 0.004, 2.8 + i * 0.03); p.rotation.y = (i - 1) * 0.3; }
  cyl(0.04, 0.035, 0.09, std('#e36414', 0.4), -2.05, F + 0.985, 2.95, 14);
  hitbox('write', 1.0, 0.7, 0.7, -2.6, F + 1.1, 2.85);
  plane(0.5, 0.11, texMat(500, 110, (x, w, h) => { x.fillStyle = A.SAND; x.fillRect(0, 0, w, h); fitT(x, 'Printed chapters', w / 2, h / 2 + 2, w * 0.9, 46, A.TEALD, 800, 'center'); }, 0.25), -2.6, F + 1.55, Z - 0.008, Math.PI);
  plane(0.5, 0.7, texMat(500, 700, (x, w, h) => A.drawPoster(x, w, h, 2), 0.2), -X + 0.01, F + 1.75, 2.5, Math.PI / 2);

  // ---------------- left: the windows, the assessment desk, the clock
  for (const wz of [-0.2, 1.3]) {
    box(0.06, 1.25, 1.2, std('#c8ced2', 0.4, 0.4), -X + 0.03, F + 1.55, wz);
    plane(1.12, 1.17, glowMat(canvasTex(1024, 1070, A.drawWindow), 0.75), -X + 0.065, F + 1.55, wz, Math.PI / 2);
  }
  const ad = desk(-2.75, 0.55, 1.4, 0.7, Math.PI / 2);
  const asT = canvasTex(800, 500, (x, w, h) => A.drawLaptopIdle(x, w, h, 'Chapter 2: Methodology'));
  laptop(ad, 0.2, 0.05, 0, asT);
  plane(0.21, 0.297, texMat(600, 850, A.drawBriefSheet, 0.2), -0.3, 0.765, 0.05, 0, ad).rotation.x = -Math.PI / 2;
  papers(ad, -0.45, -0.1, 4, R);
  chair(-2.05, 0.55, Math.PI / 2);
  hitbox('method', 0.8, 0.5, 1.4, -2.75, DESK + 0.15, 0.55);
  plane(0.5, 0.11, texMat(500, 110, (x, w, h) => { x.fillStyle = A.SAND; x.fillRect(0, 0, w, h); fitT(x, 'Methodology notes', w / 2, h / 2 + 2, w * 0.92, 44, A.TEALD, 700, 'center'); }, 0.25), -X + 0.008, F + 1.1, 0.55, Math.PI / 2);
  const clockT = canvasTex(256, 256, (x, w, h) => A.drawClock(x, w, h, new Date()));
  add(new THREE.CircleGeometry(0.19, 48), new THREE.MeshStandardMaterial({ map: clockT, roughness: 0.4 }), -X + 0.03, F + 2.2, -1.55).rotation.y = Math.PI / 2;
  hitbox('clock', 0.15, 0.45, 0.45, -X + 0.06, F + 2.2, -1.55);

  // ---------------- left, front: Ellie's desk (the dissertation, then the poster event)
  const hq = desk(-2.35, -2.45, 1.5, 0.75, Math.PI / 4);
  const notesT = canvasTex(800, 500);
  laptop(hq, 0.1, 0.05, 0, notesT);
  papers(hq, 0.55, 0.05, 3, R);
  cyl(0.04, 0.035, 0.1, std('#e36414', 0.4), -0.5, 0.81, 0.05, 14, hq);
  const caseFile = cyl(0.045, 0.045, 0.62, std('#e36414', 0.5), -0.35, 0.8, 0.12, 16, hq); caseFile.rotation.z = Math.PI / 2; caseFile.rotation.y = 0.3; caseFile.visible = false; // the poster tube
  chair(-1.85, -1.95, Math.PI / 4 + Math.PI);
  hq.updateMatrixWorld();
  { const c = new THREE.Vector3(0, 0.9, 0).applyMatrix4(hq.matrixWorld); hitbox('draft', 1.0, 0.5, 1.0, c.x, c.y, c.z, Math.PI / 4); }

  // ---------------- a few plants and the shadows
  function plant(px, pz, s = 1) {
    const p = new THREE.Group(); p.position.set(px, F, pz); p.scale.setScalar(s); g.add(p);
    cyl(0.18, 0.14, 0.38, std('#e7e2d8', 0.5), 0, 0.19, 0, 24, p);
    const leaf = std('#3e6b3a', 0.7), Rr = rng(px * 10 | 0);
    for (let i = 0; i < 20; i++) { const l = add(new THREE.SphereGeometry(0.12, 8, 6), leaf, (Rr() - 0.5) * 0.3, 0.5 + Rr() * 0.7, (Rr() - 0.5) * 0.3, p); l.scale.set(0.45, 1.6, 0.18); l.rotation.set((Rr() - 0.5) * 1.4, Rr() * 3, (Rr() - 0.5) * 1.4); }
  }
  plant(X - 0.35, -Z + 0.35, 0.95); plant(-X + 0.4, 1.95, 0.85);
  const shT = canvasTex(128, 128, (x, w, h) => { const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  const shMat = new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false });
  const shadow = (sx, sz, w, dd) => { const m = add(new THREE.PlaneGeometry(w, dd), shMat, sx, F + 0.003, sz); m.rotation.x = -Math.PI / 2; };
  shadow(2.75, -1.45, 1.0, 1.6); shadow(-2.75, 0.55, 1.0, 1.6); shadow(-2.35, -2.45, 1.4, 1.4); shadow(2.45, 2.3, 0.9, 0.9); shadow(-2.6, 2.85, 1.5, 0.8);

  // ---------------- dynamic state
  let mood = 'play', clockClock = 0;
  return {
    hit, screens: { notes: notesT, assess: asT },
    setMood(m) { mood = m; },
    setTimerLabel(l) { timerLabel = l; },
    setSign(text, col) { redraw(timerT, (x, w, h) => A.drawTimerScreen(x, w, h, text, col, timerLabel)); },
    redrawBoard(k) { redraw(wbT, (x, w, h) => A.drawWhiteboard(x, w, h, k)); },
    redrawNotice(done) { redraw(nbT, (x, w, h) => A.drawNotice(x, w, h, done)); },
    redrawFlip(fixed) { redraw(fcT, (x, w, h) => A.drawFlipchart(x, w, h, fixed)); },
    showCase() { caseFile.visible = true; },
    update(dt, t) {
      const k = mood === 'won' ? 1.15 : mood === 'lost' ? 0.35 : 1;
      lights.forEach((L) => { L.intensity += (2.1 * k - L.intensity) * Math.min(1, dt * 2); });
      phoneLed.visible = mood !== 'play' || Math.sin(t * 4) > 0;
      clockClock += dt; if (clockClock > 1) { clockClock = 0; redraw(clockT, (x, w, h) => A.drawClock(x, w, h, new Date())); }
    },
  };
}
