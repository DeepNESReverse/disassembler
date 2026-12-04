/**
 * Who calls a routine: every time the TAS on this NES reaches PRG offset `target` between two movie
 * frames, the X and Y registers and the return addresses on the stack (the JSRs that led there,
 * each minus 2, with their PRG offsets).
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/callers-of.ts <PRG offset hex> <from> <to> [--depth 4]
 *
 *   PRG offset  the routine's offset in the PRG (past the iNES header), as dis.ts and who-reads.ts print it
 *   from, to    movie frames
 *   --depth     how many return addresses to read off the stack (4)
 * A return address read where the stack holds data, not a JSR's, is printed too: read the chain
 * from the left until it stops making sense. From mighty-final-fight (the copy most games have).
 */
import { Run } from '../run.ts';
import { need, opt, positional } from './args.ts';

const [targetS, fromS, toS] = positional();
need(targetS && fromS && toS, 'callers-of.ts <PRG offset hex> <from> <to> [--depth 4]');
const target = parseInt(targetS, 16);
const from = Number(fromS);
const to = Number(toS);
const depth = Number(opt('depth') ?? 4);
const run = new Run();
run.to(from);
const m = run.m;
let hits = 0;
m.hooks.exec = (p) => {
  if (p < 0x8000 || m.prgOffset(p) !== target) return;
  hits++;
  const s = m.cpu.s;
  const back: string[] = [];
  for (let k = 1; k <= depth * 2 - 1; k += 2) {
    const lo = m.ram[0x100 + ((s + k) & 0xff)];
    const hi = m.ram[0x100 + ((s + k + 1) & 0xff)];
    const a = (((hi << 8) | lo) - 2) & 0xffff;
    back.push(`$${a.toString(16)} (PRG ${a >= 0x8000 ? m.prgOffset(a).toString(16) : '-'})`);
  }
  console.log(`frame ${run.frame + 1}: X ${m.cpu.x.toString(16)} Y ${m.cpu.y.toString(16)} from ${back.join(' < ')}`);
};
run.to(to);
console.log(`${hits} calls of PRG ${target.toString(16)} in frames ${from + 1}-${to}`);
