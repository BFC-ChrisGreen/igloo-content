'use strict';
// Run the phone script against the real WebSocket service with a small DOM stand-in.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const vm = require('node:vm');
const WebSocket = require('ws');
const {createServer} = require('./server');

function element() {
  return {
    style:{setProperty(){}},dataset:{},classList:{add(){},remove(){}},
    value:'',parentElement:{},children:[],listeners:{},
    addEventListener(k,fn){this.listeners[k]=fn;},
    append(node){this.children.push(node);},replaceChildren(){this.children=[];}
  };
}
async function waitFor(check) {
  for (let i=0;i<250;i++) {
    if (check()) return;
    await new Promise(resolve=>setTimeout(resolve,20));
  }
  assert.fail('Timed out waiting for '+check);
}
for (const game of ['buttons','the-grid']) {
  test('scan and join with no typing, then send a touch input for '+game, async t=>{
    const server=createServer();
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const base='127.0.0.1:'+server.address().port;
    const host=new WebSocket('ws://'+base+'/ws',{origin:'https://bfc-chrisgreen.github.io'});
    let phone,room,state,press;
    t.after(()=>{phone?.terminate();host.terminate();server.close();});
    host.on('message',raw=>{
      const data=JSON.parse(raw);
      if(data.type==='hosted')room=data.room;
      if(data.type==='state')state=data;
      if(data.type==='input')press=data;
    });
    await once(host,'open');
    host.send(JSON.stringify({type:'host',game,buttons:['Ready','Wait']}));
    await waitFor(()=>room);
    const location=new URL('http://'+base+'/phone.html?room='+room);
    const markup=await (await fetch(location)).text();
    const nodes=Object.fromEntries([...markup.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],element()]));
    const script=await (await fetch(new URL('/phone.js',location))).text();
    const document={body:element(),getElementById:id=>nodes[id],createElement:element,activeElement:{blur(){}}};
    const context=vm.createContext({document,location,URL,URLSearchParams,navigator:{},
      history:{replaceState(){}},localStorage:{getItem(){},setItem(){}},window:element(),
      WebSocket:class extends WebSocket { constructor(url){super(url);phone=this;} },
      setTimeout,clearTimeout});
    vm.runInContext(script,context);
    assert.equal(nodes.room.parentElement.hidden,true);
    nodes.join.listeners.submit({preventDefault(){}});
    await waitFor(()=>state?.players.length===1);
    assert.match(state.players[0].name,/^Guest /);
    host.send(JSON.stringify({type:'start'}));
    const key=()=>game==='buttons'?nodes.keys.children[0]:nodes.right;
    await waitFor(()=>state.phase==='playing' && key()?.disabled===false);
    key().listeners.pointerdown({button:0,preventDefault(){}});
    if(game==='buttons') await waitFor(()=>press?.action==='Ready');
    else await waitFor(()=>state.players[0].dir===1);
    vm.runInContext('showForm("")',context);
  });
}
