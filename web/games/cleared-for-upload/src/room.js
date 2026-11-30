// Cleared for Upload, the software quality office (reused from The Audit): a 7.2 m x 6.4 m room with the viewer standing in the middle.
// Eye is at the origin; the floor is at y = -1.6. Angles run clockwise from the front.
//   0 deg  (front): exit door with the lock-up sign, values poster, card register clipboard
//  45 deg  (front right): audit station (laptop) on a cupboard
//  90 deg  (right): Raj's desk (payroll PC, desk phone), fraud triangle poster
// 180 deg  (behind): expenses dashboard screen, shredder, printer, window
// 270 deg  (left): Claire's desk (accounts payable PC, in-tray), notice board, wall clock
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { canvasTex, redraw, noiseFill, rng, hdr, fitT, T } from './util.js';
import * as A from './art.js';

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
  const texMat = (w, h, draw, emissive = 0.1) => {
    const t = canvasTex(w, h, draw);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: emissive });
  };
  const screenMat = (t, k = 0.88) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) });
  const white = std('#f2f2ee', 0.6), dark = std('#1e2024', 0.5), legMat = std('#3a3e44', 0.4, 0.7);

  // ---------------- shell
  const plaster = canvasTex(512, 512, (x, w, h) => noiseFill(x, w, h, '#ddd6c8', 10, 1));
  plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping; plaster.repeat.set(3, 2);
  const accent = canvasTex(512, 512, (x, w, h) => noiseFill(x, w, h, '#5a2a30', 10, 2));
  accent.wrapS = accent.wrapT = THREE.RepeatWrapping; accent.repeat.set(3, 2);
  const wallMat = std(0xffffff, 0.92, 0, { map: plaster }), accentMat = std(0xffffff, 0.9, 0, { map: accent });
  const H = C - F;
  const wall = (w, h, mat, x, y, z, ry) => { const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z); m.rotation.y = ry; return m; };
  wall(2 * Z, H, wallMat, -X, F + H / 2, 0, Math.PI / 2);
  wall(2 * Z, H, wallMat, X, F + H / 2, 0, -Math.PI / 2);
  wall(2 * X, H, wallMat, 0, F + H / 2, Z, Math.PI);
  const DW = 0.55, DH = 2.15;
  wall(X - DW, H, accentMat, -(X + DW) / 2, F + H / 2, -Z, 0);
  wall(X - DW, H, accentMat, (X + DW) / 2, F + H / 2, -Z, 0);
  wall(2 * DW, H - DH, accentMat, 0, F + DH + (H - DH) / 2, -Z, 0);
  box(0.6, 2.2, 0.02, std('#0d0f12', 0.9), 0, F + 1.1, -Z - 0.06); // dark corridor behind the door glass

  const carpet = canvasTex(1024, 1024, A.drawCarpet);
  carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.repeat.set(X, Z);
  const floor = add(new THREE.PlaneGeometry(2 * X, 2 * Z), std(new THREE.Color(1.2, 1.15, 1.1), 1, 0, { map: carpet }), 0, F, 0);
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
    const p = add(new THREE.PlaneGeometry(0.6, 0.6), panelMat, lx, C - 0.004, lz); p.rotation.x = Math.PI / 2;
    box(0.64, 0.02, 0.64, std('#dcdad4', 0.6), lx, C - 0.012, lz);
    const L = new THREE.PointLight(0xfff1df, 3.2, 0, 2); L.position.set(lx, C - 0.75, lz); g.add(L); lights.push(L);
  }
  const lamp = new THREE.PointLight(0xffd9a0, 1.6, 0, 2); lamp.position.set(2.45, F + 1.65, -2.2); g.add(lamp); // audit station desk lamp

  // ---------------- front: door, lock-up sign, posters, card register
  const frameMat = std('#5a6068', 0.5, 0.6);
  box(0.08, DH, 0.1, frameMat, -0.51, F + DH / 2, -Z + 0.03);
  box(0.08, DH, 0.1, frameMat, 0.51, F + DH / 2, -Z + 0.03);
  box(1.1, 0.08, 0.1, frameMat, 0, F + DH - 0.04, -Z + 0.03);
  const doorMat = std('#6b4a32', 0.55, 0.05);
  box(0.94, 2.07, 0.05, doorMat, 0, F + 1.035, -Z);
  add(new THREE.PlaneGeometry(0.2, 0.75), new THREE.MeshStandardMaterial({ color: '#203040', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.75 }), 0.22, F + 1.45, -Z + 0.027);
  add(new THREE.PlaneGeometry(0.4, 0.24), texMat(500, 300, A.drawDoorSign), -0.12, F + 1.55, -Z + 0.027);
  box(0.06, 0.06, 0.04, std('#c9ced4', 0.25, 0.9), 0.37, F + 1.02, -Z + 0.05);
  box(0.14, 0.025, 0.025, std('#c9ced4', 0.25, 0.9), 0.31, F + 1.02, -Z + 0.08);
  const signT = canvasTex(1024, 220, (x, w, h) => A.drawSign(x, w, h, 'UPLOAD IN 30:00', '#ffb020'));
  box(1.1, 0.26, 0.07, std('#151515', 0.5, 0.3), 0, F + 2.42, -Z + 0.04);
  add(new THREE.PlaneGeometry(1.04, 0.21), new THREE.MeshBasicMaterial({ map: signT, color: new THREE.Color(1.5, 1.5, 1.5) }), 0, F + 2.42, -Z + 0.076);
  // exit sign
  add(new THREE.PlaneGeometry(0.34, 0.12), new THREE.MeshBasicMaterial({ map: canvasTex(340, 120, (x, w, h) => { x.fillStyle = '#0a8a3a'; x.fillRect(0, 0, w, h); fitT(x, 'FIRE EXIT', w / 2, h / 2 + 2, w * 0.86, 56, '#fff', 800, 'center'); }), color: new THREE.Color(1.3, 1.3, 1.3) }), 0.85, F + 2.25, -Z + 0.01);
  // fire extinguisher, values poster, light switch
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.52, 24), std('#c41e1e', 0.35, 0.2), -1.0, F + 0.45, -Z + 0.12);
  add(new THREE.CylinderGeometry(0.03, 0.05, 0.08, 16), std('#151515', 0.5), -1.0, F + 0.75, -Z + 0.12);
  add(new THREE.PlaneGeometry(0.62, 0.88), texMat(600, 850, A.drawPosterValues), -1.85, F + 1.55, -Z + 0.006);
  box(0.08, 0.08, 0.012, white, 0.8, F + 1.2, -Z + 0.006);
  // clipboard with the corporate card register, hanging on a hook near the corner
  box(0.3, 0.42, 0.012, std('#6e5236', 0.5), -2.85, F + 1.45, -Z + 0.012);
  box(0.12, 0.04, 0.025, std('#c9ced4', 0.25, 0.9), -2.85, F + 1.65, -Z + 0.025);
  add(new THREE.PlaneGeometry(0.26, 0.34), texMat(500, 660, A.drawRegister, 0.15), -2.85, F + 1.43, -Z + 0.02);
  hitbox('register', 0.36, 0.5, 0.1, -2.85, F + 1.45, -Z + 0.05);

  // ---------------- front right: audit station (cupboard, laptop, evidence box)
  const st = new THREE.Group(); st.position.set(2.75, F, -2.45); st.rotation.y = -Math.PI / 4; g.add(st);
  box(1.0, 1.05, 0.55, std('#d7d2c8', 0.6), 0, 0.525, 0, st);
  box(0.004, 0.95, 0.01, std('#9a958c', 0.6), 0, 0.5, 0.276, st);
  for (const sx of [-0.06, 0.06]) box(0.02, 0.12, 0.02, std('#c9ced4', 0.25, 0.9), sx, 0.75, 0.29, st);
  box(0.36, 0.015, 0.25, std('#2a2d31', 0.4, 0.5), -0.08, 1.06, 0.06, st); // laptop base
  const lid = new THREE.Group(); lid.position.set(-0.08, 1.067, -0.065); lid.rotation.x = -0.25; st.add(lid);
  box(0.36, 0.24, 0.012, std('#2a2d31', 0.4, 0.5), 0, 0.12, 0, lid);
  const laptopT = canvasTex(800, 500);
  add(new THREE.PlaneGeometry(0.33, 0.206), screenMat(laptopT), 0, 0.12, 0.007, lid);
  box(0.36, 0.26, 0.3, std('#c9a46b', 0.8), 0.32, 1.18, 0.0, st); // archive box
  add(new THREE.PlaneGeometry(0.28, 0.1), texMat(280, 100, (x, w, h) => { x.fillStyle = '#f6f2e8'; x.fillRect(0, 0, w, h); fitT(x, 'RELEASE LAPTOP', w / 2, h / 2 + 2, w * 0.9, 34, '#7a1f2b', 800, 'center'); }), 0.32, 1.2, 0.151, st);
  const lampHead = add(new THREE.ConeGeometry(0.07, 0.1, 20, 1, true), std('#1e2024', 0.4, 0.5, { side: THREE.DoubleSide }), -0.4, 1.4, 0.05, st);
  lampHead.rotation.z = 0.5;
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.35, 8), legMat, -0.42, 1.22, 0.05, st);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20), legMat, -0.42, 1.06, 0.05, st);
  add(new THREE.SphereGeometry(0.025, 12, 8), new THREE.MeshBasicMaterial({ color: hdr('#ffe2b0', 3) }), -0.39, 1.37, 0.05, st);
  st.updateMatrixWorld();
  const lp = new THREE.Vector3(-0.08, 1.17, 0).applyMatrix4(st.matrixWorld);
  hitbox('laptop', 0.6, 0.5, 0.6, lp.x, lp.y, lp.z, -Math.PI / 4);

  // ---------------- desks
  const wood = canvasTex(1024, 512, A.drawWood);
  const deskMat = std(0xffffff, 0.55, 0, { map: wood });
  const kbT = canvasTex(512, 160, A.drawKeyboard);
  function desk(side) { // +1 right wall (Raj), -1 left wall (Claire)
    const dx = side * (X - 0.42), grp = new THREE.Group(); g.add(grp);
    box(0.8, 0.035, 1.7, deskMat, dx, TOP - 0.0175, 0, grp);
    for (const lz of [-0.8, 0.8]) box(0.7, 0.03, 0.05, legMat, dx, F + 0.03, lz, grp), box(0.05, 0.72, 0.05, legMat, dx, F + 0.36, lz, grp);
    box(0.5, 0.6, 0.42, std('#4a4f57', 0.5, 0.4), dx + side * 0.1, F + 0.32, 0.5, grp);
    box(0.02, 0.55, 1.55, std('#4a4f57', 0.6, 0.3), dx + side * 0.38, F + 0.42, 0, grp);
    const mx = side * (X - 0.3), my = TOP + 0.36;
    box(0.22, 0.015, 0.2, legMat, mx, TOP + 0.008, 0, grp);
    box(0.03, 0.3, 0.05, legMat, mx + side * 0.04, TOP + 0.16, 0, grp);
    box(0.04, 0.41, 0.66, std('#111214', 0.4, 0.2), mx, my, 0, grp);
    const t = canvasTex(800, 500);
    const scr = add(new THREE.PlaneGeometry(0.62, 0.3875), screenMat(t), mx - side * 0.0205, my, 0, grp);
    scr.rotation.y = -side * Math.PI / 2;
    box(0.15, 0.02, 0.44, std(0xffffff, 0.6, 0, { map: kbT }), side * (X - 0.72), TOP + 0.01, 0, grp);
    box(0.1, 0.02, 0.06, std('#1b1d21', 0.4), side * (X - 0.72), TOP + 0.01, side > 0 ? -0.34 : 0.34, grp);
    return { t, my };
  }
  const deskR = desk(1), deskL = desk(-1);
  const screens = { payroll: deskR.t, ap: deskL.t, laptop: laptopT };
  hitbox('payrollPC', 0.3, 0.6, 0.85, X - 0.3, deskR.my, 0);
  hitbox('apPC', 0.3, 0.6, 0.85, -X + 0.3, deskL.my, 0);
  // name plates
  for (const [side, name] of [[1, 'Raj Mehta · Requirements'], [-1, 'Claire Dunn · Configuration']]) {
    const np = add(new THREE.PlaneGeometry(0.3, 0.07), texMat(600, 140, (x, w, h) => { x.fillStyle = '#20252b'; x.fillRect(0, 0, w, h); fitT(x, name, w / 2, h / 2 + 2, w * 0.9, 56, '#f2f2ee', 600, 'center'); }, 0.25), side * (X - 0.78), TOP + 0.04, side * -0.62);
    np.rotation.y = -side * Math.PI / 2; np.rotation.x = 0; np.rotateX(-0.5);
  }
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

  // Raj's desk: phone, photo, mug, papers
  const phoneG = new THREE.Group(); phoneG.position.set(X - 0.62, TOP, 0.62); phoneG.rotation.y = -Math.PI / 2 - 0.3; g.add(phoneG);
  box(0.2, 0.06, 0.22, std('#1e2024', 0.5), 0, 0.03, 0, phoneG).rotation.x = 0.15;
  box(0.05, 0.05, 0.22, std('#1e2024', 0.5), -0.07, 0.08, 0, phoneG);
  const phoneLed = box(0.06, 0.003, 0.05, new THREE.MeshBasicMaterial({ color: hdr('#ff5050', 2) }), 0.04, 0.066, -0.05, phoneG);
  hitbox('phone', 0.35, 0.3, 0.35, X - 0.62, TOP + 0.08, 0.62);
  const photo = new THREE.Group(); photo.position.set(X - 0.55, TOP, -0.55); photo.rotation.y = -Math.PI / 2 - 0.25; g.add(photo);
  box(0.24, 0.18, 0.02, std('#2b1d12', 0.5), 0, 0.1, 0, photo).rotation.x = -0.15;
  add(new THREE.PlaneGeometry(0.2, 0.14), texMat(400, 280, A.drawPhotoFrame, 0.1), 0, 0.102, 0.012, photo).rotation.x = -0.15;
  add(new THREE.CylinderGeometry(0.042, 0.038, 0.1, 24), std('#e8e4dc', 0.3), X - 0.62, TOP + 0.05, -0.2);
  const paperMat = std('#f6f6f2', 0.9);
  for (const [px, pz, r] of [[X - 0.55, 0.3, 0.2], [X - 0.5, 0.35, -0.1], [-X + 0.5, -0.45, 0.3], [-X + 0.6, -0.5, -0.2]]) box(0.21, 0.004, 0.297, paperMat, px, TOP + 0.003, pz).rotation.y = r;
  // fraud triangle poster above Raj's desk
  add(new THREE.PlaneGeometry(0.6, 0.85), texMat(600, 850, A.drawPosterTriangle, 0.12), X - 0.006, F + 1.85, 0).rotation.y = -Math.PI / 2;
  hitbox('triangle', 0.1, 0.9, 0.65, X - 0.05, F + 1.85, 0);

  // Claire's desk: sticky note, in-tray, mug, employee of the month
  const sticky = add(new THREE.PlaneGeometry(0.09, 0.09), texMat(256, 256, A.drawSticky, 0.15), -X + 0.3 + 0.022, deskL.my - 0.15, 0.25);
  sticky.rotation.y = Math.PI / 2; sticky.rotation.z = 0.06;
  const tray = new THREE.Group(); tray.position.set(-X + 0.55, TOP, 0.6); tray.rotation.y = Math.PI / 2 + 0.15; g.add(tray);
  const trayMat = std('#2a2d31', 0.5, 0.3);
  for (const ty of [0.0, 0.09]) {
    box(0.27, 0.008, 0.34, trayMat, 0, ty + 0.004, 0, tray);
    box(0.27, 0.06, 0.008, trayMat, 0, ty + 0.03, 0.17, tray); box(0.008, 0.06, 0.34, trayMat, -0.135, ty + 0.03, 0, tray); box(0.008, 0.06, 0.34, trayMat, 0.135, ty + 0.03, 0, tray);
    for (let k = 0; k < 6; k++) box(0.21, 0.004, 0.297, std(k % 3 === 2 ? '#fff4c2' : '#f8f8f4', 0.9), (k % 2 - 0.5) * 0.01, ty + 0.012 + k * 0.006, 0, tray).rotation.y = (k % 3 - 1) * 0.05;
  }
  for (const sx of [-0.12, 0.12]) box(0.01, 0.09, 0.01, trayMat, sx, 0.05, -0.15, tray);
  hitbox('tray', 0.4, 0.3, 0.42, -X + 0.55, TOP + 0.1, 0.6);
  add(new THREE.CylinderGeometry(0.042, 0.038, 0.1, 24), std('#7a1f2b', 0.3), -X + 0.62, TOP + 0.05, -0.3);
  const eom = add(new THREE.PlaneGeometry(0.5, 0.36), texMat(1000, 720, (x, w, h) => {
    x.fillStyle = '#fbf7ec'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#c9a85c'; x.lineWidth = 18; x.strokeRect(20, 20, w - 40, h - 40);
    fitT(x, 'EMPLOYEE OF THE MONTH', w / 2, 130, w * 0.8, 64, '#7a1f2b', 800, 'center');
    fitT(x, 'Dan Fletcher', w / 2, 330, w * 0.8, 120, '#1b1b1b', 400, 'center', "'Segoe Script', 'Brush Script MT', cursive");
    fitT(x, 'Software Developer · October 2026', w / 2, 470, w * 0.8, 44, '#444', 400, 'center');
    fitT(x, '"Fastest coder in the building!"', w / 2, 580, w * 0.8, 40, '#7a1f2b', 400, 'center');
  }, 0.12), -X + 0.018, F + 1.62, -0.75);
  eom.rotation.y = Math.PI / 2;
  box(0.02, 0.4, 0.54, std('#c9a85c', 0.35, 0.7), -X + 0.005, F + 1.62, -0.75);

  // left wall: notice board above a filing cabinet, wall clock, TV
  const docCanvases = A.DOCS.map((d) => { const c = document.createElement('canvas'); c.width = 400; c.height = 520; d.draw(c.getContext('2d'), 400, 520); return c; });
  const noticeT = canvasTex(2000, 1100, (x, w, h) => A.drawNotice(x, w, h, docCanvases));
  const nb = add(new THREE.PlaneGeometry(1.5, 0.82), new THREE.MeshStandardMaterial({ map: noticeT, roughness: 0.9, emissive: 0xffffff, emissiveMap: noticeT, emissiveIntensity: 0.12 }), -X + 0.032, F + 1.8, -2.15);
  nb.rotation.y = Math.PI / 2;
  box(0.03, 0.88, 1.56, std('#6b4a2a', 0.7), -X + 0.012, F + 1.8, -2.15);
  hitbox('notice', 0.12, 0.9, 1.6, -X + 0.06, F + 1.8, -2.15);
  const cab = new THREE.Group(); cab.position.set(-X + 0.32, F, -2.15); g.add(cab);
  box(0.6, 1.32, 0.5, std('#8c9298', 0.45, 0.6), 0, 0.66, 0, cab);
  for (let i = 0; i < 4; i++) { box(0.01, 0.3, 0.46, std('#7a8086', 0.4, 0.6), 0.301, 0.17 + i * 0.32, 0, cab); box(0.02, 0.02, 0.12, std('#d0d4d8', 0.3, 0.9), 0.315, 0.26 + i * 0.32, 0, cab); }
  const clockT = canvasTex(256, 256, (x, w, h) => A.drawClock(x, w, h, new Date()));
  const clock = add(new THREE.CircleGeometry(0.17, 48), new THREE.MeshStandardMaterial({ map: clockT, roughness: 0.4 }), -X + 0.03, F + 2.15, 1.3);
  clock.rotation.y = Math.PI / 2;
  hitbox('clock', 0.15, 0.4, 0.4, -X + 0.05, F + 2.15, 1.3);
  const tvT = canvasTex(640, 360, (x, w, h) => A.drawTV(x, w, h, 0));
  box(0.06, 0.58, 1.0, dark, -X + 0.04, F + 1.62, 2.25);
  add(new THREE.PlaneGeometry(0.96, 0.54), new THREE.MeshBasicMaterial({ map: tvT, color: new THREE.Color(0.9, 0.9, 0.9) }), -X + 0.071, F + 1.62, 2.25).rotation.y = Math.PI / 2;

  // ---------------- behind: expenses dashboard screen, shredder, printer, window
  box(2.1, 1.2, 0.06, dark, -1.3, F + 1.6, Z - 0.03);
  const dashT = canvasTex(1600, 900);
  add(new THREE.PlaneGeometry(2.0, 1.125), new THREE.MeshBasicMaterial({ map: dashT, color: new THREE.Color(0.9, 0.9, 0.9) }), -1.3, F + 1.6, Z - 0.061).rotation.y = Math.PI;
  box(0.3, 0.02, 0.12, dark, -1.3, F + 0.98, Z - 0.06);
  hitbox('dashboard', 2.1, 1.2, 0.15, -1.3, F + 1.6, Z - 0.08);
  screens.dash = dashT;

  const sh = new THREE.Group(); sh.position.set(-0.45, F, Z - 0.3); sh.rotation.y = Math.PI; g.add(sh);
  box(0.42, 0.62, 0.32, std('#3a3e44', 0.5, 0.3), 0, 0.31, 0, sh);
  box(0.44, 0.1, 0.34, std('#1e2024', 0.4, 0.4), 0, 0.67, 0, sh);
  box(0.3, 0.008, 0.02, std('#0a0a0a', 0.5), 0, 0.721, 0, sh);
  box(0.06, 0.012, 0.03, new THREE.MeshBasicMaterial({ color: hdr('#40ff70', 1.6) }), 0.15, 0.721, 0.08, sh);
  const stripMat = std('#f4f4ef', 0.9), R = rng(5);
  for (let i = 0; i < 12; i++) { const s = box(0.012, 0.12 + R() * 0.12, 0.002, stripMat, -0.12 + i * 0.022, 0.74 + R() * 0.03, (R() - 0.5) * 0.02, sh); s.rotation.z = (R() - 0.5) * 0.5; s.rotation.x = (R() - 0.5) * 0.3; }
  add(new THREE.PlaneGeometry(0.34, 0.1), texMat(340, 100, (x, w, h) => { x.fillStyle = '#f2d230'; x.fillRect(0, 0, w, h); fitT(x, 'CONFIDENTIAL WASTE', w / 2, h / 2 + 2, w * 0.9, 34, '#111', 800, 'center'); }), 0, 0.42, -0.161, sh).rotation.y = Math.PI;
  hitbox('shredder', 0.55, 0.85, 0.45, -0.45, F + 0.5, Z - 0.3);

  const pc = new THREE.Group(); pc.position.set(0.25, F, Z - 0.32); g.add(pc);
  box(0.62, 0.72, 0.5, std('#d9d6cf', 0.6), 0, 0.36, 0, pc);
  box(0.52, 0.3, 0.42, std('#e9e8e4', 0.5), 0, 0.87, 0, pc);
  box(0.36, 0.02, 0.2, dark, 0, 1.03, 0.0, pc);
  box(0.12, 0.04, 0.005, new THREE.MeshBasicMaterial({ color: hdr('#3ad1ff', 1.2) }), 0.16, 0.95, -0.213, pc);
  const printT = canvasTex(1000, 920, A.drawAccess);
  const sheet = add(new THREE.PlaneGeometry(0.297, 0.273), new THREE.MeshStandardMaterial({ map: printT, roughness: 0.9, emissive: 0xffffff, emissiveMap: printT, emissiveIntensity: 0.1 }), 0, 1.045, -0.12, pc);
  sheet.rotation.x = -Math.PI / 2 + 0.25; sheet.rotation.z = Math.PI;
  hitbox('printer', 0.7, 0.6, 0.6, 0.25, F + 0.95, Z - 0.32);

  const cityT = canvasTex(1024, 768, A.drawCity);
  add(new THREE.PlaneGeometry(1.7, 1.3), new THREE.MeshBasicMaterial({ map: cityT, color: new THREE.Color(1.05, 1.05, 1.05) }), 1.75, F + 1.6, Z - 0.005).rotation.y = Math.PI;
  const wf = std('#e9e9e6', 0.5);
  for (const [w, h, x0, y0] of [[1.82, 0.06, 1.75, F + 2.28], [1.82, 0.06, 1.75, F + 0.92], [0.06, 1.42, 0.87, F + 1.6], [0.06, 1.42, 2.63, F + 1.6], [0.04, 1.3, 1.75, F + 1.6]]) box(w, h, 0.08, wf, x0, y0, Z - 0.04);
  box(1.9, 0.04, 0.2, wf, 1.75, F + 0.89, Z - 0.09);
  const slat = new THREE.InstancedMesh(new THREE.BoxGeometry(1.72, 0.045, 0.004), std('#eceae4', 0.6), 26);
  const d = new THREE.Object3D();
  for (let i = 0; i < 26; i++) { d.position.set(1.75, F + 2.26 - i * 0.05, Z - 0.1); d.rotation.set(1.05, 0, 0); d.updateMatrix(); slat.setMatrixAt(i, d.matrix); }
  g.add(slat);
  const rad = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#efefec'; x.fillRect(0, 0, w, h); for (let i = 6; i < w; i += 14) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(i, 0, 3, h); } });
  box(1.4, 0.55, 0.1, std(0xffffff, 0.5, 0, { map: rad }), 1.75, F + 0.42, Z - 0.08);

  function plant(px, pz, s = 1) {
    const p = new THREE.Group(); p.position.set(px, F, pz); p.scale.setScalar(s); g.add(p);
    add(new THREE.CylinderGeometry(0.2, 0.15, 0.42, 24), std('#e7e3da', 0.5), 0, 0.21, 0, p);
    const leaf = std('#2f6b35', 0.7), Rp = rng(px * 10 | 0);
    for (let i = 0; i < 22; i++) { const l = add(new THREE.SphereGeometry(0.12, 8, 6), leaf, (Rp() - 0.5) * 0.35, 0.55 + Rp() * 0.75, (Rp() - 0.5) * 0.35, p); l.scale.set(0.45, 1.6, 0.18); l.rotation.set((Rp() - 0.5) * 1.4, Rp() * 3, (Rp() - 0.5) * 1.4); }
  }
  plant(X - 0.38, Z - 0.38); plant(-X + 0.38, Z - 0.38, 0.9); plant(-X + 0.4, -Z + 0.4, 0.8);

  // right wall: bookshelf of binders, water cooler
  const bs = new THREE.Group(); bs.position.set(X - 0.19, F, 1.9); bs.rotation.y = -Math.PI / 2; g.add(bs);
  const shelfMat = std('#6e5236', 0.6);
  box(0.95, 1.9, 0.02, shelfMat, 0, 0.95, -0.17, bs);
  box(0.02, 1.9, 0.36, shelfMat, -0.465, 0.95, 0, bs); box(0.02, 1.9, 0.36, shelfMat, 0.465, 0.95, 0, bs);
  const bindT = canvasTex(1024, 256, A.drawBinders);
  for (let i = 0; i < 5; i++) { box(0.93, 0.025, 0.36, shelfMat, 0, 0.02 + i * 0.44, 0, bs); if (i < 4) add(new THREE.PlaneGeometry(0.9, 0.36), std(0xffffff, 0.7, 0, { map: bindT }), 0, 0.22 + i * 0.44, 0.12, bs); }
  box(0.93, 0.025, 0.36, shelfMat, 0, 1.9, 0, bs);
  const wc = new THREE.Group(); wc.position.set(X - 0.3, F, -1.3); g.add(wc);
  box(0.32, 0.95, 0.32, white, 0, 0.475, 0, wc);
  add(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 24), new THREE.MeshStandardMaterial({ color: '#7fc3ff', roughness: 0.05, transparent: true, opacity: 0.55 }), 0, 1.16, 0, wc);
  box(0.06, 0.04, 0.04, std('#2a6fd1', 0.4), -0.08, 0.8, -0.17, wc); box(0.06, 0.04, 0.04, std('#c3262c', 0.4), 0.08, 0.8, -0.17, wc);

  // sockets, ceiling details
  for (const [sx, sz, ry] of [[-X + 0.006, 0.6, Math.PI / 2], [X - 0.006, -0.6, -Math.PI / 2], [-X + 0.006, -1.5, Math.PI / 2], [-1.6, Z - 0.006, Math.PI]]) box(0.15, 0.085, 0.012, white, sx, F + 0.3, sz).rotation.y = ry;
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 24), white, -0.3, C - 0.015, 0.4);
  const ventT = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#d4d2cc'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a8880'; x.lineWidth = 4; for (let i = 14; i < w; i += 14) { x.beginPath(); x.moveTo(i, 10); x.lineTo(i, h - 10); x.stroke(); } });
  for (const [vx, vz] of [[0, 1.5], [0, -1.5]]) add(new THREE.PlaneGeometry(0.45, 0.45), std(0xffffff, 0.8, 0, { map: ventT }), vx, C - 0.003, vz).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.035, 32), white, 0.6, C - 0.018, -0.3);

  // ---------------- soft contact shadows
  const shT = canvasTex(128, 128, (x, w, h) => { const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  const shMat = new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false });
  const shadow = (sx, sz, w, dd) => { const m = add(new THREE.PlaneGeometry(w, dd), shMat, sx, F + 0.003, sz); m.rotation.x = -Math.PI / 2; };
  shadow(X - 0.42, 0, 1.3, 2.3); shadow(-X + 0.42, 0, 1.3, 2.3);
  shadow(X - 1.25, 0.15, 0.9, 0.9); shadow(-X + 1.25, -0.1, 0.9, 0.9);
  shadow(2.75, -2.45, 1.4, 1.4); shadow(-X + 0.32, -2.15, 1.0, 0.9);
  shadow(X - 0.38, Z - 0.38, 0.7, 0.7); shadow(-X + 0.38, Z - 0.38, 0.7, 0.7); shadow(-X + 0.4, -Z + 0.4, 0.6, 0.6);
  shadow(1.75, Z - 0.1, 1.8, 0.4); shadow(-1.0, -Z + 0.12, 0.35, 0.35);
  shadow(0.25, Z - 0.32, 0.95, 0.8); shadow(-0.45, Z - 0.3, 0.7, 0.6); shadow(X - 0.2, 1.9, 0.6, 1.25); shadow(X - 0.3, -1.3, 0.55, 0.55);

  // ---------------- dynamic state
  let mood = 'play', clockClock = 0, tvClock = 0;
  return {
    hit, screens,
    setMood(m) { mood = m; },
    setSign(text, col) { redraw(signT, (x, w, h) => A.drawSign(x, w, h, text, col)); },
    update(dt, t) {
      const k = mood === 'won' ? 1.15 : mood === 'lost' ? 0.25 : 0.62;
      lights.forEach((L) => { L.intensity += (3.2 * k - L.intensity) * Math.min(1, dt * 2); });
      panelMat.color.copy(hdr('#fff6e8', 0.3 + 1.3 * k));
      phoneLed.visible = mood !== 'play' || Math.sin(t * 4) > 0;
      clockClock += dt; if (clockClock > 1) { clockClock = 0; redraw(clockT, (x, w, h) => A.drawClock(x, w, h, new Date())); }
      tvClock += dt; if (tvClock > 0.1) { tvClock = 0; redraw(tvT, (x, w, h) => A.drawTV(x, w, h, t)); }
    },
  };
}
void T;
