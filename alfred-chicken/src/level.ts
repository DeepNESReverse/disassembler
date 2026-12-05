/**
 * Alfred Chicken's levels as the cartridge holds them (STATUS §4; src/experiments/level-table.ts,
 * stage-table.ts). Everything is read from the PRG in place; the CHR is RAM, filled by the game, so
 * the tiles and palettes come from the machine after the game itself has loaded the level
 * (`loadLevel`, src/load-level.ts).
 *
 * - The level table (bank 0, the loader `$D05C`, A = level → `$AB`): header pointer `$83B9,X` /
 *   `$83D1,X`, the map's bank `$83E9,X` (→ `$AC`).
 * - The 12-byte header: [0] song, [1-2] map → `$25/$26`, [3] width shift (`$23` = 8 << n metatiles
 *   a row), [4] height in metatiles (`$24`), [5] `$0F`, [6-7] `$CD/$CE`, [8-9] `$01AF/$01B0`,
 *   [10] `$072C`, [11] theme → `$1A`.
 * - The theme (`$D139`): an 8-byte record at `$8C9B + 8·theme`; [4-5] the four metatile tables
 *   (TL, TR, BL, BR, `$F0` apart: `$29/$2B/$2D/$2F`), [6-7] the metatile palettes (`$27/$28`:
 *   `$D463` takes `& 3`).
 * - The map: one byte a 16×16 metatile, rows of `width` bytes (`$D330-$D3D0`). Bytes `$80-$BB`
 *   are pickups: `$DBB7` draws metatile 0 once collected.
 */
import { romFile } from './rom.ts';

const rom = romFile();
export const prg = rom.subarray(16, 16 + rom[4] * 0x4000);
/** A byte of PRG bank `bank` at CPU address `$8000-$BFFF`. */
export const at = (bank: number, a: number) => prg[bank * 0x4000 + (a - 0x8000)];
const word = (bank: number, a: number) => at(bank, a) | (at(bank, a + 1) << 8);

export const LEVELS = 24;

export interface Level {
  n: number;
  header: number;
  bank: number;
  song: number;
  map: number;
  width: number;
  height: number;
  theme: number;
  /** The metatile tables (TL, TR, BL, BR) and the palette table, bank 0. */
  tiles: [number, number, number, number];
  palettes: number;
}

export function level(n: number): Level {
  const header = at(0, 0x83b9 + n) | (at(0, 0x83d1 + n) << 8);
  const bank = at(0, 0x83e9 + n);
  const theme = at(0, header + 11);
  const t = word(0, 0x8c9b + 8 * theme + 4);
  return {
    n,
    header,
    bank,
    song: at(0, header),
    map: word(0, header + 1),
    width: 8 << at(0, header + 3),
    height: at(0, header + 4),
    theme,
    tiles: [t, t + 0xf0, t + 0x1e0, t + 0x2d0],
    palettes: word(0, 0x8c9b + 8 * theme + 6),
  };
}

/**
 * The metatile at column x, row y (raw: a pickup's byte as the map holds it). Below `$8000` (level
 * 23's map starts at `$7F80`) this board has nothing: the CPU reads open bus, the address's high
 * byte (`$7F`), as the machine's `openBus` flag does.
 */
export const cell = (l: Level, x: number, y: number) => {
  const a = l.map + y * l.width + x;
  return a < 0x8000 ? a >> 8 : at(l.bank, a);
};

/** The four tiles (TL, TR, BL, BR) and the palette of metatile `m` as drawn; `collected` hides a pickup. */
export function metatile(l: Level, m: number, collected = false) {
  const p = at(0, l.palettes + m) & 3;
  const d = collected && m >= 0x80 && m < 0xbc ? 0 : m;
  return { tiles: l.tiles.map((t) => at(0, t + d)), palette: p };
}
