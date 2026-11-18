/**
 * Pictures of the run at the frames given (and no further), to runs/stills/f-<frame>.png.
 *   node --experimental-strip-types --no-warnings src/experiments/frames.ts <frame …>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
mkdirSync('runs/stills', { recursive: true });
const run = new Run();
for (const f of frames) {
  run.to(f);
  writeFileSync(`runs/stills/f-${String(f).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
}
console.log(`${frames.length} pictures`);
