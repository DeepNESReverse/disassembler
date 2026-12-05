/**
 * How enemies go down, and our one-hit codes (STATUS §6). A street robot hit while standing ($AF6D,
 * bank 9) adds the hit's damage to $0540,Y ($B18A) and, at $B1E0[$07FA] (3 … 8 by streets cleared),
 * is only knocked down ($AF85 → state $4C/$38/$53/$3F); hit again while down ($AE02) it is destroyed
 * ($AE22 → state $96/$9D). The clones count hits in $0540,Y up to 35 ($ADA4), 25 ($AE5A), 30 ($B069).
 * Ours: the standing hit's knock-down `JSR $B171` at $AF85 → `JMP $AE22` (destroyed at once), the kill
 * check at $B1AA pointed at $BB02 (bytes ≤ 1: any damage counts), the clones' counts → 1.
 * Each from a frame of the run with its pads, with and without: the hits, knock-downs and kills.
 *   node --experimental-strip-types --no-warnings src/experiments/one-hit.ts [from:frames …]
 */
import { encode } from '../../libs/kit/src/game-genie.ts';
import { Trials } from './trials.ts';

export const ONE_HIT = [
  encode({ address: 0xb1ab, value: 0x02, compare: 0xe0 }), encode({ address: 0xb1ac, value: 0xbb, compare: 0xb1 }),
  encode({ address: 0xaf85, value: 0x4c, compare: 0x20 }), encode({ address: 0xaf86, value: 0x22, compare: 0x71 }), encode({ address: 0xaf87, value: 0xae, compare: 0xb1 }),
];
export const CLONES = [encode({ address: 0xada5, value: 0x01, compare: 0x23 }), encode({ address: 0xae5b, value: 0x01, compare: 0x19 }), encode({ address: 0xb06a, value: 0x01, compare: 0x1e })];

if (process.argv[1]?.endsWith('one-hit.ts')) {
  const args = process.argv.slice(2).map((a) => a.split(':').map(Number));
  const stretches = args.length ? args : [[7700, 500], [10450, 500]];
  const t = new Trials(stretches.map(([f]) => f));
  const m = t.m;
  let log: string[] = [];
  const at = (s: string) => log.push(`${t.run.frame + 1} ${s}`);
  m.hooks.exec = (pc) => {
    if (pc < 0xa000 || pc >= 0xc000 || m.bankAt(pc) !== 9) return;
    if (pc === 0xb1aa) at(`hit ${m.cpu.a}`);
    if (pc === 0xaf85) at('knocked down');
    if (pc === 0xae32) at('destroyed');
    if (pc === 0xada4 || pc === 0xae5a || pc === 0xb069) at(`clone hit ${m.cpu.a} ($${pc.toString(16)})`);
  };
  for (const [from, n] of stretches)
    t.compare(`enemies from ${from}`, [['the game', null], ['one hit', { gg: [...ONE_HIT, ...CLONES].join(' ') }]], from, n, () => { log = []; return {}; }, () => {}, () => log.slice(0, 16).join(', '));
}
