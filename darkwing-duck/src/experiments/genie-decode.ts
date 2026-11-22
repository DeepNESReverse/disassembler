/**
 * What Game Genie codes do (STATUS §12): each code's address, value and compare, and the byte the
 * fixed bank (`$C000-$FFFF`, banks 14/15) has there — to read codes from outside against the cartridge.
 *   node --experimental-strip-types --no-warnings src/experiments/genie-decode.ts <code> …
 */
import { decode } from '../game-genie.ts';
import { prg } from '../level.ts';

const h = (n?: number) => (n === undefined ? '--' : n.toString(16).toUpperCase().padStart(2, '0'));
for (const c of process.argv.slice(2)) {
  const d = decode(c);
  const fixed = d.address >= 0xc000 ? prg[0x1c000 + d.address - 0xc000] : undefined;
  console.log(`${c}: $${d.address.toString(16).toUpperCase()} = ${h(d.value)} if ${h(d.compare)} (fixed bank ${h(fixed)})`);
}
