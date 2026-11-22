/**
 * Jackie Chan's Action Kung Fu's areas as the cartridge keeps them (STATUS §4).
 *
 * - The area cell `$C5` picks an entry of the area table: `$F220 + $C5` (fixed bank, `$D13F`).
 * - The area table (bank 11 at `$A000`, `$BF90 + 2e`): [8-KB PRG bank put at `$8000` (`$87`),
 *   header index i]; the header is at the word `$8003 + 2i` of that bank (`$B892`-`$B8C7`).
 * - The header (`$B8D4`): 0-1 the layout (`$21/$22`), 2-3 `$7D/$7E`, 4-5 the blocks' attribute bytes
 *   (`$81/$82`), 6-7 the blocks' tiles (`$7F/$80`), 8-9 `$8A/$8B`, 10-11 `$AC/$AD`, 12 `$7C`, 13 the
 *   first solid tile (`$B3`, `$F943`), 14 `$B4`, 15-16 `$59/$5A`, 17 flags (`$0B`: bit 7 a vertical
 *   area, bit 6 `$AB` bit 0), then six bytes: horizontal [`$B0`+1, `$C3`, `$B1`, `$78` the last
 *   page, `$7A` the start page, `$62` the start x]; vertical [`$B0`, `$C3`, `$B1`, `$79`, `$7B`, `$63`].
 * - The layout (`$F8A9`, `$B617`): a page of 256 px is 48 bytes, 8 columns of 6 blocks (column
 *   by column, top to bottom); a block is 32 × 32 px, 16 tile numbers row by row at
 *   `blocks + 16 b`, and one attribute byte at `attrs + b` (the nametable's own attribute byte).
 */
import { romFile } from './rom.ts';

export const file = romFile();
export const prg = file.subarray(16, 16 + file[4] * 0x4000);
export const chr = file.subarray(16 + file[4] * 0x4000);
/** A byte of 8-KB PRG bank `b` at CPU address `a`. */
export const bank8 = (b: number, a: number) => prg[b * 0x2000 + (a & 0x1fff)];
export const word8 = (b: number, a: number) => bank8(b, a) | (bank8(b, a + 1) << 8);
/** The fixed banks at `$C000-$FFFF` (the PRG's last 16 KB). */
export const fixed = (a: number) => prg[prg.length - 0x4000 + (a - 0xc000)];
/** Bank 11 is at `$A000` while the loader runs (`$B846`). */
const LOADER_BANK = 11;

/** The area table's entry an area cell value picks (`$F220`). */
export const entryOfArea = (c5: number) => fixed(0xf220 + c5);
export const ENTRIES = 0x32;

export interface Header {
  entry: number;
  bank: number;
  index: number;
  at: number;
  layout: number;
  attrs: number;
  blocks: number;
  solid: number;
  vertical: boolean;
  /** The last page (horizontal: `$78`; vertical: `$79`). */
  lastPage: number;
  /** The start page (`$7A` or `$7B`) and the fine start (`$62` or `$63`). */
  startPage: number;
  startFine: number;
  /** The background CHR: R0 and R1 (2-KB banks of 1-KB units, `$07E0/$07E1`) from the set at `$BDEF`. */
  r0: number;
  r1: number;
  /** The palette index (`$C1`) and the background's 16 colours: bytes 1-16 of its record at bank 7's `$977E` (`$9434` copies 1-32 to `$0180`). */
  paletteIndex: number;
  palette: number[];
  raw: number[];
}

/** Bank 7 is at `$8000` when the palette is copied (`$9423`). */
const PALETTE_BANK = 7;

export function header(entry: number): Header {
  const bank = bank8(LOADER_BANK, 0xbf90 + 2 * entry);
  const index = bank8(LOADER_BANK, 0xbf91 + 2 * entry);
  const at = word8(bank, 0x8003 + 2 * index);
  const raw = Array.from({ length: 32 }, (_, i) => bank8(bank, at + i));
  const w = (i: number) => raw[i] | (raw[i + 1] << 8);
  const vertical = (raw[17] & 0x80) !== 0;
  // After the six bytes (`$B9E8`): the CHR set, `$74/$DD`, `$DA`, `$5C`, `$C7`, the palette.
  const set = word8(LOADER_BANK, 0xbdef + ((raw[24] << 1) & 0xff));
  const paletteIndex = raw[29];
  const pal = word8(PALETTE_BANK, 0x977e + ((paletteIndex << 1) & 0x7f));
  return {
    entry,
    r0: bank8(LOADER_BANK, set),
    r1: bank8(LOADER_BANK, set + 1),
    paletteIndex,
    palette: Array.from({ length: 16 }, (_, i) => bank8(PALETTE_BANK, pal + 1 + i)),
    bank,
    index,
    at,
    layout: w(0),
    attrs: w(4),
    blocks: w(6),
    solid: raw[13],
    vertical,
    lastPage: raw[21],
    startPage: (raw[22] << 24) >> 24,
    startFine: raw[23],
    raw,
  };
}

/** A byte of the area's bank pair at `$8000-$BFFF` (the header's bank and the next one). */
export const areaByte = (h: Header, a: number) => bank8(a < 0xa000 ? h.bank : h.bank + 1, a);

export interface MapData {
  /** Width and height in tiles. */
  w: number;
  h: number;
  tiles: Uint8Array;
  /** The palette group per 16 × 16 cell. */
  pal: Uint8Array;
  /** The block number per 32 × 32 cell. */
  blockAt: Uint16Array;
}

/**
 * The area whole: `pages` pages laid side by side (horizontal: 256 × 192 each, 48 layout bytes), or
 * one under the other (`stack`, a vertical area: 64 layout bytes, 8 columns of 8 blocks, drawn 240 px
 * tall, the 8th block row's top half only, as the nametable holds 30 rows; `$7B:$63` is the camera).
 */
export function decodeMap(h: Header, pages: number, stack = false): MapData {
  const rows = stack ? 8 : 6;
  const pageRows = stack ? 30 : 24;
  const bw = stack ? 8 : 8 * pages;
  const w = bw * 4;
  const hh = stack ? pageRows * pages : 24;
  const tiles = new Uint8Array(w * hh);
  const pal = new Uint8Array((w / 2) * (hh / 2));
  const blockAt = new Uint16Array(bw * Math.ceil(hh / 4));
  for (let p = 0; p < pages; p++)
    for (let c = 0; c < 8; c++)
      for (let r = 0; r < rows; r++) {
        const b = areaByte(h, h.layout + p * rows * 8 + c * rows + r);
        const bx = stack ? c : p * 8 + c;
        const ty0 = (stack ? p * pageRows : 0) + r * 4;
        if (stack) blockAt[Math.floor(ty0 / 4) * bw + bx] = b;
        else blockAt[r * bw + bx] = b;
        for (let i = 0; i < 16; i++) {
          if ((i >> 2) + r * 4 >= pageRows) continue;
          tiles[(ty0 + (i >> 2)) * w + bx * 4 + (i & 3)] = areaByte(h, h.blocks + 16 * b + i);
        }
        const at = areaByte(h, h.attrs + b);
        for (let q = 0; q < 4; q++) {
          if (r * 4 + (q >> 1) * 2 >= pageRows) continue;
          pal[((ty0 >> 1) + (q >> 1)) * (w / 2) + bx * 2 + (q & 1)] = (at >> (2 * q)) & 3;
        }
      }
  return { w, h: hh, tiles, pal, blockAt };
}
