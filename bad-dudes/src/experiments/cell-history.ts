/**
 * The values a few RAM cells take over the capture, each change with its frame.
 *   node --experimental-strip-types --no-warnings src/experiments/cell-history.ts <from> <to> <hex cell> …
 */
import { readCapture } from '../capture.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const cells = process.argv.slice(4).map((h) => parseInt(h, 16));
const seen = new Map<number, string[]>(cells.map((c) => [c, []]));
const last = new Map<number, number>();
for (const c of readCapture()) {
  if (c.frame < from) continue;
  if (c.frame > to) break;
  for (const a of cells) {
    if (last.get(a) === c.ram[a]) continue;
    last.set(a, c.ram[a]);
    seen.get(a)!.push(`${c.frame}:${c.ram[a].toString(16)}`);
  }
}
for (const [a, l] of seen) console.log(`$${a.toString(16).padStart(4, '0')} ×${l.length}: ${l.slice(0, Number(process.env.MOST ?? 80)).join(' ')}`);
