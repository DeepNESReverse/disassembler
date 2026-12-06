/**
 * Level 1's sewer laid out in two dimensions by its own pipes (STATUS §5): the sewer map (bank 5
 * $880E) is 36 stretches of tunnel one after another, separated by empty columns, and the game moves
 * Harry between them by the pipe table 6 (bank 5 `$9BB9`, 4 bytes a record: the column Harry leaves
 * at, its flags, the column the camera goes to, its flags; `$27` in byte 1 ends it):
 *
 * - `$C19A-$C1F9`: climbing a ladder past the top of the screen (y `$45` < $10) or below its bottom
 *   (≥ $B4/$C8) in the sewer jumps to `$DF96`, which finds the record whose first column is Harry's
 *   (`$CC4E`: `$E6` + his x / 16), or one either side (`$DFAF-$DFD2`);
 * - a record flagged `$80` holds only while Harry is low (`$C1` ≥ $64, `$DFE8-$DFF4`): one pipe column,
 *   two ways out; `/$C0` in the target's flags is a way back to the street (`$E011-$E017`);
 * - the camera goes to the target column (`$DFF6-$E007`), Harry to the top of the screen when he went
 *   down, to its bottom when he went up (`$E032-$E03E`).
 *
 * The records come in pairs (00c → 063 and 063 → 00c, …): the same pipe both ways. Laid so that the
 * column left lies over (or under) the column reached, the pipes meet — the pipe going down out of the
 * first stretch at $00C and the one coming down into the second at $063 (STATUS §5) — so a stretch is
 * placed at ox_B = ox_A + (from − to) × 16, a row below when the pipe goes down, above when it goes
 * up. The direction is the map's: the pipe column's tiles reach the bottom edge (rows 22-24) or the
 * top one (rows 0-2).
 */
import { mapPointer, stripBank, PRG } from './level.ts';
import { tilesOf, draw } from './render.ts';
import { catalogue } from './rooms.ts';

const COLS = 1745; // rooms.ts: the map's length, $880E to $95B0
const t = tilesOf(mapPointer(2, 0), stripBank(2), 0, COLS);
const ROWS = 25; // the sewer's map rows 0-24 (rooms.ts)
const blank = t.tiles[0]; // the backdrop's tile (column 0's first, all black)
const tileAt = (x: number, y: number) => t.tiles[y * t.w + x];
// A column is empty when every pixel the game draws there is the backdrop's colour (some black
// columns between stretches hold tiles other than the blank one).
const look = catalogue().find((p) => p.group === 'sewer')!;
const rows = { w: t.w, h: ROWS, tiles: t.tiles.subarray(0, ROWS * t.w), pals: t.pals.subarray(0, ROWS * t.w) };
const pic = draw(rows, { chr: look.chr.slice(-4), palette: look.palette });
// (A line of 128 pixels — column $05A — does not join two stretches; a tunnel column has 800 and more.)
const columnEmpty = (c: number) => {
  let n = 0;
  for (let y = 0; y < pic.H; y++) for (let x = c * 16; x < c * 16 + 16; x++) if (pic.px[y * pic.W + x] !== pic.px[0]) n++;
  return n <= 256;
};

export interface Stretch { n: number; c0: number; c1: number }
export const stretches: Stretch[] = [];
for (let c = 0, s = -1; c <= COLS; c++) {
  const e = c === COLS || columnEmpty(c);
  if (!e && s < 0) s = c;
  if (e && s >= 0) stretches.push({ n: stretches.length, c0: s, c1: c }), (s = -1);
}
const stretchOf = (c: number) => stretches.find((s) => s.c0 <= c && c < s.c1);

export interface Pipe { at: number; from: number; fromFlags: number; to: number; toFlags: number }
export const pipes: Pipe[] = [];
for (let a = 5 * 0x2000 + 0x1bb9; PRG[a + 1] !== 0x27; a += 4)
  pipes.push({ at: 0x8000 + (a - 5 * 0x2000), from: PRG[a] | ((PRG[a + 1] & 0x1f) << 8), fromFlags: PRG[a + 1] & 0xe0, to: PRG[a + 2] | ((PRG[a + 3] & 0x1f) << 8), toFlags: PRG[a + 3] & 0xe0 });

/** Does the pipe at column c (or one either side) reach the top edge (−1), the bottom edge (+1)? */
export function direction(c: number): -1 | 1 | 0 {
  const reach = (rows: number[]) => [c - 1, c, c + 1].some((k) => rows.some((y) => tileAt(k * 2, y) !== blank || tileAt(k * 2 + 1, y) !== blank));
  const top = reach([0, 1]), bottom = reach([ROWS - 2, ROWS - 1]);
  return top && !bottom ? -1 : bottom && !top ? 1 : 0;
}

export interface Placed { n: number; ox: number; row: number }
export interface Join { a: number; b: number; dx: number; dir: number; pipes: string[]; spread: number; matched: number }
export interface Layout { placed: Map<number, Placed>; joins: Join[]; used: Join[]; overlaps: string[] }

const h = (n: number) => n.toString(16).padStart(3, '0');

/** The joins between stretches: every pipe record inside the sewer, grouped by the pair of stretches,
 * its offset the median of the records' (from − to) × 16 (a record B → A counts as −), its direction
 * the map's at the pipe (down: B a row under A). */
export function joins(): Join[] {
  const by = new Map<string, { a: number; b: number; d: number[]; dirs: number[]; pipes: string[] }>();
  for (const p of pipes) {
    if (p.toFlags === 0xc0 || p.fromFlags === 0xc0) continue;
    const A = stretchOf(p.from), B = stretchOf(p.to);
    if (!A || !B || A === B) continue;
    const dir = direction(p.from) || -direction(p.to) || 1;
    const [a, b, d, dd] = A.n < B.n ? [A.n, B.n, p.from - p.to, dir] : [B.n, A.n, p.to - p.from, -dir];
    const k = `${a}/${b}`;
    if (!by.has(k)) by.set(k, { a, b, d: [], dirs: [], pipes: [] });
    const g = by.get(k)!;
    g.d.push(d);
    g.dirs.push(dd);
    g.pipes.push(`${h(p.from)}→${h(p.to)} ($${p.at.toString(16)})`);
  }
  return [...by.values()].map((g) => {
    const d = [...g.d].sort((x, y) => x - y);
    const up = g.dirs.filter((x) => x < 0).length, down = g.dirs.length - up;
    const dir = down >= up ? 1 : -1;
    // The records of one pair disagree by up to 20 columns (the game puts Harry in the screen's middle
    // whatever the pipe's column), and some lead up where others lead down: the pair's shift is the one
    // most records agree with to a column, ties to the median; its direction the records' majority.
    const med = d[d.length >> 1];
    let best = med, score = -1;
    for (let s = d[0]; s <= d[d.length - 1]; s++) {
      const k = d.filter((x) => Math.abs(x - s) <= 1).length;
      if (k > score || (k === score && Math.abs(s - med) < Math.abs(best - med))) (best = s), (score = k);
    }
    return { a: g.a, b: g.b, dx: best * 16, dir, pipes: g.pipes, spread: (d[d.length - 1] - d[0]) * 16, matched: score };
  });
}


/** Stretches placed along the joins with the most pipes first (a spanning tree); a stretch that
 * would overlap one already in its row goes one more row out the same way. */
export function layout(): Layout {
  const all = joins().sort((x, y) => y.pipes.length - x.pipes.length || x.a - y.a);
  const placed = new Map<number, Placed>();
  const used: Join[] = [];
  const overlaps: string[] = [];
  const span = (n: number, ox: number) => [ox + stretches[n].c0 * 16, ox + stretches[n].c1 * 16];
  const free = (n: number, ox: number, row: number) =>
    [...placed.values()].every((p) => p.row !== row || span(p.n, p.ox)[1] + 16 <= span(n, ox)[0] || span(n, ox)[1] + 16 <= span(p.n, p.ox)[0]);
  const put = (n: number, ox: number, row: number, step: number) => {
    let r = row;
    while (!free(n, ox, r)) r += step;
    if (r !== row) overlaps.push(`stretch ${n} moved from row ${row} to ${r} (overlap)`);
    placed.set(n, { n, ox, row: r });
  };
  for (const start of stretches) {
    if (placed.has(start.n)) continue;
    const below = placed.size ? Math.max(...[...placed.values()].map((p) => p.row)) + 2 : 0;
    put(start.n, -start.c0 * 16, below, 1); // a new group starts at the left
    for (let grew = true; grew; ) {
      grew = false;
      for (const j of all) {
        const ha = placed.get(j.a), hb = placed.get(j.b);
        if (!!ha === !!hb) continue;
        if (ha) put(j.b, ha.ox + j.dx, ha.row + j.dir, j.dir);
        else put(j.a, hb!.ox - j.dx, hb!.row - j.dir, -j.dir);
        used.push(j);
        grew = true;
        break;
      }
    }
  }
  // Rows from 0, x from 0.
  const r0 = Math.min(...[...placed.values()].map((p) => p.row));
  const x0 = Math.min(...[...placed.values()].map((p) => span(p.n, p.ox)[0]));
  for (const p of placed.values()) (p.row -= r0), (p.ox -= x0);
  return { placed, joins: all, used, overlaps };
}

/** How many of the sewer's inner pipe records meet on the layout: the column left within one column
 * of the column reached, the stretch reached on the side the pipe leads (under for down, over for up). */
export function meeting(): string {
  const { placed } = layout();
  let meet = 0, side = 0, all = 0;
  for (const p of pipes) {
    if (p.toFlags === 0xc0 || p.fromFlags === 0xc0) continue;
    const A = stretchOf(p.from), B = stretchOf(p.to);
    if (!A || !B || A === B) continue;
    all++;
    const a = placed.get(A.n)!, b = placed.get(B.n)!;
    const dir = direction(p.from) || -direction(p.to) || 1;
    const ok = Math.sign(b.row - a.row) === dir;
    if (ok) side++;
    if (ok && Math.abs(a.ox + p.from * 16 - (b.ox + p.to * 16)) <= 16) meet++;
  }
  return `${all} pipe records between stretches: ${side} lead to the side the layout puts their stretch, ${meet} of them to a column`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { placed, joins: all, used, overlaps } = layout();
  console.log(`${stretches.length} stretches, ${pipes.length} records, ${all.length} joins (${used.length} used to place)`);
  for (const s of stretches) {
    const p = placed.get(s.n)!;
    console.log(`  ${s.n} cols ${h(s.c0)}-${h(s.c1 - 1)} x ${p.ox + s.c0 * 16} row ${p.row}`);
  }
  for (const j of all) console.log(`  join ${j.a}-${j.b}: ${j.pipes.length} pipes, spread ${j.spread} px, shift ${j.dx} px, ${j.matched} edge columns meet`);
  for (const o of overlaps) console.log('  ' + o);
  console.log(meeting());
}
