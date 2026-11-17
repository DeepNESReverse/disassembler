/**
 * The Game Genie letters of src/hack-sets.ts's sets (STATUS §12), comma-joined per set — for
 * capture.sh's CAPTURE_GENIE, to try them in FCEUX itself.
 *   node --experimental-strip-types --no-warnings src/experiments/genie-letters.ts <set,…>
 */
import { encode } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';

console.log(
  process.argv[2]
    .split(',')
    .flatMap((n) => SETS[n].codes ?? [])
    .map(encode)
    .join(','),
);
