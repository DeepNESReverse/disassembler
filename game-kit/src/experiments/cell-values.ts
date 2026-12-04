/**
 * Every value a RAM cell takes over the FCEUX run, by how many frames end with it — does the game
 * ever use a value or a bit a hack would borrow? Which stages/modes does the run go through?
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/cell-values.ts [cell hex …] [--from F] [--to T] [--capture file]
 *
 *   cell …     the cells (hex; default game.json `maps.levelCell`)
 *   --from/--to  only that stretch of the capture
 *   --capture  another capture than fceux/movie_capture.play.txt (or CAPTURE=)
 * From mighty-final-fight (the copy most games have, unchanged).
 */
import { readCapture } from '../capture.ts';
import { capturePath, hexList, levelCell, opt, positional } from './args.ts';

const given = hexList(positional().join(','));
const level = levelCell();
const cells = given.length ? given : level !== undefined ? [level] : [];
if (!cells.length) {
  console.error('no cell: give one (hex) or set game.json maps.levelCell');
  process.exit(1);
}
const from = Number(opt('from') ?? 0);
const to = Number(opt('to') ?? Infinity);
const seen = cells.map(() => new Map<number, number>());
for (const c of readCapture(capturePath())) {
  if (c.frame < from) continue;
  if (c.frame > to) break;
  cells.forEach((a, i) => seen[i].set(c.ram[a], (seen[i].get(c.ram[a]) ?? 0) + 1));
}
cells.forEach((a, i) =>
  console.log(`$${a.toString(16)}: ${[...seen[i]].sort((p, q) => p[0] - q[0]).map(([v, n]) => `$${v.toString(16)}×${n}`).join(' ')}`),
);
