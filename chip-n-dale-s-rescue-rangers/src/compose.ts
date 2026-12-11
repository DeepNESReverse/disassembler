/**
 * The zones joined as a player walks them (STATUS §13): the grid of the cartridge (level.ts) cut
 * into rooms — the screens the camera scrolls between — and each room a door leads to laid right of
 * the door's screen, as the room it walks into. The page shows the cartridge's grid or this, by a
 * switch → out/levels/compose.json and out/levels/<zone>-joined.png.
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
 * Doors: a flag's low five bits (level.ts `transitionsOf`): the room of the cell it leads to is laid
 * with that cell right of the door's cell, its row the door's — unless it would lie over another room
 * there and that cell is the door's neighbour in the grid already (then the grid's own place beside
 * the door's room) — rooms in the order the doors are
 * reached from the zone's start; a room that would lie over another goes down a screen at a time
 * until it is clear. Rooms no door leads to keep their place in the grid (moved down the same way
 * if taken).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { transition, zone, ZONES, type Zone } from './level.ts';

export interface Room {
  cells: number[];
  /** The room's move from its place in the grid, in screens. */
  dx: number;
  dy: number;
  /** The door that brought it here: [door cell, its transition] (none for the start's room and the rest). */
  from: [number, number] | null;
}
export interface Joined {
  z: number;
  /** In screens: the joined map's size and the grid's place in it (where the grid's screen 0,0 would lie). */
  cols: number;
  rows: number;
  ox: number;
  oy: number;
  rooms: Room[];
}

/** The rooms of a zone: cells joined by the camera's tests (above). */
export function roomsOf(zn: Zone): number[][] {
  const { grid, flags, cols } = zn;
  const n = grid.length;
  const near = (i: number): number[] => {
    const out: number[] = [];
    const x = i % cols;
    if (x < cols - 1 && grid[i + 1] && flags[i + 1] & 0x40) out.push(i + 1);
    if (x > 0 && grid[i - 1] && flags[i] & 0x20) out.push(i - 1);
    // Leftward into i from i + 1 (its flag bit 5), rightward into i from i - 1 (i's bit 6).
    if (x < cols - 1 && grid[i + 1] && flags[i + 1] & 0x20) out.push(i + 1);
    if (x > 0 && grid[i - 1] && flags[i] & 0x40) out.push(i - 1);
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

export function joined(z: number): Joined {
  const zn = zone(z);
  const cells = roomsOf(zn);
  const roomOf = new Map<number, number>();
  cells.forEach((c, r) => c.forEach((i) => roomOf.set(i, r)));
  const rooms: Room[] = cells.map((c) => ({ cells: c, dx: 0, dy: 0, from: null }));
  const placed = new Set<number>();
  const taken = new Set<string>();
  const at = (i: number, r: Room) => [(i % zn.cols) + r.dx, Math.floor(i / zn.cols) + r.dy];
  const fits = (r: Room) => r.cells.every((i) => !taken.has(at(i, r).join(',')));
  const put = (k: number) => {
    const r = rooms[k];
    while (!fits(r)) r.dy++;
    for (const i of r.cells) taken.add(at(i, r).join(','));
    placed.add(k);
  };
  // The start's room where it is, then the doors breadth-first.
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
      const gx = (t % zn.cols) - (door % zn.cols);
      const gy = Math.floor(t / zn.cols) - Math.floor(door / zn.cols);
      r.dx = doorX + 1 - (t % zn.cols);
      r.dy = doorY - Math.floor(t / zn.cols);
      // Right of the door, unless the room would lie over another there and the door's next screen
      // in the grid is the target already: then the grid's own place beside the door's room (zone
      // J: the door at the bottom row's end leads to the screen right above it, and the room runs
      // left from there over the start's room). Zone G's slot machine, the screen above its door,
      // goes right of the door: nothing is there.
      if (!fits(r) && Math.abs(gx) + Math.abs(gy) === 1) {
        r.dx = rooms[k].dx;
        r.dy = rooms[k].dy;
        if (!fits(r)) {
          r.dx = doorX + 1 - (t % zn.cols);
          r.dy = doorY - Math.floor(t / zn.cols);
        }
      }
      r.from = [door, x];
      put(tk);
      queue.push(tk);
    }
  }
  rooms.forEach((_, k) => placed.has(k) || put(k));
  // The joined map is as big as its rooms (the grid's empty rows and columns left out).
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rooms)
    for (const i of r.cells) {
      const [x, y] = at(i, r);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + 1);
      maxY = Math.max(maxY, y + 1);
    }
  return { z, cols: maxX - minX, rows: maxY - minY, ox: -minX, oy: -minY, rooms };
}

/** A grid cell's move on the joined map, in pixels (the grid's own place included). */
export function cellShift(j: Joined, zn: Zone): Map<number, [number, number]> {
  const out = new Map<number, [number, number]>();
  for (const r of j.rooms) for (const i of r.cells) out.set(i, [(r.dx + j.ox) * 256, (r.dy + j.oy) * 240]);
  void zn;
  return out;
}

/** The joined map's pixels from the grid's picture (render.ts' `rgba`, cols × 256 by rows × 240). */
export function joinPicture(j: Joined, zn: Zone, rgba: Int32Array): { rgba: Int32Array; width: number; height: number } {
  const W = zn.cols * 256;
  const width = j.cols * 256;
  const height = j.rows * 240;
  const out = new Int32Array(width * height).fill(-1);
  for (const r of j.rooms)
    for (const i of r.cells) {
      const sx = (i % zn.cols) * 256;
      const sy = Math.floor(i / zn.cols) * 240;
      const tx = sx + (r.dx + j.ox) * 256;
      const ty = sy + (r.dy + j.oy) * 240;
      for (let y = 0; y < 240; y++) out.set(rgba.subarray((sy + y) * W + sx, (sy + y) * W + sx + 256), (ty + y) * width + tx);
    }
  return { rgba: out, width, height };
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
      `zone ${zn.name}: ${j.rooms.length} rooms, ${moved.length} laid by their doors (${moved.map((r) => `cell ${r.from![0]} → ${r.cells.join(',')}`).join('; ')}); ${j.cols} × ${j.rows} screens`,
    );
  }
  writeFileSync('out/levels/compose.json', JSON.stringify(all, null, 1) + '\n');
}

/**
 * A place on the grid's map → the same place on the joined map: moved with the room of the screen
 * it lies in (or, on an empty screen, of the nearest screen of a room: the camera's window can hang
 * over one).
 */
export function joinedPlace(j: Joined, zn: Zone): (x: number, y: number) => [number, number] {
  const shift = cellShift(j, zn);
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
