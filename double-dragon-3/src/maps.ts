/**
 * The maps the page shows (its levels): one a mission, in the game's order (STATUS §2), its areas laid
 * left to right, each drawn whole from the cartridge (render.ts):
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/<n>.png, maps.json
 *
 * What is drawn of an area (STATUS §6): every page of its screen list the run shows at least one tile
 * of, whole — the lists' filler pages (screen 0 where the camera never goes) are left out — cut at the
 * bottom where the run's field ends (the rows under the status bar are never shown). A tile of a drawn
 * page the run never shows is drawn dimmed (seen.ts → out/levels/seen.json): the cartridge has it, the
 * run does not go there.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { Run } from './run.ts';
import { areaMap, type AreaMap } from './level.ts';
import { LOOK, drawArea } from './render.ts';
import type { Seen } from './seen.ts';

export const MISSIONS: { n: number; label: string; areas: number[] }[] = [
  { n: 1, label: 'Mission 1 — America', areas: [0, 1, 2] },
  { n: 2, label: 'Mission 2 — China', areas: [3, 4] },
  { n: 3, label: 'Mission 3 — Japan', areas: [5, 6, 7] },
  { n: 4, label: 'Mission 4 — Italy', areas: [8, 9] },
  { n: 5, label: 'Mission 5 — Egypt', areas: [10, 11, 12, 13, 14] },
];

export const mapArea = (area: number) => area;
export const missionOf = (area: number) => MISSIONS.find((m) => m.areas.includes(mapArea(area))) ?? MISSIONS[0];

export interface Piece {
  area: number;
  /** Where the cut lies on the mission's picture. */
  x: number;
  y: number;
  /** The cut's top-left on the area's whole map (px). */
  sx: number;
  sy: number;
  w: number;
  h: number;
}

const GAP = 16;

/** The pages (list index) of an area the run shows at least one tile of. */
export function shownPages(s: Seen, a: AreaMap): Set<number> {
  const out = new Set<number>();
  for (let ty = 0; ty < s.rows; ty++)
    for (let tx = 0; tx < s.cols; tx++)
      if (s.mask[ty][tx] === '1') out.add((a.rows - 1 - Math.floor(ty / 30)) * 4 + (tx >> 5));
  return out;
}

/** The box of an area drawn (tiles): the shown pages, cut at the bottom where the seen field ends. */
export function drawnBox(s: Seen, a: AreaMap): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
  for (const p of shownPages(s, a)) {
    const px = (p % 4) * 32;
    const py = (a.rows - 1 - Math.floor(p / 4)) * 30;
    x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px + 32); y1 = Math.max(y1, py + 30);
  }
  // The field is 193 lines (24 tile rows and one line): the bottom page row's rows 24-29 lie under the
  // status bar.
  return [x0, y0, x1, Math.min(y1, s.box[3], a.rows * 30 - 6)];
}

/** The pieces of each mission (from seen.json), laid left to right, bottoms aligned. */
export function pieces(): Map<number, Piece[]> {
  const seen: Seen[] = JSON.parse(readFileSync('out/levels/seen.json', 'utf8'));
  const out = new Map<number, Piece[]>();
  for (const ms of MISSIONS) {
    let x = 0;
    const list: Piece[] = [];
    for (const area of ms.areas) {
      const s = seen.find((v) => v.area === area)!;
      const [x0, y0, x1, y1] = drawnBox(s, areaMap(area));
      list.push({ area, x, y: 0, sx: x0 * 8, sy: y0 * 8, w: (x1 - x0) * 8, h: (y1 - y0) * 8 });
      x += (x1 - x0) * 8 + GAP;
    }
    const h = Math.max(...list.map((p) => p.h));
    for (const p of list) p.y = h - p.h;
    out.set(ms.n, list);
  }
  return out;
}

/** The area's map as the player sees it. */
export function playerMap(area: number): AreaMap {
  return areaMap(area);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const all = pieces();
  const seen: Seen[] = JSON.parse(readFileSync('out/levels/seen.json', 'utf8'));
  const levels = [];
  const drawn = new Map<number, ReturnType<typeof drawArea>>();
  for (let area = 0; area < LOOK.length; area++) {
    run.to(LOOK[area]);
    drawn.set(area, drawArea(playerMap(area), run.m.ppu.palette.slice()));
  }
  for (const ms of MISSIONS) {
    const list = all.get(ms.n)!;
    const w = Math.max(...list.map((p) => p.x + p.w));
    const h = Math.max(...list.map((p) => p.y + p.h));
    const pixels = new Uint32Array(w * h).fill(0x1000000);
    for (const p of list) {
      const pic = drawn.get(p.area)!;
      const mask = seen.find((v) => v.area === p.area)!.mask;
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          let c = pic.pixels[(p.sy + y) * pic.width + p.sx + x];
          if (c <= 0xffffff && mask[(p.sy + y) >> 3]?.[(p.sx + x) >> 3] !== '1') {
            // Never shown in the run: dimmed to a third (pixels are 0xRRGGBB, above that clear).
            const r = ((c >> 16) & 0xff) / 3, g = ((c >> 8) & 0xff) / 3, b = (c & 0xff) / 3;
            c = (r << 16) | (g << 8) | b;
          }
          pixels[(p.y + y) * w + p.x + x] = c;
        }
    }
    writeFileSync(`out/levels/${ms.n}.png`, encodePng(pixels, w, h, 1));
    levels.push({ n: ms.n, label: ms.label, src: `${ms.n}.png`, w, h, pieces: list });
    console.log(`${ms.n} ${ms.label}: ${w} × ${h}, areas ${ms.areas.join(', ')}`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
}
