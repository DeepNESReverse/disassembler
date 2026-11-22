/**
 * Which instructions read the cartridge between two movie frames, grouped by the instruction (its
 * PRG offset), the 16 KB bank the read landed in and the read's address range: the level loader's
 * tables are found this way (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/rom-readers.ts <from> <to> [lo hex] [hi hex]
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const lo = parseInt(process.argv[4] ?? '8000', 16);
const hi = parseInt(process.argv[5] ?? 'bfff', 16);
const run = new Run();
run.to(from);
const n = run.m.nes as unknown as { read(a: number): number };
const read = n.read.bind(n);
const seen = new Map<string, { n: number; min: number; max: number }>();
let pc = -1;
let len = 0;
let fetched = 0;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  pc = p;
  fetched = 0;
  len = [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3][0];
  exec?.(p);
};
n.read = (a: number) => {
  const v = read(a);
  // The opcode and operand fetches of the instruction itself are not data.
  if (a >= pc && a < pc + 3 && fetched < 3) {
    fetched++;
    return v;
  }
  if (a >= lo && a <= hi && pc >= 0) {
    const k = `pc ${run.m.prgOffset(pc).toString(16)} ($${pc.toString(16)}) reads bank ${run.m.prgOffset(a) >> 14}`;
    const s = seen.get(k) ?? { n: 0, min: 0xffff, max: 0 };
    s.n++;
    s.min = Math.min(s.min, a);
    s.max = Math.max(s.max, a);
    seen.set(k, s);
  }
  return v;
};
void len;
run.to(to);
for (const [k, s] of [...seen].sort((a, b) => b[1].n - a[1].n))
  console.log(`${k}: ${s.n} reads $${s.min.toString(16)}-$${s.max.toString(16)}`);
