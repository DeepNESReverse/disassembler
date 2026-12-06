/**
 * Which RAM cells follow the hero? Prints the camera (check.ts' cameraX) and candidate cells at the
 * given frames, with the first sprites of OAM ($0700 page, sent by $4014).
 *   node --experimental-strip-types --no-warnings src/experiments/hero-cells.ts <frame> …
 */
import { Run } from '../../libs/kit/src/run.ts';
import { cameraX, FIELD_TOP } from '../check.ts';
const run = new Run();
const h = (v: number) => v.toString(16).padStart(2, '0');
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const r = run.m.ram;
  const x = cameraX(run.m.lineX[FIELD_TOP], r[0x28]);
  const row = (a: number) => Array.from({ length: 16 }, (_, i) => h(r[a + i])).join(' ');
  console.log(`f${f} cam ${x} $28 ${r[0x28]} $26 ${h(r[0x26])} $27 ${h(r[0x27])}`);
  for (const a of [0x380, 0x390, 0x3a0, 0x3d0]) console.log(`  ${a.toString(16)}: ${row(a)}`);
  console.log(`  oam: ${Array.from({ length: 8 }, (_, i) => `${r[0x700 + i * 4]},${r[0x703 + i * 4]}`).join(' ')}`);
}
