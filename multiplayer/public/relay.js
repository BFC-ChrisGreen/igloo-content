// Relay rooms: load the game's own phone view (public/views/<view>.js and .css) and pass it the
// room state and the display's messages. A view registers itself as window.igViews[name] with
// show(state, me, send), data(message) and hide().
(() => {
  'use strict';
  window.igViews = window.igViews || {};
  let name = '', loading = null, last = null, queue = [];
  function load(view) {
    if (loading) return loading;
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/views/' + view + '.css';
    document.head.append(css);
    loading = new Promise((ok, fail) => {
      const s = document.createElement('script'); s.src = '/views/' + view + '.js';
      s.onload = ok; s.onerror = fail; document.head.append(s);
    });
    return loading;
  }
  window.relayPad = {
    show(state, me, send) {
      name = state.view;
      for (const id of ['entrance', 'controller', 'pad']) document.getElementById(id).hidden = true;
      document.body.classList.add('ig-relay');
      last = [state, me, send];
      load(name).then(() => {
        const v = window.igViews[name]; if (!v) return;
        v.show(...last);
        while (queue.length) v.data(queue.shift());
      });
    },
    data(d) { const v = window.igViews[name]; if (v && last) v.data(d); else queue.push(d); },
    hide() { const v = window.igViews[name]; document.body.classList.remove('ig-relay'); if (v) v.hide(); last = null; },
  };
})();
