// node test/person.mjs [court]: stand-ins for a person at the keyboard, against each level.
import { Match } from '../src/engine.js';
import { COURTS } from '../src/courts.js';
import { seeded } from './play.mjs';
const kinds = {
  lazy:   { help: true, delay: 9, aim: 0, late: 0.5 },     // only presses the button
  casual: { delay: 0.35, aim: 0.6, late: 0.35 },
  good:   { delay: 0.2, aim: 1, late: 0.1 },
};
for (const [name, k] of Object.entries(kinds)) for (const lv of ['club', 'pro', 'champion']) {
  if (k.help && lv !== 'club') continue;
  let win = 0, pts = 0, all = 0, rally = 0; const N = 12;
  for (let g = 1; g <= N; g++) {
    const rng = seeded(g), m = new Match({ brains: ['human', lv], rng, help: !!k.help, surface: COURTS[process.argv[2]] || null, first: g % 2 }), p = m.p[0];
    let inc = 0, aim = 0;
    for (let n = 0; n < 120 * 1500 && m.winner === null; n++) {
      p.input.mx = p.input.my = 0;
      if (m.phase === 'ready' && m.server === 0 && m.t > 1) p.input.press = 'drive';
      if (m.phase === 'toss' && m.server === 0 && m.t > 0.8 + rng() * 0.3) { p.input.press = 'drive'; p.input.mx = aim; }
      const coming = m.phase === 'rally' && m.ball.hitter === 1;
      inc = coming ? inc + 1 / 120 : 0;
      if (inc === 1 / 120) aim = rng() < k.aim ? -Math.sign(m.p[1].x || 1) : 0;
      if (coming) {
        if (inc > k.late && !p.armed) p.input.press = 'drive';
        const set = p.contact && p.contact.t < 0.42;
        if (set) p.input.mx = aim;
        else if (p.spot && inc > k.delay) { const dx = p.spot.x - p.x, dy = p.spot.y - p.y; p.input.mx = Math.abs(dx) > 0.25 ? Math.sign(dx) : 0; p.input.my = Math.abs(dy) > 0.25 ? Math.sign(dy) : 0; }
      } else if (!k.help && m.phase === 'rally') { p.input.mx = Math.abs(p.x) > 0.4 ? -Math.sign(p.x) : 0; p.input.my = Math.abs(p.y + 12.3) > 0.4 ? Math.sign(-12.3 - p.y) : 0; }
      m.step(); for (const e of m.events.splice(0)) if (e.type === 'point') { all++; pts += e.winner === 0; rally += e.rally; }
    }
    win += m.winner === 0;
  }
  console.log(name.padEnd(7), lv.padEnd(9), `wins ${win}/${N}`, `points ${(100 * pts / all).toFixed(0)}%`, `rally ${(rally / all).toFixed(1)}`);
}
