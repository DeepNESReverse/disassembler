// An area's metatile columns (level.ts) printed as rows, hex: columns-at.ts <area hex> <from col> <to col> [world]
//   node --experimental-strip-types --no-warnings src/experiments/columns-at.ts 40 160 172 0
import { area } from '../level.ts';

const [byte, from, to, world = '0'] = process.argv.slice(2);
const a = area(parseInt(byte, 16), { world: Number(world) });
const cols = a.columns.slice(Number(from), Number(to) + 1);
console.log(`area $${byte}, columns ${from}-${to} (x ${Number(from) * 16}-${Number(to) * 16 + 15}), rows from y 32:`);
console.log('     ' + cols.map((_, i) => String(Number(from) + i).padStart(3)).join(''));
for (let r = 0; r < 13; r++) console.log(`y${String(32 + r * 16).padStart(3)} ` + cols.map((c) => c[r].toString(16).padStart(3)).join(''));
