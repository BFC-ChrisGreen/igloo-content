import { fromLauncher, goHome } from './allgames.js';
import { connectRemote } from './igloo-remote.js';

const byId = id => document.getElementById(id);
const HOME_AT = 'header strong';
if (fromLauncher) {
  const home = document.createElement('button');
  home.id = '__home';
  home.textContent = '◀ All games';
  home.style.cssText = 'width:auto;padding:0 .8rem;white-space:nowrap';
  document.querySelector(HOME_AT).after(home);
  home.closest('header').style.flexWrap = 'wrap';
  let armedUntil = 0;
  home.onclick = () => {
    if (performance.now() < armedUntil) return goHome();
    armedUntil = performance.now() + 4000;
    home.style.background = '#8a2b2b';
    home.textContent = 'Confirm exit';
    setTimeout(() => {
      home.textContent = '◀ All games';
      home.style.background = '';
    }, 4000);
  };
}

// Drive the same visible controls as Cast Mouse, including the local
// rider's pointerdown handlers. Never expose a hidden or disabled action.
const control = id => ['left', 'right', 'boost'].includes(id)
  ? document.querySelector('#controls [data-action="' + id + '"]') : byId(id);
function available(id) {
  const button = control(id);
  return button && !button.disabled && button.getClientRects().length > 0;
}
function press(id) {
  if (!available(id)) return;
  const button = control(id);
  if (button.closest('#controls')) {
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
  } else button.click();
}
function remoteState() {
  const intro = byId('match').hidden;
  const paused = !intro && available('skip');
  const ended = !paused && available('again');
  const actions = [];
  function add(id, label, confirm = false) {
    if (available(id)) actions.push({ id, label, confirm });
  }
  if (intro) {
    add('start', byId('start').textContent);
    add('local', 'Play on this screen');
    add('minus', 'Remove bot');
    add('plus', 'Add bot');
    add('sound', 'Toggle sound');
  } else if (paused || ended) {
    if (ended) add('again', 'Play again');
    add('skip', 'End round', true);
    add('back', 'Lobby', paused);
  } else if (byId('overlay').hidden) {
    add('left', 'Turn left');
    add('boost', 'Boost');
    add('right', 'Turn right');
  }
  return {
    phase: intro ? 'intro' : paused ? 'paused' : ended ? 'won' : 'playing',
    untimed: true,
    caps: { pause: paused || available('pause'), time: false, restart: false },
    info: intro ? [['Bot riders', byId('bots').textContent], ['Status', byId('status').textContent]]
      : [['Race', byId('stats').textContent]],
    note: ended ? byId('title').textContent : 'Avoid all trails and both rails. The sides wrap around.',
    actions
  };
}
connectRemote(null, {
  id: 'the-grid', title: 'The Grid', state: remoteState,
  cmd(message) {
    const s = remoteState();
    if (message.cmd === 'pause' && s.caps.pause) {
      const paused = s.phase === 'paused';
      if (message.on !== paused) press(paused ? 'again' : 'pause');
    } else if (message.cmd === 'action' && s.actions.some(a => a.id === message.id)) {
      press(message.id);
    }
  }
});

function clientOf(id) {
  if (!available(id)) return null;
  const r = control(id).getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
window.__grid = { clientOf, clientOfRegion: clientOf, state: remoteState };
