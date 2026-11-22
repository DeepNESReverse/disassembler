/**
 * Each hack set of src/hack-sets.ts measured on the run (STATUS §8): the headless NES from a frame of
 * the TAS, the codes on (and the held RAM cells), the run's own pads (changed where a test presses
 * something), and the RAM cells the hack is about, without and with it. Also, for each code at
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
const B = 2;
const RIGHT = 128;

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

/** Cells on frame `at`, without and with the set (on from `from`). */
function cellsAt(set: string, cells: number[], from: number, at: number, pads?: (p: number[]) => void) {
  const r: string[] = [];
  for (const s of [null, set]) {
    let v: number[] = [];
    play(s, from, at, (_f, ram) => (v = cells.map((c) => ram[c])), pads);
    r.push(cells.map((c, i) => `$${h(c)} ${h(v[i])}`).join(' '));
  }
  return `frame ${at}: the game ${r[0]}; with it ${r[1]}`;
}

/** The hero walks right from frame 600 for 120 frames, then does nothing among round 1's first enemies
 *  (`src/experiments/stand-hit.ts 600 120 2000`: hit from 829, a life lost by 1 700; standing at 600
 *  with no walk the enemies never come near). */
const still = (p: number[]) => {
  p.fill(RIGHT, 601, 721);
  p.fill(0, 721, 3000);
};

/** The frames slots 12-13 die (bit 7 falls) from 590, with the run's own pads. */
function deaths(set: string | null, to: number) {
  const out: string[] = [];
  const alive = new Array(16).fill(false);
  play(set, 590, to, (f, ram) => {
    for (const s of [12, 13]) {
      const now = (ram[0x300 + s] & 0x80) !== 0;
      if (alive[s] && !now) out.push(`${f}`);
      alive[s] = now;
    }
  });
  return out.join(' ');
}

const tests: Record<string, () => string> = {
  invincible: () => cellsAt('invincible', [0x3a, 0x3e], 600, 2400, still),
  health: () => cellsAt('health', [0x3a, 0x3e], 600, 2400, still),
  lives: () => cellsAt('lives', [0x3a, 0x3e], 600, 2900, still),
  oneHit: () => `slots 12-13 die on frames: the game ${deaths(null, 2600)}; with it ${deaths('oneHit', 2600)}`,
  guyStrong: () => `slots 12-13 die on frames: the game ${deaths(null, 2600)}; with it ${deaths('guyStrong', 2600)}`,
  hitAnywhere: () => `slots 12-13 die on frames: the game ${deaths(null, 2600)}; with it ${deaths('hitAnywhere', 2600)}`,
  exp20: () => cellsAt('exp20', [0x6b, 0x6c, 0x6d], 600, 1700),
  specialFree: () => cellsAt('specialFree', [0x3a], 600, 1000),
  maxLevel: () => cellsAt('maxLevel', [0x6b, 0x3a], 600, 1000),
  levelPerBlow: () => cellsAt('levelPerBlow', [0x6b, 0x6c, 0x3a], 600, 1300),
  specialAtOnce: () => {
    // Guy at level 0 on frame 600, facing right: B held from 605, right pressed anew on 610 (`$14` is
    // what is newly pressed, `$16` what is held: `$C2A7`).
    const pads = (p: number[]) => {
      for (let f = 601; f < 640; f++) p[f] = f < 605 ? 0 : f < 610 ? B : B | RIGHT;
    };
    const r: string[] = [];
    for (const s of [null, 'specialAtOnce']) {
      const states = new Set<string>();
      play(s, 600, 640, (_f, ram) => states.add(h(ram[0x30])), pads);
      r.push([...states].join(','));
    }
    return `the hero's state $30 over frames 601-640 (B held from 605, forward pressed on 610): the game ${r[0]}; with it ${r[1]} (Guy's special is $27, $FCCF)`;
  },
};
for (const n of [2, 3, 4, 5]) tests[`round${n}`] = () => cellsAt(`round${n}`, [0x22, 0x61, 0x67, 0x60], 0, 700);

/** Every read of the codes' addresses at $8000-$BFFF over the run. */
function reads(codes: Code[]) {
  const READS = Number(process.env.READS ?? 29216);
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
