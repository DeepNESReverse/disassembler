/**
 * The object slots on given frames of stage n (entered as visit.ts does, the plane kept alive, no
 * shots): for each slot Y 1-23 in use (`$0300,Y` < $80), its kind `$0300,Y`, x `$0318,Y`, y `$0330,Y`,
 * health `$0554,Y` (what a shot takes down, `$82D4`) and state `$04E1,Y`.
 *
 *   node --experimental-strip-types --no-warnings src/experiments/object-slots.ts <n> <frame> … [--drain]
 *
 * Shows which objects a stage's end waits for (stage 5's bomber) and their health.
 */
import { intoStage } from '../visit.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';

const [n, ...frames] = positional().map(Number);
const run = intoStage(n, { drain: process.argv.includes('--drain') });
const r = run.m.ram;
const h = (v: number) => v.toString(16).toUpperCase().padStart(2, '0');
for (const f of frames) {
  run.to(f);
  const live: string[] = [];
  for (let y = 1; y <= 0x17; y++)
    if (r[0x300 + y] < 0x80)
      live.push(`  slot ${y}: kind ${h(r[0x300 + y])} x ${h(r[0x318 + y])} y ${h(r[0x330 + y])} health ${h(r[0x554 + y])} state ${h(r[0x4e1 + y])}`);
  console.log(`frame ${f}: camera $${h(r[0x28])}${h(r[0x27])}, ${live.length} objects\n${live.join('\n')}`);
}
