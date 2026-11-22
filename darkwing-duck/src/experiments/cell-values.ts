/**
 * Every value a RAM cell takes over the FCEUX run (fceux/movie_capture.play.txt), by how many frames
 * end with it — does the game ever use a bit a hack would borrow (STATUS §12)?
 *   node --experimental-strip-types --no-warnings src/experiments/cell-values.ts <cell hex> …
 */
import { readCapture } from '../capture.ts';

const cells = process.argv.slice(2).map((h) => parseInt(h, 16));
const seen = cells.map(() => new Map<number, number>());
for (const c of readCapture('fceux/movie_capture.play.txt'))
  cells.forEach((a, i) => seen[i].set(c.ram[a], (seen[i].get(c.ram[a]) ?? 0) + 1));
cells.forEach((a, i) =>
  console.log(`$${a.toString(16)}: ${[...seen[i]].sort((p, q) => p[0] - q[0]).map(([v, n]) => `$${v.toString(16)}×${n}`).join(' ')}`),
);
