// Who writes the tile flags under the T-800's feet ($017E-$0180, read by bank 2's $9900: bit 7 floor,
// bit 6 the steel mill's molten metal — death at $990C) near the lava, from a saved mill frame.
//   PAD=128 node --experimental-strip-types --no-warnings src/experiments/lava-cells.ts <saved frame> <to>
import { disassemble } from '@xromdev/cpu6502';
import { runAt } from './lava-states.ts';
const [from, to] = process.argv.slice(2).map(Number);
const run = runAt(from); const m = run.m;
if (process.env.PAD !== 'movie') for (let f = from; f <= to + 1; f++) run.pads[f] = Number(process.env.PAD ?? 128);
let pc0 = 0; const seen = new Set<string>();
m.hooks.exec = (pc) => { pc0 = pc; };
m.hooks.write = (a, v) => {
  if (a < 0x17e || a > 0x180 || run.frame < to - 2) return;
  console.log(`${run.frame}: ${a.toString(16)} = ${v.toString(16)} at ${pc0.toString(16)} (bank@${(pc0 & 0xe000).toString(16)} ${m.bankAt(pc0)}) y=${m.cpu.y.toString(16)} x=${m.cpu.x.toString(16)}`);
  const k = `${pc0}`; if (seen.has(k)) return; seen.add(k);
  const bytes = new Uint8Array(0x60); for (let i = 0; i < 0x60; i++) bytes[i] = m.peek(pc0 - 0x40 + i);
  console.log(disassemble(bytes, pc0 - 0x40).join('\n'));
};
run.to(to);
