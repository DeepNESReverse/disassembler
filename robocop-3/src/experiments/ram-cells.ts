/**
 * A set's held RAM cells as GAME-GENIE.md writes them (`07E0:A5 …`), STATUS §12.
 *   node --experimental-strip-types --no-warnings src/experiments/ram-cells.ts <set> …
 */
import { SETS } from '../hack-sets.ts';

const h = (n: number, w: number) => n.toString(16).toUpperCase().padStart(w, '0');
for (const name of process.argv.slice(2)) console.log(`${name}: ${(SETS[name].ram ?? []).map(([a, v]) => `${h(a, 4)}:${h(v, 2)}`).join(' ')}`);
