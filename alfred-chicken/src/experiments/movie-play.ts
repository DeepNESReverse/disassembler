/**
 * Play any fm2 (not only game.json's) on this NES as run.ts does, for LEAD/MEND searches.
 *   node --experimental-strip-types --no-warnings src/experiments/movie-play.ts <fm2> <until> [--stills f,f,…] [--out dir] [--dump file] [--show 0601,00a2]
 * --dump writes the RAM ($0000-$07FF) after every frame (frame k at k*2048) for cell searches.
 */
import { mkdirSync, writeFileSync, openSync, writeSync, closeSync } from 'node:fs';
import { Machine } from '../../libs/kit/src/machine.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { readMovie } from '../../libs/kit/src/movie.ts';
import { game, inGame } from '../../libs/kit/src/game.ts';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';

export function player(path: string) {
  const g = game();
  // FCEUX_RAM=0: zeros at power-on instead of FCEUX's pattern; RAM_FILL=n: every cell n.
  // MACHINE='{"dmaCycles":513}': more flags over game.json's (a machine nearer NesHawk's timing).
  const more = process.env.MACHINE ? JSON.parse(process.env.MACHINE) : {};
  const m = new Machine(romFile(), { ...g.machine, ...more, ...(process.env.FCEUX_RAM === undefined ? {} : { fceuxRam: process.env.FCEUX_RAM !== '0' }) });
  if (process.env.RAM_FILL !== undefined) m.ram.fill(Number(process.env.RAM_FILL));
  // DMA_PARITY=0|1: the sprite DMA 513 or 514 cycles by the CPU cycle's parity (the console's and
  // NesHawk's alignment cycle) instead of a fixed dmaCycles.
  if (process.env.DMA_PARITY !== undefined) dmaByParity(m, Number(process.env.DMA_PARITY));
  const movie = readMovie(path);
  const pads = movie.pads.slice(1);
  const pads2 = movie.pad2.slice(1);
  const resets = [...movie.commands].filter(([f, c]) => c & 1 && f > 1).map(([f]) => f);
  const st = { frame: (g.run?.first ?? 0) - 1 };
  m.nes.beforeVblank = () => {
    st.frame++;
    if (resets.includes(st.frame + 2)) m.softReset();
    m.nes.buttons = pads[st.frame] ?? 0;
    m.buttons2 = pads2[st.frame] ?? 0;
  };
  const to = (f: number, each?: (f: number) => void) => {
    while (st.frame < f) {
      m.frame(m.nes.buttons, m.buttons2);
      each?.(st.frame);
    }
  };
  return { m, st, to, pads };
}

/** OAM DMA 513 cycles, 514 when the write lands on a cycle of parity `odd` (a write hook: set first). */
export function dmaByParity(m: Machine, odd: number) {
  const prev = m.hooks.write;
  m.hooks.write = (a, v) => {
    if (a === 0x4014) (m as unknown as { dmaCycles: number }).dmaCycles = (Math.floor(m.nes.cpu.cycles) & 1) === odd ? 514 : 513;
    prev?.(a, v);
  };
}

export function still(m: Machine, file: string) {
  writeFileSync(file, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2);
  const opt = (k: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
  const [path, untilS] = a;
  const until = Number(untilS);
  const stills = new Set((opt('--stills') ?? '').split(',').filter(Boolean).map(Number));
  const out = opt('--out') ?? inGame('runs/try');
  mkdirSync(out, { recursive: true });
  const show = (opt('--show') ?? '').split(',').filter(Boolean).map((h) => parseInt(h, 16));
  const dump = opt('--dump');
  const fd = dump ? openSync(dump, 'w') : -1;
  const p = player(path);
  p.to(until, (f) => {
    if (fd >= 0) writeSync(fd, p.m.ram, 0, 0x800, f * 0x800);
    if (stills.has(f)) {
      still(p.m, `${out}/f-${String(f).padStart(5, '0')}.png`);
      console.log(`frame ${f}` + show.map((c) => ` $${c.toString(16)}=${p.m.ram[c].toString(16)}`).join(''));
    }
  });
  if (fd >= 0) closeSync(fd);
}
