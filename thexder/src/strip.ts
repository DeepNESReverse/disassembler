/**
 * The five maps glued into the one tunnel they are: `node … src/strip.ts` → out/levels/all.png.
 *
 * Every map's edges are wall but rows `$0E-$0F`, its exit on the right and its way in on the left
 * (`runs/edges.ts`, STATUS §2): map n's exit meets map n+1's way in. Between them the game flies
 * the jet on round the old map's edge into its columns 0-$4F, takes the next map at column $50 and
 * flies it from column $D0 round its edge into column 0 (`$85C4-$85F8`, STATUS §2). The strip draws
 * that flight too, dimmed, so the run's frames lie on what the screen showed all the way:
 *
 *   map 1 | map 1 cols 0-$4F, map 2 cols $D0-$FF | map 2 | … | map 5
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { COLUMNS, ROWS } from './level.ts';
import { renderLevel } from './render.ts';

export const MAPS_IN_STRIP = 5;
export const MAP_W = COLUMNS * 8;
/** The old map's columns flown over after its exit, and the column the next map is taken at. */
export const FLIGHT_OLD = 0x50;
export const FLIGHT_NEW = 0xd0;
export const FLIGHT_W = (FLIGHT_OLD + (COLUMNS - FLIGHT_NEW)) * 8;
/** Where map n (1-5) starts on the strip. */
export const mapLeft = (n: number) => (n - 1) * (MAP_W + FLIGHT_W);
export const STRIP_W = mapLeft(MAPS_IN_STRIP) + MAP_W;
const H = ROWS * 8;

if (import.meta.url === `file://${process.argv[1]}`) {
  const maps = [1, 2, 3, 4, 5].map(renderLevel);
  const px = new Uint32Array(STRIP_W * H);
  const dim = (c: number) => (((c >> 16) & 255) * 0.5) << 16 | (((c >> 8) & 255) * 0.5) << 8 | ((c & 255) * 0.5);
  const copy = (src: Uint32Array, fromX: number, w: number, toX: number, dimmed: boolean) => {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < w; x++) {
        const c = src[y * MAP_W + fromX + x];
        px[y * STRIP_W + toX + x] = dimmed ? dim(c) : c;
      }
  };
  for (let n = 1; n <= MAPS_IN_STRIP; n++) {
    copy(maps[n - 1], 0, MAP_W, mapLeft(n), false);
    if (n === MAPS_IN_STRIP) break;
    const at = mapLeft(n) + MAP_W;
    copy(maps[n - 1], 0, FLIGHT_OLD * 8, at, true);
    copy(maps[n], FLIGHT_NEW * 8, MAP_W - FLIGHT_NEW * 8, at + FLIGHT_OLD * 8, true);
  }
  writeFileSync('out/levels/all.png', encodePng(px, STRIP_W, H));
  console.log(`out/levels/all.png: ${STRIP_W} × ${H}`);
}
