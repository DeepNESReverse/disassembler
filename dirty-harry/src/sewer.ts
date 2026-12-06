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
 * top one (rows 0-2) — unless out/levels/pipes-checked.json (src/experiments/pipe-bot.ts: every record
 * climbed on the machine) says which way Harry left: then a record's direction is the one he climbed
 * out by, and its column reached the one he stood at after the warp. Which offset the joins take —
 * the table's (from − to) or the machine's (from − Harry's column after) — is the one the reciprocal
 * records agree with better (`rules()`).
 */
import { existsSync, readFileSync } from 'node:fs';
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

/** The machine's answer per record (pipe-bot.ts), when the file is there: the way Harry climbed out
 * (−1 up, +1 down, 0 when neither or both), his world column when it fired (where the game could stand
 * him: the from column, or beside it at a camera limit) and after the warp (null: never fired). */
export interface Checked { dir: -1 | 0 | 1; before: number | null; after: number | null }
export const checked = new Map<number, Checked>();
const CHECKED = new URL('../out/levels/pipes-checked.json', import.meta.url);
if (existsSync(CHECKED)) {
  type Try = { way: 'up' | 'down'; fired: boolean; record?: string; nudged?: string; after?: { col: string } };
  type Row = { record: string; ways: string[]; stoodAt: { col: string }; tries: Try[] };
  const file = JSON.parse(readFileSync(CHECKED, 'utf8')) as { records: Row[] };
  for (const c of file.records) {
    const own = c.tries.filter((t) => t.fired && t.record === c.record);
    checked.set(parseInt(c.record.slice(1), 16), {
      dir: c.ways.length === 1 ? (c.ways[0] === 'up' ? -1 : 1) : 0,
      before: own.length ? parseInt(own[0].nudged?.match(/col (\w+)/)?.[1] ?? c.stoodAt.col, 16) : null,
      after: own.length ? parseInt(own[0].after!.col, 16) : null,
    });
  }
}

/** Does the pipe at column c (or one either side) reach the top edge (−1), the bottom edge (+1)? */
export function direction(c: number): -1 | 1 | 0 {
  const reach = (rows: number[]) => [c - 1, c, c + 1].some((k) => rows.some((y) => tileAt(k * 2, y) !== blank || tileAt(k * 2 + 1, y) !== blank));
  const top = reach([0, 1]), bottom = reach([ROWS - 2, ROWS - 1]);
  return top && !bottom ? -1 : bottom && !top ? 1 : 0;
}

/** A record's direction: the machine's when it climbed out one way only, else the map's. */
export const pipeDir = (p: Pipe) => checked.get(p.at)?.dir || direction(p.from) || -direction(p.to) || 1;
/** Which columns a record joins: the table's from and to, or (rule 'machine') Harry's column when it
 * fired and after the warp. */
export type Rule = 'table' | 'machine';
const landing = (p: Pipe, rule: Rule) => (rule === 'machine' ? checked.get(p.at)?.after ?? p.to : p.to);
const leaving = (p: Pipe, rule: Rule) => (rule === 'machine' ? checked.get(p.at)?.before ?? p.from : p.from);
const inner = (p: Pipe) => {
  if (p.toFlags === 0xc0 || p.fromFlags === 0xc0) return null;
  const A = stretchOf(p.from), B = stretchOf(p.to);
  return A && B && A !== B ? { A, B } : null;
};

/** How well the records of one pipe both ways agree under a rule: every record against the record back
 * whose from column is nearest its landing; their shifts (from − landing) should cancel. */
export function agreement(rule: Rule) {
  let pairs = 0, exact = 0, near = 0, off = 0;
  for (const p of pipes) {
    const s = inner(p);
    if (!s) continue;
    const back = pipes.filter((q) => { const t = inner(q); return t && t.A === s.B && t.B === s.A; })
      .sort((x, y) => Math.abs(x.from - landing(p, rule)) - Math.abs(y.from - landing(p, rule)))[0];
    if (!back) continue;
    const miss = Math.abs(leaving(p, rule) - landing(p, rule) + (leaving(back, rule) - landing(back, rule)));
    pairs++;
    off += miss;
    if (miss === 0) exact++;
    if (miss <= 1) near++;
  }
  return { rule, pairs, exact, near, mean: +(off / Math.max(1, pairs)).toFixed(2) };
}

/** The rule the reciprocal records agree with better (more within a column, then more exact); the
 * table's on a tie or without the machine's file. */
export function rules() {
  const t = agreement('table'), mc = agreement('machine');
  const better = checked.size && (mc.near > t.near || (mc.near === t.near && mc.exact > t.exact)) ? 'machine' : 'table';
  return { table: t, machine: mc, chosen: better as Rule };
}
let chosenRule: Rule | null = null;
const RULE = () => (chosenRule ??= rules().chosen);

export interface Placed { n: number; ox: number; row: number }
export interface Join { a: number; b: number; dx: number; dir: number; pipes: string[]; spread: number; matched: number }
export interface Layout { placed: Map<number, Placed>; joins: Join[]; used: Join[]; overlaps: string[] }

const h = (n: number) => n.toString(16).padStart(3, '0');

/** The joins between stretches: every pipe record inside the sewer, grouped by the pair of stretches,
 * its offset the median of the records' (from − landing) × 16 (a record B → A counts as −; landing =
 * `to`, or Harry's column after the warp under the machine's rule), its direction the machine's or the
 * map's at the pipe (down: B a row under A). */
export function joins(rule: Rule = RULE()): Join[] {
  const by = new Map<string, { a: number; b: number; d: number[]; dirs: number[]; pipes: string[] }>();
  for (const p of pipes) {
    const s = inner(p);
    if (!s) continue;
    const { A, B } = s;
    const dir = pipeDir(p), to = landing(p, rule);
    const fr = leaving(p, rule);
    const [a, b, d, dd] = A.n < B.n ? [A.n, B.n, fr - to, dir] : [B.n, A.n, to - fr, -dir];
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
export function layout(rule: Rule = RULE()): Layout {
  const all = joins(rule).sort((x, y) => y.pipes.length - x.pipes.length || x.a - y.a);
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
 * of the column reached (its landing under the rule), the stretch reached on the side the pipe leads (under for down, over for up). */
export function meeting(rule: Rule = RULE()): string {
  const { placed } = layout(rule);
  let meet = 0, side = 0, all = 0;
  for (const p of pipes) {
    const s = inner(p);
    if (!s) continue;
    all++;
    const a = placed.get(s.A.n)!, b = placed.get(s.B.n)!;
    const ok = Math.sign(b.row - a.row) === pipeDir(p);
    if (ok) side++;
    if (ok && Math.abs(a.ox + leaving(p, rule) * 16 - (b.ox + landing(p, rule) * 16)) <= 16) meet++;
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
  if (checked.size) {
    const ch = [...checked.values()];
    const changed = pipes.filter((p) => inner(p) && checked.get(p.at)?.dir && checked.get(p.at)!.dir !== (direction(p.from) || -direction(p.to) || 1));
    console.log(`machine: ${ch.length} records checked, ${ch.filter((c) => c.after !== null).length} fired, ${ch.filter((c) => c.dir).length} one way; ${changed.length} directions differ from the map's: ${changed.map((p) => `${h(p.from)}→${h(p.to)}`).join(' ')}`);
    const { table, machine, chosen } = rules();
    for (const a of [table, machine]) console.log(`rule ${a.rule}: ${a.pairs} records with a way back, ${a.exact} cancel exactly, ${a.near} within a column, mean miss ${a.mean} columns; ${meeting(a.rule)}`);
    console.log(`chosen: ${chosen}`);
  }
  console.log(meeting());
}
