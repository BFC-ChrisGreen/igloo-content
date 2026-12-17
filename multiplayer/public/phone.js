'use strict';
const el = id => document.getElementById(id);
const roomInput = el('room');
const nameInput = el('name');
const controls = ['left', 'right', 'boost'];
let socket, room, name, token, id, retry, timer, reconnects = 0;
function read(key) {
  try { return localStorage.getItem(key) || ''; } catch { return ''; }
}
function persist(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Private browsing can disable storage. */ }
}
function text(key, value) {
  if (el(key).textContent !== value) el(key).textContent = value;
}
function status(label, style) {
  text('connection', label);
  el('connection').className = style;
}
function enable(active, charged = false) {
  for (const key of controls) {
    const disabled = !active || (key === 'boost' && !charged);
    if (el(key).disabled !== disabled) el(key).disabled = disabled;
  }
}
function renderPad(state, me) {
  text('brand', state.title);
  text('identity', me.name + ' · ' + me.score + ' pts');
  text('assignment', [me.team, me.role].filter(Boolean).join(' / '));
  text('stage', state.paused ? 'Paused' : state.phase === 'playing' ? 'Round ' + state.round :
    state.phase === 'results' ? 'Round over' : 'Ready to play');
  text('hintText', me.hint || 'Watch the Igloo screen.');
  const keys = el('keys');
  const layout = JSON.stringify(state.buttons);
  if (keys.dataset.layout !== layout) {
    keys.dataset.layout = layout;
    keys.replaceChildren();
    for (const action of state.buttons) {
      const b = document.createElement('button');
      b.className = 'control';
      b.textContent = action;
      bindButton(b, action);
      keys.append(b);
    }
  }
  for (const b of keys.children) b.disabled = state.paused || state.phase !== 'playing';
}
function render(state) {
  const me = state.players.find(player => player.id === id);
  if (!me) return;
  document.body.style.setProperty('--racer', me.color);
  if (state.game === 'motion') return window.motionPad.show(state, me, msg => {if(socket?.readyState===1)socket.send(JSON.stringify(msg))});
  if (state.game === 'panel') return window.panelPad.show(state, me, msg => {if(socket?.readyState===1)socket.send(JSON.stringify(msg))});
  if (state.game === 'relay') return window.relayPad.show(state, me, data => {if(socket?.readyState===1)socket.send(JSON.stringify({type:'input', data}))});
  if (state.game === 'buttons') return renderPad(state, me);
  text('playerName', me.name);
  text('points', me.score + (me.score === 1 ? ' point' : ' points'));
  el('arrow').style.transform = 'rotate(' + (me.dir || 0) * 90 + 'deg)';
  const playing = state.phase === 'playing' && me.alive && !state.paused;
  const boost = me.boost ?? 100;
  enable(playing, boost >= 100);
  text('charge', Math.floor(boost) + '%');
  el('meter').style.setProperty('--energy', boost + '%');
  let title = 'Ready to race';
  let hint = 'Watch the wall. Your host will start the round.';
  if (state.paused) {
    title = 'Paused';
    hint = 'Waiting for your host to resume.';
  } else if (state.phase === 'countdown') {
    title = state.countdown > 0 ? String(state.countdown) : 'Go!';
    hint = 'Find your colour on the wall.';
  } else if (playing) {
    title = 'Race live';
    hint = 'Turn from your rider’s point of view.';
  } else if (state.phase === 'playing') {
    title = 'You’re out';
    hint = 'Watch the finish. You’ll be back next round.';
  } else if (state.phase === 'results') {
    const winner = state.players.find(player => player.id === state.winner);
    title = state.winner === id ? 'You won!' : winner ? 'Round over' : 'Draw';
    hint = winner && winner.id !== id ? winner.name + ' won this round.' : 'Stay connected for the next round.';
  }
  text('phase', title);
  text('hint', hint);
}
function showForm(error) {
  window.motionPad?.hide();
  window.panelPad?.hide();
  window.relayPad?.hide();
  clearTimeout(timer);
  clearTimeout(retry);
  const previous = socket;
  socket = null;
  previous?.close();
  document.body.classList.remove('paired');
  el('controller').hidden = true;
  el('pad').hidden = true;
  text('brand','IGLOO GAMES');
  el('entrance').hidden = false;
  roomInput.parentElement.hidden = false;
  status('Controller', '');
  text('message', error);
  el('go').disabled = false;
  enable(false);
}
function connect() {
  clearTimeout(retry);
  clearTimeout(timer);
  const ws = socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  status(id ? 'Reconnecting' : 'Joining', 'wait');
  el('go').disabled = true;
  timer = setTimeout(() => ws.close(), 9000);
  ws.onopen = () => ws.send(JSON.stringify({type:'join', room, name, token}));
  ws.onmessage = event => {
    if (socket !== ws) return;
    const data = JSON.parse(event.data);
    if (data.type === 'error') {
      persist('grid:token:' + room, '');
      showForm(data.message || 'Unable to join. Check the room code.');
    } else if (data.type === 'joined') {
      clearTimeout(timer);
      reconnects = 0;
      id = data.id;
      token = data.token;
      persist('grid:token:' + room, token);
      persist('grid:name', name);
      const url = new URL(location.href);
      url.searchParams.set('room', room);
      history.replaceState(null, '', url);
      document.body.classList.add('paired');
      el('entrance').hidden = true;
      el('controller').hidden = data.game !== 'the-grid';
      el('pad').hidden = data.game !== 'buttons';
      if (data.game === 'motion') text('brand', 'FRUIT FRENZY');
      if (data.game === 'panel') text('brand', 'NEON SHIFT');
      if (data.game === 'relay') text('brand', data.title || 'IGLOO GAMES');
      if (data.game === 'the-grid') text('brand', 'THE GRID');
      status('Room ' + room, 'online');
    } else if (data.type === 'state' && id) {
      render(data);
    } else if (data.type === 'data' && id) {
      window.relayPad?.data(data.data);
    }
  };
  ws.onclose = event => {
    if (socket !== ws) return;
    clearTimeout(timer);
    enable(false);
    for (const b of el('keys').children) b.disabled = true;
    text('stage', 'Reconnecting…');
    if (event.code === 4001) return showForm('You joined on another tab.');
    if (!id) return showForm('Couldn’t connect. Check your connection and try again.');
    status('Reconnecting', 'wait');
    text('phase', 'Hold on');
    text('hint', 'Trying to reconnect to the room…');
    retry = setTimeout(connect, Math.min(500 * 2 ** reconnects++, 5000));
  };
}
function join() {
  room = roomInput.value.trim().toUpperCase();
  name = nameInput.value.trim() || 'Guest ' + (1000 + Math.floor(Math.random() * 9000));
  if (!room) return text('message', 'Enter a room code.');
  id = null;
  token = read('grid:token:' + room);
  text('message', '');
  document.activeElement.blur();
  connect();
}
el('join').addEventListener('submit', event => {
  event.preventDefault();
  if (!el('go').disabled) join();
});
for (const action of controls) bindButton(el(action), action);
function bindButton(button, action) {
  let flash;
  function press() {
    if (button.disabled || socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({type:'input', action}));
    button.classList.add('hit');
    clearTimeout(flash);
    flash = setTimeout(() => button.classList.remove('hit'), 100);
    navigator.vibrate?.(14);
  }
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    press();
  });
  // Keyboard and assistive technology generate clicks without a pointer.
  button.addEventListener('click', event => { if (event.detail === 0) press(); });
}
window.addEventListener('online', () => {
  if (id && socket?.readyState === WebSocket.CLOSED) connect();
});
roomInput.value = (new URLSearchParams(location.search).get('room') || '').trim().toUpperCase();
nameInput.value = read('grid:name');
if (/^[A-Z]{4}$/.test(roomInput.value)) {
  roomInput.parentElement.hidden = true;
  text('connection','Room ' + roomInput.value);
  if (nameInput.value && read('grid:token:' + roomInput.value)) join();
}
