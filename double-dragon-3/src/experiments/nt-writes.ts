/**
 * The nametable writes between two movie frames, per frame: how many, which VRAM addresses (first,
 * last, the step between them) and the camera ($D0:$D1, $D2:$D3) — to tell a streamed column or row
 * of the field from the status bar's redraws.
 *   node --experimental-strip-types --no-warnings src/experiments/nt-writes.ts <from> <to>
 */
import { Run } from '../run.ts';
import { Taint } from '../taint.ts';

const from = Number(process.argv[2]);
const to = Number(process.argv[3]);
const run = new Run();
run.to(from);
const t = new Taint(run.m);
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
for (let f = from + 1; f <= to; f++) {
  t.vramWrites.length = 0;
  run.to(f);
  const ws = t.vramWrites;
  if (!ws.length) continue;
  // Runs of consecutive addresses (step 1 or 32).
  const runs: string[] = [];
  let start = ws[0].address;
  let prev = start;
  let step = 0;
  let n = 1;
  const flush = () => runs.push(`${h(start)}${n > 1 ? `+${step}x${n}` : ''}`);
  for (let i = 1; i < ws.length; i++) {
    const a = ws[i].address;
    const d = a - prev;
    if (n === 1 && (d === 1 || d === 32)) step = d;
    if (d === step && n > 0 && (n > 1 || d === 1 || d === 32)) n++;
    else {
      flush();
      start = a;
      n = 1;
      step = 0;
    }
    prev = a;
  }
  flush();
  const cam = `x ${h(run.m.ram[0xd0] | (run.m.ram[0xd1] << 8), 3)} y ${h(run.m.ram[0xd2] | (run.m.ram[0xd3] << 8), 3)}`;
  console.log(`frame ${f} (${cam}): ${ws.length} writes  ${runs.join(' ')}`);
}
