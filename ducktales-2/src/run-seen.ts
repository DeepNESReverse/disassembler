/**
 * What of each map the run never shows (STATUS §9): the field's window over the map on every frame the
 * take shows (out/levels/take.bin.gz, src/take-pack.ts: the field from line 51, 256 × 189), joined per
 * level; every 16 × 16 cell of a room of the grid that no frame covered is "never seen by the run",
 * merged into boxes row by row → out/levels/unseen.json { levels: { <page level>: [[x, y, w, h], …] } }.
 *   node --experimental-strip-types --no-warnings src/run-seen.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { COLS, ROWS, ROOM_H, LEVELS, level } from './level.ts';
import { MAP } from './take-pack-layout.ts';

const data = gunzipSync(readFileSync('out/levels/take.bin.gz'));
const frames = data.readUInt32LE(4);
const size = data.readUInt16LE(8);
const state = new Uint8Array(size);
const W = (COLS * 256) / 16;
const H = (ROWS * ROOM_H) / 16;
const seen = Array.from({ length: LEVELS + 1 }, () => new Uint8Array(W * H));
const i16 = (lo: number, hi: number) => (((hi << 8) | lo) << 16) >> 16;
let o = 10;
for (let f = 0; f <= frames; f++) {
  const count = data.readUInt16LE(o);
  o += 2;
  for (let k = 0; k < count; k++, o += 3) state[data.readUInt16LE(o)] = data[o + 2];
  o += 2 + 2 * data.readUInt16LE(o);
  if (!state[1] || !state[0]) continue;
  const x = i16(state[MAP], state[MAP + 1]);
  const y = i16(state[MAP + 2], state[MAP + 3]);
  const s = seen[state[0]];
  for (let cy = Math.max(0, Math.floor(y / 16)); cy <= Math.min(H - 1, Math.floor((y + 188) / 16)); cy++)
    for (let cx = Math.max(0, Math.floor(x / 16)); cx <= Math.min(W - 1, Math.floor((x + 255) / 16)); cx++) s[cy * W + cx] = 1;
}
const out: Record<number, number[][]> = {};
for (let l = 0; l < LEVELS; l++) {
  const lv = level(l);
  const s = seen[l + 1];
  const boxes: number[][] = [];
  let unseen = 0;
  let all = 0;
  for (let cy = 0; cy < H; cy++) {
    let run = -1;
    for (let cx = 0; cx <= W; cx++) {
      const room = cx < W ? lv.grid[Math.floor((cy * 16) / ROOM_H) * COLS + Math.floor(cx / 16)] : 0;
      if (room && cx < W) all++;
      const hole = cx < W && room && !s[cy * W + cx];
      if (hole) unseen++;
      if (hole && run < 0) run = cx;
      if (!hole && run >= 0) {
        boxes.push([run * 16, cy * 16, (cx - run) * 16, 16]);
        run = -1;
      }
    }
  }
  // Join boxes of the same columns on consecutive rows.
  const merged: number[][] = [];
  for (const b of boxes) {
    const up = merged.find((m) => m[0] === b[0] && m[2] === b[2] && m[1] + m[3] === b[1]);
    if (up) up[3] += 16;
    else merged.push([...b]);
  }
  out[l + 1] = merged;
  console.log(`level ${l} ${lv.name}: ${unseen} of ${all} cells never on screen in the run (${((100 * unseen) / all).toFixed(1)} %), ${merged.length} boxes`);
}
writeFileSync('out/levels/unseen.json', JSON.stringify({ levels: out }) + '\n');
