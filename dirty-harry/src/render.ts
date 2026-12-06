/**
 * A map drawn from the cartridge: columns of level.ts' blocks with the CHR banks and the palette the
 * game sets for it (maps.ts gives them; STATUS §4).
 */
import { CHR, blockOf, columnIds } from './level.ts';
import { NES_RGB } from '../libs/kit/libs/nes/src/palette.ts';

export interface Look {
  /** The four 1 KB CHR banks of the background's pattern table ($0000-$0FFF or $1000-$1FFF). */
  chr: number[];
  /** The 16 background palette entries. */
  palette: number[];
}

/** The map's tiles (8 × 8 index) and palettes per tile, columns c0 ≤ c < c1, 28 tile rows. */
export function tilesOf(map: [number, number], bank: number, c0: number, c1: number) {
  const w = (c1 - c0) * 2, h = 28;
  const tiles = new Uint16Array(w * h);
  const pals = new Uint8Array(w * h);
  for (let c = c0; c < c1; c++) {
    const [top, bottom] = columnIds(map, c);
    // The attribute of a pair of blocks (2k, 2k+1) is the two blocks' bytes ORed (`$A5E4-$A5ED`); the
    // pair 6-7 (the seam of the two strips) takes its low nibble from block 6, its high one from 7
    // (`$A5C9-$A5DF`). The top block's palette is bits 2-3, the bottom one's bits 6-7 (`$A4F5: & $CC`).
    // The bottom strip's attributes are read from its block 6 on (`$A5A9-$A5B7`: E8 + 30, then the
    // first byte before the tiles, `$A4F3`): block 7's attribute is the bottom strip's block 6 byte.
    const attrs = Array.from({ length: 14 }, (_, b) => blockOf(bank, top, bottom, b === 7 ? 20 : b).attr);
    for (let b = 0; b < 14; b++) {
      const { tiles: t } = blockOf(bank, top, bottom, b);
      const k = b & ~1;
      const pair = k === 6 ? (attrs[6] & 0x0f) | (attrs[7] & 0xf0) : attrs[k] | attrs[k + 1];
      const x = (c - c0) * 2, y = b * 2;
      const p = b & 1 ? (pair >> 6) & 3 : (pair >> 2) & 3;
      const put = (dx: number, dy: number, v: number) => ((tiles[(y + dy) * w + x + dx] = v), (pals[(y + dy) * w + x + dx] = p));
      put(0, 0, t[0]); put(0, 1, t[1]); put(1, 0, t[2]); put(1, 1, t[3]);
    }
  }
  return { w, h, tiles, pals };
}

/** Pixels (0xRRGGBB) of tiles drawn with a look. */
export function draw(t: { w: number; h: number; tiles: ArrayLike<number>; pals: ArrayLike<number> }, look: Look) {
  const W = t.w * 8, H = t.h * 8;
  const px = new Int32Array(W * H);
  for (let ty = 0; ty < t.h; ty++)
    for (let tx = 0; tx < t.w; tx++) {
      const n = t.tiles[ty * t.w + tx], p = t.pals[ty * t.w + tx];
      const o = look.chr[n >> 6] * 0x400 + (n & 63) * 16;
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < 8; k++) {
          const v = ((CHR[o + r] >> (7 - k)) & 1) | (((CHR[o + r + 8] >> (7 - k)) & 1) << 1);
          px[(ty * 8 + r) * W + tx * 8 + k] = NES_RGB[look.palette[v ? p * 4 + v : 0] & 63];
        }
    }
  return { W, H, px };
}
