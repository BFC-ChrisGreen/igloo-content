// Access Denied pop-up screens: intro, shift briefing, end-of-shift report, final report and the facilitator menu.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import { drawLogo } from './logo.js';
import { portrait, outfitFor } from './art.js';
import { reasonLabel, SITE } from './data.js';

const ACC = '#ffc040', TXT = '#e8eef4', DIM = '#8a9aaa';
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 12, h ? (st.hover || '#3f5466') : (st.bg || '#2a3642'), st.border || null, 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, st.size || 28, st.fg || '#fff', 800, 'center', UI);
  return h;
}
const bg = (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#16202c'); g.addColorStop(1, '#0a1016'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? '#c8302a' : '#e8e8e8'; x.fillRect(i * 70, 0, 70, 16); x.fillRect(i * 70, h - 16, 70, 16); } };
export const VERDICT = { correct: ['#3ad07a', 'Correct'], partial: ['#ffc040', 'Nearly'], complaint: ['#ffa040', 'Turned away wrongly'], policy: ['#ff7a5a', 'Let in wrongly'], breach: ['#ff3a3a', 'BREACH'], skipped: ['#8a9aaa', 'Skipped'] };
const did = (e) => (e.action === 'approve' ? 'Approved' : `${e.action === 'deny' ? 'Denied' : 'Security'}${e.reason ? ': ' + reasonLabel(e.reason) : ''}`);
const should = (v) => (v.truth.action === 'approve' ? 'Approve' : `${v.truth.action === 'deny' ? 'Deny' : 'Call security'}: ${reasonLabel(v.truth.reasons[0])}`);

export function createApps(ST, GAME, sfx, host) {
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      bg(x, w, h); drawLogo(x, 40, 40, 190);
      T(x, 'ACCESS DENIED', w / 2, 130, 116, '#ff5a4a', 900, 'center', UI);
      fitT(x, `Night shift on the gate at ${SITE}. Everyone wants in. Not everyone should get in.`, w / 2, 222, 1300, 32, TXT, 500, 'center', UI);
      const col = (X, title, lines, c) => { rr(x, X, 280, 700, 420, 18, '#121a22', c, 3); fitT(x, title, X + 30, 326, 640, 36, c, 800, 'left', UI); let y = 380; for (const l of lines) y += wrap(x, '•  ' + l, X + 30, y, 640, 25, 34, TXT, 500, UI) * 34 + 10; };
      col(80, 'THE GATE OFFICER (Surface)', ['Talks to each visitor and asks the questions.', 'Reads out what the documents say.', 'Stamps APPROVE, DENY or CALL SECURITY.', 'Is not allowed to read the rulebook.'], '#7fd0ff');
      col(820, 'THE CHECKERS (rulebook cards)', ['Share the printed cards out. Nobody has them all.', 'Check every name, number, date and colour.', 'Tell the officer what to ask and what to stamp.', 'Watch the screens round the room: the visitor list, the bulletin and the CCTV.'], ACC);
      fitT(x, 'Three shifts. New rules every night. Let three attackers in during one shift and you are off the gate.', w / 2, 750, 1400, 26, '#c8d4de', 500, 'center', UI);
      button(x, ui, w / 2 - 240, 810, 480, 120, 'START THE NIGHT SHIFT', 'start', () => { sfx.unlock(); host.start(); }, { bg: '#a8281e', hover: '#d0382a', size: 38, r: 16 });
    },
  };
  const briefing = {
    noClose: true,
    draw(x, ui, w, h) {
      const s = GAME.shifts[ST.day];
      bg(x, w, h);
      fitT(x, `SHIFT ${ST.day + 1} OF 3`, w / 2, 110, 800, 30, ACC, 800, 'center', UI);
      T(x, s.date, w / 2, 190, 84, '#ffffff', 900, 'center', UI);
      fitT(x, `${s.visitors.length} people will come to the gate tonight`, w / 2, 270, 1200, 30, '#c8d4de', 500, 'center', UI);
      rr(x, 160, 330, w - 320, 400, 18, '#3a2a10', ACC, 3);
      fitT(x, "SUPERVISOR'S BULLETIN", 200, 376, 800, 30, ACC, 900, 'left', UI);
      let y = 430; s.bulletin.forEach((t) => { y += wrap(x, '•  ' + t, 200, y, w - 400, 29, 40, '#f2e6c8', 500, UI) * 40 + 14; });
      fitT(x, 'Tonight\'s date matters: check it against badges and work orders.', w / 2, 772, 1200, 24, DIM, 500, 'center', UI);
      button(x, ui, w / 2 - 220, 820, 440, 110, 'OPEN THE GATE', 'open', () => host.beginShift(), { bg: '#1e7a3a', hover: '#27a04c', size: 40, r: 16 });
    },
  };
  const report = {
    noClose: true,
    draw(x, ui, w, h) {
      const fired = ST.breaches >= 3, log = ST.log;
      x.fillStyle = '#0e141a'; x.fillRect(0, 0, w, h);
      x.fillStyle = fired ? '#5a1010' : '#16202a'; x.fillRect(0, 0, w, 96);
      fitT(x, fired ? 'THREE BREACHES: YOU ARE OFF THE GATE' : `END OF SHIFT ${ST.day + 1}: WHAT REALLY HAPPENED`, 40, 50, 1100, 40, fired ? '#ff8a7a' : ACC, 900, 'left', UI);
      const c = log.filter((e) => e.verdict === 'correct').length;
      fitT(x, `${c} of ${log.length} exactly right`, w - 40, 52, 380, 30, '#ffffff', 700, 'right', UI);
      const rh = Math.min(92, 740 / Math.max(1, log.length));
      log.forEach((e, i) => {
        const Y = 110 + i * rh, v = e.v, [col, lab] = VERDICT[e.verdict], o = outfitFor(v.role);
        if (i % 2) { x.fillStyle = 'rgba(255,255,255,0.04)'; x.fillRect(20, Y, w - 40, rh); }
        x.fillStyle = col; x.fillRect(20, Y + 4, 10, rh - 8);
        x.save(); x.beginPath(); x.arc(84, Y + rh / 2, rh * 0.42, 0, 7); x.clip(); x.fillStyle = '#26323e'; x.fillRect(40, Y, 90, rh); portrait(x, 84, Y + rh / 2 + 4, rh * 0.5, v.face, o.col, { hivis: o.hivis, cap: o.cap, tie: o.tie }); x.restore();
        fitT(x, v.name, 140, Y + rh * 0.32, 300, 26, '#ffffff', 800, 'left', UI);
        fitT(x, lab, 140, Y + rh * 0.7, 300, 22, col, 800, 'left', UI);
        fitT(x, `You: ${did(e)}`, 460, Y + rh * 0.32, 400, 21, '#c8d4de', 600, 'left', UI);
        fitT(x, `Right: ${should(v)}`, 460, Y + rh * 0.7, 400, 21, '#9fe8b0', 700, 'left', UI);
        const fs = rh > 84 ? 19 : 17; x.font = `500 ${fs}px ${UI}`;
        const n = wrap(x, v.truth.why, 0, 0, w - 920, fs, fs + 5, null, 500, UI);
        wrap(x, v.truth.why, 880, Y + rh / 2 - ((n - 1) * (fs + 5)) / 2, w - 920, fs, fs + 5, TXT, 500, UI);
      });
      const last = ST.day >= GAME.shifts.length - 1;
      if (fired) button(x, ui, w / 2 - 240, h - 120, 480, 90, 'Try this shift again', 'retry', () => host.retryShift(), { bg: '#a8281e', hover: '#d0382a', size: 32 });
      else button(x, ui, w / 2 - 240, h - 120, 480, 90, last ? 'Final report' : `Go to shift ${ST.day + 2}`, 'nextshift', () => host.nextShift(), { bg: '#1e5a8a', hover: '#2a7ac0', size: 32 });
    },
  };
  const final = {
    draw(x, ui, w, h) {
      bg(x, w, h); drawLogo(x, 40, 40, 160);
      const s = ST.score, total = ST.totalSeen, pts = s.correct * 2 + s.partial, pct = total ? Math.round((pts / (total * 2)) * 100) : 0;
      const rank = pct >= 90 ? ['HEAD OF SECURITY', '#ffd040'] : pct >= 75 ? ['SENIOR GATE OFFICER', '#d8dce0'] : pct >= 55 ? ['GATE OFFICER', '#d0884a'] : ['BACK TO TRAINING', '#ff7a5a'];
      T(x, 'THREE NIGHTS ON THE GATE', w / 2, 120, 76, '#ffffff', 900, 'center', UI);
      fitT(x, rank[0], w / 2, 220, 1200, 60, rank[1], 900, 'center', UI);
      fitT(x, `${pct}% of decisions right`, w / 2, 282, 800, 30, '#c8d4de', 600, 'center', UI);
      [['Exactly right', s.correct, '#3ad07a'], ['Nearly', s.partial, ACC], ['Turned away wrongly', s.complaints, '#ffa040'], ['Let in wrongly', s.policy, '#ff7a5a'], ['Attackers let in', s.breachTotal, '#ff3a3a']].forEach(([k, n, c], i) => { const X = 80 + i * 292; rr(x, X, 330, 270, 150, 14, 'rgba(255,255,255,0.05)'); fitT(x, String(n), X + 135, 386, 240, 64, c, 900, 'center', UI); fitT(x, k, X + 135, 446, 240, 22, '#c8d4de', 700, 'center', UI); });
      T(x, 'What you practised', 160, 550, 32, ACC, 800, 'left', UI);
      let y = 600;
      ['Verifying identity: checking the document, the person and the records all agree.', 'Spotting social engineering: urgency, name-dropping, sympathy and "I left my badge in the car".', 'Tailgating, look-alike company names, forged paperwork and USB baiting.', 'Checking through a trusted channel: phone the real host, never the number a visitor gives you.']
        .forEach((t) => { y += wrap(x, '•  ' + t, 160, y, 1280, 26, 35, TXT, 500, UI) * 35 + 8; });
      button(x, ui, w / 2 - 200, h - 150, 400, 100, 'Play again', 'again', () => host.restart(), { bg: '#1e7a3a', hover: '#27a04c', size: 34 });
    },
  };
  const M = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#101418'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f2328'; x.fillRect(0, 0, w, 72);
      fitT(x, 'Facilitator menu', 32, 37, 500, 32, ACC, 700, 'left', UI); fitT(x, `night #${GAME.seed}`, 330, 39, 300, 22, '#ffc040a0', 400, 'left', UI);
      fitT(x, ST.started ? `Shift ${ST.day + 1} · visitor ${Math.min(ST.vi + 1, ST.queueLen)} of ${ST.queueLen} · breaches ${ST.breaches}` : 'Not started', 60, 120, 720, 28, '#ffffff', 700, 'left', UI);
      const Bt = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 100, 350, 84, label, id, fn, { size: 24, ...st });
      Bt(0, 'Skip this visitor', 'skip', () => host.skipVisitor());
      Bt(1, M.answers ? 'Hide the answer' : M.confirm === 'ans' ? 'Click again to show' : 'Show the answer', 'ans', () => { if (M.answers) M.answers = false; else if (M.confirm === 'ans') { M.answers = true; M.confirm = null; } else M.confirm = 'ans'; });
      Bt(2, 'End this shift now', 'endshift', () => host.endShiftNow());
      Bt(3, M.confirm === 'restart' ? 'Click again: new night' : 'Restart (new visitors)', 'restart', () => { if (M.confirm === 'restart') host.restart(); else M.confirm = 'restart'; }, M.confirm === 'restart' ? { bg: '#8a2b2b' } : {});
      const a = sfx.info();
      T(x, 'Sound', 60, 488, 30, ACC, 700, 'left', UI);
      fitT(x, a.started ? `${a.layout} · ${a.channels} channels · turned ${a.turn > 0 ? '+' : ''}${a.turn}°` : 'Sound starts after the first click', 170, 489, 600, 22, '#9fb0bf', 400, 'left', UI);
      const Sd = (i, label, id, fn) => button(x, ui, 60 + (i % 2) * 380, 520 + Math.floor(i / 2) * 96, 350, 84, label, id, fn, { size: 22 });
      Sd(0, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      Sd(1, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); });
      Sd(2, host.audioStatus() || 'Speaker test', 'spktest', () => host.speakerTest());
      Sd(3, 'Direction test', 'dirtest', () => host.directionTest());
      Sd(4, `Music: ${sfx.levelPct('music')}%`, 'vmusic', () => { sfx.cycleLevel('music'); sfx.click(); });
      Sd(5, `Effects and voices: ${sfx.levelPct('fx')}%`, 'vfx', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); });
      rr(x, 820, 100, 740, 860, 14, '#161b21');
      let y = 150; const v = ST.visitor;
      if (!M.answers || !v) {
        T(x, 'Running it', 850, y, 30, ACC, 700, 'left', UI); y += 50;
        ['Print the rulebook and share the cards out, one or two each. The Surface driver gets none.', 'Nothing is timed: let the room argue before the stamp goes down.', 'After each stamp the desk explains the right answer. Pause there and ask "how could we have spotted that?"', 'Shift 2 adds holograms, contractors and couriers. Shift 3 adds phone checks, tailgating and baiting.', 'The end-of-shift report is a good screen to photograph.']
          .forEach((t) => { y += wrap(x, '•  ' + t, 850, y, 680, 23, 31, '#d8e4ec', 500, UI) * 31 + 10; });
        return;
      }
      T(x, `This visitor: ${v.name}`, 850, y, 28, ACC, 700, 'left', UI); y += 54;
      fitT(x, 'Right answer', 850, y, 680, 22, '#9fb0bf', 600, 'left', UI); y += 34;
      fitT(x, should(v), 850, y, 680, 30, '#ffffff', 800, 'left', UI); y += 54;
      if (v.mustCall) { fitT(x, 'Must phone the host first tonight', 850, y, 680, 24, ACC, 700, 'left', UI); y += 44; }
      y += wrap(x, v.truth.why, 850, y, 680, 25, 34, '#d8e4ec', 500, UI) * 34;
    },
    onClose() { M.confirm = null; },
  };
  return { intro, briefing, report, final, menu };
}
void MONO;
