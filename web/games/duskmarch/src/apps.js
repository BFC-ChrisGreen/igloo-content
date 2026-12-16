// Duskmarch pop-up screens: the start, trade masters, goods vendors, the inn, the end, and the facilitator menu.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import { drawLogo } from './logo.js';
import { GOODS, ITEMS, GOAL, CAPACITY, TAX, PRACTISED } from './data.js';
import { silver } from './hud.js';

const GOLD = '#f0c860', INK = '#f4ecd8', DIM = '#b8a888', RED = '#e8483a', GREEN = '#7ee07a';
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function bg(x, w, h) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a1e14'); g.addColorStop(1, '#100c0a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  rr(x, 14, 14, w - 28, h - 28, 20, null, 'rgba(240,200,96,.45)', 3);
}
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const dis = st.disabled, hv = !dis && ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 12, dis ? 'rgba(255,255,255,.04)' : hv ? (st.hover || '#5a4422') : (st.bg || '#3a2c18'), dis ? '#3a3428' : (st.border || GOLD), 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 24, st.size || 28, dis ? '#6a6050' : '#fff', 700, 'center', UI);
  return hv;
}
function title(x, w, text, sub) {
  fitT(x, text, w / 2, 70, w - 300, 54, GOLD, 800, 'center', 'Georgia, serif');
  if (sub) fitT(x, sub, w / 2, 122, w - 300, 26, DIM, 500, 'center', UI);
}

export function createApps(G, S, sfx, host) {
  const intro = {
    noClose: true, live: true,
    draw(x, ui, w, h) {
      bg(x, w, h); drawLogo(x, 40, 30, 170);
      x.save(); x.shadowColor = '#ff9a3a'; x.shadowBlur = 30; T(x, 'DUSKMARCH', w / 2, 110, 120, GOLD, 900, 'center', 'Georgia, serif'); x.restore();
      fitT(x, 'The last caravan leaves at nightfall. Earn your place on it.', w / 2, 190, 1300, 34, INK, 500, 'center', UI);
      const col = (X, head, lines) => { rr(x, X, 240, 460, 520, 18, 'rgba(0,0,0,.35)', '#8a6a34', 2); fitT(x, head, X + 230, 284, 420, 30, GOLD, 800, 'center', UI); let y = 336; for (const l of lines) y += wrap(x, l, X + 30, y, 400, 23, 31, INK, 500, UI) * 31 + 12; };
      col(50, 'Your goal', [`Turn ${silver(S.silver)} silver into ${silver(GOAL)} before the caravan leaves (${Math.round(host.total / 60)} minutes).`, 'Buy trade crates where they are made and sell them in another town. The further you carry them, the more they are worth.', 'Fight monsters and gather herbs, ore and fish for extra silver.']);
      col(570, 'With the mouse', ['Click the ground to walk there.', 'Click a monster to fight it.', 'Click a stall to trade.', 'The buttons on the right: spin, gale, dodge, horse.', 'The ledger behind you shows every price.']);
      const pad = host.pad();
      col(1090, pad ? 'Controller ready' : 'With a controller', ['Left stick: move · right stick: look', 'X: attack · Y: spin · RB: gale · B: dodge', 'A: talk, trade, gather', 'LB: whistle your horse, ride, get off', 'Hold RT to run']);
      button(x, ui, w / 2 - 260, 800, 520, 120, 'BEGIN THE JOURNEY', 'start', () => { sfx.unlock(); host.start(); }, { bg: '#8a4a14', hover: '#b8641c', size: 40, r: 18 });
      fitT(x, 'Facilitator menu: the small OPS button by the ledger behind you.', w / 2, 960, 1400, 21, '#8a7e68', 500, 'center', UI);
    },
  };

  // ------------------------------------------------ trade master
  const trade = {
    live: true, town: null, msg: null,
    draw(x, ui, w, h) {
      bg(x, w, h);
      const t = this.town; title(x, w, `Trade master · ${t.name}`, 'Buy where goods are made. Sell them somewhere else.');
      fitT(x, `Silver ${silver(S.silver)}`, 60, 60, 400, 30, GOLD, 800, 'left', UI);
      fitT(x, `Crates ${S.crates.length} / ${CAPACITY}`, w - 140, 60, 300, 28, INK, 700, 'right', UI);
      // buy
      rr(x, 50, 160, 700, 560, 18, 'rgba(0,0,0,.3)', '#6a5030', 2);
      fitT(x, 'BUY HERE', 400, 196, 600, 28, GOLD, 800, 'center', UI);
      const mine = GOODS.filter((g) => g.from === t.id);
      mine.forEach((g, i) => {
        const Y = 240 + i * 230, p = host.buyPrice(g.id);
        rr(x, 80, Y, 640, 200, 14, '#241c12', g.col, 3);
        fitT(x, g.name, 110, Y + 42, 380, 34, g.col, 800, 'left', UI);
        fitT(x, `${silver(p)} silver a crate`, 110, Y + 86, 380, 26, INK, 600, 'left', UI);
        const best = host.bestSale(g.id);
        if (best) wrap(x, `Best price elsewhere now: ${silver(best.price)} in ${best.name}, about ${silver(best.price * (1 - TAX) - p)} profit a crate.`, 110, Y + 128, 580, 21, 28, DIM, 500, UI);
        const room = CAPACITY - S.crates.length, afford = Math.floor(S.silver / p), n = Math.min(room, afford);
        button(x, ui, 530, Y + 20, 170, 56, 'Buy 1', 'b1' + g.id, () => host.buy(g.id, 1), { disabled: n < 1, size: 26 });
        button(x, ui, 530, Y + 86, 170, 56, n > 1 ? `Buy ${n}` : 'Fill up', 'bn' + g.id, () => host.buy(g.id, n), { disabled: n < 2, size: 26 });
      });
      // sell
      rr(x, 790, 160, 760, 560, 18, 'rgba(0,0,0,.3)', '#6a5030', 2);
      fitT(x, 'SELL HERE', 1170, 196, 600, 28, GOLD, 800, 'center', UI);
      const groups = {};
      for (const c of S.crates) (groups[c.id] = groups[c.id] || []).push(c);
      const ids = Object.keys(groups);
      if (!ids.length) wrap(x, 'You have no crates. Buy some on the left, then carry them to another town.', 1170, 340, 640, 26, 36, DIM, 500, UI, 'center');
      ids.forEach((id, i) => {
        const g = GOODS.find((gg) => gg.id === id), Y = 230 + i * 120, list = groups[id];
        const paid = list.reduce((a, c) => a + c.paid, 0) / list.length, sell = host.sellPrice(id, t.id);
        rr(x, 820, Y, 700, 108, 14, '#241c12', g.col, 2);
        fitT(x, `${g.name} ×${list.length}`, 846, Y + 32, 330, 28, g.col, 800, 'left', UI);
        if (!sell) { fitT(x, 'Made here: sell it in another town', 846, Y + 74, 420, 22, DIM, 500, 'left', UI); return; }
        const profit = sell * (1 - TAX) - paid;
        fitT(x, `sells ${silver(sell)} · paid ${silver(paid)}`, 846, Y + 72, 360, 22, INK, 500, 'left', UI);
        fitT(x, `${profit >= 0 ? '+' : ''}${silver(profit)} each`, 1250, Y + 54, 200, 30, profit >= 0 ? GREEN : RED, 800, 'center', UI);
        button(x, ui, 1360, Y + 10, 140, 40, 'Sell 1', 's1' + id, () => { this.msg = host.sell(id, 1); }, { size: 22 });
        button(x, ui, 1360, Y + 58, 140, 40, 'Sell all', 'sa' + id, () => { this.msg = host.sell(id, list.length); }, { size: 22 });
      });
      // the lesson
      rr(x, 50, 740, 1500, 200, 18, 'rgba(240,200,96,.08)', '#8a6a34', 2);
      fitT(x, 'Profit per crate  =  selling price  −  buying price  −  5% guild tax', w / 2, 784, 1400, 32, GOLD, 800, 'center', UI);
      const m = this.msg;
      if (m) wrap(x, `Last sale: ${m.n} × ${m.name} for ${silver(m.gross)}. Tax ${silver(m.tax)}. You paid ${silver(m.cost)}. Profit ${silver(m.profit)} (margin ${Math.round(m.margin * 100)}%).`, w / 2, 840, 1400, 26, 34, m.profit >= 0 ? GREEN : RED, 600, UI, 'center');
      else wrap(x, 'Every crate you sell here lowers the price here a little. Prices recover slowly. Further from home = worth more.', w / 2, 840, 1400, 24, 34, INK, 500, UI, 'center');
    },
    onClose() { this.msg = null; },
  };
  // ------------------------------------------------ goods vendor: sells loot
  const vendor = {
    live: true, town: null, msg: null,
    draw(x, ui, w, h) {
      bg(x, w, h); title(x, w, `Goods vendor · ${this.town.name}`, 'Pelts, horns, herbs, ore and fish: I buy it all, same price everywhere.');
      const list = Object.entries(S.items).filter(([, n]) => n > 0);
      let total = 0, y = 200;
      if (!list.length) wrap(x, 'Your bag is empty. Monsters drop loot; herbs, ore and fishing spots are marked by a glow.', w / 2, 380, 1100, 30, 40, DIM, 500, UI, 'center');
      for (const [k, n] of list) {
        const v = ITEMS[k].value * n; total += v;
        rr(x, 300, y, 1000, 76, 12, '#241c12', '#6a5030', 2);
        fitT(x, `${ITEMS[k].name} ×${n}`, 340, y + 39, 500, 30, INK, 700, 'left', UI);
        fitT(x, `${silver(ITEMS[k].value)} each`, 900, y + 39, 220, 24, DIM, 500, 'center', UI);
        fitT(x, silver(v), 1260, y + 39, 220, 30, GOLD, 800, 'right', UI);
        y += 90;
      }
      button(x, ui, w / 2 - 240, Math.max(y + 30, 600), 480, 110, list.length ? `Sell everything · ${silver(total)}` : 'Nothing to sell', 'sellall', () => { this.msg = host.sellLoot(); }, { disabled: !list.length, size: 32, bg: '#4a3a14' });
      if (this.msg) fitT(x, this.msg, w / 2, 900, 1300, 28, GREEN, 600, 'center', UI);
    },
    onClose() { this.msg = null; },
  };
  const inn = {
    town: null,
    draw(x, ui, w, h) {
      bg(x, w, h); title(x, w, `Stable and inn · ${this.town.name}`, 'Your horse is fed and watered.');
      wrap(x, S.hp < S.maxHp ? 'Sit by the fire and get your strength back. It costs nothing but it will cost you a little time.' : 'You are already at full strength.', w / 2, 360, 1100, 32, 44, INK, 500, UI, 'center');
      button(x, ui, w / 2 - 240, 560, 480, 110, S.hp < S.maxHp ? 'Rest (full health)' : 'Full health', 'rest', () => { host.rest(); }, { disabled: S.hp >= S.maxHp, size: 32 });
    },
  };

  const result = (won) => ({
    noClose: true,
    draw(x, ui, w, h) {
      bg(x, w, h);
      x.save(); x.shadowColor = won ? '#ffb040' : '#4060a0'; x.shadowBlur = 30;
      T(x, won ? 'A PLACE ON THE CARAVAN' : 'THE CARAVAN HAS GONE', w / 2, 100, 78, won ? GOLD : '#a8b8d8', 900, 'center', 'Georgia, serif'); x.restore();
      fitT(x, won ? `You earned ${silver(S.silver - S.startSilver)} silver in ${fmt(G.elapsed)}.` : `You reached ${silver(S.silver)} of ${silver(GOAL)} silver. So close: try a longer route.`, w / 2, 180, 1300, 32, INK, 500, 'center', UI);
      [['Trade profit', silver(G.tradeProfit)], ['Loot sold', silver(G.lootSold)], ['Crates sold', String(G.crates)], ['Monsters', String(G.kills)]].forEach(([k, v], i) => {
        const cx = 230 + i * 380; rr(x, cx - 170, 226, 340, 120, 14, 'rgba(255,255,255,0.06)');
        fitT(x, k, cx, 262, 300, 24, DIM, 500, 'center', UI); T(x, v, cx, 314, 40, '#fff', 800, 'center', UI);
      });
      fitT(x, 'What you practised', 100, 400, 600, 34, GOLD, 800, 'left', 'Georgia, serif');
      let y = 452;
      PRACTISED.forEach(([k, v]) => { fitT(x, k, 100, y, 230, 25, '#ffb060', 800, 'left', UI); y += wrap(x, v, 350, y, 1150, 23, 30, INK, 400, UI) * 30 + 12; });
      button(x, ui, w / 2 - 200, h - 130, 400, 96, 'Play again', 'again', () => host.restart(), { size: 34, bg: '#8a4a14', hover: '#b8641c' });
    },
  });
  const win = result(true), lose = result(false);

  const M = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#14100c'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#241c12'; x.fillRect(0, 0, w, 72); fitT(x, 'Facilitator menu', 32, 37, 600, 32, GOLD, 700, 'left', UI);
      T(x, `Time left ${fmt(S.left)}${host.isPaused() ? '  (PAUSED)' : ''}  ·  silver ${silver(S.silver)}`, 60, 120, 30, '#fff', 700, 'left', UI);
      const Bt = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 100, 350, 84, label, id, fn, { size: 24, ...st });
      Bt(0, host.isPaused() ? 'Resume' : 'Pause', 'pause', () => host.togglePause());
      Bt(1, 'Add 2 minutes', 'add', () => { S.left += 120; sfx.click(); });
      Bt(2, 'Heal the hero', 'heal', () => host.rest());
      Bt(3, 'Travel to the next town', 'warp', () => host.warp());
      Bt(4, M.confirm === 'restart' ? 'Click again to restart' : 'Restart', 'restart', () => { if (M.confirm === 'restart') host.restart(); else M.confirm = 'restart'; }, M.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      Bt(5, M.answers ? 'Hide the answers' : M.confirm === 'ans' ? 'Click again to show' : 'Show the answers', 'ans', () => { if (M.answers) M.answers = false; else if (M.confirm === 'ans') { M.answers = true; M.confirm = null; } else M.confirm = 'ans'; });
      const a = sfx.info();
      T(x, 'Sound', 60, 488, 30, GOLD, 700, 'left', UI);
      fitT(x, a.started ? `${a.layout} · browser reports ${a.channels} channels · turned ${a.turn > 0 ? '+' : ''}${a.turn}°` : 'Sound starts after the first click', 170, 489, 600, 22, DIM, 400, 'left', UI);
      const Sd = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 520 + Math.floor(i / 2) * 96, 350, 84, label, id, fn, { size: 23, ...st });
      Sd(0, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      Sd(1, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); });
      Sd(2, host.audioStatus() || 'Speaker test', 'spktest', () => host.speakerTest(), host.audioStatus() ? { bg: '#1e5a8a', hover: '#1e5a8a' } : {});
      Sd(3, 'Direction test', 'dirtest', () => host.directionTest());
      Sd(4, '◀  Turn sound 15°', 'turnL', () => { sfx.turn(-15); host.directionPing(); });
      Sd(5, 'Turn sound 15°  ▶', 'turnR', () => { sfx.turn(15); host.directionPing(); });
      Sd(6, `Music: ${sfx.levelPct('music')}%`, 'vmusic', () => { sfx.cycleLevel('music'); sfx.click(); });
      Sd(7, `Effects: ${sfx.levelPct('fx')}%`, 'vfx', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); });
      rr(x, 820, 100, 740, 860, 14, '#1c1610');
      let y = 150;
      if (!M.answers) {
        T(x, 'Progress', 850, y, 30, GOLD, 700, 'left', UI); y += 50;
        [['Silver', `${silver(S.silver)} / ${silver(GOAL)}`], ['Trade profit', silver(G.tradeProfit)], ['Crates sold', String(G.crates)], ['Monsters defeated', String(G.kills)], ['Hero level', String(S.lv)], ['Falls', String(G.falls)]].forEach(([k, v]) => { T(x, k, 850, y, 26, DIM, 600, 'left', UI); fitT(x, v, 1530, y, 330, 26, '#fff', 700, 'right', UI); y += 44; });
        return;
      }
      T(x, 'Best routes right now', 850, y, 30, GOLD, 700, 'left', UI); y += 46;
      for (const r of host.routes().slice(0, 6)) { fitT(x, `${r.good}: ${r.from} → ${r.to}`, 850, y, 470, 23, INK, 600, 'left', UI); fitT(x, `+${silver(r.profit)}`, 1530, y, 180, 24, GREEN, 800, 'right', UI); y += 40; }
      y += 16;
      wrap(x, 'Profit per crate = selling price − buying price − 5% tax. Five crates on the best long route earn about 3,000–4,500 silver a trip. Bandit Camp\'s chief pays a 2,500 bounty.', 850, y, 690, 22, 30, DIM, 500, UI);
    },
    onClose() { M.confirm = null; },
  };
  return { intro, trade, vendor, inn, win, lose, menu };
}
void MONO;
