/**
 * The T-1000 against a shot (STATUS §32): the run's pads to `from`, then the codes named (gg-try
 * SETS), the T-800 turned `FACE` and B tapped every 12 frames; per frame every change of a T-1000
 * slot ($02): his state, harm `$0588`, encounter `$0587`, and when he is gone.
 *   node --experimental-strip-types --no-warnings src/experiments/t1000-try.ts <from> <frames> <set,…>
 */
import { gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';
import { SETS } from './gg-try.ts';

const from = Number(process.argv[2] ?? 16810);
const count = Number(process.argv[3] ?? 300);
const sets = (process.argv[4] ?? 'gun,ammo,ammoKeep,t1000').split(',');
const face = process.env.FACE === 'left' ? 64 : 128;
const run = new Run();
for (let i = 0; i < count + 2; i++) run.pads[from + i] = i < 2 ? face : i % 12 < 2 ? 2 : 0;
run.to(from);
gameGenie(run.m, sets.flatMap((s) => SETS[s] ?? []));
const m = run.m;
const last = new Map<number, string>();
for (let f = from + 1; f <= from + count; f++) {
  run.to(f);
  for (let y = 2; y < 0x20; y += 2) {
    const was = last.get(y);
    if (m.ram[0x547 + y] !== 2) {
      if (was) console.log(`${f} slot ${y.toString(16)}: gone (kind ${m.ram[0x547 + y].toString(16)})`);
      last.delete(y);
      continue;
    }
    const s = `encounter ${m.ram[0x587 + y]} state ${(m.ram[0x5a8 + y] & 0x7f).toString(16)} harm ${m.ram[0x588 + y]}`;
    if (s !== was) console.log(`${f} slot ${y.toString(16)}: ${s}`);
    last.set(y, s);
  }
}
console.log(`music $B4-$B6: ${[0xb4, 0xb5, 0xb6].map((a) => m.ram[a].toString(16)).join(' ')}, area ${m.ram[0xd1]}`);
