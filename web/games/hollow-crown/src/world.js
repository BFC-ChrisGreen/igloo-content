// The five places, their idle animation, and the scripted cutscenes (deterministic in time, so they can be rendered to video).
import * as THREE from 'three';
import { rng, hdr, canvasTex, smooth } from './util.js';
import { PI, FLOOR, std, stoneTex, flagTex, facesTex, glowTex, smokeTex, flame, updateFlame, candles, coffin, pillar, brazier, figure, moorGround, GREEN, WARM } from './kit.js';

const ss = THREE.MathUtils.smoothstep, clamp01 = (x) => Math.min(1, Math.max(0, x)), lerp = THREE.MathUtils.lerp;
function wallPlane(tex, w, h, rep, mat = {}) { const t = tex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / rep, h / rep); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: t, ...mat })); }
// a rectangular room: x from -hw to hw, z from z0 (north, in front) to z1 (south, behind), floor at FLOOR, height H
function room(tex, floorTex, hw, z0, z1, H, rep = 2.4, tint = 0xffffff) {
  const g = new THREE.Group(), L = z1 - z0, cz = (z0 + z1) / 2, cy = FLOOR + H / 2;
  const n = wallPlane(tex, hw * 2, H, rep, { color: tint }); n.position.set(0, cy, z0); g.add(n);
  const s = wallPlane(tex, hw * 2, H, rep, { color: tint }); s.position.set(0, cy, z1); s.rotation.y = PI; g.add(s);
  const w = wallPlane(tex, L, H, rep, { color: tint }); w.position.set(-hw, cy, cz); w.rotation.y = PI / 2; g.add(w);
  const e = wallPlane(tex, L, H, rep, { color: tint }); e.position.set(hw, cy, cz); e.rotation.y = -PI / 2; g.add(e);
  const f = wallPlane(floorTex, hw * 2, L, 1.5, { color: tint }); f.rotation.x = -PI / 2; f.position.set(0, FLOOR, cz); g.add(f);
  const c = wallPlane(tex, hw * 2, L, 3, { color: 0x6a6660 }); c.rotation.x = PI / 2; c.position.set(0, FLOOR + H, cz); g.add(c);
  for (let z = z0 + 3; z < z1; z += 4) { const rib = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.5, 0.6), std({ map: tex, color: 0x8a8478 })); rib.position.set(0, FLOOR + H - 0.25, z); g.add(rib); }
  return g;
}
function dust(n, rad, col = 0xc8d0c0, size = 0.025) {
  const geo = new THREE.BufferGeometry(), p = new Float32Array(n * 3), R = rng(4);
  for (let i = 0; i < n; i++) { let x, z; do { x = (R() - 0.5) * rad * 2; z = (R() - 0.5) * rad * 2; } while (Math.hypot(x, z) < 2.6); p[i * 3] = x; p[i * 3 + 1] = FLOOR + R() * 5; p[i * 3 + 2] = z; }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, color: hdr(col, 0.9), size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
  pts.userData.base = p.slice();
  return pts;
}
function driftDust(pts, t, k = 1) {
  const a = pts.geometry.attributes.position, b = pts.userData.base;
  for (let i = 0; i < a.count; i++) { a.array[i * 3] = b[i * 3] + Math.sin(t * 0.13 + i) * 0.4 * k; a.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * 0.09 + i * 1.7) * 0.3 * k; a.array[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * 0.11 + i * 0.7) * 0.4 * k; }
  a.needsUpdate = true;
}
function smokePuff(col = 0x9a9488, n = 14) {
  const g = new THREE.Group(), R = rng(7);
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: col, transparent: true, depthWrite: false, opacity: 0 })); s.userData = { dx: (R() - 0.5) * 2, dy: R() * 1.5, dz: (R() - 0.5) * 2, s: 1 + R() * 2 }; g.add(s); }
  g.userData.set = (k, fadeK = 1) => g.children.forEach((s) => { const u = s.userData; s.position.set(u.dx * k * 2.5, u.dy * k * 2 + k * 0.5, u.dz * k * 2.5); s.scale.setScalar(u.s * (0.5 + k * 2.5)); s.material.opacity = Math.max(0, Math.sin(Math.min(1, k) * PI)) * 0.55 * fadeK; });
  g.userData.set(0);
  return g;
}
function boneDoorTex() {
  return canvasTex(512, 640, (x, w, h) => {
    const R = rng(12); x.fillStyle = '#3a342c'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 10; r++) for (let c = 0; c < 8; c++) { const cx = c * 64 + 32 + (r % 2 ? 16 : 0), cy = r * 64 + 34; const g = x.createRadialGradient(cx - 6, cy - 8, 2, cx, cy, 28); g.addColorStop(0, '#d8ccb0'); g.addColorStop(1, '#6a6050'); x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, 22, 25, 0, 0, 7); x.fill(); x.fillStyle = '#141210'; x.beginPath(); x.ellipse(cx - 8, cy - 3, 5, 6, 0, 0, 7); x.ellipse(cx + 8, cy - 3, 5, 6, 0, 0, 7); x.fill(); x.fillRect(cx - 7, cy + 12, 14, 4); }
    x.fillStyle = '#141210'; x.fillRect(w / 2 - 4, 0, 8, h);
    for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(0,0,0,${R() * 0.2})`; x.fillRect(R() * w, R() * h, 2, 2); }
  });
}
function heartDoorTex() {
  return canvasTex(512, 768, (x, w, h) => {
    const R = rng(14); x.fillStyle = '#4a443a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(0,0,0,${R() * 0.15})`; x.fillRect(R() * w, R() * h, 2, 2); }
    // carved king: crown, face, arms crossed over an open chest
    const g = x.createLinearGradient(0, 120, 0, 700); g.addColorStop(0, '#9a9284'); g.addColorStop(1, '#5a544a'); x.fillStyle = g;
    x.beginPath(); x.ellipse(256, 190, 70, 85, 0, 0, 7); x.fill();
    x.beginPath(); x.moveTo(186, 110); for (let i = 0; i <= 6; i++) x.lineTo(186 + i * 23.3, i % 2 ? 60 : 110); x.lineTo(326, 120); x.lineTo(186, 120); x.fill();
    x.beginPath(); x.moveTo(140, 300); x.quadraticCurveTo(256, 250, 372, 300); x.lineTo(400, 700); x.lineTo(112, 700); x.fill();
    x.fillStyle = '#1a1612'; x.beginPath(); x.ellipse(228, 185, 14, 18, 0, 0, 7); x.ellipse(284, 185, 14, 18, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(256, 420, 46, 54, 0, 0, 7); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 4; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(170, 520 + i * 28); x.lineTo(342, 520 + i * 28); x.stroke(); }
    x.font = '700 28px Georgia, serif'; x.fillStyle = '#2a2620'; x.textAlign = 'center'; x.fillText('ONLY THE HEART MAY PASS', 256, 740);
  });
}
function skySphere(top, mid, low, sunDir, sunCol) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, low: { value: new THREE.Color(low) }, sun: { value: sunDir.clone().normalize() }, sunCol: { value: new THREE.Color(sunCol) }, k: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 top, mid, low, sun, sunCol; uniform float k; varying vec3 vD;
      void main(){ float h = vD.y; vec3 c = h > 0. ? mix(mid, top, pow(clamp(h,0.,1.), 0.6)) : mix(mid, low, clamp(-h*4.,0.,1.));
        float s = max(0., dot(vD, sun)); c += sunCol * (pow(s, 8.) * 0.35 + pow(s, 90.) * 0.6) * k;
        gl_FragColor = vec4(min(c, vec3(0.93)) + sunCol * pow(s, 900.) * 3. * k, 1.); }` });
  return new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), m);
}

export function buildWorld(scene) {
  const W = { groups: {}, flames: [], t: 0 };
  const stone = stoneTex(1, [96, 90, 80]), darkStone = stoneTex(2, [58, 56, 60], { moss: 0.1 }), flags = flagTex(3), faces = facesTex();
  const R = rng(31);

  // ============================================================ THE BURIAL HALL
  const hall = new THREE.Group(); W.groups.hall = hall;
  hall.add(room(stone, flags, 9, -16, 12, 7));
  const H = (W.hall = { alcoves: [], coffins: [], candles: [], skeletons: [], zombies: [], awake: false });
  // alcoves with skeletons entombed standing up
  const frameMat = std({ map: stone, color: 0xb0a898 });
  for (const sx of [-1, 1]) for (const z of [-11, -5, 1, 7]) {
    const a = new THREE.Group(); a.position.set(sx * 8.7, FLOOR, z); a.rotation.y = -sx * PI / 2; hall.add(a);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.6), std({ color: 0x0a0908 })); back.position.set(0, 1.3, -0.25); a.add(back);
    for (const px of [-0.85, 0.85]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.9, 0.5), frameMat); p.position.set(px, 1.45, 0); a.add(p); }
    const lin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.4, 0.55), frameMat); lin.position.set(0, 3.0, 0); a.add(lin);
    const sk = figure('skeleton'); sk.root.position.set(0, 0, -0.05); sk.eyeK = 0; sk.pose(1, 0, { look: 0.5, sway: 0 }); a.add(sk.root);
    H.skeletons.push({ fig: sk, alcove: a, z, sx });
  }
  // coffins, two rows
  const cm = std({ map: stone, color: 0x9a948a }), lm = std({ map: stone, color: 0xb8b0a2 });
  for (const sx of [-1, 1]) for (const z of [-7, -1.5, 4]) {
    const c = coffin(cm, lm); c.position.set(sx * 3.8, FLOOR, z); hall.add(c); H.coffins.push(c);
    for (const dz of [-0.9, 0.9]) { const cc = candles(3, GREEN, R); cc.position.set(c.position.x + sx * 0.55, FLOOR + 0.75, z + dz); hall.add(cc); H.candles.push(...cc.userData.flames); }
  }
  // zombies hidden inside two coffins
  for (const [ci, sx] of [[1, -1], [5, 1]]) { const zf = figure('zombie'); zf.root.position.copy(H.coffins[ci].position); zf.root.position.y = FLOOR + 0.55; zf.root.rotation.y = sx > 0 ? PI : 0; zf.root.position.z += sx > 0 ? -0.85 : 0.85; zf.eyeK = 0; zf.pose(0); zf.root.visible = false; hall.add(zf.root); H.zombies.push({ fig: zf, coffin: H.coffins[ci] }); }
  // candle stands along the walls
  for (const sx of [-1, 1]) for (const z of [-14, -8, -2, 4, 10]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 1.3, 8), std({ color: 0x2a2420, metalness: 0.5 })); st.position.set(sx * 7.2, FLOOR + 0.65, z); hall.add(st); const cc = candles(4, GREEN, R); cc.position.set(sx * 7.2, FLOOR + 1.3, z); hall.add(cc); H.candles.push(...cc.userData.flames); }
  // the altar and the crowned statue holding the Heartstone, straight ahead
  const altar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 1.4), std({ map: stone, color: 0xa8a090 })); altar.position.set(0, FLOOR + 0.5, -3.6); hall.add(altar);
  const statue = new THREE.Group(); statue.position.set(0, FLOOR + 1.0, -3.9); hall.add(statue);
  const sMat = std({ color: 0x8a847a, roughness: 0.85 });
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.6, 1.9, 14), sMat); robe.position.y = 0.95; statue.add(robe);
  const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), sMat); sHead.position.y = 2.12; statue.add(sHead);
  const sCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 8), sMat); sCrown.position.y = 2.33; statue.add(sCrown);
  for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.7, 8), sMat); arm.rotation.x = PI / 2.4; arm.position.set(sx * 0.22, 1.55, 0.3); statue.add(arm); }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 1), new THREE.MeshBasicMaterial({ color: hdr(0xff2030, 1.2) })); gem.position.set(0, 1.5, 0.62); statue.add(gem);
  const gemGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: hdr(0xff2030, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); gemGlow.scale.setScalar(0.55); gemGlow.position.copy(gem.position); statue.add(gemGlow);
  const gemLight = new THREE.PointLight(0xff3040, 1.5, 6, 1.5); gemLight.position.set(0, 1.5, 1.0); statue.add(gemLight);
  H.gem = { gem, gemGlow, gemLight, held: false };
  // the Bone Door at the far end and the collapsed entrance behind
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(4, 5), std({ map: boneDoorTex(), roughness: 0.8 })); bd.position.set(0, FLOOR + 2.5, -15.95); hall.add(bd);
  const arch = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.6), std({ color: 0x050505 })); arch.position.set(0, FLOOR + 2.3, 11.95); arch.rotation.y = PI; hall.add(arch);
  const rubble = new THREE.Group(); hall.add(rubble); rubble.position.set(0, FLOOR, 11);
  for (let i = 0; i < 70; i++) { const s = 0.2 + R() * 0.7, b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), std({ map: stone, color: 0x8a8478 })); b.position.set((R() - 0.5) * 5, R() * 3 * (1 - Math.abs(b.position.x) / 4), (R() - 0.5) * 1.6); b.rotation.set(R() * 3, R() * 3, R() * 3); b.userData.fall = 4 + R() * 6; b.userData.y = b.position.y; rubble.add(b); }
  const rubbleDust = smokePuff(0x4a453e, 18); rubbleDust.position.set(0, FLOOR + 1, 9); hall.add(rubbleDust);
  H.rubble = rubble; H.rubbleDust = rubbleDust;
  // light: the party's warm lantern, green candle light, a red glow from the gem
  const lantern = new THREE.PointLight(WARM, 4, 14, 1.2); lantern.position.set(0.4, 0.9, 0.6); hall.add(lantern);
  
  H.greens = [];
  for (const [x, z] of [[-4.5, -5], [4.5, -5], [-4.5, 4], [4.5, 4]]) { const l = new THREE.PointLight(GREEN, 0, 11, 1.5); l.position.set(x, FLOOR + 1.6, z); hall.add(l); H.greens.push(l); }
  hall.add(new THREE.HemisphereLight(0x7a8a82, 0x2a2018, 1.9));
  H.dust = dust(500, 10); hall.add(H.dust);
  W.flames.push(...H.candles);

  // ============================================================ THE STAIR OF WHISPERS
  const stair = new THREE.Group(); W.groups.stair = stair;
  const slope = 0.42, yAt = (z) => FLOOR + z * slope; // going down towards the front (-z)
  const S = (W.stair = { blades: [] });
  for (let z = 14; z > -22; z -= 0.4) { const st = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 0.42), std({ map: flags, color: 0x9a948a })); st.position.set(0, yAt(z) - 0.1, z); stair.add(st); }
  for (const sx of [-1, 1]) {
    const fw = faces.clone(); fw.needsUpdate = true; fw.wrapS = fw.wrapT = THREE.RepeatWrapping; fw.repeat.set(36 / 2.2, 30 / 2.2);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(36, 30), std({ map: fw, color: 0xb0a898 })); w.position.set(sx * 1.6, yAt(-4) + 2, -4); w.rotation.y = -sx * PI / 2; stair.add(w);
  }
  const ceil = wallPlane(darkStone, 3.2, 40, 2); ceil.position.set(0, yAt(-4) + 2.9, -4); ceil.rotation.x = PI / 2 - Math.atan(slope); stair.add(ceil);
  for (let z = 10; z > -20; z -= 4.5) for (const sx of [-1, 1]) {
    if ((z + sx * 2) % 9 === 0) continue;
    const f = flame(z < -8 ? GREEN : WARM, 0.14); f.position.set(sx * 1.45, yAt(z) + 1.9, z + sx); stair.add(f); W.flames.push(f);
    const l = new THREE.PointLight(z < -8 ? GREEN : WARM, 2.2, 6, 1.6); l.position.set(sx * 1.2, yAt(z) + 1.9, z + sx); stair.add(l);
  }
  for (const z of [-2, -5.5, -9]) {
    for (const sx of [-1, 1]) { const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 1.4), new THREE.MeshBasicMaterial({ color: 0x020202 })); slot.position.set(sx * 1.58, yAt(z) + 1.0, z); slot.rotation.y = -sx * PI / 2; stair.add(slot); }
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.02, 0.3), std({ color: 0x9aa0a8, metalness: 0.9, roughness: 0.25 })); blade.position.set(-1.6, yAt(z) + 1.0, z); stair.add(blade); S.blades.push({ blade, z, ph: R() * 10 });
  }
  const hd = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 4.5), std({ map: heartDoorTex(), roughness: 0.85 })); hd.position.set(0, yAt(-19) + 2.25, -19); stair.add(hd);
  const hollow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: hdr(0xff2030, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); hollow.position.set(0, yAt(-19) + 2.25 + 0.55, -18.9); hollow.scale.setScalar(0.9); stair.add(hollow); S.hollow = hollow;
  stair.add(new THREE.HemisphereLight(0x6a7070, 0x1a1410, 1.1));
  S.dust = dust(300, 6); stair.add(S.dust);

  // ============================================================ THE THRONE OF THE HOLLOW KING
  const throne = new THREE.Group(); W.groups.throne = throne;
  const T = (W.throne = { pillars: [], graves: [], ghouls: [], braziers: [] });
  throne.add(room(darkStone, flags, 11, -14, 12, 9, 2.6, 0xd8d4d0));
  const blackStone = std({ map: darkStone, color: 0x5a5660 });
  for (const sx of [-1, 1]) for (const z of [-9, -3.5, 2, 7.5]) { const p = pillar(blackStone, 9); p.position.set(sx * 5.6, FLOOR, z); throne.add(p); T.pillars.push(p); }
  const dais = new THREE.Mesh(new THREE.BoxGeometry(9, 0.6, 4), std({ map: stone, color: 0x8a8478 })); dais.position.set(0, FLOOR + 0.3, -7.0); throne.add(dais);
  const step = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 0.8), std({ map: stone, color: 0x8a8478 })); step.position.set(0, FLOOR + 0.15, -4.7); throne.add(step);
  const tMat = std({ map: darkStone, color: 0x4a4650 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.2), tMat); seat.position.set(0, FLOOR + 1.0, -7.1); throne.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.2, 0.35), tMat); back.position.set(0, FLOOR + 2.4, -7.7); throne.add(back);
  for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 5), tMat); sp.position.set(-0.8 + i * 0.4, FLOOR + 4.3 - Math.abs(i - 2) * 0.2, -7.7); throne.add(sp); }
  for (const sx of [-1, 1]) { const ar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 1.2), tMat); ar.position.set(sx * 0.85, FLOOR + 1.6, -7.1); throne.add(ar); }
  const king = figure('king'); king.root.position.set(0, FLOOR + 1.0, -6.95); king.root.scale.setScalar(1.25); king.sit(1); king.eyeK = 0; king.pose(1, 0, { sway: 0, look: 0.35 }); king.sit(1); throne.add(king.root); T.king = king;
  for (const sx of [-1, 1]) { const b = brazier(GREEN); b.position.set(sx * 2.6, FLOOR + 0.6, -6.1); throne.add(b); T.braziers.push(b); W.flames.push(...b.userData.flames); }
  for (const [x, z] of [[-2.4, -2.2], [2.4, -2.2], [-3.8, 2.5], [3.8, 2.5]]) {
    const gr = new THREE.Group(); gr.position.set(x, FLOOR, z); throne.add(gr);
    const pit = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.1), new THREE.MeshBasicMaterial({ color: 0x010101 })); pit.rotation.x = -PI / 2; pit.position.y = 0.01; gr.add(pit);
    for (const [w, d, px, pz] of [[1.4, 0.15, 0, -1.12], [1.4, 0.15, 0, 1.12], [0.15, 2.4, -0.62, 0], [0.15, 2.4, 0.62, 0]]) { const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), std({ map: stone, color: 0x7a7468 })); rim.position.set(px, 0.1, pz); gr.add(rim); }
    const mist = smokePuff(0x3a5a44, 6); mist.position.y = 0.3; mist.scale.setScalar(0.35); gr.add(mist); gr.userData.mist = mist;
    T.graves.push(gr);
  }
  for (const gi of [0, 1]) { const gh = figure('ghoul'); gh.root.position.copy(T.graves[gi].position); gh.root.position.y = FLOOR - 2.2; gh.eyeK = 0; gh.pose(1, 0, { sway: 0 }); throne.add(gh.root); T.ghouls.push({ fig: gh, grave: T.graves[gi] }); }
  for (const sx of [-1, 1]) for (const z of [-6.2, -0.7, 4.8]) { const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 4.2, 1, 8), std({ color: 0x4a0c10, side: THREE.DoubleSide, roughness: 1 })); ban.position.set(sx * 10.9, FLOOR + 5.6, z); ban.rotation.y = -sx * PI / 2; throne.add(ban); }
  const tunnel = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), new THREE.MeshBasicMaterial({ color: 0x050505 })); tunnel.position.set(0, FLOOR + 1.6 + 0.6, -13.95); throne.add(tunnel); T.tunnel = tunnel;
  const shaft = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: hdr(0xfff0d0, 1.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); shaft.position.set(0, FLOOR + 2.4, -13.6); shaft.scale.set(4, 5, 1); throne.add(shaft); T.shaft = shaft;
  throne.add(new THREE.HemisphereLight(0x6a7488, 0x201820, 1.9));
  const tl = new THREE.PointLight(WARM, 4, 14, 1.2); tl.position.set(0.4, 0.9, 0.6); throne.add(tl);
  const kl = new THREE.PointLight(GREEN, 10, 10, 1.2); kl.position.set(0, FLOOR + 2.6, -3.6); throne.add(kl);
  for (const sx of [-1, 1]) for (const z of [-6, 4]) { const pl = new THREE.PointLight(0x8090c0, 3.5, 14, 1.2); pl.position.set(sx * 5, FLOOR + 4, z); throne.add(pl); }
  T.dust = dust(500, 11); throne.add(T.dust);
  // collapse: falling debris (reused from a fixed pool) and a dust fog
  const debris = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.25, 0), std({ map: darkStone, color: 0x8a8478 }), 90); debris.visible = false; throne.add(debris);
  T.debris = { mesh: debris, seeds: Array.from({ length: 90 }, () => ({ x: (R() - 0.5) * 18, z: -12 + R() * 22, t0: R() * 6, s: 0.4 + R() * 1.6, rx: R() * 6 })) };
  const fallDust = smokePuff(0x4a443c, 24); fallDust.position.set(0, FLOOR + 3, -7); fallDust.scale.setScalar(0.7); fallDust.visible = false; throne.add(fallDust); T.fallDust = fallDust;
  const armour = new THREE.Group(); armour.visible = false; throne.add(armour); armour.position.set(0, FLOOR, -5.2);
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(i ? new THREE.BoxGeometry(0.3, 0.12, 0.4) : new THREE.CylinderGeometry(0.13, 0.14, 0.07, 12), i ? king.root.children[0].children[0].material : std({ color: 0x8a6a22, metalness: 0.8, roughness: 0.35 })); m.position.set((R() - 0.5) * 1.2, 0.06, (R() - 0.5) * 1.2); m.rotation.y = R() * 3; armour.add(m); }
  T.armour = armour;

  // ============================================================ DAWN ON THE MOOR
  const dawn = new THREE.Group(); W.groups.dawn = dawn;
  const sunDir = new THREE.Vector3(Math.sin(1.2), 0.06, -Math.cos(1.2));
  const sky = skySphere(0x2a3a6a, 0xf0a070, 0x8a7a70, sunDir, 0xfff0c0); dawn.add(sky);
  dawn.add(moorGround());
  const sun = new THREE.DirectionalLight(0xffc890, 2.2); sun.position.copy(sunDir).multiplyScalar(50); dawn.add(sun);
  dawn.add(new THREE.HemisphereLight(0xa0b0d0, 0x3a3020, 0.9));
  const D = (W.dawn = {});
  const barrow = new THREE.Group(); barrow.position.set(0, FLOOR, 22); dawn.add(barrow);
  const mound = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 16, 0, PI * 2, 0, PI / 2), std({ color: 0x4a5a34, roughness: 1 })); mound.scale.y = 0.45; barrow.add(mound);
  const entrance = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.6), new THREE.MeshBasicMaterial({ color: 0x050505 })); entrance.position.set(0, 1.3, -8.3); entrance.rotation.y = PI; barrow.add(entrance);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, ston = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.6 + R() * 1.5, 0.5), std({ map: stone, color: 0x8a8478 })); ston.position.set(Math.sin(a) * 11, 1.2, Math.cos(a) * 11); ston.rotation.set((R() - 0.5) * 0.2, a, (R() - 0.5) * 0.2); barrow.add(ston); }
  D.mound = mound; D.plume = smokePuff(0x9a8a78, 22); D.plume.position.set(0, 3, 22); D.plume.scale.setScalar(2.5); dawn.add(D.plume);
  const carriage = new THREE.Group(); carriage.position.set(-14, FLOOR, -10); carriage.rotation.y = 0.9; dawn.add(carriage);
  const black = std({ color: 0x141214, roughness: 0.6 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 2.6), black); box.position.y = 1.45; carriage.add(box);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 2.8), black); roof.position.y = 2.25; carriage.add(roof);
  for (const [x, z] of [[-0.85, -0.9], [0.85, -0.9], [-0.85, 0.9], [0.85, 0.9]]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 16), black); wh.position.set(x, 0.45, z); wh.rotation.y = PI / 2; carriage.add(wh); }
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), new THREE.MeshBasicMaterial({ color: hdr(0xffb060, 0.9) })); win.position.set(0.81, 1.6, 0); win.rotation.y = PI / 2; carriage.add(win);
  const lamp = flame(WARM, 0.12); lamp.position.set(0.9, 2.0, -1.2); carriage.add(lamp); W.flames.push(lamp);
  for (const z of [-2.6, -3.9]) { const horse = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 1.6), black); horse.position.set(0, 1.4, z); carriage.add(horse); const hn = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.4), black); hn.position.set(0, 2.0, z - 0.8); hn.rotation.x = -0.5; carriage.add(hn); }
  D.mist = []; for (let i = 0; i < 26; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xf0d8c8, transparent: true, depthWrite: false, opacity: 0.25 })); const a = R() * PI * 2, d = 6 + R() * 30; m.position.set(Math.sin(a) * d, FLOOR + 0.4 + R() * 0.8, Math.cos(a) * d); m.scale.set(8 + R() * 8, 2 + R() * 2, 1); dawn.add(m); D.mist.push(m); }
  D.sky = sky;

  for (const g of Object.values(W.groups)) { g.visible = false; scene.add(g); }
  W.fog = { hall: [0x0c110f, 0.05], stair: [0x0a0c0c, 0.06], throne: [0x0a0a10, 0.045], collapse: [0x1a1714, 0.05], dawn: [0xd8b8a0, 0.012] };
  scene.fog = new THREE.FogExp2(0x0c110f, 0.05);
  W.scene = scene;
  return W;
}

// ---------------------------------------------------------------- scene state
export function setScene(W, id, opts = {}) {
  const gid = id === 'collapse' ? 'throne' : id;
  for (const [k, g] of Object.entries(W.groups)) g.visible = k === gid;
  W.current = id;
  const [fc, fd] = W.fog[id]; W.scene.fog.color.setHex(fc); W.scene.fog.density = fd;
  const H = W.hall, T = W.throne;
  if (id === 'hall') applyHall(W, opts.awake ?? H.awake ? 1 : 0);
  if (id === 'throne') applyThrone(W, opts.awake ?? T.awake ? 1 : 0);
  if (id === 'collapse') { applyThrone(W, 1); T.king.root.visible = false; T.ghouls.forEach((g) => (g.fig.root.visible = false)); T.armour.visible = true; T.debris.mesh.visible = true; T.fallDust.visible = true; T.shaft.material.opacity = 0.9; }
  if (id === 'dawn') { W.dawn.mound.scale.y = 0.3; W.dawn.mound.position.y = -1.2; }
}
function applyHall(W, k) { // k: 0 dormant (before the cutscene), 1 awake
  const H = W.hall;
  H.candles.forEach((f) => (f.userData.lit = k)); H.greens.forEach((l) => (l.intensity = 9 * k));
  H.skeletons.forEach((s, i) => { s.fig.eyeK = k && i % 2 === 0 ? 1 : 0; s.fig.root.position.z = k && i % 2 === 0 ? 3.4 : -0.05; s.fig.pose(1, 0, { look: k && i % 2 === 0 ? 0 : 0.5, sway: k ? 1 : 0 }); });
  H.coffins.forEach((c, i) => { const open = k && (i === 1 || i === 5); c.userData.lid.position.set(open ? (i < 3 ? -0.9 : 0.9) : 0, open ? 0.45 : 0.83, 0); c.userData.lid.rotation.z = open ? (i < 3 ? 0.5 : -0.5) : 0; });
  H.zombies.forEach((z) => { z.fig.root.visible = !!k; z.fig.eyeK = k; z.fig.pose(k ? 0.55 : 0); });
  H.rubble.visible = !!k; H.rubble.children.forEach((b) => (b.position.y = b.userData.y)); H.rubbleDust.userData.set(0);
  H.awake = !!k;
}
function applyThrone(W, k) {
  const T = W.throne;
  T.king.root.visible = true; T.armour.visible = false; T.debris.mesh.visible = false; T.fallDust.visible = false; T.shaft.material.opacity = 0;
  T.braziers.forEach((b) => { b.userData.flames.forEach((f) => (f.userData.lit = 0.35 + 0.65 * k)); b.userData.light.intensity = 3 + 6 * k; });
  T.king.eyeK = k; T.king.sit(1 - k); T.king.root.position.z = -6.95 + k * 1.8; T.king.root.position.y = FLOOR + (1 - k) * 1.0 + k * 0.6; T.king.pose(1, 0, { look: (1 - k) * 0.35, sway: k });
  if (!k) T.king.sit(1);
  T.ghouls.forEach((g) => { g.fig.root.visible = !!k; g.fig.root.position.y = k ? FLOOR : FLOOR - 2.2; g.fig.eyeK = k; });
  T.awake = !!k;
}

// ---------------------------------------------------------------- idle animation, every frame
export function updateWorld(W, dt, t) {
  W.t = t;
  for (const f of W.flames) if (f.visible || f.parent?.visible) updateFlame(f, t);
  const id = W.current;
  if (id === 'hall') {
    const H = W.hall; driftDust(H.dust, t);
    const p = 1 + Math.max(0, Math.sin(t * 2.4)) ** 8 * 0.6; H.gem.gemGlow.scale.setScalar(0.5 * p); H.gem.gemLight.intensity = 1.2 * p;
    H.greens.forEach((l, i) => { if (l.intensity > 0) l.intensity = 9 * (0.85 + Math.sin(t * 9 + i) * 0.08 + Math.sin(t * 23 + i * 3) * 0.05); });
    H.skeletons.forEach((s) => { if (s.fig.eyeK > 0) s.fig.pose(1, t, { sway: 1 }); });
    H.zombies.forEach((z) => { if (z.fig.root.visible) z.fig.pose(0.55, t, { reach: 0.6 + Math.sin(t * 1.5) * 0.1 }); });
  } else if (id === 'stair') {
    driftDust(W.stair.dust, t);
    for (const b of W.stair.blades) { const ph = ((t + b.ph) % 5) / 5, k = ph < 0.18 ? ph / 0.18 : 0; b.blade.position.x = k > 0 ? -1.6 + k * 3.2 : -1.6; b.blade.visible = k > 0 && k < 1; }
    W.stair.hollow.material.opacity = 0.6 + Math.max(0, Math.sin(t * 2.4)) ** 8 * 0.4;
  } else if (id === 'throne' || id === 'collapse') {
    const T = W.throne; driftDust(T.dust, t, id === 'collapse' ? 2 : 1);
    T.braziers.forEach((b, i) => { b.userData.light.intensity *= 0.97 + Math.sin(t * 11 + i) * 0.03 + 0.03; });
    if (T.king.root.visible && T.awake) T.king.pose(1, t, { sway: 1, bend: 0.6 });
    T.ghouls.forEach((g) => { if (g.fig.root.visible && T.awake) g.fig.pose(1, t, { reach: 0.4 + Math.sin(t * 2 + g.fig.root.id) * 0.2 }); });
    T.graves.forEach((g, i) => g.userData.mist.userData.set(((t * 0.15 + i * 0.25) % 1), 0.35));
    if (id === 'collapse') collapseDebris(W, t, 1);
  } else if (id === 'dawn') {
    W.dawn.mist.forEach((m, i) => { m.position.x += Math.sin(i) * dt * 0.2; });
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function collapseDebris(W, t, k) {
  const D = W.throne.debris;
  D.seeds.forEach((d, i) => { const ph = ((t + d.t0) % 2.6) / 2.6, y = FLOOR + 8.5 - ph * ph * 9; _e.set(d.rx + t * 2, d.rx * 2 + t, 0); _q.setFromEuler(_e); _v.set(d.x, Math.max(FLOOR + 0.1, y), d.z); _s.setScalar(d.s * k * (y < FLOOR + 0.2 ? 0.0001 : 1)); _m.compose(_v, _q, _s); D.mesh.setMatrixAt(i, _m); });
  D.mesh.instanceMatrix.needsUpdate = true;
  W.throne.fallDust.userData.set(0.6 + Math.sin(t * 0.3) * 0.2, 0.45);
}

// ---------------------------------------------------------------- cutscenes: state = f(time). Returns events to fire once.
export const CUT_EVENTS = {
  wake: [[0.2, 'music', -1], [0.5, 'sfx', 'heartbeat', 0], [2.4, 'sfx', 'heartbeat', 0], [4.0, 'sfx', 'ignite', 90], [5.0, 'sfx', 'ignite', 270], [6.0, 'sfx', 'ignite', 0], [7.2, 'sfx', 'crash', 180], [7.4, 'shake', 1.2], [10.0, 'sfx', 'grind', 270], [11.0, 'sfx', 'grind', 90], [12.5, 'sfx', 'whisper'], [17.5, 'sfx', 'roar', 0], [19.0, 'banner', 'ROLL INITIATIVE!'], [19.0, 'sfx', 'gong'], [19.2, 'music', 1]],
  king: [[0.2, 'music', -1], [1.0, 'sfx', 'ignite', 330], [1.8, 'sfx', 'ignite', 30], [4.0, 'sfx', 'heartbeat', 0], [5.0, 'voice', 'king_threat'], [11.5, 'sfx', 'grind', 0], [14.5, 'sfx', 'grind', 300], [15.0, 'sfx', 'grind', 60], [18.0, 'sfx', 'roar', 0], [18.2, 'shake', 1.5], [19.5, 'banner', 'ROLL INITIATIVE!'], [19.5, 'sfx', 'gong'], [19.7, 'music', 2]],
  fall: [[0.2, 'music', 2], [0.3, 'sfx', 'crash', 0], [1.0, 'sfx', 'rumble'], [1.2, 'shake', 1], [4.0, 'sfx', 'crash', 70], [6.5, 'sfx', 'crash', 290], [6.6, 'shake', 1.5], [9.0, 'sfx', 'rumble'], [12.0, 'sfx', 'crash', 180], [15.5, 'banner', 'RUN!']],
  dawn: [[0.1, 'music', 3], [1.0, 'sfx', 'birds'], [5.0, 'sfx', 'rumble'], [5.2, 'shake', 0.6], [9.0, 'sfx', 'birds'], [16.0, 'banner', 'THE HOLLOW CROWN']],
};
export function cutscene(W, id, t, world) {
  // world = the THREE.Group of the whole world, moved for camera travel; returns a fade level (0 black .. 1 clear) and an optional flash
  let fade = clamp01(t / 1.2), flash = 0;
  world.position.set(0, 0, 0); world.rotation.set(0, 0, 0);
  if (id === 'wake') {
    if (W.current !== 'hall') setScene(W, 'hall', { awake: false });
    const H = W.hall;
    // the gem pulses faster; candles light around the circle; the entrance collapses; lids slide; the dead rise
    const p = 1 + Math.max(0, Math.sin(t * (2.4 + t * 0.3))) ** 6 * (0.6 + t * 0.05); H.gem.gemGlow.scale.setScalar(0.5 * p); H.gem.gemLight.intensity = 1.2 * p;
    H.candles.forEach((f, i) => { const at = 3.6 + ((Math.atan2(f.getWorldPosition(_v).x, -_v.z) + PI) / (2 * PI)) * 3.0; f.userData.lit = ss(t, at, at + 0.4); });
    H.greens.forEach((l, i) => (l.intensity = 9 * ss(t, 4 + i * 0.6, 5 + i * 0.6)));
    const c = clamp01((t - 7.2) / 1.6); H.rubble.visible = t > 7.2;
    H.rubble.children.forEach((b) => (b.position.y = b.userData.y + (1 - smooth(c)) * b.userData.fall));
    H.rubbleDust.userData.set(clamp01((t - 7.2) / 6), 0.6);
    H.coffins.forEach((cf, i) => { const open = i === 1 || i === 5, k = open ? smooth(clamp01((t - (i === 1 ? 11 : 10)) / 2)) : 0; cf.userData.lid.position.set(k * (i < 3 ? -0.9 : 0.9), 0.83 - k * 0.38, 0); cf.userData.lid.rotation.z = k * (i < 3 ? 0.5 : -0.5); });
    H.zombies.forEach((z, i) => { z.fig.root.visible = t > 11; const r = 0.55 * smooth(clamp01((t - 12 - i) / 3)); z.fig.eyeK = ss(t, 13, 14); z.fig.pose(r, t, { reach: r > 0.2 ? 0.8 : 0 }); });
    H.skeletons.forEach((s, i) => {
      const rise = i % 2 === 0, st = 12 + (i % 4) * 0.7;
      s.fig.eyeK = rise ? ss(t, st, st + 0.6) : 0;
      s.fig.root.position.z = rise ? -0.05 + smooth(clamp01((t - st - 1.5) / 4.5)) * 3.45 : -0.05;
      s.fig.pose(1, t, { look: rise ? 0.5 * (1 - ss(t, st, st + 1.2)) : 0.5, sway: rise ? ss(t, st + 1, st + 2) : 0, reach: rise ? ss(t, st + 2, st + 4) * 0.4 : 0 });
    });
    H.awake = t > 18;
    flash = t > 7.2 && t < 7.6 ? (7.6 - t) * 0.8 : 0;
    if (t > 19 && t < 19.4) flash = (19.4 - t) * 0.6;
  } else if (id === 'king') {
    if (W.current !== 'throne') setScene(W, 'throne', { awake: false });
    const T = W.throne, k = T.king;
    T.braziers.forEach((b, i) => { const l = ss(t, 1 + i * 0.8, 2 + i * 0.8); b.userData.flames.forEach((f) => (f.userData.lit = 0.35 + 0.65 * l + (t > 18 ? 0.4 * Math.max(0, 1 - (t - 18)) : 0))); b.userData.light.intensity = 3 + 6 * l; });
    k.eyeK = ss(t, 4, 4.6);
    const stand = smooth(clamp01((t - 11.5) / 3)), walk = smooth(clamp01((t - 14.5) / 3));
    k.root.visible = true; k.sit(1 - stand);
    k.root.position.y = FLOOR + 1.0 - stand * 0.4; k.root.position.z = -6.95 + stand * 0.6 + walk * 1.2;
    k.pose(1, t, { look: 0.35 * (1 - ss(t, 4, 6)), sway: stand, bend: 0.6, reach: t > 17.5 ? ss(t, 17.5, 18.3) * 1.3 : 0 });
    T.ghouls.forEach((g, i) => { const r = smooth(clamp01((t - 14.5 - i * 0.6) / 2.5)); g.fig.root.visible = t > 14.5; g.fig.root.position.y = FLOOR - 2.2 + r * 2.2; g.fig.eyeK = r; g.fig.pose(1, t, { reach: 0.5 * r }); });
    T.graves.forEach((g, i) => g.userData.mist.userData.set(clamp01((t - 13 - (i % 2) * 0.5) / 4), 1.4));
    T.awake = t > 18;
    if (t > 18 && t < 18.5) flash = (18.5 - t) * 0.5;
  } else if (id === 'fall') {
    if (W.current !== 'throne' && W.current !== 'collapse') setScene(W, 'throne', { awake: true });
    const T = W.throne;
    T.armour.visible = t > 0.3; T.king.root.visible = t < 0.3; T.ghouls.forEach((g) => (g.fig.root.visible = false));
    T.debris.mesh.visible = t > 1; T.fallDust.visible = t > 1; collapseDebris(W, t, ss(t, 1, 3));
    T.pillars.forEach((p, i) => { const at = 3.5 + (i % 4) * 2.2 + (i < 4 ? 0 : 0.9); const f = smooth(clamp01((t - at) / 1.6)); p.rotation.z = (i < 4 ? 1 : -1) * f * (0.5 + (i % 3) * 0.15); });
    T.shaft.material.opacity = ss(t, 6, 10);
    // the run: the room slides past towards the tunnel behind the throne
    const run = smooth(clamp01((t - 10) / 9));
    world.position.z = run * 13; world.position.y = -run * 1.2;
    fade = Math.min(fade, 1); flash = ss(t, 16.5, 20) * 1.2;
  } else if (id === 'dawn') {
    if (W.current !== 'dawn') setScene(W, 'dawn');
    const D = W.dawn;
    D.sky.material.uniforms.k.value = 0.6 + 0.4 * ss(t, 0, 12);
    const sink = smooth(clamp01((t - 5) / 6)); D.mound.scale.y = 0.45 - sink * 0.15; D.mound.position.y = -sink * 1.2;
    D.plume.userData.set(clamp01((t - 5) / 10), 1);
    fade = clamp01(t / 2.5); flash = Math.max(0, 1 - t / 2.5);
  }
  return { fade, flash };
}
