// The inside of the gatehouse: painted walls with posters, carpet tiles, strip lights. Scenery only.
import * as THREE from 'three';
import { canvasTex, noiseFill, rng, hdr, rr, fitT, wrap, UI } from './util.js';

const PI = Math.PI, R = 3.5, FLOOR = -1.6, CEIL = 1.9;

function wallTex() {
  return canvasTex(2048, 512, (x, w, h) => {
    const Rn = rng(12);
    noiseFill(x, w, h, '#5a6a72', 8, 3);
    // lower half: dark panelling and skirting
    const py = h * 0.58; x.fillStyle = '#2e3a40'; x.fillRect(0, py, w, h - py);
    for (let i = 0; i < w; i += 128) { x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 3; x.strokeRect(i + 8, py + 12, 112, h - py - 44); }
    x.fillStyle = '#1c2226'; x.fillRect(0, h - 24, w, 24); x.fillStyle = '#8a9498'; x.fillRect(0, py - 6, w, 8);
    // posters and fittings on the upper half
    const poster = (X, bg, title, body, fg = '#fff') => { rr(x, X, 60, 250, 210, 6, bg, '#e8e8e8', 5); fitT(x, title, X + 125, 106, 220, 40, fg, 900, 'center', UI); wrap(x, body, X + 125, 150, 220, 20, 26, fg, 600, UI, 'center'); };
    poster(120, '#a8281e', 'STOP. CHECK.', 'No badge, no entry. No exceptions. Not even for the boss.');
    poster(640, '#1e4a7a', 'ONE PERSON', 'One badge, one person. Do not hold the gate for anyone.');
    poster(1180, '#d8a820', 'IN DOUBT?', 'Phone the host. Use the internal directory, never their number.', '#1a1a1a');
    poster(1700, '#2a6a3a', 'REPORT IT', 'Fake badge? Odd parcel? Pushy visitor? Call security.');
    // key cabinet
    rr(x, 420, 70, 150, 190, 6, '#8a9094', '#3a4044', 4); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = '#c8a040'; x.beginPath(); x.arc(444 + c * 34, 100 + r * 42, 6, 0, 7); x.fill(); x.fillRect(442, 100, 0, 0); x.fillRect(442 + c * 34, 104 + r * 42, 4, 16); }
    // clock
    x.fillStyle = '#f0f0e8'; x.beginPath(); x.arc(1010, 150, 70, 0, 7); x.fill(); x.strokeStyle = '#222'; x.lineWidth = 8; x.stroke();
    for (let k = 0; k < 12; k++) { const a = (k / 12) * PI * 2; x.lineWidth = 4; x.beginPath(); x.moveTo(1010 + Math.cos(a) * 56, 150 + Math.sin(a) * 56); x.lineTo(1010 + Math.cos(a) * 64, 150 + Math.sin(a) * 64); x.stroke(); }
    x.lineWidth = 6; x.beginPath(); x.moveTo(1010, 150); x.lineTo(1010 - 30, 150 - 22); x.moveTo(1010, 150); x.lineTo(1010 + 6, 150 - 50); x.stroke();
    // hi-vis jackets on hooks, a fire extinguisher
    for (const [X, c] of [[1500, '#d8e030'], [1580, '#f08020']]) { x.fillStyle = '#333'; x.fillRect(X + 26, 50, 8, 16); rr(x, X, 64, 60, 150, 12, c); x.fillStyle = '#e8e8e8'; x.fillRect(X, 150, 60, 10); x.fillRect(X, 176, 60, 10); }
    rr(x, 1990 - 60, 300, 44, 130, 16, '#c8201a'); x.fillStyle = '#222'; x.fillRect(1990 - 46, 284, 16, 20);
    for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(0,0,0,${Rn() * 0.05})`; x.fillRect(Rn() * w, Rn() * h, 3, 3); }
  });
}
function carpetTex() {
  return canvasTex(512, 512, (x, w, h) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { noiseFill(x, w, h, '#000', 0, 1); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#2e3a48' : '#354454'; x.fillRect(i * 256, j * 256, 256, 256); }
    const Rn = rng(5); for (let k = 0; k < 9000; k++) { x.fillStyle = `rgba(${Rn() > 0.5 ? 255 : 0},${Rn() > 0.5 ? 255 : 0},${Rn() > 0.5 ? 255 : 0},0.05)`; x.fillRect(Rn() * w, Rn() * h, 2, 2); }
  });
}
function ceilTex() {
  return canvasTex(256, 256, (x, w, h) => { noiseFill(x, w, h, '#b8bcb8', 8, 7); x.strokeStyle = '#8a8e8a'; x.lineWidth = 4; x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); });
}

export function buildRoom() {
  const g = new THREE.Group();
  const wt = wallTex(); wt.wrapS = THREE.RepeatWrapping; wt.repeat.set(-2, 1); // negative: text reads the right way round from inside
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, CEIL - FLOOR, 72, 1, true), new THREE.MeshBasicMaterial({ map: wt, side: THREE.BackSide, color: new THREE.Color(0.62, 0.62, 0.62) }));
  wall.position.y = (CEIL + FLOOR) / 2; wall.rotation.y = 0.5; g.add(wall);
  const ft = carpetTex(); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(6, 6);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.MeshBasicMaterial({ map: ft, color: new THREE.Color(0.7, 0.7, 0.7) })); floor.rotation.x = -PI / 2; floor.position.y = FLOOR; g.add(floor);
  const ct = ceilTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(7, 7);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.MeshBasicMaterial({ map: ct, color: new THREE.Color(0.45, 0.45, 0.45) })); ceil.rotation.x = PI / 2; ceil.position.y = CEIL; g.add(ceil);
  // strip lights
  const tubes = [];
  for (const [lx, lz] of [[-1.2, -1.0], [1.2, -1.0], [-1.2, 1.2], [1.2, 1.2]]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.16), new THREE.MeshBasicMaterial({ color: hdr(0xf4f8ff, 1.5) })); t.position.set(lx, CEIL - 0.03, lz); g.add(t); tubes.push(t);
  }
  // a welcome mat with the site name, in the middle of the floor
  const mat = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 1024, (x, w) => {
    x.fillStyle = '#1a2a44'; x.beginPath(); x.arc(512, 512, 508, 0, 7); x.fill(); x.strokeStyle = '#c8a040'; x.lineWidth = 16; x.beginPath(); x.arc(512, 512, 470, 0, 7); x.stroke();
    fitT(x, 'NORTHGATE', 512, 440, 760, 130, '#e8eef4', 900, 'center', UI); fitT(x, 'DATA CENTRE · GATEHOUSE', 512, 560, 700, 50, '#c8a040', 800, 'center', UI); void w;
  }), color: new THREE.Color(0.75, 0.75, 0.75) }));
  mat.rotation.x = -PI / 2; mat.position.y = FLOOR + 0.01; g.add(mat);
  let alarm = 0;
  return {
    group: g,
    alarm() { alarm = 1; },
    update(dt, t) { alarm = Math.max(0, alarm - dt * 0.35); const k = alarm > 0 ? 0.5 + 0.5 * Math.sin(t * 14) : 0; tubes.forEach((tb) => tb.material.color.setRGB(1.5 + k * 1.5, 1.55 - k * 1.3, 1.6 - k * 1.4)); },
  };
}
