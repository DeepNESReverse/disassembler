/**
 * The nametable at $2000 on a frame of the run, as tile numbers (hex), rows with anything but the
 * blank tile only, to read a text screen's codes.
 *   node --experimental-strip-types --no-warnings src/experiments/nt-text.ts <frame> [blank hex, 00]
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2]);
const blank = parseInt(process.argv[3] ?? '0', 16);
const run = new Run();
run.to(f);
const snap = (run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } }).snapshot();
for (let r = 0; r < 30; r++) {
  const row = [...snap.nametables.subarray(r * 32, r * 32 + 32)];
  if (row.some((t) => t !== blank)) console.log(String(r).padStart(2), row.map((t) => t.toString(16).padStart(2, '0')).join(' '));
}
