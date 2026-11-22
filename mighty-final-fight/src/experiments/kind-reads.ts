/**
 * Who reads the kind records `$8442 + 4k` (bank 8 at `$8000`) over the run, and for which slot (X)
 * and kind k: whether every enemy's birth goes through that table (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/experiments/kind-reads.ts [to]
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const to = Number(process.argv[2] ?? run.pads.length - 1);
const byPc = new Map<string, number>();
const births: string[] = [];
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  if (a < 0x8442 || a >= 0x85e6 || m.ram[0xf2] !== 8) return;
  const k = (a - 0x8442) >> 2;
  const key = `pc $${pc.toString(16)} byte ${(a - 0x8442) & 3}`;
  byPc.set(key, (byPc.get(key) ?? 0) + 1);
  if (((a - 0x8442) & 3) === 0) births.push(`${run.frame + 1}:${m.nes.cpu.x.toString(16)}=${k.toString(16)}`);
};
run.to(to);
for (const [k, n] of [...byPc].sort()) console.log(`${k}: ${n}`);
console.log(`${births.length} births: ${births.slice(0, 60).join(' ')}`);
