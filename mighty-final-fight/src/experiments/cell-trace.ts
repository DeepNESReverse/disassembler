/**
 * Some RAM cells over a stretch of the FCEUX capture, one line per frame where any of them changed.
 *   node --experimental-strip-types --no-warnings src/experiments/cell-trace.ts <from> <to> <hex cell> …
 */
import { readCapture } from '../capture.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const cells = process.argv.slice(4).map((h) => parseInt(h, 16));
const hex = (v: number) => v.toString(16).padStart(2, '0');
let last = '';
for (const c of readCapture()) {
  if (c.frame < from) continue;
  if (c.frame > to) break;
  const now = cells.map((a) => hex(c.ram[a])).join(' ');
  if (now !== last) console.log(`${c.frame}: ${now}`);
  last = now;
}
