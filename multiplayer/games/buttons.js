'use strict';
// For games whose simulation runs in the Igloo. Phones receive their own
// controls and status, never another player's private role or score.
const {send, error, prune} = require('../common');
const clean = (s, limit) => typeof s === 'string' ? s.replace(/[\p{C}<>]/gu, '').trim().slice(0, limit) : '';
function labels(value) {
  if (!Array.isArray(value) || !value.length || value.length > 8) return null;
  const result = value.map(v => clean(v, 24));
  return result.every(Boolean) && new Set(result).size === result.length ? result : null;
}
function player(p) {
  return {id:p.id, name:p.name, color:p.color, connected:!!p.socket,
    team:p.team || '', role:p.role || '', score:p.score || 0};
}
function publish(room) {
  const players = [...room.phones.values()].map(player);
  const state = {type:'state', room:room.code, game:'buttons', title:room.title,
    phase:room.phase, paused:room.paused || !room.host, round:room.round};
  send(room.host, {...state, players, buttons:room.buttons});
  for (const p of room.phones.values()) {
    send(p.socket, {...state, players:[player(p)], buttons:p.buttons || room.buttons, hint:p.hint || ''});
  }
}
function command(room, msg) {
  switch (msg.type) {
    case 'configure': {
      const keys = labels(msg.buttons);
      if (!keys) return error(room.host, 'Choose 1 to 8 distinct button labels.');
      room.buttons = keys;
      room.title = clean(msg.title, 42) || room.title;
      break;
    }
    case 'player': {
      const p = room.phones.get(msg.id);
      if (!p) return error(room.host, 'Unknown player.');
      if (msg.buttons !== undefined) {
        const keys = labels(msg.buttons);
        if (!keys && msg.buttons !== null) return error(room.host, 'Invalid player buttons.');
        p.buttons = keys;
      }
      for (const k of ['team','role','hint']) {
        if (msg[k] !== undefined) p[k] = clean(msg[k], k === 'hint' ? 100 : 24);
      }
      if (Number.isSafeInteger(msg.score)) p.score = msg.score;
      break;
    }
    case 'start':
      if (room.phase === 'playing') return;
      if (![...room.phones.values()].some(p => p.socket)) return error(room.host, 'Waiting for a player.');
      prune(room);
      room.round++;
      room.phase = 'playing';
      room.paused = false;
      break;
    case 'pause':
      if (room.phase !== 'playing') return;
      room.paused = !room.paused;
      break;
    case 'skip':
    case 'finish':
      if (room.phase !== 'playing') return;
      room.phase = 'results';
      room.paused = false;
      break;
    case 'lobby':
      prune(room);
      room.phase = 'lobby';
      room.paused = false;
      break;
    default: return;
  }
  publish(room);
}
module.exports = {
  init(room, msg) {
    room.buttons = labels(msg.buttons) || ['A', 'B', 'C', 'D'];
    room.title = clean(msg.title, 42) || 'Igloo Games';
  },
  publish, command,
  input(room, rider, msg) {
    if (!rider || !(rider.buttons || room.buttons).includes(msg.action)) return;
    send(room.host, {type:'input', id:rider.id, action:msg.action, round:room.round});
  }
};
