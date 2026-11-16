// Defuse: bomb generation and every rule. Pure logic, shared by the game, the facilitator answers and the printed manual.

export const COLOURS = ['red', 'blue', 'yellow', 'white', 'black'];
export const INDICATOR_LABELS = ['AUX', 'PWR', 'SIG', 'NET', 'RAD', 'REF', 'MKR', 'TRG'];
export const DIFFICULTY = {
  easy: { name: 'Easy', modules: ['wires', 'button', 'keypad', 'lamps'], minutes: 6, wires: [3, 4] },
  medium: { name: 'Medium', modules: ['wires', 'button', 'keypad', 'lamps', 'radio'], minutes: 6, wires: [3, 5] },
  hard: { name: 'Hard', modules: ['wires', 'button', 'keypad', 'lamps', 'radio', 'maze'], minutes: 5, wires: [4, 6] },
};
export const MODULE_NAMES = { wires: 'Wires', button: 'The Button', keypad: 'Keypad', lamps: 'Signal Lamps', radio: 'Radio', maze: 'Maze' };

export function makeRng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (R, a) => a[Math.floor(R() * a.length)];
const shuffle = (R, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------------------------------------------------------------- the bomb's details (read out by the team)
export const isVowel = (c) => 'AEIOU'.includes(c);
export const lastDigit = (info) => +info.serial[info.serial.length - 1];
export const serialHasVowel = (info) => [...info.serial].some(isVowel);
export const litIndicator = (info, label) => info.indicators.some((i) => i.label === label && i.lit);
export const batteries = (info) => info.batteries[0] + info.batteries[1];

// ---------------------------------------------------------------- WIRES
export function solveWires(w, info) {
  const n = w.length, count = (c) => w.filter((x) => x === c).length, last = (c) => w.lastIndexOf(c);
  if (n === 3) {
    if (w[0] === 'yellow') return 2;
    const twins = COLOURS.find((c) => count(c) === 2);
    if (twins) return w.findIndex((c) => c !== twins);
    return 1;
  }
  if (n === 4) {
    if (count('red') === 1 && lastDigit(info) % 2 === 1) return w.indexOf('red');
    if (count('blue') === 0) return 0;
    if (w[3] === 'black') return 1;
    return last('blue');
  }
  if (n === 5) {
    if (batteries(info) > 2) return 3;
    if (count('white') === 0 && count('black') > 0) return w.indexOf('black');
    if (count('white') === 0) return 4;
    return 1;
  }
  if (count('yellow') === 0) return 2;
  if (litIndicator(info, 'AUX')) return 4;
  if (count('red') === 1) return 5;
  return 3;
}

// ---------------------------------------------------------------- THE BUTTON
export const BUTTON_COLOURS = ['red', 'blue', 'yellow', 'white'];
export const BUTTON_LABELS = ['STOP', 'GO', 'ABORT', 'PUSH'];
// returns a rule: { any: true } or { when: (secondsLeft) => bool, text }
export function solveButton(b, info) {
  const ss = (s) => s % 60;
  if (b.colour === 'red' && b.label === 'STOP') return { rule: 1, text: 'when the two seconds digits add up to 7', when: (s) => Math.floor(ss(s) / 10) + (ss(s) % 10) === 7 };
  if (b.colour === 'blue') { const n = batteries(info); return { rule: 2, text: `when the last digit of the timer is ${n}`, when: (s) => s % 10 === n }; }
  if (b.label === 'GO' && serialHasVowel(info)) return { rule: 3, text: 'straight away', any: true };
  if (info.indicators.some((i) => i.lit && i.label.includes('R'))) return { rule: 4, text: 'when the last digit of the timer is 0', when: (s) => s % 10 === 0 };
  return { rule: 5, text: 'straight away', any: true };
}

// ---------------------------------------------------------------- KEYPAD (glyph ids index into glyphs.js)
export const KEY_COLUMNS = [
  [0, 1, 2, 3, 4, 5, 6],
  [7, 0, 6, 8, 9, 3, 10],
  [11, 12, 8, 13, 2, 14, 7],
  [15, 16, 17, 11, 13, 9, 18],
  [19, 18, 20, 21, 15, 22, 23],
];
export function makeKeypad(R) {
  for (let tries = 0; tries < 500; tries++) {
    const c = Math.floor(R() * KEY_COLUMNS.length), col = KEY_COLUMNS[c];
    const four = shuffle(R, col).slice(0, 4);
    const holders = KEY_COLUMNS.filter((cc) => four.every((g) => cc.includes(g)));
    if (holders.length !== 1) continue;
    const order = [...four].sort((a, b) => col.indexOf(a) - col.indexOf(b));
    return { keys: shuffle(R, four), order, column: c };
  }
  throw new Error('keypad generation failed');
}

// ---------------------------------------------------------------- SIGNAL LAMPS
export const LAMP_COLOURS = ['red', 'blue', 'green', 'yellow'];
export const LAMP_MAP = {
  even: { red: 'blue', blue: 'red', green: 'yellow', yellow: 'green' },
  odd: { red: 'green', blue: 'yellow', green: 'blue', yellow: 'red' },
};
export const lampTable = (info) => LAMP_MAP[batteries(info) % 2 === 0 ? 'even' : 'odd'];

// ---------------------------------------------------------------- RADIO (Morse)
export const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' };
export const RADIO_WORDS = [['BEAT', 12], ['BELL', 14], ['BOLT', 15], ['CALM', 17], ['CODE', 19], ['COLD', 21], ['DARK', 22], ['DOOR', 24], ['FIRE', 26], ['FISH', 28], ['GLOW', 31], ['GOLD', 33]];
export const RADIO_MIN = 10, RADIO_MAX = 35;

// ---------------------------------------------------------------- MAZE (5 x 5, four layouts, told apart by two green rings)
export const MAZE_N = 5;
function carve(seed) { // walls[y][x] = { r: wall to the right, d: wall below }
  const R = makeRng(seed), seen = Array.from({ length: MAZE_N }, () => Array(MAZE_N).fill(false));
  const walls = Array.from({ length: MAZE_N }, () => Array.from({ length: MAZE_N }, () => ({ r: true, d: true })));
  const stack = [[0, 0]]; seen[0][0] = true;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < MAZE_N && ny < MAZE_N && !seen[ny][nx]);
    if (!nb.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = pick(R, nb);
    if (dx === 1) walls[y][x].r = false; if (dx === -1) walls[ny][nx].r = false;
    if (dy === 1) walls[y][x].d = false; if (dy === -1) walls[ny][nx].d = false;
    seen[ny][nx] = true; stack.push([nx, ny]);
  }
  // open a couple of extra gaps so there's more than one route
  for (let k = 0; k < 3; k++) { const x = Math.floor(R() * (MAZE_N - 1)), y = Math.floor(R() * MAZE_N); walls[y][x].r = false; }
  return walls;
}
export const MAZES = [
  { walls: carve(11), rings: [[0, 1], [4, 2]] },
  { walls: carve(23), rings: [[1, 3], [3, 0]] },
  { walls: carve(37), rings: [[2, 2], [4, 4]] },
  { walls: carve(52), rings: [[0, 4], [3, 3]] },
];
export function canMove(maze, x, y, dx, dy) {
  const nx = x + dx, ny = y + dy;
  if (nx < 0 || ny < 0 || nx >= MAZE_N || ny >= MAZE_N) return false;
  const W = maze.walls;
  if (dx === 1) return !W[y][x].r; if (dx === -1) return !W[y][nx].r;
  if (dy === 1) return !W[y][x].d; return !W[ny][x].d;
}
export function mazePath(maze, from, to) { // breadth-first search, for the facilitator answers
  const key = (p) => p.join(','), prev = new Map([[key(from), null]]), q = [from];
  while (q.length) {
    const p = q.shift(); if (key(p) === key(to)) break;
    for (const [dx, dy, d] of [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']]) {
      if (!canMove(maze, p[0], p[1], dx, dy)) continue;
      const n = [p[0] + dx, p[1] + dy]; if (prev.has(key(n))) continue; prev.set(key(n), [p, d]); q.push(n);
    }
  }
  const out = []; let k = key(to);
  while (prev.get(k)) { const [p, d] = prev.get(k); out.unshift(d); k = key(p); }
  return out;
}

// ---------------------------------------------------------------- a whole bomb
export function makeBomb(seed, level = 'medium') {
  const R = makeRng(seed), D = DIFFICULTY[level];
  const L = 'ABCDEFGHJKLMNPQRSTUVWXZ', N = '0123456789';
  const serial = [pick(R, L), pick(R, L), pick(R, N), pick(R, L), pick(R, L), pick(R, N)].join('');
  const total = Math.floor(R() * 5), first = Math.floor(R() * (total + 1));
  const labels = shuffle(R, INDICATOR_LABELS).slice(0, 2);
  const info = { serial, batteries: [first, total - first], indicators: labels.map((label) => ({ label, lit: R() < 0.5 })) };
  const nW = D.wires[0] + Math.floor(R() * (D.wires[1] - D.wires[0] + 1));
  const wires = Array.from({ length: nW }, () => pick(R, COLOURS));
  const button = { colour: pick(R, BUTTON_COLOURS), label: pick(R, BUTTON_LABELS) };
  const keypad = makeKeypad(R);
  const lamps = { seq: Array.from({ length: level === 'hard' ? 4 : 3 }, () => pick(R, LAMP_COLOURS)) };
  const [word, channel] = pick(R, RADIO_WORDS);
  const mi = Math.floor(R() * MAZES.length);
  let start, goal;
  do { start = [Math.floor(R() * MAZE_N), Math.floor(R() * MAZE_N)]; goal = [Math.floor(R() * MAZE_N), Math.floor(R() * MAZE_N)]; } while (Math.abs(start[0] - goal[0]) + Math.abs(start[1] - goal[1]) < 4);
  return {
    seed, level, minutes: D.minutes, modules: D.modules, info,
    wires: { colours: wires, cut: solveWires(wires, info) },
    button: { ...button, ...solveButton(button, info) },
    keypad,
    lamps: { ...lamps, map: lampTable(info) },
    radio: { word, channel, start: RADIO_MIN + Math.floor(R() * (RADIO_MAX - RADIO_MIN + 1)) },
    maze: { index: mi, start, goal, path: mazePath(MAZES[mi], start, goal) },
  };
}

// plain-English answers for the facilitator
export function answers(b) {
  const ord = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
  const out = {
    wires: `Cut the ${ord[b.wires.cut]} wire (${b.wires.colours[b.wires.cut]}).`,
    button: `Press it ${b.button.text}.`,
    keypad: `Press: ${b.keypad.order.map((g) => '#' + (g + 1)).join(', ')} (column ${b.keypad.column + 1}).`,
    lamps: `Press the mapped colour for each flash: ${b.lamps.seq.map((c) => b.lamps.map[c]).join(', ')}.`,
    radio: `${b.radio.word} → channel ${b.radio.channel}, then SEND.`,
    maze: `Maze ${b.maze.index + 1}: ${b.maze.path.join(', ')}.`,
  };
  return out;
}
