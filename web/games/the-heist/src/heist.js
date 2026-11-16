// The Heist: map, codes, and pure grid helpers (line of sight, pathfinding). No three.js here.
import { rng } from './util.js';

export const TILE = 2, WALL_H = 3.6;
// # wall  . floor  S start/exit  1 2 doors  L laser  P plinth  T desk  J jewel  Q sculpture
export const MAP = [
  '####################',
  '#....#......########',
  '#.S..1..P...########',
  '#....#........L...##',
  '######......#####.##',
  '######.T..P.#####.##',
  '#################L##',
  '#################.##',
  '#################.##',
  '######.....#.......#',
  '######..J..2...Q...#',
  '######.....#.Q.....#',
  '######.....#.......#',
  '####################',
];
export const MW = MAP[0].length, MH = MAP.length;
export const at = (tx, ty) => (ty < 0 || ty >= MH || tx < 0 || tx >= MW ? '#' : MAP[ty][tx]);
export const tc = (t) => t * TILE + TILE / 2; // tile centre in metres
export const tileOf = (m) => Math.floor(m / TILE);

export const AREAS = [
  { id: 'lobby', name: 'LOBBY', x0: 1, y0: 1, x1: 4, y1: 3, wall: '#d9cdb4' },
  { id: 'gallery', name: 'GALLERY', x0: 6, y0: 1, x1: 11, y1: 5, wall: '#7a2a2c' },
  { id: 'corridor', name: 'CORRIDOR', x0: 12, y0: 3, x1: 17, y1: 8, wall: '#5c646c' },
  { id: 'hall', name: 'SCULPTURE HALL', x0: 12, y0: 9, x1: 18, y1: 12, wall: '#21545a' },
  { id: 'vault', name: 'VAULT', x0: 6, y0: 9, x1: 10, y1: 12, wall: '#1c2438' },
];
export function areaAt(tx, ty) {
  if (tx === 17 && ty >= 3 && ty <= 8) return AREAS[2];
  if (ty === 3 && tx >= 12 && tx <= 17) return AREAS[2];
  return AREAS.find((a) => a.id !== 'corridor' && tx >= a.x0 && tx <= a.x1 && ty >= a.y0 && ty <= a.y1) || null;
}

export const DOORS = [
  { id: 'd1', tx: 5, ty: 2, axis: 'x', name: 'Gallery door', short: 'GALLERY' },
  { id: 'd2', tx: 11, ty: 10, axis: 'x', name: 'Vault door', short: 'VAULT' },
];
// a laser grid crosses its tile; axis is the direction the beams run
export const LASERS = [
  { id: 'l1', tx: 14, ty: 3, beams: 'z' },
  { id: 'l2', tx: 17, ty: 6, beams: 'x' },
];
// cameras: world metres, heading in degrees (0 = north, clockwise), sweep +/- degrees
export const CAMERAS = [
  { id: 'c1', name: 'CAM 1 · GALLERY', x: 23.6, z: 2.4, h: 225, sweep: 38, period: 10 },
  { id: 'c2', name: 'CAM 2 · CORRIDOR', x: 35.6, z: 6.4, h: 228, sweep: 44, period: 9 },
  { id: 'c3', name: 'CAM 3 · SCULPTURE HALL', x: 37.6, z: 25.6, h: 305, sweep: 32, period: 11 },
  { id: 'c4', name: 'CAM 4 · VAULT', x: 12.4, z: 18.4, h: 130, sweep: 28, period: 8 },
];
export const CAM_RANGE = 10, CAM_HALF = 24;
// phones the hacker can ring, on a wall: side is the wall the phone hangs on
export const PHONES = [
  { id: 'p1', name: 'Gallery phone', tx: 9, ty: 1, side: 'N' },
  { id: 'p2', name: 'Hall phone', tx: 18, ty: 11, side: 'E' },
];
export const GUARD_ROUTES = [
  [[11, 1], [11, 4], [6, 4], [6, 1]],
  [[12, 12], [18, 12], [18, 9], [12, 9]],
];
export const CHECKPOINTS = [[2, 2], [6, 2], [12, 3], [17, 9], [10, 10]];
export const START = [2, 2], JEWEL = [8, 10], DESK = [7, 5];
export const PLINTHS = [[8, 2], [10, 5]];
export const SCULPTURES = [{ tx: 15, ty: 10, kind: 'obelisk' }, { tx: 13, ty: 11, kind: 'orb' }];

export function makeHeist(seed) {
  const R = rng(seed);
  const four = () => String(1000 + Math.floor(R() * 9000));
  let d1 = four(), pin = four();
  while (pin === d1) pin = four();
  const year = 1890 + Math.floor(R() * 110);
  let orb = 1890 + Math.floor(R() * 110);
  while (Math.abs(orb - year) < 7) orb = 1890 + Math.floor(R() * 110);
  return { seed, codes: { d1, d2: String(year), pin }, orbYear: String(orb) };
}

export const READABLES = (H) => ({
  notice: {
    title: 'Staff noticeboard',
    text: `NIGHT STAFF: the gallery door code has changed. The new code is ${H.codes.d1}. Do not write it down anywhere else!\nFire drill on Thursday at 2pm.  ·  Lost: one blue umbrella.  ·  Café closed for cleaning.`,
  },
  desk: {
    title: 'Note on the desk',
    text: `Mike, the vault door code is now the YEAR on the plaque under the TALL sculpture in the sculpture hall.\nThe display case sensor service PIN is ${H.codes.pin}. Only switch the sensor off for cleaning!  Sandra`,
  },
  obelisk: { title: 'Plaque', text: `OBELISK No. 4\nCast bronze. Gifted to the museum in ${H.codes.d2}.` },
  orb: { title: 'Plaque', text: `THE ORB\nPolished steel. Gifted to the museum in ${H.orbYear}.` },
});

// ---------------------------------------------------------------- grid helpers
// solid(tx,ty) for walls and closed doors
export function makeGrid(doorOpen) {
  const solid = (tx, ty) => {
    const c = at(tx, ty);
    if (c === '#') return true;
    if (c === '1') return !doorOpen('d1');
    if (c === '2') return !doorOpen('d2');
    return false;
  };
  // line of sight between two points in metres (walls and closed doors block)
  function los(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const steps = Math.ceil(len / 0.25);
    for (let i = 1; i < steps; i++) {
      const x = ax + (dx * i) / steps, z = az + (dz * i) / steps;
      if (solid(tileOf(x), tileOf(z))) return false;
    }
    return true;
  }
  // breadth-first path on tiles; returns list of [tx,ty] excluding the start
  function path(fx, fy, gx, gy, passable = (x, y) => !solid(x, y)) {
    if (!passable(gx, gy)) return null;
    const key = (x, y) => y * MW + x, prev = new Map([[key(fx, fy), null]]), q = [[fx, fy]];
    while (q.length) {
      const [x, y] = q.shift();
      if (x === gx && y === gy) break;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ox, ny = y + oy, k = key(nx, ny);
        if (prev.has(k) || !passable(nx, ny)) continue;
        prev.set(k, [x, y]); q.push([nx, ny]);
      }
    }
    if (!prev.has(key(gx, gy))) return null;
    const out = [];
    for (let c = [gx, gy]; c && !(c[0] === fx && c[1] === fy); c = prev.get(key(c[0], c[1]))) out.unshift(c);
    return out;
  }
  return { solid, los, path };
}

// world bearing in degrees from a to b (0 = north / -z, clockwise)
export const bearing = (ax, az, bx, bz) => (Math.atan2(bx - ax, -(bz - az)) * 180) / Math.PI;
export const angDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
