/**
 * The decoded field (level.ts) against every frame of the run (STATUS §5): for each visible line,
 * at two points near each tile's corners (x and y ≡ 1 and 6 mod 8), the tile and the palette the
 * PPU drew from — its nametable at the line's plane position (`Machine.lineX/lineY`) — against the
 * field at the same place.
 *
 * Where: the plane is the two nametables stacked (`$2000` over `$2800`, horizontal mirroring),
 * 480 rows tall; an odd page lies in `$2000`, an even one in `$2800`, so a field row (counted from
 * the top, the fort's page 15 first) sits at plane y ≡ field y (mod 480). A line's field y is the
 * first of its class at or below the row the game built last (`$18` of page `$16`). Across, the window is 32 of the 64
 * columns, from `$17` (17 all run long: STATUS §4): nametable column n holds field column
 * `(n + 16 - $17) mod 32 + $17` (`$E71E`: the window's first column goes to nametable column `$17 - 16`).
 *   node --experimental-strip-types --no-warnings src/check.ts [from] [to]
 */
import { Run } from './run.ts';
import { COLS, field, PAGES, ROWS } from './level.ts';

const [from, to] = [Number(process.argv[2] ?? 400), Number(process.argv[3] ?? 9554)];
const { tiles, pals, height } = field();
const run = new Run();
run.to(from - 1);
const m = run.m;
let frames = 0;
let points = 0;
let tileBad = 0;
let palBad = 0;
const badFrames = new Map<number, number>();
const palCols = new Map<number, number>();
while (run.frame < to) {
  run.to(run.frame + 1);
  const s = m.ppu.snapshot();
  if (!(s.mask & 0x08)) continue; // background off
  frames++;
  const page = m.ram[0x16];
  const left = m.ram[0x17];
  // The row the game built last (`$18` of page `$16`) lies just above the screen's top: the field y
  // of each line is the first of its class mod 480 at or below it.
  const built = (PAGES - 1 - page) * ROWS * 8 + (m.ram[0x18] & 0x1f) * 8;
  let bad = 0;
  for (let line = 0; line < 240; line++) {
    const py = m.lineY[line];
    if ((py & 7) !== 1 && (py & 7) !== 6) continue;
    const fy = built + ((((py - built) % 480) + 480) % 480);
    if (fy < 0 || fy >= height * 8) continue;
    const nt = py >= 240 ? 0x800 : 0; // the snapshot's logical $2800
    const ntRow = (py % 240) >> 3;
    for (let sx = 0; sx < 256; sx++) {
      const px = (m.lineX[line] + sx) & 0x1ff;
      if ((px & 7) !== 1 && (px & 7) !== 6) continue;
      if (sx < 8 && !(s.mask & 0x02)) continue; // the left 8 pixels hidden
      const n = (px >> 3) & 31;
      const col = ((n + 16 - left) & 31) + left;
      const tile = s.nametables[nt + ntRow * 32 + n];
      const attr = s.nametables[nt + 0x3c0 + (ntRow >> 2) * 8 + (n >> 2)];
      const pal = (attr >> ((((ntRow >> 1) & 1) << 2) | (((n >> 1) & 1) << 1))) & 3;
      const i = (fy >> 3) * COLS + col;
      points++;
      if (tile !== tiles[i]) tileBad++, bad++;
      else if (pal !== pals[i]) palBad++, palCols.set(col, (palCols.get(col) ?? 0) + 1);
    }
  }
  if (bad) badFrames.set(run.frame, bad);
}
console.log(`frames ${from}-${to}: ${frames} with the background on, ${points} points`);
console.log(`tiles differ at ${tileBad} points on ${badFrames.size} frames`, [...badFrames].slice(0, 12));
console.log(`palettes differ at ${palBad} points, by field column:`, [...palCols].sort((a, b) => a[0] - b[0]));
