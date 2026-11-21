// §39: the T-800's jumps — screen y of his feet per frame from a jump's start ($E8 = 2) to its landing, the least y
// (the top) and how long. node --experimental-strip-types --no-warnings src/experiments/jump-height.ts from to
import { Run } from '../run.ts';
const [a, b] = process.argv.slice(2).map(Number);
const run = new Run(); const r = run.m.ram;
if (process.env.SPEED) run.m.hooks.exec = (pc) => { if (pc === 0x99ee && run.m.peek(0x99ed) === 0xfc) run.m.cpu.a = Number(process.env.SPEED); };
run.to(a);
let start = -1, y0 = 0, top = 999;
for (let f = a; f <= b; f++) {
  run.to(f);
  const y = (r[0x447] | (r[0x448] << 8)) - (r[0xc6] | (r[0xc7] << 8));
  if (r[0xe8] === 2 && start < 0) { start = f; y0 = y; top = y; }
  if (start >= 0) { top = Math.min(top, y); if (r[0xe8] !== 2) { console.log(`jump ${start}-${f}: ${f - start} frames, ${y0 - top} px up`); start = -1; } }
}
