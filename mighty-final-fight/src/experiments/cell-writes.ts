/**
 * Every write to one RAM cell over the run that changes it: the frame, the writer's PC, old → new
 * (STATUS §7: who fills the energy `$3A`).
 *   node --experimental-strip-types --no-warnings src/experiments/cell-writes.ts <hex cell> [from] [to]
 */
import { Run } from '../run.ts';

const cell = parseInt(process.argv[2], 16);
const from = Number(process.argv[3] ?? 0);
const run = new Run();
const to = Number(process.argv[4] ?? run.pads.length - 1);
const m = run.m;
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a === cell && m.ram[a] !== v && run.frame + 1 >= from) {
    console.log(`frame ${run.frame + 1}: $${pc.toString(16)} (R6 ${m.ram[0xf2]}, R7 ${m.ram[0xf3]}) ${m.ram[a].toString(16)} -> ${v.toString(16)}`);
  }
};
run.to(to);
