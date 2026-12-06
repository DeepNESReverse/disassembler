/**
 * Where a frame of the run is on the maps — the game's part of the kit's take-pack
 * (libs/kit/maps/take-pack.ts).
 *
 *   n        the page level: the map `$57` + 1 (src/maps.ts, one page level per map)
 *   shown    the field is that map's at the camera (`fieldMatch` > 0.5; the status bar's rows below
 *            the field count against it, a fifth of the points)
 *   x, y     src/camera.ts: the RAM camera moved back to the scroll the field was drawn with
 *   hero     `$83:$82`, `$85:$84` (x; y in screens of 240, as the camera), restored together by
 *            `$EF80` when a room is left (src/experiments/hero-cells.ts, hero-vs-camera.ts)
 *
 *   node --experimental-strip-types --no-warnings libs/kit/maps/take-pack.ts
 */
import type { Place, PlaceContext } from '../libs/kit/maps/place.ts';
import { MAPS, tileMap } from './level.ts';
import { camera } from './camera.ts';

export function createPlace({ m, fieldMatch }: PlaceContext): (f: number) => Place {
  const maps = Array.from({ length: MAPS }, (_, n) => tileMap(n));
  return () => {
    const r = m.ram;
    const c = camera(m);
    if (c.map >= MAPS) return { n: 0, shown: false, x: 0, y: 0 };
    const shown = (m.ppu.mask & 0x08) !== 0 && fieldMatch(maps[c.map], c.x, c.y) > 0.5;
    const hero: [number, number] = [r[0x83] * 256 + r[0x82], r[0x85] * 240 + r[0x84]];
    return { n: c.map + 1, shown, x: c.x, y: c.y, hero: shown ? hero : null };
  };
}
