/**
 * Where an area's background lies in the cartridge (STATUS §4), read as the game reads it.
 *
 * - `$42` is the area, 0-$22 (STATUS §2). `$C599 + 3 × area` (fixed bank, `$C230`-`$C246`) holds a
 *   pointer to the area's screen records and a flag.
 * - **Column areas** (flag ≥ $80): the column builder (`$C230`-`$C474`) takes screen s's record, 7 bytes
 *   at pointer + 7 s (`$C279`, `$C0F8` multiplies by 7): 0-1 the row table, 2-3 the attribute table,
 *   4 the background palette (→ `$0518`, the palette `$E6F1 + 2 × n`, `$E39F`), 5 the background CHR
 *   (`$FE56`: MMC3 R0 = n, R1 = n + 2, two 2 KB banks at $0000), 6 & 3 the 16 KB PRG bank the tables lie
 *   in (`$FED1`: R6 = 2n, R7 = 2n + 1 at $8000). The row table is 30 pointers, one a tile row; the
 *   builder takes rows 4-23 (`$C2C3`: Y = 8 … $2F), the field between the HUD and the status bar. A row
 *   is 32 tile bytes, one a column. The attribute table is the PPU's 64 bytes (`$C41C`).
 * - **Screen areas** (flag < $80): the area is two whole nametables unpacked once with rendering off
 *   (`$C705`), screens flag + 1 (into $2400) and flag (into $2000). Screen n's record is 6 bytes at
 *   `$C959 + 6 n`: 0-1 the command stream, 2 where it lies (≥ 4: CHR-ROM, the four 1 KB banks 2-5 at
 *   $1000 = byte 2 … byte 2 + 3, read through `$2007`; else the 16 KB PRG bank), 3 the palette, 4-5 the
 *   background CHR (`$FE56`: R0, R1). The stream (`$C7F2`-`$C928`) is commands: `00 00` ends; `00 2x lo`
 *   sets the VRAM address; `00 hi lo` calls the stream at hi:lo (CHR if < $8000) and comes back; else
 *   the byte's top two bits: 00 → the next byte n times (n = low 6 bits), 01 → n bytes as they are,
 *   10 → n m and a byte, it n × m times, 11 → n m, the next n bytes m times over.
 * - The camera's limits (`$B9B0`: 16-bit min and max at `$B9EC + 4 × area`, PRG bank 1 at $A000) make
 *   the area max + 256 px wide.
 */
import { romFile } from './rom.ts';

const file = romFile();
export const PRG = file.subarray(16, 16 + file[4] * 0x4000);
export const CHR = file.subarray(16 + file[4] * 0x4000);

/** A byte of the fixed bank ($C000-$FFFF = PRG banks 14-15). */
export const fixed = (a: number) => PRG[PRG.length - 0x4000 + (a - 0xc000)];
/** A byte of 16 KB PRG bank `bank` at $8000-$BFFF. */
export const prg16 = (bank: number, a: number) => PRG[bank * 0x4000 + (a - 0x8000)];

export const AREAS = 0x23;
export const AREA_TABLE = 0xc599;
export const SCREEN_TABLE = 0xc959;
export const LIMITS = 0xb9ec; // PRG bank 1 at $A000 (prg $39EC)
export const PALETTES = 0xe6f1;

export interface Field {
  area: number;
  kind: 'columns' | 'screens';
  /** Width in px (the camera's max + 256) and in tiles. */
  width: number;
  cols: number;
  /** 30 tile rows × cols: tile numbers and 2-bit palette quarters, a row after another. */
  tiles: Uint8Array;
  quarters: Uint8Array;
  /** The four 1 KB background CHR banks at $0000, $0400, $0800, $0C00. */
  chr: number[];
  /** The background palette, 16 bytes. */
  palette: Uint8Array;
  /** The rows that are the field (the rest is HUD and status bar on the game's screen). */
  rowFrom: number;
  rowTo: number;
  /** The column areas' screen records, the screen areas' records. */
  screens: number[][];
  /** The screen areas' two screen numbers ($2400's, then $2000's); empty for a column area. */
  screenNumbers: number[];
}

export function limits(area: number) {
  const y = LIMITS - 0xa000 + 0x2000 + 4 * area;
  return { min: PRG[y] | (PRG[y + 1] << 8), max: PRG[y + 2] | (PRG[y + 3] << 8) };
}

export function areaEntry(area: number) {
  const a = AREA_TABLE + 3 * area;
  return { pointer: fixed(a) | (fixed(a + 1) << 8), flag: fixed(a + 2) };
}

export const paletteOf = (n: number) => {
  const p = fixed(PALETTES + 2 * n) | (fixed(PALETTES + 2 * n + 1) << 8);
  return Uint8Array.from({ length: 16 }, (_, i) => fixed(p + i));
};

/** The 2 KB bank pair `$FE56` sets (R0 = a, R1 = x) as four 1 KB banks. */
const chr2k = (r0: number, r1: number) => [r0 & 0xfe, r0 | 1, r1 & 0xfe, r1 | 1];

/** Screen n's record for the screen areas (`$C959 + 6 n`). */
export function screenRecord(n: number) {
  const r = Array.from({ length: 6 }, (_, i) => fixed(SCREEN_TABLE + 6 * n + i));
  return { stream: r[0] | (r[1] << 8), where: r[2], palette: r[3], r0: r[4], r1: r[5], bytes: r };
}

/**
 * The stream decoder (`$C7F2`), writing into a 4 KB VRAM image of $2000-$2FFF. Reads below $8000 are
 * the CHR-ROM through the PPU with banks `ppuBanks` at $1000-$1FFF (and `bgBanks` at $0000); above,
 * the PRG with 16 KB bank `prgBank` at $8000 (the fixed bank above $C000).
 */
export function unpack(stream: number, vram: Uint8Array, opts: { ppuBanks: number[]; bgBanks: number[]; prgBank: number }) {
  let addr = 0x2000;
  const ppuByte = (a: number) => {
    a &= 0x1fff;
    const banks = a < 0x1000 ? opts.bgBanks : opts.ppuBanks;
    return CHR[banks[(a >> 10) & 3] * 0x400 + (a & 0x3ff)];
  };
  const byte = (p: number) => (p < 0x8000 ? ppuByte(p) : p >= 0xc000 ? fixed(p) : prg16(opts.prgBank, p));
  const put = (v: number) => {
    if (addr >= 0x2000 && addr < 0x3000) vram[addr - 0x2000] = v;
    addr = (addr + 1) & 0xffff;
  };
  const run = (start: number, depth: number) => {
    let p = start;
    for (;;) {
      const b = byte(p++);
      if (b === 0) {
        const c = byte(p++);
        if (c === 0) return;
        if ((c & 0xf0) === 0x20) {
          addr = (c << 8) | byte(p++);
          continue;
        }
        const sub = (c << 8) | byte(p++);
        if (depth > 8) throw new Error('stream nests too deep');
        run(sub, depth + 1);
        continue;
      }
      const n = b & 0x3f;
      switch (b >> 6) {
        case 0: {
          const v = byte(p++);
          for (let i = 0; i < n; i++) put(v);
          break;
        }
        case 1:
          for (let i = 0; i < n; i++) put(byte(p++));
          break;
        case 2: {
          const m = byte(p++);
          const v = byte(p++);
          for (let i = 0; i < n * m; i++) put(v);
          break;
        }
        case 3: {
          const m = byte(p++);
          for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) put(byte(p + i));
          p += n;
          break;
        }
      }
    }
  };
  run(stream, 0);
}

/** The quarter (palette 0-3) of tile (c, r) in a 64-byte attribute table. */
const quarterOf = (attr: (i: number) => number, c: number, r: number) =>
  (attr((r >> 2) * 8 + (c >> 2)) >> (((r & 2) << 1) | (c & 2))) & 3;

export function field(area: number): Field {
  const { pointer, flag } = areaEntry(area);
  const { max } = limits(area);
  const width = (max + 256 + 7) & ~7; // max 511 → 767 px seen, drawn as 768
  const cols = width / 8;
  const tiles = new Uint8Array(cols * 30);
  const quarters = new Uint8Array(cols * 30);
  if (flag >= 0x80) {
    const screens: number[][] = [];
    for (let s = 0; s < width / 256; s++) {
      const r = Array.from({ length: 7 }, (_, i) => fixed(pointer + 7 * s + i));
      screens.push(r);
      const bank = r[6] & 3;
      const rows = r[0] | (r[1] << 8);
      const attr = r[2] | (r[3] << 8);
      for (let y = 0; y < 30; y++) {
        const row = prg16(bank, rows + 2 * y) | (prg16(bank, rows + 2 * y + 1) << 8);
        for (let x = 0; x < 32; x++) {
          const i = y * cols + s * 32 + x;
          tiles[i] = row >= 0x8000 && row < 0xc000 ? prg16(bank, row + x) : 0;
          quarters[i] = quarterOf((j) => prg16(bank, attr + j), x, y);
        }
      }
    }
    const first = screens[0];
    return {
      area, kind: 'columns', width, cols, tiles, quarters,
      chr: chr2k(first[5], first[5] + 2), palette: paletteOf(first[4]), rowFrom: 4, rowTo: 24, screens, screenNumbers: [],
    };
  }
  // Two screens, flag + 1 into $2400 first, then flag into $2000 (`$C705` is called with flag + 1, then flag).
  const vram = new Uint8Array(0x1000);
  const recs = [flag + 1, flag].map(screenRecord);
  for (const r of recs) {
    const ppuBanks = r.where >= 4 ? [0, 1, 2, 3].map((i) => r.where + i) : [0, 0, 0, 0];
    unpack(r.stream, vram, { ppuBanks, bgBanks: chr2k(r.r0, r.r1), prgBank: r.where < 4 ? r.where : 0 });
  }
  for (let y = 0; y < 30; y++) {
    for (let x = 0; x < cols; x++) {
      const nt = x < 32 ? 0 : 0x400;
      const cx = x & 31;
      tiles[y * cols + x] = vram[nt + y * 32 + cx];
      quarters[y * cols + x] = quarterOf((j) => vram[nt + 0x3c0 + j], cx, y);
    }
  }
  const last = recs[1];
  return {
    area, kind: 'screens', width, cols, tiles, quarters,
    chr: chr2k(last.r0, last.r1), palette: paletteOf(last.palette), rowFrom: 4, rowTo: 24,
    screens: recs.map((r) => r.bytes), screenNumbers: [flag + 1, flag],
  };
}
