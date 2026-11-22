/**
 * How the areas join (STATUS §6), as the game reads it:
 *
 * - **Exits** (`$9E9D`: `$A748 + 2 × area` in PRG bank 1 points at the area's list of exit pointers,
 *   ended by a pointer whose high byte is 0). An exit record: byte 0 flags (bit 7: a shop's door, byte 1
 *   the shop; bit 5: a slanted edge, `$A126`, its bytes 2-7 read otherwise), byte 1 the entrance it
 *   leads to (→ `$46`, `$A28C`), 2-3 and 4-5 the player's x range (16 bit), 6-7 the y range (`$A0B9`-`$A0E8`
 *   against the player's `$83/$8C` and `$9E`), byte 9 against `$B9` (the player's height?).
 * - **Entrances** (`$9CDE`: 5 bytes at `$A43D + 5 × entrance`): byte 0 the area (→ `$42`, `$9C6B`), 1-2
 *   a pointer to the camera's x (`$9D09` → `$DC:$DD`), 3-4 a pointer to the players' places (`$9D3B`).
 * - **Place names** (`$9CA5`: `$9CBB + area` is a string of the bank 3 table at `$B200`, 0 none), typed in
 *   the status bar as an area starts.
 */
import { PRG, fixed } from './level.ts';

const bank1 = (a: number) => PRG[0x4000 + (a - 0x8000)];
const bank3 = (a: number) => PRG[0xc000 + (a - 0x8000)];
const w16 = (lo: number, hi: number) => {
  const v = lo | (hi << 8);
  return v >= 0x8000 ? v - 0x10000 : v;
};

export interface Exit {
  at: number;
  flags: number;
  /** A shop's door: the shop number; else the entrance and its area. */
  shop: number | null;
  entrance: number;
  toArea: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  bytes: number[];
}

export const entranceArea = (e: number) => bank1(0xa43d + 5 * e);
export function entranceCamera(e: number) {
  const p = bank1(0xa43d + 5 * e + 1) | (bank1(0xa43d + 5 * e + 2) << 8);
  return bank1(p) | (bank1(p + 1) << 8);
}

export function exitsOf(area: number): Exit[] {
  const list = bank1(0xa748 + 2 * area) | (bank1(0xa749 + 2 * area) << 8);
  const out: Exit[] = [];
  for (let k = 0; ; k++) {
    const p = bank1(list + 2 * k) | (bank1(list + 2 * k + 1) << 8);
    if (p >> 8 === 0) break;
    const r = Array.from({ length: 10 }, (_, i) => bank1(p + i));
    const shop = r[0] & 0x80 ? r[1] : null;
    out.push({
      at: p, flags: r[0], shop, entrance: shop === null ? r[1] : -1, toArea: shop === null ? entranceArea(r[1]) : -1,
      x0: w16(r[2], r[3]), x1: w16(r[4], r[5]), y0: r[6], y1: r[7], bytes: r,
    });
  }
  return out;
}

/** The game's text encoding: A-Z $C0-$D9, a-z $DA-$F3, space 0. */
export function text(bytes: number[]): string {
  const map: Record<number, string> = { 0xb0: '*', 0xb6: '.', 0xb4: '-', 0x3a: "'", 0xf7: '3', 0xb1: '"', 0xb2: '!', 0xb3: '?', 0xba: ',', 0xb9: '&' };
  return bytes
    .map((b) => (b >= 0xc0 && b <= 0xd9 ? String.fromCharCode(65 + b - 0xc0) : b >= 0xda && b <= 0xf3 ? String.fromCharCode(97 + b - 0xda) : b === 0 ? ' ' : map[b] ?? `{${b.toString(16)}}`))
    .join('');
}

/** String n of a bank's table (`$CB1D`: bank 1 at `$8020`; `$CB1F`: bank 3 at `$B200`), up to its $05. */
export function string(n: number, bank: 1 | 3 = 3): string {
  const read = bank === 1 ? bank1 : bank3;
  const table = bank === 1 ? fixed(0xcb1d) | (fixed(0xcb1e) << 8) : fixed(0xcb1f) | (fixed(0xcb20) << 8);
  const p = read(table + 2 * n) | (read(table + 2 * n + 1) << 8);
  const out: number[] = [];
  for (let i = 0; i < 200 && read(p + i) !== 5; i++) out.push(read(p + i));
  return text(out);
}

/** The place name the status bar types for an area ('' for the school's inside: no name). */
export function placeName(area: number): string {
  const n = bank1(0x9cbb + area);
  return n ? string(n).replace(/\*/g, '').trim() : area >= 0x1d ? 'River City High (inside)' : '';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (let a = 0; a < 0x23; a++) {
    const ex = exitsOf(a).map((e) =>
      e.shop !== null ? `shop ${e.shop.toString(16)} at x ${e.x0}` : `→ ${e.toArea.toString(16)} (entrance ${e.entrance.toString(16)}, x ${e.x0}…${e.x1}, y ${e.y0}…${e.y1})`,
    );
    console.log(`${a.toString(16).padStart(2, '0')} ${placeName(a)}: ${ex.join('; ')}`);
  }
}
