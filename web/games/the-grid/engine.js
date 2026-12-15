'use strict';

const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];
const BOOST_TICKS = 10;

class Engine {
  constructor(width = 256, height = 96) {
    if (![width, height].every(n => Number.isInteger(n) && n >= 3)) {
      throw new RangeError('Arena dimensions must be integers of at least 3');
    }
    this.w = width;
    this.h = height;
    this.cells = new Uint8Array(width * height);
    this.start([]);
  }

  start(roster) {
    if (roster.length > this.h) throw new RangeError('Need one starting lane per rider');
    this.cells.fill(0);
    this.finished = !roster.length;
    this.winner = null;
    this.trails = [];
    this.byId = new Map();
    // Separate starting lanes and stagger neighbouring riders around the cylinder.
    const phase = Math.random();
    this.players = roster.map(({id, name, color, bot}, i) => {
      const x = Math.floor(((phase + i * 0.61803398875) % 1) * this.w);
      const y = Math.floor((i + 0.5) * this.h / roster.length);
      const cell = y * this.w + x;
      this.cells[cell] = 1;
      this.trails.push([cell]);
      const p = {
        id, name, color, bot: Boolean(bot), x, y, dir: i % 2 ? 2 : 0,
        alive: true, score: 0, boost: 100, burst: 0, turns: [], requested: false
      };
      this.byId.set(id, p);
      return p;
    });
  }

  input(id, command) {
    const p = this.byId.get(id);
    if (!p || !p.alive || this.finished) return;
    if (command === 'boost' && p.boost === 100) p.requested = true;
    if (p.turns.length < 2) {
      if (command === 'left') p.turns.push(3);
      if (command === 'right') p.turns.push(1);
    }
  }

  // Return -1 at a horizontal rail. Left and right edges are adjacent.
  ahead(p, dir, distance = 1) {
    const y = p.y + DY[dir] * distance;
    if (y < 0 || y >= this.h) return -1;
    const x = (p.x + DX[dir] * distance + this.w) % this.w;
    return y * this.w + x;
  }

  clearance(p, turn) {
    const dir = (p.dir + turn) % 4;
    let free = 0;
    while (free < 12 && this.cells[this.ahead(p, dir, free + 1)] === 0) free++;
    return free;
  }

  steerBot(p) {
    const space = this.clearance(p, 0);
    if (space <= (p.burst ? 3 : 1) || Math.random() < 0.045) {
      const left = this.clearance(p, 3);
      const right = this.clearance(p, 1);
      if (Math.max(left, right) >= Math.min(space, 5)) {
        const goLeft = left === right ? Math.random() < 0.5 : left > right;
        this.input(p.id, goLeft ? 'left' : 'right');
      }
    } else if (space === 12 && Math.random() < 0.012) {
      this.input(p.id, 'boost');
    }
  }

  move(extra) {
    // Resolve all destinations against the same board before laying any trails.
    const targets = new Map();
    for (const [i, p] of this.players.entries()) {
      if (!p.alive || (extra && !p.burst)) continue;
      const cell = this.ahead(p, p.dir);
      if (cell === -1 || this.cells[cell]) {
        p.alive = false;
      } else if (targets.has(cell)) {
        this.players[targets.get(cell)].alive = false;
        p.alive = false;
      } else {
        targets.set(cell, i);
      }
    }
    for (const [cell, i] of targets) {
      const p = this.players[i];
      if (!p.alive) continue;
      this.cells[cell] = 1;
      this.trails[i].push(cell);
      p.x = cell % this.w;
      p.y = Math.floor(cell / this.w);
      p.score++;
    }
  }

  tick() {
    if (this.finished) return true;
    for (const p of this.players) {
      if (!p.alive) continue;
      if (p.bot) this.steerBot(p);
      if (p.turns.length) p.dir = (p.dir + p.turns.shift()) % 4;
      if (p.requested) {
        p.requested = false;
        p.burst = BOOST_TICKS;
        p.boost = 0;
      } else if (!p.burst) {
        p.boost = Math.min(100, p.boost + 2);
      }
    }
    for (const extra of [false, true]) {
      this.move(extra);
      const survivors = this.players.filter(p => p.alive);
      if (!survivors.length || (survivors.length === 1 && this.players.length > 1)) {
        this.winner = survivors[0]?.id ?? null;
        this.finished = true;
        break;
      }
    }
    for (const p of this.players) if (p.burst) p.burst--;
    return this.finished;
  }

  snapshot() {
    return {
      w: this.w, h: this.h, winner: this.winner,
      players: this.players.map(({turns, requested, burst, ...p}) => ({
        ...p, boosting: p.alive && burst > 0
      })),
      trails: this.trails.map(trail => trail.slice())
    };
  }
}

module.exports = Engine;
module.exports.Engine = Engine;
