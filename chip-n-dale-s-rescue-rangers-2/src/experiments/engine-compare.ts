/**
 * Is part 2's engine part 1's? Part 1's fixed bank (`$C000-$FFFF`) cut in pieces of 16 bytes, each
 * looked for anywhere in part 2's PRG, and a few of part 1's routines (its STATUS) looked for whole.
 *   node --experimental-strip-types --no-warnings src/experiments/engine-compare.ts
 */
import { readFileSync } from 'node:fs';
import { romFile } from '../rom.ts';

const one = new Uint8Array(
  readFileSync(process.env.CHIPNDALE_ROM ?? `${process.env.HOME}/roms/dendy/nes/Chip 'n Dale - Rescue Rangers (USA).nes`),
).subarray(16, 16 + 0x20000);
const two = Buffer.from(romFile().subarray(16, 16 + 0x20000));
const fixed1 = one.subarray(0x1c000);
let found = 0;
for (let k = 0; k < 0x4000; k += 16) if (two.indexOf(Buffer.from(fixed1.subarray(k, k + 16))) >= 0) found++;
console.log(`part 1's fixed bank: ${found} of ${0x4000 / 16} pieces of 16 bytes are in part 2's PRG`);
const routines: [string, number][] = [
  ['screen builder $DF8A', 0xdf8a],
  ['zone tables $E096', 0xe096],
  ['scheduler $FE90', 0xfe90],
  ['wait a frame $FF04', 0xff04],
  ['NMI task counters $C0A1', 0xc0a1],
  ['buffer copy $C12D', 0xc12d],
  ['step speed $C909', 0xc909],
  ['single-block redraw $E89F', 0xe89f],
];
for (const [name, a] of routines) {
  const pat = Buffer.from(fixed1.subarray(a - 0xc000, a - 0xc000 + 8));
  console.log(`${name}: ${pat.toString('hex')} ${two.indexOf(pat) >= 0 ? 'found' : 'not in part 2'}`);
}
