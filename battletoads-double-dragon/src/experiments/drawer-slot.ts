/**
 * Which zero-page cell holds the slot being drawn when the sprite drawer writes the sprite page: for
 * every sprite x written (`$0203,X`), the cells whose value is a slot (0-14) whose object's screen x
 * (`$03EF/$03FE` − the camera) is within 48 px of the sprite; the cell that agrees most often.
 *   node --experimental-strip-types --no-warnings src/experiments/drawer-slot.ts <from> <to>
 */
import { runAt } from '../state-cache.ts';
import { camera } from '../check.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = runAt(from);
const agree = new Uint32Array(256);
let writes = 0;
const pcs = new Map<number, number>();
let pc = 0;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
run.m.hooks.write = (a, v) => {
  if (a < 0x200 || a > 0x2ff || (a & 3) !== 3) return;
  if (process.env.DRAWER && !(run.m.prgOffset(pc) >= 0x30e00 && run.m.prgOffset(pc) < 0x30ea0)) return;
  writes++;
  pcs.set(run.m.prgOffset(pc), (pcs.get(run.m.prgOffset(pc)) ?? 0) + 1);
  const r = run.m.ram;
  const cam = camera(run);
  for (let c = 0; c < 256; c++) {
    const s = r[c];
    if (s > 14) continue;
    const x = ((r[0x3ef + s] << 8) | r[0x3fe + s]) - cam.x;
    if (Math.abs(x - v) < 48) agree[c]++;
  }
};
run.to(to);
const best = [...agree].map((n, c) => [c, n]).sort((a, b) => b[1] - a[1]).slice(0, 6);
console.log(`${writes} sprite x writes; cells: ${best.map(([c, n]) => `$${c.toString(16)} ${n}`).join(', ')}`);
console.log(`writers: ${[...pcs].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([o, n]) => `prg ${o.toString(16)}×${n}`).join(' ')}`);
