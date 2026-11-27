// The enemy slots on frames of the run (STATUS §13): per slot X the flag `$0F,X`, the kind `$16,X`,
// x `$6E,X:$87,X`, y `$CF,X`, and a candidate for its sprite offset `$06E5,X` with the sprite page's
// entries there (y, tile, attr, x).
//   node --experimental-strip-types --no-warnings src/experiments/enemy-slots.ts 400 1000
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
for (const f of process.argv.slice(2).map(Number).sort((a, b) => a - b)) {
  run.to(f);
  const r = m.ram;
  console.log(`frame ${f}: camera ${r[0x71a] * 256 + r[0x71c]}`);
  for (let x = 0; x < 7; x++) {
    if (!r[0x0f + x]) continue;
    const off = r[0x6e5 + x];
    const spr = [...Array(6).keys()].map((k) => r.subarray(0x200 + off + k * 4, 0x204 + off + k * 4)).map((s) => `${s[3]},${s[0]}:${s[1].toString(16)}`);
    console.log(`  slot ${x}: flag ${r[0x0f + x].toString(16)} kind $${r[0x16 + x].toString(16)} x ${r[0x6e + x] * 256 + r[0x87 + x]} y ${r[0xcf + x]}  $06E5 ${off.toString(16)}: ${spr.join(' ')}`);
  }
}
