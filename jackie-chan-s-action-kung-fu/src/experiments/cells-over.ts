/**
 * Given RAM cells over a stretch of the FCEUX capture, every `step` frames (hex values): to see which
 * cells move with the camera or the hero.
 *   node --experimental-strip-types --no-warnings src/experiments/cells-over.ts <from> <to> <step> <cell hex> …
 */
import { readCapture } from '../capture.ts';

const [from, to, step] = process.argv.slice(2, 5).map(Number);
const cells = process.argv.slice(5).map((h) => parseInt(h, 16));
console.log('frame  ' + cells.map((c) => c.toString(16).padStart(4, '0')).join(' '));
for (const c of readCapture()) {
  if (c.frame < from || (c.frame - from) % step) continue;
  if (c.frame > to) break;
  console.log(String(c.frame).padStart(5) + '  ' + cells.map((a) => c.ram[a].toString(16).padStart(4, ' ')).join(' '));
}
