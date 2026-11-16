// The gatehouse screens round the room: window, document tray, visitor list, CCTV, phone, decision desk.
import * as THREE from 'three';
import { canvasTex, redraw, rr, T, fitT, wrap, UI, MONO, dirAt } from './util.js';
import { portrait, outfitFor, drawDoc, DOC_SIZE } from './art.js';
import { REASONS, LEVEL_COL } from './data.js';

export const DEF = {
  window: { az: 0, w: 2.6, cw: 1600, ch: 1000, dist: 2.3 },
  tray: { az: 70, w: 2.1, cw: 1500, ch: 1000 },
  list: { az: 125, w: 1.6, cw: 900, ch: 1000 },
  cctv: { az: 180, w: 1.8, cw: 1200, ch: 900 },
  phone: { az: 235, w: 1.5, cw: 900, ch: 1000 },
  desk: { az: 295, w: 2.0, cw: 1400, ch: 1000 },
};
const INK = '#1a2028', PANEL = '#202831', EDGE = '#4a5a6a', TXT = '#e8eef4', DIM = '#8a9aaa', ACC = '#ffc040';

function surface(tex, drawFn) {
  let regions = [], hover = null;
  const s = {
    region(x, y, w, h, id, fn) { regions.push({ x, y, w, h, id, fn }); return hover === id; },
    get regions() { return regions; }, dirtyNow: true, last: 0,
    draw() { regions = []; redraw(tex, (x, w, h) => drawFn(x, s, w, h)); },
    at(px, py) { for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r; } return null; },
    move(p) { const id = p ? (s.at(p[0], p[1]) || {}).id || null : null; if (id !== hover) { hover = id; s.dirtyNow = true; } },
    click(p) { const r = s.at(p[0], p[1]); if (r && r.fn) { r.fn(p); s.dirtyNow = true; return true; } return false; },
  };
  return s;
}
function frame(x, w, h, title, sub) {
  rr(x, 0, 0, w, h, 26, PANEL, EDGE, 6);
  x.fillStyle = '#16202a'; rr(x, 3, 3, w - 6, 70, 24, '#16202a'); x.fillRect(3, 40, w - 6, 33);
  fitT(x, title, 34, 40, w * 0.6, 32, TXT, 800, 'left', UI);
  if (sub) fitT(x, sub, w - 34, 41, w * 0.4 - 60, 22, DIM, 600, 'right', UI);
}
function btn(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const dis = st.disabled, h = !dis && ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 14, dis ? '#1a2128' : h ? (st.hover || '#3f5466') : st.on ? (st.onBg || '#5a4a14') : (st.bg || '#2a3642'), dis ? '#2a333c' : st.on ? ACC : st.border || null, st.on ? 5 : 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 24, st.size || 30, dis ? '#56616c' : st.fg || TXT, 800, 'center', UI);
  return h;
}

export function createStations(rig, ST, host) {
  const surf = {}, meshes = {};
  for (const [id, d] of Object.entries(DEF)) {
    const tex = canvasTex(d.cw, d.ch), h = (d.w * d.ch) / d.cw;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(d.w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
    mesh.renderOrder = 805; mesh.position.copy(dirAt(d.az)).multiplyScalar(d.dist || 2.45); mesh.lookAt(0, 0, 0); rig.add(mesh);
    meshes[id] = mesh; surf[id] = surface(tex, (x, ui, w, hh) => DRAW[id](x, ui, w, hh));
  }
  const V = () => ST.visitor;

  // ------------------------------------------------ the window: the visitor, what they say, what you can ask
  function drawWindow(x, ui, w, h) {
    // night outside: sky, lamp glow, barrier
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1424'); g.addColorStop(0.6, '#1a2638'); g.addColorStop(1, '#2a2a30'); rr(x, 0, 0, w, h, 26, g);
    const lg = x.createRadialGradient(260, 140, 10, 260, 140, 420); lg.addColorStop(0, 'rgba(255,190,90,0.55)'); lg.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = lg; x.fillRect(0, 0, w, h);
    x.fillStyle = '#3a3a40'; x.fillRect(250, 140, 14, 520); x.fillStyle = '#ffd890'; x.beginPath(); x.ellipse(257, 140, 40, 14, 0, 0, 7); x.fill();
    x.fillStyle = '#c8302a'; for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#e8e8e8' : '#c8302a'; x.fillRect(900 + i * 70, 560, 70, 26); }
    x.fillStyle = '#2a2a2e'; x.fillRect(870, 540, 40, 160);
    for (let i = 0; i < 60; i++) { x.strokeStyle = 'rgba(180,200,230,0.18)'; x.lineWidth = 2; const rx = (i * 137 + ST.t * 900) % w, ry = (i * 89 + ST.t * 1400) % h; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - 6, ry + 26); x.stroke(); }
    const v = V();
    if (v && ST.arrive >= 0) {
      const k = Math.min(1, ST.arrive), o = outfitFor(v.role);
      x.save(); x.globalAlpha = k; portrait(x, 520, 520 + (1 - k) * 80, 330, v.face, o.col, { hivis: o.hivis, cap: o.cap, tie: o.tie }); x.restore();
      // speech
      if (ST.speech) { rr(x, 840, 110, 720, 360, 24, 'rgba(248,246,236,0.96)'); x.fillStyle = 'rgba(248,246,236,0.96)'; x.beginPath(); x.moveTo(860, 400); x.lineTo(760, 430); x.lineTo(880, 360); x.fill();
        fitT(x, v.name && ST.asked.who !== undefined ? v.name : 'Visitor', 870, 146, 660, 24, '#5a6a7a', 800, 'left', UI);
        wrap(x, ST.speech, 870, 190, 660, 31, 40, '#111', 500, UI); }
    } else {
      fitT(x, ST.shiftOver ? 'Shift over' : ST.started ? 'Nobody at the gate…' : 'GATEHOUSE', 520, 420, 600, 48, '#8aa0b8', 800, 'center', UI);
    }
    // glass reflection and frame
    const gl = x.createLinearGradient(0, 0, w, h); gl.addColorStop(0, 'rgba(255,255,255,0.05)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); gl.addColorStop(0.52, 'rgba(255,255,255,0.06)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gl; x.fillRect(0, 0, w, h);
    rr(x, 0, 0, w, h, 26, null, '#3a4048', 14);
    // ask
    rr(x, 840, 500, 720, 460, 20, 'rgba(10,16,24,0.85)', EDGE, 3);
    fitT(x, 'ASK THEM', 870, 534, 400, 24, ACC, 800, 'left', UI);
    const q = [['who', 'Who are you here to see?'], ['id', 'Can I see your badge or ID?'], ['why', 'What exactly are you here for?']];
    q.forEach(([k, label], i) => btn(x, ui, 870, 566 + i * 104, 660, 88, label, 'ask' + k, () => host.ask(k), { disabled: !v || ST.decided, on: ST.asked[k] !== undefined, size: 30 }));
    fitT(x, ST.started ? `Shift ${ST.day + 1} · visitor ${Math.min(ST.vi + 1, ST.queueLen)} of ${ST.queueLen}` : '', 60, 950, 700, 28, '#c8d4de', 700, 'left', UI);
  }

  // ------------------------------------------------ the document tray
  function drawTray(x, ui, w, h) {
    frame(x, w, h, 'DOCUMENTS', ST.zoom != null ? 'click the document again to put it back' : 'click a document to look closer');
    const v = V(), docs = v && ST.docsShown ? v.docs : [];
    x.fillStyle = '#3a3226'; rr(x, 30, 100, w - 60, h - 130, 18, '#3a3226');
    for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(0,0,0,0.12)'; x.beginPath(); x.moveTo(30, 110 + i * 22); x.lineTo(w - 30, 110 + i * 22); x.stroke(); }
    if (!docs.length) { fitT(x, v && !ST.docsShown ? 'Ask for their badge or ID' : v && ST.docsShown ? 'They have no documents' : 'Empty', w / 2, h / 2 + 40, w - 200, 40, '#a89878', 700, 'center', UI); return; }
    const place = (d, X, Y, maxW, maxH) => { const [dw, dh] = DOC_SIZE[d.type], s = Math.min(maxW / dw, maxH / dh); x.save(); x.translate(X + (maxW - dw * s) / 2, Y + (maxH - dh * s) / 2); x.scale(s, s); x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = 30; x.fillStyle = '#000'; x.fillRect(10, 10, dw - 20, dh - 20); x.shadowBlur = 0; drawDoc(x, d); x.restore(); return [X + (maxW - dw * s) / 2, Y + (maxH - dh * s) / 2, dw * s, dh * s]; };
    if (ST.zoom != null && docs[ST.zoom]) { const r = place(docs[ST.zoom], 50, 115, w - 100, h - 160); ui.region(r[0], r[1], r[2], r[3], 'doc' + ST.zoom, () => host.zoom(null)); return; }
    const n = docs.length, cw = (w - 100) / n;
    docs.forEach((d, i) => { const r = place(d, 50 + i * cw + 10, 130, cw - 20, h - 190); ui.region(r[0], r[1], r[2], r[3], 'doc' + i, () => host.zoom(i)); });
  }

  // ------------------------------------------------ tonight's visitor list and the bulletin
  function drawList(x, ui, w, h) {
    const s = ST.shift;
    frame(x, w, h, 'TONIGHT', s ? s.date : '');
    rr(x, 30, 96, w - 60, 470, 14, '#f4f0e2');
    fitT(x, 'EXPECTED VISITORS', 56, 130, 500, 26, '#2a3a4a', 900, 'left', UI);
    if (s) s.guestList.forEach((g, i) => { const Y = 180 + i * 62; x.fillStyle = 'rgba(0,0,0,0.06)'; if (i % 2) x.fillRect(40, Y - 28, w - 80, 62); fitT(x, g.time, 56, Y, 90, 24, '#555', 700, 'left', MONO); fitT(x, g.name, 160, Y - 4, 340, 28, '#111', 700, 'left', UI); fitT(x, `to see ${g.host}`, 160, Y + 22, 340, 20, '#555', 500, 'left', UI); });
    rr(x, 30, 590, w - 60, 380, 14, '#3a2a10', ACC, 3);
    fitT(x, 'SUPERVISOR\'S BULLETIN', 56, 626, 600, 26, ACC, 900, 'left', UI);
    let y = 668; if (s) s.bulletin.forEach((t) => { y += wrap(x, '•  ' + t, 56, y, w - 112, 23, 30, '#f2e6c8', 500, UI) * 30 + 8; });
  }

  // ------------------------------------------------ CCTV of the approach
  function drawCctv(x, ui, w, h) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0e1a12'); g.addColorStop(1, '#1e2a20'); rr(x, 0, 0, w, h, 22, g);
    // the approach road in perspective
    x.fillStyle = '#26322a'; x.beginPath(); x.moveTo(w * 0.42, 240); x.lineTo(w * 0.58, 240); x.lineTo(w * 0.95, h); x.lineTo(w * 0.05, h); x.fill();
    x.strokeStyle = 'rgba(200,220,180,0.35)'; x.lineWidth = 4; x.setLineDash([30, 30]); x.beginPath(); x.moveTo(w / 2, 250); x.lineTo(w / 2, h); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#4a5a4a'; x.fillRect(w * 0.16, 520, w * 0.68, 22); fitT(x, 'BARRIER', w / 2, 531, 200, 18, '#9ab89a', 800, 'center', UI);
    const v = V();
    const fig = (fx, fy, s, col, hv) => { x.fillStyle = col; x.beginPath(); x.arc(fx, fy - 70 * s, 22 * s, 0, 7); x.fill(); rr(x, fx - 30 * s, fy - 46 * s, 60 * s, 100 * s, 14 * s, col); if (hv) { x.fillStyle = '#d8e070'; x.fillRect(fx - 24 * s, fy - 30 * s, 10 * s, 70 * s); x.fillRect(fx + 14 * s, fy - 30 * s, 10 * s, 70 * s); } };
    if (v && v.cctv.van) { const c = v.cctv.van; rr(x, 140, 300, 300, 160, 12, '#c8ccc8'); x.fillStyle = c.col; x.fillRect(140, 360, 300, 40); fitT(x, c.name, 290, 381, 280, 22, '#fff', 800, 'center', UI); x.fillStyle = '#111'; x.beginPath(); x.arc(200, 462, 22, 0, 7); x.arc(380, 462, 22, 0, 7); x.fill(); }
    if (v) { const o = outfitFor(v.role); fig(w / 2 + 40, 680, 1.4, o.col === '#3a4450' ? '#7a8a9a' : '#8a9a8a', o.hivis); }
    if (v && v.cctv.follower) fig(w / 2 + 160, 620, 1.1, '#6a7a6a', false);
    if (ST.queueAhead > 0) for (let i = 0; i < Math.min(3, ST.queueAhead); i++) fig(w / 2 - 70 - i * 70, 380 - i * 20, 0.6, '#4a5a4a', false);
    // video noise and overlay
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(200,255,200,${Math.random() * 0.06})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    for (let y = 0; y < h; y += 6) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, y, w, 2); }
    rr(x, 20, 20, 470, 50, 8, 'rgba(0,0,0,0.6)'); fitT(x, 'CAM 2 · GATE APPROACH', 36, 46, 440, 26, '#c8f0c8', 800, 'left', MONO);
    fitT(x, ST.clockStr || '', w - 30, 46, 300, 26, '#c8f0c8', 700, 'right', MONO);
    if (ST.queueAhead > 0) fitT(x, `${ST.queueAhead} waiting`, w - 30, h - 30, 300, 26, '#c8f0c8', 700, 'right', UI);
    rr(x, 0, 0, w, h, 22, null, EDGE, 6);
  }

  // ------------------------------------------------ the phone
  function drawPhone(x, ui, w, h) {
    frame(x, w, h, 'PHONE', 'internal line');
    const v = V(), c = ST.call;
    // the handset
    rr(x, 60, 110, w - 120, 300, 30, '#20262c', '#3a444e', 4);
    rr(x, 100, 140, w - 200, 90, 14, '#0e1418'); fitT(x, c && c.state === 'ringing' ? 'Calling…' : c && c.state === 'done' ? 'Call ended' : 'Ready', w / 2, 186, w - 240, 34, '#7fe0a0', 700, 'center', MONO);
    for (let i = 0; i < 12; i++) { const X = 160 + (i % 3) * 200, Y = 250 + Math.floor(i / 3) * 38; rr(x, X, Y, 170, 30, 8, '#2e3842'); fitT(x, '123456789*0#'[i], X + 85, Y + 16, 40, 22, '#a8b4be', 700, 'center', UI); }
    if (!v) { fitT(x, 'No visitor', w / 2, 600, w - 100, 30, DIM, 700, 'center', UI); return; }
    const who = v.call ? v.call.name : null;
    if (who && ST.asked.who !== undefined) btn(x, ui, 60, 440, w - 120, 110, `Call ${who}`, 'call', () => host.callHost(), { disabled: !!c || ST.decided, size: 34 });
    else wrap(x, who ? 'Ask the visitor who they are here to see first.' : 'There is nobody to call for this visitor.', w / 2, 470, w - 120, 28, 36, DIM, 600, UI, 'center');
    wrap(x, 'Calls go through the internal directory, so you reach the real person. Never ring a number a visitor gives you.', w / 2, 600, w - 120, 22, 30, '#a8b4be', 500, UI, 'center');
    if (c) {
      rr(x, 40, 690, w - 80, 270, 16, '#f4f0e2');
      fitT(x, c.state === 'ringing' ? `Ringing ${c.name}…` : c.name, 70, 730, w - 140, 26, '#2a3a4a', 800, 'left', UI);
      if (c.state === 'done') wrap(x, `"${c.reply}"`, 70, 780, w - 140, 30, 40, '#111', 600, UI);
    }
  }

  // ------------------------------------------------ the decision desk
  function drawDesk(x, ui, w, h) {
    frame(x, w, h, 'DECISION', ST.started ? `${ST.clockStr}  ·  breaches ${ST.breaches} of 3` : '');
    const v = V(), live = v && !ST.decided && ST.arrive >= 1;
    const stamp = (X, label, col, id, fn, on) => { const hv = live && ui.region(X, 100, 420, 170, id, fn); rr(x, X, 100, 420, 170, 20, on ? col : hv ? col + 'cc' : col + '55', col, on ? 8 : 4); fitT(x, label, X + 210, 186, 380, 46, live ? '#fff' : '#ffffff66', 900, 'center', UI); };
    stamp(40, 'APPROVE', '#2a9a4a', 'approve', () => host.decide('approve'), false);
    stamp(490, 'DENY', '#c8302a', 'deny', () => host.pick('deny'), ST.pending === 'deny');
    stamp(940, 'CALL SECURITY', '#7a3ac8', 'security', () => host.pick('security'), ST.pending === 'security');
    if (ST.pending) {
      fitT(x, `${ST.pending === 'deny' ? 'Deny' : 'Call security'}: pick the main reason`, 40, 310, 900, 30, ACC, 800, 'left', UI);
      btn(x, ui, w - 240, 288, 200, 50, 'Cancel', 'cancel', () => host.pick(null), { size: 24 });
      REASONS.forEach(([k, l], i) => btn(x, ui, 40 + (i % 2) * 670, 350 + Math.floor(i / 2) * 80, 650, 68, l, 'r' + k, () => host.decide(ST.pending, k), { size: 28 }));
    } else if (ST.result) {
      const r = ST.result;
      rr(x, 40, 300, w - 80, 560, 20, r.col + '33', r.col, 4);
      fitT(x, r.title, 80, 350, w - 160, 48, r.col, 900, 'left', UI);
      wrap(x, r.text, 80, 410, w - 160, 30, 40, TXT, 500, UI);
      btn(x, ui, w / 2 - 260, 750, 520, 90, ST.breaches >= 3 ? 'Continue' : ST.lastOne ? 'End of shift report' : 'Next visitor', 'next', () => host.next(), { size: 34, bg: '#1e5a8a', hover: '#2a7ac0' });
    } else {
      wrap(x, live ? 'Check everything against the rulebook first. Ask questions, look closely at the documents, use the phone.' : ST.started ? 'Waiting for the next visitor.' : 'The shift has not started.', 60, 340, w - 120, 30, 40, '#c8d4de', 500, UI);
      if (ST.started) { rr(x, 40, 520, w - 80, 120, 16, 'rgba(0,0,0,0.25)'); [['Correct', ST.score.correct, '#3ad07a'], ['Turned away wrongly', ST.score.complaints, '#ffb030'], ['Let in wrongly', ST.score.policy, '#ff7a5a'], ['Breaches', ST.breaches, '#ff4a3a']].forEach(([k, n, c], i) => { fitT(x, String(n), 140 + i * 330, 566, 300, 44, c, 900, 'center', UI); fitT(x, k, 140 + i * 330, 614, 300, 20, DIM, 700, 'center', UI); }); }
    }
    if (!ST.pending) btn(x, ui, w - 230, h - 76, 190, 50, 'Facilitator', 'menu', () => host.menu(), { size: 20, bg: '#1a2028', fg: DIM });
  }

  const DRAW = { window: drawWindow, tray: drawTray, list: drawList, cctv: drawCctv, phone: drawPhone, desk: drawDesk };
  const ray = new THREE.Raycaster(), O = new THREE.Vector3();
  function hit(dir) {
    if (!dir) return null;
    ray.set(O, dir.clone().normalize());
    for (const [id, mesh] of Object.entries(meshes)) { const hh = ray.intersectObject(mesh)[0]; if (hh) { const d = DEF[id]; return { id, s: surf[id], p: [hh.uv.x * d.cw, (1 - hh.uv.y) * d.ch] }; } }
    return null;
  }
  let hovered = null;
  return {
    meshes,
    move(dir) { const h = hit(dir); if (hovered && (!h || h.s !== hovered)) hovered.move(null); hovered = h ? h.s : null; if (h) h.s.move(h.p); return !!h; },
    click(dir) { const h = hit(dir); if (!h) return false; h.s.click(h.p); return true; },
    update(t) {
      for (const [id, s] of Object.entries(surf)) {
        const busy = id === 'window' || id === 'cctv' ? 0.12 : 0.3;
        if (s.dirtyNow || t - s.last >= busy) { s.last = t; s.dirtyNow = false; s.draw(); }
      }
    },
    redrawAll() { Object.values(surf).forEach((s) => { s.dirtyNow = true; }); },
    regions: (id) => surf[id].regions,
    pointOn(id, px, py) { const m = meshes[id], d = DEF[id]; m.updateMatrixWorld(); return new THREE.Vector3((px / d.cw - 0.5) * m.geometry.parameters.width, (0.5 - py / d.ch) * m.geometry.parameters.height, 0).applyMatrix4(m.matrixWorld); },
    png: (id) => meshes[id].material.map.image.toDataURL(),
  };
}
void T; void INK; void LEVEL_COL;
