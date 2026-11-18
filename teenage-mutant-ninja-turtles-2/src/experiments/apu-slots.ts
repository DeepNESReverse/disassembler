/**
 * The sound chip's writes by the driver's slot at work (`$EE`) and the sound it plays (`$010A` + slot:
 * `$60` and up a song, below an effect, 0 none), per register (STATUS §7).
 *   node --experimental-strip-types --no-warnings src/experiments/apu-slots.ts [to 6000]
 */
import { Run } from '../run.ts';
const run = new Run();
run.to(899);
const m = run.m;
const cpu = m.cpu as unknown as { x: number; y: number };
const tally = new Map<string, number>();
m.hooks.write = (a) => {
  if (a < 0x4000 || a > 0x4013) return;
  const x = m.ram[0xee];
  const snd = m.ram[0x10a + x];
  const k = `reg ${(a & 0x1f).toString(16)} X=${x} sound ${snd >= 0x60 ? 'music' : snd ? 'effect' : 'none'}`;
  tally.set(k, (tally.get(k) ?? 0) + 1);
};
run.to(Number(process.argv[2] ?? 6000));
for (const [k, v] of [...tally].sort()) console.log(k, v);
