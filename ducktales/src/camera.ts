/**
 * The camera in a level's grid (STATUS §5). The RAM holds the next frame's: `$F3:$F2` the x across
 * the grid (`$F3` the room column; the NMI writes `$F2` to `$2005` and `$F3 & 1` to PPUCTRL's
 * nametable bit, `$C0F8-$C108`), `$F1` the room row and `$F0` the vertical scroll. The status bar
 * takes lines 0-46 (sprite-0 split, `$C0D2-$C0DC`); below it each line shows nametable row
 * `lineY` of a room row, so a line's world x is the one nearest `$F3:$F2` that is `lineX` mod 512
 * and its y is `lineY` mod 240.
 *
 * Which room row: `$F1` turns to the next row as a vertical move starts, while the picture still
 * scrolls 4 px a frame through the 240-line nametable for 60 frames (`$30` counts them,
 * src/experiments/vertical-move.ts). So the row is the one of `$F1 - 1`, `$F1`, `$F1 + 1` whose
 * tiles agree best with the frame's (the nametable as the frame ends, sampled on the field).
 */
import type { Machine } from './machine.ts';
import { tileAt, type Level } from './level.ts';

/** The first line of the field (the status bar is drawn above it). */
export const FIELD_TOP = 48;

/** The value nearest `near` that is `fine` modulo `mod`. */
export const nearest = (near: number, fine: number, mod: number) => near + ((((fine - near) % mod) + mod + mod / 2) % mod) - mod / 2;

/** The nametable tile shown at screen (sx, line) as the PPU stands. */
function ntTile(m: Machine, sx: number, line: number): number {
  const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
  const px = (m.lineX[line] + sx) & 511;
  const py = m.lineY[line] % 240;
  return ppu.vram[ppu.bank(px >> 8) + ((py >> 3) << 5) + ((px & 255) >> 3)];
}

/** The world (x, y) of screen line `line`'s left edge, `row` the room row its nametable row is in. */
export function lineAt(m: Machine, line: number, row: number): { x: number; y: number } {
  const rx = m.ram[0xf3] * 256 + m.ram[0xf2];
  return { x: nearest(rx, m.lineX[line] & 511, 512), y: row * 240 + (m.lineY[line] % 240) };
}

/**
 * The room row each field line shows (`rows[line]`), found per stretch of lines: of `$F1 - 1`,
 * `$F1`, `$F1 + 1` the one whose decoded tiles agree with the nametable the most.
 */
export function fieldRows(m: Machine, lv: Level): number[] {
  const rows: number[] = new Array(240).fill(m.ram[0xf1]);
  const f1 = m.ram[0xf1];
  // A stretch: lines whose nametable y runs on by one, broken where it wraps (240 → 0).
  let start = FIELD_TOP;
  for (let line = FIELD_TOP; line <= 240; line++) {
    const brk = line === 240 || m.lineY[line] % 240 < m.lineY[line - 1] % 240 || m.lineX[line] !== m.lineX[line - 1];
    if (!brk) continue;
    let best = f1;
    let bestScore = -1;
    for (const row of [f1, f1 - 1, f1 + 1]) {
      if (row < 0 || row >= lv.rows) continue;
      let score = 0;
      for (let l = start; l < line; l += 4)
        for (let sx = 4; sx < 256; sx += 16) {
          const w = lineAt(m, l, row);
          const t = tileAt(lv, Math.floor((w.x + sx) / 8), Math.floor(w.y / 8));
          if (t && t.tile === ntTile(m, sx, l)) score++;
        }
      if (score > bestScore) [best, bestScore] = [row, score];
    }
    for (let l = start; l < line; l++) rows[l] = best;
    start = line;
  }
  return rows;
}

/** The camera: the world point at the screen's top-left (the field's top line extended up). */
export function cameraOf(m: Machine, lv: Level): { x: number; y: number } {
  const rows = fieldRows(m, lv);
  const w = lineAt(m, FIELD_TOP, rows[FIELD_TOP]);
  return { x: w.x, y: w.y - FIELD_TOP };
}
