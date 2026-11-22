/**
 * Which RAM cells hold an enemy slot's kind: over the run, for enemy slot 2 (active while `$3E` has
 * bit 7), the cells that change only when the slot comes to life (a change in the frames it stays
 * alive is counted against the cell) and take several values over the run.
 *   node --experimental-strip-types --no-warnings src/experiments/kind-cells.ts [slot, 2]
 */
import { Run } from '../run.ts';

const slot = Number(process.argv[2] ?? 2);
const run = new Run();
const end = run.pads.length - 1;
const prev = new Uint8Array(0x800);
const inLife = new Uint32Array(0x800);
const atBirth = new Uint32Array(0x800);
const values = Array.from({ length: 0x800 }, () => new Set<number>());
let alive = false;
let births = 0;
for (let f = 309; f <= end; f++) {
  run.to(f);
  const r = run.m.ram;
  const now = (r[0x3c + slot] & 0x80) !== 0;
  for (let a = 0x30; a < 0x800; a++) {
    if (a >= 0x100 && a < 0x300) continue;
    if (now) values[a].add(r[a]);
    if (r[a] !== prev[a]) {
      if (now && alive) inLife[a]++;
      else if (now && !alive) atBirth[a]++;
    }
  }
  if (now && !alive) births++;
  alive = now;
  prev.set(r);
}
const rows = [];
for (let a = 0x30; a < 0x800; a++) {
  if (values[a].size >= 4 && inLife[a] <= births) rows.push({ a, life: inLife[a], birth: atBirth[a], n: values[a].size, v: [...values[a]].sort((p, q) => p - q) });
}
rows.sort((p, q) => p.life - q.life);
for (const x of rows.slice(0, 30))
  console.log(`$${x.a.toString(16).padStart(4, '0')}: changes in life ${x.life}, at birth ${x.birth}, ${x.n} values: ${x.v.map((v) => v.toString(16)).join(' ')}`);
console.log(`${births} births of slot ${slot}`);
