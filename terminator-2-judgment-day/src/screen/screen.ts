/**
 * A still screen of a game as data, for swapping its picture (STATUS §40): the background's nametable and
 * attributes, the pattern tables as the PPU had them (and where each 1 KB of them lies in CHR ROM), the sprites
 * (OAM, 8x8 or 8x16), the palette — taken from the headless NES at a frame — and a renderer that draws it
 * back, so a changed screen can be seen before any ROM is patched.
 */
import type { Machine } from '../machine.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';

export interface Screen {
  /** 960 tile numbers then 64 attribute bytes (the first nametable). */
  nametable: number[];
  /** 8 KB: $0000-$1FFF as the PPU saw it. */
  chr: Uint8Array;
  /**
   * For each 1 KB slot of $0000-$1FFF, its offset in CHR ROM — taken modulo the ROM's size, as the board does
   * (Terminator 2's 128 KB: bank $FF is $7F, so slots can be one bank and tile numbers aliases of each other).
   */
  chrSlots: number[];
  oam: number[];
  /** 32 entries; the screen's own (e.g. the fade's target) may be given instead of the PPU's. */
  palette: number[];
  /** $2000: bit 4 the background's table, bit 3 the sprites' (8x8), bit 5 8x16 sprites. */
  ctrl: number;
  /**
   * A background drawn from other banks below a line (the title's split, title-split.ts): its tiles are numbered
   * 256-511 in `nametable` (the ROM's byte is the number - 256), drawn from `chr` (the background table's 4 KB as
   * those banks hold it) at `slots` (each 1 KB's offset in CHR ROM). Rows from `fromRow` on are the low bank's;
   * the row before (`fromRow - 1`) is where the switch lands, so its tiles must be alike in both; rows from
   * `toRow` on are the game's again (its own switch, for text below the picture).
   */
  low?: { chr: Uint8Array; slots: number[]; fromRow: number; toRow: number };
}

/**
 * `line`: the scanline whose CHR banks are the picture's (a screen may switch banks under it, for its text); `nt`:
 * the nametable it is drawn in (the head after level 2: 1).
 */
export function capture(m: Machine, palette?: number[], line = 200, nt = 0): Screen {
  const s = (m.ppu as unknown as { snapshot(): { nametables: Uint8Array; chr: Uint8Array; palette: Uint8Array; oam: Uint8Array; ctrl: number; chrLines?: number[][] } }).snapshot();
  const lines = s.chrLines;
  const size = m.cart.chr.length || 0x2000;
  const chrSlots = (lines?.[line] ?? lines?.[100] ?? Array.from({ length: 8 }, (_, k) => k * 0x400)).map((o) => o % size);
  return {
    nametable: Array.from(s.nametables.subarray(nt * 1024, nt * 1024 + 1024)),
    chr: s.chr.slice(),
    chrSlots,
    oam: Array.from(s.oam),
    palette: palette ?? Array.from(s.palette),
    ctrl: s.ctrl,
  };
}

/** Where pattern address `addr` ($0000-$1FFF) lies in CHR ROM (its offset from CHR's start). */
export const chrAt = (sc: Screen, addr: number) => sc.chrSlots[addr >> 10] + (addr & 0x3ff);

/** The CHR addresses of a sprite's tile(s): one for 8x8, two for 8x16 (the top's, the bottom's). */
export const spriteTiles = (sc: Screen, tile: number): number[] => {
  if (sc.ctrl & 0x20) { const table = (tile & 1) * 0x1000, first = tile & 0xfe; return [chrAt(sc, table + first * 16), chrAt(sc, table + (first + 1) * 16)]; }
  return [chrAt(sc, (sc.ctrl & 0x08 ? 0x1000 : 0) + tile * 16)];
};

/** A background tile's CHR address (a number from 256 on: the low banks', see Screen.low). */
export const bgTile = (sc: Screen, tile: number) => {
  if (tile >= 256 && sc.low) { const a = (tile - 256) * 16; return sc.low.slots[a >> 10] + (a & 0x3ff); }
  return chrAt(sc, (sc.ctrl & 0x10 ? 0x1000 : 0) + tile * 16);
};

/** Builds a screen's low banks (Screen.low) from CHR ROM: the four 1 KB banks of the background's table. */
export function lowBanks(chrRom: Uint8Array, banks: number[], fromRow: number, toRow = 30): NonNullable<Screen['low']> {
  const slots = banks.map((b) => (b * 0x400) % chrRom.length);
  const chr = new Uint8Array(0x1000);
  slots.forEach((o, k) => chr.set(chrRom.subarray(o, o + 0x400), k * 0x400));
  return { chr, slots, fromRow, toRow };
}

/** A pattern pixel (0-3) of tile `t` at `base` ($0000 / $1000) in the screen's pattern tables. */
export const pixel = (chr: Uint8Array, base: number, t: number, x: number, y: number) => {
  const o = base + t * 16 + y;
  return ((chr[o] >> (7 - x)) & 1) | (((chr[o + 8] >> (7 - x)) & 1) << 1);
};

/** The background palette (0-3) of the tile at column tx, row ty. */
export const attrOf = (nt: number[], tx: number, ty: number) => {
  const a = nt[960 + (ty >> 2) * 8 + (tx >> 2)];
  return (a >> (((ty & 2) << 1) | (tx & 2))) & 3;
};

/** Pixels (256 x 240, 1 = covered) where sprites other than `skip` show — over the background or not. */
export function spriteMask(sc: Screen, skip: Set<number>): Uint8Array {
  const m = new Uint8Array(256 * 240);
  const tall = (sc.ctrl & 0x20) !== 0, spBase = sc.ctrl & 0x08 ? 0x1000 : 0, h = tall ? 16 : 8;
  for (let n = 0; n < 64; n++) {
    const y0 = sc.oam[n * 4] + 1, t = sc.oam[n * 4 + 1], a = sc.oam[n * 4 + 2], x0 = sc.oam[n * 4 + 3];
    if (y0 >= 240 || skip.has(n) || a & 0x20) continue;
    for (let y = 0; y < h; y++) for (let x = 0; x < 8; x++) {
      const sy = a & 0x80 ? h - 1 - y : y, sx = a & 0x40 ? 7 - x : x;
      const base = tall ? (t & 1) * 0x1000 : spBase, tile = tall ? (t & 0xfe) + (sy >> 3) : t;
      if (pixel(sc.chr, base, tile, sx, sy & 7) && x0 + x < 256 && y0 + y < 240) m[(y0 + y) * 256 + x0 + x] = 1;
    }
  }
  return m;
}

/** Draws the screen: 256 x 240 RGB (0xRRGGBB). `sprites` false leaves them out; `skip`, those OAM indexes. */
export function render(sc: Screen, sprites = true, skip?: Set<number>): Uint32Array {
  const out = new Uint32Array(256 * 240);
  const bg = sc.ctrl & 0x10 ? 0x1000 : 0;
  const col = (i: number) => NES_RGB[sc.palette[i] & 0x3f];
  const bgOpaque = new Uint8Array(256 * 240);
  for (let ty = 0; ty < 30; ty++) for (let tx = 0; tx < 32; tx++) {
    const t = sc.nametable[ty * 32 + tx], p = attrOf(sc.nametable, tx, ty);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = t >= 256 && sc.low ? pixel(sc.low.chr, 0, t - 256, x, y) : pixel(sc.chr, bg, t, x, y), i = (ty * 8 + y) * 256 + tx * 8 + x;
      out[i] = col(v ? p * 4 + v : 0);
      bgOpaque[i] = v ? 1 : 0;
    }
  }
  if (!sprites) return out;
  const tall = (sc.ctrl & 0x20) !== 0, spBase = sc.ctrl & 0x08 ? 0x1000 : 0;
  // Lower OAM index wins: draw from the last to the first.
  for (let n = 63; n >= 0; n--) {
    const y0 = sc.oam[n * 4] + 1, t = sc.oam[n * 4 + 1], a = sc.oam[n * 4 + 2], x0 = sc.oam[n * 4 + 3];
    if (y0 >= 240 || skip?.has(n)) continue;
    const h = tall ? 16 : 8;
    for (let y = 0; y < h; y++) for (let x = 0; x < 8; x++) {
      const sy = a & 0x80 ? h - 1 - y : y, sx = a & 0x40 ? 7 - x : x;
      const base = tall ? (t & 1) * 0x1000 : spBase, tile = tall ? (t & 0xfe) + (sy >> 3) : t;
      const v = pixel(sc.chr, base, tile, sx, sy & 7);
      const X = x0 + x, Y = y0 + y;
      if (!v || X > 255 || Y > 239) continue;
      if (a & 0x20 && bgOpaque[Y * 256 + X]) continue;
      out[Y * 256 + X] = col(16 + (a & 3) * 4 + v);
    }
  }
  return out;
}
