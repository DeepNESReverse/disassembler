/**
 * At the frames given: the zone `$0031`, the MMC1's CHR banks (4 KB each), which pattern table the
 * background uses (PPUCTRL bit 4), the PRG bank at $8000 and the palette in the PPU.
 *   node --experimental-strip-types --no-warnings src/experiments/zone-banks.ts <frame> …
 */
import { Run } from '../run.ts';

const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
const run = new Run();
for (const f of frames) {
  run.to(f);
  const mp = run.m.nes.mapper as unknown as { ctrl: number; chr0: number; chr1: number };
  const ppu = run.m.ppu as unknown as { ctrl: number; palette: Uint8Array };
  const pal = [...(ppu.palette ?? [])].map((v) => v.toString(16).padStart(2, '0')).join(' ');
  console.log(
    `frame ${f}: zone $${run.m.ram[0x31].toString(16)} ctrl $${mp.ctrl.toString(16)} chr0 $${mp.chr0.toString(16)} chr1 $${mp.chr1.toString(16)}` +
      ` bg $${(ppu.ctrl & 0x10 ? 0x1000 : 0).toString(16)} sp $${(ppu.ctrl & 0x08 ? 0x1000 : 0).toString(16)} $8000 bank ${run.m.nes.mapper.bankAt(0x8000) >> 1}` +
      ` $36=${run.m.ram[0x36]}\n   ${pal}`,
  );
}
