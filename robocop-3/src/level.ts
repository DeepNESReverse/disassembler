/**
 * A map of RoboCop 3 as the cartridge holds it (STATUS §4), read the way the game's level loader
 * (`$C359`), its screen fill (`$F67C`, from `$0E/$0F`) and its column builder (`$C811`: 21 tiles
 * a column to `$0602`, the column's attribute bytes to `$0617`; the NMI writes them at `$C5AE` and
 * `$C5E6`) read it.
 *
 * Level n (`$03` = n - 1) has its data in the 16 KB PRG bank n - 1 at $8000. The bank starts with
 * a header of three-byte tables, one byte per entry; the entry is the area cell `$1B` (0, 1 or 2):
 *   $8000/$8003  the screen at the start camera (`$F67E` → `$0E/$0F`, the screen fill's)
 *   $8006/$8009  the column builder's first screen (`$C35B` → `$DA/$DB`)
 *   $800C/$800F  → `$0C/$0D` (read through `($0C),Y` at `$DF4D`…)
 *   $8012        the player's screen x (`$15`)
 *   $8015        the builder's first column (`$16`)
 *   $802A-$8030  → `$2C-$2E`
 *   $8039        → `$31`: the sprites' y offset (`$F42D`: a slot's sprites at `$91` + `$31` - 9)
 *   $803C        → `$32`: the last camera page (the scroll stops when the player's page `$84`
 *                reaches it, `$D5C7`; going left, at page 0, `$D623`)
 *   $8054/$8057  the camera's x (`$12`) and nametable (`$14`)
 *   $805A/$805D  the player's x in the area (`$77`, `$84`; `$F2EF`)
 * The entries: 0 the level from its start; 1 a side area (`$D48B` adds 1 to `$1B` after the player
 * holds the pad at a door, `$0664`); 2 the level again from the door's place. Levels 3 and 5 have
 * entry 0 only; level 4 has 0 and 1 (`$C238`).
 *
 * The area's screens lie one after another, $2D0 bytes each: 21 rows of 32 tile numbers ($2A0),
 * then 6 rows of 8 attribute bytes. A screen is 256 px wide; its 21 tile rows are nametable rows
 * 8-28 and its attribute rows the nametable's 2-7 (rows 8-31). The area's x is the player's x
 * less his screen x (`$84:$77 - $15`, the camera), and the screen at camera page p is `base +
 * p × $2D0`. The screen fill puts the start screen in nametable 0, and the camera starts at the
 * header's nametable x `$14:$12`, so the start screen is page (start camera - that x) >> 8: the
 * camera's own page going right (levels 1, 2), the one left of it going left (level 4).
 */
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

const cart = parseRom(romFile());
export const prg = cart.prg;
export const chr = cart.chr;

export const SCREEN = 0x2d0;
export const ROWS = 21;
/** The nametable row of the area's tile row 0. */
export const TOP_ROW = 8;

export interface MapData {
  /** `l<level>a<entry>`. */
  id: string;
  level: number;
  /** `$1B`. */
  entry: number;
  /** The 16 KB PRG bank (level - 1). */
  bank: number;
  /** PRG offset of the screen at camera page 0. */
  base: number;
  /** The header's start screen and builder screen (CPU addresses). */
  startScreen: number;
  builderScreen: number;
  /** The start camera (x in the area) and the last camera page (`$32`). */
  startCamera: number;
  lastPage: number;
  /** The header's camera (`$14:$12`, 0-511): the nametable x the start camera is drawn at. */
  ntCamera: number;
  /** Screens from page 0: max(start page, last page) + 1. */
  width: number;
  /** `$2C-$2E`. */
  cells2c: number[];
  /** The `$0C/$0D` pointer. */
  objects: number;
}

const off = (bank: number, cpu: number) => bank * 0x4000 + (cpu - 0x8000);
const byte = (bank: number, table: number, entry: number) => prg[off(bank, 0x8000 + table + entry)];
const word = (bank: number, lo: number, hi: number, entry: number) => byte(bank, lo, entry) | (byte(bank, hi, entry) << 8);

export function mapData(level: number, entry: number): MapData {
  const bank = level - 1;
  const startScreen = word(bank, 0x00, 0x03, entry);
  const builderScreen = word(bank, 0x06, 0x09, entry);
  const player = word(bank, 0x5a, 0x5d, entry);
  const startCamera = player - byte(bank, 0x12, entry);
  const lastPage = byte(bank, 0x3c, entry);
  const startPage = startCamera >> 8;
  const ntCamera = byte(bank, 0x54, entry) | ((byte(bank, 0x57, entry) & 1) << 8);
  return {
    id: `l${level}a${entry}`,
    level,
    entry,
    bank,
    base: off(bank, startScreen) - ((startCamera - ntCamera) >> 8) * SCREEN,
    startScreen,
    builderScreen,
    startCamera,
    lastPage,
    ntCamera,
    width: Math.max(startPage, lastPage) + 1,
    cells2c: [0x2a, 0x2d, 0x30].map((t) => byte(bank, t, entry)),
    objects: word(bank, 0x0c, 0x0f, entry),
  };
}

/** The nametable x (0-511) an area x is drawn at. */
export const ntX = (d: MapData, x: number) => (((x - d.startCamera + d.ntCamera) % 512) + 512) % 512;

/** Whether a level has a header entry (its start screen pointer is set). */
export const hasEntry = (level: number, entry: number) => word(level - 1, 0x00, 0x03, entry) !== 0;

/** The tile number and palette at the area's tile (tx, ty), ty 0-20. */
export function tileAt(d: MapData, tx: number, ty: number): { tile: number; palette: number } {
  const s = d.base + (tx >> 5) * SCREEN;
  const col = tx & 31;
  const tile = prg[s + ty * 32 + col];
  const row = ty + TOP_ROW;
  const attr = prg[s + 0x2a0 + ((row >> 2) - 2) * 8 + (col >> 2)];
  return { tile, palette: (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3 };
}
