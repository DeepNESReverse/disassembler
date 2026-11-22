/**
 * Which of Billy's moves the hearts open (STATUS §8): from a frame of the run in play, the enemies'
 * slots emptied (`$4A + X` = 0, X 1-7, every frame), the hearts `$40` set to 0-6 (1-7 hearts), and a
 * pad sequence played; every attack number `$03B0 & $0F` Billy's slot takes while his action `$03A8` is
 * `$0C` (attacking), and every action `$03A8` he passes through, is listed.
 *   node --experimental-strip-types --no-warnings src/experiments/moves-try.ts [frame, 1000]
 * Pads: A 1, B 2, Select 4, Start 8, Up 16, Down 32, Left 64, Right 128.
 */
import { Run } from '../run.ts';
import { saveState, loadState } from '../machine.ts';

const base = Number(process.argv[2] ?? 1000);
const run = new Run();
run.to(base);
const m = run.m;
m.nes.beforeVblank = undefined as unknown as () => void;
const start = saveState(m);
const A = 1, B = 2, U = 16, D = 32, L = 64, R = 128;
/** Each sequence: [frames held, pad] steps, then 60 frames of nothing. */
const SEQ: Record<string, [number, number][]> = {
  'B (punch)': [[4, B]],
  'A (kick)': [[4, A]],
  'A+B (jump)': [[4, A | B]],
  'A+B, then A': [[4, A | B], [6, 0], [4, A]],
  'A+B, then B': [[4, A | B], [6, 0], [4, B]],
  'B ×4': [[4, B], [8, 0], [4, B], [8, 0], [4, B], [8, 0], [4, B]],
  'A ×4': [[4, A], [8, 0], [4, A], [8, 0], [4, A], [8, 0], [4, A]],
  'Left+B (facing right)': [[4, L | B]],
  'Left+A (facing right)': [[4, L | A]],
  'Down+B': [[4, D | B]],
  'Down+A': [[4, D | A]],
  'Up+B': [[4, U | B]],
  'Up+A': [[4, U | A]],
  'Right+A+B (running jump)': [[10, R], [4, R | A | B], [6, R], [4, R | A]],
};
for (const [name, seq] of Object.entries(SEQ)) {
  const row: string[] = [];
  for (let level = 0; level <= 6; level++) {
    loadState(m, start);
    const attacks = new Set<string>();
    const actions = new Set<string>();
    const steps = [...seq, [60, 0] as [number, number]];
    for (const [n, pad] of steps) {
      for (let i = 0; i < n; i++) {
        for (let x = 1; x < 8; x++) m.ram[0x4a + x] = 0;
        m.ram[0x40] = level;
        m.frame(pad, 0);
        const act = m.ram[0x3a8] & 0x7f;
        actions.add(act.toString(16));
        if (act === 0x0c) attacks.add((m.ram[0x3b0] & 0x0f).toString(16));
      }
    }
    row.push(`${level + 1}♥ ${[...attacks].join(',') || '-'}`);
  }
  console.log(`${name.padEnd(26)} ${row.join('  ')}`);
}
