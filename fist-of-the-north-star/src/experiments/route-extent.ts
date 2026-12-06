/**
 * Per stage ($00EE), the highest route index $0028 FCEUX's capture reaches, and on which frame:
 * where the stage's half-screen route ends in the TAS.
 *   node --experimental-strip-types --no-warnings src/experiments/route-extent.ts
 */
import { readCapture } from '../../libs/kit/src/capture.ts';
const best = new Map<number, [number, number, number]>();
const first = new Map<number, number>();
for (const { frame, ram } of readCapture('fceux/movie_capture.play.txt')) {
  const s = ram[0xee], r = ram[0x28];
  if (!first.has(s)) first.set(s, frame);
  if (frame < first.get(s)! + 60) continue; // the stage card still shows the last stage's index
  const b = best.get(s);
  if (!b) best.set(s, [r, frame, frame]);
  else { if (r > b[0]) { b[0] = r; b[1] = frame; } b[2] = frame; }
}
for (const [s, [r, f, last]] of [...best].sort((a, b) => a[0] - b[0])) console.log(`$EE ${s}: max $28 ${r} (0x${r.toString(16)}) at frame ${f}, last frame ${last}`);
