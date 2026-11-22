/**
 * Where the field sits on the decoded map, by a search over every tile offset: on a movie frame, the
 * field's tiles as the screen shows them (each line's scroll and nametable page) against the map's
 * tile grid (level.ts); the best world tile under the screen's top-left beside the camera.
 *   node --experimental-strip-types --no-warnings src/experiments/nt-find.ts <frame> …   MAP=<n> WIDTH=<blocks> to try another map
 */
import { runAt } from '../state-cache.ts';
import { area, mapData } from '../level.ts';
import { camera, levelOf, worldTile, FIELD } from '../check.ts';

for (const f of process.argv.slice(2).map(Number)) {
  const run = runAt(f);
  const cam = camera(run);
  const lv = levelOf(cam.map)!;
  const d = mapData(Number(process.env.MAP ?? lv.map), Number(process.env.WIDTH ?? area(lv.areas[0]).width));
  const p = run.m.ppu as unknown as { vram: Uint8Array };
  // The screen's tiles: rows at lines whose y is a tile's middle.
  const screen: { i: number; j: number; tile: number }[] = [];
  for (let line = Number(process.env.TOPLINE ?? FIELD[0]); line <= FIELD[1]; line++) {
    const y = run.m.lineY[line];
    if ((y & 7) !== 4) continue;
    for (let sx = 4; sx < 256; sx += 8) {
      const x = (run.m.lineX[line] + sx) & 255;
      screen.push({ i: sx, j: line, tile: p.vram[run.m.lineNt[line] + ((y % 240) >> 3) * 32 + (x >> 3)] });
    }
  }
  const tw = d.width * 4;
  const th = d.rows * 4;
  let best = { wx: 0, wy: 0, n: -1 };
  // AROUND=r: search the world within r px of the camera instead of over the stored grid.
  const r = Number(process.env.AROUND ?? 0);
  const [x0, x1, y0, y1] = r ? [cam.x - r, cam.x + r, cam.y - r, cam.y + r] : [-256, tw * 8, -256, th * 8];
  for (let wy = y0 & ~7; wy < y1; wy += 8)
    for (let wx = x0 & ~7; wx < x1; wx += 8) {
      let n = 0;
      for (const s of screen) {
        const t = worldTile(d, d.blocks, (wx + s.i) >> 3, (wy + s.j) >> 3);
        if (t && t.tile === s.tile) n++;
      }
      if (n > best.n) best = { wx, wy, n };
    }
  console.log(`frame ${f}: level ${lv.level} area ${cam.area} cam ${cam.x},${cam.y}: the screen's (0,0) near world ${best.wx},${best.wy} (${best.n} of ${screen.length} tiles)`);
}
