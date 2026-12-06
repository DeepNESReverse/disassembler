/**
 * A stage's field drawn from the cartridge (level.ts): tiles from the stage's CHR, colours from its
 * palette. One pixel a pixel, `0xRRGGBB`.
 */
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, decodeMap, type MapData, type Stage } from './level.ts';

export function render(s: Stage, map: MapData = decodeMap(s)): { w: number; h: number; pixels: Uint32Array } {
  const pt = chr(s);
  const w = map.w * 8;
  const h = map.h * 8;
  const pixels = new Uint32Array(w * h);
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const t = map.tiles[ty * map.w + tx];
      const p = map.pals[ty * map.w + tx];
      for (let y = 0; y < 8; y++) {
        const lo = pt[t * 16 + y];
        const hi = pt[t * 16 + 8 + y];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          const idx = c === 0 ? s.palette[0] : s.palette[p * 4 + c];
          pixels[(ty * 8 + y) * w + tx * 8 + x] = NES_RGB[idx & 0x3f];
        }
      }
    }
  }
  return { w, h, pixels };
}
