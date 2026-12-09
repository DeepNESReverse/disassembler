/** Debug of src/credits.ts's call: what runs after the injection at the first $E45F past frame 1000. */
import { Run } from '../run.ts';
const run = new Run();
run.to(1000);
const m = run.m;
const cpu = (m.nes as unknown as { cpu: { pc: number; s: number; a: number } }).cpu;
let called = -1;
const trace: string[] = [];
const push = (v: number) => { m.ram[0x100 + cpu.s] = v; cpu.s = (cpu.s - 1) & 0xff; };
m.hooks.exec = (pc) => {
  if (pc === 0xe45f && called < 0) {
    push(0xe4); push(0x5e); push(0xbb); push(0xbd); cpu.a = 0; cpu.pc = 0xfeee; called = run.frame;
    console.log('inject at', run.frame, 's', cpu.s.toString(16));
    return;
  }
  if (called >= 0 && trace.length < 60) trace.push(`${pc.toString(16)}:${m.prgOffset(pc).toString(16)}`);
};
run.to(1100);
while (called < 0) run.to(run.frame + 1);
run.to(run.frame + 2);
console.log(trace.join(' '));
