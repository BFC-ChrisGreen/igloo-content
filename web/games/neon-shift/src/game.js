// Neon Shift: the rules. No drawing here: the wall, the phones and the sound all react to events.
//
// A game is three shifts. During a shift every crew member has an order card ("Hit REBOOT ROUTER");
// the control is usually on someone else's phone, so the crew has to shout. Each shift ends in an
// incident: everyone gets one big button, and the steps must be pressed in order.
import * as D from './data.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createGame() {
  const listeners = {};
  const G = {
    phase: 'lobby', shift: 0, left: 0, paused: false, solo: false,
    players: [], health: new Array(6).fill(1), team: 0, serial: 0,
    incident: null, incidents: [], feed: [], results: null, misses: 0, hits: 0,
    on(ev, fn) { (listeners[ev] ||= []).push(fn); },
    emit(ev, ...a) { (listeners[ev] || []).forEach((f) => f(...a)); },
    get stability() { return Math.round((G.health.reduce((a, b) => a + b, 0) / 6) * 100); },
    get live() { return ['shift', 'incident'].includes(G.phase) && !G.paused; },
    playerById: (id) => G.players.find((p) => p.id === id),
  };

  // ---------------------------------------------------------------- crew
  function makePlayer({ id, name, color }, role) {
    const controls = role.controls.map(([cid, label, kind]) => (kind === 'dial' ? { id: cid, label, kind, max: D.DIAL_MAX } : { id: cid, label, kind }));
    const values = {};
    for (const c of controls) if (c.kind !== 'button') values[c.id] = c.kind === 'dial' ? 1 + Math.floor(Math.random() * 3) : Math.round(Math.random());
    return { id, name, color, role, controls, values, score: 0, did: 0, order: null, wait: 1 + Math.random() * 1.5, connected: true, flash: '', flashT: 0 };
  }
  // crew: [{id, name, color}] from the phones, or null for a game on the wall alone
  G.begin = function (crew) {
    G.solo = !crew || !crew.length;
    const list = G.solo ? [{ id: 'solo-1', name: 'Crew A' }, { id: 'solo-2', name: 'Crew B' }, { id: 'solo-3', name: 'Crew C' }] : crew.slice(0, 6);
    const roles = D.ROLE_ORDER.map((r) => D.ROLES.find((x) => x.id === r));
    G.players = list.map((p, i) => makePlayer({ ...p, color: p.color || roles[i].col }, roles[i]));
    G.health.fill(1); G.team = 0; G.hits = G.misses = 0; G.feed = []; G.incidents = [];
    const pool = [...D.INCIDENTS].sort(() => Math.random() - 0.5);
    // the first incident is always one the whole crew can follow: the blackout or the flood
    pool.sort((a, b) => (['blackout', 'flood'].includes(b.id) ? 1 : 0) - (['blackout', 'flood'].includes(a.id) ? 1 : 0));
    G.plan = pool.slice(0, 3);
    G.shift = 0;
    brief();
  };
  function brief() {
    G.phase = 'brief'; G.left = 7; G.incident = null;
    for (const p of G.players) { p.order = null; p.wait = 1 + Math.random() * 1.5; }
    G.emit('brief', D.SHIFTS[G.shift]);
  }
  function startShift() { G.phase = 'shift'; G.left = D.SHIFTS[G.shift].secs; G.emit('shift', D.SHIFTS[G.shift]); }

  // ---------------------------------------------------------------- orders
  function newOrder(p) {
    const others = G.players.filter((q) => q !== p && q.connected);
    const owner = others.length && Math.random() < 0.75 ? pick(others) : p;
    const busy = new Set(G.players.filter((q) => q.order).map((q) => q.order.owner + ':' + q.order.control));
    const free = owner.controls.filter((c) => !busy.has(owner.id + ':' + c.id));
    if (!free.length) { p.wait = 0.5; return; }
    const c = pick(free);
    let value = 1;
    if (c.kind === 'switch') value = owner.values[c.id] ? 0 : 1;
    if (c.kind === 'dial') { do { value = Math.floor(Math.random() * (c.max + 1)); } while (value === owner.values[c.id]); }
    const total = D.SHIFTS[G.shift].order + (G.players.length <= 2 ? 2 : 0);
    p.order = { serial: ++G.serial, text: D.orderText(c, value), owner: owner.id, control: c.id, value, kind: c.kind, left: total, total, district: Math.floor(Math.random() * 6) };
    G.emit('order', p);
  }
  function hit(p, doer) {
    const o = p.order;
    G.health[o.district] = clamp(G.health[o.district] + 0.07, 0.05, 1);
    doer.score += 10; doer.did++; if (doer !== p) p.score += 5;
    G.team += 10; G.hits++;
    G.feed.unshift({ ok: true, text: `${doer.name}: ${o.text}`, col: doer.color, t: 0 });
    G.emit('hit', p, doer, o);
    p.order = null; p.wait = D.SHIFTS[G.shift].gap; p.flash = 'ok'; p.flashT = 0.8;
  }
  function miss(p) {
    const o = p.order;
    G.health[o.district] = clamp(G.health[o.district] - 0.2, 0.05, 1);
    G.misses++;
    G.feed.unshift({ ok: false, text: `Missed: ${o.text}`, col: '#ff3b6b', t: 0 });
    G.emit('miss', p, o);
    p.order = null; p.wait = D.SHIFTS[G.shift].gap + 0.5; p.flash = 'miss'; p.flashT = 0.8;
  }

  // ---------------------------------------------------------------- incidents
  function startIncident() {
    const def = G.plan[G.shift];
    // the healthiest district gets hit, so the blackout is dramatic
    const district = G.health.map((h, i) => [h, i]).sort((a, b) => b[0] - a[0])[Math.floor(Math.random() * 2)][1];
    const count = new Map(G.players.map((p) => [p.id, 0]));
    const steps = def.steps.map(([role, label]) => {
      let p = G.players.find((q) => q.role.id === role && q.connected);
      if (!p) p = [...G.players].filter((q) => q.connected).sort((a, b) => count.get(a.id) - count.get(b.id))[0] || G.players[0];
      count.set(p.id, count.get(p.id) + 1);
      return { role, label, pid: p.id, done: false };
    });
    for (const p of G.players) p.order = null;
    G.incident = { def, district, steps, step: 0, ok: null };
    G.health[district] = 0.12;
    G.phase = 'incident'; G.left = D.INCIDENT_SECS + (G.players.length <= 2 ? 6 : 0);
    G.emit('incident', G.incident);
  }
  G.nextStepFor = (pid) => G.incident?.steps.find((s) => s.pid === pid && !s.done) || null;
  function endIncident(ok) {
    const I = G.incident; I.ok = ok;
    if (ok) { G.health[I.district] = 1; G.health.forEach((h, i) => { G.health[i] = clamp(h + 0.08, 0.05, 1); }); G.team += 60; }
    else { G.health[I.district] = 0.08; G.health.forEach((h, i) => { if (i !== I.district) G.health[i] = clamp(h - 0.08, 0.05, 1); }); }
    G.incidents.push({ def: I.def, ok, district: I.district });
    G.phase = 'between'; G.left = 9;
    G.emit('incidentEnd', I);
  }

  // ---------------------------------------------------------------- input from a phone (or the wall in solo play)
  G.input = function (pid, control, value) {
    const p = G.playerById(pid);
    if (!p || G.paused) return;
    if (G.phase === 'incident' && control === 'big') {
      const I = G.incident, cur = I.steps[I.step];
      if (cur.pid === pid) {
        cur.done = true; I.step++;
        G.emit('step', I, p);
        if (I.step >= I.steps.length) endIncident(true);
      } else if (G.nextStepFor(pid)) {
        G.left = Math.max(1, G.left - 2);
        G.emit('early', p, cur);
      } else G.emit('cheer', p);
      return;
    }
    if (G.phase !== 'shift') return;
    const c = p.controls.find((x) => x.id === control);
    if (!c) return;
    if (c.kind !== 'button') p.values[c.id] = value;
    let any = false;
    for (const q of G.players) {
      const o = q.order;
      if (o && o.owner === pid && o.control === control && (o.kind === 'button' || o.value === value)) { hit(q, p); any = true; }
    }
    if (!any) G.emit('press', p, c);
  };

  // ---------------------------------------------------------------- the clock
  G.tick = function (dt) {
    for (const f of G.feed) f.t += dt;
    if (G.feed.length > 8) G.feed.length = 8;
    for (const p of G.players) p.flashT = Math.max(0, p.flashT - dt);
    if (G.paused || G.phase === 'lobby' || G.phase === 'results') return;
    G.left -= dt;
    if (G.phase === 'brief') { if (G.left <= 0) startShift(); return; }
    if (G.phase === 'shift') {
      for (const p of G.players) {
        if (!p.connected) { if (p.order) p.order = null; continue; }
        if (p.order) { p.order.left -= dt; if (p.order.left <= 0) miss(p); }
        else if ((p.wait -= dt) <= 0) newOrder(p);
      }
      if (G.left <= 0) startIncident();
      return;
    }
    if (G.phase === 'incident') { if (G.left <= 0) endIncident(false); return; }
    if (G.phase === 'between' && G.left <= 0) {
      if (++G.shift < D.SHIFTS.length) brief();
      else finish();
    }
  };
  function finish() {
    G.phase = 'results';
    const st = G.stability;
    const rank = D.RANKS.find(([min]) => st >= min);
    const mvp = [...G.players].sort((a, b) => b.score - a.score)[0];
    G.results = { stability: st, rank, mvp, team: G.team };
    G.emit('results', G.results);
  }
  G.endNow = function () { if (G.phase !== 'lobby' && G.phase !== 'results') finish(); };
  G.toLobby = function () { G.phase = 'lobby'; G.players = []; G.incident = null; G.results = null; G.health.fill(1); G.paused = false; G.emit('lobby'); };
  G.skip = function () {
    if (G.phase === 'brief' || G.phase === 'between') G.left = 0.01;
    else if (G.phase === 'shift') G.left = 0.01;
    else if (G.phase === 'incident') { const I = G.incident; I.steps.forEach((s) => { s.done = true; }); I.step = I.steps.length; endIncident(true); }
  };
  G.setConnected = function (pid, on) { const p = G.playerById(pid); if (p) p.connected = on; };
  return G;
}
