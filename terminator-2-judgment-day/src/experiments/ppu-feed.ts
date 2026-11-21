// Where a screen's nametable comes from: during the given frames, every $2007 write with the PPU address it
// goes to ($2000-$23FF only by default) and the last PRG read before it (the source), grouped into runs.
//   node --experimental-strip-types --no-warnings src/experiments/ppu-feed.ts from to
import { Run } from '../run.ts';
const [a, b] = process.argv.slice(2).map(Number);
const run = new Run(); const m = run.m;
// ZERO_FROM=n: no pads from n on (a left-alone stretch, e.g. the story after the title: 1012).
if (process.env.ZERO_FROM) for (let f = Number(process.env.ZERO_FROM); f < run.pads.length; f++) run.pads[f] = 0;
let lastRead = -1, lastReadPc = 0, pc0 = 0, vaddr = 0, latch = 0, hi = true;
m.hooks.exec = (pc) => { pc0 = pc; };
m.hooks.read = (ad) => { if (ad >= 0x8000 && (ad < pc0 || ad > pc0 + 2)) { lastRead = ad; lastReadPc = pc0; } };
const runs: string[] = []; let cur: { v0: number; v1: number; s0: number; s1: number; pc: number; n: number } | null = null;
m.hooks.write = (ad, v) => {
  if (run.frame < a) return;
  if (ad === 0x2006) { if (hi) latch = v << 8; else vaddr = latch | v; hi = !hi; return; }
  if (ad === 0x2002) { hi = true; return; }
  if (ad !== 0x2007) return;
  const va = vaddr & 0x3fff; vaddr = (vaddr + ((m.ppu as unknown as { ctrl: number }).ctrl & 4 ? 32 : 1)) & 0x3fff;
  if (va < 0x2000 || va >= 0x2400) return;
  if (cur && va === cur.v1 + 1 && lastRead === cur.s1 + 1) { cur.v1 = va; cur.s1 = lastRead; cur.n++; return; }
  if (cur) runs.push(`ppu ${cur.v0.toString(16)}-${cur.v1.toString(16)} from ${cur.s0.toString(16)}-${cur.s1.toString(16)} (${cur.n}) by ${cur.pc.toString(16)}`);
  cur = { v0: va, v1: va, s0: lastRead, s1: lastRead, pc: lastReadPc, n: 1 };
};
run.to(b);
if (cur) runs.push(`ppu ${cur.v0.toString(16)}-${cur.v1.toString(16)} from ${cur.s0.toString(16)}-${cur.s1.toString(16)} (${cur.n}) by ${cur.pc.toString(16)}`);
console.log(runs.length, 'runs');
// Summary by the writer's pc: the PPU range and the source range it read.
const by = new Map<string, { v0: number; v1: number; s0: number; s1: number; n: number }>();
for (const line of runs) {
  const mm = line.match(/ppu (\w+)-(\w+) from (-?\w+)-(-?\w+) \((\d+)\) by (\w+)/);
  if (!mm) continue;
  const [v0, v1, s0, s1, n] = [mm[1], mm[2], mm[3], mm[4], mm[5]].map((x) => parseInt(x, x === mm[5] ? 10 : 16));
  const k = mm[6]; const e = by.get(k);
  if (!e) by.set(k, { v0, v1, s0, s1, n }); else { e.v0 = Math.min(e.v0, v0); e.v1 = Math.max(e.v1, v1); e.s0 = Math.min(e.s0, s0); e.s1 = Math.max(e.s1, s1); e.n += n; }
}
for (const [k, e] of by) console.log(`by ${k}: ppu ${e.v0.toString(16)}-${e.v1.toString(16)}, source ${e.s0.toString(16)}-${e.s1.toString(16)}, ${e.n} bytes`);
