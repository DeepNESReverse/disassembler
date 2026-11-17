/**
 * Which RAM cells change seldom in the FCEUX capture (a level, area or lives cell is among them):
 * every cell's changes over the whole TAS counted and the first values listed. Reads the capture
 * only, so it takes seconds where `rare-cells.ts` (the run on this NES) takes many minutes.
 *   node --experimental-strip-types --no-warnings src/experiments/capture-rare-cells.ts [max changes, 40]
 */
import { readCapture } from '../capture.ts';

const max = Number(process.argv[2] ?? 40);
const changes: { f: number; v: number }[][] = Array.from({ length: 0x800 }, () => []);
let prev: Uint8Array | null = null;
for (const c of readCapture()) {
  if (prev) for (let a = 0; a < 0x800; a++) if (c.ram[a] !== prev[a]) changes[a].push({ f: c.frame, v: c.ram[a] });
  prev = c.ram.slice();
}
const hex = (n: number, w = 2) => n.toString(16).padStart(w, '0');
for (let a = 0; a < 0x800; a++) {
  const ch = changes[a];
  if (ch.length === 0 || ch.length > max) continue;
  console.log(`$${hex(a, 4)} ${String(ch.length).padStart(3)}: ${ch.slice(0, 24).map((c) => `${c.f}=${hex(c.v)}`).join(' ')}`);
}
