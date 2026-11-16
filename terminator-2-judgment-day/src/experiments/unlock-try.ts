/**
 * Level 1 with its screen unlocked (STATUS §31): the run's pads to `from`, then the codes named
 * (gg-try SETS) and right held until the bar's door (x $09C0-$09CF, y below $C9: up at the back, standing),
 * then right held in the bar; per 60 frames the area, the wave, the stop and the T-800's x.
 *   node --experimental-strip-types --no-warnings src/experiments/unlock-try.ts <from> <frames> <set,…>
 */
import { gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';
import { SETS } from './gg-try.ts';

const from = Number(process.argv[2] ?? 1200);
const count = Number(process.argv[3] ?? 3000);
const sets = (process.argv[4] ?? 'unlock,immortal').split(',');
const run = new Run();
run.to(from);
gameGenie(run.m, sets.flatMap((s) => SETS[s] ?? []));
const m = run.m;
const x = () => m.ram[0x427] | (m.ram[0x428] << 8);
let area = m.ram[0xd1];
for (let f = from + 1; f <= from + count; f++) {
  const door = m.ram[0xd1] === 6 && x() >= 0x9c4 && x() < 0x9cc;
  // up at the door, at the back (y < $C9) — on the step before it, jumped onto as the TAS does
  const step = m.ram[0xd1] === 6 && x() >= 0x97c && x() < 0x990 && m.ram[0x447] > 0xc8;
  run.pads[f] = door ? 16 : step ? 129 : 128;
  // SHOOT=1: in the bar, with its boss ($24) out, turn to him and fire (the gun and boss codes on).
  const boss = [...Array(15)].map((_, i) => 2 + 2 * i).find((y) => m.ram[0x547 + y] === 0x24);
  if (process.env.SHOOT && m.ram[0xd1] === 8 && boss !== undefined) {
    const bx = m.ram[0x427 + boss] | (m.ram[0x428 + boss] << 8);
    const by = m.ram[0x447 + boss], dy = by - m.ram[0x447];
    const lane = dy > 2 ? 32 : dy < -2 ? 16 : 0; // down or up to his line first
    const toward = bx < x() ? 64 : 128, away = toward === 64 ? 128 : 64;
    const far = Math.abs(bx - x()) > 56 || x() < 260 || x() > 730; // a step back unless at a wall
    run.pads[f] = lane ? lane : !far && f % 24 < 12 ? away : f % 12 === 0 ? toward : f % 12 < 3 ? 2 : 0;
    if (f % 60 === 0) console.log(`  boss x ${bx} y ${by} health ${m.ram[0x4e7 + boss]} state ${m.ram[0x5a8 + boss].toString(16)}`);
  }
  run.to(f);
  const kinds = [];
  for (let y = 2; y < 0x20; y += 2) if (m.ram[0x547 + y]) kinds.push(m.ram[0x547 + y].toString(16));
  if (m.ram[0xd1] !== area || f % 60 === 0) console.log(`${f}: area ${m.ram[0xd1]} wave ${m.ram[0xf8]} left ${m.ram[0x744]} stop ${m.ram[0x3d0] | (m.ram[0x3d1] << 8)} x ${x()} y ${m.ram[0x447]} health ${m.ram[0x71b]} mode ${m.ram[0xe8]} kinds ${kinds.join(',')}`);
  area = m.ram[0xd1];
}
