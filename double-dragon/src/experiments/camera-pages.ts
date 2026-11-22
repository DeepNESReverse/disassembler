/**
 * The map pages the run's camera shows, per area → out/levels/pages.json (pages.ts): on every frame of
 * the FCEUX capture in play, the camera x `$DB:$DC` and y `$DD:$DE` (counting up, STATUS §4) and the
 * field above the status bar (world y from y + 40 to y + 239) give the pages any of it lies on. Frames
 * before the area's background CHR bank is in (`$010A`) are skipped: the camera is still the last area's.
 * Also prints each area's camera range.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-pages.ts
 */
import { writeFileSync } from 'node:fs';
import { readCapture } from '../capture.ts';
import { areaOf, areaChr } from '../level.ts';

const pages: Record<number, Set<number>> = {};
const range: Record<number, number[]> = {};
for (const c of readCapture()) {
  const r = c.ram;
  if (r[0x3d] > 3) continue;
  const k = areaOf(r[0x3d], r[0x3e]);
  // Until the area's own background bank is in (`$010A`), the camera still holds the last area's.
  if (k < 0 || r[0x10a] !== areaChr(k)) continue;
  const x = r[0xdb] | (r[0xdc] << 8);
  const y = r[0xdd] | (r[0xde] << 8);
  if (x > 0x800 || y > 0x300) continue;
  const rg = (range[k] ??= [Infinity, -Infinity, Infinity, -Infinity]);
  rg[0] = Math.min(rg[0], x);
  rg[1] = Math.max(rg[1], x);
  rg[2] = Math.min(rg[2], y);
  rg[3] = Math.max(rg[3], y);
  const set = (pages[k] ??= new Set());
  for (const px of [x, x + 255]) for (const py of [y + 40, y + 239]) set.add(Math.floor(py / 240) * 8 + (px >> 8));
}
const out: Record<number, number[]> = {};
for (const k of Object.keys(pages).map(Number).sort((a, b) => a - b)) {
  out[k] = [...pages[k]].sort((a, b) => a - b);
  console.log(`area ${k}: camera x ${range[k][0]}-${range[k][1]}, y ${range[k][2]}-${range[k][3]}; pages ${out[k].join(' ')}`);
}
writeFileSync('out/levels/pages.json', JSON.stringify(out) + '\n');
