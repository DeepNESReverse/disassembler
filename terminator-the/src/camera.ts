/**
 * The camera: where the field's top-left is on the record's map (render.ts), from RAM and the scroll.
 * `$0738/$0739` (camera-find.ts): in a horizontal record the field's left edge in map pixels (≡ the
 * scroll the field is drawn with, mod 512). In a vertical record it counts down as the hero drives up,
 * the field's top on the map 134 px above it (check.ts --search: 12 frames of records $0C/$0E). Both
 * are moved to the scroll the field's line 40 was drawn with, mod 256 across and 240 down: which
 * nametable page a column starts on differs by record (record 1's column k at page x (k + 32) mod 64).
 */
import { near } from '../libs/kit/maps/place.ts';
import { record } from './level.ts';

/** The field: screen lines 32-239 (the status bar is lines 0-31). */
export const FIELD_TOP = 32;
export const FIELD_LINES = 208;
export const VERTICAL_OFFSET = 134;
/** The line whose scroll is the field's: line 32 is still drawn with the status bar's on some frames. */
export const SCROLL_LINE = 40;

export function cameraOf(m: { ram: Uint8Array; lineX: ArrayLike<number>; lineY: ArrayLike<number> }, rec: number) {
  const cam = m.ram[0x738] | (m.ram[0x739] << 8);
  if (!record(rec).mode) return { x: cam + near(m.lineX[SCROLL_LINE] - cam, 256), y: 0 };
  const y = cam - VERTICAL_OFFSET;
  return { x: 0, y: y + near(m.lineY[SCROLL_LINE] - (SCROLL_LINE - FIELD_TOP) - y, 240) };
}
