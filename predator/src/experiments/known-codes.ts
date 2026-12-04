/**
 * The known codes (fceux/KNOWN-CODES.md) tried on our cartridge (STATUS §10): each from a frame of the
 * run, the same input with the code and without, one number measured. A Game Genie code answers the
 * CPU's reads of its address when the cartridge byte there is its compare value (src/game-genie.ts);
 * a RAM code holds its cells every frame, as FCEUX's cheats do. And for every Genie address, the
 * banks the game reads there on the whole run with the compare value: a code is safe when that is
 * only the bank it was made for.
 *   node --experimental-strip-types --no-warnings src/experiments/known-codes.ts [name …]
 */
import { Run } from '../run.ts';
import { saveState, loadState } from '../machine.ts';
import { decode, type Code } from '../game-genie.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { read(a: number): number };
const read = nes.read.bind(nes);
let genie = new Map<number, Code>();
nes.read = (a: number) => {
  const v = read(a);
  const c = a >= 0x8000 ? genie.get(a) : undefined;
  return c && (c.compare === undefined || c.compare === v) ? c.value : v;
};
let held: [number, number][] = [];
const hold = () => { for (const [a, v] of held) m.ram[a] = v; };

type Set = { gg?: string; ram?: string };
const SETS: Record<string, Set> = {
  'infinite lives (Galoob)': { gg: 'SZNGGXVK SXXGZOVK' },
  'infinite lives (RAM)': { ram: '0504:09' },
  "don't die from a pit (Galoob)": { gg: 'NTEENEGE ATOAEEOZ' },
  'infinite health (megaman_exe)': { gg: 'AVUGVGSA VVVAXUVK' },
  'infinite health (RAM)': { ram: '000C:0A 038C:08' },
  'invincible (megaman_exe)': { gg: 'VASAOASA OGKKNGVK' },
  'invincibility (RAM)': { ram: '0010:01' },
  'always the laser (Ramdemann)': { gg: 'SZSSYKSE LASEOELA XLSEUEVX' },
  'every life with the laser (Galoob)': { gg: 'LASEOELA XLSEUEVX' },
  'mega jump (Galoob)': { gg: 'AEOETOPE' },
  'super jump (RAM)': { ram: '07AF:08' },
  'more lives (Galoob)': { gg: 'AAVKGPGE' },
  'start on the final stage (Ramdemann)': { gg: 'GZVGGOGN VYVKAOXN' },
  'the ending after the intro (Ramdemann)': { gg: 'KZVGGOGY VYVKAOXN' },
  'skip the big mode stages (Ramdemann)': { gg: 'EEVAGIEI' },
  'the big Predator, one hit (Ramdemann)': { gg: 'PASZPOAA' },
  'the big Predator dies (RAM)': { ram: '0396:00' },
  'walk through walls (Pugsy)': { gg: 'AOOISNAU' },
  'no enemies (RAM)': { ram: '0646:01' },
  'the Predator, one hit (Ramdemann)': { gg: 'PENNOEYA' },
  'the final Predator, one hit (Ramdemann)': { gg: 'PENNEATZ' },
};
const codesOf = (s: Set) => ({
  gg: (s.gg ?? '').split(/\s+/).filter(Boolean).map(decode),
  ram: (s.ram ?? '').split(/\s+/).filter(Boolean).map((c) => c.split(':').map((h) => parseInt(h, 16)) as [number, number]),
});

const pads = run.pads as number[];
const original = [...pads];
// The starting frames' states, taken in order on one pass of the run (it only goes forward).
const HIT = Number(process.env.HIT ?? 0);
const STARTS = [0, 200, 300, 400, 600, 1900, 7380, 7800, 46480, ...(HIT ? [HIT - 30] : [])].sort((a, b) => a - b);
const states = new Map<number, ReturnType<typeof saveState>>();
for (const f of STARTS) {
  run.to(f);
  states.set(f, saveState(m));
}
function at(f: number) {
  loadState(m, states.get(f)!);
  run.frame = f;
}
/** From frame `from`, `n` frames with the set on (or off), `each` after every frame; pads: the run's or none. */
function trial(set: Set | null, from: number, n: number, each: (f: number) => void, opts: { pads?: 'run' | 'none'; poke?: () => void } = {}) {
  at(from);
  const c = set ? codesOf(set) : { gg: [], ram: [] };
  genie = new Map(c.gg.map((g) => [g.address, g]));
  held = c.ram;
  pads.splice(0, pads.length, ...original);
  if (opts.pads === 'none') for (let f = from + 1; f <= from + n; f++) pads[f] = 0;
  opts.poke?.();
  for (let f = from + 1; f <= from + n; f++) {
    hold();
    run.to(f);
    hold();
    each(f);
  }
  genie = new Map();
  held = [];
  pads.splice(0, pads.length, ...original);
}

const want = process.argv.slice(2);
const results: string[] = [];
function measure(name: string, from: number, n: number, opts: Parameters<typeof trial>[4], start: () => unknown, each: (f: number, acc: any) => void, show: (acc: any) => string, sets: string[]) {
  if (want.length && !want.some((w) => name.includes(w))) return;
  const line: string[] = [];
  for (const s of [null, ...sets]) {
    const acc = start();
    trial(s ? SETS[s] : null, from, n, (f) => each(f, acc), opts);
    line.push(`${s ?? 'without'}: ${show(acc)}`);
  }
  results.push(`${name} (from ${from}, ${n} frames):\n    ${line.join('\n    ')}`);
  console.log(results[results.length - 1]);
}

const r = m.ram;
// A: the hero put below the field in stage 1 (one section: a pit): `$8802` empties the LIFE bar
// when `$EF` >= `$E8` (`$ED` = 0), and an empty bar is a death (`$CCCE`). No input.
measure('a fall into a pit', 600, 400, { pads: 'none', poke: () => { r[0xef] = 0xec; } },
  () => ({ lives: [] as number[] }), (f, a) => { if (!a.lives.length || a.lives[a.lives.length - 1] !== r[0x504]) a.lives.push(r[0x504]); },
  (a) => `lives ${a.lives.join(' → ')}`, ['infinite lives (Galoob)', 'infinite lives (RAM)', "don't die from a pit (Galoob)"]);
// B: where the run takes damage (HIT, from runfacts), the LIFE bar's lowest.
if (HIT) measure('damage on the run', HIT - 30, 240, { pads: 'run' },
  () => ({ low: 99, lives: 99 }), (f, a) => { a.low = Math.min(a.low, r[0x0c]); a.lives = Math.min(a.lives, r[0x504]); },
  (a) => `LIFE lowest ${a.low}, lives lowest ${a.lives}`, ['infinite health (megaman_exe)', 'infinite health (RAM)', 'invincible (megaman_exe)', 'invincibility (RAM)']);
// C: the weapon at stage 2's start (stage 1 ends 1 934).
measure('the weapon at a stage start', 1900, 200, { pads: 'run' },
  () => ({ w: [] as number[] }), (f, a) => { if (!a.w.length || a.w[a.w.length - 1] !== r[0x7ba]) a.w.push(r[0x7ba]); },
  (a) => `$07BA ${a.w.join(' → ')}`, ['always the laser (Ramdemann)', 'every life with the laser (Galoob)']);
// D: the jumps of stage 1's run: the hero's highest on the screen ($EF least).
measure('a jump', 300, 300, { pads: 'run' },
  () => ({ top: 255 }), (f, a) => { if (r[0x511] === 2) a.top = Math.min(a.top, r[0xef]); },
  (a) => `highest $EF ${a.top}`, ['mega jump (Galoob)', 'super jump (RAM)']);
// E: a new game: lives, the stage at the first frame of play.
measure('a new game', 0, 600, { pads: 'run' },
  () => ({ first: '' }), (f, a) => { if (!a.first && r[0x511] === 2) a.first = `frame ${f}: stage $${r[0x0d].toString(16)}, lives ${r[0x504]}`; },
  (a) => a.first || 'never in play', ['more lives (Galoob)', 'start on the final stage (Ramdemann)', 'the ending after the intro (Ramdemann)']);
// F: the first big stage (7 963 on the run).
measure('the first big stage', 7800, 4000, { pads: 'run' },
  () => ({ d: [] as string[] }), (f, a) => { const s = `$${r[0x0d].toString(16)}@${f}`; if (!a.d.length || !a.d[a.d.length - 1].startsWith(`$${r[0x0d].toString(16)}@`)) a.d.push(s); },
  (a) => `stages ${a.d.slice(0, 4).join(' → ')}`, ['skip the big mode stages (Ramdemann)', 'the big Predator, one hit (Ramdemann)', 'the big Predator dies (RAM)']);
// G: right held against stage 1 for 400 frames: how far the hero gets.
measure('right held', 400, 400, { pads: 'none', poke: () => { for (let f = 401; f <= 800; f++) pads[f] = 0x80; } },
  () => ({ x: 0 }), (f, a) => { if (r[0x511] === 2) a.x = Math.max(a.x, (r[0x15] | (r[0x16] << 8)) + r[0xee]); },
  (a) => `furthest x ${a.x}`, ['walk through walls (Pugsy)']);
// H: enemies over stage 1: spawned, and sprites the object drawer lays (`$E5A3`-`$E6FF`).
let spawned = 0, laid = 0;
m.hooks.exec = (pc) => { if (pc === 0xe45f) spawned++; };
m.hooks.write = (a) => { const pc = m.cpu.pc; if (a >= 0x200 && a < 0x300 && (a & 3) === 0 && pc >= 0xe5a3 && pc < 0xe700) laid++; };
measure('enemies on stage 1', 200, 1700, { pads: 'run' },
  () => { spawned = 0; laid = 0; return {}; }, () => {}, () => `${spawned} spawned, ${laid} sprites laid`, ['no enemies (RAM)']);

// I: the Predator (kind $15, spawned at stage 4's end on frame 7 407) and the final one (kind $14,
// 46 516): the hit points the spawner gives it (`$E463` `LDA $F8E4,X` | `$80` → `$05E8`). With the
// codes the TAS's input no longer fits the fight, so the fight itself is not measured.
let hp = -1, hpKind = -1;
m.hooks.exec = (pc) => { if (pc === 0xe468 && m.ram[0x5e7 + m.cpu.y] === hpKind) hp = m.cpu.a & 0x7f; };
for (const [name, from, kind, set] of [['the Predator at stage 4', 7380, 0x15, 'the Predator, one hit (Ramdemann)'], ['the final Predator', 46480, 0x14, 'the final Predator, one hit (Ramdemann)']] as const)
  measure(name, from, 60, { pads: 'run' }, () => { hp = -1; hpKind = kind; return {}; }, () => {}, () => `hit points at its spawn ${hp < 0 ? '?' : hp}`, [set]);
