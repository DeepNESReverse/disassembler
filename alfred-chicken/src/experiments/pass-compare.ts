/**
 * Two runs side by side by main-loop pass (strobe n), not by frame: the RAM at each strobe of
 * machine A playing fm2 A against machine B playing fm2 B — the first passes whose RAM parts.
 *   A='{"dmaCycles":513}' B='{}' node --experimental-strip-types --no-warnings src/experiments/pass-compare.ts <a.fm2> <b.fm2> <until> [skip hex,…]
 */
import { Machine } from '../../libs/kit/src/machine.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { game } from '../../libs/kit/src/game.ts';

const [fa, fb, untilS, skipS = ''] = process.argv.slice(2);
const g = game();
const skip = new Set(skipS.split(',').filter(Boolean).map((h) => parseInt(h, 16)));

function passes(path: string, flags: string): { ram: Uint8Array[]; frame: number[] } {
  const m = new Machine(romFile(), { ...g.machine, ...JSON.parse(flags || '{}') });
  const rows = readMovie(path).pads.slice(1);
  let f = -1;
  m.nes.beforeVblank = () => {
    f++;
    m.nes.buttons = rows[f] ?? 0;
  };
  const ram: Uint8Array[] = [];
  const frame: number[] = [];
  let last = 0;
  m.hooks.write = (a, v) => {
    if (a === 0x4016) {
      if (last & 1 && !(v & 1)) {
        ram.push(m.ram.slice());
        frame.push(f);
      }
      last = v;
    }
  };
  while (f < Number(untilS)) m.nes.runFrame();
  return { ram, frame };
}

const A = passes(fa, process.env.A ?? '');
const B = passes(fb, process.env.B ?? '');
let shown = 0;
for (let k = 0; k < Math.min(A.ram.length, B.ram.length) && shown < 8; k++) {
  const d: string[] = [];
  for (let a = Number(process.env.LO ?? 0x10); a < 0x800; a++) {
    if ((a >= 0x100 && a < 0x200) || skip.has(a)) continue;
    if (A.ram[k][a] !== B.ram[k][a]) d.push(`${a.toString(16)}:${A.ram[k][a].toString(16)}/${B.ram[k][a].toString(16)}`);
  }
  if (d.length) {
    console.log(`pass ${k} (frames ${A.frame[k]} / ${B.frame[k]}): ${d.length} cells ${d.slice(0, 12).join(' ')}`);
    shown++;
  }
}
