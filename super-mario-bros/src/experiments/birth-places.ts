// Where the enemy data puts an object and where the run's slot is born (STATUS §13): every birth
// in play with the slot's x and y, beside the enemy data entry of the area at that x.
//   node --experimental-strip-types --no-warnings src/experiments/birth-places.ts 1 1940
import { Run } from '../run.ts';
import { enemies } from '../enemies.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
let loaded = 0;
m.hooks.exec = (pc) => {
  if (pc === 0x9c22) loaded = m.ram[0x750] & 0x7f;
};
const was = new Uint8Array(6);
run.to(from);
for (let f = from; f <= to; f++) {
  run.to(f);
  for (let s = 0; s < 6; s++) {
    const flag = m.ram[0x0f + s];
    if (flag && !was[s] && m.ram[0x770] === 1) {
      const x = m.ram[0x6e + s] * 256 + m.ram[0x87 + s];
      const kind = m.ram[0x16 + s];
      const entry = enemies(loaded).find((e) => e.kind === 'enemy' && e.type === kind && Math.abs(e.x - x) < 24);
      console.log(`frame ${f} slot ${s}: kind $${kind.toString(16)} x ${x} y ${m.ram[0xcf + s]}; data ${entry && entry.kind === 'enemy' ? `x ${entry.x} y ${entry.y}` : 'none'}`);
    }
    was[s] = flag;
  }
}
