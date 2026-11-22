/**
 * The frames an enemy slot (2, 3) dies with a hack set on, Billy standing still (no pad from `from`):
 * to place a clip on the deaths.
 *   node --experimental-strip-types --no-warnings src/experiments/deaths-with.ts <set> <from> <to>
 */
import { Run } from '../run.ts';
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';

const [set, a, b] = process.argv.slice(2);
const from = Number(a);
const to = Number(b);
for (const on of [false, true]) {
  const run = new Run();
  run.pads.fill(0, from, to);
  run.to(from);
  if (on) gameGenie(run.m, SETS[set].codes ?? []);
  let was = 0;
  const out: string[] = [];
  for (let f = from + 1; f <= to; f++) {
    run.to(f);
    const r = run.m.ram;
    const now = (r[0x3e] >> 7) | ((r[0x3f] >> 7) << 1);
    for (const s of [1, 2]) if (was & s && !(now & s)) out.push(`${f} slot ${s + 1}`);
    was = now;
  }
  console.log(`${on ? 'with it' : 'the game'}: ${out.join(', ') || 'none'}; the energy $045D at the end ${run.m.ram[0x45d]}, camera x ${run.m.ram[0x8b] | (run.m.ram[0x8c] << 8)}`);
}
