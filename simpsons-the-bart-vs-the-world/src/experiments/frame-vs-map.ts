/**
 * A frame of the run beside the decoded map at its camera (`$06D0/$06D1`, `$06CE/$06CF`, the map
 * `$06CD`), with that frame's palette: runs/vs/<frame>.png (left the game, right the map).
 *   node --experimental-strip-types --no-warnings src/experiments/frame-vs-map.ts <frame> …
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { mapData } from '../level.ts';
import { drawMap } from '../render.ts';

mkdirSync('runs/vs', { recursive: true });
const run = new Run();
const cache = new Map<string, ReturnType<typeof drawMap>>();
for (const f of process.argv.slice(2).map(Number).sort((a, b) => a - b)) {
  run.to(f - 1);
  const r = run.m.ram;
  const cx = (r[0x6d1] << 8) | r[0x6d0];
  const cy = (r[0x6cf] << 8) | r[0x6ce];
  const map = r[0x6cd];
  run.to(f);
  const pal = [...run.m.ppu.palette.slice(0, 16)];
  const key = `${map}:${pal.join(',')}`;
  if (!cache.has(key)) cache.set(key, drawMap(map, pal));
  const whole = cache.get(key)!;
  const out = new Uint32Array(WIDTH * 2 * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      out[y * WIDTH * 2 + x] = run.m.ppu.pixels[y * WIDTH + x];
      const wx = cx + x;
      const wy = cy + y;
      out[y * WIDTH * 2 + WIDTH + x] = wx < whole.width && wy < whole.height ? whole.pixels[wy * whole.width + wx] : 0xff000000;
    }
  }
  writeFileSync(`runs/vs/${f}.png`, encodePng(out, WIDTH * 2, HEIGHT, 1));
  console.log(`frame ${f}: map ${map.toString(16)} camera ${cx},${cy} (${mapData(map).width}x${mapData(map).height} screens)`);
}
