/**
 * Total Recall has no staff credits (game-kit/credits, ladder step 4): the TAS is played to its last
 * frame, then the game runs 3 500 more frames with Start tapped; the ending is a scrolling story text
 * ("CONGRATULATIONS, YOU'VE BROUGHT LIFE TO A DYING WORLD.") over the finished Mars, and the game then
 * sits on that screen for good (only the clouds and the waterfall move). The title
 * (Acclaim / Interplay logos, no names) is checked at power-on for 4 000 frames too. The ROM has no
 * plain-text credit word either (sweep.txt). So `credits.json` says `none`.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/end-screen.png (evidence, not a credits page)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const run = new Run();
const N = run.pads.length;
run.to(N);
const AFTER = 3500;
for (let i = 0; i < AFTER; i++) {
  run.m.frame(i % 100 < 5 ? 0x08 : 0, 0);
}
mkdirSync('credits', { recursive: true });
writeFileSync('credits/end-screen.png', encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
const json = {
  game: 'total-recall',
  none: true,
  method:
    `TAS played to its last frame (${N}) and ${AFTER} frames on with Start tapped: only the ending story text, then the same screen to the end (only the clouds and the waterfall move); title screen watched 4 000 frames at power-on: logos only; no credit words in the ROM`,
  pages: [],
  roles: [],
  composer: null,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(json.method);
