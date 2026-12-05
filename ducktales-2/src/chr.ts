/**
 * The CHR-RAM's 8 KB as the game unpacks them from the cartridge (STATUS §4), decoded here:
 *
 * - `$C180-$C186` takes the word at bank 0's `$AE07 + 27 × level` (a list in bank 5) and calls the
 *   unpacker `$CF3A`; the run's lists (src/experiments/chr-check.ts): `$BB28 + 8 × level` for the
 *   levels (the ship: Bermuda's `$BB30`), `$BB10` the title, `$BB18` the "stage clear" screen,
 *   `$BB20` the item shop and the world map.
 * - `$CF3A-$CF8E`: for each 1 KB of the CHR-RAM (j = 0-7, PPU `$0400 × j`) the j-th byte of the list
 *   is a chunk id X (`$CF8F-$CF9D`, bank 5); bank 1's `$8000,X` / `$8001,X` give the chunk's address:
 *   low byte, then high byte whose top two bits + 1 are the bank and whose low six bits | `$80` the
 *   address' high byte (`$CFA3-$CFBB`).
 * - The chunk (read by `$D093-$D0AE`, which goes on into the next bank past `$BFFF`): its first byte is
 *   the escape; then a byte other than the escape is written as it is; the escape, a count n and a
 *   value write the value n times; the escape and 0 end the chunk (`$CF5F-$CF77`).
 * - Then two patch lists (`$C189-$C1A5`: the words at bank 0's `$AE19` and `$AE1B + 27 × level`, set by
 *   `$CF2F`, unpacked a piece a frame by `$CFDD-$D074` through the NMI's buffer): entries of two
 *   bytes, A and a chunk id, ended by `$FF`; the chunk goes to PPU `$64 << 8 | A << 4` — the first
 *   list with `$64` = `$10` (`$C189`: the background's pattern table), the second with `$64` = 0 (the
 *   sprites').
 *   node --experimental-strip-types --no-warnings src/chr.ts   — the levels against the PPU (runs/chr/)
 */
import { existsSync, readFileSync } from 'node:fs';
import { banked, prg, LEVELS } from './level.ts';

const word = (bank: number, a: number) => banked(bank, a) | (banked(bank, a + 1) << 8);

/** One chunk unpacked: its bytes (1 KB for a whole one). */
export function chunk(id: number): number[] {
  const lo = banked(1, 0x8000 + id);
  const hi = banked(1, 0x8001 + id);
  const bank = (hi >> 6) + 1;
  // As `$D093`: a linear read over the PRG from the bank's address on.
  let at = bank * 0x4000 + ((((hi & 0x3f) | 0x80) << 8) | lo) - 0x8000;
  const next = () => prg[at++];
  const esc = next();
  const out: number[] = [];
  for (;;) {
    const v = next();
    if (v !== esc) {
      out.push(v);
      continue;
    }
    const n = next();
    if (n === 0) break;
    const w = next();
    for (let i = 0; i < n; i++) out.push(w);
  }
  return out;
}

/** The CHR-RAM after the list at bank 5's `list` is unpacked. */
export function unpack(list: number): Uint8Array {
  const chr = new Uint8Array(0x2000);
  for (let j = 0; j < 8; j++) chr.set(chunk(banked(5, list + j)).slice(0, 0x400), 0x400 * j);
  return chr;
}

/** Level `l`'s list: the word at bank 0's `$AE07 + 27 l` (`$C180-$C186`). */
export const levelList = (l: number) => word(0, 0xae07 + 27 * l);

/** A patch list's entries: [PPU address, chunk id]. */
export function patches(list: number, high: number): [number, number][] {
  const out: [number, number][] = [];
  for (let p = list; banked(5, p) !== 0xff; p += 2) out.push([(high << 8) | (banked(5, p) << 4), banked(5, p + 1)]);
  return out;
}

/**
 * Level `l`'s CHR-RAM as the game leaves it once the level is loaded: the list, then the patches. A
 * chunk shorter than 1 KB leaves the rest of its kilobyte as it was: before every level the last
 * screen unpacked is list `$BB18` (the run: frames 7 836, 15 234, 21 922, 25 939, 39 327 … 40 686), so
 * it lies under the level's (the underground's seventh chunk is 512 bytes: its tiles `$A0-$BF` are
 * that screen's).
 */
export function levelChr(l: number): Uint8Array {
  const chr = unpack(0xbb18);
  for (let j = 0; j < 8; j++) chr.set(chunk(banked(5, levelList(l) + j)).slice(0, 0x400), 0x400 * j);
  for (const [list, high] of [[word(0, 0xae19 + 27 * l), 0x10], [word(0, 0xae1b + 27 * l), 0]] as const)
    for (const [at, id] of patches(list, high)) chr.set(chunk(id).slice(0, 0x2000 - at), at);
  return chr;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (let l = 0; l < LEVELS; l++) {
    const list = levelList(l);
    const chr = levelChr(l);
    const sizes = Array.from({ length: 8 }, (_, j) => chunk(banked(5, list + j)).length);
    const path = new URL(`../runs/chr/${l}.bin`, import.meta.url).pathname;
    let note = '';
    if (existsSync(path)) {
      const ppu = new Uint8Array(readFileSync(path));
      let bad = 0;
      const tiles = new Set<number>();
      for (let i = 0; i < 0x1000; i++) if (ppu[i] !== chr[0x1000 + i]) (bad++, tiles.add(i >> 4));
      note = `; against the PPU's $1000-$1FFF at 200 frames in: ${bad} bytes differ, in tiles ${[...tiles].map((t) => '$' + t.toString(16)).join(' ') || '-'}`;
    }
    console.log(`level ${l}: list $${list.toString(16)}, chunks ${sizes.join(' ')} bytes${note}`);
  }
}
