/**
 * Where the main thread passes the mode dispatch ($EDF2: $34 bit 1 → $EE07, $35 bit 0 → the ending $EE17)
 * from power-on, pressing Start now and then: which of these PCs are hit on which frame.
 *   node --experimental-strip-types --no-warnings src/experiments/credits-probe.ts [frames]
 */
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';

const m = new Machine(romFile());
const watch = new Map<number, number[]>([[0xedf2, []], [0xed88, []], [0xed76, []], [0xee17, []], [0xf1a8, []]]);
let frame = 0;
m.hooks.exec = (pc) => {
  const w = watch.get(pc);
  if (w && w.length < 6) w.push(frame);
};
const n = Number(process.argv[2] ?? 1500);
for (; frame < n; frame++) m.frame(frame % 120 === 60 && frame > 200 ? 0x08 : 0, 0);
for (const [pc, f] of watch) console.log(pc.toString(16), f.join(' '));
console.log('$34', m.ram[0x34].toString(16), '$35', m.ram[0x35].toString(16));
