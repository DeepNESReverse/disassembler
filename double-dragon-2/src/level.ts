/**
 * Where an area's background lies in the cartridge (STATUS §4), as the game's column builder reads it
 * (fixed bank, `$C160`-`$C325`; the screen lookup `$C8AD`-`$C9D7`):
 *
 * - `$0422` is the area (0-14, STATUS §2). `$C933 + 2 × area` points at the area's screen list in the
 *   fixed bank: a byte a 256 × 240 px page, four pages a row (`$C8C4`: page row × 4 + the camera's
 *   x high byte), page rows top down.
 * - A page's byte is a screen number; the screen's record is 10 bytes at `$C9D8 + 10 × screen`
 *   (`$C997`): 0-1 the row table, 2-3 the attribute table, 4 → `$048F`, 5-8 the four 1 KB CHR banks of
 *   the background (MMC3 R2-R5, `$049C-$049F` → `$FEB4`), 9 the PRG bank pair the tables lie in
 *   (`$FF1D`: R6 = 2n at `$8000`, R7 = 2n + 1 at `$A000`).
 * - The row table is 30 pointers, one a tile row of the page; a row is 32 tile bytes, one a column.
 *   Rows are shared between screens (the same pointer, the same bytes): that is the packing.
 */
import { romFile } from './rom.ts';
import { unpackSpecial } from './special.ts';

const file = romFile();
export const PRG = file.subarray(16, 16 + file[4] * 0x4000);
export const CHR = file.subarray(16 + file[4] * 0x4000);
/** A CPU address in the fixed bank (`$C000-$FFFF`, the last 16 KB) as a byte. */
export const fixed = (a: number) => PRG[PRG.length - 0x4000 + (a - 0xc000)];
const fixedWord = (a: number) => fixed(a) | (fixed(a + 1) << 8);

export interface Screen {
  screen: number;
  rows: number;
  attributes: number;
  /** Record byte 4 (→ `$048F`). */
  look: number;
  chr: number[];
  bank: number;
}

export function screen(n: number): Screen {
  const o = 0xc9d8 + 10 * n;
  const r = [...Array(10)].map((_, k) => fixed(o + k));
  return { screen: n, rows: r[0] | (r[1] << 8), attributes: r[2] | (r[3] << 8), look: r[4], chr: r.slice(5, 9), bank: r[9] };
}

/** A CPU address `$8000-$BFFF` under the screen's bank pair, as a PRG offset. */
export const prgOf = (bank: number, a: number) => (2 * bank + (a >= 0xa000 ? 1 : 0)) * 0x2000 + (a & 0x1fff);

export const AREA_TABLE = 0xc933;

/** The area's screen list as the game reads it (a byte a page, four a row). */
export function areaPages(area: number, count: number): number[] {
  const at = fixedWord(AREA_TABLE + 2 * area);
  return [...Array(count)].map((_, k) => fixed(at + k));
}

/** The tile at column `c` (0-31), row `r` (0-29) of a screen: row pointer `row(r)`, its byte c. */
export function tileOf(s: Screen, c: number, r: number, rowIndex = (r: number) => r): number {
  const p = prgOf(s.bank, s.rows + 2 * rowIndex(r));
  const row = PRG[p] | (PRG[p + 1] << 8);
  return PRG[prgOf(s.bank, row + c)];
}

/** The attribute table's byte `i` (0-63) of a screen. */
export const attributeByte = (s: Screen, i: number) => PRG[prgOf(s.bank, s.attributes + i)];

/**
 * An area's pages as the camera can reach them: `cols` × `rows` pages, `rows` from the list's length
 * (four a row). The camera's y counts up (`$D2:$D3`, STATUS §4): page row 0 is the bottom one, and a
 * page's tile rows are top down.
 */
export interface AreaMap {
  area: number;
  cols: number;
  rows: number;
  /** Screen number per page, row 0 (the bottom) first, four a row; −1 where the list has no byte. */
  pages: number[];
}

/** The screen list's length per area: up to the next area's list (13 and 14 share one; 14 is 3 wide). */
export function areaMap(area: number): AreaMap {
  const at = fixedWord(AREA_TABLE + 2 * area);
  const next = area < 14 ? fixedWord(AREA_TABLE + 2 * area + 2) : at + 3;
  const count = area === 1 || area === 5 ? 8 : Math.max(1, next - at); // 1 and 5: entries 8-9 are event pages
  const cols = Math.min(4, count);
  const rows = Math.ceil(count / 4);
  const pages = [...Array(rows * 4)].map((_, k) => (k < count ? fixed(at + k) : -1));
  return { area, cols, rows, pages };
}

/** A screen whose record is not a row table (record byte 9 ≥ 6: the packed stream of special.ts, `$CD43`). */
export const isSpecial = (s: Screen) => s.bank >= 6;

/**
 * The tile at the area's tile column `tx`, tile row `ty` counted from the TOP of the drawn map (the
 * map's height is rows × 30 tiles), or −1 outside the list / on a special screen.
 */
export function areaTile(m: AreaMap, tx: number, ty: number): number {
  const pr = m.rows - 1 - Math.floor(ty / 30);
  const pc = tx >> 5;
  if (pr < 0 || pc > 3 || ty < 0 || tx < 0) return -1;
  const n = m.pages[pr * 4 + pc];
  if (n < 0) return -1;
  const s = screen(n);
  if (isSpecial(s)) return specialPage(n)[0x800 + (ty % 30) * 32 + (tx & 31)];
  return tileOf(s, tx & 31, ty % 30);
}

/** A special screen unpacked (special.ts), cached: its page lands at `$2800` (the camera's y 0 page). */
const specials = new Map<number, Uint8Array>();
export function specialPage(n: number): Uint8Array {
  if (!specials.has(n)) specials.set(n, unpackSpecial(n));
  return specials.get(n)!;
}

/** The palette quarter (0-3) of a tile, from the screen's attribute table: see STATUS §4. */
export function areaPalette(m: AreaMap, tx: number, ty: number): number {
  const pr = m.rows - 1 - Math.floor(ty / 30);
  const n = m.pages[pr * 4 + (tx >> 5)];
  if (n < 0) return 0;
  const s = screen(n);
  const r = ty % 30;
  const c = tx & 31;
  const b = isSpecial(s) ? specialPage(n)[0x800 + 0x3c0 + (r >> 2) * 8 + (c >> 2)] : attributeByte(s, (r >> 2) * 8 + (c >> 2));
  return (b >> ((((r >> 1) & 1) << 2) | (((c >> 1) & 1) << 1))) & 3;
}

/** The screen's background CHR banks (four 1 KB) for a page, as R2-R5. */
export function pageChr(m: AreaMap, tx: number, ty: number): number[] {
  const pr = m.rows - 1 - Math.floor(ty / 30);
  const n = m.pages[pr * 4 + (tx >> 5)];
  return n < 0 ? [0, 1, 2, 3] : screen(n).chr;
}

/**
 * Event pages (STATUS §4): an event script calls `$CF31` (the column pointer `$0644:$0645` = `$0400`)
 * and then `$CF3C` once a frame, which draws one more column with the camera's x high byte at 4 — the
 * screen list's entry after the row's fourth (index row × 4 + 4) — into the ring at that column's x
 * mod 256 (`src/experiments/extra-columns.ts`): area 1's chopper flying in (screen `$0A`, from frame
 * 6 247) and area 5's tank (screen `$1E`, from frame 18 869): both are the list's entry 9 (row 1 × 4 + 5),
 * the column x past `$0500` — the tank's tiles come from screen `$1E`'s rows (`column-origin.ts 18860
 * 18894 2001`). Those list bytes (entries 8 and 9) are not a page row.
 */
export const EVENT_PAGE: Record<number, number> = { 1: 0x0a, 5: 0x1e };
