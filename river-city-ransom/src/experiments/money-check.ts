/**
 * The money a beaten enemy pays (STATUS §8): `$EB9D` is called with the enemy's gang or boss number
 * and adds the 2-byte BCD value at `$EC2A + 2 n` (cents, dollars) to the player's money `$04C7-$04C9`
 * (`$EBDC`). Over the whole run: every call's number, the table's value and the money before and after.
 *   node --experimental-strip-types --no-warnings src/experiments/money-check.ts
 */
import { Run } from '../run.ts';
import { PRG } from '../level.ts';

const fixed = (a: number) => PRG[0x1c000 + (a - 0xc000)];
const bcd = (v: number) => (v >> 4) * 10 + (v & 15);
const value = (n: number) => bcd(fixed(0xec2a + 2 * n)) + 100 * bcd(fixed(0xec2b + 2 * n));
const money = (r: Uint8Array) => bcd(r[0x4c7]) + 100 * bcd(r[0x4c8]) + 10000 * bcd(r[0x4c9]);
const run = new Run();
const calls: { f: number; n: number; before: number }[] = [];
const exec = run.m.hooks.exec;
run.m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc === 0xeb9d) calls.push({ f: run.frame + 1, n: (run.m.nes.cpu as unknown as { a: number }).a, before: money(run.m.ram) });
};
let ok = 0;
let done = 0;
for (let f = 461; f < 18898; f++) {
  run.to(f);
  while (done < calls.length) {
    const c = calls[done++];
    const after = money(run.m.ram);
    const good = after - c.before === value(c.n) || (after === 99999 && c.before + value(c.n) > 99999);
    if (good) ok++;
    console.log(`frame ${c.f}: n ${c.n.toString(16)} pays ${value(c.n)}¢: ${c.before} → ${after} ${good ? 'ok' : 'DIFFERS'}`);
  }
}
console.log(`${ok} of ${calls.length} kills paid the table's value`);
const table = Array.from({ length: 0x20 }, (_, n) => `${n.toString(16)}:$${(value(n) / 100).toFixed(2)}`);
console.log(table.join(' '));
