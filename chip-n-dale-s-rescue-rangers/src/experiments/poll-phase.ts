/**
 * Where the $D1C4 loop's `LDA $2002` stands against the vblank flag each frame (STATUS §3): the
 * start cycles of the loop's reads nearest the flag, minus the flag's cycle, and whether the read
 * saw it. With `BLIND=1` the loop's reads never see the flag, so the run stays in the loop and
 * the phases go on frame after frame.
 *   node --experimental-strip-types --no-warnings src/experiments/poll-phase.ts <from> <to>
 */
import { FRAME_CYCLES } from '../../libs/nes/src/nes.ts';
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { frame: number; cpu: { cycles: number } };
const starts: number[] = [];
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  pc = p;
  if (p === 0xd1c4) starts.push(nes.cpu.cycles);
  exec?.(p);
};
let saw = false;
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  if (a === 0x2002 && pc === 0xd1c4 && v & 0x80) saw = true;
};
run.to(from - 1);
for (let f = from; f <= to; f++) {
  starts.length = 0;
  saw = false;
  const T = nes.frame * FRAME_CYCLES + (241 * 341) / 3 + 1 / 3; // this frame's flag (line 241, dot 1)
  run.to(f);
  const near = starts.filter((c) => c > T - 12 && c < T + 12).map((c) => (c - T).toFixed(2));
  console.log(`frame ${f}: polls ${starts.length}, near the flag ${near.join(' ') || '-'}${saw ? '  (saw the flag)' : ''}`);
}
