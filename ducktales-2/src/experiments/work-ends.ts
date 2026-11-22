/**
 * The line and dot of each frame the main loop finishes its work (reaches `$C843`, `STA $9A` = 0
 * before the wait at `$FF04`): how close a frame's work comes to the NMI (line 241).
 *   node --experimental-strip-types --no-warnings src/experiments/work-ends.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { line: number; cycles?: number; ppu: { dot?: number } };
let at = '';
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  if (pc === 0xc843 || pc === 0xf3a2) at += ` ${pc.toString(16)}@${nes.line}`;
  exec?.(pc);
};
run.to(from - 1);
for (let f = from; f <= to; f++) {
  at = '';
  run.to(f);
  console.log(`frame ${f}:${at}`);
}
