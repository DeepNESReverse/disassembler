/** Where the hand-called roll leaves for the reset/title: the last 40 PCs before the reset vector's target or $E21A. */
import { runAt } from '../state-cache.ts';
const run = runAt(31869);
run.to(32300);
const m = run.m;
const cpu = (m.nes as unknown as { cpu: { pc: number; s: number; a: number } }).cpu;
const reset = m.peek(0xfffc) | (m.peek(0xfffd) << 8);
const push = (v: number) => { m.ram[0x100 + cpu.s] = v; cpu.s = (cpu.s - 1) & 0xff; };
let called = -1;
let prev = 0;
const ring: string[] = [];
let done = false;
m.hooks.exec = (pc) => {
  if (done) return;
  if (called < 0 && prev === 0xe60e && pc === 0xe610) {
    push(0xe6); push(0x0f); push(0xbb); push(0xbd); cpu.a = 0; cpu.pc = 0xfeee; called = run.frame;
  }
  prev = pc;
  if (called >= 0) {
    ring.push(`${pc.toString(16)}/${cpu.s.toString(16)}`);
    if (ring.length > 40) ring.shift();
    if (pc === reset || pc === 0xe21a) { console.log('to', pc.toString(16), 'frame', run.frame, '\n', ring.join(' ')); done = true; }
  }
};
run.to(32400);
console.log('reset', reset.toString(16), 'called', called);
