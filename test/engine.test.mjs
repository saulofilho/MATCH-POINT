import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, launch, stepBall, netHeight, COURT } from '../src/engine.js';
import { COURTS } from '../src/courts.js';
import { tidy, dress, surprise, FIRST } from '../src/looks.js';
import { play, seeded } from './play.mjs';

test('a launched ball clears the net and lands where it was sent', () => {
  for (const [x, y, z, tx, ty] of [[2, -12, 1, -3, 9], [0, -3, 0.5, 2, 4], [-4, 13, 0.4, 3, -11]]) {
    const b = { x, y, z, kind: 'drive', bounces: 0, ...launch({ x, y, z }, tx, ty, 22, 14, 0.2) };
    let ev; while ((ev = stepBall(b, 1 / 1200)) !== 'bounce') assert.notEqual(ev, 'net');
    assert.ok(Math.hypot(b.x - tx, b.y - ty) < 0.1);
  }
  assert.ok(netHeight(0) < netHeight(6));
});

test('scoring: deuce, advantage, game, tie-break, set', () => {
  const m = new Match({ brains: ['club', 'club'], games: 6 });
  const pt = w => { m.phase = 'rally'; m.award(w, '', ''); };
  [0, 0, 0, 1, 1, 1].forEach(pt);
  assert.deepEqual([m.pointText(0), m.pointText(1)], ['40', '40']);
  pt(1); assert.equal(m.pointText(1), 'Ad'); pt(0); assert.equal(m.pointText(1), '40');
  pt(0); pt(0); assert.deepEqual(m.games, [1, 0]); assert.equal(m.server, 1);
  m.games = [6, 5]; for (let i = 0; i < 4; i++) pt(1);
  assert.ok(m.tie); const first = m.server;
  pt(0); assert.equal(m.server, 1 - first); pt(0); assert.equal(m.server, 1 - first); pt(0); assert.equal(m.server, first);
  for (let i = 0; i < 4; i++) pt(0);
  assert.equal(m.winner, 0); assert.deepEqual(m.history[0], [7, 6]);
});

test('matches end, rallies are tennis, and better players win', () => {
  let wins = 0, all = [];
  for (let s = 1; s <= 10; s++) { const r = play(['champion', 'club'], s); assert.notEqual(r.m.winner, null); wins += r.m.winner === 0; all.push(...r.rallies); }
  assert.ok(wins >= 8, `champion won ${wins} of 10`);
  const avg = all.reduce((a, b) => a + b, 0) / all.length;
  assert.ok(avg > 2.2 && avg < 14, `average rally ${avg}`);
});

test('nobody moves out of the ground or over the net', () => {
  const m = new Match({ brains: ['pro', 'pro'], rng: seeded(5) });
  for (let i = 0; i < 60000; i++) { m.step(); m.events.length = 0; assert.ok(m.p[0].y <= -1.1 && m.p[1].y >= 1.1 && Math.abs(m.ball.x) < 40 && Number.isFinite(m.ball.z)); }
});

test('clay is slow and high, a lawn is fast and low', () => {
  const after = c => { const b = { x: 0, y: 5, z: 1, vx: 0, vy: 20, vz: -5, g: 12, kind: 'drive', bounces: 0, surface: COURTS[c] }; while (stepBall(b, 1 / 1200) !== 'bounce'); return b; };
  const [clay, hard, lawn] = ['clay', 'garden', 'lawn'].map(after);
  assert.ok(clay.vy < hard.vy && hard.vy < lawn.vy);
  assert.ok(clay.vz > hard.vz && hard.vz > lawn.vz);
});

test('a left-hander plays the same tennis, and serves to the same box', () => {
  let wins = 0;
  for (let s = 1; s <= 8; s++) { const r = play(['champion', 'club'], s, { hands: ['left', 'right'] }); wins += r.m.winner === 0; assert.ok(r.faults / r.serves < 0.35); }
  assert.ok(wins >= 6, `won ${wins} of 8`);
});

test('a broken saved look goes back to the first one', () => {
  assert.deepEqual(tidy({ skin: 'constructor', hair: '<b>', name: 7 }, 0), FIRST[0]);
  assert.equal(tidy({ hat: 'visor', name: 'ABCDEFGHIJKL' }, 1).name, 'ABCDEFGHI');
  for (let i = 0; i < 50; i++) assert.ok(!JSON.stringify(dress(surprise(FIRST[1]))).includes('undefined'));
});
