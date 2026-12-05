/**
 * Where a frame of the run is on the maps — the game's part of the kit's take-pack
 * (libs/kit/maps/take-pack.ts; the worked example is ~/disassembler/predator/src/place.ts).
 *
 * Called after every movie frame with the machine as FCEUX had it. Return:
 *   n        the page level (maps.json's `n`, 1…) the frame belongs to — also on its card and loads
 *   shown    the frame is that level's field on its map at (x, y): the camera from RAM, moved to the
 *            scroll the field's first line was drawn with, and `fieldMatch(map, x, y) > 0.5`
 *   x, y     the field's top-left on the page level's map
 *   hero     [x, y] of the hero on the map (the route), or null
 *   section  a part of the level, for the slider's marks (optional)
 *
 *   node --experimental-strip-types --no-warnings libs/kit/maps/take-pack.ts
 */
import type { Place, PlaceContext } from '../libs/kit/maps/place.ts';

export function createPlace({ m }: PlaceContext): (f: number) => Place {
  return () => {
    const r = m.ram;
    void r; // TODO: the level cell, the camera, the hero (STATUS §4-§5)
    return { n: 0, shown: false, x: 0, y: 0 };
  };
}
