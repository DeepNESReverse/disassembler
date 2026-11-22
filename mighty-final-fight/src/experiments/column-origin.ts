/**
 * Where each tile of one streamed field column comes from in the ROM: the taint is followed from
 * `from` on (so the buffer the NMI copies out is covered), and the writes of frame `at` to VRAM
 * addresses at or after `vram` with step 32 are printed with their origin and the address read last.
 *   node --experimental-strip-types --no-warnings src/experiments/column-origin.ts <from> <at> <vram hex>
 */
import { Run } from '../run.ts';
import { Taint, originOffset } from '../taint.ts';

const [from, at] = process.argv.slice(2, 4).map(Number);
const vram = parseInt(process.argv[4], 16);
const run = new Run();
run.to(from);
const t = new Taint(run.m);
run.to(at);
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
for (const w of t.vramWrites) {
  if (w.frame !== at || w.address < vram || (w.address - vram) % 32 || w.address - vram > 32 * 30) continue;
  console.log(`${h(w.address)}=${h(w.value, 2)} pc ${h(w.pc)} origin ${w.origin >= 0 ? h(originOffset(w.origin), 5) : w.origin} read ${h(w.readFrom)}`);
}
