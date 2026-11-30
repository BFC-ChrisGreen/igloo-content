// AFTER HOURS pop-up screens: intro, escaped, alarm, and the facilitator menu.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import { drawLogo } from './logo.js';
import * as D from './data.js';

const AMBER = '#eebb34', WHITE = '#e8eaec', DIM = '#8a929c';
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 12, h ? (st.hover || '#4a5662') : (st.bg || '#2a323a'), st.border || '#6a7480', 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, st.size || 28, st.fg || WHITE, 800, 'center', UI);
  return h;
}
const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function createApps(ST, sfx, host) {
  const bg = (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1e2a40'); g.addColorStop(1, '#0c1220'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a5a8a'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10); };
  const bullets = (x, list, X, y, W, size = 27) => { const lh = Math.round(size * 1.32); for (const t of list) y += wrap(x, '•  ' + t, X, y, W, size, lh, '#d8dee4', 500, UI) * lh + 10; return y; };
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      bg(x, w, h); drawLogo(x, 40, 30, 190);
      T(x, 'AFTER HOURS', w / 2, 120, 120, '#f2cc2a', 900, 'center', UI);
      fitT(x, 'A GCSE MATHS ESCAPE ROOM', w / 2, 196, 700, 34, '#c8d8f0', 800, 'center', UI);
      wrap(x, "You stayed behind after school to revise and lost track of time. The caretaker has locked up and gone home. In 30 minutes the alarm sets, and every door locks for the night.", w / 2, 256, 1260, 30, 40, WHITE, 500, UI, 'center');
      T(x, 'How to escape', 200, 430, 32, AMBER, 700, 'left', UI);
      y0(x, ['Six locks are hidden around you. Each one needs a maths answer.', 'Every lock you open gives you a coloured key digit.', 'Put all six digits into the exit door in rainbow order.'], 200, 470, 600);
      rr(x, 900, 420, 520, 300, 14, 'rgba(255,255,255,0.05)', '#3a5a8a', 2);
      bullets(x, ['The clues are on boards, notes and screens. Most answers need two of them.', 'Wrong answers cost 30 seconds.', 'Stuck? Ask the caretaker for a hint at the exit door.'], 930, 460, 470, 25);
      button(x, ui, w / 2 - 230, 800, 460, 120, 'START', 'start', () => { sfx.unlock(); host.start(); }, { bg: '#1e5a8a', hover: '#2a78b0', size: 48, r: 16 });
    },
  };
  function y0(x, list, X, y, W) { list.forEach((t, i) => { rr(x, X, y + i * 74, 46, 46, 8, '#3a7ae8'); fitT(x, String(i + 1), X + 23, y + i * 74 + 24, 40, 26, '#fff', 900, 'center', UI); wrap(x, t, X + 64, y + i * 74 + 2, W, 25, 31, WHITE, 600, UI); }); }
  const win = {
    draw(x, ui, w, h) {
      bg(x, w, h); drawLogo(x, 40, 30, 160);
      T(x, 'YOU ESCAPED!', w / 2, 130, 96, '#46ee84', 900, 'center', UI);
      fitT(x, `Out with ${mmss(ST.timeAtWin)} to spare · ${ST.mistakes} wrong answer${ST.mistakes === 1 ? '' : 's'} · ${ST.hintsUsed} hint${ST.hintsUsed === 1 ? '' : 's'}`, w / 2, 210, 1300, 32, WHITE, 600, 'center', UI);
      T(x, 'What you practised', 160, 290, 32, AMBER, 700, 'left', UI);
      D.PUZZLES.forEach((p, i) => { const Y = 336 + i * 64; const c = D.RAINBOW.find((r) => r[0] === p.colour)[1]; x.fillStyle = c; x.beginPath(); x.arc(184, Y + 16, 16, 0, 7); x.fill(); fitT(x, p.topic, 220, Y + 16, 700, 30, WHITE, 700, 'left', UI); fitT(x, p.place, 1440, Y + 16, 400, 24, DIM, 600, 'right', UI); });
      button(x, ui, w / 2 - 200, h - 150, 400, 100, 'Play again', 'again', () => host.restart(), { bg: '#1e5a2a', hover: '#27803a', size: 34 });
    },
  };
  const lose = {
    noClose: true,
    draw(x, ui, w, h) {
      bg(x, w, h);
      T(x, 'THE ALARM IS RINGING', w / 2, 140, 96, '#ff6a4a', 900, 'center', UI);
      wrap(x, `The caretaker came back to switch it off and let you out. You opened ${D.PUZZLES.filter((p) => ST.solved[p.id]).length} of the 6 locks.`, w / 2, 240, 1240, 32, 44, WHITE, 500, UI, 'center');
      T(x, 'Tips for next time', 160, 400, 32, AMBER, 700, 'left', UI);
      bullets(x, ['Split up: different people can work on different locks at the same time.', 'Write your working down. Most answers take two or three steps.', 'Use the hints at the exit door if you are stuck for more than a couple of minutes.'], 160, 450, 1280);
      button(x, ui, w / 2 - 220, h - 170, 440, 110, 'TRY AGAIN', 'retry', () => host.restart(), { bg: '#8a2a1a', hover: '#b03a24', size: 38 });
    },
  };
  const M = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#10161c'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#1c2630'; x.fillRect(0, 0, w, 72);
      fitT(x, 'Facilitator menu', 32, 37, 500, 32, AMBER, 700, 'left', UI);
      fitT(x, ST.started ? `${D.PUZZLES.filter((p) => ST.solved[p.id]).length} of 6 locks · ${mmss(ST.time)} left · ${ST.mistakes} wrong` : 'Not started', 60, 120, 720, 28, '#ffffff', 700, 'left', UI);
      const Bt = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 100, 350, 84, label, id, fn, { size: 24, ...st });
      Bt(0, 'Open the next lock', 'skip', () => host.skipStep());
      Bt(1, M.answers ? 'Hide answers' : M.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (M.answers) M.answers = false; else if (M.confirm === 'ans') { M.answers = true; M.confirm = null; } else M.confirm = 'ans'; });
      Bt(2, ST.paused ? 'Resume the clock' : 'Pause the clock', 'pause', () => host.togglePause());
      Bt(3, '+5 minutes', 'more', () => host.addTime(300));
      Bt(4, M.confirm === 'restart' ? 'Click again to restart' : 'Restart', 'restart', () => { if (M.confirm === 'restart') host.restart(); else M.confirm = 'restart'; }, M.confirm === 'restart' ? { bg: '#8a2b2b' } : {});
      const a = sfx.info();
      T(x, 'Sound', 60, 588, 30, AMBER, 700, 'left', UI);
      fitT(x, a.started ? `${a.layout} · ${a.channels} channels` : 'Sound starts after the first click', 170, 589, 600, 22, DIM, 400, 'left', UI);
      const Sd = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 620 + Math.floor(i / 2) * 96, 350, 84, label, id, fn, { size: 22, ...st });
      Sd(0, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      Sd(1, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); });
      Sd(2, host.audioStatus() || 'Speaker test', 'spktest', () => host.speakerTest());
      Sd(3, `Effects and voices: ${sfx.levelPct('fx')}%`, 'vfx', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); });
      rr(x, 820, 100, 740, 860, 14, '#18212a');
      let y = 150;
      if (!M.answers) {
        T(x, 'Running it', 850, y, 30, AMBER, 700, 'left', UI); y += 50;
        ['About 25 to 30 minutes, GCSE Foundation level (grades 1 to 4).', 'Locks can be done in any order, so groups can split up.', 'Exit door in front. Going round to the right: alarm panel, locker, canteen board, noticeboard (behind), stock cupboard, head\'s desk, whiteboard, laptop.', 'Wrong answers take 30 seconds off. Two hints per lock at the exit door.', 'Give out paper and pencils: working it out on paper is part of the challenge.']
          .forEach((t) => { y += wrap(x, '•  ' + t, 850, y, 680, 23, 31, '#d8dee4', 500, UI) * 31 + 10; });
        return;
      }
      T(x, 'Answers', 850, y, 30, AMBER, 700, 'left', UI); y += 50;
      D.PUZZLES.forEach((p) => { fitT(x, `${p.place} (${p.colour} ${p.digit})`, 850, y, 680, 20, DIM, 600, 'left', UI); y += 30; fitT(x, p.answer, 850, y, 680, 28, '#ffffff', 700, 'left', MONO); y += 58; });
      fitT(x, 'Exit door', 850, y, 680, 20, DIM, 600, 'left', UI); y += 30; fitT(x, D.EXIT_CODE, 850, y, 680, 28, '#ffffff', 700, 'left', MONO);
    },
    onClose() { M.confirm = null; },
  };
  return { intro, win, lose, menu };
}
