/**
 * The status bar's tile numbers on a run frame (for xrom's font of the game, scripts/game-art.mjs):
 * the nametable rows given, each tile as hex, and PPUCTRL's background table.
 *   node --experimental-strip-types --no-warnings src/experiments/hud-tiles.ts <frame> <row> …
 */
import { Run } from '../run.ts';

const [frame, ...rows] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(frame);
const ppu = run.m.ppu as unknown as { vram: Uint8Array; ctrl: number };
console.log(`ctrl $${ppu.ctrl.toString(16)}: background table $${ppu.ctrl & 0x10 ? '1000' : '0000'}`);
for (const r of rows) console.log(`row ${r}: ${[...ppu.vram.subarray(r * 32, r * 32 + 32)].map((t) => t.toString(16).padStart(2, '0')).join(' ')}`);
