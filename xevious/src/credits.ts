/**
 * XEVIOUS has no staff credits and no ending (game-kit/credits, ladder steps 1, 4): the title shows only the copyright line
 * ("TM AND (C) 1982 1986 NAMCO LTD. BANDAI CO. LTD. IS LICENSED BY NINTENDO OF AMERICA INC."), the attract mode (title, then demo plays) was watched for 6 000 frames from power-on and shows no other page,
 * and no credit word is in the ROM (sweep.txt). There is no TAS for this game; the game is an endless shooter (the
 * stages loop), so there is no ending to start by a poke either — nothing in the ROM points to one.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/title.png (the title; evidence, not a credits page)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Nes, parseRom } from '../libs/nes/src/nes.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, Ppu, WIDTH } from '../libs/nes/src/ppu.ts';
import { romFile } from './rom.ts';

const cart = parseRom(new Uint8Array(romFile()));
const nes = new Nes(cart);
const ppu = new Ppu(cart, nes.mapper);
nes.ppu = ppu;
mkdirSync('credits', { recursive: true });
for (let f = 0; f < 6000; f++) {
  nes.buttons = 0;
  nes.runFrame();
  if (f === 150) writeFileSync('credits/title.png', encodePng(ppu.snapshot().pixels, WIDTH, HEIGHT, 1));
}
const json = {
  game: 'xevious',
  none: true,
  method: 'title and attract mode watched 6 000 frames from power-on (copyright line only); no TAS exists; endless shooter, no ending; no credit word in the ROM',
  pages: [],
  roles: [],
  composer: null,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(json.method);
