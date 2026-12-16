'use strict';
const Engine = require('./engine');
const { MAX, colours, send, error, prune } = require('../common');
const HZ = 14;
function active(room) {
  return room.phase === 'playing' || room.phase === 'countdown';
}
function publishGrid(room) {
  const snap = room.game?.snapshot() || {players: [...room.phones.values()].map(p => ({
    id:p.id, name:p.name, color:p.color, alive:true, bot:false, score:0, boost:100, dir:0
  })), trails:[], winner:null};
  const players = snap.players.map(p => ({
    ...p, wins:room.wins.get(p.id) || 0,
    connected:p.bot || p.id === 'local' || !!room.phones.get(p.id)?.socket
  }));
  const state = {
    type:'state', game:'the-grid', room:room.code, phase:room.phase, round:room.round,
    w:room.w, h:room.h, bots:room.bots, paused:room.paused || !room.host,
    countdown:Math.ceil(room.remaining / HZ), winner:snap.winner,
    aliveCount:players.filter(p => p.alive).length, total:players.length, players
  };
  if (room.host && (room.host.bufferedAmount < 256000 || room.phase !== 'playing')) {
    send(room.host, {...state, trails:snap.trails});
  }
  for (const p of players) {
    const phone = room.phones.get(p.id)?.socket;
    if (phone && (phone.bufferedAmount < 32000 || room.phase !== 'playing')) {
      send(phone, room.phase === 'playing' ? {...state, players:[p]} : state);
    }
  }
}
function start(room, msg) {
  if (active(room)) return;
  const roster = [...room.phones.values()].filter(p => p.socket)
    .map(({id, name, color}) => ({id,name,color}));
  const palette = colours.filter(color => !roster.some(p => p.color === color));
  if (msg.local === true) roster.push({id:'local',name:'You',color:palette.shift()});
  if (roster.length > MAX) return error(room.host, 'The grid is full. Start without a local player.');
  const bots = Number.isInteger(msg.bots) ? Math.max(0, Math.min(msg.bots, MAX - roster.length)) : 0;
  for (let i = 1; i <= bots; i++) {
    roster.push({id:'bot'+i,name:'CPU '+i,color:palette.shift(),bot:true});
  }
  if (!roster.length) return error(room.host, 'Add a rider or a bot to start.');

  prune(room);
  room.game = new Engine(room.w, room.h);
  room.game.start(roster);
  room.round++;
  room.bots = bots;
  room.paused = false;
  room.remaining = 3 * HZ;
  room.phase = 'countdown';
  publishGrid(room);
}
function finish(room, skipped = false) {
  room.remaining = 0;
  room.paused = false;
  room.phase = 'results';
  if (skipped) room.game.winner = null;
  const id = room.game.winner;
  if (id !== null) room.wins.set(id, (room.wins.get(id) || 0) + 1);
  publishGrid(room);
}
function advance(room) {
  if (!room.host || room.paused) return;
  if (room.phase === 'countdown') {
    room.remaining--;
    if (!room.remaining) room.phase = 'playing';
    if (room.remaining % HZ === 0) publishGrid(room);
  } else if (room.phase === 'playing') {
    if (room.game.tick()) finish(room);
    else publishGrid(room);
  }
}


function command(room, msg) {
  if (msg.type === 'start') return start(room, msg);
  if (msg.type === 'pause' && active(room)) {
    room.paused = !room.paused;
    publishGrid(room);
  }
  if (msg.type === 'skip' && active(room)) finish(room, true);
  if (msg.type === 'lobby') {
    prune(room);
    Object.assign(room, {phase:'lobby', remaining:0, paused:false, game:null, bots:0});
    publishGrid(room);
  }
}
module.exports = {
  init(room, msg) {
    Object.assign(room, {w:msg.igloo ? 480 : 160, h:msg.igloo ? 60 : 86, bots:0, remaining:0});
  },
  command, advance, publish:publishGrid,
  input(room, rider, msg) {
    if (['left','right','boost'].includes(msg.action)) room.game.input(rider?.id || 'local', msg.action);
  }
};
