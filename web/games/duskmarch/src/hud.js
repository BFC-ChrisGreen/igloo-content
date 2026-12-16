// Duskmarch: panels fixed in the room. Front left: the hero. Front right: clickable actions.
// Above the hero: prompts and banners. Behind: the merchant's ledger (map and prices) and the OPS button.
import * as THREE from 'three';
import { DESKTOP } from './engine.js';
import { canvasTex, redraw, rr, T, fitT, wrap, UI, dirAt } from './util.js';
import { GOODS, ITEMS, GOAL, CAPACITY } from './data.js';

const GOLD = '#f0c860', INK = '#f4ecd8', DIM = '#b8a888', RED = '#e8483a', GREEN = '#7ee07a', BLUE = '#6ac8ff';
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const silver = (n) => Math.round(n).toLocaleString('en-GB');
function plane(rig, w, h, tw, th, order, az, dist, y) {
  const tex = canvasTex(tw, th);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
  mesh.renderOrder = order; rig.add(mesh);
  mesh.position.copy(dirAt(az)).multiplyScalar(dist); mesh.position.y = y; mesh.lookAt(0, y, 0);
  return { tex, mesh, w: tw, h: th };
}
// an ornate dark panel: parchment-gold frame on deep blue-black
export function frame(x, X, Y, W, H, title) {
  rr(x, X, Y, W, H, 22, 'rgba(14,16,24,0.9)', '#8a6a34', 4);
  rr(x, X + 8, Y + 8, W - 16, H - 16, 16, null, 'rgba(240,200,96,0.35)', 2);
  if (title) { fitT(x, title, X + W / 2, Y + 40, W - 80, 30, GOLD, 800, 'center', UI); x.fillStyle = 'rgba(240,200,96,.4)'; x.fillRect(X + 60, Y + 66, W - 120, 2); }
}

export function createHud(rig, S, G, W) {
  const status = plane(rig, 1.25, 1.25 * 620 / 900, 900, 620, 830, DESKTOP ? -28 : -46, 2.4, -0.32);
  const acts = plane(rig, 1.25, 1.25 * 620 / 900, 900, 620, 830, DESKTOP ? 28 : 46, 2.4, -0.32);
  const prompt = plane(rig, 1.9, 1.9 * 140 / 1400, 1400, 140, 840, 0, 2.5, 0.62);
  const banner = plane(rig, 2.6, 2.6 * 300 / 1600, 1600, 300, 845, 0, 2.4, 0.95);
  const ledger = plane(rig, 2.0, 2.0 * 1000 / 1600, 1600, 1000, 820, 180, 2.4, 0.02);
  const opsAz = DESKTOP ? 36 : 140, ops = plane(rig, 0.34, 0.15, 340, 150, 831, opsAz, 2.3, DESKTOP ? -0.62 : -0.5);
  redraw(ops.tex, (x, w, h) => { rr(x, 4, 4, w - 8, h - 8, 22, 'rgba(14,16,24,0.95)', GOLD, 5); fitT(x, 'OPS', w / 2, h / 2 + 3, w - 40, 64, GOLD, 900, 'center', UI); });
  banner.mesh.material.opacity = 0; prompt.mesh.material.opacity = 0;
  let banT = 0, promptText = null, lastS = '', lastP = '';
  const actRegions = []; let actHover = null;

  function drawStatus() {
    const key = [Math.ceil(S.hp), S.maxHp, S.lv, Math.floor(S.xp), Math.round(S.silver), Math.ceil(S.left), S.crates.length, JSON.stringify(S.items), S.riding, S.region].join('|');
    if (key === lastS) return; lastS = key;
    redraw(status.tex, (x, w, h) => {
      x.clearRect(0, 0, w, h); frame(x, 0, 0, w, h, null);
      fitT(x, `Level ${S.lv}`, 40, 56, 300, 34, GOLD, 800, 'left', UI);
      T(x, fmt(S.left), w - 40, 52, 46, S.left < 60 ? RED : INK, 800, 'right', UI);
      fitT(x, 'until the caravan leaves', w - 40, 92, 300, 20, DIM, 500, 'right', UI);
      // health and xp
      rr(x, 40, 92, 480, 30, 15, '#2a1414'); rr(x, 40, 92, Math.max(30, 480 * S.hp / S.maxHp), 30, 15, S.hp / S.maxHp < 0.3 ? RED : '#c83a2a');
      fitT(x, `${Math.ceil(S.hp)} / ${S.maxHp}`, 280, 108, 400, 22, '#fff', 700, 'center', UI);
      rr(x, 40, 132, 480, 12, 6, '#1a1a24'); rr(x, 40, 132, Math.max(12, 480 * S.xp / S.xpNeed), 12, 6, BLUE);
      // silver towards the goal
      fitT(x, 'SILVER', 40, 196, 200, 24, DIM, 700, 'left', UI);
      T(x, silver(S.silver), 40, 246, 60, GOLD, 900, 'left', UI);
      fitT(x, `goal ${silver(GOAL)}`, w - 40, 246, 300, 28, DIM, 600, 'right', UI);
      rr(x, 40, 282, w - 80, 22, 11, '#1a1a24'); rr(x, 40, 282, Math.max(22, (w - 80) * Math.min(1, S.silver / GOAL)), 22, 11, GOLD);
      // crates
      fitT(x, `TRADE CRATES  ${S.crates.length} / ${CAPACITY}`, 40, 344, 500, 24, DIM, 700, 'left', UI);
      for (let i = 0; i < CAPACITY; i++) {
        const c = S.crates[i], g = c && GOODS.find((gg) => gg.id === c.id), X = 40 + i * 166;
        rr(x, X, 362, 156, 96, 12, c ? '#2a2216' : 'rgba(255,255,255,.04)', c ? g.col : '#3a3428', 3);
        if (c) { fitT(x, g.name, X + 78, 396, 140, 22, '#fff', 700, 'center', UI); fitT(x, `paid ${silver(c.paid)}`, X + 78, 430, 140, 19, DIM, 500, 'center', UI); }
      }
      // loot
      const loot = Object.entries(S.items).filter(([, n]) => n > 0);
      fitT(x, 'BAG', 40, 498, 200, 24, DIM, 700, 'left', UI);
      fitT(x, loot.length ? loot.map(([k, n]) => `${ITEMS[k].name} ×${n}`).join('   ') : 'empty: fight or gather, then sell to a goods vendor', 40, 540, w - 80, 26, loot.length ? INK : DIM, 600, 'left', UI);
      fitT(x, S.riding ? 'Riding' : 'On foot', 40, 584, 300, 22, DIM, 500, 'left', UI);
    });
  }
  function drawActs(force) {
    const key = [S.cd.spin > 0 ? Math.ceil(S.cd.spin * 4) : 0, S.cd.gale > 0 ? Math.ceil(S.cd.gale * 2) : 0, S.cd.dodge > 0 ? 1 : 0, S.riding, actHover, S.useLabel, G.started && !G.over].join('|');
    if (!force && key === lastP) return; lastP = key;
    actRegions.length = 0;
    redraw(acts.tex, (x, w, h) => {
      x.clearRect(0, 0, w, h); frame(x, 0, 0, w, h, 'ACTIONS');
      const btn = (X, Y, bw, bh, label, sub, id, cd, col = GOLD, dis = false) => {
        const hv = actHover === id && !dis;
        rr(x, X, Y, bw, bh, 16, dis ? 'rgba(255,255,255,.03)' : hv ? '#3a2e1a' : '#221c14', dis ? '#3a3428' : col, 3);
        if (cd > 0) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(X + 3, Y + 3, (bw - 6) * cd, bh - 6); }
        fitT(x, label, X + bw / 2, Y + bh / 2 - (sub ? 12 : 0), bw - 24, 32, dis ? '#6a6050' : '#fff', 800, 'center', UI);
        if (sub) fitT(x, sub, X + bw / 2, Y + bh / 2 + 22, bw - 24, 19, DIM, 500, 'center', UI);
        if (!dis) actRegions.push({ X, Y, W: bw, H: bh, id });
      };
      const live = G.started && !G.over, mounted = S.riding;
      btn(40, 96, 400, 130, S.useLabel ? S.useLabel : 'Attack', S.useLabel ? 'A' : 'X · or click a monster', 'use', 0, GREEN, !live);
      btn(460, 96, 400, 130, mounted ? 'Get off' : 'Whistle horse', 'LB', 'horse', 0, BLUE, !live);
      btn(40, 246, 260, 130, 'Spin', 'Y', 'spin', S.cd.spin / 1.6, GOLD, !live || mounted);
      btn(320, 246, 260, 130, 'Gale', 'RB', 'gale', S.cd.gale / 7, GOLD, !live || mounted);
      btn(600, 246, 260, 130, 'Dodge', 'B', 'dodge', S.cd.dodge / 0.9, GOLD, !live || mounted);
      wrap(x, 'Click the ground to walk there, a monster to fight it, or a stall to trade.', w / 2, 430, w - 100, 25, 34, DIM, 500, UI, 'center');
      wrap(x, 'Hold RT to run. Right stick turns the view.', w / 2, 520, w - 100, 23, 32, '#8a7e68', 500, UI, 'center');
    });
  }
  function drawPrompt() {
    redraw(prompt.tex, (x, w, h) => { x.clearRect(0, 0, w, h); if (!promptText) return; x.font = `700 52px ${UI}`; const tw = Math.min(w - 20, x.measureText(promptText).width + 90); rr(x, (w - tw) / 2, 10, tw, h - 20, 30, 'rgba(14,16,24,0.85)', GOLD, 4); fitT(x, promptText, w / 2, h / 2 + 3, tw - 60, 52, '#fff', 700, 'center', UI); });
  }
  function showBanner(title, sub, col = GOLD) {
    banT = 3.2;
    redraw(banner.tex, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(10,10,16,0)'); g.addColorStop(0.2, 'rgba(10,10,16,.75)'); g.addColorStop(0.8, 'rgba(10,10,16,.75)'); g.addColorStop(1, 'rgba(10,10,16,0)');
      x.fillStyle = g; x.fillRect(0, 40, w, h - 80);
      x.save(); x.shadowColor = col; x.shadowBlur = 26; fitT(x, title, w / 2, 130, w - 300, 96, col, 900, 'center', 'Georgia, serif'); x.restore();
      if (sub) fitT(x, sub, w / 2, 222, w - 300, 38, INK, 500, 'center', UI);
    });
  }
  // ------------------------------------------------ the ledger: map + what each good sells for where
  function drawLedger(prices) {
    redraw(ledger.tex, (x, w, h) => {
      x.clearRect(0, 0, w, h); frame(x, 0, 0, w, h, "MERCHANT'S LEDGER");
      // map
      const mx = 40, my = 90, ms = 540, sc = ms / 1300, P = (wx, wz) => [mx + ms / 2 + wx * sc, my + ms / 2 + wz * sc];
      rr(x, mx, my, ms, ms, 18, '#2a2416');
      x.save(); x.beginPath(); x.arc(mx + ms / 2, my + ms / 2, 640 * sc, 0, 7); x.clip();
      const gr = x.createLinearGradient(mx, 0, mx + ms, 0); gr.addColorStop(0, '#3e5a2e'); gr.addColorStop(0.55, '#5a6a34'); gr.addColorStop(0.75, '#b8945a'); gr.addColorStop(1, '#c8a46a');
      x.fillStyle = gr; x.fillRect(mx, my, ms, ms);
      x.fillStyle = '#2a5a7a'; x.fillRect(mx, my, ms, 70 * sc + (ms / 2 - 400 * sc)); x.restore();
      x.strokeStyle = '#6a4a24'; x.lineWidth = 6; x.beginPath(); x.arc(mx + ms / 2, my + ms / 2, 640 * sc, 0, 7); x.stroke();
      x.strokeStyle = 'rgba(240,220,180,.55)'; x.lineWidth = 3; x.setLineDash([10, 8]); x.beginPath();
      const T0 = W.towns; for (let i = 0; i < T0.length; i++) { const a = P(T0[i].x, T0[i].z), b = P(T0[(i + 1) % T0.length].x, T0[(i + 1) % T0.length].z); x.moveTo(...a); x.lineTo(...b); } x.stroke(); x.setLineDash([]);
      for (const sp of W.spots) { const [px, py] = P(sp.x, sp.z); x.fillStyle = 'rgba(232,72,58,.8)'; x.beginPath(); x.arc(px, py, 11, 0, 7); x.fill(); fitT(x, sp.name, px, py + 26, 160, 18, '#ffd0c0', 700, 'center', UI); }
      for (const t of T0) { const [px, py] = P(t.x, t.z); rr(x, px - 14, py - 14, 28, 28, 6, GOLD, '#2a1a08', 3); fitT(x, t.name, px, py - 28, 200, 24, '#fff', 800, 'center', UI); }
      { const [px, py] = P(S.x, S.z); x.save(); x.translate(px, py); x.rotate(S.h * Math.PI / 180); x.fillStyle = BLUE; x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -16); x.lineTo(11, 12); x.lineTo(0, 6); x.lineTo(-11, 12); x.closePath(); x.fill(); x.stroke(); x.restore(); }
      // prices table
      const tx = 620, cw = [300, 150, 190, 190, 190];
      fitT(x, 'What a crate sells for right now', tx, 110, 900, 28, GOLD, 700, 'left', UI);
      let X = tx;
      ['Good', 'Buy at', ...W.towns.map((t) => t.name)].forEach((head, i) => { fitT(x, head, X + (i ? cw[i] / 2 : 0), 156, cw[i] - 10, 21, DIM, 700, i ? 'center' : 'left', UI); X += cw[i]; });
      GOODS.forEach((g, r) => {
        const Y = 196 + r * 64;
        rr(x, tx - 10, Y - 26, 1220 - 280, 54, 10, r % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.06)');
        fitT(x, g.name, tx, Y, cw[0] - 10, 24, g.col, 700, 'left', UI);
        const home = W.towns.find((t) => t.id === g.from);
        fitT(x, `${silver(g.buy)} · ${home.name}`, tx + cw[0] + cw[1] / 2, Y, cw[1] - 6, 19, INK, 600, 'center', UI);
        let XX = tx + cw[0] + cw[1];
        W.towns.forEach((t, i) => {
          const p = prices[g.id][t.id], best = Math.max(...Object.values(prices[g.id]).filter((v) => v));
          fitT(x, p ? silver(p) : '—', XX + cw[2 + i] / 2, Y, cw[2 + i] - 10, 26, !p ? '#5a5040' : p === best ? GREEN : INK, 800, 'center', UI);
          XX += cw[2 + i];
        });
      });
      const ny = 196 + GOODS.length * 64 + 10;
      wrap(x, 'Profit per crate = selling price − buying price − 5% guild tax. Prices drop in a town each time you sell there, then slowly recover.', tx, ny, 900, 22, 30, INK, 500, UI);
      fitT(x, 'You can\'t sell goods in the town that makes them.', tx, ny + 76, 900, 20, DIM, 500, 'left', UI);
      fitT(x, `Facilitator menu: OPS, to the ${DESKTOP ? 'right of the hero' : 'left of this ledger'}`, w / 2, h - 30, w - 80, 18, '#8a7e68', 500, 'center', UI);
    });
  }
  const ray = new THREE.Raycaster(), O = new THREE.Vector3();
  const hit = (m, dir) => { if (!dir) return null; ray.set(O, dir.clone().normalize()); const r = ray.intersectObject(m)[0]; return r ? r.uv : null; };
  return {
    status, acts, ledger, ops,
    showBanner, drawLedger,
    setPrompt(t) { if (t !== promptText) { promptText = t; drawPrompt(); } },
    actAt(dir) { const uv = hit(acts.mesh, dir); if (!uv) return null; const px = uv.x * acts.w, py = (1 - uv.y) * acts.h; const r = actRegions.find((a) => px >= a.X && px <= a.X + a.W && py >= a.Y && py <= a.Y + a.H); return r ? r.id : null; },
    hover(id) { if (id !== actHover) { actHover = id; drawActs(true); } },
    opsHit: (dir) => !!hit(ops.mesh, dir),
    actClient(id) { const r = actRegions.find((a) => a.id === id); if (!r) return null; const m = acts.mesh; return new THREE.Vector3(((r.X + r.W / 2) / acts.w - 0.5) * m.geometry.parameters.width, (0.5 - (r.Y + r.H / 2) / acts.h) * m.geometry.parameters.height, 0).applyMatrix4(m.matrixWorld); },
    update(dt) {
      drawStatus(); drawActs(false);
      banT = Math.max(0, banT - dt);
      banner.mesh.material.opacity += ((banT > 0.4 ? 1 : 0) - banner.mesh.material.opacity) * Math.min(1, dt * 5);
      prompt.mesh.material.opacity += ((promptText ? 1 : 0) - prompt.mesh.material.opacity) * Math.min(1, dt * 8);
      const show = G.started; status.mesh.visible = acts.mesh.visible = show;
    },
  };
}
