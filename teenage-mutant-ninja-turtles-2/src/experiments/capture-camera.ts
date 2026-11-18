/**
 * Per scene `$0042` in the FCEUX capture: the frames it spans, the camera `$B4:$B1` (screen : pixel)
 * from least to most, the NMI's scroll `$FD`/`$FC`, the IRQ handler `$0051`/`$0052` (the IRQ vector
 * jumps through `$0050`) and the values `$0607`, `$B3`, `$B6` took (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/capture-camera.ts
 */
import { readCapture } from '../capture.ts';

type S = { from: number; to: number; min: number; max: number; seen: Map<string, Set<number>> };
const scenes = new Map<number, S>();
const keys: [string, number][] = [
  ['fd', 0xfd],
  ['fc', 0xfc],
  ['b3', 0xb3],
  ['b6', 0xb6],
  ['b2', 0xb2],
  ['b5', 0xb5],
];
for (const c of readCapture()) {
  const s = c.ram[0x42];
  let e = scenes.get(s);
  if (!e) scenes.set(s, (e = { from: c.frame, to: c.frame, min: Infinity, max: -1, seen: new Map() }));
  e.to = c.frame;
  const x = c.ram[0xb4] * 256 + c.ram[0xb1];
  e.min = Math.min(e.min, x);
  e.max = Math.max(e.max, x);
  const irq = (c.ram[0x52] << 8) | c.ram[0x51];
  for (const [k, v] of [...keys.map(([k, a]) => [k, c.ram[a]] as [string, number]), ['irq', irq] as [string, number]]) {
    if (!e.seen.has(k)) e.seen.set(k, new Set());
    e.seen.get(k)!.add(v);
  }
}
const list = (s: Set<number>) => (s.size > 8 ? `${s.size} values` : [...s].map((v) => v.toString(16)).join(','));
for (const [s, e] of [...scenes].sort((a, b) => a[1].from - b[1].from)) {
  console.log(
    `scene ${s}: frames ${e.from}-${e.to}, camera ${e.min}-${e.max}; ` +
      [...e.seen].map(([k, v]) => `${k} ${list(v)}`).join('; '),
  );
}
