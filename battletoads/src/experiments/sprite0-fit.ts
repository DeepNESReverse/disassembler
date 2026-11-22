/**
 * When does FCEUX's `$2002` show sprite 0's hit? Every exit of the game's two hit waits
 * (`BIT $2002 / BEQ` at `$862E`, `$863E` and, in the Turbo Tunnel, `$854B`; STATUS §3) in an FCEUX trace capture
 * (`CAPTURE_TRACE=<from>:<to>`), set beside this NES's line the hit is on: the BIT that saw the
 * flag and the one before it (which did not), as cycles from the line's start here (FCEUX's
 * cycle + `OFF`; the trace's cycle is the instruction's start plus its base cycles, which is when
 * FCEUX's read happens), with sprite 0's x and the first pixel that hits.
 *   node --experimental-strip-types --no-warnings src/experiments/sprite0-fit.ts [dir fceux/trw]
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';

const dir = process.argv[2] ?? 'fceux/trw';
const OFF = Number(process.env.OFF ?? 27280);
const exits: { seen: number; before: number; f: number }[] = [];
let prev: number[] = [];
let lastFrame = 0;
let pending: number[] = [];
for (const line of readFileSync(`${dir}/movie_capture.trace.txt`, 'utf8').split('\n')) {
  if (line.startsWith('f ')) {
    lastFrame = Number(line.slice(2));
    for (const s of pending) exits[s].f = lastFrame;
    pending = [];
    continue;
  }
  if (!line.startsWith('x ')) continue;
  const [, cs, pcs] = line.split(' ');
  const c = Number(cs);
  const pc = Number(pcs);
  if (pc === 0x862e || pc === 0x863e || pc === 0x854b) prev = [prev[prev.length - 1] ?? 0, c].slice(-2);
  else if ((pc === 0x8633 || pc === 0x8643 || pc === 0x8550) && prev.length === 2) {
    pending.push(exits.length);
    exits.push({ seen: prev[1], before: prev[0], f: 0 });
    prev = [];
  } else if (pc !== 0x8631 && pc !== 0x8641 && pc !== 0x854e) prev = [];
}
const run = new Run();
const m = run.m;
const lines: { start: number; x: number; pixel: number }[] = [];
const hit = (m as unknown as { sprite0Hit(l: number): void }).sprite0Hit.bind(m);
(m as unknown as { sprite0Hit(l: number): void }).sprite0Hit = (l) => {
  const before = m.hitX;
  hit(l);
  if (m.hitX >= 0 && before < 0) lines.push({ start: m.hitStart, x: m.hitX, pixel: (m as unknown as { hitPixelNow(): number }).hitPixelNow() });
};
run.to(Math.max(...exits.map((e) => e.f)) + 1);
const rows: string[] = [];
for (const e of exits) {
  const t = e.seen + OFF;
  let k = lines.length - 1;
  while (k >= 0 && lines[k].start > t) k--;
  if (k < 0) continue;
  const l = lines[k];
  rows.push(
    `frame ${e.f}: x ${l.x} pixel ${l.pixel}  before ${(e.before + OFF - l.start).toFixed(2)}  seen ${(t - l.start).toFixed(2)}  → pixels ${(3 * (e.before + OFF - l.start)).toFixed(1)}..${(3 * (t - l.start)).toFixed(1)}`,
  );
}
console.log(rows.join('\n'));
console.log(`${exits.length} exits`);
