// Blackwood Hall drawing room, 1893. The viewer stands in the middle; eye at the origin, floor at y = -1.6.
// Clockwise from the front:
//   0 deg  fireplace with Eleanor's portrait above
//  45 deg  upright piano (front right)
//  90 deg  tall window with curtains (right)
// 135 deg  cabinet of curiosities, Lord Blackwood's portrait above (back right)
// 180 deg  double doors (behind)
// 225 deg  bookshelves (back left)
// 270 deg  writing desk with the diary, seascape above, mirror (left)
// 315 deg  grandfather clock and crystal ball (front left)
import * as THREE from 'three';
import { canvasTex, redraw, rng, hdr, fitT } from './util.js';
import * as A from './art.js';

export const F = -1.6, C = 1.4, X = 3.6, Z = 3.2;

export function buildRoom(world, renderer) {
  const g = new THREE.Group(); world.add(g);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const std = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = g) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const plane = (w, h, mat, x, y, z, ry = 0, parent = g) => { const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z, parent); m.rotation.y = ry; m.castShadow = false; return m; };
  const hit = [];
  const hitbox = (id, w, h, d, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.visible = false; m.position.set(x, y, z); m.rotation.y = ry; m.userData.id = id; g.add(m); m.updateMatrixWorld(); hit.push(m); return m; };
  const tex = (w, h, draw) => canvasTex(w, h, draw);
  const texMat = (w, h, draw, rough = 0.85) => std(0xffffff, rough, 0, { map: tex(w, h, draw) });

  // ---------------- lights: almost nothing but the torch
  const hemi = new THREE.HemisphereLight(0x2a3a58, 0x140c06, 0.1); g.add(hemi);
  const moon = new THREE.DirectionalLight(0x8aa4d6, 0.22); moon.position.set(6, 1.5, 0.5); g.add(moon);
  const fire = new THREE.PointLight(0xff6a20, 0.9, 0, 2); fire.position.set(0, F + 0.35, -Z + 0.45); g.add(fire);
  const lightning = new THREE.DirectionalLight(0xc8d8ff, 0); lightning.position.set(8, 3, 0); g.add(lightning);
  const warm = [];

  // ---------------- shell: wainscot, wallpaper, floorboards, ceiling
  const H = C - F, WS = 1.0;
  const paper = tex(1024, 1024, A.drawWallpaper); paper.wrapS = paper.wrapT = THREE.RepeatWrapping; paper.repeat.set(4, 1.6);
  const panel = tex(1024, 512, A.drawPanelling); panel.wrapS = THREE.RepeatWrapping; panel.repeat.set(3, 1);
  const paperMat = std(0xffffff, 0.9, 0, { map: paper }), panelMat = std(0xffffff, 0.6, 0, { map: panel });
  const walls = [[2 * Z, -X, 0, Math.PI / 2], [2 * Z, X, 0, -Math.PI / 2], [2 * X, 0, Z, Math.PI], [2 * X, 0, -Z, 0]];
  for (const [len, wx, wz, ry] of walls) {
    const p1 = plane(len, H - WS, paperMat, wx, F + WS + (H - WS) / 2, wz, ry); p1.receiveShadow = true;
    const p2 = plane(len, WS, panelMat, wx, F + WS / 2, wz, ry); p2.receiveShadow = true;
    const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const rail = box(ry % Math.PI === 0 ? len : 0.05, 0.06, ry % Math.PI === 0 ? 0.05 : len, std('#24150b', 0.5), wx + n.x * 0.025, F + WS, wz + n.z * 0.025); rail.castShadow = false;
    const cor = box(ry % Math.PI === 0 ? len : 0.14, 0.16, ry % Math.PI === 0 ? 0.14 : len, std('#3a352c', 0.8), wx + n.x * 0.07, C - 0.08, wz + n.z * 0.07); cor.castShadow = false;
    const skirt = box(ry % Math.PI === 0 ? len : 0.04, 0.2, ry % Math.PI === 0 ? 0.04 : len, std('#1a0f08', 0.5), wx + n.x * 0.02, F + 0.1, wz + n.z * 0.02); skirt.castShadow = false;
  }
  const boards = tex(1024, 1024, A.drawBoards); boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(3, 3);
  const floor = add(new THREE.PlaneGeometry(2 * X, 2 * Z), std(0xffffff, 0.55, 0, { map: boards }), 0, F, 0); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  const rug = add(new THREE.PlaneGeometry(3.6, 2.6), std(0xffffff, 0.95, 0, { map: tex(1024, 740, A.drawRug) }), 0, F + 0.004, 0.2); rug.rotation.x = -Math.PI / 2; rug.castShadow = false;
  const ceil = add(new THREE.PlaneGeometry(2 * X, 2 * Z), std(0xffffff, 0.95, 0, { map: tex(1024, 1024, A.drawCeiling) }), 0, C, 0); ceil.rotation.x = Math.PI / 2; ceil.castShadow = false;
  add(new THREE.TorusGeometry(0.5, 0.04, 8, 40), std('#4a443a', 0.9), 0, C - 0.01, 0).rotation.x = Math.PI / 2; // ceiling rose

  // ---------------- front: fireplace and Eleanor's portrait
  const marble = std('#3a3632', 0.35, 0.05);
  box(1.9, 1.2, 0.3, marble, 0, F + 0.6, -Z + 0.15);
  box(2.1, 0.07, 0.42, marble, 0, F + 1.24, -Z + 0.2); // mantel shelf
  const hearth = box(0.95, 0.82, 0.32, std('#050403', 1), 0, F + 0.41, -Z + 0.16); hearth.castShadow = false;
  box(2.0, 0.04, 0.6, marble, 0, F + 0.02, -Z + 0.45);
  const emberT = tex(256, 128, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); const R = rng(4); for (let i = 0; i < 60; i++) { const gg = x.createRadialGradient(R() * w, h * (0.5 + R() * 0.5), 0, R() * w, h * 0.8, 10 + R() * 30); gg.addColorStop(0, 'rgba(255,140,40,0.9)'); gg.addColorStop(1, 'rgba(120,20,0,0)'); x.fillStyle = gg; x.fillRect(0, 0, w, h); } });
  const emberMat = new THREE.MeshBasicMaterial({ map: emberT, color: new THREE.Color(1.3, 1.0, 0.8) });
  plane(0.8, 0.3, emberMat, 0, F + 0.17, -Z + 0.33);
  const gilt = std('#8a6a2a', 0.35, 0.8);
  box(1.04, 1.32, 0.06, gilt, 0, F + 2.02, -Z + 0.03);
  plane(0.9, 1.18, texMat(700, 920, A.drawEleanor, 0.7), 0, F + 2.02, -Z + 0.065);
  hitbox('portrait', 1.1, 1.4, 0.2, 0, F + 2.02, -Z + 0.1);
  const candles = [];
  function candlestick(x0, y0, z0, parent = g) {
    add(new THREE.CylinderGeometry(0.035, 0.06, 0.26, 16), std('#b8a060', 0.3, 0.9), x0, y0 + 0.13, z0, parent);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 12), std('#ece4d0', 0.7), x0, y0 + 0.33, z0, parent);
    const flame = add(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshBasicMaterial({ color: hdr('#ffc070', 4) }), x0, y0 + 0.42, z0, parent);
    flame.scale.set(1, 2, 1); flame.visible = false; flame.castShadow = false; candles.push(flame);
  }
  candlestick(-0.8, F + 1.275, -Z + 0.2); candlestick(0.8, F + 1.275, -Z + 0.2);
  add(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 16), std('#2a3a5a', 0.3, 0.2), 0.45, F + 1.42, -Z + 0.2); // vase

  // grandfather clock (facilitator menu)
  const clk = new THREE.Group(); clk.position.set(-2.35, F, -Z + 0.25); g.add(clk);
  const clockWood = std('#2a160a', 0.45, 0.1);
  box(0.5, 1.5, 0.32, clockWood, 0, 0.75, 0, clk); box(0.6, 0.62, 0.36, clockWood, 0, 1.82, 0, clk); box(0.66, 0.12, 0.4, clockWood, 0, 2.18, 0, clk);
  const clockT = tex(400, 400, (x, w, h) => A.drawClockFace(x, w, h, 15));
  const face = add(new THREE.CircleGeometry(0.22, 40), std(0xffffff, 0.5, 0, { map: clockT, emissive: 0xffffff, emissiveMap: clockT, emissiveIntensity: 0.05 }), 0, 1.84, 0.182, clk); face.castShadow = false;
  const pend = new THREE.Group(); pend.position.set(0, 1.42, 0.17); clk.add(pend);
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 6), gilt, 0, -0.35, 0, pend); add(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 24), gilt, 0, -0.72, 0, pend).rotation.x = Math.PI / 2;
  hitbox('clock', 0.7, 2.3, 0.5, -2.35, F + 1.15, -Z + 0.3);

  // ---------------- front right: upright piano
  const pg = new THREE.Group(); pg.position.set(2.55, F, -2.35); pg.rotation.y = -Math.PI / 4; g.add(pg);
  const pianoWood = std('#120806', 0.3, 0.1);
  box(1.5, 1.3, 0.55, pianoWood, 0, 0.65, -0.1, pg);
  box(1.42, 0.06, 0.25, pianoWood, 0, 0.74, 0.27, pg);
  const keys = add(new THREE.PlaneGeometry(1.36, 0.16), std(0xffffff, 0.4, 0, { map: tex(1024, 120, A.drawPianoKeys) }), 0, 0.775, 0.26, pg); keys.rotation.x = -Math.PI / 2;
  box(0.6, 0.38, 0.02, pianoWood, 0, 1.02, 0.19, pg).rotation.x = -0.15;
  const sheet = plane(0.42, 0.3, texMat(600, 430, A.drawSheet, 0.9), 0, 1.03, 0.205, 0, pg); sheet.rotation.x = -0.15;
  for (const sx of [-0.6, 0.6]) box(0.06, 0.7, 0.06, pianoWood, sx, 0.35, 0.3, pg);
  candlestick(-0.5, 1.3, -0.1, pg); candlestick(0.5, 1.3, -0.1, pg);
  pg.updateMatrixWorld();
  const pc = new THREE.Vector3(0, 0.95, 0.15).applyMatrix4(pg.matrixWorld);
  hitbox('piano', 1.6, 0.9, 0.7, pc.x, pc.y, pc.z, -Math.PI / 4);

  // ---------------- right: tall window with rain, curtains and window seat
  const nightT = tex(512, 768, (x, w, h) => A.drawNight(x, w, h, 0));
  plane(1.4, 2.0, new THREE.MeshBasicMaterial({ map: nightT, color: new THREE.Color(0.75, 0.75, 0.8) }), X - 0.01, F + 1.6, 0.2, -Math.PI / 2);
  const frameMat = std('#1e130a', 0.6);
  for (const [w, h, dz, dy] of [[0.08, 2.1, -0.72, 0], [0.08, 2.1, 0.72, 0], [0.05, 2.0, 0, 0], [1.5, 0.08, 0, 1.03], [1.5, 0.08, 0, -1.03], [1.4, 0.04, 0, 0.35], [1.4, 0.04, 0, -0.35]]) box(0.08, h, w, frameMat, X - 0.04, F + 1.6 + dy, 0.2 + dz);
  box(0.4, 0.1, 1.6, frameMat, X - 0.2, F + 0.55, 0.2);
  box(0.36, 0.12, 1.4, std('#4a1418', 0.95), X - 0.22, F + 0.66, 0.2);
  const velvet = std('#3a0c10', 0.95);
  for (const sz of [-1, 1]) { const c = box(0.12, 2.7, 0.5, velvet, X - 0.12, F + 1.4, 0.2 + sz * 0.98); c.scale.x = 1; }
  box(0.14, 0.18, 2.6, std('#5a1418', 0.9), X - 0.1, F + 2.78, 0.2);
  hitbox('window', 0.2, 2.0, 1.4, X - 0.1, F + 1.6, 0.2);

  // ---------------- back right: cabinet of curiosities and Lord Blackwood
  const cab = new THREE.Group(); cab.position.set(2.35, F, Z - 0.3); g.add(cab);
  box(1.3, 2.1, 0.45, std('#1e1008', 0.5), 0, 1.05, 0, cab);
  plane(1.12, 1.6, texMat(800, 1140, A.drawCuriosities, 0.7), 0, 1.25, -0.226, Math.PI, cab);
  const glass = add(new THREE.PlaneGeometry(1.14, 1.62), new THREE.MeshStandardMaterial({ color: '#203040', roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.25 }), 0, 1.25, -0.235, cab); glass.rotation.y = Math.PI; glass.castShadow = false;
  hitbox('cabinet', 1.3, 1.7, 0.3, 2.35, F + 1.25, Z - 0.5);
  box(0.84, 1.04, 0.05, gilt, X - 0.03, F + 2.1, 1.85).rotation.y = -Math.PI / 2;
  const lordT = tex(600, 760, A.drawLord);
  plane(0.72, 0.92, std(0xffffff, 0.7, 0, { map: lordT }), X - 0.06, F + 2.1, 1.85, -Math.PI / 2);
  const eyes = [];
  for (const s of [-1, 1]) { // the eyes follow your torch
    const ex = X - 0.065, ey = F + 2.1 + 0.92 * (0.5 - 0.34), ez = 1.85 - s * 0.72 * 0.045;
    const pupil = add(new THREE.CircleGeometry(0.008, 12), new THREE.MeshBasicMaterial({ color: '#0a0806' }), ex - 0.002, ey, ez); pupil.rotation.y = -Math.PI / 2; pupil.castShadow = false;
    eyes.push({ pupil, base: new THREE.Vector3(ex - 0.002, ey, ez) });
  }
  hitbox('lord', 0.1, 1.1, 0.9, X - 0.1, F + 2.1, 1.85);

  // ---------------- behind: double doors
  const doorMat = std('#2a160a', 0.45, 0.05);
  box(1.6, 2.6, 0.08, std('#160c06', 0.6), 0, F + 1.3, Z - 0.02);
  for (const sx of [-0.36, 0.36]) {
    box(0.7, 2.4, 0.06, doorMat, sx, F + 1.2, Z - 0.08);
    for (const py of [0.6, 1.7]) box(0.5, py === 0.6 ? 0.8 : 1.0, 0.02, std('#1e1008', 0.5), sx, F + py, Z - 0.115);
    add(new THREE.SphereGeometry(0.035, 12, 10), gilt, sx * 0.15, F + 1.1, Z - 0.13);
  }
  hitbox('doors', 1.6, 2.5, 0.2, 0, F + 1.25, Z - 0.15);

  // ---------------- back left: bookshelves (the key is on a shelf)
  const bs = new THREE.Group(); bs.position.set(-2.25, F, Z - 0.22); bs.rotation.y = Math.PI; g.add(bs);
  const shelfWood = std('#24130a', 0.6);
  box(1.8, 2.7, 0.04, shelfWood, 0, 1.35, -0.2, bs); // back panel against the wall
  for (const sx of [-0.9, 0.9]) box(0.05, 2.7, 0.42, shelfWood, sx, 1.35, 0, bs);
  const bookT = tex(1024, 256, A.drawBooks);
  for (let i = 0; i < 6; i++) { box(1.78, 0.03, 0.42, shelfWood, 0, 0.05 + i * 0.5, 0, bs); if (i < 5) plane(1.74, 0.42, std(0xffffff, 0.75, 0, { map: bookT }), 0, 0.28 + i * 0.5, 0.1, 0, bs); }
  hitbox('books', 1.8, 2.6, 0.3, -2.25, F + 1.35, Z - 0.3);

  // ---------------- left: writing desk with the diary, seascape, mirror
  const dk = new THREE.Group(); dk.position.set(-X + 0.42, F, 0.2); dk.rotation.y = Math.PI / 2; g.add(dk);
  const deskWood = std('#2a160a', 0.45);
  box(1.3, 0.05, 0.65, deskWood, 0, 0.76, 0, dk);
  for (const sx of [-0.6, 0.6]) box(0.08, 0.74, 0.6, deskWood, sx, 0.37, 0, dk);
  box(1.3, 0.45, 0.2, deskWood, 0, 1.0, -0.25, dk);
  const diary = box(0.24, 0.05, 0.32, std('#4a1410', 0.6), 0.1, 0.81, 0.08, dk); diary.rotation.y = 0.2;
  add(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 16), std('#5a4a2a', 0.3, 0.8), -0.45, 0.93, -0.05, dk);
  add(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: '#e8e0c8', transparent: true, opacity: 0.6, roughness: 0.1 }), -0.45, 1.13, -0.05, dk);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 12), std('#101010', 0.2), 0.45, 0.8, 0.05, dk);
  dk.updateMatrixWorld();
  const dpos = new THREE.Vector3(0.1, 0.9, 0.05).applyMatrix4(dk.matrixWorld);
  hitbox('diary', 0.5, 0.5, 0.6, dpos.x, dpos.y, dpos.z);
  box(0.06, 0.72, 0.98, gilt, -X + 0.03, F + 1.95, 0.2);
  plane(0.62, 0.88, texMat(600, 860, A.drawSea, 0.7), -X + 0.065, F + 1.95, 0.2, Math.PI / 2).rotation.z = Math.PI / 2;
  box(0.06, 1.7, 0.85, gilt, -X + 0.03, F + 1.55, 2.25);
  const mirror = plane(0.74, 1.58, std('#2a3038', 0.08, 0.95), -X + 0.065, F + 1.55, 2.25, Math.PI / 2);
  const ghostFaceT = tex(256, 256, (x, w, h) => { const gg = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gg.addColorStop(0, 'rgba(220,240,255,0.9)'); gg.addColorStop(1, 'rgba(160,200,255,0)'); x.fillStyle = gg; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(10,20,40,0.9)'; x.beginPath(); x.ellipse(w * 0.4, h * 0.45, 14, 8, 0, 0, 7); x.ellipse(w * 0.6, h * 0.45, 14, 8, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(w / 2, h * 0.66, 10, 16, 0, 0, 7); x.fill(); });
  const mirrorGhost = plane(0.5, 0.5, new THREE.MeshBasicMaterial({ map: ghostFaceT, transparent: true, opacity: 0, color: new THREE.Color(2, 2.2, 2.6), depthWrite: false }), -X + 0.075, F + 1.75, 2.25, Math.PI / 2);
  void mirror;
  hitbox('mirror', 0.15, 1.6, 0.85, -X + 0.1, F + 1.55, 2.25);

  // crystal ball on a plinth (hints)
  const cb = new THREE.Group(); cb.position.set(-X + 0.65, F, -1.75); g.add(cb);
  add(new THREE.CylinderGeometry(0.16, 0.22, 1.05, 20), std('#1e1008', 0.5), 0, 0.525, 0, cb);
  add(new THREE.CylinderGeometry(0.12, 0.16, 0.08, 20), gilt, 0, 1.09, 0, cb);
  const ballMat = new THREE.MeshStandardMaterial({ color: '#4a3a8a', roughness: 0.05, metalness: 0.1, emissive: new THREE.Color('#3a2a8a'), emissiveIntensity: 0.6, transparent: true, opacity: 0.85 });
  const ball = add(new THREE.SphereGeometry(0.15, 32, 24), ballMat, 0, 1.27, 0, cb); ball.castShadow = false;
  const ballLight = new THREE.PointLight(0x6a5aff, 0.25, 0, 2); ballLight.position.set(-X + 0.65, F + 1.3, -1.75); g.add(ballLight);
  hitbox('crystal', 0.45, 0.5, 0.45, -X + 0.65, F + 1.25, -1.75);

  // ---------------- centre: armchairs, side table, chandelier
  function chair(cx, cz, ry) {
    const c = new THREE.Group(); c.position.set(cx, F, cz); c.rotation.y = ry; g.add(c);
    const v = std('#3a1a14', 0.95), w = std('#1a0d06', 0.5);
    box(0.8, 0.42, 0.8, v, 0, 0.32, 0, c); box(0.8, 0.75, 0.18, v, 0, 0.75, 0.32, c);
    for (const sx of [-0.36, 0.36]) box(0.14, 0.3, 0.8, v, sx, 0.62, 0, c);
    for (const [lx, lz] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) box(0.06, 0.12, 0.06, w, lx, 0.06, lz, c);
  }
  chair(-1.3, -1.0, -0.6); chair(1.3, -1.0, 0.6);
  add(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 32), std('#1e1008', 0.4), 0, F + 0.62, -1.5);
  add(new THREE.CylinderGeometry(0.04, 0.06, 0.6, 12), std('#1e1008', 0.4), 0, F + 0.31, -1.5);
  candlestick(0, F + 0.635, -1.5);
  const ch = new THREE.Group(); ch.position.set(0, C - 0.55, 0); g.add(ch);
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.55, 6), gilt, 0, 0.27, 0, ch);
  add(new THREE.TorusGeometry(0.45, 0.015, 8, 48), gilt, 0, 0, 0, ch).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; candlestick(Math.cos(a) * 0.45, -0.02, Math.sin(a) * 0.45, ch); }
  for (const [lx, lz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.4], [1.6, 1.4]]) { const L = new THREE.PointLight(0xffb060, 0, 0, 2); L.position.set(lx, C - 0.9, lz); g.add(L); warm.push(L); }
  // cobwebs in the top corners
  const webT = tex(256, 256, (x, w, h) => { x.strokeStyle = 'rgba(200,200,190,0.35)'; x.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI / 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * w, Math.sin(a) * h); x.stroke(); } for (let r = 30; r < w; r += 28) { x.beginPath(); for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; const rr2 = r * (0.9 + 0.1 * Math.sin(i * 3)); i ? x.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2) : x.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } x.stroke(); } });
  const webMat = new THREE.MeshBasicMaterial({ map: webT, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(0.6, 0.6, 0.6) });
  for (const [cx, cz, ry] of [[-X, -Z, Math.PI / 4], [X, -Z, -Math.PI / 4], [X, Z, -3 * Math.PI / 4], [-X, Z, 3 * Math.PI / 4]]) { const wb = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), webMat); wb.position.set(cx * 0.93, C - 0.25, cz * 0.93); wb.rotation.y = ry; wb.rotation.z = Math.PI; g.add(wb); }

  // ---------------- glints: things that sparkle in the torchlight (one is the piano key)
  const sparkT = tex(128, 128, (x, w, h) => { const gg = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gg.addColorStop(0, 'rgba(255,255,240,1)'); gg.addColorStop(0.15, 'rgba(255,240,200,0.6)'); gg.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = gg; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,250,230,0.9)'; x.lineWidth = 3; x.beginPath(); x.moveTo(w / 2, 4); x.lineTo(w / 2, h - 4); x.moveTo(4, h / 2); x.lineTo(w - 4, h / 2); x.stroke(); });
  const GL = [
    ['key', -2.0, F + 1.56, Z - 0.35, 'A small brass key! It must open the piano.'],
    ['thimble', -0.62, F + 1.31, -Z + 0.25, 'Just a silver thimble.'],
    ['button', X - 0.25, F + 0.75, -0.35, 'A brass button from a coat.'],
    ['coin', -2.65, F + 1.07, Z - 0.35, 'An old penny, 1887. Not what you are looking for.'],
    ['spoon', -X + 0.5, F + 0.82, 0.55, 'A silver teaspoon.'],
    ['ring', 2.2, F + 1.36, -2.05, "A woman's ring, engraved \"E.B.\""],
  ];
  const glints = GL.map(([id, x0, y0, z0, text]) => {
    const big = id === 'key', m = new THREE.Mesh(new THREE.PlaneGeometry(big ? 0.22 : 0.16, big ? 0.22 : 0.16), new THREE.MeshBasicMaterial({ map: sparkT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(2, 1.9, 1.6) }));
    m.position.set(x0, y0, z0); m.lookAt(0, 0, 0); g.add(m);
    if (id === 'key') { const k = box(0.08, 0.012, 0.025, std('#b8902a', 0.3, 0.9), x0, y0 - 0.01, z0); k.rotation.y = 0.4; }
    else box(0.03, 0.01, 0.03, std('#c0c0c0', 0.3, 0.9), x0, y0 - 0.01, z0);
    hitbox('glint:' + id, big ? 0.36 : 0.25, big ? 0.36 : 0.25, 0.25, x0, y0, z0);
    return { id, pos: new THREE.Vector3(x0, y0, z0), m, text, found: false };
  });

  // ---------------- dynamic state
  let mood = 'play', flashT = -1, nightClock = 0, scare = 0;
  const flashes = [];
  return {
    hit, glints,
    candles,
    setMood(m) { mood = m; },
    setClock(mins) { redraw(clockT, (x, w, h) => A.drawClockFace(x, w, h, mins)); },
    lightning() { flashT = 0; flashes.length = 0; flashes.push([0, 0.08, 3.5], [0.18, 0.1, 2.0], [0.35, 0.25, 4.5]); },
    mirrorScare() { scare = 1; },
    update(dt, t, torchDir) {
      // fire and crystal ball flicker
      fire.intensity = (mood === 'won' ? 2.6 : mood === 'lost' ? 0.05 : 0.9) * (0.8 + 0.2 * Math.sin(t * 9) * Math.sin(t * 13.7));
      ballMat.emissiveIntensity = mood === 'lost' ? 0.05 : 0.45 + 0.25 * Math.sin(t * 1.7);
      pend.rotation.z = Math.sin(t * Math.PI) * 0.18;
      // win: candles and chandelier
      const on = mood === 'won';
      candles.forEach((c) => { c.visible = on; if (on) c.scale.y = 1.8 + 0.4 * Math.sin(t * 20 + c.id); });
      warm.forEach((L) => { L.intensity += ((on ? 3.2 : 0) - L.intensity) * Math.min(1, dt * 1.5); });
      hemi.intensity += ((on ? 0.3 : mood === 'lost' ? 0.01 : 0.1) - hemi.intensity) * Math.min(1, dt);
      // lightning
      if (flashT >= 0) {
        flashT += dt; let v = 0;
        for (const [s, d, k] of flashes) if (flashT >= s && flashT < s + d) v = Math.max(v, k * (1 - (flashT - s) / d));
        lightning.intensity = v; if (flashT > 1) flashT = -1;
      }
      // rain on the window
      nightClock += dt;
      if (nightClock > 0.1 && mood !== 'won') { nightClock = 0; redraw(nightT, (x, w, h) => A.drawNight(x, w, h, t)); }
      // eyes and glints follow the torch
      if (torchDir) {
        for (const e of eyes) {
          const target = torchDir.clone().multiplyScalar(3), d = target.sub(e.base);
          e.pupil.position.set(e.base.x, e.base.y + THREE.MathUtils.clamp(d.y * 0.004, -0.004, 0.004), e.base.z + THREE.MathUtils.clamp(d.z * 0.004, -0.007, 0.007));
        }
        for (const gl of glints) {
          const a = torchDir.angleTo(gl.pos.clone().normalize());
          const target = gl.found ? 0 : THREE.MathUtils.smoothstep(0.22, 0.04, a) * (0.6 + 0.4 * Math.sin(t * 7 + gl.pos.x * 5));
          gl.m.material.opacity += (target - gl.m.material.opacity) * Math.min(1, dt * 10);
          gl.m.scale.setScalar(0.6 + target);
        }
      }
      if (scare > 0) { scare = Math.max(0, scare - dt * 0.8); mirrorGhost.material.opacity = Math.min(1, scare * 2) * 0.9; }
    },
  };
}
void fitT;
