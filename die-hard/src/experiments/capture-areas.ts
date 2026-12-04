/**
 * Which RAM cell holds the floor the HUD shows (34, 33, 32 … in its top-left corner)? Cells whose
 * value in the FCEUX capture is a one-to-one function of the floor read off the run's pictures;
 * with a cell given, every change of it over the capture, frame by frame. `$0065` = floor − 29.
 *   node --experimental-strip-types --no-warnings src/experiments/capture-areas.ts [cell hex]
 */
import { readCapture } from '../capture.ts';

// Movie frame → the floor the HUD shows (runs/sheet, a picture every 240 frames; the frames
// between floors left out).
const SEEN: [number, number][] = [
  [240, 34], [480, 33], [720, 33], [960, 33], [1200, 32], [1440, 33], [2160, 33], [2400, 32],
  [2640, 33], [2880, 32], [3120, 33], [3600, 31], [3840, 31], [4080, 32], [4320, 33], [4560, 34],
  [4800, 35], [5040, 35], [5280, 35], [5520, 35],
];
const want = process.argv[2] ? parseInt(process.argv[2], 16) : -1;
const at = new Map(SEEN);
// Per cell, the value seen for each floor; a cell is the floor's when every floor has one value
// and no two floors share it.
const seen = Array.from({ length: 0x800 }, () => new Map<number, number>());
const bad = new Array(0x800).fill(false);
let prev = -1;
for (const c of readCapture()) {
  if (want >= 0) {
    if (c.ram[want] !== prev) console.log(`frame ${c.frame}: $${want.toString(16)} = ${c.ram[want]} ($${c.ram[want].toString(16)})`);
    prev = c.ram[want];
    continue;
  }
  const floor = at.get(c.frame);
  if (floor === undefined) continue;
  for (let a = 0; a < 0x800; a++) {
    const v = seen[a].get(floor);
    if (v === undefined) seen[a].set(floor, c.ram[a]);
    else if (v !== c.ram[a]) bad[a] = true;
  }
}
if (want < 0) {
  for (let a = 0; a < 0x800; a++) {
    const vals = [...seen[a].values()];
    if (bad[a] || new Set(vals).size !== vals.length) continue;
    const pairs = [...seen[a]].sort((x, y) => x[0] - y[0]).map(([f, v]) => `${f}:${v}`);
    console.log(`$${a.toString(16).padStart(4, '0')}  ${pairs.join(' ')}`);
  }
}
