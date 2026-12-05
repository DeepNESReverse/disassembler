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
import { decoded, placeOf } from './maps.ts';
import { cameraOf, FIELD_TOP } from './camera.ts';
import type { Place, PlaceContext } from '../libs/kit/maps/place.ts';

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

/**
 * Rooms the TAS shows undrawn (the user, 2026-12-05: "a normal run, not the garbage"): after its short
 * ways down the game leaves the room's columns undrawn — record 11's second room shows record 10's
 * last screen under record 11's tiles (frames 11 579-11 784), record 3's first room comes in half
 * drawn (2 679-2 850, until the scrolling has drawn it). Played by hand, the game draws them as the
 * cartridge has them (STATUS §6, src/experiments/snapshots-check.ts). On these frames the packed
 * field is the cartridge's room at the camera (the kit's `patch`); the sprites, the status bar and
 * the run itself stay as the TAS has them.
 */
const UNDRAWN: { rec: number; from: number; to: number }[] = [
  { rec: 11, from: 11579, to: 11784 },
  { rec: 3, from: 2679, to: 2850 },
];

/** The record's tiles and palette groups at camera (x, y) written into the packed nametables. */
function fieldFromMap(m: { lineX: ArrayLike<number>; lineY: ArrayLike<number> }, rec: number, cam: { x: number; y: number }) {
  const map = decoded[rec];
  const planeX = m.lineX[140];
  const planeY = (((m.lineY[140] - 140) % 480) + 480) % 480;
  return (state: Uint8Array, nt: number) => {
    for (let r = 0; r < 26; r++) {
      const wy = cam.y + r * 8;
      const my = wy >> 3;
      if (my < 0 || my >= map.h) continue;
      const py = (planeY + FIELD_TOP + r * 8 - (wy & 7) + 480) % 480;
      const tp = py >= 240 ? 2 : 0;
      const row = (py % 240) >> 3;
      for (let k = cam.x >> 3; k <= (cam.x >> 3) + 32; k++) {
        if (k < 0 || k >= map.w) continue;
        const px = (planeX + k * 8 - cam.x + 512) & 511;
        const base = nt + (tp | (px >> 8)) * 0x400;
        const cx = (px & 255) >> 3;
        state[base + row * 32 + cx] = map.tiles[my * map.w + k];
        const a = base + 0x3c0 + (row >> 2) * 8 + (cx >> 2);
        const shift = ((row & 2) << 1) | (cx & 2);
        state[a] = (state[a] & ~(3 << shift)) | (map.group[my * map.w + k] << shift);
      }
    }
  };
}

export function createPlace({ m, fieldMatch }: PlaceContext): (f: number) => Place {
  return (f) => {
    const r = m.ram;
    const rec = r[0x537];
    if (rec >= 17 || !COLUMN_TABLES.has(r[0x5bf] | (r[0x5c0] << 8))) return { n: 0, shown: false, x: 0, y: 0 };
    const rc = record(rec);
    const cam = cameraOf(m as never, rec);
    // A record in rooms (record 11, maps.ts TOP_ROOMS): the room the camera is in.
    const p = placeOf(rec, cam.x);
    if (!p) return { n: 0, shown: false, x: 0, y: 0 };
    const n = p.level.n;
    const y = p.top + cam.y;
    // Record 3's first frames (2 679-2 682) stand at x 256, then 0: the game's own camera (the word
    // and the field's scroll agree), not an error of the map.
    const x = p.left + cam.x;
    const undrawn = UNDRAWN.some((u) => u.rec === rec && f >= u.from && f <= u.to);
    if (!(m.lineMask[140] & 0x08) || (!undrawn && fieldMatch(decoded[rec], cam.x, cam.y) <= MATCH)) return { n, shown: false, x: 0, y: 0 };
    const hero: [number, number] | null = rc.mode ? null : [p.left + (r[0x5d9] | (r[0x5da] << 8)), p.top + r[0x5e6] - FIELD_TOP];
    return { n, shown: true, x, y, hero, section: rec, ...(undrawn ? { patch: fieldFromMap(m, rec, cam) } : {}) };
  };
}
