// The hacker's two wall consoles (map & systems, CCTV) and the thief's heads-up strip, fixed in the room.
import * as THREE from 'three';
import { canvasTex, redraw, rr, T, fitT, wrap, UI, MONO, dirAt } from './util.js';
import { MAP, MW, MH, at, TILE, DOORS, LASERS, CAMERAS, PHONES, AREAS, CAM_RANGE, CAM_HALF, START, JEWEL } from './heist.js';

export const KW = 1600, KH = 1000;
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// a panel placed on the ring around the players, facing the centre
function panelAt(group, az, dist, y, w, h) {
  group.position.copy(dirAt(az)).multiplyScalar(dist); group.position.y = y;
  group.lookAt(0, y, 0);
  void w; void h;
}
function overlay(w, h, tw, th, order) {
  const tex = canvasTex(tw, th);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
  mesh.renderOrder = order;
  return { tex, mesh };
}
// immediate-mode clickable canvas
function surface(tex, drawFn) {
  let regions = [], hover = null, dirty = true;
  const s = {
    region(x, y, w, h, id, fn) { regions.push({ x, y, w, h, id, fn }); return hover === id; },
    get hover() { return hover; }, get regions() { return regions; },
    redraw() { dirty = true; },
    draw(force) { if (!dirty && !force) return; regions = []; redraw(tex, (x, w, h) => drawFn(x, s, w, h)); dirty = false; },
    at(px, py) { for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r; } return null; },
    move(p) { const id = p ? (s.at(p[0], p[1]) || {}).id || null : null; if (id !== hover) { hover = id; dirty = true; } },
    click(p) { const r = s.at(p[0], p[1]); if (r && r.fn) { r.fn(p); dirty = true; return true; } return false; },
  };
  return s;
}
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const dis = st.disabled;
  const h = !dis && ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 12, dis ? '#1c2228' : h ? (st.hover || '#3f5466') : (st.bg || '#26323e'), st.border || null, 3);
  if (st.progress != null) { rr(x, X, Y + H - 8, W * st.progress, 8, 4, st.progCol || '#ffc040'); }
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 24, st.size || 28, dis ? '#5d6670' : h ? '#fff' : (st.fg || '#e8eef4'), 700, 'center', UI);
  return h;
}

export function createConsoles(rig, S, host) {
  const PW = 2.4, PH = 1.5, DIST = 2.2;
  // ------------------------------------------------------------ console A: map & systems
  const A = new THREE.Group(); panelAt(A, 148, DIST, 0, PW, PH); rig.add(A);
  const aBack = new THREE.Mesh(new THREE.PlaneGeometry(PW + 0.08, PH + 0.08), new THREE.MeshBasicMaterial({ color: 0x080b0e, transparent: true, depthTest: false, depthWrite: false }));
  aBack.renderOrder = 800; aBack.position.z = -0.001; A.add(aBack);
  const aO = overlay(PW, PH, KW, KH, 802); A.add(aO.mesh);
  const TS = 50, MX = 30, MY = 104; // map tile size and origin in canvas px
  const mapPx = (x, z) => [MX + (x / TILE) * TS, MY + (z / TILE) * TS];
  const kp = { open: null, val: '' };
  const kpTitle = { d1: 'Gallery door code', d2: 'Vault door code', pin: 'Case sensor PIN' };

  const drawA = (x, ui, w, h) => {
    x.fillStyle = '#0c1116'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#16202a'; x.fillRect(0, 0, w, 80);
    T(x, 'CREW CONSOLE', 30, 42, 36, '#ffc040', 800, 'left', UI);
    fitT(x, 'map and systems', 330, 44, 260, 24, '#7f93a6', 500, 'left', UI);
    const alarm = S.alarm;
    rr(x, 640, 14, 300, 52, 10, alarm ? '#7a1010' : '#1e2a36');
    fitT(x, alarm ? `ALARM  ${fmt(S.alarmLeft)}` : `DAWN SHIFT IN ${fmt(S.left)}`, 790, 42, 280, 30, alarm ? '#ffdddd' : '#ffffff', 800, 'center', UI);
    // alert meter
    T(x, 'ALERT', 980, 42, 24, '#9fb0bf', 700, 'left', UI);
    rr(x, 1066, 26, 300, 30, 8, '#1e2a36');
    const a = Math.min(1, S.alert / 100), col = alarm ? '#ff2a2a' : a > 0.7 ? '#ff4a3a' : a > 0.3 ? '#ffb030' : '#3ad07a';
    if (a > 0.01) rr(x, 1066, 26, 300 * a, 30, 8, col);
    fitT(x, alarm ? 'ALARM' : S.seenBy ? 'SEEN' : 'hidden', 1376, 42, 210, 26, alarm || S.seenBy ? '#ff7a6a' : '#7fd6a2', 700, 'left', UI);

    // ---- map
    x.save();
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
      const c = at(tx, ty), X = MX + tx * TS, Y = MY + ty * TS;
      if (c === '#') { x.fillStyle = '#05080a'; x.fillRect(X, Y, TS, TS); continue; }
      x.fillStyle = '#18324a'; x.fillRect(X, Y, TS, TS);
      x.strokeStyle = 'rgba(80,140,190,0.12)'; x.lineWidth = 1; x.strokeRect(X + 0.5, Y + 0.5, TS - 1, TS - 1);
      if (S.solo) ui.region(X, Y, TS, TS, `t${tx},${ty}`, () => host.soloGo(tx, ty));
    }
    // outlines of walls
    x.strokeStyle = '#5fa8d8'; x.lineWidth = 3;
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
      if (at(tx, ty) === '#') continue;
      const X = MX + tx * TS, Y = MY + ty * TS;
      x.beginPath();
      if (at(tx, ty - 1) === '#') { x.moveTo(X, Y); x.lineTo(X + TS, Y); }
      if (at(tx, ty + 1) === '#') { x.moveTo(X, Y + TS); x.lineTo(X + TS, Y + TS); }
      if (at(tx - 1, ty) === '#') { x.moveTo(X, Y); x.lineTo(X, Y + TS); }
      if (at(tx + 1, ty) === '#') { x.moveTo(X + TS, Y); x.lineTo(X + TS, Y + TS); }
      x.stroke();
    }
    for (const ar of AREAS) {
      const lx = ar.id === 'corridor' ? 14.5 : (ar.x0 + ar.x1 + 1) / 2, ly = ar.id === 'corridor' ? 2.55 : ar.id === 'vault' ? ar.y1 + 0.55 : ar.id === 'hall' ? ar.y1 + 0.55 : ar.id === 'gallery' ? 0.55 : ar.y0 - 0.45;
      fitT(x, ar.name, MX + lx * TS, MY + ly * TS, ar.id === 'lobby' ? 200 : 300, 20, '#6f9ec4', 700, 'center', UI);
    }
    // exit, jewel, desk-free (no spoilers: just the rooms and kit)
    { const [ex, ey] = [MX + (START[0] + 0.5) * TS, MY + (START[1] + 0.5) * TS]; x.strokeStyle = '#3aff8a'; x.lineWidth = 3; x.beginPath(); x.arc(ex, ey, 18, 0, 7); x.stroke(); fitT(x, 'EXIT', ex, ey + 32, 80, 18, '#3aff8a', 700, 'center', UI); }
    if (!S.jewelTaken) { const jx = MX + (JEWEL[0] + 0.5) * TS, jy = MY + (JEWEL[1] + 0.5) * TS; x.fillStyle = '#4a7aff'; x.beginPath(); x.moveTo(jx, jy - 14); x.lineTo(jx + 11, jy); x.lineTo(jx, jy + 14); x.lineTo(jx - 11, jy); x.fill(); }
    // camera cones, clipped to the rooms so they stop at walls
    x.save(); x.beginPath();
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (at(tx, ty) !== '#') x.rect(MX + tx * TS, MY + ty * TS, TS, TS);
    x.clip();
    for (const c of CAMERAS) {
      const cs = S.cams[c.id], [cx, cy] = mapPx(c.x, c.z), r = (CAM_RANGE / TILE) * TS;
      const a0 = ((cs.yaw - CAM_HALF - 90) * Math.PI) / 180, a1 = ((cs.yaw + CAM_HALF - 90) * Math.PI) / 180;
      x.fillStyle = cs.looped ? 'rgba(140,140,140,0.12)' : cs.seeing ? 'rgba(255,60,40,0.32)' : 'rgba(80,220,255,0.16)';
      x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r, a0, a1); x.closePath(); x.fill();
      x.fillStyle = cs.looped ? '#8a8a8a' : '#50dcff'; x.beginPath(); x.arc(cx, cy, 9, 0, 7); x.fill();
    }
    x.restore();
    for (const c of CAMERAS) { const cs = S.cams[c.id], [cx, cy] = mapPx(c.x, c.z); x.fillStyle = cs.looped ? '#8a8a8a' : '#50dcff'; x.beginPath(); x.arc(cx, cy, 9, 0, 7); x.fill(); fitT(x, c.id.toUpperCase(), cx + (c.x > 30 ? -30 : 26), cy - 16, 60, 18, cs.looped ? '#9a9a9a' : '#9fe8ff', 700, 'center', UI); }
    // lasers
    for (const L of LASERS) {
      const on = S.lasersOn, X = MX + L.tx * TS, Y = MY + L.ty * TS;
      x.strokeStyle = on ? '#ff3030' : 'rgba(255,80,80,0.3)'; x.lineWidth = 3; x.setLineDash(on ? [] : [6, 6]);
      for (const k of [0.3, 0.5, 0.7]) { x.beginPath(); if (L.beams === 'z') { x.moveTo(X + TS * k, Y); x.lineTo(X + TS * k, Y + TS); } else { x.moveTo(X, Y + TS * k); x.lineTo(X + TS, Y + TS * k); } x.stroke(); }
      x.setLineDash([]);
    }
    // doors
    for (const d of DOORS) {
      const X = MX + d.tx * TS, Y = MY + d.ty * TS, open = S.doors[d.id];
      x.fillStyle = open ? '#3ad07a' : '#ff4a3a'; x.fillRect(X + TS / 2 - 5, Y + 2, 10, TS - 4);
    }
    // phones
    for (const p of PHONES) {
      const X = MX + (p.tx + 0.5) * TS + (p.side === 'E' ? 16 : 0), Y = MY + (p.ty + 0.5) * TS - (p.side === 'N' ? 14 : 0), ring = S.phones[p.id].ringing;
      rr(x, X - 9, Y - 12, 18, 24, 4, ring ? '#ffc040' : '#c8d2dc');
      if (ring) { x.strokeStyle = '#ffc040'; x.lineWidth = 2; for (const rad of [16, 24]) { x.beginPath(); x.arc(X, Y, rad, -0.8, 0.8); x.stroke(); x.beginPath(); x.arc(X, Y, rad, Math.PI - 0.8, Math.PI + 0.8); x.stroke(); } }
    }
    // guards: only when a working camera can see them; otherwise a fading last-seen mark
    for (const g of S.guards) {
      if (g.seenAgo > 6) continue;
      const [gx, gy] = mapPx(g.lx, g.lz), live = g.seenAgo < 0.3, al = live ? 1 : Math.max(0, 1 - g.seenAgo / 6) * 0.6;
      if (live) { const a0 = ((g.lh - 35 - 90) * Math.PI) / 180, a1 = ((g.lh + 35 - 90) * Math.PI) / 180; x.fillStyle = 'rgba(255,170,40,0.22)'; x.beginPath(); x.moveTo(gx, gy); x.arc(gx, gy, (7 / TILE) * TS, a0, a1); x.closePath(); x.fill(); }
      x.globalAlpha = al; x.fillStyle = '#ff9a20'; x.beginPath(); x.arc(gx, gy, 12, 0, 7); x.fill(); x.globalAlpha = 1;
      if (!live) fitT(x, 'last seen', gx, gy + 24, 90, 16, 'rgba(255,170,60,0.8)', 600, 'center', UI);
    }
    // thief (crew tracker) and solo route
    if (S.soloPath && S.soloPath.length) { x.strokeStyle = 'rgba(80,255,140,0.6)'; x.lineWidth = 4; x.setLineDash([8, 8]); x.beginPath(); const [sx, sy] = mapPx(S.thief.x, S.thief.z); x.moveTo(sx, sy); for (const [tx, ty] of S.soloPath) x.lineTo(MX + (tx + 0.5) * TS, MY + (ty + 0.5) * TS); x.stroke(); x.setLineDash([]); }
    { const [px, py] = mapPx(S.thief.x, S.thief.z), hd = ((S.thief.h - 90) * Math.PI) / 180;
      x.fillStyle = '#3aff8a'; x.beginPath(); x.moveTo(px + Math.cos(hd) * 20, py + Math.sin(hd) * 20); x.lineTo(px + Math.cos(hd + 2.4) * 13, py + Math.sin(hd + 2.4) * 13); x.lineTo(px + Math.cos(hd - 2.4) * 13, py + Math.sin(hd - 2.4) * 13); x.closePath(); x.fill();
      x.strokeStyle = '#0c1116'; x.lineWidth = 2; x.stroke(); }
    x.restore();

    // legend under the map
    const LY = MY + MH * TS + 40;
    const leg = [['#3aff8a', 'Thief (tracker)'], ['#ff9a20', 'Guard on camera'], ['#50dcff', 'Camera view'], ['#ff3030', 'Lasers'], ['#ff4a3a', 'Locked door']];
    leg.forEach(([c, t], i) => { const X = MX + i * 205; x.fillStyle = c; x.beginPath(); x.arc(X + 10, LY, 9, 0, 7); x.fill(); fitT(x, t, X + 26, LY + 1, 170, 21, '#c8d4de', 500, 'left', UI); });
    fitT(x, S.solo ? 'Solo mode: click the map to move the thief there.' : 'Guards only show up on the map while a working camera can see them.', MX, LY + 44, 1000, 22, S.solo ? '#3aff8a' : '#8fa4b6', 500, 'left', UI);

    // ---- right column: systems, or the keypad
    const RX = 1100, RW = 470;
    if (kp.open) {
      rr(x, RX - 10, 96, RW + 20, 890, 16, '#121a22', '#ffc040', 3);
      fitT(x, kpTitle[kp.open], RX + RW / 2, 140, RW - 40, 34, '#ffc040', 800, 'center', UI);
      rr(x, RX + 30, 176, RW - 60, 96, 12, '#05080a', '#2e4256', 2);
      fitT(x, kp.val.padEnd(4, '·').split('').join(' '), RX + RW / 2, 226, RW - 100, 64, '#3aff8a', 700, 'center', MONO);
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'OK'];
      keys.forEach((k, i) => {
        const X = RX + 30 + (i % 3) * 140, Y = 296 + Math.floor(i / 3) * 128;
        button(x, ui, X, Y, 128, 116, k, 'k' + k, () => host.keypad(k), { size: k.length > 1 ? 34 : 54, bg: k === 'OK' ? '#1e6a3a' : k === 'CLR' ? '#4a2a2a' : '#26323e', hover: k === 'OK' ? '#27a04c' : k === 'CLR' ? '#7a3a3a' : '#3f5466' });
      });
      button(x, ui, RX + 30, 822, RW - 60, 90, 'Cancel', 'kcancel', () => host.keypad('cancel'), { size: 32 });
      return;
    }
    T(x, 'SYSTEMS', RX, 120, 28, '#ffc040', 800, 'left', UI);
    const row = (Y, name, status, good, label, id, fn, st = {}) => {
      rr(x, RX, Y, RW, 104, 12, '#141c24');
      fitT(x, name, RX + 20, Y + 32, 230, 26, '#e8eef4', 700, 'left', UI);
      rr(x, RX + 20, Y + 56, 130, 34, 8, good ? '#1e5a36' : '#5a1e1e');
      fitT(x, status, RX + 85, Y + 74, 118, 20, good ? '#9fffc0' : '#ffb0a8', 800, 'center', UI);
      button(x, ui, RX + 250, Y + 14, RW - 270, 76, label, id, fn, st);
    };
    row(150, 'Gallery door', S.doors.d1 ? 'OPEN' : 'LOCKED', S.doors.d1, S.doors.d1 ? 'Open' : 'Enter code', 'd1', () => host.openKeypad('d1'), { disabled: S.doors.d1, size: 28 });
    row(266, 'Vault door', S.doors.d2 ? 'OPEN' : 'LOCKED', S.doors.d2, S.doors.d2 ? 'Open' : 'Enter code', 'd2', () => host.openKeypad('d2'), { disabled: S.doors.d2, size: 28 });
    row(382, 'Case sensor', S.sensorOn ? 'ARMED' : 'OFF', !S.sensorOn, S.sensorOn ? 'Enter PIN' : 'Off', 'pin', () => host.openKeypad('pin'), { disabled: !S.sensorOn || S.jewelTaken, size: 28 });
    const lz = S.laserOff > 0, lcd = S.laserCool > 0;
    row(498, 'Laser grid', lz ? `OFF ${Math.ceil(S.laserOff)}s` : 'ON', lz, lz ? 'Switched off' : lcd ? `Recharging ${Math.ceil(S.laserCool)}s` : 'Switch off 8s', 'lasers', () => host.lasersOff(),
      { disabled: lz || lcd, size: 26, progress: lcd ? 1 - S.laserCool / 12 : null, bg: '#5a3a10', hover: '#8a5a18' });
    T(x, 'Ring a phone to pull a guard away', RX, 650, 24, '#9fb0bf', 600, 'left', UI);
    PHONES.forEach((p, i) => {
      const ph = S.phones[p.id], X = RX + i * (RW / 2 + 5), W = RW / 2 - 5;
      button(x, ui, X, 674, W, 90, ph.ringing ? 'Ringing…' : ph.cool > 0 ? `Wait ${Math.ceil(ph.cool)}s` : `Ring ${p.name.split(' ')[0].toLowerCase()}`, p.id, () => host.ring(p.id),
        { disabled: ph.ringing || ph.cool > 0, size: 27, progress: ph.cool > 0 && !ph.ringing ? 1 - ph.cool / 25 : null });
    });
    if (S.solo) {
      T(x, 'Solo: thief controls', RX, 800, 22, '#3aff8a', 700, 'left', UI);
      const sb = (i, label, id, fn, on) => button(x, ui, RX + i * 160, 822, 150, 72, label, id, fn, { size: 24, bg: on ? '#1e5a36' : '#26323e' });
      sb(0, 'Use / read', 'suse', () => host.soloUse(), false);
      sb(1, S.crouch ? 'Crouching' : 'Crouch', 'scrouch', () => host.soloCrouch(), S.crouch);
      sb(2, S.torchOn ? 'Torch on' : 'Torch', 'storch', () => host.soloTorch(), S.torchOn);
    }
    button(x, ui, RX + RW - 200, 918, 200, 60, 'Facilitator', 'menu', () => host.menu(), { size: 22, bg: '#1a2028', hover: '#34404c', fg: '#8fa4b6' });
  };
  const sA = surface(aO.tex, drawA);

  // ------------------------------------------------------------ console B: CCTV
  const B = new THREE.Group(); panelAt(B, 212, DIST, 0, PW, PH); rig.add(B);
  const bBack = new THREE.Mesh(new THREE.PlaneGeometry(PW + 0.08, PH + 0.08), new THREE.MeshBasicMaterial({ color: 0x080b0e, transparent: true, depthTest: false, depthWrite: false }));
  bBack.renderOrder = 800; bBack.position.z = -0.001; B.add(bBack);
  const FEED = [[24, 96, 764, 430], [812, 96, 764, 430], [24, 556, 764, 430], [812, 556, 764, 430]];
  const feeds = CAMERAS.map((c, i) => {
    const rt = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType });
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: rt.texture }, time: { value: 0 }, stat: { value: 0 }, roll: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float time, stat, roll; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec2 uv = vUv; uv.x += (h(vec2(floor(uv.y * 180.), floor(time * 20.))) - .5) * .004 * (1. + stat * 6.);
          vec3 c = texture2D(map, uv).rgb; float l = dot(c, vec3(.3, .59, .11));
          l = pow(max(l, 0.), .55) * 1.25;
          vec3 col = vec3(.72, 1., .78) * l;
          col *= .88 + .12 * sin(uv.y * 600.);
          float n = h(uv * vec2(512., 288.) + fract(time) * 50.);
          col += (n - .5) * .04;
          float band = smoothstep(.0, .06, abs(fract(uv.y + roll) - .5) - .38);
          col = mix(col, vec3(n) * .7, stat * (.25 + .75 * (1. - band)));
          col *= 1. - .45 * pow(length(uv - .5) * 1.25, 2.);
          gl_FragColor = vec4(min(col, vec3(.93)), 1.);
        }`,
      transparent: true, depthTest: false, depthWrite: false,
    });
    const [fx, fy, fw, fh] = FEED[i];
    const m = new THREE.Mesh(new THREE.PlaneGeometry((fw / KW) * PW, (fh / KH) * PH), mat);
    m.position.set(((fx + fw / 2) / KW - 0.5) * PW, (0.5 - (fy + fh / 2) / KH) * PH, 0.0005); m.renderOrder = 801; B.add(m);
    return { rt, mat, id: c.id };
  });
  const bO = overlay(PW, PH, KW, KH, 802); bO.mesh.position.z = 0.001; B.add(bO.mesh);
  const drawB = (x, ui, w) => {
    x.clearRect(0, 0, w, KH);
    x.fillStyle = '#16202a'; x.fillRect(0, 0, w, 80);
    T(x, 'CCTV', 30, 42, 36, '#ffc040', 800, 'left', UI);
    fitT(x, 'loop a camera to blind it for 15 seconds', 150, 44, 620, 24, '#7f93a6', 500, 'left', UI);
    const clock = new Date(Date.UTC(2026, 0, 1, 2, 14, 0) + S.elapsed * 1000 * 6);
    fitT(x, `${String(clock.getUTCHours()).padStart(2, '0')}:${String(clock.getUTCMinutes()).padStart(2, '0')}:${String(clock.getUTCSeconds()).padStart(2, '0')}`, w - 30, 42, 200, 30, '#9fe8ff', 700, 'right', MONO);
    CAMERAS.forEach((c, i) => {
      const [fx, fy, fw, fh] = FEED[i], cs = S.cams[c.id];
      x.strokeStyle = cs.seeing ? '#ff3a2a' : '#2e4256'; x.lineWidth = cs.seeing ? 6 : 3; x.strokeRect(fx - 2, fy - 2, fw + 4, fh + 4);
      rr(x, fx + 12, fy + 12, 330, 40, 8, 'rgba(0,0,0,0.55)');
      fitT(x, c.name, fx + 24, fy + 33, 310, 24, '#e8ffe8', 700, 'left', UI);
      if (!cs.looped) { x.fillStyle = Math.floor(S.elapsed * 2) % 2 ? '#ff2a2a' : '#7a1010'; x.beginPath(); x.arc(fx + fw - 90, fy + 32, 9, 0, 7); x.fill(); T(x, 'REC', fx + fw - 74, fy + 33, 22, '#ffdddd', 700, 'left', UI); }
      if (cs.seeing) { rr(x, fx + fw / 2 - 150, fy + fh / 2 - 34, 300, 68, 10, 'rgba(160,0,0,0.75)'); fitT(x, 'INTRUDER IN VIEW', fx + fw / 2, fy + fh / 2, 280, 32, '#fff', 800, 'center', UI); }
      if (cs.looped) { rr(x, fx + 12, fy + fh - 60, 260, 46, 8, 'rgba(0,0,0,0.6)'); fitT(x, `LOOP PLAYING ${Math.ceil(cs.loop)}s`, fx + 26, fy + fh - 36, 236, 24, '#ffc040', 800, 'left', UI); }
      const lab = cs.looped ? 'Looped' : cs.cool > 0 ? `Wait ${Math.ceil(cs.cool)}s` : 'Loop camera';
      button(x, ui, fx + fw - 230, fy + fh - 78, 214, 66, lab, 'loop' + c.id, () => host.loop(c.id), { disabled: cs.looped || cs.cool > 0, size: 26, bg: 'rgba(30,60,90,0.9)', hover: '#2e6a9a', progress: cs.cool > 0 ? 1 - cs.cool / 10 : null });
    });
  };
  const sB = surface(bO.tex, drawB);

  // ------------------------------------------------------------ the thief's HUD (front, high) and prompts
  const hud = overlay(2.6, 2.6 * 220 / 1600, 1600, 220, 850);
  panelAt(hud.mesh, 0, 2.4, 0.98); rig.add(hud.mesh);
  const prompt = overlay(1.3, 1.3 * 120 / 1000, 1000, 120, 851);
  panelAt(prompt.mesh, 0, 2.4, -0.42); rig.add(prompt.mesh); prompt.mesh.visible = false;
  const note = overlay(2.0, 1.0, 1600, 800, 852);
  panelAt(note.mesh, 0, 2.3, 0.12); rig.add(note.mesh); note.mesh.visible = false;
  const banner = overlay(2.4, 0.42, 1600, 280, 853);
  panelAt(banner.mesh, 0, 2.35, 0.3); rig.add(banner.mesh); banner.mesh.visible = false;
  let lastHud = '';
  function drawHud() {
    const key = [Math.ceil(S.left), Math.round(S.alert), S.objective, S.alarm, Math.ceil(S.alarmLeft), S.torchOn, S.crouch, S.jewelTaken, S.seenBy, S.padName, S.solo].join('|');
    if (key === lastHud) return; lastHud = key;
    redraw(hud.tex, (x, w, h) => {
      rr(x, 0, 0, w, h, 26, 'rgba(6,10,14,0.78)');
      fitT(x, S.alarm ? fmt(S.alarmLeft) : fmt(S.left), 160, 92, 280, 96, S.alarm ? '#ff4a3a' : S.left < 120 ? '#ffb030' : '#ffffff', 800, 'center', UI);
      fitT(x, S.alarm ? 'TO ESCAPE' : 'UNTIL DAWN SHIFT', 160, 168, 280, 24, '#9fb0bf', 700, 'center', UI);
      x.fillStyle = '#2e4256'; x.fillRect(320, 30, 3, h - 60);
      fitT(x, S.alarm ? 'ALARM!' : 'NEXT', 360, 58, 300, 26, S.alarm ? '#ff4a3a' : '#ffc040', 800, 'left', UI);
      { const n = wrap(x, S.objective, 0, 0, 760, 36, 44, null, 600, UI); if (n <= 2) wrap(x, S.objective, 360, 108, 760, 36, 44, '#ffffff', 600, UI); else wrap(x, S.objective, 360, 100, 760, 29, 35, '#ffffff', 600, UI); }
      x.fillStyle = '#2e4256'; x.fillRect(1150, 30, 3, h - 60);
      const a = Math.min(1, S.alert / 100), col = S.alarm ? '#ff2a2a' : a > 0.7 ? '#ff4a3a' : a > 0.3 ? '#ffb030' : '#3ad07a';
      // eye icon
      x.save(); x.translate(1215, 74); x.strokeStyle = col; x.lineWidth = 6; x.beginPath(); x.moveTo(-34, 0); x.quadraticCurveTo(0, -30, 34, 0); x.quadraticCurveTo(0, 30, -34, 0); x.stroke(); x.fillStyle = col; x.beginPath(); x.arc(0, 0, 10, 0, 7); x.fill(); x.restore();
      fitT(x, S.alarm ? 'ALARM' : S.seenBy ? 'SPOTTED' : a > 0.05 ? 'Careful…' : 'Hidden', 1270, 74, 300, 36, col, 800, 'left', UI);
      rr(x, 1180, 120, 380, 26, 8, '#1e2a36'); if (a > 0.01) rr(x, 1180, 120, 380 * a, 26, 8, col);
      const tags = [S.crouch ? 'CROUCHING' : null, S.torchOn ? 'TORCH ON' : null, S.jewelTaken ? 'SAPPHIRE' : null].filter(Boolean).join('  ·  ');
      fitT(x, tags || (S.solo ? 'solo mode' : S.padName ? 'controller ready' : 'no controller yet'), 1370, 180, 380, 22, tags ? '#9fe8ff' : '#6f8294', 700, 'center', UI);
    });
  }
  let promptText = null;
  function setPrompt(text) {
    if (text === promptText) return; promptText = text;
    prompt.mesh.visible = !!text;
    if (!text) return;
    redraw(prompt.tex, (x, w, h) => {
      x.font = `700 46px ${UI}`; const tw = Math.min(w - 20, x.measureText(text).width + 150);
      rr(x, (w - tw) / 2, 8, tw, h - 16, 50, 'rgba(6,10,14,0.85)', '#3ad07a', 4);
      x.fillStyle = '#2aa84a'; x.beginPath(); x.arc((w - tw) / 2 + 58, h / 2, 34, 0, 7); x.fill(); T(x, 'A', (w - tw) / 2 + 58, h / 2 + 2, 40, '#fff', 900, 'center', UI);
      fitT(x, text, (w - tw) / 2 + 108, h / 2 + 2, tw - 130, 46, '#ffffff', 700, 'left', UI);
    });
  }
  let noteOpen = null;
  function showNote(r) {
    noteOpen = r; note.mesh.visible = !!r; if (!r) return;
    redraw(note.tex, (x, w, h) => {
      rr(x, 0, 0, w, h, 28, 'rgba(250,246,226,0.96)', '#c9a45a', 8);
      fitT(x, r.title, 60, 80, w - 400, 52, '#5a3a10', 800, 'left', UI);
      rr(x, w - 330, 40, 280, 70, 35, '#d8cfa8'); x.fillStyle = '#c42b1c'; x.beginPath(); x.arc(w - 290, 75, 26, 0, 7); x.fill(); T(x, 'B', w - 290, 77, 30, '#fff', 900, 'center', UI); fitT(x, 'to close', w - 250, 77, 180, 30, '#5a3a10', 700, 'left', UI);
      let y = 190;
      for (const para of r.text.split('\n')) { y += wrap(x, para, 60, y, w - 120, 58, 74, '#1d1a12', 600, UI) * 74 + 30; }
    });
  }
  let bannerT = 0;
  function showBanner(text, sub, col) {
    banner.mesh.visible = true; bannerT = 3.5;
    redraw(banner.tex, (x, w, h) => { rr(x, 0, 0, w, h, 30, 'rgba(6,10,14,0.88)', col, 6); fitT(x, text, w / 2, 110, w - 80, 110, col, 900, 'center', UI); if (sub) fitT(x, sub, w / 2, 210, w - 120, 44, '#e8eef4', 600, 'center', UI); });
  }

  // ------------------------------------------------------------ pointer hit testing
  const ray = new THREE.Raycaster(), O = new THREE.Vector3();
  const targets = [[aO.mesh, sA], [bO.mesh, sB]];
  function hit(dir) {
    if (!dir) return null;
    ray.set(O, dir.clone().normalize());
    for (const [mesh, s] of targets) { const h = ray.intersectObject(mesh)[0]; if (h) return { s, p: [h.uv.x * KW, (1 - h.uv.y) * KH] }; }
    return null;
  }
  let hovered = null, t = 0;
  return {
    feeds, A, B, hud: hud.mesh,
    kp,
    move(dir) { const h = hit(dir); if (hovered && (!h || h.s !== hovered)) hovered.move(null); hovered = h ? h.s : null; if (h) h.s.move(h.p); return !!h; },
    click(dir) { const h = hit(dir); if (!h) return false; h.s.click(h.p); return true; },
    hoverLabel(dir) { const h = hit(dir); if (!h) return null; const r = h.s.at(h.p[0], h.p[1]); return r ? r.id : null; },
    setPrompt, showNote, get noteOpen() { return noteOpen; }, showBanner,
    update(dt) {
      t += dt;
      feeds.forEach((f) => { const cs = S.cams[f.id]; f.mat.uniforms.time.value = t; f.mat.uniforms.stat.value = cs.looped ? 0.18 : cs.flick || 0; f.mat.uniforms.roll.value = cs.looped ? t * 0.25 : 0; });
      if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) { sA.redraw(); sB.redraw(); }
      sA.draw(); sB.draw(); drawHud();
      if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.mesh.visible = false; }
    },
    redraw() { sA.redraw(); sB.redraw(); },
    // test helpers: canvas px -> world direction
    pointOn(which, px, py) { const mesh = which === 'A' ? aO.mesh : bO.mesh; mesh.updateMatrixWorld(); return new THREE.Vector3((px / KW - 0.5) * PW, (0.5 - py / KH) * PH, 0).applyMatrix4(mesh.matrixWorld); },
    regions(which) { return (which === 'A' ? sA : sB).regions; },
    png(which) { const m = { A: aO, B: bO, hud, prompt, note, banner }[which]; return m.tex.userData.canvas.toDataURL(); },
  };
}
