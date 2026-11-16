/**
 * The bike level's road obstacles (STATUS §22): the crate, the cars, the overturned car and the oil
 * are not drawn by their slots at all — they are part of the road itself, tiles of the flood
 * channel's layout (header 6), and the slot the spawn list puts on each ($1B, $18, $33, $26, $36)
 * is only what the bike runs into: it lays no sprite (the sprite drawer only clears the page,
 * `$8027`), and the frame differs from the decoded road nowhere near it (src/experiments/bg-try.ts).
 * Their picture is so the road's, cut round the list's first place of the kind: the box (across,
 * down from its place) measured on out/levels/6-corridor.png (runs/bike-grid.png). The road is drawn
 * as bike-corridor.ts draws it: each tile in the CHR bank the game drew it with (tile-banks.ts), the
 * colours of render.ts's frame.
 *   roadPicture(run, kind) → { px, w, h, at: [x, y] } or null
 */
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { area, tileAt, BIKE } from './level.ts';
import { objectsOf } from './objects.ts';
import { LOOK, lookAt } from './render.ts';
import type { Run } from './run.ts';
import { tileBanks } from './tile-banks.ts';

/** The box round each obstacle's place: x0, y0, x1, y1 (map pixels from its place, its feet). */
export const ROAD_OBSTACLES: Record<number, [number, number, number, number]> = {
  0x1b: [14, -36, 48, -6], // the crate
  0x18: [-20, -48, 44, 10], // a car
  0x36: [-26, -48, 38, 10], // the last car
  0x33: [-24, -50, 42, 6], // the overturned car
  0x26: [-10, -16, 26, 2], // the oil
};

export function roadPictures(run: Run) {
  const a = area(BIKE), bk = tileBanks(BIKE), W = a.cols * 2, chr = run.m.cart.chr;
  const look = lookAt(run, LOOK[BIKE]);
  const out = new Map<number, { px: number[]; w: number; h: number; at: [number, number] }>();
  for (const [k, [x0, y0, x1, y1]] of Object.entries(ROAD_OBSTACLES).map(([k, b]) => [Number(k), b] as const)) {
    const p = objectsOf(1).find((q) => q.kindBytes[1] === k);
    if (!p) continue;
    const w = x1 - x0, h = y1 - y0;
    const px = new Array(w * h).fill(-1);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const wx = p.x + x0 + x, wy = p.y + y0 + y, tx = wx >> 3, ty = wy >> 3;
        const { tile, palette } = tileAt(a, tx, ty);
        const b = bk[ty * W + tx];
        const at = (b >= 0 ? b * 0x400 : look.slots[tile >> 6]) + (tile & 63) * 16 + (wy & 7);
        const bit = 7 - (wx & 7);
        const c = ((chr[at] >> bit) & 1) | (((chr[at + 8] >> bit) & 1) << 1);
        px[y * w + x] = NES_RGB[(c ? look.palette[palette * 4 + c] : look.palette[0]) & 0x3f];
      }
    }
    out.set(k, { px, w, h, at: [p.x, p.y] });
  }
  return out;
}
