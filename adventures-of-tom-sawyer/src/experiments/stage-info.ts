/**
 * Each stage as the game sets it for play (entered by `$00B2`, as level-poke.ts): the PRG bank at
 * `$8000`, the bank's header words (`$8000-$8017`), the screen grid (`$80`/`$81`: the last column and
 * row; `$82`/`$83` their counts), the camera (`$84/$85` x, `$86/$87` y), the background CHR bank and
 * the palette, sampled at the frames given.
 *   node --experimental-strip-types --no-warnings src/experiments/stage-info.ts <stage,…> <frame,…>
 */
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const [stages, frames] = process.argv.slice(2);
const AT = Number(process.env.AT ?? 30);
const run = new Run();
run.to(AT);
const state = saveState(run.m);
const m = run.m as unknown as {
  ram: Uint8Array;
  prgOffset(a: number): number;
  peek(a: number): number;
  nes: { mapper: { chrAt(a: number): number } };
  ppu: { palette: Uint8Array; ctrl: number };
};
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
for (const n of stages.split(',').map(Number)) {
  loadState(run.m, state);
  run.frame = AT;
  m.ram[0xb2] = n;
  for (const f of frames.split(',').map(Number)) {
    run.to(f);
    const r = m.ram;
    const words = [...Array(12)].map((_, i) => '$' + h(m.peek(0x8000 + 2 * i) | (m.peek(0x8001 + 2 * i) << 8), 4));
    const bg = m.ppu.ctrl & 0x10 ? 0x1000 : 0;
    console.log(
      `stage ${n} frame ${f}: $B2=${r[0xb2]} prg $8000=${h(m.prgOffset(0x8000), 5)} grid ${r[0x82]}x${r[0x83]} ` +
        `camera x ${h(r[0x85])}:${h(r[0x84])} y ${h(r[0x87])}:${h(r[0x86])} scroll $7E=${h(r[0x7e])} $7F=${h(r[0x7f])} ` +
        `bg CHR ${h(m.nes.mapper.chrAt(bg), 5)} sp CHR ${h(m.nes.mapper.chrAt(bg ^ 0x1000), 5)}\n` +
        `  header ${words.join(' ')}\n  palette ${[...m.ppu.palette].map((v) => h(v)).join(' ')}`,
    );
  }
}
