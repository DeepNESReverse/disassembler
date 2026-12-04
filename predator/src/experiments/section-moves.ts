/**
 * Where the hero leaves one section of a stage and comes into the next on the run (STATUS §8): the
 * last frame in play on the section (`$0511` = 2) and the first on the next, with the camera
 * `$16:$15`, the hero's place on the screen (`$EE`, `$EF`) and so on the section (camera + `$EE`).
 *   node --experimental-strip-types --no-warnings src/experiments/section-moves.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
let last: { f: number; stage: number; sec: number; cam: number; ee: number; ef: number } | null = null;
let pending: typeof last = null;
for (let f = 1; f <= 48619; f++) {
  run.to(f);
  const r = m.ram;
  if (r[0x511] !== 2 || r[0x0d] & 0x80) continue;
  const now = { f, stage: r[0x0d], sec: r[0x17], cam: r[0x15] | (r[0x16] << 8), ee: r[0xee], ef: r[0xef] };
  if (last && last.stage === now.stage && last.sec !== now.sec) {
    console.log(
      `stage ${now.stage + 1}: section ${last.sec + 1} → ${now.sec + 1}  out f${last.f} cam ${last.cam} hero ${last.cam + last.ee},${last.ef}` +
        `  in f${now.f} cam ${now.cam} hero ${now.cam + now.ee},${now.ef}`,
    );
  }
  last = now;
}
