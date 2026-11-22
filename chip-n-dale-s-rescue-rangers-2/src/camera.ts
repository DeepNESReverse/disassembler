/**
 * The camera in an area's grid (STATUS §5): x = `$13` × 256 + `$10`, y = `$19` × 240 + `$16` (the
 * NMI writes `$10`/`$16` to `$2005`, `$C2E5`). The frame on screen was drawn with the scroll of its
 * first line (machine.ts lineX/lineY): the camera is the point nearest the RAM's whose x mod 256 and
 * y mod 240 are that scroll.
 */
import type { Machine } from './machine.ts';

/** The camera the RAM holds. */
export const ramCamera = (ram: Uint8Array) => ({ x: ram[0x13] * 256 + ram[0x10], y: ram[0x19] * 240 + ram[0x16] });

/** The value nearest `near` that is `fine` modulo `mod`. */
const nearest = (near: number, fine: number, mod: number) => near + ((((fine - near) % mod) + mod + mod / 2) % mod) - mod / 2;

export function cameraOf(m: Machine): { x: number; y: number } {
  const r = ramCamera(m.ram);
  return { x: nearest(r.x, m.lineX[0] & 255, 256), y: nearest(r.y, m.lineY[0] % 240, 240) };
}
