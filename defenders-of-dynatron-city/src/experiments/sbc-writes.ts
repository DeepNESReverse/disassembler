/**
 * Which instructions store a value just subtracted (an SBC among the 3 instructions before the store, or a DEC)
 * into RAM $0300-$07FF between two movie frames: where hit points and counters go down. By PC, the
 * cells and how many times, with the first value pairs (before → after).
 *   node --experimental-strip-types --no-warnings src/experiments/sbc-writes.ts <from> <to>
 */
import { Run } from '../../libs/kit/src/run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
const m = run.m;
const SBC = new Set([0xe9, 0xe5, 0xed, 0xfd, 0xf9, 0xf5, 0xe1, 0xf1]);
const ops: number[] = [];
let pc = 0;
let fetching = false;
m.hooks.exec = (p) => { pc = p; fetching = true; };
m.hooks.read = (a, v) => { if (fetching && a === pc) { ops.push(v); if (ops.length > 4) ops.shift(); } fetching = false; };
const seen = new Map<string, { n: number; cells: Set<number>; eg: string[] }>();
m.hooks.write = (a, v) => {
  if (a < 0x300 || a >= 0x800) return;
  const dec = [0xde, 0xd6, 0xce, 0xc6].includes(ops[ops.length - 1]);
  if (!dec && !ops.slice(0, -1).some((op) => SBC.has(op))) return;
  const k = `$${pc.toString(16)} bank ${m.bankAt(pc)}`;
  const s = seen.get(k) ?? { n: 0, cells: new Set(), eg: [] };
  s.n++;
  s.cells.add(a);
  if (s.eg.length < 6) s.eg.push(`f${run.frame + 1} $${a.toString(16)} ${m.ram[a].toString(16)}→${v.toString(16)}`);
  seen.set(k, s);
};
run.to(to);
for (const [k, s] of [...seen].sort((p, q) => p[1].n - q[1].n)) console.log(`${k}: ${s.n} writes to ${[...s.cells].map((c) => c.toString(16)).join(',')}  ${s.eg.join('; ')}`);
