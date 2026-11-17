/**
 * The console's RAM no CPU access of the whole run touches (read or write), as runs of free cells —
 * room for a cheat's routine (STATUS §27, §34, §38).
 *   [FROM=<frame>] node --experimental-strip-types --no-warnings src/experiments/free-ram.ts [frames]
 */
import { Run } from '../run.ts';

const frames = Number(process.argv[2] ?? 18589);
/** From this frame on (the game clears the RAM at power-on; `FROM=796`, the new game's start). */
const start = Number(process.env.FROM ?? 0);
const run = new Run();
const m = run.m;
run.to(start);
const used = new Uint8Array(0x800);
const read = m.hooks.read;
m.hooks.read = (a, v) => { read?.(a, v); if (a < 0x2000) used[a & 0x7ff] = 1; };
const write = m.hooks.write;
m.hooks.write = (a, v) => { write?.(a, v); if (a < 0x2000) used[a & 0x7ff] = 1; };
run.to(frames);
for (let a = 0; a < 0x800; ) {
  if (used[a]) { a++; continue; }
  let b = a;
  while (b < 0x800 && !used[b]) b++;
  if (b - a >= 4) console.log(`$${a.toString(16).padStart(4, '0')}-$${(b - 1).toString(16).padStart(4, '0')}: ${b - a}`);
  a = b;
}
