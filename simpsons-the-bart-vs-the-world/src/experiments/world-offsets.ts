/**
 * Where each map lies in the coordinates the game's objects and Bart live in: the sprite drawer's
 * camera `$56/$57`, `$58/$59` less the map's camera `$06D0/$06D1`, `$06CE/$06CF`, every 50 frames of
 * the run, counted per map.
 *   node --experimental-strip-types --no-warnings src/experiments/world-offsets.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const seen = new Map<string, number>();
for (let f = 200; f < run.pads.length; f += 50) {
  run.to(f);
  const r = run.m.ram;
  const dx = (r[0x56] | (r[0x57] << 8)) - (r[0x6d0] | (r[0x6d1] << 8));
  const dy = (r[0x58] | (r[0x59] << 8)) - (r[0x6ce] | (r[0x6cf] << 8));
  const k = `map ${r[0x6cd].toString(16).padStart(2, '0')}: ${dx}, ${dy}`;
  seen.set(k, (seen.get(k) ?? 0) + 1);
}
for (const [k, n] of [...seen].sort()) console.log(`${k} (${n} frames)`);
