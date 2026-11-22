/**
 * The maps the page shows (its levels): one a round, in the game's order (STATUS §2), its three parts
 * laid left to right with a gap, each drawn whole from the cartridge (render.ts) with the palette the
 * PPU holds on a frame of it (render.ts `LOOK`):
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/<n>.png, maps.json
 *
 * The names are the round card's (the map of Metro City the game shows before each round, its dot on
 * SLUM, RIVERSIDE, OLD TOWN, FACTORY, BAYAREA in rounds 1-5: `src/experiments/run-stills.ts 380 5400
 * 12700 17200 23600`). A column the run never shows (seen.ts: only each part's first, under the 8 px the
 * PPU hides) is drawn dimmed.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { Run } from './run.ts';
import { ROWS, partOf } from './level.ts';
import { LOOK, drawPart } from './render.ts';
import type { Seen } from './seen.ts';

export const ROUND_MAPS: { n: number; label: string; parts: number[] }[] = [
  { n: 1, label: 'Round 1 — Slum', parts: [0, 1, 2] },
  { n: 2, label: 'Round 2 — Riverside', parts: [3, 4, 5] },
  { n: 3, label: 'Round 3 — Old Town', parts: [6, 7, 8] },
  { n: 4, label: 'Round 4 — Factory', parts: [9, 10, 11] },
  { n: 5, label: 'Round 5 — Bay Area', parts: [12, 13, 14] },
];

export const roundOf = (part: number) => ROUND_MAPS.find((m) => m.parts.includes(part)) ?? ROUND_MAPS[0];

export interface Piece {
  part: number;
  /** Where the part lies on the round's picture. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export const GAP = 16;

export function pieces(): Map<number, Piece[]> {
  const out = new Map<number, Piece[]>();
  for (const r of ROUND_MAPS) {
    let x = 0;
    const list: Piece[] = [];
    for (const part of r.parts) {
      const w = partOf(part).screens.length * 256;
      list.push({ part, x, y: 0, w, h: ROWS * 8 });
      x += w + GAP;
    }
    out.set(r.n, list);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const all = pieces();
  const seen: Seen[] = JSON.parse(readFileSync('out/levels/seen.json', 'utf8'));
  const levels = [];
  const drawn = new Map<number, ReturnType<typeof drawPart>>();
  for (let part = 0; part < LOOK.length; part++) {
    run.to(LOOK[part]);
    drawn.set(part, drawPart(partOf(part), run.m.ppu.palette.slice(0, 16)));
  }
  for (const r of ROUND_MAPS) {
    const list = all.get(r.n)!;
    const w = Math.max(...list.map((p) => p.x + p.w));
    const h = Math.max(...list.map((p) => p.y + p.h));
    const pixels = new Uint32Array(w * h).fill(0x1000000);
    for (const p of list) {
      const pic = drawn.get(p.part)!;
      const mask = seen.find((v) => v.part === p.part)?.mask ?? '';
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          let c = pic.pixels[y * pic.width + x];
          if (c <= 0xffffff && mask[x >> 3] !== '1') {
            // Never shown in the run: dimmed to a third (pixels are 0xRRGGBB, above that clear).
            const rr = ((c >> 16) & 0xff) / 3, g = ((c >> 8) & 0xff) / 3, b = (c & 0xff) / 3;
            c = (rr << 16) | (g << 8) | b;
          }
          pixels[(p.y + y) * w + p.x + x] = c;
        }
    }
    writeFileSync(`out/levels/${r.n}.png`, encodePng(pixels, w, h, 1));
    levels.push({ n: r.n, label: r.label, src: `${r.n}.png`, w, h, pieces: list });
    console.log(`${r.n} ${r.label}: ${w} × ${h}, parts ${r.parts.join(', ')}`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
}
