/**
 * Game Genie patches tried on the run (STATUS §11): the run's own pads to `from`, then the patches
 * named (see SETS) put on the NES (src/game-genie.ts) — nothing written to the RAM — and the pads
 * given by HOLD (a held pad, -1 the run's own; default the run's own); every `every` frames and on
 * every change of the level, the level `$02C0`, the health `$02AB`, the lives `$02BE`, the
 * continues `$02BF`, the time `$0204`, the weapon `$02A2` and the hero's x `$02A7:$02A6`.
 *   node --experimental-strip-types --no-warnings src/experiments/gg-try.ts <from> <frames> <set,…> [every]
 */
import { gameGenie, encode, decode, type Code } from '../game-genie.ts';
import { Run } from '../run.ts';

const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });

/** A new game's first level (`$C902`: `LDA $0109` -> `LDA $FFxx`, a byte of the fixed bank that is n). */
const START_AT: Record<number, number> = { 1: 0x4e, 2: 0x65, 3: 0x62, 4: 0x92, 5: 0x96, 6: 0x84 };
const start = (n: number) => [P(0xc903, START_AT[n], 0x09), P(0xc904, 0xff, 0x01)];

export const SETS: Record<string, Code[]> = {
  // A blow takes no energy: `$810B LDA $02AB / BEQ $8118 / SEC / SBC $02AD …` (bank $1A000 at $8000) -> the
  // `BEQ` a `BNE`, so the health is stored back as it was.
  immortal: [P(0x810e, 0xd0, 0xf0)],
  // A life lost costs nothing: `DEC $02BE` at `$C578` -> `LDA $02BE`.
  lives: [P(0xc578, 0xad, 0xce)],
  // The time stands: `DEC $0204` at `$FB61` -> `LDA $0204`.
  time: [P(0xfb61, 0xad, 0xce)],
  // Every blow kills: `$DCB8` (the fixed bank) takes the blow's strength `$0330,X` off an object's
  // health `$032F,X` and stores 0 when it would be 0 or less (`BEQ $DCC3`), else the rest (`BCS $DCC9`)
  // -> that `BCS` to the next line, so the health is always 0.
  oneBlow: [P(0xdcc2, 0x00, 0x06)],
  start1: start(1), start2: start(2), start3: start(3), start4: start(4), start5: start(5), start6: start(6),
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const from = Number(process.argv[2] ?? 284);
  const count = Number(process.argv[3] ?? 600);
  const sets = (process.argv[4] ?? 'immortal').split(',').filter(Boolean);
  const every = Number(process.argv[5] ?? 60);
  // CODES="XXKPOIVZ …": the Genie's letters themselves instead of the sets (decoded back).
  const codes = process.env.CODES ? process.env.CODES.split(/[\s,]+/).filter(Boolean).map(decode) : sets.flatMap((s) => SETS[s] ?? []);
  console.log(`codes: ${codes.map(encode).join(' ')}`);
  const run = new Run();
  const hold = Number(process.env.HOLD ?? -1);
  if (hold >= 0) for (let i = 0; i < count + 2; i++) run.pads[from + i] = hold;
  run.to(from);
  gameGenie(run.m, codes);
  const r = run.m.ram;
  let level = -1;
  for (let f = from + 1; f <= from + count; f++) {
    run.to(f);
    if (r[0x2c0] !== level || (f - from) % every === 0)
      console.log(`${f}: level ${r[0x2c0]} health ${r[0x2ab]} lives ${r[0x2be]} continues ${r[0x2bf]} time ${r[0x204]} weapon ${r[0x2a2]} x ${r[0x2a6] | (r[0x2a7] << 8)}`);
    level = r[0x2c0];
  }
}
