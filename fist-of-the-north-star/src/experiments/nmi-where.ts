/**
 * Per frame: where the NMI interrupted the main loop (the PC it pushed), the cycle of the NMI, of the
 * sprite-0 poll's exit ($CEC6) and of the RTI, and the main loop's pad reads ($D212) — cycles minus K.
 *   node --experimental-strip-types --no-warnings src/experiments/nmi-where.ts <from> <to> [K]
 */
import { Run } from '../../libs/kit/src/run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const K = Number(process.argv[4] ?? 0);
const run = new Run();
run.to(from - 1);
const m = run.m;
let log: string[] = [];
let inNmi = false;
m.hooks.exec = (pc) => {
  const c = m.cpu.cycles - K;
  if (pc === 0xce32) {
    const s = m.cpu.s;
    const ret = m.ram[0x100 + ((s + 2) & 0xff)] | (m.ram[0x100 + ((s + 3) & 0xff)] << 8);
    log.push(`NMI@${c} from $${ret.toString(16)}`);
    inNmi = true;
  } else if (pc === 0xcec6) log.push(`s0@${c}`);
  else if (pc === 0xcedf) {
    log.push(`rti@${c}`);
    inNmi = false;
  } else if (pc === 0xd1fe && !inNmi) log.push(`pad@${c}`);
};
for (let f = from; f <= to; f++) {
  log = [];
  run.to(f);
  console.log(`${f}: ${log.join(' ')}  end ${m.cpu.cycles - K}`);
}
