/**
 * Where the enemies hit a hero who does nothing (STATUS §8, for the invincibility clip): from frame
 * `from` of the run, right held for `walk` frames, then no pad; the energy `$3A` and lives `$3E` every
 * 100 frames, and the frames `$3A` drops.
 *   node --experimental-strip-types --no-warnings src/experiments/stand-hit.ts <from> <walk> <to>
 */
import { Run } from '../run.ts';

const [from, walk, to] = process.argv.slice(2).map(Number);
const run = new Run();
for (let f = from + 1; f <= to; f++) run.pads[f] = f <= from + walk ? 128 : 0;
run.to(from);
let last = run.m.ram[0x3a];
const drops: string[] = [];
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  const r = run.m.ram;
  if (r[0x3a] < last) drops.push(`${f}:${r[0x3a].toString(16)}`);
  last = r[0x3a];
  if (f % 100 === 0) console.log(`${f}: energy ${r[0x3a].toString(16)} lives ${r[0x3e]} x ${r[0x360] + 256 * r[0x380]} camera ${r[0x2d] * 256 + r[0xfc]}`);
}
console.log(`drops: ${drops.join(' ')}`);
