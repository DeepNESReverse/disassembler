/**
 * A zone of Chip 'n Dale Rescue Rangers as the cartridge holds it (STATUS §4).
 *
 * - Per zone `z` (the cell `$31`, 0-10 = zones 0, A … J), tables in the fixed bank:
 *   `$E287/$E296` the screen grid (`$32`), `$E2A5/$E2B4` a flag per grid cell (`$34`),
 *   `$E21E` the grid's width - 1 (`$2C`), `$E1F1` the tile set (`$36`, a 16 KB PRG bank),
 *   `$E200` the first grid cell (`$22`), `$E24B` the first palette, `$E23C` the background's CHR
 *   bank (`$1B`, low 5 bits: 4 KB at PPU $1000).
 * - A grid cell holds a screen number (0 = none). Screen `s` is 64 bytes at `$7FC0 + 64 s` in PRG
 *   bank 0 (tile sets 0-5) or 1 (6) (`$E01B`, `$E06B`): 8 × 8 macro numbers, rows top down; the
 *   eighth row is half shown (a screen is 240 px).
 * - Macro `m`: 4 block numbers at `$B6E0 + 4 m` of the tile set's bank (top-left, top-right,
 *   bottom-left, bottom-right; `$DFAA`, `$E04F`).
 * - Block `b`: tiles `$BAE0/$BBE0/$BCE0/$BDE0 + b` (top-left, top-right, bottom-left, bottom-right),
 *   and `$BEE0 + b`: the palette in the low two bits (`$DFD8-$DFE5` → the attribute byte `$10`),
 *   the block's kind in the high nibble (`$DFAD-$DFD3` → `$11/$12`).
 * - A flag's low five bits, when not 0, are a transition (`$E590`): its entry in the tables at
 *   `$E662 + X` (the grid cell it leads to), `$E6C2` (background CHR), `$E6DA` (palette) … Entry
 *   `$18` reads one past the 24-byte tables (the boss rooms).
 */
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

export const cart = parseRom(romFile());
export const prg = cart.prg;
export const chr = cart.chr;
/** A byte of the fixed bank (`$C000-$FFFF` = PRG bank 7). */
export const fixed = (a: number) => prg[0x1c000 + (a - 0xc000)];
/** A byte at CPU `a` ($8000-$BFFF) with 16 KB bank `bank` there. */
export const banked = (bank: number, a: number) => prg[bank * 0x4000 + (a - 0x8000)];

export const ZONE_NAMES = ['0', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
export const ZONES = 11;

export interface Transition {
  /** The flag's low five bits. */
  x: number;
  /** The grid cell it leads to (`$22`). */
  to: number;
  palette: number;
  /** The background's 4 KB CHR bank (`$1B & $1F`). */
  bgChr: number;
}

export interface Zone {
  z: number;
  name: string;
  /** Grid width in screens. */
  cols: number;
  rows: number;
  /** Screen number per grid cell (0 = none). */
  grid: number[];
  /** The flag byte per grid cell. */
  flags: number[];
  /** The tile set: the PRG bank of the macros and blocks. */
  set: number;
  /** The PRG bank of the screens. */
  screenBank: number;
  start: number;
  palette: number;
  bgChr: number;
}

const word = (lo: number, hi: number, z: number) => fixed(lo + z) | (fixed(hi + z) << 8);

export function transition(x: number): Transition {
  return { x, to: fixed(0xe662 + x), palette: fixed(0xe6da + x), bgChr: fixed(0xe6c2 + x) & 0x1f };
}

export function zone(z: number): Zone {
  const g = word(0xe287, 0xe296, z);
  const f = word(0xe2a5, 0xe2b4, z);
  const cols = fixed(0xe21e + z) + 1;
  const n = word(0xe287, 0xe296, z + 1) - g;
  const grid = Array.from({ length: n }, (_, i) => fixed(g + i));
  const flags = Array.from({ length: n }, (_, i) => fixed(f + i));
  const set = fixed(0xe1f1 + z);
  return {
    z,
    name: ZONE_NAMES[z],
    cols,
    rows: Math.ceil(n / cols),
    grid,
    flags,
    set,
    screenBank: set < 6 ? 0 : 1,
    start: fixed(0xe200 + z),
    palette: fixed(0xe24b + z),
    bgChr: fixed(0xe23c + z) & 0x1f,
  };
}

/** The 4 block numbers of macro `m` in tile set `set`. */
export const macro = (set: number, m: number) => [0, 1, 2, 3].map((i) => banked(set, 0xb6e0 + 4 * m + i));

/** Block `b`'s four tiles (TL, TR, BL, BR), its palette and its kind. */
export function block(set: number, b: number) {
  const tiles = [0xbae0, 0xbbe0, 0xbce0, 0xbde0].map((t) => banked(set, t + b));
  const attr = banked(set, 0xbee0 + b);
  return { tiles, palette: attr & 3, kind: attr >> 4, attr };
}

/** The 64 macro numbers of screen `s`. */
export const screen = (zn: Zone, s: number) =>
  Array.from({ length: 64 }, (_, i) => banked(zn.screenBank, 0x7fc0 + 64 * s + i));

/**
 * The tile at tile column `tx`, row `ty` of the grid cell `cell` (32 × 30 tiles a screen), with its
 * palette, or undefined where the cell is empty.
 */
export function tileOf(zn: Zone, cell: number, tx: number, ty: number) {
  const s = zn.grid[cell];
  if (!s) return undefined;
  const m = banked(zn.screenBank, 0x7fc0 + 64 * s + (ty >> 2) * 8 + (tx >> 2));
  const b = banked(zn.set, 0xb6e0 + 4 * m + ((ty >> 1) & 1) * 2 + ((tx >> 1) & 1));
  const t = banked(zn.set, [0xbae0, 0xbbe0, 0xbce0, 0xbde0][(ty & 1) * 2 + (tx & 1)] + b);
  const attr = banked(zn.set, 0xbee0 + b);
  // The palette is the low two bits ($DFD8-$DFE5 shift them into the attribute byte `$10`); the
  // high nibble goes to `$11/$12`, the blocks' kinds (src/experiments/attr-probe.ts).
  return { tile: t, palette: attr & 3, block: b, kind: attr >> 4 };
}

/** The tile at world tile (wx, wy) of the zone's grid (a screen is 32 × 30 tiles). */
export function tileAt(zn: Zone, wx: number, wy: number) {
  const cx = Math.floor(wx / 32);
  const cy = Math.floor(wy / 30);
  if (cx < 0 || cy < 0 || cx >= zn.cols || cy >= zn.rows) return undefined;
  return tileOf(zn, cy * zn.cols + cx, wx - cx * 32, wy - cy * 30);
}

/** The transitions of a zone's flags, by grid cell. */
export function transitionsOf(zn: Zone): Map<number, Transition> {
  const out = new Map<number, Transition>();
  zn.flags.forEach((f, i) => {
    if (f & 0x1f) out.set(i, transition(f & 0x1f));
  });
  return out;
}

/**
 * Whether the game is in a zone's play: `$31` a zone whose bit in the cleared set `$38/$39` is not
 * yet set (STATUS §2). After zone G is cleared `$31` is G again for the scene where Gadget joins
 * (frames 21 948-22 891), and after J for the ending.
 */
export function inPlay(ram: Uint8Array): boolean {
  const z = ram[0x31];
  if (z >= ZONES) return false;
  const cleared = ram[0x38] | (ram[0x39] << 8);
  return (cleared & (1 << z)) === 0;
}
