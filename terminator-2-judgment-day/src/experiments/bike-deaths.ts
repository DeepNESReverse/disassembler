/**
 * How the bike dies (STATUS §30, for the level 2 short): the run's own pads to `f0`, then a pad held
 * (0 none, 16 up, 32 down, …) — which kills first: a gate's wrong lane (`LDA #$80 / JMP $D042` at
 * `$BF7C`), the T-1000's truck catching up (`LDA #$01 / JSR $EADF` at `$9707`, a point a frame), or a
 * crash at speed into the road's things (`$BB88`'s hit → `$D042` #$80) — and on which frame; the energy
 * `$071B` and lives `$071C` then.
 *   node --experimental-strip-types --no-warnings src/experiments/bike-deaths.ts <f0,…> [pad,…] [frames]
 */
import { Run } from '../run.ts';

const starts = (process.argv[2] ?? '9460').split(',').map(Number);
const pads = (process.argv[3] ?? '0,16,32').split(',').map(Number);
const span = Number(process.argv[4] ?? 900);
for (const f0 of starts) for (const pad of pads) {
  const run = new Run();
  const m = run.m;
  for (let f = f0; f < f0 + span; f++) run.pads[f] = pad;
  run.to(f0);
  const hits: string[] = [];
  let frame = f0;
  const exec = m.hooks.exec;
  m.hooks.exec = (pc) => {
    exec?.(pc);
    if (pc === 0xbf7c && m.nes.mapper.bankAt(0xa000) === 1) hits.push(`gate@${frame}`);
    else if (pc === 0x9707) { if (!hits.some((h) => h.startsWith('truck'))) hits.push(`truck@${frame}`); }
    else if (pc === 0xbb88 && m.nes.mapper.bankAt(0xa000) === 1) { if (!hits.some((h) => h === `road@${frame}`)) hits.push(`road@${frame}`); }
  };
  const lives0 = m.ram[0x71c];
  let dead = 0;
  for (frame = f0 + 1; frame < f0 + span; frame++) {
    run.to(frame);
    if (!dead && (m.ram[0x71c] !== lives0 || m.ram[0xd1] !== 1)) { dead = frame; break; }
  }
  console.log(`from ${f0} pad ${pad}: ${hits.slice(0, 6).join(' ')}${hits.length > 6 ? ' …' : ''} | lives ${lives0}→${m.ram[0x71c]} area ${m.ram[0xd1]} on ${dead || '-'}`);
}
