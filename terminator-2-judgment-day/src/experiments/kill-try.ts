/**
 * B kills every enemy at once (STATUS §34): the run's own pads to `at`, the cheats named (cheats.json
 * ids, as the Play button's player keeps them — Genie codes and held RAM), B pressed for 2 frames at
 * `at`, then the run's pads again; the enemies in the slots before and after, the area and the T-800's
 * health on, and whether the CPU stopped (a JAM).
 *   node --experimental-strip-types --no-warnings src/experiments/kill-try.ts <at> <frames after> [cheat,…]
 */
import { readFileSync } from 'node:fs';
import { Cheats, type CheatFile } from '../../../alien-3/src/play/cheats.ts';
import { Run } from '../run.ts';

const at = Number(process.argv[2]);
const after = Number(process.argv[3] ?? 300);
const ids = (process.argv[4] ?? 'kill-all').split(',');
const ENEMY = [0x02, 0x07, 0x0a, 0x0b, 0x0d, 0x1d, 0x22, 0x24];
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const run = new Run();
const m = run.m;
run.pads[at] = run.pads[at + 1] = 2;
run.to(at - 1);
new Cheats(m as never).set(file.cheats.filter((c) => ids.includes(c.id)));
const slots = () => [...Array(15)].map((_, i) => 2 + 2 * i).filter((y) => m.ram[0x547 + y]).map((y) => {
  const k = m.ram[0x547 + y];
  const sx = (m.ram[0x427 + y] | (m.ram[0x428 + y] << 8)) - (m.ram[0xc4] | (m.ram[0xc5] << 8));
  return `${ENEMY.includes(k) ? '*' : ''}${k.toString(16)}@${sx}`;
}).join(' ');
console.log(`${at - 1} area ${m.ram[0xd1]}: ${slots()}  (wave left ${m.ram[0x744]})`);
for (let f = at; f <= at + after; f++) {
  run.to(f);
  if (f === at + 2 || f === at + 12 || f === at + after) console.log(`${f} area ${m.ram[0xd1]}: ${slots()}  (wave left ${m.ram[0x744]}, health ${m.ram[0x71b]}, pc ${m.cpu.pc.toString(16)})`);
}
