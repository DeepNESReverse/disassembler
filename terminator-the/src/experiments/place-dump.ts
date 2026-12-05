/**
 * What src/place.ts says for each movie frame in [from, to] (the kit's fieldMatch, as take-pack.ts
 * gives it): the page level, shown, the camera on the map, the match, the hero.
 *   node --experimental-strip-types --no-warnings src/experiments/place-dump.ts <from> <to> [step]
 */
import { Run } from '../../libs/kit/src/run.ts';
import { createPlace } from '../place.ts';
import { cameraOf, FIELD_TOP } from '../camera.ts';
import { levelMap, placeOf } from '../maps.ts';

const from = Number(process.argv[2]);
const to = Number(process.argv[3]);
const step = Number(process.argv[4] ?? 1);
const run = new Run();
run.to(from);
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
let last = 0;
function fieldMatch(zn: { w: number; h: number; tiles: ArrayLike<number> }, x: number, y: number): number {
  let ok = 0;
  let all = 0;
  for (let sy = FIELD_TOP + 4; sy < 240; sy += 16)
    for (let sx = 4; sx < 256; sx += 16) {
      const tx = (x + sx) >> 3, ty = (y + sy - FIELD_TOP) >> 3;
      if (tx < 0 || ty < 0 || tx >= zn.w || ty >= zn.h) continue;
      const px = (m.lineX[sy] + sx) & 511;
      const py = m.lineY[sy] % 480;
      const nt = (px >> 8) | (py >= 240 ? 2 : 0);
      all++;
      if (ppu.vram[ppu.bank(nt) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)] === zn.tiles[ty * zn.w + tx]) ok++;
    }
  return (last = all ? ok / all : 0);
}
const place = createPlace({ run, m, ppu: ppu as never, fieldTop: FIELD_TOP, fieldMatch });
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  last = -1;
  const p = place(f);
  if ((f - from) % step) continue;
  const rec = m.ram[0x537];
  const pl = placeOf(rec);
  const cam = pl ? cameraOf(m as never, rec) : { x: 0, y: 0 };
  void levelMap;
  console.log(`${f} rec ${rec} n ${p.n} shown ${p.shown} at ${p.x},${p.y} cam ${cam.x},${cam.y} match ${(last * 100).toFixed(0)} hero ${p.hero ?? '-'}`);
}
