// node test/averages.mjs [matches]: how points end. One process per pairing, side by side.
import { spawn } from 'node:child_process';
import { play } from './play.mjs';
const [a, b, n = 10] = process.argv.slice(2);
if (!b) for (const pair of [['club', 'club'], ['pro', 'pro'], ['champion', 'champion'], ['pro', 'club'], ['champion', 'pro']])
  spawn(process.execPath, [process.argv[1], ...pair, a || 10], { stdio: 'inherit' });
else {
  const k = {}, h = {}, r = []; let w = 0, f = 0, s = 0, t = 0;
  for (let i = 1; i <= n; i++) {
    const x = play([a, b], i);
    for (const e in x.kinds) k[e] = (k[e] || 0) + x.kinds[e];
    for (const e in x.hits) h[e] = (h[e] || 0) + x.hits[e];
    r.push(...x.rallies); w += x.m.winner === 0; f += x.faults; s += x.serves; t += x.time;
  }
  console.log(`${a} v ${b}: wins ${w}/${n}, rally ${(r.reduce((x, y) => x + y) / r.length).toFixed(1)} (max ${Math.max(...r)}), faults ${(100 * f / s).toFixed(0)}%, ${(t / n / 60).toFixed(1)} min`, JSON.stringify(k), JSON.stringify(h));
}
