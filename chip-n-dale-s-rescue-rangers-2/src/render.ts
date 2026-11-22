/**
 * Every zone drawn whole from the cartridge (level.ts) -> out/levels/<zone>.png: the grid of
 * screens, each screen with its look (out/levels/looks.json, src/looks.ts): the background palette
 * `$C344 + 16 p` (`$C2F7`) and the 4 KB CHR bank at PPU $1000. Empty grid cells stay transparent.
 *   node --experimental-strip-types --no-warnings src/render.ts [zone name …]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, fixed, tileOf, zone, ZONES, type Zone } from './level.ts';
import type { Look } from './looks.ts';

export const readLooks = (): { looks: Record<number, Record<number, Look>>; seen: Record<number, number[]> } =>
  JSON.parse(readFileSync(new URL('../out/levels/looks.json', import.meta.url), 'utf8'));

/** Background palette `p` (16 NES colour indices). */
export const bgPalette = (p: number) => Array.from({ length: 16 }, (_, i) => fixed(0xc344 + 16 * p + i));

/** Pixels of a zone (0xRRGGBB, -1 = empty cell): cols × 256 by rows × 240. */
export function renderZone(zn: Zone, looks: Record<number, Look>): { rgba: Int32Array; width: number; height: number } {
  const width = zn.cols * 256;
  const height = zn.rows * 240;
  const rgba = new Int32Array(width * height).fill(-1);
  for (let cell = 0; cell < zn.grid.length; cell++) {
    if (!zn.grid[cell]) continue;
    const look = looks[cell] ?? { palette: zn.palette, bgChr: zn.bgChr };
    const pal = bgPalette(look.palette);
    const base = look.bgChr * 0x1000;
    const ox = (cell % zn.cols) * 256;
    const oy = Math.floor(cell / zn.cols) * 240;
    for (let ty = 0; ty < 30; ty++)
      for (let tx = 0; tx < 32; tx++) {
        const t = tileOf(zn, cell, tx, ty)!;
        const at = base + t.tile * 16;
        for (let r = 0; r < 8; r++) {
          const lo = chr[at + r];
          const hi = chr[at + r + 8];
          for (let c = 0; c < 8; c++) {
            const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
            rgba[(oy + ty * 8 + r) * width + ox + tx * 8 + c] = NES_RGB[pal[v ? t.palette * 4 + v : 0] & 0x3f];
          }
        }
      }
  }
  return { rgba, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = new Set(process.argv.slice(2));
  const { looks } = readLooks();
  mkdirSync('out/levels', { recursive: true });
  for (let z = 0; z < ZONES; z++) {
    const zn = zone(z);
    if (want.size && !want.has(zn.name)) continue;
    const { rgba, width, height } = renderZone(zn, looks[z]);
    writeFileSync(`out/levels/${zn.name}.png`, encodePng(rgba, width, height, 1));
    console.log(`zone ${zn.name}: ${width} × ${height}, ${zn.grid.filter(Boolean).length} screens`);
  }
}
