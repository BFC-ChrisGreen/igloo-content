// Neon Shift: the connection to the Igloo Multiplayer service (multiplayer/ in the repo, on Railway).
// The wall hosts a 'panel' room; each phone becomes a role workstation. The wall owns the rules:
// it tells each phone its controls, order card and alert, and gets back {control, value} presses.
/* global __RAILWAY__ */
const KEY = 'neon-shift:room';

export function createNet({ onRoster, onInput, onStatus }) {
  let origin = typeof __RAILWAY__ === 'string' ? __RAILWAY__ : '';
  try { origin = localStorage.getItem('grid-domain') || origin; } catch (e) { /* storage blocked */ }
  if (!/^https:\/\/[a-z0-9-]+\.up\.railway\.app$/.test(origin)) origin = '';
  const q = new URLSearchParams(location.search);
  if (['localhost', '127.0.0.1'].includes(location.hostname) && q.has('test')) origin = 'http://127.0.0.1:3814';
  if (q.get('test-server')) origin = q.get('test-server');

  let ws = null, room = '', token = '', retry = 0, closed = false;
  const N = { status: origin ? 'connecting' : 'off', room: '', joinUrl: '', qrUrl: '', roster: [], error: '' };
  const sent = new Map(); // id -> last message sent, so phones only get changes
  try { const s = JSON.parse(sessionStorage.getItem(KEY) || '{}'); room = s.room || ''; token = s.token || ''; } catch (e) { /* none */ }
  const raw = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  function set(status, error = '') { N.status = status; N.error = error; onStatus && onStatus(N); }

  function connect() {
    if (!origin || closed) return;
    try { ws = new WebSocket(origin.replace(/^http/, 'ws') + '/ws'); } catch (e) { set('off', 'Phone server unavailable'); return; }
    set('connecting');
    ws.onopen = () => { retry = 0; raw({ type: 'host', game: 'panel', title: 'Neon Shift', room, token }); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.type === 'hosted') {
        if (room && room !== m.room) sent.clear();
        room = m.room; token = m.token; N.room = m.room; N.joinUrl = m.joinUrl; N.qrUrl = m.qrUrl;
        try { sessionStorage.setItem(KEY, JSON.stringify({ room, token })); } catch (err) { /* fine */ }
        set('online');
      } else if (m.type === 'state') {
        N.roster = m.players || [];
        N.phase = m.phase;
        onRoster && onRoster(N.roster);
      } else if (m.type === 'input') {
        onInput && onInput(m.id, m.control, m.value);
      } else if (m.type === 'error') {
        if (/Unknown game/.test(m.message)) { closed = true; set('old', 'The phone server needs updating for Neon Shift'); ws.close(); return; }
        if (/origin/.test(m.message)) { closed = true; set('off', 'Phones work from the Igloo Games website'); ws.close(); return; }
        N.error = m.message;
      }
    };
    ws.onclose = () => {
      if (closed) return;
      set(N.room ? 'reconnecting' : 'connecting');
      setTimeout(connect, Math.min(8000, 600 * 2 ** retry++));
    };
    ws.onerror = () => { /* onclose follows */ };
  }
  connect();

  // (getters defined with defineProperties: Object.assign would copy their value once)
  Object.defineProperties(N, {
    origin: { get: () => origin },
    online: { get: () => N.status === 'online' },
  });
  return Object.assign(N, {
    send: raw,
    // per-player updates: only what changed since last time
    player(id, msg) {
      const prev = sent.get(id) || {}, diff = { type: 'player', id };
      let any = false;
      for (const [k, v] of Object.entries(msg)) {
        const j = JSON.stringify(v);
        if (prev[k] !== j) { diff[k] = v; prev[k] = j; any = true; }
      }
      sent.set(id, prev);
      if (any) raw(diff);
    },
    forget() { sent.clear(); },
    statusLine(text) { if (N.lastStatus !== text) { N.lastStatus = text; raw({ type: 'status', text }); } },
    start() { sent.clear(); raw({ type: 'start' }); },
    pause() { raw({ type: 'pause' }); },
    finish() { raw({ type: 'finish' }); },
    lobby() { sent.clear(); raw({ type: 'lobby' }); },
  });
}
