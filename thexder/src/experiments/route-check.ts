/** The written movie played back from power-on on a fresh run: the frames each level is left on. */
import { Run } from '../run.ts';
const run = new Run();
const m = run.m;
let level = 0;
for (let f = 0; f < run.pads.length + 10; f++) {
  run.to(f);
  if (m.ram[0x74] !== level) { console.log(`frame ${f}: level ${m.ram[0x74]} (map ${m.ram[0x72]})`); level = m.ram[0x74]; }
  if (m.ram[0x75] & 0x80 && !(run as unknown as { left?: number }).left) { console.log(`frame ${f}: exit of level ${m.ram[0x74]}`); (run as unknown as { left?: number }).left = f; }
  if (!(m.ram[0x75] & 0x80)) (run as unknown as { left?: number }).left = 0;
}
console.log(`movie ${run.pads.length} rows; at the end ${m.ram[0x3d].toString(16)},${m.ram[0x3c].toString(16)} energy ${m.ram[0xd8]}`);
