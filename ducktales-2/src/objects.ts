/**
 * What the levels place (STATUS §7): the spawn lists in PRG bank 6, read by the spawner
 * `$F395-$F4F3` (fixed bank).
 *
 * - The list of level `$C8`, room row `r` (the camera's `$1B`): the word at bank 6's
 *   `$9424 + 2 × (6 × level + r)` (`$F430-$F449`). It starts `$FF, r` (the `$FF` is the end of the
 *   list before it), then entries of three bytes — x / 8 across the grid (0-255), y in the room
 *   (0-255, the cartridge's 256-high rooms), the kind — sorted by x, ended by `$FF`.
 * - As the camera's x moves (`$F221-$F241`: right `$F395`, left `$F3B7`; a level's start `$F3DB`), the
 *   spawner walks the entries whose x lies in the strip coming into view (`$04`-`$05`, the camera's
 *   x ± 16 over 8) and gives each a slot unless one holds that entry already (`$041E,X` the entry's
 *   index) or its flag is clear: one byte per entry, 40 per row, at `$030E + 40 r` (`$F512/$F518`;
 *   all set to 1 at a level's start, `$F4F6`).
 * - A kind below `$99` takes a free slot (`$F348`): `$03FE,X` the kind, `$04AE/$04BE` x, `$04DE/$04EE`
 *   y, copies in `$04FE/$050E/$051E`, the other arrays cleared. Kinds `$99-$9C` set `$8E` (the mode
 *   of the room: `($k − $99) × 4`, `$F4E1-$F4F1`), `$9D` and up set `$8B` (`($k − $9D) × 2`, then
 *   `$F51E`).
 * - Each frame (`$F259-$F2CB`) every slot further than 288 px from the camera is freed (but kinds
 *   `$70`, `$73`, `$86`, `$96`), the others run their handler: the word at bank 5's `$8E51 + 2 kind`,
 *   jumped to with bank 6 in place.
 *   node --experimental-strip-types --no-warnings src/objects.ts [level …]
 */
import { banked, LEVELS, LEVEL_NAMES, ROWS } from './level.ts';

export interface Spawn {
  level: number;
  /** The room row the list is for. */
  row: number;
  /** The entry's index in its row's list (its flag at `$030E + 40 row + i`). */
  i: number;
  kind: number;
  /** World x on the grid and y in the cartridge's 256-high rooms (row × 256 + y). */
  x: number;
  y: number;
  /** Where the entry lies in bank 6. */
  at: number;
}

/** The list of level `l`, room row `r`: its address in bank 6. */
export const listAt = (l: number, r: number) => banked(6, 0x9424 + 2 * (6 * l + r)) | (banked(6, 0x9425 + 2 * (6 * l + r)) << 8);

/** The kind's handler: the word at bank 5's `$8E51 + 2 kind` (run with bank 6 in place). */
export const handlerOf = (kind: number) => banked(5, 0x8e51 + 2 * kind) | (banked(5, 0x8e52 + 2 * kind) << 8);

export function spawns(l: number): Spawn[] {
  const out: Spawn[] = [];
  for (let row = 0; row < ROWS; row++) {
    const p = listAt(l, row);
    // `$FF $FF`: no list for the row (Scotland's row 5; the ship's rows 3-5 point at `$FF $FF` and
    // code after it, which the spawner would read as entries: the run never brings the camera there).
    if (banked(6, p + 1) === 0xff) continue;
    for (let i = 0, a = p + 2; banked(6, a) !== 0xff; i++, a += 3) {
      out.push({ level: l, row, i, kind: banked(6, a + 2), x: banked(6, a) * 8, y: row * 256 + banked(6, a + 1), at: a });
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = new Set(process.argv.slice(2).map(Number));
  const h = (v: number, w = 2) => v.toString(16).padStart(w, '0');
  for (let l = 0; l < LEVELS; l++) {
    if (want.size && !want.has(l)) continue;
    const list = spawns(l);
    console.log(`level ${l} ${LEVEL_NAMES[l]}: ${list.length} entries`);
    for (const s of list)
      console.log(`  row ${s.row} #${h(s.i)} kind $${h(s.kind)} at ${s.x},${s.y} ($${h(s.at, 4)})${s.kind < 0x99 ? ` handler $${h(handlerOf(s.kind), 4)}` : ''}`);
  }
}
