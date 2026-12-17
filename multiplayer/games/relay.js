'use strict';
// Relay rooms: the display and each phone swap small JSON messages, and each game brings its own
// phone page (public/views/<view>.js and .css, listed in server.js). The display owns everything;
// this module only checks sizes and identities. Used by BACKDOOR (a thief and a hacker).
const {send, error, prune} = require('../common');

const clean = (s, limit) => typeof s === 'string' ? s.replace(/[\p{C}<>]/gu, '').trim().slice(0, limit) : '';
const VIEWS = new Set(['backdoor', 'continue']);
const TO_PHONE = 16000, TO_HOST = 2000;
const fits = (data, max) => { try { const s = JSON.stringify(data); return s !== undefined && s.length <= max; } catch { return false; } };

function player(p) {
  return {id: p.id, name: p.name, color: p.color, connected: !!p.socket, role: p.role || '', score: p.score || 0};
}
function publish(room) {
  const state = {type: 'state', room: room.code, game: room.kind, title: room.title, view: room.view,
    phase: room.phase, paused: room.paused || !room.host, round: room.round};
  send(room.host, {...state, players: [...room.phones.values()].map(player)});
  for (const p of room.phones.values()) send(p.socket, {...state, players: [player(p)]});
}
function command(room, msg) {
  switch (msg.type) {
    case 'player': {
      const p = room.phones.get(msg.id);
      if (!p) return error(room.host, 'Unknown player.');
      if (msg.role !== undefined) p.role = clean(msg.role, 24);
      if (Number.isSafeInteger(msg.score)) p.score = msg.score;
      break;
    }
    case 'to': { // one phone
      const p = room.phones.get(msg.id);
      if (!p || !fits(msg.data, TO_PHONE)) return error(room.host, 'Message not sent.');
      return send(p.socket, {type: 'data', data: msg.data});
    }
    case 'all': {
      if (!fits(msg.data, TO_PHONE)) return error(room.host, 'Message too large.');
      for (const p of room.phones.values()) send(p.socket, {type: 'data', data: msg.data});
      return;
    }
    case 'start':
      if (room.phase === 'playing') return;
      if (![...room.phones.values()].some(p => p.socket)) return error(room.host, 'Waiting for a player.');
      prune(room); room.round++; room.phase = 'playing'; room.paused = false;
      break;
    case 'pause':
      if (room.phase !== 'playing') return;
      room.paused = !room.paused;
      break;
    case 'finish':
      if (room.phase !== 'playing') return;
      room.phase = 'results'; room.paused = false;
      break;
    case 'lobby':
      prune(room); room.phase = 'lobby'; room.paused = false;
      break;
    default: return;
  }
  publish(room);
}
module.exports = {
  limit: 8,
  lobbyInput: true,
  init(room, msg) {
    room.title = clean(msg.title, 42) || 'Igloo Games';
    room.view = VIEWS.has(msg.view) ? msg.view : 'backdoor';
  },
  publish, command,
  input(room, rider, msg) {
    if (!rider || room.host?.bufferedAmount > 64000 || !fits(msg.data, TO_HOST)) return;
    send(room.host, {type: 'input', id: rider.id, data: msg.data, round: room.round});
  },
};
