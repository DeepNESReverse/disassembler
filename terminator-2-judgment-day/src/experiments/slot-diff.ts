/**
 * Two slots of the same kind side by side (STATUS §22): after a frame, every slot array cell
 * ($03E7-$05FF by $20, and the zero page's $07-$26) where slots A and B differ — what tells two
 * objects of one handler apart (Sarah and John, `$2A`, on frame 42 807: `$05A7` 3 and 2).
 *   node --experimental-strip-types --no-warnings src/experiments/slot-diff.ts <frame> <slot A hex> <slot B hex>
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2] ?? 42807);
const [a, b] = process.argv.slice(3, 5).map((h) => parseInt(h ?? '', 16));
const A = Number.isNaN(a) ? 0x1c : a, B = Number.isNaN(b) ? 0x1e : b;
const run = new Run();
run.to(f);
const r = run.m.ram;
for (const base of [0x07, ...Array.from({ length: 16 }, (_, i) => 0x3e7 + 0x20 * i)]) {
  for (const o of [0, 1]) {
    const x = r[base + o + A], y = r[base + o + B];
    if (x !== y) console.log(`$${(base + o).toString(16).padStart(4, '0')},X: ${A.toString(16)} = ${x.toString(16)}, ${B.toString(16)} = ${y.toString(16)}`);
  }
}
