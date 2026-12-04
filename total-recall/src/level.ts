/**
 * An area of Total Recall as the cartridge holds it (STATUS §4), decoded by the game's own code.
 *
 * - `$A6` is the area (23 of them: the `$C6C4..$C737` tables). `$C7D0`'s set-up unpacks the area's
 *   background tiles (`$C6F2,X` → `$A7`) into the CHR RAM's `$1000` table (`$C7FF-$C81B`), its
 *   sprite tiles (`$C6DB,X` → `$A9`) into `$0000`/`$0600`, and reads its record (`$C720,X` → `$A8`):
 *   a 25-byte header (`$8C-$A4`: the background palette in its first 13 bytes), `$B3`, the
 *   section list (column numbers, ascending, ended by `$80` = 128), more lists, then the block
 *   stream, initialised by `$CA96` at `$C8F4`.
 * - The field is columns of 13 blocks (208 px); a block byte `b` is the four tiles from `b & $FC`
 *   (`+0` top left, `+1` bottom left, `+2` top right, `+3` bottom right — the NMI's `$F6BF-$F6EE`
 *   writes a column of tiles down the nametable) and the sub-palette `b & 3` (`$CCAB-$CCD4` packs
 *   two blocks' into an attribute byte). An area is 128 columns (2 048 px) at most.
 * - The stream is decoded block by block, each chosen by the previous one (`$CABB`): it is run on
 *   this NES's CPU (columns.ts), not re-implemented.
 */
import { readFileSync } from 'node:fs';
import { readCapture } from './capture.ts';
import { decodeColumns, stopAtAreaStart, streamBit } from './columns.ts';
import { romFile } from './rom.ts';
import { Run } from './run.ts';

export const COLUMNS = 128;
export const BLOCKS = 13;

export interface Area {
  area: number;
  /** The movie frame the run set it up in. */
  frame: number;
  /** COLUMNS columns of BLOCKS block bytes, left to right, top to bottom. */
  columns: number[][];
  /**
   * The columns the area's own stream holds: past them the decoder reads the bank's next resource
   * (`resourceEnd`), and the "columns" are noise the game never shows (STATUS §4).
   */
  width: number;
  /** The record's id (`$C720,X`): PRG bank (16 KB) << 5 | entry; and its CPU address and end. */
  id: number;
  record: number;
  end: number;
  /** The CHR RAM (8 KB) as the set-up left it. */
  chr: Uint8Array;
  /** The background palette: 16 NES colours (the header's 13, colour 0 of each sub-palette = the first). */
  palette: number[];
  /** The section boundaries (columns): the camera's bounds `$B1/$B2` come from them. */
  sections: number[];
  /** The 25-byte header, `$8C-$A4`. */
  header: number[];
}

/** The areas the run visits, each with the first movie frame `$A6` holds it. */
export function runAreas(): Map<number, number> {
  const firsts = new Map<number, number>();
  for (const c of readCapture()) if (c.ram[0xa6] !== 255 && !firsts.has(c.ram[0xa6])) firsts.set(c.ram[0xa6], c.frame);
  return firsts;
}

/**
 * Decodes area `area`, stopping the run as it sets the area up after movie frame `from`. With
 * `force`, an area the run never visits: the set-up after `from` (another area's) is given `area`
 * instead — `$AC`, the next area, set as `$C7CE` reads it into `$A6` (STATUS §9).
 */
export function decodeArea(area: number, from: number, force = false): Area {
  const run = new Run();
  if (force) {
    const before = run.m.hooks.exec;
    let done = false;
    run.m.hooks.exec = (pc) => {
      before?.(pc);
      if (!done && pc === 0xc7ce && run.frame >= from - 6) (run.m.ram[0xac] = area), (done = true);
    };
  }
  const frame = stopAtAreaStart(run, from, area);
  if (frame < 0) throw new Error(`area ${area}: not set up after frame ${from}`);
  const m = run.m;
  const header = [...m.ram.subarray(0x8c, 0xa5)];
  const base = m.ram[0x7b] | (m.ram[0x7c] << 8);
  const sections: number[] = [];
  for (let i = 26; i < 80; i++) {
    const v = m.peek(base + i);
    if (v & 0x80) break;
    sections.push(v);
  }
  const chr = m.ppu.snapshot().chr.slice();
  const id = m.ram[0xa8];
  const end = resourceEnd(id >> 5, base);
  const start = streamBit(m);
  const { columns, ends } = decodeColumns(m, COLUMNS);
  // The decoder reads a byte ahead (`$41` holds the byte being read, `$44` already points past it),
  // so a column is the area's if it ends within the area or in that one byte after it: then every
  // stream holds exactly 128 columns (STATUS §4).
  let width = ends.findIndex((e) => e > end * 8 + 8);
  if (width < 0) width = COLUMNS;
  if (start > end * 8) width = 0;
  const u = header[0];
  const palette = [0, 1, 2, 3].flatMap((s) => [u, header[1 + 3 * s], header[2 + 3 * s], header[3 + 3 * s]]);
  return { area, frame, columns, width, id, record: base, end, chr, palette, sections, header };
}

/**
 * The columns an area really has: up to its last column holding a block other than 0. Past it the
 * stream gives whole columns of block 0, whose tiles the area does not load (the CHR RAM's `$1000-$1003`
 * keep what was there): the office (area 3) is 16 columns, the sewer 2, 5, 19 are 64, the subway 79;
 * the camera never gets there (STATUS §4).
 */
export const usedColumns = (a: Area) => {
  let n = a.width;
  while (n > 0 && a.columns[n - 1].every((b) => b === 0)) n--;
  // Before them, one column of a single block found nowhere else in the area (the subway's column
  // 79, block $33, past the stairs the camera stops at): the same noise.
  const last = a.columns[n - 1];
  if (n > 1 && last.every((b) => b === last[0]) && !a.columns.slice(0, n - 1).some((c) => c.includes(last[0]))) n--;
  return n;
};

/** The tile at block-relative place q (0 TL, 1 TR, 2 BL, 3 BR) of block byte b. */
export const tileOf = (b: number, q: number) => (b & 0xfc) + [0, 2, 1, 3][q];

/** An area as render.ts saved it (`out/levels/a<n>.json`: no ROM bytes but the area's own tiles). */
export function loadArea(area: number, dir = new URL('../out/levels/', import.meta.url).pathname): Area {
  const j = JSON.parse(readFileSync(`${dir}a${area}.json`, 'utf8'));
  return { ...j, chr: Uint8Array.from(Buffer.from(j.chr, 'base64')) };
}

/** The map's block at pixel (x, y), or -1 off the area. */
export const blockAt = (a: Area, x: number, y: number) =>
  x < 0 || y < 0 || x >= COLUMNS * 16 || y >= BLOCKS * 16 ? -1 : a.columns[x >> 4][y >> 4];

/**
 * Where the resource at CPU address `at` of 16 KB PRG bank `bank` ends: the next resource of the
 * bank's table (`$CA21`: the table's address at `$8000`, a word per entry, each an offset from the
 * table), or the bank's end. The resources lie one after another (STATUS §4).
 */
export function resourceEnd(bank: number, at: number): number {
  const prg = romFile().subarray(16);
  const o = bank * 0x4000;
  const word = (a: number) => prg[o + a - 0x8000] | (prg[o + a - 0x8000 + 1] << 8);
  const table = word(0x8000);
  const starts: number[] = [];
  let first = Infinity;
  for (let i = 0; table + 2 * i < first && i < 64; i++) {
    const s = table + word(table + 2 * i);
    starts.push(s);
    first = Math.min(first, s);
  }
  return Math.min(0xc000, ...starts.filter((s) => s > at));
}
