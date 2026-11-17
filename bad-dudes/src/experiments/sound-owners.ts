/**
 * The sound's owners as take-pack.ts tells them (STATUS §7), checked against the driver's masks:
 * an effect's write should go to a channel the effect holds (`$060A`, bit $08 >> channel), a
 * song's to one the song plays (`$060B`) and the effect does not hold, but for `$88D8` giving a
 * channel back. Counts per owner and channel, and how many break the rule.
 *   node --experimental-strip-types --no-warnings src/experiments/sound-owners.ts [from] [to]
 */
import { Run } from '../run.ts';

const [from = 0, to = 48400] = process.argv.slice(2).map(Number);
const OWNER_AT = new Map([
  [0x8014, 0], [0x811f, 0], [0x81b7, 0x40], [0x81bd, 0x40], [0x8246, 0x40], [0x8215, 0x80],
  [0x833a, 0x80], [0x837c, 0], [0x8384, 0x80], [0x8357, 0x80], [0x88d8, 0x40], [0x89d6, 0x80],
]);
const run = new Run();
const m = run.m;
let owner = 0;
let restoring = false;
m.hooks.exec = (p) => {
  const o = OWNER_AT.get(p);
  if (o !== undefined && m.prgOffset(p) === p - 0x8000) {
    owner = o;
    restoring = p === 0x88d8;
  }
};
const counts = new Map<string, number>();
const add = (k: string) => counts.set(k, (counts.get(k) ?? 0) + 1);
run.to(from);
m.hooks.write = (a, v) => {
  if (a < 0x4000 || a > 0x4013) return;
  const ch = (a - 0x4000) >> 2;
  const bit = ch < 4 ? 0x08 >> ch : 0;
  const name = owner === 0x40 ? 'music' : owner === 0x80 ? 'effect' : 'both';
  add(`${name} ch${ch}`);
  if (owner === 0x80 && ch < 4 && !(m.ram[0x60a] & bit)) add(`effect on a channel $060A does not hold: ch${ch}`);
  if (owner === 0x40 && ch < 4 && !restoring && m.ram[0x60a] & bit) add(`music on a channel an effect holds: ch${ch}`);
  void v;
};
run.to(to);
for (const [k, n] of [...counts].sort()) console.log(`${n}\t${k}`);
