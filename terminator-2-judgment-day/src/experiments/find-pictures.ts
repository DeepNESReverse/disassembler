// Still pictures in a stretch of the run: frames where the first nametable has many tiles used once (a drawn
// picture, not a level's repeated blocks), with the banks and the palette RAM ($0100-$011F) then.
//   node --experimental-strip-types --no-warnings src/experiments/find-pictures.ts from to [min unique]
import { Run } from '../run.ts';
const [a, b, min] = [Number(process.argv[2]), Number(process.argv[3]), Number(process.argv[4] ?? 80)];
const run = new Run(); run.to(a);
let last = '';
for (let f = a; f <= b; f++) {
  run.to(f);
  const s = (run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } }).snapshot();
  const uses = new Map<number, number>();
  for (let i = 0; i < 960; i++) uses.set(s.nametables[i], (uses.get(s.nametables[i]) ?? 0) + 1);
  const once = [...uses.values()].filter((n) => n === 1).length;
  const r = run.m.ram;
  const k = once >= min ? `${once} unique, banks ${Array.from(r.subarray(0xb1, 0xb7), (v) => v.toString(16)).join(' ')}, palette ${Array.from(r.subarray(0x120, 0x130), (v) => v.toString(16)).join(' ')}, D1 ${r[0xd1]}` : '';
  if (k !== last) { console.log(f, k || '-'); last = k; }
}
