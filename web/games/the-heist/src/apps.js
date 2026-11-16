// The Heist pop-up screens: intro (roles, controller check, mode), win, lose and the facilitator menu.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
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
// a little drawing of a controller with live inputs
function padDiagram(x, cx, cy, pad) {
  x.save(); x.translate(cx, cy);
  x.fillStyle = '#2a3038'; x.beginPath(); x.ellipse(-110, 20, 90, 70, -0.3, 0, 7); x.ellipse(110, 20, 90, 70, 0.3, 0, 7); x.fill(); x.fillRect(-120, -50, 240, 100);
  const stick = (sx, sy, ax, ay) => { x.fillStyle = '#14181c'; x.beginPath(); x.arc(sx, sy, 30, 0, 7); x.fill(); x.fillStyle = Math.hypot(ax, ay) > 0.2 ? '#3aff8a' : '#6a7480'; x.beginPath(); x.arc(sx + ax * 18, sy + ay * 18, 16, 0, 7); x.fill(); };
  const ax = pad ? pad.axes : [0, 0, 0, 0], b = pad ? pad.buttons : [];
  stick(-120, -10, ax[0] || 0, ax[1] || 0); stick(60, 40, ax[2] || 0, ax[3] || 0);
  [['Y', 120, -40, '#e8c030', 3], ['B', 150, -10, '#e04030', 1], ['A', 120, 20, '#40c040', 0], ['X', 90, -10, '#3070e0', 2]].forEach(([l, bx, by, c, i]) => {
    const on = b[i]; x.fillStyle = on ? c : '#14181c'; x.beginPath(); x.arc(bx, by, 15, 0, 7); x.fill(); T(x, l, bx, by + 1, 16, on ? '#000' : c, 800, 'center', UI);
  });
  x.restore();
}

export function createApps(G, S, sfx, host) {
  const intro = {
    noClose: true, live: true,
    draw(x, ui, w, h) {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a0e14'); g.addColorStop(1, '#05070a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      drawLogo(x, 40, 26, 180);
      T(x, 'THE HEIST', w / 2, 92, 104, '#ffc040', 900, 'center', UI);
      fitT(x, 'The Kessler Sapphire. One night. Two of you. Talk to each other.', w / 2, 168, 1400, 32, '#c8d4de', 500, 'center', UI);
      const col = (X, title, kit, lines, colr) => {
        rr(x, X, 210, 520, 400, 18, '#121a22', colr, 3);
        fitT(x, title, X + 30, 252, 260, 40, colr, 800, 'left', UI);
        fitT(x, kit, X + 490, 254, 190, 21, '#8fa4b6', 600, 'right', UI);
        let y = 310; for (const l of lines) y += wrap(x, '•  ' + l, X + 30, y, 460, 23, 31, '#e8eef4', 500, UI) * 31 + 9;
      };
      col(50, 'THE THIEF', 'controller · faces the front', ['Left stick moves. Right stick turns.', 'A uses or reads things. B crouches.', 'Y switches the torch on.', 'Find the codes and read them out.', 'Tell the hacker when you need lasers off.'], '#3aff8a');
      col(590, 'THE HACKER', 'Surface · faces the back', ['Watch the map and the four cameras.', 'Type in the codes the thief finds.', 'Loop a camera to blind it for 15 seconds.', 'Switch the lasers off when the thief says.', 'Ring a phone to pull a guard away.'], '#50dcff');
      // controller status
      const pad = host.pad();
      rr(x, 1130, 210, 420, 400, 18, '#121a22', pad ? '#3aff8a' : '#ff9a40', 3);
      fitT(x, pad ? 'Controller ready' : 'No controller yet', 1340, 252, 380, 30, pad ? '#3aff8a' : '#ff9a40', 800, 'center', UI);
      x.save(); x.translate(1340, 370); x.scale(0.82, 0.82); padDiagram(x, 0, 0, pad); x.restore();
      if (pad) fitT(x, pad.id, 1340, 488, 380, 18, '#8fa4b6', 500, 'center', MONO);
      wrap(x, pad ? 'Move the sticks and press buttons to test.' : 'Press any button on the controller. Still nothing? See the setup notes.', 1340, pad ? 535 : 510, 370, 21, 28, '#c8d4de', 500, UI, 'center');
      // mode
      T(x, 'How are you playing?', w / 2, 660, 30, '#ffc040', 700, 'center', UI);
      [['duo', 'Two players', 'controller + Surface'], ['solo', 'One player', 'click the map to move the thief']].forEach(([k, a, b], i) => {
        const X = 330 + i * 480, on = (k === 'solo') === S.solo;
        const hv = ui.region(X, 690, 450, 110, 'mode' + k, () => host.setSolo(k === 'solo'));
        rr(x, X, 690, 450, 110, 14, on ? '#3a2a10' : hv ? '#22272c' : '#181b1e', on ? '#ffc040' : '#3a4048', on ? 5 : 2);
        fitT(x, a, X + 225, 728, 400, 36, on ? '#ffc040' : '#fff', 800, 'center', UI);
        fitT(x, b, X + 225, 772, 400, 22, '#9fb0bf', 500, 'center', UI);
      });
      button(x, ui, w / 2 - 220, 830, 440, 120, 'START THE HEIST', 'start', () => { sfx.unlock(); host.start(); }, { bg: '#b8861e', hover: '#e0a42a', size: 42, r: 16, fg: '#140c00' });
      fitT(x, 'You have 12 minutes before the dawn shift. Facilitator menu: the small button on the map console.', w / 2, 975, 1400, 21, '#6f8294', 500, 'center', UI);
    },
  };
  const result = (won) => ({
    draw(x, ui, w, h) {
      x.fillStyle = won ? '#06140a' : '#140606'; x.fillRect(0, 0, w, h);
      T(x, won ? 'CLEAN GETAWAY' : G.reason === 'dawn' ? 'OUT OF TIME' : 'CAUGHT', w / 2, 120, 100, won ? '#3aff8a' : '#ff4a2a', 900, 'center', UI);
      fitT(x, won ? 'The Kessler Sapphire is yours. Nobody saw a thing… almost.' : G.reason === 'dawn' ? 'The dawn shift arrived and the crew had to walk away.' : 'Security caught the thief during the alarm.', w / 2, 220, 1400, 34, '#e8ecef', 500, 'center', UI);
      [['Time taken', fmt(G.elapsed)], ['Times spotted', String(G.caught)], ['Alarm raised', G.alarmed ? 'Yes' : 'No'], ['Wrong codes', String(G.wrong)]].forEach(([k, v], i) => {
        const cx = 230 + i * 380; rr(x, cx - 170, 280, 340, 140, 14, 'rgba(255,255,255,0.06)');
        fitT(x, k, cx, 320, 300, 26, '#a8b0b8', 500, 'center', UI); T(x, v, cx, 380, 44, '#ffffff', 800, 'center', UI);
      });
      T(x, 'What makes a good crew', 120, 490, 32, '#ffc040', 700, 'left', UI);
      let y = 540;
      ['Say exactly what you see: "the camera is swinging left, now it\'s pointing at the door".', 'Agree a word for "go" before the risky bits, like the lasers.', 'The person with the information talks; the other one listens and reads it back.']
        .forEach((t) => { y += wrap(x, '•  ' + t, 120, y, 1360, 28, 36, '#e8ecef', 400, UI) * 36 + 10; });
      button(x, ui, w / 2 - 200, h - 140, 400, 100, 'Play again', 'again', () => host.restart(), { bg: won ? '#1e7a3a' : '#8a2b2b', hover: won ? '#27a04c' : '#a83333', size: 34 });
    },
  });
  const win = result(true), lose = result(false);

  const M = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#101418'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Facilitator menu', '#1f2328', '#ffc040', `heist #${S.seed}`);
      T(x, `Time left ${fmt(S.left)}${host.isPaused() ? '  (PAUSED)' : ''}  ·  spotted ${G.caught}`, 60, 120, 32, '#ffffff', 700, 'left', UI);
      const Bt = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 100, 350, 84, label, id, fn, { size: 25, ...st });
      Bt(0, host.isPaused() ? 'Resume' : 'Pause', 'pause', () => host.togglePause());
      Bt(1, 'Add 2 minutes', 'add', () => { S.left += 120; sfx.click(); });
      Bt(2, S.solo ? 'Mode: one player' : 'Mode: two players', 'solo', () => host.setSolo(!S.solo));
      Bt(3, 'Move thief to next safe spot', 'skip', () => host.skip());
      Bt(4, M.confirm === 'restart' ? 'Click again to restart' : 'Restart (new codes)', 'restart', () => { if (M.confirm === 'restart') host.restart(); else M.confirm = 'restart'; }, M.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      Bt(5, M.answers ? 'Hide the codes' : M.confirm === 'ans' ? 'Click again to show' : 'Show the codes', 'ans', () => { if (M.answers) M.answers = false; else if (M.confirm === 'ans') { M.answers = true; M.confirm = null; } else M.confirm = 'ans'; });
      const a = sfx.info();
      T(x, 'Sound', 60, 488, 30, '#ffc040', 700, 'left', UI);
      fitT(x, a.started ? `${a.layout} · browser reports ${a.channels} channels · turned ${a.turn > 0 ? '+' : ''}${a.turn}°` : 'Sound starts after the first click', 170, 489, 600, 22, '#9fb0bf', 400, 'left', UI);
      const Sd = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 520 + Math.floor(i / 2) * 96, 350, 84, label, id, fn, { size: 24, ...st });
      Sd(0, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      Sd(1, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); });
      Sd(2, host.audioStatus() || 'Speaker test', 'spktest', () => host.speakerTest(), host.audioStatus() ? { bg: '#1e5a8a', hover: '#1e5a8a' } : {});
      Sd(3, 'Direction test', 'dirtest', () => host.directionTest());
      Sd(4, '◀  Turn sound 15°', 'turnL', () => { sfx.turn(-15); host.directionPing(); });
      Sd(5, 'Turn sound 15°  ▶', 'turnR', () => { sfx.turn(15); host.directionPing(); });
      Sd(6, `Music: ${sfx.levelPct('music')}%`, 'vmusic', () => { sfx.cycleLevel('music'); sfx.click(); });
      Sd(7, `Effects and voices: ${sfx.levelPct('fx')}%`, 'vfx', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); });
      rr(x, 820, 100, 740, 860, 14, '#161b21');
      let y = 150;
      T(x, 'Controller', 850, y, 30, '#ffc040', 700, 'left', UI); y += 46;
      const pad = host.pad();
      fitT(x, pad ? pad.id : 'None found. Press a button on it, with this window focused.', 850, y, 680, 22, pad ? '#9fffc0' : '#ffb0a8', 500, 'left', UI); y += 30;
      padDiagram(x, 1190, y + 110, pad); y += 230;
      if (!M.answers) {
        T(x, 'Progress', 850, y, 30, '#ffc040', 700, 'left', UI); y += 48;
        [['Gallery door', S.doors.d1 ? 'open' : 'locked'], ['Vault door', S.doors.d2 ? 'open' : 'locked'], ['Case sensor', S.sensorOn ? 'armed' : 'off'], ['Sapphire', S.jewelTaken ? 'taken' : 'in the vault']].forEach(([k, v]) => { T(x, k, 850, y, 26, '#9fb0bf', 600, 'left', UI); T(x, v, 1100, y, 26, '#fff', 600, 'left', UI); y += 42; });
        return;
      }
      T(x, 'The codes', 850, y, 30, '#ffc040', 700, 'left', UI); y += 50;
      [['Gallery door', S.codes.d1, 'staff noticeboard in the lobby'], ['Vault door', S.codes.d2, 'year on the tall sculpture\'s plaque (the desk note says so)'], ['Case sensor PIN', S.codes.pin, 'note on the gallery desk']].forEach(([k, v, where]) => {
        T(x, k, 850, y, 26, '#9fb0bf', 600, 'left', UI); T(x, v, 1130, y, 34, '#fff', 800, 'left', MONO); y += 34;
        y += wrap(x, where, 850, y, 690, 21, 26, '#8fa4b6', 400, UI) * 26 + 18;
      });
    },
    onClose() { M.confirm = null; },
  };
  return { intro, win, lose, menu };
}
