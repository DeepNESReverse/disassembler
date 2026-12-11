/**
 * The zones joined as a player walks them (STATUS §13): the grid of the cartridge (level.ts) cut
 * into rooms — the screens the camera scrolls between — and each room a door leads to laid right of
 * the door's screen, its way in at the height of the door's way out, as the room it walks into. The
 * page shows the cartridge's grid or this, by a switch → out/levels/compose.json and
 * out/levels/<zone>-joined.png.
 *   node --experimental-strip-types --no-warnings src/compose.ts
 *
 * Rooms, from the camera's own tests (fixed bank):
 *   right   `$DA02-$DA09`: the camera scrolls right from cell `$22` only if the flag of `$22 + 1`
 *           has bit 6;
 *   left    `$DA5C-$DA62`: it scrolls left while its left cell `$22`'s flag has bit 5;
 *   down    `$DAAF-$DAC1`: into the cell below whenever it holds a screen;
 *   up      `$DB23-$DB27`: across into the cell above unless the flag of the cell it leaves has
 *           bit 7.
 * Down has no flag of its own (the player's fall drives it), so a room joins the cell below only
 * where the way back up is open too: two cells one above the other are one room unless the lower
 * one's flag has bit 7. Zone 0: its wires' row (cells 7-13) and the laboratory's above it (0-5) are
 * apart (cell 7's flag `$E0`), the boss's rooms (18, 20: `$80`, `$98`) apart from the wires above.
 *
 * Doors: a flag's low five bits (level.ts `transitionsOf`). The room of the cell a door leads to is
 * laid with that cell right of the door's screen, and moved up or down by pixels so that where Chip
 * comes out (the transition's own `$E73B`/`$E723`, his x and y in that screen) lies level with where
 * he goes in: the door's own blocks (kind 5) in its screen, else where the run went out
 * (out/levels/doors.json, src/experiments/door-points.ts), else the hole in the door screen's wall
 * at x 200 (blocks of kind 0
 * with a floor block under them; he stands 12 px above the floor's top, as at every door the run
 * takes but one) nearest his way in, or under the open sky any floor there. Only if the room would lie over another there and that cell is
 * the door's neighbour in the grid already does it take the grid's own place beside the door's room
 * (zone J: the door at the bottom row's end leads to the screen right above it). Rooms in the order
 * the doors are reached from the zone's start; a room that would still lie over another goes down a
 * screen at a time. Rooms no door leads to keep their place in the grid (moved down the same way if
 * taken).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { fixed, tileOf, transition, zone, ZONES, type Zone } from './level.ts';

export interface Room {
  cells: number[];
  /** The room's move from its place in the grid, in pixels (x a whole number of screens). */
  x: number;
  y: number;
  /** The door that brought it here: [door cell, its transition] (none for the start's room and the rest). */
  from: [number, number] | null;
  /** Where the door's way out was found: 'run', 'wall' (the hole at x 200) or 'arrival' (none found). */
  out?: string;
}
export interface Joined {
  z: number;
  /** The joined map's size in pixels, and where the grid's top-left would lie in it. */
  width: number;
  height: number;
  ox: number;
  oy: number;
  rooms: Room[];
}

const DOORS: Record<string, Record<string, { x: number; y: number }>> = (() => {
  const f = new URL('../out/levels/doors.json', import.meta.url);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
})();

/** The rooms of a zone: cells joined by the camera's tests (above). */
export function roomsOf(zn: Zone): number[][] {
  const { grid, flags, cols } = zn;
  const n = grid.length;
  const near = (i: number): number[] => {
    const out: number[] = [];
    const x = i % cols;
    if (x < cols - 1 && grid[i + 1] && flags[i + 1] & 0x60) out.push(i + 1);
    if (x > 0 && grid[i - 1] && flags[i] & 0x60) out.push(i - 1);
    if (i + cols < n && grid[i + cols] && !(flags[i + cols] & 0x80)) out.push(i + cols);
    if (i - cols >= 0 && grid[i - cols] && !(flags[i] & 0x80)) out.push(i - cols);
    return out;
  };
  const room = new Int16Array(n).fill(-1);
  const rooms: number[][] = [];
  for (let s = 0; s < n; s++) {
    if (!grid[s] || room[s] >= 0) continue;
    const list = [s];
    room[s] = rooms.length;
    for (let k = 0; k < list.length; k++)
      for (const j of near(list[k]))
        if (room[j] < 0) {
          room[j] = rooms.length;
          list.push(j);
        }
    rooms.push(list.sort((a, b) => a - b));
  }
  return rooms;
}

/**
 * Where Chip goes in through a door, its height in the door's screen: on the door's own blocks
 * (kind 5; at 16 of the 17 doors with them the run goes out at that height, at the 17th, zone G's
 * door 23, in a jump 8 px over it), else where the run went out, else a hole in the wall at x 200,
 * else a floor there.
 */
function wayOut(zn: Zone, door: number, inY: number): { y: number; how: string } {
  // The door's own blocks (kind 5: zone D's door 23 at x 232, rows 8-9 — the run goes out there at
  // y 148): Chip stands on the block under them.
  const doors: number[] = [];
  for (let bx = 0; bx < 16; bx++)
    for (let by = 0; by < 14; by++)
      if (tileOf(zn, door, bx * 2, by * 2)!.kind === 5 && tileOf(zn, door, bx * 2, by * 2 + 2)!.kind !== 5) doors.push((by + 1) * 16 - 12);
  if (doors.length) {
    doors.sort((a, b) => Math.abs(a - inY) - Math.abs(b - inY));
    return { y: doors[0], how: 'door blocks' };
  }
  // No door blocks (zone 0's door 20, zone I's door 5): where the run went out.
  const seen = DOORS[zn.z]?.[door];
  if (seen) return { y: seen.y, how: 'run' };
  const kinds = Array.from({ length: 15 }, (_, by) => tileOf(zn, door, 200 >> 3, by * 2)!.kind);
  // A floor: an empty block over a solid one. A hole in a wall (something solid above) first; under
  // the open sky (zone E's fields) any floor there.
  const floors = (walled: boolean) => {
    const out: number[] = [];
    for (let by = 1; by < 14; by++) if (!kinds[by] && kinds[by + 1] && (!walled || kinds.slice(0, by).some((k) => k))) out.push((by + 1) * 16 - 12);
    return out.sort((a, b) => Math.abs(a - inY) - Math.abs(b - inY));
  };
  const holes = floors(true);
  if (holes.length) return { y: holes[0], how: 'wall' };
  const open = floors(false);
  if (open.length) return { y: open[0], how: 'floor' };
  return { y: inY, how: 'arrival' };
}

export function joined(z: number): Joined {
  const zn = zone(z);
  const cells = roomsOf(zn);
  const roomOf = new Map<number, number>();
  cells.forEach((c, r) => c.forEach((i) => roomOf.set(i, r)));
  const rooms: Room[] = cells.map((c) => ({ cells: c, x: 0, y: 0, from: null }));
  const placed = new Set<number>();
  const at = (i: number, r: Room) => [(i % zn.cols) * 256 + r.x, Math.floor(i / zn.cols) * 240 + r.y];
  const rects: [number, number][] = [];
  const fits = (r: Room) =>
    r.cells.every((i) => {
      const [x, y] = at(i, r);
      return rects.every(([X, Y]) => X !== x || Y >= y + 240 || Y + 240 <= y);
    });
  const put = (k: number) => {
    const r = rooms[k];
    while (!fits(r)) r.y += 240;
    for (const i of r.cells) rects.push(at(i, r) as [number, number]);
    placed.add(k);
  };
  const first = roomOf.get(zn.start) ?? 0;
  put(first);
  const queue = [first];
  while (queue.length) {
    const k = queue.shift()!;
    for (const door of rooms[k].cells) {
      const x = zn.flags[door] & 0x1f;
      if (!x || x > 0x18) continue;
      const t = transition(x).to;
      const tk = roomOf.get(t);
      if (tk === undefined || placed.has(tk)) continue;
      const [doorX, doorY] = at(door, rooms[k]);
      const r = rooms[tk];
      const inY = fixed(0xe723 + x);
      const out = wayOut(zn, door, inY);
      // Its screen t right of the door's, Chip's way in level with his way out.
      r.x = doorX + 256 - (t % zn.cols) * 256;
      r.y = doorY + out.y - inY - Math.floor(t / zn.cols) * 240;
      r.from = [door, x];
      r.out = out.how;
      const gx = (t % zn.cols) - (door % zn.cols);
      const gy = Math.floor(t / zn.cols) - Math.floor(door / zn.cols);
      if (!fits(r) && Math.abs(gx) + Math.abs(gy) === 1) {
        const keep = { x: r.x, y: r.y };
        r.x = rooms[k].x;
        r.y = rooms[k].y;
        r.out = 'grid';
        if (!fits(r)) Object.assign(r, keep, { out: out.how });
      }
      put(tk);
      queue.push(tk);
    }
  }
  rooms.forEach((_, k) => placed.has(k) || put(k));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rooms)
    for (const i of r.cells) {
      const [x, y] = at(i, r);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + 256);
      maxY = Math.max(maxY, y + 240);
    }
  return { z, width: maxX - minX, height: maxY - minY, ox: -minX, oy: -minY, rooms };
}

/** A grid cell's move on the joined map, in pixels (the grid's own place included). */
export function cellShift(j: Joined): Map<number, [number, number]> {
  const out = new Map<number, [number, number]>();
  for (const r of j.rooms) for (const i of r.cells) out.set(i, [r.x + j.ox, r.y + j.oy]);
  return out;
}

/** The joined map's pixels from the grid's picture (render.ts' `rgba`, cols × 256 by rows × 240). */
export function joinPicture(j: Joined, zn: Zone, rgba: Int32Array): { rgba: Int32Array; width: number; height: number } {
  const W = zn.cols * 256;
  const out = new Int32Array(j.width * j.height).fill(-1);
  for (const [i, [dx, dy]] of cellShift(j)) {
    const sx = (i % zn.cols) * 256;
    const sy = Math.floor(i / zn.cols) * 240;
    for (let y = 0; y < 240; y++) out.set(rgba.subarray((sy + y) * W + sx, (sy + y) * W + sx + 256), (sy + dy + y) * j.width + sx + dx);
  }
  return { rgba: out, width: j.width, height: j.height };
}

/**
 * A place on the grid's map → the same place on the joined map: moved with the room of the screen
 * it lies in (or, on an empty screen, of the nearest screen of a room: the camera's window can hang
 * over one).
 */
export function joinedPlace(j: Joined, zn: Zone): (x: number, y: number) => [number, number] {
  const shift = cellShift(j);
  return (x, y) => {
    const cx = Math.floor(x / 256);
    const cy = Math.floor(y / 240);
    let best: [number, number] | undefined;
    let bestD = Infinity;
    for (const [i, s] of shift) {
      const d = Math.abs((i % zn.cols) - cx) + Math.abs(Math.floor(i / zn.cols) - cy);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best ? [x + best[0], y + best[1]] : [x, y];
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { renderZone, readLooks } = await import('./render.ts');
  const { looks } = readLooks();
  const all: Record<number, Joined> = {};
  mkdirSync('out/levels', { recursive: true });
  for (let z = 0; z < ZONES; z++) {
    const zn = zone(z);
    const j = joined(z);
    all[z] = j;
    const pic = joinPicture(j, zn, renderZone(zn, looks[z]).rgba);
    writeFileSync(`out/levels/${zn.name}-joined.png`, encodePng(pic.rgba, pic.width, pic.height, 1));
    const moved = j.rooms.filter((r) => r.from);
    console.log(
      `zone ${zn.name}: ${j.rooms.length} rooms; ${moved.map((r) => `door ${r.from![0]} → ${r.cells[0]}… at ${r.x},${r.y} (${r.out})`).join('; ')}; ${j.width} × ${j.height}`,
    );
  }
  writeFileSync('out/levels/compose.json', JSON.stringify(all, null, 1) + '\n');
}
