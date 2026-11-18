/**
 * An area of TMNT III as the cartridge holds it (STATUS §4), read the way the game's area setup
 * (`$89E7`), its screen lookup (`$8DA9`, `$8E37`) and its column builder (`$8CAC` → `$8E17`) read it.
 *
 * The area is `$0058` (0-$0E through the run). `$8F99` + 2 × area (fixed bank, PRG $3CF99) is the
 * CPU address of its header, 12 bytes (`$89E7`-`$8A30`):
 *   +0  $86  the screen list: a word a screen, the CPU address of its layout
 *   +2  $88  the blocks: 16 bytes a block, 4 rows of 4 tiles (`$8E17`: ($88) + 16 × block)
 *   +4  $8A  the blocks' attribute bytes, one a block (`$89D4`: `LDA ($8A),Y`)
 *   +6  $8C  a fourth table, not read yet
 *   +8  $8E  the world's width in screens - 1 (`$8DA9`: screen = row × ($8E + 1) + column)
 *   +9  $8F  its height in screens - 1
 *   +10 $59  the data's bank: $A000-$BFFF is 8 KB bank $59, $C000-$DFFF bank $59 + 1 (`$8705`,
 *            MMC3 R7 and R6 with the PRG mode bit set); the bank numbers count modulo 32
 *   +11 $95
 * A screen's layout is 64 bytes: 8 rows of 8 blocks of 32 × 32 px (`$8DC5`: the block = (y / 32)
 * × 8 + x / 32). The last row is drawn half (`$8CD7`: from block $38 on, tile rows 0-1 only): a
 * screen is 256 × 240.
 */
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

export const prg = parseRom(romFile()).prg;
const word = (o: number) => prg[o] | (prg[o + 1] << 8);

/** Areas in the header table (`$8F99`): 0-$0E are the run's, $0F repeats 0, $10 is one more. */
export const AREAS = 17;
const TABLE = 0x3cf99;
const FIXED = (cpu: number) => 0x3c000 + (cpu - 0x8000); // the bank at $8000 in play holds the table

export interface Area {
  n: number;
  header: number;
  screens: number;
  blocks: number;
  attrs: number;
  fourth: number;
  /** In screens. */
  columns: number;
  rows: number;
  bank: number;
  b95: number;
  /** PRG offset of the layout of each screen, row by row. */
  layouts: number[];
  /** CPU address → PRG offset in the area's two banks. */
  at(cpu: number): number;
}

export function area(n: number): Area {
  const header = FIXED(word(TABLE + 2 * n));
  const b = (i: number) => prg[header + i];
  const w = (i: number) => b(i) | (b(i + 1) << 8);
  const bank = b(10);
  const at = (cpu: number) =>
    cpu < 0xc000 ? (bank & 31) * 0x2000 + (cpu - 0xa000) : ((bank + 1) & 31) * 0x2000 + (cpu - 0xc000);
  const columns = b(8) + 1;
  const rows = b(9) + 1;
  const screens = w(0);
  const layouts = Array.from({ length: columns * rows }, (_, i) => at(word(at(screens) + 2 * i)));
  return { n, header, screens, blocks: w(2), attrs: w(4), fourth: w(6), columns, rows, bank, b95: b(11), layouts, at };
}

export interface Tile {
  tile: number;
  palette: number;
}

/** The tile at tile column `tx`, row `ty` of the whole area (8 px tiles, 30 rows a screen). */
export function tileAt(a: Area, tx: number, ty: number): Tile | null {
  const sx = tx >> 5;
  const sy = Math.floor(ty / 30);
  if (sx >= a.columns || sy >= a.rows || tx < 0 || ty < 0) return null;
  const x = tx & 31;
  const y = ty - sy * 30;
  const layout = a.layouts[sy * a.columns + sx];
  const block = prg[layout + (y >> 2) * 8 + (x >> 2)];
  const tile = prg[a.at(a.blocks) + block * 16 + (y & 3) * 4 + (x & 3)];
  const attr = prg[a.at(a.attrs) + block];
  // The attribute byte covers the block's 32 × 32 px: 2 bits a 16 × 16 quarter.
  const shift = ((y & 2) << 1) | (x & 2);
  return { tile, palette: (attr >> shift) & 3 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = (v: number, n = 4) => v.toString(16).padStart(n, '0');
  for (let n = 0; n < AREAS; n++) {
    const a = area(n);
    console.log(
      `area ${h(n, 2)}: header prg ${h(a.header, 5)}, ${a.columns}×${a.rows} screens, screens $${h(a.screens)} blocks $${h(a.blocks)} attrs $${h(a.attrs)} fourth $${h(a.fourth)}, bank $${h(a.bank, 2)}, $95 ${h(a.b95, 2)}`,
    );
  }
}
