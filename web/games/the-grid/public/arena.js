/* Shared renderer. The game is cylindrical: left and right are neighbours. */
(() => {
  'use strict';
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const cache = new WeakMap();
  function setup(canvas, key) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2, 8192 / w);
    const width = Math.round(w * scale), height = Math.round(h * scale);
    const stamp = [key, width, height].join('|');
    if (cache.get(canvas) === stamp && canvas.width === width && canvas.height === height) return;
    cache.set(canvas, stamp);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const c = canvas.getContext('2d', {alpha: false});
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = '#070b13';
    c.fillRect(0, 0, w, h);
    return {c, w, h, scale};
  }

  function path(c, points) {
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
  }
  function stroke(c, color, width, alpha = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.globalAlpha = alpha;
    c.stroke();
    c.globalAlpha = 1;
  }
  function fill(c, color) {
    c.fillStyle = color;
    c.fill();
  }
  function halo(c, x, y, radius, color, opacity) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    c.globalAlpha = opacity;
    c.fillStyle = g;
    c.fillRect(x-radius, y-radius, radius*2, radius*2);
    c.globalAlpha = 1;
  }

  // Draw long straight sections as single strokes, splitting at the panorama seam.
  function trace(c, cells, W, dx, dy) {
    c.beginPath();
    let previous, step;
    for (let i = 0; i < cells.length; i++) {
      const n = cells[i], movement = n - previous;
      const x = (n % W + .5) * dx, y = (Math.floor(n / W) + .5) * dy;
      if (!i) c.moveTo(x, y);
      else if (Math.abs(movement) === W - 1) {
        c.lineTo(movement < 0 ? W * dx : 0, y);
        c.moveTo(movement < 0 ? 0 : W * dx, y);
      }
      step = cells[i+1] - n;
      if (movement !== step || i === cells.length - 1) c.lineTo(x,y);
      previous = n;
    }
  }
  function board(c, w, h, dx, dy, unit) {
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      const interval = i ? 24 : 6;
      for (let x = 0; x < w; x += dx * interval) {
        c.moveTo(x,0); c.lineTo(x,h);
      }
      for (let y = 0; y < h; y += dy * interval) {
        c.moveTo(0,y); c.lineTo(w,y);
      }
      stroke(c, '#516891', Math.max(.7,unit*.11), i ? .24 : .18);
    }
    const mark = Math.max(2, unit * .5);
    c.beginPath();
    for (let x = 0; x <= w; x += dx*12) {
      for (let y = 0; y <= h; y += dy*12) {
        c.moveTo(x-mark,y); c.lineTo(x+mark,y);
        c.moveTo(x,y-mark); c.lineTo(x,y+mark);
      }
    }
    stroke(c, '#8ea7cd', Math.max(1,unit*.14),.36);
    c.beginPath();
    c.moveTo(0,0); c.lineTo(w,0); c.moveTo(0,h); c.lineTo(w,h);
    stroke(c, '#ff356e', unit*2,.15);
    stroke(c, '#ff4775', Math.max(3, unit*.55));
    c.setLineDash([unit,unit*3]);
    stroke(c, '#fff', Math.max(2, unit*.3),.8);
    c.setLineDash([]);
  }

  window.drawArena = (canvas, state) => {
    const {players, trails = [], w:W, h:H} = state;
    const frame = setup(canvas, [W,H,state.phase,...players.map((p,i) =>
      [p.id,p.name,p.color,p.x,p.y,p.dir,p.alive,p.boost,p.boosting,trails[i]?.length].join(':'))].join('/'));
    if (!frame) return;
    const {c,w,h} = frame;
    const dx = w / W, dy = h / H, unit = Math.max(2, Math.min(dx,dy));
    c.save();
    board(c,w,h,dx,dy,unit);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    players.forEach((p,i) => {
      const cells = trails[i];
      if (!cells?.length) return;
      trace(c, cells, W, dx, dy);
      const brightness = p.alive ? 1 : .63;
      stroke(c, p.color, unit * 3.5, .06*brightness);
      stroke(c, p.color, unit * 1.9, .17*brightness);
      stroke(c, p.color, unit * .95, brightness);
      stroke(c, '#ffffff', unit * .3, .75*brightness);
    });
    const font = clamp(Math.min(h*.04, Math.max(w*.012, unit*2.7)), 11, 54);
    c.font = 'bold '+font+'px system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const labels = [];
    const cells = new Uint8Array(W*H);
    for (const trail of trails) for (const n of trail) cells[n] = 1;
    // Keep nameplates clear of riders, their immediate routes and trail edges.
    for (const p of players) if (p.alive) {
      for (let i = 0; i <= 6; i++) {
        const x = (W+p.x+[1,0,-1,0][p.dir]*i)%W;
        const y = p.y+[0,1,0,-1][p.dir]*i;
        if (y>=0 && y<H) cells[y*W+x] = i ? 30 : 240;
      }
    }
    for (const p of players) {
      if (p.x == null || p.y == null) continue;
      const x = (p.x+.5)*dx, y = (p.y+.5)*dy;
      const r = Math.max(6,unit*1.45);
      c.save();
      c.translate(x,y);
      if (!p.alive) {
        const s = r*.65;
        path(c,[[-s,-s],[s,s]]); c.moveTo(s,-s); c.lineTo(-s,s);
        stroke(c,'#070b13',r*.78); stroke(c,p.color,r*.32);
        c.restore();
        continue;
      }
      c.rotate(p.dir * Math.PI/2);
      halo(c,0,0,p.boosting?r*4:r*3,p.color,p.boosting?.85:.55);
      if (p.boosting) {
        path(c,[[-r*1.7,-r*.6],[-r*1.2,0],[-r*1.7,r*.6]]);
        stroke(c,'#fff',r*.25);
      }
      path(c,[[r*1.32,0],[-r,r],[-r*.52,0],[-r,-r]]); c.closePath();
      stroke(c, '#030712',r*.51); fill(c,p.color); stroke(c,'#ffffff',r*.13);
      c.restore();
      const half = Math.min(c.measureText(p.name).width/2+font*.55, w*.17);
      const tx = clamp(x, half+1, w-half-1);
      const space = r+font*1.12;
      let ty = clamp(y-space,font,h-font), best = Infinity;
      for (const offset of [-space,space,-space-font*1.95,space+font*1.95]) {
        const pos = y+offset;
        if (pos < font || pos > h-font) continue;
        let cost = labels.some(l => Math.abs(l.ty-pos)<font*1.85 && Math.abs(l.tx-tx)<l.half+half) ? 70 : 0;
        for (let row=Math.floor((pos-font)/dy);row<=(pos+font)/dy;row++) {
          for (let col=Math.floor((tx-half)/dx);col<=(tx+half)/dx;col++) {
            cost += cells[row*W+col] || 0;
          }
        }
        if (cost < best) { ty=pos; best=cost; }
        if (!cost) break;
      }
      labels.push({tx,ty,half,p});
    }
    for (const {tx,ty,half,p} of labels) {
      c.fillStyle = '#050914a0';
      c.fillRect(tx-half,ty-font*.83,2*half,font*1.66);
      c.fillStyle = p.color;
      c.fillRect(tx-half,ty-font*.83,font*.17,font*1.66);
      c.fillText(p.name,tx,ty,Math.max(1,2*half-font*.8));
    }
    c.restore();
  };

  // Lobby illustration: extruded, luminous ribbons and faceted anti-gravity racers.
  function racer(c, color, flip, size, direction) {
    c.save();
    c.scale(flip*size,size*direction);
    halo(c,-12,0,115,color,.32);
    c.transform(1,-.49,1,.49,0,0);
    const poly = (pts, col, edge, width=1) => {
      path(c,pts); c.closePath(); fill(c,col); if (edge) stroke(c,edge,width);
    };
    poly([[-47,-20],[27,-19],[65,0],[27,19],[-47,20]],'#03060c');
    for (const sign of [1,-1]) {
      c.save(); c.scale(1,sign);
      poly([[-43,7],[-50,24],[13,20],[46,7]],'#11192a',color,1.5);
      poly([[-43,13],[-46,21],[12,17],[34,10]],color);
      poly([[-43,13],[-46,17],[12,14],[34,10]],'#f6ffff');
      poly([[-49,25],[11,21],[40,11],[12,25]],'#050913');
      poly([[-43,25],[4,23],[-4,26],[-43,28]],color);
      for (let k=0;k<3;k++) {
        const x = -28+k*7;
        poly([[x,14],[x-4,21],[x,21],[x+4,14]],'#0b121c');
      }
      c.restore();
    }
    poly([[-47,-10],[26,-9],[65,0],[26,9],[-47,10]],'#121b29',color,2);
    poly([[-30,-8],[4,-11],[65,0],[4,11],[-30,8],[5,0]],color);
    poly([[-27,-9],[3,-13],[38,0],[4,8],[-28,7],[-8,-1]],'#101526');
    poly([[-27,-9],[3,-13],[38,0],[0,-6]],'#435876');
    poly([[-22,-9],[5,-12],[29,-3],[6,-9]],'#efffff');
    poly([[-46,-8],[-24,0],[-46,8]],'#f4ffff');
    poly([[36,-3],[64,0],[36,3],[45,0]],'#ffffff');
    c.restore();
  }

  window.demoArena = canvas => {
    const frame = setup(canvas,'art');
    if (!frame) return;
    const {c,w,h,scale} = frame;
    c.save();
    c.scale(w/1000,h/600);
    halo(c,730,330,620,'#0d2444',.8);
    halo(c,520,510,370,'#10282b',.55);
    for (const sign of [1,-1]) {
      for (let n=-14;n<25;n++) {
        const y = n*42;
        path(c,[[0,y],[1000,y+490*sign]]);
        stroke(c,'#50709f',n%4===0?1.45:.85,n%4===0?.28:.24);
      }
    }
    for (let y=0;y<610;y+=84) for (let x=0;x<1010;x+=84/.49) {
      path(c,[[x-4,y],[x+4,y]]); c.moveTo(x,y-4);c.lineTo(x,y+4);
      stroke(c,'#90b6df',1.4,.72);
    }
    function ribbon(points,color,flip,size,direction=1) {
      const [x,y] = points[points.length-1];
      c.save();
      c.lineJoin = 'round';
      c.shadowColor = color;
      c.shadowBlur = 33 * scale*w/1000;
      path(c,points);
      stroke(c,color,22*size,.5);
      stroke(c,color,13*size,.85);
      c.shadowBlur = 0;
      c.translate(0,16*size);
      path(c,points);
      stroke(c,color,32*size,.065);
      stroke(c,color,4*size,.29);
      c.translate(0,-8*size);
      path(c,points); stroke(c,color,4*size,.8);
      c.translate(0,-7*size);
      path(c,points); stroke(c,'#f8ffff',4*size,.92);
      c.translate(0,-7*size);
      path(c,points); stroke(c,color,2*size);
      c.translate(x,y+6*size);
      for (let i=0;i<28;i++) {
        const a = 28+(i*53)%142;
        const b = (i%2===0?1:-1)*(12+(i*7)%28);
        path(c,[[-a*flip*size,(a*.49+b)*size*direction],[-(a+i%8*2)*flip*size,((a+i%8*2)*.49+b)*size*direction]]);
        stroke(c,color,(i%3+1)*size*.8,.68);
      }
      racer(c,color,flip,size,direction);
      c.restore();
    }
    ribbon([[595,-30],[758,50],[650,103],[784,169]],'#ff3c9d',1,.82,-1);
    ribbon([[1100,2],[823,138],[948,199],[557,391],[434,331]],'#15e8ff',-1,1);
    ribbon([[1080,300],[902,387],[1010,440],[799,543]],'#9a68ff',-1,.94,-1);
    ribbon([[115,685],[488,502],[550,532],[777,420]],'#bdff33',1,1.16);
    const shade=c.createLinearGradient(0,0,580,0);
    shade.addColorStop(0,'#070b13ed');shade.addColorStop(1,'#070b1300');
    c.fillStyle=shade;c.fillRect(0,0,580,600);
    c.restore();
  };
})();
