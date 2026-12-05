/**
 * The areas (streets, sewers, rooms, the menu frame, the city map) as the cartridge stores them.
 * Defenders of Dynatron City is MMC3: PRG 128 KB in sixteen 8 KB banks (`$C000` = bank 14, `$E000` =
 * bank 15, fixed); the game writes bank select `$86`/`$87`: R6 at `$8000`, R7 at `$A000`, and bit 7
 * set — the 2 KB registers R0/R1 answer at PPU `$1000-$1FFF`, the background's table (PPUCTRL `$90`).
 * RAM `$75-$7C` keep R0-R7 (`$C382` writes them back).
 *
 * Proofs (src/experiments/, kit tools in libs/kit/src):
 *   [vo]  vram-origins.ts 1700 2000: the field's columns go out at `$CA78` (NMI) from `$23-$3A`
 *         (24 tiles) and `$3B-$40` (6 attribute bytes) — the status bar's writes are `$BBxx` (bank 11).
 *   [ww]  who-writes.ts 1700 2000 23 40: `$CC32-$CC44` fill `$23-$3A` 4 bytes per metatile from
 *         bank 6/7 data, `$CBD9`/`$CC88` fill `$3B-$40` with a stride of 8 (dis.ts 1CB40:CB40:180).
 *   [cl]  callers-of.ts 0BB80: `$BB80` is called from `$D367` only, Y = `$80` (`$8CBE LDY $80`).
 *   [ac]  area-cells.ts: `$B2/$B3`, `$B6/$B7`, `$74`, `$01A6` over the run = the tables' entries for
 *         `$80` (1E: `$AA60/$AB50`, bank 6 `$9FE2`; 3C: `$A4C0/$A5E0`, bank 6 `$AF92`).
 *   [chr] chr-lines.ts: on lines 0-189 the background's 1 KB banks are R0 R0+1 R1 R1+1 (08 09 04 05 in
 *         area 30, 08 09 6C 6D in 60), from line 190 the status bar's 32 33 1A 1B.
 *   [fc]  field-check.ts: the PPU's visible field = the decoded map at the camera `$14:$13` — every
 *         tile, palette, CHR half and colour (frames 1500, 2550, 6000, 17000, 29000).
 *   [fl]  forced-load.ts: the game made to load each area 0-69 itself; 42 whole, the rest animation.
 *   [aw]  area-widths.ts: screens × 48 bytes = the map's length for 68 of 70 areas (2 unknowable).
 *
 * The area is RAM `$80` [cl]. `$D351` (fixed bank) loads area Y:
 *   - `$12` = `$D609,Y & $0F`: the area's last screen; an area is (`$12` + 1) × 256 px wide [aw]
 *     (cameras seen: area 30 up to 1023, area 60 up to 1279 = width − 257). The high nibble is not
 *     read there (unproven: a kind — streets 2, sewers 1, rooms 0, the menu frame 5/7, the title 3).
 *   - R6/R7 ← banks 4/5 (`$C34F` X=4), then `$BB80` in PRG bank 5 reads tables of 70 bytes, one
 *     byte per area — 70 areas, 0-69 (the tables abut: `$BBCC` + 6 × 70 = `$BD70` … `$BE1A` + 70 =
 *     `$BE60`, where a table indexed by `$03` begins) [ac]:
 *       `$BBCC`/`$BC12` → `$BA/$BB`  the background palette's CHR address (below)
 *       `$BC58`/`$BC9E` → `$B2/$B3`  the map: metatile ids
 *       `$BCE4`/`$BD2A` → `$B6/$B7`  the attribute map
 *       `$BD70`/`$BDB6` → `$B8/$B9`  not read by the drawing (unproven: objects; 0 in sewers)
 *       `$BE1A`          → the metatile set s (0-9): `$74` = `$BE10,s` (the 8 KB PRG bank at
 *                         `$8000`, bank + 1 at `$A000`), `$01A6/$01A7` = word `$BDFC + 2s`
 *   - `$BE70` (bank 5): the CHR banks: pointer lo `$BE92,Y` hi `$BED8,Y` → 3 bytes for the MMC3
 *     registers listed at `$D043` (0, 1, 5; RAM `$75`, `$76`, `$7A`): R0, R1 = the background's two
 *     2 KB halves (tiles `$00-$7F`, `$80-$FF`) [chr], R5 a sprite bank.
 *   - `$FA0F` with A/X = `$BA/$BB` → `$F9EE` and `$F8B7`: the palette is read from CHR ROM through
 *     the PPU: R0 ← `(($BB >> 2) & $0E) | $70` (`$F86B,7`), PPU address `$1000 | ($BB & 7) << 8 | $BA`;
 *     the 16 bytes after the read buffer's dummy are the target of the fade-in (`$0193-$01A2` →
 *     `$C5-$D4` → the PPU). CHR offset `((($BB >> 2) & $0E) | $70) × $400 + ($BB & 7) × $100 + $BA`
 *     (area 60: `$1D980` = 0F 11 08 10 0F 00 17 28 0F 07 00 10 0F 00 16 27, the PPU's) [fc].
 *
 * The field (`$CB40` the column builder, `$CA78` in the NMI writes it down a +32 step) [vo][ww]:
 *   - Nametable rows 0-23 (192 px); rows 24-29 are the status bar (a raster split at line 190 with
 *     other CHR banks) [chr]. Two nametables side by side (`$2000`, `$2400`): 512 px, tile column X
 *     at nametable `(X >> 5) & 1`, column `X & 31`.
 *   - A metatile is 32 × 32 px: 16 tile numbers at `$01A6 + 16 × id` (read with R6 = `$74`,
 *     R7 = `$74` + 1), column-major — bytes 4c..4c+3 are tile column c, top to bottom.
 *   - The map is screens of 48 bytes: 6 rows of 8 metatile ids, row-major. Tile column X (0-255,
 *     `$A4`) reads `$B2/$B3 + (X & $E0) × 1.5 + 8 × row + ((X >> 2) & 7)` with R6/R7 = PRG banks 0/1
 *     (`$C34F` X=0 at `$CB75`): a map pointer is a CPU address, `$8000-$BFFF` = PRG `$0000-$3FFF`,
 *     `$C000-$FFFF` = the fixed banks (the city map, area 8, is at `$F83B`; the sewers' attribute
 *     maps at `$EC3B-$F5FB` — both proved by [fc]/[fl]).
 *   - The attribute map has the same shape: one attribute byte per metatile (it is exactly one
 *     attribute cell), at the same offset from `$B6/$B7`; written to `$23C0 + 8 × row + (X >> 2 & 7)`.
 *   - An overlay not in the map: `$CC94` puts tiles `$5A $71 $4F $06` in tile rows 16-19 of the
 *     columns inside the ranges at `$A5-$B0` (while `$03` = 2 and `$80` ≠ 0) — set at run time
 *     (frame 3000, area 30: the 22 tiles [fc] misses are exactly these).
 */
import { romFile } from './rom.ts';

const file = romFile();
/** PRG ROM, 128 KB. */
export const prg = file.subarray(16, 16 + 0x20000);
/** CHR ROM, 128 KB (its last 8 KB is a leftover copy of an older PRG bank, not graphics). */
export const chr = file.subarray(16 + 0x20000, 16 + 0x40000);

/** A byte of 8 KB PRG bank `bank` at CPU `a` (the bank's window is whatever `a` falls in). */
export const banked = (bank: number, a: number) => prg[bank * 0x2000 + (a & 0x1fff)];
/** A byte of the fixed bank `$C000-$DFFF` (bank 14) or `$E000-$FFFF` (bank 15). */
export const fixed = (a: number) => prg[0x1c000 + (a - 0xc000)];

/**
 * A byte at CPU `a` while the map is read: R6/R7 = PRG banks 0/1, `$C000-$FFFF` fixed; `null`
 * below `$8000` (RAM: no data in the cartridge).
 */
export function mapByte(a: number): number | null {
  if (a < 0x8000) return null;
  if (a < 0xc000) return prg[a - 0x8000];
  return prg[0x1c000 + (a - 0xc000)];
}

/** The number of areas: the loader's tables are 70 bytes long. */
export const AREAS = 70;
/** The loader's tables (PRG bank 5 at `$A000`). */
export const T = {
  palLo: 0xbbcc, palHi: 0xbc12, mapLo: 0xbc58, mapHi: 0xbc9e, attrLo: 0xbce4, attrHi: 0xbd2a,
  b8Lo: 0xbd70, b8Hi: 0xbdb6, setBase: 0xbdfc, setBank: 0xbe10, set: 0xbe1a,
  chrLo: 0xbe92, chrHi: 0xbed8,
  /** Fixed bank: the last screen (low nibble). */
  screens: 0xd609,
} as const;
/** The rows of 32-px metatiles in the field, and its tile rows. */
export const MT_ROWS = 6;
export const ROWS = 24;

export interface Area {
  id: number;
  /** `$D609,Y`: low nibble the last screen, high nibble unproven. */
  info: number;
  screens: number;
  /** Width in px. */
  width: number;
  /** `$B2/$B3` and `$B6/$B7` (CPU addresses, read with PRG banks 0/1 at `$8000`). */
  map: number;
  attrs: number;
  /** `$B8/$B9`: unproven (objects?). */
  b8: number;
  /** The metatile set, its PRG bank (`$74`) and table (`$01A6`). */
  set: number;
  mtBank: number;
  mtBase: number;
  /** `$BA/$BB`, and the CHR offset of the 16 palette bytes it names. */
  palPtr: number;
  palOffset: number;
  /** The background palette (16 NES colours). */
  palette: number[];
  /** The CHR registers R0, R1 (2 KB background halves, 1 KB units) and R5. */
  chr: [number, number, number];
}

const b5 = (a: number) => banked(5, a);

export function areaAt(id: number): Area {
  const w = (lo: number, hi: number) => b5(lo + id) | (b5(hi + id) << 8);
  const info = fixed(T.screens + id);
  const screens = (info & 0x0f) + 1;
  const set = b5(T.set + id);
  const palPtr = w(T.palLo, T.palHi);
  const bb = palPtr >> 8;
  const palOffset = ((((bb >> 2) & 0x0e) | fixed(0xf86b + 7)) & 0xfe) * 0x400 + (bb & 7) * 0x100 + (palPtr & 0xff);
  const chrPtr = w(T.chrLo, T.chrHi);
  return {
    id,
    info,
    screens,
    width: screens * 256,
    map: w(T.mapLo, T.mapHi),
    attrs: w(T.attrLo, T.attrHi),
    b8: w(T.b8Lo, T.b8Hi),
    set,
    mtBank: b5(T.setBank + set),
    mtBase: b5(T.setBase + 2 * set) | (b5(T.setBase + 2 * set + 1) << 8),
    palPtr,
    palOffset,
    palette: [...chr.subarray(palOffset, palOffset + 16)],
    // The pointer is read with banks 4/5 at $8000/$A000 (`$D351` → `$BB80` → `$BE70`).
    chr: [0, 1, 2].map((i) => banked(chrPtr < 0xa000 ? 4 : 5, chrPtr + i)) as [number, number, number],
  };
}

export const areas = (): Area[] => Array.from({ length: AREAS }, (_, i) => areaAt(i));

/** The offset of metatile (mx, row) from the map / attribute pointer (`$CBA7-$CBBD`). */
export const mapOffset = (mx: number, row: number) => (mx >> 3) * 48 + row * 8 + (mx & 7);

export function metatileId(a: Area, mx: number, row: number): number | null {
  return mapByte(a.map + mapOffset(mx, row));
}
export function attrByte(a: Area, mx: number, row: number): number | null {
  return mapByte(a.attrs + mapOffset(mx, row));
}
/** A metatile's 16 tiles (column-major), from bank `$74` / `$74`+1 at `$8000`. */
export function metatileTiles(a: Area, id: number): number[] {
  const base = a.mtBase + 16 * id;
  return Array.from({ length: 16 }, (_, i) => {
    const cpu = base + i;
    return prg[(a.mtBank + ((cpu - 0x8000) >> 13)) * 0x2000 + (cpu & 0x1fff)];
  });
}

export interface MapData {
  /** Width and height in tiles. */
  w: number;
  h: number;
  /** Tile numbers, row by row. */
  tiles: Uint8Array;
  /** The palette (0-3) of each tile, row by row. */
  pal: Uint8Array;
  /** Metatile ids per screen column (8 per screen), 6 each, top to bottom. */
  ids: number[][];
}

/** An area's field, whole: (screens × 32) × 24 tiles. */
export function decodeMap(a: Area): MapData {
  const w = a.screens * 32;
  const h = ROWS;
  const tiles = new Uint8Array(w * h);
  const pal = new Uint8Array(w * h);
  const ids: number[][] = [];
  for (let mx = 0; mx < w / 4; mx++) {
    const col: number[] = [];
    for (let row = 0; row < MT_ROWS; row++) {
      const id = metatileId(a, mx, row) ?? 0;
      col.push(id);
      const t = metatileTiles(a, id);
      const at = attrByte(a, mx, row) ?? 0;
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++) {
          const i = (row * 4 + r) * w + mx * 4 + c;
          tiles[i] = t[c * 4 + r];
          pal[i] = (at >> (((r >> 1) * 2 + (c >> 1)) * 2)) & 3;
        }
    }
    ids.push(col);
  }
  return { w, h, tiles, pal, ids };
}

/** The CHR ROM offset of background tile `t` under the area's R0/R1. */
export const tileOffset = (a: Area, t: number) => ((t < 0x80 ? a.chr[0] : a.chr[1]) & 0xfe) * 0x400 + (t & 0x7f) * 16;
