/**
 * Stills of the movie played on this NES: every `step` frames, a PNG — to see by eye where the run
 * is (the title, the game, which world) before the sync is proved.
 *   node --experimental-strip-types --no-warnings src/experiments/movie-stills.ts <out dir> [step] [movie.fm2]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { fm2Pads } from '../run.ts';

const [dir, stepText = '300', movie] = process.argv.slice(2);
const step = Number(stepText);
mkdirSync(dir, { recursive: true });
const pads = fm2Pads(movie);
const m = new Machine(romFile());
for (let f = 0; f < pads.length; f++) {
  m.frame(pads[f]);
  if (f % step === 0) writeFileSync(join(dir, `f${String(f).padStart(5, '0')}.png`), encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}
console.log(`${pads.length} frames`);
