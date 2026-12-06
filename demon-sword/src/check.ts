/**
 * The camera against the maps: on every frame of the run (or --from/--to/--every), each 8×8 tile the
 * PPU drew in the field (two points near its corners, on the lines that drew them) against the
 * decoded map (src/level.ts `tileMap`) at the camera (src/camera.ts: the map `$57`, the RAM camera
 * moved back to the scroll the field was drawn with).
 *   node --experimental-strip-types --no-warnings src/check.ts [--from 170] [--to 22070] [--every 1] [--rows 25]
 * Prints the frames with mismatches (their count, the first few cells) and the totals.
 */
import { Run } from '../libs/kit/src/run.ts';
import { tileMap, MAPS } from './level.ts';
import { camera } from './camera.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const from = opt('--from', 170);
const run = new Run();
const to = opt('--to', run.pads.length - 1);
const every = opt('--every', 1);
const ROWS = opt('--rows', 25); // the field's tile rows above the status bar

const maps = Array.from({ length: MAPS }, (_, n) => tileMap(n));
let frames = 0;
let bad = 0;
let checked = 0;
let wrong = 0;
for (let f = from; f <= to; f += every) {
  run.to(f);
  const m = run.m;
  const r = m.ram;
  const n = r[0x57];
  if (n >= MAPS) continue;
  const map = maps[n];
  const { x: cx, y: cy } = camera(m);
  const nts = m.ppu.snapshot().nametables; // the four logical nametables, $400 each
  let miss = 0;
  const cells: string[] = [];
  for (let sy = 2; sy < ROWS * 8; sy += 4) {
    for (let sx = 10; sx < 256; sx += 4) { // the left 8 pixels are hidden ($2001 = $18 at $DE5E)
      const tx = (cx + sx) >> 3;
      const ty = (cy + sy) >> 3;
      if (tx >= map.w || ty >= map.h) continue;
      const px = (m.lineX[sy] + sx) & 511;
      const py = m.lineY[sy] % 480;
      const nt = (px >> 8) | (py >= 240 ? 2 : 0);
      const got = nts[nt * 0x400 + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)];
      checked++;
      if (got !== map.tiles[ty * map.w + tx]) {
        miss++;
        if (cells.length < 4) cells.push(`s${sx},${sy} ${tx},${ty}:${got.toString(16)}/${map.tiles[ty * map.w + tx].toString(16)}`);
      }
    }
  }
  frames++;
  wrong += miss;
  if (miss) {
    bad++;
    if (bad <= 40) console.log(`frame ${f} map ${n} cam ${cx},${cy}: ${miss} points ${cells.join(' ')}`);
  }
}
console.log(`frames ${frames}, with mismatches ${bad}; points ${checked}, wrong ${wrong}`);
