/**
 * Front Line has no staff credits and no ending (game-kit/credits, ladder steps 1, 4): the title shows "TAITO / FRONT LINE /
 * 1 PLAYER 2 PLAYERS / (C) TAITO CORP. MCMLXXXIV" and no names; no credit word is in the ROM (sweep.txt). The TAS (0xwas, 2127M,
 * 9 554 frames) is played to its last frame, then the game is left alone for 4 000 frames with Start tapped from frame 300:
 * the fields keep coming (the arcade's endless advance), no ending card, no roll.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json, credits/end-screen.png (the game 4 000 frames after the TAS; evidence, not a credits page)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const run = new Run();
const N = run.pads.length;
run.to(N);
const AFTER = 4000;
for (let i = 0; i < AFTER; i++) run.m.frame(i >= 300 && i % 100 < 4 ? 0x08 : 0, 0);
mkdirSync('credits', { recursive: true });
writeFileSync('credits/end-screen.png', encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
const json = {
  game: 'front-line',
  none: true,
  method: `title watched 4 500 frames from power-on (copyright line only: TAITO CORP. MCMLXXXIV); TAS 2127M played to its last frame (${N}) and ${AFTER} frames on (Start tapped from frame 300): the game goes on to further fields, no ending; no credit word in the ROM`,
  pages: [],
  roles: [],
  composer: null,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(json.method);
