/**
 * The four characters measured (STATUS §9): from the run at the first part's start (movie frame
 * FROM, then 90 frames with no pad: standing on the ground), the character cell `$2B` held at 0 Buster, 1 Plucky, 2 Dizzy,
 * 3 Furrball (as GameHacking.org's "Always …" codes do), then scripted pads:
 *   walk — right for 120 frames: how far (`$62:$61`);
 *   run  — right with B for 120 frames;
 *   jump — A held 60 frames from standing: the highest point (`$6A:$69` smallest) and air time;
 *   tap  — A for 1 frame: the lowest jump;
 *   float — A held, then A pressed again in the air every 8 frames for 120 frames (a flier keeps up);
 *   b    — B pressed once standing: what the character does (its state `$0470`/`$0460` cells sampled).
 *   node --experimental-strip-types --no-warnings src/experiments/characters-try.ts [from]
 */
import { runNear } from '../state-cache.ts';
import { BUTTON } from '../machine.ts';

const FROM = Number(process.argv[2] ?? 830);
const NAMES = ['Buster', 'Plucky', 'Dizzy', 'Furrball'];
let base = runNear(FROM - 1);
let m = base.m;
let r = m.ram;
const X = () => r[0x61] | (r[0x62] << 8);
const Y = () => r[0x69] | (r[0x6a] << 8);
// The run's pads from FROM on are this script's (run.ts reads `pads` each frame).
let at = FROM;
const step = (b: number) => {
  base.pads[at + 1] = b; // run.ts: frame f + 1 reads pads[f + 1]
  base.to(++at);
};

function trial(k: number, pads: (i: number) => number, n: number) {
  base = runNear(FROM - 1);
  base.to(FROM);
  m = base.m;
  r = m.ram;
  at = FROM;
  m.pins.set(0x2b, k);
  // Settle: 90 frames with no pad, so the TAS's speed is gone and the character stands.
  for (let i = 0; i < 90; i++) step(0);
  const x0 = X(), y0 = Y();
  let top = y0, air = 0;
  const cells = new Set<string>();
  for (let i = 0; i < n; i++) {
    step(pads(i));
    top = Math.min(top, Y());
    if (Y() < y0) air++;
    cells.add(`${r[0x460 + 0xf].toString(16)}/${r[0x470 + 0xf].toString(16)}`);
  }
  m.pins.delete(0x2b);
  return { dx: X() - x0, rise: y0 - top, air, cells: [...cells].slice(0, 8).join(' ') };
}

for (let k = 0; k < 4; k++) {
  const walk = trial(k, () => BUTTON.right, 120);
  const run = trial(k, () => BUTTON.right | BUTTON.B, 120);
  const jump = trial(k, (i) => (i < 60 ? BUTTON.A : 0), 90);
  const tap = trial(k, (i) => (i < 1 ? BUTTON.A : 0), 60);
  const float = trial(k, (i) => (i < 20 ? BUTTON.A : i % 8 < 4 ? BUTTON.A : 0), 120);
  const b = trial(k, (i) => (i < 2 ? BUTTON.B : 0), 60);
  console.log(
    `${NAMES[k]}: walk ${walk.dx} px/120 f; with B ${run.dx}; jump up ${jump.rise} px, ${jump.air} f in the air; tap ${tap.rise} px; ` +
      `A again in the air: up ${float.rise}, ${float.air} f in the air; B: moved ${b.dx}, rose ${b.rise}, cells ${b.cells}`,
  );
}
