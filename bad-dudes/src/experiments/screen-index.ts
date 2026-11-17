/**
 * Every change of the screen index $05 the column builder takes, with the screen list ($2B), the
 * layout it gives ($15) and the scroll cells, from frame to frame (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/screen-index.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
run.to(from);
let last = '';
m.hooks.exec = (pc) => {
  if (pc !== 0xad78 || m.prgOffset(pc) !== 0x0ed78) return;
  const k = `$05=${m.ram[5]} list $${h(w(0x2b))}`;
  if (k !== last) console.log(`frame ${run.frame}: ${k}  -> $${h(w(w(0x2b) + 2 * m.ram[5]))}  $69=${h(m.ram[0x69], 2)} $0B=${m.ram[0x0b]} lvl ${m.ram[0x2c0]}`);
  last = k;
};
run.to(to);
