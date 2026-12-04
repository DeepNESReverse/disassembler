/**
 * The maps the page shows (its levels), in the game's order (STATUS §4): the six stages by their
 * number, named as the card before each names it ("STAGE 4", drawn from bank `$18000` with the lives
 * left under it: frame 21 872 of the timed run). Stage 3's boss room (the layout's screens 25-26,
 * drawn in place of 23-24 when the gorilla comes) is a piece of its own, under the stage's strip at
 * the place it stands in for.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json + the pictures
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { STAGES, decode, type Field } from './level.ts';
import { draw } from './render.ts';

export interface Piece {
  id: string;
  label: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface PageLevel {
  n: number;
  /** As the stage's card writes it. */
  label: string;
  stage: number;
  w: number;
  h: number;
  pieces: Piece[];
}

/** A part of a field's picture: screens `c0..c1-1` across, all rows. */
function crop(f: Field, px: Uint32Array, c0: number, c1: number): Uint32Array {
  const W = f.width * 8;
  const w = (c1 - c0) * 256;
  const h = f.height * 8;
  const out = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) out.set(px.subarray(y * W + c0 * 256, y * W + c0 * 256 + w), y * w);
  return out;
}

/** Stage 3's room: a gap of 16 px under the strip, at screen 23. */
const ROOM_GAP = 16;

export const LEVELS: PageLevel[] = STAGES.map((s) => {
  const label = `Stage ${s.n}`;
  const w = s.cols * 256;
  const h = s.rows * 240;
  const pieces: Piece[] = [{ id: `stage-${s.n}`, label, src: `stage-${s.n}.png`, x: 0, y: 0, w, h }];
  if (s.n !== 3) return { n: s.n, label, stage: s.n, w, h, pieces };
  pieces.push({ id: 'stage-3-room', label: 'Stage 3 — the boss room', src: 'stage-3-room.png', x: 23 * 256, y: h + ROOM_GAP, w: 512, h: 240 });
  return { n: s.n, label, stage: s.n, w, h: h + ROOM_GAP + 240, pieces };
});

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const looks = existsSync('out/levels/looks.json') ? JSON.parse(readFileSync('out/levels/looks.json', 'utf8')) : null;
  for (const s of STAGES) {
    const f = decode(s);
    const px = draw(f, looks);
    if (s.n === 3) {
      writeFileSync('out/levels/stage-3.png', encodePng(crop(f, px, 0, s.cols), s.cols * 256, 240, 1));
      writeFileSync('out/levels/stage-3-room.png', encodePng(crop(f, px, s.cols, s.cols + 2), 512, 240, 1));
    } else writeFileSync(`out/levels/stage-${s.n}.png`, encodePng(px, f.width * 8, f.height * 8, 1));
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
  for (const l of LEVELS) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} piece(s)`);
}
