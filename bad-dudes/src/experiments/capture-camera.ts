/**
 * The camera through a level from the FCEUX capture: on each change of the limits $89/$8A, and every
 * `step` frames, the camera X ($0203:$0202), the vertical scroll $74 and the screen index $05
 * (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/capture-camera.ts <level> [step]
 */
import { readCapture } from '../capture.ts';

const [level, step = 120] = process.argv.slice(2).map(Number);
let last = '';
const out: string[] = [];
for (const c of readCapture()) {
  const r = c.ram;
  if (r[0x2c0] !== level) continue;
  const lim = `${r[0x89]}/${r[0x8a]}`;
  if (lim !== last || c.frame % step === 0) {
    out.push(`${lim !== last ? "\n[" + lim + "] " : ""}${c.frame}:${(r[0x203] << 8) | r[0x202]},${r[0x74]},d8=${r[0x4d8]},d9=${r[0x4d9]}`);
    last = lim;
  }
}
console.log(out.join(' '));
