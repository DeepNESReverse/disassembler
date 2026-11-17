/**
 * A map of Bart vs. the World as the cartridge holds it (STATUS §4), read the way the game's map
 * loader (`$C021`), its column builders (`$C900`/`$C960`, through `$C85A` + `$C89A`) and its
 * attribute builder (`$CA97`) read it.
 *
 * The map is `$0692` (the loader) / `$06CD` (`$CC4F`, the data bank): 23 maps, 0-$16. Per map, in
 * the fixed bank (PRG $3C000 = CPU $C000):
 *   $C133,X  & $1F: the background's CHR, 4 KB = 1 KB banks 4n…4n+3 (`$C009` → `$042E-$0431`)
 *   $C14A,X  the 16 KB PRG bank at $8000-$BFFF the map's data is in (`$C006`: R6 = 2n, R7 = 2n+1)
 *   $C161,X  flags → `$06F6`; bit 7: wide screens (2 bytes a column, column numbers to 511)
 *   $C178,X / $C18F,X  the CPU address of the map's data block in that bank
 *
 * The data block, in order (the loader's pointers):
 *   +0        n - 1: the number of metatiles less one
 *   +1        $B0: the metatiles' top-left tiles (n bytes)
 *   then      $B2 top-right, $B4 bottom-left, $B6 bottom-right, $B8 attributes (palette in bits
 *             6-7), each n bytes
 *   then      $BA: 16 bytes of palette (copied to `$0400-$040F`)
 *   then      $BC: a word w (from $BC: where the columns start), a word not read here, then the
 *             screens — 16 column numbers a screen (32 bytes, low/high, when wide)
 *   $BC + w   $C0: a word v, then the columns — 15 metatiles each, top to bottom
 *   $C0+v+2   $BE: width and height in screens (`$06D4`, `$06D5`), then the screen map, row by row
 * A screen is 256 × 240 px: 16 columns of 15 metatiles of 16 × 16 px.
 */
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

const cart = parseRom(romFile());
export const prg = cart.prg;
export const chr = cart.chr;

export const MAPS = 23;
const fixed = (cpu: number) => 0x3c000 + (cpu - 0xc000);

export interface MapData {
  map: number;
  /** The background's first 1 KB CHR bank (4 in a row). */
  chrBank: number;
  /** The 16 KB PRG bank the data is in. */
  prgBank: number;
  wide: boolean;
  /** PRG offset of the data block. */
  at: number;
  metatiles: number;
  /** PRG offsets of the TL, TR, BL, BR tile tables and the attributes. */
  tables: number[];
  palette: number[];
  /** PRG offsets of the first screen and the first column. */
  screensAt: number;
  columnsAt: number;
  /** In screens. */
  width: number;
  height: number;
  screenMap: number[];
  /** The word after the columns' offset, not read by the loader. */
  unknown: number;
}

export function mapData(map: number): MapData {
  const chrBank = (prg[fixed(0xc133) + map] & 0x1f) * 4;
  const prgBank = prg[fixed(0xc14a) + map];
  const wide = (prg[fixed(0xc161) + map] & 0x80) !== 0;
  const cpu = prg[fixed(0xc178) + map] | (prg[fixed(0xc18f) + map] << 8);
  const off = (c: number) => prgBank * 0x4000 + (c - 0x8000);
  const word = (o: number) => prg[o] | (prg[o + 1] << 8);
  const at = off(cpu);
  const n = prg[at] + 1;
  const tables = [0, 1, 2, 3, 4].map((k) => at + 1 + k * n);
  const pal = at + 1 + 5 * n;
  const bc = pal + 16;
  const c0 = bc + word(bc);
  const be = c0 + word(c0) + 2;
  const width = prg[be];
  const height = prg[be + 1];
  return {
    map, chrBank, prgBank, wide, at, metatiles: n, tables,
    palette: [...prg.subarray(pal, pal + 16)],
    screensAt: bc + 4,
    columnsAt: c0 + 2,
    width, height,
    screenMap: [...prg.subarray(be + 2, be + 2 + width * height)],
    unknown: word(bc + 2),
  };
}

/** The column number at screen column cx (0-15) of screen `screen`. */
export function columnOf(d: MapData, screen: number, cx: number): number {
  if (!d.wide) return prg[d.screensAt + screen * 16 + cx];
  const o = d.screensAt + screen * 32 + cx * 2;
  return prg[o] + (prg[o + 1] ? 256 : 0);
}

/** The metatile at metatile column mx, row my of the whole map. */
export function metatileAt(d: MapData, mx: number, my: number): number {
  const sx = mx >> 4;
  const sy = Math.floor(my / 15);
  const screen = d.screenMap[sy * d.width + sx];
  const column = columnOf(d, screen, mx & 15);
  return prg[d.columnsAt + column * 15 + (my % 15)];
}

/** The tile number and palette at tile (tx, ty) of the whole map. */
export function tileAt(d: MapData, tx: number, ty: number): { tile: number; palette: number } {
  const m = metatileAt(d, tx >> 1, ty >> 1);
  const tile = prg[d.tables[((ty & 1) << 1) | (tx & 1)] + m];
  return { tile, palette: prg[d.tables[4] + m] >> 6 };
}
