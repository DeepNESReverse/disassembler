/**
 * The run past the movie's last frame with no pads (the ending plays by itself): a still every
 * `step` frames to runs/stills/end-<frame>.png, and the frames where the area cell $0422 or the
 * game-mode cells change.
 *   node --experimental-strip-types --no-warnings src/experiments/after-end.ts [frames past, 6000] [step, 300]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const past = Number(process.argv[2] ?? 6000);
const step = Number(process.argv[3] ?? 300);
mkdirSync('runs/stills', { recursive: true });
const run = new Run();
const end = run.pads.length;
for (let f = end - 600; f <= end + past; f++) {
  run.to(f);
  if ((f - end) % step === 0 || f === end) {
    writeFileSync(`runs/stills/end-${String(f).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
}
console.log(`movie rows ${end}`);
