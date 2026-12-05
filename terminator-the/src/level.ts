/**
 * The Terminator's level format, read from the cartridge (STATUS §4; experiments in src/experiments/).
 *
 * Level records: 17 records of 40 bytes at PRG $002F6 (CPU $82F6 in bank 0), one per part of the
 * game, read by the loader at $E7F5 with ($02) on the record (level-records.ts: the TAS loads all 17,
 * in order). The fields the loader stores:
 *   +0      the 16 KB PRG bank at $8000 the level's data lies in ($05C7, through $C338)
 *   +1, +2  the background's two 2 KB CHR banks ($0432/$0433, MMC3 R0/R1, in 1 KB units)
 *   +3…+6   $05CB-$05CE
 *   +7      the record's number ($0537)
 *   +8      the tile dictionary ($15/$16): 256 tile numbers, the column codes index it
 *   +10     the column table ($05BF/$05C0): a word count, then per column a word offset from the table
 *   +12     the attribute table ($05C1/$05C2): the same shape, each column 7 (or 8) attribute bytes
 *   +14…+21 four more pointers ($17-$1E)
 *   +24     the scroll mode ($05BE): 0 a horizontal level (columns of 27 tiles), 1 a vertical one
 *           (rows of 33 tiles), $E956: the decoder's count $0710 = $1A / $20
 *
 * A column of tiles ($C6C4-$C6E9, then $C868): the column's bits, MSB first, hold `count + 1`
 * exp-Golomb-like codes: 3 bits v; v = 0 → one more bit is the index (0/1); else v more bits b →
 * index (1 << v) | b. The tile is the dictionary's entry at that index.
 */
import { romFile } from './rom.ts';

export const rom = romFile();
export const prg = rom.subarray(16, 16 + 128 * 1024);
export const chr = rom.subarray(16 + 128 * 1024);

export const RECORDS = 0x2f6;
export const RECORD_SIZE = 40;
export const COUNT = 17;

export interface Record {
  index: number;
  offset: number;
  bank: number;
  chr: [number, number];
  dict: number;
  columns: number;
  attrs: number;
  mode: number;
  bytes: Uint8Array;
}

const word = (o: number) => prg[o] | (prg[o + 1] << 8);

export function record(i: number): Record {
  const o = RECORDS + i * RECORD_SIZE;
  const b = prg.subarray(o, o + RECORD_SIZE);
  const at = (k: number) => b[k] | (b[k + 1] << 8);
  return { index: i, offset: o, bank: b[0], chr: [b[1], b[2]], dict: at(8), columns: at(10), attrs: at(12), mode: b[24], bytes: b };
}

/** The PRG offset of a CPU address $8000-$BFFF in the record's 16 KB bank. */
export const prgOf = (r: Record, cpu: number) => r.bank * 0x4000 + (cpu - 0x8000);

/** How many columns the level has, and where column k's bits start (PRG offset). */
export function columnCount(r: Record) {
  return word(prgOf(r, r.columns));
}
export function columnAt(r: Record, k: number) {
  const base = prgOf(r, r.columns);
  return base + word(base + 2 + 2 * k);
}

/** The tiles of column k, top to bottom (mode 0: 27; mode 1: a row of 33, left to right). */
export function decodeColumn(r: Record, k: number): number[] {
  const count = (r.mode ? 0x20 : 0x1a) + 1;
  const dict = prgOf(r, r.dict);
  let p = columnAt(r, k);
  let byte = prg[p];
  let left = 8;
  const bit = () => {
    const v = (byte >> 7) & 1;
    byte = (byte << 1) & 0xff;
    if (--left === 0) {
      byte = prg[++p];
      left = 8;
    }
    return v;
  };
  const bits = (n: number, a = 0) => {
    for (let i = 0; i < n; i++) a = (a << 1) | bit();
    return a;
  };
  const sym: number[] = [];
  for (let i = 0; i < count; i++) {
    const v = bits(3);
    const idx = v === 0 ? bits(1) : bits(v, 1);
    sym.push(prg[dict + idx]);
  }
  // The first symbol is the column's run mark: mark, n, t = n tiles t; any other symbol is a tile.
  const tiles = count - 1;
  const out: number[] = [];
  for (let i = 1; i < sym.length && out.length < tiles; i++) {
    if (sym[i] === sym[0]) {
      const n = sym[i + 1];
      const t = sym[i + 2];
      for (let j = 0; j < n && out.length < tiles; j++) out.push(t);
      i += 2;
    } else out.push(sym[i]);
  }
  return out;
}

/** The field's first nametable row (rows 0-3 are the status bar). */
export const FIELD_ROW = 4;

/** The attribute bytes of attribute column k (each covers 32 px across). */
export function attrColumn(r: Record, k: number): number[] {
  const base = prgOf(r, r.attrs);
  const p = base + word(base + 2 + 2 * k);
  const n = 7 + r.mode;
  return [...prg.subarray(p, p + n)];
}
export function attrCount(r: Record) {
  return word(prgOf(r, r.attrs));
}
