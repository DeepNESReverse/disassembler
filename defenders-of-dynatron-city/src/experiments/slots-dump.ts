/**
 * Probe: RAM `$0300-$07FF` as rows of 32 (one byte per slot), at given frames.
 *   node --experimental-strip-types --no-warnings src/experiments/slots-dump.ts <frame> … [--rows 03,06,07]
 */
import { Run } from '../../libs/kit/src/run.ts';
const args = process.argv.slice(2);
const frames = args.filter((a) => !a.startsWith('--') && !a.includes(',')).map(Number);
const run = new Run();
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
for (const f of frames) {
  run.to(f);
  const r = run.m.ram;
  console.log(`frame ${f} $80=${h(r[0x80])} cam ${r[0x14]}:${r[0x13]}`);
  for (let a = 0x300; a < 0x800; a += 0x20) console.log(h(a, 4), [...r.subarray(a, a + 32)].map((b) => h(b)).join(' '));
}
