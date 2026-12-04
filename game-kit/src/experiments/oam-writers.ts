/**
 * Which instructions write the sprite page (the RAM page the game sends to the PPU with `$4014`)
 * between two movie frames, with how many writes and the X they were made with — where the game
 * builds its sprites. The `$4014` writes seen are listed first (the page and the instruction).
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/oam-writers.ts <from> <to> [--page 02]
 *
 *   from, to   movie frames
 *   --page     the sprite page's high byte (hex; default: the page the first `$4014` write in the
 *              stretch sends, else 02 — Chip 'n Dale 2 uses 06)
 * From ducktales-2 (the copy most games have; double-dragon's and chip-n-dale-s-rescue-rangers-2's
 * differ only in the comment and the page).
 */
import { Run } from '../run.ts';
import { need, opt, positional } from './args.ts';

const [fromS, toS] = positional();
need(fromS && toS, 'oam-writers.ts <from> <to> [--page 02]');
const from = Number(fromS);
const to = Number(toS);
let page = opt('page') !== undefined ? parseInt(opt('page')!, 16) : -1;
const run = new Run();
run.to(from);
const m = run.m;
let pc = 0;
m.hooks.exec = (p) => {
  pc = p;
};
const by = new Map<number, Map<number, { n: number; x: Set<number>; prg: number }>>();
const dma = new Map<string, number>();
m.hooks.write = (a, v) => {
  if (a === 0x4014) {
    const k = `page $${v.toString(16).padStart(2, '0')} from $${pc.toString(16)}`;
    dma.set(k, (dma.get(k) ?? 0) + 1);
    return;
  }
  if (a >= 0x800) return;
  const pg = a >> 8;
  if (page >= 0 && pg !== page) return;
  let byPc = by.get(pg);
  if (!byPc) by.set(pg, (byPc = new Map()));
  let e = byPc.get(pc);
  if (!e) byPc.set(pc, (e = { n: 0, x: new Set(), prg: pc >= 0x8000 ? m.prgOffset(pc) : -1 }));
  e.n++;
  e.x.add(m.cpu.x);
};
run.to(to);
for (const [k, n] of dma) console.log(`$4014: ${k} ×${n}`);
if (page < 0) {
  const first = [...dma.keys()][0];
  page = first ? parseInt(first.slice(6, 8), 16) : 2;
}
console.log(`sprite page $${page.toString(16).padStart(2, '0')}00:`);
for (const [p, e] of [...(by.get(page) ?? [])].sort((a, b) => a[0] - b[0]))
  console.log(`$${p.toString(16)} (prg ${e.prg >= 0 ? e.prg.toString(16) : '-'}) ×${e.n} x ${[...e.x].slice(0, 16).map((x) => x.toString(16)).join(',')}`);
