/** Probe: the area pointers ($B2/$B3 map, $B6/$B7 attributes, $74 + $01A6 metatiles) and the camera ($13/$14) over the run. */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
const frames = process.argv.slice(2).map(Number);
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
for (const f of frames) {
  run.to(f);
  const r = run.m.ram;
  console.log(f, 'map', h(r[0xb3]) + h(r[0xb2]), 'attr', h(r[0xb7]) + h(r[0xb6]), 'mtbank', r[0x74], 'mt', h(r[0x1a7]) + h(r[0x1a6]), 'cam $13/$14', r[0x13], r[0x14], 'x', run.m.lineX[100], '$12', r[0x12], '$03', r[3], '$80', h(r[0x80]), 'A4', r[0xa4]);
}
