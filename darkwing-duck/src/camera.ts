/**
 * The camera in a stage's grid (STATUS §5). `$FD:$FC` is the x across the grid (`$FD` the screen
 * column, `$DBEE-$DBFA`), `$FB:$FA` the y (`$FB` the screen row, `$FA` 0-239 within it, `$DC88-$DC95`):
 * the screen at the camera is grid index `$FB × width + $FD` (`$22`). The game has no status bar (the
 * heart and the gas letters are sprites), so every line is the field. The RAM may hold the next
 * frame's camera while the PPU shows this frame's: a line's world x is the one nearest
 * `$FD:$FC` that is the line's `lineX` mod 512 (two nametables side by side, vertical mirroring), and
 * its y the one nearest `$FB:$FA` + line that is its `lineY` mod 240.
 */
import type { Machine } from './machine.ts';
import { tileOfCell, type Cell, type Stage } from './level.ts';

/** The value nearest `near` that is `fine` modulo `mod`. */
export const nearest = (near: number, fine: number, mod: number) => near + ((((fine - near) % mod) + mod + mod / 2) % mod) - mod / 2;

/** The camera from the RAM: the world point at the screen's top-left. */
export const ramCamera = (ram: Uint8Array) => ({ x: ram[0xfd] * 256 + ram[0xfc], y: ram[0xfb] * 240 + ram[0xfa] });

/** The world (x, y) of screen line `line`'s left edge. */
export function lineAt(m: Machine, line: number): { x: number; y: number } {
  const c = ramCamera(m.ram);
  return { x: nearest(c.x, m.lineX[line] & 511, 512), y: nearest(c.y + line, m.lineY[line] % 240, 240) };
}

/** The camera as the PPU drew the frame: line 0's world place. */
export function cameraOf(m: Machine): { x: number; y: number } {
  return lineAt(m, 0);
}

/** A stage's cells by grid place, for tile lookups. */
export function cellIndex(s: Stage): Map<string, Cell> {
  return new Map(s.cells.map((c) => [`${c.col},${c.row}`, c]));
}

/** The decoded tile at world tile (wx, wy) of a stage (a screen is 32 × 30 tiles). */
export function tileAt(cells: Map<string, Cell>, wx: number, wy: number) {
  const cx = Math.floor(wx / 32);
  const cy = Math.floor(wy / 30);
  const c = cells.get(`${cx},${cy}`);
  if (!c) return undefined;
  return { ...tileOfCell(c, wx - cx * 32, wy - cy * 30), cell: c };
}
