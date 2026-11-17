/**
 * Where the game reads the pad: every `$4016` read between two movie frames, by instruction, and the
 * RAM cells that hold the movie's pad value on the frames it is pressed (the game's pad copy).
 *   node --experimental-strip-types --no-warnings src/experiments/pad-reads.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from = 230, to = 330] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
const reads = new Map<string, number>();
let lastPc = 0;
run.m.hooks.exec = (pc) => (lastPc = pc);
run.m.hooks.read = (a) => {
  if (a === 0x4016) {
    const k = `$${lastPc.toString(16)}`;
    reads.set(k, (reads.get(k) ?? 0) + 1);
  }
};
const hex = (n: number) => n.toString(16).padStart(2, '0');
for (let frame = from; frame <= to; frame++) {
  run.to(frame);
  const pad = run.pads[frame - 1] ?? 0; // the pad held during movie frame `frame`
  if (pad) {
    const cells: string[] = [];
    for (let a = 0; a < 0x800; a++) if (run.m.ram[a] === pad) cells.push(`$${a.toString(16).padStart(4, '0')}`);
    console.log(`frame ${frame} (pad ${hex(pad)}): ${cells.slice(0, 30).join(' ')}`);
  }
}
console.log('$4016 reads by instruction:', [...reads].map(([k, n]) => `${k}×${n}`).join(' '));
