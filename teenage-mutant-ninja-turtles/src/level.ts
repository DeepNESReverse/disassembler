/**
 * The cartridge's areas as data (STATUS §4): MMC1, 8 × 16 KB PRG banks, bank 7 fixed at $C000.
 * `prg` is the whole PRG; `cpu(bank, address)` reads a byte as the CPU sees it with that bank at
 * $8000 (or the fixed bank at $C000-$FFFF).
 */
import { romFile } from './rom.ts';

const file = romFile();
export const prg = file.subarray(16, 16 + file[4] * 0x4000);
export const chr = file.subarray(16 + file[4] * 0x4000, 16 + file[4] * 0x4000 + file[5] * 0x2000);
export const FIXED = 7;

/** The PRG offset of a CPU address with `bank` at $8000. */
export const off = (bank: number, a: number) => (a >= 0xc000 ? FIXED * 0x4000 + a - 0xc000 : bank * 0x4000 + a - 0x8000);
export const cpu = (bank: number, a: number) => prg[off(bank, a)];
export const word = (bank: number, a: number) => cpu(bank, a) | (cpu(bank, a + 1) << 8);

const B1 = 1; // the header tables' bank (the loader at $D34B selects it)

/** A palette as the game builds it at `$059F` (32 bytes): `$F718(n)` whole, `$F72E(n)` in part. */
export function fullPalette(n: number, universal = 0x0f): number[] {
  return paint(new Array(32).fill(universal), word(FIXED, 0xf796 + 2 * n), 0, 0, universal);
}
export function partPalette(pal: number[], n: number, universal = 0x0f): number[] {
  const p = word(FIXED, 0xfa36 + 2 * n);
  return paint(pal.slice(), p, cpu(FIXED, p), 1, universal);
}
// `$F740`: bytes until `$FE`; every fourth entry (X & 3 = 0) is the universal colour `$2C` and takes
// no byte.
function paint(pal: number[], p: number, x: number, y: number, universal: number): number[] {
  for (; cpu(FIXED, p + y) !== 0xfe && x < 32; x++) pal[x] = x & 3 ? cpu(FIXED, p + y++) : universal;
  return pal;
}

export interface MapDef {
  /** `top-<area>` or `in-<area>-<n>`. */
  id: string;
  /** 0-5 (`$48`). */
  area: number;
  /** `$5C`: 0 the overhead map, 1 a side-view interior. */
  inside: boolean;
  /** `$5D`: the interior's number in its area (the overhead map: the area's). */
  index: number;
  /** The tile set (`$4B`/`$4D` table index). */
  set: number;
  /** The bank the blocks' tiles and attributes are read from (`$DD89[$5C]`: 4 overhead, 3 inside). */
  blockBank: number;
  tiles: number; // $4B: 16 tile numbers a block, 4 × 4 by rows
  attrs: number; // $4D: one attribute byte a block
  screens: number; // $60: 64 block numbers a screen, 8 × 8 by rows, in bank 1
  grid: number; // $49: width, height, then the screens by rows (fixed bank)
  w: number;
  h: number;
  ids: number[];
  /** The background's 4 KB CHR bank (`$28`, PPU $1000) and the sprites' (`$27`, PPU $0000). */
  chrBg: number;
  chrSprites: number;
  palette: number[];
}

function grid(p: number) {
  const w = cpu(FIXED, p);
  const h = cpu(FIXED, p + 1);
  return { w, h, ids: Array.from({ length: w * h }, (_, i) => cpu(FIXED, p + 2 + i)) };
}

/** The overhead map of area `a` (0-4; area 6 has none), as the loader at `$D425` sets it. */
export function overhead(a: number): MapDef {
  const g = word(FIXED, 0xf4aa + 2 * a);
  return {
    id: `top-${a + 1}`,
    area: a,
    inside: false,
    index: a,
    set: a,
    blockBank: cpu(FIXED, 0xdd89),
    tiles: word(B1, 0x8001 + 2 * a),
    attrs: word(B1, 0x800b + 2 * a),
    screens: word(B1, 0x8051 + 2 * a),
    grid: g,
    ...grid(g),
    chrBg: cpu(FIXED, 0xd5c8 + a),
    chrSprites: 0x10,
    palette: fullPalette(cpu(FIXED, 0xd636 + a)),
  };
}

/** How many interiors area `a` has (its list at `$F49E[a]` runs to the next area's). */
export function interiorCount(a: number): number {
  const at = (k: number) => (k < 6 ? word(FIXED, 0xf49e + 2 * k) : 0xf510);
  return (at(a + 1) - at(a)) / 2;
}

/** Interior `i` of area `a` (0-5), as the loader at `$D367` sets it. */
export function interior(a: number, i: number): MapDef {
  // `$D367`: area 5 6 + i; area 4 set 0 for its interior 0 (the sewer's tiles: `LDA $5D; BEQ`),
  // `$0C` for its interior `$11`, else the area.
  const set = a === 4 ? 6 + i : a === 3 && i === 0 ? 0 : a === 3 && i === 0x11 ? 0x0c : a;
  const g = word(FIXED, word(FIXED, 0xf49e + 2 * a) + 2 * i);
  const chr = word(FIXED, 0xd5ce + 2 * a) + 2 * i;
  const s = cpu(FIXED, chr + 1);
  let palette = fullPalette(cpu(FIXED, word(FIXED, 0xd63b + 2 * a) + i));
  const part = cpu(FIXED, 0xf76c + s);
  if (part < 0x80) palette = partPalette(palette, part);
  return {
    id: `in-${a + 1}-${i}`,
    area: a,
    inside: true,
    index: i,
    set,
    blockBank: cpu(FIXED, 0xdd8a),
    tiles: word(B1, 0x8015 + 2 * set),
    attrs: word(B1, 0x8033 + 2 * set),
    screens: word(B1, 0x805d + 2 * a),
    grid: g,
    ...grid(g),
    chrBg: cpu(FIXED, chr),
    chrSprites: s,
    palette,
  };
}

export const SCREEN_W = 256;
/**
 * A screen's height: the overhead map's are 256 (8 rows of 32-px blocks, 64 bytes: `$DFDB` × 64, and
 * `$DF23` leaves the y whole), an interior's 192 (6 rows, 48 bytes: × 48, and `$DF23` takes the y
 * apart in `$C0`s). The nametable holds the world modulo 240 either way.
 */
export const screenH = (m: { inside: boolean }) => (m.inside ? 192 : 256);

/** The tile number and palette group at tile (tx, ty) of the whole map; null past the end or in an empty screen. */
export function tileAt(m: MapDef, tx: number, ty: number): { tile: number; group: number; block: number; screen: number } | null {
  const rows = screenH(m) >> 3;
  const sx = tx >> 5;
  const sy = Math.floor(ty / rows);
  if (tx < 0 || ty < 0 || sx >= m.w || sy >= m.h) return null;
  const screen = m.ids[sy * m.w + sx];
  if (screen === 0xff) return null;
  const x = tx & 31;
  const y = ty % rows;
  const block = cpu(B1, m.screens + screen * (m.inside ? 48 : 64) + ((y >> 2) << 3) + (x >> 2));
  const tile = cpu(m.blockBank, m.tiles + block * 16 + (y & 3) * 4 + (x & 3));
  const attr = cpu(m.blockBank, m.attrs + block);
  const group = (attr >> (((y & 2) << 1) | (x & 2))) & 3;
  return { tile, group, block, screen };
}

/**
 * A passage (STATUS §7): where on a map the hero goes through (a sewer hatch, a door, a ladder's
 * end, a map's edge) and where it leads. The handler at `$E68B` takes the current map's list
 * (`$E838`: the table at `$E84F`, by the area inside or entry 6 on the overhead map, then by `$5D`)
 * of 11-byte records, ended by `$FF`: the place (`$7F`, x, y in that cell, near the hero's `$AC/$AD`
 * by less than `$20`, `$28` in area 6), then the new `$5C`, `$5D`, the hero's x and y on the screen
 * (`$0480`, `$0460`: the sprite drawer `$C0C3` takes y from `$0460,X` and x from `$0480,X`) and the camera (`$50:$4F`, `$52:$51`).
 */
export interface Passage {
  from: string;
  cell: number;
  x: number;
  y: number;
  to: string;
  inside: number;
  index: number;
  heroX: number;
  heroY: number;
  camX: number;
  camY: number;
  /** The record's PRG offset. */
  at: number;
}

/** Every list and table the passages are kept in: a list runs to its `$FF` or to the next of these. */
function passageStarts(): Set<number> {
  const out = new Set<number>();
  for (let k = 0; k < 7; k++) {
    const t = word(FIXED, 0xe84f + 2 * k);
    out.add(t);
    for (let i = 0; i < 24; i++) {
      const p = word(FIXED, t + 2 * i);
      if (p >= 0xe850 && p < 0xf000) out.add(p);
    }
  }
  return out;
}
let starts: Set<number> | null = null;

export function passages(m: MapDef): Passage[] {
  starts ??= passageStarts();
  const table = word(FIXED, 0xe84f + 2 * (m.inside ? m.area : 6));
  let p = word(FIXED, table + 2 * m.index);
  const out: Passage[] = [];
  // Past the end of an area's list the word is no pointer into the fixed bank (the dam, area 2's
  // interior 1, has none: it is left by its bombs, STATUS §7).
  if (p < 0xc000 || p >= 0xfffa) return out;
  // Area 4's interior 16 has no `$FF`: its two records run into area 5's table at `$EDCF`.
  for (let n = 0; n < 64 && cpu(FIXED, p) !== 0xff && (n === 0 || !starts.has(p)); n++, p += 11) {
    const b = (k: number) => cpu(FIXED, p + k);
    const inside = b(3);
    const index = b(4);
    out.push({
      from: m.id,
      cell: b(0),
      x: b(1),
      y: b(2),
      to: inside ? `in-${m.area + 1}-${index}` : `top-${index + 1}`,
      inside,
      index,
      heroX: b(5),
      heroY: b(6),
      camX: (b(7) << 8) | b(8),
      camY: (b(9) << 8) | b(10),
      at: off(FIXED, p),
    });
  }
  return out;
}

/**
 * Area 5's interior 6 is the fight with the Technodrome (`$E747`: the sewer whose number is `$55`
 * leads to it): its background is drawn by code (`$C9E5`/`$C9C8` rows), its map data are another
 * set's (STATUS §5). The page shows a frame of the run there instead (maps.ts).
 */
export const CODE_DRAWN = 'in-5-6';
