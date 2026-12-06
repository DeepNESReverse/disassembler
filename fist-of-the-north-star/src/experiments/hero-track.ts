/**
 * Candidate hero cells against the camera and OAM, frame by frame.
 *   node --experimental-strip-types --no-warnings src/experiments/hero-track.ts <from> <to> <step> <cell hex> …
 */
import { Run } from '../../libs/kit/src/run.ts';
const [from, to, step, ...cells] = process.argv.slice(2);
const run = new Run();
for (let f = Number(from); f <= Number(to); f += Number(step)) {
  run.to(f);
  const r = run.m.ram;
  const cam = r[0x26] | (r[0x27] << 8);
  const oam = Array.from({ length: 64 }, (_, i) => [r[0x700 + i * 4], r[0x703 + i * 4]]).filter(([y]) => y < 240);
  const xs = oam.map(([, x]) => x);
  console.log(`f${f} cam ${cam} ${cells.map((c) => `$${c}=${r[parseInt(c, 16)]}`).join(' ')} oam x ${Math.min(...xs)}-${Math.max(...xs)} y ${Math.min(...oam.map(([y]) => y))}-${Math.max(...oam.map(([y]) => y))} n${oam.length}`);
}
