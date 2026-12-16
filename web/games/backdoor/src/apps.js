// BACKDOOR pop-up screens on the wall: the lobby (QR code, crew, controller), win, lose and the facilitator menu.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import { drawLogo } from './logo.js';
import { portName } from './tower.js';

const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const NEON = { cyan: '#29d8ff', pink: '#ff3fa4', amber: '#ffb02e', green: '#3dff9a', red: '#ff3b4f' };
function titleBar(x, w, text, bg, fg, sub = '') {
  x.fillStyle = bg; x.fillRect(0, 0, w, 72);
  const sz = fitT(x, text, 32, 37, 900, 32, fg, 700, 'left', UI); x.font = `700 ${sz}px ${UI}`;
  const tw = x.measureText(text).width;
  if (sub) fitT(x, sub, 32 + tw + 24, 38, w - 160 - (32 + tw + 24), 24, fg + 'a0', 400, 'left', UI);
}
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const dis = st.disabled, h = !dis && ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 10, dis ? '#14181e' : h ? (st.hover || '#3f4b58') : (st.bg || '#2d3640'), dis ? '#262c34' : (st.border || null), st.lw || 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, st.size || 28, dis ? '#4c5664' : h ? (st.hoverFg || st.fg || '#fff') : (st.fg || '#fff'), st.weight || 700, 'center', UI);
  return h;
}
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
export const PRACTISED = [
  ['Circuits', 'Routing power from an input to an output, one connection at a time.'],
  ['Passwords', 'A pet\'s name, a year and a favourite symbol are guessable. Use long passphrases and a manager.'],
  ['Ports', 'Services listen on numbered ports: SSH 22, DNS 53, HTTP 80, HTTPS 443, RDP 3389.'],
  ['Binary', 'Place values double from the right: 1, 2, 4, 8, 16, 32, 64, 128.'],
  ['Teamwork', 'Say exactly what you see, read numbers back, agree a word for "go".'],
];

export function createApps(G, S, TW, sfx, host) {
  const intro = {
    noClose: true, live: true,
    draw(x, ui, w, h) {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#120a24'); g.addColorStop(1, '#05070c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.save(); x.globalAlpha = 0.12; x.strokeStyle = NEON.cyan; for (let i = 0; i < 30; i++) { x.beginPath(); x.moveTo(0, i * 36); x.lineTo(w, i * 36 + 120); x.stroke(); } x.restore();
      drawLogo(x, 40, 26, 180);
      x.save(); x.shadowColor = NEON.pink; x.shadowBlur = 30; T(x, 'BACKDOOR', w / 2, 92, 110, '#ffffff', 900, 'center', UI); x.restore();
      fitT(x, 'Halcyon Tower, floor 40. Steal HALO, the AI core in the vault. One of you inside, one on the phone.', w / 2, 168, 1380, 30, '#d8c8f0', 500, 'center', UI);
      const N = host.net, crew = host.crew();
      // phones: QR code
      rr(x, 50, 210, 470, 560, 20, '#0e1420', NEON.pink, 3);
      fitT(x, 'JOIN ON YOUR PHONE', 285, 250, 420, 30, NEON.pink, 800, 'center', UI);
      const img = host.qrImg();
      if (N.online && img) {
        rr(x, 105, 280, 360, 360, 14, '#ffffff');
        x.imageSmoothingEnabled = false; x.drawImage(img, 115, 290, 340, 340); x.imageSmoothingEnabled = true;
        fitT(x, `Room ${N.room}`, 285, 682, 420, 40, '#ffffff', 800, 'center', MONO);
        fitT(x, 'Scan, then pick HACKER, THIEF or LOOKOUT', 285, 730, 420, 22, '#a8b4c8', 500, 'center', UI);
      } else {
        const msg = N.status === 'off' ? (N.error || 'Phones need the Igloo Games website.') : N.status === 'old' ? N.error : 'Connecting to the phone server…';
        wrap(x, msg, 285, 380, 400, 28, 36, '#ffffff', 600, UI, 'center');
        wrap(x, 'No phones? The hacker can play on the Surface instead: choose "Hacker on the Surface" below.', 285, 520, 400, 22, 30, '#a8b4c8', 500, UI, 'center');
      }
      // crew
      rr(x, 560, 210, 520, 560, 20, '#0e1420', NEON.cyan, 3);
      fitT(x, 'YOUR CREW', 820, 250, 460, 30, NEON.cyan, 800, 'center', UI);
      const row = (y, label, col, names, empty) => {
        rr(x, 590, y, 460, 120, 14, '#121a26');
        fitT(x, label, 620, y + 36, 220, 28, col, 800, 'left', UI);
        fitT(x, names.length ? names.join(', ') : empty, 620, y + 84, 410, 26, names.length ? '#ffffff' : '#6f7c90', names.length ? 700 : 500, 'left', UI);
      };
      row(290, 'HACKER', NEON.pink, host.local ? ['The Surface'] : crew.hacker, 'Scan the code and pick HACKER');
      row(430, 'THIEF', NEON.cyan, crew.thief.length ? crew.thief : host.pad() ? ['Controller'] : [], 'A phone, or the controller');
      row(570, 'LOOKOUTS', NEON.amber, crew.lookout, 'Everyone else can watch the map');
      fitT(x, 'The thief sees through the walls of the Igloo. The hacker sees the map.', 820, 730, 460, 20, '#a8b4c8', 500, 'center', UI);
      // controller
      const pad = host.pad();
      rr(x, 1120, 210, 430, 560, 20, '#0e1420', pad ? NEON.green : NEON.amber, 3);
      fitT(x, pad ? 'Controller ready' : 'Controller (optional)', 1335, 250, 380, 30, pad ? NEON.green : NEON.amber, 800, 'center', UI);
      x.save(); x.translate(1335, 390); x.scale(0.85, 0.85); padDiagram(x, 0, 0, pad); x.restore();
      let y = 520;
      for (const l of ['Left stick moves, right stick turns', 'A: use or read   B: crouch   Y: torch', pad ? 'Move a stick to test it' : 'Press a button on it to connect']) { fitT(x, l, 1335, y, 390, 22, '#c8d4de', 500, 'center', UI); y += 44; }
      // mode and start
      const loc = host.local;
      const hv = ui.region(330, 800, 440, 96, 'local', () => host.setLocal(!loc));
      rr(x, 330, 800, 440, 96, 14, loc ? '#2a1030' : hv ? '#22272c' : '#16191e', loc ? NEON.pink : '#3a4048', loc ? 4 : 2);
      fitT(x, loc ? 'Hacker on the Surface: ON' : 'Hacker on the Surface', 550, 834, 400, 30, loc ? '#fff' : '#c8d4de', 800, 'center', UI);
      fitT(x, 'for playing without phones', 550, 872, 400, 20, '#9fb0bf', 500, 'center', UI);
      const ready = host.canStart();
      button(x, ui, 810, 800, 460, 96, ready ? 'START THE HEIST' : 'WAITING FOR A HACKER', 'start', () => { sfx.unlock(); host.start(); },
        { disabled: !ready, bg: '#b01c6a', hover: '#e0288a', size: 36, r: 16, border: NEON.pink });
      fitT(x, `${Math.round(host.total / 60)} minutes until the dawn shift. Facilitator menu: the small OPS button behind you.`, w / 2, 950, 1400, 21, '#7f8ea4', 500, 'center', UI);
    },
  };
  const result = (won) => ({
    noClose: true,
    draw(x, ui, w, h) {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, won ? '#06241a' : '#24060e'); g.addColorStop(1, '#05070c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.save(); x.shadowColor = won ? NEON.green : NEON.red; x.shadowBlur = 30;
      T(x, won ? 'CLEAN GETAWAY' : G.reason === 'dawn' ? 'OUT OF TIME' : 'CAUGHT', w / 2, 110, 96, won ? NEON.green : NEON.red, 900, 'center', UI); x.restore();
      fitT(x, won ? 'HALO is out of the building. The crew vanished into the city.' : G.reason === 'dawn' ? 'The morning shift arrived. The crew had to walk away.' : 'Security caught the thief during the lockdown.', w / 2, 196, 1400, 32, '#e8ecef', 500, 'center', UI);
      [['Time taken', fmt(G.elapsed)], ['Times spotted', String(G.caught)], ['Wrong hacks', String(G.wrong)], ['Alarm', G.alarmed ? 'Raised' : 'Never']].forEach(([k, v], i) => {
        const cx = 230 + i * 380; rr(x, cx - 170, 250, 340, 130, 14, 'rgba(255,255,255,0.06)');
        fitT(x, k, cx, 288, 300, 24, '#a8b0b8', 500, 'center', UI); T(x, v, cx, 344, 44, '#ffffff', 800, 'center', UI);
      });
      T(x, 'What you practised', 120, 440, 34, NEON.pink, 800, 'left', UI);
      let y = 492;
      PRACTISED.forEach(([k, v]) => { fitT(x, k, 120, y, 200, 26, NEON.cyan, 800, 'left', UI); y += wrap(x, v, 330, y, 1150, 25, 32, '#e8ecef', 400, UI) * 32 + 14; });
      button(x, ui, w / 2 - 200, h - 132, 400, 96, 'Play again', 'again', () => host.restart(), { bg: won ? '#1e7a3a' : '#8a2b2b', hover: won ? '#27a04c' : '#a83333', size: 34 });
    },
  });
  const win = result(true), lose = result(false);

  const M = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#101418'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Facilitator menu', '#1f2328', NEON.pink, `heist #${TW.seed}`);
      T(x, `Time left ${fmt(S.left)}${host.isPaused() ? '  (PAUSED)' : ''}  ·  spotted ${G.caught}`, 60, 120, 32, '#ffffff', 700, 'left', UI);
      const Bt = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 100, 350, 84, label, id, fn, { size: 25, ...st });
      Bt(0, host.isPaused() ? 'Resume' : 'Pause', 'pause', () => host.togglePause());
      Bt(1, 'Add 2 minutes', 'add', () => { S.left += 120; sfx.click(); });
      Bt(2, host.local ? 'Surface hacker: ON' : 'Surface hacker: OFF', 'local', () => host.setLocal(!host.local));
      Bt(3, 'Open the next door', 'skip', () => host.skip());
      Bt(4, M.confirm === 'restart' ? 'Click again to restart' : 'Restart (new codes)', 'restart', () => { if (M.confirm === 'restart') host.restart(); else M.confirm = 'restart'; }, M.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      Bt(5, M.answers ? 'Hide the answers' : M.confirm === 'ans' ? 'Click again to show' : 'Show the answers', 'ans', () => { if (M.answers) M.answers = false; else if (M.confirm === 'ans') { M.answers = true; M.confirm = null; } else M.confirm = 'ans'; });
      const a = sfx.info();
      T(x, 'Sound', 60, 488, 30, NEON.pink, 700, 'left', UI);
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
      const N = host.net;
      T(x, 'Phones', 850, y, 30, NEON.pink, 700, 'left', UI); y += 44;
      fitT(x, N.online ? `Room ${N.room} · ${N.roster.filter((p) => p.connected).length} connected` : N.error || N.status, 850, y, 680, 22, N.online ? '#9fffc0' : '#ffb0a8', 500, 'left', UI); y += 50;
      if (!M.answers) {
        T(x, 'Progress', 850, y, 30, NEON.pink, 700, 'left', UI); y += 48;
        [['Security gate (rewire)', S.doors.d1], ['Exec suite (password)', S.doors.d2], ['Server room (port knock)', S.doors.d3], ['Vault (binary)', S.doors.d4], ['HALO taken', S.core]].forEach(([k, v]) => { T(x, k, 850, y, 26, '#9fb0bf', 600, 'left', UI); T(x, v ? 'done' : '–', 1400, y, 26, v ? NEON.green : '#fff', 700, 'left', UI); y += 42; });
        y += 20; padDiagram(x, 1190, y + 90, host.pad());
        return;
      }
      T(x, 'The answers', 850, y, 30, NEON.pink, 700, 'left', UI); y += 52;
      const ans = [
        ['Exec suite password', TW.password, `photo on the PA's desk (${TW.dog}), plaque by the window (${TW.year}), sticky note on the printer (${TW.sym})`],
        ['Server room knock', TW.knock.join(' → '), TW.knock.map((n) => `${portName(n)} ${n}`).join(', ') + ': whiteboard in the exec suite'],
        ['Vault value', `${TW.vault} = ${TW.vault.toString(2).padStart(8, '0')}`, 'panel on the wall at the end of the server room'],
        ['Security gate', 'Rewire puzzle', 'no answer: turn the tiles until power reaches OUT'],
      ];
      for (const [k, v, where] of ans) {
        T(x, k, 850, y, 24, '#9fb0bf', 600, 'left', UI); y += 34;
        fitT(x, v, 850, y, 680, 32, '#fff', 800, 'left', MONO); y += 32;
        y += wrap(x, where, 850, y, 690, 19, 24, '#8fa4b6', 400, UI) * 24 + 16;
      }
    },
    onClose() { M.confirm = null; },
  };
  return { intro, win, lose, menu };
}
