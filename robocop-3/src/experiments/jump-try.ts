/**
 * How high RoboCop jumps with each first speed (STATUS §12): from a run frame where he stands, A held,
 * the jump's `LDA #$FB` at `$D4F3` read as each value — how many px up (`$91`) and how many frames
 * off the ground.
 *   node --experimental-strip-types --no-warnings src/experiments/jump-try.ts <frame>
 */
import { gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';

const from = Number(process.argv[2]);
for (const v of [0xfb, 0xfa, 0xf9, 0xf8, 0xf7, 0xf6]) {
  const run = new Run();
  run.to(from);
  gameGenie(run.m, [{ address: 0xd4f4, value: v, compare: 0xfb }]);
  const y0 = run.m.ram[0x91];
  let top = y0;
  let air = 0;
  for (let f = from + 1; f < from + 150; f++) {
    run.pads[f] = 1;
    run.to(f);
    top = Math.min(top, run.m.ram[0x91]);
    if (run.m.ram[0x91] !== y0) air++;
  }
  console.log(`#$${v.toString(16)}: up ${y0 - top} px (from $91 ${y0}), ${air} frames off the ground`);
}
