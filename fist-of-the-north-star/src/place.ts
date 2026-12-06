/**
 * Where a frame of the run is on the maps — the game's part of the kit's take-pack
 * (libs/kit/maps/take-pack.ts).
 *
 * The page level: the stage `$00EE` (0-7) + 1, on its card too ($EE is set before the card). Shown:
 * rendering on and more than half of the field's tiles are the stage's route map with the field's
 * left edge at check.ts' camera (the x ≡ line 48's scroll mod 512 nearest (`$28` − 2) × 128). On a
 * stage laid out floor over floor (layout.ts) the route's x goes to the section's piece: the
 * section is the one the camera stands in (the game's `$2D` after a stair, `$E2A2`), its piece's
 * place on the map less the section's first route pixel; the section is the slider's mark. The
 * hero: the camera + `$30`, his middle on screen; `$32`, the bottom of his sprites on screen, less
 * the field's 48 lines and 16 to his middle (src/experiments/hero-find.ts: on frames 195-2450 `$30`
 * = the least OAM x + 16 and `$32` = the greatest OAM y + 8 while he is alone on screen).
 */
import type { Place, PlaceContext } from '../libs/kit/maps/place.ts';
import { cameraX, mapOf } from './check.ts';
import { layout, type Layout } from './layout.ts';

export function createPlace({ m, fieldTop, fieldMatch }: PlaceContext): (f: number) => Place {
  const lays = new Map<number, Layout | null>();
  const layOf = (s: number) => (lays.has(s) ? lays.get(s)! : (lays.set(s, layout(s)), lays.get(s)!));
  return () => {
    const r = m.ram;
    const s = r[0xee];
    if (s > 7) return { n: 0, shown: false, x: 0, y: 0 };
    const n = s + 1;
    if (!(m.lineMask[120] & 0x08)) return { n, shown: false, x: 0, y: 0 };
    const map = mapOf(s);
    const x = cameraX(m.lineX[fieldTop], r[0x28]);
    if (fieldMatch(map, x, 0) <= 0.5) return { n, shown: false, x: 0, y: 0 };
    const heroX = x + r[0x30], heroY = r[0x32] - fieldTop - 16;
    const lay = layOf(s);
    if (!lay) return { n, shown: true, x, y: 0, hero: [heroX, heroY] };
    // The camera's section: the field's middle (the left edge sits on the last section's end
    // while a new one is drawn).
    const mid = x + 128;
    const p = lay.pieces.find((q) => mid >= q.from && mid < q.to) ?? lay.pieces[0];
    const dx = p.x - p.from;
    return { n, shown: true, x: x + dx, y: p.y, hero: [heroX + dx, p.y + heroY], section: p.k };
  };
}
