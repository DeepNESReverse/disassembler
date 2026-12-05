/**
 * Which CHR banks the background is drawn with, line by line (the 1 KB banks at the pattern table
 * PPUCTRL bit 4 names), and the background palette at the frame's end.
 *   chr-lines.ts <frame> …
 */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
const m = run.m;
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const h = (n: number) => n.toString(16).padStart(2, '0');
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f - 1);
  const seen: string[] = [];
  const prev = m.ppu as unknown as { scanline(l: number): void };
  const orig = prev.scanline.bind(prev);
  prev.scanline = (l: number) => {
    if (l < 240) {
      const base = (m.ppu.ctrl & 0x10) << 8;
      const banks = [0, 1, 2, 3].map((q) => h(mapper.chrAt(base + q * 0x400) >> 10)).join(' ');
      const s = `${banks}`;
      if (!seen.length || !seen[seen.length - 1].endsWith(s)) seen.push(`line ${l}: ${s}`);
    }
    orig(l);
  };
  run.to(f);
  prev.scanline = orig;
  console.log(f, 'area $80', h(m.ram[0x80]), seen.join(' | '), 'pal', [...m.ppu.palette.subarray(0, 16)].map(h).join(' '));
}
