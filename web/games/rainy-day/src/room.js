// Rainy Day: the Pour Decisions café in Fleetwood on a stormy Friday evening. 7.2 m x 6.4 m, the group stands in the middle.
// Eye is at the origin, floor at y = -1.6. Angles run clockwise from the front (0 deg = -z).
//   0 deg  front: the counter (till on the left, owner's laptop on the right), logo, menu boards, timer chalkboard
//  45 / 135 / 225 / 315 deg: one pull-up banner per café (Poulton, St Annes, Cleveleys, Fleetwood): recovery site
//  ~72 deg right: café table with the backup box; ~104 deg: the wall phone
//  180 deg behind: the TV with the weather, bench seating
//  270 deg left: the impact analysis board; ~250 deg: corner table with the staff laptop; wall clock above
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { canvasTex, redraw, rng, hdr, fitT } from './util.js';
import * as A from './art.js';
import * as D from './data.js';

export const F = -1.6, C = 1.2, X = 3.6, Z = 3.2;
const TOP = F + 1.05; // counter height
const TT = F + 0.74; // table height

export function buildRoom(world, renderer) {
  const g = new THREE.Group();
  world.add(g);
  const pmrem = new THREE.PMREMGenerator(renderer);
  world.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  world.environmentIntensity = 0.25;

  const std = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = g) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const cyl = (rt, rb, h, mat, x, y, z, seg = 24, parent = g) => add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);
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
  const screenMat = (t, k = 0.9) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) });
  const plane = (w, h, mat, x, y, z, ry = 0, parent = g) => { const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z, parent); m.rotation.y = ry; return m; };

  const espresso = std(A.ESPRESSO, 0.6), cream = std(A.CREAM, 0.7), brass = std('#b98a3e', 0.3, 0.9), chrome = std('#d8dde2', 0.15, 1.0), blackMetal = std('#1d1d1f', 0.45, 0.6);
  const oakT = canvasTex(1024, 512, (x, w, h) => A.drawWood(x, w, h, '#a57b52')); const oak = std(0xffffff, 0.55, 0, { map: oakT });
  const darkT = canvasTex(1024, 512, (x, w, h) => A.drawWood(x, w, h, '#4a3122')); const darkWood = std(0xffffff, 0.6, 0, { map: darkT });

  // ---------------- shell
  const H = C - F;
  const brickT = canvasTex(1024, 1024, A.drawBrick); brickT.wrapS = brickT.wrapT = THREE.RepeatWrapping; brickT.repeat.set(4, 2.4);
  const brick = std(0xffffff, 0.92, 0, { map: brickT });
  const plasterT = canvasTex(512, 512, A.drawPlaster); plasterT.wrapS = plasterT.wrapT = THREE.RepeatWrapping; plasterT.repeat.set(3, 2);
  const plaster = std(0xffffff, 0.95, 0, { map: plasterT });
  const sage = std('#5d7366', 0.9);
  plane(2 * X, H, brick, 0, F + H / 2, -Z, 0); // front
  plane(2 * Z, H, plaster, -X, F + H / 2, 0, Math.PI / 2); // left
  plane(2 * Z, H, plaster, X, F + H / 2, 0, -Math.PI / 2); // right
  plane(2 * X, H, brick, 0, F + H / 2, Z, Math.PI); // back
  // sage wainscot on the side walls
  plane(2 * Z, 1.0, sage, -X + 0.005, F + 0.5, 0, Math.PI / 2); plane(2 * Z, 1.0, sage, X - 0.005, F + 0.5, 0, -Math.PI / 2);
  box(0.03, 0.04, 2 * Z, darkWood, -X + 0.015, F + 1.0, 0); box(0.03, 0.04, 2 * Z, darkWood, X - 0.015, F + 1.0, 0);
  const floorT = canvasTex(1024, 1024, A.drawFloor); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(5, 4.4);
  add(new THREE.PlaneGeometry(2 * X, 2 * Z), std(0xffffff, 0.7, 0, { map: floorT }), 0, F, 0).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(2 * X, 2 * Z), std('#2b2421', 0.95), 0, C, 0).rotation.x = Math.PI / 2;
  for (const bx of [-2.4, -0.8, 0.8, 2.4]) box(0.12, 0.16, 2 * Z, std('#3a302a', 0.9), bx, C - 0.08, 0); // beams

  // ---------------- pendant bulbs (exposed filament bulbs glow with bloom)
  const bulbMat = new THREE.MeshBasicMaterial({ color: hdr('#ffc070', 3.2) });
  const bulbs = [], lights = [];
  const pendant = (x0, z0, drop, shade = false) => {
    add(new THREE.CylinderGeometry(0.004, 0.004, drop, 6), blackMetal, x0, C - drop / 2, z0);
    if (shade) { const s = add(new THREE.ConeGeometry(0.16, 0.14, 24, 1, true), std('#1f3f3a', 0.4, 0.5, { side: THREE.DoubleSide }), x0, C - drop - 0.02, z0); s.rotation.x = 0; }
    const b = add(new THREE.SphereGeometry(shade ? 0.035 : 0.05, 16, 12), bulbMat, x0, C - drop - 0.08, z0); bulbs.push(b);
  };
  [-1.1, 1.1].forEach((x0) => pendant(x0, -2.6, 0.75, true));
  [[-1.6, 0.4], [1.6, 0.4], [-1.0, 2.2], [1.0, 2.2], [0, 1.2], [-2.6, -1.2], [2.6, -1.2], [-2.6, 1.6], [2.6, 1.6]].forEach(([x0, z0], i) => pendant(x0, z0, 0.55 + (i % 3) * 0.12));
  for (const [lx, ly, lz, k] of [[-1.4, C - 0.95, -2.3, 2.2], [1.4, C - 0.95, -2.3, 2.2], [-2.2, C - 0.8, 0.6, 2.4], [2.2, C - 0.8, 0.6, 2.4], [0, C - 0.8, 2.2, 2.4]]) {
    const L = new THREE.PointLight(0xffc98a, k, 0, 2); L.position.set(lx, ly, lz); g.add(L); lights.push(L);
  }

  // ---------------- front: back bar, logo, boards
  const tilesT = canvasTex(1024, 1024, A.drawTiles); tilesT.wrapS = tilesT.wrapT = THREE.RepeatWrapping; tilesT.repeat.set(2.5, 1.2);
  plane(4.6, 1.15, std(0xffffff, 0.35, 0, { map: tilesT }), 0, F + 1.6, -Z + 0.01);
  for (const sy of [F + 1.42, F + 1.82]) {
    box(4.0, 0.035, 0.26, oak, 0, sy, -Z + 0.14);
    for (let i = 0; i < 16; i++) { // cups and jars
      const sx = -1.9 + i * 0.25 + (sy > F + 1.6 ? 0.12 : 0);
      if (i % 4 === 3 && sy < F + 1.6) { box(0.11, 0.17, 0.08, std(['#b5562d', '#3f7f8c', '#7a5fa0', '#5f8a3a'][(i >> 2) % 4], 0.7), sx, sy + 0.1, -Z + 0.14); continue; }
      cyl(0.045, 0.036, 0.08, std(i % 3 ? '#f3ebdc' : '#2e211a', 0.3), sx, sy + 0.058, -Z + 0.14, 16);
    }
  }
  const logoT = canvasTex(1024, 1024, (x, w, h) => A.drawPDLogo(x, w / 2, h / 2, w * 0.49));
  add(new THREE.CircleGeometry(0.38, 64), new THREE.MeshStandardMaterial({ map: logoT, roughness: 0.6, emissive: 0xffffff, emissiveMap: logoT, emissiveIntensity: 0.12 }), 0, F + 2.36, -Z + 0.035);
  cyl(0.40, 0.40, 0.03, espresso, 0, F + 2.36, -Z + 0.017, 64).rotation.x = Math.PI / 2;
  const timerT = canvasTex(1024, 380, (x, w, h) => A.drawTimerBoard(x, w, h, '30:00'));
  let timerLabel = 'THE STORM ARRIVES IN';
  plane(1.15, 0.43, new THREE.MeshStandardMaterial({ map: timerT, roughness: 0.9, emissive: 0xffffff, emissiveMap: timerT, emissiveIntensity: 0.55 }), -1.55, F + 2.42, -Z + 0.03);
  plane(0.62, 0.92, texMat(600, 900, (x, w, h) => A.drawMenuBoard(x, w, h, 1), 0.25), 1.6, F + 2.32, -Z + 0.03);
  plane(0.62, 0.92, texMat(600, 900, (x, w, h) => A.drawMenuBoard(x, w, h, 0), 0.25), 2.35, F + 2.32, -Z + 0.03);

  // ---------------- the counter
  box(4.4, 0.05, 0.7, oak, 0, TOP, -2.6);
  box(4.3, TOP - F - 0.05, 0.08, darkWood, 0, F + (TOP - F) / 2 - 0.025, -2.29);
  for (let i = 0; i < 11; i++) box(0.012, TOP - F - 0.12, 0.012, brass, -2.0 + i * 0.4, F + (TOP - F) / 2, -2.245);
  box(4.4, 0.04, 0.05, brass, 0, F + 0.12, -2.22); // foot rail
  // espresso machine
  const em = new THREE.Group(); em.position.set(-0.35, TOP + 0.025, -2.75); g.add(em);
  box(0.75, 0.42, 0.45, std(A.ORANGE, 0.35, 0.2), 0, 0.21, 0, em); box(0.77, 0.04, 0.47, chrome, 0, 0.44, 0, em); box(0.77, 0.03, 0.47, chrome, 0, 0.015, 0, em); box(0.5, 0.12, 0.01, std(A.CREAM, 0.5), 0, 0.3, 0.226, em);
  for (const gx of [-0.2, 0.2]) { cyl(0.035, 0.035, 0.08, blackMetal, gx, 0.12, 0.25, 12, em); box(0.12, 0.02, 0.1, blackMetal, gx, 0.04, 0.27, em); }
  for (let i = 0; i < 6; i++) cyl(0.04, 0.032, 0.07, cream, -0.3 + i * 0.12, 0.5, -0.05, 14, em);
  cyl(0.09, 0.07, 0.35, blackMetal, 0.55, 0.18, -0.05, 20, em); // grinder
  cyl(0.06, 0.03, 0.14, std('#2a1d16', 0.3, 0, { transparent: true, opacity: 0.85 }), 0.55, 0.42, -0.05, 20, em);
  // cake dome
  cyl(0.24, 0.24, 0.02, chrome, 0.55, TOP + 0.035, -2.55, 32);
  for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(0.04, 0.022, 8, 16, Math.PI), std('#d8a25a', 0.6), 0.45 + (i % 3) * 0.09, TOP + 0.07, -2.62 + Math.floor(i / 3) * 0.12).rotation.x = -Math.PI / 2;
  add(new THREE.SphereGeometry(0.23, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.18 }), 0.55, TOP + 0.045, -2.55);
  // till (EPOS) on the left of the counter
  const till = new THREE.Group(); till.position.set(-1.6, TOP + 0.025, -2.5); till.rotation.y = 0.25; g.add(till);
  box(0.32, 0.06, 0.26, blackMetal, 0, 0.03, 0, till);
  cyl(0.02, 0.02, 0.16, blackMetal, 0, 0.12, -0.02, 10, till);
  const posT = canvasTex(640, 420, A.drawPOS);
  const pos = new THREE.Group(); pos.position.set(0, 0.28, 0); pos.rotation.x = -0.35; till.add(pos);
  box(0.38, 0.26, 0.02, blackMetal, 0, 0, 0, pos);
  add(new THREE.PlaneGeometry(0.35, 0.23), screenMat(posT, 1.0), 0, 0, 0.011, pos);
  till.updateMatrixWorld();
  hitbox('till', 0.55, 0.55, 0.45, -1.6, TOP + 0.25, -2.45);
  // owner's laptop on the right of the counter
  const lap = new THREE.Group(); lap.position.set(1.45, TOP + 0.025, -2.5); lap.rotation.y = -0.3; g.add(lap);
  box(0.4, 0.016, 0.28, std('#b8bcc2', 0.3, 0.8), 0, 0.008, 0, lap);
  const lid = new THREE.Group(); lid.position.set(0, 0.016, -0.135); lid.rotation.x = -0.28; lap.add(lid);
  box(0.4, 0.27, 0.01, std('#b8bcc2', 0.3, 0.8), 0, 0.135, 0, lid);
  const laptopT = canvasTex(800, 500);
  add(new THREE.PlaneGeometry(0.37, 0.231), screenMat(laptopT, 1.0), 0, 0.135, 0.006, lid);
  const sticky = plane(0.07, 0.07, texMat(256, 256, (x, w, h) => { x.fillStyle = '#ffe680'; x.fillRect(0, 0, w, h); fitT(x, 'THE PLAN', w / 2, h * 0.4, w * 0.86, 52, '#2e211a', 700, 'center', A.HEAD); fitT(x, 'binder', w / 2, h * 0.68, w * 0.8, 44, A.ORANGE, 700, 'center'); }, 0.2), 0.16, 0.25, 0.008, 0, lid);
  sticky.rotation.z = -0.1;
  hitbox('binder', 0.85, 0.45, 0.5, 1.6, TOP + 0.2, -2.5);
  // the plan binder beside the laptop: a red lever-arch file
  const bnd = new THREE.Group(); bnd.position.set(1.92, TOP + 0.025, -2.55); bnd.rotation.y = -0.5; g.add(bnd);
  box(0.08, 0.32, 0.29, std('#a3272a', 0.55), 0, 0.16, 0, bnd);
  plane(0.2, 0.08, texMat(400, 160, (x, w, h) => { x.fillStyle = '#f6f1e4'; x.fillRect(0, 0, w, h); fitT(x, 'RECOVERY PLAN', w / 2, h / 2 + 2, w * 0.9, 56, '#2e211a', 800, 'center'); }, 0.2), 0.041, 0.2, 0, Math.PI / 2, bnd).rotation.z = Math.PI / 2;
  cyl(0.02, 0.02, 0.012, std('#d8dde2', 0.2, 1), 0.041, 0.07, 0, 16, bnd).rotation.z = Math.PI / 2;
  // a few cups on the counter
  for (const [cx, cz] of [[0.95, -2.42], [1.05, -2.5], [-1.0, -2.45]]) cyl(0.04, 0.032, 0.09, cream, cx, TOP + 0.07, cz, 16);
  // bar stools
  for (const sx of [-1.0, 0.2, 1.0]) { cyl(0.18, 0.18, 0.05, darkWood, sx, F + 0.72, -1.95, 24); cyl(0.02, 0.02, 0.7, blackMetal, sx, F + 0.36, -1.95, 8); add(new THREE.TorusGeometry(0.14, 0.01, 6, 24), blackMetal, sx, F + 0.25, -1.95).rotation.x = Math.PI / 2; }

  // ---------------- the four corner banners
  const banners = {};
  for (const s of D.SITES) {
    const a = s.angle * Math.PI / 180, r = 3.65;
    const grp = new THREE.Group(); grp.position.set(Math.sin(a) * r, F, -Math.cos(a) * r); grp.lookAt(0, F, 0); g.add(grp);
    box(0.85, 0.08, 0.22, std('#bfc4c8', 0.35, 0.8), 0, 0.04, 0, grp);
    cyl(0.012, 0.012, 2.1, std('#bfc4c8', 0.3, 0.9), 0, 1.05, -0.03, 8, grp);
    box(0.82, 0.03, 0.03, std('#bfc4c8', 0.3, 0.9), 0, 2.08, 0.0, grp);
    const t = canvasTex(600, 1500, (x, w, h) => A.drawBanner(x, w, h, s));
    plane(0.8, 2.0, new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }), 0, 1.06, 0.012, 0, grp);
    grp.updateMatrixWorld();
    const c = new THREE.Vector3(0, 1.1, 0.05).applyMatrix4(grp.matrixWorld);
    hitbox('site:' + s.id, 0.9, 2.0, 0.25, c.x, c.y, c.z, Math.atan2(-c.x, -c.z));
    banners[s.id] = { t, s };
  }

  // ---------------- right wall: café table with the data pack, wall phone, retail shelf, prints
  function table(x0, z0) {
    cyl(0.4, 0.4, 0.035, oak, x0, TT, z0, 32);
    cyl(0.03, 0.03, 0.72, blackMetal, x0, F + 0.37, z0, 10);
    cyl(0.22, 0.24, 0.02, blackMetal, x0, F + 0.01, z0, 24);
  }
  function chair(x0, z0, face) {
    const c = new THREE.Group(); c.position.set(x0, F, z0); c.rotation.y = face; g.add(c);
    box(0.4, 0.04, 0.4, darkWood, 0, 0.46, 0, c);
    for (const [lx, lz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) box(0.03, 0.46, 0.03, blackMetal, lx, 0.23, lz, c);
    box(0.4, 0.36, 0.03, darkWood, 0, 0.68, 0.19, c);
  }
  table(2.7, -0.9); chair(2.7, -1.55, 0); chair(3.2, -0.3, -Math.PI / 2 - 0.4);
  // the data pack box
  const sb = new THREE.Group(); sb.position.set(2.62, TT + 0.018, -0.9); sb.rotation.y = -0.3; g.add(sb);
  box(0.42, 0.16, 0.3, std('#c9a46b', 0.85), 0, 0.08, 0, sb);
  const lidB = box(0.44, 0.03, 0.32, std('#b8915a', 0.85), 0.05, 0.19, -0.18, sb); lidB.rotation.x = -1.1;
  plane(0.22, 0.07, texMat(440, 140, A.drawShoeboxLabel, 0.2), 0, 0.09, 0.151, 0, sb);
  // USB drives and a small NAS box on the table
  for (let i = 0; i < 3; i++) { const u = box(0.08, 0.02, 0.12, std(['#2b2f36', '#3a5f8a', '#2b2f36'][i], 0.4, 0.4), -0.32 + i * 0.1, 0.01, 0.18, sb); u.rotation.y = (i - 1) * 0.3; }
  box(0.14, 0.16, 0.2, std('#1d1f23', 0.4, 0.5), 0.34, 0.08, 0.02, sb);
  for (let i = 0; i < 3; i++) box(0.012, 0.012, 0.005, new THREE.MeshBasicMaterial({ color: hdr(i ? '#40ff80' : '#40a0ff', 2) }), 0.3 + i * 0.03, 0.13, 0.122, sb);
  const Rp = rng(8);
  for (let i = 0; i < 9; i++) { const p = box(0.18, 0.003, 0.24, std(i % 3 ? '#f6f6f2' : '#fff4c2', 0.9), (Rp() - 0.5) * 0.12, 0.165 + i * 0.004, (Rp() - 0.5) * 0.06, sb); p.rotation.y = (Rp() - 0.5) * 0.4; }
  for (let i = 0; i < 4; i++) { const p = box(0.21, 0.003, 0.297, std('#f6f6f2', 0.9), -0.35 + i * 0.07, 0.003 + i * 0.002, 0.12 + (Rp() - 0.5) * 0.1, sb); p.rotation.y = (Rp() - 0.5) * 0.8; }
  hitbox('backups', 0.8, 0.45, 0.7, 2.62, TT + 0.15, -0.9);
  // wall phone
  const ph = new THREE.Group(); ph.position.set(X - 0.03, F + 1.45, 0.95); ph.rotation.y = -Math.PI / 2; g.add(ph);
  box(0.2, 0.28, 0.05, std('#c8643b', 0.4), 0, 0, 0, ph);
  box(0.06, 0.24, 0.05, std('#2e211a', 0.4), -0.06, 0.0, 0.045, ph);
  const phoneLed = box(0.03, 0.03, 0.01, new THREE.MeshBasicMaterial({ color: hdr('#ff5040', 2.5) }), 0.06, 0.1, 0.03, ph);
  for (let i = 0; i < 9; i++) box(0.025, 0.02, 0.01, cream, 0.03 + (i % 3) * 0.035, 0.03 - Math.floor(i / 3) * 0.035, 0.03, ph);
  hitbox('phone', 0.15, 0.4, 0.35, X - 0.08, F + 1.45, 0.95);
  plane(0.42, 0.12, texMat(420, 120, (x, w, h) => { x.fillStyle = A.CREAM; x.fillRect(0, 0, w, h); fitT(x, 'Messages & hints', w / 2, h / 2 + 2, w * 0.9, 48, A.ESPRESSO, 800, 'center'); }, 0.25), X - 0.008, F + 1.72, 0.95, -Math.PI / 2);
  // retail shelf with bags of beans
  box(0.28, 0.03, 1.1, oak, X - 0.14, F + 1.5, 2.15);
  box(0.28, 0.03, 1.1, oak, X - 0.14, F + 1.15, 2.15);
  const bagCols = ['#b5562d', '#3f7f8c', '#7a5fa0', '#5f8a3a', '#2e211a'];
  for (const sy of [F + 1.15, F + 1.5]) for (let i = 0; i < 5; i++) {
    const bz = 1.72 + i * 0.21;
    box(0.1, 0.24, 0.15, std(bagCols[(i + (sy > F + 1.3 ? 2 : 0)) % 5], 0.8), X - 0.12, sy + 0.135, bz);
    plane(0.13, 0.2, texMat(200, 300, (x, w, h) => A.drawBagLabel(x, w, h, '250g', bagCols[(i + (sy > F + 1.3 ? 2 : 0)) % 5]), 0.1), X - 0.172, sy + 0.135, bz, -Math.PI / 2);
  }
  for (const [pz, k] of [[-2.0, 0], [-0.1, 1]]) {
    box(0.03, 0.6, 0.46, espresso, X - 0.015, F + 2.05, pz);
    plane(0.4, 0.54, texMat(400, 540, (x, w, h) => A.drawPrint(x, w, h, k), 0.15), X - 0.032, F + 2.05, pz, -Math.PI / 2);
  }

  // ---------------- behind: the TV with the old dashboard, bench, plants
  box(1.9, 1.1, 0.06, std('#111214', 0.4, 0.3), 0, F + 1.75, Z - 0.04);
  const tvT = canvasTex(1600, 900, (x, w, h) => A.drawTV(x, w, h, 'forecast'));
  plane(1.82, 1.02, screenMat(tvT, 0.95), 0, F + 1.75, Z - 0.072, Math.PI);
    plane(0.9, 0.12, texMat(900, 120, (x, w, h) => { x.fillStyle = A.ESPRESSO; x.fillRect(0, 0, w, h); fitT(x, 'Local news and weather', w / 2, h / 2 + 2, w * 0.92, 52, A.CREAM, 600, 'center'); }, 0.3), 0, F + 1.1, Z - 0.012, Math.PI);
  box(3.0, 0.45, 0.5, darkWood, 0, F + 0.225, Z - 0.3);
  box(3.0, 0.1, 0.5, std('#3f6b63', 0.9), 0, F + 0.5, Z - 0.3);
  box(3.0, 0.4, 0.1, std('#3f6b63', 0.9), 0, F + 0.75, Z - 0.08);
  for (const cx of [-1.0, 0, 1.0]) table(cx, Z - 1.1);
  function plant(px, pz, s = 1) {
    const p = new THREE.Group(); p.position.set(px, F, pz); p.scale.setScalar(s); g.add(p);
    cyl(0.18, 0.14, 0.38, std('#d9cdb8', 0.5), 0, 0.19, 0, 24, p);
    const leaf = std('#3e6b3a', 0.7), R = rng(px * 10 | 0);
    for (let i = 0; i < 20; i++) { const l = add(new THREE.SphereGeometry(0.12, 8, 6), leaf, (R() - 0.5) * 0.3, 0.5 + R() * 0.7, (R() - 0.5) * 0.3, p); l.scale.set(0.45, 1.6, 0.18); l.rotation.set((R() - 0.5) * 1.4, R() * 3, (R() - 0.5) * 1.4); }
  }
  plant(1.9, Z - 0.35); plant(-1.9, Z - 0.35, 0.9);

  // ---------------- left wall: cork board, the analyst's corner table, wall clock
  const corkT = canvasTex(1400, 900, (x, w, h) => A.drawCork(x, w, h, {}));
  plane(1.6, 1.03, new THREE.MeshStandardMaterial({ map: corkT, roughness: 0.9, emissive: 0xffffff, emissiveMap: corkT, emissiveIntensity: 0.22 }), -X + 0.03, F + 1.7, -0.1, Math.PI / 2);
  hitbox('bia', 0.12, 1.1, 1.7, -X + 0.06, F + 1.7, -0.1);
  table(-2.7, 1.05); chair(-2.05, 1.25, Math.PI / 2 + 0.3); chair(-2.7, 1.7, Math.PI);
  const al = new THREE.Group(); al.position.set(-2.7, TT + 0.018, 1.05); al.rotation.y = Math.PI / 2 + 0.35; g.add(al);
  box(0.36, 0.015, 0.25, std('#2a2d31', 0.4, 0.5), 0, 0.008, 0, al);
  const alid = new THREE.Group(); alid.position.set(0, 0.015, -0.12); alid.rotation.x = -0.28; al.add(alid);
  box(0.36, 0.24, 0.01, std('#2a2d31', 0.4, 0.5), 0, 0.12, 0, alid);
  const measT = canvasTex(800, 500);
  add(new THREE.PlaneGeometry(0.33, 0.206), screenMat(measT, 1.0), 0, 0.12, 0.006, alid);
  box(0.21, 0.01, 0.297, std('#f6f6f2', 0.9), 0.3, 0.005, 0.1, al).rotation.y = 0.3;
  cyl(0.04, 0.032, 0.09, cream, -0.25, 0.045, 0.15, 16, al);
  hitbox('people', 0.6, 0.45, 0.6, -2.7, TT + 0.2, 1.05);
  plane(0.5, 0.11, texMat(500, 110, (x, w, h) => { x.fillStyle = A.CREAM; x.fillRect(0, 0, w, h); fitT(x, 'Staff laptop: people and contacts', w / 2, h / 2 + 2, w * 0.92, 44, A.ESPRESSO, 700, 'center'); }, 0.25), -X + 0.008, F + 1.2, 1.05, Math.PI / 2);
  const clockT = canvasTex(256, 256, (x, w, h) => A.drawClock(x, w, h, new Date()));
  add(new THREE.CircleGeometry(0.19, 48), new THREE.MeshStandardMaterial({ map: clockT, roughness: 0.4 }), -X + 0.03, F + 2.35, -1.45).rotation.y = Math.PI / 2;
  hitbox('clock', 0.15, 0.45, 0.45, -X + 0.06, F + 2.35, -1.45);
  plant(-X + 0.35, -2.0, 0.85);

  // ---------------- soft contact shadows
  const shT = canvasTex(128, 128, (x, w, h) => { const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  const shMat = new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false });
  const shadow = (sx, sz, w, dd) => { const m = add(new THREE.PlaneGeometry(w, dd), shMat, sx, F + 0.003, sz); m.rotation.x = -Math.PI / 2; };
  shadow(0, -2.55, 5.0, 1.2); shadow(2.7, -0.9, 1.1, 1.1); shadow(-2.7, 1.05, 1.1, 1.1); shadow(0, Z - 0.3, 3.4, 0.9);
  for (const cx of [-1.0, 0, 1.0]) shadow(cx, Z - 1.1, 0.9, 0.9);
  for (const s of D.SITES) { const a = s.angle * Math.PI / 180; shadow(Math.sin(a) * 3.65, -Math.cos(a) * 3.65, 1.0, 0.5); }

  // ---------------- the flood: a sheet of water that creeps across the floor during the storm
  const waterMat = new THREE.MeshStandardMaterial({ color: '#335f73', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0, depthWrite: false });
  const water = add(new THREE.PlaneGeometry(2 * X - 0.02, 2 * Z - 0.02, 1, 1), waterMat, 0, F + 0.006, 0); water.rotation.x = -Math.PI / 2;
  // a green emergency exit sign above the front door (behind, beside the TV): lights up in the storm
  const exitMat = new THREE.MeshBasicMaterial({ color: hdr('#2fbf5a', 0.9) });
  const exitSign = box(0.42, 0.16, 0.03, exitMat, 1.55, F + 2.45, Z - 0.03);
  plane(0.38, 0.12, new THREE.MeshBasicMaterial({ map: canvasTex(380, 120, (x, w, h) => { x.fillStyle = '#1f9a49'; x.fillRect(0, 0, w, h); fitT(x, 'FIRE EXIT', w / 2, h / 2 + 2, w * 0.8, 70, '#ffffff', 800, 'center'); }), color: new THREE.Color(1.6, 1.6, 1.6) }), 1.55, F + 2.45, Z - 0.05, Math.PI);

  // ---------------- dynamic state
  let mood = 'play', clockClock = 0, flood = 0, storm = 0, flick = 0;
  return {
    hit, screens: { laptop: laptopT, tv: tvT, people: measT, pos: posT }, cork: corkT,
    setMood(m) { mood = m; },
    setStorm(on) { storm = on ? 1 : 0; },
    setTimerLabel(l) { timerLabel = l; },
    setTV(mode) { redraw(tvT, (x, w, h) => A.drawTV(x, w, h, mode)); },
    get flood() { return flood; },
    setSign(text, col) { redraw(timerT, (x, w, h) => A.drawTimerBoard(x, w, h, text, col, timerLabel)); },
    redrawCork(done) { redraw(corkT, (x, w, h) => A.drawCork(x, w, h, done)); },
    update(dt, t) {
      // the storm: power dips and flickers, cold light, water creeping in
      flood += ((storm ? 1 : mood === 'won' ? 0.35 : 0) - flood) * Math.min(1, dt * 0.15);
      waterMat.opacity = 0.62 * flood; water.position.y = F + 0.006 + 0.03 * flood;
      if (storm && Math.random() < dt * 0.25) flick = 0.25 + Math.random() * 0.3;
      flick = Math.max(0, flick - dt);
      const dip = storm ? (flick > 0 ? (Math.sin(t * 60) > 0 ? 0.08 : 0.45) : 0.45) : 1;
      const k = (mood === 'won' ? 1.25 : mood === 'lost' ? 0.3 : 1) * dip;
      lights.forEach((L, i) => { const base = i < 2 ? 2.0 : 2.4; L.intensity += (base * k * (1 + Math.sin(t * 7 + i) * 0.012) - L.intensity) * Math.min(1, dt * (storm ? 12 : 2)); L.color.lerp(new THREE.Color(storm ? 0x9bb8ff : 0xffc98a), Math.min(1, dt)); });
      bulbMat.color.copy(hdr('#ffc070', 1.2 + 2.0 * k));
      exitMat.color.copy(hdr('#2fbf5a', storm ? 2.6 : 0.9));
      phoneLed.visible = mood !== 'play' || Math.sin(t * 4) > 0;
      clockClock += dt; if (clockClock > 1) { clockClock = 0; redraw(clockT, (x, w, h) => A.drawClock(x, w, h, new Date())); }
    },
  };
}
