// §40: what the title waits for — the frame its fade-out starts (the palette RAM $0100-$011F leaving its colours)
// on its second showing (left alone), and the RAM bytes that changed in the frames just before it after having
// stood still for long (a music driver's "song over", a counter's last step), with their history.
//   node --experimental-strip-types --no-warnings src/experiments/title-exit-ram.ts [from to]
import { Run } from '../run.ts';
import { titleOn } from '../screen/title-split.ts';

const [from, to] = (process.argv.slice(2).length ? process.argv.slice(2) : ['5500', '6930']).map(Number);
const run = new Run(), m = run.m;
for (let f = 1012; f < Math.max(to + 10, run.pads.length); f++) run.pads[f] = 0;
const snaps = new Map<number, Uint8Array>();
let fade = -1, pal0: Uint8Array | null = null;
for (let f = from; f <= to; f++) {
  run.to(f);
  if (!titleOn(m.ram)) continue;
  snaps.set(f, m.ram.slice(0, 0x800));
  const pal = m.ram.slice(0x100, 0x120);
  if (!pal0 && f > from + 200) pal0 = pal;
  if (pal0 && fade < 0 && pal.some((v, i) => v !== pal0![i])) fade = f;
}
console.log(`fade starts at ${fade}`);
const frames = [...snaps.keys()].filter((f) => f < fade);
const lastStill = (a: number, f: number) => { let k = f - 1; while (snaps.has(k) && snaps.get(k)![a] === snaps.get(f)![a]) k--; return k; };
for (let a = 0; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x120) continue;
  for (const f of frames.slice(-12)) {
    const prev = snaps.get(f - 1); if (!prev) continue;
    const v = snaps.get(f)![a];
    if (prev[a] === v) continue;
    const still = (f - 1) - lastStill(a, f - 1);
    if (still < 60) continue;
    console.log(`$${a.toString(16).padStart(4, '0')}: ${prev[a]} → ${v} at ${f} (still ${still} frames before)`);
  }
}
