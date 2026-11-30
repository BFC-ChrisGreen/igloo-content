import * as THREE from 'three';
import { CFG, PREVIEW, createEngine } from './engine.js';
import { createUI, CW, CH } from './ui.js';
import { createAudio } from './audio.js';
import { onLogo, drawLogo } from './logo.js';
import { buildWorld, setScene, updateWorld, cutscene, CUT_EVENTS } from './world.js';
import { createMap } from './map.js';
import { createDM, createBanners } from './dm.js';
import { connectDMRemote } from './dmremote.js';
import { CUTSCENES, MAPS } from './data.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, T, UI } from './util.js';

const q = new URLSearchParams(location.search);
const RENDER = q.get('render'); // offline cutscene rendering: ?render=wake
const E = createEngine({ bloom: 0.55, bloomRadius: 0.55, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const sfx = createAudio({ listener: () => (PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI), subtitle: (who, text, az, dur) => showSubtitle(who, text, dur) });

const content = new THREE.Group(); E.world.add(content);
const W = buildWorld(content);
const map = createMap(E.world);
const banners = createBanners(E.rig);
const ui = createUI(E.rig);
const state = { scene: 'hall', cut: null, cutT: 0, music: 0, started: false, shake: 0, fired: new Set(), video: null };
let audioStatus = null;

const host = {
  state,
  scene(id) { stopCut(); fadeTo(() => { state.scene = id; setScene(W, id); if (MAPS[id]) map.setMap(id); else map.on = false; host.music(id === 'collapse' ? 2 : id === 'dawn' ? 3 : dm.D.combat ? (id === 'throne' ? 2 : 1) : 0); sfx.engine(id === 'dawn' ? 0.2 : 1); }); },
  cut(id) { playCut(id); },
  music(l) { state.music = l; },
  banner(t, o) { banners.show(t, o); },
  status(a, b, c) { banners.setStatus(a, b, c); },
  say(id) { sfx.speak(id, { style: 'evil', az: 0 }); },
  effect(id) {
    if (id === 'rumble') { sfx.fx('rumble'); state.shake = 1.2; }
    else if (id === 'whisper') sfx.fx('whisper');
    else if (id === 'heartbeat') { sfx.fx('heartbeat', 0); setTimeout(() => sfx.fx('heartbeat', 0), 900); }
    else if (id === 'roar') { sfx.fx('roar', 0); state.shake = 0.8; }
    else if (id === 'flare') { sfx.fx('ignite', 0); state.flare = 1.5; }
  },
};
const dm = createDM(E.rig, map, host, sfx);

// ---------------------------------------------------------------- fades and cutscenes
let fade = { k: 1, target: 1, then: null };
function fadeTo(fn) { fade.target = 0; fade.then = fn; }
const videos = {};
const vidSphere = new THREE.Mesh(new THREE.SphereGeometry(60, 64, 32), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { map: { value: null } },
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D map; varying vec3 vD; void main(){ vec3 d = normalize(vD); float lon = atan(d.x, -d.z); float lat = asin(clamp(d.y,-1.,1.)); vec2 uv = vec2(lon / 6.2831853 + .5, lat / 3.1415927 + .5); vec3 c = texture2D(map, uv).rgb; gl_FragColor = vec4(pow(c, vec3(2.2)), 1.); }',
}));
vidSphere.renderOrder = 1; vidSphere.visible = false; E.rig.add(vidSphere);
if (!RENDER) for (const c of CUTSCENES) { // use a pre-rendered video if one sits next to this page
  const src = (window.HC_VIDEOS || {})[c.id]; if (!src) continue;
  const v = document.createElement('video'); v.src = src; v.preload = 'auto'; v.muted = true; v.playsInline = true;
  v.addEventListener('loadeddata', () => { videos[c.id] = v; }); v.load();
}
function playCut(id) {
  stopCut();
  const c = CUTSCENES.find((k) => k.id === id); state.cut = id; state.cutT = 0; state.fired = new Set(); map.on = false; banners.setStatus(null);
  const v = videos[id];
  if (v) { state.video = v; v.currentTime = 0; v.play().catch(() => {}); const t = new THREE.VideoTexture(v); t.colorSpace = THREE.NoColorSpace; vidSphere.material.uniforms.map.value = t; vidSphere.visible = true; content.visible = false; }
  state.cutLen = c.len; state.after = c.after;
}
function stopCut() { if (!state.cut) return; if (state.video) { state.video.pause(); state.video = null; } vidSphere.visible = false; content.visible = true; state.cut = null; content.position.set(0, 0, 0); }
function endCut() {
  const after = state.after; stopCut();
  state.scene = after; setScene(W, after, { awake: true }); if (MAPS[after]) map.setMap(after);
  E.projMat.uniforms.fade.value = 1; E.projMat.uniforms.flash.value = 0;
}
function cutUpdate(dt) {
  if (!state.cut) return;
  state.cutT = state.video ? state.video.currentTime : state.cutT + dt;
  const t = state.cutT;
  for (const [i, ev] of CUT_EVENTS[state.cut].entries()) {
    if (t < ev[0] || state.fired.has(i)) continue; state.fired.add(i);
    const [, kind, a, b] = ev;
    if (kind === 'sfx') sfx.fx(a, b); else if (kind === 'banner') banners.show(a, { big: true }); else if (kind === 'music') host.music(a); else if (kind === 'shake') state.shake = a; else if (kind === 'voice') sfx.speak(a, { style: 'evil', az: 0 });
  }
  if (!state.video) { const r = cutscene(W, state.cut, t, content); E.projMat.uniforms.fade.value = r.fade; E.projMat.uniforms.flash.value = r.flash; }
  if (t >= state.cutLen || (state.video && state.video.ended)) endCut();
}

// ---------------------------------------------------------------- start screen
const intro = {
  noClose: true,
  draw(x, ui2, w, h) {
    const g = x.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#1e1a14'); g.addColorStop(1, '#070605'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#6a5432'; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28);
    drawLogo(x, 40, 34, 190);
    T(x, 'THE HOLLOW CROWN', w / 2, 230, 116, '#e8c070', 700, 'center', "Georgia, 'Palatino Linotype', serif");
    fitT(x, 'A ONE-SHOT FOR FOUR LEVEL 3 HEROES', w / 2, 310, 900, 32, '#b8a888', 700, 'center', UI);
    wrap(x, 'Hand out the character sheets. Ask each player to say their hero’s name and one thing about them. Then press Begin and read the cold open.', w / 2, 390, 1180, 32, 44, '#e8e0d0', 500, UI, 'center');
    wrap(x, 'The DM’s control panel is on the wall behind you: scenes, cutscenes, the battle map, initiative and dice.', w / 2, 540, 1180, 26, 36, '#9a8e78', 500, UI, 'center');
    const hv = ui2.region(w / 2 - 230, 690, 460, 130, 'begin', () => { sfx.unlock(); begin(); });
    rr(x, w / 2 - 230, 690, 460, 130, 18, hv ? '#7a2a1a' : '#5a1a10', '#e8c070', 4);
    fitT(x, 'BEGIN', w / 2, 758, 400, 60, '#f8e8c8', 800, 'center', "Georgia, serif");
    fitT(x, 'Includes material from SRD 5.2.1 by Wizards of the Coast LLC, licensed CC BY 4.0', w / 2, h - 50, 1300, 18, '#6a6050', 500, 'center', UI);
  },
};
function begin() { if (state.started) return; state.started = true; ui.close(); sfx.startMusic(); setScene(W, 'hall', { awake: false }); }
setScene(W, 'hall', { awake: false });

// ---------------------------------------------------------------- pointer
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(dir, null); return; }
  const over = dm.move(dir); ui.pointer(dir, null); void over;
}
function onClick(cx, cy) {
  sfx.unlock(); const dir = E.pointerDir(cx, cy); if (!dir) return;
  if (ui.app) { ui.click(dir); return; }
  if (dm.click(dir)) sfx.click();
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY); downAt = null; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.key === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); } });

// ---------------------------------------------------------------- subtitles for the King, on the front wall
const subT = canvasTex(1800, 200), subMat = new THREE.MeshBasicMaterial({ map: subT, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
{ const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4 * 200 / 1800), subMat); m.renderOrder = 960; m.position.copy(dirAt(0)).multiplyScalar(2.5); m.position.y = -0.85; m.lookAt(0, -0.85, 0); E.rig.add(m); }
let sub = null;
function showSubtitle(who, text, dur) { if (who === null) { sub = null; return; } sub = { text, until: performance.now() + dur * 1000 + 500 }; redraw(subT, (x, w, h) => { x.clearRect(0, 0, w, h); rr(x, 0, 0, w, h, 24, 'rgba(6,10,8,0.85)'); fitT(x, who, w / 2, 40, w - 80, 30, '#7ae0a0', 700, 'center', UI); wrap(x, text, w / 2, 76, w - 120, 40, 48, '#ffffff', 600, UI, 'center'); }); }

// ---------------------------------------------------------------- loop
const hud = document.getElementById('hud');
let last = performance.now(), gt = 0;
if (!RENDER) { ui.open(intro, dirAt(0)); onLogo(() => ui.redraw()); }
function step(dt) {
  gt += dt;
  if (!state.cut) updateWorld(W, dt, gt);
  cutUpdate(dt);
  if (state.flare > 0) { state.flare -= dt; W.flames.forEach((f) => { if (f.userData.col !== 0xffa850) f.userData.size0 = f.userData.size0 || f.userData.size; f.userData.size = (f.userData.size0 || f.userData.size) * (1 + Math.max(0, state.flare) * 0.8); }); } else W.flames.forEach((f) => { if (f.userData.size0) f.userData.size = f.userData.size0; });
  state.shake = Math.max(0, state.shake - dt * 0.8);
  const s = state.shake * 0.06; if (!state.cut || !state.video) { if (state.cut !== 'fall') content.position.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s * 0.5); }
  if (fade.target === 0) { fade.k = Math.max(0, fade.k - dt * 2.5); if (fade.k === 0) { fade.then && fade.then(); fade.then = null; fade.target = 1; } }
  else if (!state.cut) fade.k = Math.min(1, fade.k + dt * 1.6);
  if (!state.cut) E.projMat.uniforms.fade.value = fade.k;
  map.update(dt, gt); banners.update(dt); dm.update(dt, gt);
  subMat.opacity += ((sub && sub.until > performance.now() ? 1 : 0) - subMat.opacity) * Math.min(1, dt * 6);
  sfx.update({ left: 999, total: 999, elapsed: gt, over: false, level: state.started ? state.music : -1 });
  ui.update(dt);
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  step(dt);
  if (PREVIEW) hud.textContent = `Preview · ${state.scene}${state.cut ? ' · cutscene ' + state.cut : ''} · drag to look · F1 help`; else hud.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
if (RENDER) {
  // offline: no panels, deterministic time. The page waits for __renderAt(t) calls.
  dm.mesh.visible = false; banners.update(0); state.started = true;
  playCut(RENDER);
  window.__renderAt = (t) => { state.cutT = t; const r = cutscene(W, RENDER, t, content); E.projMat.uniforms.fade.value = r.fade; E.projMat.uniforms.flash.value = r.flash; updateWorld({ ...W, current: '' }, 0, t); for (const f of W.flames) if (f.parent && f.parent.visible) { const u = f.userData; u.f.scale.set(u.size * u.lit, u.size * 2 * u.lit, 1); } E.render(); return true; };
} else requestAnimationFrame(frame);

window.__hc = {
  E, W, map, dm, banners, ui, host, state, sfx,
  panelPNG() { const p = E.rig.children.find((c) => c.renderOrder === 901); return p.material.map.userData.canvas.toDataURL(); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); if (!r) return null; const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3(((r.x + r.w / 2) / CW - 0.5) * p.geometry.parameters.width, (0.5 - (r.y + r.h / 2) / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  clientOnDM(id) { const r = dm.regions().find((rr2) => rr2.id === id); return r ? E.dirToClient(dm.pointOn(r.x + r.w / 2, r.y + r.h / 2)) : null; },
  dmIds: () => dm.regions().map((r) => r.id),
};

// the DM screen on the Surface (through Igloo Remote on this PC)
if (!RENDER) connectDMRemote(dm, {
  begin: () => begin(), unlock: () => sfx.unlock(), click: () => sfx.click(), started: () => state.started,
  scene: () => state.scene, combat: () => !!dm.D.combat,
  active: () => { const t = map.active && map.byId(map.active); return t ? (t.hero ? 'hero' : t.type) : null; },
});
