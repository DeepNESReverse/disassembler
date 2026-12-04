// Which RAM cell holds the level? Over FCEUX's capture of the TAS, the cells whose value changes
// rarely (2..40 times), stays small (< 32) and mostly goes up — a level counter's shape — with the
// frames each changes on.
//   node --experimental-strip-types --no-warnings src/experiments/level-cell-search.ts
import { readCapture } from '../capture.ts';

const last = new Int16Array(0x800).fill(-1);
const changes: [number, number][][] = Array.from({ length: 0x800 }, () => []);
let max = new Uint8Array(0x800);
for (const c of readCapture()) {
  for (let a = 0; a < 0x800; a++) {
    const v = c.ram[a];
    if (v !== last[a]) {
      changes[a].push([c.frame, v]);
      last[a] = v;
    }
    if (v > max[a]) max[a] = v;
  }
}
const found = [];
for (let a = 0x10; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x200) continue; // the stack
  const ch = changes[a].slice(1); // the first is power-on
  if (ch.length < 2 || ch.length > 40 || max[a] >= 32) continue;
  const ups = ch.filter((x, i) => i > 0 && x[1] > ch[i - 1][1]).length;
  const distinct = new Set(ch.map((x) => x[1])).size;
  if (distinct < 3 || ups < ch.length * 0.6 - 1) continue;
  found.push({ a, n: ch.length, distinct, ups });
}
found.sort((x, y) => y.distinct - x.distinct || x.n - y.n);
for (const f of found.slice(0, 25)) {
  const ch = changes[f.a].slice(1);
  console.log(
    `$${f.a.toString(16).padStart(4, '0')}: ${f.n} changes, ${f.distinct} values, ${f.ups} up — ` +
      ch.map(([fr, v]) => `${fr}:${v}`).join(' ')
  );
}
