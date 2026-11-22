/**
 * From an FCEUX trace (`CAPTURE_TRACE`), when FCEUX's sprite-0 flag came: for each wait loop
 * `BIT $2002 / BVC` (PCs given), the last BIT that read it clear and the one that read it set, as
 * line and dot on this NES's grid (here - FCEUX = OFF cycles). A BIT's read is its last cycle,
 * the trace's cycle (taken after the base cycles are added).
 *   node --experimental-strip-types --no-warnings src/experiments/sprite0-windows.ts [dir] [bit pc hex …]
 */
import { readFileSync } from 'node:fs';

const dir = process.argv[2] ?? 'fceux/trace';
const pcs = (process.argv.length > 3 ? process.argv.slice(3) : ['9401', '97d8']).map((h) => parseInt(h, 16));
const OFF = Number(process.env.OFF ?? 27280);
const LINE = 341 / 3;
const at = (c: number) => {
  const x = c + OFF;
  const fr = Math.floor(x / 29780.5);
  const o = x - fr * 29780.5;
  const l = Math.floor(o / LINE);
  return { fr, l, dot: (o - l * LINE) * 3 };
};
let prev: { pc: number; c: number } | null = null;
let lastBit: number | null = null;
let prevBit: number | null = null;
for (const line of readFileSync(`${dir}/movie_capture.trace.txt`, 'utf8').split('\n')) {
  if (!line.startsWith('x ')) continue;
  const [, c, pc] = line.split(' ').map(Number);
  if (pcs.includes(pc)) {
    prevBit = lastBit;
    lastBit = c;
  } else if (prev && pcs.includes(prev.pc - 0) === false && prev.pc === (lastBit !== null ? prev.pc : -1)) {
    // nothing
  }
  // The BVC after a BIT falls through (the next PC is BVC + 2): the BIT before read the flag set.
  if (prev && pcs.some((p) => prev!.pc === p + 3) && pc === prev.pc + 2 && lastBit !== null) {
    const set = at(lastBit);
    const clear = prevBit !== null ? at(prevBit) : null;
    console.log(`frame ${set.fr} line ${set.l}: set by dot ${set.dot.toFixed(1)}, clear at ${clear ? `${clear.l === set.l ? '' : `line ${clear.l} `}dot ${clear.dot.toFixed(1)}` : '?'}`);
    lastBit = prevBit = null;
  }
  prev = { pc, c };
}
