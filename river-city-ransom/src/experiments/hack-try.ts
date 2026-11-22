/**
 * Each hack set of src/hack-sets.ts measured on the run (STATUS §9): the headless NES from a frame of
 * the TAS, the codes on, the run's own pads, and the RAM cell the hack is about, without and with it.
 * `reads`: for each code at `$8000-$BFFF`, every CPU read of its address over the run without codes —
 * which 8 KB banks were there and with which byte; the compare must be its own bank's alone.
 *   node --experimental-strip-types --no-warnings src/experiments/hack-try.ts [set … | reads]
 */
import { Run } from '../run.ts';
import { gameGenie } from '../game-genie.ts';
import { SETS, STARTS } from '../hack-sets.ts';

const want = process.argv.slice(2);
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
const bcd = (v: number) => (v >> 4) * 10 + (v & 15);
const money = (r: Uint8Array) => (bcd(r[0x4c7]) + 100 * bcd(r[0x4c8]) + 10000 * bcd(r[0x4c9])) / 100;

/** The run from `from` (the codes on from there; 0 = power-on) to `to`; `each` sees the RAM after every frame. */
function play(set: string | null, from: number, to: number, each: (f: number, ram: Uint8Array) => void) {
  const run = new Run();
  run.to(from);
  if (set) gameGenie(run.m, SETS[set].codes ?? []);
  for (let f = from + 1; f <= to; f++) {
    run.to(f);
    each(f, run.m.ram);
  }
}
/** A value read after every frame, the last one kept: the game's, then the hack's. */
const both = (set: string, from: number, to: number, read: (ram: Uint8Array) => number) =>
  [null, set].map((s) => {
    let v = 0;
    play(s, from, to, (_f, ram) => (v = read(ram)));
    return v;
  });
const lowest = (set: string, from: number, to: number, cell: number) =>
  [null, set].map((s) => {
    let v = 255;
    play(s, from, to, (_f, ram) => (v = Math.min(v, ram[cell])));
    return v;
  });

const tests: Record<string, () => string> = {
  // Ryan's stamina `$04BF` over the run's fights, frames 461-8 000: the lowest it falls to.
  invincible() {
    const r = lowest('invincible', 461, 8000, 0x4bf);
    return `Ryan's lowest stamina $04BF, frames 461-8 000: the game ${r[0]}, with it ${r[1]}`;
  },
  health() {
    const r = lowest('health', 461, 8000, 0x4bf);
    return `Ryan's lowest stamina $04BF, frames 461-8 000: the game ${r[0]}, with it ${r[1]}`;
  },
  maxStats: () => statsAt('maxStats'),
  doubleStats: () => statsAt('doubleStats'),
  money100() {
    const r = both('money100', 0, 470, money);
    return `the money on frame 470: the game $${r[0].toFixed(2)}, with it $${r[1].toFixed(2)}`;
  },
  // The run's death on the way back (frame 9 340: $0.30 → $0.15).
  keepMoney() {
    const r = both('keepMoney', 9000, 9400, money);
    return `the money on frame 9 400, after the run's death: the game $${r[0].toFixed(2)}, with it $${r[1].toFixed(2)}`;
  },
  // The run's first beaten enemy pays on frame 4 363 (a Home Boy, $0.75).
  coinsMax() {
    const r = both('coinsMax', 4300, 4400, money);
    return `the money on frame 4 400, after the first beating: the game $${r[0].toFixed(2)}, with it $${r[1].toFixed(2)}`;
  },
  grotto: () => startArea('grotto'),
  // The run's purchase: Boat Shoes ($37.95), the price copied on frames 8 092-8 095 (`pc-trace.ts 7700 8890 990c`).
  free() {
    const r = both('free', 8000, 8890, money);
    return `the money on frame 8 890, after the run buys Boat Shoes for $37.95: the game $${r[0].toFixed(2)}, with it $${r[1].toFixed(2)}`;
  },
};
for (const [id] of STARTS) if (id !== 'grotto') tests[`start-${id}`] = () => startArea(`start-${id}`);

function statsAt(set: string) {
  const r = [null, set].map((s) => {
    let v = '';
    play(s, 0, 470, (_f, ram) => (v = Array.from({ length: 10 }, (_, n) => ram[0x49f + 4 * n]).join(',')));
    return v;
  });
  return `the ten stats $049F + 4n on frame 470: the game ${r[0]}, with it ${r[1]}`;
}
function startArea(set: string) {
  const r = both(set, 0, 470, (ram) => ram[0x42]);
  return `the area $42 on frame 470 (the run's start): the game ${h(r[0])}, with it ${h(r[1])}`;
}

if (want.includes('reads')) {
  const codes = Object.entries(SETS).flatMap(([k, s]) => (s.codes ?? []).filter((c) => c.address < 0xc000).map((c) => ({ k, ...c })));
  const run = new Run();
  const seen = new Map<string, Map<string, number>>();
  const read = run.m.hooks.read;
  run.m.hooks.read = (a, v) => {
    read?.(a, v);
    for (const c of codes) {
      if (c.address !== a) continue;
      const key = `${c.k} $${h(a, 4)}`;
      if (!seen.has(key)) seen.set(key, new Map());
      const m = seen.get(key)!;
      const kk = `bank ${run.m.prgOffset(a) >> 13} byte ${h(v)}`;
      m.set(kk, (m.get(kk) ?? 0) + 1);
    }
  };
  run.to(18897);
  for (const c of codes) {
    const m = seen.get(`${c.k} $${h(c.address, 4)}`);
    console.log(`${c.k} $${h(c.address, 4)} (compare ${h(c.compare ?? 0)}): ${m ? [...m].map(([k, n]) => `${k} ×${n}`).join(', ') : 'never read'}`);
  }
} else {
  for (const k of want.length ? want : Object.keys(tests)) console.log(`${k}: ${tests[k]()}`);
}
