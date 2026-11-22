/**
 * The game's art for xrom (its card and page): the logo, the cover strip and the heroes cut by
 * ~/xrom-art-prep (recipe chip-n-dale.json: the title and the attract demo, headless), and the
 * game's font from the cartridge — the letters of the "ZONE 0 CLEAR! GET READY!" card (movie frame
 * 4 625: `ZONE 0` = `$A3 $98 $97 $8E $A4 $80`), the digits at tiles `$80-$89`, A-Z at `$8A-$A3`,
 * `!` at `$A9`, in the 4 KB CHR bank `$1D` the card is drawn with (PPU `$1000`); the ink is colour 1,
 * the box colour 3.
 *   node --experimental-strip-types --no-warnings src/xrom-art.ts <dir>   (~/xrom/public/art/chip-n-dale-s-rescue-rangers)
 */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { chr } from './level.ts';

const out = resolve(process.argv[2] ?? 'out/art');
const prep = `${process.env.HOME}/xrom-art-prep/out/chip-n-dale`;
for (const f of ['logo.png', 'cover.png', 'hero.png', 'dale.png']) copyFileSync(`${prep}/${f}`, resolve(out, f));

const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ!';
const tileOf = (g: string) => (g === '!' ? 0xa9 : g <= '9' ? 0x80 + Number(g) : 0x8a + g.charCodeAt(0) - 65);
const BANK = 0x1d * 0x1000;
const px = new Array(GLYPHS.length * 64).fill(-1);
const W = GLYPHS.length * 8;
[...GLYPHS].forEach((g, cell) => {
  const at = BANK + tileOf(g) * 16;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const c = ((chr[at + y] >> (7 - x)) & 1) | (((chr[at + y + 8] >> (7 - x)) & 1) << 1);
      // The letters are colour 1 on a colour-3 box (the card's blue panel).
      if (c === 1) px[y * W + cell * 8 + x] = 0xffffff;
    }
  if (px.slice(0).every((v, i) => Math.floor((i % W) / 8) !== cell || v === -1)) throw new Error(`glyph ${g}: an empty tile`);
});
writeFileSync(resolve(out, 'font.png'), encodePng(px, W, 8, 1));
writeFileSync(resolve(out, 'font.json'), JSON.stringify({ size: 8, glyphs: GLYPHS }));
const art = JSON.parse(readFileSync(`${prep}/art.json`, 'utf8'));
writeFileSync(resolve(out, 'art.json'), JSON.stringify(art, null, 1));
console.log(`out: ${out} (logo ${art.logo.width}×${art.logo.height}, font ${GLYPHS.length} glyphs)`);
