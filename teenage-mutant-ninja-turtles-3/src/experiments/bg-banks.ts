/**
 * The background's CHR banks (the four 1 KB slots the PPU reads on line 100) against the camera
 * (`$0762:$0761`, `$0764:$0763`) and the area (`$0058`), every <step> frames from <from> to <to>:
 * printed when the banks change.
 *   node --experimental-strip-types --no-warnings src/experiments/bg-banks.ts <from> <to> [step 10]
 */
import { Run } from '../run.ts';
import { lookAt } from '../render.ts';

const [from, to, step = 10] = process.argv.slice(2).map(Number);
const run = new Run();
let last = '';
for (let f = from; f <= to; f += step) {
  const look = lookAt(run, f);
  const r = run.m.ram;
  const k = look.slots.map((s) => (s >> 10).toString(16)).join(' ');
  if (k !== last)
    console.log(
      `frame ${f}: area ${r[0x58]} camera ${r[0x761] | (r[0x762] << 8)},${r[0x763] | (r[0x764] << 8)} $0766 ${r[0x766].toString(16)} banks (1 KB) ${k}`,
    );
  last = k;
}
