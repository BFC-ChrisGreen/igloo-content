// Fruit Frenzy · all artwork drawn locally, no image downloads.
(() => {
'use strict';
const tau=2*Math.PI, sin=Math.sin, cos=Math.cos, clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const skins=[
 ['#d6ff37','#208652','#082f38','#ff315a','#ff9590'],
 ['#ffed45','#ff8e11','#c53418','#ff9d0a','#fff580'],
 ['#d6ff71','#ae733d','#5e251a','#abeb33','#ffffab'],
 ['#ffb79e','#f7267b','#8d1744','#ffecf9','#ffffff']
];
function surface(w,h){
 const s=document.createElement('canvas');s.width=w;s.height=h;return s;
}
function gradient(g,...colors){
 colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g;
}
function oval(c,x,y,a,b,color,rotation=0){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,rotation,0,tau);c.fill();
}
function random(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function art(kind,cut){
 const [light,skin,dark,juice,core]=skins[kind],rng=random(88+kind);
 const s=surface(320,320),c=s.getContext('2d');c.translate(160,160);
 if(!cut){
   c.lineWidth=9;c.lineCap='round';c.strokeStyle='#723731';c.beginPath();c.moveTo(0,-90);c.quadraticCurveTo(-2,-117,16,-134);c.stroke();
   for(const d of [-1,1]){
    c.save();c.scale(d,1);c.translate(1,-102);c.rotate(d*.25);
    c.fillStyle=gradient(c.createLinearGradient(0,-40,0,12),'#ecff65','#4fc836','#056645');
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(20,-40,75,-28);c.quadraticCurveTo(45,12,0,0);c.fill();
    c.strokeStyle='#299c46';c.lineWidth=3;c.beginPath();c.moveTo(0,0);c.lineTo(52,-21);c.stroke();c.restore();
   }
 }
 oval(c,0,0,104,104,gradient(c.createRadialGradient(-43,-55,0,0,0,111),light,skin,dark,skin));
 c.save();c.clip();
 if(kind===0){
  for(let i=-4;i<=4;i++){
   const x=i*24;
   c.beginPath();c.moveTo(0,-104);
   for(let j=-100;j<=100;j+=4)c.lineTo((x-7)*Math.sqrt(1-j*j/10816)+sin(j*.24+i)*2,j);
   for(let j=100;j>=-100;j-=4)c.lineTo((x+7)*Math.sqrt(1-j*j/10816)+sin(j*.28+i)*2,j);
   c.fillStyle='#b1ec4077';c.fill();
  }
 }
 for(let i=0;i<850;i++)oval(c,rng()*212-106,rng()*212-106,kind===2?.7:1,kind===2?4:1.4,i%2?'#ffffff38':'#34101725',rng());
 c.restore();
 if(kind===3&&!cut){
  for(let i=0;i<11;i++){
   c.save();c.rotate(tau*i/11);c.translate(0,-85);c.rotate(.48);c.fillStyle=gradient(c.createLinearGradient(0,-43,0,20),'#cfff6f','#69cd48','#ff588c','#db1963');
   c.beginPath();c.moveTo(0,-48);c.quadraticCurveTo(32,30,0,22);c.quadraticCurveTo(-24,12,0,-48);c.fill();c.restore();
  }
 }
 if(cut){
  oval(c,0,-5,101,97,'#fff8ce');
  oval(c,0,-5,94,90,gradient(c.createRadialGradient(-24,-32,1,0,0,96),core,juice,juice));
  if(kind===1){
   c.strokeStyle='#ffefbb';c.lineWidth=4;
   for(let i=0;i<10;i++){c.beginPath();c.moveTo(0,0);c.lineTo(cos(tau*i/10)*93,sin(tau*i/10)*90-5);c.stroke()}
   oval(c,0,0,12,12,'#fff9dc');
  }
  if(kind===2)oval(c,0,-4,28,32,core);
  for(let i=0;i<350;i++){
   let a=rng()*tau,d=86*Math.sqrt(rng());oval(c,cos(a)*d,sin(a)*d-5,1,3,'#ffffff40',a+1.57);
  }
  if(kind!==1)for(let i=0,n=[12,0,32,132][kind];i<n;i++){
   const r=kind===3?Math.sqrt(rng())*84:kind===2?36+rng()*18:62+rng()*10;
   const a=tau*i/n;oval(c,cos(a)*r,sin(a)*r-5,kind===0?4:2,kind===0?8:3,'#32162d',a+1.57);
  }
 }
 oval(c,-41,-54,35,14,'#ffffff57',-.64);
 oval(c,-56,-54,13,6,'#ffffffab',-.78);
 oval(c,-76,-27,5,5,'#ffffffbd');
 c.strokeStyle='#fff3c86b';c.lineWidth=3;c.beginPath();c.arc(0,0,102,2.8,5.9);c.stroke();
 return s;
}
function backdrop(w,h){
 const s=surface(w,h),c=s.getContext('2d'),rng=random(8233);
 c.fillStyle=gradient(c.createLinearGradient(0,0,0,h*.7),'#160e43','#482166','#c3427e','#ff8766','#ffd179');c.fillRect(0,0,w,h);
 for(let i=0;i<185;i++)oval(c,w*rng(),rng()*h*.54,rng()*1.65+.2,1.1,'#fff5ea99');
 const x=w*.68,y=h*.56;
 oval(c,x,y,h*.46,h*.46,gradient(c.createRadialGradient(x,y,0,x,y,h*.46),'#fff09d','#ff944777','#ff825700'));
 oval(c,x,y,h*.139,h*.139,gradient(c.createLinearGradient(0,y-h*.14,0,y+.14*h),'#fffbd8','#ffdd58','#ff925d'));
 for(let k=0;k<3;k++){
  c.beginPath();c.moveTo(0,h);
  for(let i=0;i<=w;i+=4){
   const a=i/w*tau;
   c.lineTo(i,h*(.64+k*.034+.05*sin(a*3+k)+.019*cos(a*8)+.053*sin(a+k*.07)+rng()*.007));
  }
  c.lineTo(w,h);c.fillStyle=['#9a377ccc','#643273','#37265e'][k];c.fill();
 }
 c.fillStyle=gradient(c.createLinearGradient(0,h*.69,0,h),'#ef5f83','#752679','#263375','#122454');c.fillRect(0,h*.69,w,h*.31);
 for(let i=0;i<680;i++){
  let f=rng(),u=rng()*w;
  oval(c,u,(.69+f*.31)*h,rng()*w*.028+.2,h*.0018,Math.abs(u-x)<(.03+f*.13)*h?'#ffdb777d':'#e784bf45');
 }
 for(const dir of [-1,1]){
  c.save();c.translate(dir<0?w:0,h);c.scale(dir*h/600,h/600);
  for(let i=0;i<3;i++){
   c.save();c.translate(10+i*102,10);c.scale([1,.55,.29][i],[1,.55,.29][i]);
   c.fillStyle=i?'#180e36':'#20103c';
   c.beginPath();c.moveTo(-40,5);c.quadraticCurveTo(-25,-280,78,-398);c.lineTo(90,-398);c.quadraticCurveTo(20,-251,9,5);c.fill();
   c.translate(84,-398);
   for(let j=0;j<10;j++){
    c.save();c.rotate(-1.83+j*.52);c.scale(.7+rng()*.45,.88);
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(140,-94,226,52);
    for(let q=21;q>=0;q--){const f=q/22,yy=f*f*188-136*f;c.lineTo(226*f,yy+29*sin(f*3.14));c.lineTo(226*f-12,yy+3)}
    c.fill();c.restore();
   }
   c.restore();
  }
  for(let j=0;j<29;j++){
   c.save();c.translate(rng()*235,38);c.rotate(rng()*2.5-.9);c.scale(.42+rng()*.64,.32+rng()*.9);
   c.fillStyle=j<12?'#12294c':'#100f31';c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-62,-100,0,-168);c.quadraticCurveTo(67,-50,0,0);c.fill();c.restore();
  }
  c.restore();
 }
 return s;
}
class FruitArena{
 constructor(canvas){
  this.canvas=canvas;this.c=canvas.getContext('2d');this.sprites=skins.map((_,i)=>[art(i,false),art(i,true)]);this.reset();
 }
 reset(){this.lanes=new Map();this.last=null;this.time=0;this.play=false}
 draw(players,time,playing){
  const c=this.c,can=this.canvas;
  const scale=Math.min(window.devicePixelRatio||1,2,8192/Math.max(1,can.clientWidth));
  const w=Math.round(can.clientWidth*scale),h=Math.round(can.clientHeight*scale);if(!w||!h)return;
  if(can.width!==w||can.height!==h||!this.bg){
   can.width=w;can.height=h;
   this.tiles=Math.max(1,Math.round(w/h/2));this.bg=backdrop(Math.ceil(w/this.tiles),h);
  }
  const dt=this.last===null?0:clamp(time-this.last,0,.1);this.last=time;
  for(let i=0;i<this.tiles;i++)c.drawImage(this.bg,Math.floor(i*w/this.tiles),0);
  const lw=this.width=w/Math.max(1,players.length);this.height=h;this.play=playing;
  if(!playing){
   for(let i=0;i<this.tiles;i++){
    let l=w/this.tiles;
    [[.108,.22,0,.118],[.17,.78,1,.09],[.91,.29,3,.105],[.855,.815,2,.132]].forEach(([u,v,k,r])=>{
      this.sprite(k,k%2===0,(i+u)*l,(v+sin(time*1.6+k)*.026)*h,r*Math.min(l,h),time*.25+k);
    });
   }
   return;
  }
  this.time+=dt;c.fillStyle='#13082966';c.fillRect(0,0,w,h);
  players.forEach((p,i)=>{
   if(!this.lanes.has(p.id))this.lanes.set(p.id,{fruit:[],particles:[],streak:0,next:0,rng:random(56),hits:[],paths:[]});
   c.save();c.translate(i*lw,0);c.beginPath();c.rect(0,0,lw,h);c.clip();
   this.drawLane(this.lanes.get(p.id),p,lw,h,dt);c.restore();
  });
 }
 sprite(kind,cut,x,y,r,a){
  let c=this.c;c.save();c.translate(x,y);c.rotate(a);
  c.drawImage(this.sprites[kind][+cut],-r*1.54,-r*1.54,r*3.08,r*3.08);c.restore();
 }
 drawLane(l,p,w,h,dt){
  const c=this.c,rng=l.rng,u=Math.min(w,h),col=p.color||'#fff',size=clamp(.055*u,Math.min(16,.1*u),50);
  c.strokeStyle=col;c.lineWidth=3;c.globalAlpha=.5;c.strokeRect(0,0,w,h);c.globalAlpha=1;
  if(this.time>=l.next){
   const a=rng(),x=.2+a*.6,flight=2.32-rng()*.45,peak=.2+rng()*.3;
   l.fruit.push({x,y:1.14,vx:(.5-x)*1.53/flight+(rng()-.5)*.14,vy:-4*(1.14-peak)/flight,g:8*(1.14-peak)/flight**2,r:.075+rng()*.039,kind:Math.floor(rng()*4),a:rng()*2-1,spin:rng()*4-2});
   l.next=this.time+.56+rng()*.37;
  }
  for(const f of [...l.fruit,...l.particles]){
   f.x+=f.vx*dt;f.y+=f.vy*dt+.5*f.g*dt*dt;f.vy+=f.g*dt;f.a+=f.spin*dt;
   if(f.life!==undefined){f.life-=dt;c.globalAlpha=clamp(f.life*4,0,1)}
   if(f.kind!==undefined)this.sprite(f.kind,!!f.cut,f.x*w,f.y*h,f.r*u,f.a);
   else oval(c,f.x*w,f.y*h,f.r*u,f.r*u*.67,f.color,f.a);
   c.globalAlpha=1;
  }
  l.fruit=l.fruit.filter(f=>f.y<1.22);l.particles=l.particles.filter(f=>f.life>0);
  c.textAlign='center';c.textBaseline='middle';
  for(const b of l.hits){
   b.life-=dt;
   c.font='italic 900 '+size*1.25+'px Arial';c.lineWidth=size*.18;c.strokeStyle='#34173a';
   c.globalAlpha=clamp(b.life*3,0,1);c.fillStyle='#fff998';
   const x=clamp(b.x,.26,.74)*w,y=(b.y-.19*(1-b.life))*h;
   c.strokeText(b.text,x,y,w*.46);c.fillText(b.text,x,y,w*.46);
  }
  l.hits=l.hits.filter(b=>b.life>0);
  c.globalAlpha=1;
  l.paths=l.paths.filter(k=>this.time-k.t<.19);
  c.lineCap='round';
  for(const k of l.paths){
   c.beginPath();c.moveTo(k.ax*w,k.ay*h);c.lineTo(k.bx*w,k.by*h);
   for(const j of [1,.35]){
    c.globalAlpha=(1-(this.time-k.t)/.19)*(j===1?.67:1);
    c.strokeStyle=j===1?col:'white';c.lineWidth=Math.max(3,u*.029)*j;c.stroke();
   }
  }
  c.globalAlpha=1;
  const x=(p.x??.5)*w,y=(p.y??.5)*h;
  c.shadowBlur=16;c.shadowColor=col;
  c.beginPath();c.arc(x,y,Math.max(6,size*.5),0,tau);c.strokeStyle=col;c.lineWidth=Math.max(2,size*.12);c.stroke();
  oval(c,x,y,Math.max(3,size*.17),Math.max(3,size*.17),'#fff');c.shadowBlur=0;
  c.font='900 '+size+'px Arial';c.fillStyle='#130b31e0';c.fillRect(0,0,w,size*1.9);
  c.fillStyle=col;c.fillRect(0,0,w,3);c.textAlign='left';c.fillText(p.name||'Guest',size*.5,size,w*.59);
  c.fillStyle='#fff';c.textAlign='right';c.fillText(String(p.score||0),w-size*.5,size,w*.3);
 }
 slice(id,ax,ay,bx,by){
  const l=this.lanes.get(id);if(!l||!this.play||![ax,ay,bx,by].every(Number.isFinite))return 0;
  const w=this.width,h=this.height,u=Math.min(w,h),dx=(bx-ax)*w,dy=(by-ay)*h,len=dx*dx+dy*dy;
  if(len<.000001)return 0;
  l.paths.push({ax,ay,bx,by,t:this.time});let score=0;
  l.fruit=l.fruit.filter(f=>{
   const x=(f.x-ax)*w,y=(f.y-ay)*h,t=clamp((x*dx+y*dy)/len,0,1);
   if(Math.hypot(x-dx*t,y-dy*t)>f.r*u*1.16)return true;
   l.streak=this.time-l.lastHit<.75?Math.min(5,l.streak+1):1;l.lastHit=this.time;score+=l.streak*10;
   l.hits.push({x:f.x,y:f.y,text:'+'+l.streak*10+(l.streak>1?'  ×'+l.streak:''),life:.82});
   for(const dir of [-1,1])l.particles.push({...f,cut:true,life:.87,r:f.r*.78,vx:f.vx+dir*.29*u/w,vy:f.vy*.16-.39+dir*.15,g:2.9,spin:dir*5});
   for(let i=0;i<26;i++){
    const a=Math.random()*tau,s=Math.random()*.75;
    l.particles.push({x:f.x,y:f.y,vx:cos(a)*s*u/w,vy:sin(a)*s*u/h-.22,r:.004+.015*Math.random(),color:skins[f.kind][i%3?3:4],life:.23+Math.random()*.38,a,spin:2,g:1.8});
   }
   return false;
  });
  return score;
 }
}
window.FruitArena=FruitArena;
})();
