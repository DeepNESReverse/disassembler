/**
 * The code the warpless TAS runs, set against the workshop's listing (STATUS §5): how much of the
 * listing's code ran, bank by bank; (a) code that ran where the listing has data or nothing, and the
 * functions with a made-up name (`sub_…`) that ran, each with what it writes and where it ran;
 * (b) the listing's code that never ran, by function and by block; (c) the RAM cells the run reads or
 * writes that have no name in the listing's RAM symbols.
 *   node --experimental-strip-types --no-warnings src/coverage.ts   (after src/profile.ts)
 *     → out/coverage/{summary.json,ran-as-data.json,placeholder-ran.json,never-ran.json,ram-unnamed.json}
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CODE, DATA, OPERAND, nameOf, placeholder, readListing } from './listing.ts';
import { romFile } from './rom.ts';

const PRG = 0x40000;
const LEVEL_NAMES: Record<number, string> = {
  0x00: 'title',
  0x01: 'Ragnarok',
  0x02: 'Wookie Hole',
  0x03: 'Turbo Tunnel',
  0x04: 'Arctic Caverns',
  0x0c: 'Surf City',
  0x08: 'Karnath',
  0x06: 'Volkmire',
  0x07: 'Intruder Excluder',
  0x0b: 'Terra Tubes',
  0x09: 'Rat Race',
  0x0a: 'Clinger Winger',
  0x05: 'Revolution',
  0x0d: 'Dark Queen / ending',
  0x1e: 'between levels ($FE)',
  0x1f: 'between levels ($FF)',
};
const levelsOf = (mask: number) =>
  Object.entries(LEVEL_NAMES)
    .filter(([b]) => mask & 2 ** Number(b))
    .map(([, n]) => n);

const file = romFile();
const prg = file.subarray(16, 16 + PRG);
const L = readListing(prg);
const ex = JSON.parse(readFileSync('runs/profile/exec.json', 'utf8'));
const ramp = JSON.parse(readFileSync('runs/profile/ram.json', 'utf8'));
const count = new Float64Array(PRG);
const first = new Int32Array(PRG).fill(-1);
const levels = new Uint32Array(PRG);
for (const [s, c, f, lv] of ex.exec as number[][]) {
  if (s >= PRG) continue;
  count[s] = c;
  first[s] = f;
  levels[s] = lv;
}
const ranAsOperand = new Uint8Array(PRG);
for (const s of ex.operands as number[]) if (s < PRG) ranAsOperand[s] = 1;
const callers = new Map<number, number[]>(ex.calls as [number, number[]][]);
/** RAM writes and reads by the code site that made them. */
const writesBy = new Map<number, number[][]>();
const STACK = (a: number) => a >= 0x100 && a < 0x200;
const ioBy = new Map<number, [number, number][]>((ex.io ?? []) as [number, [number, number][]][]);
for (const w of ramp.writes as number[][]) {
  if (STACK(w[0])) continue;
  const list = writesBy.get(w[1]) ?? [];
  list.push(w);
  writesBy.set(w[1], list);
}
const readsBy = new Map<number, number[][]>();
for (const w of ramp.reads as number[][]) {
  if (STACK(w[0])) continue;
  const list = readsBy.get(w[1]) ?? [];
  list.push(w);
  readsBy.set(w[1], list);
}
const ramNames = new Map<number, string>();
const nlPath = `${process.env.HOME}/battletoads_mega_hack copy/DisAssemble/Battletoads/Battletoads (U) [!].nes.ram.nl`;
for (const line of readFileSync(nlPath, 'utf8').split('\n')) {
  const m = /^\$([0-9A-F]{4})#([^#]*)#/.exec(line);
  if (m && m[2]) ramNames.set(parseInt(m[1], 16), m[2]);
}
/** The object table's fields, which a name inside it does not cover (RAM_MAP.md §3). */
const OBJ = (a: number) => a >= 0x3c1 && a < 0x3c1 + 33 * 15;
const hex = (v: number, n = 4) => '$' + v.toString(16).toUpperCase().padStart(n, '0');

// ---- How much ran
const banks = Array.from({ length: 8 }, () => ({ code: 0, ran: 0, ranOutside: 0 }));
for (let s = 0; s < PRG; s++) {
  const b = banks[s >> 15];
  if (L.role[s] === CODE) {
    b.code++;
    if (count[s]) b.ran++;
  } else if (count[s]) b.ranOutside++;
}
const total = banks.reduce((a, b) => ({ code: a.code + b.code, ran: a.ran + b.ran, ranOutside: a.ranOutside + b.ranOutside }), { code: 0, ran: 0, ranOutside: 0 });

// ---- (a) ran where the listing has data or nothing: contiguous runs of executed bytes
const asData: Record<string, unknown>[] = [];
for (let s = 0; s < PRG; s++) {
  if (!count[s] || L.role[s] === CODE) continue;
  // A run: from here while executed instruction starts follow within their operands.
  let e = s;
  const sites: number[] = [];
  let k = s;
  while (k < PRG && (count[k] || ranAsOperand[k]) && L.role[k] !== CODE) {
    if (count[k]) sites.push(k);
    k++;
  }
  e = k;
  const lv = sites.reduce((m, x) => m | levels[x], 0);
  const fr = Math.min(...sites.map((x) => first[x]));
  const wr = sites.flatMap((x) => writesBy.get(x) ?? []).map((w) => hex(w[0]));
  // The label the listing gives this place, or the data item it sits in.
  let lab = '';
  for (let a = s; a >= Math.max(0, s - 0x400) && !lab; a--) if (L.labels.has(a)) lab = `${L.labels.get(a)}+${s - a}`;
  asData.push({
    at: nameOf(s),
    to: nameOf(e - 1),
    bytes: e - s,
    instructions: sites.length,
    listing: L.role[s] === DATA ? 'data' : L.role[s] === OPERAND ? 'inside another instruction' : 'not in the listing',
    near: lab,
    firstFrame: fr,
    levels: levelsOf(lv),
    writes: [...new Set(wr)].slice(0, 20),
    calledFrom: (callers.get(s) ?? []).map(nameOf).slice(0, 8),
  });
  s = e;
}

// ---- (a) functions with a made-up name that ran
const placeholderRan: Record<string, unknown>[] = [];
const fnRan: { name: string; ran: number; of: number }[] = [];
for (const fn of L.fns) {
  let ran = 0;
  let of = 0;
  let lv = 0;
  let fr = Infinity;
  const wr = new Map<number, number>();
  const rd = new Map<number, number>();
  const io = new Map<number, number>();
  for (let s = fn.start; s < fn.end; s++) {
    if (L.role[s] !== CODE) continue;
    of++;
    if (!count[s]) continue;
    ran++;
    lv |= levels[s];
    fr = Math.min(fr, first[s]);
    for (const w of writesBy.get(s) ?? []) wr.set(w[0], (wr.get(w[0]) ?? 0) + w[2]);
    for (const w of readsBy.get(s) ?? []) rd.set(w[0], (rd.get(w[0]) ?? 0) + w[2]);
    for (const [reg, n] of ioBy.get(s) ?? []) io.set(reg, (io.get(reg) ?? 0) + n);
  }
  fnRan.push({ name: fn.name, ran, of });
  if (!ran || !placeholder(fn.name)) continue;
  const top = (m: Map<number, number>) =>
    [...m]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([a, n]) => `${hex(a)}${ramNames.get(a) ? ` ${ramNames.get(a)}` : ''} ×${n}`);
  placeholderRan.push({
    name: fn.name,
    at: nameOf(fn.start),
    bytes: fn.end - fn.start,
    instructionsRan: `${ran}/${of}`,
    calls: count[fn.start],
    firstFrame: fr,
    levels: levelsOf(lv),
    callers: (callers.get(fn.start) ?? []).map((c) => `${nameOf(c)}`).slice(0, 10),
    writes: top(wr),
    reads: top(rd),
    io: [...io].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${hex(r)} ×${n}`),
  });
}

// ---- (b) never ran: whole functions, and blocks of the listing's code inside functions that ran
const neverFns = fnRan.filter((f) => f.of && !f.ran).map((f) => ({ name: f.name, instructions: f.of }));
const blocks: Record<string, unknown>[] = [];
for (let s = 0; s < PRG; s++) {
  if (L.role[s] !== CODE || count[s]) continue;
  let e = s;
  let n = 0;
  while (e < PRG && L.role[e] !== DATA && !(L.role[e] === CODE && count[e])) {
    if (L.role[e] === CODE) n++;
    e++;
  }
  const fn = L.fns.find((f) => f.start <= s && s < f.end);
  const lab = [...Array(e - s).keys()].map((i) => L.labels.get(s + i)).filter(Boolean);
  blocks.push({ at: nameOf(s), to: nameOf(e - 1), instructions: n, in: fn?.name ?? '', wholeFunction: !!fn && neverFns.some((f) => f.name === fn.name), labels: lab.slice(0, 6) });
  s = e;
}

// ---- (c) RAM cells the run touches that have no name
const touched = new Map<number, { w: number; r: number; first: number; writers: Set<number>; readers: Set<number>; or: number; and: number }>();
for (const [list, kind] of [
  [ramp.writes, 'w'],
  [ramp.reads, 'r'],
] as const) {
  for (const x of list as number[][]) {
    const a = x[0];
    const t = touched.get(a) ?? { w: 0, r: 0, first: Infinity, writers: new Set(), readers: new Set(), or: 0, and: 255 };
    if (kind === 'w') {
      t.w += x[2];
      t.writers.add(x[1]);
      t.or |= x[3];
      t.and &= x[4];
    } else {
      t.r += x[2];
      t.readers.add(x[1]);
    }
    t.first = Math.min(t.first, x[7]);
    touched.set(a, t);
  }
}
const site = (s: number) => (s >= PRG ? `RAM:${hex(s - PRG)}` : nameOf(s));
const fnName = (s: number) => {
  if (s >= PRG) return 'code in RAM';
  const f = L.fns.find((g) => g.start <= s && s < g.end);
  return f?.name ?? '';
};
const unnamed: Record<string, unknown>[] = [];
for (const [a, t] of [...touched].sort((p, q) => p[0] - q[0])) {
  if (ramNames.has(a) || OBJ(a) || (a >= 0x100 && a < 0x200) || (a >= 0x200 && a < 0x300)) continue;
  unnamed.push({
    address: hex(a),
    writes: t.w,
    reads: t.r,
    firstFrame: t.first,
    bitsEverSet: hex(t.or, 2),
    bitsAlwaysSet: hex(t.and, 2),
    writers: [...t.writers].slice(0, 6).map((s) => `${site(s)} ${fnName(s)}`),
    readers: [...t.readers].slice(0, 6).map((s) => `${site(s)} ${fnName(s)}`),
  });
}
const neverTouched: string[] = [];
for (let a = 0; a < 0x800; a++) if (!touched.has(a)) neverTouched.push(hex(a));

mkdirSync('out/coverage', { recursive: true });
const summary = {
  frames: ex.frames,
  listingInstructions: total.code,
  ran: total.ran,
  percent: +((100 * total.ran) / total.code).toFixed(2),
  ranOutsideListingCode: total.ranOutside,
  ranFromRam: (ex.exec as number[][]).filter((x) => x[0] >= PRG).length,
  banks: banks.map((b, i) => ({ bank: i, code: b.code, ran: b.ran, percent: b.code ? +((100 * b.ran) / b.code).toFixed(1) : 0, ranOutside: b.ranOutside })),
  functions: L.fns.length,
  functionsRan: fnRan.filter((f) => f.ran).length,
  functionsNeverRan: neverFns.length,
  placeholderFunctions: L.fns.filter((f) => placeholder(f.name)).length,
  placeholderFunctionsRan: placeholderRan.length,
  runsAsData: asData.length,
  neverRanBlocks: blocks.length,
  ramTouched: touched.size,
  ramUnnamed: unnamed.length,
  ramNeverTouched: neverTouched.length,
};
writeFileSync('out/coverage/summary.json', JSON.stringify(summary, null, 1) + '\n');
writeFileSync('out/coverage/ran-as-data.json', JSON.stringify(asData, null, 1) + '\n');
writeFileSync('out/coverage/placeholder-ran.json', JSON.stringify(placeholderRan, null, 1) + '\n');
writeFileSync('out/coverage/never-ran.json', JSON.stringify({ functions: neverFns, blocks }, null, 1) + '\n');
writeFileSync('out/coverage/ram-unnamed.json', JSON.stringify({ unnamed, neverTouched }, null, 1) + '\n');
console.log(summary);
