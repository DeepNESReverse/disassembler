/**
 * The frame numbers ($04A7,X/$04A8,X, §39) slot 0 (the T-800) and the bar's boss (kind $24) show over the
 * run's level 1, with how often, the first frame each is seen, and the 4-byte drawer entry ($8807 + 4n, bank 4).
 *   node --experimental-strip-types --no-warnings src/experiments/boss-frames.ts [last frame, default 9000]
 */
import { romFile } from '../rom.ts';
import { Run } from '../run.ts';
import { Machine } from '../machine.ts';
import { skinRom } from './skin-try.ts';

const last = Number(process.argv[2] ?? 9000);
const prg = romFile().subarray(16);
const entry = (n: number) => {
  const off = 4 * 0x2000 + ((0x8807 + 4 * n) & 0x1fff);
  return [...prg.subarray(off, off + 4)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
};
const run = process.env.SKIN ? new Run(new Machine(skinRom())) : new Run();
const hold = (process.env.HOLD ?? '').split(',').filter(Boolean).map((x) => x.split(':').map((h) => parseInt(h, 16)));
const m = run.m;
const hero = new Map<number, { n: number; first: number; e9: Set<number> }>();
const boss = new Map<number, { n: number; first: number; st: Set<number> }>();
for (let f = 2; f <= last; f++) {
  run.to(f);
  for (const [a, v] of hold) m.ram[a] = v;
  const fr = m.ram[0x4a7] | (m.ram[0x4a8] << 8);
  const h = hero.get(fr) ?? { n: 0, first: f, e9: new Set() };
  h.n++; h.e9.add(m.ram[0xe9]); hero.set(fr, h);
  for (let s = 2; s < 0x20; s += 2) {
    if (m.ram[0x547 + s] !== 0x24) continue;
    const b = m.ram[0x4a7 + s] | (m.ram[0x4a8 + s] << 8);
    const e = boss.get(b) ?? { n: 0, first: f, st: new Set() };
    e.n++; boss.set(b, e);
  }
}
const hx = (n: number) => '$' + n.toString(16).padStart(3, '0');
console.log('T-800 (slot 0): frame  count  first  $E9  entry');
for (const [k, v] of [...hero].sort((a, b) => a[0] - b[0])) console.log(hx(k), v.n, v.first, [...v.e9].join('/'), entry(k));
console.log('boss $24: frame  count  first  entry');
for (const [k, v] of [...boss].sort((a, b) => a[0] - b[0])) console.log(hx(k), v.n, v.first, entry(k));
