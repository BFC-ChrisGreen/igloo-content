'use strict';
// Workstation panels: each phone gets its own set of controls (buttons, switches and dials),
// a live order card and an alert level, all chosen by the display. The display owns the rules
// and scoring; this module only validates and relays. Used by Neon Shift.
const {send, error, prune} = require('../common');

const clean = (s, limit) => typeof s === 'string' ? s.replace(/[\p{C}<>]/gu, '').trim().slice(0, limit) : '';
const KINDS = new Set(['button', 'switch', 'dial', 'big']);
const ALERTS = new Set(['', 'ok', 'warn', 'danger']);

// [{id, label, kind, max}] -> cleaned list, or null if anything is invalid
function controls(list) {
  if (!Array.isArray(list) || list.length > 8) return null;
  const out = [], ids = new Set();
  for (const c of list) {
    if (!c || typeof c !== 'object') return null;
    const id = typeof c.id === 'string' && /^[a-z0-9-]{1,16}$/.test(c.id) ? c.id : '';
    const label = clean(c.label, 22), kind = KINDS.has(c.kind) ? c.kind : '';
    if (!id || !label || !kind || ids.has(id)) return null;
    ids.add(id);
    const item = {id, label, kind};
    if (kind === 'dial') item.max = Number.isInteger(c.max) && c.max >= 2 && c.max <= 6 ? c.max : 5;
    out.push(item);
  }
  return out;
}
function card(c) {
  if (c === null) return null;
  if (!c || typeof c !== 'object') return undefined;
  const text = clean(c.text, 60);
  if (!text) return undefined;
  const secs = Number.isFinite(c.secs) ? Math.max(0, Math.min(60, c.secs)) : 0;
  return {text, secs, kind: clean(c.kind, 12), serial: Number.isSafeInteger(c.serial) ? c.serial : 0};
}
function values(v, list) {
  const out = {};
  if (!v || typeof v !== 'object' || !list) return out;
  for (const c of list) if (Number.isInteger(v[c.id])) out[c.id] = Math.max(0, Math.min(c.kind === 'dial' ? c.max : 1, v[c.id]));
  return out;
}

function player(p) {
  return {id: p.id, name: p.name, color: p.color, connected: !!p.socket, team: p.team || '', role: p.role || '', score: p.score || 0};
}
function publish(room) {
  const players = [...room.phones.values()].map(player);
  const state = {type: 'state', room: room.code, game: room.kind, title: room.title,
    phase: room.phase, paused: room.paused || !room.host, round: room.round, status: room.status || ''};
  send(room.host, {...state, players});
  for (const p of room.phones.values()) {
    send(p.socket, {...state, players: [player(p)], hint: p.hint || '', theme: p.theme || '',
      controls: p.controls || [], values: p.values || {}, card: p.card || null, alert: p.alert || ''});
  }
}
function command(room, msg) {
  if (msg.type === 'player') {
    const p = room.phones.get(msg.id);
    if (!p) return error(room.host, 'Unknown player.');
    if (msg.controls !== undefined) {
      const list = controls(msg.controls);
      if (!list) return error(room.host, 'Invalid controls.');
      p.controls = list;
      p.values = values(p.values, list);
    }
    if (msg.values !== undefined) p.values = {...p.values, ...values(msg.values, p.controls)};
    if (msg.card !== undefined) { const c = card(msg.card); if (c !== undefined) p.card = c; }
    if (msg.alert !== undefined && ALERTS.has(msg.alert)) p.alert = msg.alert;
    if (msg.theme !== undefined && /^#[0-9a-f]{6}$/i.test(msg.theme)) p.theme = msg.theme;
    for (const k of ['team', 'role', 'hint']) if (msg[k] !== undefined) p[k] = clean(msg[k], k === 'hint' ? 100 : 24);
    if (Number.isSafeInteger(msg.score)) p.score = msg.score;
    return publish(room);
  }
  if (msg.type === 'status') { room.status = clean(msg.text, 60); return publish(room); }
  switch (msg.type) {
    case 'configure': room.title = clean(msg.title, 42) || room.title; break;
    case 'start':
      if (room.phase === 'playing') return;
      if (![...room.phones.values()].some(p => p.socket)) return error(room.host, 'Waiting for a player.');
      prune(room);
      room.round++; room.phase = 'playing'; room.paused = false;
      break;
    case 'pause':
      if (room.phase !== 'playing') return;
      room.paused = !room.paused;
      break;
    case 'finish':
      if (room.phase !== 'playing') return;
      room.phase = 'results'; room.paused = false;
      for (const p of room.phones.values()) p.card = null;
      break;
    case 'lobby':
      prune(room);
      room.phase = 'lobby'; room.paused = false; room.status = '';
      for (const p of room.phones.values()) { p.card = null; p.alert = ''; }
      break;
    default: return;
  }
  publish(room);
}
module.exports = {
  limit: 6,
  init(room, msg) {
    room.title = clean(msg.title, 42) || 'Igloo Games';
    room.buttons = [];
  },
  publish, command,
  input(room, rider, msg) {
    if (!rider || room.host?.bufferedAmount > 64000) return;
    const c = (rider.controls || []).find(x => x.id === msg.control);
    if (!c) return;
    const max = c.kind === 'dial' ? c.max : 1;
    const value = c.kind === 'button' || c.kind === 'big' ? 1 : Number.isInteger(msg.value) ? Math.max(0, Math.min(max, msg.value)) : null;
    if (value === null) return;
    if (c.kind === 'switch' || c.kind === 'dial') rider.values = {...(rider.values || {}), [c.id]: value};
    send(room.host, {type: 'input', id: rider.id, control: c.id, value, round: room.round});
  },
};
