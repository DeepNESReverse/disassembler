/**
 * The camera a frame was drawn with (STATUS §4), from the PPU's own per-line scroll (machine.ts'
 * `lineX`/`lineY`) and the camera cells `$8B:$8C` (x) and `$8D:$8E` (y, counting up):
 *
 * - the field is the band of lines scrolled to the x most lines above the status bar start at (area 1's
 *   roof has a band above it scrolled apart while the chopper flies in);
 * - its plane x ≡ the camera x mod 256; line l of the field shows plane y = (240 − y + l) mod 480;
 * - the RAM cells hold the frame's end, so the drawn camera is the value ≡ the plane's nearest to them.
 *
 * `wy(l)` is the map's y (top down, the map `rows` pages tall) line l of the screen shows.
 */
import type { Machine } from './machine.ts';

export interface Camera {
  x: number;
  y: number;
  /** The field's first and last + 1 screen lines. */
  top: number;
  bottom: number;
  /** The plane x the field's lines start at (mod 256). */
  fieldX: number;
}

const nearest = (v: number, ref: number, mod: number) => ref + ((((v - ref) % mod) + mod + mod / 2) % mod) - mod / 2;

export function cameraOf(m: Machine): Camera {
  const ram = m.ram;
  const xs = new Map<number, number>();
  for (let l = 0; l < 190; l++) if (m.lineMask[l] & 0x08) xs.set(m.lineX[l] & 255, (xs.get(m.lineX[l] & 255) ?? 0) + 1);
  const fieldX = [...xs].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  let top = 0;
  while (top < 190 && (m.lineX[top] & 255) !== fieldX) top++;
  let bottom = top;
  while (bottom < 240 && !((m.lineY[bottom] - m.lineY[top] - bottom + top + 960) % 480)) bottom++;
  const x = nearest(fieldX, ram[0x8b] | (ram[0x8c] << 8), 256);
  const y = nearest((240 + top - m.lineY[top] + 480) % 480, ram[0x8d] | (ram[0x8e] << 8), 480);
  return { x, y, top, bottom, fieldX };
}

/** The map's y (top down, `rows` pages of 240) that screen line `l` shows. */
export const mapY = (c: Camera, rows: number, l: number) => rows * 240 - 240 - c.y + l;
