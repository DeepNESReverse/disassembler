/**
 * Raid 2020's maps, decoded from the cartridge (STATUS §4).
 *
 * A scene (`$0501`, 1-14; bit 7 = a text screen, not a map) is started at `$D032` (bank 0):
 *
 * - `$D4EF` (A = the scene) sets the CHR banks and the palettes: the background's 4 KB CHR half from
 *   `$A6AA,X` (`$86C7`: bit 0 → PPUCTRL bit 4 in `$03FF`, the value → the mapper's CHR bank via `$915C`,
 *   i.e. CHR offset value × $1000), the sprites' from `$A6B9,X`, the background palette record from the
 *   word table `$A6C8,X×2` (`$86AD` → `$04/$05`, uploaded by the NMI at `$956D`: 3 bytes `$0382-$0384`
 *   then 16 colours to `$3F00`), the sprites' from `$A6E6,X×2` (`$86BA` → `$06/$07`).
 *   experiments/level-table.ts, experiments/scene-start.ts (the PPU's CHR and palette against these).
 * - The map: the word table **`$A46E,X×2`** (X = `$0502` = 2 × scene) gives a pointer for `$8556`
 *   (`JSR` at `$D068`/`$D0A3`, and `$D8B8` on a restart). Bit 15 clear = the map lies in PRG bank 1
 *   (`$8569`: `$03C0` = 2, `$FF94` switches to bank 1 and runs the same loader there at `$FBAC`, which
 *   ORs `$80` into the pointer's high byte). The map is **3 header bytes, then the tiles, then the
 *   attributes**, uncompressed:
 *   - byte 0 → `$03EB` (1 in every map; nothing reads `$03EB`: experiments/level-table.ts, code-refs),
 *   - byte 1 = the width W in tiles → `$03EC` (and `$03E0` = (W + 3) >> 2, the attribute bytes a row),
 *   - byte 2 = the height H in tiles → `$03ED`,
 *   - W × H tile numbers, row by row (`$03EC` is the stride of the column streamer `$FDD8`/`$FE60`,
 *     bank 1, and its bank-0 copy `$9A6B`),
 *   - then ((H + 3) >> 2) rows of `$03E0` attribute bytes (`$03D2/$03D3` = map + 3 + W × H, `$85C4`;
 *     the streamer's attribute part `$FEAF-$FF4D` reads byte (row >> 2) × `$03E0` + (col >> 2)), each
 *     byte the PPU's own: 2 bits per 16×16 quarter.
 *   The maps lie end to end in bank 1 (one map's end is the next one's start: level-table.ts).
 * - Map row r is nametable row r (the loader streams rows 0 … min(H, 30) - 1 at `$85D4`; the field's y
 *   scroll is 216, so row r is drawn on screen line 24 + 8r: STATUS §3). Column c is nametable column
 *   c mod 64 of the two side-by-side nametables (vertical mirroring; `$FE0E`: column bit 5 → `$2400`).
 * - `$A49B,X`, `$A4AA,X`, `$A4B9,X` (X = scene): the camera's limits and start, in tiles (STATUS §4).
 */
import { romFile } from './rom.ts';

const rom = romFile();
/** The 64 KB PRG (two 32 KB banks) and the 32 KB CHR. */
export const prg = rom.subarray(16, 16 + 0x10000);
export const chr = rom.subarray(16 + 0x10000, 16 + 0x10000 + 0x8000);

/** A bank-0 CPU address's byte (the field's code and tables are in bank 0). */
export const bank0 = (a: number) => prg[a - 0x8000];
const word0 = (a: number) => bank0(a) | (bank0(a + 1) << 8);

/** The scenes with a map: 1-6 the game's levels, 7-14 more (rooms and the like, STATUS §4). */
export const SCENES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export interface SceneMap {
  scene: number;
  /** The pointer as `$A46E` holds it, the PRG offset of the map's header, its bank. */
  pointer: number;
  offset: number;
  bank: number;
  header: number;
  /** In tiles. */
  w: number;
  h: number;
  tiles: Uint8Array;
  /** Attribute bytes, `attrW` a row. */
  attr: Uint8Array;
  attrW: number;
  /** The background's CHR: offset into the CHR ROM (`$A6AA,X` × $1000). */
  chrBase: number;
  /** The background palette record `$A6C8,X×2`: its 3 header bytes and 16 colours. */
  paletteAt: number;
  paletteHead: number[];
  palette: number[];
  /** `$A49B,X`, `$A4AA,X`, `$A4B9,X`. */
  a49b: number;
  a4aa: number;
  a4b9: number;
}

/** The map of scene s (1-14), straight from the cartridge. */
export function sceneMap(scene: number): SceneMap {
  const pointer = word0(0xa46e + 2 * scene);
  const bank = pointer & 0x8000 ? 0 : 1;
  const offset = bank * 0x8000 + ((pointer | 0x8000) - 0x8000);
  const [header, w, h] = [prg[offset], prg[offset + 1], prg[offset + 2]];
  const tiles = prg.slice(offset + 3, offset + 3 + w * h);
  const attrW = (w + 3) >> 2;
  const attrAt = offset + 3 + w * h;
  const attr = prg.slice(attrAt, attrAt + attrW * ((h + 3) >> 2));
  const paletteAt = word0(0xa6c8 + 2 * scene);
  const p = paletteAt - 0x8000;
  return {
    scene, pointer, offset, bank, header, w, h, tiles, attr, attrW,
    chrBase: bank0(0xa6aa + scene) * 0x1000,
    paletteAt,
    paletteHead: [...prg.subarray(p, p + 3)],
    palette: [...prg.subarray(p + 3, p + 19)].map((c) => c & 0x3f),
    a49b: bank0(0xa49b + scene), a4aa: bank0(0xa4aa + scene), a4b9: bank0(0xa4b9 + scene),
  };
}

/** The tile number at map column c, row r (-1 outside). */
export const tileAt = (m: SceneMap, c: number, r: number) => (c < 0 || r < 0 || c >= m.w || r >= m.h ? -1 : m.tiles[r * m.w + c]);

/** The palette group (0-3) of the tile at column c, row r, from the attribute bytes. */
export function groupAt(m: SceneMap, c: number, r: number) {
  const a = m.attr[(r >> 2) * m.attrW + (c >> 2)] ?? 0;
  return (a >> ((((r >> 1) & 1) << 2) | (((c >> 1) & 1) << 1))) & 3;
}

/** The field's first map row is drawn on screen line FIELD_TOP (y scroll 216). */
export const FIELD_TOP = 24;

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
  for (const s of SCENES) {
    const m = sceneMap(s);
    console.log(`scene ${s}: map $${h(m.pointer, 4)} prg ${h(m.offset, 5)} ${m.w}×${m.h} tiles (${m.w * 8}×${m.h * 8} px), CHR $${h(m.chrBase, 4)}, palette $${h(m.paletteAt, 4)} [${m.paletteHead.map((v) => h(v)).join(' ')}] ${m.palette.map((v) => h(v)).join(' ')}, A49B ${m.a49b} A4AA ${m.a4aa} A4B9 ${m.a4b9}`);
  }
}
