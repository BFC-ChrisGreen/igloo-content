// The aircraft round the players (cockpit at the front, cabin behind) and the world outside the windows.
import * as THREE from 'three';
import { canvasTex, noiseFill, rng, hdr, rr, fitT, UI } from './util.js';

const PI = Math.PI, R = 3.2, FLOOR = -1.6, CEIL = 1.45;
const rad = (d) => (d * PI) / 180;
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05, ...o });
// a piece of the cabin wall between two bearings (clockwise from the front) and two heights
function wallSeg(mat, az0, az1, y0, y1) {
  const g = new THREE.CylinderGeometry(R, R, y1 - y0, 48, 1, true, PI - rad(az1), rad(az1 - az0));
  const m = new THREE.Mesh(g, mat); m.position.y = (y0 + y1) / 2; return m;
}
const onRing = (o, az, r, y) => { o.position.set(Math.sin(rad(az)) * r, y, -Math.cos(rad(az)) * r); o.lookAt(0, y, 0); return o; };

// ---------------------------------------------------------------- textures
function panelTex() {
  return canvasTex(512, 512, (x, w, h) => {
    noiseFill(x, w, h, '#d9d6cf', 6, 3);
    x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 3; x.strokeRect(4, 4, w - 8, h - 8);
    x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 2; x.strokeRect(9, 9, w - 18, h - 18);
    for (const [px, py] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) { x.fillStyle = '#9a968e'; x.beginPath(); x.arc(px, py, 5, 0, 7); x.fill(); }
  });
}
function darkPanelTex() {
  return canvasTex(512, 512, (x, w, h) => {
    noiseFill(x, w, h, '#2a2d31', 6, 5);
    x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6);
    const Rn = rng(3);
    for (let i = 0; i < 26; i++) { const sx = 40 + Rn() * (w - 80), sy = 40 + Rn() * (h - 80); x.fillStyle = '#16181b'; x.beginPath(); x.arc(sx, sy, 10, 0, 7); x.fill(); x.fillStyle = '#c8ccd0'; x.fillRect(sx - 2, sy - 14, 4, 12); fitT(x, ['FUEL', 'HYD', 'BLEED', 'APU', 'PACK', 'ANTI-ICE', 'NAV', 'STROBE', 'BATT'][i % 9], sx, sy + 24, 70, 13, '#d8dce0', 700, 'center', UI); }
  });
}
function carpetTex() { return canvasTex(256, 256, (x, w, h) => { noiseFill(x, w, h, '#2c3446', 18, 9); }); }
function seatTex() {
  return canvasTex(256, 256, (x, w, h) => {
    noiseFill(x, w, h, '#1e3a6a', 14, 4);
    for (let i = 0; i < w; i += 32) { x.fillStyle = 'rgba(255,255,255,0.05)'; x.fillRect(i, 0, 14, h); }
  });
}
function cloudTex() {
  return canvasTex(256, 128, (x, w, h) => {
    const Rn = rng(7);
    for (let i = 0; i < 26; i++) {
      const cx = 30 + Rn() * (w - 60), cy = 50 + Rn() * 40, r = 18 + Rn() * 30;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    }
  });
}
function groundTex() {
  return canvasTex(1024, 1024, (x, w, h) => {
    const Rn = rng(11);
    x.fillStyle = '#5a7a44'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const fw = 40 + Rn() * 120, fh = 30 + Rn() * 120; x.fillStyle = ['#6f8a4c', '#8a9a58', '#4e6e3a', '#a8a066', '#7e9a5a', '#6a7a3e'][Math.floor(Rn() * 6)]; x.save(); x.translate(Rn() * w, Rn() * h); x.rotate((Rn() - 0.5) * 0.5); x.fillRect(-fw / 2, -fh / 2, fw, fh); x.restore(); }
    x.strokeStyle = 'rgba(60,50,30,0.35)'; x.lineWidth = 3; for (let i = 0; i < 40; i++) { x.beginPath(); x.moveTo(Rn() * w, Rn() * h); x.lineTo(Rn() * w, Rn() * h); x.stroke(); }
    for (let i = 0; i < 18; i++) { x.fillStyle = 'rgba(40,70,40,0.55)'; x.beginPath(); x.arc(Rn() * w, Rn() * h, 20 + Rn() * 50, 0, 7); x.fill(); }
    x.fillStyle = '#4a6a8a'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w * 0.35, 0); x.bezierCurveTo(w * 0.25, h * 0.3, w * 0.38, h * 0.6, w * 0.2, h); x.lineTo(0, h); x.fill();
  });
}
function runwayTex(threshold, num) {
  return canvasTex(512, threshold ? 1024 : 512, (x, w, h) => {
    noiseFill(x, w, h, '#3a3c3e', 10, threshold ? 2 : 3);
    x.fillStyle = '#e8e8e4'; x.fillRect(8, 0, 8, h); x.fillRect(w - 16, 0, 8, h);
    if (threshold) {
      for (let i = 0; i < 8; i++) { x.fillRect(40 + i * 56 + (i >= 4 ? 30 : 0), h - 200, 26, 170); }
      fitT(x, num, w / 2, h - 340, 300, 220, '#e8e8e4', 800, 'center', UI);
      x.fillRect(w / 2 - 6, 0, 12, 300);
    } else { x.fillRect(w / 2 - 6, 60, 12, 200); }
  });
}

export function buildAircraft() {
  const g = new THREE.Group(), outside = new THREE.Group();
  // ------------------------------------------------ the outside world (moves; the aircraft stays still)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: new THREE.Vector3(0.5, 0.35, -0.8).normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 sun; varying vec3 vD;
      void main(){ float h = vD.y;
        vec3 zen = vec3(0.16,0.38,0.78), hor = vec3(0.74,0.84,0.93), low = vec3(0.62,0.7,0.76);
        vec3 c = h > 0. ? mix(hor, zen, pow(h, 0.55)) : mix(hor, low, min(1., -h * 3.));
        float s = max(0., dot(normalize(vD), sun)); c += vec3(1.,0.9,0.7) * (pow(s, 600.) * 2.5 + pow(s, 12.) * 0.25);
        gl_FragColor = vec4(min(c, vec3(0.93)) + vec3(1.,0.95,0.8) * pow(s, 600.) * 2., 1.); }`,
  });
  outside.add(new THREE.Mesh(new THREE.SphereGeometry(520, 48, 24), skyMat));
  const gt = groundTex(); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(6, 6);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshBasicMaterial({ map: gt, color: new THREE.Color(0.85, 0.85, 0.85) }));
  ground.rotation.x = -PI / 2; ground.position.y = -120; outside.add(ground);
  // clouds: two layers of soft sprites drifting past
  const ct = cloudTex(), clouds = [], Rn = rng(5);
  for (let i = 0; i < 90; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, opacity: 0.85, fog: true }));
    const sc = 40 + Rn() * 70; s.scale.set(sc, sc * 0.45, 1);
    s.position.set((Rn() - 0.5) * 900, Rn() > 0.5 ? -70 + Rn() * 30 : 40 + Rn() * 70, (Rn() - 0.5) * 900);
    outside.add(s); clouds.push(s);
  }
  // runway at Kelvin Bay: threshold section + long main section + edge lights
  const runway = new THREE.Group(); runway.visible = false;
  const thr = new THREE.Mesh(new THREE.PlaneGeometry(45, 90), new THREE.MeshBasicMaterial({ map: runwayTex(true, '32') })); thr.rotation.x = -PI / 2; thr.position.z = -45; runway.add(thr);
  const mt = runwayTex(false); mt.wrapT = THREE.RepeatWrapping; mt.repeat.set(1, 20);
  const main = new THREE.Mesh(new THREE.PlaneGeometry(45, 2000), new THREE.MeshBasicMaterial({ map: mt })); main.rotation.x = -PI / 2; main.position.z = -1090; runway.add(main);
  const lightGeo = new THREE.SphereGeometry(0.5, 8, 6), white = new THREE.MeshBasicMaterial({ color: hdr(0xfff4d0, 4) }), green = new THREE.MeshBasicMaterial({ color: hdr(0x40ff70, 4) });
  for (let z = 0; z > -2090; z -= 60) for (const xx of [-24, 24]) { const l = new THREE.Mesh(lightGeo, white); l.position.set(xx, 0.4, z); runway.add(l); }
  for (let xx = -22; xx <= 22; xx += 4) { const l = new THREE.Mesh(lightGeo, green); l.position.set(xx, 0.4, 2); runway.add(l); }
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(260, 2400), new THREE.MeshBasicMaterial({ color: 0x6a8a4a })); apron.rotation.x = -PI / 2; apron.position.set(0, -0.05, -1100); runway.add(apron);
  outside.add(runway);
  g.add(outside);

  // ------------------------------------------------ the inside of the aircraft
  const pt = panelTex(); pt.wrapS = THREE.RepeatWrapping; pt.repeat.set(10, 1);
  const wallMat = std({ map: pt, side: THREE.BackSide, color: 0xdedbd4 });
  const dpt = darkPanelTex(); dpt.wrapS = THREE.RepeatWrapping; dpt.repeat.set(3, 1);
  const darkMat = std({ map: dpt, side: THREE.BackSide, color: 0xaaaaaa });
  const WIN0 = -0.32, WIN1 = 1.2; // windscreen opening heights
  g.add(wallSeg(darkMat, -46, 46, FLOOR, WIN0));          // under the windscreen
  g.add(wallSeg(darkMat, -46, 46, WIN1, CEIL));            // above it
  g.add(wallSeg(wallMat, 46, 160, FLOOR, CEIL));           // right side
  g.add(wallSeg(wallMat, 200, 314, FLOOR, CEIL));          // left side
  // windscreen frame posts and glareshield
  const frameMat = std({ color: 0x1c1e21, roughness: 0.5 });
  for (const az of [-45, -16, 16, 45]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, WIN1 - WIN0 + 0.1, 0.16), frameMat); onRing(p, az, R - 0.05, (WIN0 + WIN1) / 2); g.add(p); }
  const glare = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.25, R - 0.05, 0.12, 48, 1, true, PI - rad(46), rad(92)), std({ color: 0x141518, side: THREE.DoubleSide })); glare.position.y = WIN0 - 0.02; g.add(glare);
  const sill = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.05, R - 0.05, 0.06, 48, 1, true, PI - rad(46), rad(92)), frameMat); sill.position.y = WIN1; g.add(sill);
  // pilots' seats either side at the front, empty (the pilots are in the cabin being looked after)
  const seatMat = std({ map: seatTex(), color: 0x6a6a6a });
  for (const az of [-28, 28]) {
    const s = new THREE.Group(); onRing(s, az, 1.9, FLOOR);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.62), seatMat); base.position.y = 0.45; s.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 0.16), seatMat); back.position.set(0, 1.05, 0.32); s.add(back);
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 20, PI), frameMat); yoke.position.set(0, 1.0, -0.42); yoke.rotation.z = PI; s.add(yoke);
    g.add(s);
  }
  // ceiling and overhead switch panel
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 64), std({ color: 0xc8c6c0, side: THREE.DoubleSide })); ceil.rotation.x = PI / 2; ceil.position.y = CEIL; g.add(ceil);
  const ovt = darkPanelTex();
  const overhead = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), std({ map: ovt, side: THREE.DoubleSide })); overhead.rotation.x = PI / 2; overhead.position.set(0, CEIL - 0.02, -1.6); g.add(overhead);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 64), std({ map: carpetTex(), roughness: 1, color: 0xb0b8c8 })); floor.rotation.x = -PI / 2; floor.position.y = FLOOR; g.add(floor);

  // ------------------------------------------------ the cabin behind: a long aisle of seats
  const cab = new THREE.Group(); g.add(cab);
  const cw = 3.4, cl = 16, ch = CEIL - FLOOR, z0 = R - 0.4;
  const cabWall = std({ color: 0xe6e3dc, side: THREE.BackSide });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cl), cabWall); shell.position.set(0, FLOOR + ch / 2, z0 + cl / 2); cab.add(shell);
  const aisle = new THREE.Mesh(new THREE.PlaneGeometry(0.6, cl), std({ color: 0x3a2a4a })); aisle.rotation.x = -PI / 2; aisle.position.set(0, FLOOR + 0.01, z0 + cl / 2); cab.add(aisle);
  const binMat = std({ color: 0xf0eee8 }), headMat = std({ color: 0xf4f2ec });
  for (let r = 0; r < 14; r++) {
    const z = z0 + 1.2 + r * 1.0;
    for (const side of [-1, 1]) for (const k of [0, 1]) {
      const sx = side * (0.55 + k * 0.55);
      const st = new THREE.Group(); st.position.set(sx, FLOOR, z);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), seatMat); b.position.y = 0.42; st.add(b);
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.12), seatMat); bk.position.set(0, 0.95, 0.22); st.add(bk);
      const hr = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.13), headMat); hr.position.set(0, 1.32, 0.22); st.add(hr);
      cab.add(st);
    }
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.76, 0.9) }));
      win.position.set(side * (cw / 2 - 0.01), FLOOR + 1.3, z); win.rotation.y = -side * PI / 2; cab.add(win);
    }
  }
  for (const side of [-1, 1]) { const bin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, cl - 1), binMat); bin.position.set(side * (cw / 2 - 0.4), FLOOR + ch - 0.3, z0 + cl / 2 + 0.5); cab.add(bin); }
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, cl - 1), new THREE.MeshBasicMaterial({ color: hdr(0xfff0d8, 1.6) })); strip.position.set(0, FLOOR + ch - 0.02, z0 + cl / 2 + 0.5); cab.add(strip);
  // seatbelt signs (light up during the checklist)
  const signs = [];
  for (let r = 0; r < 14; r += 3) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), new THREE.MeshBasicMaterial({ map: canvasTex(128, 64, (x, w, h) => { rr(x, 0, 0, w, h, 8, '#111'); fitT(x, 'FASTEN', w / 2, h / 2 + 2, w - 12, 30, '#ffd040', 900, 'center', UI); }), color: 0x333333 })); s.position.set(0, FLOOR + ch - 0.2, z0 + 1 + r); s.rotation.set(0, PI, 0); cab.add(s); signs.push(s); }
  // light: daylight through the windscreen plus warm cabin lights
  g.add(new THREE.HemisphereLight(0xe8eef6, 0x605a54, 1.5));
  const ckL = new THREE.PointLight(0xfff4e8, 2.2, 0, 1.4); ckL.position.set(0, 0.8, -0.6); g.add(ckL);
  const sunL = new THREE.DirectionalLight(0xfff2dc, 1.4); sunL.position.set(2, 3, -6); g.add(sunL);
  const cabL = new THREE.PointLight(0xffe8c8, 6, 0, 1.5); cabL.position.set(0, FLOOR + 2.3, z0 + 4); g.add(cabL);
  const cabL2 = new THREE.PointLight(0xffe8c8, 6, 0, 1.5); cabL2.position.set(0, FLOOR + 2.3, z0 + 11); g.add(cabL2);

  // ------------------------------------------------ motion
  const st = { roll: 0, pitch: 0, yaw: 0, alt: 120, speed: 60, runwayDist: null, shake: 0 };
  return {
    group: g, outside, st,
    setSigns(on) { signs.forEach((s) => s.material.color.setRGB(on ? 2.2 : 0.25, on ? 2.2 : 0.25, on ? 2.2 : 0.25)); },
    showRunway(v) { runway.visible = v; },
    setCabinLights(on) { cabL.intensity = cabL2.intensity = on ? 6 : 1.2; strip.material.color.copy(hdr(0xfff0d8, on ? 1.6 : 0.3)); },
    update(dt, t) {
      // clouds drift past (we fly towards the front, -z)
      for (const c of clouds) { c.position.z += st.speed * dt; if (c.position.z > 450) { c.position.z -= 900; c.position.x = (Math.random() - 0.5) * 900; } }
      gt.offset.y += (st.speed * dt) / 400;
      ground.position.y = -st.alt;
      for (const c of clouds) c.visible = c.position.y > -st.alt + 5;
      if (st.runwayDist != null) { runway.position.set(0, -st.alt + 0.02, -st.runwayDist); }
      const sh = st.shake * 0.02;
      outside.rotation.set(-st.pitch * PI / 180 + (Math.random() - 0.5) * sh, st.yaw * PI / 180, -st.roll * PI / 180 + (Math.random() - 0.5) * sh, 'YXZ');
      void t;
    },
  };
}
