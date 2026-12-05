/**
 * The maps the page shows (its levels), in the game's order (STATUS §4). The game names no level and
 * numbers none: between its parts it shows six story texts (PRG $133F9-$13550; story-texts.ts gives
 * the frame each is shown and the record then). The page's levels are the 17 level records
 * (level.ts), each a map, grouped under the text that comes before them and named by its words (the
 * user's choice, 2026-12-05): "SKYNET BASE", "LOS ANGELES, 1984", "HOT PURSUIT", "POLICE STATION",
 * "GET OUT OF HERE", "FACTORY"; a text over several records gives "— part n":
 *   "FIGHT YOUR WAY TO THE SKYNET BASE…"        records 0-7  (2029)
 *   "YOU FIND THE TIME MACHINE… LOS ANGELES, 1984" records 8-11
 *   "YOU FIND SARAH, BUT THE TERMINATOR IS IN HOT PURSUIT!" record 12
 *   "YOU ARE TAKEN TO THE POLICE STATION…"       record 13
 *   "YOU FOUND ME! NOW LET'S GET OUT OF HERE…"   record 14
 *   "YOU MADE IT TO THE FACTORY…"                records 15-16
 * Records 0-3 are the sewer under the ruins (record 4), glued one over another: the hero leaves each through its top and
 * comes into the next at its bottom at the same x (frames 1633/1640, 2485/2490, 2678/2690); they
 * share no tile row (check: overlap of 1-13 rows ≤ 46 %), so they touch without overlapping.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json + the pictures
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { COUNT, record } from './level.ts';
import { decodeMap, draw, type MapData } from './render.ts';

export interface PageLevel {
  n: number;
  label: string;
  /** The story text the level comes after. */
  chapter: string;
  /** The records on this map, top to bottom, and where each starts (x, y). */
  records: number[];
  tops: number[];
  lefts: number[];
  w: number;
  h: number;
  pieces: { id: string; label: string; src: string; x: number; y: number; w: number; h: number }[];
}

/**
 * The ruins (record 4) lie over the sewer (records 3-0, the user, 2026-12-05): the hero climbs out of
 * the sewer's top floor by its ladder at x 1012 (frame 3449) and the game puts him in the ruins at
 * x 2272, the ruins' start (frame 3471) — the sewer is drawn with that ladder under that spot, to
 * the nearest whole tile (the maps are tile maps: 1260 → 1264).
 */
const SEWER_UNDER_RUINS = Math.round((2272 - 1012) / 8) * 8;

/** A group is the records on one map, top to bottom; a number, or [record, x on the map]. */
const CHAPTERS: [string, (number | [number, number])[][]][] = [
  ['The Skynet base', [[4, [3, SEWER_UNDER_RUINS], [2, SEWER_UNDER_RUINS], [1, SEWER_UNDER_RUINS], [0, SEWER_UNDER_RUINS]], [5], [6], [7]]],
  ['Los Angeles, 1984', [[8], [9], [10], [11]]],
  ['Hot pursuit', [[12]]],
  ['The police station', [[13]]],
  ['Get out of here', [[14]]],
  ['The factory', [[15], [16]]],
];

const decoded: MapData[] = Array.from({ length: COUNT }, (_, i) => decodeMap(record(i)));

export const LEVELS: PageLevel[] = [];
for (const [chapter, groups] of CHAPTERS)
  groups.forEach((group, k) => {
    const recs = group.map((g) => (typeof g === 'number' ? g : g[0]));
    const lefts = group.map((g) => (typeof g === 'number' ? 0 : g[1]));
    const tops: number[] = [];
    let h = 0;
    for (const r of recs) {
      tops.push(h);
      h += decoded[r].h * 8;
    }
    const w = Math.max(...recs.map((r, i) => lefts[i] + decoded[r].w * 8));
    const n = LEVELS.length + 1;
    const label = groups.length > 1 ? `${chapter} — part ${k + 1}` : chapter;
    const id = `level-${String(n).padStart(2, '0')}`;
    LEVELS.push({ n, label, chapter, records: recs, tops, lefts, w, h, pieces: [{ id, label, src: `${id}.png`, x: 0, y: 0, w, h }] });
  });

/** The page level of a record, and where the record's map starts on it. */
export function placeOf(rec: number): { level: PageLevel; top: number; left: number } | null {
  for (const level of LEVELS) {
    const i = level.records.indexOf(rec);
    if (i >= 0) return { level, top: level.tops[i], left: level.lefts[i] };
  }
  return null;
}

/** A page level as one tile map (for the kit's fieldMatch). */
export function levelMap(level: PageLevel): MapData {
  const w = level.w / 8;
  const h = level.h / 8;
  const tiles = new Uint8Array(w * h).fill(0xff);
  const group = new Uint8Array(w * h);
  level.records.forEach((r, i) => {
    const d = decoded[r];
    const y0 = level.tops[i] / 8;
    const x0 = level.lefts[i] / 8;
    for (let y = 0; y < d.h; y++)
      for (let x = 0; x < d.w; x++) {
        tiles[(y0 + y) * w + x0 + x] = d.tiles[y * d.w + x];
        group[(y0 + y) * w + x0 + x] = d.group[y * d.w + x];
      }
  });
  return { w, h, tiles, group };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  for (const level of LEVELS) {
    const px = new Uint32Array(level.w * level.h);
    level.records.forEach((r, i) => {
      const p = draw(record(r), decoded[r]);
      for (let y = 0; y < p.h; y++) px.set(p.px.subarray(y * p.w, (y + 1) * p.w), (level.tops[i] + y) * level.w + level.lefts[i]);
    });
    writeFileSync(`out/levels/${level.pieces[0].src}`, encodePng(px, level.w, level.h, 1));
    console.log(`${level.n} ${level.label}: records ${level.records.join(',')}, ${level.w}×${level.h}`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
}
