/**
 * Every request to the sound driver over the run: writes to `$0141` (music) and `$0140` (effects)
 * with bit 7 set (a new request; the id is the low bits — the workshop's NSF plays id n as song n),
 * with the frame, the instruction and the PRG offset it runs from.
 *   HOLD=312:28 POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/sound-requests.ts [to]
 */
import { Run } from '../run.ts';

const to = Number(process.argv[2] ?? Infinity);
const run = new Run();
const end = Math.min(to, run.pads.length - 1);
let last = '';
run.m.hooks.write = (a, v) => {
  if ((a === 0x140 || a === 0x141) && v & 0x80) {
    const k = `${a === 0x141 ? 'music' : 'effect'} $${(v & 0x7f).toString(16).padStart(2, '0')} by $${run.m.pc.toString(16)} (prg ${run.m.prgOffset(run.m.pc).toString(16)})`;
    if (k !== last || a === 0x141) console.log(`frame ${run.frame}: ${k}`);
    last = k;
  }
};
run.to(end);
