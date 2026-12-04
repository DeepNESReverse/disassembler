/**
 * Which RAM cells change seldom in the FCEUX capture (a mission, area or lives cell is among them):
 * every cell's changes over the movie as FCEUX played it, counted, and its values listed — rare-cells.ts
 * over FCEUX's RAM instead of this NES's.
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/capture-rare-cells.ts [max changes, 40] [min, 3] [--from F] [--to T] [--capture file]
 *
 *   max, min   the cells changing between min and max times are listed (40, 3)
 *   --from/--to  only that stretch of the capture (the whole of it)
 *   --capture  another capture than fceux/movie_capture.play.txt (or CAPTURE=)
 * The stack page `$0100-$01FF` is left out. From double-dragon-3 (river-city-ransom has the same).
 */
import { readCapture } from '../capture.ts';
import { capturePath, hex, opt, positional } from './args.ts';

const [maxS, minS] = positional();
const max = Number(maxS ?? 40);
const min = Number(minS ?? 3);
const from = Number(opt('from') ?? 0);
const to = Number(opt('to') ?? Infinity);
let prev: Uint8Array | null = null;
const changes: { f: number; v: number }[][] = Array.from({ length: 0x800 }, () => []);
let last = 0;
for (const c of readCapture(capturePath())) {
  if (c.frame < from) continue;
  if (c.frame > to) break;
  last = c.frame;
  if (prev) {
    for (let a = 0; a < 0x800; a++) {
      if (c.ram[a] !== prev[a] && changes[a].length <= max) changes[a].push({ f: c.frame, v: c.ram[a] });
    }
  }
  prev = c.ram.slice();
}
for (let a = 0; a < 0x800; a++) {
  const c = changes[a];
  if (c.length >= min && c.length <= max && !(a >= 0x100 && a < 0x200))
    console.log(`$${hex(a, 4)} ${String(c.length).padStart(2)}: ${c.map((x) => `${x.f}=${hex(x.v)}`).join(' ')}`);
}
console.log(`capture to ${last}`);
