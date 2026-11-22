/**
 * Pictures of the run (run.ts) at the frames given only, to `runs/stills/` (stops at the last one).
 *   node --experimental-strip-types --no-warnings src/experiments/stills-at.ts <frame …>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { runNear } from '../state-cache.ts';

const dir = process.env.DIR ?? 'runs/stills';
mkdirSync(dir, { recursive: true });
const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
let run = runNear(frames[0]);
for (const f of frames) {
  if (f - run.frame > 2500) run = runNear(f);
  run.to(f);
  writeFileSync(`${dir}/f-${String(f).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
}
console.log(`${frames.length} stills in ${dir}`);
