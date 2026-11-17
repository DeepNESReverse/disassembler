/**
 * Who looks at the pad on given movie frames: the pad reader (`$E80F`) keeps pad 1 in `$02F7`
 * (A $80 … right $01), its new presses in `$02FB`; pad 2 in `$02F8`/`$02FC`. Lists every instruction
 * that reads `$02F7`/`$02FB` on each frame, with the value, and the cells they hold after it.
 *   node --experimental-strip-types --no-warnings src/experiments/press-readers.ts <frame> …
 */
import { Run } from '../run.ts';

const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
const run = new Run();
let lastPc = 0;
let log: string[] | null = null;
run.m.hooks.exec = (pc) => (lastPc = pc);
run.m.hooks.read = (a, v) => {
  if (log && (a === 0x2f7 || a === 0x2fb)) log.push(`$${lastPc.toString(16)} reads $${a.toString(16)}=${v.toString(16)}`);
};
for (const f of frames) {
  run.to(f - 1);
  log = [];
  run.to(f);
  const r = run.m.ram;
  console.log(`frame ${f}: $02F7=${r[0x2f7].toString(16)} $02FB=${r[0x2fb].toString(16)}  ${[...new Set(log)].join(', ')}`);
  log = null;
}
