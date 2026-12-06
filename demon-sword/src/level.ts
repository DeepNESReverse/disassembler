/**
 * Demon Sword's maps as the cartridge holds them (STATUS §4). Every field below is read where the
 * game reads it; the addresses are the proof (disassembly: libs/kit/src/dis.ts, the RAM writers:
 * libs/kit/src/who-writes.ts on the run).
 *
 * - The map number is `$57` (0…9). `$E5BC` maps it to a 16 KB PRG bank by the table `$E5C4`
 *   (0 0 1 1 2 2 3 3 3 3) and `$EFF7` reads the map's header pointer from the bank's start:
 *   `$8000 + 2·$57`.
 * - The header (`$EFFA-$F022`): width in screens → `$68`, height in screens → `$6B`, then six
 *   pointers copied to `$6D-$78`:
 *     `$6D` rows     one byte per screen row: its offset into the grid (row · width)
 *     `$6F` palette  32 bytes, the background and sprite palettes
 *     `$71` types    256 bytes, one per block: its two nibbles are what the hero meets there
 *     `$73` grid     width × height bytes, the screen at each place (`$DC0E`: `($6D)[$62] + $60`)
 *     `$75` screens  4 bytes a screen (`$DC0E` ×4): a pointer to its 64-byte attribute table, then
 *                    a pointer to its 240 block numbers (`$DBFF` → `$79/$7A`), 16 across × 15 down
 *     `$77` blocks   4 bytes a block (`$DA82`: number ·4 + `$77`): its tiles top-left, top-right,
 *                    bottom-left, bottom-right (`$D9BE`: Y = 0 for a block's top row, 2 for its bottom)
 * - A screen is 256×240 pixels, one nametable: the 240 blocks are its 16×15 blocks of 16×16, the 64
 *   bytes its attribute table as the PPU takes it.
 * - The background tiles are CHR ROM 4 KB bank `$DD3C[$57]` (`$DC40`; 9 11 13 15 17 19 21 23 23 23),
 *   in the PPU's `$0000` (`$2000` = `$88`) for the field; the status bar below switches to bank 25
 *   by a sprite-0 split (the capture's `$BFFF` writes: 9 then 25 every frame on map 0).
 */
import { readFileSync } from 'node:fs';
import { romFile } from './rom.ts';

export const MAPS = 10;
const BANK_OF_MAP = [0, 0, 1, 1, 2, 2, 3, 3, 3, 3]; // $E5C4
const CHR_OF_MAP = [9, 11, 13, 15, 17, 19, 21, 23, 23, 23]; // $DD3C

export interface MapData {
  n: number;
  bank: number;
  header: number;
  w: number;
  h: number;
  palette: number[];
  types: number[];
  /** grid[row][col] = the screen number there */
  grid: number[][];
  screen(s: number): { attr: number[]; blocks: number[]; attrAt: number; blocksAt: number };
  block(b: number): number[];
  chrBank: number;
  /** a background tile's 8×8 colour indices (0-3) */
  tile(t: number): number[];
}

export function prg(): Uint8Array {
  const f = romFile();
  return f.subarray(16, 16 + f[4] * 0x4000);
}
export function chr(): Uint8Array {
  const f = romFile();
  return f.subarray(16 + f[4] * 0x4000, 16 + f[4] * 0x4000 + f[5] * 0x2000);
}

export function readMap(n: number): MapData {
  const bank = BANK_OF_MAP[n];
  const p = prg();
  const at = (a: number) => p[bank * 0x4000 + (a - 0x8000)];
  const word = (a: number) => at(a) | (at(a + 1) << 8);
  const header = word(0x8000 + 2 * n);
  const w = at(header);
  const h = at(header + 1);
  const [rows, pal, types, grid, screens, blocks] = [0, 1, 2, 3, 4, 5].map((i) => word(header + 2 + 2 * i));
  const c = chr();
  const chrBank = CHR_OF_MAP[n];
  return {
    n,
    bank,
    header,
    w,
    h,
    palette: Array.from({ length: 32 }, (_, i) => at(pal + i)),
    types: Array.from({ length: 256 }, (_, i) => at(types + i)),
    grid: Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, x) => at(grid + at(rows + r) + x))),
    screen(s) {
      const attrAt = word(screens + 4 * s);
      const blocksAt = word(screens + 4 * s + 2);
      return {
        attrAt,
        blocksAt,
        attr: Array.from({ length: 64 }, (_, i) => at(attrAt + i)),
        blocks: Array.from({ length: 240 }, (_, i) => at(blocksAt + i)),
      };
    },
    block: (b) => [0, 1, 2, 3].map((i) => at(blocks + 4 * b + i)),
    chrBank,
    tile(t) {
      const o = chrBank * 0x1000 + t * 16;
      const out: number[] = [];
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) out.push(((c[o + y] >> (7 - x)) & 1) | (((c[o + y + 8] >> (7 - x)) & 1) << 1));
      return out;
    },
  };
}

// node … src/level.ts [n]: the header and grid of a map (or all).
if (import.meta.url === `file://${process.argv[1]}`) {
  void readFileSync;
  const ns = process.argv[2] ? [Number(process.argv[2])] : [...Array(MAPS).keys()];
  for (const n of ns) {
    const m = readMap(n);
    console.log(`map ${n}: bank ${m.bank} header $${m.header.toString(16)} ${m.w}×${m.h} screens, CHR ${m.chrBank}, screens used ${new Set(m.grid.flat()).size}`);
  }
}

/** The map as 8×8 tile numbers (w, h in tiles), for the kit's `fieldMatch` and src/check.ts. */
export function tileMap(n: number): { w: number; h: number; tiles: Uint8Array } {
  const m = readMap(n);
  const w = m.w * 32;
  const h = m.h * 30;
  const tiles = new Uint8Array(w * h);
  for (let r = 0; r < m.h; r++)
    for (let c = 0; c < m.w; c++) {
      const { blocks } = m.screen(m.grid[r][c]);
      for (let by = 0; by < 15; by++)
        for (let bx = 0; bx < 16; bx++) {
          const b = m.block(blocks[by * 16 + bx]);
          for (let q = 0; q < 4; q++) tiles[(r * 30 + by * 2 + (q >> 1)) * w + c * 32 + bx * 2 + (q & 1)] = b[q];
        }
    }
  return { w, h, tiles };
}
