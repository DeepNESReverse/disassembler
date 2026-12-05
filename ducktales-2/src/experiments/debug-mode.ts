/**
 * The developers' debug mode (STATUS §11): `$D8` held at 1 from a frame of the run (no code of the
 * cartridge ever writes it). Shown: a hit takes nothing (`$F211 LDA $D8 / BNE`), pad 2's A goes to the
 * next level and B to the one before (`$C298-$C2C7`, the level restarted at `$C11E`), pad 1's Select
 * freezes the game until pressed again (`$C059-$C073`, `$D9`).
 *   node --experimental-strip-types --no-warnings src/experiments/debug-mode.ts
 */
import { Run } from '../run.ts';

const h = (v: number) => v.toString(16).padStart(2, '0');
// 1. The run's hit at 7 100 with `$D8` = 1.
{
  const run = new Run();
  run.to(7060);
  run.m.pins.set(0xd8, 1);
  for (const f of [7090, 7110, 7200, 7420]) {
    run.to(f);
    console.log(`hit, frame ${f}: energy ${h(run.m.ram[0xcf])} (the game: ${f < 7100 ? '30' : f < 7402 ? '20' : '10'})`);
  }
}
// 2. Pad 2's A three times, then B once, from Niagara at 1 000.
{
  const run = new Run();
  run.to(1000);
  run.m.pins.set(0xd8, 1);
  const presses: [number, number][] = [[1010, 1], [1200, 1], [1400, 1], [1600, 2]];
  for (const [at, b] of presses) for (let i = 0; i < 4; i++) run.pads2[at + i] = b;
  for (const f of [1005, 1150, 1350, 1550, 1750]) {
    run.to(f);
    console.log(`pad 2, frame ${f}: level $C8 = ${run.m.ram[0xc8]}, in play ${run.m.ram[0x8a]}, Scrooge x ${run.m.ram[0x97] * 256 + run.m.ram[0x96]}`);
  }
}
// 3. Select at 2 000 and again at 2 100: does Scrooge stand still between?
{
  const run = new Run();
  run.to(1990);
  run.m.pins.set(0xd8, 1);
  for (let i = 0; i < 4; i++) {
    run.pads[2000 + i] = run.pads[2000 + i] | 4;
    run.pads[2100 + i] = run.pads[2100 + i] | 4;
  }
  for (const f of [1999, 2020, 2060, 2099, 2140]) {
    run.to(f);
    console.log(`select, frame ${f}: $D9 ${run.m.ram[0xd9]}, Scrooge x ${run.m.ram[0x97] * 256 + run.m.ram[0x96]} y ${run.m.ram[0x9a] * 256 + run.m.ram[0x99]}`);
  }
}
