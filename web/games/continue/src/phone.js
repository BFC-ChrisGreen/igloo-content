// CONTINUE?: the phone page. Built into multiplayer/public/views/continue.js and loaded by the relay room.
// The wall sends {t:'v', v:<screen>, ...} whenever this player's screen should change; the phone sends answers back.
(function () {
  'use strict';
  const SH = ['▲', '◆', '●', '■'], COL = ['#ff3b6b', '#29b6ff', '#ffc22e', '#3ddc84'];
  let root, send = () => {}, view = null, deadline = 0, timerEl = null, raf = 0, lastMash = 0;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* none */ } };
  const fmtN = (n) => Math.round(n).toLocaleString('en-GB');
  let wake = null;
  async function keepAwake() { try { if (!wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { /* fine */ } }

  function header(v) {
    const h = el('div', 'cq-head');
    h.innerHTML = `<div class="cq-chip" style="--c:${esc(v.col)}"><span class="cq-dot"></span>${esc(v.name)}${v.ghost ? ' <b>👻</b>' : ''}</div>
      <div class="cq-score"><small>${v.rank ? '#' + v.rank + ' · ' : ''}SCORE</small>${fmtN(v.score || 0)}</div>`;
    return h;
  }
  function timer(ends) {
    deadline = performance.now() + (ends || 0) * 1000;
    const t = el('div', 'cq-timer', '<i></i>'); t.dataset.total = ends; timerEl = t; return t;
  }
  function tickTimer() {
    if (timerEl && timerEl.isConnected) {
      const left = Math.max(0, (deadline - performance.now()) / 1000), tot = +timerEl.dataset.total || 1;
      timerEl.firstChild.style.transform = `scaleX(${left / tot})`;
      timerEl.classList.toggle('hot', left < 4);
    }
    raf = requestAnimationFrame(tickTimer);
  }
  function title(text, sub) { const d = el('div', 'cq-title'); d.innerHTML = `<h1>${esc(text)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}`; return d; }
  function locked(msg) { return el('div', 'cq-locked', `<div class="cq-lock-ico">✔</div><h2>${esc(msg || 'Locked in!')}</h2><p>Eyes on the big screen</p>`); }

  function render(v) {
    view = v; root.innerHTML = ''; timerEl = null;
    root.className = 'cq-root cq-' + v.v + (v.ghost ? ' cq-ghost' : '') + (v.boss ? ' cq-boss' : '') + (v.corrupt > 0.5 ? ' cq-corrupt' : '');
    root.append(header(v));
    const body = el('div', 'cq-body'); root.append(body);
    switch (v.v) {
      case 'lobby': {
        body.append(title("YOU'RE IN!", 'Watch the big screen. The show starts soon.'));
        const av = el('div', 'cq-avatar', esc((v.name || '?').slice(0, 1).toUpperCase())); av.style.setProperty('--c', v.col); body.append(av);
        const b = el('button', 'cq-big cq-wave', '👋 Wave at the crowd'); b.onclick = () => { send({ a: 'wave' }); buzz(20); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }; body.append(b);
        body.append(el('p', 'cq-hint', 'Tip: turn your volume down. The sound comes from the room.'));
        break;
      }
      case 'wait': body.append(title(v.title || 'LOOK UP!', v.msg || 'Eyes on the big screen')); break;
      case 'mc': case 'haunt': {
        if (v.ends) body.append(timer(v.ends));
        if (v.v === 'haunt') body.append(el('div', 'cq-banner', '👻 You\'re a ghost. Haunt an answer. The living will see it. You can lie.'));
        if (v.clue) body.append(el('div', 'cq-clue', `<small>CLUE</small>${esc(v.clue)}`));
        else if (v.q) body.append(el('div', 'cq-q', esc(v.q)));
        if (v.answered != null) { body.append(locked(v.v === 'haunt' ? 'Haunted!' : 'Locked in!')); break; }
        const g = el('div', 'cq-grid');
        (v.opts || []).forEach((o) => {
          const b = el('button', 'cq-opt', `<span class="cq-sh">${SH[o.i]}</span><span class="cq-tx">${esc(o.text)}</span>`);
          b.style.setProperty('--c', COL[o.i]);
          b.onclick = () => { send({ a: v.v === 'haunt' ? 'haunt' : 'ans', q: v.qid, v: o.i }); buzz(30); render({ ...v, answered: o.i }); };
          g.append(b);
        });
        body.append(g);
        break;
      }
      case 'order': {
        body.append(timer(v.ends)); body.append(el('div', 'cq-q', esc(v.q)));
        if (v.answered) { body.append(locked()); break; }
        const picked = [], list = el('div', 'cq-order');
        const go = el('button', 'cq-big cq-go', 'LOCK IN'); go.disabled = true;
        const reset = el('button', 'cq-small', 'Start again');
        (v.items || []).forEach((label, i) => {
          const b = el('button', 'cq-ord', `<span class="cq-n"></span><span class="cq-tx">${esc(label)}</span>`);
          b.onclick = () => { if (picked.includes(i)) return; picked.push(i); b.classList.add('on'); b.firstChild.textContent = picked.length; buzz(15); go.disabled = picked.length < 4; };
          list.append(b);
        });
        reset.onclick = () => { picked.length = 0; list.querySelectorAll('.cq-ord').forEach((b) => { b.classList.remove('on'); b.firstChild.textContent = ''; }); go.disabled = true; };
        go.onclick = () => { if (picked.length === 4) { send({ a: 'ans', q: v.qid, v: picked }); buzz(30); render({ ...v, answered: true }); } };
        body.append(el('p', 'cq-hint', `Tap them in order: ${esc(v.hint || 'first to last')}`), list, go, reset);
        break;
      }
      case 'number': {
        body.append(timer(v.ends)); body.append(el('div', 'cq-q', esc(v.q)));
        if (v.answered != null) { body.append(locked()); break; }
        let s = '';
        const disp = el('div', 'cq-disp', '<span>?</span>' + (v.unit ? `<small>${esc(v.unit)}</small>` : ''));
        const pad = el('div', 'cq-pad');
        const upd = () => { disp.firstChild.textContent = s || '?'; go.disabled = !s; };
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '.'].forEach((k) => {
          const b = el('button', 'cq-key', k);
          b.onclick = () => { buzz(8); if (k === '⌫') s = s.slice(0, -1); else if (s.length < 9 && !(k === '.' && s.includes('.'))) s += k; upd(); };
          pad.append(b);
        });
        const go = el('button', 'cq-big cq-go', 'LOCK IN'); go.disabled = true;
        go.onclick = () => { const n = parseFloat(s); if (isFinite(n)) { send({ a: 'ans', q: v.qid, v: n }); buzz(30); render({ ...v, answered: n }); } };
        body.append(disp, el('p', 'cq-hint', `Between ${fmtN(v.min)} and ${fmtN(v.max)}`), pad, go);
        break;
      }
      case 'wager': {
        body.append(timer(v.ends)); body.append(title('PLACE YOUR BET', v.oneLife ? 'ONE LIFE: get the next one wrong and you\'re a ghost.' : 'Right doubles your bet. Wrong loses it.'));
        const g = el('div', 'cq-wagers');
        [[0, 'SAFE', '0%'], [0.25, 'CAREFUL', '25%'], [0.5, 'BOLD', '50%'], [1, 'ALL IN', '100%']].forEach(([f, label, pct]) => {
          const b = el('button', 'cq-wag' + (v.chosen === f ? ' on' : ''), `<b>${label}</b><span>${pct} · ${fmtN((v.score || 0) * f)}</span>`);
          b.onclick = () => { send({ a: 'wager', v: f }); buzz(f === 1 ? [40, 40, 120] : 25); render({ ...v, chosen: f }); };
          g.append(b);
        });
        body.append(g);
        break;
      }
      case 'curse': {
        body.append(timer(v.ends)); body.append(title('CURSE A FINALIST', 'Cursed finalists get less time to answer.'));
        if (v.chosen) { body.append(locked('Curse sent 😈')); break; }
        const g = el('div', 'cq-curses');
        (v.finalists || []).forEach((f) => { const b = el('button', 'cq-curse', `😈 ${esc(f.name)}`); b.style.setProperty('--c', f.col); b.onclick = () => { send({ a: 'curse', v: f.id }); buzz(40); render({ ...v, chosen: f.id }); }; g.append(b); });
        body.append(g);
        break;
      }
      case 'result': {
        const ok = v.ok, d = v.delta || 0;
        root.classList.add(ok ? 'cq-good' : d > 0 ? 'cq-meh' : 'cq-bad');
        body.append(el('div', 'cq-res-ico', ok ? '✔' : v.none ? '⌛' : d > 0 ? '≈' : '✖'));
        body.append(el('h1', 'cq-res-t', ok ? (v.okText || 'CORRECT!') : v.none ? 'TOO SLOW' : (v.badText || 'WRONG')));
        body.append(el('div', 'cq-delta' + (d < 0 ? ' neg' : ''), (d > 0 ? '+' : '') + fmtN(d)));
        if (v.right) body.append(el('p', 'cq-right', `Answer: <b>${esc(v.right)}</b>`));
        if (v.extra) body.append(el('p', 'cq-hint', esc(v.extra)));
        if (ok) buzz([30, 40, 80]); else buzz(200);
        break;
      }
      case 'continue': {
        body.append(title('CONTINUE?', 'TAP AS FAST AS YOU CAN!'));
        const pct = el('div', 'cq-mashbar', '<i></i>'); pct.firstChild.style.transform = `scaleX(${v.fill || 0})`;
        const b = el('button', 'cq-mash', 'CONTINUE');
        b.onpointerdown = (e) => { e.preventDefault(); const now = performance.now(); if (now - lastMash > 70) { lastMash = now; send({ a: 'mash' }); buzz(10); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); } };
        body.append(pct, b);
        break;
      }
      case 'end': {
        body.append(title(v.winner ? '🏆 CHAMPION! 🏆' : `#${v.rank} PLACE`, `${fmtN(v.score)} points`));
        body.append(el('p', 'cq-hint', 'Thanks for playing CONTINUE?'));
        break;
      }
      default: body.append(title('…'));
    }
  }

  window.igViews = window.igViews || {};
  window.igViews.continue = {
    show(state, me, sendData) {
      send = sendData;
      if (!root) {
        root = el('div', 'cq-root'); root.id = 'cq-root'; document.body.append(root);
        root.addEventListener('pointerdown', keepAwake, { passive: true });
      }
      root.hidden = false;
      if (!raf) raf = requestAnimationFrame(tickTimer);
      if (!view) { render({ v: 'wait', name: me && me.name, col: '#ff5ab4', title: 'CONNECTING…', msg: 'Joining the show' }); send({ a: 'hello' }); }
    },
    data(d) { if (d && d.t === 'v') render(d); else if (d && d.t === 'mash' && view && view.v === 'continue') { const bar = root.querySelector('.cq-mashbar i'); if (bar) bar.style.transform = `scaleX(${d.fill})`; } },
    hide() { if (root) root.hidden = true; cancelAnimationFrame(raf); raf = 0; },
  };
})();
