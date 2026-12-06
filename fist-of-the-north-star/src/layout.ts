/**
 * A stage with stairs laid out as the game walks it, not as one strip: each section of the route
 * (level.ts `sections`) is a piece; a stair up puts the section it leads to a floor higher, a stair
 * down a floor lower, and its x so that the hero comes out right above (below) where he went in:
 * off[B] − off[A] = (the stair's x on A, where he walks off the field) − (his arrival on B: the
 * camera's page × 256 + his screen x), the stair he takes into B. The game does not keep his place
 * across a stair — he leaves at the top of a staircase and comes out in the middle of the next
 * floor, not on its stairs (the user's own play, 2026-12-06, src/experiments/play-stairs.ts: the
 * 7 stairs he took left and arrived within 8-17 px of the tables) — so the drawn staircases do not
 * meet; the hero's way does. The sections
 * behind doors (kind 2: a room, Gayler's City Group's two red rooms, Jakko's Army's two brick
 * rooms) go below the ground, a row each, under their door the same way.
 *
 * Stages laid out this way: LAYERED (the user's choice, 2026-12-06: Gayler's City Group and
 * Jakko's Army, whose stairs go up a floor and down again). The others stay one strip.
 */
import { sections, stairs, type Section } from './level.ts';

export const LAYERED = new Set([1, 5]);
export const FLOOR = 192;
/** The gap above a room's row (below the ground), in pixels. */
const ROOM_GAP = 32;

export interface Piece { k: number; from: number; to: number; x: number; y: number; floor: number; room: boolean; name: string }
export interface Layout { w: number; h: number; pieces: Piece[] }

const ORD = ['ground floor', '1st floor', '2nd floor', '3rd floor', '4th floor', '5th floor', '6th floor'];

export function layout(n: number): Layout | null {
  if (!LAYERED.has(n)) return null;
  const secs = sections(n);
  const st = stairs(n);
  const secOf = (x: number) => secs.find((s) => x >= s.from && x < s.to)!;
  // Each stair: from section A (where it stands) to B; its delta for off[B] − off[A].
  const deltas = new Map<string, number[]>();
  const kinds = new Map<string, number>();
  for (const s of st) {
    const a = secOf(s.x).k, b = s.to;
    const arrive = s.page * 256 + s.heroX;
    const key = `${a}>${b}`;
    (deltas.get(key) ?? deltas.set(key, []).get(key)!).push(s.x - arrive);
    kinds.set(key, s.kind);
  }
  const off = new Map<number, number>([[0, 0]]);
  const floor = new Map<number, number>([[0, 0]]);
  const room = new Set<number>();
  const queue = [0];
  while (queue.length) {
    const a = queue.shift()!;
    for (const [key, ds] of deltas) {
      const [x, y] = key.split('>').map(Number);
      if (x !== a || off.has(y)) continue;
      // off[y] − off[a]: the stair's two ends (above).
      off.set(y, off.get(a)! + ds.reduce((p, q) => p + q, 0) / ds.length);
      const kind = kinds.get(key)!;
      if (kind === 2) room.add(y);
      floor.set(y, kind === 0 ? floor.get(a)! + 1 : kind === 1 ? floor.get(a)! - 1 : floor.get(a)!);
      queue.push(y);
    }
  }
  const top = Math.max(...secs.filter((s) => !room.has(s.k)).map((s) => floor.get(s.k) ?? 0));
  const low = Math.min(...secs.filter((s) => !room.has(s.k)).map((s) => floor.get(s.k) ?? 0));
  const ground = (top - low + 1) * FLOOR;
  let row = 0;
  const pieces: Piece[] = secs.map((s: Section) => {
    const isRoom = room.has(s.k);
    const f = floor.get(s.k) ?? 0;
    const y = isRoom ? ground + ROOM_GAP + row++ * (FLOOR + ROOM_GAP) : (top - f) * FLOOR;
    const name = isRoom ? `room ${row}` : ORD[f - low] ?? `floor ${f - low}`;
    return { k: s.k, from: s.from, to: s.to, x: Math.round(s.from + (off.get(s.k) ?? 0)), y, floor: f - low, room: isRoom, name };
  });
  const minX = Math.min(...pieces.map((p) => p.x));
  for (const p of pieces) p.x -= minX;
  const w = Math.max(...pieces.map((p) => p.x + p.to - p.from));
  const h = Math.max(...pieces.map((p) => p.y + FLOOR));
  return { w, h, pieces };
}
