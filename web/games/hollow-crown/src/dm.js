// The Dungeon Master's panel on the wall (scenes, map and tokens, initiative, dice) and the banners everyone reads.
import * as THREE from 'three';
import { canvasTex, redraw, rr, fitT, wrap, UI, MONO, dirAt } from './util.js';
import { fromLauncher, homeButton } from './allgames.js';
import { HEROES, MONSTERS, CONDITIONS, SCENES, CUTSCENES, MUSIC, MAPS } from './data.js';

const BG = '#14110e', EDGE = '#5a4a32', GOLD = '#e8c070', INK = '#f0e6d0', DIM = '#9a8e78', RED = '#e05040', GREEN = '#5ad080';
const SERIF = "Georgia, 'Palatino Linotype', 'DejaVu Serif', serif";

function surface(tex, drawFn) {
  let regions = [], hover = null, dirty = true;
  const s = {
    region(x, y, w, h, id, fn) { regions.push({ x, y, w, h, id, fn }); return hover === id; },
    get regions() { return regions; },
    redraw() { dirty = true; },
    frames: 0,
    draw() { if (!dirty) return; regions = []; redraw(tex, (x, w, h) => { x.clearRect(0, 0, w, h); drawFn(x, s, w, h); }); dirty = false; s.frames++; },
    at(px, py) { for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r; } return null; },
    move(p) { const id = p ? (s.at(p[0], p[1]) || {}).id || null : null; if (id !== hover) { hover = id; dirty = true; } },
    click(p) { const r = s.at(p[0], p[1]); if (r && r.fn) { r.fn(p); dirty = true; return true; } return false; },
  };
  return s;
}
function btn(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const dis = st.disabled, h = !dis && ui.region(X, Y, W, H, id, fn);
  const base = st.on ? (st.onBg || '#6a4a1a') : st.bg || '#2c241a';
  const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, dis ? '#1c1814' : h ? '#4a3c28' : base); g.addColorStop(1, dis ? '#14110e' : '#14100c');
  rr(x, X, Y, W, H, st.r ?? 10, g, dis ? '#2a241c' : st.on ? GOLD : h ? '#c8a868' : (st.edge || '#6a5638'), st.on || h ? 4 : 2);
  if (st.chip) { x.fillStyle = st.chip; x.beginPath(); x.arc(X + 26, Y + H / 2, 11, 0, 7); x.fill(); }
  fitT(x, label, X + W / 2 + (st.chip ? 12 : 0), Y + H / 2 + 2, W - 24 - (st.chip ? 30 : 0), st.size || 26, dis ? '#5a5040' : st.fg || INK, 700, 'center', st.font || UI);
  return h;
}
const label = (x, t, X, Y, W = 600) => fitT(x, t, X, Y, W, 22, GOLD, 800, 'left', UI);

export function createDM(rig, map, host, sfx) {
  const CW = 1600, CH = 1000, PW = 2.5;
  const tex = canvasTex(CW, CH);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PW, PW * CH / CW), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) }));
  mesh.renderOrder = 900; rig.add(mesh);
  const D = { tab: 'scene', az: 180, open: true, confirm: null, keypad: '', initSel: null, round: 0, turn: -1, combat: false, dice: { die: 20, n: 1, mod: 0, mode: 'normal', who: 'DM', rolling: 0, faces: [], last: [] } };
  function place() { mesh.position.copy(dirAt(D.az)).multiplyScalar(2.45); mesh.position.y = -0.05; mesh.lookAt(0, -0.05, 0); }
  place();
  const S = surface(tex, (x, ui, w, h) => draw(x, ui, w, h));

  // ---------------------------------------------------------------- initiative
  function order() {
    const L = map.list().filter((t) => !t.gone).map((t) => ({ id: t.id, tok: t, init: t.initRoll ?? null }));
    if (map.mapId === 'throne' && map.list().some((t) => t.type === 'king' && !t.down)) L.push({ id: 'lair', lair: true, init: 20 });
    return L.sort((a, b) => (b.init ?? -99) - (a.init ?? -99) || (a.lair ? 1 : 0) - (b.lair ? 1 : 0) || (a.tok?.hero ? -1 : 1));
  }
  D.order = order;
  function rollInitiative() {
    for (const t of map.list()) t.initRoll = t.hero ? null : 1 + Math.floor(Math.random() * 20) + t.init;
    D.combat = true; D.round = 1; D.turn = -1; map.active = null; map.on = true; map.dirty = true;
    host.banner('ROLL INITIATIVE!', { big: true, col: GOLD }); sfx.fx('gong'); host.music(map.mapId === 'throne' ? 2 : 1);
    D.tab = 'init';
  }
  function next(dir = 1) {
    const L = order().filter((e) => e.lair || !e.tok.down); if (!L.length) return;
    if (D.turn < 0) { D.turn = 0; D.round = Math.max(1, D.round); }
    else { D.turn += dir; if (D.turn >= L.length) { D.turn = 0; D.round++; } if (D.turn < 0) { D.turn = L.length - 1; D.round = Math.max(1, D.round - 1); } }
    const e = L[D.turn]; map.active = e.lair ? null : e.id; map.dirty = true;
    const nx = L[(D.turn + 1) % L.length];
    host.status(`ROUND ${D.round}  ·  ${e.lair ? 'LAIR ACTION' : e.tok.name.toUpperCase() + "'S TURN"}`, `next: ${nx.lair ? 'Lair action' : nx.tok.name}`, e.lair ? '#7ae0a0' : e.tok.hero ? e.tok.colour : '#e8e0d0');
    sfx.fx('card', D.az);
  }
  function endCombat() { D.combat = false; D.turn = -1; map.active = null; map.dirty = true; host.status(null); host.music(0); }

  // ---------------------------------------------------------------- dice
  function rollDice() {
    const d = D.dice, one = () => 1 + Math.floor(Math.random() * d.die);
    let rolls = Array.from({ length: d.n }, one), kept = rolls.slice(), note = '';
    if (d.die === 20 && d.n === 1 && d.mode !== 'normal') { const r2 = one(); rolls = [rolls[0], r2]; kept = [d.mode === 'adv' ? Math.max(...rolls) : Math.min(...rolls)]; note = d.mode === 'adv' ? ' (advantage)' : ' (disadvantage)'; }
    const total = kept.reduce((a, b) => a + b, 0) + d.mod;
    d.faces = rolls; d.kept = kept; d.rolling = 0.9; d.total = total;
    const expr = `${d.n > 1 ? d.n : ''}d${d.die}${d.mod ? (d.mod > 0 ? ' + ' : ' − ') + Math.abs(d.mod) : ''}`;
    d.last.unshift(`${d.who}: ${expr}${note} = ${total}${d.n > 1 || d.mode !== 'normal' ? '  [' + rolls.join(', ') + ']' : ''}`); d.last = d.last.slice(0, 5);
    sfx.fx('dice', D.az);
    const nat = d.die === 20 && d.n === 1 ? kept[0] : 0;
    setTimeout(() => {
      if (nat === 20) { host.banner(`NATURAL 20!  ${d.who === 'DM' ? '' : d.who + ' · '}${total}`, { big: true, col: '#ffd860' }); sfx.fx('crit'); }
      else if (nat === 1) { host.banner(`NATURAL 1...  ${d.who === 'DM' ? '' : d.who}`, { big: true, col: RED }); sfx.fx('fumble'); }
      else host.banner(`${d.who === 'DM' ? '' : d.who + ' · '}${expr}${note}  →  ${total}`, { col: INK });
    }, 900);
  }

  // ---------------------------------------------------------------- drawing
  function draw(x, ui, w, h) {
    if (!D.open) { btn(x, ui, w / 2 - 150, h - 90, 300, 80, 'DM PANEL', 'open', () => { D.open = true; }, { size: 30, bg: '#3a2a14', onBg: '#3a2a14', on: true }); return; }
    rr(x, 0, 0, w, h, 22, 'rgba(16,13,10,0.94)', EDGE, 5);
    const tabs = [['scene', 'SCENE'], ['map', 'MAP & TOKENS'], ['init', 'INITIATIVE'], ['dice', 'DICE']];
    tabs.forEach(([id, l], i) => btn(x, ui, 20 + i * 262, 18, 252, 66, l, 'tab_' + id, () => { D.tab = id; }, { on: D.tab === id, size: 26 }));
    if (D.remote) { fitT(x, 'ON THE SURFACE', w - 200, 52, 340, 24, GREEN, 700, 'center'); ({ scene: drawScene, map: drawMapTab, init: drawInit, dice: drawDice })[D.tab](x, ui, w, h); return; }
    btn(x, ui, w - 360, 18, 100, 66, '◀', 'left', () => { D.az = (D.az + 315) % 360; place(); }, { size: 30 });
    btn(x, ui, w - 250, 18, 100, 66, '▶', 'right', () => { D.az = (D.az + 45) % 360; place(); }, { size: 30 });
    btn(x, ui, w - 140, 18, 120, 66, 'HIDE', 'hide', () => { D.open = false; }, { size: 24 });
    ({ scene: drawScene, map: drawMapTab, init: drawInit, dice: drawDice })[D.tab](x, ui, w, h);
  }
  function drawScene(x, ui, w) {
    let y = 120;
    label(x, 'HEROES AT THE TABLE', 30, y); fitT(x, `Fights are sized for ${map.partySize()} heroes. Changing this resets the maps.`, 400, y, 1150, 20, DIM, 500, 'left', UI); y += 22;
    HEROES.forEach((hh, i) => btn(x, ui, 30 + i * 385, y, 370, 60, hh.full, 'hero_' + hh.id, () => { const s = map.heroesIn; if (s.has(hh.id)) { if (s.size > 1) s.delete(hh.id); } else s.add(hh.id); map.reset('hall'); map.reset('throne'); }, { on: map.heroesIn.has(hh.id), chip: hh.colour, size: 24 })); y += 92;
    label(x, 'SCENES', 30, y); y += 22;
    SCENES.forEach((s, i) => btn(x, ui, 30 + i * 309, y, 296, 70, s.name, 'sc_' + s.id, () => host.scene(s.id), { on: host.state.scene === s.id && !host.state.cut, size: 26 })); y += 98;
    label(x, 'CUTSCENES', 30, y); fitT(x, host.state.cut ? 'Playing…' : 'Each one ends on its scene', 300, y, 600, 20, DIM, 500, 'left', UI); y += 22;
    CUTSCENES.forEach((c, i) => btn(x, ui, 30 + i * 386, y, 372, 70, '▶ ' + c.name, 'cut_' + c.id, () => host.cut(c.id), { on: host.state.cut === c.id, size: 26, bg: '#3a1a14' })); y += 98;
    label(x, 'BATTLE MAP ON THE FLOOR', 30, y); label(x, 'MUSIC', 640, y); y += 22;
    btn(x, ui, 30, y, 280, 70, map.on ? 'MAP ON' : 'MAP OFF', 'mapon', () => { map.on = !map.on; if (MAPS[host.state.scene] ) map.setMap(host.state.scene); }, { on: map.on, size: 28 });
    btn(x, ui, 320, y, 290, 70, D.confirm === 'reset' ? 'Tap again to reset' : 'Reset tokens', 'mreset', () => { if (D.confirm === 'reset') { map.reset(); endCombat(); D.confirm = null; } else D.confirm = 'reset'; }, { size: 24 });
    ['Off', ...MUSIC].forEach((m, i) => btn(x, ui, 640 + i * 186, y, 176, 70, m, 'mus_' + i, () => host.music(i - 1), { on: host.state.music === i - 1, size: 24 })); y += 98;
    label(x, 'EFFECTS', 30, y); y += 22;
    [['Rumble', 'rumble'], ['Whispers', 'whisper'], ['Heartbeat', 'heartbeat'], ['King roars', 'roar'], ['Green flare', 'flare']].forEach(([l, id], i) => btn(x, ui, 30 + i * 309, y, 296, 66, l, 'fx_' + id, () => host.effect(id), { size: 24 })); y += 98;
    label(x, 'THE HOLLOW KING SPEAKS', 30, y); y += 22;
    [['"Give me back my heart…"', 'king_threat'], ['Bloodied: "You will rot here…"', 'king_bloodied'], ['Defeated: "My… heart…"', 'king_death']].forEach(([l, id], i) => btn(x, ui, 30 + i * 515, y, 500, 62, l, 'say_' + id, () => host.say(id), { size: 22, bg: '#1a2a1c' })); y += 98;
    label(x, 'SOUND', 30, y); y += 22;
    const a = sfx.info();
    btn(x, ui, 30, y, 290, 62, sfx.muted ? 'Sound: OFF' : 'Sound: ON', 'mute', () => sfx.toggleMute(), { size: 22 });
    btn(x, ui, 330, y, 380, 62, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); }, { size: 22 });
    btn(x, ui, 720, y, 380, 62, `Effects & voices: ${sfx.levelPct('fx')}%`, 'lvl', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); }, { size: 22 });
    // opened from the launcher: Restart shares its row with the All games button
    if (fromLauncher) homeButton(x, ui, 1350, y, 220, 62);
    btn(x, ui, 1110, y, fromLauncher ? 230 : 460, 62, D.confirm === 'restart' ? (fromLauncher ? 'Tap again' : 'Tap again to restart everything') : 'Restart', 'restart', () => { if (D.confirm === 'restart') location.reload(); else D.confirm = 'restart'; }, { size: 22, bg: D.confirm === 'restart' ? '#6a1a14' : undefined });
  }
  function drawMapTab(x, ui, w, h) {
    const MS = 860, MX = 24, MY = 110;
    x.save(); x.translate(MX, MY); map.draw(x, MS, { mini: true }); x.restore();
    rr(x, MX, MY, MS, MS, 6, null, EDGE, 3);
    ui.region(MX, MY, MS, MS, 'minimap', (p) => {
      const c = map.cellAt(p[0] - MX, p[1] - MY, MS); if (!c) return;
      const t = map.occupied(c[0], c[1]);
      if (t) { map.sel = t.id === map.sel ? null : t.id; map.dirty = true; sfx.click(); }
      else if (map.sel && map.move(map.sel, c[0], c[1])) sfx.fx('card', D.az);
    });
    fitT(x, MAPS[map.mapId].name.toUpperCase(), MX + MS / 2, MY + MS + 22, MS, 20, DIM, 700, 'center', UI);
    const X = 910, RW = w - X - 24; let y = 120;
    const t = map.byId(map.sel);
    if (!t) {
      label(x, 'MOVE TOKENS', X, y); y += 30;
      y += wrap(x, 'Tap a token to select it, then tap any empty square to move it. Tap it again to deselect.', X, y, RW, 24, 32, INK, 500, UI) * 32 + 20;
      y += wrap(x, 'The same map shows on the floor when the map is ON. ▲ is the front of the room.', X, y, RW, 22, 30, DIM, 500, UI) * 30;
    } else {
      x.fillStyle = t.colour; x.beginPath(); x.arc(X + 26, y + 18, 22, 0, 7); x.fill();
      fitT(x, t.name, X + 62, y + 20, RW - 70, 36, INK, 800, 'left', SERIF); y += 60;
      fitT(x, `${t.hp} / ${t.max} HP`, X, y + 30, 330, 56, t.hp <= t.max / 2 ? (t.hp <= 0 ? RED : '#e0a040') : GREEN, 800, 'left', MONO);
      fitT(x, `AC ${t.ac}${t.hp <= t.max / 2 && t.hp > 0 ? '  ·  BLOODIED' : ''}`, X + 340, y + 30, RW - 340, 26, DIM, 700, 'left', UI); y += 72;
      [[-10, -5, -1], [1, 5, 10]].forEach((row, ri) => row.forEach((d, i) => btn(x, ui, X + i * 220, y + ri * 70, 210, 60, (d > 0 ? '+' : '−') + Math.abs(d), `hp${d}`, () => { t.hp = Math.max(0, Math.min(t.max, t.hp + d)); if (t.hp === 0 && !t.hero) t.down = true; if (t.hp > 0) t.down = false; map.dirty = true; sfx.click(); }, { size: 28, bg: d < 0 ? '#4a1a14' : '#1a3a1c' }))); y += 150;
      CONDITIONS.forEach((c, i) => { const on = t.cond.includes(c); btn(x, ui, X + (i % 2) * 330, y + Math.floor(i / 2) * 58, 320, 50, c, 'cond_' + c, () => { if (on) t.cond.splice(t.cond.indexOf(c), 1); else t.cond.push(c); map.dirty = true; }, { on, size: 22 }); }); y += 4 * 58 + 10;
      btn(x, ui, X, y, 320, 58, t.down ? 'Back up' : 'Defeated / down', 'down', () => { t.down = !t.down; map.dirty = true; }, { size: 22, on: t.down });
      btn(x, ui, X + 330, y, 320, 58, 'Remove token', 'remove', () => map.remove(t.id), { size: 22, bg: '#4a1a14' });
    }
    y = h - 150; label(x, 'ADD A MONSTER', X, y); y += 18;
    Object.entries(MONSTERS).forEach(([k, m], i) => btn(x, ui, X + (i % 2) * 330, y + Math.floor(i / 2) * 62, 320, 54, m.name, 'add_' + k, () => { map.add(k); sfx.click(); }, { size: 22, chip: m.colour }));
  }
  function drawInit(x, ui, w, h) {
    const L = order(), active = D.combat && D.turn >= 0 ? L.filter((e) => e.lair || !e.tok.down)[D.turn] : null;
    label(x, D.combat ? `ROUND ${D.round}` : 'NOT IN COMBAT', 30, 120);
    fitT(x, 'Tap a row, type the player\'s roll on the keypad, then SET.', 300, 120, 700, 20, DIM, 500, 'left', UI);
    L.slice(0, 13).forEach((e, i) => {
      const Y = 140 + i * 60, sel = D.initSel === e.id, act = active && active.id === e.id;
      const hv = ui.region(30, Y, 960, 54, 'row_' + e.id, () => { D.initSel = e.id; D.keypad = ''; });
      rr(x, 30, Y, 960, 54, 8, act ? '#4a3a14' : sel ? '#2a2a3a' : hv ? '#241e16' : '#1a1610', act ? GOLD : sel ? '#8a8ae0' : '#3a3024', act || sel ? 3 : 1);
      if (e.lair) { fitT(x, 'Lair action (count 20, loses ties)', 70, Y + 28, 600, 24, '#7ae0a0', 700, 'left', UI); fitT(x, '20', 760, Y + 28, 80, 28, '#7ae0a0', 800, 'center', MONO); return; }
      const t = e.tok; x.fillStyle = t.colour; x.beginPath(); x.arc(56, Y + 27, 13, 0, 7); x.fill();
      fitT(x, t.name, 84, Y + 28, 560, 26, t.down ? '#6a6050' : INK, 700, 'left', UI);
      fitT(x, `${t.hp}/${t.max} HP`, 660, Y + 28, 100, 20, t.down ? RED : DIM, 600, 'right', MONO);
      fitT(x, e.init == null ? '?' : String(e.init), 820, Y + 28, 80, 30, e.init == null ? RED : GOLD, 800, 'center', MONO);
      fitT(x, `(${t.init >= 0 ? '+' : ''}${t.init}${t.id === 'corin' ? ', adv' : ''})`, 930, Y + 28, 100, 18, DIM, 500, 'center', UI);
    });
    const X = 1020, RW = w - X - 24;
    btn(x, ui, X, 110, RW, 84, 'ROLL INITIATIVE!', 'rollinit', rollInitiative, { size: 34, bg: '#5a1a14' });
    rr(x, X, 210, RW, 70, 8, '#0c0a08', EDGE, 2); fitT(x, D.keypad || (D.initSel ? 'type a number' : 'select a row first'), X + RW / 2, 246, RW - 30, D.keypad ? 40 : 22, D.keypad ? GOLD : DIM, 800, 'center', MONO);
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'SET'].forEach((k, i) => btn(x, ui, X + (i % 3) * (RW / 3), 292 + Math.floor(i / 3) * 70, RW / 3 - 10, 62, k, 'k' + k, () => {
      if (k === 'CLR') D.keypad = ''; else if (k === 'SET') { const t = map.byId(D.initSel); if (t && D.keypad) { t.initRoll = parseInt(D.keypad, 10); D.keypad = ''; const L2 = order(); const idx = L2.findIndex((e) => e.id === D.initSel); const nxt = L2.slice(idx + 1).find((e) => e.tok && e.tok.hero && e.tok.initRoll == null) || L2.find((e) => e.tok && e.tok.hero && e.tok.initRoll == null); D.initSel = nxt ? nxt.id : null; } } else if (D.keypad.length < 2) D.keypad += k;
    }, { size: 28, bg: k === 'SET' ? '#1a3a1c' : undefined }));
    btn(x, ui, X, 580, RW, 110, D.turn < 0 ? 'START ▶' : 'NEXT TURN ▶', 'next', () => next(1), { size: 40, bg: '#1a3a1c', disabled: !D.combat });
    btn(x, ui, X, 700, RW / 2 - 6, 62, '◀ Back', 'prev', () => next(-1), { size: 24, disabled: !D.combat || D.turn < 0 });
    btn(x, ui, X + RW / 2 + 6, 700, RW / 2 - 6, 62, 'End combat', 'endc', endCombat, { size: 24, disabled: !D.combat });
    if (active && !active.lair) fitT(x, `Active: ${active.tok.name}  ·  AC ${active.tok.ac}`, X + RW / 2, 800, RW, 24, INK, 700, 'center', UI);
    if (active && active.lair) wrap(x, 'Grasping dead · Candles gutter · Ceiling weeps · Call of the heart (never the same twice running)', X, 790, RW, 20, 26, '#7ae0a0', 600, UI);
  }
  function drawDice(x, ui, w, h) {
    const d = D.dice;
    label(x, 'WHO IS ROLLING', 30, 120);
    [['DM', '#8a7a5a'], ...HEROES.filter((hh) => map.heroesIn.has(hh.id)).map((hh) => [hh.name, hh.colour])].forEach(([n, c], i) => btn(x, ui, 30 + i * 240, 140, 230, 60, n, 'who_' + n, () => { d.who = n; }, { on: d.who === n, chip: c, size: 24 }));
    label(x, 'DIE', 30, 236);
    [4, 6, 8, 10, 12, 20, 100].forEach((f, i) => btn(x, ui, 30 + i * 150, 256, 140, 84, 'd' + f, 'die' + f, () => { d.die = f; if (f !== 20) d.mode = 'normal'; }, { on: d.die === f, size: 34, font: SERIF }));
    label(x, 'HOW MANY', 30, 376); label(x, 'MODIFIER', 420, 376); label(x, 'D20 ROLLS', 830, 376);
    btn(x, ui, 30, 396, 90, 70, '−', 'n-', () => { d.n = Math.max(1, d.n - 1); }, { size: 34 }); fitT(x, String(d.n), 175, 432, 80, 40, GOLD, 800, 'center', MONO); btn(x, ui, 230, 396, 90, 70, '+', 'n+', () => { d.n = Math.min(10, d.n + 1); }, { size: 34 });
    btn(x, ui, 420, 396, 90, 70, '−', 'm-', () => { d.mod = Math.max(-5, d.mod - 1); }, { size: 34 }); fitT(x, (d.mod >= 0 ? '+' : '−') + Math.abs(d.mod), 580, 432, 100, 40, GOLD, 800, 'center', MONO); btn(x, ui, 650, 396, 90, 70, '+', 'm+', () => { d.mod = Math.min(15, d.mod + 1); }, { size: 34 });
    [['normal', 'Normal'], ['adv', 'Advantage'], ['dis', 'Disadvantage']].forEach(([m, l], i) => btn(x, ui, 830 + i * 245, 396, 235, 70, l, 'mode_' + m, () => { d.mode = m; }, { on: d.mode === m, size: 24, disabled: d.die !== 20 || d.n !== 1 }));
    btn(x, ui, 30, 500, w - 60, 110, `ROLL ${d.n > 1 ? d.n : ''}d${d.die}${d.mod ? (d.mod > 0 ? ' + ' : ' − ') + Math.abs(d.mod) : ''}`, 'roll', rollDice, { size: 46, bg: '#5a1a14', font: SERIF });
    // the dice, tumbling then settling
    const show = d.rolling > 0 ? d.faces.map(() => 1 + Math.floor(Math.random() * d.die)) : d.faces;
    show.slice(0, 10).forEach((v, i) => {
      const X = 30 + i * 154, Y = 640, kept = d.rolling <= 0 && d.kept && d.kept.includes(v) && (d.mode === 'normal' || d.n > 1 || d.kept[0] === v);
      rr(x, X, Y, 140, 140, 18, d.rolling > 0 ? '#3a2a1a' : kept ? '#4a3414' : '#241c14', kept ? GOLD : EDGE, kept ? 4 : 2);
      fitT(x, String(v), X + 70, Y + 74, 120, 64, d.die === 20 && v === 20 && d.rolling <= 0 ? '#ffd860' : d.die === 20 && v === 1 && d.rolling <= 0 ? RED : INK, 800, 'center', SERIF);
    });
    if (d.rolling <= 0 && d.total != null) fitT(x, `= ${d.total}`, w - 60, 712, 300, 70, GOLD, 800, 'right', SERIF);
    d.last.forEach((l, i) => fitT(x, l, 30, 820 + i * 34, w - 60, 22, i ? DIM : INK, i ? 500 : 700, 'left', MONO));
  }

  // ---------------------------------------------------------------- pointer
  const ray = new THREE.Raycaster(), O = new THREE.Vector3();
  function hit(dir) { if (!dir) return null; ray.set(O, dir.clone().normalize()); const h = ray.intersectObject(mesh)[0]; return h ? [h.uv.x * CW, (1 - h.uv.y) * CH] : null; }
  return {
    D, mesh,
    move(dir) { if (D.remote) return false; const p = hit(dir); S.move(p && S.at(p[0], p[1]) ? p : null); return !!(p && S.at(p[0], p[1])); },
    click(dir) { if (D.remote) return false; const p = hit(dir); if (!p) return false; const id = S.at(p[0], p[1])?.id; if (id !== 'restart' && id !== 'mreset') D.confirm = null; return S.click(p); },
    update(dt, t) { if (D.dice.rolling > 0) { D.dice.rolling -= dt; S.redraw(); } if (D.tab === 'map' && map.dirty) S.redraw(); if (D.tab === 'map' && t - (D.lastMap || 0) > 0.15) { D.lastMap = t; S.redraw(); } S.draw(); },
    redraw: () => S.redraw(),
    regions: () => S.regions, pointOn(px, py) { mesh.updateMatrixWorld(); const g = mesh.geometry.parameters; return new THREE.Vector3((px / CW - 0.5) * g.width, (0.5 - py / CH) * g.height, 0).applyMatrix4(mesh.matrixWorld); },
    png: () => tex.image.toDataURL(),
    // remote DM screen (the Surface): the panel is drawn here and shown there, and its taps come back here
    canvas: () => tex.image, frames: () => S.frames,
    moveAt(px, py) { S.move([px, py]); },
    clickAt(px, py) { const id = S.at(px, py)?.id; if (id !== 'restart' && id !== 'mreset') D.confirm = null; return S.click([px, py]); },
    setRemote(on) { D.remote = on; mesh.visible = !on; if (on) D.open = true; S.redraw(); },
    rollInitiative, next, endCombat,
  };
}

// ---------------------------------------------------------------- banners: four copies round the room so everyone can read them
export function createBanners(rig) {
  const BW = 1400, BH = 230, tex = canvasTex(BW, BH), mats = [];
  for (const az of [0, 90, 180, 270]) {
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, opacity: 0 });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3 * BH / BW), m); p.renderOrder = 950;
    p.position.copy(dirAt(az)).multiplyScalar(2.5); p.position.y = 0.98; p.lookAt(0, 0.98, 0); rig.add(p); mats.push(m);
  }
  const B = { msg: null, status: null, k: 0, shown: null };
  function paint() {
    const m = B.msg && B.msg.until > performance.now() ? B.msg : null, s = B.status;
    const key = m ? 'm' + m.text : s ? 's' + s.a + s.b : '';
    if (key === B.shown) return; B.shown = key;
    redraw(tex, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      if (!m && !s) return;
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(20,14,8,0.92)'); g.addColorStop(1, 'rgba(10,8,6,0.92)');
      rr(x, 4, 4, w - 8, h - 8, 26, g, m ? (m.col || GOLD) : '#6a5638', m ? 5 : 3);
      if (m) fitT(x, m.text, w / 2, h / 2 + 4, w - 80, m.big ? 120 : 76, m.col || INK, 800, 'center', SERIF);
      else { fitT(x, s.a, w / 2, h / 2 - 22, w - 80, 62, s.col || GOLD, 800, 'center', SERIF); if (s.b) fitT(x, s.b, w / 2, h / 2 + 58, w - 80, 36, DIM, 600, 'center', UI); }
    });
  }
  B.show = (text, o = {}) => { B.msg = { text, ...o, until: performance.now() + (o.ms || (o.big ? 4500 : 4000)) }; };
  B.setStatus = (a, b, col) => { B.status = a ? { a, b, col } : null; };
  B.update = (dt) => { paint(); const want = (B.msg && B.msg.until > performance.now()) || B.status ? 1 : 0; B.k += (want - B.k) * Math.min(1, dt * 6); mats.forEach((m) => (m.opacity = B.k)); };
  return B;
}
