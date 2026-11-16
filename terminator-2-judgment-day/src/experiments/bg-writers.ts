/**
 * Who wrote the background a frame shows (STATUS §22): per screen pixel of the field, the PRG offset
 * of the code that last wrote its nametable cell; per writer the pixels and their box — to tell the
 * bike level's road objects (cars, the crate, the oil) from the road streamed in.
 *   node --experimental-strip-types --no-warnings src/experiments/bg-writers.ts <frame> …
 */
import { Run } from '../run.ts';

const frames = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const writer = new Int32Array(0x1000).fill(-1);
let pc = 0;
m.hooks.exec = (p) => (pc = p);
m.hooks.write = (a) => {
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at >= 0x2000 && at < 0x3000) writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = m.prgOffset(pc);
};
for (const f of frames) {
  run.to(f);
  const per = new Map<number, { n: number; x0: number; y0: number; x1: number; y1: number }>();
  for (let sy = 8; sy < 200; sy++) {
    for (let sx = 0; sx < 256; sx++) {
      const px = (m.lineX[sy] + sx) & 511, py = m.lineY[sy] % 480;
      const n = (px >> 8) | (py >= 240 ? 2 : 0);
      const by = writer[ppu.bank(n) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)];
      const e = per.get(by) ?? { n: 0, x0: 999, y0: 999, x1: -1, y1: -1 };
      e.n++, (e.x0 = Math.min(e.x0, sx)), (e.y0 = Math.min(e.y0, sy)), (e.x1 = Math.max(e.x1, sx)), (e.y1 = Math.max(e.y1, sy));
      per.set(by, e);
    }
  }
  const slots = [];
  for (let s = 2; s < 0x20; s += 2) if (m.ram[0x547 + s]) slots.push(`${s.toString(16)}:${m.ram[0x547 + s].toString(16)}@${(m.ram[0x427 + s] | (m.ram[0x428 + s] << 8)) - (m.ram[0xc4] | (m.ram[0xc5] << 8)) - 16},${(m.ram[0x447 + s] | (m.ram[0x448 + s] << 8)) - (m.ram[0xc6] | (m.ram[0xc7] << 8))}`);
  console.log(`frame ${f}: slots ${slots.join(' ')}`);
  for (const [by, e] of [...per].sort((a, b) => b[1].n - a[1].n)) console.log(`  ${by.toString(16)}: ${e.n} px, box ${e.x0},${e.y0}-${e.x1},${e.y1}`);
}
