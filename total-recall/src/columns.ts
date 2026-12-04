/**
 * The game's own decoder, driven on this NES's CPU (STATUS §4).
 *
 * An area's background is a bit stream of 16 × 16 blocks, 13 to a column, that the game decodes
 * column by column as the camera moves (`$CABB`: a dictionary in RAM `$0300/$0400` built from the
 * stream's head by `$CA96`, each block chosen by the previous one). Rather than re-implementing
 * it, `stopAtAreaStart` stops the run where the area's stream has just been initialised and
 * `decodeColumns` then calls `$CABB` itself, one column at a time, as `$CEA1`/`$CF74` do.
 */
import type { Machine } from './machine.ts';
import type { Run } from './run.ts';

/** pc after `JSR $CA96` at `$C8F4`: the area's block stream initialised by `$C7D0`'s set-up. */
export const AREA_STREAM_READY = 0xc8f7;
/** The column decoder: A blocks into `($4D)`. */
export const DECODE = 0xcabb;
/** Blocks in a column: 13 × 16 = 208 px of field. */
export const COLUMN = 13;

class Stop extends Error {}

/**
 * Plays the run from `from - 5` (the frame `$A6` became `area`) and stops at the instruction after
 * the area's stream is initialised — 20-50 frames later in the run. Returns the movie frame it
 * stopped in, −1 if none by `from + 120`. The machine is left mid-frame: only its CPU and memory
 * are used after this.
 */
export function stopAtAreaStart(run: Run, from: number, area: number): number {
  run.to(Math.max(0, from - 5));
  const m = run.m;
  const before = m.hooks.exec;
  m.hooks.exec = (pc) => {
    before?.(pc);
    if (pc === AREA_STREAM_READY && m.ram[0xa6] === area) throw new Stop();
  };
  try {
    run.to(from + 120);
    return -1;
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    return run.frame + 1;
  } finally {
    m.hooks.exec = before;
  }
}

/** Calls a subroutine on the CPU (a sentinel return address) until it returns. */
export function call(m: Machine, address: number, a = 0, x = 0, y = 0, limit = 5_000_000) {
  const cpu = m.nes.cpu;
  const saved = { a: cpu.a, x: cpu.x, y: cpu.y, s: cpu.s, p: cpu.p, pc: cpu.pc };
  const back = 0xfff0; // RTS lands on $FFF1: never executed, only watched for
  m.ram[0x100 + cpu.s] = (back >> 8) & 0xff;
  cpu.s = (cpu.s - 1) & 0xff;
  m.ram[0x100 + cpu.s] = back & 0xff;
  cpu.s = (cpu.s - 1) & 0xff;
  cpu.a = a;
  cpu.x = x;
  cpu.y = y;
  cpu.pc = address;
  let n = 0;
  while (cpu.pc !== back + 1) {
    cpu.step();
    if (++n > limit) throw new Error(`$${address.toString(16)} did not return`);
  }
  const out = { a: cpu.a, x: cpu.x, y: cpu.y };
  Object.assign(cpu, saved);
  return out;
}

/**
 * The bit of the stream the decoder reads next, as a CPU address × 8 + bit: `$CABB` keeps the byte it
 * is reading in `$41` with `$3F` bits left and the next byte's address in `$44/$45`.
 */
export const streamBit = (m: Machine) => ((m.ram[0x44] | (m.ram[0x45] << 8)) - 1) * 8 + 8 - m.ram[0x3f];

/**
 * `count` more columns of the area's stream, 13 block bytes each, as `$CABB` decodes them, and where
 * in the stream each column ends (`streamBit` after it).
 */
export function decodeColumns(m: Machine, count: number): { columns: number[][]; ends: number[] } {
  const columns: number[][] = [];
  const ends: number[] = [];
  const buf = 0x0780; // a scratch page row for the output; restored after
  const keep = m.ram.slice(buf, buf + COLUMN);
  for (let i = 0; i < count; i++) {
    m.ram[0x4d] = buf & 0xff;
    m.ram[0x4e] = buf >> 8;
    call(m, DECODE, COLUMN);
    columns.push([...m.ram.subarray(buf, buf + COLUMN)]);
    ends.push(streamBit(m));
  }
  m.ram.set(keep, buf);
  return { columns, ends };
}
