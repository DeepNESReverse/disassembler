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
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { COUNT, record } from './level.ts';
import { decodeMap, draw, type MapData } from './render.ts';

export interface PageLevel {
  n: number;
  label: string;
  /** The story text the level comes after. */
  chapter: string;
  /** The records on this map in drawing order (a later one over an earlier), and each one's place. */
  records: number[];
  tops: number[];
  lefts: number[];
  /**
   * Pieces the page darkens while the run is in other records of the level (src/play/player.js):
   * the piece's index and those records. A level with any has one piece per record, in drawing order.
   */
  shade: { piece: number; during: number[] }[];
  w: number;
  h: number;
  pieces: { id: string; label: string; src: string; x: number; y: number; w: number; h: number; user?: { dx: number; dy: number } }[];
}

/**
 * The ruins (record 4) lie over the sewer (records 3-0, the user, 2026-12-05): the hero climbs out of
 * the sewer's top floor by its ladder at x 1012 (frame 3449) and the game puts him in the ruins at
 * x 2272, the ruins' start (frame 3471) — the sewer is drawn with that ladder under that spot, to
 * the nearest whole tile (the maps are tile maps: 1260 → 1264).
 */
const SEWER_UNDER_RUINS = Math.round((2272 - 1012) / 8) * 8;

/**
 * Los Angeles' street (record 8) and the shop the hero goes into (the user, 2026-12-05): on the
 * street he climbs into the shop at x 161, screen y 82 (frames 9 370-9 390); inside (record 9) the
 * game puts him at x 1247, screen y 216 (frame 9 462). The inside is drawn over the street with that
 * spot on that one, to whole tiles (x 161 − 1247 → −1088, y 82 − 216 → −136); the page darkens the
 * street while the run is inside (the user: only then). He leaves the inside up its left stairs at x 47 (frame 10 273) and comes into record 10
 * at x 44 at its bottom: record 10 right over record 9 (the user: part 3 over part 2). Record 10's
 * way out is up at its right end, x 1240 (frame 11 148), into record 11 at x 48 (frame 11 216):
 * record 11 right over record 10, that spot over that one (the user: part 4 over too).
 */
const tile = (v: number) => Math.round(v / 8) * 8;
const SHOP_X = tile(161 - 1247);
const SHOP_Y = tile(82 - 216);

/** One record on a map: x, y its place (default: x 0, right under the one before); darkened by the
 * page while the run is in the records `shadeDuring`. */
type Item = number | { rec: number; x?: number; y?: number; shadeDuring?: number[] };

const CHAPTERS: [string, Item[][]][] = [
  ['The Skynet base', [[4, ...[3, 2, 1, 0].map((rec) => ({ rec, x: SEWER_UNDER_RUINS }))], [5], [6], [7]]],
  ['Los Angeles, 1984', [[{ rec: 8, shadeDuring: [9, 10, 11] }, { rec: 9, x: SHOP_X, y: SHOP_Y }, { rec: 10, x: SHOP_X, y: SHOP_Y - 208 }, { rec: 11, x: SHOP_X + tile(1240 - 48), y: SHOP_Y - 416 }]]],
  ['Hot pursuit', [[12]]],
  ['The police station', [[13]]],
  ['Get out of here', [[14]]],
  ['The factory', [[15], [16]]],
];

/**
 * The seams set by eye on the page (the workshop's seams mode, src/play/player.js → the kit's
 * POST /seams → seams.json): a record's piece moved by { dx, dy } from the place given here; a record
 * stacked under it (no y of its own) moves along.
 */
const SEAMS: Record<string, { dx: number; dy: number }> = existsSync('seams.json') ? JSON.parse(readFileSync('seams.json', 'utf8')) : {};
export const pieceId = (rec: number) => `record-${rec.toString(16).padStart(2, '0')}`;

export const decoded: MapData[] = Array.from({ length: COUNT }, (_, i) => decodeMap(record(i)));

export const LEVELS: PageLevel[] = [];
for (const [chapter, groups] of CHAPTERS)
  groups.forEach((group, k) => {
    const items = group.map((g) => (typeof g === 'number' ? { rec: g } : g));
    const recs = items.map((g) => g.rec);
    let lefts: number[] = [];
    let tops: number[] = [];
    let below = 0;
    for (const g of items) {
      const seam = (recs.length > 1 && SEAMS[pieceId(g.rec)]) || { dx: 0, dy: 0 };
      lefts.push((g.x ?? 0) + seam.dx);
      tops.push((g.y ?? below) + seam.dy);
      below = tops[tops.length - 1] + decoded[g.rec].h * 8;
    }
    const x0 = Math.min(...lefts);
    const y0 = Math.min(...tops);
    lefts = lefts.map((x) => x - x0);
    tops = tops.map((y) => y - y0);
    const w = Math.max(...recs.map((r, i) => lefts[i] + decoded[r].w * 8));
    const h = Math.max(...recs.map((r, i) => tops[i] + decoded[r].h * 8));
    const n = LEVELS.length + 1;
    const label = groups.length > 1 ? `${chapter} — part ${k + 1}` : chapter;
    const id = `level-${String(n).padStart(2, '0')}`;
    const shade = items.flatMap((g, i) => (g.shadeDuring ? [{ piece: i, during: g.shadeDuring }] : []));
    // A map of several records: a piece per record (the page darkens and moves them one by one).
    const pieces =
      recs.length > 1
        ? recs.map((r, i) => ({ id: pieceId(r), label, src: `${pieceId(r)}.png`, x: lefts[i], y: tops[i], w: decoded[r].w * 8, h: decoded[r].h * 8, user: SEAMS[pieceId(r)] }))
        : [{ id, label, src: `${id}.png`, x: 0, y: 0, w, h }];
    LEVELS.push({ n, label, chapter, records: recs, tops, lefts, shade, w, h, pieces });
  });

/** The page level of a record, and where the record's map starts on it. */
export function placeOf(rec: number): { level: PageLevel; top: number; left: number } | null {
  for (const level of LEVELS) {
    const i = level.records.indexOf(rec);
    if (i >= 0) return { level, top: level.tops[i], left: level.lefts[i] };
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  for (const level of LEVELS) {
    const px = new Uint32Array(level.w * level.h);
    level.records.forEach((r, i) => {
      const p = draw(record(r), decoded[r]);
      if (level.pieces.length > 1) writeFileSync(`out/levels/${level.pieces[i].src}`, encodePng(p.px, p.w, p.h, 1));
      for (let y = 0; y < p.h; y++) px.set(p.px.subarray(y * p.w, (y + 1) * p.w), (level.tops[i] + y) * level.w + level.lefts[i]);
    });
    // The whole level as one picture too (its pieces' own when it has several).
    writeFileSync(`out/levels/level-${String(level.n).padStart(2, '0')}.png`, encodePng(px, level.w, level.h, 1));
    console.log(`${level.n} ${level.label}: records ${level.records.join(',')}, ${level.w}×${level.h}`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
}
