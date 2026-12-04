// The capture's course: every frame the area cell $A6 (the index `$C7D0` sets an area up by:
// `$C6F2,X` its tile set, `$C6DB,X` its map) changes in FCEUX's RAM, and the lag frames.
//   node --experimental-strip-types --no-warnings src/experiments/capture-areas.ts
import { readCapture } from '../capture.ts';
let last = -1, lag = 0, n = 0;
for (const c of readCapture()) {
  n++;
  if (c.lagged) lag++;
  const a = c.ram[0xa6], tiles = c.ram[0xa7], map = c.ram[0xa9];
  const key = (a << 16) | (tiles << 8) | map;
  if (key !== last) console.log(`frame ${c.frame}: $A6 = ${a}  tiles $A7 = ${tiles}  map $A9 = ${map}`);
  last = key;
}
console.log(`${n} frames, ${lag} lagged`);
