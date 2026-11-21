// §39: where the T-800's blows take an enemy's health (DEC $04E7,X), seen live in the TAS: pc, the bytes round
// it, the enemy kind and its health before. node --experimental-strip-types --no-warnings src/experiments/blow-sites.ts [to]
import { disassemble } from '@xromdev/cpu6502';
import { Run } from '../run.ts';
const run = new Run(); const m = run.m; const r = m.ram;
const seen = new Set<number>();
m.hooks.exec = (pc) => {
  if (m.peek(pc) !== 0xde || m.peek(pc + 1) !== 0xe7 || m.peek(pc + 2) !== 0x04 || seen.has(pc)) return;
  seen.add(pc);
  const x = m.cpu.x; const b = new Uint8Array(0x18); for (let i = 0; i < 0x18; i++) b[i] = m.peek(pc - 8 + i);
  console.log(`-- ${run.frame}: DEC $04E7,X at ${pc.toString(16)}, kind ${r[0x547 + x].toString(16)} health ${r[0x4e7 + x]}`);
  console.log(disassemble(b, pc - 8).join('\n'));
};
run.to(Number(process.argv[2] ?? 9000));
