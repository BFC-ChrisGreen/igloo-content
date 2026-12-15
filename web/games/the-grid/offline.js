var game,clock,round=0,wins={};
function simulate(m){
  if(m.type==='lobby'){
    clearInterval(clock);return render({phase:'lobby',players:[]});
  }
  if(m.type==='input')return game.input('local',m.action);
  if(m.type==='pause')return render({...state,paused:!state.paused});
  if(m.type==='skip'){
    clearInterval(clock);return render({...state,phase:'results',paused:false});
  }
  if(m.type!=='start')return;
  game=new LocalEngine(igloo?480:160,igloo?60:86);
  game.start(Array.from({length:m.bots+1},(_,i)=>({id:i?'bot'+i:'local',name:i?'CPU '+i:'You',bot:!!i,
    color:['#c4ff39','#24dcff','#ff418a','#ae82ff','#ff9838'][i]||'hsl('+i*137.5+' 100% 70%)'})));
  let ticks=42;
  round++;
  function step(){
    if(state.paused)return;
    const end=ticks<=0&&game.tick();
    if(end){
      clearInterval(clock);
      if(game.winner)wins[game.winner]=(wins[game.winner]||0)+1;
    }
    const snap=game.snapshot();
    snap.players.forEach(p=>p.wins=wins[p.id]||0);
    render({...snap,phase:end?'results':ticks>0?'countdown':'playing',countdown:Math.ceil(ticks/14),bots:m.bots,round});
    ticks--;
  }
  clock=setInterval(step,1000/14);step();
}
