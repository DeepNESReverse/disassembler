/**
 * Where a frame of the run is on the maps — the game's part of the kit's take-pack
 * (libs/kit/maps/take-pack.ts).
 *
 * The page level: the stage `$00EE` (0-7) + 1, on its card too ($EE is set before the card). Shown:
 * rendering on and more than half of the field's tiles are the stage's map with the field's left edge
 * at check.ts' camera (the x ≡ line 48's scroll mod 512 nearest (`$28` − 2) × 128). The hero: the
 * camera + `$30`, his middle on screen; `$32`, the bottom of his sprites on screen, less the field's
 * 48 lines and 16 to his middle (src/experiments/hero-find.ts: on frames 195-2450 `$30` = the least
 * OAM x + 16 and `$32` = the greatest OAM y + 8 while he is alone on screen).
 */
import type { Place, PlaceContext } from '../libs/kit/maps/place.ts';
import { cameraX, mapOf } from './check.ts';

export function createPlace({ m, fieldTop, fieldMatch }: PlaceContext): (f: number) => Place {
  return () => {
    const r = m.ram;
    const s = r[0xee];
    if (s > 7) return { n: 0, shown: false, x: 0, y: 0 };
    const n = s + 1;
    if (!(m.lineMask[120] & 0x08)) return { n, shown: false, x: 0, y: 0 };
    const map = mapOf(s);
    const x = cameraX(m.lineX[fieldTop], r[0x28]);
    if (fieldMatch(map, x, 0) <= 0.5) return { n, shown: false, x: 0, y: 0 };
    return { n, shown: true, x, y: 0, hero: [x + r[0x30], r[0x32] - fieldTop - 16] };
  };
}
