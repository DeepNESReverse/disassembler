/**
 * Do the camera cells (`$07:$08`, `$09:$0A`) and the NMI's scroll cells (`$84`, `$3E` bit 0, `$85`)
 * after frame f − 1 give the scroll the picture after frame f was drawn with (line 0)? On every play
 * frame (`$1A` = 7, `$37` <= 4, the background on) of a stretch; prints the first misses.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-cells.ts <from> <to>
 * The run: 12 740 play frames, the scroll cells off on 2 (5754, 6138), the camera off on 147.
 */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run(); const m = run.m;
const [a, b] = process.argv.slice(2).map(Number);
let bad = 0, n = 0, badCam = 0;
let prev = m.ram.slice();
run.to(a - 1); prev = m.ram.slice();
for (let f = a; f <= b; f++) {
  run.to(f);
  const r = prev;
  if (r[0x1a] === 7 && r[0x37] <= 4 && m.lineMask[120] & 8) {
    n++;
    const sx = r[0x84] | ((r[0x3e] & 1) << 8), sy = r[0x85];
    if (sx !== m.lineX[0] || sy !== m.lineY[0]) { bad++; if (bad < 5) console.log('scroll cells off', f, sx, sy, m.lineX[0], m.lineY[0]); }
    const cx = r[7] | (r[8] << 8), cy = r[9] | (r[10] << 8);
    if (cx % 512 !== m.lineX[0] || cy % 240 !== m.lineY[0]) { badCam++; if (badCam < 12) console.log('cam off', f, cx, cy, 'scroll', m.lineX[0], m.lineY[0]); }
  }
  prev = m.ram.slice();
}
console.log(n, 'frames; scroll cells off', bad, '; camera off', badCam);
