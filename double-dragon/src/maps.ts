/**
 * The maps the page shows (its levels): one a mission, in the game's order (STATUS §2), its areas laid
 * left to right, each drawn whole from the cartridge (render.ts) and cut to the box the run shows of it
 * (seen.ts → out/levels/seen.json); a tile the run never shows is left clear (the maps' filler bytes
 * name the bank's screen 0, and the floor rows behind the status bar).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/<n>.png, maps.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { area, screen, tileOf, quarterOf, palette, AREA_NAMES, type Area } from './level.ts';
import { drawPage } from './render.ts';
import { special } from './special.ts';
import type { Seen } from './seen.ts';

export const MISSIONS: { n: number; label: string; areas: number[] }[] = [
  { n: 1, label: 'Mission 1 — the city and the warehouse', areas: [0, 1] },
  { n: 2, label: 'Mission 2 — the industrial area', areas: [2] },
  { n: 3, label: 'Mission 3 — the forest and the cave', areas: [3, 4, 5, 6] },
  { n: 4, label: "Mission 4 — the hideout and Willy's room", areas: [7, 8, 9] },
];
export const missionOf = (k: number) => MISSIONS.find((m) => m.areas.includes(k))!;

export interface Piece {
  area: number;
  label: string;
  /** Where the cut lies on the mission's picture. */
  x: number;
  y: number;
  /** The cut's top-left on the area's whole picture (px). */
  sx: number;
  sy: number;
  w: number;
  h: number;
}

const GAP = 16;

/** The area's whole picture: eight page columns, every map row, top down (pages render.ts draws). */
export function wholeArea(a: Area) {
  const width = 8 * 256;
  const height = a.rows * 240;
  const pixels = new Uint32Array(width * height).fill(0xff000000);
  if (!a.map) {
    const sp = special(a.k);
    drawPage(pixels, width, 0, (a.rows - 1) * 240, sp.tile, sp.quarter, a.chr, palette(a.pagePalettes[0]));
  } else {
    a.pages.forEach((p, i) => {
      if (p < 0) return;
      const s = screen(a.bank, p);
      drawPage(pixels, width, (i % 8) * 256, (a.rows - 1 - (i >> 3)) * 240, (c, r) => tileOf(s, c, r), (c, r) => quarterOf(s, c, r), a.chr, palette(a.pagePalettes[i]));
    });
  }
  return { width, height, pixels };
}

/** The pieces of each mission (from seen.json), laid left to right, bottoms aligned. */
export function pieces(): Map<number, Piece[]> {
  const seen: Seen[] = JSON.parse(readFileSync('out/levels/seen.json', 'utf8'));
  const out = new Map<number, Piece[]>();
  for (const ms of MISSIONS) {
    const cuts = ms.areas.map((k) => seen.find((v) => v.area === k)!.box);
    const tallest = Math.max(...cuts.map(([, y0, , y1]) => (y1 - y0) * 8));
    let x = 0;
    const list: Piece[] = [];
    ms.areas.forEach((k, i) => {
      const [x0, y0, x1, y1] = cuts[i];
      const h = (y1 - y0) * 8;
      list.push({ area: k, label: AREA_NAMES[k], x, y: tallest - h, sx: x0 * 8, sy: y0 * 8, w: (x1 - x0) * 8, h });
      x += (x1 - x0) * 8 + GAP;
    });
    out.set(ms.n, list);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = pieces();
  const seen: Seen[] = JSON.parse(readFileSync('out/levels/seen.json', 'utf8'));
  const levels = [];
  for (const ms of MISSIONS) {
    const list = all.get(ms.n)!;
    const w = Math.max(...list.map((p) => p.x + p.w));
    const h = Math.max(...list.map((p) => p.y + p.h));
    const pixels = new Uint32Array(w * h).fill(0x1000000);
    for (const p of list) {
      const pic = wholeArea(area(p.area));
      const mk = seen.find((v) => v.area === p.area)!.mask;
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++)
          if (mk[(p.sy + y) >> 3]?.[(p.sx + x) >> 3] === '1') pixels[(p.y + y) * w + p.x + x] = pic.pixels[(p.sy + y) * pic.width + p.sx + x];
    }
    writeFileSync(`out/levels/${ms.n}.png`, encodePng(pixels, w, h, 1));
    levels.push({ n: ms.n, label: ms.label, src: `${ms.n}.png`, w, h, pieces: list });
    console.log(`${ms.n} ${ms.label}: ${w} × ${h}, areas ${ms.areas.join(', ')}`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
}
