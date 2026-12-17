'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { randomBytes, randomInt } = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const QRCode = require('qrcode');
const {send, error, MAX, colours} = require('./common');
const games = new Map([
  ['the-grid', require('./games/grid')],
  ['motion', require('./games/motion')],
  ['buttons', require('./games/buttons')],
  ['panel', require('./games/panel')],
  ['relay', require('./games/relay')]
]);
const HZ = 14;
const TOKEN = () => randomBytes(20).toString('hex');
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const roomCode = () => Array.from({length: 4}, () => alphabet[randomInt(alphabet.length)]).join('');
const fonts = {
  '/kanit.woff2': 'kanit/files/kanit-latin-900-italic.woff2',
  '/mono.woff2': 'ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2'
};
const files = new Map([
  ['/phone.html','text/html; charset=utf-8'],
  ['/motion.js','text/javascript; charset=utf-8'], ['/motion.css','text/css; charset=utf-8'],
  ['/panel.js','text/javascript; charset=utf-8'], ['/panel.css','text/css; charset=utf-8'],
  ['/relay.js','text/javascript; charset=utf-8'],
  ['/views/backdoor.js','text/javascript; charset=utf-8'], ['/views/backdoor.css','text/css; charset=utf-8'],
  ['/views/continue.js','text/javascript; charset=utf-8'], ['/views/continue.css','text/css; charset=utf-8'],
  ['/phone.js','text/javascript; charset=utf-8'],
  ['/phone.css','text/css; charset=utf-8'],
  ['/kanit.woff2','font/woff2'], ['/mono.woff2','font/woff2']
]);
function publicOrigin(req) {
  if (process.env.PUBLIC_URL) return new URL(process.env.PUBLIC_URL).origin;
  if (process.env.RAILWAY_PUBLIC_DOMAIN) return new URL('https://' + process.env.RAILWAY_PUBLIC_DOMAIN).origin;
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
async function serve(req, res, rooms) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' wss: ws:; frame-ancestors 'none'; base-uri 'none'");
  if (req.method !== 'GET' && req.method !== 'HEAD') return respond(405, 'text/plain', 'Method not allowed');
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
      const target = rooms.get(code);
      if (!target) return respond(404, 'text/plain', 'Room closed');
      const address = link(publicOrigin(req), code);
      if (target.qr?.address !== address) {
        target.qr = {address, png:QRCode.toBuffer(address, {width:640, margin:4})};
      }
      const png = await target.qr.png;
      // the QR is a public image: allow displays to draw it into a canvas or WebGL texture
      res.setHeader('Access-Control-Allow-Origin', '*');
      return respond(200, 'image/png', png);
    }
    const route = url.pathname === '/' ? '/phone.html' : url.pathname;
    const type = files.get(route);
    if (type) {
      const file = fonts[route] ? path.join(__dirname, 'node_modules/@fontsource', fonts[route])
        : path.join(__dirname, 'public', route);
      return respond(200, type, await fs.readFile(file));
    }
  } catch (e) {
    if (e.code !== 'ENOENT') return respond(400, 'text/plain', 'Bad request');
  }
  respond(404, 'text/plain', 'Not found');
}

function createServer({graceMs=300000, sweepMs=15000} = {}) {
  const rooms = new Map();
  const server = http.createServer((req,res) => serve(req,res,rooms));
  // displays may send up to 18 KB (a relay game's map); phones are held to 2 KB below
  const wss = new WebSocketServer({server, path:'/ws', maxPayload:18000});
  const timer = setInterval(() => {
    for (const room of rooms.values()) room.adapter.advance?.(room);
  }, 1000 / HZ);
  const cleanup = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.stale) ws.terminate();
      else { ws.stale = true; ws.ping(); }
    }
    for (const room of rooms.values()) {
      if (!room.host && Date.now() - room.lastHost > graceMs) {
        rooms.delete(room.code);
        for (const p of room.phones.values()) p.socket?.close(1001, 'Room closed');
      }
    }
  }, sweepMs);
  server.on('close', () => {
    clearInterval(timer);
    clearInterval(cleanup);
    wss.close();
  });

  wss.on('connection', (ws, req) => {
    if (wss.clients.size > 640) return ws.close(1013, 'Full');
    let room, rider, origin, count = 0, windowStart = Date.now();
    const timeout = setTimeout(() => { if (!room) ws.terminate(); }, 12000);
    timeout.unref();
    ws.once('close', () => clearTimeout(timeout));
    try { origin = publicOrigin(req); } catch { return ws.close(1008); }
    ws.on('error', () => ws.terminate());
    ws.on('pong', () => { ws.stale = false; });
    ws.on('message', raw => {
      if (Date.now() - windowStart >= 1000) { count = 0; windowStart = Date.now(); }
      if (++count > (room && !rider ? 160 : 40)) return ws.close(1008, 'Slow down');
      if (raw.length > 2048 && !(room && !rider)) return error(ws, 'Message too large.');
      let msg;
      try { msg = JSON.parse(raw); } catch { return error(ws, 'Invalid message.'); }
      if (!msg || typeof msg.type !== 'string') return;
      if (!room) {
        const code = typeof msg.room === 'string' ? msg.room.trim().toUpperCase() : '';
        const existing = rooms.get(code);
        if (msg.type === 'host') {
          const browser = req.headers.origin;
          const allowed = process.env.HOST_ORIGIN || 'https://bfc-chrisgreen.github.io';
          if (browser && browser !== allowed && browser !== origin &&
              !(process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(browser))) {
            return error(ws, 'This display origin is not enabled.');
          }
          const game = msg.game ?? 'the-grid';
          const adapter = games.get(game);
          if (!adapter) return error(ws, 'Unknown game.');
          if (existing && msg.token === existing.token && existing.kind === game) {
            room = existing;
            room.host?.close(4001, 'Host reconnected elsewhere');
          } else {
            if (rooms.size >= 32) return error(ws, 'No rooms available. Try again later.');
            let key;
            do { key = roomCode(); } while (rooms.has(key));
            room = {code:key, token:TOKEN(), phones:new Map(), wins:new Map(),
              phase:'lobby', round:0, paused:false, kind:game, adapter};
            adapter.init(room, msg);
            rooms.set(key, room);
          }
          room.host = ws;
          send(ws, {type:'hosted', game:room.kind, qrUrl:origin+'/qr?room='+room.code, room:room.code, token:room.token, joinUrl:link(origin, room.code)});
        } else if (msg.type === 'join') {
          if (!existing) return error(ws, 'Room not found. Check the room code.');
          let p = [...existing.phones.values()].find(p => p.token === msg.token);
          if (!p) {
            if (msg.token) return error(ws, "Session expired. Join again.");
            if (existing.phase !== 'lobby') return error(ws, 'Wait for the lobby, then join again.');
            if (existing.phones.size >= (existing.adapter.limit || MAX)) return error(ws, 'Room full.');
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
          send(ws, {type:'joined', game:room.kind, title:room.title, room:room.code, id:rider.id, token:rider.token});
        } else return error(ws, 'Host or join a room first.');
        return room.adapter.publish(room);
      }
      if ((rider ? rider.socket : room.host) !== ws) return;
      if (msg.type === 'input') {
        if ((room.phase === 'playing' || ((room.kind === 'motion' || room.adapter.lobbyInput) && room.phase === 'lobby')) && room.host && !room.paused) {
          room.adapter.input(room, rider, msg);
        }
      } else if (!rider) {
        room.adapter.command(room, msg);
      }
    });
    ws.on('close', () => {
      if (!room || !rooms.has(room.code)) return;
      if (rider && rider.socket === ws) {
        rider.socket = null;
        if (room.phase === 'lobby') {
          const expiry = setTimeout(() => {
            if (!rider.socket && room.phase === 'lobby' && room.phones.has(rider.id)) {
              room.phones.delete(rider.id);
              room.wins.delete(rider.id);
              room.adapter.publish(room);
            }
          }, 30000);
          expiry.unref();
        }
      } else if (room.host === ws) {
        room.host = null;
        room.lastHost = Date.now();
      } else return;
      room.adapter.publish(room);
    });
  });
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, '0.0.0.0', () => console.log('Igloo Multiplayer running on port ' + port));
}
module.exports = {createServer};
