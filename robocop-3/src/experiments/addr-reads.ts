/**
 * Every CPU read of the cartridge addresses given over the whole run (power-on to the end), by the
 * 8 KB bank at the address then and the value read: does a Game Genie code's address ever come up
 * in another bank with the same byte (STATUS §12)?
 *   node --experimental-strip-types --no-warnings src/experiments/addr-reads.ts <address hex> …
 */
import { Run } from '../run.ts';

const want = new Set(process.argv.slice(2).map((h) => parseInt(h, 16)));
const run = new Run();
const n = run.m.nes as unknown as { read(a: number): number };
const read = n.read.bind(n);
const seen = new Map<string, number>();
n.read = (a: number) => {
  const v = read(a);
  if (want.has(a)) {
    const k = `$${a.toString(16)} bank ${run.m.nes.mapper.bankAt(a)} value ${v.toString(16)}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  return v;
};
run.to(run.pads.length - 1);
for (const [k, c] of [...seen].sort()) console.log(`${k}: ${c} reads`);
