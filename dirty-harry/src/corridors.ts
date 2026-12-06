/**
 * Level 1's corridors cut into floors (STATUS §4b): the corridors (`$CA` 3) draw the bottom strips of
 * bank 5's map $803E, 1000 columns with the camera's limits off (`$DA1D`), so nothing but the map says
 * where one corridor ends. Unlike the sewer (sewer.ts) no column is empty: between two corridors the map
 * draws a run of plain wall, the strips $15-$1C (a run opens with $17 and closes with $16 — or $15 once,
 * and $1A × 8 after the last floor), 6-8 columns wide; a corridor opens with the corner strip $00 or the
 * stairwell strip $4F and closes with $05 (or $4E/$62, a door at its end).
 *
 * - **floor**: a run of columns between two wall runs, [c0, c1): a corridor Harry can walk, its walls
 *   both ends. 45 of them at $000-$3B9; $3C0-$3DF after the last wall run is no corridor (no door or
 *   stairs record leads there: black, then rows of spikes).
 * - **piece**: what the maps draw for a floor — the floor and half of each wall run beside it (the first
 *   from column 0, the last to the end of its wall run), so the pieces tile the map's columns as the one
 *   picture did; the columns after the last floor's wall make one more piece, `unused`.
 *
 *   node --experimental-strip-types --no-warnings src/corridors.ts
 */
import { columnIds } from './level.ts';

export const MAP: [number, number] = [5, 0x803e];
export const COLUMNS = 1000; // rooms.ts: $803E to $880E
/** The wall strips (bottom strip ids) between corridors. */
export const WALL = new Set([0x15, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x1b, 0x1c]);
const bottom = (c: number) => columnIds(MAP, c)[1];
const isWall = (c: number) => WALL.has(bottom(c));

export interface Floor { n: number; c0: number; c1: number }
export interface CorridorPiece { n: number; c0: number; c1: number; floor: Floor | null }

const runs: Floor[] = [];
for (let c = 0, s = -1; c <= COLUMNS; c++) {
  const w = c === COLUMNS || isWall(c);
  if (!w && s < 0) s = c;
  if (w && s >= 0) runs.push({ n: runs.length, c0: s, c1: c }), (s = -1);
}
/** A floor opens with the corner ($00) or the stairwell ($4F); the run after the last wall does not. */
export const floors: Floor[] = runs.filter((r) => [0x00, 0x4f].includes(bottom(r.c0))).map((r, n) => ({ ...r, n }));
const tail = runs.filter((r) => ![0x00, 0x4f].includes(bottom(r.c0)));

export const pieces: CorridorPiece[] = floors.map((f, i) => {
  const prev = floors[i - 1], next = floors[i + 1];
  const c0 = prev ? Math.ceil((prev.c1 + f.c0) / 2) : 0;
  let c1: number;
  if (next) c1 = Math.ceil((f.c1 + next.c0) / 2);
  else { c1 = f.c1; while (c1 < COLUMNS && isWall(c1)) c1++; }
  return { n: i, c0, c1, floor: f };
});
{
  const last = pieces[pieces.length - 1];
  if (last.c1 < COLUMNS) pieces.push({ n: pieces.length, c0: last.c1, c1: COLUMNS, floor: null });
}
/** The floor a corridor column belongs to (its piece's floor; a wall column goes to the nearer floor). */
export const floorOf = (c: number): Floor | null => pieces.find((p) => p.c0 <= c && c < p.c1)?.floor ?? null;
export const pieceOf = (c: number): CorridorPiece | undefined => pieces.find((p) => p.c0 <= c && c < p.c1);

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = (n: number) => n.toString(16).padStart(3, '0');
  console.log(`${floors.length} floors, ${pieces.length} pieces; not corridor: ${tail.map((r) => `${h(r.c0)}-${h(r.c1 - 1)}`).join(' ')}`);
  console.log(pieces.map((p) => `${p.n} ${h(p.c0)}-${h(p.c1 - 1)}${p.floor ? ` (floor ${h(p.floor.c0)}-${h(p.floor.c1 - 1)})` : ' unused'}`).join('\n'));
}
