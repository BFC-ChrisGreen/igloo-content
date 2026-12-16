(() => {
  'use strict';
  let root, send, tick, timeout, wake, mode, live, sample, origin, last, pointer, prompt, serial=0;
  const $ = id => document.getElementById('ff-'+id);
  const rad = Math.PI/180, clamp = v => Math.max(0,Math.min(1,v));
  let x=.5, y=.5, slash=false, dirty=false, next=0;
  function point(a,b,cut=false) {
    x=clamp(a); y=clamp(b); slash ||= cut; dirty=true;
    $('dot').style.left=x*100+'%';
    $('dot').style.top=y*100+'%';
  }
  function flush() {
    if(!send || !live || !dirty || performance.now()<next) return;
    next=performance.now()+49;
    send({type:'input',x:+x.toFixed(4),y:+y.toFixed(4),slice:slash});
    $('target').classList.toggle('slash',slash);
    slash=dirty=false;
  }
  function change(m,note) {
    mode=m;
    $('tip').textContent=note;
    $('enable').textContent=({waiting:'Waiting for motion…',calibrate:'Set centre',aim:'Recentre'})[m]||'Enable motion';
    $('enable').disabled=m==='waiting';
    $('touch').textContent=m==='touch'?'Touch mode active':'Use touch instead';
    $('touch').disabled=m==='touch';
    $('adjust').hidden=m!=='aim';
    $('target').classList.toggle('touch',m==='touch');
    $('target').classList.remove('slash');
    slash=false; last=null; pointer=null;
  }
  function touch(msg='Drag here to slice. Watch your lane on the big screen.') {
    serial++;
    clearTimeout(timeout);
    window.removeEventListener('deviceorientation',sense);
    change('touch',standalone?'Motion unavailable. Cancel and choose Play solo to swipe instead.':msg);
    if(standalone){$('touch').disabled=false;$('touch').textContent='Cancel'}
    point(.5,.5);
  }
  function centre() {
    if(!sample) return touch('Motion signal lost. Drag here to slice or try motion again.');
    origin=sample;
    change('aim','Keep a firm grip. Aim slowly and flick your wrist to slice.');
    point(.5,.5);
  }
  // Rear-facing normal of the device from the intrinsic Z-X′-Y″ orientation.
  // This avoids a singularity at portrait upright and works for either landscape grip.
  function sense(e) {
    if(![e.alpha,e.beta,e.gamma].every(Number.isFinite)) return;
    const a=e.alpha*rad,b=e.beta*rad,c=e.gamma*rad;
    const u=Math.sin(c),v=Math.sin(b)*Math.cos(c);
    const east=-Math.cos(a)*u-Math.sin(a)*v, north=-Math.sin(a)*u+Math.cos(a)*v;
    if(Math.hypot(east,north)<.25) return;
    const t=performance.now();
    sample={yaw:Math.atan2(east,north),pitch:Math.asin(-Math.cos(b)*Math.cos(c)),t};
    if(mode==='waiting') {
      clearTimeout(timeout);
      change('calibrate','Hold your phone upright, screen facing you. Face your lane and tap Set centre.');
    }
    if(mode!=='aim') return;
    const delta=sample.yaw-origin.yaw;
    const gain=Number($('gain').value)/100;
    const px=clamp(.5+Math.atan2(Math.sin(delta),Math.cos(delta))*gain/(48*rad));
    const py=clamp(.5-(sample.pitch-origin.pitch)*gain/(38*rad));
    const dt=last && t-last.t, d=last && Math.hypot(px-last.x,py-last.y);
    if(!last || dt>=8) {
      point(px,py,!!last && dt<160 && d>.009 && d<.6 && d/dt>.00112);
      last={x:px,y:py,t};
    }
  }
  async function enable() {
    if(mode==='calibrate'||mode==='aim') return centre();
    const api=window.DeviceOrientationEvent;
    if(!window.isSecureContext || !api) return touch('Motion needs a compatible browser over HTTPS. Drag here to slice.');
    const attempt=++serial;
    sample=null;
    change('waiting','Allow orientation access, then hold your phone upright.');
    try {
      const permission=api.requestPermission ? await api.requestPermission() : 'granted';
      if(serial!==attempt)return;
      if(permission!=='granted') return touch('Motion permission declined. Drag here to slice.');
      window.addEventListener('deviceorientation',sense);
      timeout=setTimeout(()=>touch('No motion detected. Drag here or hold the phone upright and retry.'),5000);
    } catch {
      if(serial===attempt)touch('Motion unavailable. Drag here to slice.');
    }
  }
  async function stayAwake(){
    if(wake || !send || document.hidden || !navigator.wakeLock) return;
    try{
      const lock=await navigator.wakeLock.request('screen');
      if(!send||wake) return lock.release();
      wake=lock;
      lock.addEventListener('release',()=>{if(wake===lock)wake=null});
    }catch{}
  }
  function build(){
    root=document.createElement('section');
    root.id='ff-panel';
    root.innerHTML='<div id="ff-user"><b id="ff-name"></b><strong id="ff-score"></strong></div>'+
      '<div id="ff-target"><div id="ff-dot"></div><span id="ff-phase"></span></div>'+
      '<div id="ff-footer"><p id="ff-tip" aria-live="polite"></p>'+
      '<label id="ff-adjust">Sensitivity<input type="range" min="60" max="180" value="100" id="ff-gain"></label>'+
      '<button id="ff-enable">Enable motion</button><button id="ff-touch">Use touch instead</button></div>';
    document.querySelector('main').append(root);
    $('enable').onclick=enable;
    $('touch').onclick=()=>touch();
    const target=$('target');
    function drag(e,cut){
      const r=target.getBoundingClientRect();
      point((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,cut);
      flush();
    }
    target.onpointerdown=e=>{
      if(mode!=='touch'||!e.isPrimary)return;
      target.setPointerCapture(e.pointerId);
      pointer=e.pointerId; slash=false;
      next=0; drag(e,false);
    };
    target.onpointermove=e=>{if(e.pointerId===pointer)drag(e,true)};
    target.onlostpointercapture=()=>pointer=null;
    document.addEventListener('visibilitychange',stayAwake);
  }
  const standalone=!!document.getElementById('gyro');
  window.motionPad={
    show(state,me,transmit){
      if(!root)build();
      const first=!send;
      send=transmit;
      if(first){
        document.body.classList.add('ff-motion');
        root.hidden=false;
        change('init','Stand clear of others. Hold your phone securely and use small wrist movements.');
        point(.5,.5);
        tick=setInterval(()=>{
          flush();
        },50);
        stayAwake();
      }
      document.getElementById('brand').textContent='FRUIT FRENZY';
      $('name').textContent=me.name;
      $('score').textContent=(me.score||0)+' PTS';
      $('phase').textContent=state.paused?'Paused':state.phase==='results'?'Round over':state.phase==='playing'?'Slice!':'Get ready';
      const enabled=!state.paused && state.phase!=='results';
      if(enabled!==live){dirty=true;slash=false;last=null}
      live=enabled;
    },
    hide(){
      if(!root)return;
      serial++; clearTimeout(timeout); clearInterval(tick);
      window.removeEventListener('deviceorientation',sense);
      root.hidden=true; send=null; live=false; wake?.release(); wake=null;
      document.body.classList.remove('ff-motion');
    }
  };
})();
