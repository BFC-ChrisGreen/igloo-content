// BACKDOOR: things fixed in the room rather than the tower. In front of the thief: the objective strip, notes
// and banners. Behind: the big map (the hacker's pad on the Surface, or a lookout map everyone can watch)
// and the OPS button for the facilitator.
import * as THREE from 'three';
import { DESKTOP } from './engine.js';
import { canvasTex, redraw, rr, T, fitT, wrap, UI, HAND, dirAt } from './util.js';

const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function plane(rig, w, h, tw, th, order) {
  const tex = canvasTex(tw, th);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
  mesh.renderOrder = order; rig.add(mesh);
  return { tex, mesh };
}
function placeAt(obj, az, dist, y) { obj.position.copy(dirAt(az)).multiplyScalar(dist); obj.position.y = y; obj.lookAt(0, y, 0); }

export function createHud(rig, S, G) {
  // ------------------------------------------------ the strip under the thief's view
  const strip = plane(rig, 2.3, 2.3 * 220 / 1700, 1700, 220, 930); placeAt(strip.mesh, 0, 2.5, -0.78);
  let prompt = null, lastStrip = '';
  function drawStrip() {
    const key = [S.objective, prompt, Math.ceil(S.left), Math.ceil(S.alarmLeft), Math.round(S.alert / 4), S.alarm, S.hacking, G.started, G.over].join('|');
    if (key === lastStrip) return; lastStrip = key;
    redraw(strip.tex, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      if (!G.started || G.over) return;
      rr(x, 0, 60, w, h - 60, 22, 'rgba(6,8,14,0.86)', S.alarm ? '#ff3b4f' : '#29d8ff', 3);
      if (prompt) { const pw = Math.min(w - 200, 900); rr(x, (w - pw) / 2, 0, pw, 52, 16, 'rgba(10,40,24,0.92)', '#3dff9a', 3); fitT(x, prompt, w / 2, 28, pw - 40, 30, '#ffffff', 700, 'center', UI); }
      const n = wrap(x, S.objective, 0, 0, 1080, 32, 38, null, 500);
      wrap(x, S.objective, 34, 140 - (n - 1) * 19, 1080, 32, 38, '#ffffff', 500, UI);
      T(x, S.alarm ? fmt(S.alarmLeft) : fmt(S.left), w - 36, 116, 52, S.alarm ? '#ff3b4f' : '#ffffff', 800, 'right', UI);
      fitT(x, S.alarm ? 'TO ESCAPE' : 'UNTIL DAWN', w - 36, 162, 220, 22, '#8792a6', 600, 'right', UI);
      T(x, 'ALERT', 1150, 104, 22, '#8792a6', 700, 'left', UI);
      rr(x, 1150, 124, 260, 22, 11, '#1a2230');
      const a = Math.min(1, S.alert / 100);
      if (a > 0.01) rr(x, 1150, 124, Math.max(22, 260 * a), 22, 11, a > 0.7 || S.alarm ? '#ff3b4f' : a > 0.35 ? '#ffb02e' : '#29d8ff');
      if (S.hacking) fitT(x, `Hacker is on: ${S.hacking}`, 1150, 176, 300, 22, '#ff3fa4', 600, 'left', UI);
    });
  }
  // ------------------------------------------------ notes the thief reads
  const note = plane(rig, 1.5, 0.857, 1400, 800, 940); placeAt(note.mesh, 0, 2.2, 0.22);
  note.mesh.material.opacity = 0; let noteOpen = null, noteT = 0;
  function showNote(n) {
    noteOpen = n; noteT = 0;
    if (!n) return;
    redraw(note.tex, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      rr(x, 0, 0, w, h, 30, n.paper ? '#fbf6dc' : 'rgba(8,10,16,0.94)', n.paper ? '#c8b060' : '#29d8ff', 5);
      fitT(x, n.title, w / 2, 80, w - 100, 50, n.paper ? '#1c2a6a' : '#29d8ff', 800, 'center', UI);
      const parts = n.text.split('\n'); let y = 180;
      for (const p of parts) y += wrap(x, p, w / 2, y, w - 140, 44, 58, n.paper ? '#1d2a6a' : '#ffffff', 600, n.paper ? HAND : UI, 'center') * 58 + 22;
      fitT(x, 'Read it out to your hacker', w / 2, h - 50, w - 100, 28, n.paper ? '#6a6040' : '#8792a6', 500, 'center', UI);
    });
  }
  // ------------------------------------------------ banners
  const ban = plane(rig, 2.6, 0.52, 1600, 320, 945); placeAt(ban.mesh, 0, 2.3, 0.62);
  ban.mesh.material.opacity = 0; let banT = 0;
  function showBanner(title, sub, col) {
    banT = 3.6;
    redraw(ban.tex, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      rr(x, 0, 0, w, h, 30, 'rgba(6,8,14,0.9)', col, 5);
      x.save(); x.shadowColor = col; x.shadowBlur = 24; fitT(x, title, w / 2, 120, w - 100, 120, col, 900, 'center', UI); x.restore();
      fitT(x, sub, w / 2, 245, w - 100, 40, '#ffffff', 600, 'center', UI);
    });
  }
  // ------------------------------------------------ behind: the big map
  const BW = 900, BH = 1500, bw = 0.95, bh = bw * BH / BW;
  const backAz = 180;
  const back = plane(rig, bw, bh, BW, BH, 820); placeAt(back.mesh, backAz, 2.2, -0.02);
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(bw + 0.05, bh + 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.6, 1.2), transparent: true, opacity: 0.6, depthTest: false, depthWrite: false }));
  frame.renderOrder = 819; placeAt(frame, backAz, 2.205, -0.02); rig.add(frame);
  // ------------------------------------------------ OPS: the facilitator menu
  const opsAz = DESKTOP ? 26 : 151, opsY = DESKTOP ? -0.55 : -0.42;
  const ops = plane(rig, 0.34, 0.15, 340, 150, 830); placeAt(ops.mesh, opsAz, 2.2, opsY);
  redraw(ops.tex, (x, w, h) => { rr(x, 4, 4, w - 8, h - 8, 22, 'rgba(14,20,32,0.95)', '#ff3fa4', 5); fitT(x, 'OPS', w / 2, h / 2 + 3, w - 40, 64, '#ff3fa4', 900, 'center', UI); });
  const ray = new THREE.Raycaster(), O = new THREE.Vector3();
  function hit(mesh, dir) {
    if (!dir) return null;
    ray.set(O, dir.clone().normalize());
    const h = ray.intersectObject(mesh)[0];
    return h ? h.uv : null;
  }
  return {
    strip, note, back, ops,
    get noteOpen() { return noteOpen; },
    setPrompt(p) { prompt = p; },
    showNote, showBanner,
    backDraw(drawFn) { redraw(back.tex, (x, w, h) => { x.save(); x.scale(w / 400, w / 400); drawFn(x, 400, h * 400 / w); x.restore(); }); },
    backHit(dir) { const uv = hit(back.mesh, dir); return uv ? [uv.x * 400, (1 - uv.y) * BH * 400 / BW] : null; },
    opsHit(dir) { return !!hit(ops.mesh, dir); },
    backDir: () => dirAt(backAz),
    update(dt) {
      drawStrip();
      if (noteOpen) noteT += dt;
      note.mesh.material.opacity += ((noteOpen ? 1 : 0) - note.mesh.material.opacity) * Math.min(1, dt * 8);
      banT = Math.max(0, banT - dt);
      ban.mesh.material.opacity += ((banT > 0.4 ? 1 : 0) - ban.mesh.material.opacity) * Math.min(1, dt * 6);
    },
    get noteAge() { return noteT; },
  };
}
