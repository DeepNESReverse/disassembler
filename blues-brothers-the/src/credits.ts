/**
 * The Blues Brothers has no staff credits (game-kit/credits, ladder step 4): the TAS (J.Y., 1390M, 13 208 frames)
 * ends as chapter 5 (the ending, `$37` = 5/6, STATUS §2) hands over to the band screen: "THE BLUES BROTHERS /
 * WELCOME TO THE BAND / YOU CAN REALLY PLAY THE BLUES. / BAND: BOB, CHRIS, ERIC, FLYNN, HUBERT, VINCENT." — the band
 * of the film, characters, not staff. The game stays on that screen: 6 000 frames after the movie, with A and Start
 * tapped from frame 300, change nothing. No credit word is in the ROM (sweep.txt).
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/end-screen.png (the band screen, read by eye; evidence, not a credits page)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../libs/kit/src/run.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';

const run = new Run();
const N = run.pads.length;
run.to(N);
mkdirSync('credits', { recursive: true });
const AFTER = 6000;
for (let i = 0; i < AFTER; i++) {
  const k = i % 90;
  run.m.frame(i < 300 ? 0 : k < 3 ? 0x01 : k >= 45 && k < 48 ? 0x08 : 0, 0);
}
writeFileSync('credits/end-screen.png', encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
const json = {
  game: 'blues-brothers-the',
  none: true,
  method: `TAS 1390M played to its last frame (${N}), then ${AFTER} frames on (A and Start tapped from frame 300): the band screen only (the film's band, characters, not staff) and it stays; no staff roll; no credit word in the ROM`,
  read: 'by eye',
  endScreen: ['THE BLUES BROTHERS', 'WELCOME TO THE BAND', 'YOU CAN REALLY PLAY THE BLUES.', 'BAND: BOB, CHRIS, ERIC, FLYNN, HUBERT, VINCENT.'],
  pages: [],
  roles: [],
  composer: null,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(json.method);
