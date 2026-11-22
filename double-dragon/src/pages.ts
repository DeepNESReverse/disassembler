/**
 * Which pages of an area's map are part of the level: the map's bytes the camera can reach. A map byte
 * is an offset into the bank's screen table, so a page nobody reaches still names a screen (often 0).
 * `out/levels/pages.json` (src/experiments/camera-pages.ts) lists, per area, every page index (row × 8
 * + column) the run's camera showed any part of; without it, every byte of the map.
 */
import { existsSync, readFileSync } from 'node:fs';
import { area } from './level.ts';

const FILE = new URL('../out/levels/pages.json', import.meta.url).pathname;
const seen: Record<string, number[]> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

export function pagesOf(k: number): number[] {
  if (seen[k]?.length) return seen[k];
  const a = area(k);
  const all = a.pages.map((p, i) => (p >= 0 ? i : -1)).filter((i) => i >= 0);
  return all.length ? all : [0];
}
