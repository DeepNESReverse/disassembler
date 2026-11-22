/**
 * The frames given RAM cells change on in the FCEUX capture, as one line per change of any of them.
 *   node --experimental-strip-types --no-warnings src/experiments/cells-track.ts 31,53,2b,2c [from] [to]
 */
import { readCapture } from '../capture.ts';

const cells = process.argv[2].split(',').map((h) => parseInt(h, 16));
const from = Number(process.argv[3] ?? 0);
const to = Number(process.argv[4] ?? Infinity);
let last = '';
for (const c of readCapture()) {
  if (c.frame < from || c.frame > to) continue;
  const now = cells.map((a) => c.ram[a].toString(16).padStart(2, '0')).join(' ');
  if (now !== last) console.log(`${c.frame}: ${now}`);
  last = now;
}
