// RAM cells at movie frames of the run: cells-at.ts <cells hex,…> <frame> [frame …]
//   node --experimental-strip-types --no-warnings src/experiments/cells-at.ts 750,760,770,772 100 196 400
import { Run } from '../run.ts';

const cells = process.argv[2].split(',').map((h) => parseInt(h, 16));
const run = new Run();
for (const f of process.argv.slice(3).map(Number).sort((a, b) => a - b)) {
  run.to(f);
  console.log(`frame ${f}: ${cells.map((c) => `$${c.toString(16)}=${run.m.ram[c].toString(16).padStart(2, '0')}`).join(' ')}`);
}
