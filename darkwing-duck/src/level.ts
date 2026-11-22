/**
 * A stage of Darkwing Duck (USA) as the cartridge holds it (STATUS §4). MMC1: 8 × 16 KB PRG, bank 7
 * fixed at `$C000` (control `$1E`: PRG mode 3, CHR in two 4 KB banks, vertical mirroring), 16 × 8 KB
 * CHR ROM (32 banks of 4 KB).
 *
 * - **The area** `$31` (0-6 the seven stages, 7-14 the title, the map and the other screens) picks a
 *   header from tables of the fixed bank (`$DD5D-$DDC5`): `$DF50/$DF60,X` the screen grid (`$32/$33`),
 *   `$DF70/$DF80,X` the screen flags (`$34/$35`), `$DEAA,X` the stage `$36` (the PRG bank of its
 *   blocks), `$DEB9,X` the first screen (`$22`), `$DEC8,X` its row (`$FB`), `$DED7,X` + 1 the grid's
 *   width (`$2E`), `$DEE6,X` the sprite CHR (`$1A`), `$DEF5,X` the background CHR (`$1B`: 4 KB bank
 *   `$1B & $1F`, NMI `$C050`), `$DF13,X` the music (`$D9`), `$DF04,X` the background palette (`$C2F9`:
 *   16 bytes at `$C35D + 16 p`), `$DF22,X` the sprites' (`$C319`).
 * - **The grid**: screen `i` (`$22`, the camera's) is byte `i` of the grid, `i` = row × width +
 *   column (`$DCA3 ADC $2E`, `$DC4A SBC #0`). 0 = none.
 * - **The flags** of screen `i` (`$34`): `$40` the screen scrolls across (`$DBD1`, `$DC1B`: the next
 *   screen right / this one left must have it); with bit 7 clear the low nibble moves the camera a
 *   screen down (1, `$DB37`, `$DC99`) or up (2, `$DB3B`, `$DCEC`); `$C1-$CF` odd marks a restart point
 *   (`$DB27` → `$6D`), even (`$C2`, `$C4` … `$CE`) the boss's door: `$EBD2` → `$5B` = flags & `$1F`,
 *   and `$CA6E` teleports through entry `$5B` of the table at `$E497` (`$E388`).
 * - **The teleport table** (`$E388`, entry X): `$E5E7,X` the stage, `$E497,X` the screen, `$E4C1,X`
 *   its row, `$E4EB,X` its column, `$E515/$E53F,X` the sprite and background CHR, `$E569,X` the
 *   background palette, `$E593,X` the sprites'. The boss rooms are entries 2, 4 … 14; the restart
 *   points 1, 3 … 13 (`$D461`: X = `$6D & $1F`).
 * - **A screen** `s` (`$EB27`): 64 macro numbers at `$8000 + 64 (s − 1)` of PRG bank 0 (stages 0-5)
 *   or 1 (stage 6, `$EAD7`), row by row (8 × 8 macros of 32 px; the eighth row's top half only,
 *   `$EAC4`: a screen is 256 × 240).
 * - **Macro** `m`: 4 blocks at `$B6E0 + 4 m` of the stage's bank (`$EAF7-$EB00`), in the order
 *   top-left, top-right, bottom-left, bottom-right (`$EB0B` = 0, 2, 8, 10 into the buffer `$0140`).
 * - **Block** `b`: tiles `$BAE0/$BBE0/$BCE0/$BDE0 + b` (TL, TR, BL, BR, `$EAA5-$EABA`), `$BEE0 + b`:
 *   the palette in bits 0-1 (`$EA94` → the attribute byte `$10`), the collision in the high and low
 *   nibbles (`$EA75-$EA8F` → `$11/$12`).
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

/** The stages by `$31`/`$36` (0-6), named by what they show and the boss of their last room (STATUS §4). */
export const STAGE_NAMES = [
  'The Bridge (Quackerjack)',
  'The City (Wolfduck)',
  'The Sewers (Liquidator)',
  'The Tower (Megavolt)',
  'The Woods (Bushroot)',
  'The Harbour (Moliarty)',
  'The Ship and the Fortress (Steelbeak)',
];
export const STAGES = 7;

export interface Header {
  area: number;
  stage: number;
  grid: number;
  flags: number;
  width: number;
  start: number;
  startRow: number;
  spriteChr: number;
  bgChr: number;
  music: number;
  bgPalette: number;
  spritePalette: number;
}

/** Area `x`'s header (`$DD5D-$DDC5`). */
export function header(x: number): Header {
  return {
    area: x,
    stage: fixed(0xdeaa + x),
    grid: fixed(0xdf50 + x) | (fixed(0xdf60 + x) << 8),
    flags: fixed(0xdf70 + x) | (fixed(0xdf80 + x) << 8),
    width: fixed(0xded7 + x) + 1,
    start: fixed(0xdeb9 + x),
    startRow: fixed(0xdec8 + x),
    spriteChr: fixed(0xdee6 + x) & 0x1f,
    bgChr: fixed(0xdef5 + x) & 0x1f,
    music: fixed(0xdf13 + x),
    bgPalette: fixed(0xdf04 + x),
    spritePalette: fixed(0xdf22 + x),
  };
}

export interface Teleport {
  entry: number;
  stage: number;
  screen: number;
  row: number;
  col: number;
  spriteChr: number;
  bgChr: number;
  bgPalette: number;
  spritePalette: number;
}

/** Entry `x` of the teleport table (`$E388`). */
export function teleport(x: number): Teleport {
  return {
    entry: x,
    stage: fixed(0xe5e7 + x),
    screen: fixed(0xe497 + x),
    row: fixed(0xe4c1 + x),
    col: fixed(0xe4eb + x),
    spriteChr: fixed(0xe515 + x) & 0x1f,
    bgChr: fixed(0xe53f + x) & 0x1f,
    bgPalette: fixed(0xe569 + x),
    spritePalette: fixed(0xe593 + x),
  };
}

/** One screen of a stage's map. */
export interface Cell {
  /** The grid index (row × width + column). */
  i: number;
  col: number;
  row: number;
  /** The screen number (the grid's byte). */
  screen: number;
  flags: number;
  /** The bank of its macros and blocks (the stage, or the teleport's). */
  set: number;
  /** The PRG bank of its 64 macro numbers. */
  layoutBank: number;
  bgChr: number;
  bgPalette: number;
  /** How the cartridge reaches it: the grid's scroll, or a boss door (teleport entry). */
  via: 'scroll' | 'door';
  door?: number;
}

export interface Stage {
  stage: number;
  name: string;
  head: Header;
  cols: number;
  rows: number;
  cells: Cell[];
}

const layoutBankOf = (stage: number) => (stage < 6 ? 0 : 1);

/**
 * The stage's background palette on screen `s`, as `$EDF1` sets it (the routine per area run every
 * frame, `$CA79`): the screen number picks the palette, the header's otherwise. The two colour
 * changes it makes in place (the Woods' `$030D-$030F` = 30 2C 21) are returned as `mod`.
 */
export function paletteOf(stage: number, s: number): { p: number; mod?: number[] } {
  const h = header(stage);
  switch (stage) {
    case 1: // $EE2D: < $25 → 1, $25-$27 → 2 (3 from the screen's right edge), $28-$29 → 3; the rest keep 3
      return { p: s < 0x25 ? 1 : s < 0x28 ? 2 : 3 };
    case 2: // $EE71: $47 (camera at its left) → $11; $4B going down, $43 going down → 4
      return { p: s >= 0x47 && s <= 0x4b ? 0x11 : 4 };
    case 3: // $EEB8: < $69 → 5, $69-$6A → 6; the rest keep 6
      return { p: s < 0x69 ? 5 : 6 };
    case 4: // $EEEA: < $88 → 7; $8A from x $9C … $93: 30 2C 21 at $030D; $94 → 7 again
      return s >= 0x8a && s <= 0x93 ? { p: 7, mod: [0x30, 0x2c, 0x21] } : { p: 7 };
    case 6: // $EF76: screen 4 from x $A0 and every later one → $17, else 9
      return { p: s >= 5 && s !== 0x98 ? 0x17 : 9 };
    default:
      return { p: h.bgPalette };
  }
}

/** The 16 colours of background palette `p` (`$C35D + 16 p`), with a `mod` of colours 13-15. */
export function palette(p: number, mod?: number[]): number[] {
  const out = Array.from({ length: 16 }, (_, k) => fixed(0xc35d + 16 * p + k));
  if (mod) out.splice(13, 3, ...mod);
  return out;
}

/**
 * The stage's screens: every cell the camera can reach from the first one by the flags' rules
 * (`$DBCE` right, `$DC19` left, `$DC6E` down, `$DCC4` up), then the boss room behind the door.
 */
export function stage(st: number): Stage {
  const h = header(st);
  const g = (i: number) => (i < 0 ? 0 : fixed(h.grid + i));
  const f = (i: number) => (i < 0 ? 0 : fixed(h.flags + i));
  const W = h.width;
  const cells = new Map<number, Cell>();
  const todo = [h.start];
  const add = (i: number, via: Cell['via'], tp?: Teleport) => {
    if (cells.has(i)) return;
    const s = g(i);
    const set = tp ? tp.stage : st;
    const pal = tp ? { p: tp.bgPalette } : paletteOf(st, s);
    cells.set(i, {
      i,
      col: i % W,
      row: Math.floor(i / W),
      screen: s,
      flags: f(i),
      set,
      layoutBank: layoutBankOf(set),
      bgChr: tp ? tp.bgChr : h.bgChr,
      bgPalette: pal.p,
      via,
      door: tp?.entry,
    });
    if (via === 'scroll') todo.push(i);
  };
  add(h.start, 'scroll');
  todo.length = 0;
  todo.push(h.start);
  const doors: number[] = [];
  while (todo.length) {
    const i = todo.pop()!;
    const fl = f(i);
    if (f(i + 1) & 0x40 && g(i + 1) && (i + 1) % W !== 0) add(i + 1, 'scroll');
    if (fl & 0x40 && g(i - 1) && i % W !== 0) add(i - 1, 'scroll');
    if (!(fl & 0x80) && (fl & 15) === 1 && g(i + W) && openBottom(cells.get(i)!)) add(i + W, 'scroll');
    if (!(fl & 0x80) && (fl & 15) === 2 && g(i - W)) add(i - W, 'scroll');
    if ((fl & 0xcf) >= 0xc1 && !(fl & 1)) doors.push(fl & 0x1f);
  }
  for (const d of doors) {
    const tp = teleport(d);
    add(tp.screen, 'door', tp);
  }
  const list = [...cells.values()];
  const cols = Math.max(...list.map((c) => c.col)) + 1;
  const rows = Math.max(...list.map((c) => c.row)) + 1;
  return { stage: st, name: STAGE_NAMES[st], head: h, cols, rows, cells: list };
}

/**
 * Whether the player can fall out of a cell's bottom: the down move (`$DB6D`) starts only when the
 * player is below the camera by `$E8` (`$DB7A-$DB82`), so the screen's last block row (tile rows
 * 28-29) needs a block whose collision kind (`$BEE0 + b` >> 4) is not 3, the wall. Every down move of
 * the run has one (the Woods' `$90` falls through kinds 7 and 8; STATUS §4); the Ship's `$0B`,
 * flagged 1 with screens of the title's data below it, is wall from side to side.
 */
export function openBottom(c: Cell): boolean {
  for (let bx = 0; bx < 16; bx++) if (tileOfCell(c, bx * 2, 28).attr >> 4 !== 3) return true;
  return false;
}

/** Screen `s`'s macro at macro column `mx`, row `my` (0-7), from layout bank `bank`. */
export const macroOf = (bank: number, s: number, mx: number, my: number) => banked(bank, 0x8000 + 64 * (s - 1) + my * 8 + mx);

/** The tile at tile column `tx` (0-31), row `ty` (0-29) of a cell, with its palette, block and macro. */
export function tileOfCell(c: Cell, tx: number, ty: number) {
  const m = macroOf(c.layoutBank, c.screen, tx >> 2, ty >> 2);
  const q = ((ty >> 1) & 1) * 2 + ((tx >> 1) & 1);
  const b = banked(c.set, 0xb6e0 + 4 * m + q);
  const t = banked(c.set, [0xbae0, 0xbbe0, 0xbce0, 0xbde0][(ty & 1) * 2 + (tx & 1)] + b);
  const attr = banked(c.set, 0xbee0 + b);
  return { tile: t, palette: attr & 3, block: b, macro: m, attr };
}

/** The 4 KB CHR bank `n`. */
export const chrBank = (n: number) => chr.subarray(n * 0x1000, n * 0x1000 + 0x1000);

/**
 * The stage being played, or -1: `$31` a stage (0-6) whose grid `$32/$33` is loaded. The map screen
 * before a stage already has the stage's `$31` with the map's grid (`$E180`, `$E183`) and `$36` = 4;
 * the last boss's room keeps the Ship's `$31` and grid with `$36` = 4 (`$EA3E`, teleport entry 14).
 */
export function stageInPlay(ram: Uint8Array): number {
  const n = ram[0x31];
  if (n >= STAGES) return -1;
  return (ram[0x32] | (ram[0x33] << 8)) === header(n).grid ? n : -1;
}
