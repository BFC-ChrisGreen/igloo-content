// MAYDAY pop-up screens: intro, landed, field landing and the facilitator menu.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import { drawLogo } from './logo.js';
import * as F from './flight.js';

const AMBER = '#eebb34', WHITE = '#e8eaec', DIM = '#8a929c';
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 12, h ? (st.hover || '#4a5662') : (st.bg || '#2a323a'), st.border || '#6a7480', 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, st.size || 28, st.fg || WHITE, 800, 'center', UI);
  return h;
}
const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function createApps(ST, sfx, host) {
  const bg = (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a2836'); g.addColorStop(1, '#0a1018'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#4a6a8a'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10); };
  const bullets = (x, list, X, y, W, size = 27) => { const lh = Math.round(size * 1.32); for (const t of list) y += wrap(x, '•  ' + t, X, y, W, size, lh, '#d8dee4', 500, UI) * lh + 10; return y; };
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      bg(x, w, h); drawLogo(x, 40, 30, 190);
      T(x, 'MAYDAY', w / 2, 120, 140, '#ff5a3a', 900, 'center', UI);
      fitT(x, 'FLIGHT NG214', w / 2, 200, 600, 40, AMBER, 800, 'center', MONO);
      wrap(x, 'You are passengers on a small jet. Both pilots have been taken ill. There are about thirty minutes of fuel left, and nobody on board can fly. With help from air traffic control, you are going to land this aircraft.', w / 2, 270, 1240, 31, 42, WHITE, 500, UI, 'center');
      T(x, 'Seven jobs, all around you:', 200, 425, 30, AMBER, 700, 'left', UI);
      const steps = [['1', 'Call for help on the radio'], ['2', 'Get on the radar'], ['3', 'Fix the autopilot'], ['4', 'Choose an airport you can reach'], ['5', 'Set the altimeter'], ['6', 'Choose the right runway'], ['7', 'Run the landing checklist']];
      steps.forEach(([n, a], i) => { const Y = 452 + i * 50; rr(x, 200, Y, 48, 42, 8, '#8a2a1a'); fitT(x, n, 224, Y + 22, 40, 26, '#fff', 900, 'center', UI); fitT(x, a, 270, Y + 22, 560, 27, WHITE, 600, 'left', UI); });
      rr(x, 900, 440, 540, 330, 14, 'rgba(255,255,255,0.05)', '#4a6a8a', 2);
      let y = 480; y = bullets(x, ['Clues are on cards, posters and screens all round the room. Most answers need two or three of them together.', 'Wrong answers cost 30 seconds of fuel.', 'Stuck? Ask ATC for a hint on the radio.'], 930, y, 490, 25);
      button(x, ui, w / 2 - 230, 830, 460, 110, 'START', 'start', () => { sfx.unlock(); host.start(); }, { bg: '#8a2a1a', hover: '#b03a24', size: 48, r: 16 });
    },
  };
  const practised = ['Radio procedure: the distress frequency and the phonetic alphabet, so letters can\'t be misheard.', 'Standard codes: a transponder code tells radar what is wrong without a word being said.', 'Fault-finding: matching fault codes to a system guide, and following a safety rule even under pressure.', 'Using data to decide: distance, fuel, reserves and runway length, ruling options out one by one.', 'Decoding a structured message (a METAR weather report) to pull out the wind and the pressure.', 'Compass bearings, and following a procedure where every step depends on the one before.'];
  const win = {
    draw(x, ui, w, h) {
      bg(x, w, h); drawLogo(x, 40, 30, 160);
      T(x, 'WELCOME TO KELVIN BAY', w / 2, 130, 84, '#46ee84', 900, 'center', UI);
      fitT(x, `Landed safely with ${mmss(ST.fuelAtLand)} of fuel to spare · ${ST.mistakes} mistake${ST.mistakes === 1 ? '' : 's'} · ${ST.hintsUsed} hint${ST.hintsUsed === 1 ? '' : 's'}`, w / 2, 210, 1300, 32, WHITE, 600, 'center', UI);
      T(x, 'What you practised', 160, 290, 32, AMBER, 700, 'left', UI);
      bullets(x, practised, 160, 340, 1280);
      button(x, ui, w / 2 - 200, h - 150, 400, 100, 'Play again', 'again', () => host.restart(), { bg: '#1e5a2a', hover: '#27803a', size: 34 });
    },
  };
  const lose = {
    noClose: true,
    draw(x, ui, w, h) {
      bg(x, w, h);
      T(x, 'OUT OF FUEL', w / 2, 140, 110, '#ff8a40', 900, 'center', UI);
      wrap(x, 'The engines stopped and the aircraft glided down into a farmer\'s field. It was bumpy, but everyone walked away safely. Next time, land it on a runway!', w / 2, 240, 1240, 32, 44, WHITE, 500, UI, 'center');
      T(x, 'Tips for the crew', 160, 420, 32, AMBER, 700, 'left', UI);
      bullets(x, ['Split up: one person on the radio, others reading the flight bag, the poster and the avionics bay.', 'Read every card out loud. The answers are all in the room.', 'Use "Ask ATC for a hint" on the radio if you are stuck for more than a minute.'], 160, 470, 1280);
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
      fitT(x, ST.started ? `Step: ${ST.stepId}  ·  fuel ${mmss(ST.fuel)}  ·  ${ST.mistakes} mistakes` : 'Not started', 60, 120, 720, 28, '#ffffff', 700, 'left', UI);
      const Bt = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 100, 350, 84, label, id, fn, { size: 24, ...st });
      Bt(0, 'Skip this step', 'skip', () => host.skipStep());
      Bt(1, M.answers ? 'Hide answers' : M.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (M.answers) M.answers = false; else if (M.confirm === 'ans') { M.answers = true; M.confirm = null; } else M.confirm = 'ans'; });
      Bt(2, ST.paused ? 'Resume the clock' : 'Pause the clock', 'pause', () => host.togglePause());
      Bt(3, '+5 minutes of fuel', 'more', () => host.addTime(300));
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
        ['About 25 to 30 minutes. Wrong answers take 30 s off the fuel.', 'Transponder and altimeter just right of the main display; then the radio and flight bag; avionics bay behind on the right; galley behind on the left; poster and navigation screen to the left of the windscreen.', 'ATC hints: two per step, on the radio.', 'Running out of fuel ends gently: a field landing, everyone safe.', 'Use "+5 minutes" for younger or newer groups.']
          .forEach((t) => { y += wrap(x, '•  ' + t, 850, y, 680, 23, 31, '#d8dee4', 500, UI) * 31 + 10; });
        return;
      }
      T(x, 'Answers', 850, y, 30, AMBER, 700, 'left', UI); y += 54;
      const rows = [['1. Radio', 'GUARD = 121.500, TRANSMIT'], ['   Callsign', F.CALL_WORDS.join(' ')], ['2. Transponder', '7700, SET CODE'], ['3. Autopilot', 'push in C3 and D1 (not B5: fuel)'], ['4. Airport', 'Kelvin Bay (36 nm = 9 min, dry, 2,100 m)'], ['5. Altimeter', '1008, SET PRESSURE'], ['6. Runway', '32 (wind from 310°)'], ['7. Checklist', 'belts, speed, flaps 1, gear, flaps full, lights, line up']];
      rows.forEach(([k, v]) => { fitT(x, k, 850, y, 680, 20, DIM, 600, 'left', UI); y += 30; fitT(x, v, 850, y, 680, 26, '#ffffff', 700, 'left', MONO); y += 66; });
    },
    onClose() { M.confirm = null; },
  };
  return { intro, win, lose, menu };
}
