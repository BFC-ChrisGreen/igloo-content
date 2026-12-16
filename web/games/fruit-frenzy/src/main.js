import {fromLauncher,goHome} from './allgames.js';
import {connectRemote} from './igloo-remote.js';
const el=id=>document.getElementById(id),canvas=el('screen'),arena=new FruitArena(canvas);
const igloo=Q.get('mode')==='igloo', HOME_AT=el('home');
document.documentElement.classList.toggle('igloo',igloo);
HOME_AT.hidden=!fromLauncher;
let homeDeadline=0;
HOME_AT.onclick=()=>{if(performance.now()<homeDeadline)return goHome();homeDeadline=performance.now()+4000;HOME_AT.textContent='Confirm exit';setTimeout(()=>HOME_AT.textContent='All games',4000)};
el('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
let audio,mute=false;
document.addEventListener('pointerdown',()=>{if(window.AudioContext&&!mute){audio??=new AudioContext();audio.resume()}},true);
el('sound').onclick=()=>{mute=!mute;el('sound').textContent=mute?'Sound off':'Sound on'};
function tone(f,t=.15){
 if(!audio||mute)return;
 const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime;
 o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(f*1.55,at+t);
 g.gain.value=.12;g.gain.exponentialRampToValueAtTime(.0001,at+t);
 o.connect(g).connect(audio.destination);o.start();o.stop(at+t);
}
let host=DOMAIN;
try{host=host||localStorage.getItem('grid-domain')}catch{}
if(!/^https:\/\/[a-z0-9-]+\.up\.railway\.app$/.test(host))host='';
if(['localhost','127.0.0.1'].includes(location.hostname)&&Q.has('test'))host='http://127.0.0.1:3814';
el('link').hidden=!!host;
el('link').onclick=()=>el('setup').hidden=false;
el('cancel').onclick=()=>el('setup').hidden=true;
const field=el('prefix');
for(const letter of '1234567890qwertyuiopasdfghjklzxcvbnm-⌫'){
 const b=document.createElement('button');b.textContent=letter;
 b.onclick=()=>field.value=letter==='⌫'?field.value.slice(0,-1):(field.value+letter).slice(0,63);
 el('keys').append(b);
}
el('save').onclick=()=>{
 const prefix=field.value.trim().toLowerCase().replace(/^https:\/\//,'').replace(/\.up\.railway\.app\/?$/,'');
 if(!/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/.test(prefix)){field.style.borderColor='red';return}
 try{localStorage.setItem('grid-domain','https://'+prefix+'.up.railway.app');location.reload()}
 catch{field.placeholder='Storage unavailable'}
};
let ws,room='',token='',online=false,people=[],players=[],phase='lobby',solo=false,seconds=0,previous=0,elapsed=0,priorPhase,gyro=false;
const send=msg=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))};
function lobby(){
 const n=people.length;
 el('gyro').hidden=igloo||n>0||!navigator.maxTouchPoints||!window.DeviceOrientationEvent;
 el('invite').hidden=!online;
 el('solo').hidden=!online||!!n;
 el('start').disabled=online&&!n;
 el('start').textContent=online?'Start round':'Play solo';
 el('help').innerHTML=online?'Enable motion and set your centre.<br>Use short wrist flicks to slice the fruit.':'Sweep across the fruit to slice it.<br>Chain quick hits for up to 5× points.';
 el('note').textContent=online?'Stand clear of others. Hold your phone firmly and keep your elbow close.':host?'Connecting to the phone server…':'Solo practice · Use your mouse or swipe across the screen.';
 el('roster').textContent=n?people.map(p=>p.name).join(' • '):'Waiting for players · Up to 8';
}
function connect(){
 ws=new WebSocket(host.replace(/^http/,'ws')+'/ws');
 ws.onopen=()=>send({type:'host',game:'motion',room,token});
 ws.onmessage=e=>{
  const m=JSON.parse(e.data);
  if(m.type==='hosted'){
   if(room&&room!==m.room&&!solo)menu();
   online=true;el('link').hidden=true;room=m.room;token=m.token;
   el('qr').src=m.qrUrl;el('code').textContent=room;lobby();
  }
  if(m.type==='state'){
   people=m.players.filter(p=>p.connected);
   if(phase==='lobby')lobby();
   if(!solo&&phase==='paused'&&m.phase==='playing'&&!m.paused)send({type:'pause'});
  }
  if(m.type==='motion'&&!solo)aim(m.id,m.x,m.y,m.slice);
  if(m.type==='error'){if(!solo)menu();el('note').textContent=m.message}
 };
 ws.onclose=()=>{
  online=false;el('link').hidden=false;people=[];
  if(!solo&&['playing','count'].includes(phase))freeze();
  lobby();setTimeout(connect,2400);
 };
}
function aim(id,x,y,cut){
 const p=players.find(p=>p.id===id);if(!p)return;
 if(cut&&phase==='playing'&&p.seen){
  const pts=arena.slice(id,p.x,p.y,x,y);
  if(pts){p.score+=pts;tone(430+pts*10);if(!solo)send({type:'player',id,score:p.score})}
 }
 Object.assign(p,{x,y,seen:true});
}
function ui(){
 for(const id of ['lobby','head','note'])el(id).hidden=phase!=='lobby';
 el('hud').hidden=phase!=='playing';
 el('cue').hidden=phase!=='count';
 el('panel').hidden=!['paused','done'].includes(phase);
 canvas.style.width=igloo&&phase!=='lobby'?Math.min(100,17*players.length)+'vw':'100%';
}
function start(local){
 if(!local&&(!online||!people.length))return;
 solo=local;
 players=(solo?[{id:'me',name:'You',color:'#dfff56'}]:people).map(p=>({...p,x:.5,y:.5,score:0,seen:false}));
 if(!solo){
  for(const p of players)send({type:'player',id:p.id,score:0});
  send({type:'start'});
 }
 arena.reset();elapsed=0;seconds=3;previous=performance.now();phase='count';ui();
}
function menu(){
 if(!solo&&online)send({type:'lobby'});
 if(gyro)closeGyro();
 phase='lobby';players=[];ui();lobby();
}
function results(paused){
 phase=paused?'paused':'done';ui();
 const top=[...players].sort((a,b)=>b.score-a.score);
 el('title').textContent=paused?'Paused':top.length===1?'Time’s up!':top[0].score===top[1].score?'It’s a tie!':'Final scores';
 el('again').textContent=paused?'Resume':'Play again';
 el('ranking').replaceChildren();
 top.forEach(p=>{const row=document.createElement('div');row.style.color=p.color;row.textContent=p.name+' · '+p.score+' pts';el('ranking').append(row)});
}
function freeze(){priorPhase=phase;results(true);if(!solo&&online)send({type:'pause'})}
function closeGyro(){
 window.motionPad.hide();gyro=false;el('recenter').hidden=true;
}
el('gyro').onclick=()=>{
 gyro=true;
 window.motionPad.show({phase:'playing'},{name:'You'},m=>aim('me',m.x,m.y,m.slice));
 const exit=el('ff-touch');
 exit.textContent='Cancel';
 exit.onclick=closeGyro;
 const enable=el('ff-enable');
 const handler=enable.originalHandler??=enable.onclick;
 enable.onclick=async()=>{
   const ok=enable.textContent==='Set centre';
   await handler();
   if(ok&&enable.textContent==='Recentre'){
     el('ff-panel').hidden=true;el('recenter').hidden=false;
     el('recenter').onclick=()=>handler();
     start(true);
   }
 };
 enable.click();
};
el('start').onclick=()=>start(!online);
el('solo').onclick=()=>{if(!people.length)start(true)};
el('pause').onclick=freeze;
el('back').onclick=menu;
el('again').onclick=()=>{
 if(phase==='done'){if(!solo&&!people.length)return menu();return start(solo)}
 if(!solo&&!online)return;
 phase=priorPhase;previous=performance.now();ui();if(!solo)send({type:'pause'});
};
function mouse(e,cut){
 if(!solo||gyro)return;
 const b=canvas.getBoundingClientRect();
 aim('me',(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height,cut);
}
canvas.onpointerdown=e=>mouse(e,false);
canvas.onpointermove=e=>mouse(e,true);
canvas.onpointerleave=()=>{if(players[0]&&solo&&!gyro)players[0].seen=false};
function frame(now){
 const dt=Math.max(0,(now-previous)/1000);previous=now;
 if(phase==='lobby')arena.draw([],now/1000,false);
 if(phase==='count'){
  seconds-=dt;
  const n=String(Math.ceil(seconds));
  if(el('cue').textContent!==n){tone(seconds<=0?860:400);el('cue').textContent=n}
  arena.draw(players,0,false);
  if(seconds<=0){seconds=90;phase='playing';ui()}
 }
 if(phase==='playing'){
  elapsed+=dt;seconds=Math.max(0,seconds-dt);
  arena.draw(players,elapsed,true);
  const t=Math.ceil(seconds);
  el('clock').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  if(!seconds){tone(640,.55);if(!solo)send({type:'finish'});results(false)}
 }
 requestAnimationFrame(frame);
}
connectRemote(null,{id:'fruit-frenzy',title:'Fruit Frenzy 360°',state:()=>({
 phase:phase==='lobby'?'intro':phase==='done'?'won':phase,untimed:true,
 actions:['start','pause','again','back'].filter(id=>el(id).getClientRects().length&&!el(id).disabled).map(id=>({id,label:el(id).textContent}))
}),cmd:m=>{if(m.cmd==='action'&&['start','pause','again','back'].includes(m.id)&&el(m.id).getClientRects().length)el(m.id).click()}});
lobby();if(host)connect();requestAnimationFrame(frame);
