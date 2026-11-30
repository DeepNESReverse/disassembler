/**
 * The camera's way over the TAS, measured as walk.ts measures it (the plane x of line 120,
 * unwrapped), with the world number `$0044`, every `step` frames — to compare a walk with the run.
 *   node --experimental-strip-types --no-warnings src/experiments/tas-camera.ts <from> <to> [step]
 */
import { Run } from '../run.ts';

const [from, to, step = 100] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
let camera = 0;
let last = run.m.lineX[120];
const out: string[] = [];
while (run.frame < to) {
  run.to(run.frame + 1);
  const x = run.m.lineX[120];
  camera += ((x - last + 768) % 512) - 256;
  last = x;
  if ((run.frame - from) % step === 0) out.push(`${run.frame}:${camera}/w${run.m.ram[0x44]}`);
}
console.log(out.join(' '));
