/**
 * The nametables' rows at a frame of the run, as tile numbers (hex), the blank rows left out: to read
 * the game's text (the status bar's letters, a scene's card) and so its letters' codes.
 *   node --experimental-strip-types --no-warnings src/experiments/nt-rows.ts <frame> [from cache: STATE=<frame>]
 */
import { Run } from '../run.ts';
import { runAt } from '../state-cache.ts';

const f = Number(process.argv[2]);
const run = process.env.STATE ? runAt(Number(process.env.STATE)) : new Run();
run.to(f);
const ppu = run.m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
for (let n = 0; n < 2; n++)
  for (let r = 0; r < 30; r++) {
    const row = ppu.vram.subarray(ppu.bank(n) + r * 32, ppu.bank(n) + r * 32 + 32);
    if (new Set(row).size > 2) console.log(`nt ${n} row ${r}: ${[...row].map((v) => v.toString(16).padStart(2, '0')).join(' ')}`);
  }
