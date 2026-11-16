// Screens fixed in the room: the packet (front), the device output windows around it, and the next-hop screen.
import * as THREE from 'three';
import { canvasTex, redraw, rr, T, fitT, wrap, UI, MONO, dirAt } from './util.js';
import { STATIONS, macFmt, journey } from './net.js';
import { faceplate } from './devices.js';

export const PW = 1600, PH = 1000;
const fmtMs = (v) => (v < 10 ? v.toFixed(1) : Math.round(v)) + ' ms';

function surface(tex, drawFn) {
  let regions = [], hover = null, dirty = true;
  const s = {
    region(x, y, w, h, id, fn) { regions.push({ x, y, w, h, id, fn }); return hover === id; },
    get regions() { return regions; },
    redraw() { dirty = true; },
    draw(force) { if (!dirty && !force) return; regions = []; redraw(tex, (x, w, h) => drawFn(x, s, w, h)); dirty = false; },
    at(px, py) { for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r; } return null; },
    move(p) { const id = p ? (s.at(p[0], p[1]) || {}).id || null : null; if (id !== hover) { hover = id; dirty = true; } },
    click(p) { const r = s.at(p[0], p[1]); if (r && r.fn) { r.fn(p); dirty = true; return true; } return false; },
  };
  return s;
}
function plane(rig, az, dist, y, w, h, tw, th, order) {
  const tex = canvasTex(tw, th);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
  mesh.renderOrder = order; mesh.position.copy(dirAt(az)).multiplyScalar(dist); mesh.position.y = y; mesh.lookAt(0, y, 0);
  rig.add(mesh);
  return { tex, mesh };
}
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const dis = st.disabled, h = !dis && ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 14, dis ? (st.disBg || '#1a2028') : h ? (st.hover || '#3f5466') : (st.bg || '#26323e'), st.border || null, 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 30, st.size || 34, dis ? (st.disFg || '#5d6670') : h ? '#fff' : (st.fg || '#e8eef4'), 700, 'center', st.font || UI);
  return h;
}

// where each output window sits, per station: [screen key, azimuth, width in metres]
export const LAYOUT = {
  laptop: [['browser', 75, 1.6], ['ipconfig', 140, 1.6], ['nslookup', 220, 1.6], ['arp', 285, 1.6]],
  switch: [['mactable', 180, 1.75]],
  router: [['rarp', 128, 1.6], ['route', 180, 2.0], ['rifs', 232, 1.7]],
  edge: [['acl', 130, 2.0], ['nat', 222, 2.1]],
  internet: [['traceroute', 180, 2.0]],
  server: [['ss', 180, 1.9]],
  home: [['browser', 180, 2.2]],
};

export function createPanels(rig, G, N, SCR, host) {
  // ------------------------------------------------------------ the packet (front)
  const pk = plane(rig, 0, 2.3, 0, 2.5, 2.5 * PH / PW, PW, PH, 810);
  const field = (x, X, Y, W, label, value, key, col) => {
    const cur = G.q && G.q.field === key && !G.fb, unknown = value == null;
    if (cur) { const a = 0.55 + 0.45 * Math.sin(G.t * 5); rr(x, X - 8, Y - 6, W + 16, 74, 10, `rgba(255,200,40,${0.12 + a * 0.12})`, '#ffc840', 4); }
    fitT(x, label, X, Y + 14, W, 20, '#a8b8c8', 600, 'left', UI);
    fitT(x, unknown ? '?' : String(value), X, Y + 48, W, 34, unknown ? '#ffc840' : col, 700, 'left', MONO);
  };
  const st = () => STATIONS[G.si] || STATIONS[0];
  function drawPacket(x, w) {
    const P = G.P, fm = st().mac;
    if (G.view === 'reply') {
      rr(x, 24, 92, w - 48, 430, 18, 'rgba(60,40,110,0.25)', '#8a6aff', 4);
      fitT(x, 'THE REPLY  (source and destination swap round)', 50, 122, 900, 26, '#c8b8ff', 800, 'left', UI);
      rr(x, 60, 150, w - 120, 150, 14, 'rgba(30,90,50,0.35)', '#3ad07a', 3);
      fitT(x, 'IP', 80, 176, 200, 22, '#7fe0a0', 800, 'left', UI);
      field(x, 90, 196, 460, 'Source IP', N.server.ip, 'reply.src', '#ffffff');
      field(x, 600, 196, 460, 'Destination IP', P['reply.dst'], 'reply.dst', '#ffffff');
      rr(x, 60, 316, w - 120, 150, 14, 'rgba(120,70,20,0.35)', '#ffa040', 3);
      fitT(x, 'TCP', 80, 342, 200, 22, '#ffc080', 800, 'left', UI);
      field(x, 90, 362, 460, 'Source port', 443, 'reply.sport', '#ffffff');
      field(x, 600, 362, 460, 'Destination port', P['reply.dport'], 'reply.dport', '#ffffff');
      fitT(x, 'Data: HTTP/1.1 200 OK · the timetable (encrypted with TLS)', 1120, 300, 400, 24, '#c8b8ff', 600, 'left', UI);
      return;
    }
    rr(x, 24, 92, w - 48, 430, 18, 'rgba(30,70,130,0.3)', '#4a8ae0', 4);
    fitT(x, 'ETHERNET FRAME · layer 2', 46, 118, 520, 22, '#8ab8ff', 800, 'left', UI);
    field(x, 600, 100, 440, 'Destination MAC', macFmt(P['eth.dst'], fm) === '?' ? null : macFmt(P['eth.dst'], fm), 'eth.dst', '#ffffff');
    field(x, 1080, 100, 440, 'Source MAC', macFmt(P['eth.src'], fm) === '?' ? null : macFmt(P['eth.src'], fm), 'eth.src', '#ffffff');
    rr(x, 56, 180, w - 112, 326, 16, 'rgba(30,90,50,0.35)', '#3ad07a', 3);
    fitT(x, 'IP PACKET · layer 3', 78, 206, 300, 22, '#7fe0a0', 800, 'left', UI);
    field(x, 380, 188, 360, 'Source IP', P['ip.src'], 'ip.src', '#ffffff');
    field(x, 780, 188, 360, 'Destination IP', P['ip.dst'], 'ip.dst', '#ffffff');
    field(x, 1180, 188, 300, 'TTL', P['ip.ttl'], 'ip.ttl', '#ffffff');
    rr(x, 88, 268, w - 176, 222, 14, 'rgba(120,70,20,0.35)', '#ffa040', 3);
    fitT(x, 'TCP SEGMENT · layer 4', 110, 294, 300, 22, '#ffc080', 800, 'left', UI);
    field(x, 420, 276, 360, 'Source port', P['tcp.src'], 'tcp.src', '#ffffff');
    field(x, 820, 276, 360, 'Destination port', P['tcp.dst'], 'tcp.dst', '#ffffff');
    rr(x, 120, 356, w - 240, 118, 12, 'rgba(70,40,120,0.45)', '#9a7aff', 3);
    fitT(x, 'DATA · layer 7: HTTPS, encrypted with TLS', 142, 384, 700, 22, '#c8b8ff', 800, 'left', UI);
    fitT(x, 'GET /timetable   Host: portal.northgate.ac.uk', 142, 432, w - 300, 32, '#e8e0ff', 600, 'left', MONO);
  }
  function drawQuestion(x, ui, w) {
    const q = G.q, Y = 548;
    rr(x, 24, Y, w - 48, PH - Y - 16, 18, '#101820', '#2e4256', 2);
    if (!q) return;
    const total = host.questionCount();
    if (G.fb) {
      const ok = G.fb.ok, col = ok ? '#3ad07a' : '#ff5a4a';
      rr(x, 40, Y + 16, w - 80, PH - Y - 48, 14, ok ? 'rgba(20,80,40,0.55)' : 'rgba(110,20,20,0.55)', col, 4);
      fitT(x, ok ? (q.kind === 'send' ? 'SENT' : 'CORRECT') : 'DROPPED', 70, Y + 66, 600, 52, col, 900, 'left', UI);
      if (!ok) fitT(x, '+40 ms: the packet had to be sent again', 560, Y + 70, 800, 28, '#ffb0a8', 700, 'left', UI);
      wrap(x, G.fb.why, 70, Y + 130, w - 140, 33, 42, '#ffffff', 500, UI);
      button(x, ui, w - 380, PH - 130, 320, 86, ok ? 'Continue' : 'Try again', 'cont', () => host.cont(), { bg: ok ? '#1e7a3a' : '#7a2a2a', hover: ok ? '#27a04c' : '#a83333', size: 36 });
      return;
    }
    fitT(x, q.kind === 'send' ? 'READY TO GO' : `QUESTION ${q.n} OF ${total}`, 50, Y + 36, 400, 22, '#ffc040', 800, 'left', UI);
    if (G.guided && q.hint) fitT(x, 'Hint: ' + q.hint, 380, Y + 36, w - 440, 22, '#8fd0ff', 500, 'left', UI);
    const lines = wrap(x, q.prompt, 0, 0, w - 100, 34, 42, null, 600, UI);
    wrap(x, q.prompt, 50, Y + 86, w - 100, 34, 42, '#ffffff', 600, UI);
    const oy = Y + 86 + lines * 42 + 10;
    if (q.kind === 'choice') {
      const locked = q.dns && !G.dnsDone;
      q.options.forEach((o, i) => {
        const X = 50 + (i % 2) * 760, Yb = Math.max(oy, PH - 254) + Math.floor(i / 2) * 116, out = G.wrong.has(o.label);
        button(x, ui, X, Yb, 740, 100, o.label, 'opt' + i, () => host.choose(o), { disabled: locked || out, size: 34, font: /^[0-9a-fA-F.:\-]+$/.test(o.label) ? MONO : UI, disFg: out ? '#7a4a4a' : '#5d6670' });
        if (out) { x.strokeStyle = '#a84a4a'; x.lineWidth = 4; x.beginPath(); x.moveTo(X + 30, Yb + 50); x.lineTo(X + 710, Yb + 50); x.stroke(); }
      });
      if (locked) { rr(x, 50, PH - 150, w - 100, 60, 10, 'rgba(255,200,40,0.12)'); fitT(x, 'First ask DNS: find the nslookup screen and click Run nslookup.', w / 2, PH - 118, w - 140, 30, '#ffc840', 700, 'center', UI); }
    } else if (q.kind === 'exit') {
      const a = 0.6 + 0.4 * Math.sin(G.t * 4);
      rr(x, 50, PH - 190, w - 100, 120, 16, `rgba(255,200,40,${0.08 + a * 0.08})`, '#ffc840', 3);
      fitT(x, q.exitKind === 'door' ? 'Click the right door in the room around you' : 'Click the right port in the room around you', w / 2, PH - 128, w - 160, 40, '#ffc840', 800, 'center', UI);
    } else if (q.kind === 'send') {
      button(x, ui, w / 2 - 330, PH - 210, 660, 130, q.button, 'send', () => host.send(), { bg: '#1e6a9a', hover: '#2a8acc', size: 44 });
    }
  }
  function drawFinal(x, ui, w) {
    const J = journey(N);
    fitT(x, 'DELIVERED', 40, 60, 500, 54, '#3aff8a', 900, 'left', UI);
    fitT(x, `Sam's timetable loaded in ${fmtMs(G.delay)}  ·  ${G.mistakes} dropped packet${G.mistakes === 1 ? '' : 's'}`, 420, 62, w - 460, 32, '#ffffff', 700, 'left', UI);
    const X0 = 30, c0 = 250, cw = (w - 60 - c0) / J.cols.length, Y0 = 110, rh = 56;
    rr(x, X0, Y0, w - 60, rh, 8, '#1e2a36');
    J.cols.forEach((c, i) => fitT(x, c, X0 + c0 + i * cw + cw / 2, Y0 + rh / 2 + 2, cw - 16, 22, '#ffc040', 800, 'center', UI));
    J.rows.forEach(([name, vals], r) => {
      const Y = Y0 + rh * (r + 1);
      if (r % 2) { x.fillStyle = 'rgba(255,255,255,0.04)'; x.fillRect(X0, Y, w - 60, rh); }
      fitT(x, name, X0 + 14, Y + rh / 2 + 2, c0 - 24, 24, '#c8d4de', 700, 'left', UI);
      vals.forEach((v, i) => {
        const changed = i > 0 && v !== vals[i - 1];
        if (changed) rr(x, X0 + c0 + i * cw + 6, Y + 6, cw - 12, rh - 12, 8, 'rgba(255,190,40,0.22)', '#ffc040', 2);
        fitT(x, v, X0 + c0 + i * cw + cw / 2, Y + rh / 2 + 2, cw - 24, 22, changed ? '#ffe090' : '#ffffff', 600, 'center', MONO);
      });
    });
    const Y = Y0 + rh * (J.rows.length + 1) + 26;
    fitT(x, 'Highlighted = changed at that hop.', 40, Y, 600, 24, '#ffc040', 700, 'left', UI);
    const notes = ['MAC addresses change at every router: they only ever describe one link.', 'IP addresses stay the same end to end, except where NAT swaps the private source for a public one.', 'Every router takes one off the TTL. Switches change nothing.'];
    let y = Y + 44; notes.forEach((t) => { y += wrap(x, '•  ' + t, 40, y, 1120, 25, 32, '#e8eef4', 500, UI) * 32 + 6; });
    button(x, ui, w - 420, PH - 150, 380, 110, 'Play again', 'again', () => host.restart(), { bg: '#1e7a3a', hover: '#27a04c', size: 38 });
  }
  const sPk = surface(pk.tex, (x, ui, w, h) => {
    x.fillStyle = '#0a1016'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#16202a'; x.fillRect(0, 0, w, 76);
    if (G.mode === 'final') { drawFinal(x, ui, w); return; }
    const s = st();
    fitT(x, s.title, 30, 40, 520, 38, '#ffc040', 800, 'left', UI);
    x.font = `800 38px ${UI}`; const tw = Math.min(520, x.measureText(s.title).width);
    fitT(x, s.sub, 30 + tw + 20, 42, 470 - tw + 20 > 120 ? 470 - tw + 20 : 120, 22, '#8fa4b6', 500, 'left', UI);
    STATIONS.forEach((t, i) => { const cx = 690 + i * 56; x.fillStyle = i < G.si ? '#3ad07a' : i === G.si ? '#ffc040' : '#33414e'; x.beginPath(); x.arc(cx, 38, i === G.si ? 13 : 10, 0, 7); x.fill(); if (i < STATIONS.length - 1) { x.fillStyle = '#33414e'; x.fillRect(cx + 14, 36, 28, 4); } });
    fitT(x, `Delay so far ${fmtMs(G.delay)}`, 1060, 40, 300, 26, '#9fe8ff', 700, 'left', UI);
    button(x, ui, w - 190, 14, 170, 48, 'Facilitator', 'menu', () => host.menu(), { size: 20, bg: '#1a2028', hover: '#34404c', fg: '#8fa4b6', r: 10 });
    drawPacket(x, w);
    fitT(x, s.mac === 'win' ? 'MACs written the Windows way here (3C-22-FB-…). Cisco writes the same address 3c22.fbxx.xxxx.' : s.mac === 'cisco' ? 'MACs written the Cisco way here (xxxx.xxxx.xxxx).' : 'MACs written with colons here (aa:bb:cc:dd:ee:ff).', w / 2, 536, w - 80, 19, '#6f8294', 500, 'center', UI);
    drawQuestion(x, ui, w);
  });

  // ------------------------------------------------------------ output windows round the room
  const windows = {};
  const termH = (n) => 70 + n * 46 + 40;
  function drawTerm(key, x, ui, w, h) {
    const scr = SCR[key], hi = G.guided && G.q && !G.fb && G.q.look === key;
    rr(x, 0, 0, w, h, 16, '#0c0f12', hi ? '#ffc840' : '#3a4450', hi ? 8 : 3);
    rr(x, 0, 0, w, 54, 16, '#1d242c'); x.fillStyle = '#1d242c'; x.fillRect(0, 30, w, 24);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(30 + i * 28, 27, 9, 0, 7); x.fill(); });
    fitT(x, scr.title, w / 2, 29, w - 220, 24, '#c8d4de', 600, 'center', UI);
    let lines = scr.lines || [];
    if (scr.dns) lines = G.dnsDone ? [...scr.before, ...scr.after] : scr.before;
    if (scr.kind === 'trace') lines = host.traceLines();
    // one font size for the whole window, sized to the longest line
    x.font = `500 34px ${MONO}`;
    const longest = Math.max(1, ...lines.map((l) => x.measureText(l).width));
    const size = Math.min(34, Math.floor((34 * (w - 60)) / longest)), lh = Math.round(size * 1.32);
    lines.forEach((l, i) => {
      const isCmd = /[#>$]\s/.test(l) && i === lines.findIndex((m) => m === l) && (/^\S+[#>$] /.test(l) || l.startsWith('C:\\>'));
      x.fillStyle = isCmd ? '#7fe0ff' : '#d8e4ec'; x.font = `${isCmd ? 700 : 500} ${size}px ${MONO}`; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(l, 30, 84 + i * lh);
    });
    if (scr.dns && !G.dnsDone) button(x, ui, 30, h - 120, w - 60, 90, 'Run nslookup portal.northgate.ac.uk', 'dns', () => host.dns(), { bg: '#1e5a8a', hover: '#2a7ac0', size: 32, font: MONO });
  }
  function drawBrowser(x, ui, w, h) {
    const hi = G.guided && G.q && !G.fb && G.q.look === 'browser';
    rr(x, 0, 0, w, h, 16, '#f4f6f8', hi ? '#ffc840' : '#3a4450', hi ? 8 : 3);
    rr(x, 0, 0, w, 64, 16, '#dfe3e8'); x.fillStyle = '#dfe3e8'; x.fillRect(0, 40, w, 24);
    rr(x, 100, 12, w - 130, 42, 20, '#ffffff', '#c0c6cc', 2);
    fitT(x, '🔒 https://portal.northgate.ac.uk/timetable', 124, 34, w - 180, 24, '#1a2a3a', 500, 'left', UI);
    x.fillStyle = '#1e4a8a'; x.fillRect(0, 64, w, 70); fitT(x, 'Northgate University · Student portal', 30, 100, w - 60, 30, '#ffffff', 700, 'left', UI);
    if (G.mode === 'final') {
      fitT(x, "Sam's timetable · tomorrow", 30, 170, w - 60, 34, '#1a2a3a', 800, 'left', UI);
      [['09:00', 'Networking lab', 'C-204'], ['11:00', 'Cyber security lecture', 'Main hall'], ['14:00', 'Python workshop', 'B-112'], ['16:00', 'Git surgery', 'Library']].forEach(([t, n, r], i) => {
        const Y = 210 + i * 76; rr(x, 30, Y, w - 60, 64, 10, i % 2 ? '#eef2f6' : '#e2eaf4');
        fitT(x, t, 50, Y + 33, 120, 28, '#1e4a8a', 800, 'left', MONO); fitT(x, n, 180, Y + 33, w - 420, 28, '#1a2a3a', 600, 'left', UI); fitT(x, r, w - 60, Y + 33, 200, 24, '#5a6a7a', 600, 'right', UI);
      });
    } else {
      x.save(); x.translate(w / 2, h / 2 + 50); x.rotate(G.t * 4); x.strokeStyle = '#1e4a8a'; x.lineWidth = 10; x.lineCap = 'round'; x.beginPath(); x.arc(0, 0, 50, 0, 4.4); x.stroke(); x.restore();
      fitT(x, 'Loading the timetable…', w / 2, h / 2 + 150, w - 60, 32, '#5a6a7a', 600, 'center', UI);
    }
  }
  function ensureWindow(key, az, wm) {
    const k = key + '@' + az;
    if (windows[k]) return windows[k];
    const scr = SCR[key];
    let lines = scr.lines ? scr.lines.length : scr.dns ? scr.before.length + scr.after.length + 2 : scr.kind === 'trace' ? 11 : 9;
    const tw = 1200, th = scr.kind === 'browser' ? 560 : Math.max(420, termH(lines));
    const hm = (wm * th) / tw;
    const p = plane(rig, az, 2.45, key === 'browser' && az === 0 ? 0 : Math.min(0, 0.62 - hm / 2), wm, hm, tw, th, 805);
    const s = surface(p.tex, (x, ui, w, h) => (scr.kind === 'browser' ? drawBrowser(x, ui, w, h) : drawTerm(key, x, ui, w, h)));
    windows[k] = { ...p, s, key };
    return windows[k];
  }
  let shown = [];
  function showStation(id) {
    shown.forEach((wdw) => { wdw.mesh.visible = false; });
    shown = (LAYOUT[id] || []).map(([key, az, wm]) => ensureWindow(key, az, wm));
    shown.forEach((wdw) => { wdw.mesh.visible = true; wdw.s.redraw(); });
    pk.mesh.visible = id !== 'none';
  }

  // ------------------------------------------------------------ the next-hop screen (during travel)
  const tv = plane(rig, 0, 2.3, 0.1, 2.6, 2.6 * 620 / 1600, 1600, 620, 815); tv.mesh.visible = false;
  function showTravel(info) {
    tv.mesh.visible = !!info; if (!info) return;
    redraw(tv.tex, (x, w, h) => {
      rr(x, 0, 0, w, h, 24, 'rgba(6,10,16,0.88)', '#4a8ae0', 4);
      fitT(x, info.head, 50, 64, 700, 32, '#8ab8ff', 800, 'left', UI);
      fitT(x, info.title, 50, 130, w - 100, 64, '#ffffff', 900, 'left', UI);
      fitT(x, info.sub, 50, 196, w - 100, 30, '#c8d4de', 500, 'left', UI);
      if (info.kind) { x.save(); x.translate(50, 250); x.scale((w - 100) / 1900, (w - 100) / 1900); faceplate(x, info.kind, info.title, info.port, 1900, 240); x.restore(); }
      if (info.foot) fitT(x, info.foot, w / 2, h - 50, w - 100, 30, '#ffc040', 700, 'center', UI);
    });
  }

  // ------------------------------------------------------------ pointer
  const ray = new THREE.Raycaster(), O = new THREE.Vector3();
  const targets = () => [[pk.mesh, sPk], ...shown.map((wdw) => [wdw.mesh, wdw.s])].filter(([m]) => m.visible);
  function hit(dir) {
    if (!dir) return null;
    ray.set(O, dir.clone().normalize());
    for (const [mesh, s] of targets()) {
      const hh = ray.intersectObject(mesh)[0];
      if (hh) { const img = mesh.material.map.image; return { s, p: [hh.uv.x * img.width, (1 - hh.uv.y) * img.height], mesh }; }
    }
    return null;
  }
  let hovered = null;
  return {
    pk, tv,
    showStation, showTravel,
    move(dir) { const h = hit(dir); if (hovered && (!h || h.s !== hovered)) hovered.move(null); hovered = h ? h.s : null; if (h) h.s.move(h.p); return !!h; },
    click(dir) { const h = hit(dir); if (!h) return false; h.s.click(h.p); return true; },
    update() {
      sPk.redraw(); sPk.draw();
      shown.forEach((wdw) => { if (wdw.key === 'browser' || wdw.key === 'traceroute') wdw.s.redraw(); wdw.s.draw(); });
    },
    redrawAll() { sPk.redraw(); shown.forEach((wdw) => wdw.s.redraw()); },
    // test helpers
    regions(which) { if (which === 'pk') return sPk.regions; const wdw = shown.find((s) => s.key === which); return wdw ? wdw.s.regions : []; },
    pointOn(which, px, py) {
      const m = which === 'pk' ? pk.mesh : shown.find((s) => s.key === which).mesh, img = m.material.map.image;
      m.updateMatrixWorld();
      return new THREE.Vector3((px / img.width - 0.5) * m.geometry.parameters.width, (0.5 - py / img.height) * m.geometry.parameters.height, 0).applyMatrix4(m.matrixWorld);
    },
    png(which) { const m = which === 'pk' ? pk.mesh : which === 'tv' ? tv.mesh : shown.find((s) => s.key === which).mesh; return m.material.map.image.toDataURL(); },
    shownKeys: () => shown.map((s) => s.key),
  };
}
