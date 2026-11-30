/**
 * The background's columns as the game copies them from the ROM (`$FF5D`, bank 1): at each call,
 * the pointer `$F6/$F7` (its top bit set while bank 1 is in), the map's width `$03D1` (the step from
 * row to row), the rows `$03D0`, the nametable address `$03D3:$03D2`, and the camera `$03EF:$03EE`.
 *   node --experimental-strip-types --no-warnings src/experiments/column-reads.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
const m = run.m;
const h = (v: number, w = 2) => v.toString(16).padStart(w, '0');
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  exec?.(pc);
  if ((pc === 0xff5d || pc === 0xff17) && m.bankAt(0x8000) >= 4) {
    const r = m.ram;
    console.log(
      `frame ${run.frame + 1} $${h(pc, 4)}: ptr $${h(r[0xf7])}${h(r[0xf6])} width $${h(r[0x3d1])} rows $${h(r[0x3d0])} nt $${h(r[0x3d3])}${h(r[0x3d2])} camera $${h(r[0x3ef])}${h(r[0x3ee])}`
    );
  }
};
run.to(to);
