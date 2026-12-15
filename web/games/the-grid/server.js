'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { randomBytes, randomInt } = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const QRCode = require('qrcode');
const Engine = require('./engine');

const MAX = 40;
const HZ = 14;
const TOKEN = () => randomBytes(20).toString('hex');
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const roomCode = () => Array.from({length: 4}, () => alphabet[randomInt(alphabet.length)]).join('');
const colours = [
  '#c4ff39','#58ecff','#e173ff','#ff745f','#ffd642','#688aff','#ff56af','#27ffaf',
  '#ff963c','#a89aff','#f2fffe','#56adff','#ff5267','#43ffd9','#dfad52','#80e748',
  '#f48bff','#e6ff71','#fdab84','#be67ff','#72fff9','#ff638e','#62ef93','#98b5ff',
  '#ffd4a1','#ffaef2','#ff4c32','#f7ff36','#2dcbff','#c8bcff','#f88eab','#91ffbc',
  '#ffc00d','#6fdaff','#bd77fc','#fa75dc','#c1e699','#ffcede','#bee0fc','#ffbd5e'
];
const fonts = {
  '/kanit.woff2': 'kanit/files/kanit-latin-900-italic.woff2',
  '/mono.woff2': 'ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2'
};
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.woff2':'font/woff2', '.png':'image/png',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.ico':'image/x-icon', '.mp3':'audio/mpeg'
};
function publicOrigin(req) {
  if (process.env.PUBLIC_URL) return new URL(process.env.PUBLIC_URL).origin;
  const protocol = req.headers['x-forwarded-proto']?.split(',')[0].trim() === 'https' ? 'https' : 'http';
  const addr = new URL(protocol + '://' + req.headers.host);
  if (['localhost','127.0.0.1','[::1]','0.0.0.0'].includes(addr.hostname)) {
    try {
      const lan = Object.values(os.networkInterfaces()).flat().find(n => n.family === 'IPv4' && !n.internal);
      if (lan) addr.hostname = lan.address;
    } catch { /* Sandboxed hosts may not expose network interfaces. */ }
  }
  return addr.origin;
}
function link(origin, code) {
  return origin + '/phone.html?room=' + code;
}
async function serve(req, res) {
  function respond(status, type, body) {
    res.writeHead(status, {'Content-Type': type, 'X-Content-Type-Options':'nosniff'});
    res.end(body);
  }
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health') return respond(200, 'text/plain', 'ok');
    if (url.pathname === '/qr') {
      const code = (url.searchParams.get('room') || '').toUpperCase();
      if (!/^[A-Z0-9]{4}$/.test(code)) return respond(400, 'text/plain', 'Invalid room');
      const png = await QRCode.toBuffer(link(publicOrigin(req), code), {width: 640, margin: 4});
      return respond(200, 'image/png', png);
    }
    const route = url.pathname === '/' ? '/index.html' : url.pathname;
    const type = mime[path.extname(route)];
    if (type && /^\/(?:[\w-]+\/)*[\w.-]+$/.test(route)) {
      const file = fonts[route] ? path.join(__dirname, 'node_modules/@fontsource', fonts[route])
        : path.join(__dirname, 'public', route);
      return respond(200, type, await fs.readFile(file));
    }
  } catch (e) {
    if (e.code !== 'ENOENT') return respond(400, 'text/plain', 'Bad request');
  }
  respond(404, 'text/plain', 'Not found');
}

function send(ws, data) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function error(ws, message) {
  send(ws, {type:'error', message});
}
function active(room) {
  return room.phase === 'playing' || room.phase === 'countdown';
}
function broadcast(room) {
  const snap = room.game?.snapshot() || {players: [...room.phones.values()].map(p => ({
    id:p.id, name:p.name, color:p.color, alive:true, bot:false, score:0, boost:100, dir:0
  })), trails:[], winner:null};
  const players = snap.players.map(p => ({
    ...p, wins:room.wins.get(p.id) || 0,
    connected:p.bot || p.id === 'local' || !!room.phones.get(p.id)?.socket
  }));
  const state = {
    type:'state', room:room.code, phase:room.phase, round:room.round,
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
function prune(room) {
  for (const [id, p] of room.phones) {
    if (!p.socket) {
      room.phones.delete(id);
      room.wins.delete(id);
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
  broadcast(room);
}
function finish(room, skipped = false) {
  room.remaining = 0;
  room.paused = false;
  room.phase = 'results';
  if (skipped) room.game.winner = null;
  const id = room.game.winner;
  if (id !== null) room.wins.set(id, (room.wins.get(id) || 0) + 1);
  broadcast(room);
}
function advance(room) {
  if (!room.host || room.paused) return;
  if (room.phase === 'countdown') {
    room.remaining--;
    if (!room.remaining) room.phase = 'playing';
    if (room.remaining % HZ === 0) broadcast(room);
  } else if (room.phase === 'playing') {
    if (room.game.tick()) finish(room);
    else broadcast(room);
  }
}

function createServer() {
  const rooms = new Map();
  const server = http.createServer(serve);
  const wss = new WebSocketServer({server, path:'/ws', maxPayload:2048});
  const timer = setInterval(() => {
    for (const room of rooms.values()) advance(room);
  }, 1000 / HZ);
  const cleanup = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.stale) ws.terminate();
      else { ws.stale = true; ws.ping(); }
    }
    for (const room of rooms.values()) {
      if (!room.host && Date.now() - room.lastHost > 300000) {
        rooms.delete(room.code);
        for (const p of room.phones.values()) p.socket?.close(1001, 'Room closed');
      }
    }
  }, 15000);
  server.on('close', () => {
    clearInterval(timer);
    clearInterval(cleanup);
    wss.close();
  });

  wss.on('connection', (ws, req) => {
    let room, rider, origin;
    try { origin = publicOrigin(req); } catch { return ws.close(1008); }
    ws.on('error', () => ws.terminate());
    ws.on('pong', () => { ws.stale = false; });
    ws.on('message', raw => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return error(ws, 'Invalid message.'); }
      if (!msg || typeof msg.type !== 'string') return;
      if (!room) {
        const code = typeof msg.room === 'string' ? msg.room.trim().toUpperCase() : '';
        const existing = rooms.get(code);
        if (msg.type === 'host') {
          if (existing && msg.token === existing.token) {
            room = existing;
            room.host?.close(4001, 'Host reconnected elsewhere');
          } else {
            if (rooms.size >= 128) return error(ws, 'No rooms available. Try again later.');
            let key;
            do { key = roomCode(); } while (rooms.has(key));
            room = {code:key, token:TOKEN(), phones:new Map(), wins:new Map(),
              phase:'lobby', remaining:0, round:0, paused:false, bots:0,
              w:msg.igloo ? 480 : 160, h:msg.igloo ? 60 : 86};
            rooms.set(key, room);
          }
          room.host = ws;
          send(ws, {type:'hosted', room:room.code, token:room.token, joinUrl:link(origin, room.code)});
        } else if (msg.type === 'join') {
          if (!existing) return error(ws, 'Room not found. Check the room code.');
          let p = [...existing.phones.values()].find(p => p.token === msg.token);
          if (!p) {
            if (msg.token) return error(ws, "Session expired. Join again.");
            if (existing.phase !== 'lobby') return error(ws, 'Wait for the lobby, then join again.');
            if (existing.phones.size >= MAX) return error(ws, 'Room full.');
            const name = typeof msg.name === 'string'
              ? [...msg.name.replace(/[\p{C}<>]/gu, '').trim()].slice(0,14).join('') : '';
            if (!name) return error(ws, 'Enter a player name.');
            const color = colours.find(c => ![...existing.phones.values()].some(v => v.color === c));
            p = {id:randomBytes(8).toString('hex'),token:TOKEN(),name,color};
            existing.phones.set(p.id, p);
          }
          room = existing;
          rider = p;
          rider.socket?.close(4001, 'Player reconnected elsewhere');
          rider.socket = ws;
          send(ws, {type:'joined', room:room.code, id:rider.id, token:rider.token});
        } else return error(ws, 'Host or join a room first.');
        return broadcast(room);
      }
      if ((rider ? rider.socket : room.host) !== ws) return;
      if (msg.type === 'input') {
        if (room.phase === 'playing' && room.host && !room.paused) {
          room.game.input(rider?.id || 'local', msg.action);
        }
      } else if (!rider) {
        if (msg.type === 'start') start(room, msg);
        if (msg.type === 'pause' && active(room)) {
          room.paused = !room.paused;
          broadcast(room);
        }
        if (msg.type === 'skip' && active(room)) finish(room, true);
        if (msg.type === 'lobby') {
          prune(room);
          Object.assign(room, {phase:'lobby', remaining:0, paused:false, game:null, bots:0});
          broadcast(room);
        }
      }
    });
    ws.on('close', () => {
      if (!room) return;
      if (rider && rider.socket === ws) {
        rider.socket = null;
        if (room.phase === 'lobby') {
          const expiry = setTimeout(() => {
            if (!rider.socket && room.phase === 'lobby' && room.phones.has(rider.id)) {
              room.phones.delete(rider.id);
              room.wins.delete(rider.id);
              broadcast(room);
            }
          }, 30000);
          expiry.unref();
        }
      } else if (room.host === ws) {
        room.host = null;
        room.lastHost = Date.now();
      } else return;
      broadcast(room);
    });
  });
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, '0.0.0.0', () => console.log('The Grid running on port ' + port));
}
module.exports = {createServer};
