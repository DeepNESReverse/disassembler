// Every call of the stream initialiser `$CA96` over the run: the frame, the caller (the return
// address on the stack), the area `$A6`, and the stream's address (X:Y).
//   node --experimental-strip-types --no-warnings src/experiments/stream-inits.ts [to]
import { Run } from '../run.ts';

const to = Number(process.argv[2] ?? 17195);
const run = new Run();
const m = run.m;
const cpu = m.nes.cpu;
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
let last = '';
m.hooks.exec = (pc) => {
  if (pc !== 0xca96) return;
  const ret =
    ((m.ram[0x100 + ((cpu.s + 2) & 0xff)] << 8) | m.ram[0x100 + ((cpu.s + 1) & 0xff)]) - 2;
  const line = `caller $${h(ret)} area ${m.ram[0xa6]} stream $${h(cpu.x, 2)}${h(cpu.y, 2)} bank ${m.nes.mapper.bankAt(0x8000)}`;
  if (line !== last) console.log(`frame ${run.frame + 1}: ${line}`);
  last = line;
};
run.to(to);
