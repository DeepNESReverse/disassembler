/**
 * Per level ($02C0, while the field is on), across the run: the camera X ($0203:$0202, written by
 * `$AB31`), the vertical scroll the IRQ writes ($74 to $2005 at `$CEAF`), the rows the column builder
 * draws ($0257), the screen indexes it takes ($05 at `$AD78`) and the limits $89/$8A (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/camera-ranges.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
type S = { from: number; to: number; xs: [number, number]; ys: Set<number>; rows: Set<number>; idx: Set<number>; lim: Set<string> };
const per = new Map<number, S>();
let lv = -1;
m.hooks.exec = (pc) => {
  if (pc === 0xad78 && m.prgOffset(pc) === 0x0ed78) per.get(lv)?.idx.add(m.ram[5]);
};
for (let f = 284; f < run.pads.length; f++) {
  run.to(f);
  lv = m.ram[0x2c0];
  if (lv > 6) continue;
  let s = per.get(lv);
  if (!s) per.set(lv, (s = { from: f, to: f, xs: [1e9, -1], ys: new Set(), rows: new Set(), idx: new Set(), lim: new Set() }));
  s.to = f;
  const x = (m.ram[0x203] << 8) | m.ram[0x202];
  s.xs = [Math.min(s.xs[0], x), Math.max(s.xs[1], x)];
  s.ys.add(m.ram[0x74]);
  s.rows.add(m.ram[0x257]);
  s.lim.add(`${m.ram[0x89]}/${m.ram[0x8a]}`);
}
for (const [l, s] of per) {
  console.log(`level ${l}: frames ${s.from}-${s.to}  camera x ${s.xs.join('-')}  y {${[...s.ys].join(',')}}  rows {${[...s.rows].join(',')}}  screens {${[...s.idx].sort((a, b) => a - b).join(',')}}  $89/$8A {${[...s.lim].join(' ')}}`);
}
