/**
 * Who writes nametable rows lo..hi (any page) between two movie frames: the writing instruction, the
 * value's origin in the PRG and the CPU address it was loaded from.
 *   node --experimental-strip-types --no-warnings src/experiments/nt-row-writers.ts <from> <to> <row lo> <row hi>
 */
import { runAt } from '../state-cache.ts';
import { Taint, originOffset, isDerived } from '../taint.ts';

const [from, to, lo, hi] = process.argv.slice(2).map(Number);
const run = runAt(from);
const t = new Taint(run.m);
t.filter = (a) => a >= 0x2000 && a < 0x3000 && (((a & 0x3ff) >> 5) >= lo && ((a & 0x3ff) >> 5) <= hi) && (a & 0x3ff) < 0x3c0;
run.to(to);
const by = new Map<string, number>();
for (const w of t.vramWrites) {
  const o = w.origin === 0 ? 'unknown' : `${w.origin < 0 ? 'imm' : 'data'}${isDerived(w.origin) ? '*' : ''} ${originOffset(w.origin).toString(16)}`;
  const k = `pc ${w.pc.toString(16)} (prg ${w.pcOffset.toString(16)}) ${o} from ${w.readFrom.toString(16)}`;
  by.set(k, (by.get(k) ?? 0) + 1);
}
for (const [k, n] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(n, k);
