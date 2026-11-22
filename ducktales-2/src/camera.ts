/**
 * The camera in a level's grid (STATUS §5). The RAM holds the next frame's: `$18:$17` the x across
 * the grid (`$18` the room column; the NMI's split writes the copy `$1C` to `$2005` and `$1D & 1` to
 * PPUCTRL's nametable bit, `$C6FF-$C769`), `$1B:$1A` the y (`$1B` the room row). The status bar takes
 * lines 0-47; the split (sprite 0, `$C70B-$C713`) blanks lines 48-50 (PPUMASK without the
 * background) and from line 51 each line shows nametable row `lineY` of a room row: a room is 256 px
 * high in the cartridge but the screen shows its top 240 (the column writer draws 15 blocks of 16,
 * `$CB4C-$CB84`). So a line's map x is the one nearest `$18:$17` that is `lineX` mod 512 and its map y
 * is `row × 240 + lineY mod 240` (the maps draw a room 240 high, as the screen shows it).
 *
 * Which room row: the one of `$1B - 1`, `$1B`, `$1B + 1` whose tiles agree best with the frame's (the
 * nametable as the frame ends, sampled on the field), per stretch of lines (a stretch ends where the
 * nametable y wraps from 239 to 0).
 */
import type { Machine } from './machine.ts';
import { mapTile, ROWS, ROOM_H, type Level } from './level.ts';

/** The first line of the field (the status bar above it, then three blank lines). */
export const FIELD_TOP = 51;

/** The value nearest `near` that is `fine` modulo `mod`. */
export const nearest = (near: number, fine: number, mod: number) =>
  near + ((((fine - near) % mod) + mod + mod / 2) % mod) - mod / 2;

/** The nametable tile shown at screen (sx, line) as the PPU stands. */
function ntTile(m: Machine, sx: number, line: number): number {
  const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
  const px = (m.lineX[line] + sx) & 511;
  const py = m.lineY[line] % 240;
  return ppu.vram[ppu.bank(px >> 8) + ((py >> 3) << 5) + ((px & 255) >> 3)];
}

/** The camera's x in the grid as the RAM holds it. */
export const ramX = (m: Machine) => m.ram[0x18] * 256 + m.ram[0x17];

/** The map (x, y) of screen line `line`'s left edge, `row` the room row its nametable row is in. */
export function lineAt(m: Machine, line: number, row: number): { x: number; y: number } {
  return { x: nearest(ramX(m), m.lineX[line] & 511, 512), y: row * ROOM_H + (m.lineY[line] % 240) };
}

/**
 * The room row each field line shows (`rows[line]`), found per stretch of lines: of `$1B - 1`,
 * `$1B`, `$1B + 1` the one whose decoded tiles agree with the nametable the most.
 */
export function fieldRows(m: Machine, lv: Level): number[] {
  const base = m.ram[0x1b];
  const rows: number[] = new Array(241).fill(base);
  let start = FIELD_TOP;
  for (let line = FIELD_TOP + 1; line <= 240; line++) {
    const brk =
      line === 240 ||
      m.lineY[line] % 240 < m.lineY[line - 1] % 240 ||
      m.lineX[line] !== m.lineX[line - 1];
    if (!brk) continue;
    let best = base;
    let bestScore = -1;
    for (const row of [base, base + 1, base - 1]) {
      if (row < 0 || row >= ROWS) continue;
      let score = 0;
      for (let l = start; l < line; l += 4)
        for (let sx = 4; sx < 256; sx += 16) {
          const w = lineAt(m, l, row);
          const t = mapTile(lv, Math.floor((w.x + sx) / 8), Math.floor(w.y / 8));
          if (t && t.tile === ntTile(m, sx, l)) score++;
        }
      if (score > bestScore) [best, bestScore] = [row, score];
    }
    for (let l = start; l < line; l++) rows[l] = best;
    start = line;
  }
  return rows;
}

/**
 * The camera: the map point at the screen's top-left, the field's top line extended up.
 */
export function cameraOf(m: Machine, lv: Level): { x: number; y: number } {
  const rows = fieldRows(m, lv);
  const w = lineAt(m, FIELD_TOP, rows[FIELD_TOP]);
  return { x: w.x, y: w.y - FIELD_TOP };
}
