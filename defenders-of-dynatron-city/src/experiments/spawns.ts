/**
 * Probe: every object the run makes — a write of a new kind (low 5 bits) into a slot's `$0600+k`
 * (k 0-31), with the frame, the area `$80`, the writer's PC and PRG offset. Prints one line per
 * (kind, writer, slot, area) with the count and the first frames.
 *   node --experimental-strip-types --no-warnings src/experiments/spawns.ts [from] [to]
 */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
const from = Number(process.argv[2] ?? 0), to = Number(process.argv[3] ?? run.pads.length - 1);
run.to(from);
const m = run.m;
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
const made: { f: number; slot: number; kind: number; pc: number; prg: number; area: number }[] = [];
m.hooks.write = (a, v) => {
  if (a < 0x600 || a >= 0x620 || v === 0) return;
  const old = m.ram[a];
  if ((v & 0x1f) === (old & 0x1f) && old !== 0) return;
  made.push({ f: run.frame + 1, slot: a - 0x600, kind: v & 0x1f, pc: m.cpu.pc, prg: m.prgOffset(m.cpu.pc), area: m.ram[0x80] });
};
for (let f = from; f <= to; f++) run.to(f);
const byKey = new Map<string, number[]>();
for (const s of made) {
  const k = `kind ${h(s.kind)} by $${h(s.pc, 4)} (prg ${h(s.prg, 5)}) slot ${h(s.slot)} area ${h(s.area)}`;
  (byKey.get(k) ?? byKey.set(k, []).get(k)!).push(s.f);
}
for (const [k, fs] of [...byKey].sort()) console.log(k, `×${fs.length}`, fs.slice(0, 8).join(' '));
