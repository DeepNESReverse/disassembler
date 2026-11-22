/**
 * Every set of src/hack-sets.ts as Game Genie letters, with the patch each code makes.
 *   node --experimental-strip-types --no-warnings src/experiments/encode-sets.ts
 */
import { encode } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';

const h = (v: number, n = 2) => v.toString(16).toUpperCase().padStart(n, '0');
for (const [k, s] of Object.entries(SETS)) {
  const codes = (s.codes ?? []).map((c) => `${encode(c)} $${h(c.address, 4)}=${h(c.value)}${c.compare !== undefined ? ` if ${h(c.compare)}` : ''}`);
  console.log(`${k} (${s.by}): ${codes.join(', ')}`);
}
