/** `$37` and `$1A` over the first frames (place.ts' page level before the title). */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
const out: string[] = [];
for (let f = 1; f <= 130; f++) { run.to(f); out.push(`${f}:${run.m.ram[0x37]}/${run.m.ram[0x1a]}`); }
console.log(out.join(' '));
