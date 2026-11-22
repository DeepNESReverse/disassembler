/**
 * Each screen tile column of the field against every map tile column (and a few vertical offsets):
 * the map column that matches it best, to see how the field's columns lie on the map.
 *   node --experimental-strip-types --no-warnings src/experiments/column-find.ts <frame>   WIDTH=<blocks>
 */
import { runAt } from '../state-cache.ts';
import { area, mapData } from '../level.ts';
import { camera, levelOf, worldTile, FIELD } from '../check.ts';

const f = Number(process.argv[2]);
const run = runAt(f);
const cam = camera(run);
const lv = levelOf(cam.map)!;
const d = mapData(lv.map, Number(process.env.WIDTH ?? area(lv.areas[0]).width));
const p = run.m.ppu as unknown as { vram: Uint8Array };
const lines = [];
for (let line = FIELD[0]; line <= FIELD[1]; line++) if ((run.m.lineY[line] & 7) === 4) lines.push(line);
const out: string[] = [];
for (let c = 0; c < 32; c++) {
  const col = lines.map((line) => {
    const x = (run.m.lineX[line] + c * 8 + 4) & 255;
    return p.vram[run.m.lineNt[line] + ((run.m.lineY[line] % 240) >> 3) * 32 + (x >> 3)];
  });
  let best = { tx: -1, ty: 0, n: -1 };
  for (let tx = 0; tx < d.width * 4; tx++)
    for (let ty = -8; ty < d.rows * 4; ty++) {
      let n = 0;
      col.forEach((t, k) => {
        if (worldTile(d, d.blocks, tx, ty + k)?.tile === t) n++;
      });
      if (n > best.n) best = { tx, ty, n };
    }
  out.push(`${best.tx}/${best.ty}:${best.n}`);
}
console.log(`frame ${f} cam ${cam.x},${cam.y} (${lines.length} rows): ${out.join(' ')}`);
