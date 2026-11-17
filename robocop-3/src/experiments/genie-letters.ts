/**
 * The Game Genie letters of src/hack-sets.ts's sets (STATUS §12), comma-joined — for capture.sh's
 * CAPTURE_GENIE, to try them in FCEUX itself; with `--ram`, their held RAM cells instead
 * (`addr:value` in hex, for CAPTURE_RAM).
 *   node --experimental-strip-types --no-warnings src/experiments/genie-letters.ts <set,…> [--ram]
 */
import { encode } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';

const sets = process.argv[2].split(',').map((n) => SETS[n]);
const hex = (n: number) => n.toString(16).toUpperCase();
console.log(
  process.argv[3] === '--ram'
    ? sets.flatMap((s) => (s.ram ?? []).map(([a, v]) => `${hex(a)}:${hex(v)}`)).join(',')
    : sets.flatMap((s) => s.codes ?? []).map(encode).join(','),
);
