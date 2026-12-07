/**
 * The cave holes the walk of caves-graph.ts did not get into (their row lies below the walked floor):
 * the hero is put on the record's column with his feet (`$05E1`) in its row (byte 1 & `$1F`, `$E22D`:
 * row within `$0534..$0533`) and Down held (`$E845`); prints `$0589` and the scene that follows.
 * A poke, so it proves where the record leads, not that a player gets there.
 *   node --experimental-strip-types --no-warnings src/experiments/caves-hole-rows.ts [scene:col,…]
 */
import { intoLevel } from '../visit.ts';
import { bank0 } from '../level.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';

const tries = (positional()[0] ?? '7:87,10:14,11:14,12:14,13:14').split(',').map((t) => t.split(':').map(Number));
const hx = (v: number) => v.toString(16).padStart(2, '0');
for (const [s, col] of tries) {
  const ptr = bank0(0xb3d6 + 2 * s) | (bank0(0xb3d7 + 2 * s) << 8);
  const r = [0, 1, 2, 3].map((i) => bank0(ptr + 4 * col + i));
  const row = r[1] & 0x1f;
  const run = intoLevel(s, { walk: false });
  const ram = run.m.ram;
  let f = 30;
  while (ram[0x501] !== s && f < 3000) run.to(++f);
  const width = bank0(0xa4b9 + s);
  const cam = Math.min((width - 32) * 8, Math.max(0, col * 8 + 4 - 0x80));
  const prev = run.m.nes.beforeVblank!;
  let x = col * 8 + 4 - cam; // nudged until the hero's column `$0508` is the record's
  run.m.nes.beforeVblank = () => {
    prev();
    ram[0x3e2] = cam >> 8; ram[0x3e1] = cam & 0xff; ram[0x3fc] = cam & 0xff;
    x += ram[0x508] > col ? -2 : ram[0x508] < col ? 2 : 0;
    ram[0x5e0] = ram[0xb5] = x; ram[0x5e1] = row * 8 + 4; ram[0xb6] = ram[0x5e1] - 0x20;
    run.m.nes.buttons = 0x20;
  };
  const base = ram[0x589];
  let k = 0;
  while (ram[0x589] === base && k++ < 120) run.to(++f);
  const at = `$0508 ${ram[0x508]} rows ${ram[0x534]}-${ram[0x533]}`;
  const next = ram[0x589];
  run.m.nes.beforeVblank = () => { prev(); run.m.nes.buttons = 0; };
  for (let t = 0; t < 600 && ram[0x501] === s; t++) run.to(++f);
  console.log(`scene ${s} col ${col} \`${r.map(hx).join(' ')}\` row ${row}: ${k <= 120 ? `$0589=${hx(next)} on +${k} (${at}) → scene $0501=${ram[0x501]}` : `nothing (${at})`}`);
}
