// BULWARK pop-up screens: intro, mission failed, victory and the facilitator menu.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import { drawLogo } from './logo.js';
import * as B from './bw.js';

const BRASS = '#b08a3a', CREAM = '#e8dcbc';
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 10, h ? (st.hover || '#5a4a24') : (st.bg || '#3a3220'), st.border || BRASS, 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, st.size || 28, st.fg || CREAM, 800, 'center', UI);
  return h;
}
const medal = (n) => (n === 3 ? 'GOLD' : n === 2 ? 'SILVER' : n === 1 ? 'BRONZE' : '–');
const medalCol = (n) => (n === 3 ? '#ffd040' : n === 2 ? '#d8dce0' : n === 1 ? '#d0884a' : '#6a6a5a');

export function createApps(ST, MS, sfx, host) {
  const bg = (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a2d22'); g.addColorStop(1, '#14160f'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = BRASS; x.lineWidth = 12; x.strokeRect(6, 6, w - 12, h - 12); };
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      bg(x, w, h); drawLogo(x, 40, 30, 190);
      T(x, 'BULWARK', w / 2, 112, 128, '#e8b850', 900, 'center', UI);
      fitT(x, 'You are the crew of a heavy gun turret. You cannot see outside. Fight the battle from your instruments.', w / 2, 200, 1200, 30, CREAM, 500, 'center', UI);
      T(x, 'Every shot goes round the room, clockwise:', 120, 290, 30, '#e8b850', 700, 'left', UI);
      const steps = [['1', 'MAP TABLE', 'plot the target, measure bearing and range'], ['2', 'TELEPRINTER', 'orders and splash reports arrive here'], ['3', 'COMPUTER', 'range in, firing ticket out'], ['4', 'TRAVERSE', 'turn the turret to the bearing'], ['5', 'BREECH', 'load a shell and the charges on the ticket'], ['6', 'ELEVATION', 'raise the barrel to the ticket angle'], ['7', 'FIRE CONTROL', 'circuit on, safety off, fire']];
      steps.forEach(([n, a, b], i) => { const Y = 330 + i * 56; rr(x, 120, Y, 48, 44, 8, '#5a4a24'); fitT(x, n, 144, Y + 23, 40, 26, '#fff', 900, 'center', UI); fitT(x, a, 190, Y + 23, 260, 28, '#e8b850', 800, 'left', UI); fitT(x, b, 460, Y + 23, 1000, 26, CREAM, 500, 'left', UI); });
      wrap(x, 'Three orders: a grid reference, an enemy battery you must find by triangulation, and a train you must hit at exactly the right moment. Fewer shells means better medals. One person drives the Surface; the whole crew does the thinking.', w / 2, 760, 1300, 25, 34, '#c8c0a8', 500, UI, 'center');
      button(x, ui, w / 2 - 220, 850, 440, 110, 'MAN THE GUN', 'start', () => { sfx.unlock(); host.start(); }, { bg: '#8a2a1a', hover: '#b03a24', size: 42, r: 16 });
    },
  };
  const fail = {
    noClose: true,
    draw(x, ui, w, h) {
      bg(x, w, h);
      T(x, 'BULWARK HIT', w / 2, 150, 110, '#ff5a40', 900, 'center', UI);
      wrap(x, ST.failReason || 'The mission failed.', w / 2, 300, 1300, 34, 46, CREAM, 500, UI, 'center');
      T(x, 'Tips for the crew', 160, 480, 32, '#e8b850', 700, 'left', UI);
      let y = 530;
      ['Split the jobs: one person on the map, one on the computer and gun, one loading, one reading the teleprinter.', 'Set the next shot up while a shell is still in the air.', 'Read every number back before anyone pulls a lever.'].forEach((t) => { y += wrap(x, '•  ' + t, 160, y, 1280, 27, 36, '#d8d0b8', 500, UI) * 36 + 10; });
      button(x, ui, w / 2 - 230, h - 170, 460, 110, 'TRY THIS ORDER AGAIN', 'retry', () => host.retry(), { bg: '#8a2a1a', hover: '#b03a24', size: 34 });
    },
  };
  const win = {
    draw(x, ui, w, h) {
      bg(x, w, h); drawLogo(x, 40, 30, 160);
      T(x, 'ALL TARGETS DESTROYED', w / 2, 120, 84, '#3aff8a', 900, 'center', UI);
      fitT(x, 'Outstanding gunnery, crew.', w / 2, 200, 1200, 34, CREAM, 500, 'center', UI);
      MS.forEach((m, i) => {
        const X = 160 + i * 440, r = ST.results[i] || {};
        rr(x, X, 260, 400, 300, 16, 'rgba(255,255,255,0.05)', BRASS, 3);
        fitT(x, `ORDER ${i + 1}`, X + 200, 300, 360, 22, '#c8b888', 700, 'center', UI);
        fitT(x, m.title, X + 200, 340, 360, 32, CREAM, 800, 'center', UI);
        x.fillStyle = medalCol(r.medal); x.beginPath(); x.arc(X + 200, 430, 46, 0, 7); x.fill(); fitT(x, '★', X + 200, 432, 60, 50, '#2a2410', 900, 'center', UI);
        fitT(x, medal(r.medal), X + 200, 505, 360, 30, medalCol(r.medal), 900, 'center', UI);
        fitT(x, `${r.shots || 0} shell${r.shots === 1 ? '' : 's'}${r.recon ? ' · used recon' : ''}`, X + 200, 540, 360, 22, '#c8c0a8', 600, 'center', UI);
      });
      T(x, 'What the crew practised', 160, 630, 30, '#e8b850', 700, 'left', UI);
      let y = 676;
      ['Grid references: eastings across, then northings up.', 'Bearings measured clockwise from north, and triangulating a position from two bearings.', 'Speed, distance and time: firing early by exactly the flight time.'].forEach((t) => { y += wrap(x, '•  ' + t, 160, y, 1280, 25, 34, '#d8d0b8', 500, UI) * 34 + 6; });
      button(x, ui, w / 2 - 200, h - 140, 400, 100, 'Play again', 'again', () => host.restart(), { bg: '#1e5a2a', hover: '#27803a', size: 34 });
    },
  };
  const M = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#16180f'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#24271c'; x.fillRect(0, 0, w, 72);
      fitT(x, 'Facilitator menu', 32, 37, 500, 32, '#e8b850', 700, 'left', UI);
      fitT(x, `battle #${ST.seed}`, 330, 39, 300, 22, '#e8b85099', 400, 'left', UI);
      const m = MS[ST.mi];
      fitT(x, m ? `Order ${ST.mi + 1}: ${m.title}  ·  clock ${B.clockStr(ST.clock)}  ·  ${ST.shots} shells` : 'Not started', 60, 120, 720, 28, '#ffffff', 700, 'left', UI);
      const Bt = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 100, 350, 84, label, id, fn, { size: 24, ...st });
      Bt(0, 'Skip this order', 'skip', () => host.skipMission());
      Bt(1, M.answers ? 'Hide answers' : M.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (M.answers) M.answers = false; else if (M.confirm === 'ans') { M.answers = true; M.confirm = null; } else M.confirm = 'ans'; });
      Bt(2, ST.paused ? 'Resume the clock' : 'Pause the clock', 'pause', () => host.togglePause());
      Bt(3, M.confirm === 'restart' ? 'Click again: new battle' : 'Restart (new targets)', 'restart', () => { if (M.confirm === 'restart') host.restart(); else M.confirm = 'restart'; }, M.confirm === 'restart' ? { bg: '#8a2b2b' } : {});
      const a = sfx.info();
      T(x, 'Sound', 60, 488, 30, '#e8b850', 700, 'left', UI);
      fitT(x, a.started ? `${a.layout} · ${a.channels} channels · turned ${a.turn > 0 ? '+' : ''}${a.turn}°` : 'Sound starts after the first click', 170, 489, 600, 22, '#9fa48a', 400, 'left', UI);
      const Sd = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 520 + Math.floor(i / 2) * 96, 350, 84, label, id, fn, { size: 22, ...st });
      Sd(0, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      Sd(1, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); });
      Sd(2, host.audioStatus() || 'Speaker test', 'spktest', () => host.speakerTest());
      Sd(3, 'Direction test', 'dirtest', () => host.directionTest());
      Sd(4, `Music: ${sfx.levelPct('music')}%`, 'vmusic', () => { sfx.cycleLevel('music'); sfx.click(); });
      Sd(5, `Effects and voices: ${sfx.levelPct('fx')}%`, 'vfx', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); });
      rr(x, 820, 100, 740, 860, 14, '#20231a');
      let y = 150;
      if (!M.answers || !m) {
        T(x, 'Running it', 850, y, 30, '#e8b850', 700, 'left', UI); y += 50;
        ['Give each person a station: map, computer, traverse and elevation, loading, fire control.', 'The teleprinter repeats every order, so latecomers can catch up.', 'Ask the room to say every number out loud before the driver clicks.', 'Order 2 has enemy shells landing closer each salvo: about five minutes.', 'Order 3 is about timing: fire at 14:36:00 minus the flight time on the ticket.']
          .forEach((t) => { y += wrap(x, '•  ' + t, 850, y, 680, 23, 31, '#d8d0b8', 500, UI) * 31 + 10; });
        return;
      }
      const tg = m.target, brg = B.bearingTo(B.NEST, tg), rng = Math.round((B.distKm(B.NEST, tg) * 1000) / 10) * 10, tk = B.solve(rng);
      T(x, `Answers: ${m.title}`, 850, y, 28, '#e8b850', 700, 'left', UI); y += 54;
      const rows = [['Target', m.kind === 'train' ? `level crossing ${m.lc}` : m.target.name], ['Grid reference', B.gridRef(tg)], ['Bearing from BULWARK', B.fmtBrg(brg)], ['Range', `${rng.toLocaleString('en-GB')} m`], ['Ticket', tk ? `${tk.elev.toFixed(1)}° · ${tk.charges} charges · ${tk.flight.toFixed(1)} s` : '–']];
      if (m.kind === 'tri') rows.splice(1, 0, ['Reported bearings', `ALDER ${m.bearings.ALDER.toFixed(1)}° · BRAMBLE ${m.bearings.BRAMBLE.toFixed(1)}°`]);
      if (m.kind === 'train' && tk) rows.push(['Fire at', `${B.clockStr(m.trainAt - tk.flight)} (train ${B.clockStr(m.trainAt)})`]);
      rows.forEach(([k, v]) => { fitT(x, k, 850, y, 680, 22, '#9fa48a', 600, 'left', UI); y += 32; fitT(x, v, 850, y, 680, 30, '#ffffff', 700, 'left', MONO); y += 52; });
    },
    onClose() { M.confirm = null; },
  };
  return { intro, fail, win, menu };
}
