/**
 * The Terminator's cheats proved on the TAS (STATUS §6):
 *  - start at a record: `$0537` held (the game starts the record `$0537` names, $803C reads it through
 *    the table at $BE2D; $B5A7 clears it at power-on) — held at 11, the TAS's start loads record 11's
 *    first room (its 32 columns whole on the screen);
 *  - no damage: `$0701` (the health) held at $7F — the hearts of the status bar stay full. (`$055B`,
 *    taken for the health at first, is not it: 8 → 4 over the TAS's first stretch with no heart lost,
 *    likely the grenades; the Genie code on its `DEC` gave no invincibility in the player.)
 *   node --experimental-strip-types --no-warnings src/experiments/cheats-prove.ts
 */
import { Run } from '../../libs/kit/src/run.ts';
import { encode, gameGenie } from '../../libs/kit/src/game-genie.ts';
import { ONE_HIT } from '../cheats.ts';
import { decodeColumn, record } from '../level.ts';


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

// No damage: $0701 held at $7F (the health: 8 hearts of 16, full at $7F; $B576/$B8F7 take $10 a
// hit; frame 2 178 of the TAS, and by hand in the workshop's player: 127 → 111 → … → 15 → 255, a
// heart of the status bar emptied each time, nametable row 2, columns 10-17, tile $2A full / $0D
// empty). The last heart's tile after the TAS's first hit, without the hold and with it.
for (const on of [false, true]) {
  const run = new Run();
  if (on) run.m.pins.set(0x701, 0x7f);
  run.to(2200, { replay: true });
  const v = (run.m.ppu as unknown as { vram: Uint8Array }).vram;
  const hearts = Array.from({ length: 8 }, (_, k) => (v[2 * 32 + 10 + k] === 0x2a ? '♥' : v[2 * 32 + 10 + k] === 0x0d ? '·' : '?')).join('');
  console.log(`${on ? 'with $0701 held at $7F' : 'without'}: frame 2200 hearts ${hearts}, $0701 in RAM ${run.m.ram[0x701].toString(16)}`);
}

// One hit kills: the hero's hits take $18 (a punch or a kick, $BC25-$BC2A) or $1E ($BB34-$BB4A) from
// the struck one's health $0701,Y; a policeman comes with $4F ($B4D3), so four punches. With both made
// $80 the first hit leaves any health under 0 (dead, $B1EE/$B813: BMI). The TAS's first punch on a
// policeman: frame 7 313, $0705 $4F → $37 without, → negative with.
for (const on of [false, true]) {
  const run = new Run();
  // Switched on just before (from the start the run parts earlier: the shots of 2029 kill at once too).
  run.to(7300);
  if (on) gameGenie(run.m, ONE_HIT);
  run.to(7312, { replay: true });
  const before = run.m.ram[0x705];
  run.to(7313, { replay: true });
  const after = run.m.ram[0x705];
  console.log(`${on ? `with ${ONE_HIT.map(encode).join(' ')}` : 'without'}: frame 7313 $0705 ${before.toString(16)} → ${after.toString(16)}${after & 0x80 ? ' (dead)' : ''}`);
}

