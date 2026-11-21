// dis-live-at.ts <run frame> <hex pc to stop at> <addr:len>… — play the TAS to the frame, run until the CPU reaches
// the pc, then disassemble memory as mapped right then (for code in switchable banks).
import { disassemble } from '@xromdev/cpu6502';
import { Run } from '../run.ts';

// <frame> may be a span "from-to": the first time the pc runs within it.
const [f, at, ...ranges] = process.argv.slice(2);
const [f0, f1] = f.includes('-') ? f.split('-').map(Number) : [Number(f), Number(f)];
const run = new Run();
const m = run.m;
run.to(f0 - 1);
let hit = false;
const stop = parseInt(at, 16);
m.hooks.exec = (pc) => {
  if (hit || pc !== stop) return;
  hit = true;
  for (const r of ranges) {
    const [a, n] = r.split(':').map((x) => parseInt(x, 16));
    const bytes = new Uint8Array(n);
    for (let i = 0; i < n; i++) bytes[i] = m.peek(a + i);
    console.log(`-- ${a.toString(16)} live at ${at}, frame ${f}`);
    console.log(disassemble(bytes, a).join('\n'));
  }
};
for (let g = f0; g <= f1 && !hit; g++) run.to(g);
if (!hit) console.log('pc not reached');
