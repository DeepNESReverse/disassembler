/**
 * When the story texts between the levels are shown: the movie frames on which the PRG's texts
 * (PRG $133F9-$13550: "FIGHT YOUR WAY…", "YOU FIND THE TIME MACHINE…", …) are read, with the text's
 * first words and the record `$0537` then.
 *   node --experimental-strip-types --no-warnings src/experiments/story-texts.ts
 */
import { Run } from '../../libs/kit/src/run.ts';
import { prg } from '../level.ts';

const starts = [0x133f9, 0x13433, 0x1346f, 0x134a5, 0x134dd, 0x13518];
const run = new Run();
const m = run.m;
const seen = new Set<number>();
m.hooks.read = (a) => {
  if (a < 0x8000) return;
  const o = m.prgOffset(a);
  const i = starts.findIndex((s, k) => o >= s && o < (starts[k + 1] ?? 0x13550));
  if (i < 0 || seen.has(i)) return;
  seen.add(i);
  const words = String.fromCharCode(...prg.subarray(starts[i], starts[i] + 28));
  console.log(`frame ${run.frame + 1}: text ${i + 1} "${words}" — $0537 = ${m.ram[0x537]}`);
};
run.to(22741, { replay: true });
