/**
 * The Terminator's cheats proved on the TAS (STATUS §6):
 *  - start at a record: `$0537` held (the game starts the record `$0537` names, $803C reads it through
 *    the table at $BE2D; $B5A7 clears it at power-on) — held at 11, the TAS's start loads record 11's
 *    first room (its 32 columns whole on the screen);
 *  - no damage: Genie on $F0E5 `DEC $055B` (the health, 8 at the start) → `LDA $055B`: the health stays
 *    and the death branch after it ($F0E8 BNE) is not taken. Over the TAS's first stretch the health
 *    falls 8 → 4 without it (frames 817, 882, 999, 1 199) and stays at 8 with it.
 *   node --experimental-strip-types --no-warnings src/experiments/cheats-prove.ts
 */
import { Run } from '../../libs/kit/src/run.ts';
import { encode, gameGenie } from '../../libs/kit/src/game-genie.ts';
import { decodeColumn, record } from '../level.ts';

import { NO_DAMAGE } from '../cheats.ts';

// Start at record 11.
{
  const run = new Run();
  run.m.pins.set(0x537, 11);
  run.to(900, { replay: true });
  const m = run.m;
  const rec = record(11);
  let whole = 0;
  for (let k = 0; k < 32; k++) {
    const c = decodeColumn(rec, k);
    const pg = ((k >> 5) + 1) & 1 ? 0x400 : 0;
    if (c.every((t, y) => (m.ppu as unknown as { vram: Uint8Array }).vram[pg + (y + 4) * 32 + (k & 31)] === t)) whole++;
  }
  console.log(`$0537 held at 11: frame 900 record ${m.ram[0x537]}, bank ${m.ram[0x5c7]}, room 1's columns whole ${whole} of 32`);
}

// No damage.
for (const on of [false, true]) {
  const run = new Run();
  if (on) gameGenie(run.m, [NO_DAMAGE]);
  const seen: string[] = [];
  let last = -1;
  for (let f = 742; f <= 1300; f++) {
    run.to(f, { replay: true });
    const h = run.m.ram[0x55b];
    if (h !== last) seen.push(`${f}:${h}`), (last = h);
  }
  console.log(`${on ? `with ${encode(NO_DAMAGE)}` : 'without'}: health $055B ${seen.join(' ')}`);
}
