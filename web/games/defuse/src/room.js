// The device chamber: a round concrete bunker. The viewer stands in the middle (eye at the origin, floor at y = -1.6).
// Modules sit round the wall at eye level; the bomb's core glows under a grate in the floor (scenery only).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { canvasTex, redraw, noiseFill, rng, hdr, fitT } from './util.js';
import { MW, MH, drawTimer, drawSerial, drawBatteries, drawIndicator } from './modules.js';

export const F = -1.6, C = 1.7, RW = 3.2, RM = 2.7;
// where everything sits (degrees clockwise from the front)
export const SLOTS = { timer: 0, wires: 30, ind0: 60, button: 90, bat0: 120, keypad: 150, serial: 180, lamps: 210, ind1: 240, radio: 270, bat1: 300, maze: 330 };
const dirOf = (az) => { const r = (az * Math.PI) / 180; return new THREE.Vector3(Math.sin(r), 0, -Math.cos(r)); };

export function buildRoom(world, renderer, bomb, mods) {
  const g = new THREE.Group(); world.add(g);
  const pmrem = new THREE.PMREMGenerator(renderer);
  world.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  world.environmentIntensity = 0.25;
  const std = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const add = (geo, mat, parent = g) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };
  const at = (obj, az, r, y) => { const d = dirOf(az); obj.position.set(d.x * r, y, d.z * r); obj.lookAt(0, y, 0); return obj; };
  const pickables = [], hits = [];

  // ---------------- concrete drum, hazard band, ribs, pipes
  const conc = canvasTex(1024, 512, (x, w, h) => { noiseFill(x, w, h, '#6a6862', 16, 7); const R = rng(3); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(30,28,25,${0.08 + R() * 0.12})`; x.fillRect(R() * w, R() * h, 4 + R() * 120, 2 + R() * 6); } for (let yy = 0; yy < h; yy += 128) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, yy, w, 3); } });
  conc.wrapS = conc.wrapT = THREE.RepeatWrapping; conc.repeat.set(6, 1.5);
  const H = C - F;
  const wall = add(new THREE.CylinderGeometry(RW, RW, H, 96, 1, true), std(0xffffff, 0.95, 0, { map: conc, side: THREE.BackSide })); wall.position.y = F + H / 2;
  const haz = canvasTex(1024, 64, (x, w, h) => { for (let i = -64; i < w + 64; i += 64) { x.fillStyle = (i / 64) % 2 ? '#f2c230' : '#151515'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 0); x.lineTo(i + 32, h); x.lineTo(i - 32, h); x.fill(); } });
  haz.wrapS = THREE.RepeatWrapping; haz.repeat.set(10, 1);
  const band = add(new THREE.CylinderGeometry(RW - 0.01, RW - 0.01, 0.3, 96, 1, true), std(0xffffff, 0.7, 0, { map: haz, side: THREE.BackSide })); band.position.y = F + 0.15;
  const steel = std('#5a6068', 0.45, 0.8), dark = std('#22262a', 0.5, 0.6);
  for (let a = 0; a < 360; a += 30) { const rib = add(new THREE.BoxGeometry(0.22, H, 0.18), dark); at(rib, a + 15, RW - 0.08, F + H / 2); }
  for (const [y, r, col] of [[1.25, 0.07, '#7a2a20'], [1.05, 0.05, '#2a4a6a'], [-1.25, 0.06, '#4a5a3a']]) { const p = add(new THREE.TorusGeometry(RW - 0.18, r, 10, 120), std(col, 0.5, 0.5)); p.rotation.x = Math.PI / 2; p.position.y = y; }

  // ---------------- floor: steel plates, a grate over the device core, cables out to the modules
  const plate = canvasTex(512, 512, (x, w, h) => { noiseFill(x, w, h, '#3a3e42', 10, 2); x.strokeStyle = '#22262a'; x.lineWidth = 4; for (let i = 0; i <= w; i += 128) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } const R = rng(9); for (let i = 0; i < 300; i++) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(R() * w, R() * h, 2, 0, 7); x.fill(); } });
  plate.wrapS = plate.wrapT = THREE.RepeatWrapping; plate.repeat.set(4, 4);
  const floor = add(new THREE.CircleGeometry(RW, 96), std(0xffffff, 0.6, 0.5, { map: plate })); floor.rotation.x = -Math.PI / 2; floor.position.y = F;
  const pit = add(new THREE.CylinderGeometry(1.0, 0.9, 0.6, 48, 1, true), std('#151719', 0.6, 0.6, { side: THREE.BackSide })); pit.position.y = F - 0.3;
  const coreMat = new THREE.MeshBasicMaterial({ color: hdr('#ff3020', 2.5) });
  const core = add(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 32), coreMat); core.position.y = F - 0.35;
  const coreRing = add(new THREE.TorusGeometry(0.6, 0.05, 10, 48), std('#2a2e33', 0.4, 0.8)); coreRing.rotation.x = Math.PI / 2; coreRing.position.y = F - 0.12;
  const grate = canvasTex(512, 512, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = '#3a3e44'; x.lineWidth = 10; for (let i = 0; i <= w; i += 40) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } x.strokeStyle = '#f2c230'; x.lineWidth = 24; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 12, 0, 7); x.stroke(); });
  const gr = add(new THREE.CircleGeometry(1.0, 64), new THREE.MeshStandardMaterial({ map: grate, transparent: true, roughness: 0.5, metalness: 0.7 })); gr.rotation.x = -Math.PI / 2; gr.position.y = F + 0.005;
  const coreLight = new THREE.PointLight(0xff3020, 2.5, 0, 2); coreLight.position.set(0, F + 0.2, 0); g.add(coreLight);
  for (const k of ['wires', 'button', 'keypad', 'lamps', 'radio', 'maze']) { // cables from the core to each module
    const a = SLOTS[k], d = dirOf(a), d2 = dirOf(a + 4);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(d.x * 0.7, F + 0.02, d.z * 0.7), new THREE.Vector3(d2.x * 1.8, F + 0.03, d2.z * 1.8), new THREE.Vector3(d.x * (RM - 0.1), F + 0.03, d.z * (RM - 0.1)), new THREE.Vector3(d.x * (RM + 0.05), F + 0.5, d.z * (RM + 0.05)), new THREE.Vector3(d.x * (RM + 0.05), -0.6, d.z * (RM + 0.05))]);
    add(new THREE.TubeGeometry(curve, 40, 0.03, 8), std(['#c42020', '#2050c8', '#d4a020', '#20a050'][a / 30 % 4 | 0], 0.5));
  }

  // ---------------- ceiling: ring light and rotating beacons
  const ceil = add(new THREE.CircleGeometry(RW, 96), std('#2a2c2e', 0.9)); ceil.rotation.x = Math.PI / 2; ceil.position.y = C;
  const ringMat = new THREE.MeshBasicMaterial({ color: hdr('#e8f0ff', 1.4) });
  const ring = add(new THREE.TorusGeometry(1.6, 0.04, 8, 96), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = C - 0.05;
  const fills = [];
  for (let i = 0; i < 4; i++) { const L = new THREE.PointLight(0xdfe8ff, 3, 0, 2); const d = dirOf(i * 90 + 45); L.position.set(d.x * 1.6, C - 0.5, d.z * 1.6); g.add(L); fills.push(L); }
  const hemi = new THREE.HemisphereLight(0x8090a0, 0x202020, 0.25); g.add(hemi);
  const beacon = new THREE.Group(); beacon.position.set(0, C - 0.15, 0); g.add(beacon);
  add(new THREE.CylinderGeometry(0.14, 0.18, 0.2, 24), new THREE.MeshBasicMaterial({ color: hdr('#ff2020', 2) })).position.set(0, C - 0.12, 0);
  const beams = [0, Math.PI].map((r) => { const s = new THREE.SpotLight(0xff1a10, 30, 0, 0.32, 0.5, 2); s.position.set(0, 0, 0); const tgt = new THREE.Object3D(); tgt.position.set(Math.sin(r) * 3, -1.4, Math.cos(r) * 3); beacon.add(s); beacon.add(tgt); s.target = tgt; return s; });

  // ---------------- modules on the wall
  const faces = {};
  for (const k of ['wires', 'button', 'keypad', 'lamps', 'radio', 'maze']) {
    const m = mods[k], grp = new THREE.Group(); g.add(grp); at(grp, SLOTS[k], RM, -0.12);
    add(new THREE.BoxGeometry(1.62, 1.26, 0.14), steel, grp).position.z = -0.08;
    const faceMesh = add(new THREE.PlaneGeometry(1.5, 1.125), new THREE.MeshBasicMaterial({ map: m.tex, color: new THREE.Color(0.92, 0.92, 0.92) }), grp);
    faceMesh.position.z = 0.0; faceMesh.userData = { module: k };
    pickables.push(faceMesh); faces[k] = faceMesh;
    for (const [bx, by] of [[-0.75, 0.57], [0.75, 0.57], [-0.75, -0.57], [0.75, -0.57]]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 12), dark, grp).position.set(bx, by, 0.0);
    const led = add(new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshBasicMaterial({ color: hdr('#ff2020', 3) }), grp); led.position.set(0.66, 0.7, 0.02);
    m.led = led;
  }

  // ---------------- the timer, serial plate, batteries and indicators
  const timerT = canvasTex(1024, 640, (x, w, h) => drawTimer(x, w, h, bomb.minutes * 60, 0, bomb.level, 'armed'));
  const tg = new THREE.Group(); g.add(tg); at(tg, SLOTS.timer, RM, 0.15);
  add(new THREE.BoxGeometry(1.2, 0.8, 0.12), dark, tg).position.z = -0.07;
  add(new THREE.PlaneGeometry(1.1, 0.6875), new THREE.MeshBasicMaterial({ map: timerT, color: new THREE.Color(1.6, 1.6, 1.6) }), tg).position.z = 0.0;
  const fac = new THREE.Group(); g.add(fac); at(fac, SLOTS.timer, RM, -0.55);
  add(new THREE.BoxGeometry(0.5, 0.2, 0.08), dark, fac).position.z = -0.04;
  const facM = add(new THREE.PlaneGeometry(0.46, 0.16), new THREE.MeshBasicMaterial({ map: canvasTex(460, 160, (x, w, h) => { x.fillStyle = '#2a2e33'; x.fillRect(0, 0, w, h); fitT(x, 'FACILITATOR', w / 2, h / 2 + 2, w - 30, 48, '#9aa2aa', 800, 'center'); }) }), fac);
  facM.userData = { id: 'facilitator', label: 'Facilitator menu' }; hits.push(facM);
  const info = (az, w, h, cw, ch, draw, label, y = 0.05) => {
    const grp = new THREE.Group(); g.add(grp); at(grp, az, RM + 0.1, y);
    add(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.06), dark, grp).position.z = -0.035;
    const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTex(cw, ch, draw) }), grp);
    m.userData = { id: label, label }; hits.push(m); return grp;
  };
  info(SLOTS.serial, 0.9, 0.45, 800, 400, (x, w, h) => drawSerial(x, w, h, bomb.info.serial), 'Serial number plate');
  info(SLOTS.bat0, 0.82, 0.44, 600, 320, (x, w, h) => drawBatteries(x, w, h, bomb.info.batteries[0]), 'Power cells');
  info(SLOTS.bat1, 0.82, 0.44, 600, 320, (x, w, h) => drawBatteries(x, w, h, bomb.info.batteries[1]), 'Power cells');
  bomb.info.indicators.forEach((ind, i) => {
    const grp = info(i ? SLOTS.ind1 : SLOTS.ind0, 0.66, 0.27, 440, 180, (x, w, h) => drawIndicator(x, w, h, ind.label, ind.lit), 'Indicator light');
    if (ind.lit) { const led = add(new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshBasicMaterial({ color: hdr('#ffffff', 3) }), grp); led.position.set(-0.165, 0, 0.02); }
  });

  // ---------------- dynamic state
  let mood = 'armed', shake = 0, boomT = -1;
  const boomLight = new THREE.PointLight(0xffa040, 0, 0, 2); boomLight.position.set(0, F + 0.4, 0); g.add(boomLight);
  return {
    g, pickables, hits, faces,
    setMood(m) { mood = m; if (m === 'boom') { boomT = 0; shake = 1.5; } },
    setTimer(secs, strikes, state) { redraw(timerT, (x, w, h) => drawTimer(x, w, h, secs, strikes, bomb.level, state)); },
    strikeShake() { shake = Math.max(shake, 0.35); },
    update(dt, t) {
      beacon.rotation.y += dt * (mood === 'armed' ? 2.4 : 0);
      beams.forEach((b) => { b.intensity += ((mood === 'armed' ? 30 : 0) - b.intensity) * Math.min(1, dt * 4); });
      const pulse = 0.6 + 0.4 * Math.sin(t * (mood === 'armed' ? 4 : 1.5));
      coreMat.color.copy(hdr(mood === 'won' ? '#30ff70' : '#ff3020', mood === 'boom' ? 0.2 : 1.2 + 1.8 * pulse));
      coreLight.color.set(mood === 'won' ? 0x30ff70 : 0xff3020); coreLight.intensity = mood === 'boom' ? 0 : 1 + 2 * pulse;
      const k = mood === 'won' ? 1.6 : mood === 'boom' ? 0.08 : 1;
      fills.forEach((L) => { L.intensity += (2.2 * k - L.intensity) * Math.min(1, dt * 2); });
      ringMat.color.copy(hdr(mood === 'won' ? '#d0ffe0' : '#e8f0ff', mood === 'boom' ? 0.05 : 1.4));
      for (const m of Object.values(mods)) m.led.material.color.copy(hdr(m.offline ? '#202020' : m.solved ? '#30ff70' : '#ff2020', m.offline ? 0.5 : 3));
      if (boomT >= 0) { boomT += dt; boomLight.intensity = boomT < 0.15 ? 400 : Math.max(0, 120 * Math.exp(-(boomT - 0.15) * 1.6)); }
      shake = Math.max(0, shake - dt);
      g.position.set((Math.random() - 0.5) * 0.08 * shake, (Math.random() - 0.5) * 0.06 * shake, (Math.random() - 0.5) * 0.08 * shake);
    },
  };
}
export { MW, MH };
