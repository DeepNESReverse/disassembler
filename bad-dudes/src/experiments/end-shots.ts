/**
 * Pictures of the run here at the movie's last frame and after it (`runs/end-<frame>.png`), to see
 * where the TAS leaves the game (STATUS §3).
 *   node --experimental-strip-types --no-warnings src/experiments/end-shots.ts [frame …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const run = new Run();
const end = run.pads.length - 1;
const frames = process.argv.slice(2).map(Number);
mkdirSync('runs', { recursive: true });
for (const f of frames.length ? frames : [end - 300, end, end + 300, end + 900]) {
  run.to(f);
  writeFileSync(`runs/end-${f}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  console.log(`runs/end-${f}.png  $02c0 = ${run.m.ram[0x2c0]}`);
}
