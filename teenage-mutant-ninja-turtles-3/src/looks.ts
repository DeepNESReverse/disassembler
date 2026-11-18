/**
 * The background's look (its four 1 KB CHR slots on line 100 and the palette) along each area, as
 * the run shows it: an area's event list (`$FC02` + 2 × area, `$FB4E`-`$FC01`, STATUS §4) changes
 * the CHR banks (event type 1, `$FD44`) and the palette (type 2) as the camera's x passes points,
 * so one area can need several looks (the beach and the pier of area 0). Recorded once over the
 * whole run -> out/levels/looks.json: per area, per 8 px of camera x, the look seen there on the
 * most frames (not a fade's, not a flash's).
 * `lookFor(area, x)` gives the look for a world column x: the one the camera had with x mid-screen
 * (the nearest recorded).
 *   node --experimental-strip-types --no-warnings src/looks.ts      (records; about the run's length)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { area, cameraOf } from './level.ts';

export interface Look {
  slots: number[];
  palette: number[];
  /** Frames the camera spent at this spot (all looks). */
  frames?: number;
}

/** How many spots (8 px of camera x each) either side lookFor weighs. */
const NEAR = 4;

const FILE = new URL('../out/levels/looks.json', import.meta.url).pathname;
type Looks = Record<number, Record<number, Look>>;
let cache: Looks | null = null;

export function looks(): Looks {
  if (!cache) cache = JSON.parse(readFileSync(FILE, 'utf8')) as Looks;
  return cache;
}

/**
 * The look for world column x of area n (the camera's x was x - 128 then): of the spots within
 * `NEAR` (8 px each) of that, the look the camera saw on the most frames (a spot it only passes
 * can carry a flash or the next part's banks: the hall's x 3 200, seen from camera 3 072); with no
 * spot that near, the nearest spot's.
 */
export function lookFor(n: number, x: number): Look {
  const byX = looks()[n];
  const want = Math.max(0, x - 128) >> 3;
  const votes = new Map<string, { look: Look; frames: number }>();
  for (let k = want - NEAR; k <= want + NEAR; k++) {
    const l = byX[k];
    if (!l) continue;
    const key = l.slots.join(',') + '|' + l.palette.join(',');
    const v = votes.get(key) ?? { look: l, frames: 0 };
    v.frames += l.frames ?? 1;
    votes.set(key, v);
  }
  let best: Look | null = [...votes.values()].sort((p, q) => q.frames - p.frames)[0]?.look ?? null;
  let bestD = Infinity;
  if (!best)
    for (const k in byX) {
      const d = Math.abs(Number(k) - want);
      if (d < bestD) {
        bestD = d;
        best = byX[k];
      }
    }
  if (!best) throw new Error(`no look recorded for area ${n}`);
  return best;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const m = run.m;
  const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number };
  let slots: number[] = [];
  const scanline = ppu.scanline.bind(ppu);
  ppu.scanline = (l) => {
    scanline(l);
    if (l === 100) {
      const base = ppu.ctrl & 0x10 ? 0x1000 : 0;
      slots = [0, 1, 2, 3].map((i) => m.nes.mapper.chrAt!(base + i * 0x400));
    }
  };
  const out: Looks = {};
  const counts: Record<number, Record<number, Map<string, number>>> = {};
  const end = run.pads.length - 1;
  let prev = m.ram.slice();
  for (let f = 1; f <= end; f++) {
    run.to(f);
    const n = prev[0x58];
    // In play only: the area unchanged and the picture on (PPUMASK on line 100).
    // A fade (the background palette nearly all $0F, black) is not the area's look.
    const dark = [...m.ppu.palette.subarray(0, 16)].filter((c) => c === 0x0f).length >= 13;
    if (n === m.ram[0x58] && m.lineMask[100] & 0x08 && slots.length && !dark) {
      const x = cameraOf(area(n), prev).x >> 3;
      const k = JSON.stringify({ slots, palette: [...m.ppu.palette] });
      counts[n] ??= {};
      counts[n][x] ??= new Map();
      counts[n][x].set(k, (counts[n][x].get(k) ?? 0) + 1);
    }
    prev = m.ram.slice();
    if (f % 10000 === 0) console.log(`frame ${f}`);
  }
  for (const n in counts) {
    out[n] = {};
    for (const x in counts[n]) {
      const all = [...counts[n][x]];
      out[n][x] = { ...(JSON.parse(all.sort((p, q) => q[1] - p[1])[0][0]) as Look), frames: all.reduce((t, [, c]) => t + c, 0) };
    }
  }
  if (!existsSync('out/levels')) mkdirSync('out/levels', { recursive: true });
  writeFileSync(FILE, JSON.stringify(out));
  for (const n in out) {
    const kinds = new Set(Object.values(out[n]).map((l) => l.slots.join(',') + '|' + l.palette.join(',')));
    console.log(`area ${n}: ${Object.keys(out[n]).length} camera spots, ${kinds.size} looks`);
  }
}
