/**
 * The known codes (fceux/KNOWN-CODES.md) decoded against our cartridge: each code's address, the byte
 * it puts there, its compare, and what the cartridge has there (where the game sees it: $C000-$FFFF).
 *   node --experimental-strip-types --no-warnings src/experiments/known-codes.ts CODE…
 */
import { decode } from '../game-genie.ts';
import { romFile } from '../rom.ts';

const prg = romFile().subarray(16, 16 + 0x4000);
const h = (v: number, n = 2) => v.toString(16).toUpperCase().padStart(n, '0');
for (const code of process.argv.slice(2)) {
  const d = decode(code);
  const off = d.address & 0x3fff;
  console.log(
    `${code}  $${h(d.address, 4)} (game sees it at $${h(0xc000 | off, 4)})  value ${h(d.value)}` +
      (d.compare === undefined ? '  no compare' : `  compare ${h(d.compare)}`) +
      `  cartridge ${h(prg[off])}${d.compare !== undefined && d.compare !== prg[off] ? '  COMPARE MISSES' : ''}`,
  );
}
