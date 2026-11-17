/**
 * Two captures of the TAS set side by side by the game's pad reads, not by frames: the RAM after the
 * n-th frame that read a pad in one against the same in the other (STATUS §2). Lists the first
 * reads they part on, and every 10 000th read's state.
 *   IGNORE=2fd,… node --experimental-strip-types --no-warnings src/experiments/compare-by-reads.ts <a.play.txt> <b.play.txt>
 * Ignored: $00-$0F, the stack page, the NMI's frame count `$02FD` and `IGNORE=`.
 */
import { readCapture } from '../capture.ts';

const [aPath, bPath] = process.argv.slice(2);
const IGNORE = new Set(['2fd', ...(process.env.IGNORE ?? '').split(',').filter(Boolean)].map((h) => parseInt(h, 16)));
const max = Number(process.env.MAX ?? 15);

function* byReads(path: string) {
  for (const c of readCapture(path)) if (!c.lagged) yield c;
}
const a = byReads(aPath);
const b = byReads(bPath);
let n = 0;
let bad = 0;
let firstBad = -1;
for (;;) {
  const x = a.next();
  const y = b.next();
  if (x.done || y.done) break;
  n++;
  const diff: string[] = [];
  for (let k = 0x10; k < 0x800; k++) {
    if ((k >= 0x100 && k < 0x200) || IGNORE.has(k)) continue;
    if (x.value.ram[k] !== y.value.ram[k]) diff.push(`${k.toString(16).padStart(4, '0')}:${x.value.ram[k].toString(16)}/${y.value.ram[k].toString(16)}`);
  }
  if (diff.length) {
    if (firstBad < 0) firstBad = n;
    if (bad++ < max) console.log(`read ${n} (frames ${x.value.frame}/${y.value.frame}): ${diff.length} cells  ${diff.slice(0, 10).join(' ')}`);
  }
  if (n % 10000 === 0) console.log(`read ${n} (frames ${x.value.frame}/${y.value.frame}): ${bad} reads apart so far`);
}
console.log(`${n} reads compared, first apart ${firstBad}, ${bad} apart`);
