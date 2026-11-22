/**
 * Which cell keeps the hero's ground line while `$03C0` climbs in a jump (STATUS §5): the cells that
 * equal `$03C0` on the frame before the jump and keep that value through it, on the FCEUX capture.
 *   node --experimental-strip-types --no-warnings src/experiments/ground-cell.ts <frame before> <last frame of the jump>
 */
import { readCapture } from '../capture.ts';

const [a, b] = process.argv.slice(2).map(Number);
let cand: Set<number> | null = null;
let ground = -1;
for (const c of readCapture()) {
  if (c.frame < a) continue;
  if (c.frame > b) break;
  if (!cand) {
    ground = c.ram[0x3c0];
    cand = new Set([...Array(0x800).keys()].filter((i) => i !== 0x3c0 && c.ram[i] === ground));
  } else for (const i of [...cand]) if (c.ram[i] !== ground) cand.delete(i);
}
console.log(`ground ${ground}: ${[...cand!].map((i) => '$' + i.toString(16).padStart(4, '0')).join(' ')}`);
