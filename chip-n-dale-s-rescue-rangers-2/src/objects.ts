/**
 * What the areas place (STATUS §7): each area's spawn list (the header's bytes 15-16, `$79/$7A`, PRG
 * bank 3), three bytes an entry:
 * - a column entry (first byte below `$80`): column, row, kind — `$CBD7-$CBF9`, when the column
 *   builder builds that column;
 * - a row entry (`$80 | column`): the same, `$CCF1-$CD1D`, when the row builder builds that row;
 * - `$FF` ends the list.
 * Columns and rows are 16-px units across the area's 8 × 8 grid (a grid row is 16 of them, 15 used),
 * so a place is absolute. Each entry goes to `$A2EA` (bank 3) as `$95` column, `$96` row, `$97`
 * kind: kind `$19` sets the sprite CHR bank (`$1E`) to the row byte, `$1A` loads sprite colours
 * (`$DA2D`), any other runs the handler `$A363 + 2 kind`, which takes a free slot (`$EFEE`) with the
 * place on the screen.
 */
import { area, banked } from './level.ts';

export interface Spawn {
  /** The entry's index in the list. */
  entry: number;
  col: number;
  row: number;
  kind: number;
  /** 'column' or 'row': which builder reads it. */
  by: 'column' | 'row';
  /** The place on the grid in px: x = 16 col, y = 240 (row >> 4) + 16 (row & 15). */
  x: number;
  y: number;
}

/** The kind's handler (bank 3, `$A363 + 2 kind`). */
export const handlerOf = (kind: number) => banked(3, 0xa363 + 2 * kind) | (banked(3, 0xa364 + 2 * kind) << 8);

export function spawns(header: number): Spawn[] {
  const a = area(header);
  const out: Spawn[] = [];
  for (let p = a.spawnList, i = 0; i < 200; i++, p += 3) {
    const b0 = banked(3, p);
    if (b0 === 0xff) break;
    const col = b0 & 0x7f;
    const row = banked(3, p + 1);
    const kind = banked(3, p + 2);
    out.push({ entry: i, col, row, kind, by: b0 & 0x80 ? 'row' : 'column', x: col * 16, y: (row >> 4) * 240 + (row & 15) * 16 });
  }
  return out;
}
