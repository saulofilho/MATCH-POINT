import { Match } from '../src/engine.js';

export const seeded = n => () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function play(brains, seed, opt = {}) {
  const m = new Match({ brains, rng: seeded(seed), first: seed % 2, ...opt });
  let n = 0, rallies = [], kinds = {}, hits = {}, faults = 0, serves = 0;
  while (m.winner === null && n++ < 120 * 1800) {
    m.step();
    for (const e of m.events.splice(0)) {
      if (e.type === 'point') { rallies.push(e.rally); kinds[e.kind] = (kinds[e.kind] || 0) + 1; }
      if (e.type === 'hit') { hits[e.kind] = (hits[e.kind] || 0) + 1; if (e.kind === 'serve') serves++; }
      if (e.text === 'Fault') faults++;
    }
  }
  return { m, rallies, kinds, hits, faults, serves, time: n / 120 };
}

