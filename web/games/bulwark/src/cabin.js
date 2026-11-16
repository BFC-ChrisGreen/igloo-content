// The inside of the turret: riveted walls, pipes, lamps, the gun breech, a shell rack and a compass rose floor that turns with the turret.
import * as THREE from 'three';
import { canvasTex, noiseFill, rng, hdr, fitT, UI, dirAt } from './util.js';

const PI = Math.PI, R = 3.4, FLOOR = -1.6, CEIL = 1.95;
const rad = (d) => (d * PI) / 180;
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.3, ...o });

function plateTex() {
  return canvasTex(1024, 512, (x, w, h) => {
    const Rn = rng(4);
    noiseFill(x, w, h, '#3c4232', 14, 3);
    for (let px = 0; px < w; px += 256) for (let py = 0; py < h; py += 256) {
      x.fillStyle = `rgba(${Rn() > 0.5 ? 255 : 0},${Rn() > 0.5 ? 255 : 0},0,0.03)`; x.fillRect(px, py, 256, 256);
      x.strokeStyle = '#1e2218'; x.lineWidth = 6; x.strokeRect(px + 3, py + 3, 250, 250);
      x.strokeStyle = 'rgba(255,255,230,0.08)'; x.lineWidth = 2; x.strokeRect(px + 7, py + 7, 242, 242);
      for (let k = 0; k < 8; k++) for (const [rx, ry] of [[px + 16 + k * 31, py + 16], [px + 16 + k * 31, py + 240], [px + 16, py + 16 + k * 31], [px + 240, py + 16 + k * 31]]) {
        x.fillStyle = '#1a1d14'; x.beginPath(); x.arc(rx + 1, ry + 2, 6, 0, 7); x.fill(); x.fillStyle = '#6a705a'; x.beginPath(); x.arc(rx, ry, 5, 0, 7); x.fill();
      }
      // rust streaks
      for (let k = 0; k < 3; k++) { const sx = px + Rn() * 256, sy = py + Rn() * 120; const g = x.createLinearGradient(sx, sy, sx, sy + 120); g.addColorStop(0, 'rgba(120,60,20,0.35)'); g.addColorStop(1, 'rgba(120,60,20,0)'); x.fillStyle = g; x.fillRect(sx, sy, 4 + Rn() * 8, 120); }
    }
  });
}
function treadTex() {
  return canvasTex(512, 512, (x, w, h) => {
    noiseFill(x, w, h, '#3a3c3a', 12, 6);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      x.save(); x.translate(i * 32 + 16, j * 32 + 16); x.rotate((i + j) % 2 ? PI / 4 : -PI / 4);
      x.fillStyle = '#56594f'; x.fillRect(-11, -3, 22, 6); x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(-11, 3, 22, 2); x.restore();
    }
  });
}
function roseTex() {
  return canvasTex(1024, 1024, (x, w, h) => {
    const c = w / 2;
    x.fillStyle = '#d8ccaa'; x.beginPath(); x.arc(c, c, c - 4, 0, 7); x.fill();
    const g = x.createRadialGradient(c, c, 50, c, c, c); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(90,70,30,0.35)'); x.fillStyle = g; x.beginPath(); x.arc(c, c, c - 4, 0, 7); x.fill();
    x.strokeStyle = '#6a4a1a'; x.lineWidth = 10; x.beginPath(); x.arc(c, c, c - 10, 0, 7); x.stroke();
    for (let d = 0; d < 360; d += 5) {
      const a = rad(d) - PI / 2, long = d % 30 === 0, r1 = c - 18, r0 = r1 - (long ? 50 : d % 10 === 0 ? 30 : 18);
      x.strokeStyle = '#2a1e10'; x.lineWidth = long ? 6 : 3; x.beginPath(); x.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); x.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); x.stroke();
      if (long) { x.save(); x.translate(c + Math.cos(a) * (r0 - 40), c + Math.sin(a) * (r0 - 40)); x.rotate(a + PI / 2); fitT(x, String(d).padStart(3, '0'), 0, 0, 90, 36, '#2a1e10', 800, 'center', UI); x.restore(); }
    }
    // star
    for (const [d, L, col] of [[0, 330, '#8a1a10'], [90, 260, '#2a1e10'], [180, 260, '#2a1e10'], [270, 260, '#2a1e10'], [45, 170, '#5a4a2a'], [135, 170, '#5a4a2a'], [225, 170, '#5a4a2a'], [315, 170, '#5a4a2a']]) {
      const a = rad(d) - PI / 2;
      x.fillStyle = col; x.beginPath(); x.moveTo(c + Math.cos(a) * L, c + Math.sin(a) * L); x.lineTo(c + Math.cos(a + PI / 2) * 34, c + Math.sin(a + PI / 2) * 34); x.lineTo(c, c); x.closePath(); x.fill();
      x.fillStyle = '#e8dcbc'; x.beginPath(); x.moveTo(c + Math.cos(a) * L, c + Math.sin(a) * L); x.lineTo(c + Math.cos(a - PI / 2) * 34, c + Math.sin(a - PI / 2) * 34); x.lineTo(c, c); x.closePath(); x.fill();
    }
    x.save(); x.translate(c, c - 400); fitT(x, 'N', 0, 0, 120, 110, '#8a1a10', 900, 'center', UI); x.restore();
    x.fillStyle = '#b08a3a'; x.beginPath(); x.arc(c, c, 30, 0, 7); x.fill();
  });
}

export function buildCabin() {
  const g = new THREE.Group();
  const wallT = plateTex(); wallT.wrapS = THREE.RepeatWrapping; wallT.repeat.set(6, 1);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, CEIL - FLOOR, 72, 1, true), std({ map: wallT, side: THREE.BackSide, roughness: 0.75, metalness: 0.35 }));
  wall.position.y = (CEIL + FLOOR) / 2; g.add(wall);
  const fT = treadTex(); fT.wrapS = fT.wrapT = THREE.RepeatWrapping; fT.repeat.set(5, 5);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 72), std({ map: fT, roughness: 0.55, metalness: 0.6 })); floor.rotation.x = -PI / 2; floor.position.y = FLOOR; g.add(floor);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 72), std({ color: 0x23261e, roughness: 0.9 })); ceil.rotation.x = PI / 2; ceil.position.y = CEIL; g.add(ceil);
  // compass rose on the floor, turning with the turret; a fixed brass pointer shows where the gun points
  const rose = new THREE.Mesh(new THREE.CircleGeometry(1.9, 96), std({ map: roseTex(), roughness: 0.5, metalness: 0.15 }));
  rose.rotation.x = -PI / 2; const roseG = new THREE.Group(); roseG.add(rose); roseG.position.y = FLOOR + 0.01; g.add(roseG);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.93, 0.05, 10, 96), std({ color: 0xb08a3a, metalness: 0.9, roughness: 0.3 })); ring.rotation.x = PI / 2; ring.position.y = FLOOR + 0.03; g.add(ring);
  { const tip = dirAt(180).multiplyScalar(2.5), l = dirAt(176).multiplyScalar(2.02), r = dirAt(184).multiplyScalar(2.02), y = FLOOR + 0.03;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([tip.x, y, tip.z, r.x, y, r.z, l.x, y, l.z], 3)); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd8b060, side: THREE.DoubleSide }))); }
  const gunLab = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.24), new THREE.MeshBasicMaterial({ map: canvasTex(512, 128, (x, w, h) => fitT(x, 'GUN POINTS THIS WAY', w / 2, h / 2, w - 20, 54, '#e8d8a8', 800, 'center', UI)), transparent: true }));
  gunLab.rotation.x = -PI / 2; gunLab.position.copy(dirAt(180)).multiplyScalar(2.65); gunLab.position.y = FLOOR + 0.02; gunLab.rotation.z = PI; g.add(gunLab);

  // pipes round the top of the wall and a few vertical runs
  const pipeMat = std({ color: 0x7a5030, metalness: 0.4, roughness: 0.45 }), brass = std({ color: 0xd0a850, metalness: 0.45, roughness: 0.3 });
  for (const [y, r, rr] of [[1.62, 3.25, 0.06], [1.42, 3.28, 0.04]]) { const p = new THREE.Mesh(new THREE.TorusGeometry(r, rr, 8, 120), pipeMat); p.rotation.x = PI / 2; p.position.y = y; g.add(p); }
  for (const az of [33, 72, 111, 148, 212, 250, 290, 328]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, CEIL - FLOOR, 8), pipeMat);
    p.position.copy(dirAt(az)).multiplyScalar(3.28); p.position.y = (CEIL + FLOOR) / 2; g.add(p);
    for (const y of [-1.0, 0.9]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), brass); c.position.copy(p.position); c.position.y = y; g.add(c); }
  }
  // hanging lamps (they swing when the gun fires)
  const lamps = [];
  for (const az of [20, 140, 260]) {
    const pivot = new THREE.Group(); pivot.position.copy(dirAt(az)).multiplyScalar(1.7); pivot.position.y = CEIL; g.add(pivot);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), std({ color: 0x111111 })); cord.position.y = -0.25; pivot.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 20, 1, true), std({ color: 0x2a3a2a, side: THREE.DoubleSide, metalness: 0.5 })); shade.position.y = -0.56; pivot.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: hdr(0xffc070, 3) })); bulb.position.y = -0.64; pivot.add(bulb);
    const light = new THREE.PointLight(0xffb060, 5, 0, 1.6); light.position.y = -0.7; pivot.add(light);
    lamps.push({ pivot, bulb, light, swing: 0, phase: Math.random() * 6 });
  }
  g.add(new THREE.HemisphereLight(0x9aa08a, 0x2a2418, 0.55));
  // red warning beacon on the ceiling
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshBasicMaterial({ color: 0x401010 })); beacon.position.set(0, CEIL - 0.08, 0); g.add(beacon);
  const alarm = new THREE.PointLight(0xff2010, 0, 0, 1.5); alarm.position.set(0, CEIL - 0.3, 0); g.add(alarm);

  // the breech of the gun, coming through the wall behind (az 180); it tilts with elevation and recoils
  const gunPivot = new THREE.Group(); gunPivot.position.copy(dirAt(180)).multiplyScalar(R + 0.1); gunPivot.position.y = -0.25; gunPivot.lookAt(0, -0.25, 0); g.add(gunPivot);
  const gun = new THREE.Group(); gunPivot.add(gun);
  const steel = std({ color: 0x7a8072, metalness: 0.4, roughness: 0.35 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.3, 32), steel); barrel.rotation.x = PI / 2; barrel.position.z = 0.65; gun.add(barrel);
  const ringB = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.42, 36), std({ color: 0x6a7062, metalness: 0.4, roughness: 0.3 })); ringB.rotation.x = PI / 2; ringB.position.z = 1.42; gun.add(ringB);
  for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.46, 8), brass); b.rotation.x = PI / 2; const a = (k / 8) * PI * 2; b.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 1.42); gun.add(b); }
  const blockPivot = new THREE.Group(); blockPivot.position.set(0.5, 0, 1.64); gun.add(blockPivot);
  const block = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.16, 32), std({ color: 0x8a8e80, metalness: 0.4, roughness: 0.3 })); block.rotation.x = PI / 2; block.position.set(-0.5, 0, 0.08); blockPivot.add(block);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), brass); handle.position.set(-0.5, 0, 0.2); blockPivot.add(handle);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), std({ color: 0x8a1a10, roughness: 0.4 })); knob.position.set(-0.78, 0, 0.2); blockPivot.add(knob);
  const chamber = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ color: 0x050505 })); chamber.position.z = 1.635; gun.add(chamber);
  const shellBase = new THREE.Mesh(new THREE.CircleGeometry(0.26, 32), std({ color: 0xd8b060, metalness: 0.45, roughness: 0.25 })); shellBase.position.z = 1.637; shellBase.visible = false; gun.add(shellBase);
  // cradle and recoil cylinders
  for (const sx of [-0.62, 0.62]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 14), std({ color: 0x4a4e44, metalness: 0.4 })); c.rotation.x = PI / 2; c.position.set(sx, -0.25, 0.9); gun.add(c); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.8), std({ color: 0x4a4e40, roughness: 0.7 })); base.position.copy(dirAt(180)).multiplyScalar(R - 0.4); base.position.y = FLOOR + 0.6; base.lookAt(0, base.position.y, 0); g.add(base);

  { const work = new THREE.PointLight(0xffd090, 4, 0, 1.6); work.position.copy(dirAt(180)).multiplyScalar(1.5); work.position.y = 1.0; g.add(work);
    const wb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: hdr(0xffd090, 2.5) })); wb.position.copy(work.position); wb.position.y = 1.08; g.add(wb); }
  // shell rack on the floor by the loading station (az 230) and the charge bags
  const shellMat = std({ color: 0x9aa080, metalness: 0.35, roughness: 0.4 }), bandMat = std({ color: 0xd8b060, metalness: 0.45, roughness: 0.25 });
  for (let i = 0; i < 6; i++) {
    const az = 222 + i * 4.2, s = new THREE.Group(); s.position.copy(dirAt(az)).multiplyScalar(3.0); s.position.y = FLOOR;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 16), shellMat); body.position.y = 0.31; s.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 16), std({ color: 0xc8b020, metalness: 0.4 })); nose.position.y = 0.74; s.add(nose);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 16), bandMat); band.position.y = 0.12; s.add(band);
    g.add(s);
  }
  for (let i = 0; i < 5; i++) { const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 14), std({ color: 0xb8a070, roughness: 0.95, metalness: 0 })); bag.position.copy(dirAt(250 + i * 4)).multiplyScalar(3.05); bag.position.y = FLOOR + 0.11; g.add(bag); }

  // falling dust (after firing or a near miss)
  const dustN = 600, dustPos = new Float32Array(dustN * 3), Rr = rng(8), dustV = [];
  for (let i = 0; i < dustN; i++) { const a = Rr() * PI * 2, rr2 = 1.4 + Rr() * 1.8; dustPos[i * 3] = Math.cos(a) * rr2; dustPos[i * 3 + 1] = CEIL - Rr() * 3.5; dustPos[i * 3 + 2] = Math.sin(a) * rr2; dustV.push(0.2 + Rr() * 0.6); }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const moteT = canvasTex(64, 64, (x) => { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); });
  const dustMat = new THREE.PointsMaterial({ color: 0xd8c8a0, size: 0.018, map: moteT, transparent: true, opacity: 0, depthWrite: false });
  g.add(new THREE.Points(dustGeo, dustMat));

  let dust = 0, recoil = 0, t = 0;
  return {
    group: g,
    // the gun's bearing turns the compass rose: north sits at (180 - bearing) around the room
    setBearing(b) { roseG.rotation.y = -rad(180 - b); },
    setElevation(e) { gun.rotation.x = rad(e) * 0.6; },
    setBreech(open, loaded) { blockPivot.rotation.y += ((open ? -1.6 : 0) - blockPivot.rotation.y) * 0.25; shellBase.visible = loaded; },
    fire() { recoil = 1; dust = 1; lamps.forEach((l) => { l.swing = 0.35; }); },
    shake(k) { dust = Math.max(dust, k); lamps.forEach((l) => { l.swing = Math.max(l.swing, 0.25 * k); }); },
    alarm(on) { alarm.intensity = on ? 1 : 0; beacon.material.color.setRGB(on ? 3 : 0.25, on ? 0.2 : 0.05, 0.05); alarm.userData.on = on; },
    update(dt) {
      t += dt;
      recoil = Math.max(0, recoil - dt * 2.2); gun.position.z = -0.35 * Math.sin(Math.min(1, recoil) * PI) * (recoil > 0 ? 1 : 0);
      lamps.forEach((l) => { l.swing *= Math.exp(-dt * 0.7); l.pivot.rotation.z = Math.sin(t * 2.6 + l.phase) * l.swing; l.light.intensity = 5 * (recoil > 0.85 ? 0.3 + Math.random() : 1); });
      if (alarm.userData.on) { const k = Math.max(0, Math.sin(t * 6)); alarm.intensity = 3 * k; beacon.material.color.setRGB(0.3 + 3 * k, 0.1, 0.05); }
      dust = Math.max(0, dust - dt * 0.25); dustMat.opacity = Math.min(0.8, dust * 0.9);
      if (dust > 0) { const p = dustGeo.attributes.position.array; for (let i = 0; i < dustN; i++) { p[i * 3 + 1] -= dustV[i] * dt; if (p[i * 3 + 1] < FLOOR) p[i * 3 + 1] = CEIL; } dustGeo.attributes.position.needsUpdate = true; }
    },
  };
}
