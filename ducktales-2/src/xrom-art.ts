/**
 * The game's art for xrom (its card and page): the logo cut by ~/xrom-art-prep off the title screen
 * (recipe ducktales-2.json: the run skips the title), and from the TAS on this NES — the cover, a strip
 * of Niagara (movie frame 2 000, lines 60-219), the hero (Scrooge as the objects table draws him,
 * out/levels/kinds/hero.png) — and the game's font from the cartridge: the letters of the world map's
 * dialogs ("TREASURE MAP" = `$63 $58 $5F $59 $61 $65 $58 $5F $60 $6A $59 $6E`, STATUS §9) and the
 * status bar's digits (`$41 + 2 n`: "TOTAL 2061000" at frame 17 000 is `$45 $41 $4D $43 $41 $41 $41`),
 * in the pattern table the map screen draws with (CHR-RAM as the run has it at frame 8 400); the ink
 * is every colour but the backdrop. The cartridge's text has no Q, X or Z.
 *   node --experimental-strip-types --no-warnings src/xrom-art.ts <dir>   (~/xrom/public/art/ducktales-2)
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/art');
const prep = `${process.env.HOME}/xrom-art-prep/out/ducktales-2`;
copyFileSync(`${prep}/logo.png`, resolve(out, 'logo.png'));
// The title screen's border runs one line through the top of Scrooge's hat (row 1 of the cut): its
// dark blue is taken out of the logo's top rows, the hat's own colours kept.
execFileSync('python3', ['-c', `
import sys
from PIL import Image
p = sys.argv[1]
im = Image.open(p).convert('RGBA')
line = im.getpixel((0, 1))
for y in range(3):
    for x in range(im.width):
        if im.getpixel((x, y))[:3] == line[:3]: im.putpixel((x, y), (0, 0, 0, 0))
im.save(p)
`, resolve(out, 'logo.png')]);
copyFileSync(resolve('out/levels/kinds/hero.png'), resolve(out, 'hero.png'));

const LETTERS: Record<string, number> = {
  A: 0x59, B: 0x5b, C: 0x5d, D: 0x75, E: 0x5f, F: 0x76, G: 0x62, H: 0x64, I: 0x66, J: 0x77, K: 0x78, L: 0x68,
  M: 0x6a, N: 0x79, O: 0x6c, P: 0x6e, R: 0x58, S: 0x61, T: 0x63, U: 0x65, V: 0x67, W: 0x5a, Y: 0x7c,
};
const GLYPHS = '0123456789ABCDEFGHIJKLMNOPRSTUVWY';
const tileOf = (g: string) => (g <= '9' ? 0x41 + 2 * Number(g) : LETTERS[g]);

const run = new Run();
run.to(2000);
const cover = run.m.ppu.pixels.slice(60 * 256, 220 * 256);
writeFileSync(resolve(out, 'cover.png'), encodePng(cover, 256, 160, 1));
run.to(8400);
const ppu = run.m.ppu as unknown as { pattern(a: number): number; ctrl: number };
const table = ppu.ctrl & 0x10 ? 0x1000 : 0;
const W = GLYPHS.length * 8;
const px = new Array(W * 8).fill(-1);
[...GLYPHS].forEach((g, cell) => {
  const at = table + tileOf(g) * 16;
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
const hero = readFileSync(resolve('out/levels/kinds-raw.json'), 'utf8');
const h = (JSON.parse(hero) as { key: string; w: number; h: number }[]).find((r) => r.key === 'hero')!;
const logo = JSON.parse(readFileSync(`${prep}/art.json`, 'utf8')).logo;
const art = { logo, hero: { width: h.w, height: h.h }, cover: { width: 256, height: 160 } };
writeFileSync(resolve(out, 'art.json'), JSON.stringify(art, null, 1));
console.log(`out: ${out} (logo ${logo.width}×${logo.height}, font ${GLYPHS.length} glyphs, table $${table.toString(16)})`);
