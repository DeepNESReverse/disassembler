/**
 * Where a frame of Tompa's run is on the maps (the game's part of the kit's take-pack, /game-v2):
 * what src/take-pack.ts worked out inline, as a `place(f)` for libs/kit/maps/take-pack.ts.
 *
 * The page level: the stage in play (`$0511` = 2), and also on its card ("STAGE n / LIVES n",
 * `$0511` = 5) and the loads around it (3), so the run shows the card where the stage begins. The
 * title screen is mode 5 too, with `$000D` = 0: a card counts only after a load of its stage
 * (frames 188 and 1 934). Shown: in play, rendering on, and more than half of the field's tiles are
 * the section's map at the camera `$16:$15` moved to the scroll line 32 was drawn with. The hero:
 * the camera + `$EE`, his screen x; `$EF`, his screen y, + 8 to his middle, less the field's 32 lines.
 */
import { decodeMap, walk, type MapData } from './level.ts';
import { placeOf } from './maps.ts';
import { near, type Place, type PlaceContext } from '../libs/kit/maps/place.ts';

export function createPlace({ m, fieldTop, fieldMatch }: PlaceContext): (f: number) => Place {
  const stages = new Map(walk().stages.map((s) => [s.number, s]));
  const maps = new Map<string, MapData>();
  const mapOf = (r: Uint8Array): MapData | null => {
    const s = stages.get(r[0x0d]);
    if (!s || r[0x17] >= s.sections.length) return null;
    const key = `${s.number}.${r[0x17]}`;
    if (!maps.has(key)) maps.set(key, decodeMap(s, r[0x17]));
    return maps.get(key)!;
  };
  let loaded = -1;
  return () => {
    const r = m.ram;
    const map = r[0x511] === 2 ? mapOf(r) : null;
    const place = map ? placeOf(r[0x0d]) : null;
    if (r[0x511] === 3) loaded = r[0x0d];
    const n = !(r[0x0d] & 0x80) && (r[0x511] === 2 || ([3, 5].includes(r[0x511]) && loaded === r[0x0d])) ? (placeOf(r[0x0d])?.n ?? 0) : 0;
    const camX = r[0x15] | (r[0x16] << 8);
    if (!place || !(m.lineMask[140] & 0x08)) return { n, shown: false, x: 0, y: 0 };
    const x = camX + near(m.lineX[fieldTop] - camX, 512);
    if (fieldMatch(map!, x, 0) <= 0.5) return { n, shown: false, x: 0, y: 0 };
    return { n, shown: true, x, y: place.tops[r[0x17]], section: r[0x17], hero: [camX + r[0xee], place.tops[r[0x17]] + r[0xef] + 8 - fieldTop] };
  };
}
