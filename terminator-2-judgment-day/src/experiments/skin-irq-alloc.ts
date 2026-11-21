// §39: who allocates raster IRQ events — writes to the type table $03E7-$03F6, the flags $03F7-$0406 and $071E/$071F,
// with the code round the writer (live). node --experimental-strip-types --no-warnings src/experiments/skin-irq-alloc.ts from to
import { disassemble } from '@xromdev/cpu6502';
import { Run } from '../run.ts';
const run = new Run(); const m = run.m;
const [a, b] = process.argv.slice(2).map(Number);
let pc0 = 0; const seen = new Set<number>();
m.hooks.exec = (pc) => { pc0 = pc; };
m.hooks.write = (ad, v) => {
  if (run.frame < a || !((ad >= 0x3e7 && ad < 0x407) || ad === 0x71e || ad === 0x71f)) return;
  if (pc0 === 0xc5f1 || pc0 === 0xc5f4 || pc0 === 0xc5ea || seen.has(pc0)) return;
  seen.add(pc0);
  const bytes = new Uint8Array(0x40); for (let i = 0; i < 0x40; i++) bytes[i] = m.peek(pc0 - 0x30 + i);
  console.log(`-- ${run.frame}: ${ad.toString(16)}=${v.toString(16)} at ${pc0.toString(16)}`);
  console.log(disassemble(bytes, pc0 - 0x30).join('\n'));
};
run.to(b);
