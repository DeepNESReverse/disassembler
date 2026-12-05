/**
 * Frames of the game for xrom's card art (src/art.ts cuts them): the title screen and a few frames
 * of stage 1 in flight, from the pad script (fceux/own-sky-shark.fm2) on the headless NES.
 *   node --experimental-strip-types --no-warnings src/experiments/art-frames.ts [frames…]
 * Out: runs/art/f-<frame>.png (256 × 240, the PPU's picture).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../../libs/kit/src/run.ts';

const frames = process.argv.slice(2).map(Number);
const want = frames.length ? frames : [18, 200, 700, 1000];
mkdirSync('runs/art', { recursive: true });
const run = new Run();
for (const f of want.sort((a, b) => a - b)) {
  run.to(f);
  writeFileSync(`runs/art/f-${f}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  // The sprite layer alone (0 where no sprite pixel): the plane for the card's hero.
  const sp = (run.m.ppu as unknown as { sprites: Uint32Array }).sprites;
  writeFileSync(`runs/art/s-${f}.png`, encodePng(sp, WIDTH, HEIGHT, 1));
}
console.log(`runs/art: ${want.join(', ')}`);
