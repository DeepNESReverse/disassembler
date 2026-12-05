/**
 * What the field is drawn with (STATUS §4): on sampled frames of a stage's visit (src/visit.ts), the
 * pattern table the background uses (PPUCTRL bit 4 on the field's lines), the CHR ROM behind it (the
 * machine's per-line CHR map, 1 KB slots), the section's `$12`/`$13`, and the PPU's background
 * palette next to the buffer `$0100-$0110` the row's palette byte fills (`$9FBB-$9FCD`), and every
 * instruction that writes the PPU's palette `$3F00-$3F1F` (the NMI's copy of `$0100-$011F` at `$D98D`; the
 * status bar's split).
 *
 *   node --experimental-strip-types --no-warnings src/experiments/field-banks.ts <stage> [--from 400] [--to 3000] [--every 200]
 */
import { intoStage } from '../visit.ts';
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';

const n = Number(positional()[0] ?? 1);
const from = Number(opt('from') ?? 400);
const to = Number(opt('to') ?? 3000);
const every = Number(opt('every') ?? 200);
const run = intoStage(n);
const m = run.m;
const ppu = m.ppu as unknown as { chrLines: number[][]; palette: Uint8Array };
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
const seen = new Map<string, number>();
// Who writes the palette: each write to $2007 with the PPU address in $3F00-$3F1F, by instruction,
// with the addresses it wrote and the RAM the value was last read from.
const ppuV = m.ppu as unknown as { v: number };
let pc = 0;
let lastRead = -1;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  pc = p;
  exec?.(p);
};
m.hooks.read = (a) => {
  if (a < 0x800) lastRead = a;
};
const palWrites = new Map<string, { n: number; lo: number; hi: number; from: Set<number> }>();
m.hooks.write = (a) => {
  if (a !== 0x2007) return;
  const v = ppuV.v & 0x3fff;
  if (v < 0x3f00) return;
  const k = `$${h(pc, 4)}`;
  const e = palWrites.get(k) ?? { n: 0, lo: 0xffff, hi: 0, from: new Set<number>() };
  e.n++;
  e.lo = Math.min(e.lo, v);
  e.hi = Math.max(e.hi, v);
  e.from.add(lastRead);
  palWrites.set(k, e);
};
for (let f = from; f <= to; f++) {
  run.to(f);
  const r = m.ram;
  // Every field line's pattern table and its CHR (the 4 KB the background half points at).
  for (let line = 0; line < 194; line++) {
    const half = (m.lineCtrl[line] >> 4) & 1;
    const slots = ppu.chrLines[line]?.slice(half * 4, half * 4 + 4) ?? [];
    const k = `bg table $${half ? '1000' : '0000'}, CHR ${slots.map((s) => h(s, 5)).join(' ')}, $12 ${h(r[0x12])} $13 ${h(r[0x13])}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  if (f % every === 0) {
    const pal = [...ppu.palette.subarray(0, 16)].map((v) => h(v)).join(' ');
    const buf = [...r.subarray(0x100, 0x111)].map((v) => h(v)).join(' ');
    console.log(`frame ${f}: camera $${h((r[0x28] << 8) | r[0x27], 4)} $59 ${h(r[0x59])} | PPU $3F00-0F ${pal} | $0100-10 ${buf}`);
  }
}
for (const [k, e] of palWrites)
  console.log(`palette written at ${k}: ${e.n} bytes to PPU $${h(e.lo, 4)}-$${h(e.hi, 4)}, the values last read from RAM ${[...e.from].sort((a, b) => a - b).map((a) => (a < 0 ? '-' : '$' + h(a, 4))).slice(0, 3).join(' ')}…${[...e.from].sort((a, b) => a - b).slice(-1).map((a) => '$' + h(a, 4))}`);
console.log('field lines by what they were drawn with:');
for (const [k, c] of [...seen].sort((a, b) => b[1] - a[1])) console.log(`  ${c} ${k}`);
