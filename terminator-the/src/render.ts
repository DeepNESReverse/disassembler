/**
 * Every level record drawn whole from the cartridge (level.ts): `out/levels/record-<nn>.png`, 1:1,
 * the field only (the status bar is not part of the level).
 *
 * Mode 0 (horizontal): column k of 26 tiles at x = 8k; attribute column k covers 32 px across, its
 * byte j the field's rows 4j…4j+3 (the field starts at nametable row 4, an attribute boundary).
 * Mode 1 (vertical): row k of 32 tiles; attribute row k covers 32 px down, its 8 bytes 32 px across
 * each. Rows go top to bottom (row k at nametable row k mod 60: rows.ts at frame 12 800); the hero
 * drives up the screen, from the bottom.
 * The background's tiles: pattern table $0000 (PPUCTRL $88), CHR R0/R1 = the record's +1/+2 (1 KB
 * units, 2 KB each). The palette: 16 bytes at the record's +25 pointer.
 *   node --experimental-strip-types --no-warnings src/render.ts [record …]   (none: every one)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { COUNT, attrColumn, chr, columnCount, decodeColumn, prg, prgOf, record, type Record } from './level.ts';

export interface MapData {
  /** Tiles across and down. */
  w: number;
  h: number;
  tiles: Uint8Array;
  /** Palette group (0-3) per tile. */
  group: Uint8Array;
}

/** The level as a tile map in drawing order (top-left first). */
export function decodeMap(r: Record): MapData {
  const n = columnCount(r);
  if (!r.mode) {
    const w = n;
    const h = 26;
    const tiles = new Uint8Array(w * h);
    const group = new Uint8Array(w * h);
    for (let k = 0; k < n; k++) {
      const c = decodeColumn(r, k);
      for (let y = 0; y < h; y++) tiles[y * w + k] = c[y];
    }
    for (let a = 0; a < Math.ceil(n / 4); a++) {
      const at = attrColumn(r, a);
      for (let y = 0; y < h; y++)
        for (let dx = 0; dx < 4 && a * 4 + dx < w; dx++) {
          const x = a * 4 + dx;
          const shift = ((y >> 1) & 1) * 4 + ((x >> 1) & 1) * 2;
          group[y * w + x] = (at[y >> 2] >> shift) & 3;
        }
    }
    return { w, h, tiles, group };
  }
  const w = 32;
  const h = n;
  const tiles = new Uint8Array(w * h);
  const group = new Uint8Array(w * h);
  for (let k = 0; k < n; k++) {
    const row = decodeColumn(r, k);
    const y = k;
    for (let x = 0; x < w; x++) tiles[y * w + x] = row[x];
  }
  for (let a = 0; a < Math.ceil(n / 4); a++) {
    const at = attrColumn(r, a);
    for (let dy = 0; dy < 4 && a * 4 + dy < h; dy++) {
      const k = a * 4 + dy;
      const y = k;
      for (let x = 0; x < w; x++) {
        const shift = ((k >> 1) & 1) * 4 + ((x >> 1) & 1) * 2;
        group[y * w + x] = (at[x >> 2] >> shift) & 3;
      }
    }
  }
  return { w, h, tiles, group };
}

/** The background palette: 16 bytes at the record's +25 pointer ($21/$22; level-records.ts, vram-origins PAL=1). */
export const paletteOf = (r: Record) => {
  const o = prgOf(r, r.bytes[25] | (r.bytes[26] << 8));
  return [...prg.subarray(o, o + 16)];
};

/** CHR offset of background tile t: $0000-$07FF is R0's 2 KB, $0800-$0FFF R1's. */
export const tileChr = (r: Record, t: number) => (t < 0x80 ? r.chr[0] * 0x400 + t * 16 : r.chr[1] * 0x400 + (t - 0x80) * 16);

export function draw(r: Record, m = decodeMap(r)) {
  const pal = paletteOf(r);
  const w = m.w * 8;
  const h = m.h * 8;
  const px = new Uint32Array(w * h);
  for (let ty = 0; ty < m.h; ty++)
    for (let tx = 0; tx < m.w; tx++) {
      const i = ty * m.w + tx;
      const base = tileChr(r, m.tiles[i]);
      const g = m.group[i];
      for (let y = 0; y < 8; y++) {
        const lo = chr[base + y];
        const hi = chr[base + y + 8];
        for (let x = 0; x < 8; x++) {
          const v = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          px[(ty * 8 + y) * w + tx * 8 + x] = NES_RGB[(v ? pal[g * 4 + v] : pal[0]) & 0x3f];
        }
      }
    }
  return { w, h, px };
}

export const recordFile = (i: number) => `record-${i.toString(16).padStart(2, '0')}.png`;

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const want = new Set(process.argv.slice(2).map((h) => parseInt(h, 16)));
  for (let i = 0; i < COUNT; i++) {
    if (want.size && !want.has(i)) continue;
    const r = record(i);
    const { w, h, px } = draw(r);
    writeFileSync(`out/levels/${recordFile(i)}`, encodePng(px, w, h, 1));
    console.log(`record ${i.toString(16)}: bank ${r.bank}, chr ${r.chr.join('/')}, mode ${r.mode}, ${w}×${h}`);
  }
}
