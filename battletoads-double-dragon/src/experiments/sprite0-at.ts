/**
 * Sprite 0 at a movie frame: its OAM entry, the line the PPU here takes for its hit, and the first
 * opaque pixel's x on that line.
 *   node --experimental-strip-types --no-warnings src/experiments/sprite0-at.ts <frame>
 */
import { Run } from '../run.ts';

const run = new Run();
run.to(Number(process.argv[2]));
const p = run.m.ppu as unknown as { oam: Uint8Array; ctrl: number; mask: number; sprite0Line(): number };
console.log(`oam0 ${[...p.oam.subarray(0, 4)].map((v) => v.toString(16)).join(' ')} ctrl ${p.ctrl.toString(16)} mask ${p.mask.toString(16)} line ${p.sprite0Line()}`);
