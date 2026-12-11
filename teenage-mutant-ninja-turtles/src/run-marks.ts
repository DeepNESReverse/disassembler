/**
 * The marks on the Run page's slider (the user, 2026-12-11: "засечки на полосу прогресса, как в
 * Скалолазе — видно, когда заходит в здание, в канализацию, в технодроме переход между комнатами"):
 * the run's spans (each area's first to last frame on its maps, as the page's adapter counts them)
 * and every frame the run comes onto another map of the area — the street, a sewer, a building's
 * room, the Technodrome's next room. Read off the take (take.bin.gz) by the page's own rule: the
 * field on (the take's flag, the picture lit), the frame's place (the camera, MAP) inside a piece.
 * A change counts when the new map holds for HOLD field frames (a flicker as a door turns is none).
 *
 *   node src/run-marks.ts   → out/levels/run-marks.json { spans: [[n, first, last]], marks: [[frame, n, piece]] }
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { litOf } from './maps-run/shown.js';

const repo = resolve(import.meta.dirname, '..');
const levels = resolve(repo, 'out/levels');
const MAP = 88, PAL = 352, FIELD_H = 192, HOLD = 20;

type Piece = { id: string; x: number; y: number; w: number; h: number };
const maps = JSON.parse(readFileSync(resolve(levels, 'maps.json'), 'utf8')).levels as { n: number; pieces: Piece[] }[];

const take = gunzipSync(readFileSync(resolve(levels, 'take.bin.gz')));
const frames = take.readUInt32LE(4) + 1, size = take.readUInt16LE(8);
const s = new Uint8Array(size);
const level = new Uint8Array(frames), field = new Uint8Array(frames);
const piece: (string | null)[] = new Array(frames).fill(null);
const i16 = (lo: number, hi: number) => (((hi << 8) | lo) << 16) >> 16;
for (let f = 0, o = 10; f < frames; f++) {
  const count = take.readUInt16LE(o);
  o += 2;
  for (let k = 0; k < count; k++, o += 3) s[take.readUInt16LE(o)] = take[o + 2];
  o += 2 + 2 * take.readUInt16LE(o);
  level[f] = s[0];
  field[f] = s[1] && litOf(s[7], s.subarray(PAL, PAL + 16)) ? 1 : 0;
  if (!field[f] || !s[0]) continue;
  const cx = i16(s[MAP], s[MAP + 1]) + 128, cy = i16(s[MAP + 2], s[MAP + 3]) + FIELD_H / 2;
  piece[f] = maps[s[0] - 1]?.pieces.find((p) => cx >= p.x && cx < p.x + p.w && cy >= p.y && cy < p.y + p.h)?.id ?? null;
}

// The spans: as the page's adapter (src/play/player.js, run.load) has them.
const first = new Map<number, number>(), last = new Map<number, number>();
for (let f = 1; f < frames; f++) {
  if (!field[f] || !level[f]) continue;
  if (!first.has(level[f])) first.set(level[f], f);
  last.set(level[f], f);
}
const spans = [...first].map(([n, a]) => [n, a, last.get(n)!]).sort((p, q) => p[1] - q[1]);

// The marks: each span's first map at its start, then each map held HOLD field frames.
const marks: [number, number, string][] = [];
for (const [n, a, b] of spans) {
  let cur: string | null = null;
  for (let f = a; f <= b; f++) {
    const p = piece[f];
    if (!p || p === cur || level[f] !== n) continue;
    let held = 0;
    for (let g = f; g <= b && held < HOLD; g++) if (field[g]) { if (piece[g] !== p) break; held++; }
    if (held < HOLD) continue;
    marks.push([f, n, p]);
    cur = p;
  }
}
writeFileSync(resolve(levels, 'run-marks.json'), JSON.stringify({ spans, marks }) + '\n');
for (const [n, a, b] of spans) console.log(`${n}: ${a}-${b}, ${marks.filter((m) => m[1] === n).map((m) => m[2]).join(' → ')}`);
