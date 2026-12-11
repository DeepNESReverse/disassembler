/**
 * The stages joined as a player walks them (STATUS §13): each part of a stage (an area header, §4)
 * cut from its grid as the screens its camera can reach, and the parts laid one after another in the
 * order the run plays them — each next part's first screen beside the screen the last one was left
 * from, on the side Chip went out, and moved up or down by pixels so that where he comes in lies
 * level with where he went out. The page shows the cartridge's grids or this, by a switch
 * → out/levels/compose.json and out/levels/<n>-joined.png (n the stage).
 *   node --experimental-strip-types --no-warnings src/compose.ts
 *
 * - **A part's screens**, from the camera's own tests (bank 2, `$B506-$B5D6`, the cell's byte of the
 *   second 8 × 8 table `$7D/$7E` read by `$C8AC`): from a cell whose byte has bit 7 the camera goes
 *   on right into the next cell (`$B540`), into a cell whose byte has bit 6 it comes left from the
 *   cell to its right (`$B572`), and from a cell whose byte has bit 4 it goes up into the cell above
 *   (`$B5BA`); never down. So a part is its start cell (header bytes 2, 3) and the cells those
 *   bits reach, through cells holding a screen. A boss's part (header flags bit 7) is its start
 *   cell and the cells the run's camera showed in the fight (out/levels/looks.json): its camera is
 *   the fight's, not these tests (the crane's room is two screens); the two bosses drawn in the
 *   background (§5, the mansion's and the robot) are their start cell.
 * - **The order**: a stage's parts as the run plays them (out/levels/exits.json,
 *   src/experiments/part-joins.ts: the stage `$72` and the header `$D903` loads); the stage list
 *   (`$DA46 + $DAAC[stage]`, §4) names more — the part after one is the next entry (`$D5E1`), but an
 *   object can skip one (`$EC84`), and some entries the run never reaches. Those are laid below the
 *   run's, a screen apart, in the list's order.
 * - **Where he goes out and comes in**: out — his last place in the part before his slot is let go
 *   (exits.json; left of the cell he leaves when it is in the cell's left quarter, else right of it);
 *   in — the header's bytes 4 and 5 (his first `$0314`, `$02FC`, the run's first place in every part
 *   it plays). A part the run never plays is laid right of the last one's last cell, its way in at
 *   the same height as the last one's.
 * - A part that would lie over another goes down a screen at a time.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { area, banked, fixed, type Area } from './level.ts';
import { readOwners } from './looks.ts';
import { spawns } from './objects.ts';

/** The camera's scroll bits of a grid cell (the table at header bytes 9-10). */
export const camBits = (a: Area, cell: number) => banked(3, a.gridB + cell);
export const isBoss = (a: Area) => (a.flags & 0x80) !== 0;
/** The mansion's boss and the robot: drawn in the background by `$C3C4` (STATUS §5). */
export const DRAWN_BOSSES = [0xbb5e, 0xbcee];

/** The cells a part's camera can reach from its start (above). */
export function cellsOf(a: Area): number[] {
  const start = a.startRow * 8 + a.startCol;
  if (isBoss(a)) {
    // The two bosses drawn in the background (STATUS §5): their scroll is the boss's, their room
    // the start cell. The others: the cells the run's camera showed in the fight (looks.json: the
    // crane's room is two screens).
    if (DRAWN_BOSSES.includes(a.header)) return [start];
    const owned = Object.entries(readOwners()[a.grid.toString(16)] ?? {}).filter(([, h]) => h === a.header).map(([c]) => Number(c));
    return [...new Set([start, ...owned])].sort((p, q) => p - q);
  }
  const has = (c: number) => c >= 0 && c < 64 && a.cells[c] >= 0;
  const seen = new Set([start]);
  const todo = [start];
  while (todo.length) {
    const c = todo.pop()!;
    const b = camBits(a, c);
    const next: number[] = [];
    if (b & 0x80 && (c & 7) < 7) next.push(c + 1);
    if ((c & 7) > 0 && camBits(a, c - 1) & 0x40) next.push(c - 1);
    if (b & 0x10 && c >= 8) next.push(c - 8);
    for (const n of next)
      if (has(n) && !seen.has(n)) {
        seen.add(n);
        todo.push(n);
      }
  }
  return [...seen].sort((p, q) => p - q);
}

/** A stage's list (`$D8B2`): its entries, the areas' headers (≥ `$8000`) and story scenes (below). */
export function stageList(stage: number): number[] {
  const from = fixed(0xdaac + stage);
  const to = stage < 8 ? fixed(0xdaad + stage) : from + 16;
  const out: number[] = [];
  for (let o = from; o < to; o += 2) out.push(fixed(0xda46 + o) | (fixed(0xda47 + o) << 8));
  return out;
}

export interface Room {
  header: number;
  cells: number[];
  /** Its move from its place on its grid, in px: grid (x, y) → joined (x + dx, y + dy) before the cut. */
  dx: number;
  dy: number;
  /** How it was laid: 'start', 'right'/'left' of the part before (the run's way out), 'branch' (a way the list gives, from its way out), 'apart' (no way in known: below). */
  how: string;
  /** What the part is, for the page ("part 2", "the boss", "basketball (a bonus game)"…). */
  name: string;
  /** The run plays it. */
  run: boolean;
  /** No part's way out is known to lead here. */
  noWayIn?: boolean;
}
/** A way from one part to another (an edge of the stage's list): where Chip goes out, where he comes in. */
export interface Link {
  from: { x: number; y: number };
  to: { x: number; y: number };
  fromHeader: number;
  toHeader: number;
  /** What takes him: the part's end (`$21`/`$20`, or its last screen), a skipping exit (`$22`/`$23`), the portrait (`$0E`). */
  by: string;
  /** The run goes this way. */
  run: boolean;
  label: string;
}
export interface Joined {
  stage: number;
  width: number;
  height: number;
  /** Where joined (0, 0) lies before the cut: joined place = grid place + room's (dx, dy) + (ox, oy). */
  ox: number;
  oy: number;
  rooms: Room[];
  /** The ways between parts the page draws: the ones the run does not take, and the run's whose ends do not touch. */
  links: Link[];
}

type Exits = Record<string, { in: number[]; out: number[]; frames: number[] }>;
const readExits = (): Exits => JSON.parse(readFileSync(new URL('../out/levels/exits.json', import.meta.url), 'utf8'));

/** What the parts the run never plays are (STATUS §14: part-visit.ts). */
export const BRANCH_NAMES: Record<number, string> = {
  0xbd39: 'basketball',
  0xbd52: 'choose a box',
  0xbd20: 'timed climb',
  0xba00: 'rooftop',
  0xbb2c: 'portrait room',
  0xbb45: 'mansion, other way',
  0xba96: 'ship, other way',
};
/** The captions over them on the page. */
export const BRANCH_NOTES: Record<number, string> = {
  0xbd39: 'basketball, a bonus game',
  0xbd52: 'choose a box, a bonus game',
  0xbd20: 'the timed climb, a bonus game',
  0xba00: 'the rooftop in the rain',
  0xbb2c: 'the portrait room',
  0xbb45: 'the mansion, the other way',
  0xba96: 'the ship, the other way',
};

/**
 * The portrait room's object `$0E` steps `$73` five times and the list's entry 8 loads (stage 5,
 * from entry 3: part-visit.ts 4 3, frames 383-385); the other way from it is the next entry.
 */
const PORTRAIT = { stage: 5, entry: 3, to: 8, kind: 0x0e };

interface Edge { from: number; to: number; by: string; obj?: { x: number; y: number } }

/**
 * The ways out of a stage's parts, from its list (`$DA46 + $DAAC[stage]`): from every play area
 * that does not end the stage (flags `$90`, `$D5E5`), to the next area entry (`$D5E1`: `$73` + 1,
 * story scenes passed), with the part's exit object `$21`/`$20` if it has one; where the part holds a
 * skipping exit `$22`/`$23` (`$EC84`: one more), to the area entry after; the portrait room's two.
 */
export function edgesOf(stage: number): Edge[] {
  const list = stageList(stage - 1);
  const isArea = (h: number) => h >= 0x8000 && h !== 0xbd07;
  const nextArea = (i: number) => {
    while (i < list.length && !isArea(list[i])) i++;
    return i < list.length ? i : -1;
  };
  const out: Edge[] = [];
  const add = (e: Edge) => out.some((q) => q.from === e.from && q.to === e.to) || out.push(e);
  list.forEach((h, i) => {
    if (!isArea(h) || area(h).flags & 0x90) return;
    const sp = spawns(h);
    const end = sp.find((e) => e.kind === 0x21 || e.kind === 0x20) ?? sp.find((e) => e.kind === PORTRAIT.kind);
    const j = nextArea(i + 1);
    if (j >= 0) add({ from: h, to: list[j], by: end ? `exit $${end.kind.toString(16).toUpperCase().padStart(2, '0')}` : 'the part\'s end', obj: end });
    const skip = sp.find((e) => e.kind === 0x22 || e.kind === 0x23);
    const k = nextArea(i + 2);
    if (skip && k >= 0) add({ from: h, to: list[k], by: `skipping exit $${skip.kind.toString(16).toUpperCase()}`, obj: skip });
    if (stage === PORTRAIT.stage && i === PORTRAIT.entry) add({ from: h, to: list[PORTRAIT.to], by: 'the portrait $0E', obj: end });
  });
  return out;
}

export function joined(stage: number, exits = readExits()): Joined {
  const played = Object.keys(exits)
    .filter((k) => Number(k.split(':')[0]) === stage)
    .map((k) => parseInt(k.split(':')[1], 16));
  const edges = edgesOf(stage);
  const areas = [...new Set(stageList(stage - 1).filter((h) => h >= 0x8000 && h !== 0xbd07))];
  const rooms: Room[] = [];
  const rects: [number, number, number][] = [];
  const roomOf = (h: number) => rooms.find((r) => r.header === h);
  const at = (c: number, r: { dx: number; dy: number }) => [(c & 7) * 256 + r.dx, (c >> 3) * 240 + r.dy];
  /** No screen of the part over another's; with `gap`, none nearer than that either (but `next`'s, the part it is laid beside). */
  const fits = (cells: number[], r: { dx: number; dy: number }, gap = 0, next = -1) =>
    cells.every((c) => {
      const [x, y] = at(c, r);
      return rects.every(([X, Y, h]) => {
        const g = h === next ? 0 : gap;
        return X + 256 + g <= x || X >= x + 256 + g || Y + 240 + g <= y || Y >= y + 240 + g;
      });
    });
  const nameOf = (h: number) => {
    const i = played.indexOf(h);
    if (i < 0) return BRANCH_NAMES[h] ?? `$${h.toString(16)}`;
    return isBoss(area(h)) ? 'the boss' : `part ${i + 1}`;
  };
  /** How each part was laid: by which edge, and whether it had to move down (then it does not touch). */
  const placedBy = new Map<number, { from: number; down: number }>();
  const put = (header: number, r: { dx: number; dy: number }, how: string, from = -1) => {
    const cells = cellsOf(area(header));
    let down = 0;
    while (!fits(cells, r)) (r.dy += 240), down++;
    for (const c of cells) rects.push([...(at(c, r) as [number, number]), header]);
    rooms.push({ header, cells, dx: r.dx, dy: r.dy, how: down ? `${how}, ${down} screens down` : how, name: nameOf(header), run: played.includes(header) });
    placedBy.set(header, { from, down });
  };
  const isRun = (e: Edge) => played.indexOf(e.to) > 0 && played[played.indexOf(e.to) - 1] === e.from;
  /** Where Chip goes out of `e.from` by edge e, on its grid: the run's place, else the exit object's, else the run's in another stage, else the right edge of its last screen at its way in's height. */
  const wayOut = (e: Edge): [number, number] => {
    if (isRun(e)) return exits[`${stage}:${e.from.toString(16)}`].out as [number, number];
    // The portrait `$0E` hangs at its screen's top-left: Chip goes on from the room's floor, at his way in's height.
    if (e.obj && (e.obj as { kind?: number }).kind === PORTRAIT.kind) {
      const c = cellsOf(area(e.from)).at(-1)!;
      return [(c & 7) * 256 + 255, (c >> 3) * 240 + area(e.from).bytes[5]];
    }
    if (e.obj) return [e.obj.x, e.obj.y];
    const other = Object.entries(exits).find(([k]) => parseInt(k.split(':')[1], 16) === e.from);
    if (other) return other[1].out as [number, number];
    const a = area(e.from);
    const last = cellsOf(a).at(-1)!;
    return [(last & 7) * 256 + 255, (last >> 3) * 240 + a.bytes[5]];
  };
  /** Part `h` laid beside the cell of `prev` that Chip leaves at (ex, ey), on that side, his way in level with it. */
  const beside = (h: number, prev: Room, [ex, ey]: [number, number], how: string, rightOnly = false) => {
    // The cell he left: the part's cell nearest his last place.
    let from = prev.cells.reduce((b, c) => {
      const d = (cc: number) => Math.hypot((cc & 7) * 256 + 128 - ex, (cc >> 3) * 240 + 120 - ey);
      return d(c) < d(b) ? c : b;
    });
    const left = !rightOnly && ex - (from & 7) * 256 < 64;
    // Where the part's screens go on past his way out, the way he went (stage 8's second part: the
    // run leaves it at the mouth of the corridor, `$73` 1 → 3 on frame 35 496, and the corridor
    // runs a screen on), the next part comes after the last of them (the user, 2026-12-11).
    const step = left ? -1 : 1;
    while (prev.cells.includes(from + step) && (from + step) >> 3 === from >> 3) from += step;
    const a = area(h);
    const dx = prev.dx + (from & 7) * 256 + (left ? -256 : 256) - a.startCol * 256;
    let dy = prev.dy + ey - a.bytes[5] - a.startRow * 240;
    if (how === 'branch') {
      // A way the run never takes: in a band below the run's parts (a screen under the lowest), its
      // parts on from the first to the right, floors level, a gap from the rest; moved right, not
      // down, where it would come near another (the user, 2026-12-11: the mansion's crowded).
      const cells = cellsOf(a);
      if (prev.run) {
        const band = Math.max(...rects.filter(([, , q]) => roomOf(q)?.run).map(([, y]) => y + 240)) + 240;
        const top = Math.min(...cells.map((c) => (c >> 3) * 240));
        dy = Math.max(dy, band - top);
      }
      // A second way from the same part goes in a row of its own under the first.
      for (let right = 0; ; right++)
        for (let down = 0; down < 4; down++) {
          const r = { dx: dx + right * 256, dy: dy + down * 336 };
          if (fits(cells, r, 96, prev.header)) return put(h, r, how + (right ? `, ${right} screens right` : '') + (down ? `, ${down} rows down` : ''), prev.header);
        }
    }
    put(h, { dx, dy }, how === 'run' ? (left ? 'left' : 'right') : how, prev.header);
  };
  // The run's parts, each beside the screen the one before was left from.
  played.forEach((h, i) => {
    if (!i) return put(h, { dx: 0, dy: 0 }, 'start');
    const e = edges.find((q) => q.from === played[i - 1] && q.to === h) ?? { from: played[i - 1], to: h, by: 'the run' };
    beside(h, rooms[rooms.length - 1], wayOut(e), 'run');
  });
  // The list's other ways: each part the run never plays beside the way out that leads to it; a
  // part no known way leads to below everything, a screen apart.
  for (;;) {
    const e = edges.find((q) => roomOf(q.from) && !roomOf(q.to));
    if (e) {
      // Out to the left only by the ship's exit `$20` (the portrait `$0E` stands at its screen's left edge).
      beside(e.to, roomOf(e.from)!, wayOut(e), 'branch', !!e.obj && (e.obj as { kind?: number }).kind !== 0x20);
      continue;
    }
    const h = areas.find((q) => !roomOf(q));
    if (h === undefined) break;
    const a = area(h);
    const cells = cellsOf(a);
    const bottom = Math.max(...rects.map(([, y]) => y + 240));
    const left = Math.min(...rects.map(([x]) => x));
    put(h, { dx: left - Math.min(...cells.map((c) => c & 7)) * 256, dy: bottom + 240 - Math.min(...cells.map((c) => c >> 3)) * 240 }, 'apart');
    roomOf(h)!.noWayIn = true;
  }
  const xs = rects.map(([x]) => x);
  const ys = rects.map(([, y]) => y);
  const ox = -Math.min(...xs);
  const oy = -Math.min(...ys);
  // The ways the page draws: every way the run does not take (where it goes in, where it leads), and
  // the run's where its ends do not touch (a part laid beside the one before without moving down).
  const links: Link[] = edges
    .filter((e) => {
      const p = placedBy.get(e.to);
      return !isRun(e) || !(p && p.from === e.from && !p.down);
    })
    .map((e) => {
      const fr = roomOf(e.from)!;
      const tr = roomOf(e.to)!;
      const [x, y] = wayOut(e);
      const a = area(e.to);
      return {
        from: { x: x + fr.dx + ox, y: y + fr.dy + oy },
        to: { x: a.startCol * 256 + a.bytes[4] + tr.dx + ox, y: a.startRow * 240 + a.bytes[5] + tr.dy + oy },
        fromHeader: e.from,
        toHeader: e.to,
        by: e.by,
        run: isRun(e),
        label: `→ ${tr.name}`,
      };
    });
  return { stage, width: Math.max(...xs) + 256 + ox, height: Math.max(...ys) + 240 + oy, ox, oy, rooms, links };
}

/** A place of header `h`'s grid → the same place on stage `stage`'s joined map (null: not laid there). */
export function joinedPlace(j: Joined, h: number): ((x: number, y: number) => [number, number]) | null {
  const r = j.rooms.find((q) => q.header === h);
  return r ? (x, y) => [x + r.dx + j.ox, y + r.dy + j.oy] : null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { renderGrid, lookOf, listBlocks } = await import('./render.ts');
  const places: Record<string, Record<string, number>> = JSON.parse(readFileSync('out/levels/list-places.json', 'utf8'));
  const exits = readExits();
  const all: Record<number, Joined> = {};
  mkdirSync('out/levels', { recursive: true });
  for (let s = 1; s <= 9; s++) {
    const j = joined(s, exits);
    all[s] = j;
    const out = new Int32Array(j.width * j.height).fill(-1);
    for (const r of j.rooms) {
      const a = area(r.header);
      const mine = new Set(r.cells);
      // The block list where the run laid it for this part, else in its start row (as render.ts).
      const extra = new Map<number, number>();
      const p = places[r.header.toString(16)];
      if (p)
        for (const [k, b] of Object.entries(p)) {
          const [col, row] = k.split(',').map(Number);
          extra.set(row * 128 + col, b);
        }
      else for (const [k, b] of listBlocks(a)) extra.set(k, b);
      const { rgba, width } = renderGrid(a, (c) => (mine.has(c) ? lookOf(a) : undefined), extra);
      for (const c of r.cells) {
        const sx = (c & 7) * 256;
        const sy = (c >> 3) * 240;
        const tx = sx + r.dx + j.ox;
        const ty = sy + r.dy + j.oy;
        for (let y = 0; y < 240; y++) out.set(rgba.subarray((sy + y) * width + sx, (sy + y) * width + sx + 256), (ty + y) * j.width + tx);
      }
    }
    writeFileSync(`out/levels/${s}-joined.png`, encodePng(out, j.width, j.height, 1));
    // The way in: the header's bytes 4, 5 against the run's first place in the part.
    const ins = j.rooms
      .map((r) => {
        const e = exits[`${s}:${r.header.toString(16)}`];
        if (!e) return '';
        const a = area(r.header);
        const ix = e.in[0] - a.startCol * 256;
        const iy = e.in[1] - a.startRow * 240;
        return ix === a.bytes[4] && iy === a.bytes[5] ? '' : ` (way in ${ix},${iy} ≠ header ${a.bytes[4]},${a.bytes[5]})`;
      })
      .join('');
    console.log(`stage ${s}: ${j.rooms.map((r) => `$${r.header.toString(16)} ${r.how} [${r.cells.join(' ')}] at ${r.dx},${r.dy}`).join('; ')}; ${j.width} × ${j.height}${ins}`);
    for (const l of j.links) console.log(`   link $${l.fromHeader.toString(16)} ${l.from.x},${l.from.y} → $${l.toHeader.toString(16)} ${l.to.x},${l.to.y} (${l.by}${l.run ? ', the run' : ''}) ${l.label}`);
  }
  writeFileSync('out/levels/compose.json', JSON.stringify(all, null, 1) + '\n');
}
