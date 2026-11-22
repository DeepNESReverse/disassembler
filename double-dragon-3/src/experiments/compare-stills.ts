/**
 * The game's frame beside the decoded map's crop at the camera it was drawn with (check.ts' camera),
 * for frames of the run → runs/compare/<frame>.png (left the game, right the map).
 *   node --experimental-strip-types --no-warnings src/experiments/compare-stills.ts <frame> …
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Run } from '../run.ts';
import { areaMap } from '../level.ts';
import { drawArea } from '../render.ts';

const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
mkdirSync('runs/compare', { recursive: true });
const run = new Run();
const nearest = (v: number, ref: number, mod: number) => ref + ((((v - ref) % mod) + mod + mod / 2) % mod) - mod / 2;
for (const f of frames) {
  run.to(f);
  const ram = run.m.ram;
  const m = areaMap(ram[0x422]);
  const map = drawArea(m, run.m.ppu.palette.slice());
  const xs = new Map<number, number>();
  for (let l = 0; l < 190; l++) xs.set(run.m.lineX[l] & 255, (xs.get(run.m.lineX[l] & 255) ?? 0) + 1);
  const fieldX = [...xs].sort((a, b) => b[1] - a[1])[0][0];
  let l0 = 0;
  while (l0 < 190 && (run.m.lineX[l0] & 255) !== fieldX) l0++;
  const cx = nearest(fieldX, ram[0xd0] | (ram[0xd1] << 8), 256);
  const cy = nearest((240 + l0 - run.m.lineY[l0] + 480) % 480, ram[0xd2] | (ram[0xd3] << 8), 480);
  const out = new Uint32Array(520 * 240).fill(0xffffffff);
  for (let y = 0; y < 240; y++) {
    for (let x = 0; x < 256; x++) {
      out[y * 520 + x] = run.m.ppu.pixels[y * 256 + x];
      const mx = cx + x;
      const my = m.rows * 240 - 240 - cy + y;
      if (mx >= 0 && mx < map.width && my >= 0 && my < map.height) out[y * 520 + 264 + x] = map.pixels[my * map.width + mx];
    }
  }
  writeFileSync(`runs/compare/${String(f).padStart(5, '0')}.png`, encodePng(out, 520, 240, 1));
  console.log(`frame ${f}: area ${ram[0x422]} camera ${cx},${cy}`);
}
