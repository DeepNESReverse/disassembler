/**
 * Hacks tried on the run (STATUS §12): the run's own pads to `from`, the Game Genie codes of the sets
 * named (src/hack-sets.ts) put on the NES (src/game-genie.ts) and the RAM cells held (FCEUX's cheats: written before
 * every frame), then to `to` with the run's pads (or `PADS=<n>` held, `TAP=<n>` B tapped every 12
 * frames over it, from `HOLD_FROM` if given) — every change of the cells asked printed, with and without the sets, and where the
 * two runs part (the level `$03`, the hero's x); `SNAP=<f,…>` writes those frames' pictures to
 * runs/hack-<sets>-<f>.png; `FLAG=1` lets the status bar's wait leave on the vblank flag (run.ts
 * leaveOnFlag), off the run.
 *   CELLS=6a0-6a3,640 node --experimental-strip-types --no-warnings src/experiments/hack-try.ts <from> <to> <set,…|none>
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';
import { Run, leaveOnFlag } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const names = (process.argv[4] ?? 'none').split(',').filter((n) => n !== 'none');
const cells = (process.env.CELLS ?? '6a0-6a3')
  .split(',')
  .flatMap((s) => {
    const [a, b = a] = s.split('-').map((x) => parseInt(x, 16));
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
const h = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');

function play(on: boolean) {
  const run = new Run();
  run.to(from);
  if (process.env.FLAG === '1') leaveOnFlag(run.m);
  const r = run.m.ram;
  const codes = on ? names.flatMap((n) => SETS[n].codes ?? []) : [];
  const ram = on ? names.flatMap((n) => SETS[n].ram ?? []) : [];
  if (codes.length) gameGenie(run.m, codes);
  const held = process.env.PADS;
  const tap = process.env.TAP;
  for (let f = Number(process.env.HOLD_FROM ?? from + 1); f <= to; f++) {
    if (held !== undefined) run.pads[f] = Number(held);
    if (tap !== undefined) run.pads[f] = Number(tap) | ((f - from) % 12 < 2 ? 2 : 0);
  }
  const rows: { f: number; v: number[]; level: number; x: number }[] = [];
  let last = cells.map((a) => r[a]);
  const log: string[] = [];
  for (let f = from + 1; f <= to; f++) {
    for (const [a, v] of ram) r[a] = v;
    run.to(f);
    if (process.env.SNAP?.split(',').map(Number).includes(f)) writeFileSync(`runs/hack-${on ? names.join('+') : 'none'}-${f}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
    const v = cells.map((a) => r[a]);
    rows.push({ f, v, level: r[0x03], x: (r[0x84] << 8) | r[0x77] });
    if (v.some((x, i) => x !== last[i])) log.push(`${f}: ${cells.map((a, i) => (v[i] !== last[i] ? `$${a.toString(16)} ${last[i]}→${v[i]}` : '')).filter(Boolean).join(' ')}`);
    last = v;
  }
  return { rows, log, r };
}

const without = play(false);
const withIt = names.length ? play(true) : null;
console.log(`without (${without.log.length} changes):\n  ${without.log.slice(0, Number(process.env.LINES ?? 40)).join('\n  ')}`);
if (withIt) {
  console.log(`with ${names.join(',')} (${withIt.log.length} changes):\n  ${withIt.log.slice(0, Number(process.env.LINES ?? 40)).join('\n  ')}`);
  const part = withIt.rows.find((w, i) => w.level !== without.rows[i].level || w.x !== without.rows[i].x);
  console.log(part ? `parted on ${part.f}: level ${without.rows[part.f - from - 1].level}/${part.level}, x ${without.rows[part.f - from - 1].x}/${part.x}` : 'the same level and x throughout');
  console.log(`last: without ${cells.map((a) => `$${a.toString(16)}=${h(without.r[a])}`).join(' ')}; with ${cells.map((a) => `$${a.toString(16)}=${h(withIt.r[a])}`).join(' ')}`);
}
