/**
 * Snapshots of the run for questions that need many frames at once: at every `step`-th movie frame
 * from `from` to `to`, the four nametables (mirroring applied), each line's scroll (machine.ts
 * lineX/lineY), the RAM and the palette, into runs/nt/<frame>.bin (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/nt-dump.ts <from> <to> <step>
 * A file: 4 096 nametable bytes, 240 × u16 lineX, 240 × u16 lineY, 2 048 RAM, 32 palette.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../run.ts';

export const NT_DUMP = { nt: 0, lineX: 4096, lineY: 4096 + 480, ram: 4096 + 960, pal: 4096 + 960 + 2048, size: 4096 + 960 + 2048 + 32 };

if (import.meta.url === `file://${process.argv[1]}`) {
  const [from, to, step] = process.argv.slice(2).map(Number);
  const run = new Run();
  const m = run.m;
  const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number; palette: Uint8Array };
  mkdirSync('runs/nt', { recursive: true });
  for (let f = from; f <= to; f += step) {
    run.to(f);
    const b = new Uint8Array(NT_DUMP.size);
    for (let n = 0; n < 4; n++) b.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
    for (let l = 0; l < 240; l++) {
      b[NT_DUMP.lineX + 2 * l] = m.lineX[l] & 255;
      b[NT_DUMP.lineX + 2 * l + 1] = m.lineX[l] >> 8;
      b[NT_DUMP.lineY + 2 * l] = m.lineY[l] & 255;
      b[NT_DUMP.lineY + 2 * l + 1] = m.lineY[l] >> 8;
    }
    b.set(m.ram.subarray(0, 0x800), NT_DUMP.ram);
    b.set(ppu.palette, NT_DUMP.pal);
    writeFileSync(`runs/nt/${f}.bin`, b);
  }
}
