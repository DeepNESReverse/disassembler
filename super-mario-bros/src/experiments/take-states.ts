// The packed run's state on frames (take-pack.ts layout): the world shown (0 none) and the frame's
// place on the map, to see what the page is given between levels.
//   node --experimental-strip-types --no-warnings src/experiments/take-states.ts 19000 19300 [step]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const [from, to, step = 10] = process.argv.slice(2).map(Number);
const data = gunzipSync(readFileSync('out/levels/take.bin.gz'));
const frames = data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] << 24);
const size = data[8] | (data[9] << 8);
const s = new Uint8Array(size);
let o = 10;
for (let f = 1; f <= frames && f <= to; f++) {
  const count = data[o] | (data[o + 1] << 8);
  o += 2;
  for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
  o += 2 + 2 * (data[o] | (data[o + 1] << 8));
  if (f >= from && (f - from) % step === 0) console.log(`frame ${f}: world ${s[0]} at ${s[2] | (s[3] << 8)},${s[4] | (s[5] << 8)} mask $${s[7].toString(16)}`);
}
