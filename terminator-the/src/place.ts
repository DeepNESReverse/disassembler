/**
 * Where a frame of AKheon's run is on the maps (the game's part of the kit's take-pack, /game-v2).
 *
 * The page level: the record `$0537` (maps.ts placeOf), once a level is loaded (COLUMN_TABLES); before the first
 * load (the title, the first story text) `$0537` is 0 but nothing is loaded. Shown: rendering on and
 * more than 30 % of the field's tiles are the map's (MATCH) at the camera (camera.ts: `$0738/$0739` moved to
 * the field's scroll). The hero: `$05D9/$05DA` his x on the record's map, `$05E6` his screen y
 * (STATUS §4; in a vertical record the hero is not followed yet). The section: the record.
 */
import { record } from './level.ts';
import { levelMap, placeOf, type PageLevel } from './maps.ts';
import { cameraOf, FIELD_TOP } from './camera.ts';
import type { Place, PlaceContext } from '../libs/kit/maps/place.ts';
import type { MapData } from './render.ts';

/**
 * How much of the field must be the map's for the frame to stand on it: 30 %, not the kit's usual
 * half — after the TAS's ladder skips the game draws the next room only partly (record 3, frames
 * 2 679-2 850: 38-47 % at the right camera, src/check.ts), and the drives' ground scrolls apart from
 * the fence (records 5-6, 55-83 %). Loads stay under it (0-22 %), and the garbled room of record $0B (1 %).
 */
const MATCH = 0.3;

/**
 * A level is loaded once `$05BF/$05C0` holds some record's column table (power-on leaves `$ADD6`
 * there until frame 742). Not "this record's": in the TAS's ladder skip the loader puts record 1's
 * pointers in while `$0537` is 2 and the screen stays record 2's (frames 2 508-2 678: the climb).
 */
const COLUMN_TABLES = new Set(Array.from({ length: 17 }, (_, i) => record(i).columns));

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
    const loaded = COLUMN_TABLES.has(r[0x5bf] | (r[0x5c0] << 8));
    if (!loaded) return { n: 0, shown: false, x: 0, y: 0 };
    const n = p.level.n;
    const cam = cameraOf(m as never, rec);
    const y = p.top + cam.y;
    // Record 3's first frames (2 679-2 682) stand at x 256, then 0: the game's own camera (the word
    // and the field's scroll agree), not an error of the map.
    const x = p.left + cam.x;
    if (!(m.lineMask[140] & 0x08) || fieldMatch(mapOf(p.level), x, y) <= MATCH) return { n, shown: false, x: 0, y: 0 };
    const hero: [number, number] | null = rc.mode ? null : [p.left + (r[0x5d9] | (r[0x5da] << 8)), p.top + r[0x5e6] - FIELD_TOP];
    return { n, shown: true, x, y, hero, section: rec };
  };
}
