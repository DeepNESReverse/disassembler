/**
 * Who asks for music through an object script (opcode handler `$F61E`: the next script byte | $80
 * into `$0141`): on the frame it runs, the object index (`$B5`), the script pointer (`$E8`) and its
 * PRG offset, and the sprites on screen that frame (from the OAM page the NMI sends), so the object
 * can be told in the picture.
 *   HOLD=312:28 POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/script-music.ts <frame>
 */
import { Run } from '../run.ts';

const at = Number(process.argv[2] ?? 11162);
const run = new Run();
run.to(at - 2);
let oamPage = -1;
run.m.hooks.write = (a, v) => {
  if (a === 0x4014) oamPage = v;
};
run.m.hooks.exec = (pc) => {
  if (pc !== 0xf61e) return;
  const r = run.m.ram;
  const ptr = r[0xe8] | (r[0xe9] << 8);
  const bytes = Array.from({ length: 12 }, (_, i) => run.m.peek(ptr + i).toString(16).padStart(2, '0')).join(' ');
  console.log(`frame ${run.frame}: object $B5=${r[0xb5].toString(16)}, script $${ptr.toString(16)} (prg ${run.m.prgOffset(ptr).toString(16)}), Y=${run.m.cpu.y}: ${bytes}`);
};
run.to(at + 1);
const r = run.m.ram;
const sprites: string[] = [];
if (oamPage >= 0)
  for (let i = 0; i < 64; i++) {
    const o = (oamPage << 8) + i * 4;
    if (r[o] >= 0xef) continue;
    sprites.push(`(${r[o + 3]},${r[o]}) t${r[o + 1].toString(16)} a${r[o + 2].toString(16)}`);
  }
console.log(`OAM page $${oamPage.toString(16)}: ${sprites.join('  ')}`);
