/**
 * Where the game's frame lies on the workshop's map of its level (`levels-v2/<dir>/map*.png`,
 * world pixels), against the camera `$87/$88` (x) and `$89/$8A` (y) as the frame before left it:
 * on frames of the run (every `--every`, default 1500; `all` for every level, Karnath's Lair's
 * room the best of its four), the background pixels the PPU drew (sprites left out) are laid on
 * the map at that camera + (dx, dy) for dx -8..8, dy -8..32, by line bands; the best (dx, dy) of
 * each band and how many of its pixels agree.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-fit.ts <level id hex | all> [--every N] [--frames a,b]
 */
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { mapOf, pageOf } from '../maps.ts';

const args = process.argv.slice(2);
const id = args[0] === 'all' ? -1 : parseInt(args[0], 16);
const every = args.includes('--every') ? Number(args[args.indexOf('--every') + 1]) : 1500;
const only = args.includes('--frames') ? args[args.indexOf('--frames') + 1].split(',').map(Number) : null;
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { pixels: Uint32Array; sprites: Uint32Array; background: Uint32Array };
import { TRANSPARENT } from '../../libs/nes/src/ppu.ts';
let f = 0;
const end = run.pads.length - 1;
const bands = [
  [40, 112],
  [112, 176],
  [176, 240],
];
let prevX = 0;
let prevY = 0;
for (f = 0; f <= end; f++) {
  const px = prevX;
  const py = prevY;
  run.to(f);
  prevX = (m.ram[0x87] | (m.ram[0x88] << 8)) << 16 >> 16;
  prevY = (m.ram[0x89] | (m.ram[0x8a] << 8)) << 16 >> 16;
  const lv = m.ram[0x10];
  if (id >= 0 ? lv !== id : !pageOf(lv)) continue;
  if (only ? !only.includes(f) : f % every) continue;
  if (!(m.lineMask[120] & 0x08)) continue;
  const lx = m.lineX[120];
  const ly = m.lineY[120];
  const cx = px;
  const cy = py;
  const maps = lv === 0x08 ? [1, 2, 3, 4].map((r) => ({ r, map: mapOf(lv, r) })) : [{ r: 0, map: mapOf(lv) }];
  const pix = ppu.pixels.slice();
  const spr = ppu.sprites.slice();
  const out: string[] = [];
  for (const [a, b] of bands) {
    let best = { n: -1, dx: 0, dy: 0, of: 0, r: 0 };
    for (const { r, map } of maps)
    for (let dy = -8; dy <= 32; dy++)
      for (let dx = -8; dx <= 8; dx++) {
        let n = 0;
        let of = 0;
        for (let y = a; y < b; y += 2)
          for (let x = 8; x < WIDTH; x += 3) {
            if (spr[y * WIDTH + x] !== TRANSPARENT) continue;
            const c = map.at(cx + x + dx, cy + y + dy);
            if (c < 0) continue;
            of++;
            if ((pix[y * WIDTH + x] & 0xffffff) === c) n++;
          }
        if (n > best.n) best = { n, dx, dy, of, r };
      }
    out.push(`${a}-${b}: ${best.dx},${best.dy}${best.r ? ` room ${best.r}` : ''} ${best.of ? Math.round((100 * best.n) / best.of) : 0}%`);
  }
  console.log(`frame ${f} level ${lv.toString(16)} cam ${cx},${cy} line120 plane ${lx},${ly}  ${out.join('  ')}`);
}
void HEIGHT;
