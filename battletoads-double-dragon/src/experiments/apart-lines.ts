/**
 * Where the field and the map part on a frame: per line, the samples that agree and differ at a
 * given place (camera + dx, dy), and a few differing tiles (screen x: field/map).
 *   node --experimental-strip-types --no-warnings src/experiments/apart-lines.ts <frame> <dx> <dy>
 */
import { runAt } from '../state-cache.ts';
import { area, mapData } from '../level.ts';
import { camera, levelOf, samples, worldTile, TOP } from '../check.ts';

const [f, dx, dy] = process.argv.slice(2).map(Number);
const run = runAt(f);
const cam = camera(run);
const lv = levelOf(cam.map)!;
const d = mapData(lv.map, area(lv.areas[0]).width);
const { ss } = samples(run, TOP[lv.level]);
const by = new Map<number, { same: number; apart: string[] }>();
for (const s of ss) {
  const wx = cam.x + s.sx + dx;
  const wy = cam.y + s.line + dy;
  const w = worldTile(d, d.blocks, wx >> 3, wy >> 3);
  const e = by.get(s.line) ?? { same: 0, apart: [] };
  if (w && w.tile === s.tile && w.palette === s.palette) e.same++;
  else e.apart.push(`${s.sx}:${s.tile.toString(16)}.${s.palette}/${w ? `${w.tile.toString(16)}.${w.palette}` : '-'}`);
  by.set(s.line, e);
}
for (const [l, e] of by) if (e.apart.length) console.log(`line ${l} (world y ${cam.y + l + dy}): ${e.same} same, ${e.apart.length} apart  ${e.apart.slice(0, 8).join(' ')}`);
