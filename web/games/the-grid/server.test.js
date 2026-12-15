'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const WebSocket = require('ws');
const {createServer} = require('./server');

async function setup(t) {
  const server = createServer();
  server.listen(0,'127.0.0.1');
  await once(server, 'listening');
  const base = '127.0.0.1:' + server.address().port;
  const clients = [];
  t.after(async () => {
    for (const ws of clients) ws.terminate();
    server.close();
    await once(server, 'close');
  });
  async function connect() {
    const ws = new WebSocket('ws://' + base + '/ws');
    clients.push(ws);
    const inbox = [];
    ws.on('message', raw => inbox.push(JSON.parse(raw)));
    await once(ws, 'open');
    return {
      send: data => ws.send(JSON.stringify(data)),
      close: () => ws.close(),
      async expect(type, predicate = () => true) {
        const deadline = Date.now() + 5500;
        while (Date.now() < deadline) {
          while (inbox.length) {
            const message = inbox.shift();
            if (message.type === type && predicate(message)) return message;
          }
          await new Promise(resolve => setTimeout(resolve, 10));
        }
        throw Error('Timed out waiting for ' + type + ' ' + predicate);
      }
    };
  }
  return {connect, get: route => fetch('http://' + base + route)};
}

test('serves the display, controller, fonts, health and QR image', async t => {
  const {get} = await setup(t);
  assert.equal(await (await get('/health')).text(), 'ok');
  for (const url of ['/', '/phone.html', '/kanit.woff2', '/mono.woff2']) {
    assert.equal((await get(url)).status, 200, url);
  }
  const qr = await get('/qr?room=ABCD');
  assert.equal(qr.headers.get('content-type'), 'image/png');
  assert.equal(Buffer.from(await qr.arrayBuffer()).subarray(1,4).toString(), 'PNG');
  assert.equal((await get('/qr?room=invalid')).status,400);
  assert.equal((await get('/server.js')).status,404);
});

test('phone, local player and bots can join, pause, drive, reconnect and restart', async t => {
  const {connect} = await setup(t);
  const host = await connect();
  host.send({type:'host',igloo:true});
  const {room,token,joinUrl} = await host.expect('hosted');
  assert.match(room,/^[A-Z]{4}$/);
  assert.ok(joinUrl.endsWith('/phone.html?room='+room));
  const phone = await connect();
  phone.send({type:'join',room,name:'Test player, long name'});
  const player = await phone.expect('joined');
  const lobby = await host.expect('state', s => s.players.length === 1);
  assert.equal(lobby.w,480);
  assert.equal(lobby.h,60);
  assert.equal(lobby.players[0].name.length,14);
  phone.send({type:'start',bots:10});
  host.send({type:'start',local:true,bots:2});
  const countdown = await phone.expect('state', s => s.phase === 'countdown');
  assert.equal(countdown.countdown,3);
  assert.equal(countdown.players.length,4);
  assert.equal(countdown.bots,2);
  assert.equal(countdown.trails,undefined);
  host.send({type:'pause'});
  await phone.expect('state', s => s.paused);
  host.send({type:'pause'});
  await phone.expect('state', s => s.phase === 'playing');
  phone.send({type:'input',action:'right'});
  host.send({type:'input',action:'boost'});
  const live = await host.expect('state', s => s.players[0]?.dir === 1 && s.players[1]?.boost === 0);
  assert.ok(live.trails[1].length > 2);
  assert.equal(live.players[1].id, 'local');
  host.close();
  await phone.expect('state', s => s.paused);
  const resumed = await connect();
  resumed.send({type:'host',room,token});
  assert.equal((await resumed.expect('hosted')).room,room);
  const second = await connect();
  second.send({type:'join',room,name:'Unknown'});
  await second.expect('error');
  second.send({type:'join',room,token:player.token});
  assert.equal((await second.expect('joined')).id,player.id);
  resumed.send({type:'skip'});
  assert.equal((await second.expect('state',s => s.phase === 'results')).winner,null);
  resumed.send({type:'lobby'});
  assert.equal((await second.expect('state', s => s.phase === 'lobby')).players.length,1);
  resumed.send({type:'start',bots:100});
  const next = await second.expect('state', s => s.phase === 'countdown');
  assert.equal(next.round,2);
  assert.equal(next.players.length,40);
  assert.equal(new Set(next.players.map(p => p.color)).size,40);
});

test('winner receives a win retained across rounds', async t => {
  const {connect} = await setup(t);
  const host = await connect();
  host.send({type:'host'});
  const {room} = await host.expect('hosted');
  const phone = await connect();
  phone.send({type:'join',room,name:'Alex'});
  const {id} = await phone.expect('joined');
  host.send({type:'start',local:true});
  await host.expect('state', s => s.phase === 'playing');
  host.send({type:'input',action:'left'});
  const result = await phone.expect('state', s => s.phase === 'results');
  assert.equal(result.winner,id);
  assert.equal(result.players[0].wins,1);
  host.send({type:'start',local:true});
  assert.equal((await host.expect('state', s => s.round === 2)).players[0].wins,1);
});
