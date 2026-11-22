/**
 * Which grid cells the camera scrolls between in the run (the FCEUX capture): a frame with the x
 * scroll `$FC` ≠ 0 shows cells `$22` and `$22 + 1`, one with the y scroll `$FA` ≠ 0 cells `$22` and
 * `$22 + cols`. Each pair is printed with both cells' flag bytes, to read the flags' scroll bits.
 *   node --experimental-strip-types --no-warnings src/experiments/scroll-pairs.ts
 */
import { readCapture } from '../capture.ts';
import { zone, ZONES, ZONE_NAMES } from '../level.ts';

const pairs = new Map<string, number>();
for (const c of readCapture()) {
  const z = c.ram[0x31];
  if (z >= ZONES) continue;
  const zn = zone(z);
  const a = c.ram[0x22];
  if (a >= zn.grid.length) continue;
  const h = (i: number) => `${i}(${zn.grid[i]?.toString(16)}/${zn.flags[i]?.toString(16)})`;
  if (c.ram[0xfc]) pairs.set(`${ZONE_NAMES[z]} x ${h(a)} | ${h(a + 1)}`, (pairs.get(`${ZONE_NAMES[z]} x ${h(a)} | ${h(a + 1)}`) ?? 0) + 1);
  if (c.ram[0xfa]) pairs.set(`${ZONE_NAMES[z]} y ${h(a)} / ${h(a + zn.cols)}`, (pairs.get(`${ZONE_NAMES[z]} y ${h(a)} / ${h(a + zn.cols)}`) ?? 0) + 1);
}
for (const [k, n] of pairs) console.log(k, n);
