/**
 * Where an area's background lies in the cartridge (STATUS §4), as the game's column builder reads it
 * (fixed bank, `$C12D`-`$C2C7`; the screen lookup `$C828`-`$C929`). The engine is Double Dragon II's
 * with other addresses, proved here on this cartridge:
 *
 * - `$F3` is the area (0-14, STATUS §2). `$C8AB + 2 × area` points at the area's screen list in the
 *   fixed bank: a byte a 256 × 240 px page, four pages a row (`$C83C`: the page row is the map y / 240,
 *   × 4, + the camera's x high byte), page row 0 the bottom one (the camera's y counts up, `$8D`).
 * - A page's byte is a screen number n. If the flag `$35` has bit 3 and the byte at `$C92A + n` is not
 *   0, the screen is n + 1 instead (`$C8FE`): a second look of the same place (STATUS §4).
 * - The screen's record is 8 bytes at `$C966 + 8 × n` (`$C910`-`$C927`): 0-1 the row table, 2-3 the
 *   attribute table, 4 (not read by the builder), 5-6 the two 2 KB CHR banks of the background (MMC3
 *   R0/R1 → `$04EE/$04EF`, `$FED7`; the background is at `$0000`), 7 the PRG bank pair the tables lie
 *   in (`$FF1B`: R6 = 2n at `$8000`, R7 = 2n + 1 at `$A000`).
 * - The row table is 30 pointers, one a tile row of the page; a row is 32 tile bytes, one a column.
 *   Rows are shared between screens (the same pointer, the same bytes).
 */
import { romFile } from './rom.ts';
import { unpackSpecial } from './special.ts';

const file = romFile();
export const PRG = file.subarray(16, 16 + file[4] * 0x4000);
export const CHR = file.subarray(16 + file[4] * 0x4000);
/** A CPU address in the fixed bank (`$C000-$FFFF`, the last 16 KB) as a byte. */
export const fixed = (a: number) => PRG[PRG.length - 0x4000 + (a - 0xc000)];
const fixedWord = (a: number) => fixed(a) | (fixed(a + 1) << 8);

export const AREA_TABLE = 0xc8ab;
export const RECORDS = 0xc966;
export const ALT_TABLE = 0xc92a;
export const AREAS = 15;

export interface Screen {
  screen: number;
  rows: number;
  attributes: number;
  /** Record byte 4. */
  look: number;
  /** The four 1 KB background banks (R0, R0 + 1, R1, R1 + 1). */
  chr: number[];
  bank: number;
}

export function screen(n: number): Screen {
  const o = RECORDS + 8 * n;
  const r = [...Array(8)].map((_, k) => fixed(o + k));
  return {
    screen: n,
    rows: r[0] | (r[1] << 8),
    attributes: r[2] | (r[3] << 8),
    look: r[4],
    chr: [r[5] & 0xfe, (r[5] & 0xfe) + 1, r[6] & 0xfe, (r[6] & 0xfe) + 1],
    bank: r[7],
  };
}

/** The screen the game draws for list byte n: n + 1 when `$35` bit 3 is set and n has a second look. */
export const screenFor = (n: number, flag35 = 0) => (flag35 & 8 && fixed(ALT_TABLE + n) ? n + 1 : n);
export const hasAlt = (n: number) => fixed(ALT_TABLE + n) !== 0;

/** A CPU address `$8000-$BFFF` under the screen's bank pair, as a PRG offset. */
export const prgOf = (bank: number, a: number) => (2 * bank + (a >= 0xa000 ? 1 : 0)) * 0x2000 + (a & 0x1fff);

/** The area's screen list as the game reads it (a byte a page, four a row). */
export function areaPages(area: number, count: number): number[] {
  const at = fixedWord(AREA_TABLE + 2 * area);
  return [...Array(count)].map((_, k) => fixed(at + k));
}

/** The tile at column `c` (0-31), row `r` (0-29) of a screen: row pointer `row(r)`, its byte c. */
export function tileOf(s: Screen, c: number, r: number, rowIndex = (r: number) => r): number {
  if (isSpecial(s)) return specialPage(s.screen)[0x800 + r * 32 + c];
  const p = prgOf(s.bank, s.rows + 2 * rowIndex(r));
  const row = PRG[p] | (PRG[p + 1] << 8);
  return PRG[prgOf(s.bank, row + c)];
}

/** The attribute table's byte `i` (0-63) of a screen. */
export const attributeByte = (s: Screen, i: number) =>
  isSpecial(s) ? specialPage(s.screen)[0x800 + 0x3c0 + i] : PRG[prgOf(s.bank, s.attributes + i)];

/** An area's pages: `cols` × `rows`, page row 0 the bottom one, four a row in the list. */
export interface AreaMap {
  area: number;
  cols: number;
  rows: number;
  /** Screen number per page, row 0 (the bottom) first, four a row; −1 where the list has no byte. */
  pages: number[];
}

/** The screen list's length per area: up to the next area's list (the last up to the code at `$C8FB`). */
export function listLength(area: number): number {
  const at = fixedWord(AREA_TABLE + 2 * area);
  const next = area < AREAS - 1 ? fixedWord(AREA_TABLE + 2 * area + 2) : 0xc8fb;
  return Math.max(1, next - at);
}

export function areaMap(area: number, flag35 = 0): AreaMap {
  const count = listLength(area);
  const at = fixedWord(AREA_TABLE + 2 * area);
  const cols = Math.min(4, count);
  const rows = Math.ceil(count / 4);
  const pages = [...Array(rows * 4)].map((_, k) => (k < count ? screenFor(fixed(at + k), flag35) : -1));
  return { area, cols, rows, pages };
}

/** A screen whose record is not a row table (record byte 7 ≥ 6: the packed stream of special.ts). */
export const isSpecial = (s: Screen) => s.bank >= 6;

/**
 * The tile at the area's tile column `tx`, tile row `ty` counted from the TOP of the drawn map (the
 * map's height is rows × 30 tiles), or −1 outside the list.
 */
export function areaTile(m: AreaMap, tx: number, ty: number): number {
  const pr = m.rows - 1 - Math.floor(ty / 30);
  const pc = tx >> 5;
  if (pr < 0 || pc > 3 || ty < 0 || tx < 0) return -1;
  const n = m.pages[pr * 4 + pc];
  if (n < 0) return -1;
  return tileOf(screen(n), tx & 31, ty % 30);
}

/** A special screen unpacked (special.ts), cached: its page lands at `$2800`. */
const specials = new Map<number, Uint8Array>();
export function specialPage(n: number): Uint8Array {
  if (!specials.has(n)) specials.set(n, unpackSpecial(n));
  return specials.get(n)!;
}

/** The palette quarter (0-3) of a tile, from the screen's attribute table. */
export function areaPalette(m: AreaMap, tx: number, ty: number): number {
  const pr = m.rows - 1 - Math.floor(ty / 30);
  const n = m.pages[pr * 4 + (tx >> 5)];
  if (n === undefined || n < 0) return 0;
  const s = screen(n);
  const r = ty % 30;
  const c = tx & 31;
  const b = attributeByte(s, (r >> 2) * 8 + (c >> 2));
  return (b >> ((((r >> 1) & 1) << 2) | (((c >> 1) & 1) << 1))) & 3;
}

/** The screen's background CHR banks (four 1 KB) for a page. */
export function pageChr(m: AreaMap, tx: number, ty: number): number[] {
  const pr = m.rows - 1 - Math.floor(ty / 30);
  const n = m.pages[pr * 4 + (tx >> 5)];
  return n === undefined || n < 0 ? [0, 1, 2, 3] : screen(n).chr;
}
