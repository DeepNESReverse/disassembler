/**
 * Where a frame's line lies in the world (STATUS §5): the camera `$4F/$50` (x) and `$51/$52` (y,
 * the world's whole y), the line - 4 (the game sets the scroll's y to the camera's - 4, `$FC`), moved
 * by however far the scroll the PPU drew the line with is from the camera: the NMI writes the scroll
 * the frame before moved the camera, and a line's nametable x is the world's modulo 256, its y
 * modulo 240 (machine.ts lineX/lineY).
 */
import type { Machine } from './machine.ts';

export const DY = 4;
const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);

export function camera(ram: Uint8Array) {
  return { x: ram[0x4f] | (ram[0x50] << 8), y: ram[0x51] | (ram[0x52] << 8) };
}

export function worldOf(m: Machine, line: number) {
  const c = camera(m.ram);
  const x = c.x + near(m.lineX[line] - c.x, 256);
  const y0 = c.y + line - DY;
  return { x, y: y0 + near(m.lineY[line] - y0, 240) };
}
