/**
 * The game's art for xrom (its card and page): the cover strip and the hero cut by ~/xrom-art-prep
 * (recipe chip-n-dale-2.json: the title and the diner, headless), the logo cut from its title shot
 * (the title's own picture, 160 × 100 from x 48, y 28: CHIP ’N DALE, RESCUE RANGERS, 2), and the
 * game's font from the cartridge — the STAGE CLEAR card's letters are sprites in ASCII (movie frame
 * 4 900: `STAGE` = `$53 $54 $41 $47 $45`), so the digits are tiles `$30-$39`, A-Z `$41-$5A` and `?`
 * `$3F` of the 4 KB CHR bank `$1F` (PPU `$1000`); the ink is colour 3.
 *   node --experimental-strip-types --no-warnings src/xrom-art.ts <dir>   (~/xrom/public/art/chip-n-dale-s-rescue-rangers-2)
 */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { chr } from './level.ts';

const out = resolve(process.argv[2] ?? 'out/art');
const prep = `${process.env.HOME}/xrom-art-prep/out/chip-n-dale-2`;
for (const f of ['cover.png', 'hero.png']) copyFileSync(`${prep}/${f}`, resolve(out, f));
// The logo: the title's middle, where the name stands (the prep's logo is the whole title shot).
const LOGO = { x: 48, y: 28, width: 160, height: 100 };
const crop = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${prep}/logo.png`, '-vf', `crop=${LOGO.width}:${LOGO.height}:${LOGO.x}:${LOGO.y}`, resolve(out, 'logo.png')]);
if (crop.status) throw new Error(`ffmpeg: ${crop.stderr}`);

const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ?';
const BANK = 0x1f * 0x1000;
const W = GLYPHS.length * 8;
const px = new Array(W * 8).fill(-1);
[...GLYPHS].forEach((g, cell) => {
  const at = BANK + g.charCodeAt(0) * 16;
  let ink = 0;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const c = ((chr[at + y] >> (7 - x)) & 1) | (((chr[at + y + 8] >> (7 - x)) & 1) << 1);
      if (c === 3) (px[y * W + cell * 8 + x] = 0xffffff), ink++;
    }
  if (!ink) throw new Error(`glyph ${g}: an empty tile`);
});
writeFileSync(resolve(out, 'font.png'), encodePng(px, W, 8, 1));
writeFileSync(resolve(out, 'font.json'), JSON.stringify({ size: 8, glyphs: GLYPHS }));
const art = JSON.parse(readFileSync(`${prep}/art.json`, 'utf8'));
art.logo = { width: LOGO.width, height: LOGO.height };
writeFileSync(resolve(out, 'art.json'), JSON.stringify(art, null, 1));
console.log(`out: ${out} (logo ${art.logo.width}×${art.logo.height}, font ${GLYPHS.length} glyphs)`);
