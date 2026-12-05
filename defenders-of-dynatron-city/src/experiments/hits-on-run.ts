/**
 * The hits of the whole run: the hero hurt ($AC38 and $AC60 in bank 9 store HEALTH after a hit's
 * damage), enemies hit ($B18A, bank 9: the attacker's damage added to $0540,Y) and put down ($AE32:
 * the dying state $96/$9D), the 35-hit counter ($AD99) — with how many hits each enemy took before it
 * went down, by street-cleared count $07FA and the attacker's kind.
 *   node --experimental-strip-types --no-warnings src/experiments/hits-on-run.ts [to]
 */
import { Run } from '../../libs/kit/src/run.ts';

const run = new Run();
const m = run.m;
const to = Number(process.argv[2] ?? run.pads.length - 1);
const n = new Map<string, number>();
const count = (k: string) => n.set(k, (n.get(k) ?? 0) + 1);
const hitsOn = new Map<number, number>();
const downAfter = new Map<string, number>();
const firstHits: string[] = [];
const multi: string[] = [];
const hitFrames = new Map<number, number[]>();
m.hooks.exec = (pc) => {
  if (pc < 0xa000 || pc >= 0xc000 || m.bankAt(pc) !== 9) return;
  if (pc === 0xac38 || pc === 0xac60) count(`$${pc.toString(16)} HEALTH stored`);
  if (pc === 0xad99) count('$AD99 35-hit counter');
  if (pc === 0xb18a) {
    const y = m.ram[0x88];
    hitsOn.set(y, (hitsOn.get(y) ?? 0) + 1);
    hitFrames.set(y, [...(hitFrames.get(y) ?? []), run.frame + 1]);
    count('$B18A enemy hit');
    if (firstHits.length < 12) firstHits.push(`f${run.frame + 1} slot ${y} attacker kind ${(m.ram[0x600 + m.ram[0x89]] & 0x1f).toString(16)} $0540 ${m.ram[0x540 + y]} $07FA ${m.ram[0x7fa]}`);
  }
  if (pc === 0xae32) {
    const y = m.cpu.y;
    count('$AE32 enemy down');
    const k = `${hitsOn.get(y) ?? 0} hit(s), $07FA ${m.ram[0x7fa]}`;
    downAfter.set(k, (downAfter.get(k) ?? 0) + 1);
    if ((hitsOn.get(y) ?? 0) > 1) multi.push(`f${run.frame + 1} area $${m.ram[0x80].toString(16)} slot ${y} kind $${(m.ram[0x600 + y] & 0x1f).toString(16)} hits on ${hitFrames.get(y)!.join(',')}`);
    hitsOn.set(y, 0);
    hitFrames.set(y, []);
  }
};
run.to(to);
for (const [k, v] of n) console.log(`${k}: ${v}`);
console.log('enemies down after:', [...downAfter].map(([k, v]) => `${k} ×${v}`).join('; '));
console.log('first hits:', firstHits.join('\n  '));
console.log('enemies down after more than one hit:\n  ' + multi.join('\n  '));
