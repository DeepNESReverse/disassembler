/**
 * Every area header (`level.ts`): CHR banks, MMC1 control, flags, block set, start, grid (screen
 * numbers by row; `..` none), the block list's length.
 *   node --experimental-strip-types --no-warnings src/experiments/areas.ts
 */
import { AREA_HEADERS, area, blockList, extent } from '../level.ts';

const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
for (const hd of AREA_HEADERS) {
  const a = area(hd);
  const e = extent(a);
  const rows: string[] = [];
  for (let r = e.r0; r <= e.r1; r++) {
    rows.push(
      a.cells
        .slice(r * 8 + e.c0, r * 8 + e.c1 + 1)
        .map((s) => (s < 0 ? '..' : h(s)))
        .join(' '),
    );
  }
  console.log(
    `$${h(hd, 4)} chr ${h(a.bgChr)}/${h(a.sprChr)} ctl ${h(a.control)} flags ${h(a.flags)} set $${h(a.set, 4)} start ${a.startCol},${a.startRow} grid $${h(a.grid, 4)} cols ${e.c0}-${e.c1} rows ${e.r0}-${e.r1} blocks ${blockList(a).length} | ${rows.join(' / ')}`,
  );
}
