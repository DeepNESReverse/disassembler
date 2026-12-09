/** Probe: entries into PRG bank 0 from the fixed bank during the TAS's first 3000 frames. */
import { Run } from '../run.ts';
const run = new Run();
const m = run.m;
let prev = 0;
const hits = new Map<number, number>();
m.hooks.exec = (pc) => {
  if (pc < 0xc000 && prev >= 0xc000 && !hits.has(pc)) hits.set(pc, run.frame * 0x100000 + m.prgOffset(pc));
  prev = pc;
};
run.to(3000);
console.log([...hits].slice(0, 30).map(([pc, v]) => `${pc.toString(16)}@${Math.floor(v / 0x100000)}:prg${(v & 0xfffff).toString(16)}`).join(' '));
