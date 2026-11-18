/**
 * A scene of TMNT II as the cartridge holds it (STATUS §4), read the way the scene setup
 * (`$DDBB`-`$DE4F`), the screen pick (`$8484`-`$84A6`) and the block builder (`$DE9D`) read it.
 *
 * All the tables but the layouts and the blocks are in the fixed bank (CPU $E000 = PRG $3E000):
 *   `$ECE8` + 2 × scene  the scene's header: 3 bytes (to `$9E`, `$9F`, `$99`; byte 2 the screens'
 *                        count), then one byte a screen, its number (`$DE43`: Y = `$B4` + `$0607` + 3)
 *   `$EDD6` + 2 × screen the screen's layout: 8 blocks a row, 6 rows (`$DE9D`: Y = 8 × `$9D` + `$9C`)
 *   `$EEB0` + scene      the scene's block set k; `$EEBC` + 4 × k: the blocks' tiles (`$9A`, 16 a block,
 *                        4 rows of 4, `$DF1D`) and the blocks' attributes (`$76`, a byte a block)
 * The layouts, tiles and attributes lie in the 16 KB at CPU $8000 (`BANK`: PRG $0C000 or $1C000,
 * src/experiments/builder-log.ts).
 *
 * A block is 32 × 32 px. The field is nametable rows 6-29 (`$E02A`: y 48-239), so a block's top half
 * shares an attribute byte with the block above: its attribute byte's low nibble is the top half's
 * two palettes (bits 0-1 left, 2-3 right), the high nibble the bottom half's (`$DF5A`-`$DF73`, written
 * by the NMI's `$CD34` into the two attribute bytes it straddles).
 *
 * The list is a grid, `$99` (header byte 2) screens a row (`$843B`-`$8499`: Y = `$B4` + `$97` + 3 +
 * row × `$99`, the row `$82` and the carry of the block row): screen (k, j) lies at x = 256 k,
 * y = 192 j; number 0 is no screen. Only the street (scene 2) goes down: its vertical camera is
 * 192 × `$82` + `$81` (0-385 over the run, src/experiments/capture-camera.ts), three rows.
 */
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

export const prg = parseRom(romFile()).prg;
const fixed = (cpu: number) => prg[0x3e000 + (cpu - 0xe000)];
const fixedWord = (cpu: number) => fixed(cpu) | (fixed(cpu + 1) << 8);

export const SCENES = 12;
/** The PRG offset of the 16 KB at CPU $8000 while each scene plays (src/experiments/builder-log.ts). */
export const BANK = [0xc000, 0xc000, 0xc000, 0xc000, 0x1c000, 0xc000, 0xc000, 0xc000, 0x1c000, 0x1c000, 0x1c000, 0x1c000];
/** The field's first screen line (nametable row 6). */
export const TOP = 48;
export const FIELD = 192;

/** Rows of the grid the camera reaches (the street goes down two rows and a pixel). */
export const ROWS: Record<number, number> = { 2: 3 };

export interface Scene {
  n: number;
  /** The header's first three bytes (`$9E`, `$9F`, `$99`). */
  head: number[];
  /** Screens a row (`$99`) and rows. */
  cols: number;
  rows: number;
  /** The screen numbers of the grid, row after row (0: none). */
  screens: number[];
  /** PRG offsets of each screen's layout (-1: none), of the blocks' tiles and attributes. */
  layouts: number[];
  tiles: number;
  attrs: number;
  width: number;
  height: number;
}

const inBank = (n: number, cpu: number) => BANK[n] + (cpu - 0x8000);

export function header(n: number): { at: number; head: number[]; list: number[] } {
  const at = fixedWord(0xece8 + 2 * n);
  const head = [fixed(at), fixed(at + 1), fixed(at + 2)];
  const list: number[] = [];
  for (let i = 0; i < head[2] * (ROWS[n] ?? 1); i++) list.push(fixed(at + 3 + i));
  return { at, head, list };
}

/** The PRG offset of screen number `s`'s layout in scene `n`'s bank. */
export const layoutOf = (n: number, s: number) => inBank(n, fixedWord(0xedd6 + 2 * s));

export function scene(n: number, screens?: number[]): Scene {
  const h = header(n);
  const list = screens ?? h.list;
  const set = fixed(0xeeb0 + n);
  const cols = screens ? list.length : h.head[2];
  const rows = screens ? 1 : (ROWS[n] ?? 1);
  return {
    n,
    head: h.head,
    cols,
    rows,
    screens: list,
    layouts: list.map((s) => (s ? layoutOf(n, s) : -1)),
    tiles: inBank(n, fixedWord(0xeebc + 4 * set)),
    attrs: inBank(n, fixedWord(0xeebe + 4 * set)),
    width: cols * 256,
    height: rows * FIELD,
  };
}

/** The block at block column `bx`, block row `by` (6 a screen row). */
export function blockAt(s: Scene, bx: number, by: number): number | undefined {
  const k = bx >> 3;
  const j = Math.floor(by / 6);
  if (k < 0 || k >= s.cols || j < 0 || j >= s.rows) return undefined;
  const layout = s.layouts[j * s.cols + k];
  if (layout < 0) return undefined;
  return prg[layout + (by % 6) * 8 + (bx & 7)];
}

/** Tile (tx, ty) of the scene's map: its tile number and palette. */
export function tileAt(s: Scene, tx: number, ty: number): { tile: number; palette: number } | undefined {
  const block = blockAt(s, tx >> 2, ty >> 2);
  if (block === undefined) return undefined;
  const tile = prg[s.tiles + block * 16 + (ty & 3) * 4 + (tx & 3)];
  const attr = prg[s.attrs + block];
  const nibble = (ty & 3) < 2 ? attr & 15 : attr >> 4;
  return { tile, palette: (nibble >> (tx & 2)) & 3 };
}
