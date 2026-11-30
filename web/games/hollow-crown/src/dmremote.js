// The DM screen on the Surface. Igloo Remote (a small program on the Igloo PC) passes
// messages between this page and the Surface's browser. The DM panel is still drawn here;
// each new picture of it goes to the Surface, and the Surface's taps come back.
//   ?remote=0     turn it off        ?remote=8801  use another port (default 8800)
import { SCRIPT } from './script.js';
import { makeTrackpad } from './igloo-remote.js';

export function connectDMRemote(dm, actions) {
  const pad = makeTrackpad();
  const q = new URLSearchParams(location.search);
  const rp = q.get('remote');
  if (rp === '0') return;
  const port = /^\d+$/.test(rp || '') ? rp : '8800';
  let ws = null, open = false, tries = 0, lastPing = 0, sentFrame = -1, remote = false;

  function setRemote(on) {
    if (on === remote) return;
    remote = on; dm.setRemote(on); sentFrame = -1;
  }
  function connect() {
    try { ws = new WebSocket(`ws://127.0.0.1:${port}/ws?role=game`); } catch (e) { retry(); return; }
    ws.onopen = () => { open = true; tries = 0; say({ type: 'dmready' }); say({ type: 'about', id: 'hollow-crown', title: 'The Hollow Crown', caps: { trackpad: true } }); };
    ws.onclose = () => { open = false; setRemote(false); retry(); };
    ws.onerror = () => {};
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type !== 'cmd') return;
      lastPing = performance.now();
      if (m.cmd === 'about') { say({ type: 'about', id: 'hollow-crown', title: 'The Hollow Crown', caps: { trackpad: true } }); return; }
      if (pad.handle(m)) { actions.unlock(); return; }
      if (m.cmd === 'dmhello' || m.cmd === 'dmping') { setRemote(true); if (m.cmd === 'dmhello') { sentFrame = -1; say({ type: 'dmscript', sections: SCRIPT }); } }
      else if (m.cmd === 'dmscriptreq') say({ type: 'dmscript', sections: SCRIPT });
      else if (m.cmd === 'dmclick') { setRemote(true); actions.unlock(); if (dm.clickAt(+m.x, +m.y)) actions.click(); }
      else if (m.cmd === 'dmmove') dm.moveAt(+m.x, +m.y);
      else if (m.cmd === 'begin') { actions.unlock(); actions.begin(); }
      else if (m.cmd === 'dmbye') setRemote(false);
    };
  }
  function say(o) { try { if (open && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) { /* ignore */ } }
  function retry() { setTimeout(connect, Math.min(15000, 2000 + tries++ * 1500)); }
  // send a new picture of the panel whenever it has changed (at most 8 a second)
  let n = 0;
  setInterval(() => {
    if (!open || ws.readyState !== 1) return;
    if (remote && performance.now() - lastPing > 8000) setRemote(false);
    if (!remote) { if (++n % 24 === 0) say({ type: 'dmready' }); return; }
    if (++n % 8 === 0) say({ type: 'dmmeta', started: actions.started(), scene: actions.scene(), combat: actions.combat(), active: actions.active() });
    if (dm.frames() === sentFrame || ws.bufferedAmount > 2e6) return;
    sentFrame = dm.frames();
    let img;
    try { img = dm.canvas().toDataURL('image/jpeg', 0.82); } catch (e) { say({ type: 'dmerror', msg: 'Could not copy the panel: ' + e.message }); return; }
    say({ type: 'dmframe', started: actions.started(), img });
  }, 125);
  connect();
}
