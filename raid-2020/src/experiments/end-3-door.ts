/**
 * Level 3's door (map columns 229-230, kind `$0F`, `$E516`; see src/ends/level-3.ts): along visit.ts'
 * walk with level 3's help, log every record triggered at columns ≥ 225 (`$E1F3`: the column, the
 * trigger `$05D7`, the hero's rows) and each run of the door's test `$E5C9` (Up held? the feet row
 * `$05E1 >> 3` against `$05A8 & $1F`), with the cells that decide the trigger (`$05C5`, `$FC`, `$FD`,
 * `$05EB`, `$B8`).
 *   end-3-door.ts [to 2300]
 */
import { positional } from '../../libs/kit/src/experiments/args.ts';
import { intoLevel } from '../visit.ts';

const to = Number(positional()[0] ?? 2300);
const run = intoLevel(3);
const m = run.m;
const h = (c: number) => m.ram[c].toString(16).padStart(2, '0');
const in0 = (pc: number, a: number) => pc === a && m.prgOffset(pc) === (a & 0x7fff);
const prevExec = m.hooks.exec!;
let n = 0;
m.hooks.exec = (pc) => {
  prevExec(pc);
  if (n > 40) return;
  if (in0(pc, 0xe1f3) && m.nes.cpu.x >= 225 && m.ram[0x5d7] !== 2)
    n++, console.log(`${run.frame}: record col ${m.nes.cpu.x} trigger $${h(0x5d7)} rows $${h(0x5d5)}-$${h(0x5d6)}`);
  if (in0(pc, 0xe5c9))
    n++, console.log(`${run.frame}: $E5C9 pad $${h(0x38d)}/$${h(0x38e)} feet ${h(0x5e1)} row $05A8 ${h(0x5a8)}`);
};
for (let f = 489; f <= to; f++) {
  run.to(f);
  if (m.ram[0x508] >= 224 && f % 8 === 0 && n <= 40)
    n++, console.log(`${f}: col ${m.ram[0x508]} feet ${h(0x5e1)} $05C5 ${h(0x5c5)} $FC ${h(0xfc)} $FD ${h(0xfd)} $05EB ${h(0x5eb)} $B8 ${h(0xb8)} pad ${m.nes.buttons.toString(16)}`);
}
