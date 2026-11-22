/**
 * The camera a frame was drawn with (STATUS §4), from the PPU's own per-line scroll (machine.ts
 * `lineX`/`lineY`) and the camera cells `$2D:$FC`:
 *
 * - the field is nametable rows 4-23, screen lines 32-191, scrolled only in x (its plane y = the line);
 * - its x ≡ the camera x mod 256; a band the IRQ scrolls apart (round 2-2's river) is not the camera's,
 *   so the camera is the field's line x nearest the RAM's;
 * - the RAM cells hold the frame's end, so the drawn camera is the value ≡ the line x nearest to them.
 *
 * `inField(m)`: the frame shows the field (rendering on, the field's lines at their plane rows).
 */
import type { Machine } from './machine.ts';
import { ROWS, TOP_ROW } from './level.ts';

export const FIELD_TOP = TOP_ROW * 8;
export const FIELD_BOTTOM = (TOP_ROW + ROWS) * 8;

export const nearest = (v: number, ref: number, mod: number) => ref + ((((v - ref) % mod) + mod + mod / 2) % mod) - mod / 2;

export function cameraOf(m: Machine): number {
  const ram = m.ram;
  const cxRam = ram[0x2d] * 256 + ram[0xfc];
  let best = cxRam;
  let gap = Infinity;
  for (let l = FIELD_TOP; l < FIELD_BOTTOM; l++) {
    const x = nearest(m.lineX[l] & 255, cxRam, 256);
    if (Math.abs(x - cxRam) < gap) (gap = Math.abs(x - cxRam)), (best = x);
  }
  return best;
}

export function inField(m: Machine): boolean {
  if (!(m.lineMask[100] & 0x08)) return false;
  if (m.lineY[FIELD_TOP] !== FIELD_TOP || m.lineY[FIELD_BOTTOM - 1] !== FIELD_BOTTOM - 1) return false;
  // A new part is built while the background palette is all black; the round's card has `$98` = $FF.
  if ([...m.ppu.palette.slice(1, 16)].every((c) => c === 0x0f)) return false;
  return m.ram[0x98] !== 0xff && m.ram[0x67] <= 14;
}
