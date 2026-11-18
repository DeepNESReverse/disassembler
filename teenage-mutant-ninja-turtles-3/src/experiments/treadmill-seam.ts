/**
 * The laid-out treadmill against the run around its ends: per frame of movie frames <from>..<to>,
 * the field laid where the page lays it on out/levels/08-unrolled.png (take-pack's place, moved by
 * treadmill.json's `t`, then `d`), and how many sampled tiles of the walls' band (tile rows 2-11
 * but the doors' 5-6) and of the floor agree with the laid-out map there.
 *   node --experimental-strip-types --no-warnings src/experiments/treadmill-seam.ts <from> <to> [step 10]
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { area, cameraOf, tileAt } from '../level.ts';

const [from, to, step = 10] = process.argv.slice(2).map(Number);
const T = JSON.parse(readFileSync('out/levels/treadmill.json', 'utf8'));
const a = area(8);
/** The world column the laid-out map shows at its x (src/treadmill.ts). */
const worldX = (U: number) => (U < T.x0 ? U : U < T.x0 + T.d + 256 ? T.x0 + ((U - T.x0) & 255) : U - T.d);
const wrap = (d: number, m: number) => ((((d % m) + m + m / 2) % m) - m / 2);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 239) for (let n = 0; n < 4; n++) nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
};
run.to(from - 1);
for (let f = from; f <= to; f += step) {
  run.to(f - 1);
  const prev = m.ram.slice();
  run.to(f);
  const c = cameraOf(a, prev);
  let x = c.x + wrap(m.lineX[100] - c.x, 256);
  if (f >= T.from) x += f <= T.to ? T.t[f - T.from] : T.d;
  let walls = 0;
  let wallsAll = 0;
  let floor = 0;
  let floorAll = 0;
  for (let sy = 20; sy < 188; sy += 8) {
    const row = sy >> 3;
    if (row === 5 || row === 6) continue;
    for (let sx = 4; sx < 252; sx += 8) {
      const px = (m.lineX[sy] + sx) & 511;
      const shown = nt[(px >> 8) * 0x400 + row * 32 + ((px & 255) >> 3)];
      const want = tileAt(a, worldX(x + sx) >> 3, row);
      const ok = want && want.tile === shown ? 1 : 0;
      if (row < 12) (walls += ok), wallsAll++;
      else (floor += ok), floorAll++;
    }
  }
  console.log(`frame ${f}: laid at x ${x} (camera ${c.x}, line 40 x ${m.lineX[40]}, line 150 x ${m.lineX[150]}): walls ${walls}/${wallsAll}, floor ${floor}/${floorAll}`);
}
