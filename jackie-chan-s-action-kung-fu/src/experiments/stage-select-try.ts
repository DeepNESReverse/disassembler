/** The stage select (PAXKUTAA) with each button pressed three times: the part `$53` it leaves (STATUS §10). */
import { runNear } from '../state-cache.ts';
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';
for (const b of [16, 32, 64, 128, 1, 4]) {
  const run = runNear(150);
  gameGenie(run.m, SETS.stageSelect.codes!);
  for (let f = 436; f < 800; f++) run.pads[f] = 0;
  for (const k of [520, 545, 570]) run.pads[k] = b;
  run.to(600);
  const r = run.m.ram;
  console.log(b, 'mode', r[0x18], r[0x19], '53', r[0x53], 'f0', r[0x7f0], [...r.subarray(0x2b, 0x2e)]);
}
