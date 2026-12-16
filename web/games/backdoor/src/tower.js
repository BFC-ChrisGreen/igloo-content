// BACKDOOR: the 40th floor of Halcyon Tower. Map, doors, hacks, clues and pure grid helpers.
// No three.js and no DOM here: the phone page imports this too.
export const rng = (s) => () => {
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const TILE = 2, WALL_H = 3.6;
// # wall  . floor  S lift (start and exit)  1-4 doors  L laser  D desk (low)  R server rack
export const MAP = [
  '######################',
  '#...#.........########',
  '#.S.1..DD..DD.########',
  '#...#.........########',
  '#####..DD..DD.########',
  '#####.........########',
  '##########.###########',
  '##########..L..2.....#',
  '################.....#',
  '################.....#',
  '##################3###',
  '##....##.............#',
  '##....4L.R.R.R.R.R...#',
  '##....##.R.R.R.R.R...#',
  '##....##.............#',
  '######################',
];
export const MW = MAP[0].length, MH = MAP.length;
export const at = (tx, ty) => (ty < 0 || ty >= MH || tx < 0 || tx >= MW ? '#' : MAP[ty][tx]);
export const tc = (t) => t * TILE + TILE / 2;
export const tileOf = (m) => Math.floor(m / TILE);

export const AREAS = [
  { id: 'lobby', name: 'LIFT LOBBY', x0: 1, y0: 1, x1: 3, y1: 3 },
  { id: 'office', name: 'OPEN OFFICE', x0: 5, y0: 1, x1: 13, y1: 5 },
  { id: 'corridor', name: 'CORRIDOR', x0: 10, y0: 6, x1: 14, y1: 7 },
  { id: 'exec', name: 'EXEC SUITE', x0: 16, y0: 7, x1: 20, y1: 9 },
  { id: 'servers', name: 'SERVER ROOM', x0: 8, y0: 11, x1: 20, y1: 14 },
  { id: 'vault', name: 'VAULT', x0: 2, y0: 11, x1: 5, y1: 14 },
];
export const areaAt = (tx, ty) => AREAS.find((a) => tx >= a.x0 && tx <= a.x1 && ty >= a.y0 && ty <= a.y1) || null;

// doors and the hack that opens each one. axis: the direction you walk through it
export const DOORS = [
  { id: 'd1', tx: 4, ty: 2, axis: 'x', name: 'Security gate', short: 'SECURITY', hack: 'rewire' },
  { id: 'd2', tx: 15, ty: 7, axis: 'x', name: 'Exec suite', short: 'EXEC SUITE', hack: 'password' },
  { id: 'd3', tx: 18, ty: 10, axis: 'z', name: 'Server room', short: 'SERVERS', hack: 'ports' },
  { id: 'd4', tx: 6, ty: 12, axis: 'x', name: 'Vault', short: 'VAULT', hack: 'binary' },
];
export const HACKS = {
  rewire: { title: 'REWIRE THE GATE', lesson: 'Circuits and logic: route the power from IN to OUT.' },
  password: { title: 'CRACK THE PASSWORD', lesson: 'Weak passwords are built from things people share: pets, years, habits.' },
  ports: { title: 'PORT KNOCK', lesson: 'Services listen on numbered ports. Knock on the right ones, in order.' },
  binary: { title: 'BINARY LOCK', lesson: 'Each bit is worth double the one to its right. Add them up.' },
};
// laser grids: beams run along 'z' (so they block walking in x) or along 'x'
export const LASERS = [
  { id: 'l1', tx: 12, ty: 7, beams: 'z' },
  { id: 'l2', tx: 7, ty: 12, beams: 'z' },
];
// cameras in world metres; heading in degrees (0 = north/-z, clockwise); sweep +/- degrees
export const CAMERAS = [
  { id: 'c1', name: 'CAM 1 · OFFICE', x: 27.5, z: 2.5, h: 228, sweep: 40, period: 10 },
  { id: 'c2', name: 'CAM 2 · EXEC', x: 41.5, z: 14.5, h: 240, sweep: 34, period: 9 },
  { id: 'c3', name: 'CAM 3 · SERVERS EAST', x: 41.5, z: 22.5, h: 250, sweep: 24, period: 11 },
  { id: 'c4', name: 'CAM 4 · SERVERS WEST', x: 16.5, z: 29.5, h: 60, sweep: 26, period: 8 },
];
export const CAM_RANGE = 11, CAM_HALF = 22;
export const PHONES = [
  { id: 'p1', name: 'Office phone', tx: 9, ty: 1, side: 'N' },
  { id: 'p2', name: 'Server room phone', tx: 14, ty: 14, side: 'S' },
];
export const GUARD_ROUTES = [
  [[13, 1], [13, 5], [5, 5], [5, 1]],
  [[20, 14], [8, 14], [8, 11], [20, 11]],
];
export const CHECKPOINTS = [[2, 2], [5, 3], [13, 7], [17, 8], [18, 11], [8, 12]];
export const START = [2, 2], CORE = [3, 12];
export const PORTS = [[21, 'FTP'], [22, 'SSH'], [25, 'SMTP'], [53, 'DNS'], [80, 'HTTP'], [443, 'HTTPS'], [3306, 'MySQL'], [3389, 'RDP']];

// everything that changes from game to game comes from one seed, so the phone can work it out too
export function makeTower(seed) {
  const R = rng(seed);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const dogs = ['Biscuit', 'Pepper', 'Waffles', 'Mango', 'Pickle', 'Noodle'];
  const dog = pick(dogs), year = pick(['2009', '2011', '2014', '2016']), sym = pick(['!', '#', '?', '$']);
  const words = shuffle([dog, ...shuffle(dogs.filter((d) => d !== dog)).slice(0, 2), 'Halcyon', 'Admin']);
  const nums = shuffle([year, '1234', ...shuffle(['2009', '2011', '2014', '2016'].filter((y) => y !== year)).slice(0, 2)]);
  const syms = ['!', '#', '?', '$'];
  const knock = shuffle(PORTS.map((p) => p[0])).slice(0, 4);
  const vault = 37 + Math.floor(R() * 210);
  return {
    seed, dog, year, sym, vault, knock,
    password: dog + year + sym,
    bank: { words, nums, syms },
  };
}
export const portName = (n) => (PORTS.find((p) => p[0] === n) || [0, '?'])[1];
// the whiteboard mixes names and numbers, so the hacker has to match them up
export const knockText = (T) => T.knock.map((n, i) => (i % 2 ? String(n) : portName(n)));

export const READABLES = (T) => ({
  photo: { title: 'Photo on the PA\'s desk', text: `A framed photo of the CEO hugging a scruffy dog on a beach.\nWritten on the frame: "${T.dog}, best boy in the world."` },
  plaque: { title: 'Plaque by the window', text: `HALCYON DYNAMICS\nFounded in ${T.year} by Dana Reyes.\n"The future is already listening."` },
  sticky: { title: 'Sticky note on the printer', text: `IT DESK: Dana, please stop ending every single password with "${T.sym}". It is not as clever as you think. Also: no more dog names!` },
  board: { title: 'Whiteboard in the exec suite', text: `SERVER ROOM DOOR: knock in this order\n${knockText(T).join('  →  ')}\nDo NOT give this to the night shift. D.R.` },
  vaultpanel: { title: 'Vault door panel', text: `HALO VAULT\nACCESS VALUE: ${T.vault}\nEnter in binary at the security terminal.` },
});

// ---------------------------------------------------------------- grid helpers
// solid: blocks walking. opaque: blocks sight. Desks are solid but low: they only hide someone crouching.
export function makeGrid(doorOpen) {
  const doorAt = (c) => ({ 1: 'd1', 2: 'd2', 3: 'd3', 4: 'd4' }[c]);
  const solid = (tx, ty) => { const c = at(tx, ty); if (c === '#' || c === 'R' || c === 'D') return true; const d = doorAt(c); return d ? !doorOpen(d) : false; };
  const opaque = (tx, ty, low) => { const c = at(tx, ty); if (c === '#' || c === 'R') return true; if (low && c === 'D') return true; const d = doorAt(c); return d ? !doorOpen(d) : false; };
  function los(ax, az, bx, bz, low = false) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), steps = Math.ceil(len / 0.25);
    const ta = tileOf(ax) + ',' + tileOf(az), tb = tileOf(bx) + ',' + tileOf(bz);
    for (let i = 1; i < steps; i++) {
      const x = ax + (dx * i) / steps, z = az + (dz * i) / steps, k = tileOf(x) + ',' + tileOf(z);
      if (k === ta || k === tb) continue; // never blocked by the tile you're standing in
      if (opaque(tileOf(x), tileOf(z), low)) return false;
    }
    return true;
  }
  function path(fx, fy, gx, gy) {
    const ok = (x, y) => !solid(x, y);
    if (!ok(gx, gy)) return null;
    const key = (x, y) => y * MW + x, prev = new Map([[key(fx, fy), null]]), q = [[fx, fy]];
    while (q.length) {
      const [x, y] = q.shift();
      if (x === gx && y === gy) break;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ox, ny = y + oy, k = key(nx, ny);
        if (prev.has(k) || !ok(nx, ny)) continue;
        prev.set(k, [x, y]); q.push([nx, ny]);
      }
    }
    if (!prev.has(key(gx, gy))) return null;
    const out = [];
    for (let c = [gx, gy]; c && !(c[0] === fx && c[1] === fy); c = prev.get(key(c[0], c[1]))) out.unshift(c);
    return out;
  }
  return { solid, opaque, los, path };
}
export const bearing = (ax, az, bx, bz) => (Math.atan2(bx - ax, -(bz - az)) * 180) / Math.PI;
export const angDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;

// ---------------------------------------------------------------- the rewire puzzle (pure, shared)
// tiles are bitmasks of open sides: 1 up, 2 right, 4 down, 8 left
export function makeRewire(R, n = 4) {
  // a random walk from the left edge to the right edge
  let y = Math.floor(R() * n), x = 0;
  const pathT = [[x, y, 8]]; // enters from the left
  const seen = new Set([x + ',' + y]);
  while (x < n - 1) {
    const opts = [[1, 0, 2, 8]];
    if (y > 0 && !seen.has(x + ',' + (y - 1))) opts.push([0, -1, 1, 4]);
    if (y < n - 1 && !seen.has(x + ',' + (y + 1))) opts.push([0, 1, 4, 1]);
    const [ox, oy, out, inn] = opts[Math.floor(R() * opts.length)];
    pathT[pathT.length - 1][2] |= out;
    x += ox; y += oy; seen.add(x + ',' + y); pathT.push([x, y, inn]);
    if (opts.length > 1 && ox === 0 && R() < 0.5) { /* keep wandering */ }
  }
  pathT[pathT.length - 1][2] |= 2; // leaves to the right
  const grid = Array.from({ length: n }, () => Array(n).fill(0));
  const solution = Array.from({ length: n }, () => Array(n).fill(0));
  for (const [px, py, m] of pathT) solution[py][px] = m;
  const shapes = [5, 3, 7, 3, 5, 6, 12, 9, 10, 11, 14];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const m = solution[j][i] || shapes[Math.floor(R() * shapes.length)];
    let r = m; const turns = 1 + Math.floor(R() * 3);
    for (let k = 0; k < turns; k++) r = rot(r);
    grid[j][i] = r;
  }
  return { n, inY: pathT[0][1], outY: pathT[pathT.length - 1][1], grid };
}
export const rot = (m) => ((m << 1) | (m >> 3)) & 15;
// which tiles carry power from the input; solved when the last one reaches the output
export function rewirePower(P) {
  const { n, grid } = P, on = Array.from({ length: n }, () => Array(n).fill(false));
  if (!(grid[P.inY][0] & 8)) return { on, solved: false };
  const q = [[0, P.inY]]; on[P.inY][0] = true;
  while (q.length) {
    const [x, y] = q.shift(), m = grid[y][x];
    for (const [bit, ox, oy, back] of [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]) {
      if (!(m & bit)) continue;
      const nx = x + ox, ny = y + oy;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n || on[ny][nx] || !(grid[ny][nx] & back)) continue;
      on[ny][nx] = true; q.push([nx, ny]);
    }
  }
  return { on, solved: on[P.outY][n - 1] && !!(grid[P.outY][n - 1] & 2) };
}
