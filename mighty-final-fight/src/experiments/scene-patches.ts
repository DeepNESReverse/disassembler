/**
 * When the run calls the scene-patch routine `$987A` (bank 0: copies patch Y's nametable list from
 * `$989A/$989E` into the NMI's buffer, STATUS §4): the frame, Y, the part and the camera.
 *   node --experimental-strip-types --no-warnings src/experiments/scene-patches.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const exec = m.hooks.exec;
let seen: string[] = [];
m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc === 0x987a && m.ram[0xf2] === 0) { // `$F2` is R6's shadow (`$FF56`): bank 0 at $8000
    const r = m.ram;
    seen.push(`frame ${run.frame + 1}: patch ${m.nes.cpu.y} part ${r[0x67]} camera ${r[0x2d] * 256 + r[0xfc]}`);
  }
};
const end = run.pads.length - 1;
run.to(end);
console.log(seen.join('\n'));
seen = [];
