/**
 * Tiny Toon Adventures' stage parts as the cartridge keeps them (STATUS §4).
 *
 * - A stage part (`$53`, 0-$16) starts at a section: `$F132 + part` (fixed bank).
 * - A section (`$063A`, 1-$32) is an 8-byte record at `$8003 + 8 s` in the level banks (`$E8C5`):
 *   0 the map; 1 the start x (16-px units, `$06`); 2 the start y (16-px units, `$07`); 3 the screen
 *   count in the high nibble (`$EAB7` fills that many pointers at `$0700`), then bit 0 a vertical part (`$78`), bit 1 x + 8 (`$61`), bit 2 `$70`,
 *   bit 3 a tall part (`$062F`, 14 block rows); 4 bit 0 `$066C`; 5-7 `$07B4/$07B5/$07B7`.
 * - The level banks: parts below $0F have banks 2,3 at `$8000-$BFFF`, the rest 4,5 (`$F75C`).
 * - A map m (`$E8C5`, `$EA65`): its screens start at the word `$8199 + 2m`, each $30 bytes (8 × 6
 *   blocks of 32 × 32 px, rows of 8), $70 in a tall part (8 × 14), $40 in a vertical one (8 × 8);
 *   the four quarter tables (top-left, top-right, bottom-left, bottom-right metatile of a block) at
 *   the 4 words `word($81ED) + 8m`; the attribute byte of a block at the word `$8335 + 2m`.
 * - A metatile (16 × 16) is four tiles from the fixed bank's tables: top-left `$F1BB`, bottom-left
 *   `$F2BB`, top-right `$F3BB`, bottom-right `$F4BB` (`$F1B3`, `$EE0E`, `$EECC`).
 * - The background CHR: `$D51E + s` (bit 7: no animation) picks a pair R0,R1 at `$D550` (`$D505`);
 *   R1 steps $40-$46 every 8 frames when animated (`$D57A`).
 * - The palette: bank 5's `$B17B + s` → the word `$B1AE + 2 i` → 17 bytes to `$06D9` (`$B165`).
 * - The exits of a section: bank 7's word `$B917 + 2 s` → entries [to section, x, y], ended by a byte
 *   ≥ $80 (`$B81A`): x is (16-px column << 4) | screen, y (16-px row << 4) | y screen; to = 0 ends
 *   the part.
 */
import { romFile } from './rom.ts';

export const file = romFile();
export const prg = file.subarray(16, 16 + file[4] * 0x4000);
export const chr = file.subarray(16 + file[4] * 0x4000);
/** A byte of PRG bank `b` (8 KB) at CPU address `a` (its window's offset is `a & $1FFF`). */
export const bank8 = (b: number, a: number) => prg[b * 0x2000 + (a & 0x1fff)];
export const word8 = (b: number, a: number) => bank8(b, a) | (bank8(b, a + 1) << 8);
/** A byte of the fixed banks (`$C000-$FFFF`, the PRG's last 16 KB). */
export const fixed = (a: number) => prg[prg.length - 0x4000 + (a - 0xc000)];
export const fixedWord = (a: number) => fixed(a) | (fixed(a + 1) << 8);

/** A byte at `$8000-$BFFF` with the level pair `p` (2 or 4) there. */
export const pair = (p: number, a: number) => bank8(a < 0xa000 ? p : p + 1, a);
export const pairWord = (p: number, a: number) => pair(p, a) | (pair(p, a + 1) << 8);

export const PARTS = 0x17;
export const SECTIONS = 0x33;
/** The level bank pair of a stage part (`$F75C`). */
export const pairOfPart = (part: number) => (part < 0x0f ? 2 : 4);
/** The section a stage part starts in (`$F132`). */
export const firstSection = (part: number) => fixed(0xf132 + part);

export interface Section {
  index: number;
  map: number;
  x: number;
  y: number;
  screens: number;
  vertical: boolean;
  xHalf: boolean;
  flag70: boolean;
  tall: boolean;
  raw: number[];
}

export function section(s: number, p = 2): Section {
  const base = pairWord(p, 0x8001) + 8 * s;
  const raw = Array.from({ length: 8 }, (_, i) => pair(p, base + i));
  return {
    index: s,
    map: raw[0],
    x: raw[1],
    y: raw[2],
    screens: raw[3] >> 4,
    vertical: (raw[3] & 1) !== 0,
    xHalf: (raw[3] & 2) !== 0,
    flag70: (raw[3] & 4) !== 0,
    tall: (raw[3] & 8) !== 0,
    raw,
  };
}

export interface Exit {
  to: number;
  col: number;
  screen: number;
  row: number;
  yScreen: number;
}

/** The exits of a section (bank 7's table at `$B917`). */
export function exits(s: number): Exit[] {
  const b7 = (a: number) => bank8(7, a);
  let a = b7(0xb917 + 2 * s) | (b7(0xb918 + 2 * s) << 8);
  const out: Exit[] = [];
  for (let k = 0; k < 32; k++) {
    const to = b7(a);
    if (to & 0x80) break;
    const x = b7(a + 1);
    const y = b7(a + 2);
    out.push({ to, col: x >> 4, screen: x & 15, row: y >> 4, yScreen: y & 15 });
    a += 3;
  }
  return out;
}

/** The background CHR pair (R0, R1: 2-KB banks at $0000 and $0800) of a section, and if R1 steps. */
export function chrOf(s: number) {
  const k = fixed(0xd51d + s);
  const i = (k << 1) & 0xff;
  return { r0: fixed(0xd550 + i), r1: fixed(0xd551 + i), animated: (k & 0x80) === 0 };
}

/**
 * The 16 background colours of a section as play shows them: bank 5's 17 bytes (`$B165`) give
 * groups 0-2, their 17th byte (`$3F10`, the backdrop's mirror, written last) the backdrop, and group
 * 3 is the status bar's `0F 0F 20 38`, set at the part's start (`$D357`).
 */
export function paletteOf(s: number): number[] {
  const i = bank8(5, 0xb17b + s);
  const a = bank8(5, 0xb1ae + 2 * i) | (bank8(5, 0xb1af + 2 * i) << 8);
  const p = Array.from({ length: 16 }, (_, k) => bank8(5, a + k));
  p.splice(12, 4, 0x0f, 0x0f, 0x20, 0x38);
  const back = bank8(5, a + 16);
  for (let g = 0; g < 4; g++) p[g * 4] = back;
  return p;
}

export interface MapData {
  map: number;
  pair: number;
  rows: number;
  screens: number;
  vertical: boolean;
  /** Tiles, `w × h`. */
  w: number;
  h: number;
  tiles: Uint8Array;
  /** The palette (0-3) of every 16-px metatile cell, `w/2 × h/2`. */
  pal: Uint8Array;
  /** The metatile of every 16-px cell. */
  meta: Uint8Array;
  /** The block of every 32-px cell, `w/4 × h/4`. */
  blocks: Uint8Array;
}

/**
 * A whole map drawn from the cartridge: `screens` screens of `rows` block rows.
 *
 * The NES's nametable is 240 lines tall, a block row 32: the game draws block rows 0-6 and only the
 * top metatile row of block row 7 (`$EC80`: six `$EE56` calls, one more and a `$EE69` half, then the
 * next nametable's rows from block row 8), so a 240-line screen holds 15 metatile rows and the bottom
 * half of block row 7 is never on screen. A tall part (`$062F`) is 240 + 6 × 32 = 432 lines tall; a
 * vertical part (`$78`) stacks screens of 240 lines (rows 0-7, the 8th's bottom half dropped) — those
 * dropped metatiles are kept in `hidden` for the "never seen" layer.
 */
export function decodeMap(sec: Section, p: number): MapData {
  const m = sec.map;
  const screens = sec.screens;
  const rows = sec.tall ? 14 : sec.vertical ? 8 : 6;
  const stride = sec.vertical ? 0x40 : sec.tall ? 0x70 : 0x30;
  const layout = pairWord(p, 0x8199 + 2 * m);
  const attr = pairWord(p, 0x8335 + 2 * m);
  const qbase = pairWord(p, 0x81ed) + 8 * m;
  const quads = [0, 1, 2, 3].map((k) => pairWord(p, qbase + 2 * k));
  // Metatile rows of one screen as the game lays them: rows past the 15th of a 240-line screen move
  // up by one (the 16th, block row 7's bottom, is dropped).
  const metaRows = sec.tall ? 27 : sec.vertical ? 15 : 12;
  const rowOf = (my: number) => (my < 15 ? my : my === 15 ? -1 : my - 1);
  const bw = sec.vertical ? 8 : 8 * screens;
  const bh = sec.vertical ? rows * screens : rows;
  const w = bw * 4;
  const h = (sec.vertical ? metaRows * screens : metaRows) * 2;
  const tiles = new Uint8Array(w * h);
  const pal = new Uint8Array((w / 2) * (h / 2));
  const meta = new Uint8Array((w / 2) * (h / 2));
  const blocks = new Uint8Array(bw * bh);
  const T = [0xf1bb, 0xf2bb, 0xf3bb, 0xf4bb]; // TL, BL, TR, BR
  for (let s = 0; s < screens; s++) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 8; c++) {
        const b = pair(p, layout + s * stride + r * 8 + c);
        const bx = sec.vertical ? c : s * 8 + c;
        const by = sec.vertical ? s * rows + r : r;
        blocks[by * bw + bx] = b;
        const at = pair(p, attr + b);
        for (let q = 0; q < 4; q++) {
          // quarters: 0 TL, 1 TR, 2 BL, 3 BR
          const mt = pair(p, quads[q] + b);
          const row = rowOf(r * 2 + (q >> 1));
          if (row < 0) continue;
          const mx = bx * 2 + (q & 1);
          const my = (sec.vertical ? s * metaRows : 0) + row;
          meta[my * (w / 2) + mx] = mt;
          pal[my * (w / 2) + mx] = (at >> (2 * q)) & 3;
          const tx = mx * 2;
          const ty = my * 2;
          tiles[ty * w + tx] = fixed(T[0] + mt);
          tiles[(ty + 1) * w + tx] = fixed(T[1] + mt);
          tiles[ty * w + tx + 1] = fixed(T[2] + mt);
          tiles[(ty + 1) * w + tx + 1] = fixed(T[3] + mt);
        }
      }
    }
  }
  return { map: m, pair: p, rows, screens, vertical: sec.vertical, w, h, tiles, pal, meta, blocks };
}
