// §40: how long the title stands when left alone, and the RAM that counts it down — so the smoke can peak as the
// game cuts to "THE STORY". Pads off from the title's start (1012); the frames the title's banks are on ($B1 =
// $16, $B2 = $18); every RAM byte that only goes down (or only up) by one a frame over the title, and its value
// on the last title frame.
//   node --experimental-strip-types --no-warnings src/experiments/title-timer.ts [from to]   (the second title: 5400 7000)
import { Run } from '../run.ts';
import { titleOn } from '../screen/title-split.ts';

const run = new Run();
for (let f = 1012; f < run.pads.length; f++) run.pads[f] = 0;
let first = -1, last = -1;
const snaps: Uint8Array[] = [];
const [scanFrom, scanTo] = (process.argv.slice(2).length ? process.argv.slice(2) : ['900', '4000']).map(Number);
for (let f = scanFrom; f < scanTo; f++) {
  run.to(f);
  const on = titleOn(run.m.ram);
  if (on && first < 0) first = f;
  if (on) { last = f; snaps.push(run.m.ram.slice(0, 0x800)); }
  if (!on && first >= 0) break;
}
console.log(`title on frames ${first}-${last} (${last - first + 1} frames)`);
// Counters: bytes changing steadily over the title (by the same step every n frames).
const out: string[] = [];
for (let a = 0; a < 0x800; a++) {
  const v = snaps.map((s) => s[a]);
  const changes: number[] = [];
  for (let i = 1; i < v.length; i++) if (v[i] !== v[i - 1]) changes.push(i);
  if (changes.length < 3) continue;
  const diffs = new Set(changes.slice(1).map((c, i) => c - changes[i]));
  const steps = new Set(changes.map((c) => ((v[c] - v[c - 1]) + 256) % 256));
  if (diffs.size === 1 && steps.size === 1) out.push(`$${a.toString(16).padStart(4, '0')}: every ${[...diffs][0]} frames by ${[...steps][0] > 127 ? [...steps][0] - 256 : [...steps][0]}, ${v[0]} → ${v[v.length - 1]}`);
}
console.log(out.join('\n'));
