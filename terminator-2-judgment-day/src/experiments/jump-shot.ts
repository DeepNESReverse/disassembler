/**
 * A shot in the jump (STATUS §26): the run to `from` (the T-800 on the ground), then A (a jump) and B
 * twice in the air, with cheats.json's cheats named (through the player's own Cheats,
 * alien-3/src/play/cheats.ts) — per frame his mode `$E8`, height `$0447`, shots made `$ED`, and
 * the jump's velocity `$F2`, to see a shot leave and the jump go on to its landing.
 *   node --experimental-strip-types --no-warnings src/experiments/jump-shot.ts [from] [cheat ids,…]
 */
import { readFileSync } from 'node:fs';
import { Cheats, type CheatFile } from '../../../alien-3/src/play/cheats.ts';
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 1700);
const ids = (process.argv[3] ?? 'gun,ammo,jump-shot').split(',');
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const run = new Run();
// A for 12 frames (a full jump), B on the 8th and the 20th frame (both in the air), nothing else.
for (let i = 0; i < 80; i++) run.pads[from + i] = (i < 12 ? 1 : 0) | (i === 8 || i === 9 || i === 20 || i === 21 ? 2 : 0);
run.to(from);
const cheats = new Cheats(run.m as never);
cheats.set(file.cheats.filter((c) => ids.includes(c.id)));
const m = run.m;
let lastEd = m.ram[0xed];
for (let f = from + 1; f <= from + 60; f++) {
  run.to(f);
  const shot = m.ram[0xed] > lastEd ? '  ← a shot' : '';
  lastEd = m.ram[0xed];
  console.log(`${f}: mode ${m.ram[0xe8].toString(16)} y ${m.ram[0x447] | (m.ram[0x448] << 8)} F2 ${(m.ram[0xf2] << 24) >> 24} shots ${m.ram[0xed]}${shot}`);
}
