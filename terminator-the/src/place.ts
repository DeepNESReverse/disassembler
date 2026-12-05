/**
 * Where a frame of AKheon's run is on the maps (the game's part of the kit's take-pack, /game-v2).
 *
 * The page level: the record `$0537` (maps.ts placeOf), once its loader has run — the level's
 * pointers stand in `$15/$16` (the dictionary) and `$05BF/$05C0` (the columns): before the first
 * load (the title, the first story text) `$0537` is 0 but nothing is loaded. Shown: rendering on and
 * more than half the field's tiles are the map's at the camera (camera.ts: `$0738/$0739` moved to
 * the field's scroll). The hero: `$05D9/$05DA` his x on the record's map, `$05E6` his screen y
 * (STATUS §4; in a vertical record the hero is not followed yet). The section: the record.
 */
import { record } from './level.ts';
import { levelMap, placeOf, type PageLevel } from './maps.ts';
import { cameraOf, FIELD_TOP } from './camera.ts';
import type { Place, PlaceContext } from '../libs/kit/maps/place.ts';
import type { MapData } from './render.ts';

export function createPlace({ m, fieldMatch }: PlaceContext): (f: number) => Place {
  const maps = new Map<PageLevel, MapData>();
  const mapOf = (l: PageLevel) => {
    if (!maps.has(l)) maps.set(l, levelMap(l));
    return maps.get(l)!;
  };
  return () => {
    const r = m.ram;
    const rec = r[0x537];
    const p = rec < 17 ? placeOf(rec) : null;
    if (!p) return { n: 0, shown: false, x: 0, y: 0 };
    const rc = record(rec);
    const loaded = (r[0x15] | (r[0x16] << 8)) === rc.dict && (r[0x5bf] | (r[0x5c0] << 8)) === rc.columns;
    if (!loaded) return { n: 0, shown: false, x: 0, y: 0 };
    const n = p.level.n;
    const cam = cameraOf(m as never, rec);
    const x = p.left + cam.x;
    const y = p.top + cam.y;
    if (!(m.lineMask[140] & 0x08) || fieldMatch(mapOf(p.level), x, y) <= 0.5) return { n, shown: false, x: 0, y: 0 };
    const hero: [number, number] | null = rc.mode ? null : [p.left + (r[0x5d9] | (r[0x5da] << 8)), p.top + r[0x5e6] - FIELD_TOP];
    return { n, shown: true, x, y, hero, section: rec };
  };
}
