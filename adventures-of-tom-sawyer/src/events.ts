/**
 * A stage's event stream, and the look (background CHR bank, background palette) each screen has,
 * from the cartridge (STATUS §4).
 *
 * `$77/$78` walks a list of records `[position lo, position hi, type, …]` the stage bank's header
 * points at (`$8012`; `$8014` and `$8016` are the same list from later on, where a continue starts,
 * `$C290`). A record fires when the camera comes within 8 px of its position along the way the
 * camera goes (`$E501`/`$E517` against `$84/$85`, `$E550`/`$E566` against `$86/$87`), and runs by
 * its type (`$E333` table at `$E53C`), the record's length added to `$77` (`$E5D8`):
 *   0  7  an object (`$E5A5`)                5  8  a `$0300` entry (`$E6DF`)
 *   1 11  two objects (`$E61A`)              6  4  the way the camera goes, `$8F` (`$E710`)
 *   2  4  a palette set, `$9B` (`$E68C`)     7  7  an object in slots $14-$1F (`$E71B`)
 *   3  4  a bank set, `$9A` (`$E697`)        8  3  `$E008` (`$E59D`)
 *   4 10  a `$0300` entry (`$E6A2`)
 * A palette set (`$EA67`, table `$D107`): count, first entry, the entries, into the palette at `$0441`.
 * A bank set (`$EA2A`, table `$D034`): count, first register, the values (0 CHR0, 1 CHR1, 2 PRG).
 * `$8F`: 3 the camera goes right, 2 left, 1 down, 0 up (stage 1's way: right on the deck, down,
 * left through the hold, down, right to the octopus).
 *
 * The looks: the camera is walked from record to record (to each record's position on its axis,
 * kept inside the grid), and a screen takes the look in force when the camera's middle first enters
 * it. Checked against the looks the runs saw (looks.ts) in `looks-check` below.
 */
import { PRG, STAGES, peek, type Stage } from './level.ts';

const LENGTH = [7, 11, 4, 4, 10, 8, 4, 7, 3];
const fixed = (a: number) => PRG[0x1c000 + a - 0xc000];
const word = (s: Stage, a: number) => peek(s, a) | (peek(s, a + 1) << 8);

export type Event = { at: number; position: number; type: number; bytes: number[] };

/** The stage's list from `$8012`, up to its last record (position $FFFF, never reached). */
export function events(stage: Stage): Event[] {
  const out: Event[] = [];
  let p = word(stage, 0x8012);
  for (;;) {
    const type = peek(stage, p + 2);
    if (type >= LENGTH.length) break;
    const bytes = [...Array(LENGTH[type])].map((_, i) => peek(stage, p + i));
    out.push({ at: p, position: bytes[0] | (bytes[1] << 8), type, bytes });
    if (bytes[0] === 0xff && bytes[1] === 0xff) break;
    p += LENGTH[type];
  }
  return out;
}

/** A bank set's CHR1 bank in bytes, or undefined if the set leaves CHR1. */
export function setChr1(set: number): number | undefined {
  const p = fixed(0xd034 + 2 * set) | (fixed(0xd035 + 2 * set) << 8);
  const at = 1 - fixed(p + 1);
  return at >= 0 && at < fixed(p) ? fixed(p + 2 + at) * 0x1000 : undefined;
}

/** A palette set put over a palette (entries 0-31). */
export function applyPaletteSet(palette: number[], set: number): number[] {
  const p = fixed(0xd107 + 2 * set) | (fixed(0xd108 + 2 * set) << 8);
  const out = [...palette];
  const n = fixed(p);
  const first = fixed(p + 1);
  for (let i = 0; i < n; i++) out[first + i] = fixed(p + 2 + i);
  return out;
}

export type Look = { chr: number; palette: number[] };

/** Each screen's look, `"col,row"` → look, from the stage's own list. */
export function looksOf(stage: Stage, start: { x: number; y: number }): Record<string, Look> {
  const cols = stage.cols + (stage.n === 3 ? 2 : 0);
  const maxX = (stage.cols - 1) * 256;
  const maxY = (stage.rows - 1) * 240;
  let chr = stage.chr;
  let palette = [...PRG.subarray(stage.bank + 0x2001, stage.bank + 0x2021)];
  let way = 3;
  let x = start.x;
  let y = start.y;
  const out: Record<string, Look> = {};
  const mark = () => {
    const key = `${Math.min(cols - 1, Math.floor((x + 128) / 256))},${Math.min(stage.rows - 1, Math.floor((y + 120) / 240))}`;
    out[key] ??= { chr, palette: palette.slice(0, 16) };
  };
  const goTo = (to: number) => {
    const horizontal = way >= 2;
    const target = Math.max(0, Math.min(horizontal ? maxX : maxY, to));
    const from = horizontal ? x : y;
    const step = target > from ? 8 : -8;
    for (let v = from; step > 0 ? v < target : v > target; v += step) {
      if (horizontal) x = v;
      else y = v;
      mark();
    }
    if (horizontal) x = target;
    else y = target;
    mark();
  };
  for (const e of events(stage)) {
    if (e.position === 0xffff) break;
    // A vertical position is `$87` screens of 240 and `$86` lines.
    goTo(way >= 2 ? e.position : (e.position >> 8) * 240 + (e.position & 0xff));
    if (e.type === 6) way = e.bytes[3];
    if (e.type === 3) chr = setChr1(e.bytes[3]) ?? chr;
    if (e.type === 2) palette = applyPaletteSet(palette, e.bytes[3]);
  }
  // On to the grid's far end the way it last went.
  goTo(way === 3 || way === 1 ? 1e9 : -1e9);
  return out;
}

/** Where each stage's camera starts (`$84-$87` on the stage's first frame of play, stage-info.ts). */
export const STARTS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: 25 * 240 },
  3: { x: 0, y: 0 },
  4: { x: 0, y: 2 * 240 },
  5: { x: 0, y: 0 },
  6: { x: 5 * 256, y: 240 },
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const { readFileSync, existsSync } = await import('node:fs');
  const seen = existsSync('out/levels/looks.json') ? JSON.parse(readFileSync('out/levels/looks.json', 'utf8')) : {};
  const hx = (n: number) => n.toString(16).padStart(2, '0');
  for (const s of STAGES) {
    const list = events(s);
    console.log(`stage ${s.n}: ${list.length} records`);
    for (const e of list)
      if (e.type === 2 || e.type === 3 || e.type === 6)
        console.log(`  $${e.at.toString(16)} at ${hx(e.position >> 8)}:${hx(e.position & 0xff)} ${['', '', 'palette set', 'bank set', '', '', 'way', ''][e.type]} ${hx(e.bytes[3])}`);
    const looks = looksOf(s, STARTS[s.n]);
    let same = 0;
    let differ = 0;
    for (const [k, v] of Object.entries(looks)) {
      const r = seen[s.n]?.[k];
      if (!r) continue;
      if (r.chr === v.chr && r.palette.every((c: number, i: number) => c === v.palette[i])) same++;
      else {
        differ++;
        console.log(`  screen ${k}: events ${v.chr.toString(16)} ${v.palette.map(hx).join('')}, run ${r.chr.toString(16)} ${r.palette.map(hx).join('')}`);
      }
    }
    console.log(`  ${Object.keys(looks).length} screens given a look; against the runs: ${same} same, ${differ} differ`);
  }
}
