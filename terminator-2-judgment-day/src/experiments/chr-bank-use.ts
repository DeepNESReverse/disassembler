// Which frames of the TAS have given 1 KB CHR banks in any PPU slot (by the per-line record), and in which
// areas ($D1) — to know whether patching a bank touches anything but the screen meant.
//   node --experimental-strip-types --no-warnings src/experiments/chr-bank-use.ts 16,17,18,19,7e,7f [to]
import { Run } from '../run.ts';
const banks = new Set(process.argv[2].split(',').map((v) => parseInt(v, 16)));
const to = Number(process.argv[3] ?? 43000);
const run = new Run(); const r = run.m.ram;
const spans = new Map<string, [number, number]>();
for (let f = 1; f <= to; f++) {
  run.to(f);
  const lines = (run.m.ppu as unknown as { chrLines?: number[][] }).chrLines;
  if (!lines) continue;
  const hit = new Set<number>();
  for (let l = 0; l < 240; l += 8) for (const o of lines[l] ?? []) if (banks.has(o / 1024)) hit.add(o / 1024);
  for (const b of hit) { const k = `bank ${b.toString(16)} D1=${r[0xd1]}`; const s = spans.get(k); if (!s) spans.set(k, [f, f]); else s[1] = f; }
}
for (const [k, [a, b]] of spans) console.log(k, `${a}-${b}`);
