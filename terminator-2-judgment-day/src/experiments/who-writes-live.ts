// Who writes a RAM cell, live (any bank): each new pc, the value, and the code round it.
//   node --experimental-strip-types --no-warnings src/experiments/who-writes-live.ts <hex addr> from to
import { disassemble } from '@xromdev/cpu6502';
import { Run } from '../run.ts';
const [addrS, a, b] = process.argv.slice(2);
const addr = parseInt(addrS, 16);
const run = new Run(); const m = run.m;
let pc0 = 0; const seen = new Set<number>();
m.hooks.exec = (pc) => { pc0 = pc; };
m.hooks.write = (ad, v) => {
  if (ad !== addr || run.frame < Number(a)) return;
  console.log(`${run.frame}: ${addr.toString(16)} = ${v} at ${pc0.toString(16)}`);
  if (seen.has(pc0)) return; seen.add(pc0);
  const bytes = new Uint8Array(0x50); for (let i = 0; i < 0x50; i++) bytes[i] = m.peek(pc0 - 0x30 + i);
  console.log(disassemble(bytes, pc0 - 0x30).join('\n'));
};
run.to(Number(b));
