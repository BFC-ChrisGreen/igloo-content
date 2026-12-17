// CONTINUE?: the connection to the Igloo Multiplayer service (multiplayer/ in the repo, on Railway).
// The wall hosts a 'relay' room: it sends each phone small JSON messages and gets JSON back.
// The phone page for this game is multiplayer/public/views/continue.js (built from src/phone.js).
/* global __RAILWAY__ */
const KEY = 'continue:room';

export function createNet({ onRoster, onData, onStatus }) {
  let origin = typeof __RAILWAY__ === 'string' ? __RAILWAY__ : '';
  try { origin = localStorage.getItem('grid-domain') || origin; } catch (e) { /* storage blocked */ }
  if (!/^https:\/\/[a-z0-9-]+\.up\.railway\.app$/.test(origin)) origin = '';
  const q = new URLSearchParams(location.search);
  if (q.get('test-server')) origin = q.get('test-server');
  if (q.get('phones') === '0') origin = '';

  let ws = null, room = '', token = '', retry = 0, closed = false;
  const N = { status: origin ? 'connecting' : 'off', room: '', joinUrl: '', qrUrl: '', roster: [], error: '', phase: 'lobby' };
  try { const s = JSON.parse(sessionStorage.getItem(KEY) || '{}'); room = s.room || ''; token = s.token || ''; } catch (e) { /* none */ }
  const raw = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  function set(status, error = '') { N.status = status; N.error = error; onStatus && onStatus(N); }

  function connect() {
    if (!origin || closed) return;
    try { ws = new WebSocket(origin.replace(/^http/, 'ws') + '/ws'); } catch (e) { set('off', 'Phone server unavailable'); return; }
    set('connecting');
    ws.onopen = () => { retry = 0; raw({ type: 'host', game: 'relay', view: 'continue', title: 'CONTINUE?', room, token }); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.type === 'hosted') {
        room = m.room; token = m.token; N.room = m.room; N.joinUrl = m.joinUrl; N.qrUrl = m.qrUrl;
        try { sessionStorage.setItem(KEY, JSON.stringify({ room, token })); } catch (err) { /* fine */ }
        set('online');
      } else if (m.type === 'state') {
        N.roster = m.players || []; N.phase = m.phase;
        onRoster && onRoster(N.roster);
      } else if (m.type === 'input') {
        if (m.data && typeof m.data === 'object') onData && onData(m.id, m.data);
      } else if (m.type === 'error') {
        if (/Unknown game/.test(m.message)) { closed = true; set('old', 'The phone server needs updating for CONTINUE?'); ws.close(); return; }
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

  Object.defineProperties(N, { origin: { get: () => origin }, online: { get: () => N.status === 'online' } });
  return Object.assign(N, {
    to(id, data) { raw({ type: 'to', id, data }); },
    role(id, role) { raw({ type: 'player', id, role }); },
    start() { raw({ type: 'start' }); },
    finish() { raw({ type: 'finish' }); },
    lobby() { raw({ type: 'lobby' }); },
  });
}
