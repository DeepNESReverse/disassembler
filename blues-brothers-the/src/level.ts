/**
 * The Blues Brothers' levels as the cartridge holds them (STATUS §4). One level per chapter, `$37`
 * = 0-4 (5 is the ending, 6 a blank screen between); each is one map of 128 × 72 metatiles of 16 px
 * (2048 × 1152 px), scrolled freely both ways. Bank 6 (`$B477`-`$B4F5`) holds a table per header
 * field, five entries each, indexed by `$37` (the loaders `$B4FB`, `$B5A1`, `$FCA7`):
 *
 *   field                 table (bank 6)        what                                        cells
 *   map bank              `$B4A1`               the 16 KB bank of the map, = the chapter    `$99`
 *   map                   `$B4CE` / `$B4D3`     `$8000` in the map bank: 72 rows of 128     `$1F:$20`
 *                                               metatile numbers, row by row
 *   attributes            `$B4D8` / `$B4DD`     `$A400`: per 240-px page (15 metatile rows)  `$32:$33`
 *                                               8 attribute rows of 64 bytes, the NES's own
 *                                               attribute byte for 32 × 32 px
 *   metatiles             `$B4A6`+4k / `$B4BA`+4k four tables in bank 6, one per tile of a     `$91`-`$98`
 *                                               metatile (top-left, top-right, bottom-left,
 *                                               bottom-right), N bytes each, N = their spacing
 *   background CHR        `$B4E2` / `$B4E7`     start, in the map bank, of the background    `$27:$28`
 *                         `$B46D` / `$B472`     tiles packed (`unpackChr`); its end        `$2A:$2B`
 *   (not the map's)       `$B477` / `$B47C`     `$8E:$8F`; `$B481`/`$B486` `$70:$71`; `$B4EC`/`$B4F1` `$9A:$9B` (objects, unused here)
 *
 * The background palette is the chapter's 16 bytes at bank 5 `$BCB8` + 16 × `$31` (`$31` = `$37` in
 * play; `$BBA8`, the NMI's palette writer); `$FF` is written as is ($3F, black); other bytes are ANDed
 * with the fade `$36` (`$3F` in play).
 *
 * How the map gets on screen: the camera is `$07:$08` (x) and `$09:$0A` (y), world pixels; the next
 * frame is drawn with scroll x = camera x mod 512 (two nametables side by side, vertical mirroring)
 * and y = camera y mod 240 (`experiments/scroll-cells.ts`). The main loop builds a column (`$F960`-
 * `$FA2D`: 30 tiles, `$0306`+, two `$2006` targets in `$0302`-`$0305`) or a row of tiles from the map
 * and the metatile tables, and 8 attribute bytes from the attribute map (`$F92F`, stride 64), which the
 * NMI copies (`$B9B4`, `$B7D2`). Map row r lies at nametable row (r mod 15) × 2: so the attribute map
 * keeps, per page of 15 rows, the 8 attribute rows of the nametable as they must be written (the 8th
 * holds the page's last row in its top half). `$1B` = camera y div 240 makes the offset
 * ((row + page) >> 1) × 64 (`$F83E`).
 *
 * Every claim is checked by `check.ts` (every tile the PPU shows in play against this decoding) and by
 * the experiments: `scroll-cells.ts` (the camera), `chr-uploads.ts` (where the CHR comes from),
 * `unpack-chr.ts` (the unpacked CHR against CHR RAM after the load).
 *
 * The background tiles are unpacked from the cartridge, not taken from a run: `unpackChr` is `$FCE7`-
 * `$FDAD` (bank 7), the PPU at `$1000`. The packed stream stops short of 4 KB in chapters 1, 3 and 5
 * (tiles from `$EF`, `$D8` and `$F8` on keep what the screens before left there, `unpack-chr.ts`), and
 * no map uses those tiles. Tiles `$00`-`$01` and `$0A`-`$0B` are then animated in play (the NMI's `$06F2`
 * copies 32 bytes from bank 5 `$BD4F`-`$BDF8` every other frame, `chr-uploads.ts 1745 2600`): the
 * map shows them as unpacked.
 */
import { romFile } from './rom.ts';

const file = romFile();
const prgSize = file[4] * 0x4000;
export const prg = file.subarray(16, 16 + prgSize);

/** A byte of a 16 KB bank as the CPU sees it at `$8000`-`$BFFF` (bank 7 is fixed at `$C000`). */
export const bankByte = (bank: number, address: number) => prg[bank * 0x4000 + (address & 0x3fff)];
const b6 = (address: number) => bankByte(6, address);

export const COLS = 128;
export const ROWS = 72;
/** Metatile rows per 240-px page of the attribute map. */
export const PAGE_ROWS = 15;

export interface Chapter {
  /** `$37`. */
  index: number;
  /** As the chapter's card writes it (bank 5, `$B1B5`-; file offset `$171C5` for chapter 1). */
  title: string;
  bank: number;
  map: number;
  attributes: number;
  /** The four metatile tables in bank 6: top-left, top-right, bottom-left, bottom-right (`unpack-chr.ts`: the only order that gives the nametables). */
  metatiles: number[];
  /** How many metatiles (the tables' spacing). */
  metatileCount: number;
  chrStart: number;
  chrEnd: number;
  /** 16 bytes, the background palette as the PPU gets it. */
  palette: number[];
}

/** The chapter titles as the ROM writes them: "CHAPTER n : NAME". */
function titles(): Map<number, string> {
  const text = Buffer.from(prg).toString('latin1');
  const out = new Map<number, string>();
  for (const m of text.matchAll(/CHAPTER (\d) : ([A-Z -]+)/g)) out.set(Number(m[1]) - 1, `Chapter ${m[1]}: ${titleCase(m[2].trim())}`);
  return out;
}
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[ -])([a-z])/g, (_, p, c) => p + c.toUpperCase()).replace(/ To /g, ' to ');

export function chapter(index: number): Chapter {
  const ptr = (lo: number, hi: number) => b6(lo + index) | (((b6(hi + index) & 0x3f) | 0x80) << 8);
  const metatiles = [0, 1, 2, 3].map((k) => b6(0xb4a6 + index * 4 + k) | ((b6(0xb4ba + index * 4 + k) | 0x80) << 8));
  const palette: number[] = [];
  for (let i = 0; i < 16; i++) {
    const v = bankByte(5, 0xbcb8 + index * 16 + i);
    palette.push(v === 0xff ? 0x3f : v & 0x3f);
  }
  return {
    index,
    title: titles().get(index) ?? `Chapter ${index + 1}`,
    bank: b6(0xb4a1 + index),
    map: ptr(0xb4ce, 0xb4d3),
    attributes: ptr(0xb4d8, 0xb4dd),
    metatiles,
    metatileCount: metatiles[1] - metatiles[0],
    chrStart: ptr(0xb4e2, 0xb4e7),
    chrEnd: b6(0xb46d + index) | ((b6(0xb472 + index) | 0x80) << 8),
    palette,
  };
}

export const CHAPTERS = [0, 1, 2, 3, 4].map(chapter);

/**
 * The background tiles, unpacked as `$FCE7` does into `$1000`- (the PPU's background half): a control
 * byte c, then
 *   c & $80        7 bytes: for bits 6..0 of c, 1 = the next byte of the stream, 0 = a fill byte
 *                  (the byte right after c)
 *   c & $40        c & $3F bytes copied
 *   c = 0          a 16-bit count (low, high), then the byte to repeat
 *   else           c times the next byte
 * until the stream reaches the end pointer. Returns 4 KB (the rest zero, as CHR RAM after the clear).
 */
export function unpackChr(c: Chapter): Uint8Array {
  const out = new Uint8Array(0x1000);
  let n = 0;
  let p = c.chrStart;
  const next = () => bankByte(c.bank, p++);
  const put = (v: number) => {
    if (n < out.length) out[n] = v;
    n++;
  };
  while (p < c.chrEnd) {
    const k = next();
    if (k & 0x80) {
      const fill = next();
      for (let bit = 6; bit >= 0; bit--) put((k >> bit) & 1 ? next() : fill);
    } else if (k & 0x40) {
      for (let i = 0; i < (k & 0x3f); i++) put(next());
    } else {
      let count = k;
      if (k === 0) {
        count = next();
        count |= next() << 8;
      }
      const v = next();
      for (let i = 0; i < count; i++) put(v);
    }
  }
  return out;
}

export interface MapData {
  /** In tiles (8 px). */
  w: number;
  h: number;
  /** Tile numbers ($1000-based), row by row. */
  tiles: Uint8Array;
  /** The palette (0-3) of each tile. */
  pal: Uint8Array;
  /** The metatile number of each 16-px block, row by row (COLS × ROWS). */
  blocks: Uint8Array;
}

/** The metatile number at block (bx, by). */
export const blockAt = (c: Chapter, bx: number, by: number) => bankByte(c.bank, c.map + by * COLS + bx);

/** The palette of block (bx, by) from the attribute map (see the header: per page of 15 rows). */
export function blockPalette(c: Chapter, bx: number, by: number) {
  const page = Math.floor(by / PAGE_ROWS);
  const r = by % PAGE_ROWS;
  const byte = bankByte(c.bank, c.attributes + (page * 8 + (r >> 1)) * (COLS / 2) + (bx >> 1));
  return (byte >> (((r & 1) << 2) | ((bx & 1) << 1))) & 3;
}

export function decodeMap(c: Chapter): MapData {
  const w = COLS * 2;
  const h = ROWS * 2;
  const tiles = new Uint8Array(w * h);
  const pal = new Uint8Array(w * h);
  const blocks = new Uint8Array(COLS * ROWS);
  const [tl, tr, bl, br] = c.metatiles;
  for (let by = 0; by < ROWS; by++)
    for (let bx = 0; bx < COLS; bx++) {
      const b = blockAt(c, bx, by);
      blocks[by * COLS + bx] = b;
      const g = blockPalette(c, bx, by);
      const at = (by * 2) * w + bx * 2;
      tiles[at] = b6(tl + b);
      tiles[at + w] = b6(bl + b);
      tiles[at + 1] = b6(tr + b);
      tiles[at + w + 1] = b6(br + b);
      pal[at] = pal[at + 1] = pal[at + w] = pal[at + w + 1] = g;
    }
  return { w, h, tiles, pal, blocks };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = (n: number) => '$' + n.toString(16).toUpperCase();
  for (const c of CHAPTERS)
    console.log(
      `$37=${c.index} ${c.title}: bank ${c.bank}, map ${h(c.map)}, attributes ${h(c.attributes)}, ${c.metatileCount} metatiles at ${c.metatiles.map(h).join(' ')}, CHR ${h(c.chrStart)}-${h(c.chrEnd)}, palette ${c.palette.map((v) => v.toString(16).padStart(2, '0')).join(' ')}`,
    );
}
