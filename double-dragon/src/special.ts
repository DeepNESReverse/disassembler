/**
 * The screens drawn whole by a command stream (`$C25A`-`$C2F7`, STATUS §4): the mission cards, the title
 * and mission 1's warehouse. `$C25A` with A = n: X = `$C20D[n]` is an offset into bank `$C240[n]`'s
 * (always 2) table at `$8000`, whose word is the stream; `$C226[n]` is the palette (`$04F4`). The stream:
 *
 * - `00 00`: the end;
 * - `00 hi lo inc`: the PPU address hi:lo, and `inc` × 4 into PPUCTRL (bit 2: +32 a write);
 * - `n len b1 … b_len` (n ≠ 0): the `len` bytes written n times over.
 *
 * `unpack(n)` plays it into 4 KB of nametables (`$2000-$2FFF`, the PPU address as written).
 */
import { PRG, fixed, prgOf, AREAS } from './level.ts';

export function streamOf(n: number) {
  const bank = fixed(0xc240 + n);
  const x = fixed(0xc20d + n);
  const at = PRG[prgOf(bank, 0x8000 + x)] | (PRG[prgOf(bank, 0x8001 + x)] << 8);
  return { bank, at, palette: fixed(0xc226 + n) };
}

export function unpack(n: number): Uint8Array {
  const { bank, at } = streamOf(n);
  const vram = new Uint8Array(0x1000);
  let p = at;
  let addr = 0;
  let inc = 1;
  const b = (i: number) => PRG[prgOf(bank, p + i)];
  for (let guard = 0; guard < 10000; guard++) {
    if (b(0) === 0) {
      if (b(1) === 0) break;
      addr = (b(1) << 8) | b(2);
      inc = b(3) & 1 ? 32 : 1;
      p += 4;
      continue;
    }
    const times = b(0);
    const len = b(1);
    p += 2;
    for (let t = 0; t < times; t++) {
      for (let i = 0; i < len; i++) {
        if (addr >= 0x2000 && addr < 0x3000) vram[addr - 0x2000] = b(i);
        addr = (addr + inc) & 0x3fff;
      }
    }
    p += len;
  }
  return vram;
}

/** The area drawn by a stream (mission 1's warehouse, stream 14): its page as level.ts's screens are. */
export const SPECIAL_STREAM: Record<number, number> = { 1: 14 };

export function special(k: number) {
  const n = SPECIAL_STREAM[k];
  if (n === undefined) throw new Error(`area ${k} (${AREAS[k]}) has no stream`);
  const vram = unpack(n);
  // The page the stream fills most (the warehouse: `$2800`, where the field is, STATUS §4).
  const filled = (o: number) => vram.subarray(o, o + 0x3c0).filter((v) => v).length;
  const page = [0, 0x400, 0x800, 0xc00].sort((x, y) => filled(y) - filled(x))[0];
  const nt = vram.subarray(page, page + 0x400);
  return {
    page: 0x2000 + page,
    /** Row r counted from the bottom (as level.ts's row tables). */
    tile: (c: number, r: number) => nt[(29 - r) * 32 + c],
    quarter: (c: number, r: number) => {
      const y = 29 - r;
      const a = nt[0x3c0 + (y >> 2) * 8 + (c >> 2)];
      return (a >> (((y >> 1) & 1) * 4 + ((c >> 1) & 1) * 2)) & 3;
    },
  };
}
