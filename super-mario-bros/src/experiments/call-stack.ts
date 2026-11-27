// The JSRs on the stack when an instruction runs after a movie frame: who called it, innermost first.
//   node --experimental-strip-types --no-warnings src/experiments/call-stack.ts <frame> <pc hex> [count]
import { Run } from '../run.ts';

const [f, pcHex, count = '3'] = process.argv.slice(2);
const pc = parseInt(pcHex, 16);
const run = new Run();
run.to(Number(f));
let left = Number(count);
const m = run.m;
m.hooks.exec = (p) => {
  if (p !== pc || left <= 0) return;
  left--;
  const sp = (m.cpu as unknown as { s: number }).s;
  const calls: string[] = [];
  for (let s = sp + 1; s < 0xff; s++) {
    const ret = (m.ram[0x100 + s] | (m.ram[0x100 + ((s + 1) & 0xff)] << 8)) + 1;
    const at = (ret - 3) & 0xffff;
    if (at >= 0x8000 && m.peek(at) === 0x20 && (m.peek(at + 1) | (m.peek(at + 2) << 8)) >= 0x8000) {
      calls.push(`$${at.toString(16)}`);
      s++;
    }
  }
  console.log(`frame ${run.frame} at $${pcHex}: sp ${sp.toString(16)}  JSRs ${calls.join(', ')}`);
};
run.to(Number(f) + 20);
