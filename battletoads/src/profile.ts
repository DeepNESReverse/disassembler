/**
 * The code profile of the whole TAS (STATUS §5): every instruction the run executes, as the PRG
 * file offset it was read from (so bank:address), with its count, the first movie frame it ran on
 * and the levels (`$0010`) it ran on; the bytes that were operands; every JSR/JMP (indirect)
 * target with its callers; and every RAM read and write with the code that made it (the count,
 * the OR and AND of the values written, the last value, the levels, the first frame) — what the
 * workshop's `custom_scripts/ram_profiler.lua` gathers in FCEUX, here over the run in step with it —
 * and the writes to the PPU, sound and mapper registers by site.
 *
 *   node --experimental-strip-types --no-warnings src/profile.ts [--until F] [--after N]   → runs/profile/*.json
 *
 * A PRG offset is the file offset past the iNES header (AxROM: 32 KB bank b holds b * $8000 …):
 * bank = off >> 15, address = $8000 | (off & $7FFF). Code run from RAM (the game copies its CHR
 * copier to `$0782`) is kept apart, as `0x40000 + pc`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { OPCODES } from '@xromdev/cpu6502';
import { Run } from './run.ts';

const args = process.argv.slice(2);
const until = args.includes('--until') ? Number(args[args.indexOf('--until') + 1]) : Infinity;
// `--after N`: N frames more with no pads past the movie's end — the ending plays by itself (the
// Dark Queen's ship, the closing text; STATUS §5).
const after = args.includes('--after') ? Number(args[args.indexOf('--after') + 1]) : 0;
const OUT = 'runs/profile';
mkdirSync(OUT, { recursive: true });

const PRG = 0x40000;
const SITES = PRG + 0x800; // PRG offsets, then RAM pcs
const count = new Float64Array(SITES);
const first = new Int32Array(SITES).fill(-1);
const levels = new Uint32Array(SITES);
/** 1: an opcode byte ran here, 2: an operand byte. */
const role = new Uint8Array(SITES);
/** Callee site → caller sites (JSR), and indirect JMP sites → targets. */
const calls = new Map<number, Set<number>>();
const jumps = new Map<number, Set<number>>();
/** The interrupt entries (NMI, IRQ) by site. */
const interrupts = new Map<number, number>();

interface Access {
  n: number;
  or: number;
  and: number;
  last: number;
  levels: number;
  first: number;
}
const writes = new Map<number, Access>();
const reads = new Map<number, Access>();

const run = new Run();
const m = run.m;
let site = 0;
let pcNow = 0;
let len = 1;
let level = 0;
let frame = 0;

const siteOf = (pc: number) => (pc >= 0x8000 ? m.prgOffset(pc) : PRG + (pc & 0x7ff));

function touch(map: Map<number, Access>, a: number, v: number) {
  const key = a * SITES + site;
  const e = map.get(key);
  if (e) {
    e.n++;
    e.or |= v;
    e.and &= v;
    e.last = v;
    e.levels |= level;
  } else map.set(key, { n: 1, or: v, and: v, last: v, levels: level, first: frame });
}

let lastPc = -1;
m.hooks.exec = (pc) => {
  // An interrupt: the CPU's pc jumped somewhere without the last instruction branching there.
  pcNow = pc;
  site = siteOf(pc);
  const op = m.peek(pc);
  len = OPCODES[op]?.length ?? 1;
  count[site]++;
  if (first[site] < 0) first[site] = frame;
  levels[site] |= level;
  role[site] = 1;
  for (let i = 1; i < len; i++) {
    const s = siteOf((pc + i) & 0xffff);
    if (!role[s]) role[s] = 2;
  }
  lastPc = pc;
};
m.hooks.step = (pc, op) => {
  const to = m.cpu.pc;
  if (op === 0x20) {
    const callee = siteOf(to);
    let set = calls.get(callee);
    if (!set) calls.set(callee, (set = new Set()));
    set.add(siteOf(pc));
  } else if (op === 0x6c) {
    let set = jumps.get(siteOf(pc));
    if (!set) jumps.set(siteOf(pc), (set = new Set()));
    set.add(siteOf(to));
  }
};
m.hooks.read = (a, v) => {
  if (a >= 0x2000) return;
  a &= 0x7ff;
  // The fetch of an instruction run from RAM is not a data read.
  if (pcNow < 0x2000 && a >= (pcNow & 0x7ff) && a < (pcNow & 0x7ff) + len) return;
  touch(reads, a, v);
};
/** Writes to the PPU, the sound chip and the mapper ($2000-$4017, $8000-$FFFF) by site: the count per register. */
const io = new Map<number, Map<number, number>>();
m.hooks.write = (a, v) => {
  if (a >= 0x2000) {
    const reg = a < 0x4000 ? 0x2000 | (a & 7) : a;
    let per = io.get(site);
    if (!per) io.set(site, (per = new Map()));
    per.set(reg, (per.get(reg) ?? 0) + 1);
    return;
  }
  touch(writes, a & 0x7ff, v);
};
// NMI and IRQ entries: the vectors' targets, as sites.
interrupts.set(siteOf(m.peek(0xfffa) | (m.peek(0xfffb) << 8)), 0xfffa);

const end = Math.min(run.pads.length - 1 + after, until);
const t0 = Date.now();
const levelFrames: [number, number][] = [];
for (let f = 0; f <= end; f++) {
  frame = f;
  const l = m.ram[0x10];
  if (!levelFrames.length || levelFrames[levelFrames.length - 1][1] !== l) levelFrames.push([f, l]);
  level = 2 ** (l & 31);
  run.to(f);
  if (f % 5000 === 0) console.log(`frame ${f}: ${((Date.now() - t0) / 1000).toFixed(0)} s, ${writes.size} write pairs, ${reads.size} read pairs`);
}

const exec: number[][] = [];
for (let s = 0; s < SITES; s++) if (count[s]) exec.push([s, count[s], first[s], levels[s]]);
const operands: number[] = [];
for (let s = 0; s < SITES; s++) if (role[s] === 2) operands.push(s);
const access = (map: Map<number, Access>) =>
  [...map].map(([k, e]) => [Math.floor(k / SITES), k % SITES, e.n, e.or, e.and, e.last, e.levels, e.first]);
const sets = (map: Map<number, Set<number>>) => [...map].map(([k, s]) => [k, [...s]]);
writeFileSync(
  `${OUT}/exec.json`,
  JSON.stringify({
    note: 'exec: [site, count, first frame, level mask]; site < 0x40000 is a PRG offset, else 0x40000 + RAM pc',
    frames: end + 1,
    levelFrames,
    exec,
    operands,
    calls: sets(calls),
    jumps: sets(jumps),
    interrupts: [...interrupts],
    io: [...io].map(([k, per]) => [k, [...per]]),
  }),
);
writeFileSync(
  `${OUT}/ram.json`,
  JSON.stringify({
    note: '[address, site, count, or, and, last, level mask, first frame]',
    writes: access(writes),
    reads: access(reads),
  }),
);
console.log(`${end + 1} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s: ${exec.length} instructions ran, ${writes.size} write pairs, ${reads.size} read pairs`);
