/**
 * The maps the page shows (its levels): one a round, in the game's order (STATUS §2), its three parts
 * laid left to right with a gap, each drawn whole from the cartridge (render.ts) with the palette the
 * PPU holds on a frame of it (render.ts `LOOK`):
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/<n>.png, maps.json
 *
 * The names are the round card's (the map of Metro City the game shows before each round, its dot on
 * SLUM, RIVERSIDE, OLD TOWN, FACTORY, BAYAREA in rounds 1-5: `src/experiments/run-stills.ts 380 5400
 * 12700 17200 23600`). A column the run never shows (seen.ts: only each part's first, under the 8 px the
 * PPU hides) is drawn dimmed.
 *
 * Each part is also its own picture (out/levels/piece-<nn>.png) for the workshop's seams: the parts of a
 * round lie side by side, each but the second glued to the one before it (the first moves alone), and
 * the user may move one by eye on the page
 * (its "seams" switch, src/play/player.js → POST /joins, after Cliffhanger's and Jackie Chan's):
 * data/joins-user.json, per part id the shift { dx, dy } added to where the row put it — the parts
 * glued after it move along. The palettes the parts are drawn with are kept in out/levels/looks.json
 * (the run to the LOOK frames is slow), so laying the rounds anew takes a moment.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { Run } from './run.ts';
import { ROWS, partOf } from './level.ts';
import { LOOK, drawPart } from './render.ts';
import type { Seen } from './seen.ts';

export const ROUND_MAPS: { n: number; label: string; parts: number[] }[] = [
  { n: 1, label: 'Round 1 — Slum', parts: [0, 1, 2] },
  { n: 2, label: 'Round 2 — Riverside', parts: [3, 4, 5] },
  { n: 3, label: 'Round 3 — Old Town', parts: [6, 7, 8] },
  { n: 4, label: 'Round 4 — Factory', parts: [9, 10, 11] },
  { n: 5, label: 'Round 5 — Bay Area', parts: [12, 13, 14] },
];

export const roundOf = (part: number) => ROUND_MAPS.find((m) => m.parts.includes(part)) ?? ROUND_MAPS[0];

export interface Piece {
  /** The part as two hex digits (`$67`): the seams' key. */
  id: string;
  /** Round-part, as the game's status bar counts them (1-1 … 5-3). */
  label: string;
  part: number;
  /** Its own picture (the seams' editor moves it). */
  src: string;
  /** Where the part lies on the round's picture. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The part before it in the round (moving that one moves this one), null for the first. */
  gluedTo: string | null;
  /** The user's shift of it, set by eye on the page (data/joins-user.json). */
  user: { dx: number; dy: number } | null;
}

export const GAP = 16;
export const idOf = (part: number) => part.toString(16).padStart(2, '0');

/** The seams set by eye on the workshop's page: per part id the shift added to the row's place. */
export const USER_JOINS: Record<string, { dx: number; dy: number }> = existsSync('data/joins-user.json')
  ? JSON.parse(readFileSync('data/joins-user.json', 'utf8'))
  : {};

/**
 * The parts of each round: left to right with a GAP, the first moved by its own shift alone, the others by
 * theirs and every shift of the parts between the first and them (glued on); the round then moved so that
 * nothing lies left of or above 0 (a round moved down or right keeps the room above or left of it).
 */
export function pieces(): Map<number, Piece[]> {
  const out = new Map<number, Piece[]>();
  for (const r of ROUND_MAPS) {
    let x = 0, dx = 0, dy = 0;
    const list: Piece[] = [];
    r.parts.forEach((part, k) => {
      const w = partOf(part).screens.length * 256;
      const id = idOf(part);
      const user = USER_JOINS[id] ?? null;
      // The first part moves alone (carrying the rest would move the whole round, the seams as they were).
      const own = user ?? { dx: 0, dy: 0 };
      if (k) (dx += own.dx), (dy += own.dy);
      const at = k ? { x: x + dx, y: dy } : { x: own.dx, y: own.dy };
      list.push({ id, label: `${r.n}-${k + 1}`, part, src: `piece-${String(part).padStart(2, '0')}.png`, ...at, w, h: ROWS * 8, gluedTo: k > 1 ? idOf(r.parts[k - 1]) : null, user });
      x += w + GAP;
    });
    const ox = Math.min(0, ...list.map((p) => p.x)), oy = Math.min(0, ...list.map((p) => p.y));
    for (const p of list) (p.x -= ox), (p.y -= oy);
    out.set(r.n, list);
  }
  return out;
}

/** The background palettes the parts are drawn with: the PPU's on the LOOK frames, kept once run. */
function looks(): number[][] {
  const file = 'out/levels/looks.json';
  if (existsSync(file)) {
    const kept = JSON.parse(readFileSync(file, 'utf8')) as { look: number[]; palettes: number[][] };
    if (kept.look.join() === LOOK.join()) return kept.palettes;
  }
  const run = new Run();
  const palettes = LOOK.map((f) => (run.to(f), [...run.m.ppu.palette.slice(0, 16)]));
  writeFileSync(file, JSON.stringify({ look: LOOK, palettes }) + '\n');
  return palettes;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = pieces();
  const seen: Seen[] = JSON.parse(readFileSync('out/levels/seen.json', 'utf8'));
  const levels = [];
  const palettes = looks();
  /** A part as the maps show it: the columns the run never shows dimmed to a third. */
  const drawn = new Map<number, { pixels: Uint32Array; width: number }>();
  for (let part = 0; part < LOOK.length; part++) {
    const pic = drawPart(partOf(part), Uint8Array.from(palettes[part]));
    const mask = seen.find((v) => v.part === part)?.mask ?? '';
    const w = partOf(part).screens.length * 256, h = ROWS * 8;
    const pixels = new Uint32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let c = pic.pixels[y * pic.width + x];
        if (c <= 0xffffff && mask[x >> 3] !== '1') {
          // Never shown in the run (pixels are 0xRRGGBB, above that clear).
          const rr = ((c >> 16) & 0xff) / 3, g = ((c >> 8) & 0xff) / 3, b = (c & 0xff) / 3;
          c = (rr << 16) | (g << 8) | b;
        }
        pixels[y * w + x] = c;
      }
    drawn.set(part, { pixels, width: w });
    writeFileSync(`out/levels/piece-${String(part).padStart(2, '0')}.png`, encodePng(pixels, w, h, 1));
  }
  for (const r of ROUND_MAPS) {
    const list = all.get(r.n)!;
    const w = Math.max(...list.map((p) => p.x + p.w));
    const h = Math.max(...list.map((p) => p.y + p.h));
    const pixels = new Uint32Array(w * h).fill(0x1000000);
    for (const p of list) {
      const pic = drawn.get(p.part)!;
      for (let y = 0; y < p.h; y++) pixels.set(pic.pixels.subarray(y * pic.width, y * pic.width + p.w), (p.y + y) * w + p.x);
    }
    writeFileSync(`out/levels/${r.n}.png`, encodePng(pixels, w, h, 1));
    levels.push({ n: r.n, label: r.label, src: `${r.n}.png`, w, h, pieces: list });
    const moved = list.filter((p) => p.user).map((p) => `${p.label} ${p.user!.dx},${p.user!.dy}`);
    console.log(`${r.n} ${r.label}: ${w} × ${h}, parts ${r.parts.join(', ')}${moved.length ? `; moved by hand: ${moved.join('; ')}` : ''}`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
}
