/**
 * The hit hacks on the run (STATUS §12): from a run frame to another with the run's own pads (or B
 * tapped, `TAP=1`), the shots fired (`$DD2C`), the hits (`$F089`, a shot meets a slot) and the kills
 * (`$F0C6`), and the slots' kinds `$B8,Y` killed — with each set (`SETS=none,hitAnywhere,…`, `+`
 * joins sets).
 *   node --experimental-strip-types --no-warnings src/experiments/hit-try.ts <from> <to>
 */
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
for (const name of (process.env.SETS ?? 'none,hitAnywhere,hitAll,hitAll+oneHit').split(',')) {
  const run = new Run();
  run.to(from);
  for (const s of name.split('+')) if (SETS[s]?.codes) gameGenie(run.m, SETS[s].codes!);
  const m = run.m;
  let shots = 0;
  let hits = 0;
  let far = 0;
  const kills = new Map<number, number>();
  const exec = m.hooks.exec;
  m.hooks.exec = (p) => {
    exec?.(p);
    if (p === 0xdd2c) shots++;
    else if (p === 0xf089) {
      hits++;
      const r = m.ram;
      const x = (i: number) => (r[0x84 + i] << 8) | r[0x77 + i];
      far = Math.max(far, Math.abs(x(m.cpu.x) - x(m.cpu.y)));
    }
    else if (p === 0xf0c6) {
      const k = m.ram[0xb8 + m.cpu.y];
      kills.set(k, (kills.get(k) ?? 0) + 1);
      const r = m.ram;
      const x = (i: number) => (r[0x84 + i] << 8) | r[0x77 + i];
      at.push(`${f}:${x(m.cpu.y) - x(0)}`);
    }
  };
  // Each kill's frame and the slot's x less the hero's (`KILLS=1` prints them).
  const at: string[] = [];
  let f = from;
  for (f = from + 1; f <= to; f++) {
    // FCEUX's pad bits: Right 128, B 2. `RIGHT=1` walks on while firing.
    if (process.env.TAP) run.pads[f] = (f % 8 < 4 ? 2 : 0) | (process.env.RIGHT ? 128 : 0);
    run.to(f);
  }
  if (process.env.KILLS) console.log(`  kills at ${at.join(' ')}`);
  const killed = [...kills].sort((a, b) => a[0] - b[0]).map(([k, n]) => `$${k.toString(16)}×${n}`);
  console.log(`${name}: ${shots} shots, ${hits} hits, ${[...kills.values()].reduce((a, b) => a + b, 0)} kills (${killed.join(" ")}), farthest hit ${far} px, level ${m.ram[0x03]}, parts ${[...m.ram.subarray(0x6a0, 0x6a4)].join('/')}`);
}
