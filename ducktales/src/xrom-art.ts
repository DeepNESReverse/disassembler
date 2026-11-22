/**
 * The game's art for xrom (its card and page): the logo, the cover strip and the heroes cut by
 * ~/xrom-art-prep (recipe ducktales.json: the title and the Amazon's first seconds, headless), and the
 * game's font from the cartridge — the letters of the "THE AMAZON LAND CLEAR" screen (movie frame
 * 4 900: `THE AMAZON` = `$1D $11 $0E $24 $0A $16 $0A $23 $00 $17`, the O written with the zero): the
 * digits at tiles `$00-$09`, A-Z at `$0A-$23`, in the background's pattern table (PPU `$1000`, CHR-RAM
 * as the run has it on that frame); the ink is every colour but the backdrop.
 *   node --experimental-strip-types --no-warnings src/xrom-art.ts <dir>   (~/xrom/public/art/ducktales)
 */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/art');
const prep = `${process.env.HOME}/xrom-art-prep/out/ducktales`;
for (const f of ['logo.png', 'cover.png', 'hero.png', 'gorilla.png']) copyFileSync(`${prep}/${f}`, resolve(out, f));

const run = new Run();
run.to(4900);
const ppu = run.m.ppu as unknown as { pattern(a: number): number };
const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const tileOf = (g: string) => (g <= '9' ? Number(g) : 0x0a + g.charCodeAt(0) - 65);
const W = GLYPHS.length * 8;
const px = new Array(W * 8).fill(-1);
[...GLYPHS].forEach((g, cell) => {
  const at = 0x1000 + tileOf(g) * 16;
  let ink = 0;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const c = ((ppu.pattern(at + y) >> (7 - x)) & 1) | (((ppu.pattern(at + y + 8) >> (7 - x)) & 1) << 1);
      if (c) (px[y * W + cell * 8 + x] = 0xffffff), ink++;
    }
  if (!ink) throw new Error(`glyph ${g}: an empty tile`);
});
writeFileSync(resolve(out, 'font.png'), encodePng(px, W, 8, 1));
writeFileSync(resolve(out, 'font.json'), JSON.stringify({ size: 8, glyphs: GLYPHS }));
const art = JSON.parse(readFileSync(`${prep}/art.json`, 'utf8'));
writeFileSync(resolve(out, 'art.json'), JSON.stringify(art, null, 1));
console.log(`out: ${out} (logo ${art.logo.width}×${art.logo.height}, font ${GLYPHS.length} glyphs)`);
