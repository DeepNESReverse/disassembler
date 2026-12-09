/** Try: the roll called from the main thread during the ending's bedroom scene (after the TAS, from the state cache). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { runAt } from '../state-cache.ts';
const AT = Number(process.argv[2] ?? 32300);
const run = runAt(31869);
run.to(AT);
const m = run.m;
const cpu = (m.nes as unknown as { cpu: { pc: number; s: number; a: number } }).cpu;
// The main thread's PCs in the scene: the most executed outside the NMI, one frame.
const n = new Map<number, number>();
m.hooks.exec = (pc) => n.set(pc, (n.get(pc) ?? 0) + 1);
run.to(AT + 2);
const spin = [...n].sort((a, b) => b[1] - a[1])[0][0];
console.log('spin', spin.toString(16));
let called = -1;
const push = (v: number) => { m.ram[0x100 + cpu.s] = v; cpu.s = (cpu.s - 1) & 0xff; };
let prevSpin = false;
m.hooks.exec = (pc) => {
  // right after the spin ends (the NMI has come): push a return to the spin itself, then the roll
  if (called < 0 && prevSpin && pc !== spin && pc >= 0xc000) {
    push(((spin - 1) >> 8) & 0xff); push((spin - 1) & 0xff); push(0xbb); push(0xbd); cpu.a = 0; cpu.pc = 0xfeee; called = run.frame;
    console.log('called at', pc.toString(16), run.frame);
  }
  prevSpin = pc === spin || pc === spin + 3 || pc === spin + 2;
};
mkdirSync('runs/credits-try', { recursive: true });
for (let i = 0; i < 2400; i++) {
  run.to(run.frame + 1);
  if (i % 100 === 0) writeFileSync(`runs/credits-try/f-${run.frame}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}
