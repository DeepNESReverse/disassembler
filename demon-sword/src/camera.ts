/**
 * Where the field a frame shows lies on its map. The game's camera (`$25`·256 + `$23`,
 * `$28`·240 + `$26`; `$DA9C`) is already the next frame's when FCEUX's frame ends: it leads the
 * scroll the field was drawn with by 0-3 pixels (src/experiments/camera-scroll.ts). The nametable is
 * one screen (MMC1 one-screen mirroring), 256×240, so the drawn scroll is the camera modulo
 * 256 and 240: the camera is moved back to it.
 */
import type { Machine } from '../libs/kit/src/machine.ts';

/** A line of the field (above the status bar) whose scroll is the field's. */
export const FIELD_LINE = 16;

export function camera(m: Machine): { map: number; x: number; y: number } {
  const r = m.ram;
  const cx = r[0x25] * 256 + r[0x23];
  const cy = r[0x28] * 240 + r[0x26];
  const sx = m.lineX[FIELD_LINE] & 255;
  const sy = (((m.lineY[FIELD_LINE] - FIELD_LINE) % 240) + 240) % 240;
  const dx = (cx - sx) & 255;
  const dy = (((cy % 240) - sy) % 240 + 240) % 240;
  return { map: r[0x57], x: cx - (dx > 128 ? dx - 256 : dx), y: cy - (dy > 120 ? dy - 240 : dy) };
}
