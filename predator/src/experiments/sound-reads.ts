/**
 * The reads of the sound code's pointer subtraction (`$81D8 LDA ($93),Y` … `$81E1 SBC ($91),Y`,
 * written to `$0699,Y`) over some frames: which address each reads and what it got. `$06A1/$06A2`
 * part from FCEUX's from frame 4193 on (sync.ts).
 *   node --experimental-strip-types --no-warnings src/experiments/sound-reads.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const hex = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
let pc0 = 0;
run.m.hooks.exec = (pc) => (pc0 = pc);
run.m.hooks.read = (a, v) => {
  if ([0x81d8, 0x81db, 0x81df, 0x81e1].includes(pc0) && a !== pc0 && (a < 0x81d8 || a > 0x81e3) && a >= 0x100)
    console.log(`frame ${run.frame + 1} $${hex(pc0)} read $${hex(a)} = ${hex(v, 2)}  Y-table $98=${hex(run.m.ram[0x98], 2)}`);
};
run.to(to);
