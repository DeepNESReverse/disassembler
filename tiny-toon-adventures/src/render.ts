/**
 * Draw the sections' maps whole from the cartridge (level.ts): `out/levels/<ss>.png`, one per
 * section (its map, screens, background CHR and palette).
 *   node --experimental-strip-types --no-warnings src/render.ts [section hex …]   (none: every one)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, chrOf, decodeMap, paletteOf, section, type MapData } from './level.ts';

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

/** The level pair a section's data lies in: sections of parts $0F and later are in banks 4,5. */
export function pairOfSection(s: number): number {
  return SECTION_PAIR.get(s) ?? 2;
}
// Filled by maps.ts' walk of the parts (STATUS §4); render.ts alone assumes banks 2,3.
export const SECTION_PAIR = new Map<number, number>();

export function renderSection(s: number, p = pairOfSection(s)) {
  const sec = section(s, p);
  const m = decodeMap(sec, p);
  const { r0, r1 } = chrOf(s);
  return { sec, m, ...draw(m, paletteOf(s), r0, r1) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const want = process.argv.slice(2).map((h) => parseInt(h, 16));
  const p = Number(process.env.PAIR ?? 2);
  for (const s of want) {
    const { sec, w, h, px } = renderSection(s, p);
    writeFileSync(`out/levels/${s.toString(16).padStart(2, '0')}.png`, encodePng(px, w, h, 1));
    console.log(`section ${s.toString(16)}: map ${sec.map.toString(16)}, ${sec.screens} screens, ${w}×${h}`);
  }
}
