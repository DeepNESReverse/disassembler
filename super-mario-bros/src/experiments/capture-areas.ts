// The capture's course: every frame the world/level cells $075F/$075C, the area $0760 or the mode
// $0770 change in FCEUX's RAM, and the lag frames. The cells' meaning is proved by the run itself:
// the world and level counted here are the ones the TAS plays, 1-1 to 8-4 in order (STATUS §2).
//   node --experimental-strip-types --no-warnings src/experiments/capture-areas.ts [capture]
import { readCapture } from '../capture.ts';
const cells = [0x75f, 0x75c, 0x760, 0x770];
let last = '', lag = 0, n = 0, end = 0;
for (const c of readCapture(process.argv[2])) {
  n++;
  end = c.frame;
  if (c.lagged) lag++;
  const now = cells.map((a) => c.ram[a]).join(',');
  if (now !== last) {
    const [w, l, a, mode] = cells.map((x) => c.ram[x]);
    console.log(`frame ${c.frame}: world ${w + 1}-${l + 1} area ${a} mode ${mode}`);
  }
  last = now;
}
console.log(`${n} frames, last ${end}, ${lag} lagged`);
