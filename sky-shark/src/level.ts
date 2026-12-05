/**
 * Sky Shark's map as the cartridge stores it (STATUS §3-§4). MMC1: PRG 64 KB in four 16 KB banks (the
 * last fixed at $C000; bank 2's routines and tables are read here at PRG offset = CPU address), CHR
 * 128 KB in 4 KB banks. One map for the whole game, read by the camera `$0028:$0027`.
 *
 * - **The stream**: the map byte for camera c is CHR ROM `$19000 + (c & $7FFF)` (STATUS §3; banks
 *   `$19-$1E`, 24 KB). The camera counts down one a pixel the field scrolls, so a **row** is 16 camera
 *   steps = 16 px: row R holds cameras `$8000 + 16R` … `+ 15`, R = 0-`$5FF`. In a row (the camera's low
 *   nibble, `$9FA9`/`$9FD1`, bank 2), read from `$F` down to `$0` as the camera counts:
 *     `$F`  the section byte (`$9FD5-$A020`): 0 nothing; bit 7 set: the section `$5E` = byte & `$7F`
 *           (`$9FDD`), which sets `$13` (`$9E00`), `$12` (`$9E13`) and the five tile pages `$09-$11`
 *           (`$9E26`, +0…+4); bit 7 clear: a restart point (`$A001-$A020`: `$4B,X` raised to the byte
 *           if higher, `$57,X` = the palette `$59,X`, `$5F,X` = `$5E`, `$47/$49,X` = camera + `$E0`).
 *     `$E-$1` metatile ids (`$A026`: X = the byte).
 *     `$0`  the palette byte (`$9FAF-$9FCF`): 0 nothing, else `$59,X` = 2 × byte and the 17 bytes at the
 *           pointer `$A501,Y`/`$A502,Y` go to `$0100-$0110`.
 *   The section and palette columns themselves are drawn as metatile `$FF` (`$A022`). Rows `$5FE-$5FF`
 *   (`$DFE0-$DFFF`: `$FF` filler) lie above the new game's start `$DFDF` and are never read.
 * - **Where a byte is drawn** (`$A04F-$A06B`): the ring slot `$2D` (`$EF` … 0, period 240) steps with
 *   the camera, its low nibble always the camera's (the loader starts both at `$xF`, `$9ECA`); the slot
 *   table `$A101 + 2·slot` holds the metatile's PPU address: slot `$s0-$sF` is one metatile row, low
 *   nibble n at x = 16n (`$2080 + 2n` for slot `$0n`): **column n = camera nibble n, left to right**,
 *   so the control columns are x 0-15 (palette byte) and x 240-255 (section byte). Slots `$00-$CF` are
 *   nametable `$2000` rows 4-29, `$D0-$EF` nametable `$2800` rows 0-3.
 * - **A metatile** (`$A088-$A0AB`) with id X: the tiles `page[+0][X]` top left, `page[+1][X]` top
 *   right, `page[+2][X]` bottom left, `page[+3][X]` bottom right (the NMI `$DF92-$DFC1` writes `$32 $33`
 *   at the address, `$34 $35` 32 bytes on), and its palette group `page[+4][X]` (0-3). The attribute
 *   byte's address low is `$A2E2 + 2·slot` (`$31`, high = `$23`/`$2B`); the byte at
 *   `$A2E1 + 2·slot` is the quadrant (0, 4, 8, `$C`), and quadrant | group indexes the masks
 *   `$A4D1` (AND) and `$A4C1` (OR: group << 0, 2, 4, 6): each metatile sets only its own two bits.
 *   A page `$PP` is CPU `$PP00` in bank 2, PRG `$PP00`.
 * - **The palette**: the 17 bytes go to PPU `$3F00-$3F10` (field-banks.ts: `$3F01-$3F0F` = `$0101-$010F`,
 *   `$3F00` = `$0110`, the last byte written through the mirror `$3F10`). The whole screen has one
 *   palette; the byte of row R is read as row R is fetched, before row R reaches the field (CAMERA_TO_FIELD),
 *   so row R is first shown with the palette of the nearest palette byte at row R or below it.
 * - **The background's CHR**: the 4 KB bank at PPU `$1000` (PPUCTRL bit 4 set on the field lines), which
 *   the NMI sets to `$12` every frame (`$D9CA`), the section's `$9E13` byte.
 */
import { romFile } from './rom.ts';

const file = romFile();
/** PRG ROM, 64 KB: bank n (16 KB) at n × 0x4000; banks 2 and 3 are read at offset = CPU address. */
export const prg = file.subarray(16, 16 + 0x10000);
/** CHR ROM, 128 KB. */
export const chr = file.subarray(16 + 0x10000, 16 + 0x30000);

/** CHR ROM offset of the map: camera c's byte is at MAP + (c & $7FFF). */
export const MAP = 0x19000;
/** Rows of the map, R = 0 (camera `$8000`) … `$5FF` (`$DFF0`). */
export const ROWS = 0x600;
/** The first row the game reads: the new game's camera `$DFDF` (bank 0 `$804F/$8051`). */
export const TOP_ROW = 0x5fd;
/**
 * The field's first line shows map line (camera & $7FFF) + this, the camera taken as the NMI writes
 * the field's scroll (`$DA0B`, before its step `$DA19`): experiments/field-line.ts, then check.ts on every
 * frame of every stage. The row being fetched (camera … camera's row start) lies wholly above the field.
 */
export const CAMERA_TO_FIELD = 17;
/** The field's height: lines 0-193 (STATUS §3). */
export const FIELD_LINES = 194;
/** The camera wraps from `$8000` to `$D0DF` (`$A033-$A04D`): row `$50D` comes right above row 0. */
export const WRAP_TO = 0xd0df;

export const mapByte = (camera: number) => chr[MAP + (camera & 0x7fff)];

/** A section (`$5E`): its table bytes (`$9E00`, `$9E13`, `$9E26` + section). */
export interface Section {
  n: number;
  /** `$13` (`$9E00`). */
  b13: number;
  /** `$12` (`$9E13`): the background's 4 KB CHR bank at PPU $1000. */
  chrBackground: number;
  /** `$09` (`$9E26`): the first of the five tile pages (TL, TR, BL, BR, palette group). */
  page: number;
}
export const SECTION_COUNT = 0x13;
export const SECTIONS: Section[] = Array.from({ length: SECTION_COUNT }, (_, n) => ({
  n,
  b13: prg[0x9e00 + n],
  chrBackground: prg[0x9e13 + n],
  page: prg[0x9e26 + n],
}));

/** The 16 background colours of palette byte b (1-14): `$A501 + 2b`'s 17 bytes, the 17th at `$3F00`. */
export function paletteColors(b: number): number[] {
  const at = prg[0xa501 + 2 * b] | (prg[0xa502 + 2 * b] << 8);
  const bytes = Array.from({ length: 17 }, (_, i) => prg[at + i]);
  return [bytes[16], ...bytes.slice(1, 16)];
}

/** The metatile `id` of a section: four tile numbers (TL, TR, BL, BR) and its palette group. */
export function metatile(s: Section, id: number) {
  const t = (k: number) => prg[(s.page + k) * 0x100 + id];
  return { tiles: [t(0), t(1), t(2), t(3)], group: t(4) };
}

/**
 * The camera wraps from `$8000` to `$D0DF` (`$A033-$A04D`) after stage 5's bomber: the field goes on
 * above row 0 with row `$50D`. The map is decoded on an **unwrapped row axis** k: k ≥ 0 is row k, and
 * k < 0 the rows read after the wrap, row k + `$50E` (k = -1 is row `$50D`). Rows read after the wrap
 * have the tiles of the same rows read before it, but the palette carried into them is row 0's.
 */
export const WRAP_ROWS = ((WRAP_TO & 0x7fff) + 1) >> 4;
/** The last unwrapped row decoded: stage 5 lands at `$CF62` (row `$4F6`, k = -24); a little past it. */
export const MIN_ROW = -32;
/** The real row of unwrapped row k. */
export const realRow = (k: number) => (k >= 0 ? k : k + WRAP_ROWS);
/** The unwrapped map line of a camera, given whether the run has wrapped (stage 5's end). */
export const cameraLine = (camera: number, wrapped: boolean) => (camera & 0x7fff) - (wrapped ? WRAP_ROWS * 16 : 0);

export interface Row {
  /** The unwrapped row (k) and the real one (R: its bytes at cameras `$8000 + 16R` … `+ 15`). */
  k: number;
  r: number;
  /** The section byte (nibble `$F`) and the palette byte (nibble 0) as stored. */
  sectionByte: number;
  paletteByte: number;
  /** The section the row's metatiles are fetched with (its own section byte applied). */
  section: number;
  /** The palette byte in effect once the row's own palette byte is read (its own, or the nearest one read before). */
  palette: number;
  /** The background CHR bank when the row is drawn: its section's `$12`. */
  chrBank: number;
  /** The 16 metatile ids drawn, x 0-15 … 240-255 (columns 0 and 15: `$FF`). */
  ids: number[];
}

export interface MapData {
  /** rows[k - MIN_ROW]. */
  rows: Row[];
  /** Tile numbers, 32 per tile line, 2 tile lines per row: tiles[(2(k - MIN_ROW) + line) × 32 + x]. */
  tiles: Uint8Array;
  /** Palette group per metatile: groups[(k - MIN_ROW) × 16 + column]. */
  groups: Uint8Array;
}

/** Row k of a decoded map, or undefined outside it (above the new game's start, past MIN_ROW). */
export const rowAt = (map: MapData, k: number): Row | undefined => map.rows[k - MIN_ROW];
/** The tile and the palette group at unwrapped map line u, x 0-255. */
export function tileAt(map: MapData, u: number, x: number) {
  const k = u >> 4;
  if (k < MIN_ROW || k > TOP_ROW) return null;
  const i = k - MIN_ROW;
  return { tile: map.tiles[(2 * i + ((u >> 3) & 1)) * 32 + (x >> 3)], group: map.groups[i * 16 + (x >> 4)], row: map.rows[i] };
}

/**
 * The whole map decoded as the game reads it: from the new game's start (row `$5FD`, section 0 —
 * `$801E` zeroes `$5F`, the loader copies it to `$5E` — and palette byte 1, the new game's `$57` = 2)
 * down to row 0 and on through the wrap to MIN_ROW, the section and the palette carried from row to row
 * as the camera step carries them.
 */
export function decodeMap(): MapData {
  const count = TOP_ROW - MIN_ROW + 1;
  const rows: Row[] = [];
  const tiles = new Uint8Array(count * 64);
  const groups = new Uint8Array(count * 16);
  let section = 0;
  let palette = 1;
  for (let k = TOP_ROW; k >= MIN_ROW; k--) {
    const r = realRow(k);
    const i = k - MIN_ROW;
    const camera = 0x8000 + r * 16;
    const b = (n: number) => mapByte(camera + n);
    const sectionByte = b(15);
    if (sectionByte & 0x80) section = sectionByte & 0x7f;
    if (section >= SECTION_COUNT) throw new Error(`row $${r.toString(16)}: section $${section.toString(16)} past the table`);
    const paletteByte = b(0);
    if (paletteByte) palette = paletteByte;
    const s = SECTIONS[section];
    const ids = Array.from({ length: 16 }, (_, n) => (n === 0 || n === 15 ? 0xff : b(n)));
    ids.forEach((id, n) => {
      const mt = metatile(s, id);
      tiles[(2 * i) * 32 + 2 * n] = mt.tiles[0];
      tiles[(2 * i) * 32 + 2 * n + 1] = mt.tiles[1];
      tiles[(2 * i + 1) * 32 + 2 * n] = mt.tiles[2];
      tiles[(2 * i + 1) * 32 + 2 * n + 1] = mt.tiles[3];
      if (mt.group > 3) throw new Error(`metatile $${id.toString(16)} of section ${section}: group ${mt.group}`);
      groups[i * 16 + n] = mt.group;
    });
    rows[i] = { k, r, sectionByte, paletteByte, section, palette, chrBank: s.chrBackground, ids };
  }
  return { rows, tiles, groups };
}
