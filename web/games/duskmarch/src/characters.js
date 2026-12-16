// Duskmarch: the hero, the horse, monsters, and combat effects (slash arcs, sparks, damage numbers).
import * as THREE from 'three';
import { canvasTex, redraw, hdr } from './util.js';

const PI = Math.PI;
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.05, ...o });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const put = (parent, m, x, y, z, rx = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.x = rx; m.rotation.z = rz; parent.add(m); return m; };

// a jointed humanoid: hips -> legs, torso -> arms, head. Faces -z.
function humanoid(o) {
  const g = new THREE.Group();
  const skin = std({ color: o.skin || 0xd8a888 }), cloth = std({ color: o.cloth, roughness: 0.8 }), dark = std({ color: o.leg || 0x2a2420, roughness: 0.85 });
  const metal = std({ color: o.metal || 0xb8bcc4, metalness: 0.85, roughness: 0.3 });
  const body = new THREE.Group(); g.add(body);
  const legs = [-0.12, 0.12].map((sx) => {
    const hip = new THREE.Group(); hip.position.set(sx, 0.95, 0); body.add(hip);
    hip.add(at(box(0.17, 0.5, 0.2, dark), 0, -0.25, 0));
    const knee = new THREE.Group(); knee.position.y = -0.5; hip.add(knee);
    knee.add(at(box(0.15, 0.46, 0.17, dark), 0, -0.23, 0));
    knee.add(at(box(0.17, 0.1, 0.3, std({ color: 0x3a2a1c })), 0, -0.46, -0.05));
    return { hip, knee };
  });
  const torso = new THREE.Group(); torso.position.y = 0.98; body.add(torso);
  torso.add(at(box(0.46, 0.58, 0.26, cloth), 0, 0.3, 0));
  torso.add(at(box(0.48, 0.1, 0.28, std({ color: 0x4a3018 })), 0, 0.04, 0)); // belt
  if (o.armour) { torso.add(at(box(0.5, 0.32, 0.3, metal), 0, 0.42, 0)); for (const s of [-1, 1]) torso.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), metal), s * 0.3, 0.56, 0)); }
  const head = new THREE.Group(); head.position.y = 0.72; torso.add(head);
  head.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), skin), 0, 0.08, 0));
  if (o.hair) head.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12, 0, PI * 2, 0, PI * 0.55), std({ color: o.hair })), 0, 0.1, 0.02));
  if (o.mask) head.add(at(box(0.24, 0.09, 0.05, std({ color: o.mask })), 0, 0.05, -0.12));
  if (o.hood) head.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.36, 12), std({ color: o.hood })), 0, 0.2, 0.03));
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.31, 0.52, 0); torso.add(sh);
    sh.add(at(box(0.12, 0.34, 0.13, o.armour ? metal : cloth), 0, -0.17, 0));
    const el = new THREE.Group(); el.position.y = -0.34; sh.add(el);
    el.add(at(box(0.11, 0.32, 0.12, o.armour ? metal : cloth), 0, -0.16, 0));
    el.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), skin), 0, -0.34, 0));
    return { sh, el };
  });
  g.userData = { body, legs, arms, torso, head };
  return g;
}
function poseHuman(g, run, phase, attack) {
  const u = g.userData, s = Math.sin(phase) * run, c = Math.cos(phase) * run;
  u.legs[0].hip.rotation.x = s * 0.8; u.legs[1].hip.rotation.x = -s * 0.8;
  u.legs[0].knee.rotation.x = Math.max(0, -c) * 1.1; u.legs[1].knee.rotation.x = Math.max(0, c) * 1.1;
  u.body.position.y = Math.abs(Math.sin(phase)) * 0.06 * run;
  u.arms[0].sh.rotation.x = -s * 0.7;
  if (attack == null) { u.arms[1].sh.rotation.set(s * 0.5 - 0.3, 0, 0); u.arms[1].el.rotation.x = -0.4; u.torso.rotation.y = 0; }
}

// ------------------------------------------------ the hero: a travelling sword-merchant with a cape
export function makeHero() {
  const g = humanoid({ cloth: 0x2c4a6e, armour: true, hair: 0x3a2414, metal: 0xc8ccd4 });
  const u = g.userData;
  const blade = new THREE.Group(); blade.position.y = -0.36; u.arms[1].el.add(blade);
  blade.add(at(box(0.05, 0.05, 0.22, std({ color: 0x5a3a1c })), 0, 0, 0));
  blade.add(at(box(0.26, 0.04, 0.06, std({ color: 0xd8b060, metalness: 0.9, roughness: 0.3 })), 0, 0, -0.12));
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe8eef8, metalness: 0.95, roughness: 0.15, emissive: new THREE.Color(0, 0, 0) });
  const steel = at(box(0.07, 0.025, 1.05, edgeMat), 0, 0, -0.66); blade.add(steel);
  // cape: a few hinged panels so it sways
  const capeMat = std({ color: 0x8a1c24, roughness: 0.9, side: THREE.DoubleSide });
  const cape = new THREE.Group(); cape.position.set(0, 0.58, 0.15); u.torso.add(cape);
  const capeSeg = []; let parent = cape;
  for (let i = 0; i < 3; i++) { const seg = new THREE.Group(); seg.position.y = i ? -0.3 : 0; parent.add(seg); seg.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.5 + i * 0.06, 0.31), capeMat), 0, -0.15, 0)); capeSeg.push(seg); parent = seg; }
  u.blade = blade; u.edgeMat = edgeMat; u.cape = capeSeg;
  g.scale.setScalar(1.08);
  return g;
}
// attack poses: kind 'light0..2', 'spin', 'gale', 'dodge'; p = 0..1 through the move
export function poseHero(g, run, phase, move, p, t) {
  poseHuman(g, run, phase, move);
  const u = g.userData;
  u.cape.forEach((s, i) => { s.rotation.x = 0.15 + run * 0.35 + Math.sin(t * 3 + i) * 0.06 + i * 0.05; });
  u.edgeMat.emissive.setRGB(move === 'gale' ? 1.6 : 0, move === 'gale' ? 1.2 : 0, move === 'gale' ? 2.4 : 0);
  u.body.rotation.set(0, 0, 0);
  if (!move) return;
  const e = Math.sin(Math.min(1, p) * PI);
  if (move === 'light0') { u.arms[1].sh.rotation.set(-1.6 + p * 2.2, 0, -0.6 + p * 1.2); u.torso.rotation.y = 0.6 - p * 1.2; }
  else if (move === 'light1') { u.arms[1].sh.rotation.set(-1.4 + p * 1.8, 0, 0.8 - p * 1.6); u.torso.rotation.y = -0.6 + p * 1.2; }
  else if (move === 'light2') { u.arms[1].sh.rotation.set(-2.8 + p * 3.4, 0, 0); u.arms[1].el.rotation.x = -0.2; u.body.rotation.x = -0.2 * e; }
  else if (move === 'spin') { u.body.rotation.y = -p * PI * 2; u.arms[1].sh.rotation.set(-1.5, 0, -1.4); u.torso.rotation.y = 0; }
  else if (move === 'gale') { u.arms[1].sh.rotation.set(-1.55, 0, 0); u.arms[1].el.rotation.x = 0; u.body.rotation.x = -0.35 * e; }
  else if (move === 'dodge') { u.body.rotation.x = -0.6 * e; }
}

// ------------------------------------------------ the horse
export function makeHorse() {
  const g = new THREE.Group();
  const coat = std({ color: 0x6a4428, roughness: 0.75 }), dark = std({ color: 0x241810 }), leather = std({ color: 0x3a2414 }), gold = std({ color: 0xd8b060, metalness: 0.8, roughness: 0.3 });
  const body = new THREE.Group(); g.add(body);
  put(body, new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.2, 6, 12), coat), 0, 1.45, 0, PI / 2);
  const neck = new THREE.Group(); neck.position.set(0, 1.7, -0.75); body.add(neck); neck.rotation.x = -0.75;
  neck.add(at(box(0.3, 0.85, 0.42, coat), 0, 0.4, 0));
  neck.add(at(box(0.08, 0.8, 0.2, dark), 0, 0.42, 0.22)); // mane
  const head = new THREE.Group(); head.position.y = 0.85; neck.add(head); head.rotation.x = 1.25;
  head.add(at(box(0.26, 0.7, 0.3, coat), 0, 0.3, 0));
  for (const s of [-1, 1]) put(head, new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), coat), s * 0.09, 0.02, 0.12, -1.3);
  body.add(at(box(0.7, 0.12, 0.8, leather), 0, 1.9, 0.05)); // saddle
  body.add(at(box(0.74, 0.05, 0.84, gold), 0, 1.84, 0.05));
  const tail = new THREE.Group(); tail.position.set(0, 1.6, 0.95); body.add(tail);
  put(tail, box(0.12, 0.8, 0.12, dark), 0, -0.4, 0.1, 0.3);
  const legs = [[-0.24, -0.6], [0.24, -0.6], [-0.24, 0.62], [0.24, 0.62]].map(([x, z]) => {
    const hip = new THREE.Group(); hip.position.set(x, 1.2, z); body.add(hip);
    hip.add(at(box(0.16, 0.6, 0.2, coat), 0, -0.3, 0));
    const kn = new THREE.Group(); kn.position.y = -0.6; hip.add(kn);
    kn.add(at(box(0.12, 0.55, 0.14, coat), 0, -0.27, 0));
    kn.add(at(box(0.15, 0.1, 0.18, dark), 0, -0.56, 0));
    return { hip, kn };
  });
  // saddlebags that fill with trade crates
  const bags = [];
  for (let i = 0; i < 5; i++) { const b = at(box(0.3, 0.26, 0.3, std({ color: 0x8a6a3a })), (i % 2 ? 1 : -1) * 0.5, 1.55 - Math.floor(i / 2) * 0.05, 0.35 - Math.floor(i / 2) * 0.32); b.visible = false; body.add(b); bags.push(b); }
  g.userData = { body, legs, neck, tail, bags };
  return g;
}
export function poseHorse(g, gait, phase) {
  const u = g.userData;
  u.legs.forEach((l, i) => { const ph = phase + (i === 0 || i === 3 ? 0 : PI) + (i > 1 ? 0.4 : 0); l.hip.rotation.x = Math.sin(ph) * 0.6 * gait; l.kn.rotation.x = Math.max(0, Math.sin(ph + 1)) * 0.9 * gait; });
  u.body.position.y = Math.abs(Math.sin(phase)) * 0.12 * gait;
  u.neck.rotation.x = -0.75 + Math.sin(phase * 2) * 0.06 * gait;
  u.tail.rotation.x = 0.3 + gait * 0.5 + Math.sin(phase) * 0.1;
}

// ------------------------------------------------ monsters
export function makeEnemy(kind) {
  let g;
  if (kind === 'wolf') {
    g = new THREE.Group();
    const fur = std({ color: 0x6a6a70, roughness: 0.95 }), dark = std({ color: 0x2a2a2e });
    const body = new THREE.Group(); g.add(body);
    body.add(at(box(0.5, 0.48, 1.2, fur), 0, 0.85, 0));
    body.add(at(box(0.56, 0.55, 0.5, fur), 0, 0.92, -0.45)); // shoulders
    const head = new THREE.Group(); head.position.set(0, 1.05, -0.78); body.add(head);
    head.add(at(box(0.36, 0.34, 0.4, fur), 0, 0, 0));
    head.add(at(box(0.2, 0.18, 0.34, fur), 0, -0.06, -0.3));
    head.add(at(box(0.1, 0.06, 0.06, dark), 0, -0.02, -0.48));
    for (const s of [-1, 1]) { head.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), fur), s * 0.12, 0.25, 0.05)); head.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: hdr(0xffc040, 2.2) })), s * 0.1, 0.06, -0.2)); }
    const tail = at(box(0.12, 0.12, 0.6, fur), 0, 0.95, 0.85); tail.rotation.x = 0.5; body.add(tail);
    const legs = [[-0.18, -0.45], [0.18, -0.45], [-0.18, 0.45], [0.18, 0.45]].map(([x, z]) => { const hip = new THREE.Group(); hip.position.set(x, 0.7, z); body.add(hip); hip.add(at(box(0.12, 0.68, 0.14, fur), 0, -0.34, 0)); return hip; });
    g.userData = { body, legs, head, quad: true };
  } else if (kind === 'imp') {
    g = humanoid({ cloth: 0x8a2a1c, skin: 0xb83a22, leg: 0x5a1a10 });
    const h = g.userData.head;
    for (const s of [-1, 1]) put(h, new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 6), std({ color: 0xe8d8b0 })), s * 0.09, 0.28, 0, 0, -s * 0.4);
    for (const s of [-1, 1]) h.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: hdr(0xffe040, 2.5) })), s * 0.05, 0.1, -0.12));
    g.userData.body.scale.set(0.95, 0.8, 0.95);
  } else {
    const chief = kind === 'chief';
    g = humanoid({ cloth: chief ? 0x6a1414 : 0x5a4a30, leg: 0x2a2018, mask: 0x1a1a1a, hood: chief ? null : 0x3a2e1e, hair: chief ? 0x8a2414 : null, armour: chief, metal: 0x6a6460 });
    const axe = new THREE.Group(); axe.position.y = -0.36; g.userData.arms[1].el.add(axe);
    axe.add(at(box(0.05, 0.05, 0.9, std({ color: 0x4a3018 })), 0, 0, -0.35));
    axe.add(at(box(0.04, 0.3, 0.26, std({ color: 0x9a9ea4, metalness: 0.8, roughness: 0.35 })), 0, 0.1, -0.72));
    if (chief) g.scale.setScalar(1.45);
  }
  // a health bar that faces the camera, and a warning ring under its feet when it winds up
  const barT = canvasTex(128, 20);
  const bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: barT, depthTest: false, transparent: true }));
  bar.scale.set(1.1, 0.17, 1); bar.position.y = kind === 'wolf' ? 1.6 : 2.25; bar.renderOrder = 50; g.add(bar);
  const warn = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 32), new THREE.MeshBasicMaterial({ color: hdr(0xff3020, 2.2), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  warn.rotation.x = -PI / 2; warn.position.y = 0.06; g.add(warn);
  g.userData.bar = bar; g.userData.barT = barT; g.userData.warn = warn; g.userData.kind = kind;
  return g;
}
export function drawBar(g, frac, boss) {
  redraw(g.userData.barT, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(0, 0, w, h); x.fillStyle = boss ? '#ff8a2a' : '#e8402a'; x.fillRect(2, 2, (w - 4) * Math.max(0, frac), h - 4); });
}
export function poseEnemy(g, run, phase, windup, hitP) {
  const u = g.userData;
  if (u.quad) {
    u.legs.forEach((l, i) => { l.rotation.x = Math.sin(phase + (i === 0 || i === 3 ? 0 : PI)) * 0.7 * run; });
    u.body.position.y = Math.abs(Math.sin(phase)) * 0.05 * run;
    u.head.rotation.x = windup > 0 ? -0.3 : hitP > 0 ? 0.4 * Math.sin(hitP * PI) : 0;
    u.body.rotation.x = windup > 0 ? 0.12 : hitP > 0 ? -0.25 * Math.sin(hitP * PI) : 0;
  } else {
    poseHuman(g, run, phase, windup > 0 || hitP > 0 ? 1 : null);
    if (windup > 0) { u.arms[1].sh.rotation.set(-2.6, 0, 0); u.torso.rotation.y = 0.3; }
    else if (hitP > 0) { u.arms[1].sh.rotation.set(-2.6 + hitP * 3.2, 0, 0); u.torso.rotation.y = 0.3 - hitP * 0.6; }
  }
  u.warn.material.opacity = windup > 0 ? 0.5 + 0.4 * Math.sin(performance.now() / 50) : 0;
}

// ------------------------------------------------ effects: slash arcs, sparks, damage numbers
export function createFx(root) {
  const arcs = [], sparks = [], nums = [];
  const arcMat = () => new THREE.MeshBasicMaterial({ color: hdr(0xbfe0ff, 2.4), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  function slash(x, y, z, h, r = 2.6, sweep = 2.2, col) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.55, r, 32, 1, -sweep / 2, sweep), arcMat());
    if (col) m.material.color.copy(col);
    m.rotation.x = -PI / 2; const grp = new THREE.Group(); grp.add(m); grp.position.set(x, y, z); grp.rotation.y = PI / 2 - (h * PI) / 180;
    root.add(grp); arcs.push({ grp, m, life: 0.22, t: 0 });
  }
  const sparkGeo = new THREE.SphereGeometry(0.05, 6, 4);
  function burst(x, y, z, n = 10, col = 0xffd080) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: hdr(col, 3), transparent: true }));
      m.position.set(x, y, z); root.add(m);
      sparks.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 5 + 1, (Math.random() - 0.5) * 7), life: 0.5 + Math.random() * 0.3 });
    }
  }
  function number(x, y, z, text, col = '#ffffff', big = false) {
    const t = canvasTex(256, 96, (c, w, h) => { c.font = `900 ${big ? 72 : 58}px 'Segoe UI', Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(text, w / 2, h / 2); c.fillStyle = col; c.fillText(text, w / 2, h / 2); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, color: new THREE.Color(0.93, 0.93, 0.93) }));
    s.scale.set(big ? 1.6 : 1.2, big ? 0.6 : 0.45, 1); s.position.set(x, y, z); s.renderOrder = 60; root.add(s);
    nums.push({ s, life: 1.0, vy: 1.6 });
  }
  function update(dt) {
    for (let i = arcs.length - 1; i >= 0; i--) { const a = arcs[i]; a.t += dt; a.m.material.opacity = 0.9 * (1 - a.t / a.life); a.grp.scale.setScalar(1 + a.t * 1.5); if (a.t >= a.life) { root.remove(a.grp); a.m.geometry.dispose(); a.m.material.dispose(); arcs.splice(i, 1); } }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.life -= dt; s.v.y -= 12 * dt; s.m.position.addScaledVector(s.v, dt); s.m.material.opacity = Math.max(0, s.life * 2); if (s.life <= 0) { root.remove(s.m); s.m.material.dispose(); sparks.splice(i, 1); } }
    for (let i = nums.length - 1; i >= 0; i--) { const n = nums[i]; n.life -= dt; n.s.position.y += n.vy * dt; n.s.material.opacity = Math.min(1, n.life * 2.5); if (n.life <= 0) { root.remove(n.s); n.s.material.map.dispose(); n.s.material.dispose(); nums.splice(i, 1); } }
  }
  return { slash, burst, number, update };
}
