/**
 * Every time the run executes one of the given CPU addresses between two movie frames: the frame,
 * the PRG offset, A/X/Y and the RAM cells asked for.
 *   node --experimental-strip-types --no-warnings src/experiments/pc-trace.ts <from> <to> <pc,pc…> [cell,cell…] [max]
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const pcs = new Set(process.argv[4].split(',').map((x) => parseInt(x, 16)));
const cells = (process.argv[5] ?? '').split(',').filter(Boolean).map((x) => parseInt(x, 16));
const max = Number(process.argv[6] ?? 400);
const run = new Run();
run.to(from - 1);
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
let n = 0;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  if (!pcs.has(p) || n >= max) return;
  n++;
  const c = run.m.nes.cpu as unknown as { a: number; x: number; y: number };
  console.log(
    `f${run.frame + 1} $${h(p, 4)} prg ${h(run.m.prgOffset(p), 5)} A=${h(c.a)} X=${h(c.x)} Y=${h(c.y)} ` +
      cells.map((a) => `${h(a, 3)}=${h(run.m.ram[a])}`).join(' '),
  );
};
run.to(to);
