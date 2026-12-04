/**
 * Which PRG bank the column builder reads each stage's data from, over the whole run: the file
 * offsets of the data reads at `$C86A`/`$C871`/`$C883` (the column record), `$C8A2`-`$C8B4` (the
 * block's four tiles) and `$C8C3` (the attribute column), grouped by the stage `$000D` at the read.
 *   node --experimental-strip-types --no-warnings src/experiments/stage-banks.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const hex = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
let pc0 = 0;
const seen = new Map<number, Record<string, number[]>>();
run.m.hooks.exec = (pc) => (pc0 = pc);
run.m.hooks.read = (a) => {
  if (a < 0x8000 || a === pc0 + 1 || a === pc0 + 2) return; // operands are not data
  const kind =
    pc0 === 0xc86a || pc0 === 0xc871 || pc0 === 0xc883 ? 'columns' : pc0 >= 0xc8a2 && pc0 <= 0xc8b4 ? 'blocks' : pc0 === 0xc8c3 ? 'attrs' : '';
  if (!kind) return;
  const st = run.m.ram[0x0d];
  if (!seen.has(st)) seen.set(st, {});
  const o = run.m.prgOffset(a);
  const r = (seen.get(st)![kind] ??= [Infinity, -Infinity]);
  r[0] = Math.min(r[0], o);
  r[1] = Math.max(r[1], o);
};
run.to(run.pads.length - 1);
for (const [st, k] of seen) {
  const range = (n: string) => (k[n] ? `${hex(k[n][0], 5)}-${hex(k[n][1], 5)}` : '-');
  console.log(`stage ${hex(st)}: columns ${range('columns')} blocks ${range('blocks')} attrs ${range('attrs')}`);
}
