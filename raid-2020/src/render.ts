/**
 * A scene's map drawn from the cartridge (level.ts): its tiles from the background's CHR half, the
 * attribute groups, the scene's first background palette (`$A6C8` record's 16 colours).
 *   node --experimental-strip-types --no-warnings src/render.ts [scene …]   → runs/maps/scene-<s>.png (whole map, 1:1)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, groupAt, sceneMap, tileAt, SCENES, type SceneMap } from './level.ts';

/** The NES colour index of map pixel (x, y), -1 outside the map. */
export function colorAt(m: SceneMap, x: number, y: number, palette = m.palette): number {
  const t = tileAt(m, x >> 3, y >> 3);
  if (t < 0) return -1;
  const at = m.chrBase + t * 16 + (y & 7);
  const v = ((chr[at] >> (7 - (x & 7))) & 1) | (((chr[at + 8] >> (7 - (x & 7))) & 1) << 1);
  return v ? palette[groupAt(m, x >> 3, y >> 3) * 4 + v] : palette[0];
}

/** Pixels (RGB) of the map's rectangle [x0, x0 + w) × [y0, y0 + h). */
export function draw(m: SceneMap, x0 = 0, y0 = 0, w = m.w * 8, h = m.h * 8) {
  const px = new Uint32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = colorAt(m, x0 + x, y0 + y);
      if (c >= 0) px[y * w + x] = NES_RGB[c & 0x3f];
    }
  return { w, h, px };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('runs/maps', { recursive: true });
  const which = process.argv.slice(2).map(Number);
  for (const s of which.length ? which : SCENES) {
    const { w, h, px } = draw(sceneMap(s));
    writeFileSync(`runs/maps/scene-${s}.png`, encodePng(px, w, h, 1));
    console.log(`runs/maps/scene-${s}.png ${w}×${h}`);
  }
}
