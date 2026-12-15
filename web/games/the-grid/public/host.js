'use strict';
const $ = id=>document.getElementById(id);
const bundled=!!window.LocalEngine;
let railway=window.GRID_SERVER||'';
try{railway=localStorage.getItem('grid-domain')??railway}catch{}
const offline=bundled&&!railway;
const originURL=bundled?railway:location.origin;
function switchServer(domain){
  try{localStorage.setItem('grid-domain',domain);location.reload()}
  catch{$('notice').textContent='Enable site storage to remember your server.'}
}
if(bundled){
  $('network').hidden=false;
  $('network').textContent=offline?'Connect to Railway':'Use offline practice';
  $('network').onclick=()=>{if(!offline)switchServer('');else $('setup').hidden=false};
  $('cancel').onclick=()=>$('setup').hidden=true;
  for(const k of [...'1234567890qwertyuiopasdfghjklzxcvbnm-','⌫']){
    const b=document.createElement('button');b.textContent=k;
    b.onclick=()=>{const field=$('subdomain');field.value=k==='⌫'?field.value.slice(0,-1):(field.value+k).slice(0,63)};
    $('keys').append(b);
  }
  $('connectNow').onclick=()=>{
    const field=$('subdomain');
    const sub=field.value.trim().toLowerCase().replace(/^https:\/\//,'').replace(/\.up\.railway\.app\/?$/,'');
    if(!/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/.test(sub)){field.style.borderColor='#ff7979';return}
    switchServer('https://'+sub+'.up.railway.app');
  };
}

const igloo=new URLSearchParams(location.search).get('mode')==='igloo';
document.documentElement.classList.toggle('igloo',igloo);
document.body.classList.toggle('offline',offline);
const key='grid-host-'+igloo+originURL;
let bots=3,local=false,ws,state,audio,muted=false,ready=offline;
let credentials={};
try { credentials=JSON.parse(sessionStorage.getItem(key))||{} } catch {}
function soundIcon(){
  $('sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3Z '+(muted?'M16 9l6 6m0-6-6 6':'M15 8Q19 12 15 16M18 5Q25 12 18 19')+'"/></svg>';
}
function beep(freq,d=.1){
  if(muted || !audio)return;
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.frequency.value=freq;osc.type='triangle';
  gain.gain.value=.12;gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+d);
  osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+d);
}
document.addEventListener('pointerdown',()=>{if(window.AudioContext){audio??=new AudioContext();audio.resume()}},true);
$('sound').onclick=()=>{muted=!muted;soundIcon();beep(680)};
soundIcon();
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
function connect(){
  ws=new WebSocket(originURL.replace(/^http/,'ws')+'/ws');
  ws.onopen=()=>send({type:'host',igloo,...credentials});
  ws.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.type==='hosted'){
      ready=true;
      credentials={room:m.room,token:m.token};
      try{sessionStorage.setItem(key,JSON.stringify(credentials))}catch{}
      $('code').textContent=m.room;$('qr').src=originURL+'/qr?room='+m.room;
      $('qr').title=m.joinUrl;$('status').textContent='Room live';$('notice').textContent='';
    }else if(m.type==='state') render(m);
    else if(m.type==='error') $('notice').textContent=m.message;
  };
  ws.onclose=e=>{
    ready=false;
    $('status').textContent=$('stats').textContent=e.code===4001?'Room opened elsewhere':'Reconnecting…';
    $('start').disabled=$('local').disabled=true;
    if(e.code!==4001)setTimeout(connect,1200);
  };
}
function send(m){
  if(offline)return simulate(m);
  if(ws?.readyState===1)ws.send(JSON.stringify(m));
}
function update(){
  const n=state?.players.filter(p=>p.connected).length||0;
  $('bots').textContent=bots;
  $('plus').disabled=bots+n>=40;
  $('minus').disabled=!bots;
  $('start').disabled=!ready||(!n&&!bots&&!offline);
  $('start').textContent=offline?'Start practice':n?'Start round':'Watch bots';
  $('local').disabled=!ready||n>=40;
}
$('minus').onclick=()=>{bots--;update()};
$('plus').onclick=()=>{bots++;update()};
function start(play){local=play;send({type:'start',bots,local})}
$('start').onclick=()=>start(offline);
$('local').onclick=()=>start(true);
$('pause').onclick=()=>{if(offline&&state.phase==='playing'&&!state.players[0].alive){simulate({type:'lobby'});start(true)}else send({type:'pause'})};
$('again').onclick=()=>state.paused?send({type:'pause'}):start(local);
$('skip').onclick=()=>send({type:'skip'});
$('back').onclick=()=>send({type:'lobby'});
function move(action){
  if(!local||state?.phase!=='playing'||state.paused)return;
  send({type:'input',action});
}
document.querySelectorAll('[data-action]').forEach(b=>b.onpointerdown=e=>{e.preventDefault();move(b.dataset.action)});
document.onkeydown=e=>{
  const action={ArrowLeft:'left',ArrowRight:'right',KeyA:'left',KeyD:'right',Space:'boost'}[e.code];
  if(action&&state?.phase==='playing'&&!state.paused){e.preventDefault();if(!e.repeat) move(action)}
};
function render(s){
  const prev=state;
  state=s;
  const lobby=s.phase==='lobby';
  document.querySelector('main').hidden=!lobby;
  $('match').hidden=lobby;
  if(lobby){
    const riders=s.players.filter(p=>p.connected);
    $('count').textContent=offline?'Controls':'Riders  '+riders.length+' / 40';
    $('names').replaceChildren();
    if(!riders.length)$('names').textContent=offline?'Left / right to turn    •    Space to boost    •    The sides wrap around. Avoid the top and bottom rails.':'Waiting for players to scan the QR code…';
    for(const p of riders){
      const tag=document.createElement('span');tag.style.color=p.color;tag.textContent='◆ '+p.name;$('names').append(tag);
    }
    bots=Math.min(bots,40-riders.length);
    update();demoArena($('art'));return;
  }
  const me=s.players.find(p=>p.id==='local'),alive=s.players.filter(p=>p.alive).length;
  local=!!me;bots=s.bots;
  $('controls').hidden=!local;
  $('pause').textContent=offline&&me&&!me.alive?'Try again':'Pause';
  $('stats').textContent='Round '+s.round+'  /  '+alive+' left';
  $('pause').disabled=s.phase==='results'||s.paused;
  if(me){
    const boost=document.querySelector('[data-action=boost]');
    boost.textContent=me.alive?(me.boost===100?'Boost':me.boost+'%'):'Out';
    boost.disabled=!me.alive||me.boost<100;
    $('controls').style.color=me.color;
  }
  drawArena($('arena'),s);
  const counting=s.phase==='countdown'&&!s.paused;
  $('overlay').hidden=s.phase==='playing'&&!s.paused;
  if(prev?.phase==='countdown'&&s.phase==='playing')beep(900,.35);
  if(prev?.players.filter(p=>p.alive).length>alive)beep(100,.3);
  if($('overlay').hidden)return;
  if(counting&&prev?.countdown!==s.countdown)beep(460,.2);
  $('actions').hidden=counting;
  $('skip').hidden=!s.paused;
  $('again').textContent=s.paused?'Resume':'Play again';
  $('kicker').textContent='ROUND '+s.round+(counting?'  /  GET READY':s.paused?'':'  /  RESULTS');
  const victor=s.players.find(p=>p.id===s.winner);
  $('title').textContent=s.paused?'Paused':counting?s.countdown:victor?victor.name+' wins!':s.players.length===1?'Ride over':'Draw';
  $('title').style.color=victor?.color||'#c4ff39';
  $('leaders').replaceChildren();
  if(counting||s.paused){
    $('leaders').textContent=me?'Follow your colour':'Find your colour';
    $('leaders').style.color=me?.color||'white';
  }else{
    const sorted=[...s.players].sort((a,b)=>(b.id===s.winner)-(a.id===s.winner)||b.score-a.score);
    for(const p of sorted.slice(0,5)){
      const row=document.createElement('div');row.style.color=p.color;
      row.textContent=p.name+'  ·  '+p.score+' pts  ·  '+(p.wins||0)+' wins';$('leaders').append(row);
    }
  }
}
window.onresize=()=>state&&render(state);
document.fonts.ready.then(()=>{if(state)render(state)});
if(offline){
  $('status').textContent='Offline';$('invite').hidden=$('local').hidden=true;$('practice').hidden=false;
  simulate({type:'lobby'});
}else connect();
