// Be the Packet pop-up screens: intro and the facilitator menu.
import { rr, T, fitT, wrap, UI, MONO } from './util.js';
import { STATIONS } from './net.js';
import { drawLogo } from './logo.js';

function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 10, h ? (st.hover || '#3f4b58') : (st.bg || '#2d3640'), st.border || null, st.lw || 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, st.size || 28, h ? '#fff' : (st.fg || '#fff'), st.weight || 700, 'center', UI);
  return h;
}

export function createApps(G, N, Q, sfx, host) {
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#081420'); g.addColorStop(1, '#04080c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      // a strip of light like a packet on the wire
      for (let i = 7; i < 40; i++) { x.fillStyle = `rgba(80,180,255,${0.05 + (i % 5) * 0.03})`; x.fillRect(i * 40, 150, 24, 4); }
      drawLogo(x, 40, 26, 180);
      T(x, 'BE THE PACKET', w / 2, 96, 96, '#7fd0ff', 900, 'center', UI);
      wrap(x, 'Sam is in the library and has just typed the address of the university timetable. That request is you. Travel through every device between Sam\'s laptop and the web server, then back again, as fast as you can.', w / 2, 210, 1360, 30, 42, '#e8eef4', 500, UI, 'center');
      T(x, 'How to play', 120, 360, 32, '#ffc040', 800, 'left', UI);
      let y = 410;
      ['Your packet is on the screen in front. Every header needs the right value before you can move on.', 'The answers are on the device screens around the room: ipconfig, MAC tables, routing tables and more. Turn round and read them together.', 'At each device, pick the right way out: a port, an interface or a door.', 'One person drives the Surface. Everyone else reads, checks and argues. A wrong answer drops the packet and adds 40 ms of delay.']
        .forEach((t) => { y += wrap(x, '•  ' + t, 120, y, 1360, 26, 36, '#d8e4ec', 500, UI) * 36 + 10; });
      T(x, 'Difficulty', w / 2, 690, 30, '#ffc040', 700, 'center', UI);
      [[true, 'Guided', 'hints, and the right screen lights up'], [false, 'Challenge', 'no hints: work it out']].forEach(([gd, a, b], i) => {
        const X = 330 + i * 480, on = G.guided === gd;
        const hv = ui.region(X, 720, 450, 100, 'mode' + i, () => host.setGuided(gd));
        rr(x, X, 720, 450, 100, 14, on ? '#10304a' : hv ? '#16202a' : '#0e1620', on ? '#7fd0ff' : '#2e3e4e', on ? 5 : 2);
        fitT(x, a, X + 225, 754, 400, 34, on ? '#7fd0ff' : '#fff', 800, 'center', UI);
        fitT(x, b, X + 225, 796, 400, 21, '#9fb0bf', 500, 'center', UI);
      });
      button(x, ui, w / 2 - 220, 850, 440, 110, 'SEND THE REQUEST', 'start', () => { sfx.unlock(); host.start(); }, { bg: '#1e6a9a', hover: '#2a8acc', size: 38, r: 16 });
    },
  };

  const M = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#101418'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#1f2328'; x.fillRect(0, 0, w, 72);
      fitT(x, 'Facilitator menu', 32, 37, 500, 32, '#ffc040', 700, 'left', UI);
      fitT(x, `network #${N.seed}`, 340, 39, 300, 22, '#ffc040a0', 400, 'left', UI);
      const s = STATIONS[G.si];
      fitT(x, `${s ? s.title : 'Finished'}  ·  delay ${Math.round(G.delay)} ms  ·  ${G.mistakes} dropped`, 60, 120, 720, 30, '#ffffff', 700, 'left', UI);
      const Bt = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 100, 350, 84, label, id, fn, { size: 25, ...st });
      Bt(0, 'Skip this question', 'skipq', () => host.skipQuestion());
      Bt(1, 'Skip to next device', 'skipd', () => host.skipDevice());
      Bt(2, G.guided ? 'Mode: Guided' : 'Mode: Challenge', 'guided', () => host.setGuided(!G.guided));
      Bt(3, M.answers ? 'Hide answers' : M.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (M.answers) M.answers = false; else if (M.confirm === 'ans') { M.answers = true; M.confirm = null; } else M.confirm = 'ans'; });
      Bt(4, M.confirm === 'restart' ? 'Click again: new network' : 'Restart (new addresses)', 'restart', () => { if (M.confirm === 'restart') host.restart(); else M.confirm = 'restart'; }, M.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      const a = sfx.info();
      T(x, 'Sound', 60, 488, 30, '#ffc040', 700, 'left', UI);
      fitT(x, a.started ? `${a.layout} · browser reports ${a.channels} channels · turned ${a.turn > 0 ? '+' : ''}${a.turn}°` : 'Sound starts after the first click', 170, 489, 600, 22, '#9fb0bf', 400, 'left', UI);
      const Sd = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 520 + Math.floor(i / 2) * 96, 350, 84, label, id, fn, { size: 24, ...st });
      Sd(0, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      Sd(1, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); });
      Sd(2, host.audioStatus() || 'Speaker test', 'spktest', () => host.speakerTest(), host.audioStatus() ? { bg: '#1e5a8a', hover: '#1e5a8a' } : {});
      Sd(3, 'Direction test', 'dirtest', () => host.directionTest());
      Sd(4, `Music: ${sfx.levelPct('music')}%`, 'vmusic', () => { sfx.cycleLevel('music'); sfx.click(); });
      Sd(5, `Effects and voices: ${sfx.levelPct('fx')}%`, 'vfx', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); });
      rr(x, 820, 100, 740, 860, 14, '#161b21');
      let y = 150;
      if (!M.answers) {
        T(x, 'Teaching notes', 850, y, 30, '#ffc040', 700, 'left', UI); y += 50;
        ['Ask the room before the driver clicks: "who agrees?"', 'Pause on the switch: why didn\'t anything change?', 'At the router, point out that the MACs change but the IPs don\'t.', 'At NAT, ask why 10.x.x.x can\'t go on the internet.', 'The last screen shows every header at every hop: a good one to screenshot.']
          .forEach((t) => { y += wrap(x, '•  ' + t, 850, y, 680, 24, 32, '#d8e4ec', 500, UI) * 32 + 10; });
        return;
      }
      const sid = s ? s.id : null;
      T(x, `Answers: ${s ? s.title : ''}`, 850, y, 28, '#ffc040', 700, 'left', UI); y += 48;
      Q.filter((q) => q.station === sid && q.kind !== 'send').forEach((q) => {
        const ans = q.kind === 'exit' ? `Click ${q.answer}` : q.options.find((o) => o.ok).label;
        y += wrap(x, q.prompt, 850, y, 680, 20, 26, '#9fb0bf', 500, UI) * 26 + 4;
        fitT(x, ans, 850, y + 4, 680, 26, '#ffffff', 700, 'left', MONO); y += 46;
      });
    },
    onClose() { M.confirm = null; },
  };
  return { intro, menu };
}
