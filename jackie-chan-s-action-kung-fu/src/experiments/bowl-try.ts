/**
 * The energy bowl and its codes (STATUS §9-§10): the run has no bowl, so the jade orb Jackie takes at
 * movie frame 12869 is made a bowl: when the pickup routine starts (`$DD0E`, X = the slot) its kind
 * `$0650,X` is set to `$3D`, and his life `$0702` is 2 from frame 12855; then life after the pickup,
 * without a code and with each set given.
 *   node --experimental-strip-types --no-warnings src/experiments/bowl-try.ts [set …]
 */
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';
import { runNear } from '../state-cache.ts';

for (const set of ['', ...process.argv.slice(2)]) {
  const run = runNear(12855);
  run.to(12855);
  const m = run.m;
  if (set) gameGenie(m, SETS[set].codes!);
  let slot = -1;
  const exec = m.hooks.exec;
  m.hooks.exec = (pc) => {
    exec?.(pc);
    if (pc === 0xdd0e && m.ram[0x650 + m.cpu.x] === 0x3f) {
      slot = m.cpu.x;
      m.ram[0x650 + slot] = 0x3d;
    }
  };
  m.ram[0x702] = 2;
  const life: number[] = [];
  for (let f = 12856; f <= 12880; f += 4) {
    run.to(f);
    life.push(m.ram[0x702]);
  }
  console.log(`${set || 'the game'}: bowl in slot ${slot}; life every 4 frames ${life.join(' ')}; orbs ${m.ram[0x704]}`);
}
