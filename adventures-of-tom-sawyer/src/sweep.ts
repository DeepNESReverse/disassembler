/**
 * Every screen of every stage drawn by the game's own whole-screen routine and compared with the
 * decoded field (level.ts), tile by tile and palette by palette (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/sweep.ts [stage,…]
 *
 * `$C824` (fixed bank) draws one screen whole with the PPU off: screen `$87` × `$82` + `$85` of the
 * layout (`$800A`), its blocks' tiles (`$800E`, through `$C977`/`$C990`) and attributes (`$800C`,
 * `$C9DD`) into the nametable it picks (`$C8` = $20/$24/$28). The game calls it where a stage begins
 * (`$C2xx`), after a card, and for stage 3's boss room (`$B7D3`). Here it is called for each screen:
 * the game in the stage (`enter`, below),
 * then `$85`/`$87` set, the CPU sent to `$C824` with a return address that stops it, and every `$2007`
 * write kept by its PPU address. The runs check the column builder (`$F66C`, check.ts) where they go;
 * this covers the screens no run reaches.
 */
import { loadState, saveState } from './machine.ts';
import { Run } from './run.ts';
import { STAGES, decode } from './level.ts';
import { timedRun } from './experiments/timing-try.ts';

/**
 * The game in a stage, its bank and grid set, cleanly: `$00B2` poked on the frame the game itself
 * moves it from 1 to 2 (frame 4190 of the timed run, between stage 1's end and stage 2's card), so
 * the card and the stage's start code run for the stage poked. (Poked on the title, frame 30, stages
 * 3 and 5 jam the CPU at `$835E`.) Stage 1: the run on frame 700.
 */
export function enter(n: number): Run {
  const run = timedRun('q', 0, 0);
  if (n === 1) {
    run.to(700);
    return run;
  }
  run.to(4190);
  if (run.m.ram[0xb2] !== 2) throw new Error('the timed run is not on stage 2 at frame 4190');
  run.m.ram[0xb2] = n;
  run.to(4800);
  return run;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = (process.argv[2] ?? '1,2,3,4,5,6').split(',').map(Number);
  const STOP = 0xfff0;
  let allBad = 0;
  for (const stage of STAGES.filter((s) => want.includes(s.n))) {
    const run = enter(stage.n);
    const m = run.m;
    const mm = m as unknown as {
      nes: { cpu: { pc: number; s: number; step(): number } };
      ppu: { v: number };
      prgOffset(a: number): number;
    };
    if (mm.prgOffset(0x8000) !== stage.bank)
      throw new Error(`stage ${stage.n}: bank ${mm.prgOffset(0x8000).toString(16)} at $8000`);
    const state = saveState(m);
    const field = decode(stage);
    const cols = field.width / 32;
    const rows = field.height / 30;
    let bad = 0;
    const examples: string[] = [];
    for (let s = 0; s < cols * rows; s++) {
      loadState(m, state);
      const col = s % cols;
      const row = Math.floor(s / cols);
      m.ram[0x85] = col;
      m.ram[0x87] = row;
      m.ram[0x82] = cols;
      const written = new Int16Array(0x1000).fill(-1);
      const prev = m.hooks.write;
      m.hooks.write = (a, v) => {
        prev?.(a, v);
        if (a !== 0x2007) return;
        const at = (mm.ppu.v & 0x3fff) - 0x2000;
        if (at >= 0 && at < 0x1000) written[at] = v ?? 0;
      };
      const cpu = mm.nes.cpu;
      // JSR's frame: RTS adds one to the address pushed.
      const ret = STOP - 1;
      m.ram[0x100 + cpu.s] = ret >> 8;
      cpu.s = (cpu.s - 1) & 0xff;
      m.ram[0x100 + cpu.s] = ret & 0xff;
      cpu.s = (cpu.s - 1) & 0xff;
      cpu.pc = 0xc824;
      for (let n = 0; cpu.pc !== STOP; n++) {
        if (n > 2_000_000)
          throw new Error(
            `stage ${stage.n} screen ${s}: $C824 never returned (pc $${cpu.pc.toString(16)}, s $${cpu.s.toString(16)}, $C6 ${m.ram[0xc6]})`,
          );
        cpu.step();
      }
      m.hooks.write = prev;
      const nt = m.ram[0xc8] - 0x20;
      let here = 0;
      for (let y = 0; y < 30; y++)
        for (let x = 0; x < 32; x++) {
          const tile = written[nt * 0x100 + y * 32 + x];
          const attr = written[nt * 0x100 + 0x3c0 + (y >> 2) * 8 + (x >> 2)];
          const pal = (attr >> ((((y >> 1) & 1) << 2) | (((x >> 1) & 1) << 1))) & 3;
          const i = (row * 30 + y) * field.width + col * 32 + x;
          if (tile === field.tiles[i] && pal === field.pals[i]) continue;
          here++;
          if (examples.length < 5)
            examples.push(
              `screen ${s} (${col},${row}) tile ${x},${y}: drawn ${tile}/${pal} decoded ${field.tiles[i]}/${field.pals[i]}`,
            );
        }
      bad += here;
    }
    allBad += bad;
    console.log(
      `stage ${stage.n}: ${cols * rows} screens, ${cols * rows * 960} tiles, ${bad} differ`,
    );
    for (const e of examples) console.log(`  ${e}`);
  }
  process.exitCode = allBad ? 1 : 0;
}
