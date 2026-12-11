/**
 * The buildings of the overhead maps, for the 3D scene (src/play/area-3d.html; the user, 2026-12-10:
 * "эти здания сделать по-настоящему 3D"). The overhead maps draw a building at a slant: its flat roof
 * (white, in a grey frame) and under it its front (the windows' band, 32 px), then its shadow. Read off
 * the maps as drawn (render.ts): each white region of 800 px or more, at least 40 × 20 — the roof —
 * and under it the rows that are neither grey nor white — the front — down to the first row that
 * mostly is (the shadow, the street), 40 px at most (a front over water runs on: 32, one block row).
 * The front's height is the building's; the roof's grey frame (4 px round the white) is the roof's.
 *   node --experimental-strip-types --no-warnings src/buildings.ts   → out/levels/buildings.json
 *
 * Per map: [{ roof: [x0, y0, x1, y1], front: [y0, y1] }] in the map's pixels (x1/y1 past the end).
 * Only white roofs are found (areas 1-3); area 4's yellow roofs and area 5's dark buildings are not.
 */
import { writeFileSync } from 'node:fs';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { overhead } from './level.ts';
import { draw } from './render.ts';

const WHITE = 0xffffff;
const GREYS = new Set([0x989698, 0x545454]);
const WATER = 0x084cc4, SHADOW = 0x202a00;

export interface Building {
  roof: [number, number, number, number];
  front: [number, number];
}

export function buildings(px: Uint32Array, W: number, H: number): Building[] {
  const seen = new Uint8Array(W * H);
  const out: Building[] = [];
  const stack: number[] = [];
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      const i0 = y * W + x;
      if (seen[i0] || px[i0] !== WHITE) continue;
      let n = 0, x0 = x, x1 = x, y0 = y, y1 = y;
      seen[i0] = 1;
      stack.push(i0);
      while (stack.length) {
        const i = stack.pop()!;
        const a = i % W, b = (i / W) | 0;
        n++;
        x0 = Math.min(x0, a), x1 = Math.max(x1, a), y0 = Math.min(y0, b), y1 = Math.max(y1, b);
        for (const j of [a + 1 < W ? i + 1 : -1, a > 0 ? i - 1 : -1, b + 1 < H ? i + W : -1, b > 0 ? i - W : -1])
          if (j >= 0 && !seen[j] && px[j] === WHITE) (seen[j] = 1), stack.push(j);
      }
      if (n < 800 || x1 - x0 < 40 || y1 - y0 < 20) continue;
      // The front: under the roof (past its grey frame), rows mostly neither grey nor white.
      const mostly = (row: number, f: (p: number) => boolean) => {
        let k = 0;
        for (let c = x0 + 4; c < x1 - 4; c++) if (f(px[row * W + c])) k++;
        return k / Math.max(1, x1 - x0 - 8) > 0.6;
      };
      const plain = (p: number) => GREYS.has(p) || p === WHITE;
      let f0 = y1 + 1;
      while (f0 < Math.min(H, y1 + 12) && mostly(f0, plain)) f0++;
      let f1 = f0;
      while (f1 < H && !mostly(f1, plain)) f1++;
      if (f1 - f0 < 8) continue; // no front under it (a white patch of something else)
      // Longer than a block row: a tall building (area 3's blue and purple towers: windows, black
      // between them, the rows past the first block row at least 15 % black and under 40 % the
      // water's blue) down to its shadow (32,42,0) — the user, 2026-12-11: a room's door at the foot
      // of one; else a front running on into water (as blue as windows): one block row, as the others.
      if (f1 - f0 > 40) {
        let n = 0, black = 0, water = 0;
        for (let r = f0 + 32; r < f1; r++)
          for (let c = x0 + 8; c < x1 - 8; c++, n++) (px[r * W + c] === 0 ? black++ : px[r * W + c] === WATER ? water++ : 0);
        if (black / n >= 0.15 && water / n < 0.4) {
          while (f1 > f0 + 32 && mostly(f1 - 1, (p) => p === SHADOW)) f1--;
        } else f1 = f0 + 32;
      }
      // The roof's grey frame, 4 px round the white, is the building's too.
      out.push({ roof: [Math.max(0, x0 - 4), Math.max(0, y0 - 4), Math.min(W, x1 + 5), f0], front: [f0, f1] });
    }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all: Record<string, Building[]> = {};
  for (let a = 0; a < 5; a++) {
    const m = overhead(a);
    const { w, h, px } = draw(m);
    // draw() gives NES_RGB values as they are (0xRRGGBB): the same numbers as WHITE and GREYS.
    void NES_RGB;
    all[m.id] = buildings(px, w, h);
    console.log(`${m.id}: ${all[m.id].length} buildings`);
  }
  writeFileSync('out/levels/buildings.json', JSON.stringify(all) + '\n');
}
