/**
 * The map drawn from the cartridge (level.ts): any stretch of map lines, 256 px wide (the whole field,
 * which never scrolls sideways), each row with its own section's background CHR bank (`$12`) and the
 * palette in effect once its palette byte is read (level.ts). The top of a picture is the far end (the plane flies up).
 *   node --experimental-strip-types --no-warnings src/render.ts   → runs/map-whole.png (all rows, 1:1)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, decodeMap, paletteColors, tileAt, TOP_ROW, MIN_ROW, type MapData } from './level.ts';

export const WIDTH = 256;
const colors = Array.from({ length: 15 }, (_, b) => (b ? paletteColors(b) : []));

/** The NES colour index of unwrapped map line u (level.ts), x 0-255; -1 outside the decoded map. */
export function colorAt(map: MapData, u: number, x: number): number {
  const t = tileAt(map, u, x);
  if (!t) return -1;
  const at = t.row.chrBank * 0x1000 + t.tile * 16 + (u & 7);
  const v = ((chr[at] >> (7 - (x & 7))) & 1) | (((chr[at + 8] >> (7 - (x & 7))) & 1) << 1);
  const pal = colors[t.row.palette];
  return v ? pal[t.group * 4 + v] : pal[0];
}

/** Pixels (RGB) of the unwrapped map lines [top, bottom) (level.ts). */
export function drawLines(map: MapData, top: number, bottom: number) {
  const h = bottom - top;
  const px = new Uint32Array(WIDTH * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < WIDTH; x++) {
      const c = colorAt(map, top + y, x);
      if (c >= 0) px[y * WIDTH + x] = NES_RGB[c & 0x3f];
    }
  return { w: WIDTH, h, px };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const map = decodeMap();
  const { w, h, px } = drawLines(map, MIN_ROW * 16, (TOP_ROW + 1) * 16);
  mkdirSync('runs', { recursive: true });
  writeFileSync('runs/map-whole.png', encodePng(px, w, h, 1));
  console.log(`runs/map-whole.png: ${w}×${h} (unwrapped rows ${MIN_ROW} … $${TOP_ROW.toString(16)})`);
}
