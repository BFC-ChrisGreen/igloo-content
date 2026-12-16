// Workstation panel: a role's controls, its live order card and alerts, drawn on the phone.
// The display decides everything; this page shows it and sends {control, value}.
(() => {
  'use strict';
  let root, send, me, lastSerial = -1, layout = '', values = {};
  const $ = id => document.getElementById('np-' + id);
  const ICON = {
    button: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5" class="f"/></svg>',
    switch: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="10" rx="5"/></svg>',
    dial: '<svg viewBox="0 0 24 24"><path d="M5 17a8 8 0 1 1 14 0"/><path d="M12 12l4-4"/></svg>',
  };
  const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
  function build() {
    root = document.createElement('section');
    root.id = 'np-root';
    root.hidden = true;
    root.innerHTML = `
      <div id="np-top"><div><div id="np-role"></div><div id="np-name"></div></div><div id="np-score"></div></div>
      <div id="np-status"></div>
      <div id="np-card"><span id="np-label">STANDING BY</span><b id="np-order"></b><i id="np-bar"></i></div>
      <div id="np-grid"></div>
      <p id="np-hint"></p>`;
    document.querySelector('main').append(root);
  }
  function press(c, value, el) {
    if (!send || el.disabled) return;
    send({type: 'input', control: c.id, value});
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
    navigator.vibrate?.(c.kind === 'big' ? 40 : 14);
  }
  function tap(el, fn) {
    el.addEventListener('pointerdown', e => { if (e.button !== 0) return; e.preventDefault(); fn(e); });
    el.addEventListener('click', e => { if (e.detail === 0) fn(e); });
  }
  function make(c) {
    const el = document.createElement('div');
    el.className = 'np-ctl np-' + c.kind;
    el.dataset.id = c.id;
    if (c.kind === 'button' || c.kind === 'big') {
      el.innerHTML = `<button><span class="np-ic">${ICON.button}</span><span class="np-txt"></span></button>`;
      el.querySelector('.np-txt').textContent = c.label;
      const b = el.querySelector('button');
      tap(b, () => press(c, 1, b));
    } else if (c.kind === 'switch') {
      el.innerHTML = `<button><span class="np-txt"></span><span class="np-pill"><i></i><em></em></span></button>`;
      el.querySelector('.np-txt').textContent = c.label;
      const b = el.querySelector('button');
      tap(b, () => { const v = values[c.id] ? 0 : 1; values[c.id] = v; paint(el, c); press(c, v, b); });
    } else {
      el.innerHTML = `<div class="np-dlabel"><span class="np-txt"></span><b></b></div><div class="np-segs"></div>`;
      el.querySelector('.np-txt').textContent = c.label;
      const segs = el.querySelector('.np-segs');
      for (let v = 0; v <= c.max; v++) {
        const s = document.createElement('button');
        s.textContent = v;
        tap(s, () => { values[c.id] = v; paint(el, c); press(c, v, s); });
        segs.append(s);
      }
    }
    return el;
  }
  function paint(el, c) {
    const v = values[c.id] || 0;
    if (c.kind === 'switch') { el.classList.toggle('on', !!v); el.querySelector('em').textContent = v ? 'ON' : 'OFF'; }
    if (c.kind === 'dial') {
      el.querySelector('.np-dlabel b').textContent = v;
      [...el.querySelectorAll('.np-segs button')].forEach((s, i) => s.classList.toggle('lit', i <= v && v > 0));
    }
  }
  function render(state) {
    const live = state.phase === 'playing' && !state.paused;
    document.body.style.setProperty('--np', state.theme || me.color || '#58ecff');
    document.body.dataset.alert = state.alert || '';
    text($('role'), me.role || 'Crew');
    text($('name'), me.name);
    text($('score'), (me.score || 0) + ' pts');
    text($('status'), state.paused ? 'PAUSED' : state.status || (state.phase === 'lobby' ? 'CONNECTED · WAITING FOR THE SHIFT' : state.phase === 'results' ? 'SHIFT OVER' : ''));
    // the controls
    const key = JSON.stringify(state.controls);
    if (key !== layout) {
      layout = key;
      values = {...state.values};
      const grid = $('grid');
      grid.replaceChildren(...state.controls.map(make));
      grid.dataset.count = state.controls.length;
      grid.classList.toggle('np-incident', state.controls.some(c => c.kind === 'big'));
    }
    for (const el of $('grid').children) {
      const c = state.controls.find(x => x.id === el.dataset.id);
      if (!c) continue;
      if ((c.kind === 'switch' || c.kind === 'dial') && state.values[c.id] !== undefined && !el.matches(':active')) values[c.id] = state.values[c.id];
      paint(el, c);
      el.querySelectorAll('button').forEach(b => { b.disabled = !live; });
    }
    // the order card
    const card = state.card;
    $('card').classList.toggle('np-empty', !card);
    $('card').dataset.kind = card?.kind || '';
    text($('label'), !card ? (live ? 'STANDING BY' : state.phase === 'lobby' ? 'YOU\'RE IN' : 'OFF SHIFT') : card.kind === 'incident' ? 'INCIDENT' : card.kind === 'info' ? 'CITY CONTROL' : 'ORDER');
    text($('order'), card ? card.text : live ? 'Listen for your crew' : state.phase === 'lobby' ? 'Watch the wall' : 'Look up at the city');
    if (card && card.serial !== lastSerial) {
      lastSerial = card.serial;
      const bar = $('bar');
      bar.style.animation = 'none'; void bar.offsetWidth;
      bar.style.animation = card.secs ? `np-drain ${card.secs}s linear forwards` : 'none';
      navigator.vibrate?.([30, 40, 30]);
      $('card').classList.remove('np-new'); void $('card').offsetWidth; $('card').classList.add('np-new');
    }
    if (!card) $('bar').style.animation = 'none';
    $('bar').style.animationPlayState = state.paused ? 'paused' : 'running';
    text($('hint'), state.hint || (state.phase === 'lobby' ? 'Your role and controls appear when the shift starts.' : ''));
  }
  window.panelPad = {
    show(state, player, transmit) {
      if (!root) build();
      me = player; send = transmit;
      if (root.hidden) {
        root.hidden = false;
        document.body.classList.add('np-panel');
        for (const id of ['entrance', 'controller', 'pad']) document.getElementById(id).hidden = true;
      }
      render(state);
    },
    hide() {
      if (!root) return;
      root.hidden = true;
      document.body.classList.remove('np-panel');
      layout = ''; lastSerial = -1;
    },
  };
})();
