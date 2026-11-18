/**
 * Jumping in the air (STATUS §12): from a run frame where he stands, A tapped (2 frames down, then
 * up) every `EVERY` frames for `TAPS` taps, then nothing — the highest he goes (`$91`), the frame he
 * is back on the ground, whether the pause (`$33`) came on, with each set (`SETS=none,airJump`).
 * `HOLD=1` holds A instead of tapping it. `RIGHT=1` holds Right too.
 *   node --experimental-strip-types --no-warnings src/experiments/air-jump-try.ts <frame>
 */
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';
import { Run } from '../run.ts';

const from = Number(process.argv[2]);
const every = Number(process.env.EVERY ?? 16);
const taps = Number(process.env.TAPS ?? 6);
for (const name of (process.env.SETS ?? 'none,airJump').split(',')) {
  const run = new Run();
  run.to(from);
  for (const s of name.split('+')) if (SETS[s]?.codes) gameGenie(run.m, SETS[s].codes!);
  const r = run.m.ram;
  const y0 = r[0x91];
  const x0 = (r[0x84] << 8) | r[0x77];
  let top = y0;
  let landed = 0;
  let paused = false;
  let jumps = 0;
  const exec = run.m.hooks.exec;
  run.m.hooks.exec = (p) => {
    exec?.(p);
    if (p === 0xd4ee) jumps++;
  };
  for (let f = from + 1; f < from + every * taps + 200; f++) {
    const t = f - from - 1;
    const a = process.env.HOLD ? t < every * taps : t < every * taps && t % every < 2;
    // FCEUX's pad bits: Right 128, Start 8, A 1. `START=1` taps Start on the 3rd frame instead.
    run.pads[f] = process.env.START ? (t === 2 ? 8 : 0) : (a ? 1 : 0) | (process.env.RIGHT ? 128 : 0);
    run.to(f);
    top = Math.min(top, r[0x91]);
    if (process.env.TRACE && t % 6 === 0) process.stdout.write(`${t}:${r[0x91]}/${r[0x17]}/${r[0x3d]} `);
    if (r[0x33]) paused = true;
    if (!landed && t >= every * taps && !(r[0x17] & 1)) landed = t;
  }
  const x = ((r[0x84] << 8) | r[0x77]) - x0;
  console.log(`${name}: ${jumps} jump starts, up ${y0 - top} px (from $91 ${y0}), on the ground again ${landed} frames in, x ${x} px, pause ${paused ? 'on' : 'never'}, parts ${[...r.subarray(0x6a0, 0x6a4)].join('/')}`);
}
