/**
 * Blows on the objects with and without a code (STATUS §11): the run's own pads from `from` (or HOLD),
 * the sets on, and every change of an object's kind or health (slot +1, +9; 9 slots from `$0326`) —
 * to see a boss fall to its first blow.
 *   node --experimental-strip-types --no-warnings src/experiments/kill-try.ts <from> <frames> <set,…|none>
 */
import { gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';
import { SETS } from './gg-try.ts';

const from = Number(process.argv[2]);
const count = Number(process.argv[3] ?? 300);
const sets = (process.argv[4] ?? 'oneBlow').split(',');
const run = new Run();
const hold = Number(process.env.HOLD ?? -1);
if (hold >= 0) for (let i = 0; i < count + 2; i++) run.pads[from + i] = hold;
run.to(from);
gameGenie(run.m, sets.flatMap((s) => SETS[s] ?? []));
const r = run.m.ram;
const last: string[] = [];
for (let f = from + 1; f <= from + count; f++) {
  run.to(f);
  for (let s = 0; s < 9; s++) {
    const b = 0x326 + 21 * s;
    const k = r[b + 1] & 0x80 ? `$${(r[b + 1] & 0x7f).toString(16)} health ${r[b + 9]}` : 'empty';
    if (k !== last[s]) console.log(`${f} slot ${s}: ${k}`);
    last[s] = k;
  }
}
