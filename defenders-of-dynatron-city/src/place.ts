/**
 * Where a frame of ShesChardcore's run is on the maps (the game's part of the kit's take-pack,
 * libs/kit/maps/take-pack.ts).
 *
 * The page level: the area in play, `$80` (STATUS §4) — every street, the Mega Mall's three floors,
 * the sewers, the Proto Cola factory, Dr. Mayhem on 1st Ave — through maps.ts' levelOfArea. The
 * screens that are no place (the menu, the City Map, DDC HQ's messages, cutscenes) keep the level
 * the run is on, not shown. Shown: rendering on and more than half of the
 * field's tiles are the area's map at the camera `$14:$13` moved to the scroll line 0 was drawn with. The hero: x `$0640:$0620`
 * (the object table's slot 0); y the middle of the OAM sprites within 24 px of his screen x
 * (hero-box.ts: no RAM cell follows his sprites' lines — `$06A0` stays `$78`).
 */
import { areaAt, decodeMap, type MapData } from './level.ts';
import { levelOfArea, levels } from './maps.ts';
import { near, type Place, type PlaceContext } from '../libs/kit/maps/place.ts';

export function createPlace({ m, fieldTop, fieldMatch }: PlaceContext): (f: number) => Place {
  const L = levels();
  const maps = new Map<number, MapData>();
  const mapOf = (id: number) => {
    if (!maps.has(id)) maps.set(id, decodeMap(areaAt(id)));
    return maps.get(id)!;
  };
  let last = 0;
  return () => {
    const r = m.ram;
    const area = r[0x80];
    const level = area < 70 ? levelOfArea(L, area) : null;
    // The screens that are no place — the menu (7), the City Map (8, after "THIS STREET IS CLEAR"),
    // DDC HQ's urgent messages (0), the cutscenes (1, 44, 78) — stay on the place the run is on, as its
    // cutscenes (game.json maps.spansPerVisit: a span per visit). Before the first place: none.
    if (!level || area === 8) return { n: last, shown: false, x: 0, y: 0 };
    last = level.n;
    const cam = r[0x13] | (r[0x14] << 8);
    if (!(m.lineMask[100] & 0x08)) return { n: level.n, shown: false, x: 0, y: 0 };
    const x = cam + near(m.lineX[fieldTop] - cam, 512);
    if (fieldMatch(mapOf(area), x, 0) <= 0.5) return { n: level.n, shown: false, x: 0, y: 0 };
    const hx = r[0x620] | (r[0x640] << 8);
    const oam = (m.ppu as unknown as { oam: Uint8Array }).oam;
    let top = 999, bottom = -1;
    for (let i = 0; i < 64; i++) {
      const y = oam[i * 4] + 1;
      if (y < 240 && Math.abs(oam[i * 4 + 3] + 4 - (hx - cam)) <= 24) { top = Math.min(top, y); bottom = Math.max(bottom, y + 8); }
    }
    const hero: [number, number] = [hx, bottom < 0 ? 160 : (top + bottom) >> 1];
    return { n: level.n, shown: true, x, y: 0, hero };
  };
}
