'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('./engine');

function makeGame(n = 1, w = 256, h = 96) {
  const g = new Engine(w, h);
  g.start(Array.from({length: n}, (_, i) => ({id: String(i)})));
  return g;
}

test('horizontal wrap and self collision leave a complete trail', () => {
  const g = makeGame(1, 8, 6);
  const start = g.snapshot();
  for (let i = 1; i < 8; i++) {
    assert.equal(g.tick(), false);
    assert.equal(g.snapshot().players[0].x, (start.players[0].x + i) % 8);
  }
  assert.equal(g.tick(), true);
  assert.equal(g.snapshot().players[0].alive, false);
  assert.equal(new Set(g.snapshot().trails[0]).size, 8);
  assert.equal(start.trails[0].length, 1);
});

test('two fast taps turn on successive ticks, extra inputs are bounded', () => {
  const g = makeGame();
  for (let i = 0; i < 30; i++) g.input('0', 'right');
  for (const dir of [1, 2, 2]) {
    g.tick();
    assert.equal(g.snapshot().players[0].dir, dir);
  }
});

test('top rail eliminates one rider, end state remains stable until restart', () => {
  const g = makeGame(2, 32, 8);
  g.input('0', 'left');
  g.tick();
  g.tick();
  assert.equal(g.tick(), true);
  const final = g.snapshot();
  assert.equal(final.winner, '1');
  g.tick();
  assert.deepEqual(final, g.snapshot());
  g.start([{id: 'new'}]);
  assert.equal(g.snapshot().winner, null);
  assert.equal(g.snapshot().trails[0].length, 1);
});

test('boost doubles speed for ten ticks then recharges for fifty', () => {
  const g = makeGame();
  for (let i = 0; i < 60; i++) {
    g.input('0', 'boost');
    g.tick();
    const p = g.snapshot().players[0];
    assert.equal(p.score, i + 1 + Math.min(10, i + 1));
    assert.equal(p.boost, Math.max(0, (i - 9) * 2));
  }
  g.input('0', 'boost');
  g.tick();
  assert.equal(g.snapshot().players[0].score, 72);
});

function faceOff(distance) {
  const g = makeGame(2);
  g.cells.fill(0);
  for (const [i, p] of g.players.entries()) {
    p.x = 5 + distance * i;
    p.y = 1;
    g.trails[i] = [g.w + p.x];
    g.cells[g.w + p.x] = 1;
  }
  return g;
}

test('head-on collisions and swapping positions eliminate both riders', () => {
  for (const distance of [1, 2]) {
    const g = faceOff(distance);
    assert.equal(g.tick(), true);
    assert.equal(g.snapshot().winner, null);
    assert.ok(g.snapshot().players.every(p => !p.alive));
  }
});

test('boost cannot skip a newly laid trail', () => {
  const g = faceOff(3);
  g.input('0', 'boost');
  assert.equal(g.tick(), true);
  assert.equal(g.snapshot().winner, '1');
});

test('40 bots finish and never share a trail cell', () => {
  const g = new Engine(480, 80);
  g.start(Array.from({length: 40}, (_, id) => ({id, bot:true})));
  let ticks = 0;
  while (!g.tick()) assert.ok(++ticks < g.w * g.h);
  const cells = g.snapshot().trails.flat();
  assert.equal(new Set(cells).size, cells.length);
  assert.ok(cells.every(i => i >= 0 && i < g.w * g.h));
});
