/**
 * A map of src/level.ts drawn whole: every screen of its grid, 256×240 each, the blocks' tiles from
 * the map's CHR bank, the palettes from its attribute tables and its 32-byte palette.
 */
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { readMap, type MapData } from './level.ts';

export interface Picture {
  w: number;
  h: number;
  /** RGB, w·h·3 */
  rgb: Uint8Array;
}

export function drawScreen(m: MapData, s: number, out: Picture, ox: number, oy: number) {
  const { attr, blocks } = m.screen(s);
  const tiles = new Map<number, number[]>();
  const tile = (t: number) => tiles.get(t) ?? (tiles.set(t, m.tile(t)), tiles.get(t)!);
  for (let by = 0; by < 15; by++)
    for (let bx = 0; bx < 16; bx++) {
      const b = m.block(blocks[by * 16 + bx]);
      const a = attr[(by >> 1) * 8 + (bx >> 1)];
      const pal = (a >> (((by & 1) << 2) | ((bx & 1) << 1))) & 3;
      for (let q = 0; q < 4; q++) {
        const px = tile(b[q]);
        const tx = ox + bx * 16 + (q & 1) * 8;
        const ty = oy + by * 16 + (q >> 1) * 8;
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const ci = px[y * 8 + x];
            const nes = m.palette[ci ? pal * 4 + ci : 0] & 0x3f;
            const rgb = NES_RGB[nes];
            const o = ((ty + y) * out.w + tx + x) * 3;
            out.rgb[o] = (rgb >> 16) & 255;
            out.rgb[o + 1] = (rgb >> 8) & 255;
            out.rgb[o + 2] = rgb & 255;
          }
      }
    }
}

export function drawMap(n: number): Picture {
  const m = readMap(n);
  const pic: Picture = { w: m.w * 256, h: m.h * 240, rgb: new Uint8Array(m.w * 256 * m.h * 240 * 3) };
  for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c++) drawScreen(m, m.grid[r][c], pic, c * 256, r * 240);
  return pic;
}
