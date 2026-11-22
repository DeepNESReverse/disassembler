/**
 * Level 2's ride (area 10): for every column the builder makes (`$A305` called from the column code
 * `$A083`, bank 5), the camera x and the map x it reads (`$20:$1F`): how the ride's walls are picked
 * from the map. Prints the runs where map x − camera x stays the same.
 *   node --experimental-strip-types --no-warnings src/experiments/bike-columns.ts [from] [to]
 */
import { runAt } from '../state-cache.ts';
import { camera } from '../check.ts';

const [from = 12300, to = 19200] = process.argv.slice(2).map(Number);
const run = runAt(from);
const exec = run.m.hooks.exec;
const cols: [number, number, number][] = [];
run.m.hooks.exec = (p) => {
  exec?.(p);
  if (p === 0xa305 && run.m.prgOffset(p) === 0x2a305) {
    const r = run.m.ram;
    const s = r[0x1ff - 0] ; // unused: the caller is read from the stack below
    void s;
    const sp = run.m.nes.cpu.s;
    const ret = run.m.ram[0x100 + ((sp + 1) & 0xff)] | (run.m.ram[0x100 + ((sp + 2) & 0xff)] << 8);
    if (ret !== 0xa085) return; // the column code's JSR $A305 at $A083 (it pushes $A085)
    cols.push([run.frame, camera(run).x, (r[0x20] << 8) | r[0x1f]]);
  }
};
run.to(to);
let start = 0;
for (let i = 1; i <= cols.length; i++) {
  const d = (c: [number, number, number]) => c[2] - c[1];
  if (i === cols.length || Math.abs(d(cols[i]) - d(cols[i - 1])) > 16) {
    const a = cols[start];
    const b = cols[i - 1];
    console.log(`frames ${a[0]}-${b[0]}: camera ${a[1]}-${b[1]}, map x ${a[2]}-${b[2]} (map − camera ${a[2] - a[1]})`);
    start = i;
  }
}
