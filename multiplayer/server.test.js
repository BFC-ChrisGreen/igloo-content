'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const WebSocket = require('ws');
const {createServer} = require('./server');

async function setup(t,opts) {
  const server = createServer(opts);
  server.listen(0,'127.0.0.1');
  await once(server, 'listening');
  const base = '127.0.0.1:' + server.address().port;
  const clients = [];
  t.after(async () => {
    for (const ws of clients) ws.terminate();
    server.close();
    await once(server, 'close');
  });
  async function connect(headers={}) {
    const ws = new WebSocket('ws://' + base + '/ws', {headers});
    clients.push(ws);
    const inbox = [];
    ws.on('message', raw => inbox.push(JSON.parse(raw)));
    await once(ws, 'open');
    return {
      address: base,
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
  return {connect, get: (route, options) => fetch('http://' + base + route, options)};
}

test('serves the display, controller, fonts, health and QR image', async t => {
  const {get,connect} = await setup(t);
  const host = await connect();
  host.send({type:"host"});
  const {room} = await host.expect("hosted");
  assert.equal(await (await get('/health')).text(), 'ok');
  for (const url of ['/', '/phone.html', '/panel.js', '/panel.css', '/relay.js', '/kanit.woff2', '/mono.woff2']) {
    assert.equal((await get(url)).status, 200, url);
  }
  const qr = await get("/qr?room="+room);
  assert.equal(qr.headers.get('content-type'), 'image/png');
  assert.equal(qr.headers.get('access-control-allow-origin'), '*');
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

test('Pages host receives a public HTTPS controller address and matching QR behind Railway', async t => {
  const {connect, get} = await setup(t);
  const headers = {host:'igloo-multiplayer-test.up.railway.app','x-forwarded-proto':'https'};
  const host = await connect({...headers, origin:'https://bfc-chrisgreen.github.io'});
  host.send({type:'host',igloo:true});
  const {room,joinUrl,qrUrl} = await host.expect('hosted');
  assert.equal(joinUrl,'https://'+headers.host+'/phone.html?room='+room);
  assert.equal(qrUrl,'https://'+headers.host+'/qr?room='+room);
  const expected = await require('qrcode').toBuffer(joinUrl, {width:640,margin:4});
  // Node fetch may replace Host. Use an ordinary HTTP request with proxy headers.
  const data = await new Promise((resolve,reject) => {
    const request = require('node:http').get('http://' + host.address + '/qr?room='+room, {headers}, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    });
    request.on('error',reject);
  });
  assert.ok(data.equals(expected));
  assert.equal((await get('/qr?room=IIII')).status,404);
  const other = await connect({origin:'https://unrelated.example'});
  other.send({type:'host'});
  await other.expect('error', e => e.message.includes('origin'));
});

test('different games run together with private roles, scoped input and reconnects', async t => {
  const {connect} = await setup(t);
  const [grid,quiz,a,b,c] = await Promise.all(Array.from({length:5}, () => connect()));
  grid.send({type:'host'});
  quiz.send({type:'host',game:'buttons',title:'Quiz',buttons:['Yes','No']});
  const other = await grid.expect('hosted');
  const {room} = await quiz.expect('hosted');
  assert.notEqual(room, other.room);
  a.send({type:'join',room,name:'Amy'});
  b.send({type:'join',room,name:'Bill'});
  c.send({type:'join',room:other.room,name:'Cora'});
  const amy = await a.expect('joined');
  const bill = await b.expect('joined');
  assert.equal((await c.expect('joined')).game,'the-grid');
  const pair = await quiz.expect('state',s => s.players.length===2);
  assert.ok(pair.players.every(p => p.name!=='Cora' && !p.token));
  quiz.send({type:'player',id:amy.id,team:'Blue',role:'Captain',buttons:['Go'],hint:'Your turn',score:12});
  quiz.send({type:'start'});
  const first = await a.expect('state',s => s.phase==='playing');
  const second = await b.expect('state',s => s.phase==='playing');
  assert.equal(first.players[0].role,'Captain');
  assert.equal(first.players[0].score,12);
  assert.deepEqual(first.buttons,['Go']);
  assert.deepEqual(second.buttons,['Yes','No']);
  assert.equal(second.players.length,1);
  assert.equal(second.players[0].id,bill.id);
  assert.ok(!JSON.stringify(second).includes('Captain'));
  a.send({type:'input',action:'No'});
  a.send({type:'input',id:bill.id,action:'Go'});
  assert.deepEqual(await quiz.expect('input'),{type:'input',action:'Go',id:amy.id,round:1});
  quiz.send({type:'pause'});
  await a.expect('state',s=>s.paused);
  a.send({type:'input',action:'Go'});
  const resumed = await connect();
  resumed.send({type:'join',room,token:amy.token});
  assert.equal((await resumed.expect('joined')).id,amy.id);
  assert.deepEqual((await resumed.expect('state')).buttons,['Go']);
  quiz.send({type:'pause'});
  await b.expect('state',s=>!s.paused);
  b.send({type:'input',action:'Yes'});
  assert.equal((await quiz.expect('input')).id,bill.id);
  quiz.send({type:'finish'});
  await resumed.expect('state',s=>s.phase==='results');
  quiz.send({type:'lobby'});
  await b.expect('state',s=>s.phase==='lobby');
  quiz.send({type:'configure',buttons:[]});
  await quiz.expect('error');
});

test('40 live controllers receive distinct colours and a 41st is refused',async t=>{
  const {connect}=await setup(t);
  const host=await connect();
  host.send({type:'host',igloo:true});
  const {room}=await host.expect('hosted');
  const phones=await Promise.all(Array.from({length:40},()=>connect()));
  await Promise.all(phones.map((p,i)=>{
    p.send({type:'join',room,name:'Phone '+i});
    return p.expect('joined');
  }));
  const full=await host.expect('state',s=>s.players.length===40);
  assert.equal(new Set(full.players.map(p=>p.color)).size,40);
  const extra=await connect();
  extra.send({type:'join',room,name:'Extra'});
  assert.match((await extra.expect('error')).message,/full/i);
  host.send({type:'start'});
  await Promise.all(phones.map(p=>p.expect('state',s=>s.phase==='playing')));
  phones.forEach(p=>p.send({type:'input',action:'boost'}));
  await host.expect('state',s=>s.players.every(p=>p.boost<100));
});

test('room expiry closes the QR and releases the room',async t=>{
  const {connect,get}=await setup(t,{graceMs:80,sweepMs:50});
  const host=await connect();
  host.send({type:'host',game:'buttons'});
  const {room}=await host.expect('hosted');
  host.close();
  await new Promise(r=>setTimeout(r,260));
  assert.equal((await get('/qr?room='+room)).status,404);
  const player=await connect();
  player.send({type:'join',room,name:'Late'});
  await player.expect('error',s=>s.message.includes('not found'));
});

test('motion rooms route only valid, identified samples and respect pause', async t => {
  const {connect}=await setup(t);
  const [host,phone]=await Promise.all([connect({origin:'https://bfc-chrisgreen.github.io'}),connect()]);
  host.send({type:'host',game:'motion'});
  const {room}=await host.expect('hosted');
  phone.send({type:'join',room,name:'Test'});
  const {id}=await phone.expect('joined');
  assert.equal((await phone.expect('state')).game,'motion');
  phone.send({type:'input',x:-1,y:1});
  phone.send({type:'input',x:.4,y:.3,id:'other'});
  assert.deepEqual(await host.expect('motion'),{type:'motion',x:.4,y:.3,id,slice:false,round:0});
  host.send({type:'start'});
  await phone.expect('state',s=>s.phase==='playing');
  phone.send({type:'input',x:.65,y:.53,slice:true});
  assert.equal((await host.expect('motion')).slice,true);
  host.send({type:'pause'});
  await phone.expect('state',s=>s.paused);
  phone.send({type:'input',x:.2,y:.3,slice:true});
  await new Promise(r=>setTimeout(r,50));
  host.send({type:'pause'});
  await phone.expect('state',s=>!s.paused);
  phone.send({type:'input',x:.8,y:.3});
  assert.equal((await host.expect('motion')).x,.8);
});

test('panel rooms give each phone its own controls, order card and alert, and validate input', async t => {
  const {connect}=await setup(t);
  const [host,a,b]=await Promise.all([connect({origin:'https://bfc-chrisgreen.github.io'}),connect(),connect()]);
  host.send({type:'host',game:'panel',title:'Neon Shift'});
  const {room}=await host.expect('hosted');
  a.send({type:'join',room,name:'Amy'}); b.send({type:'join',room,name:'Bo'});
  const amy=await a.expect('joined'); const bo=await b.expect('joined');
  await host.expect('state',s=>s.players.length===2);
  host.send({type:'player',id:amy.id,role:'Network',theme:'#33ccff',controls:[
    {id:'reboot',label:'Reboot router',kind:'button'},{id:'shield',label:'Shield',kind:'switch'},{id:'fans',label:'Fans',kind:'dial',max:4}],
    card:{text:'Hit DEPLOY PATCH',secs:6,serial:1},alert:'warn'});
  host.send({type:'player',id:bo.id,controls:[{id:'bad id!',label:'x',kind:'button'}]});
  assert.match((await host.expect('error')).message,/controls/);
  host.send({type:'player',id:bo.id,role:'Cloud',controls:[{id:'patch',label:'Deploy patch',kind:'button'}]});
  host.send({type:'start'});
  const sa=await a.expect('state',s=>s.phase==='playing'&&s.controls.length===3);
  assert.equal(sa.card.text,'Hit DEPLOY PATCH'); assert.equal(sa.alert,'warn'); assert.equal(sa.theme,'#33ccff');
  assert.equal(sa.controls[2].max,4);
  const sb=await b.expect('state',s=>s.phase==='playing'&&s.controls.length===1);
  assert.equal(sb.card,null);
  assert.ok(!JSON.stringify(sb).includes('Reboot'));
  // input: only your own controls, values clamped
  b.send({type:'input',control:'reboot'});
  b.send({type:'input',control:'patch',value:9});
  assert.deepEqual(await host.expect('input'),{type:'input',id:bo.id,control:'patch',value:1,round:1});
  a.send({type:'input',control:'fans',value:9});
  assert.equal((await host.expect('input')).value,4);
  a.send({type:'input',control:'shield',value:'on'});
  a.send({type:'input',control:'shield',value:1});
  const sw=await host.expect('input');
  assert.equal(sw.control,'shield'); assert.equal(sw.value,1);
  // values survive a reconnect
  const back=await connect();
  back.send({type:'join',room,token:amy.token});
  await back.expect('joined');
  const again=await back.expect('state');
  assert.deepEqual(again.values,{shield:1,fans:4});
  // status line, finish clears cards, lobby clears alerts
  host.send({type:'status',text:'City stability 80%'});
  assert.equal((await b.expect('state',s=>s.status)).status,'City stability 80%');
  host.send({type:'finish'});
  assert.equal((await back.expect('state',s=>s.phase==='results')).card,null);
  host.send({type:'lobby'});
  assert.equal((await back.expect('state',s=>s.phase==='lobby')).alert,'');
});

test('relay rooms pass JSON between the display and one phone, including in the lobby', async t => {
  const {connect}=await setup(t);
  const [host,a,b]=await Promise.all([connect({origin:'https://bfc-chrisgreen.github.io'}),connect(),connect()]);
  host.send({type:'host',game:'relay',title:'BACKDOOR',view:'backdoor'});
  const {room}=await host.expect('hosted');
  a.send({type:'join',room,name:'Amy'}); b.send({type:'join',room,name:'Bo'});
  const amy=await a.expect('joined'); const bo=await b.expect('joined');
  const st=await a.expect('state');
  assert.equal(st.game,'relay'); assert.equal(st.view,'backdoor');
  await host.expect('state',s=>s.players.length===2);
  // phones can talk in the lobby (to pick a role)
  a.send({type:'input',data:{pick:'hacker'}});
  assert.deepEqual(await host.expect('input'),{type:'input',id:amy.id,data:{pick:'hacker'},round:0});
  // a big map goes to one phone only
  const map={tiles:'x'.repeat(9000)};
  host.send({type:'to',id:amy.id,data:map});
  assert.equal((await a.expect('data')).data.tiles.length,9000);
  host.send({type:'all',data:{ping:1}});
  assert.deepEqual((await b.expect('data')).data,{ping:1});
  // phones are held to small messages
  b.send({type:'input',data:{junk:'y'.repeat(3000)}});
  assert.match((await b.expect('error')).message,/too large/);
  host.send({type:'player',id:bo.id,role:'Thief'});
  host.send({type:'start'});
  const sb=await b.expect('state',s=>s.phase==='playing');
  assert.equal(sb.players[0].role,'Thief');
});
