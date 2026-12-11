/**
 * River City as a 3D place (the user, 2026-12-11: "like The Terminator's police station — corridors
 * and passages"): every area's field (rows 4-23) stood upright as a wall, the town's streets laid by
 * how the run goes from one into the next (src/experiments/area-links.ts → runs/area-links.txt: where
 * Ryan leaves an area and where he comes into the next) and the exits' depths (STATUS §6):
 *
 * - **side**: off the right end, into the next's left end (depth anywhere): the street goes on, the
 *   next area beside it, the same way.
 * - **behind**: through a gap in the back (depth ≥ 110: Sticksville's gate into Grotto Mall) into the
 *   next area's left end or front — it lies behind, the same way, its entry point at the gap.
 * - **facing**: through a gap in the back into the next area's own back door (depth ~104: Waterfront
 *   Mall from Sticksville) — it lies behind, turned round, the two back walls facing each other.
 * - **up** / **down**: a door or a stair in the middle of the floor into another floor (the warehouse,
 *   the school): the next area over (under) it, the two doors one over the other.
 *
 * Out: out/levels/city3d.json — per area its plane (origin, heading, matrix3d, the picture's crop),
 * the place's frame map (the flat map's pixel → the scene's point, src/maps.ts's pieces) and the turn
 * of the camera there, and the links' lines. Read by src/play/city-3d.html.
 *   node --experimental-strip-types --no-warnings src/city3d.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Piece } from './maps.ts';

type Kind = 'side' | 'behind' | 'facing' | 'up' | 'down';
/** [from, to, kind, the exit's x in `from`, the entry's x in `to`] — the run's (runs/area-links.txt). */
const LINKS: [number, number, Kind, number, number][] = [
  [0x00, 0x01, 'side', 0, 0],
  [0x01, 0x02, 'behind', 458, 20],
  [0x02, 0x03, 'side', 0, 0],
  [0x03, 0x04, 'behind', 392, 21],
  [0x03, 0x05, 'side', 0, 0],
  [0x05, 0x06, 'facing', 328, 88],
  [0x06, 0x07, 'side', 0, 0],
  // Under the bridge: area 7's stair at x 24-40 (depth 110-127) to area 8's way back at x 0-24.
  [0x07, 0x08, 'down', 32, 12],
  [0x07, 0x09, 'side', 0, 0],
  [0x09, 0x0a, 'behind', 408, 21],
  // The warehouse: in at its door in the street's back (x 440-456) through the inside's right door
  // (x 459), out at the inside's left door (x 40-56) through the green door of the street's next
  // part (x 136-152) — a way round behind the street, like The Terminator's police station.
  [0x0a, 0x0b, 'facing', 448, 459],
  [0x0b, 0x0c, 'facing', 48, 145],
  [0x0c, 0x0d, 'side', 0, 0],
  [0x0d, 0x0e, 'side', 0, 0],
  [0x0e, 0x0f, 'side', 0, 0],
  [0x0f, 0x10, 'behind', 356, 21],
  [0x10, 0x11, 'facing', 488, 88],
  [0x11, 0x12, 'side', 0, 0],
  [0x12, 0x13, 'side', 0, 0],
  [0x13, 0x14, 'side', 0, 0],
  [0x14, 0x15, 'behind', 224, 48],
  [0x15, 0x16, 'side', 0, 0],
  [0x16, 0x17, 'side', 0, 0],
  [0x17, 0x18, 'facing', 228, 344],
  [0x18, 0x19, 'side', 0, 0],
  [0x19, 0x1a, 'side', 0, 0],
  [0x1a, 0x1b, 'side', 0, 0],
  [0x1b, 0x1c, 'behind', 460, 27],
  // Into the school's gym, through its door at the back (x 216-240) into the hallway, then up its
  // stairs (x 135-161, 136-163) — the floors drawn alike, one over the other — to the top floor.
  [0x1c, 0x1d, 'behind', 440, 36],
  [0x1d, 0x1e, 'behind', 228, 32],
  [0x1e, 0x1f, 'up', 0, 0],
  [0x1f, 0x20, 'up', 0, 0],
  // The hall's two doors (x 536-552, 712-728) into the one room (its doors at 40-56, 216-232), and the
  // way onto the roof (x 940-964) by its door (the roof's at about x 450).
  [0x20, 0x21, 'behind', 544, 48],
  [0x20, 0x22, 'up', 952, 450],
];
const GAP = 8;
/** How far behind a street the next lies through its back (the passage), and a floor's height. */
const BACK = 256;
const FLOOR = 208;
const H = 160;

const maps = JSON.parse(readFileSync('out/levels/maps.json', 'utf8')).levels as { pieces: Piece[] }[];
const pieces = maps[0].pieces;
const pieceOf = (a: number) => pieces.find((p) => p.area === a)!;

type V = [number, number, number];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
/** The way a heading (degrees, 0 east, 90 north: the scene's −z) runs, and the side it is seen from. */
const dir = (h: number): V => [Math.round(Math.cos((h * Math.PI) / 180)), 0, -Math.round(Math.sin((h * Math.PI) / 180))];
const normal = (h: number): V => { const d = dir(h); return [-d[2], 0, d[0]]; };

interface Placed { area: number; at: V; heading: number }
/** Where a placed area runs on the ground (its two ends' x and z) and its lines (y). */
function span(r: Placed) {
  const d = dir(r.heading), a = r.at, b = add(r.at, mul(d, pieceOf(r.area).w));
  return { x: [Math.min(a[0], b[0]), Math.max(a[0], b[0])], z: [Math.min(a[2], b[2]), Math.max(a[2], b[2])], y: [a[1], a[1] + H] };
}
const meet = (u: number[], v: number[]) => u[0] < v[1] && v[0] < u[1];
/** Two areas on one line of the ground, overlapping: they would show as one torn picture. */
function clash(p: Placed, q: Placed) {
  const s = span(p), t = span(q);
  const sameLine = (s.z[0] === s.z[1] && t.z[0] === t.z[1] && s.z[0] === t.z[0] && meet(s.x, t.x)) || (s.x[0] === s.x[1] && t.x[0] === t.x[1] && s.x[0] === t.x[0] && meet(s.z, t.z));
  return sameLine && meet(s.y, t.y);
}
const placed = new Map<number, Placed>([[0, { area: 0, at: [0, 0, 0], heading: 0 }]]);
const lines: { a: V; b: V; color: string; title: string }[] = [];
/** The ways through a back: a floor 32 px wide from the gap to the entry, as matrix3d. */
const passages: { matrix: number[]; size: [number, number]; title: string }[] = [];
const hex = (a: number) => a.toString(16).padStart(2, '0');
for (const [from, to, kind, ex, ix] of LINKS) {
  const A = placed.get(from);
  if (!A) throw new Error(`area ${hex(from)} not placed before ${hex(to)}`);
  const d = dir(A.heading), n = normal(A.heading);
  const w = pieceOf(from).w;
  const gate = add(A.at, mul(d, ex));
  // The town is not one flat plan (the game's streets fold back on themselves): a way through a back
  // is made longer, BACK at a time, until the area behind finds its line free.
  let B: Placed | undefined;
  for (let k = 1; k <= 12; k++) {
    let at: V, heading = A.heading;
    if (kind === 'side') at = add(A.at, mul(d, w + GAP));
    else if (kind === 'behind') at = add(add(gate, mul(n, -k * BACK)), mul(d, -ix));
    else if (kind === 'facing') ((heading = (A.heading + 180) % 360), (at = add(add(gate, mul(n, -k * BACK)), mul(d, ix))));
    else at = add(add(A.at, mul(d, ex - ix)), [0, kind === 'up' ? -FLOOR : FLOOR, 0]);
    B = { area: to, at, heading };
    if (kind === 'side' || kind === 'up' || kind === 'down') break;
    // Free for it and for the street it goes on into (its side links: Flatirons Mall to the factory).
    const street: Placed[] = [B];
    for (let c = to, next; (next = LINKS.find((l) => l[0] === c && l[2] === 'side')); c = next[1]) {
      const p = street[street.length - 1];
      street.push({ area: next[1], at: add(p.at, mul(dir(p.heading), pieceOf(c).w + GAP)), heading: p.heading });
    }
    if (!street.some((b) => [...placed.values()].some((q) => clash(b, q)))) break;
  }
  placed.set(to, B!);
  if (kind !== 'side') {
    // The way between: from the exit on the floor's back line to the entry on the other's.
    const foot = (p: Placed, x: number, y: number): V => add(add(p.at, mul(dir(p.heading), x)), [0, y, 0]);
    const a = foot(A, ex, 110), b = foot(B!, ix, 110), title = `${pieceOf(from).name} → ${pieceOf(to).name}`;
    lines.push({ a, b, color: kind === 'up' || kind === 'down' ? '#ffd43b' : '#4cc9f0', title });
    if (kind === 'behind' || kind === 'facing') {
      // Laid flat: along the way (u), across it the street's way (v), its face up.
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const u: V = [(b[0] - a[0]) / len, 0, (b[2] - a[2]) / len], v = d;
      const up: V = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const o = add(a, mul(v, -16));
      passages.push({ matrix: [...u, 0, ...v, 0, ...up, 0, ...o, 1], size: [len, 32], title });
    }
  }
}

const all = [...placed.values()];
for (const p of all) for (const q of all) if (p.area < q.area && clash(p, q)) console.log(`overlap: ${hex(p.area)} and ${hex(q.area)}`);

const areas = all.map((p) => {
  const piece = pieceOf(p.area);
  const d = dir(p.heading), n = normal(p.heading);
  // matrix3d, column by column: the picture's x along the heading, y down, its face to the viewer side.
  const matrix = [...d, 0, 0, 1, 0, 0, ...n, 0, ...p.at, 1];
  // The flat map's pixel (X, Y) of this piece to the scene: [ax, ay, ac, bx, by, bc, cx, cy, cc].
  const frame = [d[0], 0, p.at[0] - d[0] * piece.x, 0, 1, p.at[1] - piece.y, d[2], 0, p.at[2] - d[2] * piece.x];
  return { area: p.area, name: piece.name, src: `area-${hex(p.area)}.png`, w: piece.w, h: H, at: p.at, heading: p.heading, matrix, frame, turn: -p.heading, piece: { x: piece.x, y: piece.y } };
});
const xs = areas.flatMap((a) => [a.at[0], a.at[0] + dir(a.heading)[0] * a.w]), zs = areas.flatMap((a) => [a.at[2], a.at[2] + dir(a.heading)[2] * a.w]), ys = areas.map((a) => a.at[1]);
const box = { x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys) + H], z: [Math.min(...zs), Math.max(...zs)] };
writeFileSync('out/levels/city3d.json', JSON.stringify({ field: { top: 32, h: H }, box, areas, lines, passages }, null, 1) + '\n');
console.log(`${areas.length} areas, ${lines.length} ways between (${passages.length} through a back); x ${box.x}, y ${box.y}, z ${box.z}`);
for (const a of areas) console.log(`  ${hex(a.area)} ${a.name.padEnd(26)} at ${a.at.join(', ')} heading ${a.heading}`);
