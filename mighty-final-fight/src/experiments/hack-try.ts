/**
 * Each hack set of src/hack-sets.ts measured on the run (STATUS §8): the headless NES from a frame of
 * the TAS, the codes on (and the held RAM cells), the run's own pads (changed where a test presses
 * something), and the RAM cell the hack is about, without and with it. Also, for each code at
 * `$8000-$BFFF`, every CPU read of its address over the whole run without codes: which 8 KB banks
 * were there and with which byte — the compare must be its own bank's alone.
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts [set …]   (READS=0: no reads)
 */
import { Run } from '../run.ts';
import { gameGenie, type Code } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';

const want = process.argv.slice(2);
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
/** fm2Pads' bits (run.ts): R 128, L 64, D 32, U 16, Start 8, Select 4, B 2, A 1. */
const A = 1;
const B = 2;
const START = 8;

/** The run to `to` with the set on from `from`; `each` sees the RAM after every frame. */
function play(set: string | null, from: number, to: number, each: (f: number, ram: Uint8Array) => void, pads?: (p: number[]) => void) {
  const run = new Run();
  pads?.(run.pads);
  run.to(from);
  if (set) {
    gameGenie(run.m, SETS[set].codes ?? []);
    for (const [a, v] of SETS[set].ram ?? []) run.m.pins.set(a, v);
  }
  for (let f = from + 1; f <= to; f++) {
    run.to(f);
    each(f, run.m.ram);
  }
}

/** A cell on frame `at` with the set on from power-on. */
function cellAt(set: string, cells: number[], at: number, pads?: (p: number[]) => void) {
  const r: string[] = [];
  for (const s of [null, set]) {
    let v: number[] = [];
    play(s, 0, at, (_f, ram) => (v = cells.map((c) => ram[c])), pads);
    r.push(v.map((x) => h(x)).join(' '));
  }
  return `${cells.map((c) => `$${h(c, 4)}`).join(' ')} on frame ${at}: the game ${r[0]}, with it ${r[1]}`;
}

/** The lowest a cell falls to between two frames. */
function lowest(set: string, cell: number, from: number, to: number) {
  const r: number[] = [];
  for (const s of [null, set]) {
    let low = 255;
    play(s, from, to, (_f, ram) => (low = Math.min(low, ram[cell])));
    r.push(low);
  }
  return `the lowest $${h(cell, 4)}, frames ${from}-${to}: the game ${r[0]}, with it ${r[1]}`;
}

const tests: Record<string, () => string> = {
  // The player's energy `$045D` while Billy stands still among the street's first enemies (no pad from
  // frame 2 750 on; the run itself is never hit, its `$045D` never drops while Billy plays).
  invincible: () => {
    const r: number[] = [];
    for (const s of [null, 'invincible']) {
      let low = 255;
      play(s, 2750, 3500, (_f, ram) => (low = Math.min(low, ram[0x45d])), (p) => p.fill(0, 2750, 3500));
      r.push(low);
    }
    return `the lowest $045D, Billy standing still on frames 2 750-3 500: the game ${r[0]}, with it ${r[1]}`;
  },
  // The energies kept per character (`$04D8 + character`, copied to `$045D` on a switch) after the start.
  health255: () => cellAt('health255', [0x4d8, 0x4d9, 0x45d], 1300),
  // The weapon counts `$06DF + character` after the start.
  weapons99: () => cellAt('weapons99', [0x6df, 0x6e0, 0x6e1, 0x6e2], 1300),
  // Billy's nunchuks `$06DF`: the run spends all five on frames 6 013-6 500.
  specials: () => {
    const r: number[] = [];
    for (const s of [null, 'specials']) {
      let v = 0;
      play(s, 5900, 6600, (_f, ram) => (v = ram[0x6df]));
      r.push(v);
    }
    return `Billy's nunchuks $06DF on frame 6 600: the game ${r[0]}, with it ${r[1]}`;
  },
  // The frames the two enemy slots (`$3E`, `$3F` bit 7) are alive on America's street, frames 2 700-3 700.
  enemiesDie: () => {
    const r: number[] = [];
    for (const s of [null, 'enemiesDie']) {
      let n = 0;
      // Billy stands still (no pad from 2 750): nobody hits the enemies but the code.
      let deaths = 0;
      let was = 0;
      play(
        s,
        2700,
        3700,
        (_f, ram) => {
          n += (ram[0x3e] >> 7) + (ram[0x3f] >> 7);
          const now = (ram[0x3e] >> 7) | ((ram[0x3f] >> 7) << 1);
          deaths += [1, 2].filter((b) => was & b && !(now & b)).length;
          was = now;
        },
        (p) => p.fill(0, 2750, 3700),
      );
      r.push(n, deaths);
    }
    return `Billy standing still, frames 2 700-3 700: enemy-slot frames alive the game ${r[0]} (${r[1]} gone), with it ${r[2]} (${r[3]} gone)`;
  },
  // Who can be picked (`$04D3 + character`: $80 to pick, $81 playing) after the start.
  allCharacters: () => cellAt('allCharacters', [0x4d3, 0x4d4, 0x4d5, 0x4d6], 1300),
  // A pressed on frames 3 000-3 003 (America's street): the debug key A ends the area.
  // The keys answer in the pause (Start sets `$35` bit 7; `$E41B` then calls `$F6DF` each frame), with
  // Start held: Start on frames 3 000-3 010 (pauses on America's street) with A on 3 006, Start again
  // on 3 020 (goes on) — A ends the area (`$F701`: `$34` bit 0); with B instead, every character to
  // pick (`$04D3-$04D6` → $80).
  debug: () =>
    cellAt('debug', [0xf3], 3600, (p) => (p.fill(START, 2999, 3010), p.fill(START | A, 3005, 3006), p.fill(0, 3010, 3019), p.fill(START, 3019, 3021))) +
    '; ' +
    cellAt('debug', [0x4d4, 0x4d5, 0x4d6], 3100, (p) => (p.fill(START, 2999, 3010), p.fill(START | B, 3005, 3006), p.fill(0, 3010, 3019), p.fill(START, 3019, 3021))),
  // Chin's iron claw `$06E2`: the run's Chin spends all five on frames 18 020-18 601.
  clawForever: () => {
    const r: number[] = [];
    for (const s of [null, 'clawForever']) {
      let v = 0;
      let reads = 0;
      play(s, 17900, 18700, (_f, ram) => (v = ram[0x6e2]));
      r.push(v);
      void reads;
    }
    return `Chin's claws $06E2 in RAM on frame 18 700: the game ${r[0]}, with it ${r[1]} (the held cell answers the game's reads with 5)`;
  },
};
for (const s of ['china', 'japan', 'italy', 'egypt', ...[1, 2, 4, 6, 7, 9, 11, 12, 13, 14].map((a) => `area${a}`)]) tests[s] = () => cellAt(s, [0xf4, 0xf3, 0x74], 2400);

/** Every read of the codes' addresses at $8000-$BFFF over the run. */
function reads(codes: Code[]) {
  const READS = Number(process.env.READS ?? 36285);
  const run = new Run();
  const at = new Map(codes.filter((c) => c.address < 0xc000).map((c) => [c.address, new Map<string, number>()]));
  if (!at.size) return 'all in the fixed banks';
  const read = run.m.hooks.read;
  run.m.hooks.read = (a, v) => {
    read?.(a, v);
    const m = at.get(a);
    if (!m) return;
    const k = `bank ${run.m.bankAt(a)}=${h(v)}`;
    m.set(k, (m.get(k) ?? 0) + 1);
  };
  run.to(READS);
  return [...at].map(([a, m]) => `$${h(a, 4)}: ${[...m].map(([k, n]) => `${k} ×${n}`).join(', ') || 'never read'}`).join('; ');
}

for (const [name, test] of Object.entries(tests)) {
  if (want.length && !want.includes(name)) continue;
  const set = SETS[name];
  console.log(`${name} (${set.by}): ${test()}`);
  if (process.env.READS !== '0' && (set.codes ?? []).some((c) => c.address < 0xc000)) console.log(`   reads: ${reads(set.codes ?? [])}`);
}
