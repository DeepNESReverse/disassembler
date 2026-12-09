/**
 * The Simpsons: Bart vs. the World shows no staff credits (game-kit/credits, ladder step 4): the TAS (ktwo's
 * best-ending run, 36 286 frames) stops in front of the last stage's camera crane. Left alone, the game then
 * plays its own ending: Krusty's collectible count, the Krusty Jolly Roger flag, "BRING 'EM OUT, SIDESHOW MEL!",
 * "THE GENEROUS SPONSORS OF OUR TREASURE HUNT - MR. MONTGOMERY BURNS AND HIS BOOTLICKING YES-MAN, SMITHERS...
 * HAVE STOPPED BY TO PERSONALLY CONGRATULATE BART!", and a last picture (Burns and Smithers behind Krusty's curtain,
 * Bart in the corner) that loops for good: nothing changes over the 12 000 frames watched after it, with A and Start
 * tapped from frame 5 300 on. No names, no STAFF. The text of the game is compressed (no word found by romtext.py),
 * so a roll hidden behind a button we do not know cannot be excluded — but nothing in the run points to one.
 *   node --experimental-strip-types --no-warnings src/credits.ts      (about 2.5 minutes)
 * → credits/credits.json and credits/end-screen.png (the looping last picture; evidence, not a credits page)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const run = new Run();
const N = run.pads.length;
run.to(N);
const AFTER = 12000;
for (let i = 0; i < AFTER; i++) {
  const k = i % 90;
  const pad = i < 5300 ? 0 : k < 3 ? 0x01 : k >= 45 && k < 48 ? 0x08 : 0;
  run.m.frame(pad, 0);
}
mkdirSync('credits', { recursive: true });
writeFileSync('credits/end-screen.png', encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
const json = {
  game: 'simpsons-the-bart-vs-the-world',
  none: true,
  method: `TAS 6760M played to its last frame (${N}), then ${AFTER} frames on (A and Start tapped from frame 5300): the game's own ending (Krusty's count, the sponsors Burns and Smithers congratulate Bart) and a last looping picture; no staff roll; no credit word in the ROM (text compressed)`,
  pages: [],
  roles: [],
  composer: null,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(json.method);
