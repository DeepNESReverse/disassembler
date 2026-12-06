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
  /** Each one's columns [from, to) when only a part of its record (a room), else null. */
  cols: ([number, number] | null)[];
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
 * street once the run has left it (records 9-11: the shop, the floor over it, the building's far side;
 * the user: the side not being played is dark). He leaves the inside up its left stairs at x 47 (frame 10 273) and comes into record 10
 * at x 44 at its bottom: record 10 right over record 9 (the user: part 3 over part 2). Record 10's
 * way out is up at its right end, x 1240 (frame 11 148), into record 11 at x 48 (frame 11 216):
 * record 11 right over record 10, that spot over that one (the user: part 4 over too).
 */
const tile = (v: number) => Math.round(v / 8) * 8;
const SHOP_X = tile(161 - 1247);
const SHOP_Y = tile(82 - 216);

/** One record on a map: x, y its place (default: x 0, right under the one before); darkened by the
 * page while the run is in the records `shadeDuring`; `cols` [from, to) only those columns of it — a
 * record the game shows a screen at a time, as rooms of their own. */
type Item = number | { rec: number; x?: number; y?: number; shadeDuring?: number[]; cols?: [number, number] };

/**
 * Record 11 is four rooms side by side in the cartridge, shown one at a time (the camera stands at
 * 0, 256, 512, then 768-1281: frames 11 165, 11 578, 11 784, 12 099): the hero comes in at the top of
 * each and leaves at its bottom (x 164 → 140, 20 → 20, 164 → 188 in the room), the last room going on
 * to the street. Three floors of a building down, then the street: drawn one under another, darkened
 * by the page until the run comes to them (the user: the building's far side, not reached yet).
 */
const TOP_ROOMS: [number, number][] = [[0, 32], [32, 64], [64, 96], [96, 192]];
const TOP_X = SHOP_X + tile(1240 - 48);

/**
 * The police station (record 13, 4640 px) is four places side by side in the cartridge (the user,
 * 2026-12-05): the long corridor of two floors (0-3071), then a hall of three screens shown one at a
 * time (3072, 3328, 3584: the portraits, the lift, the burning door), then three rooms (3840, 4096,
 * 4352: the cabinets, the desk, the fire). A doorway of the corridor leads into one of the hall's
 * screens (the TAS: in at x 2724, frame 15 238, at the lift's right end; out at the same doorway).
 */
// The corridor is one corridor drawn twice (columns k and k + 192 the same for 131 of 192), a
// building like a П (the user, 2026-12-05): each hall screen is a passage between the same door of
// the two copies — its left end at the door of the left copy, its right end at that door of the
// right copy, 1536 px on (the user's own run: 1456 ↔ 2992 the portraits, 1184 ↔ 2720 the lift, 672 ↔
// 2208 the burning door; frames 8 736-24 440 of 2026-12-05T19-40-46-968Z.jsonl). Drawn as the 3D
// scene stands them (the user, 2026-12-06): the right copy — the one the level starts in, the scene's
// front wall — at the bottom, the left copy (the back wall) on top, its doors over the start's; each
// passage between them, centred over its door; the three rooms over all.
const DOORS = [1456, 1184, 672];
const POLICE: Item[] = [
  { rec: 13, cols: [0, 192], x: 0, y: 0 },
  ...DOORS.map((d, k) => ({ rec: 13, cols: [384 + 32 * k, 416 + 32 * k] as [number, number], x: tile(d - 128), y: 208 })),
  { rec: 13, cols: [192, 384], x: 0, y: 416 },
  ...[0, 1, 2].map((k) => ({ rec: 13, cols: [480 + 32 * k, k === 2 ? 580 : 512 + 32 * k] as [number, number], x: 768 + 256 * k, y: -208 })),
];

const CHAPTERS: [string, Item[][]][] = [
  ['The Skynet base', [[4, ...[3, 2, 1, 0].map((rec) => ({ rec, x: SEWER_UNDER_RUINS }))], [5], [6], [7]]],
  ['Los Angeles, 1984', [[{ rec: 8, shadeDuring: [9, 10, 11] }, { rec: 9, x: SHOP_X, y: SHOP_Y, shadeDuring: [11] }, { rec: 10, x: SHOP_X, y: SHOP_Y - 208, shadeDuring: [11] }, ...TOP_ROOMS.map((cols, k) => ({ rec: 11, cols, x: TOP_X, shadeDuring: [8, 9, 10], ...(k ? {} : { y: SHOP_Y - 416 }) }))]]],
  ['Hot pursuit', [[12]]],
  ['The police station', [POLICE]],
  ['Get out of here', [[14]]],
  // The hero leaves the factory's first part at its left end (x 16, frame 21 856) and comes into the
  // second at its right end (x 1248, frame 21 876): the second part goes on to the left of the first.
  // No columns join them (overlaps of 0-12 columns at most 23 % the same): side by side, tops even;
  // the seams move them.
  ['The factory', [[{ rec: 16, x: 0, y: 0 }, { rec: 15, x: 1280, y: 0 }]]],
];

/**
 * The seams set by eye on the page (the workshop's seams mode, src/play/player.js → the kit's
 * POST /seams → seams.json): a record's piece moved by { dx, dy } from the place given here; a record
 * stacked under it (no y of its own) moves along.
 */
const SEAMS: Record<string, { dx: number; dy: number }> = existsSync('seams.json') ? JSON.parse(readFileSync('seams.json', 'utf8')) : {};
export const pieceId = (rec: number, cols?: [number, number] | null) => `record-${rec.toString(16).padStart(2, '0')}${cols ? `-${cols[0] * 8}` : ''}`;

export const decoded: MapData[] = Array.from({ length: COUNT }, (_, i) => decodeMap(record(i)));

/** Columns [from, to) of a decoded map. */
function sliceMap(m: MapData, cols: [number, number] | null): MapData {
  if (!cols) return m;
  const w = cols[1] - cols[0];
  const tiles = new Uint8Array(w * m.h);
  const group = new Uint8Array(w * m.h);
  for (let y = 0; y < m.h; y++) {
    tiles.set(m.tiles.subarray(y * m.w + cols[0], y * m.w + cols[1]), y * w);
    group.set(m.group.subarray(y * m.w + cols[0], y * m.w + cols[1]), y * w);
  }
  return { w, h: m.h, tiles, group };
}

export const LEVELS: PageLevel[] = [];
for (const [chapter, groups] of CHAPTERS)
  groups.forEach((group, k) => {
    const items = group.map((g) => (typeof g === 'number' ? { rec: g } : g));
    const recs = items.map((g) => g.rec);
    const cols = items.map((g) => g.cols ?? null);
    const maps = items.map((g) => sliceMap(decoded[g.rec], g.cols ?? null));
    const ids = items.map((g) => pieceId(g.rec, g.cols));
    let lefts: number[] = [];
    let tops: number[] = [];
    let below = 0;
    items.forEach((g, i) => {
      const seam = (items.length > 1 && SEAMS[ids[i]]) || { dx: 0, dy: 0 };
      lefts.push((g.x ?? 0) + seam.dx);
      tops.push((g.y ?? below) + seam.dy);
      below = tops[i] + maps[i].h * 8;
    });
    const x0 = Math.min(...lefts);
    const y0 = Math.min(...tops);
    lefts = lefts.map((x) => x - x0);
    tops = tops.map((y) => y - y0);
    const w = Math.max(...maps.map((m, i) => lefts[i] + m.w * 8));
    const h = Math.max(...maps.map((m, i) => tops[i] + m.h * 8));
    const n = LEVELS.length + 1;
    const label = groups.length > 1 ? `${chapter} — part ${k + 1}` : chapter;
    const id = `level-${String(n).padStart(2, '0')}`;
    const shade = items.flatMap((g, i) => (g.shadeDuring ? [{ piece: i, during: g.shadeDuring }] : []));
    // A map of several records: a piece per record (the page darkens and moves them one by one).
    const pieces =
      items.length > 1
        ? items.map((_, i) => ({ id: ids[i], label, src: `${ids[i]}.png`, x: lefts[i], y: tops[i], w: maps[i].w * 8, h: maps[i].h * 8, user: SEAMS[ids[i]] }))
        : [{ id, label, src: `${id}.png`, x: 0, y: 0, w, h }];
    LEVELS.push({ n, label, chapter, records: recs, cols, tops, lefts, shade, w, h, pieces });
  });

/**
 * The page level of a record, and where on it the record's x 0 lies (left) and its top: for a record
 * in rooms, the room the camera's left edge `camX` (record pixels) is in.
 */
export function placeOf(rec: number, camX = 0): { level: PageLevel; top: number; left: number } | null {
  for (const level of LEVELS) {
    const at = level.records.flatMap((r, i) => (r === rec ? [i] : []));
    if (!at.length) continue;
    // The piece whose columns hold the camera's left edge; else the last one starting before it.
    const holds = (i: number) => {
      const c = level.cols[i];
      return !c || (camX >= c[0] * 8 && camX < c[1] * 8);
    };
    const before = at.filter((i) => (level.cols[i]?.[0] ?? 0) * 8 <= camX).sort((p, q) => (level.cols[q]?.[0] ?? 0) - (level.cols[p]?.[0] ?? 0));
    const i = at.find(holds) ?? before[0] ?? at[0];
    const c = level.cols[i];
    return { level, top: level.tops[i], left: level.lefts[i] - (c ? c[0] * 8 : 0) };
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  for (const level of LEVELS) {
    const px = new Uint32Array(level.w * level.h);
    level.records.forEach((r, i) => {
      const p = draw(record(r), sliceMap(decoded[r], level.cols[i]));
      if (level.pieces.length > 1) writeFileSync(`out/levels/${level.pieces[i].src}`, encodePng(p.px, p.w, p.h, 1));
      for (let y = 0; y < p.h; y++) px.set(p.px.subarray(y * p.w, (y + 1) * p.w), (level.tops[i] + y) * level.w + level.lefts[i]);
    });
    // The whole level as one picture too (its pieces' own when it has several).
    writeFileSync(`out/levels/level-${String(level.n).padStart(2, '0')}.png`, encodePng(px, level.w, level.h, 1));
    console.log(`${level.n} ${level.label}: records ${level.records.join(',')}, ${level.w}×${level.h}`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
}
