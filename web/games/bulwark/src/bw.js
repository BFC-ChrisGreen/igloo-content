// BULWARK: the battlefield, ballistics and missions. Pure data and maths, no three.js.
import { rng } from './util.js';

export const MAP_KM = 10; // the map is 10 km x 10 km, grid squares of 1 km
export const NEST = { x: 4.6, y: 3.8, name: 'BULWARK' };
export const G = 9.81;
export const TIME_SCALE = 0.3; // shells fly faster than real life so nobody waits a minute
export const vel = (c) => 150 + 60 * c; // muzzle velocity (m/s) for c powder charges
export const MAX_CHARGES = 6;

export const bearingTo = (a, b) => ((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI + 360) % 360;
export const distKm = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const gridRef = (p) => `${String(Math.round(p.x * 100)).padStart(3, '0')} ${String(Math.round(p.y * 100)).padStart(3, '0')}`;
export const fromGrid = (e, n) => ({ x: e / 100, y: n / 100 });
export const fmtBrg = (b) => `${((Math.round(b * 2) / 2 + 360) % 360).toFixed(1).padStart(5, '0')}°`;

// the firing ticket: fewest charges that reach the range at a low angle
export function solve(rangeM) {
  for (let c = 1; c <= MAX_CHARGES; c++) {
    const v = vel(c), s = (rangeM * G) / (v * v);
    if (s > 0.94) continue;
    const th = 0.5 * Math.asin(s), elev = Math.round(((th * 180) / Math.PI) * 10) / 10;
    const flight = ((2 * v * Math.sin((elev * Math.PI) / 180)) / G) * TIME_SCALE;
    return { range: rangeM, charges: c, elev, flight: Math.round(flight * 10) / 10 };
  }
  return null;
}
// where a shell actually lands, from what the crew set
export function shoot(bearing, elevDeg, charges, R) {
  const v = vel(charges), th = (elevDeg * Math.PI) / 180;
  let range = (v * v * Math.sin(2 * th)) / G;
  range *= 1 + (R() - 0.5) * 0.008; range += (R() - 0.5) * 30;
  const b = ((bearing + (R() - 0.5) * 0.12) * Math.PI) / 180;
  const flight = ((2 * v * Math.sin(th)) / G) * TIME_SCALE;
  return { x: NEST.x + (Math.sin(b) * range) / 1000, y: NEST.y + (Math.cos(b) * range) / 1000, flight, range };
}
// spotter's splash report relative to the gun-target line
export function splashReport(hit, target) {
  const tb = (bearingTo(NEST, target) * Math.PI) / 180, ux = Math.sin(tb), uy = Math.cos(tb);
  const dx = (hit.x - target.x) * 1000, dy = (hit.y - target.y) * 1000;
  const along = dx * ux + dy * uy, across = dx * uy - dy * ux; // + = long, + = right
  return { along: Math.round(along / 10) * 10, across: Math.round(across / 10) * 10, miss: Math.hypot(dx, dy) };
}

// ---------------------------------------------------------------- the land (features drawn on the map)
export const FEATURES = {
  river: [[0, 6.2], [1.2, 6.0], [2.4, 6.5], [3.3, 7.3], [4.4, 7.2], [5.5, 6.4], [6.6, 6.6], [7.6, 7.8], [8.6, 8.1], [10, 7.6]],
  rail: [[0, 1.1], [1.8, 1.6], [3.2, 2.4], [4.4, 2.0], [5.8, 1.3], [7.4, 1.5], [8.7, 2.6], [10, 3.1]],
  roads: [[[4.6, 3.8], [4.0, 5.2], [3.6, 7.0], [3.2, 10]], [[4.6, 3.8], [6.4, 4.6], [8.2, 5.0], [10, 5.4]], [[4.6, 3.8], [4.2, 2.1], [3.9, 0]]],
  forests: [[1.4, 8.6, 0.9], [2.2, 4.3, 0.6], [7.4, 9.1, 0.8], [8.6, 4.2, 0.7], [6.0, 8.6, 0.5], [0.8, 2.6, 0.5]],
  hills: [[6.9, 7.2, 1.0], [1.7, 7.4, 0.8], [8.4, 2.9, 0.7]],
  villages: [['SAN ROQUE', 2.7, 5.5], ['VALMORA', 7.0, 4.1], ['ESTELLA', 5.1, 8.8], ['LOS PINOS', 8.9, 6.6]],
};
export const POSTS = { ALDER: { x: 1.3, y: 9.2, name: 'Post ALDER' }, BRAMBLE: { x: 9.5, y: 9.4, name: 'Post BRAMBLE' } };
export const CROSSINGS = { LC1: { x: 1.8, y: 1.6 }, LC2: { x: 5.8, y: 1.3 }, LC3: { x: 8.7, y: 2.6 } };

// ---------------------------------------------------------------- missions (targets vary with the seed)
export function makeMissions(seed) {
  const R = rng(seed);
  const jitter = (a) => Math.round((a + (R() - 0.5) * 0.3) * 100) / 100;
  // mission 1: fuel depot at a grid reference, 4-6 km away
  const depot = { x: jitter(7.6), y: jitter(6.9), radius: 70, name: 'fuel depot' };
  // mission 2: hidden battery north of the river, found by triangulation
  const battery = { x: jitter(4.2), y: jitter(8.0), radius: 60, name: 'enemy battery' };
  const bA = Math.round(bearingTo(POSTS.ALDER, battery) * 2) / 2, bB = Math.round(bearingTo(POSTS.BRAMBLE, battery) * 2) / 2;
  // put the battery exactly where the two reported (rounded) bearings cross, so a perfect plot is a perfect hit
  { const A = POSTS.ALDER, Bp = POSTS.BRAMBLE, ra = (bA * Math.PI) / 180, rb = (bB * Math.PI) / 180;
    const ax = Math.sin(ra), ay = Math.cos(ra), bx = Math.sin(rb), by = Math.cos(rb), den = ax * by - ay * bx;
    const t = ((Bp.x - A.x) * by - (Bp.y - A.y) * bx) / den; battery.x = A.x + ax * t; battery.y = A.y + ay * t; }
  // mission 3: the armoured train at a level crossing
  const lc = R() > 0.5 ? 'LC2' : 'LC3';
  const other = lc === 'LC2' ? 'LC3' : 'LC2';
  return [
    {
      id: 'm1', title: 'Ranging Shot', voice: 'c_m1', target: depot, kind: 'grid',
      orders: [`ORDER 1 / RANGING SHOT`, `Destroy the enemy fuel depot at`, `GRID REFERENCE ${gridRef(depot)}`, `(eastings first, then northings: the first three digits go across, the last three go up)`, `Plot it on the map table, measure bearing and range from BULWARK, then work round the room.`],
    },
    {
      id: 'm2', title: 'Counter-Battery', voice: 'c_m2', target: battery, kind: 'tri', bearings: { ALDER: bA, BRAMBLE: bB },
      orders: [`ORDER 2 / COUNTER-BATTERY`, `A hidden enemy battery is ranging on us.`, `Post ALDER reports gun flashes on bearing ${bA.toFixed(1)}°`, `Post BRAMBLE reports gun flashes on bearing ${bB.toFixed(1)}°`, `Draw both bearing lines on the map. The battery is where they cross. Silence it before their shells find us.`],
    },
    {
      id: 'm3', title: 'The 14:36 Express', voice: 'c_m3', target: { ...CROSSINGS[lc], radius: 80, name: 'armoured train' }, kind: 'train', lc, other,
      trainAt: 6 * 60 + 0, secondAt: 8 * 60 + 30, // seconds after 14:30:00 (14:36:00 and 14:38:30)
      orders: [`ORDER 3 / THE 14:36 EXPRESS`, `An armoured supply train will cross level crossing ${lc} at exactly 14:36:00.`, `Hit the crossing as the train goes over it. The ticket tells you the shell's flight time: fire that many seconds early.`, `If you miss, it reaches ${other} at 14:38:30. That is your last chance.`],
    },
  ];
}
export const clockStr = (secs) => { const s = Math.max(0, Math.floor(secs)), h = 14 + Math.floor((30 * 60 + s) / 3600), m = Math.floor(((30 * 60 + s) % 3600) / 60), ss = s % 60; return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`; };
