/**
 * Draw the areas whole from the cartridge (level.ts): `out/levels/e<entry>.png`, one per entry of the
 * area table, with the header's background CHR (R0, R1) and palette.
 *   node --experimental-strip-types --no-warnings src/render.ts [entry hex …]   (none: every one)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, decodeMap, ENTRIES, header, type MapData } from './level.ts';

/** The CHR byte offset of background tile `t` with R0/R1 (1-KB units, 2-KB banks) at $0000/$0800. */
export const bgTileOffset = (t: number, r0: number, r1: number) =>
  ((t < 0x80 ? r0 : r1) & 0xfe) * 0x400 + (t & 0x7f) * 16;

export function draw(m: MapData, palette: number[], r0: number, r1: number) {
  const w = m.w * 8;
  const h = m.h * 8;
  const px = new Uint32Array(w * h);
  for (let ty = 0; ty < m.h; ty++)
    for (let tx = 0; tx < m.w; tx++) {
      const t = m.tiles[ty * m.w + tx];
      const g = m.pal[(ty >> 1) * (m.w / 2) + (tx >> 1)];
      const base = bgTileOffset(t, r0, r1);
      for (let r = 0; r < 8; r++) {
        const lo = chr[base + r];
        const hi = chr[base + r + 8];
        for (let c = 0; c < 8; c++) {
          const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
          px[(ty * 8 + r) * w + tx * 8 + c] = NES_RGB[(v ? palette[g * 4 + v] : palette[0]) & 0x3f];
        }
      }
    }
  return { w, h, px };
}

/** An entry drawn: `pages` defaults to the header's last page + 1, stacked when the area is vertical. */
export function renderEntry(entry: number, pages?: number) {
  const h = header(entry);
  const m = decodeMap(h, pages ?? h.lastPage + 1, h.vertical);
  return { header: h, m, ...draw(m, h.palette, h.r0, h.r1) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const args = process.argv.slice(2).map((x) => parseInt(x, 16));
  const want = args.length ? args : Array.from({ length: ENTRIES }, (_, i) => i);
  for (const e of want) {
    const { header: h, w, h: height, px } = renderEntry(e);
    writeFileSync(`out/levels/e${e.toString(16).padStart(2, '0')}.png`, encodePng(px, w, height, 1));
    console.log(`entry ${e.toString(16)}: bank ${h.bank} header $${h.at.toString(16)} ${h.vertical ? 'vertical' : 'horizontal'} pages ${h.lastPage + 1} ${w}×${height}`);
  }
}
