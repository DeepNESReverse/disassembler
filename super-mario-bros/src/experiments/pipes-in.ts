// The pipes one can go down (top `$10`) in an area, beside its enemy-data pointers (STATUS §10).
//   node --experimental-strip-types --no-warnings src/experiments/pipes-in.ts 28:1 2a:4 …   (area hex:world 0-7)
import { build } from '../maps.ts';
import { enemies } from '../enemies.ts';

for (const arg of process.argv.slice(2)) {
  const [a, w] = arg.split(':').map((v, i) => (i ? Number(v) : parseInt(v, 16)));
  const cols = build(a, w).columns;
  const tops = cols.map((c, i) => (c.includes(0x10) ? i : -1)).filter((i) => i >= 0);
  const ptr = enemies(a)
    .filter((e) => e.kind === 'pointer' && e.world === w)
    .map((e) => (e.kind === 'pointer' ? `${e.x >> 4}→$${e.to.toString(16)}p${e.toPage}` : ''));
  console.log(`$${a.toString(16)} world ${w + 1}: pipe tops $10 at columns ${tops.join(',')}; pointers at columns ${ptr.join(' ')}`);
}
