/**
 * Each hack set of src/hack-sets.ts measured on the run (STATUS §8): the headless NES from a frame of
 * the TAS, the codes on, the run's own pads, and the RAM cell the hack is about, without and with it.
 * Also, for each code at `$8000-$BFFF`, every CPU read of its address over the first `READS` frames of
 * the run without codes: which 8 KB banks were there and with which byte — the compare must be its own
 * bank's alone.
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts [set …]
 */
import { Run } from '../run.ts';
import { gameGenie, type Code } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';

const want = process.argv.slice(2);
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');

/** The run to `to` with the set's codes on from `from`; `each` sees the RAM after every frame. */
function play(set: string | null, from: number, to: number, each: (f: number, ram: Uint8Array) => void, pads?: (p: number[]) => void) {
  const run = new Run();
  pads?.(run.pads);
  run.to(from);
  if (set) gameGenie(run.m, SETS[set].codes ?? []);
  for (let f = from + 1; f <= to; f++) {
    run.to(f);
    each(f, run.m.ram);
  }
}

const tests: Record<string, () => string> = {
  // Lives `$0432`: the run loses one on frame 5 387 (4 → 3) and on 20 575; from frame 5 000.
  lives() {
    const r: number[] = [];
    for (const s of [null, 'lives']) {
      let v = 0;
      play(s, 5000, 5600, (_f, ram) => (v = ram[0x432]));
      r.push(v);
    }
    return `lives $0432 on frame 5600: the game ${r[0]}, with it ${r[1]}`;
  },
  // Energy `$041E` over the first mission's fights (frames 309-2 500): the lowest it falls to.
  invulnerable: () => energy('invulnerable'),
  health: () => energy('health'),
  // The first wave (area 0, frame 309): the energy the enemy in slot 2 is born with (`$0420`).
  oneHit() {
    const r: number[] = [];
    for (const s of [null, 'oneHit']) {
      let born = -1;
      play(s, 300, 320, (f, ram) => {
        if (f === 309) born = ram[0x420];
      });
      r.push(born);
    }
    return `the first wave's enemy is born with energy $0420: the game $${h(r[0])}, with it $${h(r[1])}`;
  },
  farJump() {
    // The run's jumps on mission 1's street: the largest x step Billy makes in one frame.
    const r: number[] = [];
    for (const s of [null, 'farJump']) {
      let best = 0;
      let last = -1;
      play(s, 320, 1600, (_f, ram) => {
        const x = ram[0x77] | (ram[0x80] << 8);
        if (last >= 0) best = Math.max(best, Math.abs(x - last));
        last = x;
      });
      r.push(best);
    }
    return `Billy's largest x step a frame, frames 320-1 600: the game ${r[0]} px, with it ${r[1]} px`;
  },
  slow: () => speed('slow'),
  fast: () => speed('fast'),
  lives8: () => startCell('lives8', 0x432),
  supreme: () => startCell('supreme', 0x435, (p) => (p[273] = 0)),
};

function energy(set: string) {
  const r: number[] = [];
  for (const s of [null, set]) {
    let low = 255;
    play(s, 309, 2500, (_f, ram) => (low = Math.min(low, ram[0x41e])));
    r.push(low);
  }
  return `the lowest energy $041E, frames 309-2 500: the game $${h(r[0])}, with it $${h(r[1])}`;
}

/** The game's own speed byte `$F1` and how far the logic gets: the frames the first wave takes to come. */
function speed(set: string) {
  const r: string[] = [];
  for (const s of [null, set]) {
    let f1 = -1;
    let cam = 0;
    play(s, 300, 1300, (_f, ram) => {
      f1 = ram[0xf1];
      cam = ram[0xd0] | (ram[0xd1] << 8);
    });
    r.push(`$F1 ${h(f1)}, camera x ${cam}`);
  }
  return `on frame 1 300: the game ${r[0]}; with it ${r[1]}`;
}

/** A cell after the title with the set on from power-on (the run's own presses, `pads` changed). */
function startCell(set: string, cell: number, pads?: (p: number[]) => void) {
  const r: number[] = [];
  for (const s of [null, set]) {
    let v = 0;
    play(s, 0, 330, (_f, ram) => (v = ram[cell]), pads);
    r.push(v);
  }
  return `$${h(cell, 4)} on frame 330: the game ${r[0]}, with it ${r[1]}`;
}

for (let n = 2; n <= 9; n++) tests[`mission${n}`] = () => startCell(`mission${n}`, 0x422);

/** Every read of the codes' addresses at $8000-$BFFF over the run's first `READS` frames. */
function reads(codes: Code[]) {
  const READS = Number(process.env.READS ?? 33521);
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
