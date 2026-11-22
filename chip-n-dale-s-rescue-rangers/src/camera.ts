/**
 * The camera in a zone's grid (STATUS §5). The RAM holds the next frame's camera: the grid cell
 * `$22` (the left screen going sideways, the top one going up or down) at (cell % cols) × 256,
 * ⌊cell / cols⌋ × 240, plus the scroll `$FC` (x) and `$FA` (y) the next NMI writes. The frame on
 * screen was drawn with the scroll of its first line (machine.ts lineX/lineY): the camera is the
 * point nearest the RAM's whose x mod 256 and y mod 240 are that scroll — on frame 1 470 the RAM was
 * already at cell 22, x 255 while the picture still showed cell 23, x 1
 * (src/experiments/camera-probe.ts).
 */
import type { Machine } from './machine.ts';
import type { Zone } from './level.ts';

/** The camera the RAM sets for the next frame. */
export function ramCamera(ram: Uint8Array, zn: Zone): { x: number; y: number } | null {
  const c = ram[0x22];
  if (c >= zn.grid.length) return null;
  return { x: (c % zn.cols) * 256 + ram[0xfc], y: Math.floor(c / zn.cols) * 240 + ram[0xfa] };
}

/** The value nearest `near` that is `fine` modulo `mod`. */
const nearest = (near: number, fine: number, mod: number) => near + ((((fine - near) % mod) + mod + mod / 2) % mod) - mod / 2;

export function cameraOf(m: Machine, zn: Zone): { x: number; y: number } | null {
  const r = ramCamera(m.ram, zn);
  if (!r) return null;
  return { x: nearest(r.x, m.lineX[0] & 255, 256), y: nearest(r.y, m.lineY[0] % 240, 240) };
}
