/**
 * The TAS (or any .fm2) played on the headless NES with mends laid over its rows, as replay.ts plays
 * it (the pad set before each vblank), without Run's cached states: every change of the area `$80`,
 * the streets cleared `$07FA` and the hero `$E7`, and every fall (HEALTH `$EB` to 0).
 *   node --experimental-strip-types --no-warnings src/experiments/mend-play.ts [--movie F] [--off N] [--mend row:k,…] [--until F] [--quiet]
 * Rows are the fm2's (0 = the first row); k > 0 puts k empty rows before `row`, k < 0 takes |k| rows
 * out from `row` on. Frame f (0 on) plays row f + off of the mended rows.
 */
import { Machine } from '../../libs/kit/src/machine.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { game } from '../../libs/kit/src/game.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/kit/libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/kit/libs/nes/src/ppu.ts';

export function mended(rows: number[], spec: string): number[] {
  let out = [...rows];
  const ms = spec.split(',').filter(Boolean).map((x) => x.split(':').map(Number));
  for (const [row, k] of [...ms].sort((a, b) => b[0] - a[0])) {
    out = k > 0 ? [...out.slice(0, row), ...new Array(k).fill(0), ...out.slice(row)] : [...out.slice(0, row), ...out.slice(row - k)];
  }
  return out;
}

export const hex = (v: number) => v.toString(16).padStart(2, '0');

export function newMachine() {
  return new Machine(romFile(), game().machine);
}

/** Plays `rows` (frame f gets rows[f + off]) from the machine's present frame `start` to `until`. */
export function play(m: Machine, rows: number[], off: number, start: number, until: number, each: (f: number) => boolean | void) {
  let f = start;
  let stop = false;
  m.nes.beforeVblank = () => {
    if (f > until) return void (stop = true);
    m.nes.buttons = rows[f + off] ?? 0;
  };
  while (!stop && f <= until) {
    m.frame(m.nes.buttons);
    if (each(f)) break;
    f++;
  }
  return f;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  const movie = opt('--movie', '');
  const rows = mended(readMovie(movie || undefined).pads.slice(1), opt('--mend', ''));
  const off = Number(opt('--off', '0'));
  const until = Number(opt('--until', String(rows.length + 600)));
  const quiet = args.includes('--quiet');
  const shots = new Set(opt('--shots', '').split(',').filter(Boolean).map(Number));
  const dir = opt('--out', 'runs/mend/shots');
  if (shots.size) mkdirSync(dir, { recursive: true });
  const m = newMachine();
  let a = -1, s = -1, h = -1, hp = -1;
  const t0 = Date.now();
  let falls = 0, menus = 0;
  const seq: string[] = [];
  const end = play(m, rows, off, 0, until, (f) => {
    const r = m.ram;
    if (shots.has(f)) writeFileSync(`${dir}/f-${String(f).padStart(5, '0')}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
    if (r[0x80] !== a) {
      seq.push(`${f}:${hex(r[0x80])}`);
      if (r[0x80] === 7) menus++;
      if (!quiet) console.log(`frame ${f}: $80 ${hex(a)} -> ${hex(r[0x80])}  ($07FA ${r[0x7fa]}, $E7 ${hex(r[0xe7])})`);
      a = r[0x80];
    }
    if (r[0x7fa] !== s) { if (!quiet && s >= 0) console.log(`frame ${f}: $07FA ${s} -> ${r[0x7fa]}`); s = r[0x7fa]; }
    if (r[0xe7] !== h) { if (!quiet && h >= 0) console.log(`frame ${f}: $E7 ${hex(h)} -> ${hex(r[0xe7])}`); h = r[0xe7]; }
    if (r[0xeb] !== hp) { if (r[0xeb] === 0 && hp > 0) { falls++; if (!quiet) console.log(`frame ${f}: HEALTH 0 (fall)`); } hp = r[0xeb]; }
  });
  console.log(`end ${end} of ${rows.length} rows; $07FA ${s}; menus ${menus}; falls ${falls}; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (quiet) console.log(seq.join(' '));
}
