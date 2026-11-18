/**
 * The Technodrome's escalator (scene 10, camera at 2 304, STATUS §11): the field's nametable frame by
 * frame while the camera stands — which cells change, how often the whole picture comes back (the
 * animation's period), and each state's first frame.
 *   node --experimental-strip-types --no-warnings src/experiments/escalator-cycle.ts [from 85100] [to 86260]
 */
import { Run } from '../run.ts';

const [from = 85100, to = 86260] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
run.to(from - 1);
const states = new Map<string, number[]>();
const order: string[] = [];
const changed = new Map<number, number>();
let prev: Uint8Array | null = null;
for (let f = from; f <= to; f++) {
  run.to(f);
  // Camera 2 304 = screen 9: nametable 1 holds it (screen k in nametable k & 1).
  const nt = ppu.vram.slice(ppu.bank(1), ppu.bank(1) + 0x3c0);
  if (prev) for (let i = 0; i < nt.length; i++) if (nt[i] !== prev[i]) changed.set(i, (changed.get(i) ?? 0) + 1);
  prev = nt;
  const key = Buffer.from(nt).toString('base64');
  if (!states.has(key)) (states.set(key, []), order.push(key));
  states.get(key)!.push(f);
}
console.log(`${order.length} pictures over ${to - from + 1} frames`);
for (const [i, k] of order.entries()) {
  const fs = states.get(k)!;
  const gaps = fs.slice(1).map((v, j) => v - fs[j]).filter((g) => g > 1);
  console.log(`picture ${i}: first ${fs[0]}, ${fs.length} frames, comes back after ${[...new Set(gaps)].slice(0, 6).join(',')}`);
}
const cells = [...changed.keys()].sort((a, b) => a - b);
const rows = new Map<number, number[]>();
for (const c of cells) (rows.get(c >> 5) ?? rows.set(c >> 5, []).get(c >> 5)!).push(c & 31);
for (const [r, cs] of rows) console.log(`row ${r}: columns ${cs.join(' ')}`);
