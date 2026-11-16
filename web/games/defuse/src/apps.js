// Defuse pop-up screens: intro (difficulty), win, lose and the facilitator menu with this bomb's answers.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import { glyph } from './glyphs.js';
import * as B from './bomb.js';
import { drawLogo } from './logo.js';

const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function titleBar(x, w, text, bg, fg, sub = '') {
  x.fillStyle = bg; x.fillRect(0, 0, w, 72);
  const sz = fitT(x, text, 32, 37, 900, 32, fg, 700, 'left', UI); x.font = `700 ${sz}px ${UI}`;
  const tw = x.measureText(text).width;
  if (sub) fitT(x, sub, 32 + tw + 24, 38, w - 160 - (32 + tw + 24), 24, fg + 'a0', 400, 'left', UI);
}
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 10, h ? (st.hover || '#3f4b58') : (st.bg || '#2d3640'), st.border || null, st.lw || 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, st.size || 28, h ? (st.hoverFg || st.fg || '#fff') : (st.fg || '#fff'), st.weight || 700, 'center', UI);
  return h;
}

export function createApps(G, bomb, sfx, host) {
  const hazard = (x, w, y, hh) => { for (let i = -80; i < w + 80; i += 80) { x.fillStyle = (i / 80) % 2 ? '#f2c230' : '#151515'; x.beginPath(); x.moveTo(i, y); x.lineTo(i + 80, y); x.lineTo(i + 40, y + hh); x.lineTo(i - 40, y + hh); x.fill(); } };
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#0e1012'; x.fillRect(0, 0, w, h);
      drawLogo(x, 40, 36, 165);
      hazard(x, w, 0, 26); hazard(x, w, h - 26, 26);
      T(x, 'DEFUSE', w / 2, 120, 130, '#ff3a2a', 900, 'center', UI);
      wrap(x, 'The whole room is the bomb. One person holds the Surface and works the modules. Everyone else holds the printed manual cards, and nobody has all of them. Talk, listen and check before anyone cuts anything.', w / 2, 230, 1340, 30, 42, '#e8ecef', 400, UI, 'center');
      T(x, 'Choose a difficulty', w / 2, 380, 30, '#f2c230', 700, 'center', UI);
      Object.entries(B.DIFFICULTY).forEach(([k, d], i) => {
        const X = 160 + i * 440, on = bomb.level === k;
        const hv = ui.region(X, 410, 400, 230, 'lv' + k, () => host.setLevel(k));
        rr(x, X, 410, 400, 230, 16, on ? '#3a2a10' : hv ? '#22272c' : '#181b1e', on ? '#f2c230' : '#3a4048', on ? 6 : 2);
        fitT(x, d.name, X + 200, 460, 360, 46, on ? '#f2c230' : '#ffffff', 800, 'center', UI);
        fitT(x, `${d.modules.length} modules · ${d.minutes} minutes`, X + 200, 515, 360, 26, '#c8ced4', 500, 'center', UI);
        wrap(x, d.modules.map((m) => B.MODULE_NAMES[m]).join(', '), X + 200, 560, 360, 22, 28, '#8a9098', 400, UI, 'center');
      });
      button(x, ui, w / 2 - 230, 690, 460, 120, 'ARM THE DEVICE', 'start', () => { sfx.unlock(); host.start(); }, { bg: '#b81e1e', hover: '#e02a2a', size: 44, r: 16 });
      wrap(x, 'Three strikes and it explodes. Every strike makes the timer run faster.  ·  Facilitator menu: the small box under the timer.', w / 2, 870, 1300, 24, 32, '#8a9098', 400, UI, 'center');
    },
  };
  const result = (won) => ({
    draw(x, ui, w, h) {
      x.fillStyle = won ? '#06140a' : '#140606'; x.fillRect(0, 0, w, h);
      hazard(x, w, 0, 20);
      T(x, won ? 'DEVICE DISARMED' : 'BOOM', w / 2, 130, won ? 100 : 150, won ? '#3aff6a' : '#ff4a2a', 900, 'center', UI);
      fitT(x, won ? `With ${fmt(G.left)} left on the clock.` : G.strikes >= 3 ? 'Three strikes. The device detonated.' : 'The timer ran out.', w / 2, 240, 1400, 36, '#e8ecef', 500, 'center', UI);
      const solved = bomb.modules.filter((m) => host.mods[m].solved).length;
      [['Modules disarmed', `${solved} / ${bomb.modules.length}`], ['Strikes', String(G.strikes)], ['Time taken', fmt(G.elapsed)], ['Difficulty', B.DIFFICULTY[bomb.level].name]].forEach(([k, v], i) => {
        const cx = 230 + i * 380; rr(x, cx - 170, 300, 340, 140, 14, 'rgba(255,255,255,0.06)');
        fitT(x, k, cx, 340, 300, 26, '#a8b0b8', 500, 'center', UI); T(x, v, cx, 400, 44, '#ffffff', 800, 'center', UI);
      });
      T(x, 'What makes a good bomb squad', 120, 510, 32, '#f2c230', 700, 'left', UI);
      let y = 560;
      ['Describe exactly what you see, not what you think it means ("the third wire is blue").', 'Read the rule back before anyone acts on it.', 'One voice at a time: agree who is talking to the defuser.']
        .forEach((t) => { y += wrap(x, '•  ' + t, 120, y, 1360, 28, 36, '#e8ecef', 400, UI) * 36 + 10; });
      button(x, ui, w / 2 - 200, h - 130, 400, 96, 'New bomb', 'again', () => host.restart(), { bg: won ? '#1e7a3a' : '#8a2b2b', hover: won ? '#27a04c' : '#a83333', size: 34 });
    },
  });
  const win = result(true), lose = result(false);

  const S = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#101418'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Facilitator menu', '#1f2328', '#ffc040', `device #${bomb.seed}`);
      T(x, `Time left ${fmt(G.left)}${host.isPaused() ? '  (PAUSED)' : ''}  ·  strikes ${G.strikes}`, 60, 120, 32, '#ffffff', 700, 'left', UI);
      const Bt = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 104, 350, 88, label, id, fn, { size: 26, ...st });
      Bt(0, host.isPaused() ? 'Resume timer' : 'Pause timer', 'pause', () => host.togglePause());
      Bt(1, 'Add 1 minute', 'add', () => { G.left += 60; sfx.click(); });
      Bt(2, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      Bt(3, S.confirm === 'restart' ? 'Click again for a new bomb' : 'New bomb', 'restart', () => { if (S.confirm === 'restart') host.restart(); else S.confirm = 'restart'; }, S.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      Bt(4, S.answers ? 'Hide answers' : S.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (S.answers) S.answers = false; else if (S.confirm === 'ans') { S.answers = true; S.confirm = null; } else S.confirm = 'ans'; });
      const a = sfx.info();
      T(x, 'Sound', 60, 488, 30, '#ffc040', 700, 'left', UI);
      fitT(x, a.started ? `${a.layout} · browser reports ${a.channels} channels · turned ${a.turn > 0 ? '+' : ''}${a.turn}°` : 'Sound starts after the first click', 170, 489, 600, 22, '#9fb0bf', 400, 'left', UI);
      const Sd = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 520 + Math.floor(i / 2) * 96, 350, 84, label, id, fn, { size: 24, ...st });
      Sd(0, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); });
      Sd(1, host.audioStatus() || 'Speaker test', 'spktest', () => host.speakerTest(), host.audioStatus() ? { bg: '#1e5a8a', hover: '#1e5a8a' } : {});
      Sd(2, '◀  Turn sound 15°', 'turnL', () => { sfx.turn(-15); host.directionPing(); });
      Sd(3, 'Turn sound 15°  ▶', 'turnR', () => { sfx.turn(15); host.directionPing(); });
      Sd(4, 'Direction test', 'dirtest', () => host.directionTest());
      Sd(5, `Music: ${sfx.levelPct('music')}%`, 'vmusic', () => { sfx.cycleLevel('music'); sfx.click(); });
      Sd(6, `Room sounds: ${sfx.levelPct('amb')}%`, 'vamb', () => { sfx.cycleLevel('amb'); sfx.click(); });
      Sd(7, `Effects and voices: ${sfx.levelPct('fx')}%`, 'vfx', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); });
      rr(x, 820, 100, 740, 860, 14, '#161b21');
      if (!S.answers) {
        let y = 150;
        T(x, 'This bomb', 850, y, 30, '#ffc040', 700, 'left', UI); y += 56;
        const info = bomb.info;
        [['Serial', info.serial], ['Batteries', `${B.batteries(info)} (${info.batteries[0]} + ${info.batteries[1]})`], ['Indicators', info.indicators.map((i) => `${i.label} ${i.lit ? 'lit' : 'unlit'}`).join(', ')]].forEach(([k, v]) => { T(x, k, 850, y, 26, '#9fb0bf', 600, 'left', UI); fitT(x, v, 1030, y, 500, 26, '#ffffff', 600, 'left', MONO); y += 46; });
        y += 20; T(x, 'Modules', 850, y, 30, '#ffc040', 700, 'left', UI); y += 50;
        bomb.modules.forEach((m) => { const s = host.mods[m].solved; T(x, `${B.MODULE_NAMES[m]}: ${s ? 'disarmed' : 'armed'}`, 850, y, 26, s ? '#8fd6a2' : '#ff9a9a', 500, 'left', UI); y += 42; });
        return;
      }
      const ans = B.answers(bomb);
      let y = 140;
      for (const m of bomb.modules) {
        T(x, B.MODULE_NAMES[m], 850, y, 26, '#ffc040', 700, 'left', UI); y += 34;
        if (m === 'keypad') {
          bomb.keypad.order.forEach((g, i) => { const gx = 880 + i * 110; rr(x, gx - 40, y - 4, 80, 80, 8, '#e8e6de'); glyph(x, g, gx, y + 36, 60, '#111'); T(x, String(i + 1), gx, y + 96, 20, '#9fb0bf', 600, 'center', UI); });
          y += 124;
        } else y += wrap(x, ans[m], 850, y, 690, 22, 28, '#e8ecf0', 400, UI) * 28 + 14;
      }
    },
    onClose() { S.confirm = null; },
  };
  return { intro, win, lose, menu };
}
