/**
 * The page's 32 maps, one a level in the game's order, each laid from the areas the level goes
 * through, every area whole (STATUS §10):
 *   - the level's own area (`$9CBC[$9CB4[world] + $0760]`);
 *   - its intro (area `$29`, the walk into the pipe before x-2), to the left of it;
 *   - every area its pointers lead to for this world (enemies.ts), and the areas those lead to: the
 *     ground area an underground or water level leads up to (the exit: `$25`, 1-1 itself, after 1-2,
 *     2-2, 4-2 and 7-2) to the right; a cloud area (coin heaven, the header's cloud bit) or the vine's
 *     warp zone (`$2F`) above; the rest (the bonus rooms `$42`, the water parts) below, each with the
 *     page it is entered at under the pointer that leads there. A pointer back to an area already
 *     laid (8-4's pipes, a room's way back) adds nothing.
 * An area reaches one screen past its end mark (`$FD`), or as far as the run’s camera went.
 * `--quiet` (the server, on a Save): no log, and the pictures already drawn are kept.
 *
 * The seams are the user's, set by eye on the workshop's page (src/play/player.js "seams" → POST
 * /joins): data/joins-user.json, per piece id (`<level>-<area hex>`) a shift { dx, dy } added to the
 * place laid here. The map then grows or shrinks to its pieces.
 *
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps/*.png + maps.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { AREAS, area, chr, worldAreas, type Area } from './level.ts';
import { enemies, type Pointer } from './enemies.ts';
import { drawArea } from './render.ts';
import type { Visit } from './area-visits.ts';
import type { Ending } from './ending.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';

/** The rooms after Bowser as the game writes them (ending.ts → ending.json, STATUS §15). */
const ENDINGS: Ending[] = existsSync('out/levels/ending.json') ? JSON.parse(readFileSync('out/levels/ending.json', 'utf8')) : [];

/** Lay a room's written tiles (background CHR $1000) and the saved one's sprites (CHR $0000) over a
 * castle's picture, with the palette of the frame they were taken on. */
function drawEnding(e: Ending, pixels: Uint32Array, width: number) {
  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < width && y >= 0 && y < 240) pixels[y * width + x] = NES_RGB[v & 0x3f];
  };
  for (const [tx, ty, tile, pal] of e.tiles) {
    for (let r = 0; r < 8; r++) {
      const lo = chr[0x1000 + tile * 16 + r];
      const hi = chr[0x1000 + tile * 16 + r + 8];
      for (let c = 0; c < 8; c++) {
        const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
        put(tx * 8 + c, ty * 8 + r, v ? e.palette[pal * 4 + v] : e.palette[0]);
      }
    }
  }
  for (const [x, y, tile, attr] of e.sprites) {
    for (let r = 0; r < 8; r++) {
      const row = attr & 0x80 ? 7 - r : r;
      const lo = chr[tile * 16 + row];
      const hi = chr[tile * 16 + row + 8];
      for (let c = 0; c < 8; c++) {
        const bit = attr & 0x40 ? c : 7 - c;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (v) put(x + c, y + r, e.palette[0x10 + (attr & 3) * 4 + v]);
      }
    }
  }
}

export const INTRO = 0x29;
export const ROOMS = 0x42;
const GAP = 32;

export interface Piece {
  /** `<level>-<area hex>` (a bonus room `<level>-42`, or `<level>-42p<page>` for a level's second
   * room): the seams' key. */
  id: string;
  label: string;
  area: number;
  w: number;
  h: number;
  /** Where in its area the piece starts (px): 0, or a bonus room's page (§10). */
  from: number;
  /** Its top-left on the level's map. */
  x: number;
  y: number;
  role: 'level' | 'intro' | 'exit' | 'below' | 'above';
  /** Its picture, out/levels/maps/<src>.png. */
  src: string;
  /** The user's shift of it (data/joins-user.json). */
  user?: { dx: number; dy: number };
  /** All the seams moved it by: its own and the level's it is glued to. */
  moved?: { dx: number; dy: number };
  /** The level (1-32) it belongs to: a world's map holds its four levels. */
  level?: number;
  /** The piece it moves along with (the level's own, for its intro and exit). */
  gluedTo?: string;
}
export interface LevelMap {
  n: number;
  world: number;
  level: number;
  label: string;
  w: number;
  h: number;
  pieces: Piece[];
}

/** The seams set by eye on the workshop's page: per piece id the shift added to its place. */
export const USER_JOINS: Record<string, { dx: number; dy: number }> = existsSync('data/joins-user.json')
  ? JSON.parse(readFileSync('data/joins-user.json', 'utf8'))
  : {};

/** The level's areas in play order: [intro?, its own]. */
export function levelAreas(world: number, level: number): { intro: number | null; main: number } {
  const list = worldAreas(world);
  let l = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === INTRO) {
      if (l === level) return { intro: INTRO, main: list[i + 1] & 0x7f };
      continue;
    }
    if (l === level) return { intro: null, main: list[i] & 0x7f };
    l++;
  }
  throw new Error(`no level ${world + 1}-${level + 1}`);
}

const visits: Visit[] = JSON.parse(readFileSync(new URL('../out/levels/visits.json', import.meta.url), 'utf8'));
const built = new Map<string, Area>();
export function build(byte: number, world: number) {
  const k = `${byte}:${world}`;
  if (!built.has(k)) built.set(k, area(byte, { world }));
  return built.get(k)!;
}

/** How wide the area is drawn (px): a screen past the end mark, or as far as the run's camera went. */
function reach(byte: number, world: number) {
  const a = build(byte, world);
  const cam = Math.max(-Infinity, ...visits.filter((v) => v.area === byte && v.world === world).map((v) => v.camMax));
  return Math.min(a.columns.length * 16, Math.max(a.endColumn * 16 + 256, cam + 256));
}

const isCloud = (byte: number, world: number) => build(byte, world).header.cloud === 3;

/** The column of the pipe a level is left by, up to its exit area: the shaft (`$14` in the top row)
 * nearest the exit's pointer at column `near` (1-2's pointer stands 6 columns past it), or else a
 * water level's mouth (`$6B`); -1 if none. */
function pipeOut(byte: number, world: number, near: number): number {
  const cols = build(byte, world).columns;
  let best = -1;
  cols.forEach((c, i) => {
    if (c[0] === 0x14 && (best < 0 || Math.abs(i - near) < Math.abs(best - near))) best = i;
  });
  return best >= 0 ? best : cols.findLastIndex((c) => c.includes(0x6b));
}
const hex = (b: number) => b.toString(16).padStart(2, '0');

/** The pages of `$42` a pipe leads to, over every world's pointers: one bonus room each. */
const ROOM_PAGES = [
  ...new Set(
    AREAS.flatMap((a) =>
      enemies(a).flatMap((e) => (e.kind === 'pointer' && e.to === ROOMS ? [e.toPage] : [])),
    ),
  ),
].sort((a, b) => a - b);

/**
 * A bonus room's span of `$42`: what the game builds of it (user, 2026-11-27: "which room really
 * lies in each level, a piece or all 5?"). Entered at its page, the parser builds from the page on
 * until the area's scroll-lock object (`$970D` flips `$0723`; `$42` has one a room, at its page's
 * column 20), then 4 columns more, and stops: the camera stands (`src/experiments/room-reach.ts
 * 610 950`: in 1-1's room columns 0-23 are built, the lock on frame 631). So a level holds 24 columns
 * (384 px) of `$42`, 16 of them on screen, and none of the other rooms.
 */
export function roomSpan(page: number): { from: number; w: number } {
  const lock = build(ROOMS, 0).locks.find((c) => c >= page * 16);
  return { from: page * 256, w: lock === undefined ? 256 : (lock + 4 - page * 16) * 16 };
}

export function levelMap(world: number, level: number): LevelMap {
  const n = world * 4 + level + 1;
  const { intro, main } = levelAreas(world, level);
  const pieces: Piece[] = [];
  const piece = (a: number, role: Piece['role'], x: number, y: number): Piece => ({
    id: `${n}-${hex(a)}`,
    label: `$${hex(a)} ${role === 'level' ? 'the level' : role}`,
    area: a,
    from: 0,
    w: reach(a, world),
    h: 240,
    x,
    y,
    role,
    src: `${world + 1}-${hex(a)}`,
  });
  /** A bonus room: its own span of `$42` (roomSpan), not the shared area whole. */
  const room = (page: number, x: number, y: number): Piece => {
    const first = !pieces.some((q) => q.area === ROOMS);
    const span = roomSpan(page);
    return {
      ...piece(ROOMS, 'below', x + span.from - page * 256, y),
      id: first ? `${n}-42` : `${n}-42p${page}`,
      label: `$42 room, page ${page}`,
      from: span.from,
      w: span.w,
      src: `42-p${page}`,
    };
  };
  const mainP = piece(main, 'level', 0, 0);
  pieces.push(mainP);
  if (intro !== null) pieces.push(piece(intro, 'intro', -reach(intro, world) - GAP, 0));
  const laid = new Set(pieces.map((p) => `${p.area}`));
  const queue: { from: number; p: Pointer }[] = enemies(main)
    .filter((e): e is Pointer => e.kind === 'pointer' && e.world === world)
    .map((p) => ({ from: main, p }));
  let below = -Infinity;
  let above = -Infinity;
  let right = mainP.w + GAP;
  /** The top of an exit laid over the level: the pieces above go above it. */
  let exitTop = 0;
  while (queue.length) {
    const { from, p } = queue.shift()!;
    const to = p.to;
    // One piece an area; the bonus rooms one a page (a level may have two: 6-2).
    const key = to === ROOMS ? `${to}:${p.toPage}` : `${to}`;
    if (laid.has(key)) continue;
    laid.add(key);
    const mainType = (main >> 5) & 3;
    const toType = (to >> 5) & 3;
    // Where the page it is entered at lies under (or over) the pointer that leads there.
    const under = p.x - p.toPage * 256;
    let q: Piece;
    if (toType === 1 && (isCloud(to, world) || to === 0x2f)) {
      q = piece(to, 'above', Math.max(under, above), -240 - GAP);
      above = q.x + q.w + GAP;
    } else if (toType === 1 && mainType !== 1 && from === main) {
      // Over the level: the pipe the player comes out of (the first pipe top `$12` from the page it
      // is entered at) set on the shaft he went up (the first `$14` reaching the ceiling from the
      // pointer's page on; a water level's pipe out is a mouth `$6B` in a wall, without a shaft),
      // its ground on the level's ceiling: 1-2 shaft x 2688, the pipe out x 2864 (STATUS §10).
      const shaft = pipeOut(main, world, p.x >> 4);
      const pipe = build(to, world).columns.findIndex((c, i) => i >= p.toPage * 16 && c.includes(0x12));
      if (shaft >= 0 && pipe >= 0) {
        q = piece(to, 'exit', (shaft - pipe) * 16, 32 - 240);
        exitTop = Math.min(exitTop, q.y);
      } else {
        q = piece(to, 'exit', right, 0);
        right = q.x + q.w + GAP;
      }
    } else if (to === ROOMS) {
      // Under the pipe that leads there: the first pipe one can go down (its top `$10`, a plain
      // pipe's is `$12`) from a screen before the pointer on — the enemy data are read a screen
      // ahead, so the pointer may stand past its pipe (2-1: pipe column 103, pointer 111; 4-2: 84
      // and 95, a warp pipe at 214 after) — the room's page set so that Mario drops into it
      // straight down: he goes down 1-1's pipe at column 57 with x = its left + 4 (916) and falls
      // into the room at x = its page + 24 (frames 612/650, STATUS §10).
      const src = pieces.find((q) => q.area === from)!;
      const pipe = build(from, world).columns.findIndex((c, i) => i >= (p.x >> 4) - 16 && c.includes(0x10));
      const at = pipe >= 0 ? src.x + pipe * 16 + 4 - 24 : p.x;
      q = room(p.toPage, Math.max(at, below), 240 + GAP);
      below = q.x + q.w + GAP;
    } else {
      q = piece(to, 'below', Math.max(under, below), 240 + GAP);
      below = q.x + q.w + GAP;
    }
    pieces.push(q);
    // On from there: in the shared bonus rooms only the way back of this level's room (its pointer
    // stands on the page after the room's), elsewhere every pointer from the page entered at on.
    const last = to === ROOMS ? p.toPage + 1 : Infinity;
    for (const e of enemies(to)) {
      if (e.kind === 'pointer' && e.world === world && e.page >= p.toPage && e.page <= last) queue.push({ from: to, p: e });
    }
  }
  for (const p of pieces) if (p.role === 'above' && exitTop < 0) p.y = exitTop - 240 - GAP;
  // Every other piece is glued to the level: a seam that moves the level moves them along (user,
  // 2026-11-27: the level moved down left 1-2's intro under the exit, and its room off its pipe),
  // and their own seams add.
  for (const p of pieces) if (p !== mainP) p.gluedTo = mainP.id;
  const mainShift = USER_JOINS[mainP.id] ?? { dx: 0, dy: 0 };
  for (const p of pieces) {
    const u = USER_JOINS[p.id];
    if (u) p.user = { ...u };
    const g = p.gluedTo ? mainShift : { dx: 0, dy: 0 };
    p.moved = { dx: (u?.dx ?? 0) + g.dx, dy: (u?.dy ?? 0) + g.dy };
    p.x += p.moved.dx;
    p.y += p.moved.dy;
  }
  // The top-left piece at 0, 0.
  const minX = Math.min(...pieces.map((p) => p.x));
  const minY = Math.min(...pieces.map((p) => p.y));
  for (const p of pieces) {
    p.x -= minX;
    p.y -= minY;
  }
  for (const p of pieces) p.level = n;
  return {
    n,
    world,
    level,
    label: `World ${world + 1}-${level + 1}`,
    w: Math.max(...pieces.map((p) => p.x + p.w)),
    h: Math.max(...pieces.map((p) => p.y + p.h)),
    pieces,
  };
}

/** The small castle's door `$4B`: the last column holding it, or the first within a level's first
 * screen (`first`); -1 if none. */
function door(byte: number, world: number, first: boolean): number {
  const cols = build(byte, world).columns;
  if (!first) return cols.findLastIndex((c) => c.includes(0x4b));
  const i = cols.findIndex((c) => c.includes(0x4b));
  return i >= 0 && i < 16 ? i : -1;
}

/**
 * A world: its four levels on one map (user, 2026-11-27: "склеим уровни внутри одного world"). Each
 * level is laid as levelMap() lays it (its seams included), and set after the one before it by the
 * castle the one ends at and the next starts at — the small castle (door `$4B`) Mario walks into at
 * a level's end is the one he walks out of at the next's start (1-1's at column 204 of `$25`, 1-2's
 * intro's at column 2), so the two doors are laid on one another, the grounds even. A level that
 * starts with no castle (x-4, inside one) is laid right after the one before, its ground even.
 * The level a level ends in is the area its run was in last (out/levels/visits.json).
 */
export function worldMap(world: number): LevelMap {
  const pieces: Piece[] = [];
  let prev: { piece: Piece; door: number } | null = null;
  for (let level = 0; level < 4; level++) {
    const map = levelMap(world, level);
    const first = map.pieces.find((p) => p.role === 'intro') ?? map.pieces.find((p) => p.role === 'level')!;
    let ox = 0;
    let oy = 0;
    if (prev) {
      // The level is set by where its first piece lies without the seams (user, 2026-11-27: a seam
      // of 1-4's own piece was undone here, the level set by the piece moved), the seams added after;
      // the level before it as it lies, its seams included, so a level carries the ones after it.
      const d = door(first.area, world, true);
      const fx = first.x - (first.moved?.dx ?? 0);
      const fy = first.y - (first.moved?.dy ?? 0);
      if (prev.door >= 0 && d >= 0) ox = prev.piece.x + prev.door * 16 - (fx + d * 16);
      else ox = prev.piece.x + prev.piece.w + GAP - fx;
      oy = prev.piece.y - fy;
    }
    for (const p of map.pieces) {
      p.x += ox;
      p.y += oy;
      pieces.push(p);
    }
    const lastArea = visits.filter((v) => v.world === world && v.level === level).at(-1)?.area ?? map.pieces[0].area;
    const end = map.pieces.find((p) => p.area === lastArea && p.role !== 'below' && p.role !== 'above') ?? map.pieces[0];
    prev = { piece: end, door: door(end.area, world, false) };
  }
  const minX = Math.min(...pieces.map((p) => p.x));
  const minY = Math.min(...pieces.map((p) => p.y));
  for (const p of pieces) {
    p.x -= minX;
    p.y -= minY;
  }
  // The order they are drawn in (and the seams editor picks the topmost): the big areas first, the
  // smaller over them — a room or an intro is never hidden under a long level (user, 2026-11-27).
  pieces.sort((a, b) => b.w * b.h - a.w * a.h);
  return {
    n: world + 1,
    world,
    level: -1,
    label: `World ${world + 1}`,
    w: Math.max(...pieces.map((p) => p.x + p.w)),
    h: Math.max(...pieces.map((p) => p.y + p.h)),
    pieces,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels/maps', { recursive: true });
  const maps: LevelMap[] = [];
  const drawn = new Set<string>();
  for (let w = 0; w < 8; w++) {
    const map = worldMap(w);
    maps.push(map);
    for (const p of map.pieces) {
      if (drawn.has(p.src) || (process.argv.includes('--quiet') && existsSync(`out/levels/maps/${p.src}.png`))) continue;
      drawn.add(p.src);
      const whole = drawArea(build(p.area, w));
      const pixels = new Uint32Array(p.w * 240);
      for (let y = 0; y < 240; y++) for (let x = 0; x < p.w; x++) pixels[y * p.w + x] = whole.pixels[y * whole.width + p.from + x];
      // The room after Bowser: the words and the one saved, as the game writes them (ending.ts).
      const end = ENDINGS.find((e) => e.world === w && e.area === p.area);
      if (end && p.role === 'level') drawEnding(end, pixels, p.w);
      writeFileSync(`out/levels/maps/${p.src}.png`, encodePng(pixels, p.w, 240, 1));
    }
    if (!process.argv.includes('--quiet')) {
      console.log(`${map.label}: ${map.w}×${map.h}  ${map.pieces.map((p) => `${p.id} ${p.role} ${p.w}px at ${p.x},${p.y}`).join(' | ')}`);
    }
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: maps }, null, 1));
}
