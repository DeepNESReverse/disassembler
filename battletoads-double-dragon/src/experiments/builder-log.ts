/**
 * Every call of the block builder `$DE9D` (STATUS §4) between two frames of the run: its cells
 * `$9C`/`$9D`, the layout pointer `$74`, the attribute pointer `$76`, the block-tiles base `$9A`,
 * the scene `$0042`, and the PRG offsets the pointers fall on. Only lines whose pointers change,
 * unless ALL=1.
 *   node --experimental-strip-types --no-warnings src/experiments/builder-log.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const run = new Run();
run.to(from - 1);
const m = run.m;
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
const h = (v: number, n = 4) => v.toString(16).padStart(n, '0');
let lastKey = '';
m.hooks.exec = (pc) => {
  if (pc !== 0xde9d) return;
  const lay = w(0x74);
  const key = `${h(lay)} ${h(w(0x76))} ${h(w(0x9a))}`;
  const line =
    `f ${run.frame + 1} scene ${m.ram[0x42]} 9C=${m.ram[0x9c]} 9D=${h(m.ram[0x9d], 2)}` +
    ` lay ${h(lay)}=prg ${h(m.prgOffset(lay), 5)} attr ${h(w(0x76))}=prg ${h(m.prgOffset(w(0x76)), 5)}` +
    ` tiles ${h(w(0x9a))}=prg ${h(m.prgOffset(w(0x9a)), 5)} 97=${m.ram[0x97]} 98=${m.ram[0x98]}`;
  if (process.env.ALL || key !== lastKey) console.log(line);
  lastKey = key;
};
run.to(to);
