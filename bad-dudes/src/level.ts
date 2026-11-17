/**
 * A level of Bad Dudes as the cartridge holds it (STATUS §5), read the way the game's level setup
 * (`$ACF0`-`$AD37`), its screen lookup (`$AD78`), its column builder (`$AE42`), its row builder
 * (`$B153`) and its section changes (`$B2CE`, `$B340`) read it.
 *
 * The header table: 8 entries of 8 bytes at CPU $AD38 (PRG $0ED38, the 8 KB bank at $A000 during
 * play), entry = the level ($02C0; entry 7 when `$02C1` & $C0 and `$02C1` & $3F = $0D). Four words:
 *   +0  $25  the blocks' tiles: 4 bytes a block, top-left, top-right, bottom-left, bottom-right
 *            (`$AC9E`: $25 + 4 × block; `$AE77` reads +0/+2 for a left column, +1/+3 for a right)
 *   +2  $13  the blocks' palettes, one byte (0-3) a block (`LDA ($13),Y` with Y = the block)
 *   +4  $29  a third table, not read yet
 *   +6  $2B  the screen list: one word a screen, the CPU address of its layout (`$AD78`: ($2B) + 2 × $05)
 * A screen's layout is 16 blocks a row, row after row (`$AE5E`: +$10 a row); the game draws 13
 * rows of it (`$0257`), 26 tiles, the field above the status bar.
 * The tables and the layouts are in the 8 KB bank at $8000 (`BANK_OF_LEVEL`, src/experiments/level-banks.ts).
 *
 * Screen n of the list lies at x = 256 n while the camera only scrolls sideways. Levels 4, 6 and 7
 * (`$02C0` 3, 5, 6) go down in steps: sections (STATUS §5).
 * - `$B308` + 2 × level: the level's section list, a word a section after the first; each section
 *   4 bytes: its first screen ($025A), the screen after the next ($025B), and the camera's right and
 *   left limits in screens ($89, $8A).
 * - `$B384` + 2 × change: the section changes in the order the game takes them (levels 4, 6, 7),
 *   5 bytes: the new section's first screen ($04D9), the screen of rows drawn below while the camera
 *   goes down ($04DA), how far it goes down in pixels ($04D8), $02C2, the first such screen ($05).
 * A section's screens lie side by side from x = 256 × its left limit, as far down as the changes
 * before it took the camera. The first section's screens are 0 up to the next one's left limit.
 */
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

export const prg = parseRom(romFile()).prg;
const word = (o: number) => prg[o] | (prg[o + 1] << 8);
/** The 8 KB bank at $A000 during play: PRG $0E000. */
const high = (cpu: number) => 0x0e000 + (cpu - 0xa000);

export const LEVELS = 7;
/** The PRG offset of the 8 KB bank at $8000 while each level plays (src/experiments/level-banks.ts). */
export const BANK_OF_LEVEL = [0x4000, 0x4000, 0x6000, 0x6000, 0x8000, 0x8000, 0xa000, 0xa000];
/** Rows of blocks the game draws (`$0257`). */
export const ROWS = 13;
export const FIELD = ROWS * 16;
/** Screens of a level that only scrolls sideways: the camera's last screen + 1 (src/experiments/camera-ranges.ts). */
const PLAIN_SCREENS: Record<number, number> = { 0: 6, 2: 8 };
/** Section lists: their CPU address and how many sections each holds (up to where the next begins). */
const SECTION_LIST_OF_LEVEL: Record<number, number> = { 3: 0xb316, 5: 0xb322, 6: 0xb334 };

export interface Placed {
  /** The screen's index in the list, its layout's PRG offset, and where it lies in the world. */
  index: number;
  at: number;
  x: number;
  y: number;
}

export interface Level {
  level: number;
  tiles: number;
  palettes: number;
  third: number;
  listAt: number;
  screens: Placed[];
  width: number;
  height: number;
}

const inBank = (bank: number, cpu: number) => bank + (cpu - 0x8000);

export function screenOf(n: number, index: number): number {
  const listAt = word(high(0xad38 + 8 * n + 6));
  return inBank(BANK_OF_LEVEL[n], word(high(listAt + 2 * index)));
}

/** The level's sections after the first: [first screen, limit right, limit left] each. */
export function sectionsOf(n: number): { first: number; right: number; left: number }[] {
  const list = SECTION_LIST_OF_LEVEL[n];
  if (!list) return [];
  const firstEntry = word(high(list));
  const out = [];
  for (let p = list; p < firstEntry; p += 2) {
    const e = high(word(high(p)));
    out.push({ first: prg[e], right: prg[e + 2], left: prg[e + 3] });
  }
  return out;
}

/** The section changes ($B384), in the game's order, as levels 4, 6, 7 take them. */
export function changesOf(n: number): { first: number; below: number; down: number }[] {
  let k = 0;
  for (const l of [3, 5, 6]) {
    const count = sectionsOf(l).length;
    if (l === n) {
      return Array.from({ length: count }, (_, i) => {
        const e = high(word(high(0xb384 + 2 * (k + i))));
        return { first: prg[e], below: prg[e + 1], down: prg[e + 2] };
      });
    }
    k += count;
  }
  return [];
}

export function level(n: number): Level {
  const at = high(0xad38 + 8 * n);
  const bank = BANK_OF_LEVEL[n];
  const screens: Placed[] = [];
  const sections = sectionsOf(n);
  const changes = changesOf(n);
  const firstCount = sections.length ? sections[0].left + 1 : PLAIN_SCREENS[n];
  for (let i = 0; i < firstCount; i++) screens.push({ index: i, at: screenOf(n, i), x: 256 * i, y: 0 });
  let y = 0;
  sections.forEach((s, k) => {
    y += changes[k].down;
    for (let i = 0; i <= s.right - s.left; i++) {
      screens.push({ index: s.first + i, at: screenOf(n, s.first + i), x: 256 * (s.left + i), y });
    }
  });
  const width = Math.max(...screens.map((s) => s.x)) + 256;
  return {
    level: n, tiles: inBank(bank, word(at)), palettes: inBank(bank, word(at + 2)), third: inBank(bank, word(at + 4)),
    listAt: word(at + 6), screens, width, height: y + FIELD,
  };
}

/** The screen that shows world pixel (x, y): the last placed one that covers it (later sections win). */
export function screenAt(l: Level, x: number, y: number): Placed | undefined {
  for (let i = l.screens.length - 1; i >= 0; i--) {
    const s = l.screens[i];
    if (x >= s.x && x < s.x + 256 && y >= s.y && y < s.y + FIELD) return s;
  }
  return undefined;
}

/** The tile number and palette at world tile (tx, ty), or undefined outside every screen. */
export function tileAt(l: Level, tx: number, ty: number): { tile: number; palette: number } | undefined {
  const s = screenAt(l, tx * 8, ty * 8);
  if (!s) return undefined;
  const lx = tx - s.x / 8;
  const ly = ty - s.y / 8;
  const block = prg[s.at + (ly >> 1) * 16 + (lx >> 1)];
  return { tile: prg[l.tiles + 4 * block + ((ly & 1) << 1) + (lx & 1)], palette: prg[l.palettes + block] & 3 };
}
