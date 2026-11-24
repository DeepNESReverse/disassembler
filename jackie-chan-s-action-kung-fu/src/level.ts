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
  /** A horizontal page's blocks per column (`$5A`: 6, or 8 in the bonus stages) and its bytes (`$59`). */
  rows: number;
  pageBytes: number;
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
  /** A vertical piece: the first of a layout page's 32 tile rows the game shows (`FOLD_FROM`). */
  foldFrom?: number;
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
    rows: raw[16] || 6,
    pageBytes: raw[15] || 48,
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
  /** The block number per 32 × 32 cell (of the layout as stored: a vertical piece's unfolded). */
  blockAt: Uint16Array;
}

/**
 * How the game shows a vertical piece (src/experiments/vertical-fold.ts, runs/vertical-fold.txt):
 * a layout page is 8 rows of 32-px blocks, 32 tile rows, but the nametable's page is 30 rows and the
 * camera `$7B:$63` counts 240-px pages (`$63` runs 0-239). World row w (the field's line l lies at
 * y = `$7B`·240 + `$63` + l, give or take the line the picture lags: `verticalTop`) shows the layout's row floor(w / 30)·32 + k + w mod 30: each page
 * shows 30 of its rows from row k on, the other two are never on screen. k is 0 (rows 30-31 left
 * out: 07, 0a, 16-x, 17-x, 1d, 21, 25, 27, 27-2, 29 at 82-100 % of the field's tiles), 4 in area
 * $0A's climb (0b-3: 87 % against 56 % with k 0; check.ts: none of its 736 tiles differ on frame
 * 15 300, later the rising lava `$B6D4-$B6E9` draws over the field's lower rows).
 */
export const FOLD_FROM: Record<string, number> = { '0b-3': 4 };
/** The layout row a vertical piece's world row shows (see FOLD_FROM). */
export const foldRow = (w: number, k = 0) => Math.floor(w / 30) * 32 + k + (w % 30);
/**
 * A vertical piece's world rows the screen can show: those whose layout row is in its `pages`, down
 * to the field's bottom with the camera at its last: the camera stops at the last page's top (`$79`
 * · 240; every vertical piece's run reaches that + 192 and no further, visits.ts `reach`), so the
 * last page's lowest 48 px are never on screen (they drew black under area $0A part 2's lava).
 */
export const foldedRows = (pages: number, k = 0) => {
  let w = 0;
  while (foldRow(w, k) < pages * 32) w++;
  return Math.min(w, (pages - 1) * 30 + 24);
};
/**
 * World y of the field's top line in a vertical piece (see FOLD_FROM): the camera `$7B`·240 + `$63`
 * moved to the scroll the PPU drew line 0 with (`lineY0`: the picture is drawn with the frame
 * before's scroll, a line or so off the camera); without it, the camera's.
 */
/**
 * Vertical pieces whose field stays put whatever the camera says (by id: 'bottom' for the bottom
 * page, or a y), the scroll being an effect, not a move:
 * - area $16 part 2 (`1f-1`), the boss's arena, on area $16's last screen (part 3 begins with that
 *   screen, tile for tile). `$7B:$63` stays 0:0 through the fight with the bottom page on show (the
 *   nametable's 240 lines hold it there); after it the game scrolls the page down under a fixed floor
 *   band (line 191 from the other nametable) — the statue sinking into the ground, Jackie standing —
 *   and the camera counts that scroll, 240 → 1: read as the camera it was a lift up the arena's
 *   empty top page.
 * - area $20 (`0c`), the last boss, fought falling: the sky's top page goes round under Jackie (the
 *   camera 0 → ~170 and back, again and again) — read as the camera the fight rode up and down the
 *   sky. After the boss (past the TAS's end, src/experiments/fall-try.ts 59427 --stay) the camera
 *   goes on down the whole sky to its bottom (3:3) and area $21's garden follows.
 */
export const ARENAS = new Map<string, 'bottom' | number>([
  ['1f-1', 'bottom'],
  ['0c', 0],
]);
/**
 * An arena's last movie frame as one (by id): area $20's sky goes round for the last time 172 frames
 * past the TAS's end (src/experiments/fall-try.ts 59427 390 --every 1 --stay: the camera wraps
 * 232 → 0 every 30 frames, the last at +172); from frame 59599 it falls for real, down to 3:3, and
 * the field with it.
 */
export const ARENA_UNTIL: Record<string, number> = { '0c': 59598 };
/** The game played on past the TAS's last frame with no pad: the fall after the last boss, the
 * garden (area $21) and the credits, 10 045 frames, to the frame before the title comes back. */
export const ENDING_FRAMES = 10045;
/** An arena's field top (see ARENAS). */
export const arenaTop = (id: string, h: Header) => {
  const at = ARENAS.get(id)!;
  return at === 'bottom' ? 8 * foldedRows(h.lastPage + 1, h.foldFrom) - 192 : at;
};
export const verticalTop = (ram: Uint8Array, lineY0?: number) => {
  const cam = ram[0x7b] * 240 + ram[0x63];
  if (lineY0 === undefined) return cam;
  const d = (((lineY0 % 240) - (cam % 240)) % 240 + 360) % 240 - 120;
  return cam + d;
};

/**
 * The area whole. Horizontal: `pages` pages side by side, `$59` layout bytes each, column by column
 * (8 columns of `$5A` blocks: 6 under the status bar, 8 in the bonus stages). Vertical (`stack`):
 * rows of 8 blocks one under the other, 8 bytes a row, 8 rows (256 px) a page, shown 30 tile rows
 * a page as the game shows it (FOLD_FROM, STATUS §5).
 */
export function decodeMap(h: Header, pages: number, stack = false): MapData {
  const rows = stack ? 8 : h.rows;
  const bw = 8 * (stack ? 1 : pages);
  const bh = stack ? 8 * pages : rows;
  const w = bw * 4;
  const hh = bh * 4;
  const tiles = new Uint8Array(w * hh);
  const pal = new Uint8Array((w / 2) * (hh / 2));
  const blockAt = new Uint16Array(bw * bh);
  for (let bx = 0; bx < bw; bx++)
    for (let by = 0; by < bh; by++) {
      const at = stack ? by * 8 + bx : (bx >> 3) * h.pageBytes + (bx & 7) * rows + by;
      const b = areaByte(h, h.layout + at);
      blockAt[by * bw + bx] = b;
      for (let i = 0; i < 16; i++) tiles[(by * 4 + (i >> 2)) * w + bx * 4 + (i & 3)] = areaByte(h, h.blocks + 16 * b + i);
      const a = areaByte(h, h.attrs + b);
      for (let q = 0; q < 4; q++) pal[(by * 2 + (q >> 1)) * (w / 2) + bx * 2 + (q & 1)] = (a >> (2 * q)) & 3;
    }
  if (!stack) return { w, h: hh, tiles, pal, blockAt };
  // A vertical piece as the game shows it: 30 of each page's 32 tile rows (FOLD_FROM).
  const k = h.foldFrom ?? 0;
  const rowsShown = foldedRows(pages, k);
  const ft = new Uint8Array(w * rowsShown);
  const fp = new Uint8Array((w / 2) * Math.ceil(rowsShown / 2));
  for (let j = 0; j < rowsShown; j++) {
    const d = foldRow(j, k);
    ft.set(tiles.subarray(d * w, d * w + w), j * w);
    if (!(j & 1)) fp.set(pal.subarray((d >> 1) * (w / 2), (d >> 1) * (w / 2) + w / 2), (j >> 1) * (w / 2));
  }
  return { w, h: rowsShown, tiles: ft, pal: fp, blockAt };
}

/**
 * The areas whose layout the game switches midway (`$F2B8`, STATUS §4), by area cell, and the header
 * index their sections count from (`$0D` in area `$16`, else 1; the first switch takes base + 1,
 * `$0732` counting up). The five are the ones the run switches in (src/experiments/sections-run.ts).
 */
export const SECTION_AREAS = new Map([
  [0x0a, 1],
  [0x0e, 1],
  [0x0f, 1],
  [0x16, 0x0d],
  [0x1d, 1],
]);

/**
 * A section: a header of the area's bank (`$8003 + 2 i`) read at `$F2F5`: 0-1 the layout (`$21`),
 * 2-3 `$7D`, 4-5 `$8A`, 6-7 `$AC`, 8 `$AB` (bit 7: vertical), 9 `$B0`, 10 `$B2`, 11 `$B1`, 12 `$78`
 * (last page, horizontal), 13 `$7A`, 14 `$79` (last page, vertical), 15 `$7B`, 16 `$74`. The blocks,
 * their attributes, the CHR and the palette stay the area's.
 */
export function sections(area: Header, c5: number): Header[] {
  const base = SECTION_AREAS.get(c5);
  if (base === undefined) return [];
  const out: Header[] = [];
  for (let k = 1; k < 32; k++) {
    const at = word8(area.bank, 0x8003 + 2 * (base + k));
    if (at >> 8 === 0xff) break;
    const raw = Array.from({ length: 19 }, (_, i) => bank8(area.bank, at + i));
    const vertical = (raw[8] & 0x80) !== 0;
    out.push({
      ...area,
      at,
      index: base + k,
      layout: raw[0] | (raw[1] << 8),
      vertical,
      lastPage: vertical ? raw[14] : raw[12],
      startPage: vertical ? raw[15] : raw[13],
      startFine: 0,
      raw,
    });
  }
  return out;
}

/**
 * The two bonus stages that scroll (`$2A`, `$2B`) say 16 pages (`$78` = 15), but past the first
 * pages their layout runs into other data: the picture matches the map best taken modulo 2 pages
 * (`$2A`, 95.6 %) and 1 page (`$2B`, 86.6 %; src/experiments/bonus-check.ts, STATUS §7). Drawn that
 * long; how the game loops them is in the debt.
 */
export const LOOP_PAGES = new Map([
  [0x2a, 2],
  [0x2b, 1],
]);

/** A piece of the map: an area's own layout (`section` 0) or one of its sections (1…). */
export interface Piece {
  id: string;
  c5: number;
  section: number;
  h: Header;
}

/** Every area cell's pieces, the title (`$00`) and the cells whose entry has no header left out. */
export function pieces(): Piece[] {
  const out: Piece[] = [];
  const seen = new Set<string>();
  for (let c5 = 1; c5 < 0x31; c5++) {
    const e = entryOfArea(c5);
    const h = header(e);
    if (h.at < 0x8000 || e === 0x00 || e === 0x22) continue;
    const loop = LOOP_PAGES.get(c5);
    const list = [loop ? { ...h, lastPage: loop - 1 } : h, ...sections(h, c5)];
    list.forEach((s, k) => {
      const id = `${e.toString(16).padStart(2, '0')}${k ? `-${k}` : ''}`;
      if (seen.has(id)) return;
      seen.add(id);
      out.push({ id, c5, section: k, h: FOLD_FROM[id] !== undefined ? { ...s, foldFrom: FOLD_FROM[id] } : s });
    });
  }
  return out;
}
