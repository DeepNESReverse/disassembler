/**
 * The game's art for xrom (its card and page): the cover strip (the Bridge), the hero and the logo
 * cut by ~/xrom-art-prep (recipe darkwing-duck.json, headless), and the game's font from the
 * cartridge — the opening's words ("I AM THE WINGED SCOURGE…", movie frame 600) are background tiles
 * of the 4 KB CHR bank `$18`: A-Z `$DA-$F3` (`I AM` = `$E2 $DA $E6`), the digits `$D0-$D9`, `.` `$F6`,
 * `,` `$F7`, `-` `$F8`, `!` `$FA`, `?` `$FC`; the ink is colour 1.
 *   node --experimental-strip-types --no-warnings src/xrom-art.ts <dir>   (~/xrom/public/art/darkwing-duck)
 */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { chr } from './level.ts';

const out = resolve(process.argv[2] ?? 'out/art');
const prep = `${process.env.HOME}/xrom-art-prep/out/darkwing-duck`;
for (const f of ['cover.png', 'hero.png', 'logo.png']) copyFileSync(`${prep}/${f}`, resolve(out, f));

const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.,-!?';
const tileOf = (g: string) => {
  if (g >= '0' && g <= '9') return 0xd0 + g.charCodeAt(0) - 48;
  if (g >= 'A' && g <= 'Z') return 0xda + g.charCodeAt(0) - 65;
  return { '.': 0xf6, ',': 0xf7, '-': 0xf8, '!': 0xfa, '?': 0xfc }[g]!;
};
const BANK = 0x18 * 0x1000;
const W = GLYPHS.length * 8;
const px = new Array(W * 8).fill(-1);
[...GLYPHS].forEach((g, cell) => {
  const at = BANK + tileOf(g) * 16;
  let ink = 0;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const c = ((chr[at + y] >> (7 - x)) & 1) | (((chr[at + y + 8] >> (7 - x)) & 1) << 1);
      if (c) (px[y * W + cell * 8 + x] = 0xffffff), ink++;
    }
  if (!ink) throw new Error(`glyph ${g}: an empty tile`);
});
writeFileSync(resolve(out, 'font.png'), encodePng(px, W, 8, 1));
writeFileSync(resolve(out, 'font.json'), JSON.stringify({ size: 8, glyphs: GLYPHS }));
const art = JSON.parse(readFileSync(`${prep}/art.json`, 'utf8'));
writeFileSync(resolve(out, 'art.json'), JSON.stringify({ ...art, font: GLYPHS }, null, 1));
console.log(`art: cover ${art.cover.width}×${art.cover.height}, logo ${art.logo.width}×${art.logo.height}, font ${GLYPHS.length} glyphs`);
