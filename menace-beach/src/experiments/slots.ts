/**
 * The object slots as the run has them: for each slot 0-15, the byte at every 16-byte column of
 * zero page from $20 and of $0700-$07F0, at the movie frames given — to tell the hero from the
 * enemies and find what each column holds (x, y, the script, free = $FF in $90).
 *   node --experimental-strip-types --no-warnings src/experiments/slots.ts <frame> …
 */
import { Run } from '../run.ts';

const run = new Run();
const h = (v: number) => v.toString(16).padStart(2, '0');
const bases = [0x20, 0x30, 0x40, 0x50, 0x60, 0x70, 0x80, 0x90, 0xa0, 0xb0, 0xc0, 0xd0, 0xe0, 0x6f0, 0x700, 0x710, 0x720, 0x730, 0x740, 0x750, 0x760, 0x770, 0x780, 0x790, 0x7a0, 0x7b0, 0x7c0, 0x7d0, 0x7e0, 0x7f0];
for (const f of process.argv.slice(2).map(Number).sort((a, b) => a - b)) {
  run.to(f);
  console.log(`frame ${f}     ${bases.map((b) => b.toString(16).padStart(3, ' ')).join(' ')}`);
  for (let s = 0; s < 16; s++) {
    console.log(`  slot ${s.toString(16)}  ${bases.map((b) => ' ' + h(run.m.ram[b + s])).join(' ')}`);
  }
}
