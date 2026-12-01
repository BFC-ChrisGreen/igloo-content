// Northgate Tech head office: six rooms the players walk round.
// World units are metres. The eye is 1.6 m above the floor (floor y = F = -1.6), and the rig
// carries the eye round the building, so y = 0 is always eye height.
//
//            x = -9                 x = 1            x = 5            x = 9
//   z = -8   +----------------------+-----------------------------------+
//            |                      |          MEETING ROOM             |
//            |     OPEN OFFICE      =  (whiteboard, USB on windowsill)  |
//            |  (Alex's and Sam's   |                                   |
//   z = -3   |   desks on the west  +----------------+------------------+
//            |   wall)              |  KITCHEN/PRINT | SERVER ROOM      |
//            |                      | (printer,      | (rack, kill      |
//            |                      |  notice board) |  switch)         |
//   z = 1    +----====--------------+------====------+----[DOOR]--------+
//                 |                    CORRIDOR                          |
//   z = 3         +-------------+-----====-----+-------------------------+
//                               |  RECEPTION   |
//                               |  (TV, clock) |
//   z = 8                       +---[ENTRANCE]-+
//                             x = -3         x = 3
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { canvasTex, redraw, noiseFill, rng, hdr, T, rr, fitT, UI } from './util.js';
import * as A from './art.js';

export const F = -1.6, C = 1.2, WT = 0.12, DH = 2.15;
const TOP = F + 0.74; // desk height
const HDR_Y = F + DH; // underside of the door headers

export const ROOMS = {
  reception: { name: 'Reception', rect: [-3, 3, 3, 8], centre: [0, 5.2], look: [0, 1] },
  corridor: { name: 'Corridor', rect: [-5, 1, 9, 3], centre: [1.5, 2], look: [9, 2] },
  office: { name: 'Open office', rect: [-9, -8, 1, 1], centre: [-1.4, -2.6], look: [-9, -3.6] },
  meeting: { name: 'Meeting room', rect: [1, -8, 9, -3], centre: [2.6, -4.2], look: [9, -5.6] },
  kitchen: { name: 'Kitchen and printer', rect: [1, -3, 5, 1], centre: [3.4, 0.2], look: [2.4, -2.3] },
  server: { name: 'Server room', rect: [5, -3, 9, 1], centre: [7, -0.4], look: [7, -3] },
};
export function roomAt(x, z) {
  for (const [id, r] of Object.entries(ROOMS)) { const [x0, z0, x1, z1] = r.rect; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return id; }
  return null;
}
// doorways: centre, axis of the wall they sit in, the two rooms either side
export const DOORWAYS = [
  { id: 'd-rec', at: [0, 3], axis: 'z', a: 'reception', b: 'corridor', w: 2.8 },
  { id: 'd-off', at: [-3.9, 1], axis: 'z', a: 'corridor', b: 'office', w: 1.4 },
  { id: 'd-kit', at: [3, 1], axis: 'z', a: 'corridor', b: 'kitchen', w: 1.2 },
  { id: 'd-srv', at: [7, 1], axis: 'z', a: 'corridor', b: 'server', w: 1.0 },
  { id: 'd-mtg', at: [1, -5.6], axis: 'x', a: 'office', b: 'meeting', w: 1.2 },
];

export function buildBuilding(world, renderer) {
  const g = new THREE.Group();
  world.add(g);
  const pmrem = new THREE.PMREMGenerator(renderer);
  world.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  world.environmentIntensity = 0.32;
  const hemi = new THREE.HemisphereLight(0xfff4e6, 0x3a3630, 0.55);
  g.add(hemi);

  const std = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = g) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const hit = [], occluders = [], colliders = [];
  const hitbox = (id, w, h, d, x, y, z, rotY = 0, parent = g) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
    m.visible = false; m.position.set(x, y, z); m.rotation.y = rotY; m.userData.id = id;
    parent.add(m); hit.push(m); return m;
  };
  // a solid footprint on the floor plan (walls, furniture): blocks walking
  const solid = (x0, z0, x1, z1, tag) => { const c = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), tag }; colliders.push(c); return c; };
  // footprint of a box given in a group's local space
  const solidIn = (grp, cx, cz, w, d, tag) => {
    grp.updateMatrixWorld(true);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(cx + a * w / 2, 0, cz + b * d / 2).applyMatrix4(grp.matrixWorld));
    return solid(Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.z)), Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.z)), tag);
  };
  const texMat = (w, h, draw, opts = {}) => {
    const t = canvasTex(w, h, draw);
    return new THREE.MeshStandardMaterial({ map: t, roughness: opts.rough ?? 0.75, metalness: 0, ...(opts.emissive ? { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: opts.emissive } : {}) });
  };
  const screenMat = (t, k = 0.88) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) });
  // texture coordinates in metres, so plaster and tiles keep their scale on long walls
  function metreUV(geo, w, h, d, tile) {
    const uv = geo.attributes.uv, sizes = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * sizes[f][0] / tile, uv.getY(i) * sizes[f][1] / tile); }
    uv.needsUpdate = true; return geo;
  }
  const rep = (tex, rx, ry) => { const t = tex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; };

  // ---------------------------------------------------------------- materials
  const plasterT = canvasTex(512, 512, (x, w, h) => noiseFill(x, w, h, '#d6d2ca', 10, 1));
  plasterT.wrapS = plasterT.wrapT = THREE.RepeatWrapping;
  const accentT = canvasTex(512, 512, (x, w, h) => noiseFill(x, w, h, '#33505a', 10, 2));
  accentT.wrapS = accentT.wrapT = THREE.RepeatWrapping;
  const wallMat = std(0xffffff, 0.92, 0, { map: plasterT });
  const accentMat = std(0xffffff, 0.9, 0, { map: accentT });
  const white = std('#f2f2ee', 0.6), dark = std('#1e2024', 0.5), legMat = std('#3a3e44', 0.4, 0.7);
  const wood = canvasTex(1024, 512, A.drawWood);
  const deskMat = std(0xffffff, 0.55, 0, { map: wood });

  // ---------------------------------------------------------------- walls
  // wall(axis, at, from, to, gaps, mat): a wall along x (axis 'z': constant z) or along z (axis 'x').
  function wallPiece(x0, z0, x1, z1, y0, y1, mat) {
    const w = Math.max(WT, x1 - x0), d = Math.max(WT, z1 - z0), h = y1 - y0;
    const m = box(w, h, d, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    metreUV(m.geometry, w, h, d, 1.4);
    occluders.push(m);
    return m;
  }
  function wall(axis, at, from, to, gaps = [], mat = wallMat) {
    const cuts = [...gaps].sort((a, b) => a[0] - b[0]);
    let s = from;
    const seg = (a, b, y0, y1) => {
      if (b - a < 0.01) return;
      if (axis === 'z') wallPiece(a, at - WT / 2, b, at + WT / 2, y0, y1, mat); else wallPiece(at - WT / 2, a, at + WT / 2, b, y0, y1, mat);
    };
    const col = (a, b) => { if (b - a < 0.01) return; if (axis === 'z') solid(a, at - WT / 2, b, at + WT / 2, 'wall'); else solid(at - WT / 2, a, at + WT / 2, b, 'wall'); };
    for (const [a, b] of cuts) { seg(s, a, F, C); col(s, a); seg(a, b, HDR_Y, C); s = b; }
    seg(s, to, F, C); col(s, to);
  }
  // outside walls
  wall('x', -9, -8, 1);
  wall('z', -8, -9, 9);
  wall('x', 9, -8, 3);
  wall('x', -5, 1, 3);
  wall('x', -3, 3, 8, [], accentMat);
  wall('x', 3, 3, 8, [], accentMat);
  wall('z', 8, -3, 3, [[-1.1, 1.1]]);
  wall('z', 3, -5, 9, [[-1.4, 1.4]]);
  // inside walls
  wall('x', 1, -8, 1, [[-6.2, -5.0]]);
  wall('z', -3, 1, 9);
  wall('x', 5, -3, 1);
  wall('z', 1, -9, 9, [[-4.6, -3.2], [2.4, 3.6], [6.5, 7.5]]);
  // the entrance is glass, locked for the lockdown: a solid for walking, not for seeing
  solid(-1.1, 8 - WT / 2, 1.1, 8 + WT / 2, 'entrance');

  // ---------------------------------------------------------------- floors and ceilings
  const carpetT = canvasTex(1024, 1024, A.drawCarpet);
  const tileT = canvasTex(512, 512, (x, w, h) => { noiseFill(x, w, h, '#c9c4b8', 14, 21); x.strokeStyle = 'rgba(70,60,50,0.35)'; x.lineWidth = 4; x.strokeRect(0, 0, w, h); x.strokeRect(0, 0, w / 2, h / 2); x.strokeRect(w / 2, h / 2, w / 2, h / 2); });
  const vinylT = canvasTex(256, 256, (x, w, h) => { noiseFill(x, w, h, '#b8bcc2', 12, 22); x.fillStyle = '#9ea3aa'; x.fillRect(0, 0, w / 2, h / 2); x.fillRect(w / 2, h / 2, w / 2, h / 2); });
  const raisedT = canvasTex(256, 256, (x, w, h) => { noiseFill(x, w, h, '#8f959c', 10, 23); x.strokeStyle = '#4c5258'; x.lineWidth = 6; x.strokeRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(30 + (i % 8) * 28, 30 + Math.floor(i / 8) * 45, 4, 0, 7); x.fill(); } });
  const ceilT = canvasTex(256, 256, A.drawCeiling);
  const floorTex = { reception: [tileT, 1.0], corridor: [carpetT, 2.0], office: [carpetT, 2.0], meeting: [carpetT, 2.0], kitchen: [vinylT, 0.6], server: [raisedT, 0.6] };
  for (const [id, r] of Object.entries(ROOMS)) {
    const [x0, z0, x1, z1] = r.rect, w = x1 - x0, d = z1 - z0;
    const [t, tile] = floorTex[id];
    const fl = add(new THREE.PlaneGeometry(w, d), std(new THREE.Color(1.2, 1.2, 1.2), id === 'reception' ? 0.35 : 1, 0, { map: rep(t, w / tile, d / tile) }), (x0 + x1) / 2, F, (z0 + z1) / 2);
    fl.rotation.x = -Math.PI / 2;
    const ce = add(new THREE.PlaneGeometry(w, d), std(0x9a9893, 1, 0, { map: rep(ceilT, w / 0.6, d / 0.6) }), (x0 + x1) / 2, C, (z0 + z1) / 2);
    ce.rotation.x = Math.PI / 2;
  }
  // skirting along every wall face is left out on purpose: the walls are boxes, and a dark
  // band at the floor line reads clearly enough in the Igloo.

  // ---------------------------------------------------------------- lights
  const panelMat = new THREE.MeshBasicMaterial({ color: hdr('#fff6e8', 1.6) });
  const lights = [];
  const ceilingPanel = (lx, lz) => {
    const p = add(new THREE.PlaneGeometry(0.6, 0.6), panelMat, lx, C - 0.004, lz); p.rotation.x = Math.PI / 2;
    box(0.64, 0.02, 0.64, std('#dcdad4', 0.6), lx, C - 0.012, lz);
  };
  const lamp = (lx, lz, k = 3.2, col = 0xfff1df) => {
    const L = new THREE.PointLight(col, k, 9, 2); L.position.set(lx, C - 0.75, lz); g.add(L);
    lights.push({ L, k }); return L;
  };
  // panels everywhere, real lights only where they count (each light costs on all six cube faces)
  [[-1.2, 4.6], [1.2, 4.6], [-1.2, 6.8], [1.2, 6.8], [-3.5, 2], [-0.5, 2], [2.5, 2], [5.5, 2], [8, 2],
    [-7.5, -6], [-4.5, -6], [-1.5, -6], [-7.5, -3], [-4.5, -3], [-1.5, -3], [-7.5, -0.2], [-1.5, -0.2],
    [2.6, -6.6], [5.4, -6.6], [8, -6.6], [2.6, -4.4], [5.4, -4.4], [8, -4.4], [3, -1], [7, -1]].forEach(([x, z]) => ceilingPanel(x, z));
  lamp(0, 5.6, 3.4); lamp(2.5, 2, 2.4); lamp(-3, 2, 2.0);
  lamp(-6, -4.5, 4.2); lamp(-2, -2, 3.6);
  lamp(5.2, -5.5, 4.0); lamp(3, -1, 2.6);
  const srLight = new THREE.PointLight(0x3aa8ff, 2.8, 7, 2); srLight.position.set(7, C - 0.6, -1); g.add(srLight);
  const alarm = new THREE.PointLight(0xff2a1a, 0, 8, 2); alarm.position.set(7.6, C - 0.35, 1.7); g.add(alarm);

  // ---------------------------------------------------------------- shared props
  const signT = canvasTex(1024, 220, (x, w, h) => A.drawSign(x, w, h, 'LOCKDOWN 20:00', '#ff3030'));
  const signMat = new THREE.MeshBasicMaterial({ map: signT, color: new THREE.Color(1.5, 1.5, 1.5) });
  function countdownSign(x, z, ry) {
    const grp = new THREE.Group(); grp.position.set(x, F + 2.42, z); grp.rotation.y = ry; g.add(grp);
    box(1.1, 0.26, 0.07, std('#151515', 0.5, 0.3), 0, 0, 0, grp);
    add(new THREE.PlaneGeometry(1.04, 0.21), signMat, 0, 0, 0.036, grp);
  }
  const beaconMat = new THREE.MeshBasicMaterial({ color: hdr('#ff2a1a', 2.5) });
  const beacons = [];
  function beacon(x, y, z) { const b = add(new THREE.CylinderGeometry(0.055, 0.065, 0.11, 24), beaconMat, x, y, z); beacons.push(b); return b; }
  const clockT = canvasTex(256, 256, (x, w, h) => A.drawClock(x, w, h, new Date()));
  const clockMat = new THREE.MeshStandardMaterial({ map: clockT, roughness: 0.4 });
  function clock(x, z, ry) {
    const grp = new THREE.Group(); grp.position.set(x, F + 2.15, z); grp.rotation.y = ry; g.add(grp);
    add(new THREE.CylinderGeometry(0.185, 0.185, 0.04, 48), std('#24272b', 0.5), 0, 0, 0.0, grp).rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(0.17, 48), clockMat, 0, 0, 0.022, grp);
    hitbox('clock', 0.42, 0.42, 0.2, 0, 0, 0.08, 0, grp);
  }
  function plant(px, pz, s = 1) {
    const p = new THREE.Group(); p.position.set(px, F, pz); p.scale.setScalar(s); g.add(p);
    add(new THREE.CylinderGeometry(0.2, 0.15, 0.42, 24), std('#e7e3da', 0.5), 0, 0.21, 0, p);
    const leaf = std('#2f6b35', 0.7);
    const R = rng((px * 10 + pz * 7) | 0);
    for (let i = 0; i < 22; i++) {
      const l = add(new THREE.SphereGeometry(0.12, 8, 6), leaf, (R() - 0.5) * 0.35, 0.55 + R() * 0.75, (R() - 0.5) * 0.35, p);
      l.scale.set(0.45, 1.6, 0.18); l.rotation.set((R() - 0.5) * 1.4, R() * 3, (R() - 0.5) * 1.4);
    }
    solid(px - 0.22 * s, pz - 0.22 * s, px + 0.22 * s, pz + 0.22 * s, 'plant');
  }
  const shT = canvasTex(128, 128, (x, w, h) => { const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  const shMat = new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false });
  const shadow = (sx, sz, w, d) => { const m = add(new THREE.PlaneGeometry(w, d), shMat, sx, F + 0.003, sz); m.rotation.x = -Math.PI / 2; };
  // a picture or board flat on a wall: (x, y, z) on the wall face, ry the way it faces
  function onWall(w, h, mat, x, y, z, ry, frame = null) {
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry; g.add(grp);
    if (frame) box(w + 0.06, h + 0.06, 0.025, frame, 0, 0, 0.012, grp);
    add(new THREE.PlaneGeometry(w, h), mat, 0, 0, frame ? 0.027 : 0.006, grp);
    return grp;
  }
  const cityT = canvasTex(1024, 768, A.drawCity);
  const cityMat = new THREE.MeshBasicMaterial({ map: cityT, color: new THREE.Color(1.05, 1.05, 1.05) });
  function windowOnWall(x, z, ry, w = 1.7) {
    const grp = new THREE.Group(); grp.position.set(x, F + 1.6, z); grp.rotation.y = ry; g.add(grp);
    add(new THREE.PlaneGeometry(w, 1.3), cityMat, 0, 0, 0.065, grp);
    const wf = std('#e9e9e6', 0.5);
    for (const [bw, bh, x0, y0] of [[w + 0.12, 0.06, 0, 0.68], [w + 0.12, 0.06, 0, -0.68], [0.06, 1.42, -w / 2 - 0.03, 0], [0.06, 1.42, w / 2 + 0.03, 0], [0.04, 1.3, 0, 0]]) box(bw, bh, 0.08, wf, x0, y0, 0.1, grp);
    box(w + 0.2, 0.04, 0.22, wf, 0, -0.71, 0.17, grp); // sill
    return grp;
  }
  const kbT = canvasTex(512, 160, A.drawKeyboard);
  const genericT = canvasTex(800, 500, (x, w, h) => drawLockScreen(x, w, h, 'Northgate Tech'));
  const ransomScreens = [];
  // a desk seen from the user's side: local +z points at the person sitting at it
  function desk(cx, cz, ry, opts = {}) {
    const grp = new THREE.Group(); grp.position.set(cx, 0, cz); grp.rotation.y = ry; g.add(grp);
    box(1.7, 0.035, 0.8, deskMat, 0, TOP - 0.0175, 0, grp);
    for (const lx of [-0.8, 0.8]) { box(0.05, 0.03, 0.7, legMat, lx, F + 0.03, 0, grp); box(0.05, 0.72, 0.05, legMat, lx, F + 0.36, 0, grp); }
    box(1.55, 0.55, 0.02, std('#4a4f57', 0.6, 0.3), 0, F + 0.42, -0.38, grp);
    if (opts.pedestal !== false) box(0.42, 0.6, 0.5, std('#4a4f57', 0.5, 0.4), 0.55, F + 0.32, -0.08, grp);
    const my = TOP + 0.36;
    box(0.22, 0.015, 0.2, legMat, 0, TOP + 0.008, -0.2, grp);
    box(0.05, 0.3, 0.03, legMat, 0, TOP + 0.16, -0.24, grp);
    box(0.66, 0.41, 0.04, std('#111214', 0.4, 0.2), 0, my, -0.2, grp);
    const st = opts.screen || genericT;
    add(new THREE.PlaneGeometry(0.62, 0.3875), screenMat(st), 0, my, -0.179, grp);
    box(0.44, 0.02, 0.15, std(0xffffff, 0.6, 0, { map: kbT }), 0, TOP + 0.01, 0.12, grp);
    box(0.06, 0.02, 0.1, std('#1b1d21', 0.4), 0.34, TOP + 0.01, 0.12, grp);
    if (opts.chair !== false) chair(grp, 0, 0.62, Math.PI);
    solidIn(grp, 0, opts.chair !== false ? 0.18 : 0, 1.75, opts.chair !== false ? 1.3 : 0.85, 'desk');
    grp.userData.my = my;
    return grp;
  }
  function chair(parent, x0, z0, face) {
    const c = new THREE.Group(); c.position.set(x0, F, z0); c.rotation.y = face; parent.add(c);
    const fab = std('#23272d', 0.9), metal = std('#6f757c', 0.35, 0.8);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const leg = box(0.3, 0.03, 0.04, metal, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15, c); leg.rotation.y = -a; }
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.38, 12), metal, 0, 0.25, 0, c);
    box(0.5, 0.08, 0.48, fab, 0, 0.47, 0, c);
    box(0.46, 0.55, 0.06, fab, 0, 0.85, 0.24, c).rotation.x = -0.12;
    return c;
  }

  // ================================================================ RECEPTION (x -3..3, z 3..8)
  countdownSign(0, 3 + WT / 2 + 0.04, 0); // above the way out to the corridor, facing reception
  beacon(1.0, F + 2.5, 3.12);
  // entrance: glass doors with a lockdown notice
  const glass = new THREE.MeshStandardMaterial({ color: '#9fc4d8', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 });
  box(2.2, DH, 0.03, glass, 0, F + DH / 2, 8);
  box(0.04, DH, 0.06, std('#5a6068', 0.4, 0.6), 0, F + DH / 2, 8);
  add(new THREE.PlaneGeometry(2.2, DH), new THREE.MeshBasicMaterial({ map: cityT, color: new THREE.Color(0.55, 0.6, 0.7) }), 0, F + DH / 2, 8.25).rotation.y = Math.PI;
  const lockT = canvasTex(600, 260, (x, w, h) => { x.fillStyle = '#7a0d0d'; x.fillRect(0, 0, w, h); T(x, 'BUILDING LOCKED', w / 2, h * 0.38, 62, '#fff', 800, 'center'); T(x, 'Cyber incident in progress', w / 2, h * 0.72, 36, '#ffd0d0', 500, 'center'); });
  onWall(0.7, 0.3, new THREE.MeshBasicMaterial({ map: lockT, color: new THREE.Color(1.2, 1.2, 1.2) }), -0.55, F + 1.5, 8 - 0.03, Math.PI);
  // reception counter on the west side, with the reception PC
  const rc = new THREE.Group(); rc.position.set(-1.9, 0, 5.6); g.add(rc);
  box(0.7, 1.05, 2.6, std('#e8e4dc', 0.5), 0, F + 0.525, 0, rc);
  box(0.82, 0.05, 2.72, std('#3b2d22', 0.4), 0, F + 1.07, 0, rc);
  const logoT = canvasTex(1024, 300, (x, w, h) => { x.fillStyle = '#1d4fb8'; x.fillRect(0, 0, w, h); T(x, 'NORTHGATE', w / 2, h * 0.42, 120, '#fff', 800, 'center'); T(x, 'T E C H', w / 2, h * 0.8, 52, '#9cc4ff', 600, 'center'); });
  add(new THREE.PlaneGeometry(1.6, 0.47), new THREE.MeshStandardMaterial({ map: logoT, roughness: 0.6 }), 0.352, F + 0.62, 0, rc).rotation.y = Math.PI / 2;
  const recScreenT = canvasTex(800, 500, (x, w, h) => drawLockScreen(x, w, h, 'Lee Turner'));
  const rpc = new THREE.Group(); rpc.position.set(-2.2, F + 1.1, 5.3); rpc.rotation.y = -Math.PI / 2 + 0.5; g.add(rpc);
  box(0.66, 0.41, 0.04, std('#111214', 0.4, 0.2), 0, 0.36, 0, rpc);
  add(new THREE.PlaneGeometry(0.62, 0.3875), screenMat(recScreenT), 0, 0.36, 0.021, rpc);
  box(0.05, 0.16, 0.03, legMat, 0, 0.08, -0.03, rpc);
  ransomScreens.push(recScreenT);
  solid(-2.4, 4.2, -1.45, 7.0, 'counter');
  chair(g, -2.55, 5.6, -Math.PI / 2);
  clock(-3 + WT / 2, 5.6, Math.PI / 2);
  // TV news on the east wall, sofa below it
  const tvT = canvasTex(640, 360, (x, w, h) => A.drawTV(x, w, h, 0));
  const tvG = new THREE.Group(); tvG.position.set(3 - WT / 2, F + 1.75, 5.4); tvG.rotation.y = -Math.PI / 2; g.add(tvG);
  box(1.3, 0.76, 0.06, dark, 0, 0, 0.03, tvG);
  add(new THREE.PlaneGeometry(1.24, 0.7), new THREE.MeshBasicMaterial({ map: tvT, color: new THREE.Color(0.9, 0.9, 0.9) }), 0, 0, 0.062, tvG);
  hitbox('tv', 1.35, 0.8, 0.14, 0, 0, 0.08, 0, tvG);
  const sofa = new THREE.Group(); sofa.position.set(2.45, F, 5.4); g.add(sofa);
  const fabric = std('#2c5a7a', 0.9);
  box(0.8, 0.42, 2.0, fabric, 0, 0.21, 0, sofa); box(0.2, 0.5, 2.0, fabric, 0.32, 0.62, 0, sofa);
  box(0.8, 0.6, 0.18, fabric, 0, 0.3, -1.0, sofa); box(0.8, 0.6, 0.18, fabric, 0, 0.3, 1.0, sofa);
  solid(2.0, 4.3, 2.94, 6.5, 'sofa');
  const ct = add(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 32), std('#3b2d22', 0.4), 1.25, F + 0.45, 5.4); void ct;
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.43, 12), legMat, 1.25, F + 0.215, 5.4);
  solid(0.8, 4.95, 1.7, 5.85, 'table');
  for (let i = 0; i < 3; i++) box(0.24, 0.01, 0.3, std(['#c3262c', '#1d4fb8', '#f2f2ee'][i], 0.6), 1.2 + i * 0.04, F + 0.48 + i * 0.012, 5.35 + i * 0.05).rotation.y = i * 0.4;
  plant(-2.55, 7.55); plant(2.55, 7.55, 0.9); plant(2.55, 3.45, 0.85);
  shadow(2.45, 5.4, 1.2, 2.4); shadow(-1.9, 5.6, 1.2, 3.0); shadow(1.25, 5.4, 1.1, 1.1);

  // ================================================================ CORRIDOR (x -5..9, z 1..3)
  // the server room door, keypad and sign, on the corridor side of the z = 1 wall
  const frameMat = std('#5a6068', 0.5, 0.6);
  box(0.08, DH, 0.16, frameMat, 6.46, F + DH / 2, 1);
  box(0.08, DH, 0.16, frameMat, 7.54, F + DH / 2, 1);
  box(1.16, 0.08, 0.16, frameMat, 7, F + DH - 0.04, 1);
  const door = new THREE.Group(); door.position.set(6.53, F, 1.0); g.add(door);
  const doorMat = std('#2b3a46', 0.55, 0.35);
  const doorPanel = box(0.94, 2.07, 0.05, doorMat, 0.47, 1.035, 0, door);
  occluders.push(doorPanel);
  add(new THREE.PlaneGeometry(0.5, 0.3), texMat(500, 300, A.drawDoorSign), 0.47, 1.6, 0.027, door);
  box(0.5, 0.18, 0.01, std('#9aa1aa', 0.35, 0.8), 0.47, 0.12, 0.027, door);
  const lever = new THREE.Group(); lever.position.set(0.84, 1.02, 0.05); door.add(lever);
  box(0.06, 0.06, 0.04, std('#c9ced4', 0.25, 0.9), 0, 0, 0, lever);
  box(0.14, 0.025, 0.025, std('#c9ced4', 0.25, 0.9), -0.06, 0, 0.03, lever);
  const doorSolid = solid(6.5, 0.94, 7.5, 1.06, 'door');
  const keypadT = canvasTex(320, 480, (x, w, h) => A.drawKeypadFace(x, w, h, '', ''));
  box(0.19, 0.27, 0.035, std('#6d737a', 0.4, 0.7), 7.85, F + 1.35, 1 + WT / 2 + 0.018);
  add(new THREE.PlaneGeometry(0.17, 0.255), new THREE.MeshStandardMaterial({ map: keypadT, roughness: 0.5, emissive: 0xffffff, emissiveMap: keypadT, emissiveIntensity: 0.25 }), 7.85, F + 1.35, 1 + WT / 2 + 0.037);
  countdownSign(7, 1 + WT / 2 + 0.04, 0);
  beacon(7.85, F + 2.5, 1 + WT / 2 + 0.07);
  hitbox('door', 1.0, 2.1, 0.2, 7, F + 1.05, 1.1);
  hitbox('keypad', 0.32, 0.42, 0.18, 7.85, F + 1.35, 1.13);
  // posters, fire point, water cooler
  onWall(0.62, 0.88, texMat(600, 850, A.drawPosterClick), 4.6, F + 1.55, 3 - WT / 2, Math.PI);
  onWall(0.6, 0.85, texMat(600, 850, A.drawPosterLock), -2.2, F + 1.55, 3 - WT / 2, Math.PI);
  onWall(0.6, 0.85, texMat(600, 850, A.drawPosterClick), -1.2, F + 1.55, 1 + WT / 2, 0);
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.52, 24), std('#c41e1e', 0.35, 0.2), 5.6, F + 0.45, 1.2);
  add(new THREE.CylinderGeometry(0.03, 0.05, 0.08, 16), std('#151515', 0.5), 5.6, F + 0.75, 1.2);
  onWall(0.2, 0.2, texMat(200, 200, (x, w, h) => { x.fillStyle = '#c41e1e'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '700 30px Arial'; x.textAlign = 'center'; x.fillText('FIRE', w / 2, 80); x.fillText('EXT.', w / 2, 130); }), 5.6, F + 1.35, 1 + WT / 2, 0);
  solid(5.45, 1.05, 5.75, 1.35, 'ext');
  const wc = new THREE.Group(); wc.position.set(8.7, F, 2.6); g.add(wc);
  box(0.32, 0.95, 0.32, white, 0, 0.475, 0, wc);
  add(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 24), new THREE.MeshStandardMaterial({ color: '#7fc3ff', roughness: 0.05, transparent: true, opacity: 0.55 }), 0, 1.16, 0, wc);
  solid(8.5, 2.4, 8.94, 2.94, 'cooler');
  plant(-4.6, 2.6, 0.8);
  // a bench outside the meeting room's corridor wall
  box(1.4, 0.06, 0.4, deskMat, -1.8, F + 0.45, 2.65); box(1.3, 0.42, 0.05, legMat, -1.8, F + 0.21, 2.65);
  solid(-2.55, 2.4, -1.05, 2.94, 'bench');

  // ================================================================ OPEN OFFICE (x -9..1, z -8..1)
  const screens = {};
  screens.alex = canvasTex(800, 500); screens.sam = canvasTex(800, 500);
  // Alex's desk on the west wall, facing east
  const deskA = desk(-9 + WT / 2 + 0.42, -1.9, Math.PI / 2, { screen: screens.alex });
  hitbox('alexPC', 0.8, 0.6, 0.3, 0, deskA.userData.my, -0.2, 0, deskA);
  // phone, cipher wheel and a mug on Alex's desk
  const phoneG = new THREE.Group(); phoneG.position.set(-0.55, TOP, 0.15); phoneG.rotation.y = 0.3; deskA.add(phoneG);
  box(0.22, 0.06, 0.2, std('#1e2024', 0.5), 0, 0.03, 0, phoneG).rotation.x = 0.15;
  box(0.22, 0.05, 0.05, std('#1e2024', 0.5), 0, 0.08, -0.07, phoneG);
  box(0.06, 0.003, 0.05, new THREE.MeshBasicMaterial({ color: hdr('#7fd0ff', 1.3) }), 0.05, 0.066, 0.04, phoneG);
  hitbox('phone', 0.38, 0.34, 0.36, -0.55, TOP + 0.1, 0.15, 0, deskA);
  const wheelT = canvasTex(512, 512, (x, w, h) => A.drawCipherWheel(x, w, h, 0));
  const wheel = new THREE.Group(); wheel.position.set(0.58, TOP, 0.12); wheel.rotation.y = -0.35; deskA.add(wheel);
  const disc = add(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 48), [std('#8a6a35', 0.6), new THREE.MeshStandardMaterial({ map: wheelT, roughness: 0.6, emissive: 0xffffff, emissiveMap: wheelT, emissiveIntensity: 0.12 }), std('#8a6a35', 0.6)], 0, 0.16, 0, wheel);
  disc.rotation.x = Math.PI / 2 - 0.35;
  box(0.06, 0.16, 0.04, std('#5d4523', 0.6), 0, 0.08, -0.06, wheel);
  hitbox('wheel', 0.38, 0.38, 0.38, 0.58, TOP + 0.16, 0.12, 0, deskA);
  add(new THREE.CylinderGeometry(0.042, 0.038, 0.1, 24), std('#e8e4dc', 0.3), 0.3, TOP + 0.05, 0.25, deskA);
  // Sam's desk further along the west wall, with the photo; the certificate hangs above it
  const deskB = desk(-9 + WT / 2 + 0.42, -5.3, Math.PI / 2, { screen: screens.sam });
  hitbox('samPC', 0.8, 0.6, 0.3, 0, deskB.userData.my, -0.2, 0, deskB);
  const sticky = add(new THREE.PlaneGeometry(0.085, 0.085), texMat(256, 256, A.drawSticky), 0.27, deskB.userData.my - 0.17, -0.177, deskB); sticky.rotation.z = 0.08;
  const photo = new THREE.Group(); photo.position.set(-0.58, TOP, 0.05); photo.rotation.y = 0.25; deskB.add(photo);
  box(0.26, 0.21, 0.02, std('#2b1d12', 0.5), 0, 0.11, 0, photo).rotation.x = -0.15;
  add(new THREE.PlaneGeometry(0.22, 0.17), texMat(800, 620, A.drawPhoto), 0, 0.112, 0.012, photo).rotation.x = -0.15;
  hitbox('photo', 0.38, 0.32, 0.36, -0.58, TOP + 0.11, 0.05, 0, deskB);
  for (let i = 0; i < 3; i++) box(0.17, 0.035, 0.24, std(['#1d4fb8', '#a4262c', '#e0a400'][i], 0.6), 0.6, TOP + 0.018 + i * 0.036, 0.05, deskB).rotation.y = i * 0.15;
  const certG = onWall(0.56, 0.4, texMat(1200, 860, A.drawCert), -9 + WT / 2, F + 1.75, -5.3, Math.PI / 2, std('#c9a85c', 0.35, 0.7));
  hitbox('cert', 0.66, 0.5, 0.14, 0, 0, 0.07, 0, certG);
  clock(-9 + WT / 2, -3.6, Math.PI / 2);
  onWall(0.6, 0.85, texMat(600, 850, A.drawPosterLock), -9 + WT / 2, F + 1.6, -7.0, Math.PI / 2);
  // two islands of four desks for the rest of the team
  for (const [iz] of [[-5.6], [-2.2]]) {
    for (const ix of [-4.9, -3.1]) { desk(ix, iz + 0.4, 0, { chair: false, pedestal: false }); desk(ix, iz - 0.4, Math.PI, { chair: false, pedestal: false }); }
    for (const ix of [-4.9, -3.1]) { chair(g, ix, iz + 1.05, Math.PI + 0.2); chair(g, ix, iz - 1.05, 0.15); }
    solid(-5.8, iz - 1.35, -2.2, iz + 1.35, 'island');
    shadow(-4.0, iz, 4.2, 2.6);
    const scr = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.4, 0.03), std('#5f7f8f', 0.9)); scr.position.set(-4.0, TOP + 0.2, iz); g.add(scr);
  }
  // windows along the north wall, a bookshelf and filing cabinets, plants
  for (const wx of [-7.4, -4.0, -0.8]) windowOnWall(wx, -8 + WT / 2, 0);
  const bs = new THREE.Group(); bs.position.set(-0.4, F, 1 - WT / 2 - 0.19); bs.rotation.y = Math.PI; g.add(bs);
  const shelfMat = std('#6e5236', 0.6), bindT = canvasTex(1024, 256, A.drawBinders);
  box(0.95, 1.9, 0.02, shelfMat, 0, 0.95, -0.17, bs);
  box(0.02, 1.9, 0.36, shelfMat, -0.465, 0.95, 0, bs); box(0.02, 1.9, 0.36, shelfMat, 0.465, 0.95, 0, bs);
  for (let i = 0; i < 5; i++) { box(0.93, 0.025, 0.36, shelfMat, 0, 0.02 + i * 0.44, 0, bs); if (i < 4) add(new THREE.PlaneGeometry(0.9, 0.36), std(0xffffff, 0.7, 0, { map: bindT }), 0, 0.22 + i * 0.44, 0.12, bs); }
  solid(-0.9, 0.5, 0.1, 0.94, 'shelf');
  const cab = new THREE.Group(); cab.position.set(1 - WT / 2 - 0.27, F, -1.4); cab.rotation.y = -Math.PI / 2; g.add(cab);
  for (const cz of [-0.33, 0.33]) {
    box(0.6, 1.32, 0.5, std('#8c9298', 0.45, 0.6), cz, 0.66, 0, cab);
    for (let i = 0; i < 4; i++) box(0.46, 0.3, 0.01, std('#7a8086', 0.4, 0.6), cz, 0.17 + i * 0.32, 0.251, cab);
  }
  solid(0.38, -2.05, 0.94, -0.75, 'cabinet');
  plant(-8.55, -7.55); plant(0.55, -7.55, 0.9); plant(-8.55, 0.55, 0.85);
  shadow(-8.5, -1.9, 1.3, 2.3); shadow(-8.5, -5.3, 1.3, 2.3);

  // ================================================================ MEETING ROOM (x 1..9, z -8..-3)
  const mt = new THREE.Group(); mt.position.set(5.4, F, -5.6); g.add(mt);
  box(3.4, 0.05, 1.3, deskMat, 0, 0.74, 0, mt);
  for (const lx of [-1.4, 1.4]) box(0.08, 0.72, 0.9, legMat, lx, 0.36, 0, mt);
  for (const cx of [-1.1, -0.35, 0.4, 1.15]) { chair(mt, cx, -0.95, 0.05); chair(mt, cx, 0.95, Math.PI - 0.05); }
  solid(3.4, -6.9, 7.4, -4.3, 'table');
  shadow(5.4, -5.6, 4.4, 2.6);
  // conference phone and laptops on the table
  add(new THREE.CylinderGeometry(0.14, 0.17, 0.05, 3), dark, 5.4, F + 0.79, -5.6);
  for (const [lx, lz, r] of [[4.3, -5.95, 0.2], [6.3, -5.3, Math.PI - 0.15]]) { const lp = box(0.34, 0.015, 0.24, std('#9aa1aa', 0.3, 0.7), lx, F + 0.775, lz); lp.rotation.y = r; }
  // whiteboard on the east wall
  const wbT = canvasTex(2000, 1200, A.drawWhiteboard);
  const wbG = onWall(2.0, 1.2, new THREE.MeshStandardMaterial({ map: wbT, roughness: 0.55, emissive: 0xffffff, emissiveMap: wbT, emissiveIntensity: 0.08 }), 9 - WT / 2, F + 1.55, -5.6, -Math.PI / 2, std('#b8bec4', 0.3, 0.8));
  box(1.2, 0.03, 0.07, std('#b8bec4', 0.3, 0.8), 0, -0.62, 0.05, wbG);
  hitbox('whiteboard', 2.1, 1.3, 0.14, 0, 0, 0.07, 0, wbG);
  // windows on the north wall; the USB stick is on the left-hand sill
  windowOnWall(2.6, -8 + WT / 2, 0); windowOnWall(5.4, -8 + WT / 2, 0); windowOnWall(8.0, -8 + WT / 2, 0, 1.3);
  const rad = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#efefec'; x.fillRect(0, 0, w, h); for (let i = 6; i < w; i += 14) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(i, 0, 3, h); } });
  box(1.4, 0.55, 0.1, std(0xffffff, 0.5, 0, { map: rad }), 5.4, F + 0.42, -8 + WT / 2 + 0.08);
  const usb = new THREE.Group(); usb.position.set(2.35, F + 0.92, -8 + WT / 2 + 0.2); usb.rotation.y = -0.4; usb.scale.setScalar(1.7); g.add(usb);
  box(0.11, 0.016, 0.035, std('#1d4fb8', 0.35), 0, 0, 0, usb);
  box(0.025, 0.01, 0.022, std('#c9ced4', 0.25, 0.9), 0.066, 0, 0, usb);
  const usbT = canvasTex(256, 96, A.drawUSB);
  add(new THREE.PlaneGeometry(0.09, 0.03), new THREE.MeshStandardMaterial({ map: usbT, roughness: 0.8, emissive: 0xffffff, emissiveMap: usbT, emissiveIntensity: 0.15 }), -0.005, 0.0085, 0, usb).rotation.x = -Math.PI / 2;
  const usbLed = box(0.01, 0.006, 0.01, new THREE.MeshBasicMaterial({ color: hdr('#ff3030', 4) }), -0.045, 0.01, 0.01, usb);
  hitbox('usb', 0.5, 0.3, 0.34, 2.35, F + 0.98, -8 + WT / 2 + 0.2);
  clock(2.6, -3 - WT / 2, Math.PI);
  plant(8.55, -3.45, 0.9); plant(1.45, -3.45, 0.8);
  // a wall screen for presentations, on the south wall
  const presT = canvasTex(800, 450, (x, w, h) => { x.fillStyle = '#0f2a4a'; x.fillRect(0, 0, w, h); T(x, 'Q3 Security Review', 40, 70, 48, '#fff', 700); ['Phishing reports: up 40%', 'Patch backlog: 12 servers', 'MFA roll-out: 68% done', 'Next: incident response drill'].forEach((s, i) => T(x, '•  ' + s, 60, 170 + i * 62, 32, '#cfe0f5', 400)); });
  onWall(1.6, 0.9, new THREE.MeshBasicMaterial({ map: presT, color: new THREE.Color(0.85, 0.85, 0.85) }), 6.2, F + 1.6, -3 - WT / 2, Math.PI, dark);

  // ================================================================ KITCHEN AND PRINTERS (x 1..5, z -3..1)
  const pc = new THREE.Group(); pc.position.set(1 + WT / 2 + 0.3, F, -1.7); pc.rotation.y = Math.PI / 2; g.add(pc);
  box(0.62, 0.72, 0.5, std('#d9d6cf', 0.6), 0, 0.36, 0, pc);
  box(0.52, 0.3, 0.42, std('#e9e8e4', 0.5), 0, 0.87, 0, pc);
  box(0.36, 0.02, 0.2, dark, 0, 1.03, 0.0, pc);
  box(0.12, 0.04, 0.005, new THREE.MeshBasicMaterial({ color: hdr('#3ad1ff', 1.2) }), 0.16, 0.95, 0.213, pc);
  const printT = canvasTex(850, 1100, A.drawPrintout);
  const sheet = add(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ map: printT, roughness: 0.9, emissive: 0xffffff, emissiveMap: printT, emissiveIntensity: 0.1 }), 0, 1.045, 0.12, pc);
  sheet.rotation.x = -Math.PI / 2 + 0.25;
  hitbox('printer', 0.7, 0.6, 0.6, 0, 0.95, 0, 0, pc);
  solid(1.05, -2.05, 1.7, -1.35, 'printer');
  // notice board (asset register) on the north wall
  const noticeT = canvasTex(1600, 1000, A.drawNotice);
  const nbG = onWall(1.2, 0.75, new THREE.MeshStandardMaterial({ map: noticeT, roughness: 0.9, emissive: 0xffffff, emissiveMap: noticeT, emissiveIntensity: 0.1 }), 3.3, F + 1.75, -3 + WT / 2, 0, std('#6b4a2a', 0.7));
  hitbox('notice', 1.25, 0.8, 0.14, 0, 0, 0.07, 0, nbG);
  // kitchen counter along the east wall: kettle, microwave, fridge
  const kc = new THREE.Group(); kc.position.set(5 - WT / 2 - 0.3, F, -1.3); g.add(kc);
  box(0.6, 0.9, 2.6, std('#e5e1d8', 0.5), 0, 0.45, 0, kc);
  box(0.64, 0.04, 2.64, std('#2a2d31', 0.3, 0.2), 0, 0.92, 0, kc);
  box(0.36, 0.22, 0.5, dark, 0, 1.05, -0.6, kc);
  add(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 20), std('#c9ced4', 0.25, 0.9), 0, 1.05, 0.3, kc);
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.042, 0.038, 0.1, 20), std(['#c3262c', '#e8e4dc', '#1d4fb8', '#2a9d4a'][i], 0.3), -0.1, 0.99, 0.6 + i * 0.12, kc);
  box(0.66, 1.8, 0.66, std('#e9e9e6', 0.35, 0.2), 0, 0.9, 1.75, kc);
  solid(4.3, -2.7, 4.94, 0.84, 'counter');
  clock(1 + WT / 2, 0.2, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 32), std('#e8e4dc', 0.4), 2.9, F + 0.74, -1.2);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 12), legMat, 2.9, F + 0.36, -1.2);
  solid(2.5, -1.6, 3.3, -0.8, 'table');
  shadow(2.9, -1.2, 1.0, 1.0); shadow(4.6, -1.3, 0.9, 3.0); shadow(1.4, -1.7, 0.9, 0.9);

  // ================================================================ SERVER ROOM (x 5..9, z -3..1)
  const sr = new THREE.Group(); g.add(sr);
  const rackFaceT = canvasTex(256, 1024, (x, w, h) => A.drawRackFace(x, w, h, 0, rng(1)));
  const rackFace2 = canvasTex(256, 1024, (x, w, h) => A.drawRackFace(x, w, h, 0, rng(3)));
  function rack(x, z, ry, tex) {
    const r = new THREE.Group(); r.position.set(x, F, z); r.rotation.y = ry; sr.add(r);
    box(0.64, 2.0, 0.95, std('#121418', 0.5, 0.4), 0, 1.0, 0, r);
    add(new THREE.PlaneGeometry(0.58, 1.92), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.15, 1.15, 1.15) }), 0, 1.0, 0.476, r);
    add(new THREE.PlaneGeometry(0.6, 1.94), new THREE.MeshStandardMaterial({ color: '#0a1218', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.35 }), 0, 1.0, 0.48, r);
    solidIn(r, 0, 0, 0.66, 0.97, 'rack');
    return r;
  }
  const rackA = rack(8.4, -2.2, -Math.PI / 2, rackFaceT); rack(8.4, -1.1, -Math.PI / 2, rackFace2);
  rack(5.6, -2.2, Math.PI / 2, rackFace2); rack(5.6, -1.1, Math.PI / 2, rackFaceT);
  hitbox('rack', 1.8, 2.0, 0.2, 0.55, 1.0, 0.5, 0, rackA); // both east racks (local x runs along the row)
  // attack monitor screen on a stand by the east racks
  const monT = canvasTex(800, 500, (x, w, h) => { x.fillStyle = '#04100a'; x.fillRect(0, 0, w, h); T(x, 'ATTACK MONITOR', w / 2, h / 2, 64, '#9dffb0', 800, 'center'); });
  const mon = new THREE.Group(); mon.position.set(8.55, F + 1.45, -0.05); mon.rotation.y = -Math.PI / 2 - 0.35; sr.add(mon);
  box(0.66, 0.41, 0.04, std('#111214', 0.4, 0.2), 0, 0, 0, mon);
  add(new THREE.PlaneGeometry(0.62, 0.3875), screenMat(monT, 1.1), 0, 0, 0.021, mon);
  box(0.05, 1.45, 0.05, legMat, 0, -0.72, -0.03, mon);
  hitbox('rack', 0.7, 0.5, 0.2, 0, 0, 0.05, 0, mon);
  solid(8.4, -0.25, 8.7, 0.15, 'stand');
  // kill switch console on the north wall
  const ksT = canvasTex(512, 320, (x, w, h) => { x.fillStyle = '#04100a'; x.fillRect(0, 0, w, h); T(x, 'KILL SWITCH', w / 2, h * 0.35, 64, '#ff4d4d', 800, 'center'); T(x, 'NETWORK ISOLATION', w / 2, h * 0.65, 34, '#9dffb0', 700, 'center'); });
  const ks = new THREE.Group(); ks.position.set(7.0, F + 1.45, -3 + WT / 2); sr.add(ks);
  box(0.9, 0.6, 0.06, std('#15181c', 0.4, 0.5), 0, 0, 0.03, ks);
  add(new THREE.PlaneGeometry(0.82, 0.5), new THREE.MeshBasicMaterial({ map: ksT, color: new THREE.Color(1.2, 1.2, 1.2) }), 0, 0, 0.062, ks);
  const killSwitch = box(0.2, 0.2, 0.08, new THREE.MeshBasicMaterial({ color: hdr('#ff3030', 1.6) }), 0, -0.5, 0.08, ks);
  hitbox('kill', 1.0, 1.0, 0.2, 0, -0.15, 0.1, 0, ks);
  // cable trays overhead
  for (const tx of [5.6, 8.4]) box(0.3, 0.05, 4, std('#4c5258', 0.5, 0.6), tx, C - 0.25, -1);

  g.updateMatrixWorld(true);

  // ---------------------------------------------------------------- dynamic state
  let mood = 'lockdown', doorOpen = 0, rackClock = 0, clockClock = 0, tvClock = 0;
  const R = rng(77);
  const api = {
    hit, occluders, colliders, screens, door, doorSolid, tvT,
    setMood(m) { mood = m; },
    // the server room door: stops blocking sight and walking once the code is right
    openDoor() { const i = occluders.indexOf(doorPanel); if (i >= 0) occluders.splice(i, 1); const k = colliders.indexOf(doorSolid); if (k >= 0) colliders.splice(k, 1); },
    setSign(text, col) { redraw(signT, (x, w, h) => A.drawSign(x, w, h, text, col)); },
    setKeypad(entry, state) { redraw(keypadT, (x, w, h) => A.drawKeypadFace(x, w, h, entry, state)); },
    setWheel(shift) { redraw(wheelT, (x, w, h) => A.drawCipherWheel(x, w, h, shift)); },
    setUSB(v) { usb.visible = v; const i = hit.findIndex((h) => h.userData.id === 'usb'); if (!v && i >= 0) hit.splice(i, 1); },
    ransom() { for (const t of ransomScreens) redraw(t, (x, w, h) => A.drawRansom(x, w, h)); redraw(genericT, (x, w, h) => A.drawRansom(x, w, h)); },
    update(dt, t) {
      const ok = mood === 'won';
      const lightK = ok ? 1.15 : mood === 'lost' ? 0.25 : 0.62;
      lights.forEach((o) => { o.L.intensity += (o.k * lightK - o.L.intensity) * Math.min(1, dt * 2); });
      panelMat.color.copy(hdr('#fff6e8', 0.3 + 1.3 * lightK));
      const pulse = Math.max(0, Math.sin(t * 4.2));
      alarm.color.set(ok ? 0x30ff70 : 0xff2a1a);
      alarm.intensity = ok ? 1.5 : mood === 'lost' ? 5 : 3.2 * pulse * pulse;
      beaconMat.color.copy(ok ? hdr('#30ff70', 2.5) : hdr('#ff2a1a', 0.4 + 2.4 * pulse));
      beacons.forEach((b) => { b.rotation.y += dt * 4; });
      if (ok || mood === 'open') doorOpen = Math.min(1, doorOpen + dt * 0.45);
      door.rotation.y = 1.75 * (1 - Math.pow(1 - doorOpen, 3)); // swings into the server room
      lever.rotation.z = doorOpen > 0 && doorOpen < 0.2 ? -0.5 : 0;
      killSwitch.material.color.copy(ok ? hdr('#30ff70', 1.8) : hdr('#ff3030', 0.6 + pulse));
      rackClock += dt; clockClock += dt;
      if (rackClock > 0.4) { rackClock = 0; redraw(rackFaceT, (x, w, h) => A.drawRackFace(x, w, h, t, R)); }
      tvClock += dt; if (tvClock > 0.1) { tvClock = 0; redraw(tvT, (x, w, h) => A.drawTV(x, w, h, t)); }
      usbLed.visible = Math.sin(t * 5) > 0;
      if (clockClock > 1) { clockClock = 0; redraw(clockT, (x, w, h) => A.drawClock(x, w, h, new Date())); }
    },
  };
  return api;
}

// a locked Windows-style screen for the PCs nobody is using
function drawLockScreen(x, w, h, who) {
  const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0b3a6e'); gr.addColorStop(1, '#1f6fb2');
  x.fillStyle = gr; x.fillRect(0, 0, w, h);
  T(x, '09:14', w / 2, h * 0.32, h * 0.2, '#fff', 300, 'center');
  fitT(x, who, w / 2, h * 0.58, w * 0.8, h * 0.07, '#e8f1fb', 600, 'center');
  rr(x, w * 0.3, h * 0.68, w * 0.4, h * 0.09, 8, 'rgba(255,255,255,0.18)');
  T(x, 'Locked', w / 2, h * 0.725, h * 0.05, '#ffffff', 400, 'center', UI);
}
