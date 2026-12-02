// A fresh run of fceux/route.fm2 from power-on: the level per frame, the exit of level 5 and the least energy after the cheat comes on (STATUS §5).
import { Run } from '../run.ts';
const run = new Run();
let last = -1, minE = 1e9;
for (let f = 0; f < run.pads.length - 1; f++) {
  run.to(f);
  const r = run.m.ram, lv = r[0x74], e = r[0xd8] | (r[0xd9] << 8);
  if (lv !== last) { console.log(`frame ${f}: level ${lv} map ${r[0x72] + 1} energy ${e} ceiling ${r[0xda] | (r[0xdb] << 8)}`); last = lv; }
  if (f > 10400) minE = Math.min(minE, e);
  if (r[0x75] & 0x80 && f > 20300) { console.log(`exit flag on frame ${f}`); break; }
}
console.log('min energy after 10400 (start of frame value):', minE);
