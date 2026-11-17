/**
 * The items of the run (STATUS §9): an enemy whose entry's byte 0 & 7 is n (1-4) leaves item n where
 * it falls — `$8700` (PRG bank $12000 at $8000) turns its slot into kind `$87BD` + 2 (n - 1) | $80
 * (`$873E`). Per item: the frame and place it appears (`$032A,X` x, `$0328,X` y), the frame its slot
 * stops being it and the hero's place then, and which cells of $0000-$07FF the hero's taking changes
 * (the frame before against 2 frames after; the sprite page and the busy cells left out).
 *   node --experimental-strip-types --no-warnings src/experiments/drops.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
const made: { f: number; slot: number }[] = [];
m.hooks.exec = (p) => {
  if (p === 0x873e && m.prgOffset(p) === 0x1273e) made.push({ f: run.frame, slot: m.cpu.x });
};
const items: { f: number; slot: number; kind: number; x: number; y: number; gone?: number; hero?: string; before?: Uint8Array; after?: Uint8Array }[] = [];
const busy = new Uint32Array(0x800);
let prev = m.ram.slice();
for (let f = 281; f <= 48400; f++) {
  const before = m.ram.slice();
  run.to(f);
  for (let a = 0; a < 0x800; a++) if (m.ram[a] !== prev[a]) busy[a]++;
  prev = m.ram.slice();
  while (made.length) {
    const d = made.shift()!;
    items.push({ f, slot: d.slot, kind: m.ram[0x327 + d.slot] & 0x7f, x: w(0x32a + d.slot), y: w(0x328 + d.slot) });
  }
  for (const it of items) {
    if (it.gone === undefined && (m.ram[0x327 + it.slot] & 0x7f) !== it.kind) {
      it.gone = f;
      it.hero = `hero ${w(0x2a6)},${m.ram[0x2a4]}`;
      it.before = before;
    }
    if (it.gone !== undefined && !it.after && f === it.gone + 2) it.after = m.ram.slice();
  }
}
for (const it of items) {
  const changed: string[] = [];
  if (it.before && it.after) {
    for (let a = 0; a < 0x800; a++) {
      if (a >= 0x100 && a < 0x300 && !(a >= 0x2a0 && a < 0x2c0)) continue;
      if (busy[a] > 20000) continue;
      if (it.before[a] !== it.after[a]) changed.push(`$${h(a, 4)} ${h(it.before[a])}→${h(it.after[a])}`);
    }
  }
  console.log(`item kind ${h(it.kind)} slot ${it.slot / 21} at frame ${it.f} x ${it.x} y ${it.y}; gone at ${it.gone} ${it.hero}: ${changed.slice(0, 24).join(' ')}`);
}
