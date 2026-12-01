// The puzzle screens. Each app draws onto a 1600 x 1000 canvas and registers clickable regions.
// Everything works with the mouse alone; the keyboard is an optional extra.
import { rr, T, fitT, wrap, UI, HAND, MONO } from './util.js';
import * as A from './art.js';
import { drawLogo } from './logo.js';

const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function titleBar(x, w, text, bg = '#1f2328', fg = '#ffffff', sub = '') {
  x.fillStyle = bg; x.fillRect(0, 0, w, 72);
  T(x, text, 32, 37, 32, fg, 600);
  if (sub) T(x, sub, 32 + x.measureText(text).width + 24, 38, 26, fg + 'b0', 400);
}
function button(x, ui, X, Y, W, H, label, id, fn, style = {}) {
  const h = ui.region(X, Y, W, H, id, fn);
  rr(x, X, Y, W, H, style.r ?? 10, h ? (style.hover || '#e6e6e6') : (style.bg || '#f5f5f5'), style.border || null, style.lw || 3);
  fitT(x, label, X + W / 2, Y + H / 2 + 2, W - 28, style.size || 32, h ? (style.hoverFg || style.fg || '#111') : (style.fg || '#111'), style.weight || 600, 'center');
  return h;
}
const darkBtn = (extra = {}) => ({ bg: '#2d3640', hover: '#3f4b58', fg: '#ffffff', hoverFg: '#ffffff', size: 28, ...extra });
function tri(x, cx, cy, s, dir, col) {
  x.fillStyle = col; x.beginPath();
  x.moveTo(cx + dir * s, cy); x.lineTo(cx - dir * s * 0.6, cy - s); x.lineTo(cx - dir * s * 0.6, cy + s); x.closePath(); x.fill();
}
function offscreen(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}

export function createGame(totalMinutes) {
  const G = {
    total: totalMinutes * 60, left: totalMinutes * 60, started: false, over: false, won: false, doorOpen: false,
    solved: { inbox: false, pc: false, kill: false }, usb: null, hints: new Set(), penalties: 0, bonus: 0, elapsed: 0,
    listeners: {},
    on(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
    emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); },
    start() { if (!this.started) { this.started = true; this.emit('start'); } },
    penalty(s) { if (this.over) return; this.left -= s; this.penalties += s; this.emit('penalty', s); },
    addTime(s) { this.left += s; this.bonus += s; },
    openDoor() { if (this.doorOpen || this.over) return; this.doorOpen = true; this.emit('door'); },
    win() { if (this.over) return; this.over = this.won = true; this.emit('win'); },
    tick(dt) {
      if (!this.started || this.over) return;
      this.left -= dt; this.elapsed += dt;
      if (this.left <= 0) { this.left = 0; this.over = true; this.emit('lose'); }
    },
  };
  return G;
}

export function createApps(G, sfx, room, host) {
  let toast = null;
  const say = (text, col, secs = 6) => { toast = { text, col, until: performance.now() + secs * 1000 }; };
  const drawToast = (x, w, h) => {
    if (!toast || performance.now() > toast.until || !toast.text) return;
    rr(x, 40, h - 116, w - 80, 86, 14, toast.col);
    wrap(x, toast.text, w / 2, h - 73, w - 160, 30, 36, '#ffffff', 600, UI, 'center');
  };
  const withToast = (app) => { const d = app.draw; app.draw = (x, ui, w, h) => { d(x, ui, w, h); drawToast(x, w, h); }; app.live = true; return app; };

  // ================================================================== 1. inbox (phishing)
  const emails = [
    { name: 'IT Service Desk', addr: 'servicedesk@northgate-tech.co.uk', time: '08:02', subj: 'Planned maintenance tonight, 10pm', body: 'Hi all,\nThe file server will be offline between 10pm and midnight tonight while we install updates. You don\'t need to do anything.\nThanks,\nIT Service Desk', link: ['Check the IT status page', 'https://status.northgate-tech.co.uk'] },
    { name: 'Microsoft 365', addr: 'no-reply@micros0ft-secure-login.com', time: '08:41', subj: 'URGENT: Your password expires in 1 hour', body: 'Dear user,\nYour Microsoft 365 password will expire in 1 hour. To avoid losing access to your mailbox and files, verify your account immediately.\nFailure to verify will result in permanent account suspension.\nMicrosoft Security Team', link: ['Verify my account now', 'https://micros0ft-secure-login.com/verify?u=alex.morgan'], phish: true, flags: 'Red flags: the sender is micros0ft (with a zero), it creates panic, and the link goes to a fake site.' },
    { name: 'Priya Shah (HR)', addr: 'p.shah@northgate-tech.co.uk', time: '09:03', subj: 'Team lunch on Friday', body: 'Hi team,\nWe\'re booking a table at The Crown for Friday at 12:30. Let me know by Wednesday if you can make it, and any dietary needs.\nThanks!\nPriya' },
    { name: 'Dan Hughes', addr: 'dan.hughes.ceo@gmail.com', time: '09:07', subj: 'Quick favour - are you at your desk?', body: 'Alex,\nI\'m stuck in meetings all day. I need you to buy 5 x £100 Amazon gift cards for a client today. Keep this between us for now, it\'s a surprise.\nScratch off the codes and email them straight back to me.\nDan\n\nSent from my iPhone', phish: true, flags: 'Red flags: the boss is using a Gmail address, it asks for gift cards, and it says to keep it secret.' },
    { name: 'Facilities', addr: 'facilities@northgate-tech.co.uk', time: '09:12', subj: 'Fire alarm test - Wednesday 11am', body: 'Morning all,\nThe weekly fire alarm test will take place on Wednesday at 11am. There is no need to leave the building.\nFacilities Team' },
  ].map((e) => ({ ...e, read: false, reported: false }));
  const replyMail = { name: 'IT Security Team', addr: 'security@northgate-tech.co.uk', time: '09:15', subj: 'Thanks for reporting — door code digit 1', body: 'Well spotted, Alex!\nBoth emails you reported were phishing attacks, and we\'ve blocked the senders. Because you clearly know your stuff, here is the first digit of the server room door code:', big: A.CODE[0], read: false, reported: false, reply: true };
  const S1 = { view: 'list', sel: null };
  const inbox = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Outlook', '#0f6cbd', '#ffffff', "Alex Morgan's inbox");
      x.fillStyle = '#f3f2f1'; x.fillRect(0, 72, 300, h - 72);
      const unread = emails.filter((e) => !e.read).length;
      rr(x, 12, 92, 276, 60, 8, '#dbe9f8');
      T(x, 'Inbox', 34, 123, 30, '#0f6cbd', 700);
      if (unread) T(x, String(unread), 266, 123, 28, '#0f6cbd', 700, 'right');
      ['Sent items', 'Deleted items', 'Junk email'].forEach((f, i) => T(x, f, 34, 200 + i * 62, 28, '#3b3a39'));
      x.fillStyle = '#fff4ce'; x.fillRect(300, 72, w - 300, 100);
      x.fillStyle = '#e0a400'; x.fillRect(300, 72, 8, 100);
      x.beginPath(); x.moveTo(344, 100); x.lineTo(366, 140); x.lineTo(322, 140); x.closePath(); x.fill();
      T(x, '!', 344, 126, 24, '#fff4ce', 800, 'center');
      wrap(x, 'IT Security: phishing emails got past our filter this morning. Open each email and REPORT every fake one. Don\'t report genuine emails.', 386, 104, w - 440, 27, 34, '#3b2f00', 500);
      if (S1.view === 'list') {
        emails.forEach((e, i) => {
          const y = 172 + i * 128, hv = ui.region(300, y, w - 300, 128, 'm' + i, () => { S1.view = 'mail'; S1.sel = e; e.read = true; sfx.click(); });
          x.fillStyle = hv ? '#f3f2f1' : '#ffffff'; x.fillRect(300, y, w - 300, 128);
          if (!e.read) { x.fillStyle = '#0f6cbd'; x.fillRect(300, y, 6, 128); }
          x.fillStyle = '#e1dfdd'; x.fillRect(300, y + 127, w - 300, 1);
          T(x, e.name, 336, y + 32, 31, '#201f1e', e.read ? 500 : 700);
          T(x, e.time, w - 40, y + 32, 26, e.read ? '#605e5c' : '#0f6cbd', 500, 'right');
          T(x, e.subj, 336, y + 70, 28, e.read ? '#323130' : '#0f6cbd', e.read ? 400 : 600);
          T(x, e.body.split('\n').slice(1).join(' ').slice(0, 95) + '…', 336, y + 104, 23, '#605e5c');
          if (e.reported) { rr(x, w - 210, y + 54, 170, 40, 20, '#fde7e9'); T(x, 'Reported', w - 125, y + 75, 23, '#a4262c', 700, 'center'); }
        });
      } else {
        const e = S1.sel;
        button(x, ui, 330, 196, 180, 60, '<  Back', 'back', () => { S1.view = 'list'; sfx.click(); }, { size: 28 });
        if (!e.reply) {
          if (e.reported) { rr(x, 540, 196, 300, 60, 10, '#fde7e9'); T(x, 'Reported', 690, 227, 28, '#a4262c', 700, 'center'); }
          else button(x, ui, 540, 196, 300, 60, 'Report phishing', 'report', () => reportMail(e), { size: 28, bg: '#ffffff', border: '#a4262c', fg: '#a4262c', hover: '#a4262c', hoverFg: '#ffffff' });
        }
        T(x, e.subj, 336, 310, 40, '#201f1e', 700);
        x.fillStyle = '#c7e0f4'; x.beginPath(); x.arc(370, 390, 34, 0, 7); x.fill();
        T(x, e.name.split(' ').filter((p) => /^[A-Za-z]/.test(p)).map((p) => p[0]).slice(0, 2).join(''), 370, 392, 26, '#0f6cbd', 700, 'center');
        T(x, e.name, 422, 374, 30, '#201f1e', 700);
        x.font = `700 30px ${UI}`;
        T(x, `<${e.addr}>`, 422 + x.measureText(e.name).width + 14, 374, 28, '#605e5c', 400);
        T(x, `To: Alex Morgan     Today ${e.time}`, 422, 412, 24, '#605e5c');
        x.fillStyle = '#e1dfdd'; x.fillRect(330, 448, w - 370, 2);
        const n = wrap(x, e.body, 336, 490, w - 420, 29, 40, '#201f1e');
        const y = 490 + n * 40 + 20;
        if (e.big) { rr(x, 336, y, 160, 150, 14, '#dff6dd', '#107c10', 4); T(x, e.big, 416, y + 78, 110, '#107c10', 800, 'center'); }
        if (e.link) {
          x.font = `600 30px ${UI}`;
          const lw = x.measureText(e.link[0]).width;
          const hv = ui.region(336, y - 6, lw + 40, 52, 'link', () => clickLink(e));
          rr(x, 336, y - 6, lw + 40, 52, 8, hv ? '#c7e0f4' : '#0f6cbd');
          T(x, e.link[0], 356, y + 21, 30, hv ? '#0f6cbd' : '#ffffff', 600);
          if (hv) {
            rr(x, 0, h - 52, Math.min(w, 60 + e.link[1].length * 17), 52, 0, '#f3f2f1', '#c8c6c4', 2);
            T(x, e.link[1], 16, h - 25, 26, '#201f1e', 500, 'left', MONO);
          } else T(x, 'Tip: point at a link (without clicking) to see where it really goes', 336, y + 80, 22, '#8a8886');
        }
        if (e.reported && e.flags) wrap(x, e.flags, 336, h - 190, w - 420, 27, 36, '#a4262c', 600);
      }
    },
  });
  function reportMail(e) {
    if (e.reported) return;
    if (!e.phish) { sfx.error(); G.penalty(30); say('That email was genuine! Reporting real emails wastes the security team\'s time. −30 seconds.', '#a4262c'); return; }
    e.reported = true; sfx.good();
    if (emails.every((m) => !m.phish || m.reported) && !G.solved.inbox) {
      G.solved.inbox = true;
      setTimeout(() => { emails.unshift(replyMail); sfx.open(); say('New email from IT Security — check your inbox.', '#107c10', 8); }, 1200);
      say('Reported. That was the last phishing email!', '#107c10');
    } else say('Reported — well spotted. Are there any more?', '#107c10');
  }
  function clickLink(e) {
    if (e.phish) { sfx.error(); G.penalty(30); say('You clicked a phishing link! In real life this fake page would steal your password. −30 seconds.', '#a4262c', 7); }
    else { sfx.click(); say('This link goes to a genuine Northgate Tech page — check the address at the bottom.', '#0f6cbd'); }
  }

  // ================================================================== 2. Sam's locked PC (weak password)
  const S2 = { pw: '', err: '', fails: 0, lockUntil: 0, unlocked: false, hint: false, unlockAt: 0 };
  const now = () => performance.now() / 1000;
  const OSK = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  function typeChar(c) {
    if (S2.unlocked || now() < S2.lockUntil) return;
    if (c === 'Backspace') S2.pw = S2.pw.slice(0, -1);
    else if (c === 'Enter') return submitPw();
    else if (c.length === 1 && S2.pw.length < 24) { S2.pw += c; S2.err = ''; }
    sfx.key();
  }
  function submitPw() {
    if (!S2.pw) return;
    if (S2.pw.toLowerCase().replace(/\s+/g, '') === 'biscuit2019') {
      S2.unlocked = true; S2.unlockAt = now(); G.solved.pc = true; sfx.good();
    } else {
      S2.fails++; S2.pw = ''; sfx.error();
      if (S2.fails % 3 === 0) { S2.lockUntil = now() + 15; S2.err = 'Too many wrong attempts.'; }
      else S2.err = 'That password is incorrect. Try again.';
    }
  }
  const lock = {
    live: true,
    key(e) { if (e.key === 'Backspace' || e.key === 'Enter' || e.key.length === 1) typeChar(e.key); },
    draw(x, ui, w, h) {
      const g = x.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#0b2a5b'); g.addColorStop(0.6, '#1b4f8a'); g.addColorStop(1, '#3a2b6b');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,0.06)';
      x.beginPath(); x.ellipse(w * 0.8, h * 0.2, 500, 260, -0.4, 0, 7); x.fill();
      if (S2.unlocked) return drawDesktop(x, ui, w, h);
      T(x, "Sam Patel's PC", 32, 40, 28, '#ffffffb0', 500);
      x.fillStyle = '#c7d6ea'; x.beginPath(); x.arc(w / 2, 150, 80, 0, 7); x.fill();
      T(x, 'SP', w / 2, 154, 60, '#1b4f8a', 700, 'center');
      T(x, 'Sam Patel', w / 2, 270, 44, '#ffffff', 600, 'center');
      const locked = now() < S2.lockUntil;
      rr(x, w / 2 - 260, 310, 440, 74, 8, locked ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.92)', '#ffffff', 2);
      if (S2.pw) T(x, '•'.repeat(S2.pw.length), w / 2 - 236, 349, 44, '#1f1f1f', 700);
      else T(x, locked ? 'Locked' : 'Password', w / 2 - 236, 349, 30, '#6b6b6b');
      if (!locked && Math.floor(now() * 2) % 2 === 0) {
        x.font = `700 44px ${UI}`; const cx = w / 2 - 236 + (S2.pw ? x.measureText('•'.repeat(S2.pw.length)).width + 4 : 0);
        x.fillStyle = '#1f1f1f'; x.fillRect(cx, 326, 3, 46);
      }
      const hv = ui.region(w / 2 + 190, 310, 74, 74, 'go', submitPw);
      rr(x, w / 2 + 190, 310, 74, 74, 8, hv ? '#5aa0ff' : 'rgba(255,255,255,0.25)', '#ffffff', 2);
      tri(x, w / 2 + 230, 347, 16, 1, '#ffffff');
      if (locked) T(x, `${S2.err} Try again in ${Math.ceil(S2.lockUntil - now())}s`, w / 2, 418, 28, '#ffd0d0', 600, 'center');
      else if (S2.err) T(x, S2.err, w / 2, 418, 28, '#ffd0d0', 600, 'center');
      const hh = ui.region(w / 2 - 260, 442, 520, 46, 'hint', () => { S2.hint = !S2.hint; sfx.click(); });
      if (S2.hint) T(x, 'Hint: my best friend + the year I started here', w / 2, 466, 30, '#ffe7a3', 600, 'center');
      else T(x, 'Show password hint', w / 2, 466, 28, hh ? '#ffffff' : '#c7d6ea', 600, 'center');
      OSK.forEach((row, r) => {
        const kw = 100, gap = 10, extra = r >= 2 ? 1 : 0;
        const rowW = row.length * (kw + gap) + extra * (200 + gap) - gap;
        let x0 = (w - rowW) / 2; const y0 = 530 + r * 104;
        for (const c of row) { button(x, ui, x0, y0, kw, 92, c.toUpperCase(), 'k' + c, () => typeChar(c), { bg: 'rgba(255,255,255,0.88)', hover: '#ffe7a3', size: 38, weight: 700 }); x0 += kw + gap; }
        if (r === 2) button(x, ui, x0, y0, 200, 92, 'Enter', 'kEnter', () => typeChar('Enter'), { bg: '#5aa0ff', hover: '#7db6ff', fg: '#fff', hoverFg: '#fff', size: 32, weight: 700 });
        if (r === 3) button(x, ui, x0, y0, 200, 92, 'Delete', 'kBack', () => typeChar('Backspace'), { bg: 'rgba(255,255,255,0.7)', hover: '#ffffff', size: 32, weight: 700 });
      });
      T(x, 'Click the keys to type', w / 2, h - 34, 24, '#ffffffa0', 400, 'center');
    },
  };
  function drawDesktop(x, ui, w, h) {
    T(x, "Sam Patel's PC", 32, 40, 28, '#ffffffb0', 500);
    ['Recycle Bin', 'Documents', 'Holiday pics', 'Payroll 2024'].forEach((n, i) => {
      rr(x, 60, 110 + i * 150, 84, 70, 8, ['#c7d6ea', '#ffd66b', '#9fe0a8', '#e8eef7'][i]);
      T(x, n, 102, 205 + i * 150, 22, '#ffffff', 500, 'center');
    });
    x.fillStyle = 'rgba(15,20,30,0.9)'; x.fillRect(0, h - 64, w, 64);
    rr(x, w / 2 - 28, h - 54, 44, 44, 6, '#5aa0ff');
    const d = new Date(); T(x, `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, w - 30, h - 32, 24, '#fff', 500, 'right');
    const nx = 560, ny = 120, nw = 680, nh = 640;
    rr(x, nx, ny, nw, nh, 6, '#fff7b1');
    x.fillStyle = '#fbe36a'; x.fillRect(nx, ny, nw, 56);
    T(x, 'Sticky Notes', nx + 24, ny + 29, 26, '#5c4b00', 600);
    ['Things to remember:', '- Biscuit to the vet, Thurs 4pm', '- Change my password', '- Server room door code:'].forEach((l, i) => fitT(x, l, nx + 40, ny + 110 + i * 64, nw - 80, 38, '#2a2a2a', 400, 'left', HAND));
    fitT(x, `2nd digit  =  ${A.CODE[1]}`, nx + 110, ny + 400, nw - 150, 64, '#c3262c', 700, 'left', HAND);
    fitT(x, "(don't tell Alex!)", nx + 110, ny + 480, nw - 150, 34, '#2a2a2a', 400, 'left', HAND);
    if (now() - S2.unlockAt < 6) {
      rr(x, w - 600, 100, 560, 110, 10, 'rgba(20,24,32,0.92)');
      T(x, 'Welcome back, Sam', w - 570, 138, 30, '#ffffff', 600);
      T(x, 'Never base passwords on personal facts!', w - 570, 178, 24, '#c7d6ea');
    }
  }

  // ================================================================== 3. cipher wheel
  const S3 = { shift: 0, hover: null, coded: '', plain: '' };
  const WS = 800, WX = 40, WY = 120, WC = WS / 2; // wheel canvas size and position
  const wheelCanvas = document.createElement('canvas'); wheelCanvas.width = wheelCanvas.height = WS;
  const setShift = (k) => { S3.shift = (k + 26) % 26; room.setWheel(S3.shift); sfx.click(); };
  const ringAt = (p) => {
    const dx = p[0] - (WX + WC), dy = p[1] - (WY + WC), r = Math.hypot(dx, dy) / WS;
    const i = ((Math.round((Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI * 2) * 26) % 26) + 26) % 26;
    if (r > A.WHEEL.inner && r <= A.WHEEL.mid) return { ring: 'inner', i };
    if (r > A.WHEEL.mid && r <= A.WHEEL.outer + 0.02) return { ring: 'outer', i };
    return null;
  };
  const wheel = withToast({
    key(e) {
      if (e.key === 'ArrowLeft') setShift(S3.shift - 1);
      else if (e.key === 'ArrowRight') setShift(S3.shift + 1);
      else if (/^[a-zA-Z]$/.test(e.key)) decode((e.key.toUpperCase().charCodeAt(0) - 65 - S3.shift + 26) % 26);
    },
    move(p) { const r = ringAt(p); S3.hover = r ? r.i : null; },
    clickAt(p) {
      const r = ringAt(p);
      if (!r) return;
      if (r.ring === 'outer') { say('That is the OUTER ring (plain letters). Click the amber CODED letters on the inner ring.', '#8a5a00', 5); sfx.error(); return; }
      decode(r.i);
    },
    draw(x, ui, w, h) {
      x.fillStyle = '#1a140d'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Caesar cipher wheel', '#2b2116', '#f1e6cc', "on Alex's desk");
      A.drawCipherWheel(wheelCanvas.getContext('2d'), WS, WS, S3.shift, S3.hover);
      x.drawImage(wheelCanvas, WX, WY);
      const X0 = 900;
      // legend
      rr(x, X0, 100, 660, 70, 10, '#f1e6cc'); T(x, 'A', X0 + 40, 136, 40, '#1d2b55', 800, 'center');
      fitT(x, 'OUTER ring = PLAIN letter', X0 + 80, 136, 560, 30, '#1d2b55', 700);
      rr(x, X0, 180, 660, 70, 10, '#1d2f45'); T(x, 'A', X0 + 40, 216, 40, '#ffb020', 800, 'center');
      fitT(x, 'INNER ring = CODED letter', X0 + 80, 216, 560, 30, '#ffb020', 700);
      // key
      T(x, 'Key', X0, 320, 34, '#c9a85c', 700);
      button(x, ui, X0 + 100, 270, 110, 100, '', 'left', () => setShift(S3.shift - 1), { bg: '#3a2e20', hover: '#5a4630' });
      tri(x, X0 + 152, 320, 24, -1, '#f1e6cc');
      T(x, String(S3.shift), X0 + 290, 322, 96, '#ffffff', 800, 'center');
      button(x, ui, X0 + 370, 270, 110, 100, '', 'right', () => setShift(S3.shift + 1), { bg: '#3a2e20', hover: '#5a4630' });
      tri(x, X0 + 428, 320, 24, 1, '#f1e6cc');
      wrap(x, '1. Set the key with the arrows.\n2. Click each CODED letter on the amber inner ring, in order.\n3. Your decoded message builds up below.', X0, 410, 660, 27, 40, '#f1e6cc');
      // decoder
      rr(x, X0, 560, 660, 340, 14, '#2b2116', '#5a4630', 2);
      T(x, 'Coded letters clicked:', X0 + 30, 605, 26, '#c9a85c', 600);
      x.letterSpacing = '14px'; T(x, S3.coded || '—', X0 + 30, 660, 52, '#ffb020', 800); x.letterSpacing = '0px';
      T(x, 'Decoded message:', X0 + 30, 730, 26, '#c9a85c', 600);
      x.letterSpacing = '14px'; T(x, S3.plain || '—', X0 + 30, 800, 72, '#ffffff', 800); x.letterSpacing = '0px';
      button(x, ui, X0 + 470, 830, 160, 54, 'Clear', 'clear', () => { S3.coded = S3.plain = ''; sfx.click(); }, darkBtn({ size: 26 }));
      if (S3.hover !== null) {
        const p = String.fromCharCode(65 + S3.hover), q = String.fromCharCode(65 + (S3.hover + S3.shift) % 26);
        T(x, `coded ${q}  →  plain ${p}`, WX + WC, h - 40, 34, '#ffb020', 700, 'center');
      }
    },
  });
  function decode(i) {
    if (S3.coded.length >= 12) { S3.coded = S3.plain = ''; }
    S3.coded += String.fromCharCode(65 + (i + S3.shift) % 26);
    S3.plain += String.fromCharCode(65 + i);
    sfx.key();
  }

  // ================================================================== look-only views
  const view = (title, sub, c, maxW = 1520, maxH = 900, extra) => ({
    draw(x, ui, w, h) {
      x.fillStyle = '#15181d'; x.fillRect(0, 0, w, h);
      titleBar(x, w, title, '#1f2328', '#ffffff', sub);
      const k = Math.min(maxW / c.width, maxH / c.height), dw = c.width * k, dh = c.height * k;
      x.drawImage(c, extra ? 60 : (w - dw) / 2, 72 + (h - 72 - dh) / 2, dw, dh);
      if (extra) extra(x, ui, w, h);
    },
  });
  const whiteboard = view('Whiteboard', 'back wall', offscreen(2000, 1200, A.drawWhiteboard));
  const photo = view('Photo frame', "on Sam's desk", offscreen(800, 620, A.drawPhoto), 1300, 880);
  const cert = view('Certificate', "on the wall above Sam's desk", offscreen(1200, 860, A.drawCert), 1300, 880);
  const notice = view('Notice board', 'above the filing cabinet', offscreen(1600, 1000, A.drawNotice));
  const printer = view('Printer', 'a page left in the output tray', offscreen(850, 1100, A.drawPrintout), 900, 880, (x) => {
    rr(x, 800, 200, 740, 560, 14, '#20252c');
    wrap(x, 'Ransomware often prints its ransom note on every printer it can reach.\n\nThe printer logs which computer sent each job. Check the footer of this page.', 840, 260, 660, 32, 46, '#e8ecf0');
  });
  const tv = view('TV', 'News 24, live', offscreen(1, 1, () => {}), 1, 1, (x, ui, w, h) => {
    const c = room.tvT.userData.canvas; x.drawImage(c, 60, 110, 760, 428);
    T(x, 'Ransomware attack hits UK firms', 880, 150, 40, '#ffffff', 800);
    wrap(x, 'Businesses across the UK are dealing with a wave of ransomware this morning.\n\nThe National Cyber Security Centre says the first job is to cut infected computers off the network. "Infected machines usually phone home to the criminals\' servers at regular intervals — you can often spot them in your firewall logs," a spokesperson said.\n\nVictims are urged not to pay the ransom.', 880, 220, 660, 27, 38, '#d6dde6');
  });

  // ================================================================== USB stick (baiting)
  const usbView = offscreen(700, 300, (x) => {
    rr(x, 40, 90, 500, 140, 24, '#1d4fb8'); rr(x, 540, 120, 120, 80, 6, '#c9ced4');
    x.fillStyle = '#7c838a'; x.fillRect(570, 140, 26, 16); x.fillRect(610, 140, 26, 16);
    const lab = offscreen(256, 96, A.drawUSB); x.drawImage(lab, 90, 110, 400, 100);
  });
  const usb = {
    draw(x, ui, w, h) {
      x.fillStyle = '#15181d'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'USB stick', '#1f2328', '#ffffff', 'left on the windowsill');
      x.drawImage(usbView, 80, 150);
      if (!G.usb) {
        wrap(x, 'Someone has left a USB stick on the windowsill, labelled "PAYROLL 2024 — CONFIDENTIAL". It might show who it belongs to... What do you do?', 860, 170, 680, 32, 46, '#e8ecf0');
        button(x, ui, 860, 480, 680, 110, "Plug it into Sam's PC to have a look", 'plug', () => chooseUSB('plugged'), darkBtn({ size: 30 }));
        button(x, ui, 860, 620, 680, 110, 'Hand it in to IT Security, unopened', 'hand', () => chooseUSB('handed'), darkBtn({ size: 30 }));
      } else if (G.usb === 'plugged') {
        T(x, 'BAITING ATTACK!', 860, 200, 54, '#ff5a5a', 800);
        wrap(x, 'The stick ran a hidden program as soon as it was plugged in, and the malware spread even faster. −60 seconds.\n\nAttackers leave infected USB sticks lying around with tempting labels. Never plug in a stick you found — hand it to IT.', 860, 280, 680, 30, 44, '#e8ecf0');
      } else {
        T(x, 'GOOD CALL  (+30 seconds)', 860, 200, 50, '#4dff7f', 800);
        wrap(x, 'IT Security checked it safely: it was loaded with malware. This is called a baiting attack.\n\nNever plug in a USB stick you found, however tempting the label.', 860, 280, 680, 30, 44, '#e8ecf0');
      }
    },
  };
  function chooseUSB(c) {
    G.usb = c; room.setUSB(false);
    if (c === 'plugged') { sfx.usbPlug(); setTimeout(() => sfx.error(), 600); G.penalty(60); } else { sfx.good(); G.addTime(30); }
  }

  // ================================================================== hints and voicemail phone
  const HINTS = [
    ['inbox', "Alex's inbox", ['Check who each email is really from — look at the address, not just the name. Point at links to see where they go.', 'Two emails are fakes: one pretending to be Microsoft and one pretending to be the boss. Open each and press Report phishing.']],
    ['pc', "Sam's PC", ["The password hint mentions a best friend and a start date. Look around Sam's desk and the wall above it.", 'Best friend: the dog in the photo. Start year: the certificate. Type the name then the year.']],
    ['wb', 'Whiteboard code', ['The 3rd digit is in a Caesar cipher (Julius Caesar). Use the cipher wheel on Alex\'s desk in the open office.', 'Set the key to 3, then click V, H, Y, H, Q on the amber INNER ring. The answer is a number word.']],
    ['door', 'The door', ['Three digits, in order: inbox = 1st, Sam\'s PC = 2nd, whiteboard = 3rd.', 'Wrong codes cost 30 seconds, so get all three first.']],
    ['usb', 'Anything left lying around?', ['Check the windowsills in the meeting room. Before you do anything with what you find, read the notice board by the printer.', 'Never plug in a USB stick you found. Hand it in to IT Security.']],
    ['kill', 'The kill switch', ['The attack monitor in the server room shows the firewall log. One internal IP keeps contacting the same outside address every 30 seconds.', 'It\'s 10.0.4.23. The asset register on the notice board (kitchen and printer room) says which machine that is.']],
  ];
  globalThis.__REMOTE_HINTS = HINTS;
  const VOICEMAIL = "Hi, it's Alex. I'm stuck on a train and I've just seen the alert. We've got ransomware! Someone needs to get into the server room and use the kill switch to cut the infected machine off the network. The door code is split three ways. IT Security will send the first digit once the phishing in my inbox is dealt with. Sam has the second digit on their PC. And the third is on the whiteboard, encrypted the usual way. Oh, and don't plug in anything you find lying around. Good luck!";
  const S5 = { tab: 'voicemail', played: false, sel: 'alex1', heard: new Set() };
  const MSG = {
    alex1: { from: 'Alex Morgan (mobile)', time: 'Today, 09:13', text: VOICEMAIL },
    alex2: { from: 'Alex Morgan (mobile)', time: 'Just now', text: "It's Alex again. I can see the encryption spreading on my phone. Remember, the door code is three digits: one from IT Security, one from Sam's computer, and one from the whiteboard. Please hurry!" },
  };
  const phone = {
    draw(x, ui, w, h) {
      x.fillStyle = '#eef1f5'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Desk phone', '#1d2b55', '#ffffff', 'ext. 4357 (HELP)');
      [['voicemail', (() => { const n = host.messages().filter((k) => !S5.heard.has(k)).length; return n ? `Voicemail (${n} new)` : 'Voicemail'; })()], ['hints', 'Helpdesk hints']].forEach(([id, label], i) => {
        const on = S5.tab === id;
        button(x, ui, 40 + i * 340, 92, 320, 64, label, 'tab' + id, () => { S5.tab = id; sfx.click(); }, { bg: on ? '#1d2b55' : '#dfe5ee', hover: on ? '#1d2b55' : '#cfd8e6', fg: on ? '#fff' : '#1d2b55', hoverFg: on ? '#fff' : '#1d2b55', size: 26 });
      });
      if (S5.tab === 'voicemail') {
        const msgs = host.messages();
        if (!msgs.includes(S5.sel)) S5.sel = msgs[0];
        msgs.forEach((id, i) => {
          const y = 180 + i * 150, on = S5.sel === id, m = MSG[id];
          const hv = ui.region(40, y, 470, 134, 'msg' + id, () => { S5.sel = id; sfx.click(); });
          rr(x, 40, y, 470, 134, 14, on ? '#1d2b55' : hv ? '#e3e9f2' : '#ffffff', on ? null : '#d0d6de', 2);
          fitT(x, m.from, 66, y + 44, 420, 28, on ? '#ffffff' : '#1d2b55', 700);
          T(x, m.time, 66, y + 90, 24, on ? '#cfd8e6' : '#5b6470', 400);
          if (!S5.heard.has(id)) { rr(x, 400, y + 72, 90, 36, 18, '#c3262c'); T(x, 'NEW', 445, y + 91, 20, '#fff', 700, 'center'); }
        });
        const id = S5.sel, m = MSG[id], playing = sfx.speakingId === id;
        rr(x, 540, 180, w - 580, 780, 14, '#ffffff', '#d0d6de', 2);
        fitT(x, `${m.from}  ·  ${m.time}`, 580, 230, 640, 30, '#1d2b55', 700);
        button(x, ui, w - 360, 200, 280, 64, playing ? 'Stop' : 'Play message', 'play', () => {
          sfx.click();
          if (playing) host.stopMsg(); else { S5.heard.add(id); S5.played = true; host.playMsg(id); }
        }, playing ? { bg: '#a4262c', hover: '#c3262c', fg: '#fff', hoverFg: '#fff', size: 26 } : { bg: '#1e7a3a', hover: '#27a04c', fg: '#fff', hoverFg: '#fff', size: 26 });
        wrap(x, '"' + m.text + '"', 580, 320, w - 660, 30, 44, '#2a2a2a', 400, UI);
      } else {
        HINTS.forEach(([id, name, hs], i) => {
          const cx = 40 + (i % 3) * 513, cy = 176 + Math.floor(i / 3) * 400, cw = 493, ch = 384;
          rr(x, cx, cy, cw, ch, 14, '#ffffff', '#d0d6de', 2);
          const done = (id === 'inbox' && G.solved.inbox) || (id === 'pc' && G.solved.pc) || (id === 'door' && G.doorOpen) || (id === 'usb' && G.usb) || (id === 'kill' && G.solved.kill);
          T(x, name, cx + 24, cy + 38, 30, '#1d2b55', 700);
          if (done) { rr(x, cx + cw - 130, cy + 18, 110, 40, 20, '#dff6dd'); T(x, 'Done', cx + cw - 75, cy + 39, 22, '#107c10', 700, 'center'); }
          let y = cy + 74;
          hs.forEach((txt, k) => {
            const key = id + k;
            if (G.hints.has(key)) { y += wrap(x, `${k + 1}. ${txt}`, cx + 24, y + 16, cw - 48, 22, 29, '#2a2a2a') * 29 + 14; }
            else if (k === 0 || G.hints.has(id + (k - 1))) { button(x, ui, cx + 24, y, 220, 56, `Show hint ${k + 1}`, 'h' + key, () => { G.hints.add(key); sfx.click(); }, { bg: '#e8eef7', hover: '#d0dcf0', fg: '#1d2b55', size: 24 }); y += 70; }
          });
        });
        T(x, `Hints used: ${G.hints.size}`, w - 40, h - 26, 22, '#5b6470', 500, 'right');
      }
    },
  };

  // ================================================================== door keypad
  const S4 = { entry: '', state: '', msg: 'Enter the 3-digit code' };
  function press(k) {
    if (G.over || G.doorOpen) return;
    sfx.key();
    if (k === 'C') S4.entry = '';
    else if (k === 'OK') return checkCode();
    else if (S4.entry.length < 3) S4.entry += k;
    S4.state = ''; S4.msg = 'Enter the 3-digit code';
    room.setKeypad(S4.entry, '');
  }
  function checkCode() {
    if (S4.entry.length < 3) { S4.msg = 'The code has 3 digits'; return; }
    if (S4.entry === A.CODE.join('')) { S4.state = 'ok'; S4.msg = 'ACCESS GRANTED'; room.setKeypad(S4.entry, 'ok'); G.openDoor(); return; }
    S4.state = 'bad'; S4.msg = 'ACCESS DENIED  (−30 seconds)'; sfx.error(); G.penalty(30);
    room.setKeypad(S4.entry, 'bad'); S4.entry = '';
    setTimeout(() => { if (S4.state === 'bad') { S4.state = ''; S4.msg = 'Enter the 3-digit code'; room.setKeypad('', ''); } }, 2500);
  }
  const keypad = {
    key(e) { if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace' || e.key === 'Delete') press('C'); else if (e.key === 'Enter') press('OK'); },
    draw(x, ui, w, h) {
      x.fillStyle = '#7d838a'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < h; i += 3) { x.fillStyle = `rgba(255,255,255,${(i * 7919 % 13) / 300})`; x.fillRect(0, i, w, 1); }
      titleBar(x, w, 'Server room door', '#2a2e33', '#ffffff', 'keypad');
      rr(x, 120, 140, 600, 160, 16, '#0c1a10', '#2a2e33', 6);
      const col = S4.state === 'ok' ? '#5dff8a' : S4.state === 'bad' ? '#ff4d4d' : '#9dffb0';
      T(x, S4.state === 'bad' ? 'DENIED' : S4.state === 'ok' ? 'OPEN' : S4.entry.padEnd(3, '_').split('').join(' '), 420, 224, 96, col, 700, 'center', MONO);
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].forEach((k, i) => {
        const bx = 120 + (i % 3) * 210, by = 340 + Math.floor(i / 3) * 150;
        button(x, ui, bx, by, 180, 128, k, 'k' + k, () => press(k), { bg: k === 'OK' ? '#1e5b2e' : k === 'C' ? '#5b1e1e' : '#2d3136', hover: k === 'OK' ? '#2b8a44' : k === 'C' ? '#8a2b2b' : '#454b52', fg: '#ffffff', hoverFg: '#ffffff', size: 56, border: '#1a1c1f' });
      });
      rr(x, 860, 140, 660, 400, 16, 'rgba(20,22,26,0.85)');
      T(x, S4.msg, 1190, 210, 38, col, 700, 'center');
      wrap(x, 'Click the digits, then OK.\nC clears your entry.\n\nEach wrong code takes 30 seconds off the clock.', 900, 290, 590, 28, 40, '#d9dde2');
      x.fillStyle = S4.state === 'ok' ? '#2bff6a' : '#ff2222';
      x.beginPath(); x.arc(1460, 660, 24, 0, 7); x.fill();
      T(x, S4.state === 'ok' ? 'Unlocked' : 'Locked', 1420, 660, 30, '#ffffff', 600, 'right');
    },
  };

  // ================================================================== server rack: attack monitor + firewall log
  const LOG = [
    ['09:10:02', '10.0.4.11', '13.107.42.14', '443', 'ALLOW'], ['09:10:05', '10.0.4.23', A.C2, '4444', 'ALLOW'],
    ['09:10:09', '10.0.4.12', '10.0.4.5', '445', 'ALLOW'], ['09:10:17', '10.0.4.40', '10.0.4.5', '445', 'ALLOW'],
    ['09:10:21', '10.0.4.31', '142.250.180.14', '443', 'ALLOW'], ['09:10:35', '10.0.4.23', A.C2, '4444', 'ALLOW'],
    ['09:10:41', '10.0.4.12', '10.0.4.1', '53', 'ALLOW'], ['09:10:52', '10.0.4.60', '10.0.4.5', '554', 'ALLOW'],
    ['09:11:05', '10.0.4.23', A.C2, '4444', 'ALLOW'], ['09:11:12', '10.0.4.11', '52.97.146.2', '443', 'ALLOW'],
    ['09:11:20', '203.0.113.9', '10.0.4.5', '3389', 'BLOCK'], ['09:11:35', '10.0.4.23', A.C2, '4444', 'ALLOW'],
    ['09:11:48', '10.0.4.31', '10.0.4.5', '445', 'ALLOW'], ['09:12:05', '10.0.4.23', A.C2, '4444', 'ALLOW'],
  ];
  const S6 = { sel: -1 };
  const rack = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#05080b'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Attack monitor', '#140b0b', '#ff8080', 'server rack');
      const frac = G.started ? Math.max(0, Math.min(1, 1 - G.left / G.total)) : 0;
      T(x, 'RANSOMWARE: encrypting the file server', 40, 112, 34, '#ff4d4d', 800, 'left', MONO);
      rr(x, 40, 138, w - 80, 44, 8, '#1a0d0d', '#ff4d4d', 2);
      rr(x, 43, 141, Math.max(0, (w - 86) * frac), 38, 6, '#c3262c');
      T(x, `${Math.floor(frac * 100)}% encrypted  ·  ${fmt(G.left)} until complete`, w / 2, 161, 24, '#ffffff', 700, 'center', MONO);
      T(x, 'FIREWALL LOG', 40, 222, 28, '#3ad1ff', 800, 'left', MONO);
      const cols = [40, 210, 420, 720, 840];
      ['Time', 'Source', 'Destination', 'Port', 'Action'].forEach((t, i) => T(x, t, cols[i], 262, 24, '#7fb8c9', 700, 'left', MONO));
      LOG.forEach((r, k) => {
        const y = 300 + k * 47;
        const hv = ui.region(30, y - 22, 960, 46, 'r' + k, () => { S6.sel = S6.sel === k ? -1 : k; sfx.click(); });
        if (S6.sel === k) { x.fillStyle = 'rgba(255,176,32,0.25)'; x.fillRect(30, y - 22, 960, 46); } else if (hv) { x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(30, y - 22, 960, 46); }
        r.forEach((t, i) => T(x, t, cols[i], y, 24, i === 4 ? (t === 'BLOCK' ? '#ff6b6b' : '#7dffa6') : '#d6e4ea', 400, 'left', MONO));
      });
      rr(x, 1030, 210, 530, 720, 14, '#0d1418', '#3ad1ff', 2);
      wrap(x, 'MISSION\n\nGet into the server room and use the kill switch to cut the INFECTED machine off the network.\n\nInfected computers "phone home" to the attacker\'s server again and again. Which internal (10.0.4.x) address keeps doing that?\n\nThen work out which machine has that address.', 1060, 260, 470, 25, 35, '#bfefff');
      T(x, 'Click a row to highlight it', 40, h - 30, 22, '#5f7a85', 400, 'left');
    },
  };

  // ================================================================== kill switch console (inside the server room)
  const S7 = { wrong: new Set(), done: false };
  const kill = withToast({
    draw(x, ui, w, h) {
      x.fillStyle = '#040a07'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Kill switch', '#0b1f14', '#9dffb0', 'network isolation console');
      T(x, 'ISOLATE THE INFECTED MACHINE', 60, 130, 46, '#9dffb0', 800, 'left', MONO);
      wrap(x, 'Cutting the right machine off the network stops the ransomware. Isolating the wrong one costs 60 seconds.', 60, 190, 1480, 28, 38, '#bfe8cc');
      A.ASSETS.forEach(([name], i) => {
        const cx = 60 + (i % 2) * 750, cy = 260 + Math.floor(i / 2) * 150, cw = 720, ch = 130;
        const wrong = S7.wrong.has(name), right = S7.done && name === A.INFECTED;
        rr(x, cx, cy, cw, ch, 12, right ? '#0f3a1e' : wrong ? '#1a1a1a' : '#0c1a12', right ? '#4dff7f' : '#1f4a2e', 2);
        x.fillStyle = right ? '#4dff7f' : wrong ? '#666' : '#2bff6a'; x.beginPath(); x.arc(cx + 40, cy + 65, 14, 0, 7); x.fill();
        T(x, name, cx + 76, cy + 50, 36, wrong ? '#777' : '#e8fff0', 800, 'left', MONO);
        T(x, right ? 'ISOLATED — infection stopped' : wrong ? 'isolated — was not infected' : 'online', cx + 76, cy + 95, 24, right ? '#4dff7f' : wrong ? '#888' : '#7fbf95', 500);
        if (!wrong && !S7.done) button(x, ui, cx + cw - 230, cy + 30, 200, 70, 'ISOLATE', 'iso' + i, () => isolate(name), { bg: '#5b1e1e', hover: '#8a2b2b', fg: '#fff', hoverFg: '#fff', size: 28, weight: 800 });
      });
    },
  });
  function isolate(name) {
    if (S7.done || G.over) return;
    if (name === A.INFECTED) { S7.done = true; G.solved.kill = true; sfx.good(); setTimeout(() => G.win(), 1200); return; }
    S7.wrong.add(name); sfx.error(); G.penalty(60);
    say(`${name} wasn't infected. The ransomware is still spreading. −60 seconds.`, '#a4262c');
  }

  // ================================================================== intro / win / lose / facilitator menu / calibration
  const intro = {
    noClose: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#0b0d10'; x.fillRect(0, 0, w, h);
      drawLogo(x, 40, 26, 200);
      x.fillStyle = '#c3262c'; x.fillRect(0, 0, w, 12);
      T(x, 'LOCKDOWN', w / 2, 100, 104, '#ff4040', 800, 'center');
      T(x, 'HEAD OFFICE', w / 2, 172, 40, '#ffb020', 700, 'center');
      T(x, 'Northgate Tech  ·  head office  ·  09:14', w / 2, 222, 28, '#9aa4ae', 400, 'center');
      wrap(x, 'Ransomware is spreading through the company network. The kill switch is in the server room, but the door is locked and the IT team are out.\nSearch the office, crack the 3-digit door code, get into the server room and cut the infected machine off the network before every file is encrypted.', w / 2, 285, 1300, 29, 40, '#e8ecf0', 400, UI, 'center');
      rr(x, 160, 470, 1280, 280, 14, '#161a20');
      wrap(x, 'Walk round the building: click a sign over a doorway, a spot on the floor, or anything you can see and you walk over to it. The Move pad on the Surface walks you too.\nStart with the voicemail on Alex\'s desk phone in the open office. The same phone has hints if you get stuck.\nKeep an eye out for anything left lying around, and keep your ears open.', w / 2, 515, 1180, 27, 44, '#c9d2db', 400, UI, 'center');
      button(x, ui, w / 2 - 210, 780, 420, 110, `START  (${fmt(G.total)})`, 'start', () => { sfx.unlock(); sfx.good(); G.start(); }, { bg: '#1e7a3a', hover: '#27a04c', fg: '#ffffff', hoverFg: '#ffffff', size: 46, weight: 800, r: 16 });
      T(x, 'Facilitator menu: click any wall clock', w - 40, h - 54, 22, '#7a8590', 400, 'right');
    },
  };
  const again = (x, ui, w, h, col) => button(x, ui, w / 2 - 180, h - 120, 360, 90, 'Play again', 'again', () => host.restart(), { bg: col, hover: '#ffffff', fg: '#000', size: 34, weight: 800, r: 14 });
  const win = {
    draw(x, ui, w, h) {
      x.fillStyle = '#07140b'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#2bd95a'; x.fillRect(0, 0, w, 12);
      T(x, 'RANSOMWARE STOPPED', w / 2, 105, 88, '#4dff7f', 800, 'center');
      T(x, `${A.INFECTED} isolated with ${fmt(G.left)} to spare`, w / 2, 185, 36, '#d6ffe0', 500, 'center');
      const stats = [['Time taken', fmt(G.elapsed)], ['Hints used', String(G.hints.size)], ['Penalties', G.penalties ? `${G.penalties}s` : 'none'], ['USB stick', G.usb === 'handed' ? 'handed in' : G.usb === 'plugged' ? 'plugged in!' : 'not found']];
      stats.forEach(([k, v], i) => {
        const cx = 230 + i * 380;
        rr(x, cx - 170, 240, 340, 140, 14, '#0f2416');
        T(x, k, cx, 282, 26, '#8fd6a2', 500, 'center');
        T(x, v, cx, 340, 44, '#ffffff', 700, 'center');
      });
      T(x, 'What you practised', 120, 440, 34, '#4dff7f', 700);
      let by = 495;
      ['Phishing: check the real sender, point at links before clicking, be wary of urgency and secrecy.', 'Passwords: never base them on facts people can find out, like pets and dates.', 'Encryption: a Caesar cipher is easy to break; real encryption uses keys far too big to guess.', 'Baiting: never plug in a USB stick you found.', 'Incident response: use logs to find the infected machine, then isolate it fast.'].forEach((t) => { by += wrap(x, '•  ' + t, 120, by, 1360, 27, 36, '#e8f5ec') * 36 + 12; });
      again(x, ui, w, h, '#4dff7f');
    },
  };
  const lose = {
    draw(x, ui, w, h) {
      x.fillStyle = '#140707'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c3262c'; x.fillRect(0, 0, w, 12);
      T(x, 'TOO LATE', w / 2, 130, 120, '#ff4040', 800, 'center');
      T(x, 'The ransomware encrypted every file on the network.', w / 2, 240, 38, '#ffd6d6', 500, 'center');
      const got = [['Phishing', G.solved.inbox], ["Sam's password", G.solved.pc], ['Door opened', G.doorOpen], ['Machine isolated', G.solved.kill]];
      got.forEach(([k, v], i) => {
        const cx = 230 + i * 380;
        rr(x, cx - 170, 310, 340, 120, 14, v ? '#0f2416' : '#2a0f0f');
        T(x, k, cx, 350, 28, '#ffffff', 600, 'center');
        T(x, v ? 'Done' : 'Not done', cx, 395, 26, v ? '#4dff7f' : '#ff8080', 700, 'center');
      });
      wrap(x, 'In a real attack every minute counts. That\'s why organisations practise their incident response — so have another go!', w / 2, 520, 1200, 32, 44, '#e8d0d0', 400, UI, 'center');
      again(x, ui, w, h, '#ff8080');
    },
  };
  const S8 = { confirm: null, answers: false };
  const menu = {
    live: true,
    draw(x, ui, w, h) {
      x.fillStyle = '#101418'; x.fillRect(0, 0, w, h);
      titleBar(x, w, 'Facilitator menu', '#1f2328', '#ffc040', 'for the person running the session');
      T(x, `Time left ${fmt(G.left)}${host.isPaused() ? '  (PAUSED)' : ''}`, 60, 130, 36, '#ffffff', 700);
      const B = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 180 + Math.floor(i / 2) * 120, 350, 96, label, id, fn, darkBtn({ size: 26, ...st }));
      B(0, host.isPaused() ? 'Resume timer' : 'Pause timer', 'pause', () => host.togglePause());
      B(1, 'Add 5 minutes', 'add', () => { G.left += 300; sfx.click(); });
      B(2, host.isMuted() ? 'Sound: OFF' : 'Sound: ON', 'mute', () => host.toggleMute());
      B(3, S8.confirm === 'restart' ? 'Click again to restart' : 'Restart game', 'restart', () => { if (S8.confirm === 'restart') host.restart(); else S8.confirm = 'restart'; }, S8.confirm === 'restart' ? { bg: '#8a2b2b', hover: '#a83333' } : {});
      B(4, S8.answers ? 'Hide answers' : S8.confirm === 'ans' ? 'Click again to show' : 'Show answers', 'ans', () => { if (S8.answers) S8.answers = false; else if (S8.confirm === 'ans') { S8.answers = true; S8.confirm = null; } else S8.confirm = 'ans'; });
      // ---- sound
      const a = sfx.info();
      T(x, 'Sound', 60, 548, 30, '#ffc040', 700);
      fitT(x, a.started ? `${a.layout} · browser reports ${a.channels} channels · turned ${a.turn > 0 ? '+' : ''}${a.turn}°` : 'Sound starts after the first click', 170, 549, 600, 22, '#9fb0bf', 400);
      const S = (i, label, id, fn, st = {}) => button(x, ui, 60 + (i % 2) * 380, 580 + Math.floor(i / 2) * 96, 350, 84, label, id, fn, darkBtn({ size: 24, ...st }));
      S(0, `Speakers: ${a.setting === 'auto' ? 'Auto (' + a.layout + ')' : a.layout}`, 'spk', () => { sfx.cycleLayout(); sfx.click(); });
      S(1, host.audioStatus() || 'Speaker test', 'spktest', () => host.speakerTest(), host.audioStatus() ? { bg: '#1e5a8a', hover: '#1e5a8a' } : {});
      S(2, '◀  Turn sound 15°', 'turnL', () => { sfx.turn(-15); host.directionPing(); });
      S(3, 'Turn sound 15°  ▶', 'turnR', () => { sfx.turn(15); host.directionPing(); });
      S(4, 'Direction test', 'dirtest', () => host.directionTest());
      S(5, `Music: ${sfx.levelPct('music')}%`, 'vmusic', () => { sfx.cycleLevel('music'); sfx.click(); });
      S(6, `Room sounds: ${sfx.levelPct('amb')}%`, 'vamb', () => { sfx.cycleLevel('amb'); sfx.click(); });
      S(7, `Effects and voices: ${sfx.levelPct('fx')}%`, 'vfx', () => { sfx.cycleLevel('fx'); sfx.cycleLevel('voice'); sfx.click(); });
      rr(x, 820, 110, 740, 840, 14, '#161b21');
      if (S8.answers) {
        const ans = [['Inbox', 'Report Microsoft 365 + Dan Hughes emails → digit 4'], ["Sam's PC", 'Password biscuit2019 → digit 8'], ['Whiteboard', 'VHYHQ, key 3 → SEVEN → digit 7'], ['Door', 'Code 487'], ['USB', 'Hand it in (+30s); plugging in costs 60s'], ['Kill switch', '10.0.4.23 beacons to ' + A.C2 + ' → RECEPTION-PC']];
        ans.forEach(([k, v], i) => { T(x, k, 850, 170 + i * 120, 28, '#ffc040', 700); wrap(x, v, 850, 210 + i * 120, 680, 24, 30, '#e8ecf0'); });
      } else wrap(x, 'Progress\n\nPhishing: ' + (G.solved.inbox ? 'done' : '—') + '\nSam\'s PC: ' + (G.solved.pc ? 'done' : '—') + '\nDoor: ' + (G.doorOpen ? 'open' : 'locked') + '\nUSB: ' + (G.usb || '—') + '\nKill switch: ' + (G.solved.kill ? 'done' : '—') + '\nHints used: ' + G.hints.size, 850, 170, 680, 30, 44, '#c9d2db');
    },
    onClose() { S8.confirm = null; },
  };
  return { inbox, lock, wheel, whiteboard, photo, cert, notice, printer, tv, usb, phone, keypad, rack, kill, intro, win, lose, menu, say };
}
