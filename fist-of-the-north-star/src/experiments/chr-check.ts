/**
 * Does level.ts' background pattern table (bank 6 $8000 + bank 6 page $C29B[stage]) equal the CHR
 * RAM the game has in play? Compares $0000-$0FFF of the PPU after the given movie frames.
 *   node --experimental-strip-types --no-warnings src/experiments/chr-check.ts 1500 4000 8000 …
 */
import { Run } from '../../libs/kit/src/run.ts';
import { chr, stage } from '../level.ts';

const run = new Run();
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const s = run.m.ram[0xee];
  const want = chr(stage(s));
  const ppu = run.m.ppu as unknown as { chr: Uint8Array };
  let bad = 0;
  for (let a = 0; a < 0x1000; a++) if (ppu.chr[a] !== want[a]) bad++;
  console.log(`frame ${f}: stage ${s + 1}, ${bad} of 4096 CHR bytes differ`);
}
