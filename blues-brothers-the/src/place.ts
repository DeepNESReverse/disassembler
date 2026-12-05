/**
 * Where a frame of J.Y's run is on the maps — the game's part of the kit's take-pack
 * (libs/kit/maps/take-pack.ts).
 *
 * The page level: the chapter `$37` + 1 (0-4; the ending 5 and the band screen 6 stay on chapter 5,
 * so the run ends there), also on the chapter's card and the title (`$1A` ≠ 7), so the run shows the
 * card where the chapter begins. Shown: in play (`$1A` = 7 after f − 1, as check.ts), rendering on,
 * and more than half of the field's tiles are the chapter's map at the shown camera (camera.ts:
 * the PPU's scroll of line 0 lifted to the world place of the camera `$07:$08`/`$09:$0A` after
 * f − 1, or f − 2 across a one-frame jump). No status bar: the field is the whole screen.
 * The hero: x `$03EA` + `$03EC` × 256 (his middle), y `$03F0` + `$03F2` × 256 (his feet), world px
 * (experiments/hero-cells.ts); the route takes his middle, 12 px over his feet.
 */
import { CHAPTERS, decodeMap, type MapData } from './level.ts';
import { cameraOf, shownCamera } from './camera.ts';
import type { Place, PlaceContext } from '../libs/kit/maps/place.ts';

export function createPlace({ m, fieldMatch }: PlaceContext): (f: number) => Place {
  const maps: MapData[] = CHAPTERS.map(decodeMap);
  let prev: Uint8Array | null = null;
  let prev2: Uint8Array | null = null;
  let ended = false;
  return () => {
    const now = m.ram.slice();
    const r = prev ?? now;
    const r2 = prev2 ?? r;
    prev2 = prev;
    prev = now;
    // `$37` = 6 is also the text screens before the title (frames 16-19, 41-54; experiments/early-37.ts):
    // it is the band screen only after the ending (5).
    if (now[0x37] === 5) ended = true;
    const n = now[0x37] > 6 || (now[0x37] === 6 && !ended) ? 0 : Math.min(now[0x37], 4) + 1;
    const ch = r[0x37];
    if (r[0x1a] !== 7 || ch > 4 || ch + 1 !== n || !(m.lineMask[120] & 0x08)) return { n, shown: false, x: 0, y: 0 };
    const cam = shownCamera(m.lineX[0], m.lineY[0], cameraOf(r2), cameraOf(r), cameraOf(now));
    if (fieldMatch(maps[ch], cam.x, cam.y) <= 0.5) return { n, shown: false, x: 0, y: 0 };
    const hx = now[0x3ea] | (now[0x3ec] << 8);
    const hy = (now[0x3f0] | (now[0x3f2] << 8)) - 12;
    return { n, shown: true, x: cam.x, y: cam.y, hero: [hx, hy] };
  };
}
