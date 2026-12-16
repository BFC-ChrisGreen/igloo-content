// Duskmarch: an open-world fantasy trading adventure for the Igloo. Third person: the hero stands on the front of
// the circle, the world turns and slides around the camera behind them. Mouse first; a controller is optional.
import * as THREE from 'three';
import { CFG, PREVIEW, DESKTOP, createEngine } from './engine.js';
import { setupDesktop } from './desk.js';
import { createUI, CW, CH } from './ui.js';
import { createApps } from './apps.js';
import { connectRemote } from './igloo-remote.js';
import { createAudio } from './audio.js';
import { buildWorld } from './world.js';
import { createHud } from './hud.js';
import { makeHero, poseHero, makeHorse, poseHorse, makeEnemy, poseEnemy, drawBar, createFx } from './characters.js';
import * as D from './data.js';
import { dirAt, redraw, canvasTex, fitT, wrap, rr, UI } from './util.js';
import { onLogo } from './logo.js';
import { homeButton } from './allgames.js';
const HOME_AT = [1172, 3];

const q = new URLSearchParams(location.search);
const seed = parseInt(q.get('seed'), 10) || 7;
const E = createEngine({ bloom: 0.55, bloomRadius: 0.5, bloomThreshold: 1.0 });
E.shared.floorSpin.value = q.get('floorspin') === '1' ? 1 : 0;
const sfx = createAudio({
  listener: () => (DESKTOP ? (E.pView.yaw * 180) / Math.PI : PREVIEW ? (-E.pView.yaw * 180) / Math.PI : (CFG.yaw * 180) / Math.PI),
  subtitle: () => {},
});
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
const bearing = (ax, az, bx, bz) => deg(Math.atan2(bx - ax, -(bz - az)));
const fwd = (h) => [Math.sin(rad(h)), -Math.cos(rad(h))];

// ---------------------------------------------------------------- the world
const W = buildWorld(seed);
const pivot = new THREE.Group(); E.world.add(pivot); pivot.add(W.root); pivot.add(W.sky);
if (W.fog) E.world.fog = new THREE.Fog(W.fog.color, W.fog.near, W.fog.far);
const TOWN = Object.fromEntries(W.towns.map((t) => [t.id, t]));

// ---------------------------------------------------------------- state
const TOTAL = (parseFloat(q.get('time')) || 15) * 60;
const G = { started: false, over: false, won: false, elapsed: 0, kills: 0, crates: 0, tradeProfit: 0, lootSold: 0, falls: 0 };
const S = {
  x: W.START.x, z: W.START.z, y: 0, h: W.START.h, camH: W.START.h, hp: D.HERO.hp, maxHp: D.HERO.hp, lv: 1, xp: 0, xpNeed: D.levelXp(1), dmgMul: 1,
  silver: D.START_SILVER, startSilver: D.START_SILVER, crates: [], items: {}, left: TOTAL, riding: false, region: 'town',
  cd: { spin: 0, gale: 0, dodge: 0 }, move: null, moveT: 0, combo: 0, comboT: 0, inv: 0, target: null, goto: null, useLabel: null,
  channel: null, lastAmbush: 0, lastTown: 'brindle',
};
const demand = Object.fromEntries(D.GOODS.map((g) => [g.id, Object.fromEntries(W.towns.map((t) => [t.id, 1]))]));
let paused = false, audioStatus = null;

// ---------------------------------------------------------------- actors
const hero = makeHero(); W.root.add(hero);
const horse = makeHorse(); horse.visible = false; W.root.add(horse);
const H = { x: 0, z: 0, h: 0, state: 'away', phase: 0, t: 0 }; // horse
const fx = createFx(W.root);
const enemies = [];
function spawn(kind, x, z, spot) {
  const def = D.ENEMIES[kind], m = makeEnemy(kind); W.root.add(m);
  const e = { kind, def, m, x, z, h: Math.random() * 360, hp: def.hp, spot, state: 'idle', t: Math.random() * 3, wind: 0, hitP: 0, phase: 0, aggro: false, dead: false, deadT: 0, home: [x, z] };
  drawBar(m, 1, def.boss); enemies.push(e); return e;
}
const freeSpotPos = (sp) => { for (let i = 0; i < 20; i++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * sp.r * 0.85, x = sp.x + Math.sin(a) * r, z = sp.z + Math.cos(a) * r; if (W.walkable(x, z) && !blocked(x, z, 0.6)) return [x, z]; } return [sp.x, sp.z]; };
for (const sp of W.spots) for (let i = 0; i < (D.SPOT_COUNT[sp.kind] || 4); i++) spawn(sp.kind, ...freeSpotPos(sp), sp);
const banditSpot = W.spots.find((s) => s.kind === 'bandit');
if (banditSpot) spawn('chief', banditSpot.x, banditSpot.z, banditSpot);
const nodeState = Object.fromEntries(W.nodes.map((n) => [n.id, { up: true, t: 0 }]));

// ---------------------------------------------------------------- collision and ground
// blockers in an 8 m grid, so collision only checks what's nearby
const CELL = 8, bgrid = new Map(), ck = (i, j) => i * 4096 + j;
for (const b of W.blockers) { const i0 = Math.floor((b.x - b.r) / CELL), i1 = Math.floor((b.x + b.r) / CELL), j0 = Math.floor((b.z - b.r) / CELL), j1 = Math.floor((b.z + b.r) / CELL); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = ck(i, j); if (!bgrid.has(k)) bgrid.set(k, []); bgrid.get(k).push(b); } }
function blocked(x, z, r) {
  const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const list = bgrid.get(ck(i, j)); if (list) for (const b of list) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz < (b.r + r) * (b.r + r)) return true; } }
  return false;
}
function slide(x, z, nx, nz, r) {
  // try the full move, then each axis, so you slide along trees and walls
  const ok = (a, b) => W.walkable(a, b) && !blocked(a, b, r);
  if (ok(nx, nz)) return [nx, nz];
  if (ok(nx, z)) return [nx, z];
  if (ok(x, nz)) return [x, nz];
  return [x, z];
}

// ---------------------------------------------------------------- economy
const distKm = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) / 1000;
function buyPrice(id) { const g = D.GOODS.find((gg) => gg.id === id); return g.buy; }
function sellPrice(id, townId) {
  const g = D.GOODS.find((gg) => gg.id === id); if (g.from === townId) return 0;
  return Math.round(g.buy * (1 + D.DIST_BONUS * distKm(TOWN[g.from], TOWN[townId])) * demand[id][townId]);
}
function prices() { const o = {}; for (const g of D.GOODS) { o[g.id] = {}; for (const t of W.towns) o[g.id][t.id] = sellPrice(g.id, t.id); } return o; }
function routes() {
  const out = [];
  for (const g of D.GOODS) for (const t of W.towns) { const p = sellPrice(g.id, t.id); if (p) out.push({ good: g.name, from: TOWN[g.from].name, to: t.name, profit: Math.round(p * (1 - D.TAX) - g.buy) }); }
  return out.sort((a, b) => b.profit - a.profit);
}
function earn(n) { S.silver += n; if (S.silver >= D.GOAL && !G.over) setTimeout(win, 1200); }

// ---------------------------------------------------------------- UI
const ui = createUI(E.rig);
const hud = createHud(E.rig, S, G, W);
const desk = setupDesktop(E, ui, { meshes: () => [], blockKeys: () => G.started && !G.over });
const host = {
  total: TOTAL,
  pad: () => (pad.gp ? { id: pad.gp.id } : null),
  start() { if (G.started) return; G.started = true; ui.close(); sfx.unlock(); sfx.startMusic(); hud.showBanner('BRINDLE', 'Buy crates at the trade master. Sell them far away.'); },
  restart() { location.reload(); },
  togglePause() { paused = !paused; sfx.click(); }, isPaused: () => paused,
  toggleMute() { sfx.toggleMute(); }, isMuted: () => sfx.muted, audioStatus: () => audioStatus,
  speakerTest() { sfx.unlock(); sfx.speakerTest((label) => { audioStatus = label ? 'Playing: ' + label : null; }); },
  directionTest() { sfx.unlock(); for (let k = 0; k < 8; k++) setTimeout(() => sfx.directionPing(k * 45), k * 1100); },
  directionPing() { sfx.directionPing(0); },
  buyPrice, sellPrice, routes,
  bestSale(id) { let best = null; for (const t of W.towns) { const p = sellPrice(id, t.id); if (p && (!best || p > best.price)) best = { price: p, name: t.name }; } return best; },
  buy(id, n) {
    const p = buyPrice(id); let k = 0;
    while (k < n && S.crates.length < D.CAPACITY && S.silver >= p) { S.silver -= p; S.crates.push({ id, paid: p }); k++; }
    if (k) { sfx.fx('buy'); sfx.fx('coin'); }
  },
  sell(id, n) {
    const town = apps.trade.town; let k = 0, gross = 0, cost = 0;
    while (k < n) { const i = S.crates.findIndex((c) => c.id === id); if (i < 0) break; const p = sellPrice(id, town.id); if (!p) break; gross += p; cost += S.crates[i].paid; S.crates.splice(i, 1); demand[id][town.id] = Math.max(D.DEMAND_MIN, demand[id][town.id] - D.DEMAND_DROP); k++; }
    if (!k) return null;
    const tax = Math.round(gross * D.TAX), net = gross - tax, profit = net - cost;
    G.crates += k; G.tradeProfit += profit; sfx.fx('sell'); sfx.fx('coin');
    earn(net);
    return { n: k, name: D.GOODS.find((g) => g.id === id).name, gross, tax, cost, profit, margin: profit / gross };
  },
  sellLoot() {
    let total = 0; for (const [k, n] of Object.entries(S.items)) total += D.ITEMS[k].value * n;
    if (!total) return null;
    S.items = {}; G.lootSold += total; sfx.fx('sell'); sfx.fx('coin'); earn(total);
    return `Sold for ${total.toLocaleString('en-GB')} silver.`;
  },
  rest() { S.hp = S.maxHp; sfx.good(); },
  warp() {
    const order = W.towns, i = (order.findIndex((t) => t.id === S.lastTown) + 1) % order.length, t = order[i];
    const sp = t.spots.trade; S.x = sp.x - Math.sin(rad(sp.h)) * -3; S.z = sp.z + Math.cos(rad(sp.h)) * -3; S.lastTown = t.id; S.goto = null; sfx.click();
    [S.x, S.z] = safeNear(t.x, t.z);
  },
};
function safeNear(x, z) { for (let r = 0; r < 40; r += 2) for (let a = 0; a < 12; a++) { const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (W.walkable(px, pz) && !blocked(px, pz, 0.6)) return [px, pz]; } return [x, z]; }
const apps = createApps(G, S, sfx, host);
{ const d0 = apps.menu.draw; apps.menu.draw = function (x, u, w, h) { d0.call(this, x, u, w, h); homeButton(x, u, HOME_AT[0], HOME_AT[1]); }; }
host.menu = () => { sfx.click(); ui.open(apps.menu, dirAt(180)); };

// ---------------------------------------------------------------- input
const pad = { gp: null, prev: [] };
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.key === 'F1') { document.getElementById('help').hidden ^= true; e.preventDefault(); }
  if (e.key === 'F2' && !DESKTOP) { q.set('mode', PREVIEW ? 'igloo' : 'preview'); location.search = q.toString(); e.preventDefault(); }
  if (e.key === 'F3' && PREVIEW) { E.pView.outside = !E.pView.outside; e.preventDefault(); }
  const map = { Space: 'A', KeyJ: 'X', KeyK: 'Y', KeyL: 'B', KeyU: 'RB', KeyH: 'LB' };
  if (map[e.code]) { press(map[e.code]); e.preventDefault(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
function pollPad() {
  let gp = null;
  try { for (const g of navigator.getGamepads ? navigator.getGamepads() : []) if (g && g.connected !== false) { gp = g; break; } } catch (e) { gp = null; }
  pad.gp = gp;
  if (!gp) return { mx: 0, my: 0, look: 0, run: false };
  const b = gp.buttons.map((x) => x.pressed), was = pad.prev, edge = (i) => b[i] && !was[i];
  if (edge(0)) press('A'); if (edge(1)) press('B'); if (edge(2)) press('X'); if (edge(3)) press('Y');
  if (edge(4)) press('LB'); if (edge(5)) press('RB'); if (edge(9)) press('START');
  pad.prev = b;
  const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
  return { mx: dz(gp.axes[0] || 0), my: -dz(gp.axes[1] || 0), look: dz(gp.axes[2] || 0), run: (gp.buttons[7] && gp.buttons[7].value > 0.3) || (gp.buttons[6] && gp.buttons[6].value > 0.3) };
}
function press(btn) {
  sfx.unlock();
  if (!G.started) { if ((btn === 'A' || btn === 'START') && ui.app === apps.intro) host.start(); return; }
  if (G.over || paused) return;
  if (ui.app) { if (btn === 'B') ui.close(); return; }
  if (btn === 'A') { if (!useNearby()) attack(); }
  if (btn === 'X') attack();
  if (btn === 'Y') spin();
  if (btn === 'RB') gale();
  if (btn === 'B') dodge();
  if (btn === 'LB') horseButton();
  S.goto = null;
}

// ---------------------------------------------------------------- the horse
function horseButton() {
  if (S.riding) { S.riding = false; H.state = 'idle'; const [sx, sz] = slide(S.x, S.z, S.x + Math.cos(rad(S.h)) * 1.4, S.z + Math.sin(rad(S.h)) * 1.4, 0.4); S.x = sx; S.z = sz; sfx.fx('neigh'); return; }
  const d = Math.hypot(H.x - S.x, H.z - S.z);
  if (H.state !== 'away' && d < 3.5) { mount(); return; }
  // whistle: the horse gallops in from behind
  const [bx, bz] = fwd(S.h + 180);
  let hx = S.x + bx * 30, hz = S.z + bz * 30;
  if (!W.walkable(hx, hz)) [hx, hz] = [S.x + bx * 4, S.z + bz * 4];
  H.x = hx; H.z = hz; H.state = 'coming'; horse.visible = true; sfx.fx('neigh'); hud.setPrompt(null);
}
function mount() { S.riding = true; H.state = 'ridden'; S.move = null; S.channel = null; sfx.fx('neigh'); }

// ---------------------------------------------------------------- combat
const alive = () => enemies.filter((e) => !e.dead);
function nearestEnemy(range, arc = 360) {
  let best = null, bd = 1e9;
  for (const e of alive()) { const d = Math.hypot(e.x - S.x, e.z - S.z); if (d > range) continue; if (arc < 360 && Math.abs(angDiff(bearing(S.x, S.z, e.x, e.z), S.h)) > arc / 2) continue; if (d < bd) { bd = d; best = e; } }
  return best;
}
function startMove(name, dur) { S.move = name; S.moveT = 0; S.moveDur = dur; }
function faceTarget(range) { const e = nearestEnemy(range, 200); if (e) S.h = bearing(S.x, S.z, e.x, e.z); return e; }
function attack() {
  if (S.riding) { horseButton(); return; }
  if (S.move && S.move !== 'light' + ((S.combo + 2) % 3) ) return;
  if (S.move && S.moveT < S.moveDur * 0.55) { S.queued = true; return; }
  faceTarget(6);
  const step = S.comboT > 0 ? S.combo : 0;
  const c = D.HERO.combo[step];
  startMove('light' + step, c.t); S.combo = (step + 1) % 3; S.comboT = 0.9;
  sfx.fx('swing', 0, 0.9);
  setTimeout(() => { const [fx_, fz] = fwd(S.h); fx.slash(S.x + fx_ * 0.8, S.y + 1.2, S.z + fz * 0.8, S.h, 2.8, step === 2 ? 2.8 : 2.0); hitArc(D.HERO.reach, D.HERO.arc, c.dmg, step === 2); }, c.t * 400);
}
function spin() { if (S.riding || S.move || S.cd.spin > 0) return; S.cd.spin = D.HERO.spin.cd; startMove('spin', D.HERO.spin.t); sfx.fx('swing', 0, 1.2); setTimeout(() => { fx.slash(S.x, S.y + 1.0, S.z, S.h, D.HERO.spin.r, Math.PI * 2); hitArc(D.HERO.spin.r, 360, D.HERO.spin.dmg, false); }, 180); }
function gale() {
  if (S.riding || S.move || S.cd.gale > 0) return;
  S.cd.gale = D.HERO.gale.cd; faceTarget(D.HERO.gale.len); startMove('gale', D.HERO.gale.t); sfx.fx('skill');
  const [fx_, fz] = fwd(S.h), x0 = S.x, z0 = S.z;
  let tx = S.x, tz = S.z;
  for (let s = 0; s < D.HERO.gale.len; s += 0.5) { const [nx, nz] = [x0 + fx_ * s, z0 + fz * s]; if (!W.walkable(nx, nz) || blocked(nx, nz, 0.4)) break; tx = nx; tz = nz; }
  S.galeTo = [tx, tz]; S.inv = 0.5;
  for (const e of alive()) { const px = e.x - x0, pz = e.z - z0, along = px * fx_ + pz * fz, side = Math.abs(px * fz - pz * fx_); if (along > -0.5 && along < D.HERO.gale.len + 1 && side < 1.8) damage(e, D.HERO.gale.dmg * S.dmgMul, true); }
  fx.slash(S.x + fx_ * 4, S.y + 1.1, S.z + fz * 4, S.h, 4.5, 1.2, new THREE.Color(1.2, 1.6, 3.2));
}
function dodge() {
  if (S.riding || S.cd.dodge > 0) return;
  S.cd.dodge = D.HERO.dodge.cd; S.inv = D.HERO.dodge.t + 0.1; startMove('dodge', D.HERO.dodge.t); sfx.fx('dodge');
  const st = stickVec(); if (st) S.h = st;
}
function hitArc(range, arc, dmg, heavy) {
  let n = 0;
  for (const e of alive()) {
    const d = Math.hypot(e.x - S.x, e.z - S.z); if (d > range + e.def.size * 0.6) continue;
    if (arc < 360 && Math.abs(angDiff(bearing(S.x, S.z, e.x, e.z), S.h)) > arc / 2 && d > 1.2) continue;
    damage(e, dmg * S.dmgMul, heavy); n++;
  }
  return n;
}
function damage(e, dmg, heavy) {
  const crit = Math.random() < 0.15, v = Math.round(dmg * (crit ? 1.8 : 1) * (0.9 + Math.random() * 0.2));
  e.hp -= v; e.aggro = true; e.wind = 0; e.stagger = heavy ? 0.5 : 0.25;
  const [kx, kz] = fwd(bearing(S.x, S.z, e.x, e.z)), kb = heavy ? 1.6 : 0.6;
  [e.x, e.z] = slide(e.x, e.z, e.x + kx * kb, e.z + kz * kb, 0.4);
  fx.burst(e.x, S.y + 1.1, e.z, crit ? 16 : 8, crit ? 0xffe060 : 0xffa060);
  fx.number(e.x, heightAt(e.x, e.z) + 2.4 * e.def.size, e.z, String(v), crit ? '#ffe060' : '#ffffff', crit);
  sfx.fx(crit ? 'crit' : 'hit', azOf(e.x, e.z));
  drawBar(e.m, e.hp / e.def.hp, e.def.boss);
  if (e.hp <= 0) kill(e);
}
function kill(e) {
  e.dead = true; e.deadT = 0; G.kills++; sfx.fx('enemyDie', azOf(e.x, e.z));
  S.items[e.def.drop] = (S.items[e.def.drop] || 0) + (e.def.boss ? 4 : 1);
  earn(e.def.silver);
  fx.number(e.x, heightAt(e.x, e.z) + 3, e.z, `+${e.def.silver}`, '#f0c860');
  if (e.def.boss) hud.showBanner('VASK THE RED FALLS', `Bounty: ${e.def.silver.toLocaleString('en-GB')} silver`);
  S.xp += e.def.xp;
  while (S.xp >= S.xpNeed) { S.xp -= S.xpNeed; S.lv++; S.xpNeed = D.levelXp(S.lv); S.maxHp += 14; S.hp = S.maxHp; S.dmgMul *= 1.1; sfx.fx('levelup'); hud.showBanner(`LEVEL ${S.lv}`, 'Stronger, tougher, fully healed.'); }
}
function hurt(e, dmg) {
  if (S.inv > 0 || G.over) return;
  S.hp -= dmg; S.inv = 0.4; sfx.fx('hurt'); fx.burst(S.x, S.y + 1.2, S.z, 6, 0xff4030);
  fx.number(S.x, S.y + 2.4, S.z, String(Math.round(dmg)), '#ff6050');
  if (S.riding) { S.riding = false; H.state = 'idle'; hud.showBanner('KNOCKED OFF', 'Fight back, or whistle your horse.', '#e8483a'); }
  if (S.hp <= 0) fall();
}
function fall() {
  G.falls++; S.hp = 0; S.move = null;
  const lost = S.crates.length ? S.crates.pop() : null;
  hud.showBanner('YOU FALL', lost ? `A crate of ${D.GOODS.find((g) => g.id === lost.id).name.toLowerCase()} is lost. You wake in town.` : 'You wake in the nearest town.', '#e8483a');
  let best = W.towns[0]; for (const t of W.towns) if (Math.hypot(t.x - S.x, t.z - S.z) < Math.hypot(best.x - S.x, best.z - S.z)) best = t;
  setTimeout(() => { [S.x, S.z] = safeNear(best.x, best.z); S.hp = S.maxHp * 0.6; S.inv = 3; for (const e of enemies) if (e.ambush) { W.root.remove(e.m); e.dead = true; e.gone = true; } else e.aggro = false; }, 1400);
}

// ---------------------------------------------------------------- monsters
function updateEnemy(e, dt) {
  const def = e.def;
  if (e.dead) {
    e.deadT += dt; e.m.rotation.z = Math.min(Math.PI / 2, e.deadT * 4); e.m.position.y = heightAt(e.x, e.z) - Math.max(0, e.deadT - 2) * 0.5;
    if (e.deadT > 3.5) e.m.visible = false;
    if (e.spot && !e.def.boss && e.deadT > D.RESPAWN && !e.gone) { [e.x, e.z] = freeSpotPos(e.spot); e.hp = def.hp; e.dead = false; e.m.visible = true; e.m.rotation.z = 0; e.aggro = false; drawBar(e.m, 1); }
    return;
  }
  const d = Math.hypot(S.x - e.x, S.z - e.z);
  const home = e.spot ? Math.hypot(e.x - e.spot.x, e.z - e.spot.z) : 0;
  if (!e.aggro && d < (def.boss ? 16 : 13) && S.hp > 0) { e.aggro = true; sfx.fx(e.kind === 'wolf' ? 'wolf' : e.kind === 'imp' ? 'imp' : 'bandit', azOf(e.x, e.z)); }
  if (e.aggro && (S.hp <= 0 || (e.spot && home > e.spot.r + 45) || d > 60)) { e.aggro = false; e.leash = 2; }
  e.stagger = Math.max(0, (e.stagger || 0) - dt);
  let run = 0;
  if (e.wind > 0) {
    e.wind -= dt;
    e.h += clamp(angDiff(bearing(e.x, e.z, S.x, S.z), e.h), -90 * dt, 90 * dt);
    if (e.wind <= 0) { e.hitP = 0.001; if (d < def.range * def.size + 0.6 && Math.abs(angDiff(bearing(e.x, e.z, S.x, S.z), e.h)) < 70) hurt(e, def.dmg * (1 + (S.lv - 1) * 0.05)); }
  } else if (e.hitP > 0) { e.hitP += dt * 3; if (e.hitP >= 1) { e.hitP = 0; e.cool = 0.8 + Math.random() * 0.8; } }
  else if (e.stagger > 0) { /* reeling */ }
  else if (e.aggro) {
    e.cool = Math.max(0, (e.cool || 0) - dt);
    e.h += clamp(angDiff(bearing(e.x, e.z, S.x, S.z), e.h), -360 * dt, 360 * dt);
    if (d > def.range * def.size) { const sp = def.speed * dt, [fx_, fz] = fwd(e.h); [e.x, e.z] = slide(e.x, e.z, e.x + fx_ * sp, e.z + fz * sp, 0.4); run = 1; }
    else if (e.cool <= 0) { e.wind = def.windup; }
  } else {
    // wander home
    e.t -= dt;
    const tgt = e.wanderTo || (e.spot ? [e.spot.x, e.spot.z] : e.home);
    const dd = Math.hypot(tgt[0] - e.x, tgt[1] - e.z);
    if (e.t <= 0) { e.t = 3 + Math.random() * 4; e.wanderTo = e.spot ? freeSpotPos(e.spot) : e.home; }
    if (dd > 1) { e.h += clamp(angDiff(bearing(e.x, e.z, tgt[0], tgt[1]), e.h), -120 * dt, 120 * dt); const sp = def.speed * 0.3 * dt, [fx_, fz] = fwd(e.h); [e.x, e.z] = slide(e.x, e.z, e.x + fx_ * sp, e.z + fz * sp, 0.4); run = 0.35; }
  }
  // keep monsters apart
  for (const o of enemies) if (o !== e && !o.dead) { const dx = e.x - o.x, dz = e.z - o.z, dd = Math.hypot(dx, dz); if (dd < 1.2 && dd > 0.01) { e.x += dx / dd * (1.2 - dd) * 0.5; e.z += dz / dd * (1.2 - dd) * 0.5; } }
  e.phase += dt * (run ? 10 : 0) * (e.kind === 'wolf' ? 1.2 : 1);
  e.m.position.set(e.x, heightAt(e.x, e.z), e.z); e.m.rotation.y = -rad(e.h);
  poseEnemy(e.m, run, e.phase, e.wind, e.hitP);
}
// ambushes on the road while you carry goods
function ambushCheck(dt) {
  S.lastAmbush += dt;
  if (!S.crates.length || S.lastAmbush < 55 || W.groundAt(S.x, S.z) !== 'road') return;
  if (W.towns.some((t) => Math.hypot(t.x - S.x, t.z - S.z) < t.r + 90)) return;
  if (Math.random() > 0.5 * dt / 8) return;
  S.lastAmbush = 0;
  for (let i = 0; i < 3; i++) {
    const a = rad(S.h + 60 + i * 120), x = S.x + Math.sin(a) * 18, z = S.z - Math.cos(a) * 18;
    if (!W.walkable(x, z)) continue;
    const e = spawn('bandit', x, z, null); e.ambush = true; e.aggro = true; e.home = [x, z];
  }
  hud.showBanner('AMBUSH!', 'Bandits want your crates. Fight, or ride for it!', '#e8483a');
  sfx.fx('bandit', 0, 1.3);
}

// ---------------------------------------------------------------- towns: talking, trading, gathering
function stallsNear() {
  let best = null;
  for (const t of W.towns) for (const [kind, sp] of Object.entries(t.spots)) { const d = Math.hypot(sp.x - S.x, sp.z - S.z); if (d < 4.2 && (!best || d < best.d)) best = { t, kind, sp, d }; }
  return best;
}
function nodeNear() { let best = null; for (const n of W.nodes) { if (!nodeState[n.id].up) continue; const d = Math.hypot(n.x - S.x, n.z - S.z); if (d < 3.2 && (!best || d < best.d)) best = { n, d }; } return best; }
const STALL = { trade: 'Talk to the trade master', vendor: 'Sell loot to the goods vendor', stable: 'Visit the stable and inn' };
const NODE = { herb: 'Gather herbs', ore: 'Mine ore', fish: 'Fish here' };
function useLabel() {
  if (S.riding) return null;
  if (S.channel) return S.channel.bite ? 'Reel it in!' : S.channel.kind === 'fish' ? 'Waiting for a bite…' : 'Gathering…';
  const s = stallsNear(); if (s) return STALL[s.kind];
  const n = nodeNear(); if (n) return NODE[n.n.kind];
  return null;
}
function useNearby() {
  if (S.riding) return false;
  if (S.channel) { if (S.channel.bite) { catchFish(); } return true; }
  const s = stallsNear();
  if (s) { S.goto = null; S.lastTown = s.t.id; sfx.open(); const app = s.kind === 'trade' ? apps.trade : s.kind === 'vendor' ? apps.vendor : apps.inn; app.town = s.t; ui.open(app, dirAt(0)); return true; }
  const n = nodeNear();
  if (n) { S.goto = null; S.channel = { node: n.n, kind: n.n.kind, t: 0, dur: n.n.kind === 'fish' ? 2.5 + Math.random() * 2.5 : 2.2, bite: false }; S.h = bearing(S.x, S.z, n.n.x, n.n.z); sfx.fx(n.n.kind === 'fish' ? 'splash' : n.n.kind === 'ore' ? 'mine' : 'gather'); return true; }
  return false;
}
function finishGather(kind, node) {
  const item = kind === 'herb' ? 'herb' : kind === 'ore' ? 'ore' : 'fish', n = kind === 'fish' ? 1 : 1 + Math.floor(Math.random() * 2);
  S.items[item] = (S.items[item] || 0) + n; S.xp += 4;
  nodeState[node.id] = { up: false, t: 45 }; W.setNode(node.id, false);
  fx.number(S.x, S.y + 2.6, S.z, `+${n} ${D.ITEMS[item].name}`, '#9fe89a');
  sfx.fx(kind === 'fish' ? 'reel' : 'gather'); S.channel = null;
}
function catchFish() { finishGather('fish', S.channel.node); }
function updateChannel(dt, moving) {
  const c = S.channel; if (!c) return;
  if (moving || S.move) { S.channel = null; return; }
  c.t += dt;
  if (c.kind === 'fish') {
    if (!c.bite && c.t > c.dur) { c.bite = true; c.biteT = 0; sfx.fx('splash'); fx.burst(c.node.x, heightAt(c.node.x, c.node.z) + 0.3, c.node.z, 10, 0x9fdcff); }
    if (c.bite) { c.biteT += dt; if (c.biteT > 1.6) { S.channel = null; hud.showBanner('IT GOT AWAY', 'Press A or click "Reel it in!" as soon as it bites.', '#b8a888'); } }
  } else if (c.t > c.dur) finishGather(c.kind, c.node);
}

// ---------------------------------------------------------------- movement and camera
const heightAt = (x, z) => W.heightAt(x, z);
function stickVec() {
  const i = lastInput; if (Math.hypot(i.mx, i.my) < 0.2) return null;
  return S.camH + deg(Math.atan2(i.mx, i.my));
}
let lastInput = { mx: 0, my: 0, look: 0, run: false };
const anim = { phase: 0, run: 0 };
function moveHero(dt, inp) {
  let mx = inp.mx, my = inp.my, look = inp.look, run = inp.run || keys.has('ShiftLeft');
  if (keys.has('KeyW') || keys.has('ArrowUp')) my += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) my -= 1;
  if (keys.has('KeyA')) mx -= 1; if (keys.has('KeyD')) mx += 1;
  if (keys.has('KeyQ') || keys.has('ArrowLeft')) look -= 1; if (keys.has('KeyE') || keys.has('ArrowRight')) look += 1;
  lastInput = { mx, my, look, run };
  if (Math.abs(look) > 0.05) { S.camH += look * 110 * dt; S.lookHold = 1.5; }
  S.lookHold = Math.max(0, (S.lookHold || 0) - dt);
  let speed = 0, want = null;
  const len = Math.min(1, Math.hypot(mx, my));
  if (len > 0.15) { want = S.camH + deg(Math.atan2(mx, my)); speed = len; S.goto = null; }
  else if (S.goto) {
    const d = Math.hypot(S.goto.x - S.x, S.goto.z - S.z);
    const reach = S.goto.enemy ? D.HERO.reach * 0.8 : S.goto.use ? 2.6 : 0.6;
    if (S.goto.enemy && S.goto.enemy.dead) S.goto = null;
    else if (d < reach) { const g = S.goto; S.goto = null; if (g.enemy) { S.engage = g.enemy; } else if (g.use) useNearby(); }
    else { want = bearing(S.x, S.z, S.goto.x, S.goto.z); speed = 1; run = d > 8; if (S.goto.enemy) { S.goto.x = S.goto.enemy.x; S.goto.z = S.goto.enemy.z; } }
  }
  // auto-fight a clicked monster
  if (S.engage) { if (S.engage.dead || Math.hypot(S.engage.x - S.x, S.engage.z - S.z) > 14) S.engage = null; else if (!S.move) { if (Math.hypot(S.engage.x - S.x, S.engage.z - S.z) > D.HERO.reach * 0.9) S.goto = { x: S.engage.x, z: S.engage.z, enemy: S.engage }; else attack(); } }
  const locked = S.move && S.move !== 'dodge' && S.move !== 'gale';
  let vx = 0, vz = 0;
  if (S.move === 'dodge') { const [fx_, fz] = fwd(S.h), v = D.HERO.dodge.dist / D.HERO.dodge.t; vx = fx_ * v; vz = fz * v; }
  else if (S.move === 'gale' && S.galeTo) { if (!S.galeFrom) S.galeFrom = [S.x, S.z]; const p = Math.min(1, S.moveT / S.moveDur); S.x = S.galeFrom[0] + (S.galeTo[0] - S.galeFrom[0]) * p; S.z = S.galeFrom[1] + (S.galeTo[1] - S.galeFrom[1]) * p; }
  else if (want != null && !locked && !S.channel) {
    const turnRate = S.riding ? 160 : 720;
    S.h += clamp(angDiff(want, S.h), -turnRate * dt, turnRate * dt);
    const base = S.riding ? D.HERO.ride * (run ? 1.15 : 0.85) : run ? D.HERO.run : D.HERO.walk;
    const [fx_, fz] = S.riding ? fwd(S.h) : fwd(want); vx = fx_ * base * speed; vz = fz * base * speed;
    if (S.channel) S.channel = null;
  }
  if (vx || vz) {
    const [nx, nz] = slide(S.x, S.z, S.x + vx * dt, S.z + vz * dt, S.riding ? 0.8 : 0.45);
    const dist = Math.hypot(nx - S.x, nz - S.z);
    S.x = nx; S.z = nz;
    anim.phase += dist * (S.riding ? 0.9 : 2.6);
    anim.run += (Math.min(1, dist / dt / (S.riding ? 10 : 6)) - anim.run) * Math.min(1, dt * 8);
    const step = Math.floor(anim.phase / Math.PI);
    if (step !== anim.step) { anim.step = step; S.riding ? sfx.fx('hoof', 180, 0.7) : sfx.fx('step', 180, W.groundAt(S.x, S.z) === 'sand' ? 0.5 : 0.3); }
  } else anim.run *= Math.max(0, 1 - dt * 8);
  S.h = ((S.h % 360) + 360) % 360;
  S.y = heightAt(S.x, S.z);
  // the camera drifts round behind the hero while they travel
  if (anim.run > 0.3 && S.lookHold <= 0 && !S.move) S.camH += clamp(angDiff(S.h, S.camH), -1, 1) * Math.min(Math.abs(angDiff(S.h, S.camH)), (S.riding ? 70 : 45) * dt);
  S.camH = ((S.camH % 360) + 360) % 360;
  updateChannel(dt, (vx || vz) && !S.move);
}
function updateHorse(dt) {
  if (H.state === 'away') return;
  if (H.state === 'ridden') { H.x = S.x; H.z = S.z; H.h = S.h; H.gait = anim.run; H.phase = anim.phase * 1.3; }
  else if (H.state === 'coming') {
    const d = Math.hypot(S.x - H.x, S.z - H.z);
    H.h = bearing(H.x, H.z, S.x, S.z);
    if (d > 2.6) { const [fx_, fz] = fwd(H.h), sp = 18 * dt; [H.x, H.z] = slide(H.x, H.z, H.x + fx_ * sp, H.z + fz * sp, 0.8); H.gait = 1; H.phase += sp * 1.1; if (Math.floor(H.phase / Math.PI) !== H.step) { H.step = Math.floor(H.phase / Math.PI); sfx.fx('hoof', azOf(H.x, H.z), 0.8); } }
    else { H.state = 'idle'; H.gait = 0; if (!S.move) mount(); }
    if ((H.t += dt) > 4) { [H.x, H.z] = safeNear(S.x + 2, S.z); }
  } else { H.gait *= 0.9; H.t = 0; }
  horse.position.set(H.x, heightAt(H.x, H.z), H.z); horse.rotation.y = -rad(H.h);
  poseHorse(horse, H.gait || 0, H.phase || 0);
  horse.userData.bags.forEach((b, i) => { b.visible = i < S.crates.length; });
}
const azOf = (x, z) => angDiff(bearing(S.x, S.z, x, z), S.camH);

// ---------------------------------------------------------------- pointer: panels first, then the world
function worldRay(dir) { return new THREE.Vector3(dir.x, dir.y, dir.z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -rad(S.camH)); }
let cam = { x: 0, y: 0, z: 0 };
function pick(dir) {
  const d = worldRay(dir);
  // a monster under the pointer?
  let best = null, bestA = 1e9;
  for (const e of alive()) { const v = new THREE.Vector3(e.x - cam.x, heightAt(e.x, e.z) + 1 * e.def.size - cam.y, e.z - cam.z); const dist = v.length(); const a = v.normalize().angleTo(d); const tol = Math.atan2(1.2 * e.def.size, dist); if (a < tol && a < bestA) { bestA = a; best = e; } }
  if (best) return { enemy: best };
  for (const t of W.towns) for (const [kind, sp] of Object.entries(t.spots)) { const v = new THREE.Vector3(sp.x - cam.x, heightAt(sp.x, sp.z) + 1.2 - cam.y, sp.z - cam.z); const dist = v.length(); if (v.normalize().angleTo(d) < Math.atan2(1.6, dist)) return { stall: sp, kind }; }
  for (const n of W.nodes) { if (!nodeState[n.id].up) continue; const v = new THREE.Vector3(n.x - cam.x, heightAt(n.x, n.z) + 0.5 - cam.y, n.z - cam.z); const dist = v.length(); if (v.normalize().angleTo(d) < Math.atan2(1.3, dist)) return { node: n }; }
  if (horse.visible && !S.riding) { const v = new THREE.Vector3(H.x - cam.x, heightAt(H.x, H.z) + 1.5 - cam.y, H.z - cam.z); const dist = v.length(); if (v.normalize().angleTo(d) < Math.atan2(1.6, dist)) return { horse: true }; }
  // the ground
  for (let s = 0.5; s < 220; s += s < 30 ? 0.25 : 1) { const x = cam.x + d.x * s, y = cam.y + d.y * s, z = cam.z + d.z * s; if (y <= heightAt(x, z)) return { ground: [x, z] }; }
  return null;
}
let downAt = null;
function onMove(cx, cy) {
  const dir = E.pointerDir(cx, cy);
  if (ui.app) { ui.move(dir); ui.pointer(dir, null); return; }
  const act = G.started && hud.actAt(dir); hud.hover(act);
  let label = act ? null : hud.opsHit(dir) ? 'Facilitator menu' : null;
  if (!label && !act && dir && G.started) { const p = pick(dir); label = p ? p.enemy ? `Fight: ${p.enemy.def.name}` : p.stall ? STALL[p.kind] : p.node ? NODE[p.node.kind] : p.horse ? 'Ride' : null : null; }
  ui.pointer(dir, label);
}
function onClick(cx, cy) {
  sfx.unlock();
  const dir = E.pointerDir(cx, cy); if (!dir) return;
  if (ui.app) { if (!ui.click(dir) && !ui.app.noClose) ui.close(); return; }
  if (hud.opsHit(dir)) { host.menu(); return; }
  if (!G.started || G.over || paused) return;
  const act = hud.actAt(dir);
  if (act) { if (act === 'use') { if (!useNearby()) { const e = nearestEnemy(14); if (e) S.engage = e; else attack(); } } else if (act === 'horse') horseButton(); else if (act === 'spin') spin(); else if (act === 'gale') gale(); else if (act === 'dodge') dodge(); return; }
  const p = pick(dir); if (!p) return;
  S.engage = null;
  if (p.enemy) { if (S.riding) horseButton(); S.goto = { x: p.enemy.x, z: p.enemy.z, enemy: p.enemy }; }
  else if (p.stall) { if (S.riding) horseButton(); S.goto = { x: p.stall.x, z: p.stall.z, use: true }; }
  else if (p.node) { if (S.riding) horseButton(); S.goto = { x: p.node.x, z: p.node.z, use: true }; }
  else if (p.horse) mount();
  else if (p.ground) S.goto = { x: p.ground[0], z: p.ground[1] };
  if (S.channel && S.channel.bite) catchFish();
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) onClick(e.clientX, e.clientY); downAt = null; });
addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------------------------------------------------------- ending
function win() { if (G.over) return; G.over = G.won = true; sfx.endGame(true); sfx.win(); hud.showBanner('YOU MADE IT', 'A place on the last caravan is yours.'); setTimeout(() => ui.open(apps.win, dirAt(0)), 2600); }
function lose() { if (G.over) return; G.over = true; sfx.endGame(false); sfx.lose(); hud.showBanner('NIGHTFALL', 'The caravan has left without you.', '#a8b8d8'); setTimeout(() => ui.open(apps.lose, dirAt(0)), 2600); }

// ---------------------------------------------------------------- region names as you arrive
function regionNow() {
  for (const t of W.towns) if (Math.hypot(t.x - S.x, t.z - S.z) < t.r) return { id: t.id, name: t.name, kind: 'town' };
  for (const sp of W.spots) if (Math.hypot(sp.x - S.x, sp.z - S.z) < sp.r + 10) return { id: sp.id, name: sp.name, kind: 'spot' };
  return null;
}
let lastRegion = 'brindle';

// ---------------------------------------------------------------- loop
const hudEl = document.getElementById('hud');
let last = performance.now(), t = 0, ledgerT = 0;
ui.open(apps.intro, dirAt(0));
onLogo(() => ui.redraw());
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const inp = pollPad();
  const live = G.started && !G.over && !paused && !ui.app;
  if (G.started && !G.over && !paused) {
    G.elapsed += dt; S.left -= dt; if (S.left <= 0) { S.left = 0; lose(); }
    for (const g of D.GOODS) for (const tw of W.towns) demand[g.id][tw.id] = Math.min(1, demand[g.id][tw.id] + D.DEMAND_RECOVER * dt);
    for (const n of W.nodes) { const st = nodeState[n.id]; if (!st.up) { st.t -= dt; if (st.t <= 0) { st.up = true; W.setNode(n.id, true); } } }
  }
  if (live) {
    for (const k in S.cd) S.cd[k] = Math.max(0, S.cd[k] - dt);
    S.inv = Math.max(0, S.inv - dt); S.comboT = Math.max(0, S.comboT - dt);
    if (S.move) { S.moveT += dt; if (S.moveT >= S.moveDur) { const was = S.move; S.move = null; S.galeTo = S.galeFrom = null; if (S.queued && was.startsWith('light')) { S.queued = false; attack(); } } }
    if (S.hp > 0) moveHero(dt, inp);
    for (const e of enemies) updateEnemy(e, dt);
    for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].gone || (enemies[i].ambush && enemies[i].dead && enemies[i].deadT > 4)) { W.root.remove(enemies[i].m); enemies.splice(i, 1); }
    ambushCheck(dt);
    if (S.hp > 0 && S.hp < S.maxHp && !enemies.some((e) => e.aggro && !e.dead)) S.hp = Math.min(S.maxHp, S.hp + 2 * dt);
    const r = regionNow();
    if (r && r.id !== lastRegion) { lastRegion = r.id; hud.showBanner(r.name.toUpperCase(), r.kind === 'town' ? 'Trade master · goods vendor · stable' : 'Monsters: loot sells to any goods vendor'); }
    if (!r) lastRegion = null;
  }
  updateHorse(dt);
  S.useLabel = G.started ? useLabel() : null;
  hud.setPrompt(G.started && !G.over && !ui.app ? (S.useLabel ? `${pad.gp ? 'A: ' : ''}${S.useLabel}` : S.goto ? null : null) : null);
  // hero pose and position
  hero.visible = true;
  const ridingY = S.riding ? 1.05 : 0;
  hero.position.set(S.x, S.y + ridingY, S.z); hero.rotation.y = -rad(S.h);
  poseHero(hero, S.riding ? 0 : anim.run, anim.phase, S.move, S.move ? S.moveT / S.moveDur : 0, t);
  if (S.riding) { const u = hero.userData; u.legs[0].hip.rotation.set(-1.1, 0, -0.5); u.legs[1].hip.rotation.set(-1.1, 0, 0.5); u.legs[0].knee.rotation.x = u.legs[1].knee.rotation.x = 1.3; }
  // the camera: behind and above the hero, never under the ground
  const back = S.riding ? 8.0 : 6.0, up = S.riding ? 3.1 : 2.3, [bx, bz] = fwd(S.camH + 180);
  cam.x = S.x + bx * back; cam.z = S.z + bz * back;
  cam.y = Math.max(S.y + up, heightAt(cam.x, cam.z) + 1.4);
  pivot.rotation.y = rad(S.camH);
  W.root.position.set(-cam.x, -cam.y, -cam.z);
  W.update(dt, t, cam.x, cam.z);
  fx.update(dt);
  // the ledger behind, once a second
  ledgerT -= dt; if (ledgerT <= 0) { ledgerT = 1; hud.drawLedger(prices()); }
  const near = enemies.some((e) => !e.dead && e.aggro);
  const reg = regionNow();
  sfx.update({ level: !G.started ? 0 : near ? (enemies.some((e) => e.aggro && !e.dead && (e.ambush || e.def.boss)) ? 4 : 3) : 1, region: reg && reg.kind === 'town' ? 'town' : W.towns.find((tw) => tw.id === nearestTown().id).region || 'valley', riding: S.riding, over: G.over, left: S.left, total: TOTAL });
  hud.update(dt);
  ui.update(dt);
  if (PREVIEW || DESKTOP) hudEl.textContent = `${DESKTOP ? '' : 'Preview · '}${G.started ? `${Math.ceil(S.left)}s · ${Math.round(S.silver)} silver` : 'not started'} · WASD move, Q/E look, J attack, K spin, U gale, L dodge, H horse, Space use · F1 help`;
  else hudEl.hidden = true;
  E.render();
  requestAnimationFrame(frame);
}
function nearestTown() { let best = W.towns[0]; for (const tw of W.towns) if (Math.hypot(tw.x - S.x, tw.z - S.z) < Math.hypot(best.x - S.x, best.z - S.z)) best = tw; return best; }
requestAnimationFrame(frame);

window.__dm = {
  E, G, S, W, ui, apps, sfx, hud, enemies, host, press, demand, prices, routes, pick, worldRay,
  set paused(v) { paused = v; },
  setHero(x, z, h) { S.x = x; S.z = z; if (h != null) S.h = S.camH = h; },
  regionIds() { return ui.regions.map((r) => r.id); },
  clientOfRegion(id) { const r = ui.regions.find((rr2) => rr2.id === id); return r ? this.panelClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
  panelClient(px, py) { const p = E.rig.children.find((c) => c.renderOrder === 901); const v = new THREE.Vector3((px / CW - 0.5) * p.geometry.parameters.width, (0.5 - py / CH) * p.geometry.parameters.height, 0).applyMatrix4(p.matrixWorld); return E.dirToClient(v); },
  actClient(id) { const v = hud.actClient(id); return v ? E.dirToClient(v) : null; },
  opsClient() { return E.dirToClient(hud.ops.mesh.getWorldPosition(new THREE.Vector3())); },
  worldClient(x, y, z) { const v = new THREE.Vector3(x - cam.x, y - cam.y, z - cam.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rad(S.camH)); return E.dirToClient(v); },
};

connectRemote(E, { id: 'duskmarch', title: 'Duskmarch', chime: () => sfx.click(),
  state() {
    return { phase: !G.started ? 'intro' : G.over ? (G.won ? 'won' : 'lost') : paused ? 'paused' : 'playing', timer: { left: S.left, total: TOTAL, label: 'Until nightfall' },
      caps: { pause: true, time: true, restart: true },
      steps: [{ name: `Silver ${Math.round(S.silver).toLocaleString('en-GB')} / ${D.GOAL.toLocaleString('en-GB')}`, done: S.silver >= D.GOAL, answer: routes()[0] ? `Best route: ${routes()[0].good}, ${routes()[0].from} → ${routes()[0].to}` : '' }],
      info: [['Level', String(S.lv)], ['Crates', `${S.crates.length} / ${D.CAPACITY}`], ['Trade profit', String(G.tradeProfit)]],
      actions: G.started ? [{ id: 'warp', label: 'Travel to the next town' }, { id: 'heal', label: 'Heal the hero' }] : [{ id: 'start', label: 'Begin' }] };
  },
  cmd(m) { if (m.cmd === 'pause') paused = !!m.on; else if (m.cmd === 'time') S.left = Math.max(5, S.left + (+m.sec || 0)); else if (m.cmd === 'restart') host.restart(); else if (m.cmd === 'action') { if (m.id === 'start') host.start(); if (m.id === 'warp') host.warp(); if (m.id === 'heal') host.rest(); } },
});
void desk; void redraw; void canvasTex; void fitT; void wrap; void rr; void UI;
