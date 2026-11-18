/**
 * The MMC3's CHR bank writes (R0-R5 through `$8000`/`$8001`) on movie frames <from>..<to>: the
 * register, the value, the line and the instruction that wrote it, and where the value was read
 * from (taint.ts).
 *   node --experimental-strip-types --no-warnings src/experiments/chr-writes.ts <from> <to> [registers 012345]
 */
import { Run } from '../run.ts';
import { Taint, originOffset } from '../taint.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const regs = new Set([...(process.argv[4] ?? '012345')].map(Number));
const run = new Run();
run.to(from - 1);
const t = new Taint(run.m);
let select = 0;
let pc = 0;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const write = run.m.hooks.write;
run.m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x8000 && a < 0xa000 && !(a & 1)) select = v;
  else if (a >= 0x8000 && a < 0xa000 && regs.has(select & 7)) {
    const o = t.regOrigin?.('a');
    console.log(
      `frame ${run.frame + 1} line ${run.m.nes.line} R${select & 7} = ${v.toString(16)} by $${pc.toString(16)} (prg ${run.m.prgOffset(pc).toString(16)})${o ? ` from prg ${originOffset(o).toString(16)}` : ''}`,
    );
  }
};
run.to(to);
