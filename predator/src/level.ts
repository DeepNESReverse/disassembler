/**
 * The stages as the cartridge stores them (STATUS §4). Predator is MMC1: PRG 128 KB in eight 16 KB
 * banks (the last fixed at $C000), CHR 128 KB switched in two 4 KB halves.
 *
 * - **The stage records** lie in the fixed bank, 27 + 4 × sections bytes each, the first at `$FA7C`
 *   (`$C165` puts it in `$4B/$4C`; `$E252` loads one). A record:
 *     0  → `$0588` the sections less one     1  → `$0587` the width mask: a section is (mask + 1) × 256 px
 *     wide; the sections × the width is always 2048 px (the 64 column records of a layout slot)
 *     2  → `$07BA`          3  → `$05DD` the PRG bank of the stage's layout (0-2)
 *     4  → `$04` CHR bank at PPU $0000 (sprites)   5  → `$05` CHR bank at PPU $1000 (background)
 *     6  → `$EF`   7 → `$EE`   8 → `$17` the first section   9 → `$16` the camera's page
 *     10 → `$07A0`          11 → the stage number `$000D`
 *     12 → the music (`$F4E1`: eight channel pointers from bank 5 to `$0796`)
 *     13-14 → the big-stage entry this stage belongs to
 *     15-18 → `$0507`/`$0509`: the palette fade-in and fade-out scripts (bank 6)
 *     19-20, 21-22 → the next stage's record: the way out and the other way out (`$E298`, A = 0/1)
 *     23-24 → a table per layout bank (`$F968`, `$F9DD`, `$FA2A`)
 *     25-26 → `$18/$19` the blocks ($BC00)
 *     27 + 4k → `$1A/$1B` section k's columns, `$1C/$1D` its attributes (`$E26E`, k = `$17`)
 * - **The sections** are rooms: the stage moves `$17` and loads another section's pointers when the
 *   hero leaves one (stage 3: sections 0 → 1 → 3 on the run).
 * - A record whose first byte is `$FE` leads to a big stage: bytes 1-2 point at its entry in the
 *   chain at `$FE7A` (7 bytes each: `$FF`, the big stage's number (`$000D` = `$7F` + it), a kind,
 *   the next stage's record, the entry itself); `$FD` at `$FEA4` is the end.
 * - **The layout** (`$C811`-`$C8C0`, with the layout bank at $8000): a 16-byte record per 32-px
 *   column at `columns + 16 × (x / 32)`; its bytes 2-14 are the column's 13 blocks top to bottom.
 *   A block is 32 × 16 px, two 16-px metatiles side by side: the left half is metatile `id`, the
 *   right `id + 1`, each four tile numbers at `blocks + 4 × metatile` — top left, bottom left,
 *   top right, bottom right. The field is nametable rows 4-29 (208 px; the status bar is rows 0-3).
 * - **The attributes**: 8 bytes per 32-px column at `attrs + 8 × (x / 32)`, bytes 1-7 the
 *   attribute bytes of nametable attribute rows 1-7 (`$C8C1` → `$0165`, written down `$23C8 + x/32`).
 * - **The palette**: the fade-in script's last step (the one held 255 frames): 17-byte steps from
 *   `$0507`, the background's 16 colours `$0F` and the step's first 15 bytes.
 */
import { romFile } from './rom.ts';

const file = romFile();
/** PRG ROM, 128 KB: bank n (16 KB) at n × 0x4000. */
export const prg = file.subarray(16, 16 + 0x20000);
/** CHR ROM, 128 KB. */
export const chr = file.subarray(16 + 0x20000, 16 + 0x40000);

/** A byte of the fixed bank ($C000-$FFFF). */
const fixed = (a: number) => prg[0x1c000 + (a - 0xc000)];
const fixedWord = (a: number) => fixed(a) | (fixed(a + 1) << 8);
/** A byte of a switchable bank at $8000-$BFFF. */
const banked = (bank: number, a: number) => prg[bank * 0x4000 + (a - 0x8000)];

export interface Stage {
  /** The record's address (fixed bank). */
  record: number;
  /** `$000D`. */
  number: number;
  width: number;
  bank: number;
  chrSprites: number;
  chrBackground: number;
  music: number;
  fadeIn: number;
  fadeOut: number;
  exits: [number, number];
  blocks: number;
  /** Each section's column records and attribute columns. */
  sections: { columns: number; attrs: number }[];
  /** The camera's first page (`$16`). */
  startPage: number;
  raw: number[];
}

export function stageAt(record: number): Stage {
  const count = fixed(record) + 1;
  const r = Array.from({ length: 27 + 4 * count }, (_, i) => fixed(record + i));
  const w = (i: number) => r[i] | (r[i + 1] << 8);
  return {
    record,
    number: r[11],
    width: (r[1] + 1) * 256,
    bank: r[3],
    chrSprites: r[4],
    chrBackground: r[5],
    music: r[12],
    fadeIn: w(15),
    fadeOut: w(17),
    exits: [w(19), w(21)],
    blocks: w(25),
    sections: Array.from({ length: count }, (_, k) => ({ columns: w(27 + 4 * k), attrs: w(29 + 4 * k) })),
    startPage: r[9],
    raw: r,
  };
}

/** A big stage's entry in the chain at `$FE7A`. */
export interface BigStage {
  entry: number;
  /** `$000D`: `$80` for the first. */
  number: number;
  kind: number;
  next: number;
}

export const FIRST_RECORD = 0xfa7c;
export const CHAIN = 0xfe7a;

/** Every stage and big stage, from the first record through both ways out and the chain. */
export function walk(): { stages: Stage[]; bigs: BigStage[] } {
  const stages = new Map<number, Stage>();
  const bigs = new Map<number, BigStage>();
  const queue = [FIRST_RECORD, ...Array.from({ length: 6 }, (_, k) => CHAIN + 7 * k)];
  while (queue.length) {
    const a = queue.shift()!;
    if (stages.has(a) || bigs.has(a)) continue;
    const m = fixed(a);
    if (m === 0xff) {
      const b = { entry: a, number: 0x7f + fixed(a + 1), kind: fixed(a + 2), next: fixedWord(a + 3) };
      bigs.set(a, b);
      queue.push(b.next);
    } else if (m === 0xfe) queue.push(fixedWord(a + 1));
    else if (m !== 0xfd) {
      const s = stageAt(a);
      stages.set(a, s);
      queue.push(...s.exits);
    }
  }
  return {
    stages: [...stages.values()].sort((x, y) => x.number - y.number),
    bigs: [...bigs.values()].sort((x, y) => x.number - y.number),
  };
}

/** The stage's background palette (32 entries, sprites' zero): its fade-in script's last step. */
export function paletteOf(s: Stage): number[] {
  for (let a = s.fadeIn; a < 0xc000; a += 17) {
    const step = Array.from({ length: 17 }, (_, i) => banked(6, a + i));
    if (step[0] === 0xff) break;
    if (step[16] === 0xff) return [0x0f, ...step.slice(0, 15), ...new Array(16).fill(0x0f)];
  }
  throw new Error(`no held step in the fade-in at $${s.fadeIn.toString(16)}`);
}

export interface MapData {
  /** Width and height in tiles. */
  w: number;
  h: number;
  /** Tile numbers, row by row (background pattern table). */
  tiles: Uint16Array;
  /** The palette (0-3) of each 16 × 16 cell, row by row. */
  pal: Uint8Array;
  /** Block ids per 32-px column, 13 each. */
  blocks: number[][];
}

/** Map rows: 26 tile rows (nametable rows 4-29). */
export const ROWS = 26;

export function decodeMap(s: Stage, section = 0): MapData {
  const { columns, attrs } = s.sections[section];
  const cols = s.width / 32;
  const w = s.width / 8;
  const h = ROWS;
  const tiles = new Uint16Array(w * h);
  const pal = new Uint8Array((w / 2) * (h / 2));
  const blocks: number[][] = [];
  for (let c = 0; c < cols; c++) {
    const rec = columns + 16 * c;
    const ids = Array.from({ length: 13 }, (_, i) => banked(s.bank, rec + 2 + i));
    blocks.push(ids);
    ids.forEach((id, row) => {
      for (let half = 0; half < 2; half++) {
        const mt = s.blocks + 4 * ((id + half) & 0xff);
        const [tl, bl, tr, br] = [0, 1, 2, 3].map((i) => banked(s.bank, mt + i));
        const tx = c * 4 + half * 2;
        const ty = row * 2;
        tiles[ty * w + tx] = tl;
        tiles[(ty + 1) * w + tx] = bl;
        tiles[ty * w + tx + 1] = tr;
        tiles[(ty + 1) * w + tx + 1] = br;
      }
    });
    // Attribute rows 1-7 cover nametable rows 4-31; the map's row 0 is nametable row 4.
    const attr = attrs + 8 * c;
    for (let ar = 1; ar <= 7; ar++) {
      const v = banked(s.bank, attr + ar);
      for (let q = 0; q < 4; q++) {
        const cy = (ar * 4 + (q >> 1) * 2 - 4) / 2; // 16-px cell row in the map
        const cx = c * 2 + (q & 1);
        if (cy >= 0 && cy < h / 2) pal[cy * (w / 2) + cx] = (v >> (q * 2)) & 3;
      }
    }
  }
  return { w, h, tiles, pal, blocks };
}
