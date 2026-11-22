/**
 * The camera a frame was drawn with (STATUS §4), from the PPU's own scroll (machine.ts `lineX`/`lineY`)
 * and the camera cells `$DB:$DC` (x) and `$DD:$DE` (y, counting up):
 *
 * - the field is the lines above the status bar: the plane's y steps by one a line from line 0 until
 *   the split (`field`);
 * - its plane x ≡ the camera x mod 256; line 0 shows plane y = 240 − the camera y (mod 480);
 * - the RAM holds the frame's end, so the drawn camera is the value ≡ the plane's nearest to the RAM's.
 *
 * Screen line l shows world y (up) = y + 239 − l; on an area's picture (render.ts, top down, `rows`
 * pages tall) that is `mapY`.
 */
import type { Machine } from './machine.ts';

export interface Camera {
  x: number;
  y: number;
  /** The field's last line + 1 (the status bar's split). */
  field: number;
}

const nearest = (v: number, ref: number, mod: number) => ref + ((((v - ref) % mod) + mod + mod / 2) % mod) - mod / 2;

export function cameraOf(m: Machine): Camera {
  const r = m.ram;
  const x = nearest(m.lineX[100] & 255, r[0xdb] | (r[0xdc] << 8), 256);
  const y = nearest((720 - m.lineY[0]) % 480, r[0xdd] | (r[0xde] << 8), 480);
  let field = 1;
  while (field < 240 && (m.lineY[field] - m.lineY[field - 1] + 480) % 480 === 1) field++;
  return { x, y, field };
}

/** The picture's y (top down, `rows` pages of 240) that screen line `l` shows. */
export const mapY = (c: Camera, rows: number, l: number) => rows * 240 - 1 - (c.y + 239 - l);
