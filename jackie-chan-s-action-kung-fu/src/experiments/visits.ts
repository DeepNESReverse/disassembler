/**
 * The pieces the run goes through, in order (STATUS §6), for gluing a stage's maps together: per
 * stay in a piece, its first and last frame, Jackie's place in the piece's pixels and the camera's
 * top-left on entering and on leaving. The piece is the area `$C5` whose header the loader's
 * pointer `$75/$76` still holds (not the stage card's), and in an area with sections the section
 * `$0732` (STATUS §4). Jackie's place: horizontal, the camera `$7A:$5F` + his screen x `$0610`, y
 * `$0620`; vertical, x `$0610`, the camera `$7B:$63` + `$0620`. Stays under 10 frames are dropped.
 *   node --experimental-strip-types --no-warnings src/experiments/visits.ts   → out/levels/visits.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { arenaTop, ARENAS, decodeMap, entryOfArea, header, pieces, sections, SECTION_AREAS, verticalTop } from '../level.ts';
import { Run } from '../run.ts';

export interface Visit {
  id: string;
  c5: number;
  from: number;
  to: number;
  enter: [number, number];
  exit: [number, number];
  /** The camera's top-left in the piece on entering and on leaving. */
  camIn: [number, number];
  camOut: [number, number];
  /** The camera's furthest right (x + 256) and bottom (y + 192) in the piece. */
  reach: [number, number];
  /** Where Jackie first and last stood (his y the same 4 frames running, a floor's top 16 px under it), null if never. */
  firstStand: [number, number] | null;
  lastStand: [number, number] | null;
}

const run = new Run();
const m = run.m;
const r = m.ram;
const h2 = (n: number) => n.toString(16).padStart(2, '0');
function pieceId(): { id: string; c5: number; vertical: boolean } | null {
  const c5 = r[0xc5];
  if (r[0x71] !== 2 || r[0x72] !== 3) return null;
  const e = entryOfArea(c5);
  const h = header(e);
  if ((r[0x75] | (r[0x76] << 8)) !== h.at || h.at < 0x8000) return null;
  const k = SECTION_AREAS.has(c5) ? r[0x732] : 0;
  // The piece's own orientation (its header's), not `$AB`'s, which turns later than the layout.
  const list = sections(h, c5);
  const vertical = k ? list[Math.min(k, list.length) - 1].vertical : h.vertical;
  return { id: `${h2(e)}${k ? `-${k}` : ''}`, c5, vertical };
}
const visits: Visit[] = [];
let cur: Visit | null = null;
const ys: number[] = [];
const all = pieces();
const grids = new Map<string, { m: ReturnType<typeof decodeMap>; solid: number } | null>();
/** A solid tile (≥ the header's `$B3`, `$F943`) 16 px under Jackie's `$0620`: his feet are on it. */
function onFloor(id: string, x: number, y: number): boolean {
  if (!grids.has(id)) {
    const p = all.find((q) => q.id === id);
    grids.set(id, p ? { m: decodeMap(p.h, p.h.lastPage + 1, p.h.vertical), solid: p.h.solid } : null);
  }
  const g = grids.get(id);
  if (!g) return false;
  const tx = x >> 3, ty = (y + 16) >> 3;
  return tx >= 0 && ty >= 0 && tx < g.m.w && ty < g.m.h && g.m.tiles[ty * g.m.w + tx] >= g.solid && g.m.tiles[(ty - 1) * g.m.w + tx] < g.solid;
}
for (let f = 41; f < run.pads.length; f++) {
  run.to(f);
  const p = pieceId();
  if (!p) continue;
  const x = p.vertical ? r[0x610] : ((r[0x7a] << 24) >> 16) + r[0x5f] + r[0x610];
  // A vertical piece's world: 240-px pages, the field's top line at verticalTop (level.ts FOLD_FROM).
  // An arena (level.ts ARENAS): its one place whatever the camera says.
  const arena = ARENAS.has(p.id) ? all.find((q) => q.id === p.id) : undefined;
  const top = arena ? arenaTop(p.id, arena.h) : verticalTop(r);
  const y = p.vertical ? top + r[0x620] : r[0x620];
  const cam: [number, number] = p.vertical ? [0, top] : [((r[0x7a] << 24) >> 16) + r[0x5f], 0];
  if (!cur || cur.id !== p.id) {
    if (cur && cur.to - cur.from >= 10) visits.push(cur);
    cur = { id: p.id, c5: p.c5, from: f, to: f, enter: [x, y], exit: [x, y], camIn: cam, camOut: cam, reach: [0, 0], firstStand: null, lastStand: null };
    ys.length = 0;
  }
  // The first frames after a section switch can still hold the old camera (1f-1's first frame has
  // area $16's x 4608): the place on entering is taken 3 frames in.
  if (f - cur.from === 3) (cur.enter = [x, y]), (cur.camIn = cam);
  cur.to = f;
  cur.exit = [x, y];
  cur.camOut = cam;
  cur.reach = [Math.max(cur.reach[0], cam[0] + 256), Math.max(cur.reach[1], cam[1] + 192)];
  ys.push(y);
  if (ys.length >= 4 && ys.slice(-4).every((v) => v === y) && onFloor(p.id, x, y)) {
    cur.firstStand ??= [x, y];
    cur.lastStand = [x, y];
  }
}
if (cur && cur.to - cur.from >= 10) visits.push(cur);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/visits.json', JSON.stringify(visits, null, 1) + '\n');
for (const v of visits)
  console.log(`${v.id} ($${h2(v.c5)}): ${v.from}-${v.to}, in at ${v.enter.join(',')} (camera ${v.camIn.join(',')}), out at ${v.exit.join(',')} (camera ${v.camOut.join(',')}), reach ${v.reach.join(',')}, stood ${v.firstStand?.join(',')} … ${v.lastStand?.join(',')}`);
