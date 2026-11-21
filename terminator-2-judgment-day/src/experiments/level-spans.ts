// The TAS's spans by area ($D1, the loaded header's area: 6 truck stop, 8 bar, 1 bike, 3/2/4 hospital, 5/7
// Cyberdyne, 0 steel mill), and the T-800's frame numbers seen in each.
//   node --experimental-strip-types --no-warnings src/experiments/level-spans.ts
import { Run } from '../run.ts';
const run = new Run(); const r = run.m.ram;
const end = run.pads.length;
let last = -1, start = 0; const frames = new Map<number, Set<number>>();
for (let f = 1; f < end; f++) {
  run.to(f);
  const d = r[0xd1];
  if (d !== last) { if (last >= 0) console.log(`$D1 ${last}: ${start}-${f - 1}`); last = d; start = f; }
  let s = frames.get(d); if (!s) frames.set(d, (s = new Set()));
  s.add(r[0x4a7] | (r[0x4a8] << 8));
}
console.log(`$D1 ${last}: ${start}-${end - 1}`);
for (const [d, s] of frames) console.log(`$D1 ${d} T-800 frames: ${[...s].sort((a, b) => a - b).map((v) => v.toString(16)).join(' ')}`);
