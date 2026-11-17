/**
 * What lowers the HUD's count (the digits `$06BE` tens, `$06BF` units: the items left to gather in the
 * level, set to 10 — 60 at the igloos — and counted down): every frame it goes down, the objects (runs/census.json, object-census.ts)
 * whose slot was freed within 2 frames, with their kind, site and place, Bart's place beside them —
 * and which writes change it.
 *   node --experimental-strip-types --no-warnings src/experiments/pickups.ts
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';

type Spawn = { frame: number; slot: number; kind: number; site: number; args: number[]; map: number; x: number; y: number; end: number };
const census: Spawn[] = JSON.parse(readFileSync('runs/census.json', 'utf8'));
const run = new Run();
const m = run.m;
let pc = 0;
m.hooks.exec = (p) => (pc = p);
const raisers = new Map<string, number>();
m.hooks.write = (a) => {
  if (a === 0x6bf || a === 0x6be) {
    const k = `${pc.toString(16)} (prg ${m.prgOffset(pc).toString(16)})`;
    raisers.set(k, (raisers.get(k) ?? 0) + 1);
  }
};
let last = 0;
const h = (v: number, w = 2) => v.toString(16).padStart(w, '0');
const byKind = new Map<string, number>();
let ups = 0;
for (let f = 101; f <= run.pads.length - 1; f++) {
  run.to(f);
  const r = m.ram;
  const count = r[0x6be] * 10 + r[0x6bf];
  if (count === last - 1) {
    ups++;
    const gone = census.filter((s) => s.end >= f - 1 && s.end <= f + 2);
    const bart = [r[0x57b] | (r[0x57c] << 8), r[0x57d] | (r[0x57e] << 8)];
    const what = gone.map((s) => `kind ${h(s.kind)} look ${h(s.args[4])} site ${h(s.site, 5)} at ${s.x},${s.y}`).join('; ') || 'no slot freed';
    for (const s of gone) byKind.set(`${h(s.kind)}/${h(s.args[4])}`, (byKind.get(`${h(s.kind)}/${h(s.args[4])}`) ?? 0) + 1);
    if (ups <= 40 || process.env.ALL) console.log(`f${f} map ${h(r[0x6cd])} count ${count} Bart ${bart.join(',')}: ${what}`);
  }
  last = count;
}
console.log(`${ups} rises; by kind/look: ${[...byKind].map(([k, n]) => `${k}×${n}`).join(' ')}`);
console.log(`writers: ${[...raisers].map(([k, n]) => `${k}×${n}`).join(' ')}`);
