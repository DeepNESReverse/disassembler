/**
 * Does skipping the hero's death keep him alive? The death routine $DF13 (PRG 5F13) starts
 * `LDA $A7 / BNE → RTS`; here $A7 is answered as 1 for that one read only (a pin set when the CPU
 * reaches $DF13, dropped at the next instruction). The hero walks right (and fires with --fire) from
 * frame 490 to <to>; prints every <every> frames the lives $0505, health $0507, the hero's x $00B5 and
 * the scroll $03FC, and how many times $DF13 was entered.
 *   immortal.ts [to 6000] [every 500] [--fire] [--off]
 */
import { flag, positional } from '../../libs/kit/src/experiments/args.ts';
import { walkRun } from './pad.ts';

const pos = positional();
const [to, every] = [Number(pos[0] ?? 6000), Number(pos[1] ?? 500)];
const run = walkRun(0x80, flag('fire'));
const m = run.m;
let entered = 0;
m.hooks.exec = (pc) => {
  if (pc === 0xdf13 && m.prgOffset(pc) === 0x5f13) {
    entered++;
    if (!flag('off')) m.pins.set(0xa7, 1);
  } else if (m.pins.has(0xa7)) m.pins.delete(0xa7);
};
const h = (c: number) => m.ram[c].toString(16);
for (let f = 490; f <= to; f += every) {
  run.to(f);
  console.log(`${f}: lives ${h(0x505)} health ${h(0x507)} x ${h(0xb5)} scroll ${h(0x3fc)} $DF13 entered ${entered}`);
}
