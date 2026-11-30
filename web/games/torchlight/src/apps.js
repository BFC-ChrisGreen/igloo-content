// Torchlight panels: diary, piano, crystal ball hints, things to look at, intro, win, lose and the facilitator menu.
// Everything works with the mouse alone.
import { rr, T, fitT, wrap, UI, HAND } from './util.js';
import * as A from './art.js';
import { drawLogo } from './logo.js';

const SERIF = A.SERIF;
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const SONG = ['D', 'F', 'A', 'E'];
export const NOTE_HZ = { C: 261.63, 'C#': 277.18, D: 293.66, 'D#': 311.13, E: 329.63, F: 349.23, 'F#': 369.99, G: 392.0, 'G#': 415.3, A: 440.0, 'A#': 466.16, B: 493.88, "C'": 523.25 };
const ROMAN = ['I', 'II', 'III', 'IV'];

function titleBar(x, w, text, bg, fg, sub = '') {
  x.fillStyle = bg; x.fillRect(0, 0, w, 72);
  const sz = fitT(x, text, 32, 38, 900, 34, fg, 600, 'left', SERIF);
  x.font = `600 ${sz}px ${SERIF}`;
  const tw = x.measureText(text).width;
  if (sub) fitT(x, sub, 32 + tw + 24, 39, w - 160 - (32 + tw + 24), 24, fg + 'a0', 400, 'left', SERIF);
}
function button(x, ui, X, Y, W, H, label, id, fn, st = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, st.r ?? 10, h ? (st.hover || '#3a2a1c') : (st.bg || '#2a1d12'), st.border || null, st.lw || 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, st.size || 30, h ? (st.hoverFg || st.fg || '#f3e3c0') : (st.fg || '#f3e3c0'), st.weight || 600, 'center', st.font || SERIF);
  return h;
}
const offscreen = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
function parchment(x, w, h) {
  const g = x.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#e9dcbc'); g.addColorStop(1, '#b89c6a');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
}

export function createGame(totalMinutes) {
  const G = {
    total: totalMinutes * 60, left: totalMinutes * 60, started: false, over: false, won: false,
    notes: [], key: false, diary: false, hints: new Set(), penalties: 0, elapsed: 0, catches: 0, misses: 0, wrongTunes: 0, listeners: {},
    on(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
    emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); },
    start() { if (!this.started) { this.started = true; this.emit('start'); } },
    penalty(s) { if (this.over) return; this.left -= s; this.penalties += s; this.emit('penalty', s); },
    win() { if (this.over) return; this.over = this.won = true; this.emit('win'); },
    tick(dt) { if (!this.started || this.over) return; this.left -= dt; this.elapsed += dt; if (this.left <= 0) { this.left = 0; this.over = true; this.emit('lose'); } },
  };
  return G;
}

export function createApps(G, sfx, host) {
  // ================================================================== diary
  const S1 = { page: 0 };
  const PAGES = [
    ['31st October 1893', 'Tomorrow evening I play my new song for the whole county. It is the finest thing I have ever written, and Edmund says the Duke himself will come.'],
    ['Later', 'The song begins with four notes. I have hidden them even from myself, so that no one can steal it before the concert.\n\nI locked the piano and hid the key on the shelf where I keep my favourite books.'],
    ['', 'If you are reading this, I never played it.\n\nI still sing my notes at night, but no one dares to look at me. Shine your light on me and I will give them to you, one at a time.\n\nThen play them, in order, before the clock strikes twelve.'],
  ];
  const diary = {
    draw(x, ui, w, h) {
      x.fillStyle = '#1a0f08'; x.fillRect(0, 0, w, h);
      titleBar(x, w, "Eleanor's diary", '#120a05', '#e9d6a8', 'on the writing desk');
      parchment(x, w, h); x.fillStyle = '#120a05'; x.fillRect(0, 0, w, 72); titleBar(x, w, "Eleanor's diary", '#120a05', '#e9d6a8', 'on the writing desk');
      x.fillStyle = 'rgba(60,40,20,0.35)'; x.fillRect(w / 2 - 3, 90, 6, h - 180);
      const n = PAGES.length + 1, p = S1.page;
      const drawPage = (k, X0) => {
        if (k >= n) return;
        if (k < PAGES.length) {
          const [head, body] = PAGES[k];
          if (head) fitT(x, head, X0 + 60, 150, 640, 44, '#3a2010', 400, 'left', HAND);
          wrap(x, body, X0 + 60, head ? 230 : 160, 640, k === 2 ? 38 : 40, 54, k === 2 ? '#4a1a1a' : '#2a1a0e', 400, HAND);
        } else {
          fitT(x, 'The notes she has given you', X0 + 60, 150, 640, 40, '#3a2010', 400, 'left', HAND);
          ROMAN.forEach((r, i) => {
            const y = 250 + i * 120;
            T(x, r, X0 + 90, y, 48, '#7a1a1a', 400, 'center', SERIF);
            rr(x, X0 + 150, y - 44, 160, 88, 10, 'rgba(255,255,255,0.25)', 'rgba(60,40,20,0.5)', 2);
            T(x, G.notes[i] || '?', X0 + 230, y + 4, 60, G.notes[i] ? '#1a1a4a' : 'rgba(60,40,20,0.4)', 400, 'center', HAND);
          });
          wrap(x, G.key ? 'You have the piano key.' : 'The piano is still locked.', X0 + 60, 760, 640, 34, 44, G.key ? '#1a4a1a' : '#4a1a1a', 400, HAND);
        }
        T(x, `${k + 1}`, X0 + 380, h - 110, 26, '#5a4030', 400, 'center', SERIF);
      };
      drawPage(p, 40); drawPage(p + 1, w / 2 + 20);
      if (p > 0) button(x, ui, 40, h - 84, 300, 64, '◀  Turn back', 'prev', () => { S1.page -= 2; sfx.foley('diary', host.azOf('diary')); });
      if (p + 2 < n) button(x, ui, w - 340, h - 84, 300, 64, 'Turn the page  ▶', 'next', () => { S1.page += 2; sfx.foley('diary', host.azOf('diary')); });
    },
  };

  // ================================================================== piano
  const S2 = { played: [], msg: null };
  const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B', "C'"], BLACK = [['C#', 0], ['D#', 1], ['F#', 3], ['G#', 4], ['A#', 5]];
  function press(n) {
    sfx.piano(NOTE_HZ[n], host.azOf('piano'));
    S2.played = [...S2.played, n.replace("'", '')].slice(-4); S2.msg = null;
    if (S2.played.length === 4) {
      if (S2.played.join() === SONG.join()) { S2.msg = ['That\'s her song!', '#1e6a2a']; setTimeout(() => G.win(), 700); }
      else { G.wrongTunes++; S2.msg = ['A cold wind blows through the room. That isn\'t her song. (−20 seconds)', '#7a1a1a']; G.penalty(20); host.wrongTune(); S2.played = []; }
    }
  }
  const sheetC = offscreen(600, 430, A.drawSheet);
  const piano = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#100805'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'The piano', '#0a0503', '#e9d6a8', "Eleanor's upright");
      // the music stand: notes appear as she gives them
      x.drawImage(sheetC, w / 2 - 330, 90, 660, 473);
      ROMAN.forEach((r, i) => { if (G.notes[i]) { const nx = w / 2 - 330 + (150 + i * 90) * 1.1, ny = 90 + 210 * 1.1; rr(x, nx - 34, ny - 34, 68, 68, 34, '#e8dcc0', '#1a1a6a', 3); T(x, G.notes[i], nx, ny + 2, 46, '#1a1a6a', 400, 'center', HAND); } });
      if (!G.key) {
        rr(x, 120, 620, w - 240, 300, 16, '#1e1008', '#5a3a1a', 4);
        T(x, '🔒', w / 2, 720, 80, '#c8a24a', 400, 'center');
        fitT(x, 'The lid is locked. There must be a key somewhere.', w / 2, 830, w - 320, 36, '#e9d6a8', 400, 'center', SERIF);
        return;
      }
      const kx = 160, ky = 600, kw = (w - 320) / 8, kh = 300;
      WHITE.forEach((n, i) => {
        const hv = ui.region(kx + i * kw, ky, kw - 4, kh, 'k' + n, () => press(n));
        rr(x, kx + i * kw, ky, kw - 4, kh, 8, hv ? '#fff6dc' : '#ece2c8', '#3a2a18', 2);
        T(x, n.replace("'", ''), kx + i * kw + kw / 2, ky + kh - 36, 34, '#3a2a18', 700, 'center', SERIF);
      });
      BLACK.forEach(([n, i]) => {
        const bx = kx + (i + 1) * kw - kw * 0.32;
        const hv = ui.region(bx, ky, kw * 0.6, kh * 0.6, 'k' + n, () => press(n));
        rr(x, bx, ky, kw * 0.6, kh * 0.6, 6, hv ? '#3a3a3a' : '#121212');
      });
      T(x, 'You played: ' + (S2.played.length ? S2.played.join('  ') : '—'), 160, 568, 30, '#c8b088', 400, 'left', SERIF);
      if (S2.msg) { rr(x, 120, h - 70, w - 240, 56, 12, S2.msg[1]); fitT(x, S2.msg[0], w / 2, h - 41, w - 300, 28, '#fff', 600, 'center', SERIF); }
    },
  };

  // ================================================================== crystal ball: hints
  const HINTS = [
    ['diary', 'Where to start', ["Eleanor's diary is on the writing desk to your left.", 'Read every page: it tells you what she wants and where the key is.']],
    ['ghost', 'Catching her notes', ['Listen: she sings from where she appears. Swing your torch towards the sound.', 'Keep the beam on her until she gives you her note. If you look away, she flees.']],
    ['key', 'The piano key', ['The diary says she hid it on the shelf with her favourite books.', 'Sweep your torch slowly along the bookshelves behind you, on your left. Something glints.']],
    ['song', 'Her song', ['Play her four notes on the piano, in the order she gave them.', 'They appear on the sheet music on the piano, on the walls where you caught her, and on the diary\'s last page.']],
  ];
  globalThis.__REMOTE_HINTS = HINTS;
  const crystal = {
    draw(x, ui, w, h) {
      const g = x.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#2a1a4a'); g.addColorStop(1, '#07040e');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'The crystal ball', '#07040e', '#d8c8ff', 'it shows you what to do next');
      HINTS.forEach(([id, name, hs], i) => {
        const cx = 40 + (i % 2) * 780, cy = 100 + Math.floor(i / 2) * 440, cw = 740, ch = 420;
        rr(x, cx, cy, cw, ch, 16, 'rgba(40,25,80,0.65)', '#6a5aaa', 2);
        fitT(x, name, cx + 30, cy + 46, cw - 60, 36, '#e8dcff', 600, 'left', SERIF);
        let y = cy + 90;
        hs.forEach((txt, k) => {
          const key = id + k;
          if (G.hints.has(key)) y += wrap(x, `${k + 1}. ${txt}`, cx + 30, y + 20, cw - 60, 28, 38, '#f2ecff', 400, SERIF) * 38 + 24;
          else if (k === 0 || G.hints.has(id + (k - 1))) { button(x, ui, cx + 30, y, 300, 64, k ? 'Hint 2 (−30 s)' : 'Show hint 1', 'h' + key, () => { G.hints.add(key); sfx.foley('crystal', host.azOf('crystal')); if (k) G.penalty(30); }, { bg: '#3a2a6a', hover: '#5a4a9a', fg: '#ffffff', hoverFg: '#ffffff', size: 26 }); y += 84; }
        });
      });
    },
  };

  // ================================================================== things to look at
  const look = (title, sub, art, aw, ah, text) => {
    const c = art ? offscreen(aw, ah, art) : null;
    return {
      draw(x, ui, w, h) {
        x.fillStyle = '#100805'; x.fillRect(0, 0, w, h);
        titleBar(x, w, title, '#0a0503', '#e9d6a8', sub);
        let tx = 120, tw = w - 240;
        if (c) { const k = Math.min(700 / c.width, 860 / c.height), dw = c.width * k, dh = c.height * k; x.drawImage(c, 60, 90 + (880 - dh) / 2, dw, dh); tx = 60 + dw + 60; tw = w - tx - 60; }
        const n = wrap(x, text, 0, 0, tw, 34, 50, null, 400, SERIF);
        wrap(x, text, tx, 72 + (h - 72) / 2 - ((n - 1) * 50) / 2, tw, 34, 50, '#e9d6a8', 400, SERIF);
      },
    };
  };
  const portrait = look('Portrait', 'above the fireplace', A.drawEleanor, 700, 920, 'Lady Eleanor Blackwood, composer.\n\nShe died on the night before her first concert, 31st October 1893. They say she still walks this room at midnight, singing a song nobody has ever heard the end of.');
  const lord = look('Portrait', 'on the wall behind you', A.drawLord, 600, 760, 'Lord Edmund Blackwood, Eleanor\'s husband.\n\nHis eyes seem to follow your torch wherever it goes.');
  const cabinet = look('Cabinet of curiosities', 'behind you', A.drawCuriosities, 800, 1140, 'Jars of strange things, a skull, a stuffed owl.\n\nThe glass rattles softly, although nothing is touching it.');
  const windowV = look('The window', 'to your right', (x, w, h) => A.drawNight(x, w, h, 3), 512, 768, 'Rain lashes the glass. Every so often, lightning lights up the whole room.\n\nCount the seconds between the flash and the thunder: every three seconds is about a kilometre away.');
  const doors = look('The doors', 'behind you', null, 0, 0, 'Locked from the outside. The caretaker won\'t open them until midnight.');
  const books = look('Bookshelves', 'behind you, on the left', A.drawBooks, 1024, 256, 'Hundreds of old books: poetry, sheet music, novels.\n\nShine your torch along the shelves. Is anything glinting?');
  const mirror = look('Mirror', 'on the left', null, 0, 0, 'Your torch glints back at you from the old glass.\n\nFor a moment, you thought you saw someone standing behind you.');

  // ================================================================== intro / win / lose
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#07050a'; x.fillRect(0, 0, w, h);
      drawLogo(x, 40, 26, 200);
      T(x, 'TORCHLIGHT', w / 2, 120, 120, '#e9d6a8', 400, 'center', SERIF);
      T(x, 'Blackwood Hall  ·  31st October 1893  ·  23:45', w / 2, 210, 32, '#a08c6a', 400, 'center', SERIF);
      wrap(x, 'Every Halloween, the ghost of Lady Eleanor Blackwood walks this room, singing the song she never got to play. Find her song and play it on her piano before the clock strikes midnight, and she can finally rest.', w / 2, 300, 1300, 32, 46, '#e9e0d0', 400, SERIF, 'center');
      rr(x, 160, 470, 1280, 270, 16, '#120c10');
      wrap(x, 'The room is pitch black. Your mouse is a torch.\nWhen you hear her singing, find her and hold the beam on her.\nStart with her diary on the writing desk. The crystal ball has hints.', w / 2, 530, 1200, 30, 50, '#d6ccc0', 400, SERIF, 'center');
      button(x, ui, w / 2 - 220, 790, 440, 110, `LIGHT THE TORCH  (${fmt(G.total)})`, 'start', () => { sfx.unlock(); G.start(); }, { bg: '#c8a24a', hover: '#e8c26a', fg: '#120a05', hoverFg: '#120a05', size: 34, weight: 700, r: 14 });
      T(x, 'Facilitator menu: click the grandfather clock', w - 40, h - 40, 22, '#6a5a4a', 400, 'right', SERIF);
    },
  };
  const again = (x, ui, w, h, col) => button(x, ui, w / 2 - 180, h - 120, 360, 90, 'Play again', 'again', () => host.restart(), { bg: col, hover: '#ffffff', fg: '#000', hoverFg: '#000', size: 34, weight: 700, r: 14 });
  const win = {
    draw(x, ui, w, h) {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a2810'); g.addColorStop(1, '#120a05');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      T(x, 'AT PEACE', w / 2, 120, 110, '#ffe2a0', 400, 'center', SERIF);
      fitT(x, `Eleanor's song is finished, with ${fmt(G.left)} to spare before midnight.`, w / 2, 210, 1400, 34, '#f3e3c0', 400, 'center', SERIF);
      [['Time taken', fmt(G.elapsed)], ['Times you caught her', String(G.catches)], ['Times she got away', String(G.misses)], ['Hints', String(G.hints.size)]].forEach(([k, v], i) => {
        const cx = 230 + i * 380;
        rr(x, cx - 170, 260, 340, 140, 14, 'rgba(0,0,0,0.35)');
        fitT(x, k, cx, 302, 300, 26, '#d8c090', 400, 'center', SERIF); T(x, v, cx, 360, 46, '#ffffff', 600, 'center', SERIF);
      });
      T(x, 'How this room works', 120, 470, 34, '#ffe2a0', 600, 'left', SERIF);
      let y = 520;
      ['Your torch is a real spotlight. The room is rendered six times a frame (one for each face of a cube) and stitched into one 360° picture.',
        'Every sound is placed round the speakers by its direction, so when she sings behind you, it really comes from behind you.',
        'Eleanor\'s voice was made with neural text-to-speech, and every other sound is generated live in the browser.']
        .forEach((tt) => { y += wrap(x, '•  ' + tt, 120, y, 1360, 28, 38, '#f3e3c0', 400, SERIF) * 38 + 12; });
      again(x, ui, w, h, '#ffe2a0');
    },
  };
  const lose = {
    draw(x, ui, w, h) {
      x.fillStyle = '#05030a'; x.fillRect(0, 0, w, h);
      T(x, 'MIDNIGHT', w / 2, 150, 130, '#8aa8ff', 400, 'center', SERIF);
      fitT(x, 'The clock struck twelve. Eleanor fades into the dark for another year.', w / 2, 260, 1400, 36, '#c8d4f0', 400, 'center', SERIF);
      ROMAN.forEach((r, i) => { const cx = 380 + i * 280; rr(x, cx - 110, 340, 220, 160, 14, '#10101c'); T(x, r, cx, 380, 34, '#8aa8ff', 400, 'center', SERIF); T(x, G.notes[i] || '?', cx, 450, 56, G.notes[i] ? '#ffffff' : '#4a4a6a', 400, 'center', HAND); });
      wrap(x, G.key ? 'You found the key.' : 'The piano key was never found.', w / 2, 590, 1200, 32, 44, '#a8b4d0', 400, SERIF, 'center');
      again(x, ui, w, h, '#8aa8ff');
    },
  };

  // ================================================================== facilitator menu (on the grandfather clock)
  const S8 = { confirm: null, answers: false };
  const dark = (st = {}) => ({ bg: '#2d3640', hover: '#3f4b58', fg: '#ffffff', hoverFg: '#ffffff', font: UI, size: 26, ...st });
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#101418'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Facilitator menu', '#1f2328', '#ffc040', 'for the person running the session');
      T(x, `Time left ${fmt(G.left)}${host.isPaused() ? '  (PAUSED)' : ''}`, 60, 120, 34, '#ffffff', 700, 'left', UI);
      const B = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 160 + Math.floor(i / 2) * 104, 350, 88, label, id, fn, dark(st));
      B(0, host.isPaused() ? 'Resume timer' : 'Pause timer', 'pause', () => host.togglePause());
      B(1, 'Add 5 minutes', 'add', () => { G.left += 300; sfx.click(); });
      B(2, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      B(3, S8.confirm === 'restart' ? 'Click again to restart' : 'Restart game', 'restart', () => { if (S8.confirm === 'restart') host.restart(); else S8.confirm = 'restart'; }, S8.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      B(4, S8.answers ? 'Hide answers' : S8.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (S8.answers) S8.answers = false; else if (S8.confirm === 'ans') { S8.answers = true; S8.confirm = null; } else S8.confirm = 'ans'; });
      B(5, 'Summon her now', 'summon', () => host.summon());
      const a = sfx.info();
      T(x, 'Sound', 60, 488, 30, '#ffc040', 700, 'left', UI);
      fitT(x, a.started ? `${a.layout} · browser reports ${a.channels} channels · turned ${a.turn > 0 ? '+' : ''}${a.turn}°` : 'Sound starts after the first click', 170, 489, 600, 22, '#9fb0bf', 400, 'left', UI);
      const S = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 520 + Math.floor(i / 2) * 96, 350, 84, label, id, fn, dark({ size: 24, ...st }));
      S(0, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); });
      S(1, host.audioStatus() || 'Speaker test', 'spktest', () => host.speakerTest(), host.audioStatus() ? { bg: '#1e5a8a', hover: '#1e5a8a' } : {});
      S(2, '◀  Turn sound 15°', 'turnL', () => { sfx.turn(-15); host.directionPing(); });
      S(3, 'Turn sound 15°  ▶', 'turnR', () => { sfx.turn(15); host.directionPing(); });
      S(4, 'Direction test', 'dirtest', () => host.directionTest());
      S(5, `Music: ${sfx.levelPct('music')}%`, 'vmusic', () => { sfx.cycleLevel('music'); sfx.click(); });
      S(6, `Room sounds: ${sfx.levelPct('amb')}%`, 'vamb', () => { sfx.cycleLevel('amb'); sfx.click(); });
      S(7, `Effects and voices: ${sfx.levelPct('fx')}%`, 'vfx', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); });
      rr(x, 820, 100, 740, 860, 14, '#161b21');
      let y = 150;
      if (S8.answers) {
        [['Her song', 'D, F, A, E (she gives them in this order, one per catch).'], ['Piano key', 'On the bookshelves behind you on the left, on the shelf at about eye level, left of centre. It glints in the torch beam.'], ['Diary', 'On the writing desk to the left.'], ['Catching her', 'Hold the beam on her for about a second. "Summon her now" makes her appear straight away.']]
          .forEach(([k, v]) => { T(x, k, 850, y, 28, '#ffc040', 700, 'left', UI); y += 40; y += wrap(x, v, 850, y, 680, 24, 32, '#e8ecf0', 400, UI) * 32 + 28; });
      } else {
        T(x, 'Progress', 850, y, 30, '#ffc040', 700, 'left', UI); y += 60;
        [[`Diary read: ${G.diary ? 'yes' : 'no'}`], [`Notes caught: ${G.notes.length ? G.notes.join(' ') : 'none'} (of 4)`], [`Piano key: ${G.key ? 'found' : 'not found'}`], [`Times she got away: ${G.misses}`], [`Wrong tunes: ${G.wrongTunes}`], [`Hints used: ${G.hints.size}`]]
          .forEach(([t]) => { T(x, t, 850, y, 28, '#c9d2db', 400, 'left', UI); y += 50; });
      }
    },
    onClose() { S8.confirm = null; },
  };
  return { diary, piano, crystal, portrait, lord, cabinet, window: windowV, doors, books, mirror, intro, win, lose, menu, S1, S2 };
}
